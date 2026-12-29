"""Hult Prize prototype routes: Live Impact Telemetry, Verified Skill Passport, and Faculty Console."""

import csv
from datetime import datetime, timezone
import hashlib
import hmac
import io
import json
from typing import Any, Dict, List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import StreamingResponse
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.database import get_db
from app.core.security import get_current_user, get_optional_user
from app.models.models import (
    Challenge,
    ChallengeAttempt,
    Lesson,
    Quiz,
    QuizAttempt,
    SavedCircuit,
    SimulationRecord,
    User,
    UserProgress,
)
from app.quantum.algorithms import ALGORITHMS_CATALOG
from app.quantum.impact_qaoa import IMPACT_SCENARIOS

router = APIRouter(tags=["Impact, Passport & Faculty"])


def _csv_safe(value: Any) -> str:
    """Neutralize spreadsheet formula injection (CSV/Excel CWE-1236)."""
    text = "" if value is None else str(value)
    if text and (text[0] in ("=", "+", "-", "@", "\t", "\r") or text.lstrip().startswith(("=", "+", "-", "@"))):
        return "'" + text
    return text


def _build_passport_core(user: User, db: Session) -> Dict[str, Any]:
    completed_rows = (
        db.query(UserProgress)
        .filter(UserProgress.user_id == user.id, UserProgress.status == "completed")
        .order_by(UserProgress.lesson_slug.asc())
        .all()
    )
    lesson_slugs = [r.lesson_slug for r in completed_rows]
    total_lessons = db.query(Lesson).count()

    quiz_attempts = (
        db.query(QuizAttempt)
        .filter(QuizAttempt.user_id == user.id)
        .order_by(QuizAttempt.created_at.desc())
        .all()
    )
    best_by_quiz: Dict[str, float] = {}
    for qa in quiz_attempts:
        prev = best_by_quiz.get(qa.quiz_slug)
        if prev is None or qa.percentage > prev:
            best_by_quiz[qa.quiz_slug] = round(float(qa.percentage), 1)
    avg_quiz = (
        round(sum(qa.percentage for qa in quiz_attempts) / len(quiz_attempts), 1)
        if quiz_attempts
        else None
    )

    challenge_attempts = (
        db.query(ChallengeAttempt)
        .filter(ChallengeAttempt.user_id == user.id, ChallengeAttempt.passed.is_(True))
        .order_by(ChallengeAttempt.challenge_slug.asc())
        .all()
    )
    passed_challenge_slugs = sorted({ca.challenge_slug for ca in challenge_attempts})
    total_challenges = db.query(Challenge).count()

    saved_circuits_count = (
        db.query(SavedCircuit).filter(SavedCircuit.user_id == user.id).count()
    )

    return {
        "user_id": user.id,
        "full_name": user.full_name,
        "learner_level": user.learner_level,
        "member_since": user.created_at.date().isoformat() if user.created_at else None,
        "lessons_completed": len(lesson_slugs),
        "total_lessons": total_lessons,
        "lesson_slugs": lesson_slugs,
        "quizzes_taken": len(quiz_attempts),
        "average_quiz_score": avg_quiz,
        "best_quiz_scores": dict(sorted(best_by_quiz.items())),
        "challenges_passed": len(passed_challenge_slugs),
        "total_challenges": total_challenges,
        "passed_challenge_slugs": passed_challenge_slugs,
        "saved_circuits_count": saved_circuits_count,
    }


def _sign_passport_core(core: Dict[str, Any]) -> str:
    settings = get_settings()
    canonical = json.dumps(core, sort_keys=True, separators=(",", ":")).encode("utf-8")
    raw_secret = settings.passport_signing_secret.strip() or settings.jwt_secret_key or ""
    return hmac.new(raw_secret.encode("utf-8"), b"qlearn-passport-v1:" + canonical, hashlib.sha256).hexdigest()


def _authorize_passport_read(user: User, requester: Optional[User]) -> None:
    if getattr(user, "account_status", "active") != "active":
        if requester is None or requester.role != "admin":
            raise HTTPException(status_code=404, detail="Learner passport not found or private.")
    if user.public_passport_enabled:
        return
    if requester is not None and (requester.id == user.id or requester.role == "admin"):
        return
    raise HTTPException(
        status_code=404,
        detail="Learner passport not found or private.",
    )


def _require_instructor(current_user: User = Depends(get_current_user)) -> User:
    if current_user.role == "admin":
        return current_user
    if current_user.role != "instructor":
        raise HTTPException(
            status_code=403,
            detail="Faculty Console access requires an instructor or admin account.",
        )
    if not bool(getattr(current_user, "faculty_verified", False)) or bool(getattr(current_user, "faculty_flagged", False)):
        raise HTTPException(
            status_code=403,
            detail="Faculty account is pending administrator verification or has been flagged for review.",
        )
    return current_user


# ---------- 1. Live Impact Telemetry & Social Enterprise Model ----------

@router.get("/impact/metrics")
def get_impact_metrics(db: Session = Depends(get_db)):
    learners = db.query(User).filter(User.role == "student").count()
    educators = db.query(User).filter(User.role == "instructor").count()
    lessons_completed = (
        db.query(UserProgress).filter(UserProgress.status == "completed").count()
    )
    simulations_run = db.query(SimulationRecord).count()
    saved_circuits = db.query(SavedCircuit).count()
    quiz_attempts = db.query(QuizAttempt).count()
    challenges_passed = (
        db.query(ChallengeAttempt).filter(ChallengeAttempt.passed.is_(True)).count()
    )
    avg_quiz = db.query(func.avg(QuizAttempt.percentage)).scalar()
    avg_quiz_rounded = round(float(avg_quiz), 1) if avg_quiz is not None else None

    return {
        "measured_at": datetime.now(timezone.utc).isoformat(),
        "data_source": "live_database",
        "metrics": {
            "learners": learners,
            "educators": educators,
            "lessons_completed": lessons_completed,
            "simulations_run": simulations_run,
            "saved_circuits": saved_circuits,
            "quiz_attempts": quiz_attempts,
            "challenges_passed": challenges_passed,
            "average_quiz_score": avg_quiz_rounded,
        },
        "curriculum_catalog": {
            "lessons": db.query(Lesson).count(),
            "quizzes": db.query(Quiz).count(),
            "challenges": db.query(Challenge).count(),
            "algorithms": len(ALGORITHMS_CATALOG),
            "impact_scenarios": len(IMPACT_SCENARIOS),
        },
        "sdg_alignment": [
            {
                "sdg": "SDG 4",
                "title": "Quality Education",
                "detail": "Zero-hardware quantum labs with vernacular QT guidance (EN/Hinglish/HI/BN/TA) and offline ≤4-qubit browser simulation.",
            },
            {
                "sdg": "SDG 8",
                "title": "Decent Work & Economic Growth",
                "detail": "Proof-of-Work Skill Passports backed by verified Qiskit Aer challenges for workforce readiness under India's National Quantum Mission.",
            },
            {
                "sdg": "SDG 9",
                "title": "Industry, Innovation & Infrastructure",
                "detail": "Applied QAOA impact sandbox modeling cold-chain routing, solar microgrid balancing, and emergency shift scheduling.",
            },
            {
                "sdg": "SDG 10",
                "title": "Reduced Inequalities",
                "detail": "Cross-subsidized pricing keeps core learning and Circuit Lab free for public/rural colleges with low-bandwidth PWA delivery.",
            },
        ],
        "social_enterprise_model": [
            {
                "tier": "Public & Rural Learners",
                "price_label": "₹0 / Free Forever",
                "subsidy_role": "Mission Beneficiary",
                "includes": [
                    "All 11 interactive lessons & 9 animations",
                    "Circuit Lab (≤8q Qiskit Aer online, ≤4q offline JS)",
                    "QT Mentor in 5 languages + Skill Passport",
                ],
            },
            {
                "tier": "University Department Cohort",
                "price_label": "Institutional SaaS (Pilot)",
                "subsidy_role": "Core Cross-Subsidy Engine",
                "includes": [
                    "Faculty Classroom Console & live misconception heatmap",
                    "CSV cohort grading exports & curriculum alignment",
                    "Managed PostgreSQL hosting & queue capacity SLA",
                ],
            },
            {
                "tier": "Enterprise R&D & Upskilling",
                "price_label": "Custom Annual License",
                "subsidy_role": "Hardware & Fellowship Sponsor",
                "includes": [
                    "Dedicated cloud simulation isolation & SSO integration",
                    "Custom applied QAOA/VQE workshops & talent pipeline",
                    "Funds 25 rural student seats per enterprise cohort",
                ],
            },
        ],
        "transparency_note": "Counts above are queried directly from the running QLearn AI database. No synthetic user totals or projected revenue claims are fabricated.",
    }


# ---------- 2. Opt-In Verified "Quantum Proof-of-Work" Skill Passport ----------

@router.get("/passport/{user_id}")
def get_skill_passport(
    user_id: str,
    current_user: Optional[User] = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="Learner passport not found.")
    _authorize_passport_read(user, current_user)

    core = _build_passport_core(user, db)
    digest = _sign_passport_core(core)

    return {
        "passport": core,
        "public_sharing_enabled": bool(user.public_passport_enabled),
        "integrity": {
            "algorithm": "HMAC-SHA256",
            "digest": digest,
            "scope": "signed_by_server_instance",
            "issued_at": datetime.now(timezone.utc).isoformat(),
            "disclaimer": "Digest guarantees this passport summary was computed by this QLearn AI server instance from persisted database records. It is not a third-party blockchain or accredited university degree.",
        },
    }


@router.get("/passport/{user_id}/verify")
def verify_skill_passport(
    user_id: str,
    digest: Optional[str] = Query(default=None, max_length=128),
    current_user: Optional[User] = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    if not digest or not digest.strip():
        raise HTTPException(status_code=400, detail="A digest query parameter is required for verification.")
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="Learner passport not found or private.")
    _authorize_passport_read(user, current_user)

    core = _build_passport_core(user, db)
    expected = _sign_passport_core(core)
    matches = hmac.compare_digest(expected, digest.strip().lower())

    return {
        "user_id": user.id,
        "valid": matches,
        "provided_digest_checked": True,
        "algorithm": "HMAC-SHA256",
        "verified_at": datetime.now(timezone.utc).isoformat(),
    }


# ---------- 3. Faculty Classroom Console & Misconception Heatmap ----------

@router.get("/instructor/analytics")
def get_instructor_analytics(
    _instructor: User = Depends(_require_instructor),
    db: Session = Depends(get_db),
):
    students = db.query(User).filter(User.role == "student").order_by(User.created_at.desc()).all()
    all_progress = db.query(UserProgress).all()
    all_quizzes = db.query(Quiz).order_by(Quiz.slug.asc()).all()
    all_quiz_attempts = db.query(QuizAttempt).all()
    all_challenges = db.query(Challenge).order_by(Challenge.title.asc()).all()
    all_challenge_attempts = db.query(ChallengeAttempt).all()
    sim_count = db.query(SimulationRecord).count()

    # Build per-question misconception heatmap
    heatmap_stats: Dict[tuple[str, str], Dict[str, Any]] = {}
    for qz in all_quizzes:
        for item in qz.questions or []:
            key = (qz.slug, str(item["id"]))
            heatmap_stats[key] = {
                "quiz_slug": qz.slug,
                "quiz_title": qz.title,
                "topic": qz.topic,
                "question_id": str(item["id"]),
                "prompt": item["prompt"],
                "correct_option_text": item["options"][item["correct_index"]]
                if 0 <= item.get("correct_index", -1) < len(item.get("options", []))
                else "",
                "correct_index": item.get("correct_index"),
                "attempts": 0,
                "correct": 0,
                "missed": 0,
                "miss_rate_pct": 0.0,
            }

    for qa in all_quiz_attempts:
        answers = qa.submitted_answers or {}
        for qid, selected in answers.items():
            key = (qa.quiz_slug, str(qid))
            if key not in heatmap_stats:
                continue
            row = heatmap_stats[key]
            row["attempts"] += 1
            if selected == row["correct_index"]:
                row["correct"] += 1
            else:
                row["missed"] += 1

    misconception_heatmap: List[Dict[str, Any]] = []
    for row in heatmap_stats.values():
        att = row["attempts"]
        row["miss_rate_pct"] = round((row["missed"] / att) * 100.0, 1) if att > 0 else 0.0
        misconception_heatmap.append({k: v for k, v in row.items() if k != "correct_index"})
    misconception_heatmap.sort(key=lambda r: (r["miss_rate_pct"], r["missed"]), reverse=True)

    # Challenge pass rates
    challenge_stats = []
    for ch in all_challenges:
        attempts = [ca for ca in all_challenge_attempts if ca.challenge_slug == ch.slug]
        passed_rows = [ca for ca in attempts if ca.passed]
        unique_passers = {ca.user_id for ca in passed_rows}
        challenge_stats.append(
            {
                "slug": ch.slug,
                "title": ch.title,
                "topic": ch.topic,
                "difficulty": ch.difficulty,
                "attempts": len(attempts),
                "passed": len(passed_rows),
                "unique_students_passed": len(unique_passers),
                "pass_rate_pct": round((len(passed_rows) / len(attempts)) * 100.0, 1) if attempts else 0.0,
            }
        )

    # Per-student cohort summary
    completed_by_user: Dict[str, int] = {}
    active_ids = set()
    for p in all_progress:
        active_ids.add(p.user_id)
        if p.status == "completed":
            completed_by_user[p.user_id] = completed_by_user.get(p.user_id, 0) + 1

    quiz_scores_by_user: Dict[str, List[float]] = {}
    for qa in all_quiz_attempts:
        active_ids.add(qa.user_id)
        quiz_scores_by_user.setdefault(qa.user_id, []).append(float(qa.percentage))

    passed_ch_by_user: Dict[str, set[str]] = {}
    for ca in all_challenge_attempts:
        active_ids.add(ca.user_id)
        if ca.passed:
            passed_ch_by_user.setdefault(ca.user_id, set()).add(ca.challenge_slug)

    roster = []
    for s in students:
        scores = quiz_scores_by_user.get(s.id, [])
        roster.append(
            {
                "id": s.id,
                "full_name": s.full_name,
                "email": s.email,
                "learner_level": s.learner_level,
                "lessons_completed": completed_by_user.get(s.id, 0),
                "quizzes_taken": len(scores),
                "average_quiz_score": round(sum(scores) / len(scores), 1) if scores else None,
                "challenges_passed": len(passed_ch_by_user.get(s.id, set())),
                "public_passport_enabled": bool(s.public_passport_enabled),
            }
        )

    avg_cohort_quiz = (
        round(sum(qa.percentage for qa in all_quiz_attempts) / len(all_quiz_attempts), 1)
        if all_quiz_attempts
        else None
    )

    return {
        "cohort_summary": {
            "total_students": len(students),
            "active_students": len(active_ids & {s.id for s in students}),
            "total_lessons_completed": sum(completed_by_user.values()),
            "total_simulations_run": sim_count,
            "total_quiz_attempts": len(all_quiz_attempts),
            "total_challenge_attempts": len(all_challenge_attempts),
            "average_quiz_score": avg_cohort_quiz,
        },
        "misconception_heatmap": misconception_heatmap,
        "challenge_pass_rates": challenge_stats,
        "students": roster,
    }


@router.get("/instructor/export.csv")
def export_cohort_csv(
    _instructor: User = Depends(_require_instructor),
    db: Session = Depends(get_db),
):
    data = get_instructor_analytics(_instructor=_instructor, db=db)
    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(
        [
            "student_id",
            "full_name",
            "email",
            "learner_level",
            "lessons_completed",
            "quizzes_taken",
            "average_quiz_score",
            "challenges_passed",
            "public_passport_enabled",
        ]
    )
    for row in data["students"]:
        writer.writerow(
            [
                _csv_safe(row["id"]),
                _csv_safe(row["full_name"]),
                _csv_safe(row["email"]),
                _csv_safe(row["learner_level"]),
                row["lessons_completed"],
                row["quizzes_taken"],
                "" if row["average_quiz_score"] is None else row["average_quiz_score"],
                row["challenges_passed"],
                "true" if row["public_passport_enabled"] else "false",
            ]
        )
    buf.seek(0)
    return StreamingResponse(
        iter([buf.getvalue()]),
        media_type="text/csv; charset=utf-8",
        headers={
            "Content-Disposition": 'attachment; filename="qlearn-cohort-report.csv"',
            "X-Content-Type-Options": "nosniff",
        },
    )
