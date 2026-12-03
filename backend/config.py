"""Настройки приложения StudyFlow.

Значения читаются из переменных окружения при импорте модуля.
Движок SQLAlchemy и подключение к базе появятся на этапе прототипа:
`database_url` пока только хранит адрес.
"""

from __future__ import annotations

import os
from dataclasses import dataclass, field


def _env(name: str, default: str) -> str:
    """Читает переменную окружения, возвращая `default` для пустого значения."""
    value = os.getenv(name, "").strip()
    return value or default


@dataclass(frozen=True, slots=True)
class Settings:
    """Параметры приложения, общие для всех модулей."""

    app_name: str = "StudyFlow API"
    api_prefix: str = "/api"
    log_level: str = field(default_factory=lambda: _env("LOG_LEVEL", "INFO").upper())
    database_url: str = field(
        default_factory=lambda: _env("DATABASE_URL", "sqlite:///./studyflow.db")
    )


settings = Settings()
