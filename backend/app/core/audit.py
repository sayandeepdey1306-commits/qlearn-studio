"""Administrative audit logging helper with secret redaction."""

from typing import Any, Optional
from sqlalchemy.orm import Session

from app.models.models import AdminAuditLog, User

_SENSITIVE_KEY_MARKERS = ("password", "secret", "token", "otp", "code", "authorization", "cookie", "key")


def _sanitize_metadata(data: Optional[dict[str, Any]]) -> dict[str, Any]:
    if not isinstance(data, dict):
        return {}
    clean: dict[str, Any] = {}
    for k, v in data.items():
        lk = str(k).lower()
        if any(m in lk for m in _SENSITIVE_KEY_MARKERS):
            clean[str(k)] = "[redacted]"
        elif isinstance(v, (str, int, float, bool)) or v is None:
            clean[str(k)] = v[:200] if isinstance(v, str) else v
        elif isinstance(v, list):
            clean[str(k)] = [str(item)[:100] for item in v[:20]]
        elif isinstance(v, dict):
            clean[str(k)] = _sanitize_metadata(v)
        else:
            clean[str(k)] = str(v)[:120]
    return clean


def record_admin_audit(
    db: Session,
    *,
    actor: Optional[User],
    actor_email: str = "",
    action: str,
    target_type: str,
    target_id: Optional[str] = None,
    outcome: str = "success",
    metadata: Optional[dict[str, Any]] = None,
) -> AdminAuditLog:
    entry = AdminAuditLog(
        actor_user_id=actor.id if actor else None,
        actor_email=(actor.email if actor else actor_email)[:255],
        action=action[:100],
        target_type=target_type[:64],
        target_id=(str(target_id)[:64] if target_id is not None else None),
        outcome=outcome[:32],
        metadata_json=_sanitize_metadata(metadata),
    )
    db.add(entry)
    return entry
