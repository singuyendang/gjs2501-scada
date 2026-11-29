using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Reflection;
using Siemens.Engineering;
using Siemens.Engineering.Compiler;
using Siemens.Engineering.Connection;
using Siemens.Engineering.Download;
using Siemens.Engineering.Download.Configurations;
using Siemens.Engineering.HW;
using Siemens.Engineering.HW.Features;
using Siemens.Engineering.Security;
using Siemens.Engineering.SW;
using Siemens.Engineering.SW.Blocks;
using Siemens.Engineering.SW.Tags;
using Siemens.Engineering.SW.TechnologicalObjects;
using Siemens.Engineering.SW.Types;

namespace BuildGjs2501Tia
{
    internal class Program
    {
        private const string PublicApiV18 = @"C:\Program Files\Siemens\Automation\Portal V18\PublicAPI\V18";

        [STAThread]
        static int Main(string[] args)
        {
            AppDomain.CurrentDomain.AssemblyResolve += (s, e) =>
            {
                string name = new AssemblyName(e.Name).Name;
                string p = Path.Combine(PublicApiV18, name + ".dll");
                return File.Exists(p) ? Assembly.LoadFrom(p) : null;
            };

            try
            {
                return Build(args);
            }
            catch (Exception ex)
            {
                Console.Error.WriteLine("FATAL: " + ex.GetType().FullName + ": " + ex.Message);
                if (ex.InnerException != null)
                    Console.Error.WriteLine("INNER: " + ex.InnerException.GetType().FullName + ": " + ex.InnerException.Message);
                Console.Error.WriteLine(ex.StackTrace);
                return 1;
            }
        }

        static int Build(string[] args)
        {
            string baseDir = args.Length > 0 ? args[0] : @"C:\Users\dangs\OneDrive\Desktop\COHR2401_MIGRATION_PACK\COHR2401_MIGRATION_PACK\GJS2501\plc";
            string projPath = Path.Combine(baseDir, "GJS2501", "GJS2501.ap18");
            string xmlRoot = Path.Combine(baseDir, "openness", "xml_generated");

            bool createdOwnTia = false;
            TiaPortal tia = null;
            Project project = null;

            try
            {
                // Attach to running TIA GUI if GJS2501.ap18 is open, else open headless
                string normTarget = Path.GetFullPath(projPath).ToLowerInvariant();
                var running = TiaPortal.GetProcesses().FirstOrDefault(p =>
                    p.ProjectPath != null &&
                    Path.GetFullPath(p.ProjectPath.FullName).ToLowerInvariant() == normTarget);

                if (running != null)
                {
                    Console.WriteLine("Attaching to running TIA Portal V18 PID " + running.Id + " (" + running.Mode + ")...");
                    tia = running.Attach();
                    project = tia.Projects[0];
                    Console.WriteLine("Attached to open project: " + project.Path.FullName);
                }
                else
                {
                    Console.WriteLine("Opening project headless: " + projPath);
                    tia = new TiaPortal(TiaPortalMode.WithoutUserInterface);
                    createdOwnTia = true;
                    project = tia.Projects.Open(new FileInfo(projPath));
                }

                // Locate PLC device & CPU item
                Device plcDevice = project.Devices.FirstOrDefault(d => d.Name == "GJS2501_Station") ?? project.Devices[0];
                DeviceItem cpuItem = plcDevice.DeviceItems.First(i => i.GetService<SoftwareContainer>() != null);
                PlcSoftware plc = (PlcSoftware)cpuItem.GetService<SoftwareContainer>().Software;
                Console.WriteLine("Found PLC: " + plcDevice.Name + " / " + cpuItem.Name + " (" + cpuItem.TypeIdentifier + ")");

                bool only1200PutGet = args.Any(a => a.Equals("--only-s71200-putget", StringComparison.OrdinalIgnoreCase));
                if (only1200PutGet)
                {
                    Console.WriteLine("\n=== CONFIGURING SINGLE-STATION CPU 1217C (S7-PLCSIM + NetToPLCSim + OPC UA) ===");
                    // 1. Delete GJS2501_SIM_Station (GJS_PLC_SIM) if present
                    var simStations = project.Devices.Where(d => d.Name.Equals("GJS2501_SIM_Station", StringComparison.OrdinalIgnoreCase)).ToList();
                    foreach (var sd in simStations)
                    {
                        Console.WriteLine("  Deleting temporary station: " + sd.Name);
                        sd.Delete();
                    }
                    Console.WriteLine("  Remaining devices in project: " + string.Join(", ", project.Devices.Select(d => d.Name)));

                    // 2. Enable "Support simulation during block compilation" on Project
                    try { project.SetAttribute("IsSimulationDuringBlockCompilationEnabled", true); Console.WriteLine("  Project.IsSimulationDuringBlockCompilationEnabled = True"); }
                    catch (Exception ex) { Console.WriteLine("  SimFlag note: " + ex.Message); }

                    // 3. Enable FullAccess + PUT/GET on CPU 1217C
                    var alp12 = cpuItem.GetService<PlcAccessLevelProvider>();
                    if (alp12 != null)
                    {
                        alp12.PlcProtectionAccessLevel = PlcProtectionAccessLevel.FullAccess;
                        Console.WriteLine("  CPU 1217C PlcProtectionAccessLevel = FullAccess");
                    }
                    foreach (var ai in cpuItem.GetAttributeInfos())
                    {
                        if (ai.Name.IndexOf("Put", StringComparison.OrdinalIgnoreCase) >= 0 ||
                            ai.Name.IndexOf("Get", StringComparison.OrdinalIgnoreCase) >= 0 ||
                            ai.Name.IndexOf("Permit", StringComparison.OrdinalIgnoreCase) >= 0 ||
                            ai.Name.IndexOf("Protection", StringComparison.OrdinalIgnoreCase) >= 0 ||
                            ai.Name.IndexOf("Access", StringComparison.OrdinalIgnoreCase) >= 0)
                        {
                            object curVal = null;
                            try { curVal = cpuItem.GetAttribute(ai.Name); } catch { }
                            Console.WriteLine("  CPU attr: " + ai.Name + " = " + curVal);
                            if (ai.Name.IndexOf("PutGet", StringComparison.OrdinalIgnoreCase) >= 0)
                            {
                                TrySetAttr(cpuItem, ai.Name, true);
                            }
                        }
                    }
                    // Also check child DeviceItems of CPU for PutGet (e.g., Security/Protection)
                    foreach (var subItem in cpuItem.DeviceItems)
                    {
                        foreach (var ai in subItem.GetAttributeInfos())
                        {
                            if (ai.Name.IndexOf("PutGet", StringComparison.OrdinalIgnoreCase) >= 0)
                            {
                                Console.WriteLine("  SubItem " + subItem.Name + " attr: " + ai.Name + " = " + subItem.GetAttribute(ai.Name));
                                TrySetAttr(subItem, ai.Name, true);
                            }
                        }
                    }

                    // 4. Disable "Optimized block access" (MemoryLayout = Standard) on SCADA FBs & Global DBs for NetToPLCSim S7 GET/PUT
                    Action<PlcBlockUserGroup> setNonOptimized = null;
                    setNonOptimized = (PlcBlockUserGroup grp) =>
                    {
                        foreach (var b in grp.Blocks)
                        {
                            string bName = b.Name;
                            if (b is FB || b is GlobalDB)
                            {
                                try
                                {
                                    var curLay = b.GetAttribute("MemoryLayout");
                                    if (curLay != null && curLay.ToString() != "Standard")
                                    {
                                        b.SetAttribute("MemoryLayout", MemoryLayout.Standard);
                                        Console.WriteLine("  MemoryLayout=Standard -> " + bName + " (" + b.GetType().Name + ")");
                                    }
                                }
                                catch (Exception ex)
                                {
                                    Console.WriteLine("  MemoryLayout skip " + bName + ": " + ex.Message);
                                }
                            }
                        }
                        foreach (var sub in grp.Groups) setNonOptimized(sub);
                    };
                    foreach (var g in plc.BlockGroup.Groups) setNonOptimized(g);
                    foreach (var b in plc.BlockGroup.Blocks)
                    {
                        if (b is FB || b is GlobalDB)
                        {
                            try
                            {
                                var curLay = b.GetAttribute("MemoryLayout");
                                if (curLay != null && curLay.ToString() != "Standard")
                                {
                                    b.SetAttribute("MemoryLayout", MemoryLayout.Standard);
                                    Console.WriteLine("  MemoryLayout=Standard -> " + b.Name);
                                }
                            }
                            catch { }
                        }
                    }

                    // 5. Compile HW + SW and verify 0 errors
                    var cHw12 = cpuItem.GetService<ICompilable>().Compile();
                    Console.WriteLine("  CPU 1217C HW Compile: State=" + cHw12.State + " Errors=" + cHw12.ErrorCount + " Warnings=" + cHw12.WarningCount);
                    foreach (var m in cHw12.Messages) Console.WriteLine("    [HW " + m.State + "] " + m.Description);
                    var cSw12 = plc.GetService<ICompilable>().Compile();
                    Console.WriteLine("  CPU 1217C SW Compile: State=" + cSw12.State + " Errors=" + cSw12.ErrorCount + " Warnings=" + cSw12.WarningCount);
                    foreach (var m in cSw12.Messages) Console.WriteLine("    [SW " + m.State + "] " + m.Description);

                    // 6. Export DB XMLs to dump exact S7 byte offsets for NetToPLCSim (nodes7)
                    string s7DumpDir = Path.Combine(baseDir, "openness", "s7_db_offsets");
                    if (Directory.Exists(s7DumpDir)) Directory.Delete(s7DumpDir, true);
                    Directory.CreateDirectory(s7DumpDir);
                    Action<PlcBlockUserGroup> dumpDbs = null;
                    dumpDbs = (PlcBlockUserGroup grp) =>
                    {
                        foreach (var b in grp.Blocks)
                        {
                            if (b is DataBlock)
                            {
                                var db = (DataBlock)b;
                                object lay = null;
                                try { lay = db.GetAttribute("MemoryLayout"); } catch { }
                                Console.WriteLine("  DB[" + db.Number + "] " + db.Name + " (" + db.GetType().Name + ", Layout=" + lay + ")");
                                try
                                {
                                    string outFile = Path.Combine(s7DumpDir, "DB" + db.Number + "_" + db.Name + ".xml");
                                    db.Export(new FileInfo(outFile), ExportOptions.WithDefaults | ExportOptions.WithReadOnly);
                                }
                                catch (Exception ex) { Console.WriteLine("    Export note: " + ex.Message); }
                            }
                        }
                        foreach (var sub in grp.Groups) dumpDbs(sub);
                    };
                    foreach (var g in plc.BlockGroup.Groups) dumpDbs(g);

                    project.Save();
                    Console.WriteLine("  Saved GJS2501.ap18 cleanly (SINGLE-STATION CPU 1217C).");
                    return (cHw12.ErrorCount > 0 || cSw12.ErrorCount > 0) ? 2 : 0;
                }

                bool downloadSim = args.Any(a => a.Equals("--download-sim", StringComparison.OrdinalIgnoreCase));
                if (downloadSim)
                {
                    Console.WriteLine("\n=== DOWNLOADING GJS_PLC_SIM TO PLCSIM ADVANCED (192.168.10.21) ===");
                    var simDev = project.Devices.First(d => d.Name == "GJS2501_SIM_Station");
                    var simCpu = simDev.DeviceItems.First(i => i.GetService<SoftwareContainer>() != null);
                    var simPlcDl = (PlcSoftware)simCpu.GetService<SoftwareContainer>().Software;

                    // Enable "Support simulation during block compilation" on Project (REQUIRED for PLCSIM Advanced!)
                    try
                    {
                        var curSim = project.GetAttribute("IsSimulationDuringBlockCompilationEnabled");
                        Console.WriteLine("  Project.IsSimulationDuringBlockCompilationEnabled before: " + curSim);
                        if (!Equals(curSim, true))
                        {
                            project.SetAttribute("IsSimulationDuringBlockCompilationEnabled", true);
                            Console.WriteLine("  Enabled Project.IsSimulationDuringBlockCompilationEnabled = true. Recompiling GJS_PLC_SIM...");
                            var cHw = simCpu.GetService<ICompilable>().Compile();
                            var cSw = simPlcDl.GetService<ICompilable>().Compile();
                            Console.WriteLine("  Recompile HW: " + cHw.State + " (" + cHw.ErrorCount + " err) | SW: " + cSw.State + " (" + cSw.ErrorCount + " err)");
                            project.Save();
                        }
                    }
                    catch (Exception simEx)
                    {
                        Console.WriteLine("  Simulation attr note: " + simEx.Message);
                        foreach (var ai in project.GetAttributeInfos())
                            if (ai.Name.IndexOf("Sim", StringComparison.OrdinalIgnoreCase) >= 0)
                                Console.WriteLine("    Project attr: " + ai.Name);
                    }
                    Func<string, System.Security.SecureString> makeSec = (string raw) =>
                    {
                        var ss = new System.Security.SecureString();
                        foreach (char c in raw) ss.AppendChar(c);
                        ss.MakeReadOnly();
                        return ss;
                    };
                    string simSecret = "Gjs2501!Sim";
                    bool resetSecret = args.Any(a => a.Equals("--reset-secret", StringComparison.OrdinalIgnoreCase));
                    var mscDl = simCpu.GetService<PlcMasterSecretConfigurator>();
                    if (mscDl != null && (resetSecret || mscDl.MasterSecretConfiguration.ToString() != "WithPassword"))
                    {
                        Console.WriteLine("  MasterSecretConfiguration before: " + mscDl.MasterSecretConfiguration);
                        try
                        {
                            mscDl.Reset();
                            mscDl.Protect(makeSec(simSecret));
                            Console.WriteLine("  Reset & Protected MasterSecret with lab password (Gjs2501!Sim).");
                        }
                        catch (Exception ex)
                        {
                            Console.WriteLine("  MasterSecret reset/protect note: " + ex.Message);
                        }
                        var compHw = simCpu.GetService<ICompilable>().Compile();
                        Console.WriteLine("  HW Compile: " + compHw.State + " Errors=" + compHw.ErrorCount);
                        if (compHw.ErrorCount > 0)
                        {
                            // Re-create OPC UA Server cert if Reset cleared private key
                            var lcm = simCpu.GetService<LocalCertificateManager>();
                            if (lcm != null)
                            {
                                var st = lcm.LocalCertificateStore;
                                var tpl = st.GetCertificateTemplate(CertificateUsage.OpcUaServer);
                                var cert = st.Certificates.Create(tpl);
                                var opcSub2 = simCpu.DeviceItems.FirstOrDefault(s => s.Name.IndexOf("OPC UA", StringComparison.OrdinalIgnoreCase) >= 0);
                                if (opcSub2 != null) TrySetAttr(opcSub2, "OpcUaServerCertificate", cert);
                                compHw = simCpu.GetService<ICompilable>().Compile();
                                Console.WriteLine("  HW Re-Compile after cert: " + compHw.State + " Errors=" + compHw.ErrorCount);
                            }
                        }
                        project.Save();
                    }
                    var dp = simCpu.GetService<DownloadProvider>();
                    if (dp == null) throw new InvalidOperationException("DownloadProvider not available on GJS_PLC_SIM");

                    var cfg = dp.Configuration;
                    cfg.EnableLegacyCommunication = false;
                    var mode = cfg.Modes.Find("PN/IE");
                    Console.WriteLine("  Available PC Interfaces under PN/IE:");
                    ConfigurationPcInterface chosenPc = null;
                    foreach (var p in mode.PcInterfaces)
                    {
                        Console.WriteLine("    - [" + p.Number + "] " + p.Name);
                        if (p.Name.IndexOf("PLCSIM Virtual", StringComparison.OrdinalIgnoreCase) >= 0)
                            chosenPc = p;
                    }
                    if (chosenPc == null)
                        chosenPc = mode.PcInterfaces.First(p => p.Name.IndexOf("PLCSIM", StringComparison.OrdinalIgnoreCase) >= 0);
                    Console.WriteLine("  Selected PC Interface: " + chosenPc.Name);

                    ConfigurationTargetInterface targetIf = chosenPc.TargetInterfaces[0];
                    Console.WriteLine("  Target Interface: " + targetIf.Name);
                    IConfiguration targetCfg = targetIf;
                    foreach (var sub in chosenPc.Subnets)
                    {
                        Console.WriteLine("    Subnet: " + sub.Name);
                    }
                    var addr = targetIf.Addresses.Create("192.168.10.21");
                    Console.WriteLine("  Target Address: " + addr.Address);

                    DownloadConfigurationDelegate preDl = (DownloadConfiguration dc) =>
                    {
                        Console.WriteLine("  [PreDL] " + dc.GetType().Name + ": " + dc.Message);
                        var sm = dc as StopModules;
                        var osd = dc as OverwriteSystemData;
                        var cbd = dc as ConsistentBlocksDownload;
                        var dtc = dc as DifferentTargetConfiguration;
                        var dpw = dc as DownloadPasswordConfiguration;
                        if (sm != null) sm.CurrentSelection = StopModulesSelections.StopAll;
                        else if (osd != null) osd.CurrentSelection = OverwriteSystemDataSelections.Overwrite;
                        else if (cbd != null) cbd.CurrentSelection = ConsistentBlocksDownloadSelections.ConsistentDownload;
                        else if (dtc != null) dtc.CurrentSelection = DifferentTargetConfigurationSelections.AcceptAll;
                        else if (dpw != null)
                        {
                            Console.WriteLine("    -> Providing lab SecureString to " + dc.GetType().Name);
                            dpw.SetPassword(makeSec(simSecret));
                        }
                        else
                        {
                            // Generic fallback for any enum CurrentSelection (e.g., TlsVerification, CheckBeforeDownload, etc.)
                            var prop = dc.GetType().GetProperty("CurrentSelection");
                            if (prop != null && prop.CanWrite && prop.PropertyType.IsEnum)
                            {
                                var vals = Enum.GetValues(prop.PropertyType);
                                Console.WriteLine("    -> Enum " + prop.PropertyType.Name + " options: " + string.Join(", ", vals.Cast<object>().Select(v => v.ToString())));
                                object chosen = vals.GetValue(0);
                                foreach (var v in vals)
                                {
                                    var s = v.ToString();
                                    if (s.IndexOf("Accept", StringComparison.OrdinalIgnoreCase) >= 0 ||
                                        s.IndexOf("Continue", StringComparison.OrdinalIgnoreCase) >= 0 ||
                                        s.IndexOf("Trust", StringComparison.OrdinalIgnoreCase) >= 0 ||
                                        s.IndexOf("Overwrite", StringComparison.OrdinalIgnoreCase) >= 0 ||
                                        s.IndexOf("Consistent", StringComparison.OrdinalIgnoreCase) >= 0 ||
                                        s.IndexOf("Download", StringComparison.OrdinalIgnoreCase) >= 0 ||
                                        s.IndexOf("StopAll", StringComparison.OrdinalIgnoreCase) >= 0)
                                    {
                                        chosen = v;
                                        break;
                                    }
                                }
                                Console.WriteLine("    -> Auto-selecting " + prop.PropertyType.Name + "." + chosen);
                                prop.SetValue(dc, chosen);
                            }
                        }
                    };
                    DownloadConfigurationDelegate postDl = (DownloadConfiguration dc) =>
                    {
                        Console.WriteLine("  [PostDL] " + dc.GetType().Name + ": " + dc.Message);
                        var st = dc as StartModules;
                        if (st != null) st.CurrentSelection = StartModulesSelections.StartModule;
                    };

                    var res = dp.Download(targetCfg, addr, preDl, postDl, DownloadOptions.Hardware | DownloadOptions.Software);
                    Console.WriteLine("  DOWNLOAD RESULT: State=" + res.State + " Errors=" + res.ErrorCount + " Warnings=" + res.WarningCount);
                    Action<DownloadResultMessageComposition, string> dumpDl = null;
                    dumpDl = (DownloadResultMessageComposition msgs, string indent) =>
                    {
                        if (msgs == null) return;
                        foreach (var m in msgs)
                        {
                            Console.WriteLine(indent + "[" + m.State + "] " + m.Message);
                            if (m.Messages != null && m.Messages.Count > 0) dumpDl(m.Messages, indent + "  ");
                        }
                    };
                    dumpDl(res.Messages, "    ");
                    return res.ErrorCount > 0 ? 2 : 0;
                }

                bool fixSimHw = args.Any(a => a.Equals("--fix-sim-hw", StringComparison.OrdinalIgnoreCase));
                if (fixSimHw)
                {
                    var simDev = project.Devices.First(d => d.Name == "GJS2501_SIM_Station");
                    var simCpu = simDev.DeviceItems.First(i => i.GetService<SoftwareContainer>() != null);
                    var simPlcDl = (PlcSoftware)simCpu.GetService<SoftwareContainer>().Software;

                    // Enable "Support simulation during block compilation" on Project (REQUIRED for PLCSIM Advanced!)
                    try
                    {
                        var curSim = project.GetAttribute("IsSimulationDuringBlockCompilationEnabled");
                        Console.WriteLine("  Project.IsSimulationDuringBlockCompilationEnabled before: " + curSim);
                        if (!Equals(curSim, true))
                        {
                            project.SetAttribute("IsSimulationDuringBlockCompilationEnabled", true);
                            Console.WriteLine("  Enabled Project.IsSimulationDuringBlockCompilationEnabled = true. Recompiling GJS_PLC_SIM...");
                            var cHw = simCpu.GetService<ICompilable>().Compile();
                            var cSw = simPlcDl.GetService<ICompilable>().Compile();
                            Console.WriteLine("  Recompile HW: " + cHw.State + " (" + cHw.ErrorCount + " err) | SW: " + cSw.State + " (" + cSw.ErrorCount + " err)");
                            project.Save();
                        }
                    }
                    catch (Exception simEx)
                    {
                        Console.WriteLine("  Simulation attr note: " + simEx.Message);
                        foreach (var ai in project.GetAttributeInfos())
                            if (ai.Name.IndexOf("Sim", StringComparison.OrdinalIgnoreCase) >= 0)
                                Console.WriteLine("    Project attr: " + ai.Name);
                    }
                    var simPlc = (PlcSoftware)simCpu.GetService<SoftwareContainer>().Software;
                    TrySetAttr(simCpu, "SystemMemoryByte", true);
                    TrySetAttr(simCpu, "ClockMemoryByte", true);
                    TrySetAttr(simCpu, "OpcUaPurchasedLicense", OpcUaPurchasedLicense.SimaticOpcUaS71500Large);

                    // Set PLC Access Level = FullAccess via PlcAccessLevelProvider (eliminates "Password must not be empty"!)
                    var alp = simCpu.GetService<PlcAccessLevelProvider>();
                    if (alp != null)
                    {
                        alp.PlcProtectionAccessLevel = PlcProtectionAccessLevel.FullAccess;
                        Console.WriteLine("  SUCCESS: PlcAccessLevelProvider.PlcProtectionAccessLevel = FullAccess");
                    }

                    // Unprotect confidential PLC data (no password needed on S7-1517 V2.9 with No security OPC UA!)
                    var msc = simCpu.GetService<PlcMasterSecretConfigurator>();
                    if (msc != null)
                    {
                        try { msc.Unprotect(); Console.WriteLine("  PlcMasterSecretConfigurator.Unprotect() OK"); }
                        catch (Exception ex) { Console.WriteLine("  Unprotect note: " + ex.Message); }
                    }

                    var opcSub = simCpu.DeviceItems.FirstOrDefault(s => s.Name.IndexOf("OPC UA", StringComparison.OrdinalIgnoreCase) >= 0);
                    if (opcSub != null)
                    {
                        TrySetAttr(opcSub, "OpcUaServer", true);
                        TrySetAttr(opcSub, "OpcUaStandardServerInterface", true);
                        TrySetAttr(opcSub, "OpcUaGuestAuthentication", true);
                        TrySetAttr(opcSub, "OpcUaSecurityPolicies", (ulong)1);
                        try
                        {
                            var cm = simCpu.GetService<LocalCertificateManager>();
                            if (cm != null)
                            {
                                var st = cm.LocalCertificateStore;
                                var tpl = st.GetCertificateTemplate(CertificateUsage.OpcUaServer);
                                var rsaCert = st.Certificates.Create(tpl);
                                TrySetAttr(opcSub, "OpcUaServerCertificate", rsaCert);
                            }
                        }
                        catch (Exception cex) { Console.WriteLine("  Cert note: " + cex.Message); }
                    }

                    var h1 = simDev.GetService<ICompilable>().Compile();
                    Console.WriteLine(string.Format("SIM_HW_COMPILE: State={0} Errors={1} Warnings={2}", h1.State, h1.ErrorCount, h1.WarningCount));
                    PrintMessages(h1.Messages, "  ");
                    var s1 = simPlc.GetService<ICompilable>().Compile();
                    Console.WriteLine(string.Format("SIM_SW_COMPILE: State={0} Errors={1} Warnings={2}", s1.State, s1.ErrorCount, s1.WarningCount));
                    project.Save();
                    Console.WriteLine("SAVED PROJECT!");
                    return (h1.ErrorCount > 0 || s1.ErrorCount > 0) ? 2 : 0;
                }

                bool addPlcsimTwin = args.Any(a => a.Equals("--add-plcsim-twin", StringComparison.OrdinalIgnoreCase));
                if (addPlcsimTwin)
                {
                    Console.WriteLine("\n=== CREATING S7-1500 PLCSIM ADVANCED TWIN (GJS_PLC_SIM @ 192.168.10.21) ===");
                    var existingSim = project.Devices.FirstOrDefault(d => d.Name == "GJS2501_SIM_Station");
                    if (existingSim != null)
                    {
                        Console.WriteLine("  Removing previous GJS2501_SIM_Station...");
                        existingSim.Delete();
                    }

                    // S7-1517-3 PN/DP V2.9 (native PLCSIM Advanced V5.0 + OPC UA Server, zero V3.0 confidential-password wizard!)
                    Device simDev = null;
                    foreach (var ord in new[] { "OrderNumber:6ES7 517-3AP00-0AB0/V2.9", "OrderNumber:6ES7 511-1AK02-0AB0/V2.9", "OrderNumber:6ES7 517-3AP00-0AB0/V3.0" })
                    {
                        try
                        {
                            simDev = project.Devices.CreateWithItem(ord, "GJS_PLC_SIM", "GJS2501_SIM_Station");
                            Console.WriteLine("  Created SIM CPU with " + ord);
                            break;
                        }
                        catch (Exception ex) { Console.WriteLine("  [Try " + ord + "] " + ex.Message.Split('\n')[0]); }
                    }
                    DeviceItem simCpu = simDev.DeviceItems.First(i => i.GetService<SoftwareContainer>() != null);
                    PlcSoftware simPlc = (PlcSoftware)simCpu.GetService<SoftwareContainer>().Software;
                    Console.WriteLine("  Created: " + simDev.Name + " / " + simCpu.Name);

                    // System/Clock memory, PUT/GET, OPC UA Purchased License & Protection
                    TrySetAttr(simCpu, "SystemMemoryEnable", true);
                    TrySetAttr(simCpu, "SystemMemoryByteAddress", (uint)1);
                    TrySetAttr(simCpu, "ClockMemoryEnable", true);
                    TrySetAttr(simCpu, "ClockMemoryByteAddress", (uint)0);
                    TrySetAttr(simCpu, "PermitAccessWithPutGet", true);
                    TrySetAttr(simCpu, "OpcUaPurchasedLicense", OpcUaPurchasedLicense.SimaticOpcUaS71500Medium);
                    TrySetAttr(simCpu, "OpcUaPurchasedLicense", OpcUaPurchasedLicense.SimaticOpcUaS71500Large);
                    TrySetAttr(simCpu, "ProtectionLevel", 0);
                    foreach (var info in simCpu.GetAttributeInfos())
                    {
                        if (info.Name.IndexOf("Memory", StringComparison.OrdinalIgnoreCase) >= 0 ||
                            info.Name.IndexOf("License", StringComparison.OrdinalIgnoreCase) >= 0 ||
                            info.Name.IndexOf("Protect", StringComparison.OrdinalIgnoreCase) >= 0 ||
                            info.Name.IndexOf("Confidential", StringComparison.OrdinalIgnoreCase) >= 0 ||
                            info.Name.IndexOf("Simul", StringComparison.OrdinalIgnoreCase) >= 0)
                        {
                            Console.WriteLine(string.Format("  [SIMCPU] {0} (RW={1}) = {2}", info.Name, info.AccessMode, SafeGet(simCpu, info.Name)));
                        }
                    }

                    // Configure PROFINET X1 = 192.168.10.21/24 & OPC UA Standard Server Interface
                    foreach (var sub in simCpu.DeviceItems)
                    {
                        if (sub.Name.IndexOf("PROFINET", StringComparison.OrdinalIgnoreCase) >= 0)
                        {
                            var ni = sub.GetService<NetworkInterface>();
                            if (ni != null && ni.Nodes != null && ni.Nodes.Count > 0)
                            {
                                string ip = sub.Name.Contains("_1") ? "192.168.10.21" : "192.168.21.1";
                                TrySetAttr(ni.Nodes[0], "Address", ip);
                                TrySetAttr(ni.Nodes[0], "SubnetMask", "255.255.255.0");
                            }
                        }
                        if (sub.Name.IndexOf("OPC UA", StringComparison.OrdinalIgnoreCase) >= 0)
                        {
                            TrySetAttr(sub, "OpcUaServer", true);
                            TrySetAttr(sub, "OpcUaStandardServerInterface", true);
                            TrySetAttr(sub, "OpcUaGuestAuthentication", true);
                            TrySetAttr(sub, "OpcUaSecurityPolicies", (ulong)1);
                            TrySetAttr(sub, "OpcUaPurchasedLicense", OpcUaPurchasedLicense.SimaticOpcUaS71500Medium);
                            TrySetAttr(sub, "OpcUaPurchasedLicense", OpcUaPurchasedLicense.SimaticOpcUaS71500Large);
                        }
                    }

                    // Copy ALL PLC Tag Tables (Default + GJS2501_IO + Memory + any user tables) from GJS_PLC
                    int copiedTags = 0;
                    foreach (var srcTbl in plc.TagTableGroup.TagTables)
                    {
                        var dstTbl = simPlc.TagTableGroup.TagTables.Find(srcTbl.Name) ?? simPlc.TagTableGroup.TagTables.Create(srcTbl.Name);
                        foreach (var t in srcTbl.Tags)
                        {
                            AddTag(dstTbl, t.Name, t.DataTypeName, t.LogicalAddress, "");
                            copiedTags++;
                        }
                        Console.WriteLine("  Copied TagTable: " + srcTbl.Name + " (" + srcTbl.Tags.Count + " tags)");
                    }
                    Console.WriteLine("  Total Synced PLC Tags: " + copiedTags);

                    // Remove default Main [OB1] before importing COHR2401 folders
                    foreach (var b in simPlc.BlockGroup.Blocks.ToList()) b.Delete();

                    // Import UDTs
                    foreach (var udtFile in new[] { "RunTime.xml", "Sensor.xml", "Control.xml" })
                        simPlc.TypeGroup.Types.Import(new FileInfo(Path.Combine(xmlRoot, "udts", udtFile)), ImportOptions.Override);

                    var sOB = GetOrCreateGroup(simPlc.BlockGroup, "1_OB Call");
                    var sSeq = GetOrCreateGroup(simPlc.BlockGroup, "2_Sequence");
                    var sDbEq = GetOrCreateGroup(simPlc.BlockGroup, "DB_Equipment");
                    var sDbGl = GetOrCreateGroup(simPlc.BlockGroup, "DB_Global");
                    var sFbEq = GetOrCreateGroup(simPlc.BlockGroup, "FB_Equipment");

                    foreach (var f in Directory.GetFiles(Path.Combine(xmlRoot, "FB_Equipment"), "*.xml").OrderBy(x => x))
                        sFbEq.Blocks.Import(new FileInfo(f), ImportOptions.Override);
                    foreach (var f in Directory.GetFiles(Path.Combine(xmlRoot, "DB_Global"), "*.xml").OrderBy(x => x))
                        sDbGl.Blocks.Import(new FileInfo(f), ImportOptions.Override);
                    foreach (var f in Directory.GetFiles(Path.Combine(xmlRoot, "DB_Equipment"), "*.xml").OrderBy(x => x))
                        sDbEq.Blocks.Import(new FileInfo(f), ImportOptions.Override);

                    // Create 3 native S7-1500 PID_Compact TOs
                    Version simPidVer = new Version(2, 4);
                    foreach (var toName in new[] { "B1F_P601_PID", "B1F_TCV10602_PID", "B1F_FA11002A_PID" })
                    {
                        foreach (var v in new[] { new Version(3, 0), new Version(2, 4), new Version(2, 3) })
                        {
                            try
                            {
                                var created = simPlc.TechnologicalObjectGroup.TechnologicalObjects.Create(toName, "PID_Compact", v);
                                simPidVer = v;
                                TrySetAttr(created, "DBAccessibleFromOPCUA", true);
                                Console.WriteLine("  Created S7-1500 TO: " + toName + " (V" + v.Major + "." + v.Minor + ")");
                                break;
                            }
                            catch { }
                        }
                    }

                    // Patch PID.xml to match S7-1500 PID_Compact version
                    string sPidPath = Path.Combine(xmlRoot, "1_OB Call", "PID.xml");
                    string sPidXml = File.ReadAllText(sPidPath);
                    sPidXml = System.Text.RegularExpressions.Regex.Replace(
                        sPidXml,
                        @"Part Name=""PID_Compact"" Version=""[0-9.]+""",
                        "Part Name=\"PID_Compact\" Version=\"" + simPidVer.Major + "." + simPidVer.Minor + "\"");
                    File.WriteAllText(sPidPath, sPidXml);

                    foreach (var f in Directory.GetFiles(Path.Combine(xmlRoot, "2_Sequence"), "*.xml").OrderBy(x => x))
                        sSeq.Blocks.Import(new FileInfo(f), ImportOptions.Override);
                    foreach (var f in Directory.GetFiles(Path.Combine(xmlRoot, "1_OB Call"), "*.xml").OrderBy(x => x))
                        sOB.Blocks.Import(new FileInfo(f), ImportOptions.Override);

                    foreach (var b in sDbGl.Blocks) TrySetAttr(b, "DBAccessibleFromOPCUA", true);
                    foreach (var b in sDbEq.Blocks) TrySetAttr(b, "DBAccessibleFromOPCUA", true);

                    Console.WriteLine("\n=== COMPILING S7-1500 PLCSIM TWIN HARDWARE & SOFTWARE ===");
                    var sHw = simDev.GetService<ICompilable>().Compile();
                    Console.WriteLine(string.Format("SIM_HW_COMPILE: State={0} Errors={1} Warnings={2}", sHw.State, sHw.ErrorCount, sHw.WarningCount));
                    PrintMessages(sHw.Messages, "  ");
                    var sSw = simPlc.GetService<ICompilable>().Compile();
                    Console.WriteLine(string.Format("SIM_SW_COMPILE: State={0} Errors={1} Warnings={2}", sSw.State, sSw.ErrorCount, sSw.WarningCount));
                    PrintMessages(sSw.Messages, "  ");

                    project.Save();
                    Console.WriteLine("\nSAVED PROJECT WITH DUAL STATION (GJS_PLC S7-1217C + GJS_PLC_SIM S7-1517): " + project.Path.FullName);
                    return (sHw.ErrorCount > 0 || sSw.ErrorCount > 0) ? 2 : 0;
                }

                bool fixOpcUaMode = args.Any(a => a.Equals("--fix-opcua", StringComparison.OrdinalIgnoreCase));
                if (fixOpcUaMode)
                {
                    Console.WriteLine("\n=== SURGICAL MODE: FIX OPC UA SECURITY POLICY & SYNC P&ID BLOCKS ===");
                    DeviceItem opcUaSub = cpuItem.DeviceItems.FirstOrDefault(s => s.Name.IndexOf("OPC UA", StringComparison.OrdinalIgnoreCase) >= 0);
                    if (opcUaSub != null)
                    {
                        foreach (var info in opcUaSub.GetAttributeInfos())
                        {
                            if (info.Name.IndexOf("Security", StringComparison.OrdinalIgnoreCase) >= 0 ||
                                info.Name.IndexOf("Cert", StringComparison.OrdinalIgnoreCase) >= 0 ||
                                info.Name.IndexOf("Policy", StringComparison.OrdinalIgnoreCase) >= 0 ||
                                info.Name.IndexOf("OpcUa", StringComparison.OrdinalIgnoreCase) >= 0)
                            {
                                var typesStr = info.SupportedTypes != null ? string.Join(",", info.SupportedTypes.Select(t => t.FullName)) : "";
                                Console.WriteLine(string.Format("  [OPCUA] {0} ({1}, RW={2}) = {3}", info.Name, typesStr, info.AccessMode, SafeGet(opcUaSub, info.Name)));
                            }
                        }

                        // Set OpcUaSecurityPolicies = 1 ("No security" ONLY) so no server certificate is required!
                        var polInfo = opcUaSub.GetAttributeInfos().FirstOrDefault(i => i.Name == "OpcUaSecurityPolicies");
                        if (polInfo != null && polInfo.SupportedTypes != null)
                        {
                            bool setOk = false;
                            foreach (var st in polInfo.SupportedTypes)
                            {
                                try
                                {
                                    object val = st.IsEnum ? Enum.ToObject(st, 1) : Convert.ChangeType(1, st);
                                    opcUaSub.SetAttribute("OpcUaSecurityPolicies", val);
                                    Console.WriteLine("  SUCCESS: Set OpcUaSecurityPolicies = " + val + " (" + st.FullName + ")");
                                    setOk = true;
                                    break;
                                }
                                catch (Exception ex)
                                {
                                    Console.WriteLine("  [Try type " + st.FullName + " failed] " + ex.Message);
                                }
                            }
                            if (!setOk)
                            {
                                // Fallback: try raw enum/int values
                                foreach (object cand in new object[] { (uint)1, (int)1, (ulong)1, (long)1, "None", "NoSecurity" })
                                {
                                    try
                                    {
                                        opcUaSub.SetAttribute("OpcUaSecurityPolicies", cand);
                                        Console.WriteLine("  SUCCESS fallback OpcUaSecurityPolicies = " + cand);
                                        setOk = true;
                                        break;
                                    }
                                    catch { }
                                }
                            }
                            Console.WriteLine("  Verified OpcUaSecurityPolicies = " + SafeGet(opcUaSub, "OpcUaSecurityPolicies"));
                        }

                        // Create & assign self-signed OPC UA Server Certificate via LocalCertificateManager (eliminates HW compile error!)
                        try
                        {
                            var certMgr = cpuItem.GetService<LocalCertificateManager>();
                            if (certMgr != null)
                            {
                                var store = certMgr.LocalCertificateStore;
                                Certificate serverCert = null;
                                foreach (var c in store.Certificates)
                                {
                                    Console.WriteLine("  Found existing cert: " + SafeGet(c, "SubjectCommonName") + " / Usage=" + SafeGet(c, "Usage"));
                                    string u = SafeGet(c, "Usage");
                                    if (u.IndexOf("OpcUaServer", StringComparison.OrdinalIgnoreCase) >= 0)
                                    {
                                        serverCert = c;
                                        break;
                                    }
                                }
                                if (serverCert == null)
                                {
                                    var tpl = store.GetCertificateTemplate(CertificateUsage.OpcUaServer);
                                    Console.WriteLine("  Creating self-signed OPC UA Server Certificate: CN=" + tpl.SubjectCommonName);
                                    serverCert = store.Certificates.Create(tpl);
                                    Console.WriteLine("  Created cert OK!");
                                }
                                opcUaSub.SetAttribute("OpcUaServerCertificate", serverCert);
                                Console.WriteLine("  SUCCESS: Assigned OpcUaServerCertificate = " + SafeGet(opcUaSub, "OpcUaServerCertificate"));
                            }
                            else
                            {
                                Console.WriteLine("  [WARN] cpuItem.GetService<LocalCertificateManager>() returned null");
                            }
                        }
                        catch (Exception certEx)
                        {
                            Console.WriteLine("  [WARN] Certificate creation/assign error: " + certEx.Message);
                        }
                    }

                    // Sync ONLY the updated P&ID-aligned blocks (preserve everything else & user HW edits!)
                    string pidXmlPath = Path.Combine(xmlRoot, "1_OB Call", "PID.xml");
                    if (File.Exists(pidXmlPath))
                    {
                        string pidXml = File.ReadAllText(pidXmlPath);
                        pidXml = System.Text.RegularExpressions.Regex.Replace(
                            pidXml,
                            @"Part Name=""PID_Compact"" Version=""[0-9.]+""",
                            "Part Name=\"PID_Compact\" Version=\"2.3\"");
                        File.WriteAllText(pidXmlPath, pidXml);
                    }
                    var gDbGl = GetOrCreateGroup(plc.BlockGroup, "DB_Global");
                    var gSeq = GetOrCreateGroup(plc.BlockGroup, "2_Sequence");
                    var gOB = GetOrCreateGroup(plc.BlockGroup, "1_OB Call");

                    foreach (var rel in new[] { "DB_Global/AnalogDB.xml", "DB_Global/SetPoint.xml" })
                    {
                        gDbGl.Blocks.Import(new FileInfo(Path.Combine(xmlRoot, rel)), ImportOptions.Override);
                        Console.WriteLine("  Synced: " + rel);
                    }
                    gSeq.Blocks.Import(new FileInfo(Path.Combine(xmlRoot, "2_Sequence/FC_PCW.xml")), ImportOptions.Override);
                    Console.WriteLine("  Synced: 2_Sequence/FC_PCW.xml");
                    foreach (var rel in new[] { "1_OB Call/SENSORS.xml", "1_OB Call/XVAL.xml", "1_OB Call/PID.xml" })
                    {
                        gOB.Blocks.Import(new FileInfo(Path.Combine(xmlRoot, rel)), ImportOptions.Override);
                        Console.WriteLine("  Synced: " + rel);
                    }

                    Console.WriteLine("\n=== COMPILING HARDWARE ===");
                    var hwR = plcDevice.GetService<ICompilable>().Compile();
                    Console.WriteLine(string.Format("HW_COMPILE: State={0} Errors={1} Warnings={2}", hwR.State, hwR.ErrorCount, hwR.WarningCount));
                    PrintMessages(hwR.Messages, "  ");

                    Console.WriteLine("\n=== COMPILING SOFTWARE ===");
                    var swR = plc.GetService<ICompilable>().Compile();
                    Console.WriteLine(string.Format("SW_COMPILE: State={0} Errors={1} Warnings={2}", swR.State, swR.ErrorCount, swR.WarningCount));
                    PrintMessages(swR.Messages, "  ");

                    project.Save();
                    Console.WriteLine("\nSAVED PROJECT: " + project.Path.FullName);
                    return (hwR.ErrorCount > 0 || swR.ErrorCount > 0) ? 2 : 0;
                }

                // ----------------------------------------------------------------
                // 1. Inspect & Configure S7-1217C OPC UA Server, Security & System Memory
                // ----------------------------------------------------------------
                Console.WriteLine("\n=== INSPECTING CPU & OPC UA ATTRIBUTES ===");
                DumpInterestingAttributes(cpuItem, "CPU");
                DeviceItem opcUaItem = null;
                foreach (var sub in cpuItem.DeviceItems)
                {
                    Console.WriteLine(string.Format("  CPU Child [Pos {0}] {1} ({2})", sub.PositionNumber, sub.Name, sub.TypeIdentifier));
                    if (sub.Name.IndexOf("OPC UA", StringComparison.OrdinalIgnoreCase) >= 0)
                    {
                        opcUaItem = sub;
                        DumpInterestingAttributes(sub, "OPC_UA_SUB");
                    }
                    else if (sub.Name.IndexOf("PROFINET", StringComparison.OrdinalIgnoreCase) >= 0)
                    {
                        var ni = sub.GetService<NetworkInterface>();
                        if (ni != null && ni.Nodes != null && ni.Nodes.Count > 0)
                        {
                            TrySetAttr(ni.Nodes[0], "Address", "192.168.10.21");
                            TrySetAttr(ni.Nodes[0], "SubnetMask", "255.255.255.0");
                        }
                    }
                }

                // System & Clock Memory Bytes (MB1 = System, MB0 = Clock)
                TrySetAttr(cpuItem, "SystemMemoryEnable", true);
                TrySetAttr(cpuItem, "SystemMemoryByteAddress", 1);
                TrySetAttr(cpuItem, "ClockMemoryEnable", true);
                TrySetAttr(cpuItem, "ClockMemoryByteAddress", 0);
                TrySetAttr(cpuItem, "PermitAccessWithPutGet", true);

                // Configure OPC UA on CPU and/or OPC UA submodule
                ConfigureOpcUa(cpuItem);
                if (opcUaItem != null)
                {
                    ConfigureOpcUa(opcUaItem);
                    TrySetAttr(opcUaItem, "OpcUaStandardServerInterface", true);
                    TrySetAttr(opcUaItem, "OpcUaGuestAuthentication", true);
                    TrySetAttr(opcUaItem, "OpcUaExportArrayMembers", true);
                }
                Console.WriteLine("\n=== ALL CPU ATTRIBUTES ===");
                DumpAllAttributes(cpuItem, "CPU_FULL");

                // ----------------------------------------------------------------
                // 2. Ensure COHR2401 System/Clock/Memory Tags exist alongside IO tags
                // ----------------------------------------------------------------
                Console.WriteLine("\n=== UPDATING PLC TAG TABLES ===");
                var tblDefault = plc.TagTableGroup.TagTables.Find("Default tag table") ?? plc.TagTableGroup.TagTables.Create("Default tag table");
                AddTag(tblDefault, "Clock_1Hz", "Bool", "%M0.5", "1Hz system clock pulse");
                AddTag(tblDefault, "FirstScan", "Bool", "%M1.0", "PLC first scan bit");
                AddTag(tblDefault, "AlwaysTRUE", "Bool", "%M1.2", "System memory Always 1 (TRUE)");
                AddTag(tblDefault, "AlwaysFALSE", "Bool", "%M1.3", "System memory Always 0 (FALSE)");

                var tblMem = plc.TagTableGroup.TagTables.Find("Memory") ?? plc.TagTableGroup.TagTables.Create("Memory");
                AddTag(tblMem, "B1F_P601_TUNING", "Bool", "%M10.0", "P-601 PID Commissioning Tuning Flag");
                AddTag(tblMem, "B1F_TCV10602_TUNING", "Bool", "%M10.1", "TCV-10602 PID Commissioning Tuning Flag");
                AddTag(tblMem, "B1F_FA11002A_TUNING", "Bool", "%M10.2", "FA-11002A PID Commissioning Tuning Flag");
                AddTag(tblMem, "B1F_P601_STT_PUL", "Bool", "%M10.4", "P-601 FB_VFDv01 StartCMD pulse");
                AddTag(tblMem, "B1F_P601_STP_PUL", "Bool", "%M10.5", "P-601 FB_VFDv01 StopCMD pulse");
                AddTag(tblMem, "B1F_FA11002A_STT_PUL", "Bool", "%M10.6", "FA-11002A FB_VFDv01 StartCMD pulse");
                AddTag(tblMem, "B1F_FA11002A_STP_PUL", "Bool", "%M10.7", "FA-11002A FB_VFDv01 StopCMD pulse");

                // ----------------------------------------------------------------
                // 3. Clean old flat GJS folders & blocks, build exact COHR2401 tree
                // ----------------------------------------------------------------
                Console.WriteLine("\n=== CLEANING OLD FLAT BLOCKS ===");
                foreach (var oldGrpName in new[] { "01_FB_Equipment", "02_DB_Data", "03_Program" })
                {
                    var oldG = plc.BlockGroup.Groups.Find(oldGrpName);
                    if (oldG != null)
                    {
                        Console.WriteLine("  Deleting old group: " + oldGrpName);
                        oldG.Delete();
                    }
                }
                // Delete any root Main/OB/FC/FB/DB blocks outside groups
                foreach (var b in plc.BlockGroup.Blocks.ToList())
                {
                    Console.WriteLine("  Deleting root block: " + b.Name);
                    b.Delete();
                }

                // Delete existing TOs so we import clean PID_Compact V2.4
                foreach (var to in plc.TechnologicalObjectGroup.TechnologicalObjects.ToList())
                {
                    Console.WriteLine("  Deleting existing TO: " + to.Name);
                    to.Delete();
                }

                // ----------------------------------------------------------------
                // 4. Import UDTs (RunTime, Sensor, Control)
                // ----------------------------------------------------------------
                Console.WriteLine("\n=== IMPORTING COHR2401 UDTs ===");
                foreach (var udtFile in new[] { "RunTime.xml", "Sensor.xml", "Control.xml" })
                {
                    string p = Path.Combine(xmlRoot, "udts", udtFile);
                    plc.TypeGroup.Types.Import(new FileInfo(p), ImportOptions.Override);
                    Console.WriteLine("  Imported UDT: " + udtFile);
                }

                // Create exact COHR2401 Program Block folders
                var grpOB = GetOrCreateGroup(plc.BlockGroup, "1_OB Call");
                var grpSeq = GetOrCreateGroup(plc.BlockGroup, "2_Sequence");
                var grpDbEq = GetOrCreateGroup(plc.BlockGroup, "DB_Equipment");
                var grpDbGl = GetOrCreateGroup(plc.BlockGroup, "DB_Global");
                var grpFbEq = GetOrCreateGroup(plc.BlockGroup, "FB_Equipment");

                // ----------------------------------------------------------------
                // 5. Import FB_Equipment (Exact COHR2401 FBs)
                // ----------------------------------------------------------------
                Console.WriteLine("\n=== IMPORTING FB_Equipment ===");
                foreach (var f in Directory.GetFiles(Path.Combine(xmlRoot, "FB_Equipment"), "*.xml").OrderBy(x => x))
                {
                    grpFbEq.Blocks.Import(new FileInfo(f), ImportOptions.Override);
                    Console.WriteLine("  Imported FB: " + Path.GetFileName(f));
                }

                // ----------------------------------------------------------------
                // 6. Import DB_Global
                // ----------------------------------------------------------------
                Console.WriteLine("\n=== IMPORTING DB_Global ===");
                foreach (var f in Directory.GetFiles(Path.Combine(xmlRoot, "DB_Global"), "*.xml").OrderBy(x => x))
                {
                    grpDbGl.Blocks.Import(new FileInfo(f), ImportOptions.Override);
                    Console.WriteLine("  Imported GlobalDB: " + Path.GetFileName(f));
                }

                // ----------------------------------------------------------------
                // 7. Import DB_Equipment (13 Instance DBs)
                // ----------------------------------------------------------------
                Console.WriteLine("\n=== IMPORTING DB_Equipment ===");
                foreach (var f in Directory.GetFiles(Path.Combine(xmlRoot, "DB_Equipment"), "*.xml").OrderBy(x => x))
                {
                    grpDbEq.Blocks.Import(new FileInfo(f), ImportOptions.Override);
                    Console.WriteLine("  Imported InstanceDB: " + Path.GetFileName(f));
                }

                // ----------------------------------------------------------------
                // 8. Create Technology Objects (3 native S7-1200 PID_Compact TOs)
                // ----------------------------------------------------------------
                Console.WriteLine("\n=== CREATING TECHNOLOGY OBJECTS (PID_Compact) ===");
                Version pidVer = null;
                var candidateVers = new[] { new Version(3, 0), new Version(2, 3), new Version(2, 2), new Version(2, 4) };
                foreach (var toName in new[] { "B1F_P601_PID", "B1F_TCV10602_PID", "B1F_FA11002A_PID" })
                {
                    TechnologicalInstanceDB created = null;
                    foreach (var v in candidateVers)
                    {
                        try
                        {
                            created = plc.TechnologicalObjectGroup.TechnologicalObjects.Create(toName, "PID_Compact", v);
                            pidVer = v;
                            Console.WriteLine("  Created TO: " + toName + " (PID_Compact V" + v.Major + "." + v.Minor + ")");
                            TrySetAttr(created, "DBAccessibleFromOPCUA", true);
                            break;
                        }
                        catch (Exception ex)
                        {
                            Console.WriteLine("  [Try V" + v + " failed] " + ex.Message.Split('\n')[0]);
                        }
                    }
                    if (created == null) throw new InvalidOperationException("Could not create PID_Compact TO: " + toName);
                }

                // Patch PID.xml to match exact S7-1200 PID_Compact version
                if (pidVer != null)
                {
                    string pidXmlPath = Path.Combine(xmlRoot, "1_OB Call", "PID.xml");
                    string pidXml = File.ReadAllText(pidXmlPath);
                    string verStr = pidVer.Major + "." + pidVer.Minor;
                    pidXml = System.Text.RegularExpressions.Regex.Replace(
                        pidXml,
                        @"Part Name=""PID_Compact"" Version=""[0-9.]+""",
                        "Part Name=\"PID_Compact\" Version=\"" + verStr + "\"");
                    File.WriteAllText(pidXmlPath, pidXml);
                    Console.WriteLine("  Patched PID.xml -> PID_Compact Version=\"" + verStr + "\"");
                }

                // ----------------------------------------------------------------
                // 9. Import 2_Sequence (FC_PCW, FC_EXH in LAD)
                // ----------------------------------------------------------------
                Console.WriteLine("\n=== IMPORTING 2_Sequence (LAD) ===");
                foreach (var f in Directory.GetFiles(Path.Combine(xmlRoot, "2_Sequence"), "*.xml").OrderBy(x => x))
                {
                    grpSeq.Blocks.Import(new FileInfo(f), ImportOptions.Override);
                    Console.WriteLine("  Imported Sequence FC: " + Path.GetFileName(f));
                }

                // ----------------------------------------------------------------
                // 10. Import 1_OB Call (LAD/FBD OBs)
                // ----------------------------------------------------------------
                Console.WriteLine("\n=== IMPORTING 1_OB Call (LAD/FBD) ===");
                foreach (var f in Directory.GetFiles(Path.Combine(xmlRoot, "1_OB Call"), "*.xml").OrderBy(x => x))
                {
                    grpOB.Blocks.Import(new FileInfo(f), ImportOptions.Override);
                    Console.WriteLine("  Imported OB: " + Path.GetFileName(f));
                }

                // Ensure all DBs are OPC UA accessible
                foreach (var b in grpDbGl.Blocks) TrySetAttr(b, "DBAccessibleFromOPCUA", true);
                foreach (var b in grpDbEq.Blocks) TrySetAttr(b, "DBAccessibleFromOPCUA", true);

                // ----------------------------------------------------------------
                // 11. Compile Hardware & Software
                // ----------------------------------------------------------------
                Console.WriteLine("\n=== COMPILING HARDWARE ===");
                var hwRes = plcDevice.GetService<ICompilable>().Compile();
                Console.WriteLine(string.Format("HW_COMPILE: State={0} Errors={1} Warnings={2}", hwRes.State, hwRes.ErrorCount, hwRes.WarningCount));
                PrintMessages(hwRes.Messages, "  ");

                Console.WriteLine("\n=== COMPILING SOFTWARE ===");
                var swRes = plc.GetService<ICompilable>().Compile();
                Console.WriteLine(string.Format("SW_COMPILE: State={0} Errors={1} Warnings={2}", swRes.State, swRes.ErrorCount, swRes.WarningCount));
                PrintMessages(swRes.Messages, "  ");

                project.Save();
                Console.WriteLine("\nSAVED PROJECT: " + project.Path.FullName);

                return (swRes.ErrorCount > 0) ? 2 : 0;
            }
            finally
            {
                if (createdOwnTia && tia != null)
                {
                    try { if (project != null) project.Close(); } catch { }
                    try { tia.Dispose(); } catch { }
                }
            }
        }

        private static PlcBlockUserGroup GetOrCreateGroup(PlcBlockSystemGroup root, string name)
        {
            return root.Groups.Find(name) ?? root.Groups.Create(name);
        }

        private static void DumpAllAttributes(IEngineeringObject obj, string tag)
        {
            foreach (var info in obj.GetAttributeInfos())
            {
                Console.WriteLine(string.Format("  [{0}] {1} (RW={2}) = {3}", tag, info.Name, info.AccessMode, SafeGet(obj, info.Name)));
            }
        }

        private static void DumpAllMatchingAttributes(IEngineeringObject obj, string tag, string[] keys)
        {
            foreach (var info in obj.GetAttributeInfos())
            {
                if (keys.Any(k => info.Name.IndexOf(k, StringComparison.OrdinalIgnoreCase) >= 0))
                    Console.WriteLine(string.Format("  [{0}] {1} (RW={2}) = {3}", tag, info.Name, info.AccessMode, SafeGet(obj, info.Name)));
            }
        }

        private static void DumpInterestingAttributes(IEngineeringObject obj, string tag)
        {
            try
            {
                var infos = obj.GetAttributeInfos();
                foreach (var info in infos)
                {
                    string n = info.Name;
                    if (n.IndexOf("Opc", StringComparison.OrdinalIgnoreCase) >= 0 ||
                        n.IndexOf("Ua", StringComparison.OrdinalIgnoreCase) >= 0 ||
                        n.IndexOf("License", StringComparison.OrdinalIgnoreCase) >= 0 ||
                        n.IndexOf("Security", StringComparison.OrdinalIgnoreCase) >= 0 ||
                        n.IndexOf("Protect", StringComparison.OrdinalIgnoreCase) >= 0 ||
                        n.IndexOf("Confidential", StringComparison.OrdinalIgnoreCase) >= 0 ||
                        n.IndexOf("Server", StringComparison.OrdinalIgnoreCase) >= 0 ||
                        n.IndexOf("Port", StringComparison.OrdinalIgnoreCase) >= 0)
                    {
                        object val = null;
                        try { val = obj.GetAttribute(n); } catch (Exception ex) { val = "<err:" + ex.Message + ">"; }
                        Console.WriteLine(string.Format("  [{0}] {1} ({2}, RW={3}) = {4}", tag, n, info.SupportedTypes, info.AccessMode, val));
                    }
                }
            }
            catch (Exception ex)
            {
                Console.WriteLine("  [WARN] DumpInterestingAttributes " + tag + ": " + ex.Message);
            }
        }

        private static void ConfigureOpcUa(IEngineeringObject obj)
        {
            var infos = obj.GetAttributeInfos().ToDictionary(i => i.Name, i => i, StringComparer.OrdinalIgnoreCase);

            // Try common TIA V18 S7-1200/S7-1500 OPC UA attribute names
            var boolTrueCandidates = new[]
            {
                "OpcUaServer",
                "OpcUaServerActivated",
                "OpcUaServerEnabled",
                "ServerActivated",
                "OpcUaServerStandardSimaticServerInterfaceEnabled",
                "StandardSimaticServerInterfaceEnabled",
                "OpcUaServerSecurityPolicyNoneEnabled",
                "SecurityPolicyNoneEnabled",
                "OpcUaServerSecurityPolicyBasic256Sha256SignAndEncryptEnabled",
                "OpcUaServerGuestAuthenticationEnabled",
                "GuestAuthenticationEnabled",
            };
            foreach (var k in boolTrueCandidates)
            {
                if (infos.ContainsKey(k)) TrySetAttr(obj, infos[k].Name, true);
            }

            var portCandidates = new[] { "OpcUaPort", "OpcUaServerPort", "Port", "ServerPort" };
            foreach (var k in portCandidates)
            {
                if (infos.ContainsKey(k)) TrySetAttr(obj, infos[k].Name, (uint)4840);
            }

            // Runtime license on S7-1200 OPC UA
            foreach (var kv in infos)
            {
                if (kv.Key.IndexOf("License", StringComparison.OrdinalIgnoreCase) >= 0 && kv.Value.AccessMode.ToString().Contains("Write"))
                {
                    Console.WriteLine("  Found writable license attr: " + kv.Value.Name + " = " + SafeGet(obj, kv.Value.Name));
                }
            }
        }

        private static string SafeGet(IEngineeringObject obj, string name)
        {
            try { var v = obj.GetAttribute(name); return v == null ? "null" : v.ToString(); }
            catch (Exception ex) { return "<" + ex.Message + ">"; }
        }

        private static void TrySetAttr(IEngineeringObject obj, string name, object val)
        {
            try
            {
                obj.SetAttribute(name, val);
                Console.WriteLine("  SetAttr " + name + " = " + val);
            }
            catch (Exception ex)
            {
                Console.WriteLine("  [INFO] SetAttr " + name + " skipped: " + ex.Message);
            }
        }

        private static void AddTag(PlcTagTable tbl, string name, string dataType, string address, string comment)
        {
            var tag = tbl.Tags.Find(name) ?? tbl.Tags.Create(name, dataType, address);
            tag.DataTypeName = dataType;
            tag.LogicalAddress = address;
            try { tag.ExternalAccessible = true; tag.ExternalVisible = true; tag.ExternalWritable = true; } catch { }
            try { foreach (var ci in tag.Comment.Items) ci.Text = comment; } catch { }
        }

        private static void PrintMessages(CompilerResultMessageComposition msgs, string indent)
        {
            if (msgs == null) return;
            foreach (var m in msgs)
            {
                if (m.State == CompilerResultState.Error || m.State == CompilerResultState.Warning || !string.IsNullOrEmpty(m.Description))
                    Console.WriteLine(string.Format("{0}[{1}] {2} | {3}", indent, m.State, m.Path, m.Description));
                if (m.Messages != null && m.Messages.Count > 0)
                    PrintMessages(m.Messages, indent + "  ");
            }
        }
    }
}
