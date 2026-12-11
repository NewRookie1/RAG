"""Seekwell API entry point.

Run locally with::

    uvicorn app.main:app --reload --port 8000

Prefer ``create_app()`` in tests so each test gets an isolated service
(via ``Settings(data_dir=tmp_path)``) instead of global state.
"""

from __future__ import annotations

import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.routes import legacy_router, router
from app.core.config import Settings, get_settings
from app.rag.embeddings import EmbeddingService
from app.rag.generator import AnswerGenerator
from app.rag.service import RagService
from app.rag.store import VectorStore

logger = logging.getLogger(__name__)


def build_service(settings: Settings) -> RagService:
    settings.ensure_dirs()
    store = VectorStore(index_dir=settings.index_dir)
    return RagService(
        settings=settings,
        store=store,
        embedder=EmbeddingService(settings),
        generator=AnswerGenerator(settings),
    )


def create_app(settings: Settings | None = None) -> FastAPI:
    settings = settings or get_settings()
    logging.basicConfig(
        level=logging.INFO,
        format="%(asctime)s %(levelname)s %(name)s: %(message)s",
    )

    @asynccontextmanager
    async def lifespan(app: FastAPI):
        service: RagService = app.state.rag_service
        service.load()
        health = service.health()
        if not service.is_configured:
            logger.warning(
                "GEMINI_API_KEY is not set — API runs in degraded mode "
                "(/health reports 'degraded'; uploads/questions return 503)."
            )
        logger.info(
            "%s v%s ready (documents=%d, chunks=%d)",
            settings.app_name,
            settings.app_version,
            health["documents"],
            health["chunks"],
        )
        yield

    app = FastAPI(
        title=settings.app_name,
        version=settings.app_version,
        lifespan=lifespan,
    )
    app.state.settings = settings
    app.state.rag_service = build_service(settings)

    cors_kwargs: dict = {
        "allow_credentials": True,
        "allow_methods": ["*"],
        "allow_headers": ["*"],
    }
    if settings.environment == "development":
        # Dev servers may land on any free port (Next.js picks 3001+ when
        # 3000 is busy), so allow any localhost/127.0.0.1 port in dev only.
        cors_kwargs["allow_origin_regex"] = r"http://(localhost|127\.0\.0\.1)(:\d+)?"
    else:
        cors_kwargs["allow_origins"] = settings.cors_origins
    app.add_middleware(CORSMiddleware, **cors_kwargs)

    app.include_router(router, prefix=settings.api_prefix)
    app.include_router(legacy_router)

    @app.get("/", tags=["meta"])
    def root() -> dict:
        return {
            "service": settings.app_name,
            "version": settings.app_version,
            "docs": "/docs",
            "health": f"{settings.api_prefix}/health",
        }

    @app.get("/health", include_in_schema=False)
    def root_health() -> dict:
        return app.state.rag_service.health()

    return app


app = create_app()
