"""Логи приложения и корреляция HTTP-запросов."""

import json
import logging
import re
import sys
import traceback
from contextvars import ContextVar
from datetime import UTC, datetime
from pathlib import Path
from time import perf_counter
from uuid import uuid4

from starlette.datastructures import Headers, MutableHeaders
from starlette.types import ASGIApp, Message, Receive, Scope, Send

from backend.api.errors import error_response
from backend.config import Settings

logger = logging.getLogger("studyflow")
request_id_context: ContextVar[str | None] = ContextVar("request_id", default=None)
REQUEST_ID_PATTERN = re.compile(r"[A-Za-z0-9._-]{1,64}")


class EventFormatter(logging.Formatter):
    """Выводит один JSON-объект или читаемую строку на событие."""

    def __init__(self, structured: bool) -> None:
        super().__init__()
        self.structured = structured

    def format(self, record: logging.LogRecord) -> str:
        """Добавляет известные поля и не печатает сырые исключения."""
        fields = {
            "timestamp": datetime.fromtimestamp(record.created, UTC).isoformat(),
            "level": record.levelname,
            "event": getattr(record, "event", record.name),
            "message": record.getMessage(),
            "request_id": request_id_context.get(),
        }
        fields.update(getattr(record, "event_fields", {}))
        if self.structured:
            return json.dumps(fields, ensure_ascii=False)
        details = " ".join(
            f"{key}={value}"
            for key, value in fields.items()
            if key not in {"timestamp", "level", "message"} and value is not None
        )
        return f"{fields['timestamp']} {record.levelname} {fields['message']} {details}".rstrip()


def configure_logging(settings: Settings) -> None:
    """Настраивает один поток вывода для приложения и Uvicorn."""
    handler = logging.StreamHandler(sys.stdout)
    handler.setFormatter(EventFormatter(structured=settings.app_env == "production"))
    for name in ("studyflow", "uvicorn"):
        target = logging.getLogger(name)
        target.handlers[:] = [handler]
        target.setLevel(settings.log_level)
        target.propagate = False


def log_exception(level: int, event: str, error: Exception) -> None:
    """Логирует цепочку и все кадры без сообщений исключений и локальных значений."""
    chain = []
    seen = set()
    current: BaseException | None = error
    while current is not None and id(current) not in seen:
        seen.add(id(current))
        chain.append(
            {
                "type": type(current).__name__,
                "frames": [
                    {
                        "file": Path(frame.filename).name,
                        "line": frame.lineno,
                        "function": frame.name,
                    }
                    for frame in traceback.extract_tb(current.__traceback__)
                ],
            }
        )
        current = current.__cause__ or (
            None if current.__suppress_context__ else current.__context__
        )
    logger.log(level, event, extra={"event": event, "event_fields": {"traceback": chain}})


class RequestLoggingMiddleware:
    """Проставляет ID и логирует метаданные ответа, не читая тело запроса."""

    def __init__(self, app: ASGIApp, api_prefix: str) -> None:
        self.app = app
        self.api_prefix = api_prefix

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        supplied = Headers(scope=scope).get("x-request-id", "")
        request_id = supplied if REQUEST_ID_PATTERN.fullmatch(supplied) else str(uuid4())
        token = request_id_context.set(request_id)
        start = perf_counter()
        status = 500
        response_started = False

        async def send_with_id(message: Message) -> None:
            nonlocal status, response_started
            if message["type"] == "http.response.start":
                status = message["status"]
                response_started = True
                MutableHeaders(scope=message)["X-Request-ID"] = request_id
            await send(message)

        try:
            await self.app(scope, receive, send_with_id)
        except Exception as error:
            log_exception(logging.ERROR, "http.error", error)
            if response_started:
                raise RuntimeError("Ответ прерван после отправки заголовков") from None
            await error_response(500)(scope, receive, send_with_id)
        finally:
            path = getattr(scope.get("route"), "path", "<unmatched>")
            if (
                path.startswith("/")
                and scope["path"].startswith(f"{self.api_prefix}/")
                and not path.startswith(f"{self.api_prefix}/")
            ):
                path = f"{self.api_prefix}{path}"
            fields = {
                "method": scope["method"],
                "path": path,
                "status": status,
                "duration_ms": round((perf_counter() - start) * 1000, 3),
            }
            logger.info("HTTP-запрос", extra={"event": "http.request", "event_fields": fields})
            request_id_context.reset(token)
