"""Точка входа FastAPI-приложения StudyFlow."""

from __future__ import annotations

import logging
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI
from sqlalchemy.exc import SQLAlchemyError

from backend.api.errors import install_error_handlers
from backend.api.router import router as api_router
from backend.config import settings
from backend.db import Database

logger = logging.getLogger(__name__)


def create_app(database_url: str | None = None) -> FastAPI:
    """Создаёт приложение и подключает маршруты API."""

    @asynccontextmanager
    async def lifespan(app: FastAPI) -> AsyncIterator[None]:
        database = Database(database_url or settings.database_url)
        app.state.database = database
        try:
            try:
                database.ensure_schema()
            except SQLAlchemyError as error:
                logger.warning("SQLite недоступна при старте: %s", type(error).__name__)
            yield
        finally:
            database.engine.dispose()

    app = FastAPI(title=settings.app_name, lifespan=lifespan)
    install_error_handlers(app)
    app.include_router(api_router, prefix=settings.api_prefix)
    return app


app = create_app()
