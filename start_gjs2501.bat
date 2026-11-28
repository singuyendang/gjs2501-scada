@echo off
title GJS2501 Web SCADA Launcher (UI :5174 + OPC UA Gateway :3002)
cd /d "%~dp0"
start "GJS2501 OPC UA Gateway (:3002)" cmd /k "cd /d %~dp0server && npm start"
start "GJS2501 Web SCADA UI (:5174)" cmd /k "cd /d %~dp0 && npm run dev"
echo GJS2501 started on http://localhost:5174 and Gateway on http://localhost:3002
