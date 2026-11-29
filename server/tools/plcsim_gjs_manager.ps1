<#
.SYNOPSIS
  GJS2501 S7-PLCSIM Advanced V5.0 Virtual PLC Manager (Instance: GJS_PLC @ 192.168.10.21)
  - Manages virtual PLC over Siemens PLCSIM Virtual Ethernet Adapter (TCPIP mode)
  - Ensures host SCADA adapter has 192.168.10.100/24 and cleans Siemens *.dmp crash dumps
  - Supports HIL physical %I bit writes (B1F_P601_REM, B1F_FA11002A_REM, etc.)

.USAGE
  .\plcsim_gjs_manager.ps1 status
  .\plcsim_gjs_manager.ps1 prep-download
  .\plcsim_gjs_manager.ps1 start
  .\plcsim_gjs_manager.ps1 stop
  .\plcsim_gjs_manager.ps1 write-bool -IoTag B1F_P601_REM -IoVal 1
#>

param(
    [Parameter(Position = 0)]
    [ValidateSet('status', 'prep-download', 'start', 'stop', 'write-bool')]
    [string]$Action = 'status',

    [string]$InstanceName = 'GJS_PLC',
    [string]$PlcIp = '192.168.10.21',
    [string]$IoTag = '',
    [string]$IoVal = '1'
)

$ErrorActionPreference = 'Stop'

$apiDll = 'C:\Program Files (x86)\Common Files\Siemens\PLCSIMADV\API\5.0\Siemens.Simatic.Simulation.Runtime.Api.x64.dll'
if (-not (Test-Path $apiDll)) {
    throw "S7-PLCSIM Advanced V5.0 API DLL not found at $apiDll"
}
Add-Type -Path $apiDll

$mgr = [Siemens.Simatic.Simulation.Runtime.SimulationRuntimeManager]
$cpuType = [Siemens.Simatic.Simulation.Runtime.ECPUType]::CPU1500_Unspecified
$tcpIp = [Siemens.Simatic.Simulation.Runtime.ECommunicationInterface]::TCPIP

function Clean-SiemensCrashDumps {
    $persistRoots = @(
        (Join-Path ([Environment]::GetFolderPath('MyDocuments')) 'Siemens\Simatic\Simulation\Runtime\Persistence'),
        (Join-Path $env:USERPROFILE 'Documents\Siemens\Simatic\Simulation\Runtime\Persistence')
    ) | Select-Object -Unique
    foreach ($root in $persistRoots) {
        if (Test-Path $root) {
            $dmps = Get-ChildItem $root -Recurse -Filter '*.dmp' -Force -ErrorAction SilentlyContinue
            if ($dmps) {
                $mb = [math]::Round((($dmps | Measure-Object Length -Sum).Sum / 1MB), 1)
                $dmps | Remove-Item -Force -ErrorAction SilentlyContinue
                Write-Host "[DISK-GUARD] Cleaned $mb MB of Siemens *.dmp crash dumps." -ForegroundColor DarkCyan
            }
        }
    }
    $freeGb = [math]::Round((Get-PSDrive C).Free / 1GB, 2)
    Write-Host "[DISK-GUARD] Drive C: Free = $freeGb GB" -ForegroundColor $(if ($freeGb -lt 0.5) { 'Red' } else { 'Green' })
}

function Ensure-ScadaAdapterIp {
    $plcsimNic = Get-NetAdapter -ErrorAction SilentlyContinue | Where-Object { $_.InterfaceDescription -match 'PLCSIM Virtual Ethernet' } | Select-Object -First 1
    if ($plcsimNic) {
        $hasIp = Get-NetIPAddress -InterfaceAlias $plcsimNic.Name -IPAddress '192.168.10.100' -ErrorAction SilentlyContinue
        if (-not $hasIp) {
            New-NetIPAddress -InterfaceAlias $plcsimNic.Name -IPAddress '192.168.10.100' -PrefixLength 24 -ErrorAction SilentlyContinue | Out-Null
            Write-Host "[NET] Added 192.168.10.100/24 on $($plcsimNic.Name)" -ForegroundColor Cyan
        }
    }
}

function Get-OrRegisterInstance {
    $existing = $mgr::RegisteredInstanceInfo | Where-Object { $_.Name -eq $InstanceName }
    if ($existing) {
        return $mgr::CreateInterface($InstanceName)
    }
    Write-Host "[PLCSIM] Registering new PLCSIM Advanced instance: $InstanceName (TCPIP @ $PlcIp)..." -ForegroundColor Cyan
    $inst = $mgr::RegisterInstance($cpuType, $InstanceName)
    $inst.CommunicationInterface = $tcpIp
    return $inst
}

function Ensure-PlcIp($inst) {
    $ips = @($inst.ControllerIPSuite4 | ForEach-Object { $_.IPAddress.IPString })
    if ($ips.Count -gt 0 -and $ips[0] -eq $PlcIp) { return }
    $wasRun = ($inst.OperatingState -eq 'Run')
    if ($wasRun) { $inst.Stop(10000) }
    $suite = New-Object Siemens.Simatic.Simulation.Runtime.SIPSuite4($PlcIp, '255.255.255.0', '192.168.10.1')
    $inst.SetIPSuite(0, $suite, $true)
    Write-Host "[PLCSIM] Configured $InstanceName IP -> $PlcIp/24 (remanent=true)" -ForegroundColor Green
    if ($wasRun) { $inst.Run(10000) }
}

function Show-Status {
    Write-Host "=== S7-PLCSIM Advanced V5.0 Instances ===" -ForegroundColor Cyan
    $infos = $mgr::RegisteredInstanceInfo
    if (-not $infos -or $infos.Count -eq 0) {
        Write-Host "  (No registered instances)" -ForegroundColor DarkGray
        return
    }
    foreach ($info in $infos) {
        $inst = $mgr::CreateInterface($info.Name)
        $ips = ($inst.ControllerIPSuite4 | ForEach-Object { "$($_.IPAddress.IPString)/$($_.SubnetMask.IPString)" }) -join ' | '
        Write-Host ("  {0,-12} | State: {1,-8} | Comm: {2,-7} | IPs: {3}" -f $info.Name, $inst.OperatingState, $inst.CommunicationInterface, $ips)
    }
}

switch ($Action) {
    'status' {
        Show-Status
    }

    'prep-download' {
        Clean-SiemensCrashDumps
        Ensure-ScadaAdapterIp
        $inst = Get-OrRegisterInstance
        $inst.CommunicationInterface = $tcpIp
        if ($inst.OperatingState -eq 'Off') {
            Write-Host "[PLCSIM] Powering on $InstanceName..." -ForegroundColor Cyan
            $null = $inst.PowerOn(30000)
        }
        Ensure-PlcIp $inst
        try { & arp -d $PlcIp 2>$null | Out-Null } catch {}
        Write-Host "[PLCSIM] READY FOR TIA PORTAL V18 DOWNLOAD: $InstanceName @ $PlcIp (OPC UA :4840)" -ForegroundColor Green
        Show-Status
    }

    'start' {
        Clean-SiemensCrashDumps
        Ensure-ScadaAdapterIp
        $inst = Get-OrRegisterInstance
        $inst.CommunicationInterface = $tcpIp
        if ($inst.OperatingState -eq 'Off') {
            Write-Host "[PLCSIM] Powering on $InstanceName..." -ForegroundColor Cyan
            $null = $inst.PowerOn(30000)
        }
        Ensure-PlcIp $inst
        if ($inst.OperatingState -ne 'Run') {
            Write-Host "[PLCSIM] Switching $InstanceName to RUN..." -ForegroundColor Cyan
            try { $inst.Run(15000) } catch { Write-Host "[WARN] Run() waiting for initial TIA Download: $($_.Exception.Message)" -ForegroundColor Yellow }
        }
        Show-Status
    }

    'stop' {
        $existing = $mgr::RegisteredInstanceInfo | Where-Object { $_.Name -eq $InstanceName }
        if ($existing) {
            $inst = $mgr::CreateInterface($InstanceName)
            if ($inst.OperatingState -ne 'Off') { $inst.PowerOff() }
        }
        Show-Status
    }

    'write-bool' {
        if (-not $IoTag) { throw "Specify -IoTag" }
        $inst = $mgr::CreateInterface($InstanceName)
        $inst.UpdateTagList([Siemens.Simatic.Simulation.Runtime.ETagListDetails]::IOM)
        $bVal = ($IoVal -eq '1' -or $IoVal -eq 'true')
        $inst.WriteBool($IoTag, $bVal)
        Write-Host "[HIL] $InstanceName.$IoTag = $bVal"
    }
}
