"""Проверки жизни процесса и готовности SQLite."""

import logging
from datetime import UTC, datetime
from time import monotonic
from typing import Literal

from fastapi import APIRouter, Request
from fastapi.responses import JSONResponse
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy.exc import SQLAlchemyError

from backend.api.errors import error_response, error_responses
from backend.db import Database
from backend.observability import log_exception

router = APIRouter()


class HealthResponse(BaseModel):
    """Метаданные живого процесса."""

    model_config = ConfigDict(extra="forbid")
    status: Literal["ok"]
    version: str = Field(min_length=1)
    uptime_seconds: int = Field(ge=0)
    timestamp: datetime


class ReadinessResponse(BaseModel):
    """Результат проверки подключения и таблиц SQLite."""

    model_config = ConfigDict(extra="forbid")
    status: Literal["ok"]
    database: Literal["ok"]


@router.get("/health", summary="Проверка жизни процесса", responses=error_responses())
async def health(request: Request) -> HealthResponse:
    """FR-001. Возвращает метаданные процесса без обращения к БД."""
    return HealthResponse(
        status="ok",
        version=request.app.version,
        uptime_seconds=int(monotonic() - request.app.state.started_at),
        timestamp=datetime.now(UTC),
    )


@router.get(
    "/health/ready",
    summary="Готовность принимать трафик",
    response_model=ReadinessResponse,
    responses=error_responses(503),
)
def readiness(request: Request) -> ReadinessResponse | JSONResponse:
    """FR-001. Проверяет SQLite; возвращает 503, пока база недоступна."""
    database: Database = request.app.state.database
    try:
        database.check_ready()
    except SQLAlchemyError as error:
        log_exception(logging.WARNING, "sqlite.not_ready", error)
        return error_response(503)
    return ReadinessResponse(status="ok", database="ok")
