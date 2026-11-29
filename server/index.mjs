import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import http from 'node:http';
import { execFile } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { AttributeIds, DataType, MessageSecurityMode, OPCUAClient, SecurityPolicy } from 'node-opcua-client';
import { GJS_OPCUA_NODES } from './config/gjsTagMap.mjs';
import { TimescaleHistorian } from './db/timescale.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT ?? 3002);
const PLC_ENDPOINT = process.env.PLC_OPCUA_ENDPOINT ?? 'opc.tcp://192.168.10.21:4840';
const POLL_MS = Number(process.env.PLC_POLL_MS ?? 500);
const DATABASE_URL = process.env.DATABASE_URL ?? 'postgresql://postgres:scada_admin@localhost:5432/gjs2501_scada';
const PLCSIM_INSTANCE = process.env.PLCSIM_INSTANCE ?? 'GJS_PLC';

const app = express();
app.use(cors());
app.use(express.json());

const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/ws' });
const historian = new TimescaleHistorian(DATABASE_URL);

let opcClient = null;
let opcSession = null;
let connecting = false;
let lastSnapshot = { sensors: {}, equipment: {}, valves: {}, pids: {} };

const health = {
  connected: false,
  endpoint: PLC_ENDPOINT,
  latencyMs: 0,
  cpuModel: 'GJS2501 PLC (BOQ CPU 1217C · PLCSIM Adv S7-1511 Twin)',
  lastError: 'Connecting to PLC OPC UA server...',
  dbConnected: false,
  dbSamplesFlushed: 0,
};

function buildTagRegistryEntries() {
  const entries = [];
  for (const [tag, spec] of Object.entries(GJS_OPCUA_NODES.sensors)) {
    const sub = tag.includes('11003') ? 'exh' : 'pcw';
    entries.push({ webTag: tag, webField: 'pv', subsystem: sub, plcAddress: spec.pv, dataType: 'REAL', direction: 'R', notes: 'Sensor PV' });
  }
  for (const [tag, spec] of Object.entries(GJS_OPCUA_NODES.vfds)) {
    const sub = tag.includes('FA11002A') ? 'exh' : 'pcw';
    entries.push({ webTag: tag, webField: 'mode', subsystem: sub, plcAddress: spec.mode, dataType: 'BOOL', direction: 'RW', notes: 'VFD Mode' });
    entries.push({ webTag: tag, webField: 'freqFbHz', subsystem: sub, plcAddress: spec.freqFbHz, dataType: 'REAL', direction: 'R', notes: 'VFD Frequency FB' });
    entries.push({ webTag: tag, webField: 'manualSpHz', subsystem: sub, plcAddress: spec.manualSpHz, dataType: 'REAL', direction: 'RW', notes: 'VFD Manual SP' });
  }
  for (const [tag, spec] of Object.entries(GJS_OPCUA_NODES.cvals)) {
    entries.push({ webTag: tag, webField: 'pvPct', subsystem: 'pcw', plcAddress: spec.pvPct, dataType: 'REAL', direction: 'R', notes: 'Control Valve PV %' });
    entries.push({ webTag: tag, webField: 'mode', subsystem: 'pcw', plcAddress: spec.mode, dataType: 'BOOL', direction: 'RW', notes: 'Control Valve Mode' });
  }
  for (const [tag, spec] of Object.entries(GJS_OPCUA_NODES.xvals)) {
    entries.push({ webTag: tag, webField: 'status', subsystem: 'pcw', plcAddress: spec.status, dataType: 'INT', direction: 'R', notes: 'On/Off Valve Status' });
    entries.push({ webTag: tag, webField: 'mode', subsystem: 'pcw', plcAddress: spec.mode, dataType: 'BOOL', direction: 'RW', notes: 'On/Off Valve Mode' });
  }
  for (const [tag, spec] of Object.entries(GJS_OPCUA_NODES.pids)) {
    const sub = tag.includes('FA11002A') ? 'exh' : 'pcw';
    entries.push({ webTag: tag, webField: 'sp', subsystem: sub, plcAddress: spec.sp, dataType: 'REAL', direction: 'RW', notes: 'PID_Compact Setpoint' });
    entries.push({ webTag: tag, webField: 'out', subsystem: sub, plcAddress: spec.out, dataType: 'REAL', direction: 'R', notes: 'PID_Compact Output %' });
  }
  return entries;
}

// Build flat read list covering Sensors, VFDs, Valves & PIDs
const READ_PLAN = [];
for (const [tag, s] of Object.entries(GJS_OPCUA_NODES.sensors)) {
  READ_PLAN.push({ group: 'sensors', tag, field: 'pv', nodeId: s.pv });
  READ_PLAN.push({ group: 'sensors', tag, field: 'faulted', nodeId: s.faulted });
}
for (const [tag, v] of Object.entries(GJS_OPCUA_NODES.vfds)) {
  READ_PLAN.push({ group: 'equipment', tag, field: 'mode', nodeId: v.mode });
  READ_PLAN.push({ group: 'equipment', tag, field: 'remote', nodeId: v.remote });
  READ_PLAN.push({ group: 'equipment', tag, field: 'frequencyHz', nodeId: v.freqFbHz });
  READ_PLAN.push({ group: 'equipment', tag, field: 'manualSP', nodeId: v.manualSpHz });
  READ_PLAN.push({ group: 'equipment', tag, field: 'statusCode', nodeId: v.status });
  READ_PLAN.push({ group: 'equipment', tag, field: 'faulted', nodeId: v.faulted });
}
for (const [tag, c] of Object.entries(GJS_OPCUA_NODES.cvals)) {
  READ_PLAN.push({ group: 'valves', tag, field: 'mode', nodeId: c.mode });
  READ_PLAN.push({ group: 'valves', tag, field: 'positionPct', nodeId: c.pvPct });
  READ_PLAN.push({ group: 'valves', tag, field: 'targetPct', nodeId: c.activeSpPct });
  READ_PLAN.push({ group: 'valves', tag, field: 'faulted', nodeId: c.faulted });
}
for (const [tag, x] of Object.entries(GJS_OPCUA_NODES.xvals)) {
  READ_PLAN.push({ group: 'valves', tag, field: 'mode', nodeId: x.mode });
  READ_PLAN.push({ group: 'valves', tag, field: 'statusCode', nodeId: x.status });
  READ_PLAN.push({ group: 'valves', tag, field: 'faulted', nodeId: x.faulted });
}
for (const [tag, p] of Object.entries(GJS_OPCUA_NODES.pids)) {
  READ_PLAN.push({ group: 'pids', tag, field: 'sp', nodeId: p.sp });
  READ_PLAN.push({ group: 'pids', tag, field: 'cvPct', nodeId: p.out });
}

function broadcast(payload) {
  const txt = JSON.stringify(payload);
  for (const client of wss.clients) {
    if (client.readyState === 1) client.send(txt);
  }
}

async function connectOpcUa() {
  if (connecting) return;
  connecting = true;
  try {
    if (opcClient) {
      try { await opcClient.disconnect(); } catch {}
    }
    opcClient = OPCUAClient.create({
      endpointMustExist: false,
      securityMode: MessageSecurityMode.None,
      securityPolicy: SecurityPolicy.None,
      connectionStrategy: { initialDelay: 500, maxRetry: 1 },
    });
    await opcClient.connect(PLC_ENDPOINT);
    opcSession = await opcClient.createSession();
    health.connected = true;
    health.lastError = null;
    console.log(`[GJS2501 Gateway] Connected to PLC OPC UA at ${PLC_ENDPOINT}`);
  } catch (err) {
    health.connected = false;
    health.lastError = err instanceof Error ? err.message : String(err);
    opcSession = null;
  } finally {
    connecting = false;
  }
}

async function pollPlc() {
  health.dbConnected = historian.connected;
  health.dbSamplesFlushed = historian.totalFlushed;

  if (!opcSession) {
    broadcast({ type: 'health', health });
    return;
  }
  const t0 = Date.now();
  try {
    const nodesToRead = READ_PLAN.map((r) => ({ nodeId: r.nodeId, attributeId: AttributeIds.Value }));
    const results = await opcSession.read(nodesToRead);
    const snap = { sensors: {}, equipment: {}, valves: {}, pids: {} };
    let goodCount = 0;

    READ_PLAN.forEach((item, idx) => {
      const dv = results[idx];
      if (!dv || dv.statusCode.value !== 0) return;
      goodCount++;
      const val = dv.value?.value;
      if (!snap[item.group][item.tag]) snap[item.group][item.tag] = {};
      snap[item.group][item.tag][item.field] = typeof val === 'number' ? Number(val.toFixed(3)) : val;

      // Record numeric process telemetry into PostgreSQL + TimescaleDB
      if (typeof val === 'number' && Number.isFinite(val)) {
        if (item.group === 'sensors' && item.field === 'pv') {
          historian.recordSample(item.tag, val, 0.02);
        } else if (item.group === 'equipment' && item.field === 'frequencyHz') {
          historian.recordSample(`${item.tag}_HZ`, val, 0.1);
        } else if (item.group === 'valves' && item.field === 'positionPct') {
          historian.recordSample(`${item.tag}_POS`, val, 0.5);
        } else if (item.group === 'pids' && item.field === 'cvPct') {
          historian.recordSample(`${item.tag}__CV`, val, 0.5);
        }
      }
    });

    health.connected = true;
    health.latencyMs = Date.now() - t0;
    health.lastError = null;
    health.goodNodes = goodCount;
    health.totalNodes = READ_PLAN.length;
    health.dbConnected = historian.connected;
    health.dbSamplesFlushed = historian.totalFlushed;
    lastSnapshot = snap;
    broadcast({ type: 'snapshot', data: snap, health });
  } catch (err) {
    health.connected = false;
    health.lastError = err instanceof Error ? err.message : String(err);
    opcSession = null;
    broadcast({ type: 'health', health });
  }
}

app.get('/api/health', async (_req, res) => {
  const db = await historian.getStats();
  res.json({ ok: true, service: 'gjs2501-opcua-timescale-gateway', health, db });
});

app.get('/api/snapshot', (_req, res) => {
  res.json({ health, data: lastSnapshot });
});

app.get('/api/history', async (req, res) => {
  const tag = String(req.query.tag || 'B1F_FIT10601');
  const minutes = Math.min(43200, Math.max(1, Number(req.query.minutes || 60)));
  const rows = await historian.queryHistory(tag, minutes);
  res.json({ ok: true, tag, minutes, count: rows.length, rows });
});

app.post('/api/command', async (req, res) => {
  const { nodeId, value, dataType, tag = 'UNKNOWN', field = 'cmd', username = 'Operator' } = req.body ?? {};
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
    const statusCode = await opcSession.write({
      nodeId,
      attributeId: AttributeIds.Value,
      value: { value: { dataType: dt, value } },
    });
    const ok = statusCode.value === 0;
    await historian.logAudit({
      username,
      tag,
      field,
      newValue: value,
      plcStatus: ok ? 'OK' : 'PLC_ERROR',
      errorMsg: ok ? null : statusCode.toString(),
    });
    res.json({ ok, statusCode: statusCode.toString() });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    await historian.logAudit({ username, tag, field, newValue: value, plcStatus: 'PLC_ERROR', errorMsg: msg });
    res.status(500).json({ ok: false, error: msg });
  }
});

// HIL %I Physical Input Bridge via PLCSIM Advanced API (e.g., B1F_P601_REM, B1F_FA11002A_REM)
app.post('/api/hil', (req, res) => {
  const { ioTag, value } = req.body ?? {};
  if (!ioTag || typeof value !== 'boolean') {
    return res.status(400).json({ ok: false, error: 'Provide { ioTag: string, value: boolean }' });
  }
  const psScript = path.join(__dirname, 'tools', 'plcsim_gjs_manager.ps1');
  execFile(
    'powershell',
    ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', psScript, 'write-bool', '-IoTag', ioTag, '-IoVal', value ? '1' : '0'],
    { timeout: 10000 },
    (err, stdout, stderr) => {
      if (err) return res.status(500).json({ ok: false, error: stderr || err.message });
      res.json({ ok: true, instance: PLCSIM_INSTANCE, ioTag, value, output: stdout.trim() });
    }
  );
});

wss.on('connection', (ws) => {
  ws.send(JSON.stringify({ type: 'health', health }));
  if (Object.keys(lastSnapshot.sensors).length > 0) {
    ws.send(JSON.stringify({ type: 'snapshot', data: lastSnapshot, health }));
  }
});

async function boot() {
  await historian.init();
  if (historian.connected) {
    const count = await historian.syncTagRegistry(buildTagRegistryEntries());
    console.log(`[GJS2501 TimescaleDB] Synced ${count} OPC UA tags into plc_tag_map.`);
  }
  server.listen(PORT, () => {
    console.log(`[GJS2501 Gateway] Listening on http://127.0.0.1:${PORT} (WS: /ws | PLC: ${PLC_ENDPOINT})`);
    connectOpcUa();
    setInterval(() => {
      if (!opcSession) connectOpcUa();
      else pollPlc();
    }, POLL_MS);
  });
}

boot();
