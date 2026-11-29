# PLC + Web SCADA Starter Kit (COHR2401 & GJS2501 Standard)

Thư mục mẫu chuẩn hóa dành cho **kỹ sư tự động hóa** hoặc **người mới dùng Google Antigravity**: chỉ cần **copy nguyên thư mục này**, đổi tên thành mã dự án mới (ví dụ `ABC2601`), thả hồ sơ đầu vào vào `docs/`, mở bằng Antigravity và chạy theo bộ câu lệnh trong `PROMPT_PLAYBOOK.md` để tạo ngay một dự án **TIA Portal V18 PLC + Web SCADA 2D/3D/SOP/Challenges** hoàn chỉnh!

---

## Cấu trúc thư mục mẫu (Template Layout)

```text
PLC_SCADA_STARTER_KIT/
├── .agents/
│   ├── rules/
│   │   └── plc-scada-standards.md     ← Luật bắt buộc (Antigravity tự đọc mỗi phiên!)
│   └── skills/
│       └── tia-openness-scada/
│           └── SKILL.md               ← Kinh nghiệm đã kiểm chứng từ COHR2401 & GJS2501
├── docs/
│   └── INPUT_CHECKLIST.md             ← Thả BOQ, IO List, P&ID PDF, Layout vào đây!
├── templates/
│   └── plc/
│       ├── udts/                      ← UDT chuẩn (RunTime, Sensor, Control)
│       ├── FB_Equipment/              ← 4 FB chuẩn (FB_VFDv01, FB_CVALv01, FB_XVALv01, FB_ANALOGv01)
│       ├── BuildTiaTemplate.cs        ← Tool C# TIA V18 Openness (tự tạo Cert OPC UA & compile 0 lỗi)
│       └── generate_plc_xmls.template.mjs ← Script sinh XML LAD/FBD chuẩn COHR2401
├── PROMPT_PLAYBOOK.md                 ← Bộ câu prompt copy-paste từng bước (từ A → Z)
└── README.md                          ← Tài liệu này
```

---

## Quy trình 4 bước cho người mới (Quick Start)

1. **Copy thư mục** `PLC_SCADA_STARTER_KIT/` → đặt tên dự án mới (ví dụ `XYZ2601/`).
2. **Bỏ tài liệu dự án** vào `XYZ2601/docs/` theo hướng dẫn trong [`docs/INPUT_CHECKLIST.md`](./docs/INPUT_CHECKLIST.md):
   - File Excel BOQ thiết bị điều khiển (PLC, IO modules, VFD, Valve...).
   - File Excel IO List (địa chỉ `%I / %Q / %IW / %QW`, tag name).
   - Các file **P&ID PDF** (bắt buộc để AI đọc chính xác chiều dòng chảy & cổng vào/ra!).
   - File Layout mặt bằng (nếu có).
3. **Mở thư mục `XYZ2601/` bằng Google Antigravity**.
   - Nhờ `.agents/rules/plc-scada-standards.md` và `.agents/skills/tia-openness-scada/SKILL.md` có sẵn bên trong, Antigravity sẽ **tự động hiểu toàn bộ chuẩn kỹ thuật COHR2401/GJS2501** mà bạn không cần giải thích lại!
4. **Mở `PROMPT_PLAYBOOK.md`**, copy từng câu Prompt từ Bước 0 → Bước 4 để xây dựng PLC TIA V18, Web SCADA 2D/3D/SOP/Challenges, kiểm thử tự động và xuất bản lên GitHub + Vercel!
