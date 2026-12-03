"""Запуск Uvicorn с конфигурацией и логами StudyFlow."""

import uvicorn

from backend.config import settings
from backend.observability import configure_logging


def main() -> None:
    """Запускает один процесс с параметрами из окружения."""
    configure_logging(settings)
    uvicorn.run(
        "backend.main:app",
        host=settings.uvicorn_host,
        port=settings.uvicorn_port,
        log_config=None,
        access_log=False,
    )


if __name__ == "__main__":
    main()
