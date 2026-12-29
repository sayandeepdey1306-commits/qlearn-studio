"""Authentication, password hashing (bcrypt), JWT handling, HttpOnly cookies, TOTP MFA, PKCE, and RBAC."""

import base64
from datetime import datetime, timedelta, timezone
import hashlib
import hmac
import secrets
import struct
import time
from typing import Optional
from urllib.parse import urlparse
import uuid
import bcrypt
import jwt
from fastapi import Depends, HTTPException, Request, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.database import get_db
from app.models.models import User, RevokedToken

bearer_scheme = HTTPBearer(auto_error=False)

MAX_PASSWORD_UTF8_BYTES = 72
_DUMMY_BCRYPT_HASH = bcrypt.hashpw(b"qlearn-timing-defense-dummy-pass", bcrypt.gensalt(rounds=12)).decode("utf-8")


def hash_password(password: str) -> str:
    pw_bytes = password.encode("utf-8")
    if len(pw_bytes) > MAX_PASSWORD_UTF8_BYTES:
        raise ValueError(f"Password must not exceed {MAX_PASSWORD_UTF8_BYTES} UTF-8 bytes.")
    salt = bcrypt.gensalt(rounds=12)
    return bcrypt.hashpw(pw_bytes, salt).decode("utf-8")


def verify_password(plain_password: str, hashed_password: str) -> bool:
    try:
        pw_bytes = plain_password.encode("utf-8")
        if len(pw_bytes) > MAX_PASSWORD_UTF8_BYTES:
            return False
        return bcrypt.checkpw(pw_bytes, hashed_password.encode("utf-8"))
    except Exception:
        return False


def dummy_verify_password(plain_password: str) -> None:
    """Constant-effort dummy bcrypt verification to mitigate login email timing enumeration."""
    try:
        pw_bytes = (plain_password or "x").encode("utf-8")
        if len(pw_bytes) > MAX_PASSWORD_UTF8_BYTES:
            pw_bytes = pw_bytes[:MAX_PASSWORD_UTF8_BYTES]
        bcrypt.checkpw(pw_bytes, _DUMMY_BCRYPT_HASH.encode("utf-8"))
    except Exception:
        pass


def _totp_enc_key() -> bytes:
    settings = get_settings()
    raw = (settings.totp_encryption_key.strip() or settings.jwt_secret_key or "").encode("utf-8")
    return hashlib.sha256(b"qlearn-totp-enc-v1:" + raw).digest()


def _keystream(key: bytes, nonce: bytes, length: int) -> bytes:
    out = bytearray()
    counter = 0
    while len(out) < length:
        out.extend(hmac.new(key, nonce + struct.pack(">I", counter), hashlib.sha256).digest())
        counter += 1
    return bytes(out[:length])


def encrypt_totp_secret(secret_b32: str) -> str:
    """Encrypt TOTP secret at rest using pure-stdlib SHA-256 CTR + HMAC-SHA256 (Encrypt-then-MAC)."""
    key = _totp_enc_key()
    enc_key = hashlib.sha256(b"enc:" + key).digest()
    mac_key = hashlib.sha256(b"mac:" + key).digest()
    nonce = secrets.token_bytes(16)
    plain = secret_b32.strip().upper().encode("ascii")
    stream = _keystream(enc_key, nonce, len(plain))
    ct = bytes(a ^ b for a, b in zip(plain, stream))
    tag = hmac.new(mac_key, nonce + ct, hashlib.sha256).digest()[:16]
    blob = base64.urlsafe_b64encode(nonce + tag + ct).decode("ascii").rstrip("=")
    return f"enc:v1:{blob}"


def decrypt_totp_secret(stored: str) -> str:
    """Decrypt an encrypted TOTP secret (backward-compatible with legacy plaintext base32)."""
    if not stored:
        return ""
    if not stored.startswith("enc:v1:"):
        return stored
    blob_b64 = stored[len("enc:v1:") :]
    blob_b64 += "=" * ((4 - len(blob_b64) % 4) % 4)
    blob = base64.urlsafe_b64decode(blob_b64.encode("ascii"))
    if len(blob) < 33:
        raise ValueError("Corrupted encrypted TOTP secret.")
    nonce, tag, ct = blob[:16], blob[16:32], blob[32:]
    key = _totp_enc_key()
    enc_key = hashlib.sha256(b"enc:" + key).digest()
    mac_key = hashlib.sha256(b"mac:" + key).digest()
    expected_tag = hmac.new(mac_key, nonce + ct, hashlib.sha256).digest()[:16]
    if not hmac.compare_digest(tag, expected_tag):
        raise ValueError("TOTP secret integrity verification failed.")
    stream = _keystream(enc_key, nonce, len(ct))
    return bytes(a ^ b for a, b in zip(ct, stream)).decode("ascii")


def hash_secret_code(code: str, purpose: str = "password-reset") -> str:
    settings = get_settings()
    key = (settings.jwt_secret_key or "").encode("utf-8")
    msg = f"qlearn:{purpose}:{code}".encode("utf-8")
    return hmac.new(key, msg, hashlib.sha256).hexdigest()


def generate_pkce_pair() -> tuple[str, str]:
    verifier = secrets.token_urlsafe(48)
    digest = hashlib.sha256(verifier.encode("ascii")).digest()
    challenge = base64.urlsafe_b64encode(digest).rstrip(b"=").decode("ascii")
    return verifier, challenge


def generate_totp_secret() -> str:
    return base64.b32encode(secrets.token_bytes(20)).decode("ascii").rstrip("=")


def _totp_at(secret_b32: str, counter: int) -> str:
    padded = secret_b32.strip().upper().replace(" ", "")
    padded += "=" * ((8 - len(padded) % 8) % 8)
    key = base64.b32decode(padded, casefold=True)
    msg = struct.pack(">Q", counter)
    digest = hmac.new(key, msg, hashlib.sha1).digest()
    offset = digest[-1] & 0x0F
    code_int = (struct.unpack(">I", digest[offset : offset + 4])[0] & 0x7FFFFFFF) % 1_000_000
    return f"{code_int:06d}"


def verify_totp_step(
    secret_b32: str,
    code: str,
    window: int = 1,
    last_used_step: Optional[int] = None,
) -> Optional[int]:
    """Verify RFC 6238 TOTP and return the matched 30s counter step (enforces replay protection)."""
    if not secret_b32 or not code or not code.strip().isdigit() or len(code.strip()) != 6:
        return None
    now_step = int(time.time()) // 30
    cleaned = code.strip()
    matched: Optional[int] = None
    for offset in range(-window, window + 1):
        step = now_step + offset
        if hmac.compare_digest(_totp_at(secret_b32, step), cleaned):
            matched = step
    if matched is None:
        return None
    if last_used_step is not None and matched <= last_used_step:
        return None
    return matched


def verify_totp_code(secret_b32: str, code: str, window: int = 1) -> bool:
    return verify_totp_step(secret_b32, code, window=window) is not None


def totp_provisioning_uri(secret_b32: str, email: str, issuer: str = "QLearn AI") -> str:
    from urllib.parse import quote

    return f"otpauth://totp/{quote(issuer)}:{quote(email)}?secret={secret_b32}&issuer={quote(issuer)}&digits=6&period=30"


def create_signed_ephemeral_token(payload: dict, ttl_seconds: int = 600, typ: str = "oauth_state") -> str:
    settings = get_settings()
    now = datetime.now(timezone.utc)
    body = {
        **payload,
        "iss": "qlearn-ai",
        "aud": "qlearn-ai-api",
        "typ": typ,
        "iat": int(now.timestamp()),
        "exp": int((now + timedelta(seconds=ttl_seconds)).timestamp()),
    }
    return jwt.encode(body, settings.jwt_secret_key, algorithm=settings.jwt_algorithm)


def decode_ephemeral_token(token: str, expected_typ: str) -> Optional[dict]:
    settings = get_settings()
    try:
        decoded = jwt.decode(
            token,
            settings.jwt_secret_key,
            algorithms=[settings.jwt_algorithm],
            issuer="qlearn-ai",
            audience="qlearn-ai-api",
            options={"require": ["exp", "iss", "aud", "iat", "typ"]},
        )
        if decoded.get("typ") != expected_typ:
            return None
        return decoded
    except Exception:
        return None


def create_access_token(user_id: str, email: str, token_version: int = 0) -> tuple[str, str, datetime]:
    settings = get_settings()
    jti = str(uuid.uuid4())
    now = datetime.now(timezone.utc)
    expires = now + timedelta(minutes=settings.jwt_expire_minutes)
    payload = {
        "sub": user_id,
        "email": email,
        "jti": jti,
        "ver": int(token_version),
        "iss": "qlearn-ai",
        "aud": "qlearn-ai-api",
        "typ": "access",
        "iat": int(now.timestamp()),
        "exp": int(expires.timestamp()),
    }
    token = jwt.encode(payload, settings.jwt_secret_key, algorithm=settings.jwt_algorithm)
    return token, jti, expires


def decode_token(token: str) -> dict:
    settings = get_settings()
    try:
        decoded = jwt.decode(
            token,
            settings.jwt_secret_key,
            algorithms=[settings.jwt_algorithm],
            issuer="qlearn-ai",
            audience="qlearn-ai-api",
            options={"require": ["exp", "sub", "jti", "iss", "aud", "iat"]},
        )
        if decoded.get("typ") != "access":
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid token type.",
            )
        return decoded
    except jwt.ExpiredSignatureError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication token has expired.",
        )
    except jwt.InvalidTokenError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid authentication token.",
        )


def _verify_cookie_csrf_origin(request: Request) -> None:
    """Enforce Origin/Referer allowlist when mutating requests authenticate via cookie."""
    if request.method in {"GET", "HEAD", "OPTIONS"}:
        return
    settings = get_settings()
    allowed = {o.strip().rstrip("/") for o in settings.cors_origins.split(",") if o.strip()}
    origin = request.headers.get("origin")
    if origin:
        if origin.rstrip("/") not in allowed:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Cross-origin cookie request rejected.",
            )
        return
    referer = request.headers.get("referer")
    if referer:
        parsed = urlparse(referer)
        ref_origin = f"{parsed.scheme}://{parsed.netloc}".rstrip("/")
        if ref_origin not in allowed:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Cross-origin cookie request rejected.",
            )
        return
    # In non-development environments, reject mutating cookie requests with neither Origin nor Referer
    if settings.environment.lower() not in {"development", "dev", "test", "testing"}:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Missing origin header on cookie-authenticated request.",
        )


def extract_raw_token(
    request: Request,
    credentials: Optional[HTTPAuthorizationCredentials],
) -> Optional[str]:
    """Extract JWT from Authorization Bearer header first, then HttpOnly session cookie."""
    if credentials is not None and credentials.credentials:
        return credentials.credentials
    settings = get_settings()
    cookie_token = request.cookies.get(settings.auth_cookie_name)
    return cookie_token or None


def prune_expired_revoked_tokens(db: Session) -> None:
    """Remove expired token entries from revoked_tokens to prevent unbounded growth."""
    now = datetime.now(timezone.utc)
    db.query(RevokedToken).filter(
        RevokedToken.expires_at.is_not(None),
        RevokedToken.expires_at < now,
    ).delete(synchronize_session=False)


def get_current_user(
    request: Request,
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> User:
    raw_token = extract_raw_token(request, credentials)
    if not raw_token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required.",
        )
    if credentials is None or not credentials.credentials:
        _verify_cookie_csrf_origin(request)
    payload = decode_token(raw_token)
    jti = payload.get("jti")
    if not jti:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid authentication token (missing token identifier).",
        )
    if db.query(RevokedToken).filter(RevokedToken.jti == jti).first():
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token has been revoked. Please log in again.",
        )
    user = db.query(User).filter(User.id == payload.get("sub")).first()
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User account not found.",
        )
    token_ver = int(payload.get("ver", 0))
    if int(getattr(user, "token_version", 0) or 0) != token_ver:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Session invalidated. Please sign in again.",
        )
    if getattr(user, "account_status", "active") != "active":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="This account is currently inactive or suspended.",
        )
    return user


def get_optional_user(
    request: Request,
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> Optional[User]:
    raw_token = extract_raw_token(request, credentials)
    if not raw_token:
        return None
    try:
        return get_current_user(request=request, credentials=credentials, db=db)
    except HTTPException:
        return None


def require_admin(current_user: User = Depends(get_current_user)) -> User:
    if current_user.role != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Administrator access required.",
        )
    return current_user
