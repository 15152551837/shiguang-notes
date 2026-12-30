@echo off
cd /d "%~dp0"
start "Shiguang Notes Preview" /min cmd /c "npm run dev"
timeout /t 2 /nobreak >nul
start "" "http://127.0.0.1:4321/"
