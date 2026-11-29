import test from 'node:test';
import assert from 'node:assert/strict';
import { createInitialPlantState, GJS_IO_CHANNELS } from '../src/simulation/initialState.ts';
import { stepPlantPhysics } from '../src/simulation/physicsEngine.ts';
import { cvToVfdHz, VFD_MIN_HZ } from '../src/simulation/pid.ts';

test('GJS2501 IO list contains exact 36 active S7-1217C channels', () => {
  assert.equal(GJS_IO_CHANNELS.length, 36);
  assert.equal(GJS_IO_CHANNELS.filter((c) => c.type === 'DI').length, 14);
  assert.equal(GJS_IO_CHANNELS.filter((c) => c.type === 'DO').length, 10);
  assert.equal(GJS_IO_CHANNELS.filter((c) => c.type === 'AI').length, 9);
  assert.equal(GJS_IO_CHANNELS.filter((c) => c.type === 'AO').length, 3);
});

test('COHR2401 VFD frequency floor strictly enforces 15.0 Hz minimum while running', () => {
  assert.equal(cvToVfdHz(0, false), 0);
  assert.equal(cvToVfdHz(5, true), VFD_MIN_HZ);
  assert.equal(cvToVfdHz(100, true), 50.0);
});

test('PCW & EXH PID_Compact loops stabilize and respect manual-only valves XV-10603/04', () => {
  let state = createInitialPlantState();
  assert.equal(state.valves.B1F_XV10603.manualOnly, true);
  assert.equal(state.valves.B1F_XV10604.manualOnly, true);

  for (let i = 0; i < 40; i++) {
    state = stepPlantPhysics(state, 1.0);
  }

  assert.equal(state.equipment.B1F_P601.status, 'RUNNING');
  assert.equal(state.equipment.B1F_FA11002A.status, 'RUNNING');
  assert.ok(state.sensors.B1F_DPT10601.pv > 1.5 && state.sensors.B1F_DPT10601.pv < 3.6);
  assert.ok(state.sensors.B1F_TT10601.pv > 18.0 && state.sensors.B1F_TT10601.pv < 26.5);
  assert.ok(state.sensors.B1F_PIT11003.pv < -200 && state.sensors.B1F_PIT11003.pv > -520);
  assert.ok(state.trends.length >= 20);
  assert.ok(state.trends[state.trends.length - 1].values['B1F_P601_PID__SP'] === 2.5);
});

test('WinCC 4-state alarm lifecycle transitions CAME_IN -> WENT_OUT when fault clears', () => {
  let state = createInitialPlantState();
  state.equipment.B1F_P601.faulted = true;
  state = stepPlantPhysics(state, 1.0);
  const active = state.alarms.find((a) => a.tag === 'B1F_P601');
  assert.ok(active);
  assert.equal(active.state, 'CAME_IN');
  assert.equal(state.equipment.B1F_P601.frequencyHz, 0);

  state.equipment.B1F_P601.faulted = false;
  state = stepPlantPhysics(state, 1.0);
  const cleared = state.alarms.find((a) => a.tag === 'B1F_P601');
  assert.ok(cleared);
  assert.equal(cleared.state, 'WENT_OUT');
  assert.equal(cleared.active, false);
  assert.equal(cleared.acknowledged, false);
});
