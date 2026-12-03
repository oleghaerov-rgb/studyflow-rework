"""Создание схемы и сессий SQLite."""

from collections.abc import Iterator
from sqlite3 import Connection
from threading import Lock

from fastapi import Request
from sqlalchemy import Engine, create_engine, event, select
from sqlalchemy.engine import Connection as SqlConnection
from sqlalchemy.orm import Session

from backend.models.study import Base, Course, Task


def make_engine(database_url: str) -> Engine:
    """Включает внешние ключи и явные транзакции SQLite."""
    engine = create_engine(
        database_url, connect_args={"check_same_thread": False}, hide_parameters=True
    )

    @event.listens_for(engine, "connect")
    def configure_connection(connection: Connection, _record: object) -> None:
        # Штатный режим sqlite3 не начинает транзакцию для SELECT.
        connection.isolation_level = None
        connection.execute("PRAGMA foreign_keys=ON").close()

    @event.listens_for(engine, "begin")
    def start_transaction(connection: SqlConnection) -> None:
        if connection.get_execution_options().get("sqlite_write"):
            connection.exec_driver_sql("BEGIN IMMEDIATE")
        else:
            connection.exec_driver_sql("BEGIN")

    return engine


class Database:
    """Инициализирует схему при старте или при первом успешном подключении."""

    def __init__(self, database_url: str) -> None:
        self.engine = make_engine(database_url)
        self._schema_ready = False
        self._schema_lock = Lock()

    def ensure_schema(self) -> None:
        """Повторяет создание схемы, если предыдущая попытка не удалась."""
        with self._schema_lock:
            if not self._schema_ready:
                Base.metadata.create_all(self.engine)
                self._schema_ready = True

    def check_ready(self) -> None:
        """Проверяет доступ к обеим таблицам, даже если схема уже создавалась."""
        self.ensure_schema()
        with self.engine.connect() as connection:
            connection.execute(select(Course.id).limit(1)).close()
            connection.execute(select(Task.id).limit(1)).close()


def begin_write(session: Session) -> None:
    """Резервирует запись до чтения объекта в новой транзакции."""
    if not session.in_transaction():
        session.connection(execution_options={"sqlite_write": True})


def get_session(request: Request) -> Iterator[Session]:
    """Закрывает сессию запроса, включая откат незавершённой транзакции."""
    database: Database = request.app.state.database
    database.ensure_schema()
    with Session(database.engine, expire_on_commit=False) as session:
        yield session
