import test from 'node:test';
import assert from 'node:assert/strict';
import { createInitialPlantState, GJS_IO_CHANNELS } from '../src/simulation/initialState.ts';
import { stepPlantPhysics } from '../src/simulation/physicsEngine.ts';
import { cvToVfdHz, VFD_MIN_HZ } from '../src/simulation/pid.ts';
import { SOP_MANUALS } from '../src/training/sopManual.ts';
import { TRAINING_CHALLENGES } from '../src/training/trainingScenarios.ts';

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

test('P&ID-PCW-001 & GEX-001 PID loops stabilize around design setpoints (DPT 4.5 bar, TT-10602 13°C, PIT-11003 -800 Pa)', () => {
  let state = createInitialPlantState();
  assert.equal(state.pids.B1F_TCV10602_PID.sensorTag, 'B1F_TT10602');
  assert.equal(state.valves.B1F_XV10604.manualOnly, true);

  for (let i = 0; i < 60; i++) {
    state = stepPlantPhysics(state, 1.0);
  }

  assert.equal(state.equipment.B1F_P601.status, 'RUNNING');
  assert.equal(state.equipment.B1F_FA11002A.status, 'RUNNING');
  assert.ok(state.sensors.B1F_DPT10601.pv >= 3.8 && state.sensors.B1F_DPT10601.pv <= 5.0, `DPT=${state.sensors.B1F_DPT10601.pv}`);
  assert.ok(state.sensors.B1F_TT10602.pv >= 10.5 && state.sensors.B1F_TT10602.pv <= 15.5, `TT2=${state.sensors.B1F_TT10602.pv}`);
  assert.ok(state.sensors.B1F_TT10601.pv > state.sensors.B1F_TT10602.pv + 4.0, 'Return temp TT-10601 must exceed supply temp TT-10602');
  assert.ok(state.sensors.B1F_PIT11003.pv <= -650 && state.sensors.B1F_PIT11003.pv >= -1000, `PIT11003=${state.sensors.B1F_PIT11003.pv}`);
  assert.ok(state.trends.length >= 20);
  assert.equal(state.trends[state.trends.length - 1].values['B1F_P601_PID__SP'], 4.5);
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

test('All 4 SOP manuals pass 100% of steps on healthy steady-state plant', () => {
  assert.equal(SOP_MANUALS.length, 4);
  let state = createInitialPlantState();
  for (let i = 0; i < 30; i++) state = stepPlantPhysics(state, 1.0);
  for (const sop of SOP_MANUALS) {
    for (const step of sop.steps) {
      assert.equal(step.checkDone(state), true, `${sop.code} ${step.id} should be done on healthy plant`);
    }
  }
});

test('2-way verification of all 4 OTS Timed Challenges (no-fix => FAIL, reference-fix => PASS)', () => {
  assert.equal(TRAINING_CHALLENGES.length, 4);

  for (const ch of TRAINING_CHALLENGES) {
    // 1) Without operator fix: must FAIL (not all criteria met after 45s)
    let broken = ch.injectFault(createInitialPlantState());
    for (let i = 0; i < 45; i++) {
      broken = stepPlantPhysics(broken, 1.0);
    }
    const passedWithoutFix = ch.criteria.every((c) => c.check(broken));
    assert.equal(passedWithoutFix, false, `${ch.code} should NOT pass without operator fix`);

    // 2) With reference operator fix: must PASS all 3 criteria within 60s
    let fixed = ch.applyReferenceFix(broken);
    for (let i = 0; i < 60; i++) {
      fixed = stepPlantPhysics(fixed, 1.0);
    }
    // Ack any transient alarms that came in during recovery
    fixed.alarms = fixed.alarms.map((a) => ({
      ...a,
      acknowledged: true,
      ackTime: a.ackTime ?? '00:01:00',
      state: a.active ? 'CAME_IN_ACK' : 'WENT_OUT_ACK',
    }));
    for (const cr of ch.criteria) {
      assert.equal(
        cr.check(fixed),
        true,
        `${ch.code} criterion "${cr.label}" failed after reference fix (P601=${fixed.equipment.B1F_P601.status}, DPT=${fixed.sensors.B1F_DPT10601.pv}, TT2=${fixed.sensors.B1F_TT10602.pv}, PIT=${fixed.sensors.B1F_PIT10601.pv}, PIT11003=${fixed.sensors.B1F_PIT11003.pv})`
      );
    }
  }
});
