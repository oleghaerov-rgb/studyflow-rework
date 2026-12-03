"""Проверки сервисов и транзакций на файловой SQLite."""

import sqlite3
import traceback
from collections.abc import Iterator
from contextlib import closing
from pathlib import Path

import pytest
from sqlalchemy import event
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from backend.db import make_engine
from backend.models.study import Base, Task
from backend.schemas.study import TaskCreate
from backend.services import study


@pytest.fixture
def session(tmp_path: Path) -> Iterator[Session]:
    """Выделяет файловую БД и включает WAL для тестов с двумя соединениями."""
    path = tmp_path / "services.db"
    with closing(sqlite3.connect(path)) as connection:
        connection.execute("PRAGMA journal_mode=WAL").close()
    engine = make_engine(f"sqlite:///{path.as_posix()}")
    try:
        Base.metadata.create_all(engine)
        with Session(engine, expire_on_commit=False) as session:
            yield session
    finally:
        engine.dispose()


def test_unique_name_rollback_keeps_session_usable(session: Session) -> None:
    first = study.save_course(session, "Алгебра")
    second = study.save_course(session, "История")

    with pytest.raises(study.ConflictError):
        study.save_course(session, first.name, second.id)
    assert not session.in_transaction()
    assert study.save_course(session, "Литература", second.id).name == "Литература"


def test_restrict_preserves_course_and_task(session: Session) -> None:
    course = study.save_course(session, "Алгебра")
    task = study.save_task(session, TaskCreate(title="Контрольная", course_id=course.id))

    with pytest.raises(study.ConflictError):
        study.delete_course(session, course.id)
    assert not session.in_transaction()
    assert study.require_course(session, course.id).name == "Алгебра"
    assert study.require_task(session, task.id).course_id == course.id


def test_partial_move_between_courses(session: Session) -> None:
    first = study.save_course(session, "Алгебра")
    second = study.save_course(session, "История")
    task = study.save_task(
        session, TaskCreate(title="Конспект", description="Черновик", course_id=first.id)
    )
    created_at = task.created_at
    updated = study.save_task(session, {"course_id": second.id, "description": None}, task.id)

    assert (updated.title, updated.description, updated.created_at) == (
        "Конспект",
        None,
        created_at,
    )
    assert study.list_tasks(session, 20, 0, course_id=first.id) == ([], 0)
    assert study.list_tasks(session, 20, 0, course_id=second.id) == ([updated], 1)


def test_page_uses_one_snapshot(session: Session) -> None:
    course = study.save_course(session, "Алгебра")
    study.save_task(session, TaskCreate(title="Контрольная", course_id=course.id))
    engine = session.get_bind()
    path = engine.url.database
    deleted = 0

    def delete_after_count(_connection, _cursor, statement, *_args):
        nonlocal deleted
        if statement.startswith("SELECT count("):
            with closing(sqlite3.connect(path)) as writer, writer:
                deleted = writer.execute("DELETE FROM tasks").rowcount

    event.listen(engine, "after_cursor_execute", delete_after_count)
    try:
        items, total = study.list_tasks(session, 20, 0, course_id=course.id)
    finally:
        event.remove(engine, "after_cursor_execute", delete_after_count)

    assert deleted == 1
    assert total == len(items) == 1
    session.rollback()
    assert study.list_tasks(session, 20, 0, course_id=course.id) == ([], 0)


def test_write_locks_before_reading_task(session: Session) -> None:
    course = study.save_course(session, "Алгебра")
    task = study.save_task(session, TaskCreate(title="Контрольная", course_id=course.id))
    task_id = task.id
    session.expunge(task)
    engine = session.get_bind()
    path = engine.url.database
    lock_seen = False

    def try_delete_after_read(_connection, _cursor, statement, *_args):
        nonlocal lock_seen
        if statement.startswith("SELECT tasks."):
            with closing(sqlite3.connect(path, timeout=0)) as writer, writer:
                with pytest.raises(sqlite3.OperationalError, match="locked"):
                    writer.execute("DELETE FROM tasks WHERE id = ?", (task_id,))
                lock_seen = True

    event.listen(engine, "after_cursor_execute", try_delete_after_read)
    try:
        updated = study.save_task(session, {"status": "done"}, task_id)
    finally:
        event.remove(engine, "after_cursor_execute", try_delete_after_read)
    assert lock_seen and updated.status == "done"


def test_sql_error_hides_values(session: Session) -> None:
    course = study.save_course(session, "Алгебра")
    private_title = "Личные данные для проверки"
    session.add(Task(title=private_title, status="invalid", course_id=course.id))

    with pytest.raises(IntegrityError) as error:
        study.commit(session)

    assert private_title not in "".join(traceback.format_exception(error.value))
    assert not session.in_transaction()
