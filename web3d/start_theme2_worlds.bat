@echo off
rem AEIOU 3D - THEME 2 ONLY (3D worlds): the 13 nature worlds - reef, thunderstorm, neon city, black hole, ice cave,
rem volcano, firefly forest, shooting stars, sea nettle, solar system, cloudscape, aurora, neurons - one at a time,
rem seen from inside, morphing into each other on the music.
rem Same as start_web3d.bat, opened with ?theme=worlds. In VR the headset follows the PC's theme (tick "Send music to VR").
rem Node (serve.js) is preferred: it also serves the Meta Quest headset (https://PC-IP:8443/) and relays the music to it.
rem Python is a fallback (PC only, no VR). For the tightest beat sync also run reactor\run_reactor.bat (optional).
cd /d "%~dp0"
rem main's music analysis service (the reactor, ws://localhost:8766): the tightest beat sync - predicted beats, downbeats,
rem phrases, drops - from what this PC plays. Started here if it is installed and not already running.
netstat -ano | findstr /R /C:":8766 .*LISTENING" >nul || if exist "..\reactor\.venv\Scripts\python.exe" start "AEIOU reactor (close to stop)" /min /D "..\reactor" "..\reactor\.venv\Scripts\python.exe" -m reactor.server
set PORT=8010
set URL=http://localhost:%PORT%/?theme=worlds
where node >nul 2>nul
if not errorlevel 1 (
  start "AEIOU 3D server (close to stop)" node serve.js %PORT%
) else (
  where python >nul 2>nul || (echo Need Node.js or Python to serve the page. & pause & exit /b 1)
  echo Node.js not found: using Python - the VR headset server is OFF.
  start "AEIOU 3D server (close to stop)" /min python -m http.server %PORT% --bind 127.0.0.1
)
timeout /t 2 /nobreak >nul
set "CHROME=%ProgramFiles%\Google\Chrome\Application\chrome.exe"
if not exist "%CHROME%" set "CHROME=%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe"
if not exist "%CHROME%" set "CHROME=%LocalAppData%\Google\Chrome\Application\chrome.exe"
if exist "%CHROME%" (start "" "%CHROME%" --new-window "%URL%") else (start "" "%URL%")
