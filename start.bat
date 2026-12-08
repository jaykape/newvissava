@echo off
rem Starts the B2B tracker: the FastAPI backend (port 8000) and the website (port 5173).
rem PostgreSQL starts by itself with Windows, so it is not started here.
cd /d "%~dp0"

start "B2B backend" cmd /k "cd /d backend && .venv\Scripts\python -m uvicorn app.main:app --reload --port 8000"
start "B2B website" cmd /k "npm run dev"

rem Give the servers a few seconds, then open the site.
timeout /t 5 /nobreak >nul
start "" http://localhost:5173
