@echo off
title GJS2501 — Prepare S7-PLCSIM Advanced Instance for TIA Portal V18 Download
echo ============================================================================
echo   Preparing S7-PLCSIM Advanced V5.0 Instance: GJS_PLC @ 192.168.10.21
echo ============================================================================
echo.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0server\tools\plcsim_gjs_manager.ps1" prep-download
echo.
echo Now open TIA Portal V18 -> GJS2501.ap18 -> select GJS_PLC_SIM [CPU 1511-1 PN]
echo and click "Download to device" (PG/PC: Siemens PLCSIM Virtual Ethernet Adapter, IP: 192.168.10.21)!
echo.
pause
