# GJS2501 — Tài liệu Đặc tả Hệ thống PLC & Web SCADA (Final Accepted Rev 2.0)

## 1. Tổng quan Dự án
- **Chủ đầu tư**: Grand Junction Semiconductor Pte. Ltd (GJS) — Khu Công nghệ cao (SHTP), TP.HCM.
- **Nhà thầu Điều khiển**: Fuji CAC Joint Stock Company.
- **Chuẩn tham chiếu**: Kế thừa hoàn toàn kiến trúc PLC LAD/FBD, chuẩn thiết bị 2D/3D (WinCC, VPMA, Brass Ball Valve), Faceplate, SOP & OTS Timed Challenges từ dự án mẫu **COHR2401**.
- **Vị trí vật lý (Tầng 1 — Floor 1)**:
  - **Hệ PCW (Process Cooling Water)**: Phòng máy **trong nhà Tầng 1**, gồm bơm `P-601`, bộ lọc `FLT-601`, trao đổi nhiệt `E-601 (PHE)`, tách khí `A-601`, bình giãn nở `TK-601 (1000L)`, van điều tiết `TCV-10602` và 4 van ON/OFF `XV-10601..10604`.
  - **Hệ EXH / GEX (General Exhaust)**: Quạt hút biến tần `FA-11002A` và bộ lọc than hoạt tính `F-11002A` bố trí **trên trần nhà dọc tuyến ống thải tòa nhà**, hút từ 4 khu vực sản xuất (CMP, Clean/Machine, Plating, PCBA) ra ống thải ngoài trời.
- **Kiến trúc SCADA & Historian**:
  - **Web SCADA PC + Mobile (Portrait & Landscape)**: React + TypeScript + Three.js + Zustand, hỗ trợ chế độ `SIM` (Physics Engine trên trình duyệt) và `PLC_LIVE` (kết nối thời gian thực qua Gateway `:3002`, tự động theo `window.location.hostname` cho cả `localhost` và LAN `192.168.x.x`).
  - **Dual-Protocol Gateway (`server/index.mjs`)**: Hỗ trợ `PLC_PROTOCOL=s7` (`nodes7` → `NetToPLCSim :102` → `S7-PLCSIM V18`) khi chạy thử nghiệm PLC ảo và `PLC_PROTOCOL=opcua` (`opc.tcp://192.168.10.21:4840`) khi lắp tủ `CPU 1217C` thật.
  - **Historian**: PostgreSQL 17 + TimescaleDB `v2.32.1` (`gjs2501_scada`) với hypertable `telemetry_samples`, continuous aggregates `telemetry_1m` / `telemetry_1h`, `plc_tag_map` và `audit_logs`.

## 2. Cấu hình Phần cứng PLC (BOQ `GJS2501-PR-BOQ-046` & IO List `RA3`)
| Slot | Module | Mã đặt hàng (MLFB) | Địa chỉ IO | Ghi chú |
|---|---|---|---|---|
| `R0_S1` | SIMATIC S7-1200 CPU 1217C DC/DC/DC | `6ES7 217-1AG40-0XB0` (FW V4.6) | `%I0.0..1.5`, `%Q0.0..1.1`, `%IW64..66`, `%QW64..66` | Đơn trạm duy nhất, `192.168.10.21/24`, OPC UA `:4840`, PUT/GET & Simulation enabled |
| `R0_S2` | SM 1223 DI8/DQ8 x 24VDC | `6ES7 223-1BH32-0XB0` | `%I8.0..8.7`, `%Q8.0..8.7` | Tín hiệu Remote/Run/Fault/1-Coil Start-Stop (`STT_STP`) |
| `R0_S3` | SM 1231 AI8 x 13-bit | `6ES7 231-4HF32-0XB0` | `%IW112..%IW124` | 6 cảm biến quá trình + 1 phản hồi vị trí van `TCV-10602` |
| `R0_S4` | SM 1232 AQ4 x 14-bit | `6ES7 232-4HD32-0XB0` | `%QW128` | Tín hiệu 4–20 mA điều khiển van `TCV-10602` |

## 3. Vai trò Van & 3 Vòng Điều khiển PID (Xác thực theo P&ID `PCW-001` & `GEX-001`)
- **3 Vòng PID (`PID_Compact V2.4`, SetPoint lưu tại `DB4 "SetPoint".PID[1..3]`):**
  1. `B1F_P601_PID` (`DB4,REAL0`, SP = **4.5 bar**): đo chênh áp `B1F_DPT10601` (`DB112,REAL32`) → điều tốc biến tần bơm `B1F_P601` (`DB101`, sàn tần số 15–50 Hz).
  2. `B1F_TCV10602_PID` (`DB4,REAL4`, SP = **13.0 °C**): đo nhiệt độ cấp PCW ra khỏi PHE `B1F_TT10602` (`DB111,REAL32`) → điều tiết van nước lạnh `B1F_TCV10602` (`DB103`) trên nhánh hồi CHW.
  3. `B1F_FA11002A_PID` (`DB4,REAL8`, SP = **-800 Pa**): đo áp suất tĩnh ống thải `B1F_PIT11003` (`DB113,REAL32`) → điều tốc quạt hút trần `B1F_FA11002A` (`DB102`).
- **4 Van ON/OFF (`FB_XVALv01`, `DB104..DB107`):**
  - `B1F_XV10601` (`DB104`): Van xả giảm áp nhánh hút ra hố ga (Existing Manhole) khi `PIT-10601` quá áp.
  - `B1F_XV10602` (`DB105`): Van cấp bù nước RO từ phòng DI (qua `PRV-10607`, chiều phải → trái) khi `PIT-10601` thấp áp.
  - `B1F_XV10603` (`DB106`): Van bypass cấp–hồi lưu lượng tối thiểu (`I-10604`).
  - `B1F_XV10604` (`DB107`): Van bypass song song dự phòng (Manual).

## 4. Cấu trúc Khối Chương trình TIA Portal V18 (`GJS2501.ap18`, 0 HW/SW Errors)
- **`1_OB Call`**: `Main [OB1]`, `PID [OB30]`, `SENSORS [OB31]`, `MOTORS [OB32]`, `XVAL [OB33]`, `Initilize [OB100]`, `Miscellaneous [OB123]`, `CVAL [OB124]`.
- **`2_Sequence`**: `FC_PCW [FC30]`, `FC_EXH [FC31]`.
- **`FB_Equipment`**: `FB_ANALOGv01 [FB10]`, `FB_CVALv01 [FB8]`, `FB_VFDv01 [FB18]`, `FB_XVALv01 [FB17]`.
- **`DB_Global` & `DB_Equipment` (100% `MemoryLayout = Standard` Non-Optimized)**: `DB1 AnalogDB`, `DB2 ControlDB`, `DB3 MachineDB`, `DB4 SetPoint`, `DB54 Diagnostic`, `DB101..DB113` (13 Instance DB).
