using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Reflection;
using Siemens.Engineering;
using Siemens.Engineering.Compiler;
using Siemens.Engineering.HW;
using Siemens.Engineering.HW.Features;
using Siemens.Engineering.SW;
using Siemens.Engineering.SW.Blocks;
using Siemens.Engineering.SW.ExternalSources;
using Siemens.Engineering.SW.Tags;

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
            string projParent = baseDir;
            string projName = "GJS2501";
            string projDir = Path.Combine(projParent, projName);
            string sclDir = Path.Combine(baseDir, "openness");

            if (Directory.Exists(projDir))
            {
                Console.WriteLine("Cleaning existing project directory: " + projDir);
                Directory.Delete(projDir, true);
            }
            Directory.CreateDirectory(projParent);

            Console.WriteLine("Starting headless TIA Portal V18...");
            using (var tia = new TiaPortal(TiaPortalMode.WithoutUserInterface))
            {
                Console.WriteLine("Creating TIA Portal V18 Project: " + projName);
                Project project = tia.Projects.Create(new DirectoryInfo(projParent), projName);

                // ----------------------------------------------------------------
                // 1. Hardware Configuration (Exact match to BOQ GJS2501-PM-BOQ-046)
                //    - Slot 1: CPU 1217C DC/DC/DC (6ES7 217-1AG40-0XB0)
                //    - Slot 2: SM 1223 DI8/DQ8 x 24VDC (6ES7 223-1BH32-0XB0)
                //    - Slot 3: SM 1231 AI8 x 13-bit (6ES7 231-4HF32-0XB0)
                //    - Slot 4: SM 1232 AQ4 x 14-bit (6ES7 232-4HD32-0XB0)
                // ----------------------------------------------------------------
                Device plcDevice = null;
                string[] cpuVersions = { "V4.6", "V4.5", "V4.4" };
                foreach (var fw in cpuVersions)
                {
                    try
                    {
                        string mlfb = "OrderNumber:6ES7 217-1AG40-0XB0/" + fw;
                        Console.WriteLine("Trying CPU: " + mlfb);
                        plcDevice = project.Devices.CreateWithItem(mlfb, "GJS_PLC", "GJS2501_Station");
                        Console.WriteLine("Created CPU 1217C with FW " + fw);
                        break;
                    }
                    catch (Exception ex)
                    {
                        Console.WriteLine("  FW " + fw + " failed: " + ex.Message);
                    }
                }
                if (plcDevice == null) throw new InvalidOperationException("Failed to create CPU 1217C DC/DC/DC!");

                DeviceItem rack = plcDevice.DeviceItems[0];
                DeviceItem cpuItem = plcDevice.DeviceItems.First(i => i.GetService<SoftwareContainer>() != null);

                // Plug expansion modules into Slots 2, 3, 4 on Rack 0
                var sm1223 = PlugModule(rack, new[] { "OrderNumber:6ES7 223-1BH32-0XB0/V2.2", "OrderNumber:6ES7 223-1BH32-0XB0/V2.1", "OrderNumber:6ES7 223-1BH32-0XB0/V2.0", "OrderNumber:6ES7 223-1BH32-0XB0" }, "SM_1223_DI8_DQ8", 2);
                var sm1231 = PlugModule(rack, new[] { "OrderNumber:6ES7 231-4HF32-0XB0/V2.0", "OrderNumber:6ES7 231-4HF32-0XB0/V2.1", "OrderNumber:6ES7 231-4HF32-0XB0/V2.2", "OrderNumber:6ES7 231-4HF32-0XB0" }, "SM_1231_AI8", 3);
                var sm1232 = PlugModule(rack, new[] { "OrderNumber:6ES7 232-4HD32-0XB0/V2.0", "OrderNumber:6ES7 232-4HD32-0XB0/V2.1", "OrderNumber:6ES7 232-4HD32-0XB0" }, "SM_1232_AQ4", 4);

                // Set exact StartAddresses per GJS2501_AT_IOL_PCW_GEX_0001_RA3_IO list.xlsx Sheet HW
                SetIoAddress(sm1223, AddressIoType.Input, 8);
                SetIoAddress(sm1223, AddressIoType.Output, 8);
                SetIoAddress(sm1231, AddressIoType.Input, 112);
                SetIoAddress(sm1232, AddressIoType.Output, 128);

                // Verify all HW module addresses
                Console.WriteLine("=== HARDWARE IO ADDRESS MAP ===");
                DumpHwAddresses(plcDevice.DeviceItems, "  ");

                // Enable System & Clock Memory Bytes (MB1 = System, MB0 = Clock -> Clock_1Hz = M0.5)
                TrySetAttr(cpuItem, "SystemMemoryEnable", true);
                TrySetAttr(cpuItem, "SystemMemoryByteAddress", 1);
                TrySetAttr(cpuItem, "ClockMemoryEnable", true);
                TrySetAttr(cpuItem, "ClockMemoryByteAddress", 0);

                // Enable OPC UA Server on CPU 1217C (if supported by FW)
                TrySetAttr(cpuItem, "OpcUaServerActivated", true);
                TrySetAttr(cpuItem, "OpcUaServerStandardSimaticServerInterfaceEnabled", true);
                TrySetAttr(cpuItem, "PermitAccessWithPutGet", true);

                // Set PROFINET IP 192.168.10.21 (dedicated GJS2501 SCADA LAN IP)
                foreach (var sub in cpuItem.DeviceItems)
                {
                    var ni = sub.GetService<NetworkInterface>();
                    if (ni != null && ni.Nodes != null && ni.Nodes.Count > 0)
                    {
                        TrySetAttr(ni.Nodes[0], "Address", "192.168.10.21");
                        TrySetAttr(ni.Nodes[0], "SubnetMask", "255.255.255.0");
                        Console.WriteLine("Configured PROFINET IP on " + sub.Name + ": 192.168.10.21/24");
                        break;
                    }
                }

                // ----------------------------------------------------------------
                // 2. PLC Tag Tables (Exact match to GJS2501_AT_IOL_PCW_GEX_0001_RA3)
                // ----------------------------------------------------------------
                PlcSoftware plc = (PlcSoftware)cpuItem.GetService<SoftwareContainer>().Software;
                var tblDI = plc.TagTableGroup.TagTables.Create("GJS_DI");
                var tblDO = plc.TagTableGroup.TagTables.Create("GJS_DO");
                var tblAI = plc.TagTableGroup.TagTables.Create("GJS_AI");
                var tblAO = plc.TagTableGroup.TagTables.Create("GJS_AO");
                var tblMem = plc.TagTableGroup.TagTables.Find("Default tag table") ?? plc.TagTableGroup.TagTables.Create("GJS_Memory");

                // Clock / System bits
                AddTag(tblMem, "Clock_1Hz", "Bool", "%M0.5", "1Hz system clock pulse");
                AddTag(tblMem, "FirstScan", "Bool", "%M1.0", "PLC first scan bit");

                // DI (Slot 1 CPU onboard %I0.0..%I1.5 + Slot 2 SM1223 %I8.0..%I8.7)
                AddTag(tblDI, "B1F_XV10601_OPN", "Bool", "%I0.0", "PCW XV-10601 Opened");
                AddTag(tblDI, "B1F_XV10601_CLS", "Bool", "%I0.1", "PCW XV-10601 Closed");
                AddTag(tblDI, "B1F_XV10602_OPN", "Bool", "%I0.2", "PCW XV-10602 Opened");
                AddTag(tblDI, "B1F_XV10602_CLS", "Bool", "%I0.3", "PCW XV-10602 Closed");
                AddTag(tblDI, "B1F_XV10603_OPN", "Bool", "%I0.4", "PCW XV-10603 Opened");
                AddTag(tblDI, "B1F_XV10603_CLS", "Bool", "%I0.5", "PCW XV-10603 Closed");
                AddTag(tblDI, "B1F_XV10604_OPN", "Bool", "%I0.6", "PCW XV-10604 Opened");
                AddTag(tblDI, "B1F_XV10604_CLS", "Bool", "%I0.7", "PCW XV-10604 Closed");
                AddTag(tblDI, "B1F_P601_FLT", "Bool", "%I1.0", "PCW Pump P-601 VFD Fault");
                AddTag(tblDI, "B1F_P601_RUN", "Bool", "%I1.1", "PCW Pump P-601 Running FB");
                AddTag(tblDI, "Spare_I1_2", "Bool", "%I1.2", "Spare DI");
                AddTag(tblDI, "Spare_I1_3", "Bool", "%I1.3", "Spare DI");
                AddTag(tblDI, "Spare_I1_4", "Bool", "%I1.4", "Spare DI");
                AddTag(tblDI, "Spare_I1_5", "Bool", "%I1.5", "Spare DI");
                AddTag(tblDI, "B1F_P601_REM", "Bool", "%I8.0", "PCW Pump P-601 Remote/Local");
                AddTag(tblDI, "B1F_FA11002A_FLT", "Bool", "%I8.1", "GEX Fan FA-11002A VFD Fault");
                AddTag(tblDI, "B1F_FA11002A_RUN", "Bool", "%I8.2", "GEX Fan FA-11002A Running FB");
                AddTag(tblDI, "B1F_FA11002A_REM", "Bool", "%I8.3", "GEX Fan FA-11002A Remote/Local");

                // DO (Slot 1 CPU onboard %Q0.0..%Q1.1 + Slot 2 SM1223 %Q8.0..%Q8.7)
                AddTag(tblDO, "B1F_XV10601_OCMD", "Bool", "%Q0.4", "PCW XV-10601 Open CMD");
                AddTag(tblDO, "B1F_XV10601_CCMD", "Bool", "%Q0.5", "PCW XV-10601 Close CMD");
                AddTag(tblDO, "B1F_XV10602_OCMD", "Bool", "%Q0.6", "PCW XV-10602 Open CMD");
                AddTag(tblDO, "B1F_XV10602_CCMD", "Bool", "%Q0.7", "PCW XV-10602 Close CMD");
                AddTag(tblDO, "B1F_XV10603_OCMD", "Bool", "%Q1.0", "PCW XV-10603 Open CMD");
                AddTag(tblDO, "B1F_XV10603_CCMD", "Bool", "%Q1.1", "PCW XV-10603 Close CMD");
                AddTag(tblDO, "B1F_XV10604_OCMD", "Bool", "%Q8.0", "PCW XV-10604 Open CMD");
                AddTag(tblDO, "B1F_XV10604_CCMD", "Bool", "%Q8.1", "PCW XV-10604 Close CMD");
                AddTag(tblDO, "B1F_P601_STT_STP", "Bool", "%Q8.2", "PCW Pump P-601 Start/Stop");
                AddTag(tblDO, "B1F_FA11002A_STT_STP", "Bool", "%Q8.3", "GEX Fan FA-11002A Start/Stop");

                // AI (Slot 1 CPU onboard %IW64..%IW66 + Slot 3 SM1231 %IW112..%IW126)
                AddTag(tblAI, "B1F_P601_Freq_FB", "Int", "%IW64", "PCW Pump P-601 VFD Freq FB");
                AddTag(tblAI, "B1F_FA11002A_Freq_FB", "Int", "%IW66", "GEX Fan FA-11002A VFD Freq FB");
                AddTag(tblAI, "B1F_FIT10601_PV", "Int", "%IW112", "PCW Supply Flow Meter FIT-10601");
                AddTag(tblAI, "B1F_TT10601_PV", "Int", "%IW114", "PCW Supply Temp TT-10601");
                AddTag(tblAI, "B1F_PIT10601_PV", "Int", "%IW116", "PCW Supply Pressure PIT-10601");
                AddTag(tblAI, "B1F_TCV10602_PV", "Int", "%IW118", "PCW Valve TCV-10602 Position FB");
                AddTag(tblAI, "B1F_TT10602_PV", "Int", "%IW120", "PCW Return Temp TT-10602");
                AddTag(tblAI, "B1F_DPT10601_PV", "Int", "%IW122", "PCW Differential Pressure DPT-10601");
                AddTag(tblAI, "B1F_PIT11003_PV", "Int", "%IW124", "GEX Duct Static Pressure PIT-11003");
                AddTag(tblAI, "Spare_IW126", "Int", "%IW126", "Spare AI Channel 7");

                // AO (Slot 1 CPU onboard %QW64..%QW66 + Slot 4 SM1232 %QW128..%QW134)
                AddTag(tblAO, "B1F_P601_Freq_SP", "Int", "%QW64", "PCW Pump P-601 VFD Freq SP");
                AddTag(tblAO, "B1F_FA11002A_Freq_SP", "Int", "%QW66", "GEX Fan FA-11002A VFD Freq SP");
                AddTag(tblAO, "B1F_TCV10602_CV", "Int", "%QW128", "PCW Valve TCV-10602 Control Output");
                AddTag(tblAO, "Spare_QW130", "Int", "%QW130", "Spare AO Channel 1");
                AddTag(tblAO, "Spare_QW132", "Int", "%QW132", "Spare AO Channel 2");
                AddTag(tblAO, "Spare_QW134", "Int", "%QW134", "Spare AO Channel 3");

                // ----------------------------------------------------------------
                // 3. Generate Program Blocks from SCL External Sources
                // ----------------------------------------------------------------
                // Remove default empty LAD Main [OB1] so SCL Main [OB1] takes its place cleanly
                var defaultMain = plc.BlockGroup.Blocks.Find("Main");
                if (defaultMain != null) defaultMain.Delete();

                var grpFB = plc.BlockGroup.Groups.Create("01_FB_Equipment");
                var grpDB = plc.BlockGroup.Groups.Create("02_DB_Data");
                var grpFC = plc.BlockGroup.Groups.Create("03_Program");

                GenerateScl(plc, "01_FBs.scl", Path.Combine(sclDir, "01_FBs.scl"), grpFB);
                GenerateScl(plc, "02_DBs.scl", Path.Combine(sclDir, "02_DBs.scl"), grpDB);
                GenerateScl(plc, "03_Logic.scl", Path.Combine(sclDir, "03_Logic.scl"), grpFC);

                // Ensure all DBs are OPC UA accessible
                foreach (var b in grpDB.Blocks)
                {
                    TrySetAttr(b, "DBAccessibleFromOPCUA", true);
                }

                // ----------------------------------------------------------------
                // 4. Compile Hardware & Software and Verify 0 Errors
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

                project.Close();
                return (hwRes.ErrorCount > 0 || swRes.ErrorCount > 0) ? 2 : 0;
            }
        }

        private static DeviceItem PlugModule(DeviceItem rack, string[] candidates, string name, int slot)
        {
            foreach (var mlfb in candidates)
            {
                try
                {
                    if (rack.CanPlugNew(mlfb, name, slot))
                    {
                        var mod = rack.PlugNew(mlfb, name, slot);
                        Console.WriteLine("Plugged Slot " + slot + ": " + name + " (" + mlfb + ")");
                        return mod;
                    }
                }
                catch { }
            }
            throw new InvalidOperationException("Failed to plug " + name + " into Slot " + slot);
        }

        private static void SetIoAddress(DeviceItem module, AddressIoType ioType, int startByte)
        {
            bool set = false;
            foreach (var a in EnumerateAddresses(module))
            {
                if (a.IoType == ioType && a.Length > 0)
                {
                    a.StartAddress = startByte;
                    Console.WriteLine(string.Format("  Set {0} {1} StartAddress = {2} (Length={3} bits)", module.Name, ioType, startByte, a.Length));
                    set = true;
                    break;
                }
            }
            if (!set) Console.WriteLine("  [WARN] Could not set " + ioType + " address on " + module.Name);
        }

        private static IEnumerable<Address> EnumerateAddresses(DeviceItem item)
        {
            foreach (var a in item.Addresses) yield return a;
            foreach (var sub in item.DeviceItems)
            {
                foreach (var a in EnumerateAddresses(sub)) yield return a;
            }
        }

        private static void DumpHwAddresses(DeviceItemComposition items, string indent)
        {
            foreach (var item in items)
            {
                var list = new List<string>();
                try
                {
                    foreach (var a in item.Addresses)
                    {
                        if (a.Length > 0) list.Add(string.Format("{0}:Start={1},Bits={2}", a.IoType, a.StartAddress, a.Length));
                    }
                }
                catch { }
                if (list.Count > 0 || item.PositionNumber <= 4)
                    Console.WriteLine(string.Format("{0}[Pos {1}] {2} ({3}) {4}", indent, item.PositionNumber, item.Name, item.TypeIdentifier, list.Count > 0 ? "[" + string.Join("; ", list) + "]" : ""));
                if (item.DeviceItems != null && item.DeviceItems.Count > 0)
                    DumpHwAddresses(item.DeviceItems, indent + "  ");
            }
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

        private static void GenerateScl(PlcSoftware plc, string name, string path, PlcBlockUserGroup targetGrp)
        {
            var src = plc.ExternalSourceGroup.ExternalSources.CreateFromFile(name, path);
            src.GenerateBlocksFromSource(targetGrp, GenerateBlockOption.KeepOnError);
            Console.WriteLine("Generated blocks from SCL: " + name + " -> " + targetGrp.Name);
            src.Delete();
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
