import { create } from 'zustand';
import { SOP_MANUALS, type Gjs3DCamPreset } from '../training/sopManual.ts';
import { TRAINING_CHALLENGES } from '../training/trainingScenarios.ts';
import { createInitialPlantState } from '../simulation/initialState.ts';
import { useGjsStore } from './gjsStore.ts';

export type TrainingPanelTab = 'explore' | 'sop' | 'challenge';

export interface ActiveChallengeRun {
  challengeId: string;
  startedSimTimeSec: number;
  durationSec: number;
  status: 'RUNNING' | 'PASSED' | 'FAILED';
  finishedAtSimTimeSec: number | null;
}

interface GjsTrainingStore {
  panelTab: TrainingPanelTab;
  camPreset: Gjs3DCamPreset;
  camPresetSeq: number;
  selectedTag: string | null;

  activeSopId: string | null;
  activeSopStepIndex: number;
  activeChallenge: ActiveChallengeRun | null;

  setPanelTab: (tab: TrainingPanelTab) => void;
  requestCamPreset: (preset: Gjs3DCamPreset) => void;
  setSelectedTag: (tag: string | null) => void;

  startSop: (sopId: string) => void;
  setSopStepIndex: (idx: number) => void;
  stopSop: () => void;

  startChallenge: (challengeId: string) => void;
  stopChallenge: () => void;
  syncChallengeStatus: (simTimeSec: number) => void;
}

export const useTrainingStore = create<GjsTrainingStore>((set, get) => ({
  panelTab: 'explore',
  camPreset: 'full',
  camPresetSeq: 0,
  selectedTag: null,

  activeSopId: null,
  activeSopStepIndex: 0,
  activeChallenge: null,

  setPanelTab: (tab) => set({ panelTab: tab }),
  requestCamPreset: (preset) =>
    set((s) => ({ camPreset: preset, camPresetSeq: s.camPresetSeq + 1 })),
  setSelectedTag: (tag) => set({ selectedTag: tag }),

  startSop: (sopId) => {
    const sop = SOP_MANUALS.find((s) => s.id === sopId);
    if (!sop) return;
    set((s) => ({
      activeSopId: sopId,
      activeSopStepIndex: 0,
      activeChallenge: null,
      panelTab: 'sop',
      camPreset: sop.camPreset,
      camPresetSeq: s.camPresetSeq + 1,
    }));
  },

  setSopStepIndex: (idx) => set({ activeSopStepIndex: idx }),
  stopSop: () => set({ activeSopId: null, activeSopStepIndex: 0 }),

  startChallenge: (challengeId) => {
    const ch = TRAINING_CHALLENGES.find((c) => c.id === challengeId);
    if (!ch) return;
    const freshPlant = ch.injectFault(createInitialPlantState());
    freshPlant.sandbox.paused = false;
    useGjsStore.setState({
      plant: freshPlant,
      openFaceplates: [],
      locatedTarget: null,
    });
    // Tick once immediately so alarms/fault states register right away
    useGjsStore.getState().tick(0.5);
    const startSim = useGjsStore.getState().plant.simTimeSec;

    set((s) => ({
      activeChallenge: {
        challengeId,
        startedSimTimeSec: startSim,
        durationSec: ch.durationSec,
        status: 'RUNNING',
        finishedAtSimTimeSec: null,
      },
      activeSopId: null,
      panelTab: 'challenge',
      camPreset: ch.camPreset,
      camPresetSeq: s.camPresetSeq + 1,
    }));
  },

  stopChallenge: () => set({ activeChallenge: null }),

  syncChallengeStatus: (simTimeSec) => {
    const run = get().activeChallenge;
    if (!run || run.status !== 'RUNNING') return;
    const ch = TRAINING_CHALLENGES.find((c) => c.id === run.challengeId);
    if (!ch) return;

    const plant = useGjsStore.getState().plant;
    const allMet = ch.criteria.every((c) => c.check(plant));
    const elapsed = simTimeSec - run.startedSimTimeSec;

    if (allMet && elapsed >= 3) {
      set({
        activeChallenge: {
          ...run,
          status: 'PASSED',
          finishedAtSimTimeSec: simTimeSec,
        },
      });
    } else if (elapsed >= run.durationSec) {
      set({
        activeChallenge: {
          ...run,
          status: 'FAILED',
          finishedAtSimTimeSec: simTimeSec,
        },
      });
    }
  },
}));
