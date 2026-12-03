"""Дымовые тесты StudyFlow."""

from __future__ import annotations

from datetime import UTC, datetime

from fastapi.testclient import TestClient

from backend.config import settings
from backend.main import create_app


def test_health() -> None:
    """Liveness сохраняет статус и возвращает метаданные процесса."""
    client = TestClient(create_app())
    response = client.get("/api/health")

    assert response.status_code == 200
    body = response.json()
    assert set(body) == {"status", "version", "uptime_seconds", "timestamp"}
    assert body["status"] == "ok"
    assert body["version"] == settings.app_version
    assert isinstance(body["uptime_seconds"], int) and body["uptime_seconds"] >= 0
    assert datetime.fromisoformat(body["timestamp"]).tzinfo == UTC
