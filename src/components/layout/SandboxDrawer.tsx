import React from 'react';
import { ShieldCheck, Sliders, X, ZapOff } from 'lucide-react';
import { useGjsStore } from '../../store/gjsStore.ts';

export const SandboxDrawer: React.FC = () => {
  const open = useGjsStore((s) => s.sandboxOpen);
  const setSandboxOpen = useGjsStore((s) => s.setSandboxOpen);
  const plant = useGjsStore((s) => s.plant);
  const updateSandbox = useGjsStore((s) => s.updateSandbox);
  const setEquipmentFault = useGjsStore((s) => s.setEquipmentFault);
  const setEquipmentRemote = useGjsStore((s) => s.setEquipmentRemote);
  const setSensorFault = useGjsStore((s) => s.setSensorFault);
  const clearAllFaults = useGjsStore((s) => s.clearAllFaults);

  if (!open) return null;

  return (
    <aside className="fixed right-0 top-14 bottom-14 md:bottom-0 w-80 max-w-[92vw] z-40 bg-[#0d1829] border-l-2 border-[#2c4a75] shadow-2xl flex flex-col font-mono text-xs text-slate-200">
      <div className="px-3 py-2.5 bg-[#12223a] border-b border-[#223552] flex items-center justify-between">
        <span className="flex items-center gap-1.5 font-bold text-amber-300">
          <Sliders className="w-4 h-4" /> GJS2501 Process Sandbox
        </span>
        <button
          onClick={() => setSandboxOpen(false)}
          className="p-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-4">
        {/* Process Load Disturbances */}
        <div className="space-y-2.5 bg-[#101e33] border border-[#223552] rounded p-2.5">
          <div className="text-[10px] font-bold uppercase text-cyan-300">Process Disturbances</div>

          <div>
            <div className="flex justify-between text-[10.5px]">
              <span>PCW Tool Heat Load</span>
              <span className="text-cyan-300 font-bold">{plant.sandbox.pcwToolLoadPct}%</span>
            </div>
            <input
              type="range"
              min={20}
              max={100}
              value={plant.sandbox.pcwToolLoadPct}
              onChange={(e) => updateSandbox({ pcwToolLoadPct: Number(e.target.value) })}
              className="w-full accent-cyan-500"
            />
          </div>

          <div>
            <div className="flex justify-between text-[10.5px]">
              <span>CHW Supply Temp to PHE</span>
              <span className="text-sky-300 font-bold">{plant.sandbox.chwSupplyTempC.toFixed(1)} °C</span>
            </div>
            <input
              type="range"
              min={6}
              max={16}
              step={0.5}
              value={plant.sandbox.chwSupplyTempC}
              onChange={(e) => updateSandbox({ chwSupplyTempC: Number(e.target.value) })}
              className="w-full accent-sky-500"
            />
          </div>

          <div>
            <div className="flex justify-between text-[10.5px]">
              <span>Carbon Filter F-11002A Clog</span>
              <span className="text-amber-300 font-bold">{plant.sandbox.carbonFilterClogPct}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={plant.sandbox.carbonFilterClogPct}
              onChange={(e) => updateSandbox({ carbonFilterClogPct: Number(e.target.value) })}
              className="w-full accent-amber-500"
            />
          </div>
        </div>

        {/* Field Remote/Local Selector Simulation */}
        <div className="space-y-2 bg-[#101e33] border border-[#223552] rounded p-2.5">
          <div className="text-[10px] font-bold uppercase text-amber-300">Field Panel Remote/Local (%I *_REM)</div>
          {Object.values(plant.equipment).map((eq) => (
            <div key={eq.tag} className="flex items-center justify-between gap-2">
              <span className="text-[10.5px] truncate">{eq.tag}</span>
              <button
                onClick={() => setEquipmentRemote(eq.tag, !eq.remote)}
                className={`px-2 py-0.5 rounded text-[10px] font-bold border cursor-pointer ${
                  eq.remote
                    ? 'bg-emerald-700 border-emerald-500 text-white'
                    : 'bg-amber-500 border-amber-300 text-slate-950'
                }`}
              >
                {eq.remote ? 'REMOTE' : 'LOCAL'}
              </button>
            </div>
          ))}
        </div>

        {/* Quick Fault Injectors */}
        <div className="space-y-2 bg-[#101e33] border border-red-900/60 rounded p-2.5">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase text-red-300 flex items-center gap-1">
              <ZapOff className="w-3.5 h-3.5" /> Quick Fault Injectors
            </span>
            <button
              onClick={clearAllFaults}
              className="px-2 py-0.5 rounded bg-emerald-700 hover:bg-emerald-600 text-white text-[10px] font-bold flex items-center gap-1 cursor-pointer"
            >
              <ShieldCheck className="w-3 h-3" /> Clear All
            </button>
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            {Object.values(plant.equipment).map((eq) => (
              <button
                key={eq.tag}
                onClick={() => setEquipmentFault(eq.tag, !eq.faulted)}
                className={`px-2 py-1 rounded border text-[10px] font-bold cursor-pointer ${
                  eq.faulted
                    ? 'bg-red-600 border-red-300 text-white animate-alarm-flash'
                    : 'bg-slate-800 border-slate-600 text-slate-200 hover:border-red-400'
                }`}
              >
                {eq.tag.replace('B1F_', '')} {eq.faulted ? 'FLT' : 'OK'}
              </button>
            ))}
            {Object.values(plant.sensors).map((s) => (
              <button
                key={s.tag}
                onClick={() => setSensorFault(s.tag, !s.faulted)}
                className={`px-2 py-1 rounded border text-[10px] font-bold cursor-pointer ${
                  s.faulted
                    ? 'bg-red-600 border-red-300 text-white animate-alarm-flash'
                    : 'bg-slate-800 border-slate-600 text-slate-200 hover:border-red-400'
                }`}
              >
                {s.tag.replace('B1F_', '')} {s.faulted ? 'FLT' : 'OK'}
              </button>
            ))}
          </div>
        </div>
      </div>
    </aside>
  );
};
