"""Преобразование ошибок в единый HTTP-контракт."""

import logging
from typing import Literal

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from pydantic import BaseModel, ConfigDict
from starlette.exceptions import HTTPException

from backend.services.study import ConflictError, NotFoundError

logger = logging.getLogger(__name__)


class ErrorResponse(BaseModel):
    """Два поля публичной ошибки."""

    model_config = ConfigDict(extra="forbid")
    detail: str
    code: Literal[
        "bad_request",
        "not_found",
        "method_not_allowed",
        "conflict",
        "validation_error",
        "internal_error",
    ]


ERRORS = {
    400: ("Некорректный JSON", "bad_request"),
    404: ("Ресурс не найден", "not_found"),
    405: ("Метод не поддерживается", "method_not_allowed"),
    409: ("Конфликт данных", "conflict"),
    422: ("Недопустимое значение", "validation_error"),
    500: ("Внутренняя ошибка сервера", "internal_error"),
}


def error_responses(*statuses: int) -> dict[int, dict]:
    """Описывает возможные ошибки операции в OpenAPI."""
    return {
        status: {"model": ErrorResponse, "description": ERRORS[status][0]}
        for status in (*statuses, 500)
    }


def error_response(
    status: int, detail: str | None = None, headers: dict[str, str] | None = None
) -> JSONResponse:
    """Формирует ответ без внутренних сведений."""
    default_detail, code = ERRORS[status]
    return JSONResponse(
        status_code=status,
        content={"detail": detail or default_detail, "code": code},
        headers=headers,
    )


def install_error_handlers(app: FastAPI) -> None:
    """Настраивает формат ошибок приложения и маршрутизатора."""

    @app.exception_handler(RequestValidationError)
    async def validation_error(_request: Request, error: RequestValidationError) -> JSONResponse:
        errors = error.errors()
        if any(item["type"] == "json_invalid" for item in errors):
            return error_response(400)
        location = ".".join(map(str, errors[0]["loc"]))
        return error_response(422, f"Недопустимое значение: {location}")

    @app.exception_handler(NotFoundError)
    async def not_found(_request: Request, error: NotFoundError) -> JSONResponse:
        return error_response(404, str(error))

    @app.exception_handler(ConflictError)
    async def conflict(_request: Request, error: ConflictError) -> JSONResponse:
        return error_response(409, str(error))

    @app.exception_handler(HTTPException)
    async def http_error(_request: Request, error: HTTPException) -> JSONResponse:
        status = error.status_code if error.status_code in ERRORS else 500
        return error_response(status, headers=error.headers)

    @app.exception_handler(Exception)
    async def unexpected_error(_request: Request, error: Exception) -> JSONResponse:
        logger.error("Внутренняя ошибка API: %s", type(error).__name__)
        return error_response(500)
