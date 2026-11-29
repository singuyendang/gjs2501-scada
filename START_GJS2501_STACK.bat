@echo off
title GJS2501 Web SCADA — S7-PLCSIM + NetToPLCSim + Dual-Protocol Gateway + TimescaleDB
echo ============================================================================
echo   GJS2501 Floor-1 PCW + EXH Digital Twin SCADA Stack (SINGLE CPU 1217C)
echo   S7-PLCSIM V18 + NetToPLCSim (:102) + Gateway (:3002) + TimescaleDB
echo ============================================================================
echo.
echo [1/4] Starting PostgreSQL 17 + TimescaleDB service (DB: gjs2501_scada)...
net start postgresql-x64-17 >nul 2>&1
echo       PostgreSQL 17 ready at localhost:5432 / gjs2501_scada.
echo.
echo [2/4] Checking S7-PLCSIM V18 + Launching NetToPLCSim (127.0.0.1:102 -^> 192.168.10.21 R0/S1)...
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0server\tools\s7_plcsim_helper.ps1" status
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0server\tools\s7_plcsim_helper.ps1" launch-nettoplcsim
echo.
echo [3/4] Starting GJS2501 S7 / OPC UA + TimescaleDB Gateway (Port 3002)...
start "GJS2501 S7 + TimescaleDB Gateway (Port 3002)" cmd /k "cd /d "%~dp0server" && node index.mjs"
timeout /t 3 /nobreak >nul
echo.
echo [4/4] Starting GJS2501 Web SCADA UI (Port 5174)...
start "GJS2501 Web SCADA UI (Port 5174)" cmd /k "cd /d "%~dp0" && node ./node_modules/vite/bin/vite.js --port 5174 --host 0.0.0.0"
timeout /t 2 /nobreak >nul
echo.
echo ============================================================================
echo   GJS2501 STACK READY!
echo   PLC Architecture:  SINGLE STATION — GJS_PLC [CPU 1217C DC/DC/DC, FW V4.6]
echo   Web SCADA UI:      http://127.0.0.1:5174/
echo   Gateway Health:    http://127.0.0.1:3002/api/health
echo   TimescaleDB:       postgresql://postgres@localhost:5432/gjs2501_scada
echo   S7 Target (Sim):   127.0.0.1:102 (NetToPLCSim -^> S7-PLCSIM 192.168.10.21 R0/S1)
echo   OPC UA (Physical): opc.tcp://192.168.10.21:4840 (set PLC_PROTOCOL=opcua in server/.env)
echo ============================================================================
pause
