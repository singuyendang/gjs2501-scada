import React from 'react';
import { useGjsStore } from '../store/gjsStore.ts';
import {
  PidIconButton,
  PipeArrow,
  PipeCross,
  PipeSensorBadge,
  PipeTee,
  WinccPipeNetwork,
  WinccPumpSymbol,
  WinccValveSymbol,
} from '../components/scada/PidPrimitives.tsx';
import { StatusLegend } from '../components/scada/StatusLegend.tsx';

const StaticDialGaugeIcon: React.FC<{ x: number; y: number }> = ({ x, y }) => (
  <g transform={`translate(${x}, ${y})`}>
    <rect x={-3} y={-8} width={6} height={8} fill="#475569" stroke="#0f172a" strokeWidth={0.9} />
    <circle cx={0} cy={-16} r={9.5} fill="#e2e8f0" stroke="#0f172a" strokeWidth={1.3} />
    <circle cx={0} cy={-16} r={7.2} fill="#ffffff" stroke="#64748b" strokeWidth={0.8} />
    <line x1={-5} y1={-16} x2={-3.5} y2={-16} stroke="#334155" strokeWidth={0.8} />
    <line x1={5} y1={-16} x2={3.5} y2={-16} stroke="#334155" strokeWidth={0.8} />
    <line x1={0} y1={-21} x2={0} y2={-19.5} stroke="#334155" strokeWidth={0.8} />
    <line x1={0} y1={-16} x2={3.8} y2={-19.8} stroke="#dc2626" strokeWidth={1.2} />
    <circle cx={0} cy={-16} r={1.3} fill="#0f172a" />
  </g>
);

/**
 * Scr_GJS_PCW.Pdl — GJS2501 Floor-1 Indoor PCW Skid (100% COHR2401 B5PcwScreen visual & engineering DNA)
 *  - Bright Cyan (#00cfe8) PCW Supply from E-601 PHE -> TT-10601 -> FIT-10601 -> XV-10602 -> Floor 1 Production Tools
 *    + Parallel manual branches XV-10603 & XV-10604 + Auto over-pressure bypass XV-10601
 *  - Dark Teal (#009999) PCW Return -> TT-10602 -> A-601 Air Separator / TK-601 Expansion Tank -> P-601 VFD -> FLT-601 -> E-601
 *  - Chilled Water Secondary Loop through E-601 controlled by TCV-10602 (B1F_TCV10602_PID)
 */
export const GjsPcwScreen: React.FC = () => {
  const plant = useGjsStore((s) => s.plant);
  const openFaceplate = useGjsStore((s) => s.openFaceplate);

  const p601 = plant.equipment['B1F_P601'];
  const p601Run = p601.status === 'RUNNING';
  const xv01Open = plant.valves['B1F_XV10601'].openFB;
  const xv02Open = plant.valves['B1F_XV10602'].openFB;
  const xv03Open = plant.valves['B1F_XV10603'].openFB;
  const xv04Open = plant.valves['B1F_XV10604'].openFB;
  const tcvFlow = plant.valves['B1F_TCV10602'].positionPct > 2;

  return (
    <div className="p-2.5 md:p-3 space-y-2.5 pb-20 md:pb-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xs md:text-sm font-bold text-white font-mono">
            GJS2501 Floor 1 (Indoor Machine Room) · Process Cooling Water (`Scr_GJS_PCW.Pdl`)
          </h1>
          <p className="text-[10.5px] md:text-[11px] font-mono text-slate-400">
            DPT-10601 SP: {plant.pids['B1F_P601_PID'].sp.toFixed(2)} bar (PV: {plant.sensors['B1F_DPT10601'].pv.toFixed(2)}) ·
            TT-10601 SP: {plant.pids['B1F_TCV10602_PID'].sp.toFixed(1)} °C (PV: {plant.sensors['B1F_TT10601'].pv.toFixed(1)}) ·
            FIT-10601: {plant.sensors['B1F_FIT10601'].pv.toFixed(1)} m³/h ·
            PIT-10601: {plant.sensors['B1F_PIT10601'].pv.toFixed(2)} bar
          </p>
        </div>
        <StatusLegend />
      </div>

      {/* Authentic COHR2401 WinCC Gray Canvas (#bcc2cb) */}
      <div className="bg-[#bcc2cb] border-2 border-[#475569] rounded shadow-inner overflow-x-auto">
        <svg viewBox="0 0 1240 620" className="w-full min-w-[920px] h-auto select-none">
          {/* Floor Zone Divider */}
          <line x1={96} y1={246} x2={1210} y2={246} stroke="#475569" strokeWidth={1.2} strokeDasharray="4 4" />
          <text x={118} y={238} fill="#0f172a" fontSize="9" fontFamily="monospace" fontWeight="900">
            FLOOR 1 — PRODUCTION TOOL DISTRIBUTION (CLEAN / IMAGE / PCBA / CMP)
          </text>
          <text x={118} y={606} fill="#0f172a" fontSize="9" fontFamily="monospace" fontWeight="900">
            FLOOR 1 — INDOOR PCW MACHINE ROOM SKID (GJS2501)
          </text>

          {/* 1. PCW SUPPLY NETWORK (BRIGHT CYAN #00cfe8) */}
          <WinccPipeNetwork
            color="#00cfe8"
            strokeWidth={9}
            segments={[
              // E-601 upper-left outlet -> past TT-10601, FIT-10601, PIT-10601 -> split node x=178
              { d: 'M 410 342 L 178 342', flowing: p601Run && (xv02Open || xv01Open) },
              // UP x=178 -> XV-10602 Main Header -> Floor 1 Production Supply Header (y=58)
              { d: 'M 178 342 L 178 58 L 990 58', flowing: p601Run && xv02Open },
              // Over-pressure Relief Bypass Branch (XV-10601) from x=278, y=342 down to Return y=552
              { d: 'M 278 342 L 278 446', flowing: p601Run && xv01Open },
              // Parallel Manual Branch Isolation Valves XV-10603 (x=178) & XV-10604 (x=228)
              { d: 'M 178 342 L 178 446', flowing: p601Run && xv03Open },
              { d: 'M 178 398 L 228 398 L 228 446', flowing: p601Run && xv04Open },
            ]}
          />
          <WinccPipeNetwork
            color="#00cfe8"
            strokeWidth={6}
            segments={[
              { d: 'M 320 58 L 320 146 L 352 146 L 352 84', flowing: p601Run && xv02Open },
              { d: 'M 520 58 L 520 146 L 552 146 L 552 84', flowing: p601Run && xv02Open },
              { d: 'M 720 58 L 720 146 L 752 146 L 752 84', flowing: p601Run && xv02Open },
              { d: 'M 920 58 L 920 146 L 952 146 L 952 84', flowing: p601Run && xv02Open },
            ]}
          />
          <PipeTee x={178} y={342} color="#00cfe8" orientation="right" size={9} />
          <PipeTee x={278} y={342} color="#00cfe8" orientation="down" size={9} />
          <PipeTee x={178} y={398} color="#00cfe8" orientation="right" size={9} />

          {/* 2. PCW RETURN & PUMP LOOP NETWORK (DARK TEAL #009999) */}
          <WinccPipeNetwork
            color="#009999"
            strokeWidth={9}
            segments={[
              // Production Return Header (y=84) -> Left Return Drop (x=114) -> Bottom Return Header (y=552) -> UP to A-601 (x=900, y=382)
              { d: 'M 990 84 L 114 84 L 114 552 L 900 552 L 900 382', flowing: p601Run },
              // Below XV-10603, XV-10604 & XV-10601 bypass -> merge into Return Header y=552
              { d: 'M 178 446 L 178 490', flowing: p601Run && xv03Open },
              { d: 'M 228 446 L 228 490 L 114 490', flowing: p601Run && (xv03Open || xv04Open) },
              { d: 'M 278 446 L 278 552', flowing: p601Run && xv01Open },
              // TK-601 Expansion Tank Drop (x=1016) & Makeup Stub
              { d: 'M 1016 340 L 1016 382 L 900 382', flowing: p601Run },
              // A-601 (x=900, y=382) -> P-601 Right Suction (x=760, y=382)
              { d: 'M 900 382 L 760 382', flowing: p601Run },
              // P-601 Left Discharge (x=714, y=372) -> FLT-601 (x=590) -> E-601 Upper-Right Inlet (x=456, y=342)
              { d: 'M 714 372 L 660 372 L 660 342 L 456 342', flowing: p601Run },
              // Static overhead bypass loop around FLT-601 with static dial gauge (NO animation)
              { d: 'M 544 342 L 544 294 L 614 294 L 614 342', flowing: false },
            ]}
          />
          <PipeTee x={114} y={490} color="#009999" orientation="right" size={9} />
          <PipeTee x={178} y={490} color="#009999" orientation="up" size={9} />
          <PipeTee x={278} y={552} color="#009999" orientation="up" size={9} />
          <PipeTee x={544} y={342} color="#009999" orientation="up" size={9} />
          <PipeTee x={614} y={342} color="#009999" orientation="up" size={9} />
          <PipeCross x={900} y={382} color="#009999" size={9} />

          {/* 2B. CHW RETURN PIPELINE (BRIGHT CYAN #00cfe8) & CHW SUPPLY (DARK TEAL #009999) THROUGH E-601 */}
          <line x1={100} y1={418} x2={128} y2={418} stroke="#bcc2cb" strokeWidth={15.5} />
          <line x1={264} y1={418} x2={292} y2={418} stroke="#bcc2cb" strokeWidth={15.5} />
          <WinccPipeNetwork
            color="#00cfe8"
            strokeWidth={8}
            segments={[{ d: 'M 410 386 L 348 386 L 348 518 L 62 518', flowing: tcvFlow }]}
          />
          <line x1={100} y1={582} x2={128} y2={582} stroke="#bcc2cb" strokeWidth={15.5} />
          <WinccPipeNetwork
            color="#009999"
            strokeWidth={8}
            segments={[{ d: 'M 62 582 L 486 582 L 486 386 L 456 386', flowing: tcvFlow }]}
          />

          {/* 3. FLOOR 1 PRODUCTION TOOL BRANCH CARDS */}
          {[
            { x: 336, title: 'CLEAN ROOM', sub: 'PCW Branch 1' },
            { x: 536, title: 'IMAGE ROOM', sub: 'PCW Branch 2' },
            { x: 736, title: 'PCBA ROOM', sub: 'PCW Branch 3' },
            { x: 936, title: 'CMP ROOM', sub: 'PCW Branch 4' },
          ].map((b) => (
            <g key={b.title} transform={`translate(${b.x - 56}, 158)`}>
              <rect x={0} y={0} width={112} height={36} rx={3} fill="#f8fafc" stroke="#334155" strokeWidth={1.1} />
              <text x={56} y={15} textAnchor="middle" fill="#0f172a" fontSize="8" fontFamily="monospace" fontWeight="900">
                {b.title}
              </text>
              <text x={56} y={27} textAnchor="middle" fill="#334155" fontSize="7" fontFamily="monospace" fontWeight="700">
                {b.sub}
              </text>
            </g>
          ))}

          {/* Pipe Flow Arrows & Edge Labels */}
          <PipeArrow x={436} y={58} dir="right" active={p601Run && xv02Open} />
          <PipeArrow x={436} y={84} dir="left" active={p601Run} />
          <PipeArrow x={580} y={552} dir="right" active={p601Run} />
          <PipeArrow x={830} y={382} dir="left" active={p601Run} />
          <PipeArrow x={200} y={518} dir="left" active={tcvFlow} />
          <PipeArrow x={200} y={582} dir="right" active={tcvFlow} />

          <text x={8} y={506} fill="#0f172a" fontSize="7" fontFamily="monospace" fontWeight="900">CHW RETURN</text>
          <text x={8} y={515} fill="#334155" fontSize="6.5" fontFamily="monospace" fontWeight="700">TO CHILLER</text>
          <text x={8} y={572} fill="#0f172a" fontSize="7" fontFamily="monospace" fontWeight="900">CHW SUPPLY</text>
          <text x={8} y={581} fill="#334155" fontSize="6.5" fontFamily="monospace" fontWeight="700">FROM CHILLER</text>

          {/* 4. REAL COHR2401 EQUIPMENT IMAGES: E-601 PHE & FLT-601 BAG FILTER */}
          <image href="/scada/HE.png" x={410} y={326} width={46} height={74} preserveAspectRatio="xMidYMid meet" />
          <text x={433} y={412} textAnchor="middle" fill="#0f172a" fontSize="9" fontFamily="monospace" fontWeight="900">
            E-601 (PHE)
          </text>

          <image href="/scada/Filter.png" x={560} y={312} width={38} height={60} preserveAspectRatio="xMidYMid meet" />
          <text x={579} y={382} textAnchor="middle" fill="#0f172a" fontSize="8.5" fontFamily="monospace" fontWeight="900">
            FLT-601
          </text>
          <StaticDialGaugeIcon x={579} y={294} />

          {/* 5. AIR SEPARATOR A-601 & EXPANSION TANK TK-601 */}
          <g transform="translate(900, 382)">
            <rect x={-14} y={-22} width={28} height={42} rx={10} fill="#e2e8f0" stroke="#0f172a" strokeWidth={1.3} />
            <rect x={-9} y={-18} width={5} height={32} rx={2} fill="#ffffff" opacity={0.65} />
            <rect x={-4} y={-27} width={8} height={5} fill="#64748b" stroke="#0f172a" strokeWidth={1} />
            <text x={0} y={-40} textAnchor="middle" fill="#0f172a" fontSize="8.5" fontFamily="monospace" fontWeight="900">
              A-601
            </text>
            <text x={0} y={-31} textAnchor="middle" fill="#334155" fontSize="6.5" fontFamily="monospace" fontWeight="800">
              AIR SEPARATOR
            </text>
          </g>

          <g transform="translate(1016, 308)">
            <rect x={-24} y={-24} width={48} height={68} rx={8} fill="#cbd5e1" stroke="#0f172a" strokeWidth={1.4} />
            <rect x={-18} y={-20} width={9} height={60} rx={3} fill="#f8fafc" opacity={0.65} />
            <line x1={-14} y1={44} x2={-14} y2={52} stroke="#334155" strokeWidth={3} />
            <line x1={14} y1={44} x2={14} y2={52} stroke="#334155" strokeWidth={3} />
            <text x={0} y={-2} textAnchor="middle" fill="#0f172a" fontSize="8.5" fontFamily="monospace" fontWeight="900">
              TK-601
            </text>
            <text x={0} y={8} textAnchor="middle" fill="#334155" fontSize="6.5" fontFamily="monospace" fontWeight="800">
              EXPANSION TANK
            </text>
            <text x={0} y={17} textAnchor="middle" fill="#334155" fontSize="6.5" fontFamily="monospace" fontWeight="800">
              1000 LITRES
            </text>
          </g>

          {/* 6. ACTIVE PCW PUMP P-601 (VFD, direction="left" matching B5PcwScreen!) + PID BUTTON */}
          <WinccPumpSymbol
            x={736}
            y={382}
            direction="left"
            unit={p601}
            shortTag="P-601 (VFD)"
            onClick={() => openFaceplate('Fpl_VFD', 'B1F_P601', 'Fpl_VFD · B1F_P601 (PCW Pump)')}
          />
          <PidIconButton
            x={796}
            y={316}
            label="P601-PID"
            labelSide="bottom"
            onClick={() => openFaceplate('Fpl_PID', 'B1F_P601_PID', 'Fpl_PID · B1F_P601_PID (DPT-10601)')}
          />

          {/* 7. VALVES (TCV-10602 + PID, XV-10602 Main, XV-10601 Bypass, XV-10603/04 Manual Only) */}
          <WinccValveSymbol
            x={380}
            y={386}
            valve={plant.valves['B1F_TCV10602']}
            shortLabel="TCV-10602"
            onClick={() => openFaceplate('Fpl_CVAL', 'B1F_TCV10602', 'Fpl_CVAL · B1F_TCV10602')}
          />
          <PidIconButton
            x={354}
            y={422}
            label="TCV-PID"
            labelSide="bottom"
            onClick={() => openFaceplate('Fpl_PID', 'B1F_TCV10602_PID', 'Fpl_PID · B1F_TCV10602_PID (TT-10601)')}
          />

          <WinccValveSymbol
            x={178}
            y={282}
            vertical
            valve={plant.valves['B1F_XV10602']}
            shortLabel="XV-10602"
            onClick={() => openFaceplate('Fpl_XVAL', 'B1F_XV10602', 'Fpl_XVAL · B1F_XV10602 (Main Supply)')}
          />
          <WinccValveSymbol
            x={278}
            y={446}
            vertical
            valve={plant.valves['B1F_XV10601']}
            shortLabel="XV-10601"
            onClick={() => openFaceplate('Fpl_XVAL', 'B1F_XV10601', 'Fpl_XVAL · B1F_XV10601 (Bypass Relief)')}
          />
          <WinccValveSymbol
            x={178}
            y={446}
            vertical
            valve={plant.valves['B1F_XV10603']}
            shortLabel="XV-10603"
            onClick={() => openFaceplate('Fpl_XVAL', 'B1F_XV10603', 'Fpl_XVAL · B1F_XV10603 (Manual Only)')}
          />
          <WinccValveSymbol
            x={228}
            y={446}
            vertical
            valve={plant.valves['B1F_XV10604']}
            shortLabel="XV-10604"
            onClick={() => openFaceplate('Fpl_XVAL', 'B1F_XV10604', 'Fpl_XVAL · B1F_XV10604 (Manual Only)')}
          />

          {/* 8. PIPE-MOUNTED ANALOG TRANSMITTERS (COHR2401 PipeSensorBadge) */}
          <PipeSensorBadge
            x={356}
            y={342}
            sensor={plant.sensors['B1F_TT10601']}
            shortLabel="TT-10601"
            stemDir="top"
            labelPos="top"
            onClick={() => openFaceplate('Fpl_Sensor', 'B1F_TT10601', 'Fpl_TIT · B1F_TT10601 (Supply Temp)')}
          />
          <PipeSensorBadge
            x={252}
            y={342}
            sensor={plant.sensors['B1F_FIT10601']}
            shortLabel="FIT-10601"
            stemDir="top"
            labelPos="top"
            onClick={() => openFaceplate('Fpl_Sensor', 'B1F_FIT10601', 'Fpl_FIT · B1F_FIT10601 (Supply Flow)')}
          />
          <PipeSensorBadge
            x={236}
            y={58}
            sensor={plant.sensors['B1F_PIT10601']}
            shortLabel="PIT-10601"
            stemDir="top"
            labelPos="top"
            onClick={() => openFaceplate('Fpl_Sensor', 'B1F_PIT10601', 'Fpl_PIT · B1F_PIT10601 (Supply Press)')}
          />
          <PipeSensorBadge
            x={1060}
            y={71}
            sensor={plant.sensors['B1F_DPT10601']}
            shortLabel="DPT-10601"
            stemDir="right"
            labelPos="right"
            onClick={() => openFaceplate('Fpl_Sensor', 'B1F_DPT10601', 'Fpl_DPT · B1F_DPT10601 (Diff Press)')}
          />
          {/* DPT-10601 impulse lines connecting Supply (y=58) and Return (y=84) */}
          <line x1={990} y1={58} x2={1060} y2={58} stroke="#0f172a" strokeWidth={1.2} strokeDasharray="3 2" />
          <line x1={990} y1={84} x2={1060} y2={84} stroke="#0f172a" strokeWidth={1.2} strokeDasharray="3 2" />
          <line x1={1060} y1={58} x2={1060} y2={84} stroke="#0f172a" strokeWidth={1.2} />

          <PipeSensorBadge
            x={656}
            y={552}
            sensor={plant.sensors['B1F_TT10602']}
            shortLabel="TT-10602"
            stemDir="top"
            labelPos="top"
            onClick={() => openFaceplate('Fpl_Sensor', 'B1F_TT10602', 'Fpl_TIT · B1F_TT10602 (Return Temp)')}
          />
        </svg>
      </div>

      {/* Responsive Quick-Touch Operator Strip (Great for Mobile & Tablet alongside full P&ID) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 font-mono text-xs">
        <button
          onClick={() => openFaceplate('Fpl_VFD', 'B1F_P601', 'Fpl_VFD · B1F_P601')}
          className="p-2.5 rounded bg-[#101c30] border border-[#223552] hover:border-cyan-400 text-left cursor-pointer"
        >
          <div className="text-[10px] text-slate-400">P-601 VFD ({p601.mode})</div>
          <div className={`text-sm font-black ${p601.faulted ? 'text-red-400' : p601Run ? 'text-emerald-400' : 'text-slate-300'}`}>
            {p601.faulted ? 'FAULT' : `${p601.frequencyHz.toFixed(1)} Hz`}
          </div>
        </button>
        <button
          onClick={() => openFaceplate('Fpl_CVAL', 'B1F_TCV10602', 'Fpl_CVAL · B1F_TCV10602')}
          className="p-2.5 rounded bg-[#101c30] border border-[#223552] hover:border-cyan-400 text-left cursor-pointer"
        >
          <div className="text-[10px] text-slate-400">TCV-10602 ({plant.valves['B1F_TCV10602'].mode})</div>
          <div className="text-sm font-black text-cyan-300">{plant.valves['B1F_TCV10602'].positionPct.toFixed(0)}%</div>
        </button>
        {(['B1F_DPT10601', 'B1F_TT10601', 'B1F_FIT10601', 'B1F_PIT10601'] as const).map((t) => {
          const s = plant.sensors[t];
          return (
            <button
              key={t}
              onClick={() => openFaceplate('Fpl_Sensor', t, `Fpl_Sensor · ${t}`)}
              className="p-2.5 rounded bg-[#101c30] border border-[#223552] hover:border-cyan-400 text-left cursor-pointer"
            >
              <div className="text-[10px] text-slate-400">{t.replace('B1F_', '')}</div>
              <div className={`text-sm font-black ${s.faulted ? 'text-red-400' : 'text-emerald-300'}`}>
                {s.faulted ? 'FAULT' : `${s.pv.toFixed(s.decimals)} ${s.unit}`}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
