@echo off
rem aeiou voice reactor -> ws://localhost:8768, monitor at http://localhost:8768/
rem Usage: run_voice.bat [extra args]
rem   run_voice.bat --device "USB Audio"     DJ mixer via a USB interface (see --list-devices)
rem   run_voice.bat --debug-text             operator only: recognised words in the monitor / `asr` stream
rem   run_voice.bat --no-asr                 DSP features only (no GPU)
rem   run_voice.bat --asr-model small.en     lighter ASR (~0.3 GB VRAM instead of ~1.3 GB)
cd /d "%~dp0"
if not exist ".venv\Scripts\python.exe" (
  echo [voice] venv missing - running setup.bat first
  call setup.bat || exit /b 1
)
set HF_HUB_DISABLE_SYMLINKS_WARNING=1
set OMP_NUM_THREADS=2
start "" "http://localhost:8768/"
".venv\Scripts\python.exe" -m voice.server -v %*
