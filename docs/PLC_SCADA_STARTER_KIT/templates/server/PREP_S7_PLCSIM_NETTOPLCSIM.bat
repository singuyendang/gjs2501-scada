@echo off
title GJS2501 — Prepare S7-PLCSIM V18 + NetToPLCSim for CPU 1217C
echo ============================================================================
echo   GJS2501 — S7-1217C Virtual PLC Preparation (S7-PLCSIM V18 + NetToPLCSim)
echo ============================================================================
echo.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0server\tools\s7_plcsim_helper.ps1" prep
echo.
pause
