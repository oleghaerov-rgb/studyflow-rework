"""Контракт запросов и ответов для дисциплин и задач."""

import re
from datetime import UTC, datetime
from typing import Annotated, Literal, NotRequired

from pydantic import (
    AfterValidator,
    AwareDatetime,
    BaseModel,
    BeforeValidator,
    ConfigDict,
    Field,
    StringConstraints,
    WithJsonSchema,
)
from typing_extensions import TypedDict

type TaskStatus = Literal["todo", "in_progress", "done"]


def trimmed(value: object) -> object:
    """Обрезает пробелы до проверки длины."""
    if not isinstance(value, str):
        return value
    if "\0" in value:
        # SQLite считает длину текста только до нулевого символа.
        raise ValueError("нулевой символ в названии недопустим")
    return value.strip()


def require_date_string(value: object) -> object:
    """Принимает дату со смещением вместо числового Unix timestamp."""
    if not isinstance(value, str) or not re.fullmatch(
        r"\d{4}-\d{2}-\d{2}[Tt]\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:[Zz]|[+-]\d{2}:\d{2})",
        value,
    ):
        raise ValueError("ожидается строка даты с часовым поясом")
    return value


def normalize_deadline(value: datetime) -> datetime:
    """Приводит дедлайн к UTC до записи и проверяет допустимый диапазон."""
    try:
        return value.astimezone(UTC).replace(tzinfo=None)
    except OverflowError as error:
        raise ValueError("дата выходит за допустимый диапазон UTC") from error


def to_utc(value: datetime) -> datetime:
    """Восстанавливает метку UTC после чтения из SQLite."""
    return value.replace(tzinfo=UTC)


CourseName = Annotated[
    str,
    StringConstraints(min_length=1, max_length=120),
    BeforeValidator(trimmed),
    WithJsonSchema({"type": "string", "description": "1–120 символов после обрезки пробелов."}),
]
TaskTitle = Annotated[
    str,
    StringConstraints(min_length=1, max_length=200),
    BeforeValidator(trimmed),
    WithJsonSchema({"type": "string", "description": "1–200 символов после обрезки пробелов."}),
]
Deadline = Annotated[
    AwareDatetime, BeforeValidator(require_date_string), AfterValidator(normalize_deadline)
]
UtcDateTime = Annotated[datetime, AfterValidator(to_utc)]


class CourseWrite(BaseModel):
    """Создание или переименование дисциплины."""

    model_config = ConfigDict(extra="forbid")
    name: CourseName


class TaskCreate(BaseModel):
    """Поля, доступные при создании задачи."""

    model_config = ConfigDict(extra="forbid")
    title: TaskTitle
    course_id: Annotated[int, Field(strict=True)]
    description: str | None = None
    due_at: Deadline | None = None
    status: TaskStatus = "todo"


class TaskChanges(TypedDict):
    """PATCH различает отсутствующее поле и явный null."""

    __pydantic_config__ = ConfigDict(extra="forbid")
    title: NotRequired[TaskTitle]
    course_id: NotRequired[Annotated[int, Field(strict=True)]]
    description: NotRequired[str | None]
    due_at: NotRequired[Deadline | None]
    status: NotRequired[TaskStatus]


def require_changes(value: TaskChanges) -> TaskChanges:
    """Отклоняет пустой PATCH."""
    if not value:
        raise ValueError("передайте хотя бы одно поле")
    return value


TaskPatch = Annotated[
    TaskChanges, AfterValidator(require_changes), Field(json_schema_extra={"minProperties": 1})
]


class CourseResponse(BaseModel):
    """Дисциплина в ответе API."""

    model_config = ConfigDict(from_attributes=True)
    id: int
    name: str


class TaskResponse(BaseModel):
    """Задача с серверными временными метками в UTC."""

    model_config = ConfigDict(from_attributes=True)
    id: int
    title: str
    description: str | None
    due_at: UtcDateTime | None
    status: TaskStatus
    course_id: int
    created_at: UtcDateTime
    updated_at: UtcDateTime


class Page[T](BaseModel):
    """Страница и размер полной выборки."""

    items: list[T]
    total: int
    limit: int
    offset: int
