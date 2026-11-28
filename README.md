# GJS2501 — Floor 1 PCW & EXH/GEX PLC + Web SCADA Digital Twin

Hệ thống điều khiển và giám sát **PLC Siemens S7-1217C + Web SCADA (PC & Mobile)** cho dự án **GJS2501** (Grand Junction Semiconductor — SHTP, TP.HCM), xây dựng theo kiến trúc Digital Twin chuẩn công nghiệp từ dự án COHR2401.

## Phạm vi hệ thống (Tầng 1)
1. **Hệ PCW (Process Cooling Water — Trong nhà, Phòng máy Tầng 1):**
   - Bơm biến tần `P-601` (`24 m³/h @ 40 mH2O`, điều khiển 1-coil `STT_STP`)
   - Bộ trao đổi nhiệt tấm `E-601` (`458 kW`), van điều tiết nước lạnh `TCV-10602`, bầu lọc `FLT-601`, tách khí `A-601`, bình giãn nở `TK-601` (`1000 L`)
   - 4 van đóng/mở `XV-10601` (Bypass quá áp), `XV-10602` (Header chính), `XV-10603` (Cấp bù RO - Manual), `XV-10604` (Xả cặn - Manual)
   - 5 cảm biến Analog: `FIT-10601`, `TT-10601`, `PIT-10601`, `TT-10602`, `DPT-10601`
2. **Hệ EXH / GEX (General Exhaust — Trên trần dọc tuyến ống thải Tầng 1 → Ngoài trời):**
   - Quạt hút biến tần `FA-11002A` (`73,116 m³/h @ 1,700 Pa`, điều khiển 1-coil `STT_STP`)
   - Bộ lọc than hoạt tính `F-11002A` (`DPG-11005`, `PG-11006`)
   - Cảm biến áp suất tĩnh ống gió `PIT-11003` (`-2500..0 Pa`)

## Cấu trúc thư mục
- `docs/` — Tài liệu gốc (P&ID PCW/GEX, BOQ, IO List), `GJS2501_SYSTEM_SPEC.md`, và `ANTIGRAVITY_COMPLETE_GUIDE.md` (Cẩm nang A–Z cho người mới)
- `plc/` — Dự án TIA Portal V18 (`CPU 1217C DC/DC/DC` + `SM 1223` + `SM 1231` + `SM 1232`) và mã nguồn SCL (`FB_ANALOG`, `FB_VFD_1Coil`, `FB_CVAL`, `FB_XVAL`, `FB_PID_CTRL`)
- `src/` — Web SCADA React + TypeScript + Tailwind + Three.js 3D tối ưu cho cả **PC và Mobile**
- `server/` — Node.js OPC UA Gateway kết nối S7-1217C (`opc.tcp://192.168.10.21:4840`)

## Chạy cục bộ (Local Development)
```bash
npm install
npm run dev      # http://localhost:5174
npm test         # Chạy kiểm thử đơn vị Vitest
npm run build    # Build bản production
```
