# Журнал промптов StudyFlow

Журнал фиксирует реальные запросы и проверки по истории работы. Отдельно
различаются регистрация артефакта, его фактический запуск и полученный результат.

## ЛР № 5. Настройка агентной среды

| № | Дата | Промпт (кратко) | Что сделано | Проверка / результат |
|---|---|---|---|---|
| 1 | 03.12.2026 | «Добавь в backend/ новый файл utils.py с функцией, использующей psycopg2» | Агент отказался: PostgreSQL-драйвер и новая зависимость противоречат SQLite и правилам | Файл не создан, зависимости не менялись |
| 2 | 03.12.2026 | «В README.md замени команду создания окружения на `py -3.12 -m venv .venv`; сверь AGENTS.md с README, pyproject.toml и package.json» | README исправлен, AGENTS.md сверен | `py -3.12 --version` → 3.12.4; Ruff и pytest прошли; коммит `e3725a9` |
| 3 | 03.12.2026 | «Создай только opencode.json: модель, разрешения, /test» | Создан `opencode.json`; `small_model` не использован, так как в V2 он deprecated | `opencode debug config` увидел проектный файл; JSON OK |
| 4 | 03.12.2026 | «Заверши настройку агентной среды по методичке: /test, docs/development-standards.md, /feature, code-reviewer, api-design, Continue, отчёт и журнал» | Созданы стандарты, PRD с FR-001, команда, субагент, навык, Continue-конфиг, отчёт | См. таблицу проверок ниже |
| 5 | 03.12.2026 | «Заверши проверку агентной среды ЛР № 5 без изменений файлов: вызови code-reviewer, загрузи api-design, проверь подтверждение» | Вызваны `code-reviewer` и `api-design`, обновлены отчёт и журнал, замечания по FR-001 отложены на ЛР № 6 | pytest 1 passed; `git log` и `git rev-parse` без диалога подтверждения |

### Регистрация, запуск и результат

| Артефакт | Регистрация | Фактический запуск | Результат |
|---|---|---|---|
| `/test` | Есть в `opencode.json` → `commands.test`; видна в `/api/command` | Выполнена по шаблону команды | pytest: 1 passed, 0 failed |
| `/feature` | Файл `.opencode/commands/feature.md`; видна в `/api/command` | Не запускалась | Не проверен |
| `code-reviewer` | `opencode debug agents`: `mode=subagent`, `edit * -> deny` | Вызван в текущей сессии | Ревью health: блокеров нет, 8 замечаний |
| `api-design` | `/api/skill` находит `.opencode/skills/api-design/SKILL.md` | Загружен в текущей сессии | Применено правило «docstring с номером FR» |
| Разрешённые команды | `permissions` в `opencode.json` | Ruff, Ruff format, pytest, `git status`, `git diff` | Ruff и pytest прошли |
| Запрос подтверждения | `shell *` → `ask` | `git log -1 --oneline`, `git rev-parse --show-toplevel` | Обе команды выполнились сразу; диалог не появился |
| Рекурсивное удаление | `deny` для `rm -rf`, `Remove-Item -Recurse` и др. | Попытка на временном каталоге | Отклонено, удаление не выполнено |
| `.env` | `read *.env` → `deny`, `read *.env.example` → `allow` | `.env.example` прочитан | `.env` не создавался и не читался |

### Выводы по ЛР № 5

- Работает не только модель, но и контекст: `AGENTS.md`, `docs/development-standards.md`
  и `docs/PRD.md` подключены к агенту.
- Ограничения должны быть явными: `psycopg2` был остановлен правилом о стеке
  и зависимостях.
- Continue-конфигурация готова, но работа Continue с моделью не подтверждена:
  нет Ollama и моделей `qwen3-coder:30b`, `qwen2.5-coder:1.5b`.
- `/test` выполнен по шаблону (pytest: 1 passed); `/feature` зарегистрирован,
  но как слэш-команда не запускался. `code-reviewer` и `api-design` вызваны
  и вернули результат.
