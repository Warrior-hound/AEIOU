@echo off
rem aeiou "Claude VJ" live server (ws://localhost:8769). Start it before/after the visualizer - they find each other.
rem Hard spend limits: global $5 cap (factory\spend.json) + $0.40 per hour by default.
cd /d "%~dp0"
if not exist .venv\Scripts\python.exe (
  python -m venv .venv
  .venv\Scripts\python.exe -m pip install -q -r requirements.txt
)
.venv\Scripts\python.exe live_server.py %*
pause
