@echo off
rem AEIOU 3D in the browser: starts a local web server (Python or Node, whichever exists) and opens Chrome.
rem Blender is NOT needed. For the tightest beat sync also run reactor\run_reactor.bat (optional).
cd /d "%~dp0"
set PORT=8010
set URL=http://localhost:%PORT%/
where python >nul 2>nul
if not errorlevel 1 (
  start "AEIOU 3D server (close to stop)" /min python -m http.server %PORT% --bind 127.0.0.1
) else (
  where node >nul 2>nul || (echo Need Python or Node.js to serve the page. & pause & exit /b 1)
  start "AEIOU 3D server (close to stop)" /min node serve.js %PORT%
)
timeout /t 2 /nobreak >nul
set "CHROME=%ProgramFiles%\Google\Chrome\Application\chrome.exe"
if not exist "%CHROME%" set "CHROME=%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe"
if not exist "%CHROME%" set "CHROME=%LocalAppData%\Google\Chrome\Application\chrome.exe"
if exist "%CHROME%" (start "" "%CHROME%" --new-window "%URL%") else (start "" "%URL%")
