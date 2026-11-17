@echo off
rem aeiou visualizer launcher: local web server (needed for mic / capture) + Chrome
cd /d "%~dp0"
set PORT=8000
set URL=http://localhost:%PORT%/index.html

where python >nul 2>nul
if errorlevel 1 goto nopython

rem start the server in its own minimized window (close that window to stop it)
start "aeiou server (close to stop)" /min python -m http.server %PORT% --bind 127.0.0.1
timeout /t 2 /nobreak >nul

set "CHROME=%ProgramFiles%\Google\Chrome\Application\chrome.exe"
if not exist "%CHROME%" set "CHROME=%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe"
if not exist "%CHROME%" set "CHROME=%LocalAppData%\Google\Chrome\Application\chrome.exe"
if not exist "%CHROME%" goto nochrome

rem Dedicated profile so these flags always apply (and mic permission is remembered).
rem The flags stop Chrome from throttling hidden / covered windows during the show.
start "" "%CHROME%" --user-data-dir="%LocalAppData%\aeiou-chrome" --new-window ^
  --autoplay-policy=no-user-gesture-required ^
  --disable-background-timer-throttling --disable-renderer-backgrounding --disable-backgrounding-occluded-windows ^
  --no-first-run --no-default-browser-check "%URL%"
goto end

:nochrome
echo Chrome not found - opening the default browser instead (use Chrome or Edge).
start "" "%URL%"
goto end

:nopython
echo Python was not found on PATH. Install Python 3 from python.org (tick "Add to PATH"),
echo or run any static web server in this folder and open %URL%
pause

:end
