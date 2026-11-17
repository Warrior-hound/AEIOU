@echo off
setlocal
rem aeiou AI engine launcher.
rem   run_ai.bat                         -> frames from the browser visualizer (ws), default audio input
rem   run_ai.bat --source webcam --camera 1
rem   run_ai.bat --source screen --region 0,0,1280,720
rem   run_ai.bat --source test --audio synthetic       (no hardware needed)
rem   run_ai.bat --source video --video D:\clips\loop.mp4
rem   run_ai.bat --audio 3          (device index from --list-devices)  /  --audio "Focusrite"
rem   run_ai.bat --size 384         (faster)   --size 640 --height 384 (widescreen)
rem   run_ai.bat --fullscreen --window-x 1920  (preview fullscreen on the 2nd display)
rem   run_ai.bat --list-devices     run_ai.bat --help
cd /d "%~dp0"
if not exist ".venv\Scripts\python.exe" (
  echo [run] venv missing - run setup.bat first.
  exit /b 1
)
set HF_HOME=%~dp0models
.venv\Scripts\python.exe aeiou_ai.py --hud %*
endlocal
