import type { FaceplateType, GjsScreenId, PlantState } from '../types/scada.ts';
import type { Gjs3DCamPreset } from './sopManual.ts';

export interface ChallengeCriterion {
  id: string;
  label: string;
  check: (plant: PlantState) => boolean;
}

export interface TrainingChallenge {
  id: string;
  code: string;
  system: 'PCW' | 'EXH';
  title: string;
  durationSec: number;
  camPreset: Gjs3DCamPreset;
  scadaScreen: GjsScreenId;
  focusTag: string;
  focusFaceplateType: FaceplateType;
  scenarioDesc: string;
  expectedAction: string;
  injectFault: (base: PlantState) => PlantState;
  criteria: ChallengeCriterion[];
  applyReferenceFix: (plant: PlantState) => PlantState;
}

function cloneState(base: PlantState): PlantState {
  return structuredClone(base);
}

function ackAllAlarms(p: PlantState): void {
  p.alarms = p.alarms.map((a) => ({
    ...a,
    acknowledged: true,
    ackTime: a.ackTime ?? '00:00:00',
    state: a.active ? 'CAME_IN_ACK' : 'WENT_OUT_ACK',
  }));
}

export const TRAINING_CHALLENGES: TrainingChallenge[] = [
  {
    id: 'ch-pcw-pump-trip',
    code: 'CH-01',
    system: 'PCW',
    title: 'Bơm PCW P-601 bị Trip VFD & khóa công tắc LOCAL',
    durationSec: 240,
    camPreset: 'pcw',
    scadaScreen: 'gjs_pcw',
    focusTag: 'B1F_P601',
    focusFaceplateType: 'Fpl_VFD',
    scenarioDesc:
      'Sự cố điện áp khiến biến tần B1F_P601 bị Trip (FAULTED) và kỹ thuật viên ngoài tủ gạt công tắc B1F_P601_REM về LOCAL. Lưu lượng FIT-10601 và chênh áp DPT-10601 tụt về 0!',
    expectedAction:
      '1) Mở Sandbox → chuyển B1F_P601_REM từ LOCAL sang REMOTE (hoặc gỡ lớp phủ Local). 2) Mở Faceplate B1F_P601 → Clear Fault → chọn AUTO. 3) Đợi DPT-10601 ≥ 3.8 bar & FIT-10601 ≥ 16 m³/h, sau đó Ack All Alarm.',
    injectFault: (base) => {
      const p = cloneState(base);
      p.equipment.B1F_P601.faulted = true;
      p.equipment.B1F_P601.remote = false;
      p.equipment.B1F_P601.mode = 'MANUAL';
      p.equipment.B1F_P601.status = 'FAULTED';
      p.equipment.B1F_P601.frequencyHz = 0;
      p.sensors.B1F_FIT10601.pv = 0;
      p.sensors.B1F_DPT10601.pv = 0;
      return p;
    },
    criteria: [
      {
        id: 'c1-1',
        label: 'B1F_P601 ở REMOTE, đã xóa Fault và đang RUNNING (AUTO)',
        check: (p) =>
          p.equipment.B1F_P601.remote &&
          !p.equipment.B1F_P601.faulted &&
          p.equipment.B1F_P601.mode === 'AUTO' &&
          p.equipment.B1F_P601.status === 'RUNNING',
      },
      {
        id: 'c1-2',
        label: 'Chênh áp DPT-10601 ≥ 3.8 bar và lưu lượng FIT-10601 ≥ 16 m³/h',
        check: (p) => p.sensors.B1F_DPT10601.pv >= 3.8 && p.sensors.B1F_FIT10601.pv >= 16.0,
      },
      {
        id: 'c1-3',
        label: 'Không còn cảnh báo PCW chưa xác nhận (Unacknowledged = 0)',
        check: (p) => p.alarms.filter((a) => a.subsystem === 'pcw' && !a.acknowledged).length === 0,
      },
    ],
    applyReferenceFix: (plant) => {
      const p = cloneState(plant);
      p.equipment.B1F_P601.remote = true;
      p.equipment.B1F_P601.faulted = false;
      p.equipment.B1F_P601.status = 'STOPPED';
      p.equipment.B1F_P601.mode = 'AUTO';
      ackAllAlarms(p);
      return p;
    },
  },
  {
    id: 'ch-pcw-high-temp',
    code: 'CH-02',
    system: 'PCW',
    title: 'Quá nhiệt nước cấp PCW TT-10602 do TCV-10602 kẹt MANUAL 0%',
    durationSec: 240,
    camPreset: 'pcw',
    scadaScreen: 'gjs_pcw',
    focusTag: 'B1F_TCV10602',
    focusFaceplateType: 'Fpl_CVAL',
    scenarioDesc:
      'Van điều khiển nước lạnh CHWR B1F_TCV10602 bị để quên ở chế độ MANUAL 0% trong khi tải nhiệt các máy Cleanroom/CMP tăng lên 85%. Nhiệt độ cấp sau E-601 (TT-10602) tăng vọt vượt ngưỡng báo động!',
    expectedAction:
      '1) Nhấp van B1F_TCV10602 trên màn hình PCW → chuyển về AUTO (đảm bảo PID SP = 13.0 °C). 2) Chờ van mở > 45% kéo TT-10602 xuống ≤ 16.0 °C. 3) Xác nhận toàn bộ Alarm.',
    injectFault: (base) => {
      const p = cloneState(base);
      p.sandbox.pcwToolLoadPct = 85;
      p.valves.B1F_TCV10602.mode = 'MANUAL';
      p.valves.B1F_TCV10602.targetPct = 0;
      p.valves.B1F_TCV10602.positionPct = 0;
      p.sensors.B1F_TT10602.pv = 27.5;
      p.sensors.B1F_TT10601.pv = 36.2;
      return p;
    },
    criteria: [
      {
        id: 'c2-1',
        label: 'Van B1F_TCV10602 ở chế độ AUTO và mở ≥ 45%',
        check: (p) => p.valves.B1F_TCV10602.mode === 'AUTO' && p.valves.B1F_TCV10602.positionPct >= 45,
      },
      {
        id: 'c2-2',
        label: 'Nhiệt độ nước cấp sau PHE TT-10602 hạ về ≤ 16.0 °C',
        check: (p) => p.sensors.B1F_TT10602.pv <= 16.0,
      },
      {
        id: 'c2-3',
        label: 'Tất cả Alarm đã được Ack (Unacknowledged = 0)',
        check: (p) => p.alarms.filter((a) => !a.acknowledged).length === 0,
      },
    ],
    applyReferenceFix: (plant) => {
      const p = cloneState(plant);
      p.valves.B1F_TCV10602.mode = 'AUTO';
      p.pids.B1F_TCV10602_PID.sp = 13.0;
      ackAllAlarms(p);
      return p;
    },
  },
  {
    id: 'ch-pcw-valve-misop',
    code: 'CH-03',
    system: 'PCW',
    title: 'Mất áp hút PIT-10601 & sụt DPT do mở nhầm van xả XV-10601 + XV-10604',
    durationSec: 240,
    camPreset: 'pcw',
    scadaScreen: 'gjs_pcw',
    focusTag: 'B1F_XV10601',
    focusFaceplateType: 'Fpl_XVAL',
    scenarioDesc:
      'Thao tác sai khi bảo trì khiến van xả ra hố ga B1F_XV10601 bị mở cưỡng bức MANUAL OPEN và van bypass tay B1F_XV10604 cũng đang OPEN. Áp suất hút PIT-10601 tụt sâu báo động LLA và chênh áp DPT-10601 suy giảm!',
    expectedAction:
      '1) Mở Faceplate B1F_XV10601 → đóng van & trả về chế độ AUTO. 2) Mở Faceplate B1F_XV10604 → nhấn CLOSE. 3) Kiểm tra PIT-10601 hồi phục ≥ 1.7 bar & DPT-10601 ≥ 3.9 bar.',
    injectFault: (base) => {
      const p = cloneState(base);
      p.valves.B1F_XV10601.mode = 'MANUAL';
      p.valves.B1F_XV10601.cmdOpen = true;
      p.valves.B1F_XV10601.targetPct = 100;
      p.valves.B1F_XV10601.positionPct = 100;
      p.valves.B1F_XV10601.openFB = true;
      p.valves.B1F_XV10601.closeFB = false;

      p.valves.B1F_XV10604.cmdOpen = true;
      p.valves.B1F_XV10604.targetPct = 100;
      p.valves.B1F_XV10604.positionPct = 100;
      p.valves.B1F_XV10604.openFB = true;
      p.valves.B1F_XV10604.closeFB = false;

      p.sensors.B1F_PIT10601.pv = 0.72;
      p.sensors.B1F_DPT10601.pv = 3.1;
      return p;
    },
    criteria: [
      {
        id: 'c3-1',
        label: 'Van xả B1F_XV10601 ở chế độ AUTO và đã đóng hoàn toàn (closeFB)',
        check: (p) => p.valves.B1F_XV10601.mode === 'AUTO' && p.valves.B1F_XV10601.closeFB,
      },
      {
        id: 'c3-2',
        label: 'Van bypass tay B1F_XV10604 đã đóng hoàn toàn (closeFB)',
        check: (p) => p.valves.B1F_XV10604.closeFB,
      },
      {
        id: 'c3-3',
        label: 'Áp suất hút PIT-10601 ≥ 1.7 bar & chênh áp DPT-10601 ≥ 3.9 bar',
        check: (p) => p.sensors.B1F_PIT10601.pv >= 1.7 && p.sensors.B1F_DPT10601.pv >= 3.9,
      },
    ],
    applyReferenceFix: (plant) => {
      const p = cloneState(plant);
      p.valves.B1F_XV10601.mode = 'AUTO';
      p.valves.B1F_XV10601.cmdOpen = false;
      p.valves.B1F_XV10604.cmdOpen = false;
      ackAllAlarms(p);
      return p;
    },
  },
  {
    id: 'ch-exh-trip-clog',
    code: 'CH-04',
    system: 'EXH',
    title: 'Mất áp âm đường ống trần GEX (FA-11002A Trip + Tắc lọc than F-11002A)',
    durationSec: 240,
    camPreset: 'exh',
    scadaScreen: 'gjs_exh',
    focusTag: 'B1F_FA11002A',
    focusFaceplateType: 'Fpl_VFD',
    scenarioDesc:
      'Lọc than hoạt tính F-11002A bị nghẹt nặng (82%) làm quá tải và Trip biến tần quạt trần FA-11002A. Áp suất âm ống gió chính PIT-11003 mất hoàn toàn (0 Pa — Báo động HHA tại 4 phòng sản xuất)!',
    expectedAction:
      '1) Mở ngăn Sandbox → giảm Carbon Filter F-11002A Clog về ≤ 30% (thay lõi lọc). 2) Mở Faceplate B1F_FA11002A → Clear Fault → chọn AUTO. 3) Chờ PIT-11003 đạt ≤ -650 Pa và Ack All Alarm.',
    injectFault: (base) => {
      const p = cloneState(base);
      p.sandbox.carbonFilterClogPct = 82;
      p.equipment.B1F_FA11002A.faulted = true;
      p.equipment.B1F_FA11002A.status = 'FAULTED';
      p.equipment.B1F_FA11002A.frequencyHz = 0;
      p.sensors.B1F_PIT11003.pv = -20;
      return p;
    },
    criteria: [
      {
        id: 'c4-1',
        label: 'Quạt trần B1F_FA11002A đã xóa lỗi & đang RUNNING (AUTO)',
        check: (p) =>
          !p.equipment.B1F_FA11002A.faulted &&
          p.equipment.B1F_FA11002A.mode === 'AUTO' &&
          p.equipment.B1F_FA11002A.status === 'RUNNING',
      },
      {
        id: 'c4-2',
        label: 'Lọc than hoạt tính F-11002A đã thay/vệ sinh (Clog ≤ 35%)',
        check: (p) => p.sandbox.carbonFilterClogPct <= 35,
      },
      {
        id: 'c4-3',
        label: 'Áp suất âm ống gió PIT-11003 ≤ -650 Pa & đã Ack Alarm EXH',
        check: (p) =>
          p.sensors.B1F_PIT11003.pv <= -650 &&
          p.alarms.filter((a) => a.subsystem === 'exh' && !a.acknowledged).length === 0,
      },
    ],
    applyReferenceFix: (plant) => {
      const p = cloneState(plant);
      p.sandbox.carbonFilterClogPct = 18;
      p.equipment.B1F_FA11002A.faulted = false;
      p.equipment.B1F_FA11002A.status = 'STOPPED';
      p.equipment.B1F_FA11002A.mode = 'AUTO';
      ackAllAlarms(p);
      return p;
    },
  },
];
