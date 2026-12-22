@echo off
setlocal
cd /d "%~dp0"

if not exist "node_modules\electron" (
    echo [LeoWire] Installing dependencies...
    call npm install
    if errorlevel 1 exit /b 1
)

if not exist "dist\index.html" (
    echo [LeoWire] Building renderer...
    call npm run build
    if errorlevel 1 exit /b 1
)

if not exist "dist-electron\main.js" (
    echo [LeoWire] Building Electron main process...
    call npm run build:electron
    if errorlevel 1 exit /b 1
)

echo [LeoWire] Starting LeoWire...
start "" "%~dp0node_modules\electron\dist\electron.exe" "%~dp0."
