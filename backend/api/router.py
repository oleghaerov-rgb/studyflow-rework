"""Маршруты API StudyFlow."""

from __future__ import annotations

from typing import Annotated, Literal

from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel
from sqlalchemy.orm import Session

from backend.api.errors import error_responses
from backend.db import get_session
from backend.schemas.study import (
    CourseResponse,
    CourseWrite,
    Page,
    TaskCreate,
    TaskPatch,
    TaskResponse,
    TaskStatus,
)
from backend.services import study as service

router = APIRouter()
DbSession = Annotated[Session, Depends(get_session)]
Limit = Annotated[int, Query(ge=1, le=100)]
Offset = Annotated[int, Query(ge=0)]


class HealthResponse(BaseModel):
    """Статус доступности API."""

    status: Literal["ok"]


@router.get("/health", summary="Проверка доступности API", responses=error_responses())
async def health() -> HealthResponse:
    """FR-001. Возвращает статус сервиса без обращения к БД."""
    return HealthResponse(status="ok")


@router.get("/courses", summary="Список дисциплин", responses=error_responses(422))
def list_courses(session: DbSession, limit: Limit = 20, offset: Offset = 0) -> Page[CourseResponse]:
    """FR-002. Возвращает страницу дисциплин по названию и ID."""
    items, total = service.list_courses(session, limit, offset)
    return Page[CourseResponse](
        items=[CourseResponse.model_validate(item) for item in items],
        total=total,
        limit=limit,
        offset=offset,
    )


@router.post(
    "/courses",
    summary="Создание дисциплины",
    status_code=201,
    responses=error_responses(400, 409, 422),
)
def create_course(data: CourseWrite, session: DbSession) -> CourseResponse:
    """FR-003. Создаёт дисциплину с уникальным названием."""
    return CourseResponse.model_validate(service.save_course(session, data.name))


@router.patch(
    "/courses/{course_id}",
    summary="Переименование дисциплины",
    responses=error_responses(400, 404, 409, 422),
)
def update_course(course_id: int, data: CourseWrite, session: DbSession) -> CourseResponse:
    """FR-004. Меняет название дисциплины."""
    return CourseResponse.model_validate(service.save_course(session, data.name, course_id))


@router.delete(
    "/courses/{course_id}",
    summary="Удаление дисциплины",
    status_code=204,
    responses=error_responses(404, 409, 422),
)
def delete_course(course_id: int, session: DbSession) -> None:
    """FR-005. Удаляет дисциплину без задач."""
    service.delete_course(session, course_id)


@router.get("/tasks", summary="Список задач", responses=error_responses(422))
def list_tasks(
    session: DbSession,
    limit: Limit = 20,
    offset: Offset = 0,
    status: Annotated[TaskStatus | None, Query(description="Фильтр по статусу задачи.")] = None,
    course_id: Annotated[
        int | None, Query(description="Фильтр по дисциплине; несуществующий id даёт пустой список.")
    ] = None,
) -> Page[TaskResponse]:
    """FR-006. Применяет оба фильтра и сортирует задачи по сроку (NULL в конце), затем по ID."""
    items, total = service.list_tasks(session, limit, offset, status=status, course_id=course_id)
    return Page[TaskResponse](
        items=[TaskResponse.model_validate(item) for item in items],
        total=total,
        limit=limit,
        offset=offset,
    )


@router.post(
    "/tasks",
    summary="Создание задачи",
    status_code=201,
    responses=error_responses(400, 404, 422),
)
def create_task(data: TaskCreate, session: DbSession) -> TaskResponse:
    """FR-007. Создаёт задачу в существующей дисциплине."""
    return TaskResponse.model_validate(service.save_task(session, data))


@router.patch(
    "/tasks/{task_id}", summary="Изменение задачи", responses=error_responses(400, 404, 422)
)
def update_task(task_id: int, data: TaskPatch, session: DbSession) -> TaskResponse:
    """FR-008. Сохраняет только переданные поля задачи."""
    return TaskResponse.model_validate(service.save_task(session, data, task_id))


@router.delete(
    "/tasks/{task_id}",
    summary="Удаление задачи",
    status_code=204,
    responses=error_responses(404, 422),
)
def delete_task(task_id: int, session: DbSession) -> None:
    """FR-009. Удаляет задачу, сохраняя дисциплину."""
    service.delete_task(session, task_id)
