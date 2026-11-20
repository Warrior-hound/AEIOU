#!/bin/bash
# aeiou reactor on a DJ's MAC - one-time setup (needs internet once). Run in Terminal:  bash setup_mac.command
cd "$(dirname "$0")"
PY="$(command -v python3.12 || echo /Library/Frameworks/Python.framework/Versions/3.12/bin/python3.12)"
[ -x "$PY" ] || { echo "Install Python 3.12 from python.org first."; exit 1; }
xcode-select -p >/dev/null 2>&1 || { echo "Installing Apple's command line tools (needed for the beat network)..."; xcode-select --install; echo "Run this script again when that install finishes."; exit 1; }
[ -x .venv/bin/python ] || "$PY" -m venv .venv || exit 1
.venv/bin/python -m pip install --upgrade pip
.venv/bin/python -m pip install -r reactor/requirements.txt || exit 1
.venv/bin/python -m pip install cython setuptools wheel
.venv/bin/python -m pip install --no-build-isolation "git+https://github.com/CPJKU/madmom" || echo "madmom failed to build: the reactor will use DSP-only beat tracking"
(cd reactor && ../.venv/bin/python -m reactor.server --list-devices)
echo; echo "Setup done. Start with:  bash start_mac.command"
