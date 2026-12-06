@echo off
title Face Analysis - Progressive Ripple
cd /d "%~dp0"
where npm.cmd >nul 2>nul || (echo Install Node.js 22.12 or newer, then reopen this launcher. & pause & exit /b 1)
if not exist node_modules\.bin\vite.cmd call npm.cmd install
if errorlevel 1 (pause & exit /b 1)
call npm.cmd run dev
pause
