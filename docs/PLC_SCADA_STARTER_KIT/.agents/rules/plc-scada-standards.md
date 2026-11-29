# PLC + Web SCADA Engineering Rules (COHR2401 / GJS2501 Standard)

When working inside this project workspace, ALWAYS follow these verified rules without exception:

## 1. Mandatory P&ID & IO List Audit First (NEVER Guess Piping or Tags)
- Before writing a single line of PLC logic or SCADA UI, **read EVERY P&ID PDF** in `docs/` visually (render 4000px+ crops via WinRT `Windows.Data.Pdf` if labels are small) and parse ALL sheets of the BOQ & IO List Excel files.
- Verify EVERY equipment inlet/outlet port (e.g., PHE 4-port side/top/bottom assignment, Filter upper-in/lower-out, Pump suction/discharge direction, Valve interlock IDs, and exact transmitter control loops like `TT-xxxx -> TCV-xxxx`, `DPT-xxxx -> Pump VFD`, `PIT-xxxx -> Makeup/Drain`).
- NEVER invent tag names, IO addresses, flow directions, or valve roles that contradict the P&ID PDF or IO List.

## 2. Siemens TIA Portal V18 PLC Architecture (COHR2401 Standard)
- Organize `Program blocks` strictly into COHR2401 folders:
  - `1_OB Call`: `Main [OB1]`, `PID [OB30]`, `SENSORS [OB31]`, `MOTORS [OB32]`, `XVAL [OB33]`, `CVAL [OB124 or OB34]`, `Initilize [OB100]`, `Miscellaneous [OB123]` (all LAD/FBD, no flat SCL dump).
  - `2_Sequence`: `FC_PCW`, `FC_EXH`, etc. (LAD).
  - `FB_Equipment`: Standard reusable FBs (`FB_VFDv01`, `FB_CVALv01`, `FB_XVALv01`, `FB_ANALOGv01`).
  - `DB_Global`: `AnalogDB`, `ControlDB`, `MachineDB`, `SetPoint`, `Diagnostic`.
  - `DB_Equipment`: One Instance DB per physical device/sensor.
  - `Technology objects`: Native `PID_Compact` TOs (`V2.3` on S7-1200 FW4.6, `V2.4` on S7-1500 FW3.0).
- **OPC UA Server Configuration**:
  - Enable `OpcUaServer = true`, `OpcUaStandardServerInterface = true`, `OpcUaGuestAuthentication = true`, `OpcUaPort = 4840`, `OpcUaSecurityPolicies = 1` (No security).
  - **S7-1200 V4.6 Certificate Requirement**: Automatically create & assign a self-signed OPC UA server certificate via `LocalCertificateManager.LocalCertificateStore.GetCertificateTemplate(CertificateUsage.OpcUaServer)` so Hardware Compile achieves **0 Errors**!
  - NEVER drag DBs into a custom OPC UA Server Interface in TIA V18 GUI (causes Access Violation crash). Always use Standard SIMATIC Server Interface.
- **Definition of Done for PLC**: Both **Hardware Compile = 0 Errors** and **Software Compile = 0 Errors** verified via Openness before handoff.

## 3. Web SCADA Visual, Functional & 3D/SOP Standards (COHR2401 WinCC DNA)
- **Visual Style**: Authentic WinCC metallic gray `#bcc2cb` P&ID canvas, `#9aa2ae` metallic sidebar, `#0b1320` dark header/drawer, `WinccPipeNetwork` (Bright Cyan `#00cfe8` supply / Dark Teal `#009999` return / Red `#dc2626` exhaust), WinCC light-gray draggable faceplates (`Fpl_VFD`, `Fpl_CVAL`, `Fpl_XVAL`, `Fpl_PID`, `Fpl_Sensor`), 4-state WinCC Alarm table (`CAME_IN`, `CAME_IN_ACK`, `WENT_OUT`, `WENT_OUT_ACK`), and `Local` red overlay blocking clicks when `remote === false`.
- **Responsive PC + Mobile**: Full desktop sidebar (`md:`) + touch-friendly bottom nav bar (`< md`) + horizontally scrollable SVG P&IDs + stacked 3D/SOP studio on mobile.
- **3D Digital Twin & OTS Studio (`3D & SOP`)**:
  - Build Three.js 3D equipment with accurate port-to-port 90° orthogonal piping and animated directional flow beads matching the exact P&ID.
  - Include the **3-tab right studio panel**: `Explore` (live telemetry), `SOP` (live auto-checking step-by-step procedures), and `Challenges` (4-minute timed OTS fault scenarios with 3 live tag pass/fail criteria).
- **Automated 2-Way Verification**: `tests/simulation.test.ts` MUST verify IO counts, PID stability, 4-state alarms, SOP healthy checks, AND 2-way challenge tests (`no-fix => FAIL`, `reference-fix => PASS`).

## 4. Environment & Delivery Rules
- PowerShell 5.1: NEVER use `&&`; use `;` and check `$LASTEXITCODE`.
- Always push clean commits to GitHub and deploy to Vercel via `gitSource` so all static assets in `public/` are bundled cleanly.
- Communicate concisely in Vietnamese with clickable `file:///` links.
