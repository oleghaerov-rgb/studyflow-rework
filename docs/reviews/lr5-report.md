# Отчёт ЛР № 5. Настройка агентных платформ

**Студент:** не указан
**Группа:** не указана
**Проект:** studyflow — учебный трекер дедлайнов
**Провайдер и модель:** OpenCode, `opencode/deepseek-v4.1-flash-free`
**Дата:** 03.12.2026
**Повторная проверка:** 04.12.2026

## 1. Окружение

| Компонент | Версия / вариант |
|---|---|
| OpenCode | 2.1.2 |
| Расширение OpenCode для VS Code | `sst-dev.opencode@1.0.0` |
| Continue | `continue.continue@2.0.0` |
| Ollama | 0.40.21, установлен через `winget` |
| VS Code | 1.148.0 |
| Модель (провайдер) | `opencode/deepseek-v4.1-flash-free` |
| Способ подключения модели | облако (провайдер OpenCode) |
| Python | 3.12.4 |
| Node.js | 24.16.0 |
| ОС | Windows 10 Pro 10.0.19045 |

Continue 2.0.0 подтверждён через `code.cmd --list-extensions --show-versions`.
Конфигурации репозитория и VS Code используют `qwen3:4b` для Chat и Agent
и `qwen2.5-coder:1.5b` для Edit и Apply. Для Autocomplete у `qwen2.5-coder:1.5b`
отдельная запись с прежними настройками коротких подсказок.

## 2. Что настроено

- [x] Модель подключена, текущая сессия отвечает и читает файлы проекта.
- [x] Расширение OpenCode запущено через палитру VS Code; ссылка `@README.md`
      появилась в поле ввода. `Ctrl+Esc` перехватывает Windows.
- [x] Continue: пользователь подтвердил Chat, Agent, Edit и Autocomplete в VS Code.
      Отдельный прогон Apply не зафиксирован.
- [x] `opencode.json`: `model`, `permissions`, `instructions`, `commands.test`.
      Вместо устаревшего `small_model` служебные модели заданы через скрытые
      агенты `title`, `summary`, `compaction`.
- [x] `AGENTS.md` содержит команды, структуру, соглашения, формат ответов
      агента и ограничения.
- [x] Созданы `/feature`, `@code-reviewer`, навык `api-design`; `code-reviewer`
      и `api-design` вызваны в исходной сессии; запуск `/feature` подтверждён
      в повторной проверке.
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
| Запуск `/feature` (04.12) | Слэш-команда `/feature FR-001: сверь GET /api/health с текущим PRD и предложи план проверки. Файлы не меняй.` | В истории OpenCode сохранён развёрнутый шаблон с выводом проверок. Найден FR-001 в PRD 2.0; после плана из трёх пунктов агент продолжил сверку и проверки без правок. Ruff прошёл, 50 файлов отформатированы, 47 тестов прошли |
| Субагент | `opencode debug agents` | `code-reviewer`, `mode=subagent`, `edit * -> deny` |
| Навык | `GET /api/skill?location[directory]=...` | `api-design`, путь `.opencode/skills/api-design/SKILL.md` |
| Ruff | `.\.venv\Scripts\ruff.exe check .` | All checks passed |
| Ruff format | `.\.venv\Scripts\ruff.exe format --check .` | 22 files already formatted |
| pytest (`/test`) | `.\.venv\Scripts\python.exe -m pytest -q` по шаблону `/test` | 1 passed, 0 failed, ожидаемое предупреждение `httpx2` |
| Субагент в работе | `subagent(code-reviewer)` | Ревью `GET /api/health` и `tests/test_smoke.py`: блокеров нет, 8 замечаний |
| Навык в работе | `skill(api-design)` | Загружен; применено правило «docstring с номером FR» |
| Разрешённые Git-команды | `git status --short`, `git diff --stat` | Выполнены |
| Запрос подтверждения (03.12) | `git log -1 --oneline`, `git rev-parse --show-toplevel` | Обе команды выполнились; запрос не был зафиксирован, причина для того запуска не установлена |
| Запрос подтверждения (04.12) | `git rev-parse --show-toplevel` через shell агента в OpenCode Desktop | После удаления сохранённого `git rev-parse *` OpenCode запросил разрешение (`shell * → ask`). Выбор `Allow always` сохранил разрешение заново; команда вернула `D:/лабы opencode/studyflow`, код 0. Новое разрешение удалено |
| Рекурсивное удаление | попытка `Remove-Item -Recurse -Force` на временном каталоге | Отклонено правилом `deny`, удаление не выполнено |
| Continue YAML (04.12) | `yaml.safe_load` для `.continue/config.yaml` и `%USERPROFILE%\.continue\config.yaml` | Оба файла разбираются: `qwen3:4b` — `chat` с `tool_use`; `qwen2.5-coder:1.5b` — `edit`, `apply` и отдельно `autocomplete`. Короткий `promptTemplates.edit` задан только для записи Edit / Apply |
| Ollama (04.12) | `GET /api/version`, `GET /api/tags` на `127.0.0.1:11434` | Версия `0.40.21`; доступны `qwen3:4b` и `qwen2.5-coder:1.5b` |
| Генерация Ollama (04.12) | `POST /api/chat`, `POST /api/generate` | `qwen3:4b` на CPU вернула потоковый ответ `READY` (HTTP 200) и вызов `get_course_count`; `qwen2.5-coder:1.5b` дополнила Python-функцию строкой `return a + b` |
| Continue Chat в VS Code (04.12) | Ручной прогон с `qwen3:4b` через Ollama | Ответ: «готово» |
| Continue Agent в VS Code (04.12) | Ручной прогон с `qwen3:4b` | `read_file` прочитал `NOTES.md`; ответ: «ЛР № 7 — реализация» |
| Continue Edit: первая попытка (04.12) | `qwen3:4b` с `/no_think` | Рассуждения и тег `</think>` попали в diff; пользователь отклонил правку |
| Continue Edit: вторая попытка (04.12) | `qwen2.5-coder:1.5b` до настройки шаблона | Continue получил пустую замену. При прямом запросе к Ollama с коротким шаблоном модель вернула ровно `count = 2` |
| Continue Edit: повторная проверка (04.12) | `qwen2.5-coder:1.5b` с коротким `promptTemplates.edit` | В diff в VS Code появилась корректная замена `count = 1` на `count = 2` |
| Continue Autocomplete в VS Code (04.12) | Ручной прогон с `qwen2.5-coder:1.5b` | Появилась серая подсказка `return a + b` |
| OpenCode в VS Code (04.12) | Ручной запуск через палитру команд | OpenCode запустился, в поле ввода появилась ссылка `@README.md`. `Ctrl+Esc` перехватила Windows |

Потоковый запрос к `qwen3:4b` с CUDA превысил лимит проверки в 85 секунд.
С `num_gpu: 0` тот же запрос завершился успешно. Для `qwen3:4b` режим CPU
указан в обеих конфигурациях Continue.

Подтверждение `/feature`: сообщение `msg_240f834eb0016fKdjahDppC1z1` в истории
OpenCode содержит результат подстановки `$ARGUMENTS` и вывод трёх shell-блоков.
Агент не остановился на плане: он завершил сверку и проверку существующих
тестов в том же запуске. Файлы не менялись по условию запроса.

## 6. Замечания исходного ревью FR-001 (03.12)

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
