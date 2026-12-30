"""Quantum endpoints: Simulations, Saved Circuits CRUD, Safe Code Lab, Algorithms, and QT Mentor."""

import json
from typing import Any, Dict, List, Literal, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field, StrictInt
from sqlalchemy.orm import Session
from starlette.concurrency import run_in_threadpool

from app.core.config import get_settings
from app.core.database import get_db
from app.core.security import get_current_user, get_optional_user
from app.models.models import (
    Lesson,
    MentorConversation,
    SavedCircuit,
    SimulationRecord,
    User,
)
from app.quantum.algorithms import (
    ALGORITHMS_CATALOG,
    get_algorithm_by_slug,
    optimize_qaoa_maxcut,
    optimize_vqe_didactic,
    optimize_vqe_h2_sto3g,
    verify_algorithm_checkpoint,
)
from app.quantum.circuit_ir import CircuitIR, SimulationRequest
from app.quantum.code_parser import CodeParseError, parse_qiskit_dsl
from app.quantum.impact_qaoa import IMPACT_SCENARIOS, get_impact_scenario, solve_impact_scenario_qaoa
from app.quantum.mentor import explain_parse_error, generate_mentor_response, stream_mentor_response
from app.quantum.simulator import SimulatorBusyError, run_simulation

router = APIRouter(tags=["Quantum"])


def _prune_anonymous_rows(db: Session, model_cls, max_rows: int) -> None:
    """Keep anonymous simulation/mentor rows bounded to prevent unbounded DB growth."""
    if max_rows <= 0:
        return
    count = db.query(model_cls).filter(model_cls.user_id.is_(None)).count()
    if count >= max_rows:
        excess = count - max_rows + 1
        stale_ids = [
            row[0]
            for row in db.query(model_cls.id)
            .filter(model_cls.user_id.is_(None))
            .order_by(model_cls.created_at.asc())
            .limit(excess)
            .all()
        ]
        if stale_ids:
            db.query(model_cls).filter(model_cls.id.in_(stale_ids)).delete(synchronize_session=False)


# ---------- Simulations ----------

@router.post("/simulations")
async def create_simulation(
    payload: SimulationRequest,
    current_user: Optional[User] = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    settings = get_settings()
    try:
        result = await run_in_threadpool(
            run_simulation,
            ir=payload.circuit,
            shots=payload.shots,
            seed=payload.seed,
            include_steps=payload.include_steps,
            noise_config=payload.noise_config.model_dump() if payload.noise_config else None,
        )
    except SimulatorBusyError as exc:
        raise HTTPException(status_code=503, detail=str(exc))
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc))

    if current_user is None:
        _prune_anonymous_rows(db, SimulationRecord, settings.max_anon_records)

    record = SimulationRecord(
        user_id=current_user.id if current_user else None,
        circuit_ir=payload.circuit.model_dump(),
        shots=payload.shots,
        result_payload=result,
        runtime_ms=result["metadata"]["runtime_ms"],
    )
    db.add(record)
    db.commit()
    db.refresh(record)

    return {"simulation_id": record.id, "circuit": payload.circuit.model_dump(), "result": result}


@router.get("/simulations")
def list_simulations(
    limit: int = Query(default=20, ge=1, le=50),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    rows = (
        db.query(SimulationRecord)
        .filter(SimulationRecord.user_id == current_user.id)
        .order_by(SimulationRecord.created_at.desc())
        .limit(limit)
        .all()
    )
    return {
        "simulations": [
            {
                "simulation_id": r.id,
                "qubits": r.circuit_ir.get("qubits", 0) if isinstance(r.circuit_ir, dict) else 0,
                "gate_count": len(r.circuit_ir.get("operations", [])) if isinstance(r.circuit_ir, dict) else 0,
                "shots": r.shots,
                "runtime_ms": r.runtime_ms,
                "created_at": r.created_at.isoformat() if r.created_at else None,
            }
            for r in rows
        ]
    }


@router.get("/simulations/{simulation_id}")
def get_simulation(
    simulation_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    rec = db.query(SimulationRecord).filter(SimulationRecord.id == simulation_id).first()
    if not rec:
        raise HTTPException(status_code=404, detail="Simulation not found.")
    if rec.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="Access denied to this simulation record.")
    return {
        "simulation_id": rec.id,
        "circuit": rec.circuit_ir,
        "shots": rec.shots,
        "result": rec.result_payload,
        "created_at": rec.created_at.isoformat() if rec.created_at else None,
    }


# ---------- Saved Circuits CRUD (Owner-Enforced) ----------

class CircuitCreateRequest(BaseModel):
    name: str = Field(min_length=1, max_length=150)
    description: str = Field(default="", max_length=1000)
    circuit_ir: CircuitIR
    tags: List[str] = Field(default_factory=list, max_length=10)


class CircuitUpdateRequest(BaseModel):
    name: Optional[str] = Field(default=None, min_length=1, max_length=150)
    description: Optional[str] = Field(default=None, max_length=1000)
    circuit_ir: Optional[CircuitIR] = None
    tags: Optional[List[str]] = Field(default=None, max_length=10)


def _circuit_dict(c: SavedCircuit) -> dict:
    return {
        "id": c.id,
        "name": c.name,
        "description": c.description,
        "circuit_ir": c.circuit_ir,
        "qubits": c.qubits,
        "gate_count": c.gate_count,
        "tags": c.tags or [],
        "created_at": c.created_at.isoformat() if c.created_at else None,
        "updated_at": c.updated_at.isoformat() if c.updated_at else None,
    }


@router.post("/circuits", status_code=status.HTTP_201_CREATED)
def save_circuit(
    payload: CircuitCreateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    clean_name = payload.name.strip()
    if not clean_name:
        raise HTTPException(status_code=422, detail="Circuit name cannot be blank.")
    item = SavedCircuit(
        user_id=current_user.id,
        name=clean_name,
        description=payload.description.strip(),
        circuit_ir=payload.circuit_ir.model_dump(),
        qubits=payload.circuit_ir.qubits,
        gate_count=len(payload.circuit_ir.operations),
        tags=[str(t).strip()[:32] for t in payload.tags[:10] if str(t).strip()],
    )
    db.add(item)
    db.commit()
    db.refresh(item)
    return _circuit_dict(item)


@router.get("/circuits")
def list_circuits(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    rows = (
        db.query(SavedCircuit)
        .filter(SavedCircuit.user_id == current_user.id)
        .order_by(SavedCircuit.updated_at.desc())
        .all()
    )
    return {"circuits": [_circuit_dict(r) for r in rows]}


@router.get("/circuits/{circuit_id}")
def get_circuit(
    circuit_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    item = db.query(SavedCircuit).filter(SavedCircuit.id == circuit_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Saved circuit not found.")
    if item.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="You do not have permission to access this circuit.")
    return _circuit_dict(item)


@router.put("/circuits/{circuit_id}")
def update_circuit(
    circuit_id: str,
    payload: CircuitUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    item = db.query(SavedCircuit).filter(SavedCircuit.id == circuit_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Saved circuit not found.")
    if item.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="You do not have permission to modify this circuit.")

    if payload.name is not None:
        clean_name = payload.name.strip()
        if not clean_name:
            raise HTTPException(status_code=422, detail="Circuit name cannot be blank.")
        item.name = clean_name
    if payload.description is not None:
        item.description = payload.description.strip()
    if payload.circuit_ir is not None:
        item.circuit_ir = payload.circuit_ir.model_dump()
        item.qubits = payload.circuit_ir.qubits
        item.gate_count = len(payload.circuit_ir.operations)
    if payload.tags is not None:
        item.tags = [str(t).strip()[:32] for t in payload.tags[:10] if str(t).strip()]

    db.commit()
    db.refresh(item)
    return _circuit_dict(item)


@router.delete("/circuits/{circuit_id}")
def delete_circuit(
    circuit_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    item = db.query(SavedCircuit).filter(SavedCircuit.id == circuit_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Saved circuit not found.")
    if item.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="You do not have permission to delete this circuit.")
    db.delete(item)
    db.commit()
    return {"status": "deleted", "id": circuit_id}


# ---------- Safe Code Lab Parser ----------

class CodeParseRequest(BaseModel):
    code: str = Field(min_length=1)
    run_simulation: bool = False
    shots: StrictInt = Field(default=1024, ge=1)
    seed: Optional[StrictInt] = Field(default=None, ge=0, le=2147483647)
    include_steps: bool = False


@router.post("/code/parse")
async def parse_code(
    payload: CodeParseRequest,
    current_user: Optional[User] = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    settings = get_settings()
    if len(payload.code) > settings.max_code_length:
        msg = f"Source code exceeds maximum length ({settings.max_code_length} characters)."
        raise HTTPException(
            status_code=422,
            detail={"message": msg, "line": 1, "col": None, "qt_explanation": explain_parse_error(msg, 1)},
        )
    if payload.shots > settings.max_shots:
        raise HTTPException(
            status_code=422,
            detail=f"Requested shots ({payload.shots}) exceeds maximum allowed ({settings.max_shots}).",
        )

    try:
        ir, warnings = parse_qiskit_dsl(payload.code)
    except CodeParseError as exc:
        raise HTTPException(
            status_code=422,
            detail={
                "message": exc.message,
                "line": exc.line,
                "col": exc.col,
                "qt_explanation": explain_parse_error(exc.message, exc.line),
            },
        )

    response: Dict[str, Any] = {
        "valid": True,
        "circuit_ir": ir.model_dump(),
        "warnings": warnings,
        "environment_notice": "Safe AST-parsed Qiskit-like DSL (arbitrary Python execution is disabled).",
    }
    if payload.run_simulation:
        try:
            sim_result = await run_in_threadpool(
                run_simulation,
                ir=ir,
                shots=payload.shots,
                seed=payload.seed,
                include_steps=payload.include_steps,
            )
        except SimulatorBusyError as exc:
            raise HTTPException(status_code=503, detail=str(exc))
        except ValueError as exc:
            raise HTTPException(status_code=422, detail=str(exc))

        response["simulation"] = sim_result
        if current_user is not None:
            record = SimulationRecord(
                user_id=current_user.id,
                circuit_ir=ir.model_dump(),
                shots=payload.shots,
                result_payload=sim_result,
                runtime_ms=sim_result["metadata"]["runtime_ms"],
            )
            db.add(record)
            db.commit()
            db.refresh(record)
            response["simulation_id"] = record.id

    return response


# ---------- Algorithms Explorer ----------

class AlgorithmVerifyRequest(BaseModel):
    shots: StrictInt = Field(default=1024, ge=64, le=8192)
    seed: Optional[StrictInt] = Field(default=42, ge=0, le=2147483647)


class AlgorithmOptimizeRequest(BaseModel):
    initial_gamma: float = Field(default=0.35, ge=-6.2832, le=6.2832)
    initial_beta: float = Field(default=0.30, ge=-6.2832, le=6.2832)
    initial_theta: float = Field(default=0.20, ge=-6.2832, le=6.2832)
    max_iter: StrictInt = Field(default=40, ge=5, le=80)
    hamiltonian_mode: Literal["didactic", "h2_sto3g"] = "didactic"


@router.get("/algorithms")
def list_algorithms():
    return {
        "algorithms": [
            {
                "slug": a["slug"],
                "title": a["title"],
                "difficulty": a["difficulty"],
                "category": a["category"],
                "qubits": a["qubits"],
                "summary": a["summary"],
                "supports_optimization": bool(a.get("supports_optimization")),
                "supports_dynamic_feed_forward": bool(a.get("supports_dynamic_feed_forward")),
            }
            for a in ALGORITHMS_CATALOG
        ]
    }


@router.get("/algorithms/{slug}")
def get_algorithm(slug: str):
    alg = get_algorithm_by_slug(slug)
    if not alg:
        raise HTTPException(status_code=404, detail="Algorithm not found.")
    return alg


@router.post("/algorithms/{slug}/verify")
async def verify_algorithm(slug: str, payload: AlgorithmVerifyRequest):
    settings = get_settings()
    if payload.shots > settings.max_shots:
        raise HTTPException(status_code=422, detail=f"Requested shots exceeds maximum ({settings.max_shots}).")
    if not get_algorithm_by_slug(slug):
        raise HTTPException(status_code=404, detail="Algorithm not found.")
    try:
        return await run_in_threadpool(
            verify_algorithm_checkpoint,
            slug=slug,
            shots=payload.shots,
            seed=payload.seed if payload.seed is not None else 42,
        )
    except SimulatorBusyError as exc:
        raise HTTPException(status_code=503, detail=str(exc))
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc))


@router.post("/algorithms/{slug}/optimize")
async def optimize_algorithm(slug: str, payload: AlgorithmOptimizeRequest):
    try:
        if slug == "qaoa":
            return await run_in_threadpool(
                optimize_qaoa_maxcut,
                initial_gamma=payload.initial_gamma,
                initial_beta=payload.initial_beta,
                max_iter=payload.max_iter,
            )
        if slug == "vqe":
            if payload.hamiltonian_mode == "h2_sto3g":
                return await run_in_threadpool(
                    optimize_vqe_h2_sto3g,
                    initial_theta=payload.initial_theta,
                    max_iter=payload.max_iter,
                )
            return await run_in_threadpool(
                optimize_vqe_didactic,
                initial_theta=payload.initial_theta,
                max_iter=payload.max_iter,
            )
    except SimulatorBusyError as exc:
        raise HTTPException(status_code=503, detail=str(exc))
    if not get_algorithm_by_slug(slug):
        raise HTTPException(status_code=404, detail="Algorithm not found.")
    raise HTTPException(
        status_code=422,
        detail=f"Algorithm '{slug}' is not a variational optimization algorithm.",
    )


# ---------- Applied QAOA Impact Sandbox ("Quantum for Your City") ----------

class ImpactSolveRequest(BaseModel):
    depth_p: StrictInt = Field(default=2, ge=1, le=2)
    max_iter: StrictInt = Field(default=60, ge=10, le=100)


@router.get("/impact-cases")
def list_impact_cases():
    return {"scenarios": IMPACT_SCENARIOS}


@router.post("/impact-cases/{slug}/solve")
async def solve_impact_case(slug: str, payload: ImpactSolveRequest):
    if not get_impact_scenario(slug):
        raise HTTPException(status_code=404, detail="Impact scenario not found.")
    try:
        return await run_in_threadpool(
            solve_impact_scenario_qaoa,
            slug=slug,
            depth_p=payload.depth_p,
            max_iter=payload.max_iter,
        )
    except SimulatorBusyError as exc:
        raise HTTPException(status_code=503, detail=str(exc))
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc))


# ---------- QT AI Quantum Mentor ----------

_VALID_MENTOR_LANGUAGES = {"en", "hinglish", "hi", "bn", "ta"}


class MentorChatRequest(BaseModel):
    question: str = Field(min_length=1, max_length=2000)
    learner_level: Optional[str] = None
    lesson_slug: Optional[str] = None
    circuit_ir: Optional[Dict[str, Any]] = None
    simulation_id: Optional[str] = None
    run_if_missing: bool = False
    language: str = Field(default="en", max_length=16)


async def _prepare_mentor_context(
    payload: MentorChatRequest,
    current_user: Optional[User],
    db: Session,
):
    level = payload.learner_level or (current_user.learner_level if current_user else "beginner")
    if level not in {"beginner", "intermediate", "advanced"}:
        level = "beginner"

    lesson_title: Optional[str] = None
    if payload.lesson_slug:
        lesson = db.query(Lesson).filter(Lesson.slug == payload.lesson_slug).first()
        if lesson:
            lesson_title = lesson.title

    validated_ir: Optional[CircuitIR] = None
    validation_error: Optional[str] = None
    if payload.circuit_ir is not None:
        try:
            validated_ir = CircuitIR.model_validate(payload.circuit_ir)
        except Exception as exc:
            errs = getattr(exc, "errors", None)
            if callable(errs):
                parts = []
                for e in errs()[:3]:
                    loc = ".".join(str(p) for p in e.get("loc", [])) or "circuit_ir"
                    parts.append(f"{loc}: {e.get('msg', 'invalid value')}")
                validation_error = "; ".join(parts)
            else:
                validation_error = "Invalid Circuit IR payload."

    sim_result: Optional[Dict[str, Any]] = None
    if payload.simulation_id:
        rec = db.query(SimulationRecord).filter(SimulationRecord.id == payload.simulation_id).first()
        if rec and (
            (current_user is not None and rec.user_id == current_user.id)
            or (rec.user_id is None and current_user is None)
        ):
            sim_result = rec.result_payload
            if validated_ir is None:
                try:
                    validated_ir = CircuitIR.model_validate(rec.circuit_ir)
                except Exception:
                    pass
    elif validated_ir is not None and payload.run_if_missing and current_user is not None:
        try:
            sim_result = await run_in_threadpool(run_simulation, validated_ir, 1024, None, False)
        except (SimulatorBusyError, ValueError):
            sim_result = None

    lang = payload.language.strip().lower() if payload.language else "en"
    if lang not in _VALID_MENTOR_LANGUAGES:
        lang = "en"

    return level, lesson_title, validated_ir, sim_result, validation_error, lang


def _save_mentor_conversation(
    db: Session,
    settings: Any,
    current_user: Optional[User],
    question: str,
    lesson_slug: Optional[str],
    validated_ir: Optional[CircuitIR],
    reply: Dict[str, Any],
) -> None:
    if current_user is None:
        _prune_anonymous_rows(db, MentorConversation, settings.max_anon_records)
    conv = MentorConversation(
        user_id=current_user.id if current_user else None,
        question=question,
        response=reply["answer"],
        mode=reply["mode"],
        context_summary={
            "lesson_slug": lesson_slug,
            "has_circuit": validated_ir is not None,
            "grounded_on_simulation": reply["grounded_on_simulation"],
        },
    )
    db.add(conv)
    db.commit()


@router.post("/mentor/chat")
async def mentor_chat(
    payload: MentorChatRequest,
    current_user: Optional[User] = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    settings = get_settings()
    level, lesson_title, validated_ir, sim_result, validation_error, lang = await _prepare_mentor_context(
        payload, current_user, db
    )
    reply = await generate_mentor_response(
        question=payload.question,
        learner_level=level,
        lesson_title=lesson_title,
        circuit=validated_ir,
        simulation_result=sim_result,
        validation_error=validation_error,
        language=lang,
    )
    reply["language"] = lang
    _save_mentor_conversation(db, settings, current_user, payload.question, payload.lesson_slug, validated_ir, reply)
    return reply


@router.post("/mentor/stream")
async def mentor_stream(
    payload: MentorChatRequest,
    current_user: Optional[User] = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    settings = get_settings()
    level, lesson_title, validated_ir, sim_result, validation_error, lang = await _prepare_mentor_context(
        payload, current_user, db
    )

    async def event_stream():
        try:
            async for event_type, data in stream_mentor_response(
                question=payload.question,
                learner_level=level,
                lesson_title=lesson_title,
                circuit=validated_ir,
                simulation_result=sim_result,
                validation_error=validation_error,
                language=lang,
            ):
                if event_type == "done":
                    try:
                        _save_mentor_conversation(
                            db, settings, current_user, payload.question, payload.lesson_slug, validated_ir, data
                        )
                    except Exception:
                        db.rollback()
                yield f"event: {event_type}\ndata: {json.dumps(data, ensure_ascii=False)}\n\n"
        except Exception:
            yield f"event: error\ndata: {json.dumps({'detail': 'Streaming interrupted.'})}\n\n"

    return StreamingResponse(
        event_stream(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-store",
            "X-Accel-Buffering": "no",
        },
    )


@router.get("/mentor/history")
def get_mentor_history(
    limit: int = Query(default=20, ge=1, le=50),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    rows = (
        db.query(MentorConversation)
        .filter(MentorConversation.user_id == current_user.id)
        .order_by(MentorConversation.created_at.desc())
        .limit(limit)
        .all()
    )
    return {
        "history": [
            {
                "id": r.id,
                "question": r.question,
                "response": r.response,
                "mode": r.mode,
                "context_summary": r.context_summary or {},
                "created_at": r.created_at.isoformat() if r.created_at else None,
            }
            for r in rows
        ]
    }


@router.delete("/mentor/history")
def clear_mentor_history(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    deleted = (
        db.query(MentorConversation)
        .filter(MentorConversation.user_id == current_user.id)
        .delete(synchronize_session=False)
    )
    db.commit()
    return {"status": "cleared", "deleted_count": int(deleted)}
