<#
.SYNOPSIS
  GJS2501 S7-PLCSIM V18 + NetToPLCSim + TimescaleDB Environment Helper
  - Detects S7-PLCSIM V18 (C:\Program Files\Siemens\Automation\PLCSIM_V18\S7-PLCSIM.exe)
  - Detects bundled NetToPLCSim v1.2.5.0 and gjs2501_s71200.ini (127.0.0.1:102 -> 192.168.10.21 R0/S1)
  - When running elevated (Admin):
      * Adds Windows Firewall rules for LAN/Mobile access to Gateway (:3002) & UI (:5174-:5175)
      * Launches NetToPLCsim.exe -f=gjs2501_s71200.ini -s=YES -autostart
        (NetToPLCSim's official -s=YES runs "Get Port 102": stops s7oiehsx64, claims port 102, restarts s7oiehsx64!)
  - Polls http://127.0.0.1:3002/api/health to verify PLC connected: true

.USAGE
  .\s7_plcsim_helper.ps1 status
  .\s7_plcsim_helper.ps1 prep
  .\s7_plcsim_helper.ps1 launch-nettoplcsim
  .\s7_plcsim_helper.ps1 wait-plc
#>

param(
    [Parameter(Position = 0)]
    [ValidateSet('status', 'prep', 'launch-nettoplcsim', 'wait-plc')]
    [string]$Action = 'status',

    [int]$WaitSeconds = 20
)

$ErrorActionPreference = 'Continue'
$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$iniPath = Join-Path $scriptDir 'nettoplcsim\gjs2501_s71200.ini'

function Find-S7PlcsimExe {
    $candidates = @(
        'C:\Program Files\Siemens\Automation\PLCSIM_V18\S7-PLCSIM.exe',
        'C:\Program Files (x86)\Siemens\Automation\PLCSIM_V18\S7-PLCSIM.exe',
        'C:\Program Files (x86)\Siemens\Automation\S7-PLCSIM18\bin\Siemens.Simatic.PlcSim.Compact.exe',
        'C:\Program Files\Siemens\Automation\S7-PLCSIM18\bin\Siemens.Simatic.PlcSim.Compact.exe'
    )
    foreach ($c in $candidates) {
        if (Test-Path $c) { return $c }
    }
    return $null
}

function Find-NetToPlcsimExe {
    $candidates = @(
        (Join-Path $scriptDir 'nettoplcsim\Nettoplcsim-S7o-v-1-2-5-0\bin\NetToPLCsim.exe'),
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

function Ensure-LanFirewallRules {
    if (-not (Test-IsAdmin)) { return }
    try {
        if (-not (Get-NetFirewallRule -DisplayName 'GJS2501 Web SCADA Gateway (TCP 3002)' -ErrorAction SilentlyContinue)) {
            New-NetFirewallRule -DisplayName 'GJS2501 Web SCADA Gateway (TCP 3002)' -Direction Inbound -Protocol TCP -LocalPort 3002 -Action Allow -Profile Private,Domain | Out-Null
            Write-Host "  [FIREWALL] Allowed inbound TCP 3002 (LAN/Mobile -> Gateway)" -ForegroundColor Green
        }
        if (-not (Get-NetFirewallRule -DisplayName 'GJS2501 Web SCADA UI (TCP 5174-5175)' -ErrorAction SilentlyContinue)) {
            New-NetFirewallRule -DisplayName 'GJS2501 Web SCADA UI (TCP 5174-5175)' -Direction Inbound -Protocol TCP -LocalPort 5174-5175 -Action Allow -Profile Private,Domain | Out-Null
            Write-Host "  [FIREWALL] Allowed inbound TCP 5174-5175 (LAN/Mobile -> Web UI)" -ForegroundColor Green
        }
    } catch {
        Write-Host "  [FIREWALL] Note: $($_.Exception.Message)" -ForegroundColor DarkYellow
    }
}

function Show-Status {
    Write-Host "=== GJS2501 S7-1217C (S7-PLCSIM V18 + NetToPLCSim + TimescaleDB) Status ===" -ForegroundColor Cyan

    $pgSvc = Get-Service -Name 'postgresql-x64-17' -ErrorAction SilentlyContinue
    if ($pgSvc -and $pgSvc.Status -eq 'Running') {
        Write-Host "  [OK] PostgreSQL 17 + TimescaleDB: Running (localhost:5432/gjs2501_scada)" -ForegroundColor Green
    } else {
        Write-Host "  [WARN] PostgreSQL 17 not running (run: net start postgresql-x64-17)" -ForegroundColor Yellow
    }

    $plcsim = Find-S7PlcsimExe
    $plcsimProc = Get-Process -Name 'S7-PLCSIM' -ErrorAction SilentlyContinue | Select-Object -First 1
    if ($plcsimProc) {
        Write-Host "  [OK] S7-PLCSIM V18: RUNNING (PID $($plcsimProc.Id))" -ForegroundColor Green
    } elseif ($plcsim) {
        Write-Host "  [OK] S7-PLCSIM V18 installed (not running yet): $plcsim" -ForegroundColor Yellow
    } else {
        Write-Host "  [MISSING] S7-PLCSIM V18 not found on this PC." -ForegroundColor Yellow
    }

    $ntp = Find-NetToPlcsimExe
    $ntpProc = Get-Process -Name 'NetToPLCsim' -ErrorAction SilentlyContinue | Select-Object -First 1
    if ($ntpProc) {
        Write-Host "  [OK] NetToPLCSim: RUNNING (PID $($ntpProc.Id))" -ForegroundColor Green
    } elseif ($ntp) {
        Write-Host "  [OK] NetToPLCSim ready: $ntp" -ForegroundColor Green
        Write-Host "       Config INI: $iniPath" -ForegroundColor DarkGray
    } else {
        Write-Host "  [MISSING] NetToPLCsim.exe not found in $scriptDir\nettoplcsim\" -ForegroundColor Yellow
    }

    $s7dos = Get-Service -Name 's7oiehsx64' -ErrorAction SilentlyContinue
    if ($s7dos) {
        Write-Host "  [INFO] Siemens S7DOS Help Service (s7oiehsx64): $($s7dos.Status)" -ForegroundColor Cyan
    }

    $p102Owner = netstat -ano | Select-String "0\.0\.0\.0:102\s+.*LISTENING|127\.0\.0\.1:102\s+.*LISTENING" | Select-Object -First 1
    if ($p102Owner) {
        $pidStr = ($p102Owner.ToString().Trim() -split '\s+')[-1]
        $ownerName = (Get-Process -Id $pidStr -ErrorAction SilentlyContinue).ProcessName
        $col = if ($ownerName -eq 'NetToPLCsim') { 'Green' } else { 'Yellow' }
        Write-Host "  [INFO] TCP Port 102 owner: $ownerName (PID $pidStr)" -ForegroundColor $col
    } else {
        Write-Host "  [INFO] TCP Port 102: FREE (not listening yet)" -ForegroundColor Yellow
    }
}

switch ($Action) {
    'status' { Show-Status }
    'prep' {
        Show-Status
        Write-Host ""
        Write-Host "=== 4-STEP CHECKLIST FOR S7-1217C VIRTUAL TESTING (S7-PLCSIM V18 + NetToPLCSim) ===" -ForegroundColor Cyan
        Write-Host "  1. Open TIA Portal V18 -> GJS2501.ap18 -> GJS_PLC [CPU 1217C DC/DC/DC, FW V4.6]"
        Write-Host "     Verify: Properties -> Protection & Security -> Connection mechanisms -> [x] Permit access with PUT/GET"
        Write-Host "     (All 18 DBs are already set to Non-Optimized / Standard layout & 0 HW/SW errors!)"
        Write-Host "  2. Click 'Start Simulation' in TIA Portal V18 -> Download to S7-PLCSIM V18 -> Put PLC in RUN."
        Write-Host "  3. Right-click START_GJS2501_STACK.bat -> 'Run as administrator' (or double-click and accept UAC)."
        Write-Host "     NetToPLCSim auto-runs 'Get Port 102' (-s=YES), loads gjs2501_s71200.ini, and clicks Start Server (-autostart)!"
        Write-Host "  4. Open http://localhost:5174 (or http://192.168.1.10:5174 on Mobile/LAN) -> Switch to PLC LIVE!"
    }
    'launch-nettoplcsim' {
        Ensure-LanFirewallRules
        $ntp = Find-NetToPlcsimExe
        if (-not $ntp) {
            Write-Host "[ERROR] NetToPLCsim.exe not found." -ForegroundColor Red
            exit 1
        }
        $existing = Get-Process -Name 'NetToPLCsim' -ErrorAction SilentlyContinue
        if ($existing) {
            Write-Host "[NETTOPLCSIM] Already running (PID $($existing[0].Id))." -ForegroundColor Green
            exit 0
        }
        if (-not (Test-IsAdmin)) {
            Write-Host "[WARN] Not running as Administrator! Please run START_GJS2501_STACK.bat as Administrator so NetToPLCSim can run 'Get Port 102' (stop s7oiehsx64)." -ForegroundColor Yellow
            exit 2
        }
        Write-Host "[NETTOPLCSIM] Launching NetToPLCSim as Admin with official Get-Port-102 (-s=YES -f=gjs2501_s71200.ini -autostart)..." -ForegroundColor Green
        $ntpDir = Split-Path -Parent $ntp
        Copy-Item -Path $iniPath -Destination (Join-Path $ntpDir 'gjs2501_s71200.ini') -Force
        Write-Host "              Config: gjs2501_s71200.ini (127.0.0.1:102 -> 192.168.10.21 Rack 0 Slot 1)" -ForegroundColor Cyan
        Start-Process -FilePath $ntp -WorkingDirectory $ntpDir -ArgumentList "-s=YES -f=gjs2501_s71200.ini -autostart"
    }
    'wait-plc' {
        Write-Host "[VERIFY] Polling http://127.0.0.1:3002/api/health for PLC connected: true (timeout ${WaitSeconds}s)..." -ForegroundColor Cyan
        $deadline = (Get-Date).AddSeconds($WaitSeconds)
        while ((Get-Date) -lt $deadline) {
            try {
                $h = Invoke-RestMethod -Uri 'http://127.0.0.1:3002/api/health' -TimeoutSec 3
                if ($h.health.connected -eq $true) {
                    Write-Host "[SUCCESS] PLC LIVE CONNECTED! Latency=$($h.health.latencyMs)ms | Nodes=$($h.health.goodNodes)/$($h.health.totalNodes) | TimescaleDB=$($h.db.version)" -ForegroundColor Green
                    exit 0
                } else {
                    Write-Host "  Waiting... ($($h.health.lastError))" -ForegroundColor DarkYellow
                }
            } catch {
                Write-Host "  Waiting for Gateway :3002..." -ForegroundColor DarkGray
            }
            Start-Sleep -Seconds 2
        }
        Write-Host "[WARN] PLC not connected yet. Check: (1) S7-PLCSIM V18 in RUN, (2) NetToPLCSim 'Port 102 OK' + 'Start Server', (3) TIA CPU 1217C PUT/GET checked." -ForegroundColor Yellow
        exit 1
    }
}
