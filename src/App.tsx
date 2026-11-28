import React, { useEffect, useRef } from 'react';
import { AppShell } from './components/layout/AppShell';
import { FaceplateModal } from './components/faceplates/FaceplateModal';
import { OverviewScreen } from './screens/OverviewScreen';
import { PcwPidScreen } from './screens/PcwPidScreen';
import { GexPidScreen } from './screens/GexPidScreen';
import { Plant3DScreen } from './screens/Plant3DScreen';
import { TrendsScreen } from './screens/TrendsScreen';
import { AlarmsScreen } from './screens/AlarmsScreen';
import { IoDiagScreen } from './screens/IoDiagScreen';
import { useGjsStore } from './store/gjsStore';
import { GjsPlcGatewayClient } from './services/plcGateway';

export const App: React.FC = () => {
  const screen = useGjsStore((s) => s.screen);
  const sourceMode = useGjsStore((s) => s.sourceMode);
  const tickSimulation = useGjsStore((s) => s.tickSimulation);
  const applyPlcSnapshot = useGjsStore((s) => s.applyPlcSnapshot);
  const setPlcHealth = useGjsStore((s) => s.setPlcHealth);
  const gatewayRef = useRef<GjsPlcGatewayClient | null>(null);

  // Physics loop (5 Hz smooth update)
  useEffect(() => {
    const id = window.setInterval(() => {
      tickSimulation(0.2);
    }, 200);
    return () => clearInterval(id);
  }, [tickSimulation]);

  // PLC_LIVE Gateway WebSocket connection
  useEffect(() => {
    if (sourceMode !== 'PLC_LIVE') {
      gatewayRef.current?.disconnect();
      gatewayRef.current = null;
      return;
    }
    const client = new GjsPlcGatewayClient(applyPlcSnapshot, setPlcHealth);
    gatewayRef.current = client;
    client.connect();
    return () => {
      client.disconnect();
    };
  }, [sourceMode, applyPlcSnapshot, setPlcHealth]);

  const renderScreen = () => {
    switch (screen) {
      case 'overview':
        return <OverviewScreen />;
      case 'pcw':
        return <PcwPidScreen />;
      case 'gex':
        return <GexPidScreen />;
      case 'plant3d':
        return <Plant3DScreen />;
      case 'trends':
        return <TrendsScreen />;
      case 'alarms':
        return <AlarmsScreen />;
      case 'iodiag':
        return <IoDiagScreen />;
      default:
        return <OverviewScreen />;
    }
  };

  return (
    <AppShell>
      {renderScreen()}
      <FaceplateModal />
    </AppShell>
  );
};

export default App;
