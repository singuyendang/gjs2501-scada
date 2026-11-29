import React from 'react';
import { useGjsStore } from '../store/gjsStore.ts';
import {
  PidIconButton,
  PipeArrow,
  PipeSensorBadge,
  PipeTee,
  SvgLocalOverlay,
  WinccPipeNetwork,
} from '../components/scada/PidPrimitives.tsx';
import { StatusLegend } from '../components/scada/StatusLegend.tsx';
import { statusColor } from '../components/scada/scadaColors.ts';
import { IndustrialFanSvg } from '../components/scada/IndustrialFanIcon.tsx';

/**
 * Scr_GJS_EXH.Pdl — Floor-1 Overhead Ceiling Exhaust (GEX) System (100% COHR2401 B5ExhaustScreen visual DNA)
 *  - Red Process Exhaust Ductwork (#dc2626) running along Floor-1 ceiling collecting 4 rooms:
 *      CMP Room, Clean & Machine Room, Plating Room, PCBA Room
 *  - Inline Carbon Filter F-11002A (with differential pressure gauge DPG-11005 & PG-11006)
 *  - Pipe-mounted Static Pressure Transmitter B1F_PIT11003 (-1000..1000 Pa)
 *  - Ceiling-mounted Exhaust Fan FA-11002A (VFD) + B1F_FA11002A_PID -> Vertical Roof Exhaust Stack
 */
export const GjsExhScreen: React.FC = () => {
  const plant = useGjsStore((s) => s.plant);
  const openFaceplate = useGjsStore((s) => s.openFaceplate);

  const fa = plant.equipment['B1F_FA11002A'];
  const pit = plant.sensors['B1F_PIT11003'];
  const pid = plant.pids['B1F_FA11002A_PID'];
  const isRun = fa.status === 'RUNNING';
  const isLocal = fa.remote === false;
  const col = statusColor(fa.status);
  // GJS2501-P&ID-GEX-001: F-11002A design ΔP 700 Pa @ 73,116 m³/h
  const filterDpPa = Math.round(140 + plant.sandbox.carbonFilterClogPct * 6.8 * (fa.frequencyHz / 50));

  return (
    <div className="p-2 md:p-3 space-y-2 pb-16 [@media(max-height:540px)]:pb-3 md:pb-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xs md:text-sm font-bold text-white font-mono">
            GJS2501 Floor 1 (Overhead Ceiling Duct) · General Exhaust System (`Scr_GJS_EXH.Pdl` · P&amp;ID-GEX-001 Rev 02)
          </h1>
          <p className="text-[10.5px] md:text-[11px] font-mono text-slate-400">
            Duct Static Press PIT-11003: {pit.pv.toFixed(0)} Pa (SP: {pid.sp.toFixed(0)} Pa · Range -2500..0 Pa) ·
            Ceiling Fan FA-11002A (73,116 m³/h): {fa.status} ({fa.frequencyHz.toFixed(1)} Hz · {fa.mode}) ·
            Carbon Filter F-11002A ΔP: {filterDpPa} Pa
          </p>
        </div>
        <StatusLegend />
      </div>

      {/* Authentic COHR2401 WinCC Gray Canvas (#bcc2cb) */}
      <div className="bg-[#bcc2cb] border-2 border-[#475569] rounded shadow-inner overflow-x-auto">
        <svg viewBox="0 0 1240 500" className="w-full min-w-[640px] lg:min-w-[900px] h-auto select-none">
          {/* Overhead Ceiling Structure Reference Line */}
          <rect x={28} y={32} width={1184} height={24} fill="#94a3b8" fillOpacity={0.35} stroke="#475569" strokeWidth={1} strokeDasharray="6 3" />
          <text x={44} y={48} fill="#0f172a" fontSize="9" fontFamily="monospace" fontWeight="900">
            BUILDING CEILING / OVERHEAD EXHAUST DUCT CORRIDOR (EL +4.20 m — FLOOR 1)
          </text>

          {/* RED PROCESS EXHAUST MAIN DUCT (#dc2626) */}
          <WinccPipeNetwork
            color="#dc2626"
            strokeWidth={11}
            segments={[
              // Main Ceiling Header collecting 4 Floor-1 rooms -> Carbon Filter F-11002A -> FA-11002A -> Roof Discharge Stack
              { d: 'M 72 210 L 748 210 L 748 168 L 1168 168 L 1168 62', flowing: isRun },
            ]}
          />
          {/* Branch Riser Ducts from Floor-1 Production Rooms up into Ceiling Main Header */}
          <WinccPipeNetwork
            color="#dc2626"
            strokeWidth={6.5}
            segments={[
              { d: 'M 140 344 L 140 210', flowing: isRun },
              { d: 'M 320 344 L 320 210', flowing: isRun },
              { d: 'M 500 344 L 500 210', flowing: isRun },
              { d: 'M 660 344 L 660 210', flowing: isRun },
            ]}
          />
          {[140, 320, 500, 660].map((bx) => (
            <PipeTee key={bx} x={bx} y={210} color="#dc2626" orientation="down" size={10} />
          ))}

          {/* Directional Flow Arrows along Ceiling Duct */}
          <PipeArrow x={230} y={210} dir="right" active={isRun} />
          <PipeArrow x={410} y={210} dir="right" active={isRun} />
          <PipeArrow x={580} y={210} dir="right" active={isRun} />
          <PipeArrow x={936} y={168} dir="right" active={isRun} />
          <PipeArrow x={1126} y={168} dir="right" active={isRun} />
          <PipeArrow x={1168} y={108} dir="up" active={isRun} />

          {/* Exhaust Stack Weather Cap */}
          <path d="M 1146 62 L 1168 44 L 1190 62 Z" fill="#475569" stroke="#0f172a" strokeWidth={1.4} />
          <text x={1114} y={76} textAnchor="end" fill="#0f172a" fontSize="8" fontFamily="monospace" fontWeight="900">
            OUTDOOR EXHAUST
          </text>
          <text x={1114} y={86} textAnchor="end" fill="#334155" fontSize="7" fontFamily="monospace" fontWeight="700">
            ROOF STACK
          </text>

          {/* 4 FLOOR-1 EXHAUST EXTRACTION ROOMS (Exact GJS2501-P&ID-GEX-001 Rev 02 rooms & airflows!) */}
          {[
            { x: 74, title: 'CMP ROOM (1600×850)', sub: 'Dicing · Wet Bench B · CMP A/B', flow: '4,260 m³/h' },
            { x: 254, title: 'CLEAN & MACHINE RM', sub: 'Oven A/B · Wet Bench A · Scrubber', flow: '9,820 m³/h' },
            { x: 434, title: 'PLATING ROOM (1250×700)', sub: 'Scrubbers Line A/B · Tank A', flow: '49,210 m³/h' },
            { x: 594, title: 'PCBA ROOM (Ø450)', sub: 'Reflow A · Oven C/D · Bench D', flow: '9,826 m³/h' },
          ].map((rm) => (
            <g key={rm.title} transform={`translate(${rm.x}, 344)`}>
              <rect x={0} y={0} width={132} height={62} rx={3} fill="#f8fafc" stroke="#334155" strokeWidth={1.3} />
              <rect x={0} y={0} width={132} height={17} rx={2} fill="#1e293b" />
              <text x={66} y={12} textAnchor="middle" fill="#ffffff" fontSize="7.5" fontFamily="monospace" fontWeight="900">
                {rm.title}
              </text>
              <text x={66} y={33} textAnchor="middle" fill="#0f172a" fontSize="7.5" fontFamily="monospace" fontWeight="800">
                {rm.sub}
              </text>
              <text x={66} y={48} textAnchor="middle" fill="#0369a1" fontSize="7.5" fontFamily="monospace" fontWeight="800">
                Design: {rm.flow}
              </text>
            </g>
          ))}

          {/* CARBON FILTER HOUSING F-11002A (Inline on Ceiling Duct) */}
          <g transform="translate(804, 128)">
            <rect x={0} y={0} width={96} height={80} rx={4} fill="#cbd5e1" stroke="#0f172a" strokeWidth={1.6} />
            {/* Activated Carbon Pleated Media */}
            <polyline points="14,10 26,70 38,10 50,70 62,10 74,70 84,10" fill="none" stroke="#334155" strokeWidth={2.2} />
            <text x={48} y={-18} textAnchor="middle" fill="#0f172a" fontSize="9.5" fontFamily="monospace" fontWeight="900">
              F-11002A
            </text>
            <text x={48} y={-7} textAnchor="middle" fill="#334155" fontSize="7.5" fontFamily="monospace" fontWeight="800">
              CARBON FILTER
            </text>
            {/* Differential Pressure Indicator DPG-11005 */}
            <rect x={16} y={86} width={64} height={18} rx={2} fill="#f8fafc" stroke="#334155" strokeWidth={1} />
            <text x={48} y={98} textAnchor="middle" fill="#0f172a" fontSize="8" fontFamily="monospace" fontWeight="900">
              ΔP {filterDpPa} Pa
            </text>
            <text x={48} y={114} textAnchor="middle" fill="#334155" fontSize="7" fontFamily="monospace" fontWeight="800">
              DPG-11005 / PG-11006
            </text>
          </g>

          {/* PIPE-MOUNTED DUCT STATIC PRESSURE TRANSMITTER B1F_PIT11003 */}
          <PipeSensorBadge
            x={716}
            y={210}
            sensor={pit}
            shortLabel="B1F_PIT11003"
            stemDir="top"
            labelPos="bottom"
            onClick={() => openFaceplate('Fpl_Sensor', 'B1F_PIT11003', 'Fpl_PIT_Pa · B1F_PIT11003')}
          />

          {/* CEILING EXHAUST FAN FA-11002A (Exact COHR2401 6-blade IndustrialFanSvg + PID button!) */}
          <g transform="translate(1024, 168)">
            <g
              data-scada-tag="B1F_FA11002A"
              onClick={isLocal ? undefined : () => openFaceplate('Fpl_VFD', 'B1F_FA11002A', 'Fpl_VFD · B1F_FA11002A')}
              className={isLocal ? 'cursor-not-allowed' : 'cursor-pointer group'}
            >
              <text x={0} y={-28} textAnchor="middle" fill="#0f172a" fontSize="10" fontFamily="monospace" fontWeight="900">
                FA-11002A
              </text>
              <IndustrialFanSvg x={0} y={0} radius={22} variant="exhaust" status={fa.status} faulted={fa.faulted} />

              <g transform="translate(-38, 26)">
                <rect x={0} y={0} width={11} height={14} fill={col} stroke="#0f172a" strokeWidth={0.9} />
                <text x={5.5} y={10.5} textAnchor="middle" fill="#0f172a" fontSize="8" fontFamily="monospace" fontWeight="900">
                  {isRun ? '1' : '0'}
                </text>
                <rect x={12} y={0} width={12} height={14} fill={fa.mode === 'AUTO' ? '#0284c7' : '#1e293b'} stroke="#0f172a" strokeWidth={0.9} />
                <text x={18} y={10.5} textAnchor="middle" fill="#ffffff" fontSize="8" fontFamily="monospace" fontWeight="900">
                  {fa.mode === 'AUTO' ? 'A' : 'M'}
                </text>
                <rect x={25} y={0} width={38} height={14} fill={fa.faulted ? '#ef4444' : '#4ade80'} stroke="#0f172a" strokeWidth={0.9} />
                <text x={44} y={10.5} textAnchor="middle" fill={fa.faulted ? '#ffffff' : '#052e16'} fontSize="8.5" fontFamily="monospace" fontWeight="900">
                  {fa.frequencyHz.toFixed(1)}
                </text>
                <text x={66} y={10.5} fill="#0f172a" fontSize="8" fontFamily="monospace" fontWeight="800">Hz</text>
              </g>
              {isLocal && <SvgLocalOverlay x={-39} y={-23} width={80} height={64} rx={4} />}
            </g>

            <PidIconButton
              x={54}
              y={-10}
              label="EXH-PID"
              labelSide="bottom"
              onClick={() => openFaceplate('Fpl_PID', 'B1F_FA11002A_PID', 'Fpl_PID · B1F_FA11002A_PID (PIT-11003)')}
            />
          </g>
        </svg>
      </div>

      {/* Responsive Quick-Touch Operator Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 font-mono text-xs">
        <button
          onClick={() => openFaceplate('Fpl_VFD', 'B1F_FA11002A', 'Fpl_VFD · B1F_FA11002A')}
          className="p-3 rounded bg-[#101c30] border border-[#223552] hover:border-cyan-400 text-left flex items-center justify-between cursor-pointer"
        >
          <div>
            <div className="text-[10px] text-slate-400">Ceiling Fan FA-11002A ({fa.mode})</div>
            <div className={`text-base font-black ${fa.faulted ? 'text-red-400' : isRun ? 'text-emerald-400' : 'text-slate-300'}`}>
              {fa.faulted ? 'FAULTED' : `${fa.frequencyHz.toFixed(1)} Hz · ${fa.status}`}
            </div>
          </div>
          <span className="px-2 py-1 rounded bg-slate-800 text-cyan-300 text-[10px] font-bold">Open Faceplate</span>
        </button>

        <button
          onClick={() => openFaceplate('Fpl_PID', 'B1F_FA11002A_PID', 'Fpl_PID · B1F_FA11002A_PID')}
          className="p-3 rounded bg-[#101c30] border border-[#223552] hover:border-cyan-400 text-left flex items-center justify-between cursor-pointer"
        >
          <div>
            <div className="text-[10px] text-slate-400">PID_Compact · B1F_FA11002A_PID</div>
            <div className="text-base font-black text-blue-300">SP {pid.sp.toFixed(0)} Pa · CV {pid.cvPct.toFixed(0)}%</div>
          </div>
          <span className="px-2 py-1 rounded bg-slate-800 text-blue-300 text-[10px] font-bold">Tune PID</span>
        </button>

        <button
          onClick={() => openFaceplate('Fpl_Sensor', 'B1F_PIT11003', 'Fpl_PIT_Pa · B1F_PIT11003')}
          className="p-3 rounded bg-[#101c30] border border-[#223552] hover:border-cyan-400 text-left flex items-center justify-between cursor-pointer"
        >
          <div>
            <div className="text-[10px] text-slate-400">Duct Static Pressure PIT-11003</div>
            <div className={`text-base font-black ${pit.faulted ? 'text-red-400' : 'text-emerald-300'}`}>
              {pit.faulted ? 'FAULT' : `${pit.pv.toFixed(0)} Pa`}
            </div>
          </div>
          <span className="px-2 py-1 rounded bg-slate-800 text-emerald-300 text-[10px] font-bold">Trend / Limits</span>
        </button>
      </div>
    </div>
  );
};
