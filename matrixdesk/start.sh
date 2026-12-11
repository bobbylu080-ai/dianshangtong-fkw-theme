#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$ROOT_DIR"

if [ ! -d "frontend/dist" ]; then
  echo "[MatrixDesk] Building frontend bundle..."
  (cd frontend && npm install && npm run build)
fi

echo "[MatrixDesk] Starting MatrixDesk API & Workbench on http://127.0.0.1:8765 ..."
exec uvicorn backend.main:app --host 0.0.0.0 --port 8765
