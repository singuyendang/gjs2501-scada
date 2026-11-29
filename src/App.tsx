import React, { useEffect } from 'react';
import { useGjsStore } from './store/gjsStore.ts';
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
  const tick = useGjsStore((s) => s.tick);

  useEffect(() => {
    const id = window.setInterval(() => tick(0.5), 500);
    const stopBridge = startPlcGatewayBridge();
    return () => {
      window.clearInterval(id);
      stopBridge();
    };
  }, [tick]);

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
