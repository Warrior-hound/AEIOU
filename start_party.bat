@echo off
rem aeiou: start everything (web server, music reactor, Claude VJ) and open the visualizer.
rem Options:  start_party.bat -NoClaude    (no Claude API, no spending)
rem           start_party.bat -Test        (Claude VJ in test mode: never touches the $2 party reserve)
rem           start_party.bat -Voice       (also start the voice/lyrics reactor)
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0party.ps1" -Action start %*
pause
