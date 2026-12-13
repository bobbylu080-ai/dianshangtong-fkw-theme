#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

if ! command -v node >/dev/null 2>&1; then
  echo "[错误] 未检测到 Node.js，请先安装 Node.js 22.5+ (推荐 Node 22 LTS)。"
  exit 1
fi

NODE_MAJOR="$(node -p "Number(process.versions.node.split('.')[0])")"
if [ "$NODE_MAJOR" -lt 22 ]; then
  echo "[错误] 当前 Node.js 版本为 $(node -v)，TaxMedia Studio 需要 Node.js 22+ 以使用内置 node:sqlite。"
  exit 1
fi

export PORT="${PORT:-3860}"
export HOST="${HOST:-0.0.0.0}"

echo "============================================================"
echo " 财税媒工坊 · TaxMedia Studio（零外部 npm 依赖 · Node 22）"
echo " 访问地址: http://localhost:${PORT}"
echo "============================================================"

exec node --no-warnings=ExperimentalWarning src/server.mjs
