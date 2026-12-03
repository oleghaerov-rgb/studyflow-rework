"""Контракт readiness, настройки и отсутствие содержимого тел в логах."""

import json
from pathlib import Path
from uuid import UUID

import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError

from backend.config import Settings
from backend.db import get_session
from backend.main import create_app


@pytest.mark.parametrize("secret", [None, "", "change-me", "change-me-in-production"])
def test_production_requires_secret(secret: str | None) -> None:
    with pytest.raises(ValidationError, match="SECRET_KEY"):
        Settings(app_env="production", secret_key=secret, _env_file=None)


def test_invalid_env_file_rejected(tmp_path: Path) -> None:
    env_file = tmp_path / "invalid.env"
    env_file.write_text("LOG_LEVEL=unknown\n", encoding="utf-8")
    with pytest.MonkeyPatch.context() as patch:
        patch.delenv("LOG_LEVEL", raising=False)
        with pytest.raises(ValidationError, match="log_level"):
            Settings(_env_file=env_file)


def test_readiness_unavailable_and_recovers(tmp_path: Path) -> None:
    directory = tmp_path / "missing"
    with TestClient(create_app(f"sqlite:///{(directory / 'study.db').as_posix()}")) as client:
        assert client.get("/api/health").status_code == 200
        response = client.get("/api/health/ready", headers={"X-Request-ID": "fault-503"})
        assert response.status_code == 503
        assert response.headers["X-Request-ID"] == "fault-503"
        assert response.json() == {
            "detail": "База данных недоступна",
            "code": "service_unavailable",
        }
        directory.mkdir()
        response = client.get("/api/health/ready")
        assert response.status_code == 200
        assert response.json() == {"status": "ok", "database": "ok"}
        UUID(response.headers["X-Request-ID"])


def test_restart_after_sqlite_path_is_restored(tmp_path: Path, capsys) -> None:
    """INC-001: восстановление исходного файла сохраняет существующую задачу."""
    database = tmp_path / "study.db"
    saved_file = tmp_path / "saved.sqlite"
    url = f"sqlite:///{database.as_posix()}"
    with TestClient(create_app(url)) as client:
        course = client.post("/api/courses", json={"name": "Проверка восстановления"})
        task = client.post(
            "/api/tasks", json={"title": "Сохранённая задача", "course_id": course.json()["id"]}
        )
        assert task.status_code == 201

    database.rename(saved_file)
    database.mkdir()
    try:
        with TestClient(create_app(url)) as client:
            assert client.get("/api/health").status_code == 200
            ready = client.get("/api/health/ready", headers={"X-Request-ID": "inc-001"})
            assert ready.status_code == 503
            assert ready.headers["X-Request-ID"] == "inc-001"
            assert ready.json()["code"] == "service_unavailable"
            response = client.get("/api/tasks")
            assert response.status_code == 500
            assert response.json()["code"] == "internal_error"
    finally:
        database.rmdir()
        saved_file.rename(database)

    logs = capsys.readouterr().out.splitlines()
    assert any("sqlite.not_ready" in line and "inc-001" in line for line in logs)
    with TestClient(create_app(url)) as client:
        assert client.get("/api/health/ready").status_code == 200
        assert client.get("/api/tasks").json()["items"] == [task.json()]


def test_structured_logs_and_error_do_not_expose_input(tmp_path: Path, capsys, monkeypatch) -> None:
    from backend import main

    marker = "SYNTHETIC_LR8_TEST@example.invalid"
    monkeypatch.setattr(
        main,
        "settings",
        Settings(
            app_env="production", secret_key="synthetic-test-only", log_level="INFO", _env_file=None
        ),
    )
    app = create_app(f"sqlite:///{(tmp_path / 'study.db').as_posix()}")

    def broken_session() -> None:
        raise RuntimeError(marker)

    with TestClient(app) as client:
        course = client.post("/api/courses", json={"name": "Проверка"})
        task = client.post(
            "/api/tasks?extra=" + marker,
            json={"title": marker, "description": marker, "course_id": course.json()["id"]},
            headers={"X-Request-ID": "synthetic-ok"},
        )
        assert task.status_code == 201
        app.dependency_overrides[get_session] = broken_session
        failed = client.get("/api/tasks", headers={"X-Request-ID": "synthetic-error"})
        assert failed.status_code == 500
        assert failed.headers["X-Request-ID"] == "synthetic-error"
        unknown = client.get("/" + marker, headers={"X-Request-ID": marker})
        assert unknown.status_code == 404
        UUID(unknown.headers["X-Request-ID"])

    captured = capsys.readouterr()
    assert marker not in captured.out + captured.err
    events = [json.loads(line) for line in captured.out.splitlines()]
    request = next(event for event in events if event["request_id"] == "synthetic-ok")
    assert (request["method"], request["path"], request["status"]) == ("POST", "/api/tasks", 201)
    assert request["duration_ms"] >= 0
    failure = next(event for event in events if event["event"] == "http.error")
    assert failure["request_id"] == "synthetic-error"
    assert failure["traceback"][0]["type"] == "RuntimeError"
    assert failure["traceback"][0]["frames"]
