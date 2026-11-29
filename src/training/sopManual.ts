import type { FaceplateType, GjsScreenId, PlantState } from '../types/scada.ts';

export type Gjs3DCamPreset = 'full' | 'pcw' | 'exh' | 'top';

export interface SopStep {
  id: string;
  title: string;
  instruction: string;
  targetScreen: GjsScreenId;
  targetTag?: string;
  targetFaceplateType?: FaceplateType;
  camPreset: Gjs3DCamPreset;
  safetyNote?: string;
  checkDone: (plant: PlantState) => boolean;
}

export interface SopManual {
  id: string;
  code: string;
  system: 'PCW' | 'EXH' | 'ALL';
  title: string;
  sourceRef: string;
  objective: string;
  camPreset: Gjs3DCamPreset;
  steps: SopStep[];
}

export const SOP_MANUALS: SopManual[] = [
  {
    id: 'sop-pcw-startup',
    code: 'SOP-01',
    system: 'PCW',
    title: 'Khởi động & Vận hành chuẩn hệ PCW Tầng 1 (P-601 · E-601 · TCV-10602)',
    sourceRef: 'GJS2501-P&ID-PCW-001 Rev 02 · TIA V18 FC_PCW [FC30]',
    objective:
      'Đưa bơm biến tần P-601 (24 m³/h @ 40 mH₂O) và van điều nhiệt TCV-10602 vào chế độ AUTO, duy trì DPT-10601 ≈ 4.5 bar và nhiệt độ cấp sau PHE TT-10602 ≈ 13 °C.',
    camPreset: 'pcw',
    steps: [
      {
        id: 's1-1',
        title: 'Kiểm tra công tắc REMOTE & tình trạng bơm P-601',
        instruction:
          'Mở Faceplate B1F_P601 (Fpl_VFD), xác nhận công tắc hiện trường B1F_P601_REM ở vị trí REMOTE và không có lỗi phần cứng VFD (Faulted = FALSE).',
        targetScreen: 'gjs_pcw',
        targetTag: 'B1F_P601',
        targetFaceplateType: 'Fpl_VFD',
        camPreset: 'pcw',
        safetyNote: 'Nếu công tắc ở LOCAL (phủ đỏ "Local"), lệnh SCADA bị khóa hoàn toàn bởi chân Inputs.Local của FB_VFDv01.',
        checkDone: (p) => p.equipment['B1F_P601'].remote && !p.equipment['B1F_P601'].faulted,
      },
      {
        id: 's1-2',
        title: 'Chuyển B1F_P601 sang chế độ AUTO (DPT-10601 PID)',
        instruction:
          'Trên Faceplate B1F_P601 chọn AUTO để PLC FC_PCW tự động chạy bơm theo vòng B1F_P601_PID (DPC-10601 SET 4.5 bar) và xác nhận DPT-10601 ≥ 3.8 bar.',
        targetScreen: 'gjs_pcw',
        targetTag: 'B1F_P601',
        targetFaceplateType: 'Fpl_VFD',
        camPreset: 'pcw',
        checkDone: (p) =>
          p.equipment['B1F_P601'].mode === 'AUTO' &&
          p.equipment['B1F_P601'].status === 'RUNNING' &&
          p.sensors['B1F_DPT10601'].pv >= 3.8,
      },
      {
        id: 's1-3',
        title: 'Bật AUTO van điều nhiệt TCV-10602 (Điều khiển TT-10602)',
        instruction:
          'Mở Faceplate B1F_TCV10602 (trên nhánh hồi nước lạnh CHWR từ cổng dưới-trái E-601), chuyển sang AUTO để PID giữ nhiệt độ cấp TT-10602 ≤ 16.0 °C.',
        targetScreen: 'gjs_pcw',
        targetTag: 'B1F_TCV10602',
        targetFaceplateType: 'Fpl_CVAL',
        camPreset: 'pcw',
        safetyNote: 'Theo bản vẽ P&ID-PCW-001, vòng PID nhiệt độ dùng cảm biến đầu ra PHE TT-10602 (không phải TT-10601 đường hồi).',
        checkDone: (p) =>
          p.valves['B1F_TCV10602'].mode === 'AUTO' && p.sensors['B1F_TT10602'].pv <= 16.0,
      },
      {
        id: 's1-4',
        title: 'Xác nhận lưu lượng cấp FIT-10601 & áp suất hút PIT-10601',
        instruction:
          'Kiểm tra lưu lượng cấp qua E-601 đạt FIT-10601 ≥ 15 m³/h và áp suất hút tại TK-601 / A-601 ổn định trong dải 1.5 – 3.5 bar.',
        targetScreen: 'gjs_pcw',
        targetTag: 'B1F_FIT10601',
        targetFaceplateType: 'Fpl_Sensor',
        camPreset: 'pcw',
        checkDone: (p) =>
          p.sensors['B1F_FIT10601'].pv >= 15.0 &&
          p.sensors['B1F_PIT10601'].pv >= 1.5 &&
          p.sensors['B1F_PIT10601'].pv <= 3.5,
      },
    ],
  },
  {
    id: 'sop-pcw-valves',
    code: 'SOP-02',
    system: 'PCW',
    title: 'Liên động áp suất hút & Van Bypass PCW (XV-10601..10604)',
    sourceRef: 'GJS2501-P&ID-PCW-001 (I-10602 / I-10603 / I-10604) · COHR2401 Standard',
    objective:
      'Đảm bảo các van xả áp XV-10601, cấp bù RO XV-10602 và hai van bypass lưu lượng tối thiểu XV-10603/04 hoạt động đúng chế độ bảo vệ đường ống.',
    camPreset: 'pcw',
    steps: [
      {
        id: 's2-1',
        title: 'Đặt van xả áp XV-10601 (→ Existing Manhole) ở chế độ AUTO',
        instruction:
          'Kiểm tra B1F_XV10601 ở chế độ AUTO (liên động I-10603: mở khi PIT-10601 > 3.5 bar, đóng lại khi < 2.8 bar) và đang đóng bình thường.',
        targetScreen: 'gjs_pcw',
        targetTag: 'B1F_XV10601',
        targetFaceplateType: 'Fpl_XVAL',
        camPreset: 'pcw',
        checkDone: (p) => p.valves['B1F_XV10601'].mode === 'AUTO' && !p.valves['B1F_XV10601'].openFB,
      },
      {
        id: 's2-2',
        title: 'Đặt van cấp bù RO XV-10602 (← DI Room) ở chế độ AUTO',
        instruction:
          'Kiểm tra B1F_XV10602 ở chế độ AUTO (liên động I-10602: tự mở cấp nước RO qua PRV-10607 vào bình giãn nở TK-601 khi PIT-10601 < 1.5 bar).',
        targetScreen: 'gjs_pcw',
        targetTag: 'B1F_XV10602',
        targetFaceplateType: 'Fpl_XVAL',
        camPreset: 'pcw',
        checkDone: (p) => p.valves['B1F_XV10602'].mode === 'AUTO',
      },
      {
        id: 's2-3',
        title: 'Kiểm tra cặp van bypass song song XV-10603 (AUTO) & XV-10604 (MANUAL)',
        instruction:
          'Đặt XV-10603 ở AUTO (tự mở khi lưu lượng FIT-10601 < 4.0 m³/h) và đảm bảo van tay XV-10604 đóng hoàn toàn để không thất thoát áp suất chênh DPT-10601.',
        targetScreen: 'gjs_pcw',
        targetTag: 'B1F_XV10603',
        targetFaceplateType: 'Fpl_XVAL',
        camPreset: 'pcw',
        safetyNote: 'Mở cưỡng bức cả XV-10603 & XV-10604 khi đang có tải sản xuất sẽ làm sụt DPT-10601 tại CMP Room.',
        checkDone: (p) => p.valves['B1F_XV10603'].mode === 'AUTO' && !p.valves['B1F_XV10604'].openFB,
      },
    ],
  },
  {
    id: 'sop-exh-ceiling',
    code: 'SOP-03',
    system: 'EXH',
    title: 'Vận hành Quạt thải trần FA-11002A & Lọc than hoạt tính F-11002A',
    sourceRef: 'GJS2501-P&ID-GEX-001 Rev 02 · TIA V18 FC_EXH [FC31]',
    objective:
      'Duy trì áp suất tĩnh âm đường ống gió thải trần 1600×850 quanh -800 Pa cho 4 phòng (CMP, Clean/Machine, Plating, PCBA) với lưu lượng thiết kế 73,116 m³/h.',
    camPreset: 'exh',
    steps: [
      {
        id: 's3-1',
        title: 'Kiểm tra REMOTE & chạy AUTO quạt thải trần FA-11002A',
        instruction:
          'Mở màn hình EXH, nhấp vào quạt FA-11002A (EL +4.2m), xác nhận REMOTE = TRUE, không Fault và đang RUNNING ở chế độ AUTO.',
        targetScreen: 'gjs_exh',
        targetTag: 'B1F_FA11002A',
        targetFaceplateType: 'Fpl_VFD',
        camPreset: 'exh',
        checkDone: (p) =>
          p.equipment['B1F_FA11002A'].remote &&
          p.equipment['B1F_FA11002A'].mode === 'AUTO' &&
          p.equipment['B1F_FA11002A'].status === 'RUNNING',
      },
      {
        id: 's3-2',
        title: 'Kiểm tra áp suất âm PIT-11003 đạt dải thiết kế (-1100 .. -600 Pa)',
        instruction:
          'Theo dõi cảm biến B1F_PIT11003 và vòng B1F_FA11002A_PID (SP = -800 Pa), đảm bảo áp suất âm duy trì ổn định dưới -600 Pa.',
        targetScreen: 'gjs_exh',
        targetTag: 'B1F_PIT11003',
        targetFaceplateType: 'Fpl_Sensor',
        camPreset: 'exh',
        checkDone: (p) => p.sensors['B1F_PIT11003'].pv <= -600 && p.sensors['B1F_PIT11003'].pv >= -1200,
      },
      {
        id: 's3-3',
        title: 'Giám sát độ nghẹt lọc than hoạt tính F-11002A (DPG-11005)',
        instruction:
          'Kiểm tra độ tắc lọc Carbon Filter F-11002A trong bảng Sandbox/Exh dưới 45% để tránh tổn thất áp suất vượt ngưỡng 700 Pa.',
        targetScreen: 'gjs_exh',
        camPreset: 'exh',
        safetyNote: 'Khi lọc than F-11002A tắc > 65%, ngay cả khi FA-11002A chạy 50 Hz vẫn khó giữ đủ áp âm -800 Pa.',
        checkDone: (p) => p.sandbox.carbonFilterClogPct <= 45,
      },
    ],
  },
  {
    id: 'sop-alarm-recovery',
    code: 'SOP-04',
    system: 'ALL',
    title: 'Quy trình khôi phục sự cố khẩn cấp & Xác nhận Alarm WinCC',
    sourceRef: 'COHR2401 WinCC 4-State Alarm Protocol',
    objective:
      'Xử lý triệt để các trạng thái FAULT thiết bị/cảm biến và thực hiện xác nhận cảnh báo (Acknowledge) theo tiêu chuẩn vận hành nhà máy bán dẫn.',
    camPreset: 'full',
    steps: [
      {
        id: 's4-1',
        title: 'Xóa toàn bộ lỗi phần cứng VFD & Van',
        instruction: 'Kiểm tra không còn thiết bị P-601, FA-11002A hay van TCV/XV nào ở trạng thái FAULTED.',
        targetScreen: 'gjs_pcw',
        camPreset: 'full',
        checkDone: (p) =>
          Object.values(p.equipment).every((e) => !e.faulted) &&
          Object.values(p.valves).every((v) => !v.faulted),
      },
      {
        id: 's4-2',
        title: 'Xác nhận không có cảm biến bị Override hoặc đứt dây',
        instruction: 'Đảm bảo tất cả 6 cảm biến analog (FIT/TT/PIT/DPT/PIT11003) đều ở chế độ đo thực (không Override, không FAULT).',
        targetScreen: 'gjs_io_diag',
        camPreset: 'full',
        checkDone: (p) => Object.values(p.sensors).every((s) => !s.faulted && !s.manualOverride),
      },
      {
        id: 's4-3',
        title: 'Mở bảng ALARM và nhấn Ack All',
        instruction: 'Chuyển sang màn hình ALARM và xác nhận (Acknowledge) tất cả cảnh báo đang còn tồn đọng.',
        targetScreen: 'gjs_alarms_online',
        camPreset: 'full',
        checkDone: (p) => p.alarms.filter((a) => !a.acknowledged).length === 0,
      },
    ],
  },
];
