# Cẩm Nang A–Z: Tự Tạo Dự Án PLC Siemens TIA V18 + Web SCADA (PC & Mobile) Với Google Antigravity

> **Mục tiêu tài liệu**: Giúp một kỹ sư tự động hóa hoặc người **chưa từng sử dụng Google Antigravity bao giờ** có thể tự tay cài đặt công cụ, cài plugin **Spec Kit**, chuẩn bị tài liệu đầu vào, viết **Prompt chuẩn xác theo từng giai đoạn**, phát hiện các điểm mâu thuẫn kỹ thuật, tự động lập trình **TIA Portal V18 (Openness)**, xây dựng **Web SCADA + 3D Digital Twin (PC & Mobile)**, kiểm thử, đẩy lên **GitHub** và phát hành đường dẫn trực tuyến trên **Vercel** — hoàn chỉnh như dự án **GJS2501**.

---

## Phần 1. Chuẩn bị Môi trường & Cài đặt Công cụ

### 1.1. Phần mềm nền tảng cần có trên máy Windows
1. **Google Antigravity IDE / CLI (`agy`)**: Trình soạn thảo AI Agent có khả năng đọc PDF/Excel kỹ thuật, viết mã, chạy lệnh terminal, điều khiển TIA Openness, mở trình duyệt kiểm tra UI và deploy lên cloud.
   - Tải và cài đặt Antigravity, sau đó đăng nhập tài khoản Google của bạn.
2. **Node.js (v20+ / v22+ / v26+)**: Để chạy Web SCADA (React/Vite/TypeScript) và OPC UA Gateway.
3. **Git for Windows**: Để quản lý mã nguồn và đẩy dự án lên GitHub.
4. **Siemens TIA Portal V18 + TIA Openness** (chọn cài thêm thành phần *TIA Openness* trong bộ cài TIA V18):
   - **Bắt buộc**: Thêm tài khoản Windows hiện tại vào nhóm **`Siemens TIA Openness`** (Control Panel → Computer Management → Local Users and Groups → Groups → `Siemens TIA Openness`), sau đó **Sign out và Sign in lại Windows** để quyền có hiệu lực.
   - **Bắt buộc trên Windows 11 Build 26xxx**: Cài **Automation License Manager (ALM) bản V6.2 SP4 trở lên** để tránh lỗi crash dịch vụ `0086:000008`.
   - **PowerShell**: Mở PowerShell và chạy 1 lần duy nhất:
     ```powershell
     Set-ExecutionPolicy RemoteSigned -Scope CurrentUser -Force
     ```

### 1.2. Cài đặt Plugin **Spec Kit** & Các Plugin bổ trợ trong Antigravity
**Spec Kit** giúp bạn làm dự án theo quy trình **Spec-Driven Development** (*Đặc tả trước → Thiết kế → Chia task → Viết code → Kiểm thử*), tránh việc AI code lan man sai yêu cầu kỹ thuật!

1. **Cách cài Spec Kit trong Antigravity**:
   - Mở **Plugins Manager** trong Antigravity (hoặc dùng lệnh `/plugin` trong khung chat).
   - Tìm kiếm và bật các plugin/công cụ:
     - **Spec Kit (`specify` / `github/spec-kit`)**: Nếu dùng bản CLI của GitHub Spec Kit trong dự án, cài bằng `uv` hoặc `pip`:
       ```powershell
       uv tool install specify-cli --from git+https://github.com/github/spec-kit.git
       # Khởi tạo trong thư mục dự án mới:
       specify init GJS2501 --ai antigravity
       ```
       Khi khởi tạo xong, bạn sẽ có các lệnh chuẩn hóa vòng đời kỹ thuật:
       - `/speckit.constitution` — Đặt nguyên tắc bất di bất dịch của dự án (tiêu chuẩn PLC, đặt tên tag, an toàn khóa Local, responsive mobile).
       - `/speckit.specify` — Viết bản đặc tả yêu cầu kỹ thuật từ P&ID, BOQ, IO List.
       - `/speckit.plan` — Lập kiến trúc kỹ thuật (TIA V18 + SCL + Web SCADA + Gateway).
       - `/speckit.tasks` — Bóc tách từng hạng mục thực thi cụ thể.
       - `/speckit.implement` — Cho Agent tự triển khai tuần tự và kiểm thử.
     - **Vercel Plugin (`vercel-plugin`)**: Vào Plugins Manager → cài **Vercel** → bấm **Sign in** kết nối tài khoản Vercel để Agent tự deploy link HTTPS cho PC & Mobile chỉ bằng 1 câu lệnh.
2. **Tạo file Bộ nhớ Dự án (Workspace Rule)**:
   - Tạo file `.agents/rules/project-memory.md` trong thư mục làm việc để ghi nhớ cố định IP PLC, chuẩn đặt tên Tag, quy tắc không sửa nhầm thư mục cũ, và các lỗi đã khắc phục.

---

## Phần 2. Chuẩn bị Thư mục & Bộ Tài liệu Đầu vào

Trước khi gõ bất kỳ câu prompt nào, hãy tạo một thư mục sạch cho dự án mới (ví dụ `GJS2501`) và đặt **toàn bộ tài liệu kỹ thuật gốc** vào thư mục con `docs\`:

```text
GJS2501/
└── docs/
    ├── GJS2501-P&ID-PCW-001.pdf          (Bản vẽ công nghệ hệ PCW)
    ├── GJS2501-P&ID-GEX-001.pdf          (Bản vẽ công nghệ hệ Quạt thải EXH/GEX)
    ├── GJS2501-PR-BOQ-046-Control.xlsx   (Bảng khối lượng thiết bị điều khiển)
    └── GJS2501_IO_List.xlsx              (Bảng địa chỉ IO chi tiết DI/DO/AI/AO)
```

> **Mẹo vàng**: Tài liệu đầu vào càng rõ (PDF sắc nét, Excel có đầy đủ cột Mã thiết bị MLFB, địa chỉ `%I/%Q/%IW/%QW`, dải đo, chú thích vận hành), AI thiết kế càng sát thực tế công trường tới 95–100%.

---

## Phần 3. Quy Trình 7 Bước & Bộ Câu Prompt Mẫu (Copy & Dùng Ngay)

Dưới đây là toàn bộ lộ trình thực chiến mà chúng ta đã dùng để tạo ra **GJS2501**. Bạn có thể dùng lệnh `/plan` hoặc `/goal` ở đầu câu prompt khi muốn Agent làm trọn gói tự động.

### Bước 1 — Yêu cầu Agent đọc toàn bộ tài liệu & rà soát điểm mâu thuẫn kỹ thuật
*Đừng vội bảo AI code ngay! Hãy bắt AI đọc tài liệu và đặt câu hỏi ngược lại trước.*

```text
/plan Hãy đọc toàn bộ tài liệu trong thư mục GJS2501/docs/ gồm: 2 bản vẽ P&ID (PCW và GEX), file BOQ thiết bị điều khiển, và file IO List.
Lập báo cáo tổng hợp gồm:
1. Danh sách chính xác phần cứng PLC (CPU, mã đặt hàng MLFB, từng slot module mở rộng, địa chỉ byte bắt đầu).
2. Bảng toàn bộ kênh IO đang sử dụng (DI, DO, AI, AO) gắn với từng thiết bị.
3. Rà soát các điểm mâu thuẫn, thiếu sót hoặc rủi ro kỹ thuật giữa P&ID, BOQ và IO List (ví dụ: số cuộn dây điều khiển VFD, giới hạn mô phỏng PLCSIM, chế độ Manual/Auto của từng van, có dùng HMI hay không).
Chưa viết code cho đến khi tôi xác nhận bản đặc tả này.
```

### Bước 2 — Chốt Đặc tả Kỹ thuật & Kiến trúc (hoặc dùng `/speckit.specify` & `/speckit.plan`)
Khi Agent báo cáo xong, bạn chốt phạm vi và bố trí vật lý thực tế (điều mà đôi khi P&ID 2D không thể hiện hết):

```text
Tôi xác nhận bản đặc tả. Lưu ý bổ sung về bố trí thực tế nhà xưởng:
- Dự án GJS2501 chỉ gồm 2 hệ PCW và EXH (GEX), cùng nằm ở Tầng 1.
- Hệ PCW đặt trong phòng máy trong nhà; hệ EXH có quạt FA-11002A và lọc carbon nằm trên trần nhà dọc theo đường ống thải ra ngoài trời.
- Bỏ hoàn toàn HMI vật lý (MTP1000) trong BOQ — thay bằng Web SCADA tối ưu UI/UX cho cả PC và Mobile.
Hãy lưu bản đặc tả chính thức vào GJS2501/docs/GJS2501_SYSTEM_SPEC.md.
```

### Bước 3 — Tự động tạo & biên dịch dự án PLC trên TIA Portal V18 bằng TIA Openness
```text
Hãy viết mã nguồn SCL chuẩn công nghiệp (FB_ANALOG, FB_VFD_1Coil đúng 1 cuộn dây STT_STP theo IO List, FB_CVAL, FB_XVAL, FB_PID_CTRL, các Instance DB, FC_Sensors, FC_PID_Loop, FC_PCW_Control, FC_GEX_Control và Main OB1) đặt trong GJS2501/plc/openness/.
Sau đó viết công cụ C# TIA Openness (BuildGjs2501Tia.cs) để tự động:
1. Tạo mới dự án TIA Portal V18 tại GJS2501/plc/GJS2501.
2. Khai báo đúng CPU 1217C DC/DC/DC và 3 module mở rộng SM1223, SM1231, SM1232 đúng địa chỉ byte theo IO List.
3. Bật System/Clock Memory và Standard OPC UA Server Interface.
4. Import toàn bộ tag IO và mã nguồn SCL, biên dịch (Compile) cả Hardware lẫn Software đến khi đạt 0 Errors.
Nếu cần tôi bấm xác nhận hộp thoại TIA Openness hoặc Download PLC, hãy phát tiếng chuông ting ting trên loa PC để báo tôi.
```

### Bước 4 — Xây dựng Web SCADA Responsive (PC + Mobile) & Mô hình 3D Digital Twin
```text
Hãy xây dựng ứng dụng Web SCADA cho GJS2501 bằng React + TypeScript + Tailwind CSS + Three.js:
- Thiết kế giao diện thích ứng (Responsive): Thanh điều hướng bên trái trên PC, thanh Bottom Tab Bar tối ưu ngón tay (>=44px) trên Mobile.
- Faceplate điều khiển: Dạng Modal ở giữa màn hình trên PC, dạng Bottom Sheet trượt từ dưới lên trên Mobile. Đầy đủ nút AUTO/MANUAL, START/STOP, thanh trượt tần số 15-50 Hz, khóa REMOTE/LOCAL, test sự cố & chỉnh thông số PID (Setpoint, Kp, Ti).
- 7 màn hình: Overview (có bảng tạo nhiễu nhiệt/nghẹt lọc để test PID), P&ID PCW động, P&ID EXH động, Mô hình 3D Tầng 1 (PCW trong phòng máy + ống thải & quạt FA-11002A quay trên trần, chạm vào thiết bị 3D mở Faceplate), Biểu đồ Trends + xuất CSV, Cảnh báo WinCC 4 trạng thái + Audit Log, và Chẩn đoán Rack PLC 36 điểm IO.
- Hỗ trợ 2 chế độ: SIM (chạy vật lý mượt ngay trên trình duyệt PC/Mobile) và PLC_LIVE (kết nối Node.js OPC UA Gateway ở thư mục server/).
```

### Bước 5 — Kiểm thử tự động & Sửa lỗi lặp lại cho tới khi sạch 100%
```text
Hãy viết bộ kiểm thử tự động trong GJS2501/tests/simulation.test.ts kiểm tra:
- 3 vòng PID hội tụ đúng Setpoint (TT-10601 về 18°C, DPT-10601 về 2.5 bar, PIT-11003 về -950 Pa).
- Khóa Local (REM = FALSE) chặn lệnh điều khiển từ SCADA.
- Van bypass XV-10601 tự động mở khi >4.5 bar và đóng khi <3.8 bar; van XV-10603/04 ép chỉ chạy Manual.
- Chu trình cảnh báo 4 trạng thái (CAME_IN -> WENT_OUT).
Chạy toàn bộ npm test, tsc --noEmit và npm run build. Tự sửa mọi lỗi phát sinh rồi mở trình duyệt kiểm tra giao diện thực tế ở cả khung hình PC (1280x800) và Mobile (390x844).
```

### Bước 6 — Đẩy lên GitHub & Deploy đường dẫn công khai (PC & Mobile)
```text
Hãy khởi tạo Git trong thư mục GJS2501, commit sạch sẽ (bỏ qua node_modules, dist và file tạm), đẩy lên repository GitHub mới mang tên gjs2501-scada.
Sau đó dùng Vercel Plugin triển khai bản Production với quyền truy cập công khai (tắt SSO Protection) để tôi có thể mở trực tiếp đường dẫn HTTPS trên cả PC lẫn điện thoại di động.
```

### Bước 7 — Ghi nhớ kinh nghiệm bằng `/learn`
```text
/learn Tổng hợp toàn bộ các lỗi kỹ thuật đã gặp và cách xử lý dứt điểm trong quá trình làm dự án GJS2501 thành đề xuất cập nhật Rule/Skill để những dự án sau không bao giờ vấp lại.
```

---

## Phần 4. Nghệ Thuật Tìm Ra Những Điểm Cần Bổ Sung (Checklist Kỹ Sư Tự Động Hóa)

Khi làm việc với AI, **đừng chỉ kiểm tra xem code có chạy hay không** — hãy đối chiếu 8 câu hỏi vàng dưới đây để phát hiện lỗi thiết kế mà người mới hay bỏ sót:

1. **Đấu dây thực tế của VFD là 1 cuộn dây hay 2 cuộn dây?**
   - *Bài học từ GJS2501*: COHR2401 dùng 2 DO riêng (`Start_CMD`, `Stop_CMD`), nhưng IO List của GJS2501 chỉ có **1 DO duy nhất (`STT_STP`)** cho cả `P-601` và `FA-11002A` → Phải tạo khối mới `FB_VFD_1Coil`, không được copy mù quáng từ dự án cũ!
2. **Dòng PLC trong BOQ có tương thích với phần mềm mô phỏng không?**
   - *Bài học*: `S7-PLCSIM Advanced V5.0` chỉ chạy `S7-1500/ET200SP`, **không chạy `S7-1200`** (`CPU 1217C`). Vì vậy phải giữ đúng `CPU 1217C` trong TIA để khớp BOQ mua hàng & PLC thực, đồng thời xây dựng Physics Engine chạy ngay trên Web SCADA để demo mọi lúc mọi nơi.
3. **Van nào chạy AUTO, van nào bắt buộc MANUAL ONLY?**
   - *Bài học*: Van cấp bù RO (`XV-10603`) và van xả cặn ra hố ga (`XV-10604`) là thao tác bảo trì, tuyệt đối không cho chạy Auto bừa bãi gây tràn bể hoặc cạn nước tuần hoàn.
4. **Cơ chế khóa an toàn LOCAL/REMOTE (`*_REM`) hoạt động thế nào?**
   - *Quy chuẩn*: `%I = TRUE` là REMOTE (cho phép SCADA điều khiển), `%I = FALSE` là LOCAL (tủ điện hiện trường giành quyền, Web SCADA phải hiện cảnh báo đỏ `LOCAL` và khóa nút Start/Stop/Mode).
5. **Tác động thuận / nghịch (Direct vs Reverse Acting) của từng vòng PID?**
   - `DPT-10601 → P-601`: Chênh áp thấp hơn SP → tăng tần số bơm (Direct).
   - `TT-10601 → TCV-10602`: Nhiệt độ cấp cao hơn SP → mở to van nước lạnh CHW (Reverse).
   - `PIT-11003 → FA-11002A`: Áp suất âm đang là `-500 Pa` (ít âm hơn `-950 Pa`) → phải **tăng** tần số quạt hút để kéo áp suất xuống `-950 Pa` (Reverse)!
6. **Hiển thị trên điện thoại di động có bị vỡ khung hoặc khó bấm không?**
   - Sơ đồ P&ID rộng phải nằm trong khung vuốt ngang (`overflow-x-auto`), các nút bấm tối thiểu cao `44px`, Faceplate trượt từ đáy màn hình (Bottom Sheet) thay vì cửa sổ nhỏ xíu khó thao tác.
7. **Cảnh báo (Alarm) có phân biệt 4 trạng thái chuẩn công nghiệp (WinCC) không?**
   - `CAME_IN` (đang lỗi, chưa xác nhận — nhấp nháy đỏ), `CAME_IN_ACK` (đang lỗi, đã xác nhận), `WENT_OUT` (đã hết lỗi, chưa xác nhận), `WENT_OUT_ACK` (đã hoàn tất).
8. **Link Deploy trên Vercel có bị chặn đăng nhập không?**
   - Phải đảm bảo tắt `SSO Protection` / `Vercel Authentication` trên Production để bất kỳ kỹ sư hoặc khách hàng nào mở link bằng điện thoại đều vào xem được ngay.

---

## Phần 5. Bảng Lỗi Thường Gặp & Cách Xử Lý Nhanh

| Hiện tượng lỗi | Nguyên nhân gốc rễ | Cách xử lý dứt điểm |
|---|---|---|
| `npm` báo lỗi `running scripts is disabled` | PowerShell mặc định đặt `ExecutionPolicy = Restricted` | Chạy `Set-ExecutionPolicy RemoteSigned -Scope CurrentUser -Force` |
| TIA Openness treo ở `Starting TIA Portal...` | File `.exe` mới biên dịch chưa nằm trong Whitelist Openness | Nhìn thanh Taskbar Windows, bấm **"Yes to all"** trên cửa sổ *Openness Access* |
| TIA Portal báo lỗi `ALM 0086:000008` trên Win 11 | Dịch vụ ALM V6.0 cũ bị crash `0xc0000005` trên Win 11 24H2/25H2 | Cài nâng cấp **Automation License Manager V6.2 SP4+** và khởi động lại máy |
| Cài gói HSP báo lỗi `1730 / 1603` | Mở TIA Portal bằng quyền thường (chưa có Admin) | Click phải TIA Portal V18 → **Run as Administrator** rồi cài lại HSP |
| Khai báo OPC UA Custom Interface làm crash TIA V18 | Lỗi bộ nhớ Access Violation đặc hữu của TIA V18 | Bật **Standard SIMATIC Server Interface** trên CPU Properties và đọc trực tiếp `ns=3;s="<DB>"."<Tag>"` |
| Không thấy PLC trong PLCSIM Advanced sau khi copy | Windows bật OneDrive Known Folder Move đổi `Documents` sang `OneDrive\Documents` | Luôn dùng `[Environment]::GetFolderPath('MyDocuments')` thay vì `$env:USERPROFILE\Documents` |
| `node --test` báo thiếu `vitest` | Node.js v22+/v26 chạy trực tiếp TypeScript bằng module `node:test` có sẵn | Dùng `import { describe, it } from 'node:test'` và `node:assert/strict` |
| SCL báo lỗi hàng loạt `Tag not defined` trong `FB_PID_CTRL` | Đặt tên biến `Dt` trùng từ khóa kiểu dữ liệu `DT` (`DATE_AND_TIME`) trong SCL | Đổi tên biến sang `SampleTimeSec` (tránh mọi từ khóa `DT`, `AT`, `TO`, `OF`...) |
| Compile HW `CPU 1217C V4.6` báo `Password for confidential PLC configuration data` | TIA V18 bật sẵn bảo vệ cấu hình bảo mật trên firmware mới | Vào *CPU Properties → Protection of the PLC configuration data* để nhập mật khẩu hoặc bỏ tick trước khi Download |

---

*Tài liệu được biên soạn trực tiếp từ quá trình xây dựng thực tế dự án **GJS2501** trên Google Antigravity.*
