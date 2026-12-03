@echo off
setlocal
title The Bar of Scrolling — Developer Quick Start
cd /d "%~dp0"

REM Ensure Node.js is reachable if installed in default Program Files path
if exist "C:\Program Files\nodejs\node.exe" (
  set "PATH=C:\Program Files\nodejs;%APPDATA%\npm;%PATH%"
)

where node >nul 2>nul
if errorlevel 1 (
  echo [setup] Node.js not found. Installing Node.js LTS via winget...
  winget install --id OpenJS.NodeJS.LTS --exact --accept-package-agreements --accept-source-agreements
  if errorlevel 1 (
    echo [setup] Failed to install Node.js automatically. Install LTS from https://nodejs.org and re-run.
    pause
    exit /b 1
  )
  set "PATH=C:\Program Files\nodejs;%APPDATA%\npm;%PATH%"
)

if not exist "node_modules\vite\bin\vite.js" (
  echo [setup] Installing npm dependencies...
  call npm.cmd install
  if errorlevel 1 (
    echo [setup] npm install failed.
    pause
    exit /b 1
  )
)

echo [setup] Starting Vite development server...
call npm.cmd run dev -- --open %*
if errorlevel 1 pause
