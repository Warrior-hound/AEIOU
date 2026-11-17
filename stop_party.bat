@echo off
rem aeiou: stop only the services that start_party.bat started.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0party.ps1" -Action stop
pause
