from functools import lru_cache

from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    """App settings loaded from environment variables (.env)."""

    # App
    APP_NAME: str = "Lantern API"
    ENVIRONMENT: str = "development"
    DEBUG: bool = True

    # Database (Supabase Postgres, direct connection)
    DATABASE_URL: str = "postgresql+asyncpg://postgres:postgres@localhost:5432/lantern"
    DB_SCHEMA: str = "public"

    # JWT auth
    JWT_SECRET_KEY: str = "change-me-in-production"
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24 * 7  # 7 days
    JWT_ISSUER: str = "lantern-api"

    # CORS — comma-separated list of allowed origins
    CORS_ORIGINS: str = "http://localhost:3000"

    # Razorpay
    RAZORPAY_KEY_ID: str = ""
    RAZORPAY_KEY_SECRET: str = ""
    RAZORPAY_WEBHOOK_SECRET: str = ""

    # Email (Resend)
    RESEND_API_KEY: str = ""
    EMAIL_FROM: str = "Lantern <noreply@uselantern.in>"

    # AI (Groq)
    GROQ_API_KEY: str = ""
    GROQ_MODEL: str = "llama-3.3-70b-versatile"

    # Supabase (storage for posters / certificates only — no Supabase Auth)
    SUPABASE_URL: str = ""
    SUPABASE_SERVICE_ROLE_KEY: str = ""
    SUPABASE_STORAGE_BUCKET_CERTIFICATES: str = "certificates"

    # Frontend URL (used for webhook redirects / emails)
    APP_URL: str = "http://localhost:3000"

    # Analytics IP hashing
    IP_HASH_SALT: str = "lantern-salt"

    @property
    def cors_origins_list(self) -> list[str]:
        return [o.strip() for o in self.CORS_ORIGINS.split(",") if o.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
