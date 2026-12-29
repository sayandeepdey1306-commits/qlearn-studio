"""SQLAlchemy database engine and session management (Neon PostgreSQL / SQLite dev)."""

import os
from typing import Generator
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit
from sqlalchemy import create_engine, event
from sqlalchemy.engine import Engine
from sqlalchemy.orm import DeclarativeBase, sessionmaker, Session
from sqlalchemy.pool import NullPool

from app.core.config import get_settings


class Base(DeclarativeBase):
    pass


def normalize_database_url(url: str) -> str:
    """Normalize Postgres URIs from Neon/Vercel for SQLAlchemy + psycopg2."""
    if url.startswith("sqlite"):
        return url
    normalized = url
    if normalized.startswith("postgres://"):
        normalized = "postgresql+psycopg2://" + normalized[len("postgres://") :]
    elif normalized.startswith("postgresql://"):
        normalized = "postgresql+psycopg2://" + normalized[len("postgresql://") :]

    parts = urlsplit(normalized)
    unsupported = {"pgbouncer", "supa", "workaround", "connection_limit"}
    query = [(k, v) for k, v in parse_qsl(parts.query, keep_blank_values=True) if k not in unsupported]
    host = (parts.hostname or "").lower()
    is_local = host in {"localhost", "127.0.0.1", "::1", "postgres", ""}
    if not is_local and not any(k.lower() == "sslmode" for k, _ in query):
        query.append(("sslmode", "require"))
    return urlunsplit((parts.scheme, parts.netloc, parts.path, urlencode(query), parts.fragment))


def _build_engine():
    settings = get_settings()
    url = normalize_database_url(settings.database_url)
    connect_args = {}
    engine_kwargs: dict = {"pool_pre_ping": True}
    if url.startswith("sqlite"):
        connect_args = {"check_same_thread": False}
    else:
        connect_args = {"connect_timeout": 10}
        host = (urlsplit(url).hostname or "").lower()
        if "-pooler" in host:
            # Neon PgBouncer handles pooling cleanly without starving async Fluid Compute handlers
            engine_kwargs["poolclass"] = NullPool
        elif os.getenv("VERCEL"):
            engine_kwargs.update({"pool_size": 2, "max_overflow": 3, "pool_recycle": 240})
        else:
            engine_kwargs["pool_recycle"] = 240
    eng = create_engine(url, connect_args=connect_args, **engine_kwargs)

    if url.startswith("sqlite"):
        @event.listens_for(eng, "connect")
        def _enable_sqlite_fks(dbapi_connection, _connection_record):
            cursor = dbapi_connection.cursor()
            cursor.execute("PRAGMA foreign_keys=ON")
            cursor.close()

    return eng


engine: Engine = _build_engine()
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


def get_db() -> Generator[Session, None, None]:
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
