@echo off
rem aeiou reactor - live music analysis -> ws://localhost:8766, monitor at http://localhost:8766/
rem Usage: run_reactor.bat [extra args]   e.g.  run_reactor.bat --device "USB Audio"   |   run_reactor.bat --teacher
cd /d "%~dp0"
if not exist ".venv\Scripts\python.exe" (
  echo [reactor] venv missing - running setup.bat first
  call setup.bat || exit /b 1
)
start "" "http://localhost:8766/"
".venv\Scripts\python.exe" -m reactor.server -v %*
