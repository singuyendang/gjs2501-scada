import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import http from 'node:http';
import { createRequire } from 'node:module';
import { WebSocketServer } from 'ws';
import { AttributeIds, DataType, MessageSecurityMode, OPCUAClient, SecurityPolicy } from 'node-opcua-client';
import { GJS_OPCUA_NODES } from './config/gjsTagMap.mjs';
import { GJS_S7_HIL_IO_MAP, GJS_S7_READ_MAP, resolveS7WriteAddress } from './config/gjsS7Map.mjs';
import { TimescaleHistorian } from './db/timescale.mjs';

const require = createRequire(import.meta.url);
const NodeS7 = require('nodes7');

const PORT = Number(process.env.PORT ?? 3002);
const PLC_PROTOCOL = (process.env.PLC_PROTOCOL ?? 's7').toLowerCase(); // 's7' | 'opcua'
const PLC_S7_HOST = process.env.PLC_S7_HOST ?? '127.0.0.1';
const PLC_S7_PORT = Number(process.env.PLC_S7_PORT ?? 102);
const PLC_S7_RACK = Number(process.env.PLC_S7_RACK ?? 0);
const PLC_S7_SLOT = Number(process.env.PLC_S7_SLOT ?? 1);
const PLC_OPCUA_ENDPOINT = process.env.PLC_OPCUA_ENDPOINT ?? 'opc.tcp://192.168.10.21:4840';
const POLL_MS = Number(process.env.PLC_POLL_MS ?? 500);
const DATABASE_URL = process.env.DATABASE_URL ?? 'postgresql://postgres:scada_admin@localhost:5432/gjs2501_scada';

const app = express();
app.use(cors({ origin: true }));
app.use(express.json());

const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/ws' });
const historian = new TimescaleHistorian(DATABASE_URL);

// ---- Shared Driver State ----
let opcClient = null;
let opcSession = null;
let s7Conn = null;
let s7Connected = false;
let connecting = false;
let lastSnapshot = { sensors: {}, equipment: {}, valves: {}, pids: {} };

const health = {
  connected: false,
  protocol: PLC_PROTOCOL,
  endpoint:
    PLC_PROTOCOL === 's7'
      ? `s7://${PLC_S7_HOST}:${PLC_S7_PORT} (Rack ${PLC_S7_RACK}/Slot ${PLC_S7_SLOT} via NetToPLCSim)`
      : PLC_OPCUA_ENDPOINT,
  latencyMs: 0,
  cpuModel: 'SIMATIC S7-1217C DC/DC/DC (FW V4.6)',
  lastError:
    PLC_PROTOCOL === 's7'
      ? `Connecting to S7-1217C via NetToPLCSim (${PLC_S7_HOST}:${PLC_S7_PORT})...`
      : `Connecting to S7-1217C OPC UA (${PLC_OPCUA_ENDPOINT})...`,
  goodNodes: 0,
  totalNodes: Object.keys(GJS_S7_READ_MAP).length,
  dbConnected: false,
  dbSamplesFlushed: 0,
};

function buildTagRegistryEntries() {
  const entries = [];
  if (PLC_PROTOCOL === 's7') {
    for (const [key, addr] of Object.entries(GJS_S7_READ_MAP)) {
      const [group, tag, field] = key.split('.');
      const sub = tag.includes('11003') || tag.includes('FA11002A') ? 'exh' : 'pcw';
      const dt = addr.includes('REAL') ? 'REAL' : addr.includes('INT') ? 'INT' : 'BOOL';
      const dir = field === 'mode' || field === 'manualSP' || field === 'sp' ? 'RW' : 'R';
      entries.push({
        webTag: tag,
        webField: field,
        subsystem: sub,
        plcAddress: addr,
        dataType: dt,
        direction: dir,
        notes: `S7-1217C (${group}) via NetToPLCSim`,
      });
    }
    return entries;
  }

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

// Flat OPC UA read plan (used when PLC_PROTOCOL=opcua)
const OPCUA_READ_PLAN = [];
for (const [tag, s] of Object.entries(GJS_OPCUA_NODES.sensors)) {
  OPCUA_READ_PLAN.push({ group: 'sensors', tag, field: 'pv', nodeId: s.pv });
  OPCUA_READ_PLAN.push({ group: 'sensors', tag, field: 'faulted', nodeId: s.faulted });
}
for (const [tag, v] of Object.entries(GJS_OPCUA_NODES.vfds)) {
  OPCUA_READ_PLAN.push({ group: 'equipment', tag, field: 'mode', nodeId: v.mode });
  OPCUA_READ_PLAN.push({ group: 'equipment', tag, field: 'remote', nodeId: v.remote });
  OPCUA_READ_PLAN.push({ group: 'equipment', tag, field: 'frequencyHz', nodeId: v.freqFbHz });
  OPCUA_READ_PLAN.push({ group: 'equipment', tag, field: 'manualSP', nodeId: v.manualSpHz });
  OPCUA_READ_PLAN.push({ group: 'equipment', tag, field: 'statusCode', nodeId: v.status });
  OPCUA_READ_PLAN.push({ group: 'equipment', tag, field: 'faulted', nodeId: v.faulted });
}
for (const [tag, c] of Object.entries(GJS_OPCUA_NODES.cvals)) {
  OPCUA_READ_PLAN.push({ group: 'valves', tag, field: 'mode', nodeId: c.mode });
  OPCUA_READ_PLAN.push({ group: 'valves', tag, field: 'positionPct', nodeId: c.pvPct });
  OPCUA_READ_PLAN.push({ group: 'valves', tag, field: 'targetPct', nodeId: c.activeSpPct });
  OPCUA_READ_PLAN.push({ group: 'valves', tag, field: 'faulted', nodeId: c.faulted });
}
for (const [tag, x] of Object.entries(GJS_OPCUA_NODES.xvals)) {
  OPCUA_READ_PLAN.push({ group: 'valves', tag, field: 'mode', nodeId: x.mode });
  OPCUA_READ_PLAN.push({ group: 'valves', tag, field: 'statusCode', nodeId: x.status });
  OPCUA_READ_PLAN.push({ group: 'valves', tag, field: 'faulted', nodeId: x.faulted });
}
for (const [tag, p] of Object.entries(GJS_OPCUA_NODES.pids)) {
  OPCUA_READ_PLAN.push({ group: 'pids', tag, field: 'sp', nodeId: p.sp });
  OPCUA_READ_PLAN.push({ group: 'pids', tag, field: 'cvPct', nodeId: p.out });
}

function broadcast(payload) {
  const txt = JSON.stringify(payload);
  for (const client of wss.clients) {
    if (client.readyState === 1) client.send(txt);
  }
}

function ingestTelemetryToHistorian(group, tag, field, val) {
  if (typeof val !== 'number' || !Number.isFinite(val)) return;
  if (group === 'sensors' && field === 'pv') {
    historian.recordSample(tag, val, 0.02);
  } else if (group === 'equipment' && field === 'frequencyHz') {
    historian.recordSample(`${tag}_HZ`, val, 0.1);
  } else if (group === 'valves' && field === 'positionPct') {
    historian.recordSample(`${tag}_POS`, val, 0.5);
  } else if (group === 'pids' && (field === 'cvPct' || field === 'sp')) {
    historian.recordSample(`${tag}__${field.toUpperCase()}`, val, 0.2);
  }
}

// ============================================================================
// DRIVER A: S7 PROTOCOL (nodes7 -> NetToPLCSim -> S7-PLCSIM V18 CPU 1217C)
// ============================================================================
function connectS7() {
  if (connecting || s7Connected) return;
  connecting = true;
  if (s7Conn) {
    try { s7Conn.dropConnection(() => {}); } catch {}
    s7Conn = null;
  }
  const conn = new NodeS7({ silent: true });
  conn.initiateConnection(
    { port: PLC_S7_PORT, host: PLC_S7_HOST, rack: PLC_S7_RACK, slot: PLC_S7_SLOT, timeout: 3000 },
    (err) => {
      connecting = false;
      if (err) {
        s7Connected = false;
        s7Conn = null;
        health.connected = false;
        health.lastError = `S7 NetToPLCSim connect failed (${PLC_S7_HOST}:${PLC_S7_PORT}): ${err?.message ?? err}`;
        broadcast({ type: 'health', health });
        return;
      }
      conn.setTranslationCB((tag) => GJS_S7_READ_MAP[tag] ?? tag);
      conn.addItems(Object.keys(GJS_S7_READ_MAP));
      s7Conn = conn;
      s7Connected = true;
      health.connected = true;
      health.lastError = null;
      console.log(`[GJS2501 S7 Gateway] Connected to CPU 1217C via ${PLC_S7_HOST}:${PLC_S7_PORT} (Rack ${PLC_S7_RACK}/Slot ${PLC_S7_SLOT})`);
    }
  );
}

function pollS7() {
  health.dbConnected = historian.connected;
  health.dbSamplesFlushed = historian.totalFlushed;
  if (!s7Conn || !s7Connected) {
    broadcast({ type: 'health', health });
    return;
  }
  const t0 = Date.now();
  s7Conn.readAllItems((err, values) => {
    if (err) {
      s7Connected = false;
      health.connected = false;
      health.lastError = `S7 read error (verify PUT/GET enabled & Non-Optimized DBs): ${err?.message ?? err}`;
      try { s7Conn.dropConnection(() => {}); } catch {}
      s7Conn = null;
      broadcast({ type: 'health', health });
      return;
    }
    const snap = { sensors: {}, equipment: {}, valves: {}, pids: {} };
    let goodCount = 0;
    for (const [key, rawVal] of Object.entries(values ?? {})) {
      if (rawVal === undefined || rawVal === null || rawVal === 'BAD 255') continue;
      const [group, tag, field] = key.split('.');
      if (!snap[group]) continue;
      goodCount++;
      if (!snap[group][tag]) snap[group][tag] = {};
      const cleanVal = typeof rawVal === 'number' ? Number(rawVal.toFixed(3)) : rawVal;
      snap[group][tag][field] = cleanVal;
      ingestTelemetryToHistorian(group, tag, field, cleanVal);
    }
    health.connected = true;
    health.latencyMs = Date.now() - t0;
    health.lastError = null;
    health.goodNodes = goodCount;
    health.totalNodes = Object.keys(GJS_S7_READ_MAP).length;
    health.dbConnected = historian.connected;
    health.dbSamplesFlushed = historian.totalFlushed;
    lastSnapshot = snap;
    broadcast({ type: 'snapshot', data: snap, health });
  });
}

function writeS7Item(s7Addr, value) {
  return new Promise((resolve, reject) => {
    if (!s7Conn || !s7Connected) return reject(new Error('S7 PLC not connected via NetToPLCSim'));
    s7Conn.writeItems(s7Addr, value, (err) => {
      if (err) return reject(new Error(String(err?.message ?? err)));
      resolve(true);
    });
  });
}

// ============================================================================
// DRIVER B: OPC UA (Direct Physical SIMATIC S7-1217C OPC UA Server :4840)
// ============================================================================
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
    await opcClient.connect(PLC_OPCUA_ENDPOINT);
    opcSession = await opcClient.createSession();
    health.connected = true;
    health.lastError = null;
    console.log(`[GJS2501 OPC UA Gateway] Connected to CPU 1217C at ${PLC_OPCUA_ENDPOINT}`);
  } catch (err) {
    health.connected = false;
    health.lastError = err instanceof Error ? err.message : String(err);
    opcSession = null;
  } finally {
    connecting = false;
  }
}

async function pollOpcUa() {
  health.dbConnected = historian.connected;
  health.dbSamplesFlushed = historian.totalFlushed;
  if (!opcSession) {
    broadcast({ type: 'health', health });
    return;
  }
  const t0 = Date.now();
  try {
    const nodesToRead = OPCUA_READ_PLAN.map((r) => ({ nodeId: r.nodeId, attributeId: AttributeIds.Value }));
    const results = await opcSession.read(nodesToRead);
    const snap = { sensors: {}, equipment: {}, valves: {}, pids: {} };
    let goodCount = 0;

    OPCUA_READ_PLAN.forEach((item, idx) => {
      const dv = results[idx];
      if (!dv || dv.statusCode.value !== 0) return;
      goodCount++;
      const val = dv.value?.value;
      if (!snap[item.group][item.tag]) snap[item.group][item.tag] = {};
      const cleanVal = typeof val === 'number' ? Number(val.toFixed(3)) : val;
      snap[item.group][item.tag][item.field] = cleanVal;
      ingestTelemetryToHistorian(item.group, item.tag, item.field, cleanVal);
    });

    health.connected = true;
    health.latencyMs = Date.now() - t0;
    health.lastError = null;
    health.goodNodes = goodCount;
    health.totalNodes = OPCUA_READ_PLAN.length;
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

// ============================================================================
// REST & WEBSOCKET API
// ============================================================================
app.get('/api/health', async (_req, res) => {
  const db = await historian.getStats();
  res.json({ ok: true, service: 'gjs2501-s7-opcua-timescale-gateway', health, db });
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
  const { nodeId, s7Address, value, dataType, tag = 'UNKNOWN', field = 'cmd', username = 'Operator' } = req.body ?? {};
  try {
    if (PLC_PROTOCOL === 's7') {
      const addr = s7Address || resolveS7WriteAddress(tag, field, nodeId);
      if (!addr) {
        return res.status(400).json({ ok: false, error: `No S7 address mapped for ${tag}.${field} (${nodeId})` });
      }
      await writeS7Item(addr, value);
      await historian.logAudit({ username, tag, field, newValue: value, plcStatus: 'OK', errorMsg: null });
      return res.json({ ok: true, protocol: 's7', address: addr, value });
    }

    if (!opcSession || !nodeId) {
      return res.status(503).json({ ok: false, error: 'PLC OPC UA session not connected' });
    }
    const dt =
      dataType === 'Boolean' ? DataType.Boolean : dataType === 'Int16' ? DataType.Int16 : DataType.Float;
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
    res.json({ ok, protocol: 'opcua', statusCode: statusCode.toString() });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    await historian.logAudit({ username, tag, field, newValue: value, plcStatus: 'PLC_ERROR', errorMsg: msg });
    res.status(503).json({ ok: false, error: msg });
  }
});

// HIL %I Physical Input Write via S7 Protocol (NetToPLCSim -> S7-PLCSIM V18 CPU 1217C)
app.post('/api/hil', async (req, res) => {
  const { ioTag, value, username = 'Operator' } = req.body ?? {};
  if (!ioTag || typeof value !== 'boolean') {
    return res.status(400).json({ ok: false, error: 'Provide { ioTag: string, value: boolean }' });
  }
  const s7Bit = GJS_S7_HIL_IO_MAP[ioTag];
  if (!s7Bit) {
    return res.status(400).json({ ok: false, error: `Unknown S7-1217C %I tag: ${ioTag}` });
  }
  try {
    if (PLC_PROTOCOL === 's7') {
      await writeS7Item(s7Bit, value);
      await historian.logAudit({ username, tag: ioTag, field: s7Bit, newValue: value, plcStatus: 'OK', errorMsg: null });
      return res.json({ ok: true, protocol: 's7', ioTag, address: s7Bit, value });
    }
    return res.status(400).json({ ok: false, error: 'Direct %I HIL writes require PLC_PROTOCOL=s7 (S7-PLCSIM + NetToPLCSim)' });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    await historian.logAudit({ username, tag: ioTag, field: s7Bit, newValue: value, plcStatus: 'PLC_ERROR', errorMsg: msg });
    res.status(503).json({ ok: false, error: msg });
  }
});

wss.on('connection', (ws) => {
  ws.send(JSON.stringify({ type: 'health', health }));
  if (Object.keys(lastSnapshot.sensors).length > 0) {
    ws.send(JSON.stringify({ type: 'snapshot', data: lastSnapshot, health }));
  }
});

let lastConnectAttemptMs = 0;
const RECONNECT_BACKOFF_MS = Number(process.env.PLC_RECONNECT_MS ?? 3000);

async function boot() {
  await historian.init();
  health.dbConnected = historian.connected;
  if (historian.connected) {
    const count = await historian.syncTagRegistry(buildTagRegistryEntries());
    console.log(`[GJS2501 TimescaleDB] Synced ${count} ${PLC_PROTOCOL.toUpperCase()} tags into plc_tag_map.`);
  }
  server.listen(PORT, '0.0.0.0', () => {
    console.log(
      `[GJS2501 Gateway] Listening on http://0.0.0.0:${PORT} (WS: /ws | Mode: ${PLC_PROTOCOL.toUpperCase()} | Target: ${health.endpoint})`
    );
    if (PLC_PROTOCOL === 's7') {
      lastConnectAttemptMs = Date.now();
      connectS7();
      setInterval(() => {
        if (!s7Connected) {
          if (Date.now() - lastConnectAttemptMs >= RECONNECT_BACKOFF_MS) {
            lastConnectAttemptMs = Date.now();
            connectS7();
          }
        } else {
          pollS7();
        }
      }, POLL_MS);
    } else {
      lastConnectAttemptMs = Date.now();
      connectOpcUa();
      setInterval(() => {
        if (!opcSession) {
          if (Date.now() - lastConnectAttemptMs >= RECONNECT_BACKOFF_MS) {
            lastConnectAttemptMs = Date.now();
            connectOpcUa();
          }
        } else {
          pollOpcUa();
        }
      }, POLL_MS);
    }
  });
}

boot();
