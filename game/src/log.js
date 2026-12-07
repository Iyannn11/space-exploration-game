// STARFALL SALVAGE — the discovery log and the 12-mission campaign:
// what was found, when, and which missions the run has completed.

import { MISSIONS, WIN_ORE_EQ } from './config.js';

/** An empty discovery log (newest first). */
export function createLog() {
  return [];
}

/** Prepend a log entry; the log keeps the last 40 entries. */
export function addLog(log, text, kind = 'info') {
  log.unshift({ text, kind });
  if (log.length > 40) log.pop();
}

/** The mission list with a done flag on each. */
export function createMissionState() {
  return MISSIONS.map((m) => ({ ...m, done: false }));
}

/** Mark newly satisfied missions done; returns the ones that just completed. */
export function evaluateMissions(state) {
  const done = [];
  for (const mission of state.missions) {
    if (mission.done) continue;
    if (missionSatisfied(mission.id, state)) {
      mission.done = true;
      done.push(mission);
    }
  }
  return done;
}

/** One mission's condition, read against the live run state. */
export function missionSatisfied(id, s) {
  switch (id) {
    case 'first-scan': return s.stats.scans >= 1;
    case 'first-salvage': return s.stats.salvaged >= 1;
    case 'three-planets': return s.planetsVisited.size >= 3;
    case 'ore-1000': return s.cargo.ore >= 1000;
    case 'slingshot-2': return s.bestChain >= 2;
    case 'slingshot-3': return s.bestChain >= 3;
    case 'relic-hunt': return s.cargo.relic >= 1;
    case 'data-100': return s.cargo.data >= 100;
    case 'salvage-10': return s.stats.salvaged >= 10;
    case 'ore-eq-5000': return s.oreEq >= 5000;
    case 'all-planets': return s.planetsVisited.size >= 8;
    case 'grand-haul': return s.oreEq >= WIN_ORE_EQ;
    default: return false;
  }
}

/** Short progress text for one mission, e.g. "3/8" or "DONE". */
export function missionProgress(mission, state) {
  if (mission.done) return 'DONE';
  switch (mission.id) {
    case 'three-planets': return `${state.planetsVisited.size}/3`;
    case 'ore-1000': return `${Math.min(state.cargo.ore, 1000)}/1000`;
    case 'slingshot-2': return `×${Math.min(state.bestChain, 2)}/2`;
    case 'slingshot-3': return `×${Math.min(state.bestChain, 3)}/3`;
    case 'data-100': return `${Math.min(state.cargo.data, 100)}/100`;
    case 'salvage-10': return `${Math.min(state.stats.salvaged, 10)}/10`;
    case 'ore-eq-5000': return `${Math.min(state.oreEq, 5000)}/5000`;
    case 'all-planets': return `${state.planetsVisited.size}/8`;
    case 'grand-haul': return `${Math.min(state.oreEq, WIN_ORE_EQ)}/${WIN_ORE_EQ}`;
    default: return '—';
  }
}

/** Final score: haul value plus bonuses for touring, salvaging, missions and assists. */
export function computeScore(state) {
  const missionsDone = state.missions.filter((m) => m.done).length;
  return (
    state.oreEq +
    state.planetsVisited.size * 300 +
    state.stats.salvaged * 150 +
    missionsDone * 400 +
    state.bestChain * 500
  );
}
