import React from 'react';
import { useGjsStore } from '../store/gjsStore.ts';
import {
  PidIconButton,
  PipeArrow,
  PipeSensorBadge,
  PipeTee,
  WinccPipeNetwork,
  WinccPumpSymbol,
  WinccValveSymbol,
} from '../components/scada/PidPrimitives.tsx';
import { StatusLegend } from '../components/scada/StatusLegend.tsx';

/**
 * Static mechanical dial differential-pressure gauge (DPG-10501) on FLT-601 overhead bypass loop
 * — identical to COHR2401 B5PcwScreen.tsx StaticDialGaugeIcon.
 */
const StaticDialGaugeIcon: React.FC<{ x: number; y: number; label?: string }> = ({ x, y, label }) => (
  <g transform={`translate(${x}, ${y})`}>
    <rect x={-3} y={-8} width={6} height={8} fill="#475569" stroke="#0f172a" strokeWidth={0.9} />
    <circle cx={0} cy={-16} r={9.5} fill="#e2e8f0" stroke="#0f172a" strokeWidth={1.3} />
    <circle cx={0} cy={-16} r={7.2} fill="#ffffff" stroke="#64748b" strokeWidth={0.8} />
    <line x1={-5} y1={-16} x2={-3.5} y2={-16} stroke="#334155" strokeWidth={0.8} />
    <line x1={5} y1={-16} x2={3.5} y2={-16} stroke="#334155" strokeWidth={0.8} />
    <line x1={0} y1={-21} x2={0} y2={-19.5} stroke="#334155" strokeWidth={0.8} />
    <line x1={0} y1={-16} x2={3.8} y2={-19.8} stroke="#dc2626" strokeWidth={1.2} />
    <circle cx={0} cy={-16} r={1.3} fill="#0f172a" />
    {label && (
      <text x={0} y={-29} textAnchor="middle" fill="#0f172a" fontSize="7" fontFamily="monospace" fontWeight="900">
        {label}
      </text>
    )}
  </g>
);

/**
 * Scr_GJS_PCW.Pdl — Floor-1 Indoor PCW Skid Screen
 *  100% Faithful to BOTH GJS2501-P&ID-PCW-001 (Rev 02) AND COHR2401 B5PcwScreen.tsx:
 *   - Machine Room flow runs RIGHT -> LEFT:
 *       RO Water Supply (DI Room) -> PRV-10607 -> XV-10602 (Makeup) -> TK-601 (1000L Exp Tank)
 *       -> PIT-10601 -> A-601 (Air Separator) -> P-601 (direction="left", 24 m3/h @ 40 mH2O)
 *       -> FLT-601 (Cartridge Vertical + DPG-10501 bypass) -> E-601 UPPER-RIGHT PCW INLET
 *   - Drain Relief Line tees off suction return riser -> XV-10601 -> EXISTING MANHOLE
 *   - E-601 (458 kW, 30/13 °C, CHW 7/12 °C):
 *       UPPER-RIGHT = PCW Warm In (from FLT-601) · UPPER-LEFT = PCW Cold Out -> TT-10602 -> FIT-10601 -> Split
 *       LOWER-RIGHT = CHWS In (FROM CHWS, DN125) · LOWER-LEFT = CHWR Out -> TCV-10602 (controlled by TT-10602) -> TO CHWR
 *   - Left Split Node AFTER FIT-10601:
 *       UP -> Floor-1 Production Areas (Machine/Clean/Image/PCBA/Hallway) + CMP Room (DPT-10601 SET 4.5 BARG & TT-10601)
 *       DOWN -> 2 Parallel Bypass Valves XV-10603 & XV-10604 (Bright Cyan ABOVE, Dark Teal BELOW -> Main PCWR Return!)
 */
export const GjsPcwScreen: React.FC = () => {
  const plant = useGjsStore((s) => s.plant);
  const openFaceplate = useGjsStore((s) => s.openFaceplate);

  const p601 = plant.equipment['B1F_P601'];
  const p601Run = p601.status === 'RUNNING';
  const xvDrainOpen = plant.valves['B1F_XV10601'].openFB;
  const xvMakeupOpen = plant.valves['B1F_XV10602'].openFB;
  const xv03Open = plant.valves['B1F_XV10603'].openFB;
  const xv04Open = plant.valves['B1F_XV10604'].openFB;
  const tcvFlow = plant.valves['B1F_TCV10602'].positionPct > 2;

  return (
    <div className="p-2 md:p-3 space-y-2 pb-16 [@media(max-height:540px)]:pb-3 md:pb-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xs md:text-sm font-bold text-white font-mono">
            GJS2501 Floor 1 (Indoor) · Process Cooling Water (`Scr_GJS_PCW.Pdl` · P&amp;ID-PCW-001 Rev 02)
          </h1>
          <p className="text-[10.5px] md:text-[11px] font-mono text-slate-400">
            DPT10601: {plant.sensors['B1F_DPT10601'].pv.toFixed(2)} bar (SP {plant.pids['B1F_P601_PID'].sp.toFixed(1)}) ·
            TT10602 Supply: {plant.sensors['B1F_TT10602'].pv.toFixed(1)} °C (SP {plant.pids['B1F_TCV10602_PID'].sp.toFixed(1)}) ·
            TT10601 Return: {plant.sensors['B1F_TT10601'].pv.toFixed(1)} °C ·
            FIT10601: {plant.sensors['B1F_FIT10601'].pv.toFixed(1)} m³/h ·
            PIT10601: {plant.sensors['B1F_PIT10601'].pv.toFixed(2)} bar
          </p>
        </div>
        <StatusLegend />
      </div>

      {/* Authentic COHR2401 WinCC Gray Canvas (#bcc2cb) */}
      <div className="bg-[#bcc2cb] border-2 border-[#475569] rounded shadow-inner overflow-x-auto">
        <svg viewBox="0 0 1320 710" className="w-full min-w-[660px] lg:min-w-[1000px] h-auto select-none">
          {/* Floor / Zone Divider Line */}
          <line x1={122} y1={302} x2={1295} y2={302} stroke="#475569" strokeWidth={1.2} strokeDasharray="5 4" />
          <text x={172} y={295} fill="#0f172a" fontSize="8.5" fontFamily="monospace" fontWeight="900">
            BUILDING FLOOR 1 — PRODUCTION CONSUMERS (CLEAN / CMP / IMAGE / PCBA / HALLWAY)
          </text>
          <text x={128} y={696} fill="#0f172a" fontSize="9" fontFamily="monospace" fontWeight="900">
            PCW MACHINE ROOM — FLOOR 1 INDOOR SKID (E-601 · FLT-601 · P-601 · A-601 · TK-601)
          </text>

          {/* =============================================================== */}
          {/* 1. PCW SUPPLY NETWORK (BRIGHT CYAN #00cfe8 — 9px / 6px)         */}
          {/* E-601 Upper-Left -> TT-10602 -> UP -> FIT-10601 -> Split (158): */}
          {/*   Branch UP -> Top Process Areas + CMP Room Bus                 */}
          {/*   Branch DOWN -> Parallel Bypass Valves XV-10603 & XV-10604     */}
          {/* =============================================================== */}
          <WinccPipeNetwork
            color="#00cfe8"
            strokeWidth={9}
            segments={[
              // E-601 Upper-Left Outlet -> TT-10602 -> UP past FIT-10601 -> Left to Split Node (x=158, y=342)
              { d: 'M 396 458 L 276 458 L 276 342 L 158 342', flowing: p601Run },
              // Branch 1 AFTER FIT-10601: UP x=158 -> Top Floor-1 Production Supply Header (PCWS-SS304-SCH10S-DN80)
              { d: 'M 158 342 L 158 32 L 1160 32', flowing: p601Run },
              // Lower Bus to CMP Room (y=188)
              { d: 'M 158 188 L 910 188', flowing: p601Run },
              // Branch 2 AFTER FIT-10601: Straight DOWN x=158 into XV-10603 (158,468) + 90° right to XV-10604 (214,468)
              { d: 'M 158 342 L 158 468', flowing: p601Run && xv03Open },
              { d: 'M 158 416 L 214 416 L 214 468', flowing: p601Run && xv04Open },
            ]}
          />
          {/* Thin Process Tool Supply Taps (6px Bright Cyan) */}
          <WinccPipeNetwork
            color="#00cfe8"
            strokeWidth={5.5}
            segments={[
              // Top Rooms: Scrubber A, Clean Room (Plasma/Sputter), Image Room (Exposure), PCBA (Oven C), Hallway (Laminator B)
              { d: 'M 220 32 L 220 94', flowing: p601Run },
              { d: 'M 380 32 L 380 94', flowing: p601Run },
              { d: 'M 490 32 L 490 94', flowing: p601Run },
              { d: 'M 680 32 L 680 94', flowing: p601Run },
              { d: 'M 870 32 L 870 94', flowing: p601Run },
              { d: 'M 1060 32 L 1060 94', flowing: p601Run },
              // CMP Room Tools (DI Temp Ctrl A, DI Temp Ctrl B, Dicing A)
              { d: 'M 480 188 L 480 242', flowing: p601Run },
              { d: 'M 630 188 L 630 242', flowing: p601Run },
              { d: 'M 780 188 L 780 242', flowing: p601Run },
            ]}
          />
          <PipeTee x={158} y={342} color="#00cfe8" orientation="right" size={9} />
          <PipeTee x={158} y={416} color="#00cfe8" orientation="right" size={9} />
          <PipeTee x={158} y={188} color="#00cfe8" orientation="right" size={9} />
          {[220, 380, 490, 680, 870, 1060].map((tx) => (
            <PipeTee key={`ts-${tx}`} x={tx} y={32} color="#00cfe8" orientation="down" size={7} />
          ))}
          {[480, 630, 780].map((tx) => (
            <PipeTee key={`cs-${tx}`} x={tx} y={188} color="#00cfe8" orientation="down" size={7} />
          ))}

          {/* =============================================================== */}
          {/* 2. PCW RETURN & PUMP SKID LOOP (DARK TEAL #009999 — 9px)        */}
          {/*  - Far-left PCWR Drop -> Bottom Header -> UP to Suction Header  */}
          {/*  - RIGHT -> LEFT: RO Makeup (XV-10602) -> TK-601 -> PIT-10601   */}
          {/*    -> A-601 -> P-601 (left) -> FLT-601 -> E-601 Upper-Right In!  */}
          {/* =============================================================== */}
          <WinccPipeNetwork
            color="#009999"
            strokeWidth={9}
            segments={[
              // Top Return Header -> Far-Left PCWR Drop (x=108) -> Bottom (y=666) -> UP at x=912 -> Suction Bus (y=468)
              { d: 'M 1160 50 L 108 50 L 108 666 L 912 666 L 912 468', flowing: p601Run },
              // CMP Room Return Bus (y=208 -> far-left x=108)
              { d: 'M 910 208 L 108 208', flowing: p601Run },
              // BELOW XV-10603 (158) & XV-10604 (214): STRICTLY Dark Teal -> Merge at y=518 -> Join Far-Left PCWR (x=108)!
              { d: 'M 158 468 L 158 518', flowing: p601Run && xv03Open },
              { d: 'M 214 468 L 214 518 L 108 518', flowing: p601Run && (xv03Open || xv04Open) },
              // RO Water Makeup Line: STRICTLY RIGHT -> LEFT from DI Room (x=1225) -> PRV-10607 -> XV-10602 -> Suction (x=912)
              { d: 'M 1225 468 L 912 468', flowing: xvMakeupOpen },
              // TK-601 Expansion Tank Drop into Suction Header (x=958)
              { d: 'M 958 430 L 958 468', flowing: p601Run || xvMakeupOpen },
              // Suction Bus: (912, 468) -> PIT-10601 -> A-601 -> Right Suction of Left-Facing P-601 (x=706, y=468)
              { d: 'M 912 468 L 706 468', flowing: p601Run },
              // Static overhead bypass over Air Separator A-601 (no animation)
              { d: 'M 766 468 L 766 428 L 832 428 L 832 468', flowing: false },
              // P-601 Top-Left Discharge (x=672, y=458) -> FLT-601 -> E-601 Upper-Right PCW Inlet (x=444, y=458)
              { d: 'M 672 458 L 444 458', flowing: p601Run },
              // Static overhead bypass over FLT-601 (carrying DPG-10501 mechanical dial gauge!)
              { d: 'M 522 458 L 522 406 L 592 406 L 592 458', flowing: false },
              // Drain Relief Line: Tees off Return Riser (912, 558) -> XV-10601 -> Existing Manhole (x=1086, y=622)
              { d: 'M 912 558 L 1086 558 L 1086 622', flowing: xvDrainOpen },
            ]}
          />
          {/* Thin Process Tool Return Taps (5.5px Dark Teal) */}
          <WinccPipeNetwork
            color="#009999"
            strokeWidth={5.5}
            segments={[
              { d: 'M 244 94 L 244 50', flowing: p601Run },
              { d: 'M 404 94 L 404 50', flowing: p601Run },
              { d: 'M 514 94 L 514 50', flowing: p601Run },
              { d: 'M 704 94 L 704 50', flowing: p601Run },
              { d: 'M 894 94 L 894 50', flowing: p601Run },
              { d: 'M 1084 94 L 1084 50', flowing: p601Run },
              { d: 'M 504 242 L 504 208', flowing: p601Run },
              { d: 'M 654 242 L 654 208', flowing: p601Run },
              { d: 'M 804 242 L 804 208', flowing: p601Run },
            ]}
          />
          <PipeTee x={108} y={208} color="#009999" orientation="right" size={9} />
          <PipeTee x={108} y={518} color="#009999" orientation="right" size={9} />
          <PipeTee x={158} y={518} color="#009999" orientation="up" size={9} />
          <PipeTee x={522} y={458} color="#009999" orientation="up" size={9} />
          <PipeTee x={592} y={458} color="#009999" orientation="up" size={9} />
          <PipeTee x={766} y={468} color="#009999" orientation="up" size={9} />
          <PipeTee x={832} y={468} color="#009999" orientation="up" size={9} />
          <PipeTee x={912} y={468} color="#009999" orientation="down" size={9} />
          <PipeTee x={912} y={558} color="#009999" orientation="right" size={9} />
          <PipeTee x={958} y={468} color="#009999" orientation="up" size={9} />

          {/* =============================================================== */}
          {/* 2B. SEPARATE CHW RETURN PIPELINE (BRIGHT CYAN #00cfe8 — OVER)   */}
          {/* E-601 Lower-Left -> TCV-10602 -> TO CHWR (DN125)                */}
          {/* =============================================================== */}
          <line x1={94} y1={574} x2={122} y2={574} stroke="#bcc2cb" strokeWidth={15.5} />
          <WinccPipeNetwork
            color="#00cfe8"
            strokeWidth={9}
            segments={[
              { d: 'M 396 500 L 368 500 L 368 574 L 94 574', flowing: tcvFlow },
            ]}
          />

          {/* =============================================================== */}
          {/* 2C. SEPARATE CHW SUPPLY PIPELINE (DARK TEAL #009999 — OVER)     */}
          {/* FROM CHWS (DN125) -> E-601 Lower-Right Inlet                    */}
          {/* =============================================================== */}
          <line x1={94} y1={616} x2={122} y2={616} stroke="#bcc2cb" strokeWidth={15.5} />
          <WinccPipeNetwork
            color="#009999"
            strokeWidth={9}
            segments={[
              { d: 'M 94 616 L 474 616 L 474 500 L 444 500', flowing: tcvFlow },
            ]}
          />

          {/* =============================================================== */}
          {/* 3. PROCESS AREA BOXES (EXACT GJS2501-P&ID-PCW-001 ROOMS)        */}
          {/* =============================================================== */}
          {[
            { x: 176, w: 112, room: 'MACHINE ROOM', tools: 'SCRUBBER A' },
            { x: 320, w: 248, room: 'CLEAN ROOM', tools: 'PLASMA A/B/C · SPUTTER A/B' },
            { x: 618, w: 148, room: 'IMAGE ROOM', tools: 'EXPOSURE A / B' },
            { x: 814, w: 136, room: 'PCBA ROOM', tools: 'OVEN C' },
            { x: 998, w: 148, room: 'HALLWAY', tools: 'LAMINATOR B' },
          ].map((rm) => (
            <g key={rm.room} transform={`translate(${rm.x}, 94)`}>
              <rect x={0} y={0} width={rm.w} height={42} rx={3} fill="#f8fafc" stroke="#334155" strokeWidth={1.3} />
              <rect x={0} y={0} width={rm.w} height={15} rx={2} fill="#1e293b" />
              <text x={rm.w / 2} y={10.5} textAnchor="middle" fill="#ffffff" fontSize="7.5" fontFamily="monospace" fontWeight="900">
                {rm.room}
              </text>
              <text x={rm.w / 2} y={31} textAnchor="middle" fill="#0f172a" fontSize="7" fontFamily="monospace" fontWeight="800">
                {rm.tools}
              </text>
            </g>
          ))}

          {/* CMP ROOM BOXES (Lower Bus: DI TEMP CTRL A/B · DICING A) */}
          {[
            { x: 430, w: 124, label: 'DI TEMP CTRL A' },
            { x: 580, w: 124, label: 'DI TEMP CTRL B' },
            { x: 730, w: 124, label: 'DICING A' },
          ].map((c) => (
            <g key={c.label} transform={`translate(${c.x}, 242)`}>
              <rect x={0} y={0} width={c.w} height={34} rx={3} fill="#f8fafc" stroke="#334155" strokeWidth={1.2} />
              <text x={c.w / 2} y={15} textAnchor="middle" fill="#0f172a" fontSize="7.5" fontFamily="monospace" fontWeight="900">
                {c.label}
              </text>
              <text x={c.w / 2} y={27} textAnchor="middle" fill="#475569" fontSize="6.5" fontFamily="monospace" fontWeight="800">
                CMP ROOM (BV-DN25)
              </text>
            </g>
          ))}

          {/* Pipe Flow Arrows & Boundary Labels */}
          <PipeArrow x={295} y={32} dir="right" active={p601Run} />
          <PipeArrow x={600} y={32} dir="right" active={p601Run} />
          <PipeArrow x={295} y={50} dir="left" active={p601Run} />
          <PipeArrow x={600} y={50} dir="left" active={p601Run} />
          <PipeArrow x={158} y={276} dir="up" active={p601Run} />
          <PipeArrow x={276} y={406} dir="up" active={p601Run} />
          <PipeArrow x={218} y={342} dir="left" active={p601Run} />
          <PipeArrow x={480} y={666} dir="right" active={p601Run} />
          <PipeArrow x={760} y={666} dir="right" active={p601Run} />
          <PipeArrow x={630} y={458} dir="left" active={p601Run} />
          <PipeArrow x={490} y={458} dir="left" active={p601Run} />
          <PipeArrow x={1098} y={468} dir="left" active={xvMakeupOpen} />
          <PipeArrow x={198} y={574} dir="left" active={tcvFlow} />
          <PipeArrow x={238} y={616} dir="right" active={tcvFlow} />

          {/* Boundary Port Callouts */}
          <text x={6} y={571} fill="#0f172a" fontSize="7" fontFamily="monospace" fontWeight="900">TO CHWR</text>
          <text x={6} y={581} fill="#334155" fontSize="6.5" fontFamily="monospace" fontWeight="700">DN125 · 12°C</text>
          <text x={6} y={613} fill="#0f172a" fontSize="7" fontFamily="monospace" fontWeight="900">FROM CHWS</text>
          <text x={6} y={623} fill="#334155" fontSize="6.5" fontFamily="monospace" fontWeight="700">DN125 · 7°C</text>

          <text x={1230} y={465} fill="#0f172a" fontSize="7.5" fontFamily="monospace" fontWeight="900">RO WATER</text>
          <text x={1230} y={475} fill="#334155" fontSize="6.5" fontFamily="monospace" fontWeight="800">FROM DI ROOM</text>

          {/* Existing Manhole Drain Box */}
          <g transform="translate(1038, 622)">
            <rect x={0} y={0} width={96} height={24} rx={3} fill="#cbd5e1" stroke="#334155" strokeWidth={1.3} />
            <text x={48} y={15} textAnchor="middle" fill="#0f172a" fontSize="7.5" fontFamily="monospace" fontWeight="900">
              EXISTING MANHOLE
            </text>
          </g>

          {/* Static PRV-10607 Symbol on RO Makeup Line */}
          <g transform="translate(1148, 468)">
            <polygon points="-9,-6 0,0 -9,6" fill="#94a3b8" stroke="#0f172a" strokeWidth={1.1} />
            <polygon points="9,-6 0,0 9,6" fill="#94a3b8" stroke="#0f172a" strokeWidth={1.1} />
            <path d="M -7,-13 A 7 7 0 0 1 7,-13 Z" fill="#e2e8f0" stroke="#0f172a" strokeWidth={1.1} />
            <line x1={0} y1={-13} x2={0} y2={0} stroke="#0f172a" strokeWidth={1.1} />
            <text x={0} y={-23} textAnchor="middle" fill="#0f172a" fontSize="7" fontFamily="monospace" fontWeight="900">
              PRV-10607
            </text>
          </g>

          {/* =============================================================== */}
          {/* 4. WINCC EQUIPMENT: E-601 (HE.png), FLT-601 (Filter.png),       */}
          {/*    A-601 Air Separator, TK-601 Expansion Tank 1000L             */}
          {/* =============================================================== */}
          <image href="/scada/HE.png" x={396} y={444} width={48} height={70} preserveAspectRatio="xMidYMid meet" />
          <text x={420} y={525} textAnchor="middle" fill="#0f172a" fontSize="8.5" fontFamily="monospace" fontWeight="900">
            E-601 (PHE)
          </text>
          <text x={420} y={535} textAnchor="middle" fill="#334155" fontSize="6.8" fontFamily="monospace" fontWeight="800">
            458 kW · 30/13°C
          </text>

          <image href="/scada/Filter.png" x={538} y={428} width={38} height={60} preserveAspectRatio="xMidYMid meet" />
          <text x={557} y={499} textAnchor="middle" fill="#0f172a" fontSize="8" fontFamily="monospace" fontWeight="900">
            FLT-601
          </text>
          <text x={557} y={508} textAnchor="middle" fill="#334155" fontSize="6.5" fontFamily="monospace" fontWeight="700">
            100 µm · 24 m³/h
          </text>
          <StaticDialGaugeIcon x={557} y={406} label="DPG-10501" />

          {/* A-601 Air Separator */}
          <g transform="translate(799, 468)">
            <rect x={-14} y={-20} width={28} height={40} rx={10} fill="#e2e8f0" stroke="#0f172a" strokeWidth={1.3} />
            <rect x={-9} y={-16} width={5} height={32} rx={2} fill="#ffffff" opacity={0.65} />
            <rect x={-4} y={-25} width={8} height={5} fill="#64748b" stroke="#0f172a" strokeWidth={1} />
            <text x={0} y={32} textAnchor="middle" fill="#0f172a" fontSize="8" fontFamily="monospace" fontWeight="900">
              A-601
            </text>
            <text x={0} y={41} textAnchor="middle" fill="#334155" fontSize="6.5" fontFamily="monospace" fontWeight="800">
              AIR SEPARATOR
            </text>
          </g>

          {/* TK-601 Expansion Tank 1000L */}
          <g transform="translate(958, 386)">
            <rect x={-23} y={-26} width={46} height={68} rx={10} fill="#cbd5e1" stroke="#0f172a" strokeWidth={1.4} />
            <rect x={-16} y={-21} width={9} height={58} rx={3} fill="#f8fafc" opacity={0.65} />
            <line x1={-14} y1={42} x2={-14} y2={49} stroke="#334155" strokeWidth={3} />
            <line x1={14} y1={42} x2={14} y2={49} stroke="#334155" strokeWidth={3} />
            <text x={0} y={-2} textAnchor="middle" fill="#0f172a" fontSize="8.5" fontFamily="monospace" fontWeight="900">
              TK-601
            </text>
            <text x={0} y={9} textAnchor="middle" fill="#334155" fontSize="6" fontFamily="monospace" fontWeight="800">
              EXPANSION TANK
            </text>
            <text x={0} y={18} textAnchor="middle" fill="#334155" fontSize="6" fontFamily="monospace" fontWeight="800">
              1000 LITRES
            </text>
          </g>

          {/* =============================================================== */}
          {/* 5. ACTIVE PCW PUMP P-601 (direction="left" — RIGHT->LEFT!)      */}
          {/* =============================================================== */}
          <WinccPumpSymbol
            x={688}
            y={468}
            direction="left"
            unit={p601}
            shortTag="P-601 (24 m³/h)"
            onClick={() => openFaceplate('Fpl_VFD', 'B1F_P601', 'Fpl_VFD · B1F_P601 (PCW Pump)')}
          />
          <PidIconButton
            x={688}
            y={548}
            label="PCW-PID (DPT10601)"
            labelSide="bottom"
            onClick={() => openFaceplate('Fpl_PID', 'B1F_P601_PID', 'Fpl_PID · B1F_P601_PID (DPT-10601)')}
          />

          {/* =============================================================== */}
          {/* 6. VALVES (100% MATCHING GJS2501-P&ID-PCW-001 & COHR2401 B5)    */}
          {/* =============================================================== */}
          {/* TCV-10602 inline on CHW Return from E-601 Lower-Left */}
          <WinccValveSymbol
            x={306}
            y={574}
            valve={plant.valves['B1F_TCV10602']}
            shortLabel="TCV-10602"
            onClick={() => openFaceplate('Fpl_CVAL', 'B1F_TCV10602', 'Fpl_CVAL · B1F_TCV10602')}
          />
          <PidIconButton
            x={248}
            y={574}
            label="TCV-PID"
            labelSide="bottom"
            onClick={() => openFaceplate('Fpl_PID', 'B1F_TCV10602_PID', 'Fpl_PID · B1F_TCV10602_PID (TT-10602)')}
          />

          {/* Parallel Supply->Return Bypass Valves XV-10603 & XV-10604 (Cyan above, Teal below!) */}
          <WinccValveSymbol
            x={158}
            y={468}
            valve={plant.valves['B1F_XV10603']}
            shortLabel=""
            vertical
            onClick={() => openFaceplate('Fpl_XVAL', 'B1F_XV10603', 'Fpl_XVAL · B1F_XV10603 (Min-Flow Bypass)')}
          />
          <text x={158} y={534} textAnchor="middle" fill="#0f172a" fontSize="7.5" fontFamily="monospace" fontWeight="900">
            XV-10603
          </text>

          <WinccValveSymbol
            x={214}
            y={468}
            valve={plant.valves['B1F_XV10604']}
            shortLabel=""
            vertical
            onClick={() => openFaceplate('Fpl_XVAL', 'B1F_XV10604', 'Fpl_XVAL · B1F_XV10604 (Manual Bypass)')}
          />
          <text x={214} y={534} textAnchor="middle" fill="#0f172a" fontSize="7.5" fontFamily="monospace" fontWeight="900">
            XV-10604
          </text>

          {/* XV-10602 RO Makeup Water Valve (RIGHT->LEFT from DI Room) */}
          <WinccValveSymbol
            x={1048}
            y={468}
            valve={plant.valves['B1F_XV10602']}
            shortLabel="XV-10602 (RO Makeup)"
            onClick={() => openFaceplate('Fpl_XVAL', 'B1F_XV10602', 'Fpl_XVAL · B1F_XV10602 (RO Makeup)')}
          />

          {/* XV-10601 Drain Relief Valve (Suction Header -> Existing Manhole) */}
          <WinccValveSymbol
            x={996}
            y={558}
            valve={plant.valves['B1F_XV10601']}
            shortLabel="XV-10601 (Drain)"
            onClick={() => openFaceplate('Fpl_XVAL', 'B1F_XV10601', 'Fpl_XVAL · B1F_XV10601 (Drain Relief)')}
          />

          {/* =============================================================== */}
          {/* 7. PIPE-MOUNTED SENSORS (EXACT P&ID ORDER & CONTROL LOOPS!)     */}
          {/* =============================================================== */}
          {/* Dashed impulse line from DPT-10601 across PCWS (188) and PCWR (208) */}
          <line x1={295} y1={188} x2={295} y2={208} stroke="#0f172a" strokeWidth={1.3} strokeDasharray="3 2" />
          <PipeSensorBadge
            x={295}
            y={188}
            sensor={plant.sensors['B1F_DPT10601']}
            shortLabel="DPT-10601"
            stemDir="top"
            labelPos="top"
            onClick={() => openFaceplate('Fpl_Sensor', 'B1F_DPT10601', 'Fpl_DPT · B1F_DPT10601 (DPC SET 4.5 bar)')}
          />
          <PipeSensorBadge
            x={295}
            y={208}
            sensor={plant.sensors['B1F_TT10601']}
            shortLabel="TT-10601 (RET)"
            stemDir="bottom"
            labelPos="bottom"
            onClick={() => openFaceplate('Fpl_Sensor', 'B1F_TT10601', 'Fpl_TIT · B1F_TT10601 (PCW Return Temp)')}
          />

          {/* E-601 Outlet: Hits TT-10602 FIRST (drives TCV-10602!), then turns UP through FIT-10601, THEN splits! */}
          <PipeSensorBadge
            x={344}
            y={458}
            sensor={plant.sensors['B1F_TT10602']}
            shortLabel="TT-10602 (SUP)"
            stemDir="top"
            labelPos="top"
            onClick={() => openFaceplate('Fpl_Sensor', 'B1F_TT10602', 'Fpl_TIT · B1F_TT10602 (TCV-10602 PID)')}
          />
          {/* Dashed control loop line TT-10602 -> TCV-10602 */}
          <path d="M 344 458 L 306 458 L 306 544" fill="none" stroke="#c026d3" strokeWidth={1.1} strokeDasharray="4 3" opacity={0.7} />

          <PipeSensorBadge
            x={276}
            y={380}
            sensor={plant.sensors['B1F_FIT10601']}
            shortLabel="FIT-10601"
            stemDir="right"
            labelPos="right"
            onClick={() => openFaceplate('Fpl_Sensor', 'B1F_FIT10601', 'Fpl_FIT · B1F_FIT10601 (Supply Flow)')}
          />

          {/* Suction Header Pressure Transmitter PIT-10601 (between TK-601 & A-601, drives XV-10601/02) */}
          <PipeSensorBadge
            x={870}
            y={468}
            sensor={plant.sensors['B1F_PIT10601']}
            shortLabel="PIT-10601"
            stemDir="top"
            labelPos="top"
            onClick={() => openFaceplate('Fpl_Sensor', 'B1F_PIT10601', 'Fpl_PIT · B1F_PIT10601 (XV-10601/02)')}
          />
        </svg>
      </div>

      {/* Responsive Quick-Touch Operator Cards (Mobile & Desktop) */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono text-xs">
        {[
          {
            label: 'P-601 VFD (DPT PID)',
            val: `${p601.frequencyHz.toFixed(1)} Hz · ${p601.mode}`,
            tone: p601.faulted ? 'text-red-400' : p601Run ? 'text-emerald-400' : 'text-slate-300',
            onClick: () => openFaceplate('Fpl_VFD', 'B1F_P601', 'Fpl_VFD · B1F_P601'),
          },
          {
            label: 'TCV-10602 (TT10602)',
            val: `${plant.valves['B1F_TCV10602'].positionPct.toFixed(0)}% · ${plant.sensors['B1F_TT10602'].pv.toFixed(1)}°C`,
            tone: 'text-cyan-300',
            onClick: () => openFaceplate('Fpl_CVAL', 'B1F_TCV10602', 'Fpl_CVAL · B1F_TCV10602'),
          },
          {
            label: 'XV-10601 Drain / XV-02 RO',
            val: `${xvDrainOpen ? 'OPEN' : 'CLS'} / ${xvMakeupOpen ? 'OPEN' : 'CLS'}`,
            tone: xvDrainOpen || xvMakeupOpen ? 'text-amber-300' : 'text-slate-300',
            onClick: () => openFaceplate('Fpl_XVAL', 'B1F_XV10602', 'Fpl_XVAL · B1F_XV10602 (RO Makeup)'),
          },
          {
            label: 'Bypass XV-10603 / 04',
            val: `${xv03Open ? 'OPEN' : 'CLS'} / ${xv04Open ? 'OPEN' : 'CLS'}`,
            tone: xv03Open || xv04Open ? 'text-amber-300' : 'text-slate-300',
            onClick: () => openFaceplate('Fpl_XVAL', 'B1F_XV10603', 'Fpl_XVAL · B1F_XV10603 (Min-Flow Bypass)'),
          },
        ].map((c) => (
          <button
            key={c.label}
            onClick={c.onClick}
            className="p-2.5 rounded bg-[#101c30] border border-[#223552] hover:border-cyan-400 text-left cursor-pointer"
          >
            <div className="text-[10px] text-slate-400 truncate">{c.label}</div>
            <div className={`text-sm font-black mt-0.5 ${c.tone}`}>{c.val}</div>
          </button>
        ))}
      </div>
    </div>
  );
};
