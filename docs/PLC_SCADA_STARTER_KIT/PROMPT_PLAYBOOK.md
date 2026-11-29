# Prompt Playbook — Hướng dẫn từng câu Prompt xây dựng dự án PLC + Web SCADA trên Antigravity

Tài liệu này giúp **người chưa từng dùng Antigravity** tạo ra một dự án PLC Siemens TIA Portal V18 + Web SCADA 2D/3D/SOP/Challenges đạt chuẩn công nghiệp (như COHR2401 & GJS2501).

---

## Bước 0: Chuẩn bị môi trường & cài đặt Extension / Spec-Kit (Làm 1 lần)

1. Mở **Google Antigravity** → `File -> Open Folder` → chọn thư mục dự án bạn vừa copy từ `PLC_SCADA_STARTER_KIT`.
2. Kiểm tra phần mềm trên máy Windows:
   - **TIA Portal V18 + TIA Openness V18** (user Windows thuộc nhóm `Siemens TIA Openness`).
   - **Node.js v20+**, **Git**, tài khoản **GitHub** và **Vercel** (đã đăng nhập plugin Vercel trong Antigravity).
3. *(Tùy chọn)* Cài đặt Spec-Kit (`specify`) nếu muốn quản lý đặc tả chuẩn hóa:
   ```powershell
   uv tool install specify-cli --from git+https://github.com/github/spec-kit.git
   specify init --here --ai antigravity
   ```
4. Bỏ toàn bộ file BOQ, IO List, P&ID PDF vào thư mục `docs/` của dự án.

---

## Bước 1: Phân tích BOQ, IO List & Đọc bản vẽ P&ID PDF (Khóa đặc tả kỹ thuật)

Copy & dán câu prompt sau vào khung chat Antigravity (thay `<TEN_DU_AN>` và mô tả vị trí lắp đặt thực tế của bạn):

> ```text
> /plan Hãy đọc toàn bộ file trong thư mục docs/ của dự án <TEN_DU_AN>:
> 1. Parse chi tiết tất cả các sheet trong file Excel BOQ và IO List (mã PLC, card IO, địa chỉ %I/%Q/%IW/%QW, tag name, dải đo).
> 2. Render ảnh độ phân giải cao các bản vẽ P&ID PDF trong docs/ và kiểm tra trực quan từng đường ống, chiều dòng chảy, cổng vào/ra trên từng thiết bị (PHE, Filter, Bơm, Bình giãn nở, Quạt, Lọc than), vai trò từng van XV/TCV và từng vòng PID (cảm biến nào điều khiển van/biến tần nào).
> 3. Tổng hợp thành file docs/<TEN_DU_AN>_SYSTEM_SPEC.md và trình bày bảng kiểm tra lại với tôi trước khi viết code.
> ```

**Kiểm tra đầu ra Bước 1:** Đọc kỹ bảng tag, vai trò van (`XV-...`), chiều dòng chảy và vòng PID trong `SYSTEM_SPEC.md`. Nếu bản vẽ có ký hiệu đặc biệt, góp ý ngay ở bước này!

---

## Bước 2: Tự động tạo dự án PLC Siemens TIA Portal V18 (Chuẩn COHR2401, 0 lỗi Compile)

Sau khi duyệt `SYSTEM_SPEC.md`, gửi prompt:

> ```text
> /goal Dựa trên docs/<TEN_DU_AN>_SYSTEM_SPEC.md và bộ template chuẩn COHR2401 trong templates/plc/:
> 1. Tạo dự án TIA Portal V18 (plc/<TEN_DU_AN>/<TEN_DU_AN>.ap18) đúng cấu hình phần cứng trong BOQ và đủ 100% IO Tag trong IO List.
> 2. Xây dựng cấu trúc Program Blocks chuẩn COHR2401: 1_OB Call (LAD/FBD), 2_Sequence (LAD), FB_Equipment, DB_Global, DB_Equipment, UDTs và các Technology Object PID_Compact tương thích firmware CPU.
> 3. Cấu hình sẵn OPC UA Server (Standard SIMATIC server interface, Port 4840, Guest Auth, tự tạo & gán Server Certificate bằng LocalCertificateManager để HW Compile = 0 lỗi) và bật System/Clock memory.
> 4. Compile cả Hardware và Software qua TIA Openness đạt 0 Errors rồi lưu dự án. Nếu cần tôi bấm xác nhận trên giao diện TIA, hãy phát tiếng bíp trên loa PC để báo.
> ```

---

## Bước 3: Xây dựng Web SCADA 2D + 3D Digital Twin + SOP + Timed Challenges (PC & Mobile)

> ```text
> /goal Hãy xây dựng ứng dụng Web SCADA hoàn chỉnh cho dự án <TEN_DU_AN> theo đúng chuẩn WinCC 2D/3D của COHR2401 và bản vẽ P&ID đã khóa trong docs/<TEN_DU_AN>_SYSTEM_SPEC.md:
> 1. Màn hình 1F Architectural Overview, màn hình 2D P&ID cho từng hệ (đúng 100% chiều mũi tên, cổng vào/ra từng thiết bị, bypass, màu ống WinCC, Faceplate VFD/CVAL/XVAL/PID/Sensor kéo thả được, hỗ trợ cả PC và Mobile).
> 2. Màn hình 3D & SOP: dựng mô hình 3D đúng vị trí thực tế (trong nhà / ngoài trời / trên trần), nối ống trực giao 90° chính xác tới từng mặt bích thiết bị kèm hạt dòng chảy động; tích hợp thanh bên 3 tab (Explore / SOP hướng dẫn từng bước tự chấm / Challenges thử thách sự cố đếm ngược 4 phút chấm PASS/FAIL theo 3 tiêu chí tag).
> 3. Đầy đủ màn hình Trend (Online/History), Alarm 4 trạng thái WinCC, PLC IO Diagnostics & OPC UA Gateway sẵn sàng nối PLC thật.
> 4. Viết unit test trong tests/simulation.test.ts kiểm tra 2 chiều toàn bộ bài Challenge (không sửa -> FAIL, sửa đúng quy trình -> PASS), chạy npm test, npm run lint và npm run build đạt 100% xanh.
> ```

---

## Bước 4: Tạo `.bat` tự khởi chạy PLC ảo + Gateway (S7 / OPC UA) + PostgreSQL/TimescaleDB & Test Live

> ```text
> /goal Hãy xây dựng hạ tầng chạy thật nội bộ cho <TEN_DU_AN> theo đúng dòng CPU trong BOQ:
> 1. Tạo database PostgreSQL 17 + TimescaleDB riêng (<ten_du_an>_scada) kèm hypertable telemetry_samples, continuous aggregates 1m/1h, plc_tag_map, alarm_events và audit_logs.
> 2. Nếu BOQ dùng S7-1200 (CPU 1217C/1215C/1214C): giữ duy nhất 1 trạm S7-1200 (0 lỗi HW/SW), bật Simulation Support + FullAccess + PUT/GET, chuyển toàn bộ Global DB & FB sang MemoryLayout=Standard (Non-Optimized), xuất bảng byte-offset cho nodes7, tạo cấu hình NetToPLCSim (127.0.0.1:102 -> IP PLC Rack 0 Slot 1), Dual-Protocol Gateway (PLC_PROTOCOL=s7 cho S7-PLCSIM V18 + NetToPLCSim, đổi sang opcua khi lắp tủ PLC thật) và bộ file .bat (PREP_TIA_DOWNLOAD.bat + START_<TEN_DU_AN>_STACK.bat).
> 3. Nếu BOQ dùng S7-1500: tạo script PowerShell quản lý S7-PLCSIM Advanced V5.0 (TCP/IP mode trên Siemens PLCSIM Virtual Ethernet Adapter, tự dọn *.dmp) + OPC UA Gateway (:4840) + HIL %I bridge và file .bat 1-click.
> 4. Nâng cấp Gateway kết nối TimescaleDB + lệnh ghi 2 chiều + unit/integration test xác thực ghi/đọc TimescaleDB và test kết nối từ PLC ảo → Gateway → TimescaleDB → Web SCADA.
> ```

---

## Bước 5: Nghiệm thu, Đẩy GitHub, Deploy Vercel & Lưu kinh nghiệm (`/learn`)

> ```text
> /goal Hãy đẩy source code Web SCADA lên GitHub, deploy bản Production lên Vercel để tôi mở thử trên cả PC và điện thoại (cả dọc lẫn xoay ngang), kiểm tra HTTP 200 và toàn bộ hình ảnh thiết bị. Sau khi tôi kiểm tra xong, hãy tổng hợp các lỗi mới gặp (nếu có) bằng /learn để cập nhật vào .agents/skills/ cho dự án sau.
> ```

---

## Mẹo Prompt hiệu quả cho kỹ sư tự động hóa

- **Luôn dùng `/plan`** trước khi làm bước phức tạp để rà soát P&ID và IO List trước khi AI viết code.
- **Luôn dùng `/goal`** cho các tác vụ dài (tạo TIA V18, build Web SCADA, deploy) để AI tự chạy trọn vẹn, tự sửa lỗi compile/test tới khi hoàn chỉnh.
- **Chụp ảnh màn hình lỗi** (ví dụ bảng Compile TIA Portal hoặc góc P&ID bị sai) dán thẳng vào chat — Antigravity đọc ảnh cực chính xác và sửa thẳng gốc rễ.
- **Không cần giải thích lại chuẩn WinCC / TIA Openness** vì toàn bộ đã được đóng gói sẵn trong `.agents/rules/` và `.agents/skills/` của bộ Starter Kit này!
