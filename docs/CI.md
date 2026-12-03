# CI StudyFlow

Workflow [`.github/workflows/ci.yml`](../.github/workflows/ci.yml) запускается
на pull request и push в `main`, без публикации образов.

1. Python 3.12 и Node.js 24 устанавливают зависимости строго из
   `requirements-dev.txt` и `frontend/package-lock.json`.
2. `scripts/check.sh` запускает Ruff, полный pytest с порогом покрытия бэкенда
   90%, выделенные HTTP/OpenAPI-тесты и проверку OpenAPI. Затем проверяет
   актуальность типов клиента, запускает линтер, TypeScript, тесты и сборку.
3. После успеха `checks` загружается артефакт `openapi-spec` с `docs/openapi.json`.
4. `compose` собирает оба образа, ожидает readiness, запускает smoke напрямую
   и через веб-прокси. В конце временные контейнеры и CI-том удаляются.

## Повтор локально

```bash
python -m pip install -r requirements-dev.txt
npm ci --prefix frontend
bash scripts/check.sh
```

Для Windows используйте `.venv/Scripts/python.exe` и Git Bash. Скрипты сами
подхватывают `.venv`, либо можно передать путь через `PYTHON`. Сначала
проверьте, что `.venv` создана на Python 3.12. Проверка генерации не изменяет
файл: обновление типов выполняется отдельной командой `npm run api:generate`.

Для второй задачи с заданным временным `SECRET_KEY`:

```bash
docker compose up -d --build --wait --wait-timeout 90
bash scripts/smoke.sh http://127.0.0.1:8000
bash scripts/smoke.sh http://127.0.0.1:8080
docker compose down
```

## Разбор падения и развитие

- Повторите первый упавший шаг локально на тех же версиях; исправляйте
  причину, а не ограничения Ruff, тесты или порог покрытия ради зелёного CI.
- При ошибке готовности проверьте `/api/health/ready`, затем найдите
  `X-Request-ID` в логах. Если порт занят, переопределите `API_PORT`/`WEB_PORT`.
- Контрактное изменение требует обновить статическую спецификацию,
  сгенерировать типы и добавить или изменить проверки поведения.
- Если hosted CI недоступен, локально выполните оба набора выше, сохранив
  stdout проверок и файл OpenAPI. Для локального CI серверу, например Jenkins,
  достаточно checkout, Python 3.12, Node.js 24, Bash и доступа к Docker; те же
  шаги выполняются без отдельной логики проверок.

В ЛР № 8 локальные эквиваленты проверены. Hosted GitHub Actions не запускался:
изменения не публиковались.
