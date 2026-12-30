"""QLearn AI backend configuration with production security guards."""

import os
from functools import lru_cache
from pydantic import ConfigDict, model_validator
from pydantic_settings import BaseSettings

_DEFAULT_DEV_SECRET = "qlearn-dev-secret-change-in-production-min-32-chars-2026"
_PLACEHOLDER_MARKERS = (
    "change-me",
    "replace-with",
    "your-secret",
    "dev-secret",
    "example-secret",
    "supersecret",
    "generate_a_unique_random_secret",
    "placeholder",
    "your_db_password",
)
_DEV_ENVIRONMENTS = {"development", "dev", "test", "testing"}


class Settings(BaseSettings):
    model_config = ConfigDict(env_file=".env", extra="ignore")

    app_name: str = "QLearn AI API"
    app_version: str = "2.0.0"
    environment: str = os.getenv("ENVIRONMENT", "development")

    # Database: Neon PostgreSQL authoritative; SQLite fallback only for dev/test
    database_url: str = (
        os.getenv("DATABASE_URL")
        or os.getenv("POSTGRES_URL")
        or os.getenv("POSTGRES_PRISMA_URL")
        or "sqlite:///./qlearn_dev.db"
    )
    direct_database_url: str = (
        os.getenv("DIRECT_DATABASE_URL")
        or os.getenv("DATABASE_URL_UNPOOLED")
        or os.getenv("POSTGRES_URL_NON_POOLING")
        or ""
    )
    auto_create_tables: bool = os.getenv("AUTO_CREATE_TABLES", "false").lower() == "true"

    # Auth / Security
    jwt_secret_key: str = os.getenv("JWT_SECRET_KEY", _DEFAULT_DEV_SECRET)
    passport_signing_secret: str = os.getenv("PASSPORT_SIGNING_SECRET", "")
    totp_encryption_key: str = os.getenv("TOTP_ENCRYPTION_KEY", "")
    jwt_algorithm: str = "HS256"
    jwt_expire_minutes: int = int(os.getenv("JWT_EXPIRE_MINUTES", "1440"))
    auth_cookie_name: str = "qlearn_session"
    cookie_secure: bool = os.getenv("COOKIE_SECURE", "false").lower() == "true"
    admin_mfa_required: bool = os.getenv("ADMIN_MFA_REQUIRED", "false").lower() == "true"

    # Optional env-only administrator bootstrap (never hardcoded credentials)
    admin_bootstrap_email: str = os.getenv("ADMIN_BOOTSTRAP_EMAIL", "")
    admin_bootstrap_password: str = os.getenv("ADMIN_BOOTSTRAP_PASSWORD", "")

    # OAuth 2.0 (Google & GitHub) — disabled cleanly if env vars are absent
    oauth_google_client_id: str = os.getenv("GOOGLE_CLIENT_ID", "")
    oauth_google_client_secret: str = os.getenv("GOOGLE_CLIENT_SECRET", "")
    oauth_github_client_id: str = os.getenv("GITHUB_CLIENT_ID", "")
    oauth_github_client_secret: str = os.getenv("GITHUB_CLIENT_SECRET", "")
    oauth_redirect_base_url: str = os.getenv("OAUTH_REDIRECT_BASE_URL", "")

    # Email Delivery (Resend API or SMTP TLS) for Password Recovery OTPs
    resend_api_key: str = os.getenv("RESEND_API_KEY", "")
    resend_from_email: str = os.getenv("RESEND_FROM_EMAIL", "")
    smtp_host: str = os.getenv("SMTP_HOST", "")
    smtp_port: int = int(os.getenv("SMTP_PORT", "587"))
    smtp_username: str = os.getenv("SMTP_USERNAME", "")
    smtp_password: str = os.getenv("SMTP_PASSWORD", "")
    smtp_from_email: str = os.getenv("SMTP_FROM_EMAIL", "")
    smtp_use_tls: bool = os.getenv("SMTP_USE_TLS", "true").lower() == "true"

    # CORS
    cors_origins: str = os.getenv(
        "CORS_ORIGINS", "http://localhost:3000,http://127.0.0.1:3000"
    )
    trusted_proxy_headers: bool = os.getenv("TRUSTED_PROXY_HEADERS", "false").lower() == "true"

    # Quantum Simulation Limits
    max_qubits: int = int(os.getenv("MAX_QUBITS", "8"))
    max_operations: int = int(os.getenv("MAX_OPERATIONS", "128"))
    max_shots: int = int(os.getenv("MAX_SHOTS", "8192"))
    default_shots: int = int(os.getenv("DEFAULT_SHOTS", "1024"))
    max_code_length: int = int(os.getenv("MAX_CODE_LENGTH", "8000"))
    max_simulation_concurrency: int = int(os.getenv("MAX_SIMULATION_CONCURRENCY", "4"))
    max_step_qubits: int = int(os.getenv("MAX_STEP_QUBITS", "6"))
    max_step_operations: int = int(os.getenv("MAX_STEP_OPERATIONS", "32"))
    max_anon_records: int = int(os.getenv("MAX_ANON_RECORDS", "500"))

    # Rate Limiting (requests per minute per client IP)
    rate_limit_per_minute: int = int(os.getenv("RATE_LIMIT_PER_MINUTE", "120"))
    auth_rate_limit_per_minute: int = int(os.getenv("AUTH_RATE_LIMIT_PER_MINUTE", "30"))
    sensitive_rate_limit_per_minute: int = int(os.getenv("SENSITIVE_RATE_LIMIT_PER_MINUTE", "10"))
    simulation_rate_limit_per_minute: int = int(os.getenv("SIMULATION_RATE_LIMIT_PER_MINUTE", "60"))
    mentor_rate_limit_per_minute: int = int(os.getenv("MENTOR_RATE_LIMIT_PER_MINUTE", "30"))
    rate_limit_max_clients: int = int(os.getenv("RATE_LIMIT_MAX_CLIENTS", "10000"))

    # AI Mentor (QT) Provider Configuration (server-side only)
    llm_provider: str = os.getenv("LLM_PROVIDER", "none")  # gemini | openai | none
    llm_api_key: str = os.getenv("LLM_API_KEY", "")
    llm_model: str = os.getenv("LLM_MODEL", "gemini-2.0-flash")
    llm_base_url: str = os.getenv("LLM_BASE_URL", "")
    llm_timeout_seconds: float = float(os.getenv("LLM_TIMEOUT_SECONDS", "30.0"))
    llm_max_output_tokens: int = int(os.getenv("LLM_MAX_OUTPUT_TOKENS", "1200"))
    llm_thinking_level: str = os.getenv("LLM_THINKING_LEVEL", "MINIMAL")

    # Demo educator seeding (development/test ONLY — never seeded in production)
    demo_instructor_password: str = os.getenv("DEMO_INSTRUCTOR_PASSWORD", "InstructorDemo2026!")

    def google_oauth_configured(self) -> bool:
        return bool(self.oauth_google_client_id.strip() and self.oauth_google_client_secret.strip())

    def github_oauth_configured(self) -> bool:
        return bool(self.oauth_github_client_id.strip() and self.oauth_github_client_secret.strip())

    def email_configured(self) -> bool:
        resend_ok = bool(self.resend_api_key.strip() and self.resend_from_email.strip())
        smtp_ok = bool(self.smtp_host.strip() and self.smtp_from_email.strip())
        return resend_ok or smtp_ok

    def get_oauth_base_url(self) -> str:
        if self.oauth_redirect_base_url.strip():
            return self.oauth_redirect_base_url.strip().rstrip("/")
        origins = [o.strip().rstrip("/") for o in self.cors_origins.split(",") if o.strip()]
        return origins[0] if origins else "http://localhost:3000"

    @model_validator(mode="after")
    def validate_production_guards(self) -> "Settings":
        if not (5 <= self.jwt_expire_minutes <= 10080):
            raise ValueError("JWT_EXPIRE_MINUTES must be between 5 and 10080 minutes.")
        if self.environment.lower() not in _DEV_ENVIRONMENTS:
            lowered = self.jwt_secret_key.lower()
            if (
                self.jwt_secret_key == _DEFAULT_DEV_SECRET
                or len(self.jwt_secret_key) < 32
                or len(set(self.jwt_secret_key)) < 10
                or any(marker in lowered for marker in _PLACEHOLDER_MARKERS)
            ):
                raise ValueError(
                    "Non-development environment requires a high-entropy, non-placeholder JWT_SECRET_KEY of at least 32 characters."
                )
            if self.database_url.startswith("sqlite"):
                raise ValueError(
                    "Non-development environment requires PostgreSQL (DATABASE_URL cannot be sqlite://)."
                )
            if "your_db_password" in self.database_url.lower():
                raise ValueError("DATABASE_URL contains an unreplaced template password.")
            origins = [o.strip() for o in self.cors_origins.split(",") if o.strip()]
            if "*" in origins:
                raise ValueError(
                    "Non-development environment must not use wildcard '*' in CORS_ORIGINS with credentials enabled."
                )
            if self.smtp_host.strip() and not self.smtp_use_tls:
                raise ValueError("Non-development environment requires SMTP_USE_TLS=true when SMTP_HOST is set.")
            if self.oauth_redirect_base_url.strip() and not self.oauth_redirect_base_url.strip().lower().startswith("https://"):
                raise ValueError("Non-development environment requires HTTPS for OAUTH_REDIRECT_BASE_URL.")
            if any(not o.lower().startswith("https://") for o in origins):
                raise ValueError("Non-development environment requires HTTPS origins in CORS_ORIGINS.")
            if self.admin_bootstrap_password and len(self.admin_bootstrap_password.encode("utf-8")) > 72:
                raise ValueError("ADMIN_BOOTSTRAP_PASSWORD must not exceed 72 UTF-8 bytes.")
        return self


@lru_cache
def get_settings() -> Settings:
    return Settings()
