"""QLearn AI FastAPI application entrypoint."""

from collections import OrderedDict
from contextlib import asynccontextmanager
import logging
import os
import re
import threading
import time
import uuid

from fastapi import FastAPI, Request, Response
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException
import qiskit
import qiskit_aer
from sqlalchemy import inspect as sa_inspect, text

from app.api.v1 import admin_routes, auth, community_routes, hult_routes, learning_routes, quantum_routes
from app.core.config import get_settings
from app.core.database import Base, SessionLocal, engine
from app.db.seed import seed_database
from app.quantum.sdk_adapters import list_sdk_adapters
from app.quantum.simulator import get_active_simulation_count

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s %(levelname)s %(name)s %(message)s",
)
logger = logging.getLogger("qlearn.api")

_REQUEST_ID_RE = re.compile(r"^[A-Za-z0-9\-_]{1,64}$")

# Bounded LRU sliding-window rate limiter keyed by (bucket_name, client_ip)
_rate_lock = threading.Lock()
_rate_buckets: "OrderedDict[str, list[float]]" = OrderedDict()


def _sanitize_request_id(header_value: str | None) -> str:
    if header_value and _REQUEST_ID_RE.match(header_value.strip()):
        return header_value.strip()
    return str(uuid.uuid4())


def _apply_security_headers(headers: dict | Response.headers.__class__, is_prod: bool) -> None:
    headers["X-Content-Type-Options"] = "nosniff"
    headers["X-Frame-Options"] = "DENY"
    headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    headers["Permissions-Policy"] = "camera=(), microphone=(), geolocation=()"
    headers["Content-Security-Policy"] = "default-src 'none'; frame-ancestors 'none'"
    if is_prod:
        headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains"


def _select_rate_bucket(path: str, settings) -> tuple[str, int]:
    if path in {
        "/api/v1/auth/forgot-password",
        "/api/v1/auth/reset-password",
        "/api/v1/auth/admin/login",
        "/api/v1/auth/admin/mfa/setup",
        "/api/v1/auth/admin/mfa/enable",
        "/api/v1/support",
        "/api/v1/requests",
    }:
        return "sensitive", settings.sensitive_rate_limit_per_minute
    if path.startswith("/api/v1/auth/"):
        return "auth", settings.auth_rate_limit_per_minute
    if (
        path.startswith("/api/v1/simulations")
        or path == "/api/v1/code/parse"
        or path.endswith("/verify")
        or path.endswith("/optimize")
        or (path.startswith("/api/v1/impact-cases/") and path.endswith("/solve"))
        or (path.startswith("/api/v1/challenges/") and path.endswith("/attempts"))
    ):
        return "sim", settings.simulation_rate_limit_per_minute
    if path.startswith("/api/v1/mentor/"):
        return "mentor", settings.mentor_rate_limit_per_minute
    return "default", settings.rate_limit_per_minute


def _check_rate_limit(key: str, limit: int, max_clients: int) -> bool:
    now = time.time()
    window_start = now - 60.0
    with _rate_lock:
        bucket = _rate_buckets.get(key)
        if bucket is None:
            if len(_rate_buckets) >= max_clients:
                _rate_buckets.popitem(last=False)
            bucket = []
        else:
            bucket = [t for t in bucket if t >= window_start]
            _rate_buckets.move_to_end(key)

        if len(bucket) >= limit:
            _rate_buckets[key] = bucket
            return False

        bucket.append(now)
        _rate_buckets[key] = bucket
        return True


def _error_code_for_status(status_code: int) -> str:
    return {
        400: "BAD_REQUEST",
        401: "UNAUTHORIZED",
        403: "FORBIDDEN",
        404: "NOT_FOUND",
        409: "CONFLICT",
        422: "VALIDATION_ERROR",
        429: "RATE_LIMITED",
        503: "SERVICE_UNAVAILABLE",
    }.get(status_code, "INTERNAL_ERROR" if status_code >= 500 else "HTTP_ERROR")


def reset_rate_limiter() -> None:
    """Test helper to clear in-memory rate-limit buckets."""
    with _rate_lock:
        _rate_buckets.clear()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    settings = get_settings()
    if settings.auto_create_tables:
        # P1-D1 safety guard: never run create_all() against an older Alembic-managed DB (would create
        # v2 child tables while leaving `users` missing v2 columns, breaking startup & Alembic 0004).
        skip_create = False
        try:
            insp = sa_inspect(engine)
            if "alembic_version" in insp.get_table_names():
                with engine.connect() as conn:
                    ver = conn.execute(text("SELECT version_num FROM alembic_version LIMIT 1")).scalar()
                if ver and ver != "0004_v2_master_schema":
                    logger.error(
                        "Skipping AUTO_CREATE_TABLES because alembic_version=%s is behind 0004_v2_master_schema. Run `alembic upgrade head` first.",
                        ver,
                    )
                    skip_create = True
        except Exception as exc:
            logger.warning("Could not inspect alembic_version: %s", type(exc).__name__)
        if not skip_create:
            Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        seed_database(db)
    except Exception as exc:
        logger.warning("Startup seed skipped or failed: %s", type(exc).__name__)
    finally:
        db.close()
    yield


def create_app() -> FastAPI:
    settings = get_settings()
    is_prod = settings.environment.lower() not in {"development", "dev", "test", "testing"}

    app = FastAPI(
        title=settings.app_name,
        version=settings.app_version,
        description="QLearn AI: Interactive Quantum Algorithm Learning Platform",
        lifespan=lifespan,
        docs_url=None if is_prod else "/docs",
        redoc_url=None if is_prod else "/redoc",
        openapi_url=None if is_prod else "/openapi.json",
    )

    origins = [o.strip().rstrip("/") for o in settings.cors_origins.split(",") if o.strip()]
    app.add_middleware(
        CORSMiddleware,
        allow_origins=origins,
        allow_credentials=True,
        allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        allow_headers=["Authorization", "Content-Type", "X-Request-ID"],
        expose_headers=["X-Request-ID"],
    )

    @app.exception_handler(StarletteHTTPException)
    async def http_exception_handler(request: Request, exc: StarletteHTTPException):
        req_id = getattr(request.state, "request_id", str(uuid.uuid4()))
        diagnostics = None
        if isinstance(exc.detail, dict):
            detail_msg = str(exc.detail.get("message", "Request error."))
            diagnostics = exc.detail
        else:
            detail_msg = str(exc.detail)
        body = {
            "detail": detail_msg,
            "error_code": _error_code_for_status(exc.status_code),
            "request_id": req_id,
        }
        if diagnostics is not None:
            body["diagnostics"] = diagnostics
        resp = JSONResponse(status_code=exc.status_code, content=body)
        resp.headers["X-Request-ID"] = req_id
        _apply_security_headers(resp.headers, is_prod)
        return resp

    @app.exception_handler(RequestValidationError)
    async def validation_exception_handler(request: Request, exc: RequestValidationError):
        req_id = getattr(request.state, "request_id", str(uuid.uuid4()))
        messages = []
        for err in exc.errors()[:5]:
            loc = ".".join(str(p) for p in err.get("loc", []) if p != "body")
            msg = err.get("msg", "Invalid input")
            messages.append(f"{loc}: {msg}" if loc else msg)
        body = {
            "detail": "; ".join(messages) if messages else "Request validation failed.",
            "error_code": "VALIDATION_ERROR",
            "request_id": req_id,
        }
        resp = JSONResponse(status_code=422, content=body)
        resp.headers["X-Request-ID"] = req_id
        _apply_security_headers(resp.headers, is_prod)
        return resp

    @app.exception_handler(Exception)
    async def unhandled_exception_handler(request: Request, exc: Exception):
        req_id = getattr(request.state, "request_id", str(uuid.uuid4()))
        logger.error("req_id=%s unhandled_error=%s", req_id, type(exc).__name__)
        body = {
            "detail": "An unexpected internal error occurred.",
            "error_code": "INTERNAL_ERROR",
            "request_id": req_id,
        }
        resp = JSONResponse(status_code=500, content=body)
        resp.headers["X-Request-ID"] = req_id
        _apply_security_headers(resp.headers, is_prod)
        return resp

    @app.middleware("http")
    async def request_id_security_and_rate_limit(request: Request, call_next):
        req_id = _sanitize_request_id(request.headers.get("X-Request-ID"))
        request.state.request_id = req_id

        # Bounded sliding-window rate limit (bypassed for /health and CORS preflight)
        if request.url.path != "/health" and request.method != "OPTIONS":
            client_ip = request.client.host if request.client else "unknown"
            if settings.trusted_proxy_headers:
                if os.getenv("VERCEL"):
                    real_ip = request.headers.get("x-vercel-forwarded-for") or request.headers.get("X-Real-IP")
                else:
                    real_ip = request.headers.get("X-Real-IP")
                if real_ip:
                    client_ip = real_ip.split(",")[0].strip()[:64] or client_ip
                else:
                    fwd = request.headers.get("X-Forwarded-For")
                    if fwd:
                        parts = [p.strip() for p in fwd.split(",") if p.strip()]
                        client_ip = parts[-1][:64] if parts else client_ip
            bucket_name, limit = _select_rate_bucket(request.url.path, settings)
            if not _check_rate_limit(f"{bucket_name}:{client_ip}", limit, settings.rate_limit_max_clients):
                headers = {"X-Request-ID": req_id, "Retry-After": "60"}
                req_origin = request.headers.get("origin")
                if req_origin and req_origin.rstrip("/") in origins:
                    headers["Access-Control-Allow-Origin"] = req_origin
                    headers["Access-Control-Allow-Credentials"] = "true"
                    headers["Vary"] = "Origin"
                resp = JSONResponse(
                    status_code=429,
                    content={
                        "detail": "Rate limit exceeded. Please wait before sending more requests.",
                        "error_code": "RATE_LIMITED",
                        "request_id": req_id,
                    },
                    headers=headers,
                )
                _apply_security_headers(resp.headers, is_prod)
                return resp

        t0 = time.perf_counter()
        response: Response = await call_next(request)
        elapsed_ms = round((time.perf_counter() - t0) * 1000.0, 2)
        response.headers["X-Request-ID"] = req_id
        _apply_security_headers(response.headers, is_prod)
        if any(
            request.url.path.startswith(p)
            for p in (
                "/api/v1/auth/",
                "/api/v1/passport/",
                "/api/v1/progress",
                "/api/v1/instructor/",
                "/api/v1/admin/",
                "/api/v1/circuits",
                "/api/v1/simulations",
                "/api/v1/mentor/",
                "/api/v1/requests/mine",
                "/api/v1/support/mine",
            )
        ):
            response.headers["Cache-Control"] = "no-store"
        # Safe structured logging — never log bodies, passwords, tokens, or API keys
        logger.info(
            "req_id=%s method=%s path=%s status=%s duration_ms=%.2f",
            req_id,
            request.method,
            request.url.path,
            response.status_code,
            elapsed_ms,
        )
        return response

    @app.get("/health", tags=["System"])
    def health():
        db_ok = False
        try:
            with engine.connect() as conn:
                conn.execute(text("SELECT 1"))
            db_ok = True
        except Exception:
            db_ok = False
        if is_prod:
            return JSONResponse(status_code=200 if db_ok else 503, content={"status": "ok" if db_ok else "degraded"})
        payload = {
            "status": "ok" if db_ok else "degraded",
            "service": settings.app_name,
            "version": settings.app_version,
            "database_connected": db_ok,
            "database_dialect": engine.dialect.name,
            "qiskit_version": qiskit.__version__,
            "qiskit_aer_version": qiskit_aer.__version__,
            "sdk_adapters": list_sdk_adapters(),
            "max_qubits": settings.max_qubits,
            "max_shots": settings.max_shots,
            "max_simulation_concurrency": settings.max_simulation_concurrency,
            "active_simulation_jobs": get_active_simulation_count(),
            "llm_mode": "live_llm" if (settings.llm_api_key and settings.llm_provider in {"gemini", "openai"}) else "offline_grounded",
        }
        return JSONResponse(status_code=200 if db_ok else 503, content=payload)

    app.include_router(auth.router, prefix="/api/v1")
    app.include_router(quantum_routes.router, prefix="/api/v1")
    app.include_router(learning_routes.router, prefix="/api/v1")
    app.include_router(hult_routes.router, prefix="/api/v1")
    app.include_router(community_routes.router, prefix="/api/v1")
    app.include_router(admin_routes.router, prefix="/api/v1")

    return app


app = create_app()
