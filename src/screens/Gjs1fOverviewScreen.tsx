import React from 'react';
import { useGjsStore } from '../store/gjsStore.ts';
import {
  FloorEquipmentIconTile,
  FloorSensorIconTile,
  FloorValveIconTile,
} from '../components/scada/FloorOverviewIcons.tsx';

const X_COLS = [
  { id: '1.X1', x: 64 },
  { id: '1.X2', x: 280 },
  { id: '1.X3', x: 496 },
  { id: '1.X4', x: 712 },
  { id: '1.X5', x: 928 },
  { id: '1.X6', x: 1144 },
];

const Y_ROWS = [
  { id: '1.Y4', y: 64 },
  { id: '1.Y3', y: 244 },
  { id: '1.Y2', y: 424 },
  { id: '1.Y1', y: 584 },
];

/**
 * Scr_GJS_1F_Overview.Pdl — Architectural Floor 1 Overview (100% COHR2401 B5FloorOverviewScreens style)
 *  - Shows indoor Floor-1 PCW Machine Room + Production Rooms (Clean / Image / PCBA / CMP)
 *  - Shows Overhead Ceiling Exhaust Duct corridor running along ceiling to F-11002A & FA-11002A
 *  - Click or Double-click any tile to jump directly to its interactive PCW / EXH screen with LocateHighlightOverlay
 */
export const Gjs1fOverviewScreen: React.FC = () => {
  const plant = useGjsStore((s) => s.plant);
  const locateAndNavigate = useGjsStore((s) => s.locateAndNavigate);

  const jumpPcw = (tag: string, label: string, type: 'Fpl_VFD' | 'Fpl_CVAL' | 'Fpl_XVAL' | 'Fpl_Sensor') =>
    locateAndNavigate({ screen: 'gjs_pcw', tag, label, faceplateType: type, faceplateTitle: `${type} · ${tag}` });

  const jumpExh = (tag: string, label: string, type: 'Fpl_VFD' | 'Fpl_Sensor') =>
    locateAndNavigate({ screen: 'gjs_exh', tag, label, faceplateType: type, faceplateTitle: `${type} · ${tag}` });

  return (
    <div className="p-2 md:p-3 space-y-2 pb-16 [@media(max-height:540px)]:pb-3 md:pb-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xs md:text-sm font-bold text-white font-mono">
            GJS2501 Floor 1 Architectural Overview (`Scr_GJS_1F_Overview.Pdl`)
          </h1>
          <p className="text-[10.5px] font-mono text-slate-400">
            Indoor PCW Machine Room (1F) + Overhead Ceiling Exhaust Duct (EL +4.2m) · Click any tile to locate on P&amp;ID
          </p>
        </div>
        <div className="flex items-center gap-2 text-[10.5px] font-mono">
          <span className="px-2 py-1 rounded bg-cyan-950 border border-cyan-500 text-cyan-200 font-bold">
            PCW: {plant.equipment['B1F_P601'].status} ({plant.equipment['B1F_P601'].frequencyHz.toFixed(1)} Hz)
          </span>
          <span className="px-2 py-1 rounded bg-rose-950 border border-rose-500 text-rose-200 font-bold">
            EXH: {plant.equipment['B1F_FA11002A'].status} ({plant.equipment['B1F_FA11002A'].frequencyHz.toFixed(1)} Hz)
          </span>
        </div>
      </div>

      <div className="bg-[#d8dee9] border-2 border-[#475569] rounded shadow-inner overflow-x-auto">
        <svg viewBox="0 0 1220 636" className="w-full min-w-[640px] lg:min-w-[880px] h-auto select-none">
          <rect x={0} y={0} width={1220} height={636} fill="#d8dee9" />

          {/* Structural Column Gridlines */}
          {X_COLS.map((c) => (
            <g key={c.id}>
              <line x1={c.x} y1={34} x2={c.x} y2={610} stroke="#64748b" strokeWidth={0.85} strokeDasharray="6 3 1.5 3" />
              <circle cx={c.x} cy={20} r={13} fill="#ffffff" stroke="#1e293b" strokeWidth={1.3} />
              <text x={c.x} y={23.5} textAnchor="middle" fill="#0f172a" fontSize="8.5" fontFamily="monospace" fontWeight="800">
                {c.id}
              </text>
            </g>
          ))}
          {Y_ROWS.map((r) => (
            <g key={r.id}>
              <line x1={32} y1={r.y} x2={1172} y2={r.y} stroke="#64748b" strokeWidth={0.85} strokeDasharray="6 3 1.5 3" />
              <circle cx={1192} cy={r.y} r={13} fill="#ffffff" stroke="#1e293b" strokeWidth={1.3} />
              <text x={1192} y={r.y + 3} textAnchor="middle" fill="#0f172a" fontSize="8.5" fontFamily="monospace" fontWeight="800">
                {r.id}
              </text>
            </g>
          ))}

          {/* Main Building Structural Envelope */}
          <rect x={64} y={64} width={1080} height={520} fill="#e2e8f0" stroke="#1e293b" strokeWidth={2.5} />

          {/* ZONE 1: INDOOR PCW MACHINE ROOM (Left Bay 1.X1..1.X3, 1.Y4..1.Y1) */}
          <rect x={66} y={66} width={428} height={516} fill="#cffafe" fillOpacity={0.65} stroke="#0891b2" strokeWidth={2} />
          <rect x={66} y={66} width={428} height={24} fill="#0e7490" />
          <text x={80} y={82} fill="#ffffff" fontSize="10" fontFamily="monospace" fontWeight="900">
            FLOOR 1 · INDOOR PCW MACHINE ROOM (S7-1217C PANEL + SKID)
          </text>

          {/* ZONE 2: PRODUCTION ROOMS (1.X3..1.X6, 1.Y3..1.Y1) */}
          <rect x={496} y={244} width={324} height={180} fill="#ecfdf5" stroke="#059669" strokeWidth={1.8} />
          <text x={510} y={264} fill="#065f46" fontSize="10" fontFamily="monospace" fontWeight="900">CLEAN ROOM (ISO 7)</text>

          <rect x={820} y={244} width={324} height={180} fill="#eff6ff" stroke="#2563eb" strokeWidth={1.8} />
          <text x={834} y={264} fill="#1e40af" fontSize="10" fontFamily="monospace" fontWeight="900">IMAGE / METROLOGY ROOM</text>

          <rect x={496} y={424} width={324} height={160} fill="#fefce8" stroke="#ca8a04" strokeWidth={1.8} />
          <text x={510} y={444} fill="#854d0e" fontSize="10" fontFamily="monospace" fontWeight="900">PCBA &amp; PLATING ROOM</text>

          <rect x={820} y={424} width={324} height={160} fill="#f3e8ff" stroke="#7c3aed" strokeWidth={1.8} />
          <text x={834} y={444} fill="#5b21b6" fontSize="10" fontFamily="monospace" fontWeight="900">CMP POLISHING ROOM</text>

          {/* ZONE 3: OVERHEAD CEILING EXHAUST CORRIDOR (Top Bay 1.X3..1.X6, 1.Y4..1.Y3 — EL +4.2m) */}
          <rect x={496} y={66} width={648} height={178} fill="#fee2e2" fillOpacity={0.75} stroke="#dc2626" strokeWidth={2} strokeDasharray="6 3" />
          <rect x={496} y={66} width={648} height={24} fill="#b91c1c" />
          <text x={510} y={82} fill="#ffffff" fontSize="10" fontFamily="monospace" fontWeight="900">
            FLOOR 1 CEILING (EL +4.20 m) · OVERHEAD EXHAUST DUCT → F-11002A → FA-11002A → STACK
          </text>

          {/* Overhead Red Ceiling Exhaust Duct Line overlay */}
          <path d="M 536 164 L 1084 164" stroke="#dc2626" strokeWidth={10} strokeOpacity={0.35} strokeLinecap="round" />
          {/* PCW Distribution Cyan Pipe Line from Machine Room to Production */}
          <path d="M 494 330 L 980 330 M 650 330 L 650 490 M 980 330 L 980 490" stroke="#00cfe8" strokeWidth={6} strokeOpacity={0.45} />

          {/* Structural Columns */}
          {X_COLS.map((c) =>
            Y_ROWS.map((r) => (
              <rect key={`col-${c.id}-${r.id}`} x={c.x - 4} y={r.y - 4} width={8} height={8} fill="#1e293b" />
            ))
          )}

          {/* PCW MACHINE ROOM LIVE EQUIPMENT / VALVE / SENSOR TILES */}
          <FloorEquipmentIconTile
            x={94}
            y={114}
            w={124}
            h={76}
            label="P-601 (VFD)"
            eq={plant.equipment['B1F_P601']}
            family="pump"
            onOpen={() => jumpPcw('B1F_P601', 'PCW Supply Pump P-601', 'Fpl_VFD')}
          />
          <FloorValveIconTile
            x={244}
            y={114}
            w={104}
            h={54}
            label="TCV-10602"
            valve={plant.valves['B1F_TCV10602']}
            onOpen={() => jumpPcw('B1F_TCV10602', 'PCW PHE Valve TCV-10602', 'Fpl_CVAL')}
          />
          <FloorValveIconTile
            x={366}
            y={114}
            w={104}
            h={54}
            label="XV-10602"
            valve={plant.valves['B1F_XV10602']}
            onOpen={() => jumpPcw('B1F_XV10602', 'RO Makeup Valve XV-10602', 'Fpl_XVAL')}
          />
          <FloorValveIconTile
            x={244}
            y={184}
            w={104}
            h={50}
            label="XV-10601"
            valve={plant.valves['B1F_XV10601']}
            onOpen={() => jumpPcw('B1F_XV10601', 'Drain Relief Valve XV-10601', 'Fpl_XVAL')}
          />
          <FloorValveIconTile
            x={366}
            y={184}
            w={104}
            h={50}
            label="XV-10603"
            valve={plant.valves['B1F_XV10603']}
            onOpen={() => jumpPcw('B1F_XV10603', 'Min-Flow Bypass XV-10603', 'Fpl_XVAL')}
          />
          <FloorValveIconTile
            x={366}
            y={248}
            w={104}
            h={50}
            label="XV-10604"
            valve={plant.valves['B1F_XV10604']}
            onOpen={() => jumpPcw('B1F_XV10604', 'Parallel Bypass XV-10604', 'Fpl_XVAL')}
          />

          {/* PCW Sensors */}
          <FloorSensorIconTile x={94} y={248} w={118} label="FIT-10601" sensor={plant.sensors['B1F_FIT10601']} onOpen={() => jumpPcw('B1F_FIT10601', 'Supply Flow', 'Fpl_Sensor')} />
          <FloorSensorIconTile x={228} y={248} w={118} label="PIT-10601" sensor={plant.sensors['B1F_PIT10601']} onOpen={() => jumpPcw('B1F_PIT10601', 'Suction Press', 'Fpl_Sensor')} />
          <FloorSensorIconTile x={94} y={306} w={118} label="TT-10602" sensor={plant.sensors['B1F_TT10602']} onOpen={() => jumpPcw('B1F_TT10602', 'Supply Temp (PHE Out)', 'Fpl_Sensor')} />
          <FloorSensorIconTile x={228} y={306} w={118} label="TT-10601" sensor={plant.sensors['B1F_TT10601']} onOpen={() => jumpPcw('B1F_TT10601', 'Return Temp (PCWR)', 'Fpl_Sensor')} />
          <FloorSensorIconTile x={94} y={364} w={118} label="DPT-10601" sensor={plant.sensors['B1F_DPT10601']} onOpen={() => jumpPcw('B1F_DPT10601', 'Diff Press', 'Fpl_Sensor')} />

          {/* Static Skid Equipment Callouts (E-601, FLT-601, A-601, TK-601) */}
          <g transform="translate(94, 434)">
            <rect x={0} y={0} width={376} height={122} rx={4} fill="#ffffff" fillOpacity={0.85} stroke="#0891b2" strokeWidth={1.3} />
            <text x={12} y={18} fill="#0e7490" fontSize="9" fontFamily="monospace" fontWeight="900">
              SKID ASSETS &amp; PLC CABINET (INDOOR 1F)
            </text>
            <image href="/scada/HE.png" x={18} y={32} width={36} height={56} />
            <text x={36} y={102} textAnchor="middle" fill="#0f172a" fontSize="8" fontFamily="monospace" fontWeight="900">E-601</text>
            <image href="/scada/Filter.png" x={92} y={34} width={32} height={52} />
            <text x={108} y={102} textAnchor="middle" fill="#0f172a" fontSize="8" fontFamily="monospace" fontWeight="900">FLT-601</text>
            <rect x={164} y={34} width={86} height={68} rx={3} fill="#e2e8f0" stroke="#334155" strokeWidth={1} />
            <text x={207} y={56} textAnchor="middle" fill="#0f172a" fontSize="8.5" fontFamily="monospace" fontWeight="900">TK-601</text>
            <text x={207} y={70} textAnchor="middle" fill="#334155" fontSize="7" fontFamily="monospace" fontWeight="700">1000L EXP</text>
            <text x={207} y={84} textAnchor="middle" fill="#334155" fontSize="7" fontFamily="monospace" fontWeight="700">+ A-601</text>
            <rect x={268} y={34} width={94} height={68} rx={3} fill="#0f172a" stroke="#38bdf8" strokeWidth={1.2} />
            <text x={315} y={54} textAnchor="middle" fill="#38bdf8" fontSize="8.5" fontFamily="monospace" fontWeight="900">PLC PANEL</text>
            <text x={315} y={68} textAnchor="middle" fill="#e2e8f0" fontSize="7.5" fontFamily="monospace">CPU 1217C</text>
            <text x={315} y={82} textAnchor="middle" fill="#4ade80" fontSize="7" fontFamily="monospace">192.168.10.21</text>
          </g>

          {/* CEILING EXHAUST LIVE TILES (PIT-11003, F-11002A, FA-11002A) */}
          <FloorSensorIconTile
            x={556}
            y={144}
            w={124}
            label="PIT-11003"
            sensor={plant.sensors['B1F_PIT11003']}
            onOpen={() => jumpExh('B1F_PIT11003', 'GEX Duct Pressure', 'Fpl_Sensor')}
          />

          <g transform="translate(734, 128)">
            <rect x={0} y={0} width={120} height={68} rx={4} fill="#f8fafc" stroke="#b91c1c" strokeWidth={1.6} />
            <text x={60} y={18} textAnchor="middle" fill="#991b1b" fontSize="9" fontFamily="monospace" fontWeight="900">
              F-11002A
            </text>
            <text x={60} y={35} textAnchor="middle" fill="#334155" fontSize="7.5" fontFamily="monospace" fontWeight="800">
              Carbon Filter Box
            </text>
            <text x={60} y={52} textAnchor="middle" fill="#0f172a" fontSize="8" fontFamily="monospace" fontWeight="900">
              Clog: {plant.sandbox.carbonFilterClogPct}%
            </text>
          </g>

          <FloorEquipmentIconTile
            x={914}
            y={124}
            w={136}
            h={78}
            label="FA-11002A"
            eq={plant.equipment['B1F_FA11002A']}
            family="fan"
            onOpen={() => jumpExh('B1F_FA11002A', 'Ceiling Exhaust Fan FA-11002A', 'Fpl_VFD')}
          />

          {/* Title Block */}
          <rect x={64} y={594} width={1080} height={30} rx={3} fill="#0f172a" />
          <text x={78} y={613} fill="#f8fafc" fontSize="10" fontFamily="monospace" fontWeight="900">
            GJS2501 — FLOOR 1 ARCHITECTURAL MONITOR (COHR2401 STANDARD) · DWG: GJS2501-1F-PCW-EXH
          </text>
          <text x={1130} y={613} textAnchor="end" fill="#38bdf8" fontSize="9.5" fontFamily="monospace" fontWeight="800">
            36 ACTIVE PLC I/O · S7-1217C OPC UA
          </text>
        </svg>
      </div>
    </div>
  );
};
