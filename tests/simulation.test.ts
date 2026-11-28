import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createInitialPlantData } from '../src/simulation/initialState.ts';
import { evaluateAlarms, stepPlantPhysics } from '../src/simulation/physicsEngine.ts';
import { useGjsStore } from '../src/store/gjsStore.ts';

describe('GJS2501 Physics, PLC Interlocks & SCADA Store', () => {
  it('converges PCW supply temperature (TT-10601) toward 18.0°C setpoint via TCV-10602 PID', () => {
    let plant = createInitialPlantData();
    plant.sensors.B1F_TT10601.pv = 24.5;
    for (let i = 0; i < 200; i++) {
      plant = stepPlantPhysics(plant, 0.5);
    }
    assert.ok(Math.abs(plant.sensors.B1F_TT10601.pv - 18.0) < 1.5, `Expected ~18C, got ${plant.sensors.B1F_TT10601.pv}`);
    assert.ok(plant.cvals.B1F_TCV10602.pvPct > 25);
  });

  it('converges GEX duct static pressure (PIT-11003) toward -950 Pa setpoint via FA-11002A PID', () => {
    let plant = createInitialPlantData();
    plant.sensors.B1F_PIT11003.pv = -500;
    for (let i = 0; i < 200; i++) {
      plant = stepPlantPhysics(plant, 0.5);
    }
    assert.ok(Math.abs(plant.sensors.B1F_PIT11003.pv - -950) < 120, `Expected ~-950Pa, got ${plant.sensors.B1F_PIT11003.pv}`);
    assert.ok(plant.vfds.B1F_FA11002A.freqFbHz >= 15 && plant.vfds.B1F_FA11002A.freqFbHz <= 50);
  });

  it('stops single-coil VFD immediately on hardware fault and ramps frequency to 0 Hz', () => {
    let plant = createInitialPlantData();
    plant.vfds.B1F_P601.hwFault = true;
    for (let i = 0; i < 30; i++) {
      plant = stepPlantPhysics(plant, 0.5);
    }
    assert.equal(plant.vfds.B1F_P601.faulted, true);
    assert.equal(plant.vfds.B1F_P601.cmdStart, false);
    assert.equal(plant.vfds.B1F_P601.runFb, false);
    assert.ok(plant.vfds.B1F_P601.freqFbHz < 1);
  });

  it('opens XV-10601 bypass valve automatically when PIT-10601 > 4.5 barg and closes < 3.8 barg', () => {
    let plant = createInitialPlantData();
    plant.sensors.B1F_PIT10601.pv = 4.9;
    plant = stepPlantPhysics(plant, 0.2);
    assert.equal(plant.xvals.B1F_XV10601.openFb, true);

    plant.sensors.B1F_PIT10601.pv = 3.2;
    plant = stepPlantPhysics(plant, 0.2);
    assert.equal(plant.xvals.B1F_XV10601.openFb, false);
  });

  it('blocks SCADA VFD commands when Local selector (REM = FALSE) is active', () => {
    const store = useGjsStore.getState();
    store.setVfdRemote('B1F_P601', false);
    assert.equal(useGjsStore.getState().plant.vfds.B1F_P601.remote, false);
    assert.equal(useGjsStore.getState().plant.vfds.B1F_P601.mode, 'MANUAL');

    // Attempt to switch back to AUTO while Local -> must stay MANUAL
    useGjsStore.getState().setVfdMode('B1F_P601', 'AUTO');
    assert.equal(useGjsStore.getState().plant.vfds.B1F_P601.mode, 'MANUAL');

    // Restore remote
    useGjsStore.getState().setVfdRemote('B1F_P601', true);
    useGjsStore.getState().setVfdMode('B1F_P601', 'AUTO');
    assert.equal(useGjsStore.getState().plant.vfds.B1F_P601.mode, 'AUTO');
  });

  it('enforces manual-only policy on XV-10603 (RO Make-up) and XV-10604 (Drain)', () => {
    const store = useGjsStore.getState();
    store.setXvalMode('B1F_XV10603', 'AUTO');
    store.setXvalMode('B1F_XV10604', 'AUTO');
    assert.equal(useGjsStore.getState().plant.xvals.B1F_XV10603.mode, 'MANUAL');
    assert.equal(useGjsStore.getState().plant.xvals.B1F_XV10604.mode, 'MANUAL');
  });

  it('tracks WinCC 4-state alarm transitions (CAME_IN -> WENT_OUT)', () => {
    const plant = createInitialPlantData();
    plant.vfds.B1F_FA11002A.faulted = true;
    const alarms1 = evaluateAlarms(plant, [], 1000);
    assert.ok(alarms1.some((a) => a.tag === 'B1F_FA11002A' && a.state === 'CAME_IN'));

    plant.vfds.B1F_FA11002A.faulted = false;
    const alarms2 = evaluateAlarms(plant, alarms1, 2000);
    assert.ok(alarms2.some((a) => a.tag === 'B1F_FA11002A' && a.state === 'WENT_OUT'));
  });
});
