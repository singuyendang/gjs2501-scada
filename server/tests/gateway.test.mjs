import test from 'node:test';
import assert from 'node:assert/strict';
import { GJS_S7_HIL_IO_MAP, GJS_S7_READ_MAP, resolveS7WriteAddress } from '../config/gjsS7Map.mjs';
import { TimescaleHistorian } from '../db/timescale.mjs';

test('GJS2501 S7-1217C non-optimized DB offset map covers all 43 read tags & exact write/HIL addresses', () => {
  assert.equal(Object.keys(GJS_S7_READ_MAP).length, 43);
  assert.equal(GJS_S7_READ_MAP['sensors.B1F_DPT10601.pv'], 'DB112,REAL32');
  assert.equal(GJS_S7_READ_MAP['equipment.B1F_P601.frequencyHz'], 'DB101,REAL28');
  assert.equal(GJS_S7_READ_MAP['valves.B1F_TCV10602.positionPct'], 'DB103,REAL24');
  assert.equal(GJS_S7_READ_MAP['pids.B1F_TCV10602_PID.sp'], 'DB4,REAL4');

  assert.equal(resolveS7WriteAddress('B1F_P601', 'Mode'), 'DB101,X0.2');
  assert.equal(resolveS7WriteAddress('B1F_TCV10602', 'M_SP'), 'DB103,REAL6');
  assert.equal(resolveS7WriteAddress('B1F_XV10602', 'M_Open'), 'DB105,X0.4');
  assert.equal(resolveS7WriteAddress('UNKNOWN', 'cmd', 'ns=3;s="B1F_P601_PID"."Setpoint"'), 'DB4,REAL0');

  assert.equal(GJS_S7_HIL_IO_MAP.B1F_P601_REM, 'I8.0');
  assert.equal(GJS_S7_HIL_IO_MAP.B1F_FA11002A_REM, 'I8.3');
});

test('PostgreSQL 17 + TimescaleDB (gjs2501_scada) historian writes, queries, and audits live rows', async () => {
  const dbUrl = process.env.DATABASE_URL ?? 'postgresql://postgres:scada_admin@localhost:5432/gjs2501_scada';
  const historian = new TimescaleHistorian(dbUrl);
  const ok = await historian.init();
  assert.equal(ok, true, 'TimescaleDB gjs2501_scada must be reachable');

  const testTag = 'B1F_DPT10601';
  historian.recordSample(testTag, 4.512, 0.001);
  await historian.flush();

  const rows = await historian.queryHistory(testTag, 5);
  assert.ok(rows.length >= 1, 'Expected at least 1 telemetry_samples row in TimescaleDB');
  assert.ok(Math.abs(Number(rows[rows.length - 1].val) - 4.512) < 0.01);

  await historian.logAudit({
    username: 'VerificationTest',
    tag: 'B1F_P601',
    field: 'Mode',
    newValue: true,
    plcStatus: 'OK',
    errorMsg: null,
  });

  const stats = await historian.getStats();
  assert.equal(stats.connected, true);
  assert.ok(stats.sampleCount >= 1);
  await historian.close();
});
