"""Сверка публичных операций и ограничений с согласованным OpenAPI."""

import json
from pathlib import Path
from typing import Any

from backend.main import create_app

CONTRACT_PATH = Path(__file__).resolve().parents[1] / "docs" / "openapi.json"


def resolve(document: dict[str, Any], schema: dict[str, Any]) -> dict[str, Any]:
    """Раскрывает локальную ссылку и сохраняет ограничения рядом с ней."""
    if "$ref" not in schema:
        return schema
    target = document
    for key in schema["$ref"].removeprefix("#/").split("/"):
        target = target[key]
    return resolve(document, target) | {
        key: value for key, value in schema.items() if key != "$ref"
    }


def test_routes_and_response_statuses_match_openapi() -> None:
    expected = json.loads(CONTRACT_PATH.read_text(encoding="utf-8"))
    actual = create_app().openapi()
    assert actual["paths"].keys() == expected["paths"].keys()
    for route, path in expected["paths"].items():
        methods = {"get", "post", "patch", "delete"}
        assert actual["paths"][route].keys() & methods == path.keys() & methods
        for method in path.keys() & methods:
            assert (
                actual["paths"][route][method]["responses"].keys()
                == path[method]["responses"].keys()
            )


def test_runtime_openapi_describes_patch_and_trimmed_inputs() -> None:
    expected = json.loads(CONTRACT_PATH.read_text(encoding="utf-8"))
    actual = create_app().openapi()
    for route, method, field in (
        ("/api/tasks/{task_id}", "patch", "title"),
        ("/api/tasks", "post", "title"),
        ("/api/courses/{course_id}", "patch", "name"),
        ("/api/courses", "post", "name"),
    ):
        expected_schema, actual_schema = (
            resolve(
                document,
                document["paths"][route][method]["requestBody"]["content"]["application/json"][
                    "schema"
                ],
            )
            for document in (expected, actual)
        )
        if route == "/api/tasks/{task_id}":
            assert actual_schema["minProperties"] == expected_schema["minProperties"]
        property_schema = actual_schema["properties"][field]
        assert "после обрезки" in property_schema["description"]
        assert "maxLength" not in property_schema


def test_runtime_openapi_describes_exact_error_shape_and_codes() -> None:
    expected = json.loads(CONTRACT_PATH.read_text(encoding="utf-8"))["components"]["schemas"]
    actual = create_app().openapi()["components"]["schemas"]
    assert actual["ErrorResponse"]["additionalProperties"] is False
    assert set(actual["ErrorResponse"]["required"]) == {"detail", "code"}
    assert set(actual["ErrorResponse"]["properties"]["code"]["enum"]) == set(
        expected["ErrorResponse"]["properties"]["code"]["enum"]
    )
