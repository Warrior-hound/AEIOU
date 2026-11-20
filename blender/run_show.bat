@echo off
rem AEIOU 3D - live neon show in Blender on this screen.
rem Music: the reactor (reactor\run_reactor.bat, ws://localhost:8766) if it is running, otherwise the built-in demo song.
cd /d "%~dp0"
set "BL=C:\Program Files\Blender Foundation\Blender 5.2\blender.exe"
if not exist "%BL%" set "BL=blender"
start "" "%BL%" --python "%~dp0aeiou3d.py" -- live
