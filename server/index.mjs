import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import http from 'node:http';
import { WebSocketServer } from 'ws';
import { AttributeIds, DataType, OPCUAClient } from 'node-opcua-client';
import { GJS_OPCUA_NODES } from './config/gjsTagMap.mjs';

const PORT = Number(process.env.PORT ?? 3002);
const PLC_ENDPOINT = process.env.PLC_OPCUA_ENDPOINT ?? 'opc.tcp://192.168.10.21:4840';
const POLL_MS = Number(process.env.PLC_POLL_MS ?? 500);

const app = express();
app.use(cors());
app.use(express.json());

const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/ws' });

let opcClient = null;
let opcSession = null;
let lastSnapshot = {};
const health = {
  connected: false,
  endpoint: PLC_ENDPOINT,
  latencyMs: 0,
  cpuModel: 'SIMATIC S7-1217C DC/DC/DC (6ES7 217-1AG40-0XB0)',
  lastError: 'Connecting to PLC OPC UA server...',
};

function broadcast(payload) {
  const txt = JSON.stringify(payload);
  for (const client of wss.clients) {
    if (client.readyState === 1) client.send(txt);
  }
}

async function connectOpcUa() {
  try {
    opcClient = OPCUAClient.create({
      endpointMustExist: false,
      connectionStrategy: { initialDelay: 1000, maxRetry: 3 },
    });
    await opcClient.connect(PLC_ENDPOINT);
    opcSession = await opcClient.createSession();
    health.connected = true;
    health.lastError = null;
    console.log(`[GJS2501 Gateway] Connected to S7-1217C OPC UA at ${PLC_ENDPOINT}`);
  } catch (err) {
    health.connected = false;
    health.lastError = err instanceof Error ? err.message : String(err);
    opcSession = null;
  }
}

async function pollPlc() {
  if (!opcSession) {
    broadcast({ type: 'health', health });
    return;
  }
  const t0 = Date.now();
  try {
    const sensorEntries = Object.entries(GJS_OPCUA_NODES.sensors);
    const nodesToRead = sensorEntries.map(([, spec]) => ({
      nodeId: typeof spec === 'string' ? spec : spec.pv,
      attributeId: AttributeIds.Value,
    }));
    const results = await opcSession.read(nodesToRead);
    const sensors = {};
    sensorEntries.forEach(([tag], idx) => {
      const val = results[idx]?.value?.value;
      if (typeof val === 'number') {
        sensors[tag] = { pv: Number(val.toFixed(2)) };
      }
    });
    health.connected = true;
    health.latencyMs = Date.now() - t0;
    health.lastError = null;
    lastSnapshot = { sensors };
    broadcast({ type: 'snapshot', data: lastSnapshot, health });
  } catch (err) {
    health.connected = false;
    health.lastError = err instanceof Error ? err.message : String(err);
    broadcast({ type: 'health', health });
  }
}

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'gjs2501-opcua-gateway', health });
});

app.get('/api/snapshot', (_req, res) => {
  res.json({ health, data: lastSnapshot });
});

app.post('/api/command', async (req, res) => {
  const { nodeId, value, dataType } = req.body ?? {};
  if (!opcSession || !nodeId) {
    return res.status(503).json({ ok: false, error: 'PLC OPC UA session not connected' });
  }
  try {
    const dt =
      dataType === 'Boolean'
        ? DataType.Boolean
        : dataType === 'Int16'
          ? DataType.Int16
          : DataType.Float;
    await opcSession.write({
      nodeId,
      attributeId: AttributeIds.Value,
      value: { value: { dataType: dt, value } },
    });
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ ok: false, error: err instanceof Error ? err.message : String(err) });
  }
});

wss.on('connection', (ws) => {
  ws.send(JSON.stringify({ type: 'health', health }));
});

server.listen(PORT, () => {
  console.log(`[GJS2501 Gateway] Listening on http://localhost:${PORT} (WS: /ws)`);
  connectOpcUa();
  setInterval(() => {
    if (!opcSession) connectOpcUa();
    else pollPlc();
  }, POLL_MS);
});
