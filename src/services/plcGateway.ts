import { useGjsStore } from '../store/gjsStore.ts';

const ENV_GATEWAY = (import.meta as unknown as { env?: Record<string, string> }).env?.VITE_GATEWAY_URL;
export const GATEWAY_HTTP = ENV_GATEWAY ?? 'http://127.0.0.1:3002';
const GATEWAY_WS = GATEWAY_HTTP.replace(/^http/, 'ws') + '/ws';

export async function sendPlcCommand(payload: {
  nodeId: string;
  value: number | boolean;
  dataType: 'Boolean' | 'Float' | 'Int16';
  tag: string;
  field: string;
}): Promise<boolean> {
  if (useGjsStore.getState().dataSource !== 'PLC_LIVE') return false;
  try {
    const res = await fetch(`${GATEWAY_HTTP}/api/command`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function sendHilInput(ioTag: string, value: boolean): Promise<boolean> {
  if (useGjsStore.getState().dataSource !== 'PLC_LIVE') return false;
  try {
    const res = await fetch(`${GATEWAY_HTTP}/api/hil`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ioTag, value }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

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
          if (msg.type === 'snapshot' && msg.data) {
            useGjsStore.getState().applyPlcSnapshot(msg.data);
          }
        } catch {
          // ignore malformed frames
        }
      };
      ws.onclose = () => {
        useGjsStore.getState().setPlcStatus({ gatewayOnline: false, plcConnected: false });
        if (!stopped) reconnectTimer = window.setTimeout(connect, 4000);
      };
      ws.onerror = () => {
        try { ws?.close(); } catch { /* ignore */ }
      };
    } catch {
      if (!stopped) reconnectTimer = window.setTimeout(connect, 4000);
    }
  };

  const isLocal =
    typeof window !== 'undefined' &&
    (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');
  if (isLocal || ENV_GATEWAY) {
    connect();
  }

  return () => {
    stopped = true;
    if (reconnectTimer) window.clearTimeout(reconnectTimer);
    try { ws?.close(); } catch { /* ignore */ }
  };
}
