# GJS2501 — Tài liệu Đặc tả Hệ thống PLC & Web SCADA (System Specification)

## 1. Tổng quan Dự án
- **Chủ đầu tư**: Grand Junction Semiconductor Pte. Ltd (GJS) — Khu Công nghệ cao (SHTP), TP.HCM.
- **Nhà thầu Điều khiển**: Fuji CAC Joint Stock Company.
- **Vị trí vật lý**: **Tầng 1 (Floor 1)**:
  - **Hệ PCW (Process Cooling Water)**: Đặt **trong nhà** (Phòng máy Tầng 1), cấp nước làm mát tuần hoàn tới các phòng sản xuất (Clean Room, Image Room, PCBA Room, Hallway, CMP Room).
  - **Hệ EXH / GEX (General Exhaust)**: Quạt hút `FA-11002A` và bộ lọc than hoạt tính `F-11002A` bố trí **trên trần nhà dọc tuyến ống thải tòa nhà**, hút từ 4 khu vực sản xuất (CMP, Clean/Machine, Plating, PCBA) ra ngoài trời.
- **Kiến trúc SCADA**: Loại bỏ HMI vật lý (`MTP1000`), thay bằng **Web SCADA Responsive tối ưu cho cả PC và Mobile** kết hợp mô hình **3D Digital Twin**, hỗ trợ 2 chế độ `SIM` (chạy mô phỏng vật lý trực tiếp trên trình duyệt) và `PLC_LIVE` (kết nối OPC UA tới PLC thực qua Gateway `:3002`).

---

## 2. Cấu hình Phần cứng PLC (Theo BOQ `GJS2501-PR-BOQ-046` & IO List `RA3`)

| Slot | Module | Mã đặt hàng (MLFB) | Địa chỉ IO | Ghi chú |
|---|---|---|---|---|
| `R0_S1` | SIMATIC S7-1200 CPU 1217C DC/DC/DC | `6ES7 217-1AG40-0XB0` | `%I0.0..1.5`, `%Q0.0..1.1`, `%IW64..66`, `%QW64..66` | 12 MB MC (`6ES7 954-8LE04-0AA0`), OPC UA Server `192.168.10.21:4840` |
| `R0_S2` | SM 1223 DI8/DQ8 x 24VDC | `6ES7 223-1BH32-0XB0` | `%I8.0..8.7`, `%Q8.0..8.7` | Tín hiệu Remote/Run/Fault/1-Coil Start-Stop |
| `R0_S3` | SM 1231 AI8 x 13-bit | `6ES7 231-4HF32-0XB0` | `%IW112..%IW126` | 7 kênh cảm biến PCW & GEX (4–20 mA / 0–27648) |
| `R0_S4` | SM 1232 AQ4 x 14-bit | `6ES7 232-4HD32-0XB0` | `%QW128..%QW134` | Điều khiển van điều tiết `TCV-10602` |
| Switch | Industrial Ethernet Switch 8-port | Planet / Volktek `ISW-801T` | — | Kết nối LAN nhà máy & Web SCADA Gateway |
| PSU | Power Supply 24VDC 5A 120W | Weidmuller `PRO TOP1 120W` | — | Nguồn điều khiển tủ PLC |
| Panel | Wall-mount Enclosure | Rittal `9792023` | — | Tủ điều khiển treo tường phòng máy Tầng 1 |

> **Lưu ý quan trọng về mô phỏng PLC**: Phần mềm `S7-PLCSIM Advanced V5.0` chỉ hỗ trợ dòng `S7-1500 / ET200SP` (không mô phỏng `S7-1200`). Để dự án TIA V18 tuân thủ 100% BOQ (`CPU 1217C`), project TIA `GJS2501.ap18` sử dụng đúng `CPU 1217C` (tải trực tiếp xuống PLC thực hoặc chạy `S7-PLCSIM V18`), trong khi Web SCADA có sẵn Physics Engine chạy trực tiếp trên trình duyệt cho PC & Mobile.

---

## 3. Bảng 36 Kênh IO Đang Sử Dụng (14 DI · 10 DO · 9 AI · 3 AO)

### 3.1. Hệ PCW (`GJS2501-P&ID-PCW-001`)
- **Bơm biến tần `B1F_P601`** (`24 m³/h @ 40 mH2O`, 1-Coil Start/Stop):
  - `REM`: `%I8.0` · `FLT`: `%I1.0` · `RUN`: `%I1.1` · `STT_STP`: `%Q8.2` · `Freq_SP`: `%QW64` · `Freq_FB`: `%IW64`
- **Van điều tiết CHW `B1F_TCV10602`**: `CV`: `%QW128` · `PV`: `%IW118`
- **4 Van ON/OFF**:
  - `B1F_XV10601` (Bypass quá áp >4.5 bar mở / <3.8 bar đóng): `OCMD %Q0.4`, `CCMD %Q0.5`, `OPN %I0.0`, `CLS %I0.1`
  - `B1F_XV10602` (Main Header): `OCMD %Q0.6`, `CCMD %Q0.7`, `OPN %I0.2`, `CLS %I0.3`
  - `B1F_XV10603` (Cấp bù RO vào TK-601 — **Manual Only**): `OCMD %Q1.0`, `CCMD %Q1.1`, `OPN %I0.4`, `CLS %I0.5`
  - `B1F_XV10604` (Xả cặn ra hố ga — **Manual Only**): `OCMD %Q8.0`, `CCMD %Q8.1`, `OPN %I0.6`, `CLS %I0.7`
- **5 Cảm biến Analog**:
  - `B1F_FIT10601_PV` (`%IW112`, `0..40 m³/h`)
  - `B1F_TT10601_PV` (`%IW114`, `0..60 °C` — Nhiệt độ cấp)
  - `B1F_PIT10601_PV` (`%IW116`, `0..10 barg` — Áp suất cấp)
  - `B1F_TT10602_PV` (`%IW120`, `0..60 °C` — Nhiệt độ hồi)
  - `B1F_DPT10601_PV` (`%IW122`, `0..6 bar` — Chênh áp cấp/hồi)

### 3.2. Hệ EXH / GEX (`GJS2501-P&ID-GEX-001`)
- **Quạt hút biến tần `B1F_FA11002A`** (`73,116 m³/h @ 1,700 Pa`, 1-Coil Start/Stop):
  - `REM`: `%I8.3` · `FLT`: `%I8.1` · `RUN`: `%I8.2` · `STT_STP`: `%Q8.3` · `Freq_SP`: `%QW66` · `Freq_FB`: `%IW66`
- **Cảm biến Áp suất tĩnh ống thải**:
  - `B1F_PIT11003_PV` (`%IW124`, `-2500..0 Pa`)

---

## 4. Kiến trúc Chương trình PLC SCL (`plc/openness/`)
- `01_FBs.scl`: `FB_ANALOG`, `FB_VFD_1Coil` (hỗ trợ đúng cuộn dây đơn `STT_STP`, khóa Local `In_Remote=FALSE`, giới hạn tần số 15–50 Hz), `FB_CVAL`, `FB_XVAL`, `FB_PID_CTRL` (PI có chống bão hòa tích phân anti-windup).
- `02_DBs.scl`: `GJS_SetPointDB`, `GJS_ControlDB`, và 16 Instance DB cho toàn bộ thiết bị & vòng PID.
- `03_Logic.scl`: `FC_Sensors`, `FC_PID_Loop` (3 vòng PID: `DPT-10601 → P-601`, `TT-10601 → TCV-10602`, `PIT-11003 → FA-11002A`), `FC_PCW_Control`, `FC_GEX_Control`, `Main [OB1]`.
