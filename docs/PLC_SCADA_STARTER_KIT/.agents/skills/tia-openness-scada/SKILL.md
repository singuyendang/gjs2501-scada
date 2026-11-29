---
name: tia-openness-scada
description: Verified Siemens TIA Portal V18 Openness (S7-1200/S7-1500), OPC UA certificate automation, P&ID PDF visual auditing, and COHR2401-grade Web SCADA 2D/3D/SOP engineering rules.
---

# TIA Portal V18 Openness & Web SCADA Engineering Playbook

## 1. TIA Portal V18 Openness Gotchas (S7-1200 FW4.6 & S7-1500 FW3.0)
1. **S7-1200 OPC UA Server Certificate Error (`No server certificates are assigned to the OPC UA server`)**:
   - Even with `OpcUaSecurityPolicies = 1` (`No security`), S7-1200 FW4.6 requires a server certificate assigned to `OpcUaServerCertificate` on the `[Pos 254] OPC UA` sub-item!
   - Fix programmatically in Openness C#:
     ```csharp
     var certMgr = cpuItem.GetService<LocalCertificateManager>();
     var store = certMgr.LocalCertificateStore;
     var tpl = store.GetCertificateTemplate(CertificateUsage.OpcUaServer);
     var cert = store.Certificates.Create(tpl);
     opcUaSub.SetAttribute("OpcUaServerCertificate", cert);
     ```
2. **S7-1200 `PID_Compact` Version**:
   - S7-1500 uses `PID_Compact` V2.4, whereas S7-1200 FW4.6 uses **`V2.3`**. Create TOs via `plc.TechnologicalObjectGroup.TechnologicalObjects.Create(name, "PID_Compact", new Version(2, 3))` and patch `Part Name="PID_Compact" Version="2.3"` in `PID.xml`.
3. **S7-1200 Cyclic Interrupt Limit**:
   - S7-1200 supports 4 Cyclic Interrupt OBs (`OB30..OB33`). Put extra OBs (`CVAL [OB124]`, `Miscellaneous [OB123]`) as `SecondaryType="ProgramCycle"`.
4. **S7-1200 XML Compatibility**:
   - Strip `<DBAccessibleFromWebserver>` when porting GlobalDB XML from S7-1500 to S7-1200.
   - Leave `InOut` pins like `MaxReal`/`MinReal` on `FB_VFDv01` as `<OpenCon>` in `MOTORS.xml` and initialize them (`50.0`) inside `Initilize [OB100]`.
   - Always XML-escape `<`, `>`, `&` inside `<Text>` comments/titles.
5. **Preserve User GUI Edits**:
   - Always support an attach + surgical `--fix-opcua` mode in `BuildTia.cs` (`TiaPortal.GetProcesses()`) so you never wipe manual user hardware settings (Protection, Runtime License, System/Clock Memory).
6. **S7-1200 BOQ vs S7-PLCSIM Advanced V5.0 Dual-Station Pattern**:
   - **Verified Fact:** S7-PLCSIM Advanced V5.0 ONLY supports **S7-1500 / ET 200SP** (`ECPUType`), NOT S7-1200 (`CPU 1217C`).
   - When the real BOQ uses S7-1200, keep the physical S7-1200 station intact (0 HW/SW errors) AND add a twin **`<PROJECT>_SIM_Station` (`CPU 1517-3 PN/DP V2.9`)** with identical IP, OPC UA Standard Server Interface, `OpcUaPurchasedLicense.SimaticOpcUaS71500Large`, tag tables, and COHR2401 blocks so S7-PLCSIM Advanced V5.0 runs native TCP/IP OPC UA (`:4840`) + HIL `%I` bridge live!

## 2. One-Click `.bat` Stack Launcher (PLCSIM Advanced + OPC UA Gateway + PostgreSQL/TimescaleDB)
- Always create a project-level `START_<PROJECT>_STACK.bat` + `PREP_TIA_DOWNLOAD.bat` + `server/tools/plcsim_manager.ps1`:
  1. `net start postgresql-x64-17` (dedicated DB `<project>_scada` with TimescaleDB hypertable `telemetry_samples` + continuous aggregates `telemetry_1m`/`telemetry_1h` + `plc_tag_map` + `alarm_events` + `audit_logs`).
  2. `plcsim_manager.ps1 start` (registers/powers on PLCSIM Advanced TCPIP instance, assigns `192.168.10.x/24`, ensures host `Siemens PLCSIM Virtual Ethernet Adapter` has `192.168.10.100/24`, cleans Siemens `*.dmp` crash dumps).
  3. Starts Node.js OPC UA + TimescaleDB Gateway (`server/index.mjs`) with `/api/health`, `/api/snapshot`, `/api/history`, `/api/command`, `/api/hil`, and `/ws`.
  4. Starts Vite Web SCADA UI (`--host 0.0.0.0`) so both PC and phones on LAN can connect live.

## 3. Reading Engineering P&ID PDFs Accurately on Windows 11
- Full-sheet A1/A3 P&IDs have tiny tag bubbles (`XV-10601`, `TT-10602`, `DPT-10601`).
- Render a 4400px-wide PNG via built-in WinRT `Windows.Data.Pdf.PdfDocument` + `System.Drawing.Bitmap.Clone(...)` crops into `scratch/`, then inspect the cropped PNGs directly with `read_file` before writing PLC or 2D/3D code!

## 4. Web SCADA 2D/3D, COHR2401 Valves, Mobile Landscape & OTS Checklist
- **COHR2401 3D Valves**: Use Johnson Controls VPMA Linear Control Valve (Cyan flanged globe body + twin chrome yoke + bellows + Grey/Blue actuator + LED ring) for `TCV/PCV` and Johnson Controls Brass Ball Valve (Hex brass body + Grey box + Blue cap + lever + LED ring) for `XV` valves.
- **Mobile Portrait + Landscape (`useViewportMode`)**: Use `h-[100dvh]`, reactive `resize + orientationchange` hook (`isLandscapePhone`: `height <= 540 && width < 1024`), single-row scrollable TopBar, slim `68px` left nav rail in landscape (bottom bar in portrait), right-docked scrollable faceplate in landscape, and `ResizeObserver` on Three.js canvas!
- Verify every OTS Timed Challenge with automated 2-way tests (`no-fix => FAIL`, `applyReferenceFix => PASS`) in `node --test tests/simulation.test.ts`.
- Run `npm test`, `npm run lint` (`tsc --noEmit`), and `npm run build` before every GitHub push & Vercel deployment.


## 7. S7-1200 Virtual PLC Testing (S7-PLCSIM V18 + NetToPLCSim + TimescaleDB + `.bat`)
- **Single-Station S7-1200 Rule**: `S7-PLCSIM Advanced V5.0` does NOT support S7-1200 CPUs. Keep the project single-station (`CPU 1217C DC/DC/DC`) and simulate with **S7-PLCSIM V18 + NetToPLCSim** (ISO-on-TCP RFC1006 port `102`, Rack `0`, Slot `1`).
- **3 Mandatory TIA Settings for NetToPLCSim (`nodes7`)**:
  1. `Project.IsSimulationDuringBlockCompilationEnabled = true`.
  2. `PlcAccessLevelProvider.PlcProtectionAccessLevel = FullAccess` + GUI checkbox **`Permit access with PUT/GET communication from remote partner`**.
  3. Set `MemoryLayout = Standard` (Non-Optimized block access) on Global DBs and FBs; export XML with `ExportOptions.WithDefaults | ExportOptions.WithReadOnly` to read exact bit/byte offsets for `nodes7`.
- **Dual-Protocol Gateway (`PLC_PROTOCOL=s7` / `opcua`) + TimescaleDB**: Default to `PLC_PROTOCOL=s7` (`127.0.0.1:102` via NetToPLCSim) for S7-PLCSIM testing; switch to `PLC_PROTOCOL=opcua` (`opc.tcp://192.168.10.21:4840`) on physical CPU 1217C hardware. Always link PostgreSQL 17 + TimescaleDB (`telemetry_samples`, `plc_tag_map`, `audit_logs`) and provide 1-click `.bat` stack launchers (`PREP_TIA_DOWNLOAD.bat`, `START_GJS2501_STACK.bat`).
- **COHR2401 2D/3D Valve & Mobile Landscape Standard**: Use COHR2401 Johnson Controls VPMA (`TCV`) and Brass Ball (`XV`) 3D models, COHR2401 flanged+actuator+footer 2D valve icons (`WinccValveSymbol` & `FloorValveIconTile`), `useViewportMode` (`resize` + `orientationchange`), `h-[100dvh]`, slim left nav rail on landscape mobile, and `ResizeObserver` on 3D Canvas.
