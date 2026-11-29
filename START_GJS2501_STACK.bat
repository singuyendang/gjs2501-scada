@echo off
title GJS2501 Web SCADA — PLCSIM Advanced + OPC UA Gateway + TimescaleDB Launcher
echo ============================================================================
echo   GJS2501 Floor-1 PCW + EXH Digital Twin SCADA Stack
echo   PLCSIM Advanced (GJS_PLC @ 192.168.10.21) + OPC UA (:3002) + TimescaleDB
echo ============================================================================
echo.
echo [1/4] Starting PostgreSQL 17 + TimescaleDB service (DB: gjs2501_scada)...
net start postgresql-x64-17 >nul 2>&1
echo       PostgreSQL 17 ready at localhost:5432 / gjs2501_scada.
echo.
echo [2/4] Registering & starting S7-PLCSIM Advanced V5.0 instance GJS_PLC (192.168.10.21)...
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0server\tools\plcsim_gjs_manager.ps1" start
if errorlevel 1 (
    echo [WARN] PLCSIM Advanced manager returned an error. Ensure S7-PLCSIM Advanced V5.0 is running.
)
echo.
echo [3/4] Starting GJS2501 OPC UA + TimescaleDB Gateway (Port 3002)...
start "GJS2501 OPC UA + TimescaleDB Gateway (Port 3002)" cmd /k "cd /d "%~dp0server" && node index.mjs"
timeout /t 3 /nobreak >nul
echo.
echo [4/4] Starting GJS2501 Web SCADA UI (Port 5174)...
start "GJS2501 Web SCADA UI (Port 5174)" cmd /k "cd /d "%~dp0" && node ./node_modules/vite/bin/vite.js --port 5174 --host 0.0.0.0"
timeout /t 2 /nobreak >nul
echo.
echo ============================================================================
echo   GJS2501 STACK READY!
echo   Web SCADA UI:      http://127.0.0.1:5174/
echo   Gateway Health:    http://127.0.0.1:3002/api/health
echo   TimescaleDB:       postgresql://postgres@localhost:5432/gjs2501_scada
echo   Virtual PLC IP:    opc.tcp://192.168.10.21:4840 (Instance: GJS_PLC)
echo ============================================================================
pause
