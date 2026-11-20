@echo off
rem aeiou reactor on a DJ's WINDOWS laptop - one-time setup (offline: installs from the wheels folder)
cd /d "%~dp0"
set "PY="
py -3.12 -c "1" >nul 2>nul && set "PY=py -3.12"
if not defined PY python -c "import sys; sys.exit(0 if sys.version_info[:2]==(3,12) else 1)" >nul 2>nul && set "PY=python"
if not defined PY (echo Install Python 3.12 from python.org first ^(tick "Add python.exe to PATH"^). & pause & exit /b 1)
if not exist ".venv\Scripts\python.exe" %PY% -m venv .venv || (pause & exit /b 1)
".venv\Scripts\python.exe" -m pip install --no-index --find-links wheels -r reactor\requirements.txt madmom || (pause & exit /b 1)
pushd reactor & "..\.venv\Scripts\python.exe" -m reactor.server --list-devices & popd
echo.
echo Setup done. Start with start_windows.bat
pause
