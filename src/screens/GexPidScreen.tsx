import React from 'react';
import { useGjsStore } from '../store/gjsStore';

export const GexPidScreen: React.FC = () => {
  const plant = useGjsStore((s) => s.plant);
  const openFaceplate = useGjsStore((s) => s.openFaceplate);

  const fan = plant.vfds.B1F_FA11002A;
  const pit = plant.sensors.B1F_PIT11003;
  const pid = plant.pids.B1F_FA11002A_PID;
  const running = fan.runFb && fan.freqFbHz > 5;

  return (
    <div className="mx-auto max-w-7xl space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-bold text-white md:text-lg">
            P&amp;ID Hệ EXH / GEX — GJS2501-P&amp;ID-GEX-001 (Tầng 1 · Trần → Ngoài trời)
          </h2>
          <p className="text-xs text-slate-400">
            Quạt hút FA-11002A bố trí trên trần dọc tuyến ống thải tòa nhà, qua bộ lọc than hoạt tính F-11002A ra ngoài trời.
          </p>
        </div>
        <div className="flex items-center gap-2 text-[11px] font-mono">
          <span className="rounded bg-amber-500/15 px-2 py-1 text-amber-300">
            Duct Static: {pit.pv.toFixed(0)} Pa (SP {pid.setpoint.toFixed(0)} Pa)
          </span>
          <span className="rounded bg-emerald-500/15 px-2 py-1 text-emerald-300">
            FA-11002A: {fan.freqFbHz.toFixed(1)} Hz
          </span>
        </div>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-slate-800 bg-[#070d19] p-2 shadow-xl">
        <svg
          viewBox="0 0 1120 560"
          className="h-auto w-full min-w-[760px] select-none"
          role="img"
          aria-label="Sơ đồ P&ID hệ thống quạt hút khí thải GEX GJS2501"
        >
          {/* Indoor Ceiling Zone */}
          <rect x="16" y="16" width="560" height="528" rx="14" fill="#0d1729" stroke="#1e293b" strokeWidth="2" />
          <text x="34" y="42" fill="#fbbf24" fontSize="13" fontWeight="700">
            FLOOR 1 — CEILING EXHAUST DUCTWORK (INDOOR)
          </text>

          {/* Outdoor Discharge Zone */}
          <rect x="596" y="16" width="508" height="528" rx="14" fill="#0c1526" stroke="#334155" strokeWidth="2" strokeDasharray="8 6" />
          <text x="616" y="42" fill="#38bdf8" fontSize="13" fontWeight="700">
            CEILING / OUTDOOR EXHAUST PLATFORM (F-11002A + FA-11002A)
          </text>

          {/* 4 Production Branch Ducts */}
          {[
            { y: 120, room: 'CMP Room', duct: '1600×850 / ø650' },
            { y: 225, room: 'Clean & Machine Room', duct: 'ø550 / ø350' },
            { y: 330, room: 'Plating Room', duct: '1250×700 / ø450' },
            { y: 435, room: 'PCBA Room', duct: 'ø450' },
          ].map((z) => (
            <g key={z.room}>
              <rect x="38" y={z.y - 30} width="215" height="60" rx="10" fill="#132038" stroke="#334155" strokeWidth="1.5" />
              <text x="52" y={z.y - 4} fill="#f8fafc" fontSize="13" fontWeight="700">{z.room}</text>
              <text x="52" y={z.y + 16} fill="#94a3b8" fontSize="10" fontFamily="monospace">{z.duct} · VCD</text>
              <path d={`M 253 ${z.y} L 365 ${z.y}`} stroke="#d97706" strokeWidth="10" fill="none" />
              {running && (
                <path d={`M 253 ${z.y} L 365 ${z.y}`} stroke="#fde68a" strokeWidth="2.5" fill="none" className="animate-pipe-flow" />
              )}
            </g>
          ))}

          {/* Main Ceiling Header Collector -> Wall Penetration -> Filter -> Fan -> Stack */}
          <path d="M 365 120 L 365 435" stroke="#b45309" strokeWidth="16" fill="none" strokeLinecap="round" />
          <path d="M 365 265 L 665 265" stroke="#d97706" strokeWidth="18" fill="none" />
          <path d="M 795 265 L 875 265" stroke="#d97706" strokeWidth="16" fill="none" />
          <path d="M 965 265 L 1030 265 L 1030 95" stroke="#f59e0b" strokeWidth="16" fill="none" />

          {running && (
            <>
              <path d="M 365 265 L 665 265" stroke="#fef08a" strokeWidth="3" fill="none" className="animate-pipe-flow" />
              <path d="M 795 265 L 875 265" stroke="#fef08a" strokeWidth="3" fill="none" className="animate-pipe-flow" />
              <path d="M 965 265 L 1030 265 L 1030 95" stroke="#fef08a" strokeWidth="3" fill="none" className="animate-pipe-flow" />
            </>
          )}

          {/* Exhaust Discharge Plume */}
          <polygon points="1008,95 1052,95 1030,62" fill="#f59e0b" fillOpacity={running ? '0.85' : '0.25'} />
          <text x="1030" y="54" textAnchor="middle" fill="#fde68a" fontSize="11" fontWeight="700">
            OUTDOOR STACK
          </text>

          {/* Future Spare Branch (from P&ID GEX-001) */}
          <path d="M 625 265 L 625 430 L 820 430" stroke="#475569" strokeWidth="10" strokeDasharray="8 6" fill="none" />
          <rect x="820" y="395" width="190" height="70" rx="10" fill="#0f172a" stroke="#475569" strokeDasharray="5 4" />
          <text x="915" y="425" textAnchor="middle" fill="#64748b" fontSize="12" fontWeight="700">
            FUTURE SPARE FAN
          </text>
          <text x="915" y="444" textAnchor="middle" fill="#475569" fontSize="10">
            Blinded Duct + NRD Ready
          </text>

          {/* Activated Carbon Filter F-11002A */}
          <g>
            <rect x="665" y="210" width="130" height="110" rx="10" fill="#1e293b" stroke="#f59e0b" strokeWidth="2.5" />
            <line x1="690" y1="220" x2="690" y2="310" stroke="#fbbf24" strokeWidth="2" strokeDasharray="5 4" />
            <line x1="715" y1="220" x2="715" y2="310" stroke="#fbbf24" strokeWidth="2" strokeDasharray="5 4" />
            <line x1="740" y1="220" x2="740" y2="310" stroke="#fbbf24" strokeWidth="2" strokeDasharray="5 4" />
            <line x1="765" y1="220" x2="765" y2="310" stroke="#fbbf24" strokeWidth="2" strokeDasharray="5 4" />
            <text x="730" y="200" textAnchor="middle" fill="#ffffff" fontSize="12" fontWeight="700">
              F-11002A Carbon Filter
            </text>
            <text x="730" y="338" textAnchor="middle" fill="#94a3b8" fontSize="10">
              73,116 m³/h · Design dP 700 Pa
            </text>
          </g>

          {/* Local Gauges DPG-11005 & PG-11006 */}
          <g>
            <rect x="676" y="130" width="108" height="44" rx="8" fill="#0f172a" stroke="#64748b" />
            <text x="730" y="147" textAnchor="middle" fill="#94a3b8" fontSize="10">DPG-11005 (Local)</text>
            <text x="730" y="165" textAnchor="middle" fill="#fbbf24" fontSize="12" fontFamily="monospace" fontWeight="700">
              {plant.dpg11005Pa.toFixed(0)} Pa
            </text>
          </g>
          <g>
            <rect x="802" y="130" width="108" height="44" rx="8" fill="#0f172a" stroke="#64748b" />
            <text x="856" y="147" textAnchor="middle" fill="#94a3b8" fontSize="10">PG-11006 (Suction)</text>
            <text x="856" y="165" textAnchor="middle" fill="#38bdf8" fontSize="12" fontFamily="monospace" fontWeight="700">
              {plant.pg11006Pa.toFixed(0)} Pa
            </text>
          </g>

          {/* CLICKABLE: PIT-11003 Duct Pressure Transmitter */}
          <g className="cursor-pointer" onClick={() => openFaceplate('B1F_PIT11003')}>
            <line x1="470" y1="265" x2="470" y2="178" stroke="#38bdf8" strokeWidth="2" />
            <rect x="405" y="130" width="130" height="50" rx="8" fill="#0f172a" stroke="#f59e0b" strokeWidth="2" />
            <text x="470" y="148" textAnchor="middle" fill="#fcd34d" fontSize="10" fontWeight="700">
              PIT-11003 (%IW124)
            </text>
            <text x="470" y="169" textAnchor="middle" fill="#ffffff" fontSize="14" fontFamily="monospace" fontWeight="700">
              {pit.pv.toFixed(0)} Pa
            </text>
          </g>

          {/* CLICKABLE: FA-11002A VSD Exhaust Fan */}
          <g className="cursor-pointer" onClick={() => openFaceplate('B1F_FA11002A')}>
            <circle
              cx="920"
              cy="265"
              r="45"
              fill={fan.faulted ? '#991b1b' : running ? '#065f46' : '#1e293b'}
              stroke={fan.faulted ? '#f43f5e' : running ? '#10b981' : '#64748b'}
              strokeWidth="3.5"
            />
            <g className={running ? 'animate-fan-spin' : ''}>
              <path d="M 920 265 L 920 232 A 14 14 0 0 1 934 252 Z" fill="#e2e8f0" />
              <path d="M 920 265 L 952 272 A 14 14 0 0 1 928 286 Z" fill="#e2e8f0" />
              <path d="M 920 265 L 892 278 A 14 14 0 0 1 898 250 Z" fill="#e2e8f0" />
              <circle cx="920" cy="265" r="7" fill="#0f172a" stroke="#fff" strokeWidth="2" />
            </g>
            <text x="920" y="330" textAnchor="middle" fill="#ffffff" fontSize="13" fontWeight="700">
              FA-11002A (VSD)
            </text>
            <text x="920" y="347" textAnchor="middle" fill="#fbbf24" fontSize="12" fontFamily="monospace" fontWeight="700">
              {fan.freqFbHz.toFixed(1)} Hz · {fan.mode} · {fan.powerKw.toFixed(1)} kW
            </text>
            {!fan.remote && (
              <g>
                <rect x="884" y="252" width="72" height="26" rx="5" fill="#e11d48" />
                <text x="920" y="269" textAnchor="middle" fill="#fff" fontSize="12" fontWeight="700">LOCAL</text>
              </g>
            )}
          </g>
        </svg>
      </div>
    </div>
  );
};
