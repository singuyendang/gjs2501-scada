import { useGjsStore } from '../store/gjsStore.ts';

const ENV_GATEWAY = (import.meta as unknown as { env?: Record<string, string> }).env?.VITE_GATEWAY_URL;
const GATEWAY_HTTP = ENV_GATEWAY ?? 'http://localhost:3002';
const GATEWAY_WS = GATEWAY_HTTP.replace(/^http/, 'ws') + '/ws';

export function startPlcGatewayBridge(): () => void {
  let ws: WebSocket | null = null;
  let reconnectTimer: number | null = null;
  let stopped = false;

  const connect = () => {
    if (stopped) return;
    try {
      ws = new WebSocket(GATEWAY_WS);
      ws.onopen = () => {
        useGjsStore.getState().setPlcStatus({ gatewayOnline: true, lastError: null });
      };
      ws.onmessage = (ev) => {
        try {
          const msg = JSON.parse(String(ev.data));
          if (msg.health) {
            useGjsStore.getState().setPlcStatus({
              gatewayOnline: true,
              plcConnected: Boolean(msg.health.connected),
              endpoint: msg.health.endpoint ?? 'opc.tcp://192.168.10.21:4840',
              latencyMs: Number(msg.health.latencyMs ?? 0),
              lastError: msg.health.lastError ?? null,
            });
          }
          if (msg.type === 'snapshot' && msg.data?.sensors) {
            useGjsStore.getState().applyPlcSnapshot(msg.data.sensors);
          }
        } catch {
          // ignore malformed frames
        }
      };
      ws.onclose = () => {
        useGjsStore.getState().setPlcStatus({ gatewayOnline: false, plcConnected: false });
        if (!stopped) reconnectTimer = window.setTimeout(connect, 5000);
      };
      ws.onerror = () => {
        try { ws?.close(); } catch { /* ignore */ }
      };
    } catch {
      if (!stopped) reconnectTimer = window.setTimeout(connect, 5000);
    }
  };

  // Only attempt localhost WS when running locally or when VITE_GATEWAY_URL is explicitly provided
  const isLocal = typeof window !== 'undefined' && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');
  if (isLocal || ENV_GATEWAY) {
    connect();
  }

  return () => {
    stopped = true;
    if (reconnectTimer) window.clearTimeout(reconnectTimer);
    try { ws?.close(); } catch { /* ignore */ }
  };
}
