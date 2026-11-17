@echo off
rem Grow the generator library with Claude Haiku 5.5 (rendered on this GPU + reviewed before acceptance).
rem Needs the visualizer web server running (start.bat) because the test harness is served from http://localhost:8000
rem Example: run_factory.bat --accept 20 --budget 0.50
cd /d "%~dp0"
if not exist .venv\Scripts\python.exe (
  python -m venv .venv
  .venv\Scripts\python.exe -m pip install -q -r requirements.txt
)
.venv\Scripts\python.exe run_factory.py %*
pause
