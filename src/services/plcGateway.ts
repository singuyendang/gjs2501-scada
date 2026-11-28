import type { GjsPlantData } from '../simulation/initialState';
import type { PlcHealth } from '../types/scada';

const DEFAULT_WS_URL =
  typeof window !== 'undefined' && window.location.hostname === 'localhost'
    ? 'ws://localhost:3002/ws'
    : '';

export class GjsPlcGatewayClient {
  private ws: WebSocket | null = null;
  private reconnectTimer: number | null = null;
  private onSnapshot: (snap: Partial<GjsPlantData>, health: PlcHealth) => void;
  private onHealth: (health: PlcHealth) => void;
  private active = false;

  constructor(
    onSnapshot: (snap: Partial<GjsPlantData>, health: PlcHealth) => void,
    onHealth: (health: PlcHealth) => void,
  ) {
    this.onSnapshot = onSnapshot;
    this.onHealth = onHealth;
  }

  connect(url = DEFAULT_WS_URL) {
    if (!url) {
      this.onHealth({
        connected: false,
        endpoint: 'Cloud Deployment (Vercel)',
        latencyMs: 0,
        cpuModel: 'SIMATIC S7-1217C DC/DC/DC (6ES7 217-1AG40-0XB0)',
        lastError: 'Cloud mode active — use local Gateway on LAN for PLC_LIVE',
      });
      return;
    }
    this.active = true;
    try {
      this.ws = new WebSocket(url);
      this.ws.onmessage = (ev) => {
        try {
          const msg = JSON.parse(ev.data);
          if (msg.type === 'snapshot' && msg.data) {
            this.onSnapshot(msg.data, msg.health);
          } else if (msg.type === 'health' && msg.health) {
            this.onHealth(msg.health);
          }
        } catch {
          // ignore malformed frames
        }
      };
      this.ws.onclose = () => {
        this.onHealth({
          connected: false,
          endpoint: url,
          latencyMs: 0,
          cpuModel: 'SIMATIC S7-1217C DC/DC/DC (6ES7 217-1AG40-0XB0)',
          lastError: 'Gateway disconnected — retrying...',
        });
        if (this.active) {
          this.reconnectTimer = window.setTimeout(() => this.connect(url), 4000);
        }
      };
      this.ws.onerror = () => {
        this.ws?.close();
      };
    } catch {
      // fallback silently
    }
  }

  sendCommand(tag: string, field: string, value: unknown) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'command', tag, field, value }));
      return true;
    }
    return false;
  }

  disconnect() {
    this.active = false;
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    this.ws?.close();
    this.ws = null;
  }
}
