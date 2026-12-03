"""Точка входа FastAPI-приложения StudyFlow."""

from __future__ import annotations

import logging
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from time import monotonic

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.exc import SQLAlchemyError

from backend.api.errors import install_error_handlers
from backend.api.router import router as api_router
from backend.config import settings
from backend.db import Database
from backend.observability import RequestLoggingMiddleware, configure_logging, log_exception


def create_app(database_url: str | None = None) -> FastAPI:
    """Создаёт приложение и подключает маршруты API."""

    @asynccontextmanager
    async def lifespan(app: FastAPI) -> AsyncIterator[None]:
        configure_logging(settings)
        database = Database(database_url or settings.database_url)
        app.state.database = database
        try:
            try:
                database.ensure_schema()
            except SQLAlchemyError as error:
                log_exception(logging.WARNING, "sqlite.startup_unavailable", error)
            yield
        finally:
            database.engine.dispose()

    app = FastAPI(title=settings.app_name, version=settings.app_version, lifespan=lifespan)
    app.state.started_at = monotonic()
    install_error_handlers(app)
    if settings.allowed_origins:
        app.add_middleware(
            CORSMiddleware,
            allow_origins=settings.allowed_origins,
            allow_methods=["GET", "POST", "PATCH", "DELETE"],
            allow_headers=["Content-Type", "X-Request-ID"],
            expose_headers=["X-Request-ID"],
        )
    app.add_middleware(RequestLoggingMiddleware, api_prefix=settings.api_prefix)
    app.include_router(api_router, prefix=settings.api_prefix)
    return app


app = create_app()
