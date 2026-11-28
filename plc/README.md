# GJS2501 — Dự án PLC Siemens TIA Portal V18 (`CPU 1217C DC/DC/DC`)

## 1. Vị trí file dự án TIA Portal V18
- Dự án TIA V18: `GJS2501/plc/GJS2501/GJS2501.ap18` (đã mở sẵn trên TIA Portal V18).
- Mã nguồn SCL chuẩn: `GJS2501/plc/openness/01_FBs.scl`, `02_DBs.scl`, `03_Logic.scl`.

## 2. Kết quả Biên dịch & Cấu trúc Chương trình
- **Hardware (theo BOQ `GJS2501-PR-BOQ-046`)**:
  - Slot 1 (`R0_S1`): `CPU 1217C DC/DC/DC` (`6ES7 217-1AG40-0XB0`, FW `V4.6`) — `%I0..1`, `%Q0..1`, `%IW64..66`, `%QW64..66`
  - Slot 2 (`R0_S2`): `SM 1223 DI8/DQ8` (`6ES7 223-1BH32-0XB0`) — `%I8`, `%Q8`
  - Slot 3 (`R0_S3`): `SM 1231 AI8` (`6ES7 231-4HF32-0XB0`) — `%IW112..126`
  - Slot 4 (`R0_S4`): `SM 1232 AQ4` (`6ES7 232-4HD32-0XB0`) — `%QW128..134`
- **Software Compile**: **0 Errors, 0 Warnings** (`5 FBs`, `18 DBs`, `4 FCs`, `Main [OB1]`, `44 PLC Tags` gồm 36 điểm hoạt động + spare).

## 3. Lưu ý 2 bước trước khi Download xuống PLC thực (hoặc S7-PLCSIM V18)
1. **Cấu hình Security cho CPU 1217C FW V4.6** (do TIA V18 bật mặc định *Protect confidential PLC configuration data*):
   - Trong TIA Portal V18 → click phải **`GJS_PLC`** → **Properties** → **Protection & Security** → **Protection of the PLC configuration data**:
   - Bỏ tick **"Protect confidential PLC configuration data"** (nếu dùng mạng LAN nhà máy nội bộ) **HOẶC** nhập mật khẩu dự án, sau đó bấm **Compile Hardware** → đạt **0 Errors, 0 Warnings**.
2. **Download xuống PLC**:
   - Kết nối cáp Ethernet tới `CPU 1217C` (hoặc bật `Start simulation` với `S7-PLCSIM V18`) → bấm **Download to device**.
   - Lưu ý: `S7-PLCSIM Advanced V5.0` chỉ hỗ trợ `S7-1500/ET200SP`, không hỗ trợ `S7-1200`. Web SCADA GJS2501 đã có sẵn bộ Physics Engine (`SIM` mode) chạy độc lập trên PC & Mobile và sẵn sàng chuyển sang `PLC_LIVE` ngay khi kết nối `CPU 1217C` thật qua Gateway `:3002`.
