#!/usr/bin/env bash
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"

if [[ -z "${PYTHON:-}" ]]; then
  if [[ -x "$root/.venv/bin/python" ]]; then
    PYTHON="$root/.venv/bin/python"
  elif [[ -x "$root/.venv/Scripts/python.exe" ]]; then
    PYTHON="$root/.venv/Scripts/python.exe"
  else
    PYTHON=python
  fi
fi

"$PYTHON" - "${1:-http://127.0.0.1:8000}" <<'PY'
import json
import sys
from urllib.error import HTTPError
from urllib.request import Request, urlopen
from uuid import uuid4

base = sys.argv[1].rstrip("/")
run_id = f"smoke-{uuid4().hex}"


def request(method, path, expected, body=None):
    headers = {"Accept": "application/json", "X-Request-ID": run_id}
    data = None
    if body is not None:
        headers["Content-Type"] = "application/json"
        data = json.dumps(body).encode()
    try:
        response = urlopen(Request(base + path, data=data, headers=headers, method=method), timeout=10)
    except HTTPError as error:
        response = error
    with response:
        if response.status != expected:
            raise RuntimeError(f"{method} {path}: expected {expected}, got {response.status}")
        assert response.headers["X-Request-ID"] == run_id
        payload = response.read()
        return json.loads(payload) if payload else None


health = request("GET", "/api/health", 200)
assert set(health) == {"status", "version", "uptime_seconds", "timestamp"}
assert health["status"] == "ok" and health["version"] and health["uptime_seconds"] >= 0
print("1 PASS liveness")
assert request("GET", "/api/health/ready", 200) == {"status": "ok", "database": "ok"}
print("2 PASS readiness")
spec = request("GET", "/openapi.json", 200)
assert "/api/health/ready" in spec["paths"] and "/api/tasks" in spec["paths"]
print("3 PASS OpenAPI")

course_id = task_id = None
try:
    course_id = request("POST", "/api/courses", 201, {"name": run_id})["id"]
    task = request("POST", "/api/tasks", 201, {"title": run_id, "course_id": course_id})
    task_id = task["id"]
    assert task["status"] == "todo" and task["course_id"] == course_id
    print("4 PASS create")
    page = request("GET", f"/api/tasks?course_id={course_id}&status=todo", 200)
    assert page["total"] == 1 and page["items"] == [task]
    print("5 PASS filtered list")
    error = request("POST", "/api/tasks", 422, {"title": "", "course_id": course_id})
    assert error["code"] == "validation_error" and set(error) == {"detail", "code"}
    print("6 PASS validation")
finally:
    if task_id is not None:
        request("DELETE", f"/api/tasks/{task_id}", 204)
    if course_id is not None:
        request("DELETE", f"/api/courses/{course_id}", 204)

assert request("GET", f"/api/tasks?course_id={course_id}", 200)["total"] == 0
print("7 PASS delete and cleanup")
print("SMOKE PASSED")
PY
