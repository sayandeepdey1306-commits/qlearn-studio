"""Tests for v2 master transformation backend features: RBAC admin, support, requests, announcements, recovery, OAuth, MFA, heartbeat."""

from datetime import datetime, timedelta, timezone
import hmac
import hashlib
import os

from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.core.config import get_settings
from app.core.database import Base, get_db
from app.core.security import _totp_at, hash_password, hash_secret_code
from app.main import create_app, reset_rate_limiter
from app.models.models import (
    AdminAuditLog,
    Announcement,
    PasswordResetToken,
    PlatformRequest,
    SupportTicket,
    User,
)


def _make_client(tmp_path):
    db_file = tmp_path / "v2_test.db"
    engine = create_engine(f"sqlite:///{db_file}", connect_args={"check_same_thread": False})
    SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    Base.metadata.create_all(bind=engine)

    app = create_app()

    def override_db():
        db = SessionLocal()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_db
    reset_rate_limiter()
    return TestClient(app), SessionLocal


def _create_user(SessionLocal, email: str, role: str = "student", name: str = "Test User", password: str = "StrongPass123!"):
    db = SessionLocal()
    try:
        u = User(
            email=email,
            full_name=name,
            password_hash=hash_password(password),
            role=role,
            learner_level="beginner",
            account_status="active",
        )
        db.add(u)
        db.commit()
        db.refresh(u)
        return u.id
    finally:
        db.close()


def test_support_and_requests_lifecycle_with_honeypot(tmp_path):
    client, SessionLocal = _make_client(tmp_path)

    # Honeypot bot drop (must not persist row)
    bot_res = client.post(
        "/api/v1/support",
        json={
            "name": "Bot",
            "email": "bot@example.com",
            "subject": "Spam subject",
            "message": "Buy something right now spam message",
            "website": "https://spam.invalid",
        },
    )
    assert bot_res.status_code == 201
    db = SessionLocal()
    assert db.query(SupportTicket).count() == 0
    db.close()

    # Real support ticket
    res = client.post(
        "/api/v1/support",
        json={
            "name": "Maya Rao",
            "email": "maya@example.edu",
            "category": "technical",
            "subject": "Circuit Lab question",
            "message": "How do I reset a rotation gate angle back to pi/2?",
        },
    )
    assert res.status_code == 201
    ticket_id = res.json()["ticket_id"]

    # Real platform request
    rres = client.post(
        "/api/v1/requests",
        json={
            "requester_name": "Prof. K. Nair",
            "requester_email": "knair@university.edu",
            "request_type": "faculty_verification",
            "subject": "Verify institutional faculty account",
            "details": "Requesting instructor console access for Quantum 101 cohort.",
            "priority": "high",
        },
    )
    assert rres.status_code == 201
    req_id = rres.json()["request_id"]

    # Student cannot access admin endpoints
    _create_user(SessionLocal, "student@example.edu", role="student")
    s_login = client.post("/api/v1/auth/login", json={"email": "student@example.edu", "password": "StrongPass123!"})
    s_tok = s_login.json()["access_token"]
    assert client.get("/api/v1/admin/overview", headers={"Authorization": f"Bearer {s_tok}"}).status_code == 403
    assert client.get("/api/v1/admin/requests", headers={"Authorization": f"Bearer {s_tok}"}).status_code == 403
    assert client.post("/api/v1/auth/admin/login", json={"email": "student@example.edu", "password": "StrongPass123!"}).status_code == 403

    # Instructor also cannot access admin endpoints
    _create_user(SessionLocal, "inst@example.edu", role="instructor", name="Same Name")
    _create_user(SessionLocal, "inst2@example.edu", role="instructor", name="Same Name")
    i_login = client.post("/api/v1/auth/login", json={"email": "inst@example.edu", "password": "StrongPass123!"})
    i_tok = i_login.json()["access_token"]
    assert client.get("/api/v1/admin/overview", headers={"Authorization": f"Bearer {i_tok}"}).status_code == 403

    # Admin login + MFA setup/enable + re-login
    _create_user(SessionLocal, "owner-admin@example.edu", role="admin", name="Site Admin")
    a_login = client.post("/api/v1/auth/admin/login", json={"email": "owner-admin@example.edu", "password": "StrongPass123!"})
    assert a_login.status_code == 200
    a_tok = a_login.json()["access_token"]
    a_hdr = {"Authorization": f"Bearer {a_tok}"}

    mfa_setup = client.post("/api/v1/auth/admin/mfa/setup", headers=a_hdr)
    assert mfa_setup.status_code == 200
    secret = mfa_setup.json()["secret"]
    step = int(datetime.now(timezone.utc).timestamp()) // 30
    assert client.post("/api/v1/auth/admin/mfa/enable", headers=a_hdr, json={"totp_code": _totp_at(secret, step)}).status_code == 200

    # Admin login now requires valid TOTP
    assert client.post("/api/v1/auth/admin/login", json={"email": "owner-admin@example.edu", "password": "StrongPass123!"}).status_code == 401
    a_login_mfa = client.post(
        "/api/v1/auth/admin/login",
        json={"email": "owner-admin@example.edu", "password": "StrongPass123!", "totp_code": _totp_at(secret, step)},
    )
    assert a_login_mfa.status_code == 200

    # Overview counts match real rows
    ov = client.get("/api/v1/admin/overview", headers=a_hdr)
    assert ov.status_code == 200
    assert ov.json()["counts"]["pending_requests"] == 1
    assert ov.json()["counts"]["open_support_tickets"] == 1
    assert ov.json()["counts"]["faculty_total"] == 2

    # Duplicate faculty name flagged for review
    fac = client.get("/api/v1/admin/faculty", headers=a_hdr).json()["faculty"]
    assert all(f["duplicate_name_warning"] for f in fac)

    # Update request status + verify history persisted
    upd = client.patch(
        f"/api/v1/admin/requests/{req_id}",
        headers=a_hdr,
        json={"status": "approved", "history_note": "Verified department directory.", "internal_notes": "Approved"},
    )
    assert upd.status_code == 200
    detail = client.get(f"/api/v1/admin/requests/{req_id}", headers=a_hdr).json()
    assert detail["request"]["status"] == "approved"
    assert len(detail["history"]) == 2
    assert detail["history"][-1]["to_status"] == "approved"

    # Update support ticket
    assert client.patch(f"/api/v1/admin/support/{ticket_id}", headers=a_hdr, json={"status": "resolved"}).status_code == 200

    # Audit log contains actions without secrets
    logs = client.get("/api/v1/admin/audit-logs", headers=a_hdr).json()["logs"]
    assert len(logs) >= 4
    assert all("StrongPass123!" not in str(l) for l in logs)


def test_announcements_scheduling_and_expiry(tmp_path):
    client, SessionLocal = _make_client(tmp_path)
    _create_user(SessionLocal, "ann-admin@example.edu", role="admin")
    tok = client.post("/api/v1/auth/admin/login", json={"email": "ann-admin@example.edu", "password": "StrongPass123!"}).json()["access_token"]
    hdr = {"Authorization": f"Bearer {tok}"}

    # Starts empty — no fabricated announcements
    assert client.get("/api/v1/announcements").json()["announcements"] == []

    now = datetime.now(timezone.utc)
    # Published active
    client.post(
        "/api/v1/admin/announcements",
        headers=hdr,
        json={"title": "Active Notice", "content": "Real maintenance window complete.", "category": "info", "priority": 2, "status": "published"},
    )
    # Draft (hidden)
    client.post(
        "/api/v1/admin/announcements",
        headers=hdr,
        json={"title": "Draft Notice", "content": "Not yet published.", "category": "info", "priority": 1, "status": "draft"},
    )
    # Expired (hidden)
    client.post(
        "/api/v1/admin/announcements",
        headers=hdr,
        json={
            "title": "Expired Notice",
            "content": "Old notice already expired.",
            "category": "info",
            "priority": 3,
            "status": "published",
            "expires_at": (now - timedelta(hours=1)).isoformat(),
        },
    )
    # Scheduled future (hidden)
    client.post(
        "/api/v1/admin/announcements",
        headers=hdr,
        json={
            "title": "Future Notice",
            "content": "Upcoming release next week.",
            "category": "release",
            "priority": 2,
            "status": "scheduled",
            "scheduled_for": (now + timedelta(days=2)).isoformat(),
        },
    )

    pub = client.get("/api/v1/announcements").json()["announcements"]
    assert len(pub) == 1
    assert pub[0]["title"] == "Active Notice"


def test_password_reset_security_and_session_revocation(tmp_path):
    client, SessionLocal = _make_client(tmp_path)
    uid = _create_user(SessionLocal, "recover@example.edu", role="student")

    # Without email delivery configured, returns 503 and NEVER exposes any OTP
    fp = client.post("/api/v1/auth/forgot-password", json={"email": "recover@example.edu"})
    assert fp.status_code == 503
    assert "code" not in fp.json()

    # Login first to get active session token
    old_tok = client.post("/api/v1/auth/login", json={"email": "recover@example.edu", "password": "StrongPass123!"}).json()["access_token"]
    assert client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {old_tok}"}).status_code == 200

    # Insert hashed single-use token (simulating email-delivered code)
    db = SessionLocal()
    code = "482913"
    db.add(
        PasswordResetToken(
            user_id=uid,
            code_hash=hash_secret_code(code, purpose="password-reset"),
            attempts=0,
            max_attempts=5,
            expires_at=datetime.now(timezone.utc) + timedelta(minutes=10),
        )
    )
    db.commit()
    db.close()

    # Wrong code rejected
    assert client.post("/api/v1/auth/reset-password", json={"email": "recover@example.edu", "code": "000000", "new_password": "NewStrongPassword99!"}).status_code == 400
    # Valid code resets password
    ok = client.post("/api/v1/auth/reset-password", json={"email": "recover@example.edu", "code": code, "new_password": "NewStrongPassword99!"})
    assert ok.status_code == 200
    # Cannot reuse code
    assert client.post("/api/v1/auth/reset-password", json={"email": "recover@example.edu", "code": code, "new_password": "AnotherPassword99!"}).status_code == 400
    # Old JWT invalidated via token_version increment
    assert client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {old_tok}"}).status_code == 401
    # New password works
    assert client.post("/api/v1/auth/login", json={"email": "recover@example.edu", "password": "NewStrongPassword99!"}).status_code == 200


def test_oauth_providers_and_unconfigured_503(tmp_path):
    client, _ = _make_client(tmp_path)
    prov = client.get("/api/v1/auth/oauth/providers")
    assert prov.status_code == 200
    assert prov.json()["google"] is False
    assert prov.json()["github"] is False
    assert client.get("/api/v1/auth/oauth/google/start", follow_redirects=False).status_code == 503
    assert client.get("/api/v1/auth/oauth/github/start", follow_redirects=False).status_code == 503


def test_passport_verify_requires_digest_and_clean_references(tmp_path):
    client, SessionLocal = _make_client(tmp_path)
    refs = client.get("/api/v1/meta/references").json()
    assert "problem_statement_id" not in refs
    assert "team_name" not in refs
    assert "team_members" not in refs

    uid = _create_user(SessionLocal, "pass@example.edu", role="student")
    tok = client.post("/api/v1/auth/login", json={"email": "pass@example.edu", "password": "StrongPass123!"}).json()["access_token"]
    # Missing digest returns 400 instead of leaking valid digest
    assert client.get(f"/api/v1/passport/{uid}/verify", headers={"Authorization": f"Bearer {tok}"}).status_code == 400
    # Unauthenticated private passport returns 404 (prevents 403/404 enumeration)
    client.cookies.clear()
    assert client.get(f"/api/v1/passport/{uid}").status_code == 404


def test_heartbeat_and_analytics_consent_endpoint(tmp_path):
    client, SessionLocal = _make_client(tmp_path)
    _create_user(SessionLocal, "hb@example.edu", role="student")
    tok = client.post("/api/v1/auth/login", json={"email": "hb@example.edu", "password": "StrongPass123!"}).json()["access_token"]
    hb = client.post("/api/v1/auth/heartbeat", headers={"Authorization": f"Bearer {tok}"})
    assert hb.status_code == 200
    assert client.post("/api/v1/analytics/event", json={"event_name": "page_view", "path": "/learn", "properties": {"email": "strip@me.com", "lang": "en"}}).status_code == 202
    assert client.post("/api/v1/analytics/event", json={"event_name": "bad_event", "path": "/"}).status_code == 422
