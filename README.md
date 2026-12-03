# StudyFlow

Учебный трекер заданий и дедлайнов. Ведёт список дисциплин и учебных задач,
следит за сроками и статусом выполнения.

Стек: Python 3.12 + FastAPI + SQLAlchemy + SQLite, React 19 + TypeScript + Vite.

## Документация ЛР № 6

- [Отчёт и результаты проверок](docs/reviews/lr6-report.md)
- [Протокол эксперимента по FR-006](docs/experiment.md) · [Журнал запросов](docs/prompts.md)
- [Требования](docs/PRD.md) · [Модель данных](docs/data-model.md) · [Макеты](docs/ui-mockups.md)
- [API](docs/API.md) · [OpenAPI](docs/openapi.json) · [Архитектура](docs/architecture.md)

## Требования

- Python 3.12
- Node.js 20+ и npm
- Windows: команды ниже даны для PowerShell; на Linux/macOS пути в `.venv/bin/`.

## Бэкенд

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\python -m pip install -e ".[dev]"
.\.venv\Scripts\uvicorn backend.main:app --reload --port 8000
```

- API: http://127.0.0.1:8000/api/health
- Swagger UI: http://127.0.0.1:8000/docs

## Фронтенд

```powershell
cd frontend
npm install
npm run dev
```

Страница: http://127.0.0.1:5173. Запросы к `/api` проксируются на
`http://127.0.0.1:8000`, поэтому бэкенд должен быть запущен отдельно.

## Проверки

Из корня репозитория:

```powershell
.\.venv\Scripts\ruff.exe check .
.\.venv\Scripts\ruff.exe format --check .
.\.venv\Scripts\python.exe -m pytest -q
```

Сборка фронтенда и линтер:

```powershell
cd frontend
npm run lint
npm run build
```

Проверка сквозного запроса через прокси Vite (при запущенных бэкенде и фронтенде):

```powershell
curl.exe -i http://127.0.0.1:5173/api/health
```

Ожидаемый ответ: `HTTP/1.1 200 OK` и тело `{"status":"ok"}`.
