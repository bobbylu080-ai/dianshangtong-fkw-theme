@echo off
setlocal
cd /d "%~dp0"
chcp 65001 >nul

where node >nul 2>nul
if errorlevel 1 (
  echo [ERROR] Node.js not found. Please install Node.js 22+ from https://nodejs.org/
  pause
  exit /b 1
)

for /f "tokens=1 delims=." %%a in ('node -p "process.versions.node"') do set NODE_MAJOR=%%a
if %NODE_MAJOR% LSS 22 (
  echo [ERROR] Node.js 22+ is required for built-in node:sqlite.
  pause
  exit /b 1
)

if "%PORT%"=="" set PORT=3860
if "%HOST%"=="" set HOST=0.0.0.0

echo Starting TaxMedia Studio on http://localhost:%PORT% ...
node --no-warnings=ExperimentalWarning src/server.mjs
pause
