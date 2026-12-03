@echo off
title The Bar of Scrolling — Offline Live Server
cd /d "%~dp0"
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0serve-offline.ps1" %*
if errorlevel 1 pause
