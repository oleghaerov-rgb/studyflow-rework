#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."

if [[ -z "${PYTHON:-}" ]]; then
  if [[ -x .venv/bin/python ]]; then
    PYTHON=.venv/bin/python
  elif [[ -x .venv/Scripts/python.exe ]]; then
    PYTHON=.venv/Scripts/python.exe
  else
    PYTHON=python
  fi
fi

"$PYTHON" -m ruff check .
"$PYTHON" -m ruff format --check .
"$PYTHON" -m coverage run --source=backend -m pytest -o addopts= -q
"$PYTHON" -m coverage report --fail-under=90
"$PYTHON" -m pytest -o addopts= -q tests/test_openapi_contract.py tests/test_study_api.py
"$PYTHON" -m openapi_spec_validator docs/openapi.json

cd frontend
npm run api:generate -- --check
npm run lint
npm run typecheck
npm test
npm run build
