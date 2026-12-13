@echo off
chcp 65001 >nul
setlocal

cd /d "%~dp0"

where node >nul 2>nul
if %errorlevel% neq 0 (
    echo [错误] 未检测到 Node.js，请先安装 Node.js 22 LTS (https://nodejs.org/)
    pause
    exit /b 1
)

for /f "tokens=1 delims=." %%a in ('node -p "process.versions.node"') do set NODE_MAJOR=%%a
if %NODE_MAJOR% LSS 22 (
    echo [错误] 当前 Node.js 版本过低，需要 Node.js 22+ 以支持内置 node:sqlite。
    pause
    exit /b 1
)

if "%PORT%"=="" set PORT=3860
if "%HOST%"=="" set HOST=0.0.0.0

echo ============================================================
echo  财税媒工坊 · TaxMedia Studio（零外部 npm 依赖 · Node 22）
echo  访问地址: http://localhost:%PORT%
echo ============================================================

node --no-warnings=ExperimentalWarning src/server.mjs
pause
