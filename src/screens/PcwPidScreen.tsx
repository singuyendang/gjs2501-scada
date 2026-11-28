import React from 'react';
import { useGjsStore } from '../store/gjsStore';

export const PcwPidScreen: React.FC = () => {
  const plant = useGjsStore((s) => s.plant);
  const openFaceplate = useGjsStore((s) => s.openFaceplate);

  const p601 = plant.vfds.B1F_P601;
  const tcv = plant.cvals.B1F_TCV10602;
  const xv1 = plant.xvals.B1F_XV10601;
  const xv2 = plant.xvals.B1F_XV10602;
  const xv3 = plant.xvals.B1F_XV10603;
  const xv4 = plant.xvals.B1F_XV10604;

  const fit = plant.sensors.B1F_FIT10601;
  const tt1 = plant.sensors.B1F_TT10601;
  const pit1 = plant.sensors.B1F_PIT10601;
  const tt2 = plant.sensors.B1F_TT10602;
  const dpt1 = plant.sensors.B1F_DPT10601;

  const flowing = p601.runFb && xv2.openFb;

  return (
    <div className="mx-auto max-w-7xl space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-bold text-white md:text-lg">
            P&amp;ID Hệ PCW — GJS2501-P&amp;ID-PCW-001 (Tầng 1 · Trong nhà)
          </h2>
          <p className="text-xs text-slate-400">
            Chạm vào bất kỳ thiết bị hoặc cảm biến nào để mở Faceplate điều khiển &amp; chỉnh PID. Vuốt ngang trên điện thoại nếu cần.
          </p>
        </div>
        <div className="flex items-center gap-2 text-[11px] font-mono">
          <span className="rounded bg-cyan-500/15 px-2 py-1 text-cyan-300">
            PCW Supply {tt1.pv.toFixed(1)}°C
          </span>
          <span className="rounded bg-rose-500/15 px-2 py-1 text-rose-300">
            PCW Return {tt2.pv.toFixed(1)}°C
          </span>
        </div>
      </div>

      {/* Responsive Scrollable SVG Container */}
      <div className="overflow-x-auto rounded-2xl border border-slate-800 bg-[#070d19] p-2 shadow-xl">
        <svg
          viewBox="0 0 1120 620"
          className="h-auto w-full min-w-[760px] select-none"
          role="img"
          aria-label="Sơ đồ P&ID hệ thống nước làm mát PCW GJS2501"
        >
          {/* Background Zone Box: Indoor Machine Room */}
          <rect
            x="16"
            y="16"
            width="790"
            height="588"
            rx="14"
            fill="#0d1729"
            stroke="#1e293b"
            strokeWidth="2"
          />
          <text x="34" y="42" fill="#38bdf8" fontSize="13" fontWeight="700">
            FLOOR 1 — INDOOR MACHINE ROOM (PCW SKID)
          </text>

          {/* Downstream Production Rooms Box */}
          <rect
            x="826"
            y="16"
            width="278"
            height="588"
            rx="14"
            fill="#0c1526"
            stroke="#1e293b"
            strokeWidth="2"
          />
          <text x="844" y="42" fill="#94a3b8" fontSize="13" fontWeight="700">
            FLOOR 1 PRODUCTION TOOLS
          </text>

          {/* === PIPING === */}
          {/* CHW Supply & Return to E-601 */}
          <path d="M 55 150 L 185 150" stroke="#3b82f6" strokeWidth="6" fill="none" />
          <path
            d="M 55 150 L 185 150"
            stroke="#93c5fd"
            strokeWidth="2"
            fill="none"
            className={tcv.pvPct > 2 ? 'animate-pipe-flow' : ''}
          />
          <text x="32" y="138" fill="#60a5fa" fontSize="11" fontWeight="600">
            CHWS ({plant.chwsTempC.toFixed(1)}°C)
          </text>

          <path d="M 185 215 L 55 215" stroke="#2563eb" strokeWidth="6" fill="none" />
          <path
            d="M 185 215 L 55 215"
            stroke="#60a5fa"
            strokeWidth="2"
            fill="none"
            className={tcv.pvPct > 2 ? 'animate-pipe-flow' : ''}
          />
          <text x="32" y="236" fill="#60a5fa" fontSize="11" fontWeight="600">
            CHWR (12°C)
          </text>

          {/* PCW Return Header (Warm Red-Orange) from Production Rooms -> A-601 -> E-601 */}
          <path d="M 850 135 L 360 135 L 360 160 L 255 160" stroke="#f97316" strokeWidth="7" fill="none" />
          <path
            d="M 850 135 L 360 135 L 360 160 L 255 160"
            stroke="#fed7aa"
            strokeWidth="2.5"
            fill="none"
            className={flowing ? 'animate-pipe-flow' : ''}
          />

          {/* PCW Supply from E-601 -> P-601 -> FLT-601 -> XV-10602 -> Production */}
          <path d="M 255 220 L 315 220 L 315 350 L 375 350" stroke="#06b6d4" strokeWidth="7" fill="none" />
          <path d="M 435 350 L 525 350" stroke="#06b6d4" strokeWidth="7" fill="none" />
          <path d="M 595 350 L 850 350" stroke="#06b6d4" strokeWidth="7" fill="none" />
          {flowing && (
            <>
              <path d="M 255 220 L 315 220 L 315 350 L 850 350" stroke="#a5f3fc" strokeWidth="2.5" fill="none" className="animate-pipe-flow" />
            </>
          )}

          {/* High-Pressure Bypass Line (XV-10601) between Supply & Return */}
          <path d="M 650 350 L 650 135" stroke="#0ea5e9" strokeWidth="5" fill="none" strokeDasharray={xv1.openFb ? 'none' : '4 4'} />
          {xv1.openFb && (
            <path d="M 650 350 L 650 135" stroke="#bae6fd" strokeWidth="2" fill="none" className="animate-pipe-flow" />
          )}

          {/* Expansion Tank TK-601 Branch + RO Make-up (XV-10603) + Drain (XV-10604) */}
          <path d="M 315 350 L 315 470 L 210 470" stroke="#0284c7" strokeWidth="5" fill="none" />
          <path d="M 60 445 L 130 445" stroke="#38bdf8" strokeWidth="4" fill="none" />
          <text x="32" y="434" fill="#38bdf8" fontSize="10">RO Make-up</text>
          <path d="M 170 530 L 170 582 L 320 582" stroke="#64748b" strokeWidth="4" fill="none" />
          <text x="328" y="586" fill="#94a3b8" fontSize="10">To Existing Manhole</text>

          {/* === EQUIPMENT: E-601 PLATE HEAT EXCHANGER === */}
          <g>
            <rect x="185" y="130" width="70" height="110" rx="8" fill="#1e293b" stroke="#38bdf8" strokeWidth="2.5" />
            <line x1="202" y1="142" x2="202" y2="228" stroke="#475569" strokeWidth="2" />
            <line x1="220" y1="142" x2="220" y2="228" stroke="#475569" strokeWidth="2" />
            <line x1="238" y1="142" x2="238" y2="228" stroke="#475569" strokeWidth="2" />
            <text x="220" y="120" textAnchor="middle" fill="#e2e8f0" fontSize="12" fontWeight="700">E-601</text>
            <text x="220" y="258" textAnchor="middle" fill="#94a3b8" fontSize="10">PHE 458 kW</text>
          </g>

          {/* === EQUIPMENT: A-601 AIR SEPARATOR === */}
          <g>
            <rect x="435" y="102" width="44" height="66" rx="14" fill="#1e293b" stroke="#fb923c" strokeWidth="2" />
            <text x="457" y="95" textAnchor="middle" fill="#fed7aa" fontSize="11" fontWeight="700">A-601</text>
            <text x="457" y="182" textAnchor="middle" fill="#94a3b8" fontSize="9">Air Sep</text>
          </g>

          {/* === EQUIPMENT: FLT-601 CARTRIDGE FILTER === */}
          <g>
            <rect x="525" y="316" width="70" height="68" rx="8" fill="#1e293b" stroke="#22d3ee" strokeWidth="2" />
            <line x1="538" y1="326" x2="582" y2="374" stroke="#38bdf8" strokeWidth="1.5" strokeDasharray="4 3" />
            <line x1="582" y1="326" x2="538" y2="374" stroke="#38bdf8" strokeWidth="1.5" strokeDasharray="4 3" />
            <text x="560" y="308" textAnchor="middle" fill="#e2e8f0" fontSize="11" fontWeight="700">FLT-601</text>
            <text x="560" y="400" textAnchor="middle" fill="#94a3b8" fontSize="9">100 µm Filter</text>
          </g>

          {/* === EQUIPMENT: TK-601 EXPANSION TANK === */}
          <g>
            <rect x="130" y="425" width="80" height="105" rx="12" fill="#0f172a" stroke="#38bdf8" strokeWidth="2" />
            <rect
              x="133"
              y={428 + ((100 - plant.tankLevelPct) / 100) * 98}
              width="74"
              height={(plant.tankLevelPct / 100) * 98}
              rx="8"
              fill="#0284c7"
              fillOpacity="0.65"
            />
            <text x="170" y="416" textAnchor="middle" fill="#e2e8f0" fontSize="11" fontWeight="700">TK-601 (1000L)</text>
            <text x="170" y="485" textAnchor="middle" fill="#ffffff" fontSize="12" fontWeight="700">
              {plant.tankLevelPct.toFixed(0)}%
            </text>
          </g>

          {/* === CLICKABLE: P-601 VSD PUMP === */}
          <g className="cursor-pointer" onClick={() => openFaceplate('B1F_P601')}>
            <circle
              cx="405"
              cy="350"
              r="30"
              fill={p601.faulted ? '#991b1b' : p601.runFb ? '#065f46' : '#1e293b'}
              stroke={p601.faulted ? '#f43f5e' : p601.runFb ? '#10b981' : '#64748b'}
              strokeWidth="3"
            />
            <polygon points="395,337 422,350 395,363" fill="#ffffff" />
            <text x="405" y="398" textAnchor="middle" fill="#ffffff" fontSize="12" fontWeight="700">P-601</text>
            <text x="405" y="413" textAnchor="middle" fill="#22d3ee" fontSize="11" fontFamily="monospace" fontWeight="700">
              {p601.freqFbHz.toFixed(1)} Hz · {p601.mode}
            </text>
            {!p601.remote && (
              <g>
                <rect x="372" y="336" width="66" height="24" rx="4" fill="#e11d48" />
                <text x="405" y="352" textAnchor="middle" fill="#fff" fontSize="11" fontWeight="700">LOCAL</text>
              </g>
            )}
          </g>

          {/* === CLICKABLE: TCV-10602 MODULATING VALVE === */}
          <g className="cursor-pointer" onClick={() => openFaceplate('B1F_TCV10602')}>
            <polygon points="105,202 125,215 105,228" fill="#0ea5e9" stroke="#e0f2fe" strokeWidth="1.5" />
            <polygon points="145,202 125,215 145,228" fill="#0ea5e9" stroke="#e0f2fe" strokeWidth="1.5" />
            <line x1="125" y1="215" x2="125" y2="188" stroke="#e0f2fe" strokeWidth="2" />
            <rect x="110" y="174" width="30" height="15" rx="3" fill="#0284c7" stroke="#bae6fd" />
            <text x="125" y="250" textAnchor="middle" fill="#ffffff" fontSize="11" fontWeight="700">TCV-10602</text>
            <text x="125" y="264" textAnchor="middle" fill="#38bdf8" fontSize="11" fontFamily="monospace" fontWeight="700">
              {tcv.pvPct.toFixed(1)}% ({tcv.mode[0]})
            </text>
          </g>

          {/* === CLICKABLE: XV-10601 (Bypass) === */}
          <g className="cursor-pointer" onClick={() => openFaceplate('B1F_XV10601')}>
            <polygon points="638,225 650,245 662,225" fill={xv1.openFb ? '#10b981' : '#475569'} stroke="#fff" strokeWidth="1.2" />
            <polygon points="638,265 650,245 662,265" fill={xv1.openFb ? '#10b981' : '#475569'} stroke="#fff" strokeWidth="1.2" />
            <text x="698" y="242" fill="#e2e8f0" fontSize="11" fontWeight="700">XV-10601</text>
            <text x="698" y="256" fill={xv1.openFb ? '#34d399' : '#94a3b8'} fontSize="10" fontFamily="monospace">
              {xv1.openFb ? 'OPEN' : 'CLS'} ({xv1.mode[0]})
            </text>
          </g>

          {/* === CLICKABLE: XV-10602 (Main Supply) === */}
          <g className="cursor-pointer" onClick={() => openFaceplate('B1F_XV10602')}>
            <polygon points="725,338 745,350 725,362" fill={xv2.openFb ? '#10b981' : '#475569'} stroke="#fff" strokeWidth="1.2" />
            <polygon points="765,338 745,350 765,362" fill={xv2.openFb ? '#10b981' : '#475569'} stroke="#fff" strokeWidth="1.2" />
            <text x="745" y="382" textAnchor="middle" fill="#e2e8f0" fontSize="11" fontWeight="700">XV-10602</text>
            <text x="745" y="396" textAnchor="middle" fill={xv2.openFb ? '#34d399' : '#94a3b8'} fontSize="10" fontFamily="monospace">
              {xv2.openFb ? 'OPEN' : 'CLS'}
            </text>
          </g>

          {/* === CLICKABLE: XV-10603 (RO Make-up) === */}
          <g className="cursor-pointer" onClick={() => openFaceplate('B1F_XV10603')}>
            <polygon points="75,436 92,445 75,454" fill={xv3.openFb ? '#10b981' : '#475569'} stroke="#fff" strokeWidth="1.2" />
            <polygon points="109,436 92,445 109,454" fill={xv3.openFb ? '#10b981' : '#475569'} stroke="#fff" strokeWidth="1.2" />
            <text x="92" y="472" textAnchor="middle" fill="#e2e8f0" fontSize="10" fontWeight="700">XV-10603</text>
            <text x="92" y="485" textAnchor="middle" fill={xv3.openFb ? '#34d399' : '#94a3b8'} fontSize="9" fontFamily="monospace">
              {xv3.openFb ? 'OPEN' : 'CLS'} (M)
            </text>
          </g>

          {/* === CLICKABLE: XV-10604 (Drain) === */}
          <g className="cursor-pointer" onClick={() => openFaceplate('B1F_XV10604')}>
            <polygon points="220,572 238,582 220,592" fill={xv4.openFb ? '#10b981' : '#475569'} stroke="#fff" strokeWidth="1.2" />
            <polygon points="256,572 238,582 256,592" fill={xv4.openFb ? '#10b981' : '#475569'} stroke="#fff" strokeWidth="1.2" />
            <text x="238" y="564" textAnchor="middle" fill="#e2e8f0" fontSize="10" fontWeight="700">XV-10604 (Drain)</text>
          </g>

          {/* === CLICKABLE TRANSMITTER BADGES === */}
          {[
            { s: tt2, x: 540, y: 74, label: 'TT-10602 (Ret)' },
            { s: pit1, x: 458, y: 274, label: 'PIT-10601' },
            { s: fit, x: 645, y: 420, label: 'FIT-10601' },
            { s: tt1, x: 700, y: 486, label: 'TT-10601 (Sup)' },
            { s: dpt1, x: 525, y: 486, label: 'DPT-10601 (dP)' },
          ].map(({ s, x, y, label }) => (
            <g key={s.tag} className="cursor-pointer" onClick={() => openFaceplate(s.tag)}>
              <rect x={x - 56} y={y} width="112" height="44" rx="8" fill="#0f172a" stroke="#38bdf8" strokeWidth="1.5" />
              <text x={x} y={y + 16} textAnchor="middle" fill="#94a3b8" fontSize="10" fontWeight="600">
                {label}
              </text>
              <text x={x} y={y + 34} textAnchor="middle" fill="#22d3ee" fontSize="13" fontFamily="monospace" fontWeight="700">
                {s.pv.toFixed(s.unit === 'barg' || s.unit === 'bar' ? 2 : 1)} {s.unit}
              </text>
            </g>
          ))}

          {/* === FLOOR 1 PRODUCTION ROOM CONSUMERS === */}
          {[
            { y: 80, name: 'Clean Room', desc: 'Scrubber A · Plasma A/B/C · Sputter A/B' },
            { y: 185, name: 'Image Room', desc: 'Exposure A · Exposure B' },
            { y: 290, name: 'PCBA Room', desc: 'Oven C · Thermal Process' },
            { y: 395, name: 'Hallway Zone', desc: 'Laminator B' },
            { y: 500, name: 'CMP Room', desc: 'DI Temp Ctrl A/B · Dicing A' },
          ].map((room) => (
            <g key={room.name}>
              <rect x="850" y={room.y} width="234" height="74" rx="10" fill="#132038" stroke="#334155" strokeWidth="1.5" />
              <text x="866" y={room.y + 28} fill="#f8fafc" fontSize="13" fontWeight="700">
                {room.name}
              </text>
              <text x="866" y={room.y + 48} fill="#94a3b8" fontSize="10">
                {room.desc}
              </text>
              <circle cx="1064" cy={room.y + 24} r="5" fill={flowing ? '#10b981' : '#475569'} />
            </g>
          ))}
        </svg>
      </div>
    </div>
  );
};
