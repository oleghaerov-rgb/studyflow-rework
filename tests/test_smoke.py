"""Дымовые тесты StudyFlow."""

from __future__ import annotations

from fastapi.testclient import TestClient

from backend.main import app

client = TestClient(app)


def test_health() -> None:
    """GET /api/health отвечает 200 и телом {"status": "ok"}."""
    response = client.get("/api/health")

    assert response.status_code == 200
    assert response.json() == {"status": "ok"}
