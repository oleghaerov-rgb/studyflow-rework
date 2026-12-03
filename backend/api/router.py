"""Маршруты API StudyFlow."""

from __future__ import annotations

from fastapi import APIRouter

router = APIRouter()


@router.get("/health", summary="Проверка работоспособности сервиса")
async def health() -> dict[str, str]:
    """Возвращает статус сервиса."""
    return {"status": "ok"}
