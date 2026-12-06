@echo off
cd /d "%~dp0"
echo ===================================================
echo   Botox Oahu AI Facial Analysis - Local Launcher
echo ===================================================
echo.

where node >nul 2>nul
if %errorlevel% neq 0 (
  echo Node.js is not installed on this computer.
  echo Please download and install Node.js LTS from: https://nodejs.org
  echo Then double-click start-local.bat again.
  pause
  exit /b 1
)

if not exist "node_modules\three\package.json" (
  echo Installing or updating dependencies...
  call npm install
  if %errorlevel% neq 0 (
    echo Failed to install dependencies.
    pause
    exit /b 1
  )
)

echo Starting local server on http://localhost:3000 ...
echo Keep this window open while using the app.
echo Select "LM Studio (Local / MedGemma)" under AI Engine in the browser.
echo.

start "" cmd /c "timeout /t 3 /nobreak >nul && start http://localhost:3000"
call npm run dev
pause
