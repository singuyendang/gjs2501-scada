@echo off
setlocal
title GJS2501 Web SCADA — S7-PLCSIM + NetToPLCSim + Dual-Protocol Gateway + TimescaleDB

:: Auto-elevate to Administrator so NetToPLCSim can run "Get Port 102" (stop/restart s7oiehsx64)
:: and Windows Firewall can allow LAN/Mobile clients on ports 3002 & 5174-5175.
net session >nul 2>&1
if %errorlevel% neq 0 (
    echo [ADMIN] Requesting Administrator privileges for NetToPLCSim Port 102 ^& LAN Firewall...
    powershell -NoProfile -Command "Start-Process -FilePath '%~f0' -Verb RunAs"
    exit /b
)

echo ============================================================================
echo   GJS2501 Floor-1 PCW + EXH Digital Twin SCADA Stack (SINGLE CPU 1217C)
echo   S7-PLCSIM V18 + NetToPLCSim (:102) + Gateway (:3002) + TimescaleDB
echo ============================================================================
echo.
echo [1/5] Starting PostgreSQL 17 + TimescaleDB service (DB: gjs2501_scada)...
net start postgresql-x64-17 >nul 2>&1
echo       PostgreSQL 17 ready at localhost:5432 / gjs2501_scada.
echo.
echo [2/5] Checking S7-PLCSIM V18 ^& Launching NetToPLCSim (Get Port 102 + Autostart)...
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0server\tools\s7_plcsim_helper.ps1" status
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0server\tools\s7_plcsim_helper.ps1" launch-nettoplcsim
timeout /t 4 /nobreak >nul
echo.
echo [3/5] Starting GJS2501 S7 / OPC UA + TimescaleDB Gateway (Port 3002 on 0.0.0.0)...
netstat -ano | findstr ":3002 " | findstr "LISTENING" >nul
if %errorlevel% neq 0 (
    start "GJS2501 S7 + TimescaleDB Gateway (Port 3002)" cmd /k "cd /d "%~dp0server" && node index.mjs"
    timeout /t 3 /nobreak >nul
) else (
    echo       Gateway already listening on Port 3002.
)
echo.
echo [4/5] Starting GJS2501 Web SCADA UI (Port 5174 on 0.0.0.0)...
netstat -ano | findstr ":5174 " | findstr "LISTENING" >nul
if %errorlevel% neq 0 (
    start "GJS2501 Web SCADA UI (Port 5174)" cmd /k "cd /d "%~dp0" && node ./node_modules/vite/bin/vite.js --port 5174 --host 0.0.0.0"
    timeout /t 2 /nobreak >nul
) else (
    echo       Web SCADA UI already listening on Port 5174.
)
echo.
echo [5/5] Verifying live S7-1217C PLC connection via /api/health...
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0server\tools\s7_plcsim_helper.ps1" wait-plc -WaitSeconds 18
echo.
echo ============================================================================
echo   GJS2501 STACK READY!
echo   Web SCADA (PC):    http://localhost:5174/
echo   Web SCADA (LAN):   http://192.168.1.10:5174/  (Auto-connects to :3002!)
echo   Gateway Health:    http://192.168.1.10:3002/api/health
echo   TimescaleDB:       postgresql://postgres@localhost:5432/gjs2501_scada
echo   NetToPLCSim Map:   127.0.0.1:102 -^> 192.168.10.21 (Rack 0, Slot 1)
echo ============================================================================
pause
