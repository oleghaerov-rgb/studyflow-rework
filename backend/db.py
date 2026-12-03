"""Создание схемы и сессий SQLite."""

from collections.abc import Iterator
from sqlite3 import Connection

from fastapi import Request
from sqlalchemy import Engine, create_engine, event
from sqlalchemy.orm import Session


def make_engine(database_url: str) -> Engine:
    """Включает проверку внешних ключей на каждом соединении."""
    engine = create_engine(database_url, connect_args={"check_same_thread": False})

    @event.listens_for(engine, "connect")
    def enable_foreign_keys(connection: Connection, _record: object) -> None:
        connection.execute("PRAGMA foreign_keys=ON").close()

    return engine


def get_session(request: Request) -> Iterator[Session]:
    """Закрывает сессию запроса, включая откат незавершённой транзакции."""
    with Session(request.app.state.engine, expire_on_commit=False) as session:
        yield session
