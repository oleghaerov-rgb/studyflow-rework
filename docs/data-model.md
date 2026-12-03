# Модель данных StudyFlow (ЛР № 6)

Документ фиксирует логическую и физическую модель для SQLite. Схема создаётся
из моделей SQLAlchemy при старте приложения; миграции не используются.

## 1. ER-диаграмма

```
+-----------------------------+          +--------------------------------------+
|           courses           |          |                tasks                 |
+-----------------------------+          +--------------------------------------+
| id       INTEGER PK         |1        *| id         INTEGER PK                |
| name     VARCHAR(120) UNIQUE|<----------| course_id  INTEGER NOT NULL FK       |
+-----------------------------+          | title      VARCHAR(200) NOT NULL     |
                                         | description TEXT NULL                |
                                         | due_at     DATETIME NULL (UTC)       |
                                         | status     VARCHAR(11) NOT NULL      |
                                         | created_at DATETIME NOT NULL (UTC)   |
                                         | updated_at DATETIME NOT NULL (UTC)   |
                                         +--------------------------------------+
```

Связь: `courses 1 — * tasks`. У задачи ровно одна дисциплина. Удаление
дисциплины с задачами запрещено на уровне сервиса (409) и подстраховано
внешним ключом `ON DELETE RESTRICT`.

## 2. Сущность Course

| Поле | Тип SQLite | Обязательность | Правила |
|---|---|---|---|
| `id` | INTEGER | PK | autoincrement |
| `name` | VARCHAR(120) | NOT NULL | уникальное, 1–120 символов после `trim` |

Пользовательских полей больше нет. `id` — технический идентификатор.

**Ограничения:**

- `UNIQUE (name)` — точное совпадение, регистр учитывается;
- `CHECK (length(trim(name)) BETWEEN 1 AND 120)` — страховка на уровне БД.

## 3. Сущность Task

| Поле | Тип SQLite | Обязательность | Правила |
|---|---|---|---|
| `id` | INTEGER | PK | autoincrement |
| `title` | VARCHAR(200) | NOT NULL | 1–200 символов после `trim` |
| `description` | TEXT | NULL | без отдельного лимита |
| `due_at` | DATETIME | NULL | UTC; `NULL` — без срока |
| `status` | VARCHAR(11) | NOT NULL | `todo`, `in_progress`, `done`; default `todo` |
| `course_id` | INTEGER | NOT NULL | FK → `courses.id`, `ON DELETE RESTRICT` |
| `created_at` | DATETIME | NOT NULL | выставляет сервер |
| `updated_at` | DATETIME | NOT NULL | выставляет сервер при создании и изменении |

**Ограничения:**

- `CHECK (length(trim(title)) BETWEEN 1 AND 200)`;
- `CHECK (status IN ('todo', 'in_progress', 'done'))`;
- `FOREIGN KEY (course_id) REFERENCES courses(id) ON DELETE RESTRICT`.

## 4. Индексы

| Индекс | Поля | Зачем |
|---|---|---|
| Индекс ограничения `UNIQUE` | `courses.name` | проверка уникальности; отдельный индекс не нужен |
| `ix_tasks_course_id` | `tasks.course_id` | фильтр по дисциплине и проверка при удалении |
| `ix_tasks_status` | `tasks.status` | фильтр по статусу |
| `ix_tasks_due_at` | `tasks.due_at` | сортировка по сроку |

Составной индекс не обязателен на объёме одного студента; при необходимости
добавляется `(course_id, due_at, id)` без изменения контракта.

## 5. Правила преобразования

### Строки

- `name` и `title` обрезаются по краям до проверки длины и сохранения.
- Внутренние пробелы сохраняются.
- Пустая строка после `trim` — 422 `validation_error`.

### Дедлайн

- Вход: ISO 8601 с часовым поясом (`2026-12-10T18:00:00+03:00`) или `Z`.
- Строка без часового пояса отклоняется с 422.
- Перед сохранением приводится к UTC.
- SQLite не хранит зону, поэтому в БД лежит naive UTC; при чтении значение
  помечается как UTC и сериализуется с `Z`.
- В интерфейсе браузер переводит UTC в локальное время.

### Статусы

- Хранятся строкой, а не нативным enum SQLite.
- Переходы не ограничены: `todo → done`, `done → in_progress` и т. п. допустимы.
- Неизвестное значение — 422.

### Время создания и изменения

- `created_at` задаётся при вставке.
- `updated_at` задаётся при вставке и обновляется при каждом успешном PATCH.
- Оба значения — UTC, клиент их не передаёт.

## 6. Эскиз моделей SQLAlchemy

```python
class Course(Base):
    __tablename__ = "courses"
    __table_args__ = (
        CheckConstraint("length(trim(name)) BETWEEN 1 AND 120"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(120), unique=True, nullable=False)

    tasks: Mapped[list["Task"]] = relationship(
        back_populates="course", passive_deletes="all"
    )


class Task(Base):
    __tablename__ = "tasks"
    __table_args__ = (
        CheckConstraint("length(trim(title)) BETWEEN 1 AND 200"),
        CheckConstraint("status IN ('todo', 'in_progress', 'done')"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    description: Mapped[str | None] = mapped_column(Text)
    due_at: Mapped[datetime | None] = mapped_column(DateTime, index=True)
    status: Mapped[str] = mapped_column(String(11), default="todo", index=True)
    course_id: Mapped[int] = mapped_column(
        ForeignKey("courses.id", ondelete="RESTRICT"), index=True
    )
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utc_now)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, default=utc_now, onupdate=utc_now
    )

    course: Mapped[Course] = relationship(back_populates="tasks")
```

Точные имена классов и модулей определяются при реализации; контракт полей
и ограничений из этого документа менять нельзя без обновления PRD и API.

## 7. Запросы, влияющие на модель

### Список задач

```sql
SELECT *
FROM tasks
WHERE (:status IS NULL OR status = :status)
  AND (:course_id IS NULL OR course_id = :course_id)
ORDER BY (due_at IS NULL), due_at ASC, id ASC
LIMIT :limit OFFSET :offset;
```

`total` считается отдельным запросом с теми же фильтрами, но без
`LIMIT/OFFSET`.

### Удаление дисциплины

1. Найти дисциплину по `id`; нет — 404.
2. Посчитать задачи с `course_id = :id`; есть — 409.
3. Удалить дисциплину; при нарушении `RESTRICT` откатить транзакцию и вернуть
   409. Так задачи сохранятся и при записи между проверкой и удалением.

## 8. Жизненный цикл данных

- Создание задачи требует существующей дисциплины.
- Удаление задачи не затрагивает дисциплину.
- Удаление дисциплины с задачами запрещено; задачи не переносятся и не
  удаляются каскадно.
- Отдельного soft-delete нет: удаление физическое.

## 9. Согласованность с API

| Поле API | Поле БД | Примечание |
|---|---|---|
| `Course.id` | `courses.id` | целое |
| `Course.name` | `courses.name` | trim, 1–120 |
| `Task.id` | `tasks.id` | целое |
| `Task.title` | `tasks.title` | trim, 1–200 |
| `Task.description` | `tasks.description` | `null` допустим |
| `Task.due_at` | `tasks.due_at` | ISO 8601 UTC ↔ naive UTC |
| `Task.status` | `tasks.status` | три значения |
| `Task.course_id` | `tasks.course_id` | FK |
| `Task.created_at` | `tasks.created_at` | только чтение |
| `Task.updated_at` | `tasks.updated_at` | только чтение |
