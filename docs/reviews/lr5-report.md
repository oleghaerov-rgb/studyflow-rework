# Отчёт ЛР № 5. Настройка агентных платформ

**Студент:** не указан
**Группа:** не указана
**Проект:** studyflow — учебный трекер дедлайнов
**Провайдер и модель:** OpenCode, `opencode/deepseek-v4.1-flash-free`
**Дата:** 03.12.2026

## 1. Окружение

| Компонент | Версия / вариант |
|---|---|
| OpenCode | 2.1.2 |
| Расширение OpenCode для VS Code | `sst-dev.opencode@1.0.0` |
| Continue | `continue.continue@2.0.0` |
| VS Code | 1.148.0 |
| Модель (провайдер) | `opencode/deepseek-v4.1-flash-free` |
| Способ подключения модели | облако (провайдер OpenCode) |
| Python | 3.12.4 |
| Node.js | 24.16.0 |
| ОС | Windows 10 Pro 10.0.19045 |

Дополнительно: `ollama` в PATH отсутствует, локальные модели
`qwen3-coder:30b` и `qwen2.5-coder:1.5b` не установлены.

## 2. Что настроено

- [x] Модель подключена, текущая сессия отвечает и читает файлы проекта.
- [x] Расширение OpenCode установлено; сочетания клавиш вручную не проверялись.
- [ ] Continue: расширение установлено, но автодополнение, Chat, Edit и Agent
      не проверены — нет Ollama и моделей.
- [x] `opencode.json`: `model`, `permissions`, `instructions`, `commands.test`.
      Вместо устаревшего `small_model` служебные модели заданы через скрытые
      агенты `title`, `summary`, `compaction`.
- [x] `AGENTS.md` содержит команды, структуру, соглашения, формат ответов
      агента и ограничения.
- [x] Созданы `/feature`, `@code-reviewer`, навык `api-design`; `code-reviewer`
      и `api-design` вызваны в текущей сессии, `/feature` пока не запускался.
- [x] `opencode debug config` видит проектный `opencode.json`.

## 3. Принятые решения по правилам проекта

| Вопрос | Решение | Почему |
|---|---|---|
| Длина строки Python | 100 | Задано в `pyproject.toml` и проверяется Ruff |
| Стиль кавычек | Двойные | `ruff format`, единый стиль Python |
| Схема именования TS-компонентов | `PascalCase.tsx` | Совпадает с текущим фронтендом |
| Стратегия пагинации | `limit` (20, максимум 100) + `offset` | Предсказуемо для API и фронтенда |
| Что запрещено агенту | Правки без подтверждения, чтение `.env`, рекурсивное удаление, новые зависимости без согласования | Защита репозитория и секретов |

## 4. Первая неудача и разбор

| Симптом | Причина | Решение |
|---|---|---|
| Агент отказался создать `backend/utils.py` с `psycopg2` | `psycopg2` — драйвер PostgreSQL и новая зависимость; проект работает на SQLite | Файл не создан, зависимость не добавлена; правило зафиксировано в `AGENTS.md` |

**Что я понял про правила агента:** правило должно быть проверяемым и
привязанным к стеку. Формулировка «используем SQLite и не добавляем зависимости
без согласования» остановила генерацию до появления лишнего файла.

## 5. Фактические проверки

| Проверка | Команда / способ | Результат |
|---|---|---|
| Версия Python | `py -3.12 --version` | Python 3.12.4 |
| Синтаксис `opencode.json` | `Get-Content opencode.json -Raw \| ConvertFrom-Json` | JSON OK |
| Источники конфигурации | `opencode debug config` | Проект: `D:\лабы opencode\studyflow\opencode.json`, также `.opencode` |
| Регистрация `/test` | `GET /api/command?location[directory]=...` | `test` в списке команд |
| Регистрация `/feature` | тот же запрос | `feature` в списке команд |
| Субагент | `opencode debug agents` | `code-reviewer`, `mode=subagent`, `edit * -> deny` |
| Навык | `GET /api/skill?location[directory]=...` | `api-design`, путь `.opencode/skills/api-design/SKILL.md` |
| Ruff | `.\.venv\Scripts\ruff.exe check .` | All checks passed |
| Ruff format | `.\.venv\Scripts\ruff.exe format --check .` | 22 files already formatted |
| pytest (`/test`) | `.\.venv\Scripts\python.exe -m pytest -q` по шаблону `/test` | 1 passed, 0 failed, ожидаемое предупреждение `httpx2` |
| Субагент в работе | `subagent(code-reviewer)` | Ревью `GET /api/health` и `tests/test_smoke.py`: блокеров нет, 8 замечаний |
| Навык в работе | `skill(api-design)` | Загружен; применено правило «docstring с номером FR» |
| Разрешённые Git-команды | `git status --short`, `git diff --stat` | Выполнены |
| Запрос подтверждения | `git log -1 --oneline`, `git rev-parse --show-toplevel` | Обе команды выполнились сразу; диалог подтверждения не появился |
| Рекурсивное удаление | попытка `Remove-Item -Recurse -Force` на временном каталоге | Отклонено правилом `deny`, удаление не выполнено |
| Continue YAML | `yaml.safe_load('.continue/config.yaml')` | Разбирается, `name: studyflow` |

**Важно:** регистрация команды, её фактический запуск и результат — разные
вещи. `/test` выполнен по шаблону команды (pytest: 1 passed); `/feature`
зарегистрирован, но как слэш-команда не запускался. `code-reviewer` и
`api-design` не только зарегистрированы, но и вызваны в текущей сессии.

## 6. Замечания по FR-001 для следующего этапа

Ревью `code-reviewer` подтвердило соответствие FR-001 (200, `{"status":"ok"}`,
без обращения к БД), блокеров нет. Код не менялся; замечания перенесены на
этап ЛР № 6:

1. [major] Нет `response_model` и Pydantic-схемы: `dict[str, str]` описывает
   в OpenAPI произвольную строковую карту (`backend/api/router.py:11`).
2. [major] В docstring нет номера FR-001 (`backend/api/router.py:12`).
3. [major] Нет явных `description` и схем ответов 4xx/5xx в OpenAPI
   (`backend/api/router.py:10`).
4. [major] Тест покрывает только happy path; нужны проверки `Content-Type`,
   `405` на `POST` и поведения trailing slash (`tests/test_smoke.py:12-17`).
5. [minor] Нет явных тестов критериев «не зависит от БД» и «ошибка health =
   недоступность API» (`tests/test_smoke.py`).
6. [minor] `TestClient` создан на уровне модуля — лучше фикстура
   (`tests/test_smoke.py:9`).
7. [minor] Во фронтенде `status: string` вместо `'ok'`
   (`frontend/src/api/client.ts:1-3`).

## 7. Оценка

| Критерий | Баллы |
|---|---|
| Инструменты установлены и работают | / 3 |
| Структура проекта и репозиторий | / 3 |
| `AGENTS.md` полон и конкретен | / 4 |
| `opencode.json` корректен и осмыслен | / 3 |
| Команда `/feature` | / 2 |
| Субагент `code-reviewer` | / 2 |
| Навык `api-design` | / 1 |
| Журнал промптов и отчёт | / 2 |
| **Итого** | **/ 20** |
