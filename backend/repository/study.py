"""Запросы к таблицам дисциплин и задач."""

from sqlalchemy import Select, func, select
from sqlalchemy.orm import Session

from backend.models.study import Course, Task

SQLITE_MAX_INTEGER = 2**63 - 1


def find[T: (Course, Task)](session: Session, model: type[T], item_id: int) -> T | None:
    """Ищет запись по ключу, который можно передать в SQLite."""
    if not 0 < item_id <= SQLITE_MAX_INTEGER:
        return None
    return session.get(model, item_id)


def list_page[T: (Course, Task)](
    session: Session, statement: Select[tuple[T]], limit: int, offset: int
) -> tuple[list[T], int]:
    """Считает полную выборку и читает запрошенную страницу."""
    total = session.scalar(select(func.count()).select_from(statement.order_by(None).subquery()))
    assert total is not None
    items = list(session.scalars(statement.limit(limit).offset(offset))) if offset < total else []
    return items, total


def list_courses(session: Session, limit: int, offset: int) -> tuple[list[Course], int]:
    """Читает дисциплины в порядке названия и ID."""
    return list_page(session, select(Course).order_by(Course.name, Course.id), limit, offset)


def list_tasks(session: Session, limit: int, offset: int) -> tuple[list[Task], int]:
    """Читает задачи в порядке срока и ID; бессрочные идут последними."""
    statement = select(Task).order_by(Task.due_at.is_(None), Task.due_at, Task.id)
    return list_page(session, statement, limit, offset)


def save(session: Session, item: Course | Task) -> None:
    """Помещает запись в текущую транзакцию."""
    session.add(item)


def remove(session: Session, item: Course | Task) -> None:
    """Помечает запись для удаления."""
    session.delete(item)
