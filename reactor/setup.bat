@echo off
rem aeiou reactor setup. Creates .venv and installs dependencies (all from wheels except madmom).
rem   setup.bat            core: capture + analysis + websocket + OSC (+ tries the neural beat activation)
rem   setup.bat teacher    + PyTorch CUDA 12.8, Beat This! (shadow teacher), CLAP (transformers), eval tools
cd /d "%~dp0"
where python >nul 2>nul || (echo Python 3.10-3.13 not found on PATH & exit /b 1)
if not exist ".venv\Scripts\python.exe" python -m venv .venv || exit /b 1
".venv\Scripts\python.exe" -m pip install --upgrade pip
".venv\Scripts\python.exe" -m pip install -r requirements.txt || exit /b 1
rem optional neural beat activation (madmom from git; PyPI 0.16.1 is broken on Python >= 3.10)
".venv\Scripts\python.exe" -m pip install cython setuptools wheel
".venv\Scripts\python.exe" -m pip install --no-build-isolation git+https://github.com/CPJKU/madmom || echo [setup] madmom failed to build - the reactor runs DSP-only (needs git + MSVC build tools)
if /i "%1"=="teacher" (
  ".venv\Scripts\python.exe" -m pip install torch --index-url https://download.pytorch.org/whl/cu128 || exit /b 1
  ".venv\Scripts\python.exe" -m pip install -r requirements-eval.txt || exit /b 1
)
".venv\Scripts\python.exe" -m reactor.server --list-devices
echo.
echo Setup done. Start with run_reactor.bat
