@echo off
setlocal
rem aeiou AI engine - one-time setup: venv + PyTorch (CUDA 12.8, Blackwell-ready) + models.
cd /d "%~dp0"
set HF_HOME=%~dp0models

where py >nul 2>nul && (set PY=py -3.12) || (set PY=python)
if not exist ".venv\Scripts\python.exe" (
  echo [setup] creating venv with Python 3.12 ...
  %PY% -m venv .venv || (echo [setup] FAILED to create venv - is Python 3.12 installed? & exit /b 1)
)
set VPY=.venv\Scripts\python.exe
%VPY% -m pip install --upgrade pip
echo [setup] installing PyTorch for CUDA 12.8 (supports RTX 50xx / sm_120) ...
%VPY% -m pip install torch torchvision --index-url https://download.pytorch.org/whl/cu128 || exit /b 1
echo [setup] installing engine dependencies ...
%VPY% -m pip install -r requirements.txt || exit /b 1

echo [setup] checking CUDA ...
%VPY% -c "import torch,sys; ok=torch.cuda.is_available(); print('torch',torch.__version__,'cuda',torch.version.cuda,'available',ok); ok and print(torch.cuda.get_device_name(0), 'sm_%%d%%d'%%torch.cuda.get_device_capability(0), torch.cuda.get_arch_list()); sys.exit(0 if ok else 1)" || (echo [setup] WARNING: CUDA not available - see README troubleshooting)

echo [setup] downloading models (sd-turbo fp16 ~2.5 GB, TAESD) into %HF_HOME% ...
%VPY% download_models.py %* || exit /b 1
echo.
echo [setup] done. Start with run_ai.bat
endlocal
