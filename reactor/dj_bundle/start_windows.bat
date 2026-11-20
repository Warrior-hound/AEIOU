@echo off
rem aeiou reactor on a DJ's WINDOWS laptop: hears this laptop's output (loopback) and serves the show over the network.
cd /d "%~dp0reactor"
echo.
echo Type this laptop's address into the show:  ...index.html?try=classic^&reactor=1^&rxhost=ADDRESS
ipconfig | findstr /i "IPv4"
echo (If Windows Firewall asks: allow on PRIVATE networks.)
echo.
:loop
"..\.venv\Scripts\python.exe" -m reactor.server --host 0.0.0.0 -v
echo [reactor stopped - restarting in 2 s; close this window to stop]
timeout /t 2 /nobreak >nul
goto loop
