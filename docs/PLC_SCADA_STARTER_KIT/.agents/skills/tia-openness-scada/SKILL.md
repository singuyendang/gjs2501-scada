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

## 2. Reading Engineering P&ID PDFs Accurately on Windows 11
- Full-sheet A1/A3 P&IDs have tiny tag bubbles (`XV-10601`, `TT-10602`, `DPT-10601`).
- Render a 4400px-wide PNG via built-in WinRT `Windows.Data.Pdf.PdfDocument` + `System.Drawing.Bitmap.Clone(...)` crops into `scratch/`, then inspect the cropped PNGs directly with `read_file` before writing PLC or 2D/3D code!

## 3. Web SCADA 2D/3D & OTS Quality Checklist
- Verify every PHE port (2D: Upper-Right PCW In, Upper-Left PCW Out, Lower-Right CHWS In, Lower-Left CHWR Out; 3D: Front-face 4 flanged nozzles — Left col CHW, Right col PCW).
- Verify exact flow direction arrows & animated 3D flow beads on every pipe branch.
- Verify every OTS Timed Challenge with automated 2-way tests (`no-fix => FAIL`, `applyReferenceFix => PASS`) in `node --test tests/simulation.test.ts`.
- Run `npm test`, `npm run lint` (`tsc --noEmit`), and `npm run build` before every GitHub push & Vercel deployment.
