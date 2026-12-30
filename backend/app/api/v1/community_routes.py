"""Public community endpoints: Support tickets, Platform requests, Active announcements, Consent-gated analytics."""

from datetime import datetime, timedelta, timezone
import re
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy import and_, asc, desc, func, or_
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user, get_optional_user
from app.models.models import (
    AnalyticsEvent,
    Announcement,
    PlatformRequest,
    RequestHistory,
    SupportTicket,
    User,
)

router = APIRouter(tags=["Support & Community"])

_EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
_SUPPORT_CATEGORIES = {"general", "technical", "account", "curriculum", "bug", "privacy"}
_REQUEST_TYPES = {
    "faculty_verification",
    "institutional_pilot",
    "account_assistance",
    "feature_request",
    "other",
}
_ANALYTICS_EVENTS = {
    "page_view",
    "circuit_simulated",
    "code_parsed",
    "lesson_opened",
    "quiz_started",
    "algorithm_viewed",
    "support_submitted",
    "request_submitted",
}


class SupportCreateRequest(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    email: str = Field(min_length=5, max_length=255)
    category: str = Field(default="general", max_length=64)
    subject: str = Field(min_length=3, max_length=200)
    message: str = Field(min_length=10, max_length=4000)
    website: str = Field(default="", max_length=200)  # honeypot bot trap


class PlatformRequestCreate(BaseModel):
    requester_name: str = Field(min_length=2, max_length=120)
    requester_email: str = Field(min_length=5, max_length=255)
    request_type: str = Field(default="other", max_length=64)
    subject: str = Field(min_length=3, max_length=200)
    details: str = Field(min_length=10, max_length=4000)
    priority: str = Field(default="normal", max_length=16)
    website: str = Field(default="", max_length=200)  # honeypot bot trap


class AnalyticsEventCreate(BaseModel):
    event_name: str = Field(min_length=2, max_length=64)
    path: str = Field(default="/", max_length=255)
    properties: dict = Field(default_factory=dict)


@router.post("/support", status_code=status.HTTP_201_CREATED)
def submit_support_ticket(
    payload: SupportCreateRequest,
    current_user: Optional[User] = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    # Silently drop automated bot submissions filling the hidden honeypot field
    if payload.website.strip():
        return {"status": "received", "ticket_ref": "accepted"}

    email = payload.email.strip().lower()
    if not _EMAIL_RE.match(email):
        raise HTTPException(status_code=422, detail="Please enter a valid email address.")
    category = payload.category.strip().lower()
    if category not in _SUPPORT_CATEGORIES:
        category = "general"

    # Prevent rapid accidental duplicate submissions (60s window)
    dup_cutoff = datetime.now(timezone.utc) - timedelta(seconds=60)
    existing = (
        db.query(SupportTicket)
        .filter(
            SupportTicket.email == email,
            SupportTicket.subject == payload.subject.strip(),
            SupportTicket.message == payload.message.strip(),
            SupportTicket.created_at >= dup_cutoff,
        )
        .first()
    )
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Duplicate support ticket detected (Reference: {existing.id[:8].upper()}). Please wait a minute before resubmitting.",
        )

    ticket = SupportTicket(
        user_id=current_user.id if current_user else None,
        name=payload.name.strip(),
        email=email,
        category=category,
        subject=payload.subject.strip(),
        message=payload.message.strip(),
        status="open",
    )
    db.add(ticket)
    db.commit()
    db.refresh(ticket)
    return {
        "status": "received",
        "ticket_id": ticket.id,
        "ticket_ref": ticket.id[:8].upper(),
        "message": "Your support message has been saved. An administrator will review it.",
    }


@router.get("/support/mine")
def list_my_support_tickets(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Return the authenticated user's own support tickets (strictly omits internal admin notes)."""
    rows = (
        db.query(SupportTicket)
        .filter(SupportTicket.user_id == current_user.id)
        .order_by(desc(SupportTicket.created_at))
        .limit(50)
        .all()
    )
    return {
        "tickets": [
            {
                "id": t.id,
                "ref": t.id[:8].upper(),
                "category": t.category,
                "subject": t.subject,
                "message": t.message,
                "status": t.status,
                "created_at": t.created_at.isoformat() if t.created_at else None,
                "updated_at": t.updated_at.isoformat() if t.updated_at else None,
            }
            for t in rows
        ]
    }


@router.post("/requests", status_code=status.HTTP_201_CREATED)
def submit_platform_request(
    payload: PlatformRequestCreate,
    current_user: Optional[User] = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    if payload.website.strip():
        return {"status": "received", "request_ref": "accepted"}

    email = payload.requester_email.strip().lower()
    if not _EMAIL_RE.match(email):
        raise HTTPException(status_code=422, detail="Please enter a valid email address.")
    req_type = payload.request_type.strip().lower()
    if req_type not in _REQUEST_TYPES:
        raise HTTPException(
            status_code=422,
            detail=f"request_type must be one of: {', '.join(sorted(_REQUEST_TYPES))}.",
        )
    priority = payload.priority.strip().lower()
    if priority not in {"low", "normal", "high"}:
        priority = "normal"

    # Prevent rapid accidental duplicate submissions (60s window)
    dup_cutoff = datetime.now(timezone.utc) - timedelta(seconds=60)
    existing = (
        db.query(PlatformRequest)
        .filter(
            PlatformRequest.requester_email == email,
            PlatformRequest.subject == payload.subject.strip(),
            PlatformRequest.details == payload.details.strip(),
            PlatformRequest.created_at >= dup_cutoff,
        )
        .first()
    )
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Duplicate request detected (Reference: {existing.id[:8].upper()}). Please wait a minute before resubmitting.",
        )

    req = PlatformRequest(
        user_id=current_user.id if current_user else None,
        requester_name=payload.requester_name.strip(),
        requester_email=email,
        request_type=req_type,
        subject=payload.subject.strip(),
        details=payload.details.strip(),
        status="pending",
        priority=priority,
    )
    db.add(req)
    db.flush()
    db.add(
        RequestHistory(
            request_id=req.id,
            actor_user_id=current_user.id if current_user else None,
            from_status=None,
            to_status="pending",
            note="Request submitted.",
        )
    )
    db.commit()
    db.refresh(req)
    return {
        "status": "received",
        "request_id": req.id,
        "request_ref": req.id[:8].upper(),
        "message": "Your request has been submitted for administrator review.",
    }


@router.get("/requests/mine")
def list_my_platform_requests(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Return the authenticated user's own requests and public status timeline (omits internal notes)."""
    rows = (
        db.query(PlatformRequest)
        .filter(PlatformRequest.user_id == current_user.id)
        .order_by(desc(PlatformRequest.created_at))
        .limit(50)
        .all()
    )
    req_ids = [r.id for r in rows]
    history_map: dict[str, list[dict]] = {}
    if req_ids:
        hist_rows = (
            db.query(RequestHistory)
            .filter(RequestHistory.request_id.in_(req_ids))
            .order_by(asc(RequestHistory.created_at))
            .all()
        )
        for h in hist_rows:
            history_map.setdefault(h.request_id, []).append(
                {
                    "id": h.id,
                    "from_status": h.from_status,
                    "to_status": h.to_status,
                    "note": h.note,
                    "created_at": h.created_at.isoformat() if h.created_at else None,
                }
            )
    return {
        "requests": [
            {
                "id": r.id,
                "ref": r.id[:8].upper(),
                "request_type": r.request_type,
                "subject": r.subject,
                "details": r.details,
                "status": r.status,
                "priority": r.priority,
                "created_at": r.created_at.isoformat() if r.created_at else None,
                "updated_at": r.updated_at.isoformat() if r.updated_at else None,
                "history": history_map.get(r.id, []),
            }
            for r in rows
        ]
    }


def active_announcements_filter(now: datetime):
    """Shared SQLAlchemy filter for publicly active announcements (used by public API & admin overview)."""
    return and_(
        or_(
            Announcement.status == "published",
            and_(
                Announcement.status == "scheduled",
                Announcement.scheduled_for.is_not(None),
                Announcement.scheduled_for <= now,
            ),
        ),
        or_(Announcement.expires_at.is_(None), Announcement.expires_at > now),
    )


@router.get("/announcements")
def list_active_announcements(db: Session = Depends(get_db)):
    now = datetime.now(timezone.utc)
    rows = (
        db.query(Announcement)
        .filter(active_announcements_filter(now))
        .order_by(
            desc(Announcement.priority),
            desc(func.coalesce(Announcement.published_at, Announcement.scheduled_for, Announcement.created_at)),
        )
        .limit(10)
        .all()
    )
    return {
        "announcements": [
            {
                "id": a.id,
                "title": a.title,
                "content": a.content,
                "category": a.category,
                "priority": a.priority,
                "published_at": a.published_at.isoformat() if a.published_at else None,
                "expires_at": a.expires_at.isoformat() if a.expires_at else None,
            }
            for a in rows
        ]
    }


@router.post("/analytics/event", status_code=status.HTTP_202_ACCEPTED)
def track_analytics_event(
    payload: AnalyticsEventCreate,
    current_user: Optional[User] = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    name = payload.event_name.strip().lower()
    if name not in _ANALYTICS_EVENTS:
        raise HTTPException(status_code=422, detail="Unsupported analytics event name.")
    path = payload.path.strip()[:255]
    if not path.startswith("/"):
        path = "/"
    # Strict allowlist of non-PII analytics property keys
    _ALLOWED_PROP_KEYS = {"lang", "mode", "slug", "category", "step", "source", "view", "qubits", "difficulty"}
    safe_props: dict = {}
    for k, v in list(payload.properties.items())[:8]:
        lk = str(k).strip().lower()[:32]
        if lk not in _ALLOWED_PROP_KEYS:
            continue
        if isinstance(v, (str, int, float, bool)) or v is None:
            safe_props[lk] = v[:80] if isinstance(v, str) else v

    db.add(
        AnalyticsEvent(
            user_id=current_user.id if current_user else None,
            event_name=name,
            path=path,
            properties_json=safe_props,
        )
    )
    db.commit()
    return {"accepted": True}
