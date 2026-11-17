@echo off
rem Re-run the full evaluation and rebuild eval\REPORT.md (takes ~30-60 min; GPU used for the teacher).
rem   run_eval.bat            all suites
rem   run_eval.bat synthetic  one suite (synthetic | ballroom | gtzan | free)
cd /d "%~dp0"
set SUITE=%1
if "%SUITE%"=="" set SUITE=all
".venv\Scripts\python.exe" tools\synth.py || exit /b 1
".venv\Scripts\python.exe" eval\teacher_label.py eval\music
".venv\Scripts\python.exe" eval\run_eval.py --suite %SUITE% --tag current || exit /b 1
".venv\Scripts\python.exe" eval\make_report.py --current eval_current
echo Report: eval\REPORT.md
