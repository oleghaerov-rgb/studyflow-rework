"""Операции с дисциплинами и задачами и границы транзакций."""

from sqlite3 import (
    SQLITE_CONSTRAINT_FOREIGNKEY,
    SQLITE_CONSTRAINT_TRIGGER,
    SQLITE_CONSTRAINT_UNIQUE,
)

from sqlalchemy.exc import IntegrityError, SQLAlchemyError
from sqlalchemy.orm import Session

from backend.db import begin_write
from backend.models.study import Course, Task, utc_now
from backend.repository import study as repository
from backend.schemas.study import TaskChanges, TaskCreate, TaskStatus


class NotFoundError(Exception):
    """Запрошенная запись не существует."""


class ConflictError(Exception):
    """Операция конфликтует с сохранёнными данными."""


def commit(session: Session, errors: dict[int, Exception] | None = None) -> None:
    """Откатывает транзакцию и переводит известные ограничения в доменные ошибки."""
    try:
        session.commit()
    except SQLAlchemyError as error:
        session.rollback()
        if isinstance(error, IntegrityError) and errors:
            translated = errors.get(getattr(error.orig, "sqlite_errorcode", None))
            if translated is not None:
                raise translated from error
        raise


def require_course(session: Session, course_id: int) -> Course:
    """Находит обязательную дисциплину."""
    course = repository.find(session, Course, course_id)
    if course is None:
        raise NotFoundError("Дисциплина не найдена")
    return course


def require_task(session: Session, task_id: int) -> Task:
    """Находит изменяемую задачу."""
    task = repository.find(session, Task, task_id)
    if task is None:
        raise NotFoundError("Задача не найдена")
    return task


def list_courses(session: Session, limit: int, offset: int) -> tuple[list[Course], int]:
    """Возвращает страницу дисциплин."""
    return repository.list_courses(session, limit, offset)


def list_tasks(
    session: Session,
    limit: int,
    offset: int,
    *,
    status: TaskStatus | None = None,
    course_id: int | None = None,
) -> tuple[list[Task], int]:
    """Возвращает страницу задач и общее число задач, соответствующих фильтрам."""
    return repository.list_tasks(session, limit, offset, status=status, course_id=course_id)


def save_course(session: Session, name: str, course_id: int | None = None) -> Course:
    """Создаёт или переименовывает дисциплину, сохраняя уникальность."""
    begin_write(session)
    course = Course() if course_id is None else require_course(session, course_id)
    course.name = name
    repository.save(session, course)
    commit(session, {SQLITE_CONSTRAINT_UNIQUE: ConflictError("Название уже используется")})
    return course


def delete_course(session: Session, course_id: int) -> None:
    """Запрещает удалять дисциплину с задачами через ограничение SQLite."""
    begin_write(session)
    repository.remove(session, require_course(session, course_id))
    conflict = ConflictError("В дисциплине есть задачи, удаление невозможно")
    commit(session, {SQLITE_CONSTRAINT_FOREIGNKEY: conflict, SQLITE_CONSTRAINT_TRIGGER: conflict})


def save_task(session: Session, data: TaskCreate | TaskChanges, task_id: int | None = None) -> Task:
    """Сохраняет задачу и обновляет её серверную метку времени."""
    begin_write(session)
    task = Task() if task_id is None else require_task(session, task_id)
    values = data.model_dump() if isinstance(data, TaskCreate) else dict(data)
    if "course_id" in values:
        require_course(session, values["course_id"])
    for field, value in values.items():
        setattr(task, field, value)
    now = utc_now()
    if task_id is None:
        task.created_at = now
    task.updated_at = now
    repository.save(session, task)
    commit(session, {SQLITE_CONSTRAINT_FOREIGNKEY: NotFoundError("Дисциплина не найдена")})
    return task


def delete_task(session: Session, task_id: int) -> None:
    """Удаляет только задачу."""
    begin_write(session)
    repository.remove(session, require_task(session, task_id))
    commit(session)
