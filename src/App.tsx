import React, { useEffect } from 'react';
import { useGjsStore } from './store/gjsStore.ts';
import { useTrainingStore } from './store/trainingStore.ts';
import { TRAINING_CHALLENGES } from './training/trainingScenarios.ts';
import { startPlcGatewayBridge } from './services/plcGateway.ts';
import { ScadaTopBar } from './components/layout/ScadaTopBar.tsx';
import { ScadaNavSidebar } from './components/layout/ScadaNavSidebar.tsx';
import { SandboxDrawer } from './components/layout/SandboxDrawer.tsx';
import { FaceplateManager } from './components/faceplates/FaceplateManager.tsx';
import { LocateHighlightOverlay } from './components/scada/LocateHighlightOverlay.tsx';
import { LoginDialog } from './components/auth/LoginDialog.tsx';
import { Gjs1fOverviewScreen } from './screens/Gjs1fOverviewScreen.tsx';
import { GjsPcwScreen } from './screens/GjsPcwScreen.tsx';
import { GjsExhScreen } from './screens/GjsExhScreen.tsx';
import { Gjs3DScreen } from './screens/Gjs3DScreen.tsx';
import { GjsTrendsScreen } from './screens/GjsTrendsScreen.tsx';
import { GjsAlarmsScreen } from './screens/GjsAlarmsScreen.tsx';
import { IoDiagScreen } from './screens/IoDiagScreen.tsx';

export const App: React.FC = () => {
  const activeScreen = useGjsStore((s) => s.activeScreen);
  const setActiveScreen = useGjsStore((s) => s.setActiveScreen);
  const simTimeSec = useGjsStore((s) => s.plant.simTimeSec);
  const tick = useGjsStore((s) => s.tick);
  const activeChallenge = useTrainingStore((s) => s.activeChallenge);
  const syncChallengeStatus = useTrainingStore((s) => s.syncChallengeStatus);

  useEffect(() => {
    const id = window.setInterval(() => {
      tick(0.5);
      syncChallengeStatus(useGjsStore.getState().plant.simTimeSec);
    }, 500);
    const stopBridge = startPlcGatewayBridge();
    return () => {
      window.clearInterval(id);
      stopBridge();
    };
  }, [tick, syncChallengeStatus]);

  const chDef = activeChallenge
    ? TRAINING_CHALLENGES.find((c) => c.id === activeChallenge.challengeId) ?? null
    : null;
  const chRemaining = activeChallenge
    ? Math.max(
        0,
        activeChallenge.durationSec -
          ((activeChallenge.finishedAtSimTimeSec ?? simTimeSec) - activeChallenge.startedSimTimeSec)
      )
    : 0;

  const renderScreen = () => {
    switch (activeScreen) {
      case 'gjs_overview_1f':
        return <Gjs1fOverviewScreen />;
      case 'gjs_pcw':
        return <GjsPcwScreen />;
      case 'gjs_exh':
        return <GjsExhScreen />;
      case 'gjs_3d_twin':
        return <Gjs3DScreen />;
      case 'gjs_trend_online':
        return <GjsTrendsScreen mode="online" />;
      case 'gjs_trend_history':
        return <GjsTrendsScreen mode="history" />;
      case 'gjs_alarms_online':
        return <GjsAlarmsScreen mode="online" />;
      case 'gjs_alarms_history':
        return <GjsAlarmsScreen mode="history" />;
      case 'gjs_io_diag':
        return <IoDiagScreen />;
      default:
        return <GjsPcwScreen />;
    }
  };

  return (
    <div className="h-screen w-screen overflow-hidden flex flex-col bg-[#0b1320] text-slate-100">
      <ScadaTopBar />
      {activeChallenge && chDef && activeScreen !== 'gjs_3d_twin' && (
        <div
          className={`px-3 py-1.5 border-b font-mono text-[11px] flex flex-wrap items-center justify-between gap-2 ${
            activeChallenge.status === 'PASSED'
              ? 'bg-emerald-950/90 border-emerald-500 text-emerald-200'
              : activeChallenge.status === 'FAILED'
              ? 'bg-rose-950/90 border-rose-500 text-rose-200'
              : 'bg-amber-950/85 border-amber-500 text-amber-100'
          }`}
        >
          <span className="font-bold">
            OTS {chDef.code}: {chDef.title} —{' '}
            {activeChallenge.status === 'RUNNING'
              ? `TIME LEFT ${Math.floor(chRemaining / 60)}:${String(Math.floor(chRemaining % 60)).padStart(2, '0')}`
              : `RESULT: ${activeChallenge.status}`}
          </span>
          <button
            onClick={() => setActiveScreen('gjs_3d_twin')}
            className="px-2 py-0.5 rounded bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-[10px] cursor-pointer"
          >
            Back to 3D &amp; SOP Panel
          </button>
        </div>
      )}
      <div className="flex-1 min-h-0 flex overflow-hidden">
        <ScadaNavSidebar />
        <main className="flex-1 min-w-0 overflow-y-auto bg-[#0b1320]">
          {renderScreen()}
        </main>
      </div>
      <SandboxDrawer />
      <FaceplateManager />
      <LocateHighlightOverlay />
      <LoginDialog />
    </div>
  );
};

export default App;
