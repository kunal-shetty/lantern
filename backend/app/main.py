from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import settings
from app.core.database import engine, Base
from app.routers import attendees, ai, auth, certificates, events, payments, public, tickets, uploads


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Create tables if they don't exist (schema is canonical in schema.sql; this is a safety net)
    import app.models.user  # noqa: F401
    import app.models.models  # noqa: F401
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    yield
    await engine.dispose()


app = FastAPI(
    title=settings.APP_NAME,
    version="1.0.0",
    lifespan=lifespan,
    docs_url="/docs" if settings.ENVIRONMENT != "production" else None,
    redoc_url=None,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(events.router)
app.include_router(attendees.router)
app.include_router(public.router)
app.include_router(payments.router)
app.include_router(tickets.router)
app.include_router(ai.router)
app.include_router(certificates.router)
app.include_router(uploads.router)


@app.get("/health")
async def health():
    return {"status": "ok", "service": settings.APP_NAME, "env": settings.ENVIRONMENT}
