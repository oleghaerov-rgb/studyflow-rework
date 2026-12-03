# AGENTS.md

StudyFlow — учебный трекер заданий и дедлайнов. Бэкенд: Python 3.12, FastAPI, SQLAlchemy 2,
Pydantic 2, SQLite. Фронтенд: React 19, TypeScript, Vite. Файл лежит в корне репозитория.

## Команды

Все команды — из корня репозитория, Python — только из `.venv`.

- Создать окружение (нужна именно 3.12): `py -3.12 -m venv .venv`
- Зависимости: `.\.venv\Scripts\python.exe -m pip install -e ".[dev]"`
- Бэкенд: `.\.venv\Scripts\uvicorn.exe backend.main:app --reload --port 8000`
- Все тесты: `.\.venv\Scripts\python.exe -m pytest -q`
- Один тест: `.\.venv\Scripts\python.exe -m pytest tests/test_smoke.py::test_health -q`
- Линтер Python: `.\.venv\Scripts\ruff.exe check .`
- Формат Python: `.\.venv\Scripts\ruff.exe format --check .` (исправить: `ruff format .`)
- Проверка перед коммитом: `ruff check .`, затем `ruff format --check .`, затем `pytest -q`
- Фронтенд: `cd frontend`, `npm run dev`
- Проверка фронтенда: `cd frontend`, `npm run lint`, затем `npm run build`

Системный `python` в PATH — 3.10, а проекту нужен 3.12. Не запускайте системные
`python`, `pytest` и `ruff`: они либо не найдут зависимости, либо создадут неверное окружение.

## Структура и точки входа

- `backend/main.py` — `create_app()` и готовый `app`; роутеры подключаются с префиксом
  `settings.api_prefix` (`/api`).
- `backend/api/router.py` — HTTP-маршруты; сейчас единственный `GET /api/health` → `{"status":"ok"}`.
- `backend/config.py` — настройки из переменных окружения (`LOG_LEVEL`, `DATABASE_URL`).
  SQLite ещё не подключён: движка SQLAlchemy, сессий и моделей нет.
- `backend/models`, `schemas`, `services`, `repository` — пока пустые пакеты под слои.
- `frontend/src/api/client.ts` — единственное место запросов к API, путь относительный (`/api/...`).
- `frontend/src/components/ApiStatus.tsx` — состояния `pending`/`ok`/`error`;
  `frontend/src/pages/HomePage.tsx` — экран, `App.tsx` только рендерит страницу.
- `tests/test_smoke.py` — pytest + `TestClient`.

## Конфигурация и подводные камни

- Ruff: строка 100, `target-version = "py312"`, правила `E,F,I,UP,B,SIM` (`pyproject.toml`).
- pytest: `pythonpath = ["."]`, поэтому тесты запускаются только из корня репозитория.
- Линтер фронтенда — **oxlint**, не ESLint; конфиг `.oxlintrc.json`, скрипт `npm run lint`.
- Отдельного `typecheck` нет: типы проверяет `npm run build` (`tsc -b && vite build`).
  После правок TS запускайте `npm run build`, а не только `npm run dev`.
- Vite проксирует `/api` на `http://127.0.0.1:8000` (`frontend/vite.config.ts`).
  Бэкенд должен быть запущен; при смене порта правится только цель прокси.
- CORS не настроен и не нужен, пока фронтенд ходит через прокси относительными путями.
- `git config core.autocrlf=true`: при `git add` будут предупреждения `LF will be replaced
  by CRLF` — это норма, индекс и коммит получают LF, менять настройку не нужно.
- pytest печатает `StarletteDeprecationWarning` про `httpx2` — тесты при этом проходят;
  не меняйте зависимости ради этого предупреждения.

## Дополнительные стандарты

- `docs/development-standards.md` — детальные правила стиля, API, тестов и
  безопасности. Подключён в `opencode.json` через `instructions`; при
  расхождении приоритет у `AGENTS.md`.
- `docs/PRD.md` — текущие требования; на этапе ЛР № 5 зафиксирован только FR-001.
- `.opencode/commands/feature.md` — команда `/feature`.
- `.opencode/agents/code-reviewer.md` — субагент ревью без права записи.
- `.opencode/skills/api-design/SKILL.md` — навык проектирования API.

## Соглашения

- Python: `snake_case` для функций и переменных, `PascalCase` для классов; type hints
  у публичных функций; docstring и комментарии по-русски; длина строки ≤ 100.
- TypeScript: компоненты и типы `PascalCase`, файлы компонентов `PascalCase.tsx`;
  `any` без явной причины не использовать. Стиль шаблона: одинарные кавычки, без точек с запятой.
- URL API: множественное число, kebab-case (`/api/tasks`, `/api/courses`).
- Новую логику сопровождать тестом в `tests/`.

## Формат работы агента

- Отвечать по-русски.
- Перед правками показывать план на 3–5 пунктов; при неоднозначности спрашивать до изменений.
- После правок перечислять изменённые файлы и точные команды проверки.
- Файлы вне `backend/`, `frontend/`, `tests/` менять только по явной просьбе.

## Ограничения

- Стек фиксирован: Python 3.12, FastAPI, SQLAlchemy 2, Pydantic 2, SQLite; React + TypeScript + Vite.
- Новые зависимости — только по согласованию.
- Миграции не используются: схема БД будет создаваться из моделей SQLAlchemy при старте
  (этап реализации), функции, специфичные для PostgreSQL, не применять.
- Не коммитить `.env`, `.venv/`, `node_modules/`, `dist/`, `*.db` — всё это в `.gitignore`.
