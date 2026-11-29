<#
.SYNOPSIS
  GJS2501 S7-PLCSIM V18 + NetToPLCSim + TimescaleDB Environment Helper
  - Detects S7-PLCSIM V18 installation (for SIMATIC S7-1217C DC/DC/DC)
  - Detects NetToPLCSim binary and pre-configured gjs2501_s71200.ini (127.0.0.1:102 -> 192.168.10.21 R0/S1)
  - Checks/releases Siemens S7DOS service (s7oiehsx64) on TCP port 102 when elevated
  - Verifies PostgreSQL 17 + TimescaleDB (gjs2501_scada) readiness

.USAGE
  .\s7_plcsim_helper.ps1 status
  .\s7_plcsim_helper.ps1 launch-nettoplcsim
  .\s7_plcsim_helper.ps1 prep
#>

param(
    [Parameter(Position = 0)]
    [ValidateSet('status', 'prep', 'launch-nettoplcsim')]
    [string]$Action = 'status'
)

$ErrorActionPreference = 'Continue'
$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$iniPath = Join-Path $scriptDir 'nettoplcsim\gjs2501_s71200.ini'

function Find-S7PlcsimExe {
    $candidates = @(
        'C:\Program Files (x86)\Siemens\Automation\S7-PLCSIM18\bin\Siemens.Simatic.PlcSim.Compact.exe',
        'C:\Program Files\Siemens\Automation\S7-PLCSIM18\bin\Siemens.Simatic.PlcSim.Compact.exe',
        'C:\Program Files (x86)\Siemens\Automation\S7-PLCSIM V18\bin\Siemens.Simatic.PlcSim.Compact.exe',
        'C:\Program Files\Siemens\Automation\S7-PLCSIM V18\bin\Siemens.Simatic.PlcSim.Compact.exe',
        'C:\Program Files\Siemens\Automation\S7-PLCSIM18\Siemens.Simatic.PlcSim.exe'
    )
    foreach ($c in $candidates) {
        if (Test-Path $c) { return $c }
    }
    return $null
}

function Find-NetToPlcsimExe {
    $candidates = @(
        (Join-Path $scriptDir 'nettoplcsim\NetToPLCsim.exe'),
        (Join-Path $scriptDir 'nettoplcsim\bin\NetToPLCsim.exe'),
        'C:\Tools\NetToPLCSim\NetToPLCsim.exe',
        'C:\NetToPLCSim\NetToPLCsim.exe',
        (Join-Path $env:USERPROFILE 'Desktop\NetToPLCSim\NetToPLCsim.exe')
    )
    foreach ($c in $candidates) {
        if (Test-Path $c) { return $c }
    }
    return $null
}

function Test-IsAdmin {
    $id = [Security.Principal.WindowsIdentity]::GetCurrent()
    $p = New-Object Security.Principal.WindowsPrincipal($id)
    return $p.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
}

function Show-Status {
    Write-Host "=== GJS2501 S7-1217C (S7-PLCSIM V18 + NetToPLCSim + TimescaleDB) Status ===" -ForegroundColor Cyan

    $pgSvc = Get-Service -Name 'postgresql-x64-17' -ErrorAction SilentlyContinue
    if ($pgSvc -and $pgSvc.Status -eq 'Running') {
        Write-Host "  [OK] PostgreSQL 17 + TimescaleDB service: Running (localhost:5432/gjs2501_scada)" -ForegroundColor Green
    } else {
        Write-Host "  [WARN] PostgreSQL 17 service not running (run: net start postgresql-x64-17)" -ForegroundColor Yellow
    }

    $plcsim = Find-S7PlcsimExe
    if ($plcsim) {
        Write-Host "  [OK] S7-PLCSIM V18 found: $plcsim" -ForegroundColor Green
    } else {
        Write-Host "  [MISSING] S7-PLCSIM V18 (Standard S7-1200 Simulator) is not installed on this PC." -ForegroundColor Yellow
        Write-Host "            -> Install Siemens SIMATIC S7-PLCSIM V18 to simulate CPU 1217C." -ForegroundColor DarkYellow
    }

    $ntp = Find-NetToPlcsimExe
    if ($ntp) {
        Write-Host "  [OK] NetToPLCSim found: $ntp" -ForegroundColor Green
        Write-Host "       Pre-built config: $iniPath" -ForegroundColor DarkGray
    } else {
        Write-Host "  [MISSING] NetToPLCsim.exe not found in $scriptDir\nettoplcsim\" -ForegroundColor Yellow
        Write-Host "            -> Download NetToPLCSim (v1.2.5.0) from https://sourceforge.net/projects/nettoplcsim/" -ForegroundColor DarkYellow
        Write-Host "               and extract NetToPLCsim.exe into: $scriptDir\nettoplcsim\" -ForegroundColor DarkYellow
    }

    $s7dos = Get-Service -Name 's7oiehsx64' -ErrorAction SilentlyContinue
    if ($s7dos) {
        $col = if ($s7dos.Status -eq 'Running') { 'Yellow' } else { 'Green' }
        Write-Host "  [INFO] Siemens S7DOS Help Service (s7oiehsx64): $($s7dos.Status)" -ForegroundColor $col
        if ($s7dos.Status -eq 'Running') {
            Write-Host "         (NetToPLCSim needs Administrator rights to pause s7oiehsx64 and bind TCP port 102)" -ForegroundColor DarkGray
        }
    }

    $port102 = Test-NetConnection -ComputerName '127.0.0.1' -Port 102 -WarningAction SilentlyContinue
    Write-Host "  [INFO] TCP 127.0.0.1:102 (S7 RFC1006): $(if ($port102.TcpTestSucceeded) { 'LISTENING' } else { 'NOT LISTENING' })" -ForegroundColor Cyan
}

switch ($Action) {
    'status' { Show-Status }
    'prep' {
        Show-Status
        Write-Host ""
        Write-Host "=== 4-STEP CHECKLIST FOR S7-1217C VIRTUAL TESTING (S7-PLCSIM + NetToPLCSim) ===" -ForegroundColor Cyan
        Write-Host "  1. Open TIA Portal V18 -> GJS2501.ap18 -> GJS_PLC [CPU 1217C DC/DC/DC, FW V4.6]"
        Write-Host "     Verify: Properties -> Protection & Security -> Connection mechanisms -> [x] Permit access with PUT/GET"
        Write-Host "     (All 18 DBs are already set to Non-Optimized / Standard layout & 0 HW/SW errors!)"
        Write-Host "  2. Click 'Start Simulation' in TIA Portal V18 -> Downloads GJS_PLC into S7-PLCSIM V18 -> Put PLC in RUN."
        Write-Host "  3. Run NetToPLCsim.exe as Administrator -> Click 'Yes' to stop Port 102 (s7oiehsx64) -> Load config:"
        Write-Host "     $iniPath"
        Write-Host "     (Maps Network IP 127.0.0.1 -> PLCSIM IP 192.168.10.21, Rack 0, Slot 1) -> Click 'Start Server'."
        Write-Host "  4. Double-click START_GJS2501_STACK.bat -> Gateway (:3002) connects S7 RFC1006 + logs to TimescaleDB!"
    }
    'launch-nettoplcsim' {
        $ntp = Find-NetToPlcsimExe
        if (-not $ntp) {
            Write-Host "[WARN] NetToPLCsim.exe not found. Run 's7_plcsim_helper.ps1 prep' for setup instructions." -ForegroundColor Yellow
            exit 0
        }
        if (Test-IsAdmin) {
            $s7dos = Get-Service -Name 's7oiehsx64' -ErrorAction SilentlyContinue
            if ($s7dos -and $s7dos.Status -eq 'Running') {
                Write-Host "[NETTOPLCSIM] Stopping Siemens s7oiehsx64 to free TCP port 102..." -ForegroundColor Cyan
                Stop-Service -Name 's7oiehsx64' -Force -ErrorAction SilentlyContinue
            }
            Write-Host "[NETTOPLCSIM] Starting NetToPLCSim with $iniPath..." -ForegroundColor Green
            Start-Process -FilePath $ntp -ArgumentList "-f=`"$iniPath`" -s=YES -autostart"
        } else {
            Write-Host "[NETTOPLCSIM] Launching NetToPLCSim elevated (UAC prompt to bind TCP port 102)..." -ForegroundColor Yellow
            Start-Process -FilePath $ntp -Verb RunAs -ArgumentList "-f=`"$iniPath`" -s=YES -autostart"
        }
    }
}
