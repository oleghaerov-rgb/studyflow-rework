# StudyFlow

Учебный трекер заданий и дедлайнов. Ведёт список дисциплин и учебных задач,
следит за сроками и статусом выполнения.

Стек: Python 3.12 + FastAPI + SQLAlchemy + SQLite, React 19 + TypeScript + Vite.

## Документация ЛР № 8

- [Отчёт, сценарии сбоев и измерения](docs/reviews/lr8-report.md)
- [CI](docs/CI.md) · [Сопровождение](docs/MAINTENANCE.md) · [Постмортем INC-001](docs/incidents/INC-001-sqlite.md)
- [CHANGELOG](CHANGELOG.md)

## Документация ЛР № 7

- [Отчёт и браузерная приёмка](docs/reviews/lr7-report.md)
- [Дизайн и контракты компонентов](docs/DESIGN.md)
- [Ревью бэкенда и регрессии](docs/reviews/lr7-backend.md)

## Документация ЛР № 6

- [Отчёт и результаты проверок](docs/reviews/lr6-report.md)
- [Протокол эксперимента по FR-006](docs/experiment.md) · [Журнал запросов](docs/prompts.md)
- [Требования](docs/PRD.md) · [Модель данных](docs/data-model.md) · [Макеты](docs/ui-mockups.md)
- [API](docs/API.md) · [OpenAPI](docs/openapi.json) · [Архитектура](docs/architecture.md)

## Требования

- Python 3.12
- Node.js 24 и npm
- Windows: команды ниже даны для PowerShell; на Linux/macOS пути в `.venv/bin/`.

## Бэкенд

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
Copy-Item .env.example .env
.\.venv\Scripts\python.exe -m backend.server
```

- Liveness: http://127.0.0.1:8000/api/health
- Readiness SQLite: http://127.0.0.1:8000/api/health/ready
- Swagger UI: http://127.0.0.1:8000/docs

Для разработки достаточно значений `.env.example`. `APP_ENV=production`
требует `SECRET_KEY` из окружения; демонстрационные значения отклоняются.
Параметры из окружения имеют приоритет над `.env`. Не храните реальные
секреты в репозитории. При прямом запуске Uvicorn задавайте порт флагом
или через окружение; `backend.server` читает порт и хост также из `.env`.

## Фронтенд

```powershell
cd frontend
npm ci
npm run dev
```

Страница: http://127.0.0.1:5173. Запросы к `/api` проксируются на
`VITE_API_URL` (по умолчанию `http://127.0.0.1:8000`), поэтому бэкенд запускается
отдельно. При смене `API_PREFIX` задайте такой же относительный
`VITE_API_PREFIX` для разработки; Compose публикует согласованный `/api`.

## Docker Compose

Задайте `SECRET_KEY` в окружении и выполните:

```bash
docker compose up -d --build --wait
bash scripts/smoke.sh http://127.0.0.1:8080
docker compose down
```

Фронтенд доступен на порту 8080, API — 8000; для других портов используйте
`WEB_PORT` и `API_PORT`. `docker compose down` оставляет том SQLite.

## Проверки

Из корня репозитория:

```powershell
.\.venv\Scripts\python.exe -m pip install -r requirements-dev.txt
.\.venv\Scripts\ruff.exe check .
.\.venv\Scripts\ruff.exe format --check .
.\.venv\Scripts\python.exe -m pytest -q
```

Сборка фронтенда и линтер:

```powershell
cd frontend
npm run lint
npm run typecheck
npm test
npm run build
```

После согласованных изменений `docs/openapi.json` обновите типы клиента
командой `npm run api:generate` из `frontend/`.

Проверка сквозного запроса через прокси Vite (при запущенных бэкенде и фронтенде):

```powershell
curl.exe -i http://127.0.0.1:5173/api/health
```

Ожидаемый ответ: `HTTP/1.1 200 OK`, заголовок `X-Request-ID` и JSON
с `status: "ok"`, `version`, `uptime_seconds` и `timestamp`.

Полный набор CI запускается через `bash scripts/check.sh` (Git Bash в Windows)
после установки `requirements-dev.txt` и `npm ci` во фронтенде.
