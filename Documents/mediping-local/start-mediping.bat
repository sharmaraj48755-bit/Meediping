@echo off
cd /d "%~dp0"
echo Starting MediPing Local on http://localhost:5173 ...
start "" "http://localhost:5173"
"C:\Program Files\nodejs\node.exe" ".\node_modules\vite\bin\vite.js" --port 5173
pause
