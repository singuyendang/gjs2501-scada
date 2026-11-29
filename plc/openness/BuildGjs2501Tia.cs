using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Reflection;
using Siemens.Engineering;
using Siemens.Engineering.Compiler;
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
