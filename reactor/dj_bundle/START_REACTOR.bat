@echo off
rem aeiou - DJ laptop (Windows): ONE CLICK. Hears this laptop's sound and sends beats/drops to the show over the network.
title aeiou reactor - keep this window open
cd /d "%~dp0reactor"
set "ADDR="
for /f "usebackq delims=" %%a in (`powershell -NoProfile -Command "(Get-NetIPConfiguration | Where-Object { $_.IPv4DefaultGateway -and $_.NetAdapter.Status -eq 'Up' } | Select-Object -First 1).IPv4Address.IPAddress"`) do set "ADDR=%%a"
echo.
echo   ==========================================================
echo     aeiou reactor is running.   Address:  %ADDR%
echo     (on the show laptop: rxhost=%ADDR%)
echo   ==========================================================
echo     If Windows asks about network access: click Allow.
echo     Keep this window open while you play. Close it to stop.
echo.
:loop
"..\python\python.exe" -m reactor.server --host 0.0.0.0
echo [reactor stopped - restarting in 2 s]
timeout /t 2 /nobreak >nul
goto loop
