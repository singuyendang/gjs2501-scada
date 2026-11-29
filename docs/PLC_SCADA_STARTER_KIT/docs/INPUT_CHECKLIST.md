# Hồ sơ đầu vào dự án (Input Checklist)

Trước khi chạy câu prompt đầu tiên trên Antigravity, hãy bỏ các file kỹ thuật của dự án mới vào chính thư mục `docs/` này:

| # | Loại tài liệu | Định dạng khuyến nghị | Bắt buộc? | Mục đích cho AI |
|---|---|---|---|---|
| 1 | **BOQ thiết bị điều khiển** | `.xlsx` / `.pdf` | Bắt buộc | Chọn đúng mã CPU Siemens (`6ES7...`), các card DI/DO/AI/AO, Switch, nguồn |
| 2 | **IO List & Address Mapping** | `.xlsx` | Bắt buộc | Sinh bảng PLC Tag đúng 100% địa chỉ `%I / %Q / %IW / %QW` & dải đo AI/AO |
| 3 | **Bản vẽ P&ID từng hệ** (PCW, EXH, CHW, DI...) | `.pdf` (vector) | Bắt buộc | Xác định đúng chiều dòng chảy, cổng vào/ra trên từng thiết bị, liên động van/cảm biến |
| 4 | **Mặt bằng bố trí (Layout)** | `.pdf` / `.png` | Khuyến nghị | Bố trí đúng vị trí trong nhà / ngoài trời / tầng 1 / trên trần trong màn hình 1F Overview & 3D Twin |
| 5 | **FDS / Mô tả công nghệ** (nếu có) | `.docx` / `.pdf` / `.md` | Tùy chọn | Lấy chính xác Setpoint, ngưỡng báo động `HHA/HA/LA/LLA` và quy trình SOP |

> **Mẹo quan trọng:** Đặt tên file gọn gàng, không ký tự đặc biệt thừa. Nếu P&ID có nhiều hệ (ví dụ PCW + EXH + CHW), bỏ tất cả vào cùng `docs/` để AI tổng hợp một lần thành file `docs/<PROJECT>_SYSTEM_SPEC.md`.
