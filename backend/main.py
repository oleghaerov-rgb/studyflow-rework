"""Точка входа FastAPI-приложения StudyFlow."""

from __future__ import annotations

from fastapi import FastAPI

from backend.api.router import router as api_router
from backend.config import settings


def create_app() -> FastAPI:
    """Создаёт приложение и подключает маршруты API."""
    app = FastAPI(title=settings.app_name)
    app.include_router(api_router, prefix=settings.api_prefix)
    return app


app = create_app()
