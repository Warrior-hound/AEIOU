@echo off
rem aeiou voice reactor setup: creates .venv (Python 3.12) and installs everything from wheels.
rem   setup.bat          full: DSP + UMX-L separator + faster-whisper ASR (CUDA 12.8 torch) + theme embeddings
rem   setup.bat cpu      without the CUDA PyTorch wheel (then run with --no-sep --asr-device cpu)
cd /d "%~dp0"
where uv >nul 2>nul
if %errorlevel%==0 goto use_uv
where python >nul 2>nul || (echo Python 3.12 not found & exit /b 1)
if not exist ".venv\Scripts\python.exe" python -m venv .venv || exit /b 1
".venv\Scripts\python.exe" -m pip install --upgrade pip
set "PIP=.venv\Scripts\python.exe -m pip install"
goto install
:use_uv
if not exist ".venv\Scripts\python.exe" uv venv --python 3.12 .venv || exit /b 1
set "PIP=uv pip install --python .venv\Scripts\python.exe"
:install
if /i not "%1"=="cpu" (
  %PIP% torch torchaudio --index-url https://download.pytorch.org/whl/cu128 || exit /b 1
)
%PIP% -r requirements.txt || exit /b 1
set HF_HUB_DISABLE_SYMLINKS_WARNING=1
rem download model weights once: Whisper large-v3-turbo (CTranslate2, ~1.6 GB), MiniLM (~90 MB), UMX-L vocals (~110 MB)
".venv\Scripts\python.exe" -c "from faster_whisper.utils import download_model as d; d('large-v3-turbo')" || echo [setup] whisper download failed - retried on first start
".venv\Scripts\python.exe" -c "from sentence_transformers import SentenceTransformer as S; S('sentence-transformers/all-MiniLM-L6-v2')" || echo [setup] embedding model download failed
".venv\Scripts\python.exe" -c "import openunmix; openunmix.umxl(targets=['vocals'], device='cpu')" || echo [setup] UMX-L download failed
".venv\Scripts\python.exe" -m voice.server --list-devices
echo.
echo Setup done. Start with run_voice.bat   (monitor: http://localhost:8768/)
