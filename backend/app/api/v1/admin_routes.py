"""Administrator governance endpoints — strictly protected by server-side role == 'admin'."""

from collections import Counter
from datetime import datetime, timedelta, timezone
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel, Field
from sqlalchemy import asc, desc, func, or_
from sqlalchemy.orm import Session

from app.api.v1.community_routes import active_announcements_filter
from app.core.audit import record_admin_audit
from app.core.database import get_db
from app.core.security import require_admin
from app.models.models import (
    AdminAuditLog,
    Announcement,
    ChallengeAttempt,
    PlatformRequest,
    QuizAttempt,
    RequestHistory,
    SavedCircuit,
    SupportTicket,
    User,
    UserProgress,
)

router = APIRouter(prefix="/admin", tags=["Admin Console"])

_VALID_ROLES = {"student", "instructor", "admin"}
_VALID_STATUSES = {"active", "suspended", "disabled"}
_VALID_REQUEST_STATUSES = {"pending", "under_review", "approved", "rejected", "resolved"}
_VALID_TICKET_STATUSES = {"open", "in_progress", "resolved", "closed"}
_VALID_ANNOUNCEMENT_STATUSES = {"draft", "published", "unpublished", "scheduled", "expired"}
_VALID_ANNOUNCEMENT_CATS = {"info", "maintenance", "release", "event"}


def _presence_status(last_active: Optional[datetime], now: datetime) -> str:
    if last_active is None:
        return "offline"
    ts = last_active if last_active.tzinfo else last_active.replace(tzinfo=timezone.utc)
    delta = (now - ts).total_seconds()
    if delta <= 300:
        return "online"
    if delta <= 1800:
        return "recently_active"
    return "offline"


def _parse_iso(val: Optional[str]) -> Optional[datetime]:
    if not val or not val.strip():
        return None
    cleaned = val.strip().replace("Z", "+00:00")
    try:
        dt = datetime.fromisoformat(cleaned)
        return dt.astimezone(timezone.utc) if dt.tzinfo else dt.replace(tzinfo=timezone.utc)
    except ValueError:
        raise HTTPException(status_code=422, detail="Invalid ISO-8601 datetime format.")


def _validate_assigned_admin(db: Session, admin_id: Optional[str]) -> Optional[str]:
    if not admin_id or not admin_id.strip():
        return None
    aid = admin_id.strip()
    assignee = db.query(User).filter(User.id == aid, User.role == "admin").first()
    if not assignee:
        raise HTTPException(status_code=422, detail="Assigned administrator account not found.")
    return assignee.id


class AdminUserUpdate(BaseModel):
    role: Optional[str] = None
    account_status: Optional[str] = None
    faculty_verified: Optional[bool] = None
    faculty_flagged: Optional[bool] = None
    full_name: Optional[str] = Field(default=None, min_length=2, max_length=120)


class AdminRequestUpdate(BaseModel):
    status: Optional[str] = None
    priority: Optional[str] = None
    assigned_admin_id: Optional[str] = None
    internal_notes: Optional[str] = Field(default=None, max_length=4000)
    history_note: Optional[str] = Field(default=None, max_length=1000)


class AdminSupportUpdate(BaseModel):
    status: Optional[str] = None
    assigned_admin_id: Optional[str] = None
    internal_notes: Optional[str] = Field(default=None, max_length=4000)


class AnnouncementCreate(BaseModel):
    title: str = Field(min_length=3, max_length=160)
    content: str = Field(min_length=5, max_length=2000)
    category: str = Field(default="info", max_length=32)
    priority: int = Field(default=1, ge=1, le=3)
    status: str = Field(default="draft", max_length=32)
    scheduled_for: Optional[str] = None
    expires_at: Optional[str] = None


class AnnouncementUpdate(BaseModel):
    title: Optional[str] = Field(default=None, min_length=3, max_length=160)
    content: Optional[str] = Field(default=None, min_length=5, max_length=2000)
    category: Optional[str] = Field(default=None, max_length=32)
    priority: Optional[int] = Field(default=None, ge=1, le=3)
    status: Optional[str] = Field(default=None, max_length=32)
    scheduled_for: Optional[str] = None
    expires_at: Optional[str] = None


@router.get("/overview")
def admin_overview(
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    now = datetime.now(timezone.utc)
    online_cutoff = now - timedelta(minutes=5)
    recent_cutoff = now - timedelta(minutes=30)

    total_users = db.query(User).count()
    students = db.query(User).filter(User.role == "student").count()
    faculty_total = db.query(User).filter(User.role == "instructor").count()
    faculty_verified = (
        db.query(User).filter(User.role == "instructor", User.faculty_verified.is_(True)).count()
    )
    online_now = db.query(User).filter(User.last_active_at.is_not(None), User.last_active_at >= online_cutoff).count()
    recently_active = (
        db.query(User)
        .filter(
            User.last_active_at.is_not(None),
            User.last_active_at >= recent_cutoff,
            User.last_active_at < online_cutoff,
        )
        .count()
    )
    pending_requests = db.query(PlatformRequest).filter(PlatformRequest.status.in_(["pending", "under_review"])).count()
    open_tickets = db.query(SupportTicket).filter(SupportTicket.status.in_(["open", "in_progress"])).count()
    published_announcements = db.query(Announcement).filter(active_announcements_filter(now)).count()

    recent_logs = (
        db.query(AdminAuditLog)
        .order_by(desc(AdminAuditLog.created_at))
        .limit(8)
        .all()
    )

    return {
        "measured_at": now.isoformat(),
        "data_source": "live_database",
        "counts": {
            "total_users": total_users,
            "students": students,
            "faculty_total": faculty_total,
            "faculty_verified": faculty_verified,
            "online_now": online_now,
            "recently_active": recently_active,
            "pending_requests": pending_requests,
            "open_support_tickets": open_tickets,
            "published_announcements": published_announcements,
        },
        "recent_audit": [
            {
                "id": l.id,
                "actor_email": l.actor_email,
                "action": l.action,
                "target_type": l.target_type,
                "target_id": l.target_id,
                "outcome": l.outcome,
                "created_at": l.created_at.isoformat() if l.created_at else None,
            }
            for l in recent_logs
        ],
    }


@router.get("/users")
def admin_list_users(
    q: str = Query(default="", max_length=120),
    role: str = Query(default="", max_length=32),
    account_status: str = Query(default="", max_length=32),
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    now = datetime.now(timezone.utc)
    query = db.query(User)
    if q.strip():
        like = f"%{q.strip().lower()}%"
        query = query.filter(or_(func.lower(User.email).like(like), func.lower(User.full_name).like(like)))
    if role.strip() in _VALID_ROLES:
        query = query.filter(User.role == role.strip())
    if account_status.strip() in _VALID_STATUSES:
        query = query.filter(User.account_status == account_status.strip())

    total = query.count()
    users = query.order_by(desc(User.created_at)).offset(offset).limit(limit).all()
    user_ids = [u.id for u in users]

    # Batch grouped counts to eliminate N+1 queries
    lessons_map: dict[str, int] = {}
    quizzes_map: dict[str, int] = {}
    chals_map: dict[str, int] = {}
    circuits_map: dict[str, int] = {}
    if user_ids:
        lessons_map = dict(
            db.query(UserProgress.user_id, func.count(UserProgress.id))
            .filter(UserProgress.user_id.in_(user_ids), UserProgress.status == "completed")
            .group_by(UserProgress.user_id)
            .all()
        )
        quizzes_map = dict(
            db.query(QuizAttempt.user_id, func.count(QuizAttempt.id))
            .filter(QuizAttempt.user_id.in_(user_ids))
            .group_by(QuizAttempt.user_id)
            .all()
        )
        chals_map = dict(
            db.query(ChallengeAttempt.user_id, func.count(ChallengeAttempt.id))
            .filter(ChallengeAttempt.user_id.in_(user_ids), ChallengeAttempt.passed.is_(True))
            .group_by(ChallengeAttempt.user_id)
            .all()
        )
        circuits_map = dict(
            db.query(SavedCircuit.user_id, func.count(SavedCircuit.id))
            .filter(SavedCircuit.user_id.in_(user_ids))
            .group_by(SavedCircuit.user_id)
            .all()
        )

    items = []
    for u in users:
        items.append(
            {
                "id": u.id,
                "email": u.email,
                "full_name": u.full_name,
                "role": u.role,
                "learner_level": u.learner_level,
                "account_status": u.account_status,
                "faculty_verified": bool(u.faculty_verified),
                "faculty_flagged": bool(u.faculty_flagged),
                "presence": _presence_status(u.last_active_at, now),
                "last_active_at": u.last_active_at.isoformat() if u.last_active_at else None,
                "created_at": u.created_at.isoformat() if u.created_at else None,
                "activity_summary": {
                    "lessons_completed": lessons_map.get(u.id, 0),
                    "quiz_attempts": quizzes_map.get(u.id, 0),
                    "challenges_passed": chals_map.get(u.id, 0),
                    "saved_circuits": circuits_map.get(u.id, 0),
                },
            }
        )
    return {"total": total, "limit": limit, "offset": offset, "users": items}


@router.patch("/users/{user_id}")
def admin_update_user(
    user_id: str,
    payload: AdminUserUpdate,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    target = db.query(User).filter(User.id == user_id).first()
    if not target:
        raise HTTPException(status_code=404, detail="User not found.")

    changes: dict = {}
    if payload.role is not None:
        if payload.role not in _VALID_ROLES:
            raise HTTPException(status_code=422, detail="Invalid role.")
        if target.id == admin.id and payload.role != "admin":
            raise HTTPException(status_code=400, detail="Administrators cannot demote themselves.")
        if target.role == "admin" and payload.role != "admin" and target.account_status == "active":
            other_admins = db.query(User).filter(User.role == "admin", User.account_status == "active", User.id != target.id).count()
            if other_admins == 0:
                raise HTTPException(status_code=400, detail="Cannot demote the last active administrator.")
        changes["role"] = {"from": target.role, "to": payload.role}
        target.role = payload.role

    if payload.account_status is not None:
        if payload.account_status not in _VALID_STATUSES:
            raise HTTPException(status_code=422, detail="Invalid account_status.")
        if target.id == admin.id and payload.account_status != "active":
            raise HTTPException(status_code=400, detail="Administrators cannot suspend themselves.")
        if target.role == "admin" and payload.account_status != "active" and target.account_status == "active":
            other_admins = db.query(User).filter(User.role == "admin", User.account_status == "active", User.id != target.id).count()
            if other_admins == 0:
                raise HTTPException(status_code=400, detail="Cannot suspend the last active administrator.")
        changes["account_status"] = {"from": target.account_status, "to": payload.account_status}
        target.account_status = payload.account_status
        if payload.account_status != "active":
            target.token_version = int(target.token_version or 0) + 1

    if payload.faculty_verified is not None:
        changes["faculty_verified"] = payload.faculty_verified
        target.faculty_verified = payload.faculty_verified

    if payload.faculty_flagged is not None:
        changes["faculty_flagged"] = payload.faculty_flagged
        target.faculty_flagged = payload.faculty_flagged

    if payload.full_name is not None:
        changes["full_name"] = payload.full_name.strip()
        target.full_name = payload.full_name.strip()

    record_admin_audit(
        db,
        actor=admin,
        action="user.update",
        target_type="user",
        target_id=target.id,
        outcome="success",
        metadata=changes,
    )
    db.commit()
    db.refresh(target)
    return {
        "user": {
            "id": target.id,
            "email": target.email,
            "full_name": target.full_name,
            "role": target.role,
            "account_status": target.account_status,
            "faculty_verified": bool(target.faculty_verified),
            "faculty_flagged": bool(target.faculty_flagged),
        }
    }


@router.get("/faculty")
def admin_list_faculty(
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    now = datetime.now(timezone.utc)
    rows = db.query(User).filter(User.role == "instructor").order_by(desc(User.created_at)).all()
    norm = lambda s: " ".join((s or "").strip().lower().split())
    name_counts = Counter(norm(r.full_name) for r in rows if r.full_name)
    return {
        "faculty": [
            {
                "id": f.id,
                "email": f.email,
                "full_name": f.full_name,
                "account_status": f.account_status,
                "faculty_verified": bool(f.faculty_verified),
                "faculty_flagged": bool(f.faculty_flagged),
                "duplicate_name_warning": name_counts[norm(f.full_name)] > 1,
                "presence": _presence_status(f.last_active_at, now),
                "last_active_at": f.last_active_at.isoformat() if f.last_active_at else None,
                "created_at": f.created_at.isoformat() if f.created_at else None,
            }
            for f in rows
        ]
    }


@router.get("/requests")
def admin_list_requests(
    q: str = Query(default="", max_length=120),
    req_status: str = Query(default="", alias="status", max_length=32),
    request_type: str = Query(default="", max_length=64),
    sort: str = Query(default="newest", max_length=16),
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    query = db.query(PlatformRequest)
    if q.strip():
        like = f"%{q.strip().lower()}%"
        query = query.filter(
            or_(
                func.lower(PlatformRequest.id).like(like),
                func.lower(PlatformRequest.subject).like(like),
                func.lower(PlatformRequest.requester_email).like(like),
                func.lower(PlatformRequest.requester_name).like(like),
            )
        )
    if req_status.strip() in _VALID_REQUEST_STATUSES:
        query = query.filter(PlatformRequest.status == req_status.strip())
    if request_type.strip():
        query = query.filter(PlatformRequest.request_type == request_type.strip())

    order_col = asc(PlatformRequest.created_at) if sort == "oldest" else desc(PlatformRequest.created_at)
    total = query.count()
    rows = query.order_by(order_col).offset(offset).limit(limit).all()
    return {
        "total": total,
        "requests": [
            {
                "id": r.id,
                "ref": r.id[:8].upper(),
                "requester_name": r.requester_name,
                "requester_email": r.requester_email,
                "request_type": r.request_type,
                "subject": r.subject,
                "details": r.details,
                "status": r.status,
                "priority": r.priority,
                "assigned_admin_id": r.assigned_admin_id,
                "internal_notes": r.internal_notes,
                "created_at": r.created_at.isoformat() if r.created_at else None,
                "updated_at": r.updated_at.isoformat() if r.updated_at else None,
            }
            for r in rows
        ],
    }


@router.get("/requests/{request_id}")
def admin_get_request_detail(
    request_id: str,
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    r = db.query(PlatformRequest).filter(PlatformRequest.id == request_id).first()
    if not r:
        raise HTTPException(status_code=404, detail="Request not found.")
    history = (
        db.query(RequestHistory)
        .filter(RequestHistory.request_id == r.id)
        .order_by(asc(RequestHistory.created_at))
        .all()
    )
    return {
        "request": {
            "id": r.id,
            "ref": r.id[:8].upper(),
            "requester_name": r.requester_name,
            "requester_email": r.requester_email,
            "request_type": r.request_type,
            "subject": r.subject,
            "details": r.details,
            "status": r.status,
            "priority": r.priority,
            "assigned_admin_id": r.assigned_admin_id,
            "internal_notes": r.internal_notes,
            "created_at": r.created_at.isoformat() if r.created_at else None,
            "updated_at": r.updated_at.isoformat() if r.updated_at else None,
        },
        "history": [
            {
                "id": h.id,
                "actor_user_id": h.actor_user_id,
                "from_status": h.from_status,
                "to_status": h.to_status,
                "note": h.note,
                "created_at": h.created_at.isoformat() if h.created_at else None,
            }
            for h in history
        ],
    }


@router.patch("/requests/{request_id}")
def admin_update_request(
    request_id: str,
    payload: AdminRequestUpdate,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    r = db.query(PlatformRequest).filter(PlatformRequest.id == request_id).first()
    if not r:
        raise HTTPException(status_code=404, detail="Request not found.")

    old_status = r.status
    changes: dict = {}
    if payload.status is not None:
        if payload.status not in _VALID_REQUEST_STATUSES:
            raise HTTPException(status_code=422, detail="Invalid request status.")
        r.status = payload.status
        changes["status"] = {"from": old_status, "to": payload.status}
    if payload.priority is not None:
        if payload.priority not in {"low", "normal", "high"}:
            raise HTTPException(status_code=422, detail="Invalid request priority.")
        r.priority = payload.priority
        changes["priority"] = payload.priority
    if payload.assigned_admin_id is not None:
        r.assigned_admin_id = _validate_assigned_admin(db, payload.assigned_admin_id)
        changes["assigned_admin_id"] = r.assigned_admin_id
    if payload.internal_notes is not None:
        r.internal_notes = payload.internal_notes.strip()
        changes["internal_notes_updated"] = True

    cleaned_hist_note = (payload.history_note or "").strip()
    if (payload.status is not None and payload.status != old_status) or cleaned_hist_note:
        db.add(
            RequestHistory(
                request_id=r.id,
                actor_user_id=admin.id,
                from_status=old_status,
                to_status=r.status,
                note=cleaned_hist_note or f"Status changed to {r.status}.",
            )
        )

    record_admin_audit(
        db,
        actor=admin,
        action="request.update",
        target_type="platform_request",
        target_id=r.id,
        outcome="success",
        metadata=changes,
    )
    db.commit()
    return {"status": "updated", "request_id": r.id, "new_status": r.status}


@router.get("/support")
def admin_list_support(
    ticket_status: str = Query(default="", alias="status", max_length=32),
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    query = db.query(SupportTicket)
    if ticket_status.strip() in _VALID_TICKET_STATUSES:
        query = query.filter(SupportTicket.status == ticket_status.strip())
    total = query.count()
    rows = query.order_by(desc(SupportTicket.created_at)).offset(offset).limit(limit).all()
    return {
        "total": total,
        "tickets": [
            {
                "id": t.id,
                "ref": t.id[:8].upper(),
                "name": t.name,
                "email": t.email,
                "category": t.category,
                "subject": t.subject,
                "message": t.message,
                "status": t.status,
                "internal_notes": t.internal_notes,
                "assigned_admin_id": t.assigned_admin_id,
                "created_at": t.created_at.isoformat() if t.created_at else None,
                "updated_at": t.updated_at.isoformat() if t.updated_at else None,
            }
            for t in rows
        ],
    }


@router.patch("/support/{ticket_id}")
def admin_update_support(
    ticket_id: str,
    payload: AdminSupportUpdate,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    t = db.query(SupportTicket).filter(SupportTicket.id == ticket_id).first()
    if not t:
        raise HTTPException(status_code=404, detail="Support ticket not found.")
    changes: dict = {}
    if payload.status is not None:
        if payload.status not in _VALID_TICKET_STATUSES:
            raise HTTPException(status_code=422, detail="Invalid ticket status.")
        changes["status"] = {"from": t.status, "to": payload.status}
        t.status = payload.status
    if payload.assigned_admin_id is not None:
        t.assigned_admin_id = _validate_assigned_admin(db, payload.assigned_admin_id)
        changes["assigned_admin_id"] = t.assigned_admin_id
    if payload.internal_notes is not None:
        t.internal_notes = payload.internal_notes.strip()
        changes["internal_notes_updated"] = True
    record_admin_audit(
        db,
        actor=admin,
        action="support.update",
        target_type="support_ticket",
        target_id=t.id,
        outcome="success",
        metadata=changes,
    )
    db.commit()
    return {"status": "updated", "ticket_id": t.id, "new_status": t.status}


@router.get("/announcements")
def admin_list_announcements(
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    rows = db.query(Announcement).order_by(desc(Announcement.created_at)).limit(100).all()
    return {
        "announcements": [
            {
                "id": a.id,
                "title": a.title,
                "content": a.content,
                "category": a.category,
                "priority": a.priority,
                "status": a.status,
                "published_at": a.published_at.isoformat() if a.published_at else None,
                "scheduled_for": a.scheduled_for.isoformat() if a.scheduled_for else None,
                "expires_at": a.expires_at.isoformat() if a.expires_at else None,
                "created_at": a.created_at.isoformat() if a.created_at else None,
            }
            for a in rows
        ]
    }


@router.post("/announcements", status_code=status.HTTP_201_CREATED)
def admin_create_announcement(
    payload: AnnouncementCreate,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    st = payload.status.strip().lower()
    if st not in _VALID_ANNOUNCEMENT_STATUSES:
        raise HTTPException(status_code=422, detail="Invalid announcement status.")
    cat = payload.category.strip().lower()
    if cat not in _VALID_ANNOUNCEMENT_CATS:
        cat = "info"
    now = datetime.now(timezone.utc)
    sched_dt = _parse_iso(payload.scheduled_for)
    exp_dt = _parse_iso(payload.expires_at)
    if st == "scheduled" and sched_dt is None:
        raise HTTPException(status_code=422, detail="Scheduled announcements require a scheduled_for datetime.")
    if sched_dt and exp_dt and exp_dt <= sched_dt:
        raise HTTPException(status_code=422, detail="expires_at must be later than scheduled_for.")
    ann = Announcement(
        title=payload.title.strip(),
        content=payload.content.strip(),
        category=cat,
        priority=payload.priority,
        status=st,
        author_id=admin.id,
        published_at=now if st == "published" else None,
        scheduled_for=sched_dt,
        expires_at=exp_dt,
    )
    db.add(ann)
    db.flush()
    record_admin_audit(
        db,
        actor=admin,
        action="announcement.create",
        target_type="announcement",
        target_id=ann.id,
        outcome="success",
        metadata={"status": st, "category": cat, "priority": payload.priority},
    )
    db.commit()
    db.refresh(ann)
    return {"id": ann.id, "status": ann.status}


@router.patch("/announcements/{announcement_id}")
def admin_update_announcement(
    announcement_id: str,
    payload: AnnouncementUpdate,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    ann = db.query(Announcement).filter(Announcement.id == announcement_id).first()
    if not ann:
        raise HTTPException(status_code=404, detail="Announcement not found.")
    now = datetime.now(timezone.utc)
    if payload.title is not None:
        ann.title = payload.title.strip()
    if payload.content is not None:
        ann.content = payload.content.strip()
    if payload.category is not None and payload.category in _VALID_ANNOUNCEMENT_CATS:
        ann.category = payload.category
    if payload.priority is not None:
        ann.priority = payload.priority
    if "scheduled_for" in payload.model_fields_set:
        ann.scheduled_for = _parse_iso(payload.scheduled_for)
    if "expires_at" in payload.model_fields_set:
        ann.expires_at = _parse_iso(payload.expires_at)
    if payload.status is not None:
        if payload.status not in _VALID_ANNOUNCEMENT_STATUSES:
            raise HTTPException(status_code=422, detail="Invalid announcement status.")
        was_scheduled = ann.status == "scheduled"
        ann.status = payload.status
        if payload.status == "published":
            if ann.published_at is None:
                ann.published_at = now
            if was_scheduled and "scheduled_for" not in payload.model_fields_set:
                ann.scheduled_for = None
    if ann.status == "scheduled" and ann.scheduled_for is None:
        raise HTTPException(status_code=422, detail="Scheduled announcements require a scheduled_for datetime.")
    if ann.scheduled_for and ann.expires_at:
        s_cmp = ann.scheduled_for.astimezone(timezone.utc) if ann.scheduled_for.tzinfo else ann.scheduled_for.replace(tzinfo=timezone.utc)
        e_cmp = ann.expires_at.astimezone(timezone.utc) if ann.expires_at.tzinfo else ann.expires_at.replace(tzinfo=timezone.utc)
        if e_cmp <= s_cmp:
            raise HTTPException(status_code=422, detail="expires_at must be later than scheduled_for.")
    record_admin_audit(
        db,
        actor=admin,
        action="announcement.update",
        target_type="announcement",
        target_id=ann.id,
        outcome="success",
        metadata={"status": ann.status},
    )
    db.commit()
    return {"id": ann.id, "status": ann.status}


@router.delete("/announcements/{announcement_id}")
def admin_delete_announcement(
    announcement_id: str,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    ann = db.query(Announcement).filter(Announcement.id == announcement_id).first()
    if not ann:
        raise HTTPException(status_code=404, detail="Announcement not found.")
    db.delete(ann)
    record_admin_audit(
        db,
        actor=admin,
        action="announcement.delete",
        target_type="announcement",
        target_id=announcement_id,
        outcome="success",
    )
    db.commit()
    return {"deleted": True}


@router.get("/audit-logs")
def admin_list_audit_logs(
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    total = db.query(AdminAuditLog).count()
    logs = db.query(AdminAuditLog).order_by(desc(AdminAuditLog.created_at)).offset(offset).limit(limit).all()
    return {
        "total": total,
        "logs": [
            {
                "id": l.id,
                "actor_email": l.actor_email,
                "action": l.action,
                "target_type": l.target_type,
                "target_id": l.target_id,
                "outcome": l.outcome,
                "metadata": l.metadata_json,
                "created_at": l.created_at.isoformat() if l.created_at else None,
            }
            for l in logs
        ],
    }
