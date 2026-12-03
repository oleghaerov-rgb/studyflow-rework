"""Контракт API рабочего прототипа на файловой SQLite."""

from collections.abc import Iterator
from datetime import datetime
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from httpx import Response

from backend.db import get_session
from backend.main import create_app


@pytest.fixture
def database_url(tmp_path: Path) -> str:
    """Выделяет отдельный файл БД на тест."""
    return f"sqlite:///{(tmp_path / 'study.db').as_posix()}"


@pytest.fixture
def client(database_url: str) -> Iterator[TestClient]:
    """Создаёт схему в lifespan тестового приложения."""
    with TestClient(create_app(database_url)) as test_client:
        yield test_client


def assert_error(response: Response, status: int, code: str) -> None:
    """Проверяет статус и точную форму ошибки."""
    assert response.status_code == status
    body = response.json()
    assert set(body) == {"detail", "code"}
    assert isinstance(body["detail"], str) and body["detail"]
    assert body["code"] == code


def create_course(client: TestClient, name: str = "Математика") -> int:
    """Создаёт дисциплину через публичный API."""
    response = client.post("/api/courses", json={"name": name})
    assert response.status_code == 201
    body = response.json()
    assert body == {"id": body["id"], "name": name.strip()}
    return body["id"]


def create_task(client: TestClient, course_id: int, **fields: object) -> dict:
    """Создаёт задачу через публичный API."""
    response = client.post("/api/tasks", json={"title": "Задача", "course_id": course_id, **fields})
    assert response.status_code == 201
    return response.json()


def test_courses_crud_and_conflicts(client: TestClient) -> None:
    assert client.get("/api/courses").json() == {
        "items": [],
        "total": 0,
        "limit": 20,
        "offset": 0,
    }
    math = create_course(client, "  Математика  ")
    history = create_course(client, "История")
    assert client.get("/api/courses?limit=1").json() == {
        "items": [{"id": history, "name": "История"}],
        "total": 2,
        "limit": 1,
        "offset": 0,
    }
    assert_error(client.post("/api/courses", json={"name": "Математика"}), 409, "conflict")
    assert_error(client.patch(f"/api/courses/{math}", json={"name": "История"}), 409, "conflict")
    response = client.patch(f"/api/courses/{math}", json={"name": "  Алгебра  "})
    assert response.status_code == 200
    assert response.json() == {"id": math, "name": "Алгебра"}
    task = create_task(client, math)
    assert_error(client.delete(f"/api/courses/{math}"), 409, "conflict")
    assert client.get("/api/tasks").json()["items"] == [task]
    assert client.get("/api/courses").json()["total"] == 2
    assert client.delete(f"/api/tasks/{task['id']}").status_code == 204
    assert client.get("/api/courses").json()["total"] == 2
    response = client.delete(f"/api/courses/{math}")
    assert response.status_code == 204
    assert response.content == b""
    assert_error(client.delete(f"/api/courses/{math}"), 404, "not_found")


def test_task_crud_and_utc(client: TestClient) -> None:
    course_id = create_course(client)
    task = create_task(
        client,
        course_id,
        title="  Проект  ",
        description="Черновик",
        due_at="2026-12-10T18:00:00+03:00",
    )
    assert set(task) == {
        "id",
        "course_id",
        "title",
        "description",
        "due_at",
        "status",
        "created_at",
        "updated_at",
    }
    assert task["title"] == "Проект"
    assert task["status"] == "todo"
    assert task["due_at"] == "2026-12-10T15:00:00Z"
    assert task["created_at"] == task["updated_at"]
    assert task["created_at"].endswith("Z")

    url = f"/api/tasks/{task['id']}"
    response = client.patch(
        url, json={"status": "in_progress", "description": None, "due_at": None}
    )
    assert response.status_code == 200
    updated = response.json()
    assert updated == {
        **task,
        "status": "in_progress",
        "description": None,
        "due_at": None,
        "updated_at": updated["updated_at"],
    }
    assert datetime.fromisoformat(updated["updated_at"]) > datetime.fromisoformat(
        task["updated_at"]
    )
    response = client.delete(url)
    assert response.status_code == 204
    assert response.content == b""
    assert_error(client.patch(url, json={"status": "done"}), 404, "not_found")
    assert_error(client.delete(url), 404, "not_found")


def test_tasks_sort_and_page(client: TestClient) -> None:
    course_id = create_course(client)
    no_deadline = create_task(client, course_id)
    late = create_task(client, course_id, due_at="2026-12-11T00:00:00Z")
    first = create_task(client, course_id, due_at="2026-12-10T00:00:00Z")
    second = create_task(client, course_id, due_at="2026-12-10T01:00:00+01:00")
    assert client.get("/api/tasks?limit=2").json() == {
        "items": [first, second],
        "total": 4,
        "limit": 2,
        "offset": 0,
    }
    assert client.get("/api/tasks?limit=2&offset=2").json() == {
        "items": [late, no_deadline],
        "total": 4,
        "limit": 2,
        "offset": 2,
    }
    assert client.get("/api/tasks?offset=10").json()["items"] == []


def test_tasks_filter_and_page(client: TestClient) -> None:
    math = create_course(client)
    history = create_course(client, "История")
    no_deadline = create_task(client, math, status="done")
    deadline = "2026-12-10T00:00:00Z"
    first = create_task(client, math, status="done", due_at=deadline)
    second = create_task(client, math, status="done", due_at=deadline)
    todo = create_task(client, math)
    other = create_task(client, history, status="done")

    assert client.get("/api/tasks", params={"status": "done"}).json()["items"] == [
        first,
        second,
        no_deadline,
        other,
    ]
    assert client.get("/api/tasks", params={"course_id": math}).json()["items"] == [
        first,
        second,
        no_deadline,
        todo,
    ]
    filters = {"status": "done", "course_id": math}
    for offset, items in [(0, [first, second]), (1, [second, no_deadline]), (3, [])]:
        response = client.get("/api/tasks", params={**filters, "limit": 2, "offset": offset})
        assert response.status_code == 200
        assert response.json() == {"items": items, "total": 3, "limit": 2, "offset": offset}


@pytest.mark.parametrize("course_id", [-1, 123, 2**63, -(2**63) - 1])
def test_tasks_filter_missing_course(client: TestClient, course_id: int) -> None:
    create_task(client, create_course(client))

    response = client.get("/api/tasks", params={"course_id": course_id})

    assert response.status_code == 200
    assert response.json() == {"items": [], "total": 0, "limit": 20, "offset": 0}


@pytest.mark.parametrize(
    ("method", "path", "body", "status", "code"),
    [
        ("PATCH", "/api/courses/123", {"name": "История"}, 404, "not_found"),
        ("POST", "/api/tasks", {"title": "Задача", "course_id": 123}, 404, "not_found"),
        ("POST", "/api/courses", {"name": "   "}, 422, "validation_error"),
        ("POST", "/api/courses", {"name": "я" * 121}, 422, "validation_error"),
        ("POST", "/api/courses", {"name": "История", "id": 5}, 422, "validation_error"),
        ("POST", "/api/tasks", {"title": "Задача"}, 422, "validation_error"),
        ("POST", "/api/tasks", {"title": "я" * 201, "course_id": 1}, 422, "validation_error"),
        ("GET", "/api/tasks?limit=0", None, 422, "validation_error"),
        ("GET", "/api/tasks?limit=101", None, 422, "validation_error"),
        ("GET", "/api/courses?offset=-1", None, 422, "validation_error"),
        ("GET", "/api/tasks?status=unknown", None, 422, "validation_error"),
        ("GET", "/api/tasks?course_id=unknown", None, 422, "validation_error"),
        ("DELETE", "/api/courses/no", None, 422, "validation_error"),
        ("DELETE", "/api/tasks/no", None, 422, "validation_error"),
        ("GET", "/api/unknown", None, 404, "not_found"),
        ("POST", "/api/health", None, 405, "method_not_allowed"),
    ],
)
def test_error_contract(
    client: TestClient, method: str, path: str, body: dict | None, status: int, code: str
) -> None:
    assert_error(client.request(method, path, json=body), status, code)


def test_write_validation(client: TestClient) -> None:
    course_id = create_course(client, " " + "я" * 120 + " ")
    task = create_task(client, course_id, title=" " + "я" * 200 + " ")
    for fields in ({}, {"title": None}, {"status": None}, {"course_id": None}, {"updated_at": "x"}):
        assert_error(client.patch(f"/api/tasks/{task['id']}", json=fields), 422, "validation_error")
    for deadline in ("2026-12-10T00:00:00", "1765324800", 1765324800):
        assert_error(
            client.patch(f"/api/tasks/{task['id']}", json={"due_at": deadline}),
            422,
            "validation_error",
        )
    assert_error(
        client.patch(f"/api/tasks/{task['id']}", json={"course_id": course_id + 1}),
        404,
        "not_found",
    )
    assert_error(client.patch(f"/api/courses/{course_id}", json={}), 422, "validation_error")
    response = client.post(
        "/api/courses",
        content="{",
        headers={"Content-Type": "application/json"},
    )
    assert_error(response, 400, "bad_request")


def test_persistence_after_restart(database_url: str) -> None:
    with TestClient(create_app(database_url)) as client:
        course_id = create_course(client)
        task = create_task(client, course_id)
    with TestClient(create_app(database_url)) as client:
        assert client.get("/api/courses").json()["items"] == [
            {"id": course_id, "name": "Математика"}
        ]
        assert client.get("/api/tasks").json()["items"] == [task]


def test_health_and_internal_error(database_url: str) -> None:
    def broken_session() -> None:
        raise RuntimeError("Внутренние детали")

    app = create_app(database_url)
    app.dependency_overrides[get_session] = broken_session
    with TestClient(app, raise_server_exceptions=False) as client:
        assert_error(client.get("/api/courses"), 500, "internal_error")
        health = client.get("/api/health")
        assert health.status_code == 200
        assert health.json() == {"status": "ok"}


def test_health_during_unavailable_database_and_recovery(tmp_path: Path) -> None:
    folder = tmp_path / "not-ready"
    url = f"sqlite:///{(folder / 'study.db').as_posix()}"
    with TestClient(create_app(url), raise_server_exceptions=False) as client:
        assert client.get("/api/health").json() == {"status": "ok"}
        assert_error(client.get("/api/courses"), 500, "internal_error")
        folder.mkdir()
        create_course(client)
        assert client.get("/api/courses").json()["total"] == 1


def test_null_character_in_name_and_title_is_validation_error(client: TestClient) -> None:
    course_id = create_course(client)
    task = create_task(client, course_id)
    for method, path, body in (
        ("POST", "/api/courses", {"name": "\0Алгебра"}),
        ("PATCH", f"/api/courses/{course_id}", {"name": "Алгебра\0"}),
        ("POST", "/api/tasks", {"title": "\0Задача", "course_id": course_id}),
        ("PATCH", f"/api/tasks/{task['id']}", {"title": "Задача\0"}),
    ):
        assert_error(client.request(method, path, json=body), 422, "validation_error")
