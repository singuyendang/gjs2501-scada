import { useGjsStore } from '../store/gjsStore.ts';

const ENV_GATEWAY = (import.meta as unknown as { env?: Record<string, string> }).env?.VITE_GATEWAY_URL;

function isPrivateOrLocalHost(host: string): boolean {
  if (!host) return false;
  if (host === 'localhost' || host === '127.0.0.1' || host === '::1' || host.endsWith('.local')) {
    return true;
  }
  // 10.0.0.0/8
  if (/^10\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(host)) return true;
  // 192.168.0.0/16
  if (/^192\.168\.\d{1,3}\.\d{1,3}$/.test(host)) return true;
  // 172.16.0.0/12 (172.16.x.x - 172.31.x.x)
  const m172 = host.match(/^172\.(\d{1,3})\.\d{1,3}\.\d{1,3}$/);
  if (m172) {
    const second = Number(m172[1]);
    if (second >= 16 && second <= 31) return true;
  }
  return false;
}

function resolveGatewayHttp(): string {
  if (ENV_GATEWAY) return ENV_GATEWAY.replace(/\/+$/, '');
  if (typeof window !== 'undefined' && isPrivateOrLocalHost(window.location.hostname)) {
    const proto = window.location.protocol === 'https:' ? 'https:' : 'http:';
    return `${proto}//${window.location.hostname}:3002`;
  }
  return 'http://127.0.0.1:3002';
}

export const GATEWAY_HTTP = resolveGatewayHttp();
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
              endpoint: msg.health.endpoint ?? 's7://127.0.0.1:102 (NetToPLCSim)',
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

  const canConnectLocalGateway =
    typeof window !== 'undefined' && isPrivateOrLocalHost(window.location.hostname);
  if (canConnectLocalGateway || ENV_GATEWAY) {
    connect();
  }

  return () => {
    stopped = true;
    if (reconnectTimer) window.clearTimeout(reconnectTimer);
    try { ws?.close(); } catch { /* ignore */ }
  };
}
