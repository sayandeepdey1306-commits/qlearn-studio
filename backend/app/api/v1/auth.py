"""Authentication endpoints: register, login, logout, heartbeat, password recovery, OAuth 2.0 (Google/GitHub), and separate Admin login + MFA."""

from datetime import datetime, timedelta, timezone
import hmac
import re
import secrets
from typing import Optional
from urllib.parse import urlencode

import httpx
from fastapi import APIRouter, Depends, HTTPException, Query, Request, Response, status
from fastapi.responses import RedirectResponse
from fastapi.security import HTTPAuthorizationCredentials
from pydantic import BaseModel, Field
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.audit import record_admin_audit
from app.core.config import get_settings
from app.core.database import get_db
from app.core.email import send_password_reset_email
from app.core.security import (
    MAX_PASSWORD_UTF8_BYTES,
    bearer_scheme,
    create_access_token,
    create_signed_ephemeral_token,
    decode_ephemeral_token,
    decode_token,
    dummy_verify_password,
    extract_raw_token,
    generate_pkce_pair,
    generate_totp_secret,
    get_current_user,
    hash_password,
    hash_secret_code,
    prune_expired_revoked_tokens,
    require_admin,
    totp_provisioning_uri,
    verify_password,
    verify_totp_code,
)
from app.models.models import OAuthAccount, PasswordResetToken, RevokedToken, User

router = APIRouter(prefix="/auth", tags=["Authentication"])

_EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
_VALID_LEVELS = {"beginner", "intermediate", "advanced"}
_RESET_TTL_MINUTES = 15
_OAUTH_COOKIE_NAME = "qlearn_oauth_state"


class RegisterRequest(BaseModel):
    email: str = Field(min_length=5, max_length=255)
    full_name: str = Field(min_length=2, max_length=120)
    password: str = Field(min_length=8, max_length=MAX_PASSWORD_UTF8_BYTES)
    learner_level: str = Field(default="beginner")
    website: str = Field(default="", max_length=200)  # honeypot


class LoginRequest(BaseModel):
    email: str = Field(min_length=1, max_length=255)
    password: str = Field(min_length=1, max_length=256)


class AdminLoginRequest(BaseModel):
    email: str = Field(min_length=1, max_length=255)
    password: str = Field(min_length=1, max_length=256)
    totp_code: Optional[str] = Field(default=None, max_length=12)


class MfaEnableRequest(BaseModel):
    totp_code: str = Field(min_length=6, max_length=12)


class ForgotPasswordRequest(BaseModel):
    email: str = Field(min_length=5, max_length=255)
    website: str = Field(default="", max_length=200)  # honeypot


class ResetPasswordRequest(BaseModel):
    email: str = Field(min_length=5, max_length=255)
    code: str = Field(min_length=6, max_length=12)
    new_password: str = Field(min_length=8, max_length=MAX_PASSWORD_UTF8_BYTES)


class ProfileUpdateRequest(BaseModel):
    full_name: Optional[str] = Field(default=None, min_length=2, max_length=120)
    learner_level: Optional[str] = None
    public_passport_enabled: Optional[bool] = None


def _user_dict(user: User) -> dict:
    return {
        "id": user.id,
        "email": user.email,
        "full_name": user.full_name,
        "role": user.role,
        "learner_level": user.learner_level,
        "account_status": getattr(user, "account_status", "active"),
        "faculty_verified": bool(getattr(user, "faculty_verified", False)),
        "totp_enabled": bool(getattr(user, "totp_enabled", False)),
        "public_passport_enabled": bool(getattr(user, "public_passport_enabled", False)),
        "last_active_at": user.last_active_at.isoformat() if getattr(user, "last_active_at", None) else None,
        "created_at": user.created_at.isoformat() if user.created_at else None,
    }


def _cookie_secure() -> bool:
    settings = get_settings()
    return settings.cookie_secure or settings.environment.lower() not in {"development", "dev", "test", "testing"}


def _set_auth_cookie(response: Response, token: str) -> None:
    settings = get_settings()
    response.set_cookie(
        key=settings.auth_cookie_name,
        value=token,
        httponly=True,
        samesite="lax",
        secure=_cookie_secure(),
        max_age=settings.jwt_expire_minutes * 60,
        path="/",
    )


def _clear_auth_cookie(response: Response) -> None:
    settings = get_settings()
    response.delete_cookie(
        key=settings.auth_cookie_name,
        path="/",
        samesite="lax",
        httponly=True,
        secure=_cookie_secure(),
    )


@router.post("/register", status_code=status.HTTP_201_CREATED)
def register(payload: RegisterRequest, response: Response, db: Session = Depends(get_db)):
    if payload.website.strip():
        raise HTTPException(status_code=400, detail="Registration request rejected.")

    email = payload.email.strip().lower()
    if not _EMAIL_RE.match(email):
        raise HTTPException(status_code=422, detail="Invalid email address format.")
    if len(payload.password.encode("utf-8")) > MAX_PASSWORD_UTF8_BYTES:
        raise HTTPException(
            status_code=422,
            detail=f"Password must not exceed {MAX_PASSWORD_UTF8_BYTES} UTF-8 bytes.",
        )
    if payload.learner_level not in _VALID_LEVELS:
        raise HTTPException(
            status_code=422,
            detail="learner_level must be one of: beginner, intermediate, advanced.",
        )

    if db.query(User).filter(User.email == email).first():
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists.",
        )

    user = User(
        email=email,
        full_name=payload.full_name.strip(),
        password_hash=hash_password(payload.password),
        role="student",
        learner_level=payload.learner_level,
        last_active_at=datetime.now(timezone.utc),
    )
    db.add(user)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists.",
        )
    db.refresh(user)

    token, _, expires = create_access_token(user.id, user.email, user.token_version or 0)
    _set_auth_cookie(response, token)
    return {
        "access_token": token,
        "token_type": "bearer",
        "expires_at": expires.isoformat(),
        "user": _user_dict(user),
    }


@router.post("/login")
def login(payload: LoginRequest, response: Response, db: Session = Depends(get_db)):
    email = payload.email.strip().lower()
    user = db.query(User).filter(User.email == email).first()
    if not user:
        dummy_verify_password(payload.password)
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )
    if not verify_password(payload.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )
    if getattr(user, "account_status", "active") != "active":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="This account is currently inactive or suspended.",
        )

    user.last_active_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(user)

    token, _, expires = create_access_token(user.id, user.email, user.token_version or 0)
    _set_auth_cookie(response, token)
    return {
        "access_token": token,
        "token_type": "bearer",
        "expires_at": expires.isoformat(),
        "user": _user_dict(user),
    }


@router.post("/admin/login")
def admin_login(payload: AdminLoginRequest, response: Response, db: Session = Depends(get_db)):
    settings = get_settings()
    email = payload.email.strip().lower()
    user = db.query(User).filter(User.email == email).first()
    if not user:
        dummy_verify_password(payload.password)
        record_admin_audit(
            db, actor=None, actor_email=email, action="admin.login", target_type="auth", outcome="denied"
        )
        db.commit()
        raise HTTPException(status_code=401, detail="Invalid administrator credentials.")

    if not verify_password(payload.password, user.password_hash):
        record_admin_audit(
            db, actor=user, action="admin.login", target_type="auth", outcome="denied", metadata={"reason": "bad_password"}
        )
        db.commit()
        raise HTTPException(status_code=401, detail="Invalid administrator credentials.")

    if user.role != "admin" or getattr(user, "account_status", "active") != "active":
        record_admin_audit(
            db, actor=user, action="admin.login", target_type="auth", outcome="denied", metadata={"reason": "not_admin_or_inactive"}
        )
        db.commit()
        raise HTTPException(status_code=403, detail="Administrator privileges required.")

    if user.totp_enabled:
        if not payload.totp_code or not verify_totp_code(user.totp_secret or "", payload.totp_code):
            record_admin_audit(
                db, actor=user, action="admin.login", target_type="auth", outcome="denied", metadata={"reason": "invalid_mfa"}
            )
            db.commit()
            raise HTTPException(status_code=401, detail="Valid 6-digit authenticator code required.")
    elif settings.admin_mfa_required:
        raise HTTPException(
            status_code=403,
            detail="Administrator MFA enrollment is required by policy.",
        )

    user.last_active_at = datetime.now(timezone.utc)
    record_admin_audit(db, actor=user, action="admin.login", target_type="auth", outcome="success")
    db.commit()
    db.refresh(user)

    token, _, expires = create_access_token(user.id, user.email, user.token_version or 0)
    _set_auth_cookie(response, token)
    return {
        "access_token": token,
        "token_type": "bearer",
        "expires_at": expires.isoformat(),
        "user": _user_dict(user),
    }


@router.post("/admin/mfa/setup")
def admin_mfa_setup(admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    secret = generate_totp_secret()
    admin.totp_secret = secret
    admin.totp_enabled = False
    record_admin_audit(db, actor=admin, action="admin.mfa.setup", target_type="user", target_id=admin.id)
    db.commit()
    return {
        "secret": secret,
        "otpauth_uri": totp_provisioning_uri(secret, admin.email),
    }


@router.post("/admin/mfa/enable")
def admin_mfa_enable(payload: MfaEnableRequest, admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    if not admin.totp_secret:
        raise HTTPException(status_code=400, detail="Run MFA setup first.")
    if not verify_totp_code(admin.totp_secret, payload.totp_code):
        raise HTTPException(status_code=400, detail="Invalid 6-digit authenticator code.")
    admin.totp_enabled = True
    record_admin_audit(db, actor=admin, action="admin.mfa.enable", target_type="user", target_id=admin.id)
    db.commit()
    return {"totp_enabled": True}


@router.post("/heartbeat")
def heartbeat(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Throttled presence heartbeat: writes DB at most once every 90 seconds per user."""
    now = datetime.now(timezone.utc)
    prev = current_user.last_active_at
    if prev is not None and prev.tzinfo is None:
        prev = prev.replace(tzinfo=timezone.utc)
    if prev is None or (now - prev).total_seconds() >= 90:
        current_user.last_active_at = now
        db.commit()
    return {"status": "ok", "last_active_at": (current_user.last_active_at or now).isoformat()}


@router.post("/forgot-password")
def forgot_password(payload: ForgotPasswordRequest, db: Session = Depends(get_db)):
    """Initiate password recovery.

    Security rule: NEVER return, display, or log the verification code.
    """
    settings = get_settings()
    if payload.website.strip():
        return {"message": "If an account exists for that email, a verification code has been sent."}

    email = payload.email.strip().lower()
    if not _EMAIL_RE.match(email):
        raise HTTPException(status_code=422, detail="Please enter a valid email address.")

    if not settings.email_configured():
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Password recovery email delivery is not configured on this server. Please submit a Support request.",
        )

    user = db.query(User).filter(User.email == email).first()
    if user and getattr(user, "account_status", "active") == "active":
        now = datetime.now(timezone.utc)
        # Invalidate all prior unused tokens for this user
        db.query(PasswordResetToken).filter(
            PasswordResetToken.user_id == user.id,
            PasswordResetToken.used_at.is_(None),
        ).update({"used_at": now}, synchronize_session=False)

        code = f"{secrets.randbelow(1_000_000):06d}"
        db.add(
            PasswordResetToken(
                user_id=user.id,
                code_hash=hash_secret_code(code, purpose="password-reset"),
                attempts=0,
                max_attempts=5,
                expires_at=now + timedelta(minutes=_RESET_TTL_MINUTES),
            )
        )
        db.commit()
        delivered = send_password_reset_email(user.email, code, expires_minutes=_RESET_TTL_MINUTES)
        if not delivered:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="Unable to deliver the recovery email right now. Please try again later or contact Support.",
            )

    return {"message": "If an account exists for that email, a single-use verification code has been sent."}


@router.post("/reset-password")
def reset_password(payload: ResetPasswordRequest, db: Session = Depends(get_db)):
    email = payload.email.strip().lower()
    if len(payload.new_password.encode("utf-8")) > MAX_PASSWORD_UTF8_BYTES:
        raise HTTPException(status_code=422, detail=f"Password must not exceed {MAX_PASSWORD_UTF8_BYTES} UTF-8 bytes.")

    user = db.query(User).filter(User.email == email).first()
    if not user:
        raise HTTPException(status_code=400, detail="Invalid or expired verification code.")

    now = datetime.now(timezone.utc)
    token_row = (
        db.query(PasswordResetToken)
        .filter(
            PasswordResetToken.user_id == user.id,
            PasswordResetToken.used_at.is_(None),
        )
        .order_by(PasswordResetToken.created_at.desc())
        .first()
    )
    if not token_row:
        raise HTTPException(status_code=400, detail="Invalid or expired verification code.")

    expires_at = token_row.expires_at if token_row.expires_at.tzinfo else token_row.expires_at.replace(tzinfo=timezone.utc)
    if expires_at < now or token_row.attempts >= token_row.max_attempts:
        token_row.used_at = now
        db.commit()
        raise HTTPException(status_code=400, detail="Verification code has expired or exceeded attempt limits.")

    provided_hash = hash_secret_code(payload.code.strip(), purpose="password-reset")
    if not hmac.compare_digest(token_row.code_hash, provided_hash):
        token_row.attempts += 1
        if token_row.attempts >= token_row.max_attempts:
            token_row.used_at = now
        db.commit()
        raise HTTPException(status_code=400, detail="Invalid or expired verification code.")

    # Single-use consumption + global session invalidation via token_version increment
    token_row.used_at = now
    user.password_hash = hash_password(payload.new_password)
    user.token_version = int(user.token_version or 0) + 1
    db.commit()
    return {"status": "password_updated", "message": "Your password has been updated. Please sign in with your new password."}


@router.get("/oauth/providers")
def oauth_providers():
    settings = get_settings()
    return {
        "google": settings.google_oauth_configured(),
        "github": settings.github_oauth_configured(),
        "email_recovery": settings.email_configured(),
    }


@router.get("/oauth/{provider}/start")
def oauth_start(provider: str, mode: str = Query(default="login")):
    settings = get_settings()
    prov = provider.strip().lower()
    if prov not in {"google", "github"}:
        raise HTTPException(status_code=404, detail="Unsupported OAuth provider.")
    if prov == "google" and not settings.google_oauth_configured():
        raise HTTPException(status_code=503, detail="Google OAuth is not configured on this server yet.")
    if prov == "github" and not settings.github_oauth_configured():
        raise HTTPException(status_code=503, detail="GitHub OAuth is not configured on this server yet.")

    state_nonce = secrets.token_urlsafe(32)
    verifier, challenge = generate_pkce_pair()
    base = settings.get_oauth_base_url()
    callback_url = f"{base}/api/v1/auth/oauth/{prov}/callback"
    state_jwt = create_signed_ephemeral_token(
        {"nonce": state_nonce, "provider": prov, "verifier": verifier, "mode": mode if mode in {"login", "register"} else "login"},
        ttl_seconds=600,
        typ="oauth_state",
    )

    if prov == "google":
        auth_url = "https://accounts.google.com/o/oauth2/v2/auth?" + urlencode(
            {
                "client_id": settings.oauth_google_client_id.strip(),
                "redirect_uri": callback_url,
                "response_type": "code",
                "scope": "openid email profile",
                "state": state_nonce,
                "code_challenge": challenge,
                "code_challenge_method": "S256",
                "prompt": "select_account",
            }
        )
    else:
        auth_url = "https://github.com/login/oauth/authorize?" + urlencode(
            {
                "client_id": settings.oauth_github_client_id.strip(),
                "redirect_uri": callback_url,
                "scope": "read:user user:email",
                "state": state_nonce,
                "code_challenge": challenge,
                "code_challenge_method": "S256",
            }
        )

    redirect = RedirectResponse(url=auth_url, status_code=302)
    redirect.set_cookie(
        key=_OAUTH_COOKIE_NAME,
        value=state_jwt,
        httponly=True,
        samesite="lax",
        secure=_cookie_secure(),
        max_age=600,
        path="/",
    )
    return redirect


@router.get("/oauth/{provider}/callback")
def oauth_callback(
    provider: str,
    request: Request,
    code: Optional[str] = Query(default=None),
    state: Optional[str] = Query(default=None),
    error: Optional[str] = Query(default=None),
    db: Session = Depends(get_db),
):
    settings = get_settings()
    base = settings.get_oauth_base_url()
    prov = provider.strip().lower()
    if error or not code or not state or prov not in {"google", "github"}:
        return RedirectResponse(url=f"{base}/auth?oauth_error=cancelled_or_invalid", status_code=302)

    cookie_val = request.cookies.get(_OAUTH_COOKIE_NAME)
    saved = decode_ephemeral_token(cookie_val or "", expected_typ="oauth_state")
    if (
        not saved
        or saved.get("provider") != prov
        or not hmac.compare_digest(str(saved.get("nonce", "")), state)
    ):
        return RedirectResponse(url=f"{base}/auth?oauth_error=state_mismatch", status_code=302)

    callback_url = f"{base}/api/v1/auth/oauth/{prov}/callback"
    verifier = str(saved.get("verifier", ""))
    provider_uid = ""
    email = ""
    full_name = ""
    email_verified = False

    try:
        if prov == "google":
            tok_res = httpx.post(
                "https://oauth2.googleapis.com/token",
                data={
                    "client_id": settings.oauth_google_client_id.strip(),
                    "client_secret": settings.oauth_google_client_secret.strip(),
                    "code": code,
                    "code_verifier": verifier,
                    "grant_type": "authorization_code",
                    "redirect_uri": callback_url,
                },
                timeout=12.0,
            )
            if tok_res.status_code != 200:
                return RedirectResponse(url=f"{base}/auth?oauth_error=token_exchange_failed", status_code=302)
            access_tok = tok_res.json().get("access_token", "")
            info_res = httpx.get(
                "https://openidconnect.googleapis.com/v1/userinfo",
                headers={"Authorization": f"Bearer {access_tok}"},
                timeout=12.0,
            )
            if info_res.status_code != 200:
                return RedirectResponse(url=f"{base}/auth?oauth_error=profile_failed", status_code=302)
            info = info_res.json()
            provider_uid = str(info.get("sub", ""))
            email = str(info.get("email", "")).strip().lower()
            full_name = str(info.get("name", "")).strip() or email.split("@")[0]
            email_verified = bool(info.get("email_verified", False))
        else:
            tok_res = httpx.post(
                "https://github.com/login/oauth/access_token",
                headers={"Accept": "application/json"},
                data={
                    "client_id": settings.oauth_github_client_id.strip(),
                    "client_secret": settings.oauth_github_client_secret.strip(),
                    "code": code,
                    "code_verifier": verifier,
                    "redirect_uri": callback_url,
                },
                timeout=12.0,
            )
            if tok_res.status_code != 200:
                return RedirectResponse(url=f"{base}/auth?oauth_error=token_exchange_failed", status_code=302)
            access_tok = tok_res.json().get("access_token", "")
            hdr = {"Authorization": f"Bearer {access_tok}", "Accept": "application/vnd.github+json"}
            u_res = httpx.get("https://api.github.com/user", headers=hdr, timeout=12.0)
            if u_res.status_code != 200:
                return RedirectResponse(url=f"{base}/auth?oauth_error=profile_failed", status_code=302)
            u_info = u_res.json()
            provider_uid = str(u_info.get("id", ""))
            full_name = str(u_info.get("name") or u_info.get("login") or "Learner").strip()
            e_res = httpx.get("https://api.github.com/user/emails", headers=hdr, timeout=12.0)
            if e_res.status_code == 200 and isinstance(e_res.json(), list):
                emails = e_res.json()
                primary = next((e for e in emails if e.get("primary") and e.get("verified")), None)
                fallback = next((e for e in emails if e.get("verified")), None)
                chosen = primary or fallback
                if chosen:
                    email = str(chosen.get("email", "")).strip().lower()
                    email_verified = True
    except Exception:
        return RedirectResponse(url=f"{base}/auth?oauth_error=provider_unreachable", status_code=302)

    if not provider_uid or not email or not email_verified:
        return RedirectResponse(url=f"{base}/auth?oauth_error=unverified_email", status_code=302)

    link = (
        db.query(OAuthAccount)
        .filter(OAuthAccount.provider == prov, OAuthAccount.provider_user_id == provider_uid)
        .first()
    )
    user: Optional[User] = None
    if link:
        user = db.query(User).filter(User.id == link.user_id).first()
    if not user:
        user = db.query(User).filter(User.email == email).first()
        if not user:
            # Create standard student account with high-entropy random password (OAuth-only login unless reset)
            user = User(
                email=email,
                full_name=full_name[:120] or "Learner",
                password_hash=hash_password(secrets.token_urlsafe(32)[:64]),
                role="student",
                learner_level="beginner",
                last_active_at=datetime.now(timezone.utc),
            )
            db.add(user)
            db.flush()
        db.add(
            OAuthAccount(
                user_id=user.id,
                provider=prov,
                provider_user_id=provider_uid,
                provider_email=email,
                email_verified=email_verified,
            )
        )

    if getattr(user, "account_status", "active") != "active":
        db.rollback()
        return RedirectResponse(url=f"{base}/auth?oauth_error=account_suspended", status_code=302)

    user.last_active_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(user)

    token, _, _ = create_access_token(user.id, user.email, user.token_version or 0)
    redirect = RedirectResponse(url=f"{base}/dashboard", status_code=302)
    _set_auth_cookie(redirect, token)
    redirect.delete_cookie(key=_OAUTH_COOKIE_NAME, path="/", samesite="lax", httponly=True, secure=_cookie_secure())
    return redirect


@router.post("/logout")
def logout(
    request: Request,
    response: Response,
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(bearer_scheme),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    raw_token = extract_raw_token(request, credentials)
    if raw_token:
        payload = decode_token(raw_token)
        jti = payload.get("jti")
        exp_ts = payload.get("exp")
        expires_at = datetime.fromtimestamp(exp_ts, tz=timezone.utc) if isinstance(exp_ts, (int, float)) else None
        prune_expired_revoked_tokens(db)
        if jti and not db.query(RevokedToken).filter(RevokedToken.jti == jti).first():
            db.add(RevokedToken(jti=jti, expires_at=expires_at))
            try:
                db.commit()
            except IntegrityError:
                db.rollback()
        else:
            db.commit()
    _clear_auth_cookie(response)
    return {"status": "logged_out", "user_id": current_user.id}


@router.get("/me")
def get_me(current_user: User = Depends(get_current_user)):
    return {"user": _user_dict(current_user)}


@router.patch("/me")
def update_me(
    payload: ProfileUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if payload.full_name is not None:
        cleaned = payload.full_name.strip()
        if len(cleaned) < 2:
            raise HTTPException(status_code=422, detail="Full name must be at least 2 characters.")
        current_user.full_name = cleaned
    if payload.learner_level is not None:
        if payload.learner_level not in _VALID_LEVELS:
            raise HTTPException(
                status_code=422,
                detail="learner_level must be one of: beginner, intermediate, advanced.",
            )
        current_user.learner_level = payload.learner_level
    if payload.public_passport_enabled is not None:
        current_user.public_passport_enabled = payload.public_passport_enabled
    db.commit()
    db.refresh(current_user)
    return {"user": _user_dict(current_user)}
