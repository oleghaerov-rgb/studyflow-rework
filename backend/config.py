"""Параметры StudyFlow, считываемые из окружения при запуске."""

import re
from typing import Literal, Self
from urllib.parse import urlsplit

from pydantic import Field, SecretStr, field_validator, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict
from sqlalchemy.engine import make_url
from sqlalchemy.exc import ArgumentError


class Settings(BaseSettings):
    """Значения по умолчанию предназначены для локальной разработки."""

    model_config = SettingsConfigDict(
        env_file=".env", env_file_encoding="utf-8", extra="ignore", hide_input_in_errors=True
    )

    app_env: Literal["development", "production"] = "development"
    app_name: str = "StudyFlow API"
    app_version: str = Field(default="0.1.0", min_length=1)
    secret_key: SecretStr | None = Field(default=None, repr=False)
    api_prefix: str = "/api"
    cors_origins: str = ""
    log_level: Literal["DEBUG", "INFO", "WARNING", "ERROR", "CRITICAL"] = "INFO"
    database_url: str = "sqlite:///./studyflow.db"
    uvicorn_host: str = "127.0.0.1"
    uvicorn_port: int = Field(default=8000, ge=1, le=65535)

    @field_validator("log_level", mode="before")
    @classmethod
    def normalize_log_level(cls, value: object) -> object:
        """Принимает уровни логирования без учёта регистра."""
        return value.strip().upper() if isinstance(value, str) else value

    @field_validator("api_prefix")
    @classmethod
    def validate_prefix(cls, value: str) -> str:
        """Не даёт создать маршруты с недопустимым префиксом."""
        if not re.fullmatch(r"(?:/[a-zA-Z0-9_-]+)+", value):
            raise ValueError("API_PREFIX должен иметь вид /api без завершающего слеша")
        return value

    @field_validator("database_url")
    @classmethod
    def validate_database_url(cls, value: str) -> str:
        """Отклоняет некорректную строку соединения без вывода её значения."""
        try:
            url = make_url(value)
        except ArgumentError:
            raise ValueError("DATABASE_URL должен быть корректным URL SQLite") from None
        if url.drivername not in {"sqlite", "sqlite+pysqlite"} or not url.database or url.host:
            raise ValueError("DATABASE_URL должен указывать на файл SQLite")
        return value

    @field_validator("cors_origins")
    @classmethod
    def validate_origins(cls, value: str) -> str:
        """Разрешает только явные HTTP(S) origins."""
        for origin in filter(None, map(str.strip, value.split(","))):
            parsed = urlsplit(origin)
            if (
                parsed.scheme not in {"http", "https"}
                or not parsed.hostname
                or parsed.username
                or parsed.password
                or parsed.path
                or parsed.query
                or parsed.fragment
            ):
                raise ValueError("CORS_ORIGINS требует список HTTP(S) origins через запятую")
        return value

    @property
    def allowed_origins(self) -> list[str]:
        """Возвращает только явно разрешённые origins."""
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]

    @model_validator(mode="after")
    def require_production_secret(self) -> Self:
        """Останавливает production при пустом или демонстрационном секрете."""
        secret = self.secret_key.get_secret_value().strip() if self.secret_key else ""
        if self.app_env == "production" and secret in {"", "change-me", "change-me-in-production"}:
            raise ValueError("SECRET_KEY обязателен в production и не должен быть демонстрационным")
        return self


settings = Settings()
