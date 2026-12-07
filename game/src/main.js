// STARFALL SALVAGE — the game loop: state, input routing, salvaging, visits,
// the win check, the end screen, and the staged demo states used for screenshots.

import {
  WIN_ORE_EQ,
  SALVAGE_FUEL_COST,
  SALVAGE_RANGE,
  RESOURCE_DEFS,
} from './config.js';
import {
  createWorld,
  updateWorldPositions,
  oreEquivalent,
  nearestSite,
  planetAt,
  planetOfSite,
} from './world.js';
import {
  createShip,
  applyThrust,
  updateShip,
  tryGravityAssist,
  expireAssistChain,
  refineIceToFuel,
} from './ship.js';
import { createInput, thrustInput, takePressed, takeClick, takeWheel } from './input.js';
import { createLog, addLog, createMissionState, evaluateMissions, computeScore } from './log.js';
import {
  createRenderer,
  resizeRenderer,
  drawScene,
  updateHud,
  showBanner,
  updateBanner,
  showSitePanel,
  showPlanetPanel,
  hideScanPanel,
  showWinOverlay,
  worldToScreen,
  screenToWorld,
} from './render.js';

const params = new URLSearchParams(location.search);
const demoName = params.get('demo');

const canvas = document.getElementById('game-canvas');
const renderer = createRenderer(canvas);
const input = createInput(canvas);
resizeRenderer(renderer);
window.addEventListener('resize', () => resizeRenderer(renderer));

const world = createWorld();
const startPlanet = world.planets[0];

const state = {
  world,
  ship: createShip(world.star.x + startPlanet.orbit + 260, world.star.y - 120),
  cargo: { ore: 0, ice: 0, gas: 0, alloy: 0, relic: 0, data: 0 },
  oreEq: 0,
  planetsVisited: new Set(),
  missions: createMissionState(),
  log: createLog(),
  chain: 0,
  multiplier: 1,
  bestChain: 0,
  lastAssistPlanet: null,
  lastAssistAt: 0,
  stats: { scans: 0, salvaged: 0, assists: 0 },
  camera: { x: 0, y: 0, zoom: 0.8 },
  selected: null,
  bannerUntil: 0,
  won: false,
  score: 0,
  particles: [],
  demo: demoName,
  time: 0,
};
state.camera.x = state.ship.x;
state.camera.y = state.ship.y;

addLog(state.log, 'Salvage run started — Solarek system, 8 planets, 24 sites.', 'info');
addLog(state.log, 'WASD / arrows to thrust. Click a planet or a diamond site to scan.', 'info');
addLog(state.log, 'Chain gravity assists to raise your salvage multiplier — up to ×3.', 'info');

// Exposed for automated testing only: the live run state.
window.__starfall = state;

/** Spawn a burst of sparks at a world point. */
function spawnBurst(x, y, color, count = 14) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = 40 + Math.random() * 160;
    state.particles.push({
      x,
      y,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp,
      life: 0.7,
      maxLife: 0.7,
      color,
    });
  }
}

/** Advance and cull particles. */
function updateParticles(dt) {
  for (const pt of state.particles) {
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.life -= dt;
  }
  state.particles = state.particles.filter((pt) => pt.life > 0);
}

/** Salvage a site: pay fuel, take the multiplied yield, log it, check missions. */
function salvageSite(site) {
  if (site.salvaged) return false;
  const dist = Math.hypot(state.ship.x - site.x, state.ship.y - site.y);
  if (dist > SALVAGE_RANGE) return false;
  if (state.ship.fuel < SALVAGE_FUEL_COST) {
    addLog(state.log, `Not enough fuel to salvage ${site.name} — refine Ice with [R].`, 'warn');
    return false;
  }
  const def = RESOURCE_DEFS[site.resource];
  const gained = site.amount * state.multiplier;
  state.ship.fuel -= SALVAGE_FUEL_COST;
  state.cargo[site.resource] += gained;
  if (site.resource === 'ice') state.ship.fuel = Math.min(100, state.ship.fuel + 15);
  site.salvaged = true;
  state.stats.salvaged += 1;
  state.oreEq = oreEquivalent(state.cargo);
  spawnBurst(site.x, site.y, def.color, 18);
  addLog(
    state.log,
    `SALVAGED ${gained.toLocaleString('en-US')} ${def.label} ×${state.multiplier} — ${site.name} (${site.planetName})`,
    'haul',
  );
  const fresh = evaluateMissions(state);
  for (const m of fresh) addLog(state.log, `MISSION DONE — ${m.title}`, 'mission');
  checkWin();
  return true;
}

/** Mark a planet visited the first time the ship flies close to it. */
function checkPlanetVisit() {
  for (const planet of state.world.planets) {
    if (planet.visited) continue;
    const d = Math.hypot(state.ship.x - planet.x, state.ship.y - planet.y);
    if (d < planet.size + 170) {
      planet.visited = true;
      state.planetsVisited.add(planet.id);
      addLog(state.log, `PLANET VISITED — ${planet.name} (${state.planetsVisited.size}/8)`, 'mission');
      const fresh = evaluateMissions(state);
      for (const m of fresh) addLog(state.log, `MISSION DONE — ${m.title}`, 'mission');
      checkWin();
    }
  }
}

/** The win: 12,000 ore-equivalent, or all 8 planets visited. */
function checkWin() {
  if (state.won) return;
  let reason = null;
  if (state.oreEq >= WIN_ORE_EQ) reason = 'GRAND HAUL — 12,000 ore-equivalent collected';
  else if (state.planetsVisited.size >= 8) reason = 'GRAND TOUR — all 8 planets visited';
  if (!reason) return;
  state.won = true;
  state.score = computeScore(state);
  addLog(state.log, `MISSION COMPLETE — ${reason}. Final score ${state.score.toLocaleString('en-US')}.`, 'mission');
  showWinOverlay(state, state.score, reason);
}

/** Handle a mouse click: scan the nearest site, else the planet, else close. */
function handleClick(click) {
  const w = screenToWorld(state.camera, canvas, click.x, click.y);
  const site = nearestSite(state.world, w.x, w.y, 60 / state.camera.zoom + 30);
  if (site) {
    state.stats.scans += 1;
    showSitePanel(state, site, planetOfSite(state.world, site));
    const fresh = evaluateMissions(state);
    for (const m of fresh) addLog(state.log, `MISSION DONE — ${m.title}`, 'mission');
    return;
  }
  const planet = planetAt(state.world, w.x, w.y);
  if (planet) {
    showPlanetPanel(state, planet);
    return;
  }
  hideScanPanel(state);
}

/** One frame: input, physics, assists, visits, HUD, draw. */
let lastNow = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastNow) / 1000);
  lastNow = now;
  state.time = now;

  if (!state.demo) {
    applyThrust(state.ship, thrustInput(input), dt);
    updateShip(state.ship, dt);
    updateWorldPositions(state.world, dt);
    updateParticles(dt);

    const assist = tryGravityAssist(state.ship, state.world, state, now);
    if (assist) {
      state.stats.assists += 1;
      spawnBurst(state.ship.x, state.ship.y, '#ffd94d', 16);
      showBanner(
        state,
        `SLINGSHOT ×${assist.chain}`,
        assist.chain >= 3
          ? `GRAVITY ASSIST CHAIN — SALVAGE ×3 AT ${assist.planet.name.toUpperCase()}`
          : `GRAVITY ASSIST AT ${assist.planet.name.toUpperCase()} — SALVAGE ×${assist.chain}`,
      );
      addLog(state.log, `SLINGSHOT ×${assist.chain} — gravity assist at ${assist.planet.name}, salvage ×${assist.chain}`, 'haul');
      const fresh = evaluateMissions(state);
      for (const m of fresh) addLog(state.log, `MISSION DONE — ${m.title}`, 'mission');
    }
    expireAssistChain(state, now);
    checkPlanetVisit();

    // Keyboard actions.
    if (takePressed(input, 'KeyE')) {
      const site = nearestSite(state.world, state.ship.x, state.ship.y, SALVAGE_RANGE);
      if (site) {
        if (salvageSite(site) && state.selected?.kind === 'site') {
          showSitePanel(state, site, planetOfSite(state.world, site));
        }
      }
    }
    if (takePressed(input, 'KeyR')) {
      // The win overlay says "Press R to fly again": restart after a win.
      if (state.won) {
        location.reload();
      } else if (refineIceToFuel(state)) {
        addLog(state.log, 'REFINED 10 ICE → +25 fuel.', 'info');
      }
    }
    if (takePressed(input, 'Escape')) hideScanPanel(state);

    const click = takeClick(input);
    if (click) handleClick(click);

    const wheel = takeWheel(input);
    if (wheel !== 0) {
      state.camera.zoom = Math.min(1.5, Math.max(0.45, state.camera.zoom - wheel * 0.12));
    }

    // Camera follows the ship smoothly.
    const lerp = 1 - Math.exp(-4 * dt);
    state.camera.x += (state.ship.x - state.camera.x) * lerp;
    state.camera.y += (state.ship.y - state.camera.y) * lerp;
  }

  updateBanner(state, now);
  updateHud(renderer, state);
  drawScene(renderer, state, state.camera, now);
  requestAnimationFrame(frame);
}

// Scan-panel buttons are rebuilt with the panel, so delegate clicks on it.
document.getElementById('scan-panel').addEventListener('click', (e) => {
  const target = e.target;
  if (target.id === 'scan-salvage' && state.selected?.kind === 'site') {
    if (salvageSite(state.selected.site)) {
      showSitePanel(state, state.selected.site, state.selected.planet);
    }
  } else if (target.id === 'scan-close') {
    hideScanPanel(state);
  }
});

// ---------------------------------------------------------------- demo states
// Staged states for screenshots: the same game, the same renderer, with a
// run already in progress. ?demo=play | climax | scan | end

function placeShipNear(planet, dx, dy) {
  state.ship.x = planet.x + dx;
  state.ship.y = planet.y + dy;
  state.ship.vx = 0;
  state.ship.vy = 0;
  state.ship.angle = Math.atan2(planet.y - state.ship.y, planet.x - state.ship.x);
  state.camera.x = state.ship.x;
  state.camera.y = state.ship.y;
}

function applyDemo(name) {
  const byId = (id) => state.world.planets.find((p) => p.id === id);
  const zynth = byId('zynth');
  const veyra = byId('veyra');
  const koldun = byId('koldun');
  if (name === 'play') {
    state.cargo = { ore: 1240, ice: 320, gas: 410, alloy: 95, relic: 6, data: 120 };
    state.oreEq = oreEquivalent(state.cargo);
    state.planetsVisited.add('ashkara');
    state.planetsVisited.add('veyra');
    byId('ashkara').visited = true;
    veyra.visited = true;
    state.stats = { scans: 3, salvaged: 4, assists: 1 };
    state.missions[0].done = true;
    state.missions[1].done = true;
    state.missions[2].done = false;
    state.log.length = 0;
    addLog(state.log, 'SALVAGED 900 GAS ×1 — Brine Vent (Veyra)', 'haul');
    addLog(state.log, 'PLANET VISITED — Veyra (2/8)', 'mission');
    addLog(state.log, 'SALVAGED 800 ORE ×1 — Ashkara Ridge (Ashkara)', 'haul');
    addLog(state.log, 'SCAN — Storm Shelf, Zynth: 1,000 GAS in range.', 'info');
    placeShipNear(veyra, 300, 200);
    state.camera.zoom = 1.0;
    state.ship.vx = 60;
    state.ship.vy = 20;
    state.ship.thrusting = true;
  } else if (name === 'climax') {
    state.cargo = { ore: 12480, ice: 640, gas: 520, alloy: 310, relic: 42, data: 260 };
    state.oreEq = oreEquivalent(state.cargo);
    for (const id of ['ashkara', 'veyra', 'koldun', 'tethra', 'zynth', 'omera']) {
      state.planetsVisited.add(id);
      byId(id).visited = true;
    }
    state.stats = { scans: 14, salvaged: 14, assists: 5 };
    state.chain = 3;
    state.multiplier = 3;
    state.bestChain = 3;
    state.lastAssistPlanet = 'zynth';
    state.lastAssistAt = performance.now();
    for (let i = 0; i < 7; i++) state.missions[i].done = true;
    state.log.length = 0;
    addLog(state.log, 'SLINGSHOT ×3 — gravity assist at Zynth, salvage ×3', 'haul');
    addLog(state.log, 'SALVAGED 3,000 GAS ×3 — Storm Shelf (Zynth)', 'haul');
    addLog(state.log, 'SALVAGED 900 RELIC ×3 — Frozen Beacon (Koldun)', 'haul');
    addLog(state.log, 'PLANET VISITED — Zynth (6/8)', 'mission');
    addLog(state.log, 'MISSION DONE — Triple Assist', 'mission');
    addLog(state.log, 'SALVAGED 2,700 GAS ×3 — Zynth Halo (Zynth)', 'haul');
    placeShipNear(zynth, -330, -160);
    state.ship.vx = 240;
    state.ship.vy = -40;
    state.ship.thrusting = true;
    state.ship.fuel = 64;
    showBanner(state, 'SLINGSHOT ×3', 'GRAVITY ASSIST CHAIN — SALVAGE ×3 — ORE 12,480', Infinity);
  } else if (name === 'scan') {
    state.cargo = { ore: 3420, ice: 480, gas: 900, alloy: 150, relic: 12, data: 180 };
    state.oreEq = oreEquivalent(state.cargo);
    for (const id of ['ashkara', 'veyra', 'koldun']) {
      state.planetsVisited.add(id);
      byId(id).visited = true;
    }
    state.stats = { scans: 6, salvaged: 5, assists: 2 };
    state.multiplier = 2;
    state.chain = 2;
    state.bestChain = 2;
    for (let i = 0; i < 4; i++) state.missions[i].done = true;
    state.log.length = 0;
    addLog(state.log, 'SLINGSHOT ×2 — gravity assist at Koldun, salvage ×2', 'haul');
    addLog(state.log, 'SALVAGED 1,800 ICE ×2 — Koldun Glacier (Koldun)', 'haul');
    addLog(state.log, 'SCAN — Storm Shelf, Zynth: 1,000 GAS in range.', 'info');
    addLog(state.log, 'PLANET VISITED — Koldun (3/8)', 'mission');
    const site = zynth.sites[0];
    // Park 200 units out from the planet through the site: in salvage range, clear of the disc.
    const sdx = site.x - zynth.x;
    const sdy = site.y - zynth.y;
    const sdl = Math.hypot(sdx, sdy);
    state.ship.x = site.x + (sdx / sdl) * 200;
    state.ship.y = site.y + (sdy / sdl) * 200;
    state.ship.vx = 0;
    state.ship.vy = 0;
    state.ship.angle = Math.atan2(zynth.y - state.ship.y, zynth.x - state.ship.x);
    state.ship.thrusting = true;
    state.camera.x = state.ship.x;
    state.camera.y = state.ship.y;
    state.ship.fuel = 71;
    state.stats.scans += 1;
    showSitePanel(state, site, zynth);
  } else if (name === 'end') {
    state.cargo = { ore: 12480, ice: 640, gas: 520, alloy: 310, relic: 42, data: 260 };
    state.oreEq = oreEquivalent(state.cargo);
    for (const id of ['ashkara', 'veyra', 'koldun', 'tethra', 'zynth', 'omera', 'pyrel', 'nymbus']) {
      state.planetsVisited.add(id);
      byId(id).visited = true;
    }
    state.stats = { scans: 18, salvaged: 21, assists: 6 };
    state.bestChain = 3;
    state.multiplier = 3;
    state.chain = 3;
    for (let i = 0; i < 12; i++) state.missions[i].done = true;
    state.log.length = 0;
    addLog(state.log, 'MISSION COMPLETE — GRAND HAUL — 12,000 ore-equivalent collected.', 'mission');
    addLog(state.log, 'SALVAGED 2,700 GAS ×3 — Zynth Halo (Zynth)', 'haul');
    addLog(state.log, 'PLANET VISITED — Nymbus (8/8)', 'mission');
    addLog(state.log, 'MISSION DONE — Grand Tour', 'mission');
    addLog(state.log, 'MISSION DONE — Grand Haul', 'mission');
    placeShipNear(byId('nymbus'), -320, -80);
    state.ship.fuel = 41;
    state.won = true;
    state.score = computeScore(state);
    showWinOverlay(state, state.score, 'GRAND HAUL — 12,000 ore-equivalent collected');
  }
  updateHud(renderer, state);
}

if (demoName) applyDemo(demoName);
requestAnimationFrame(frame);
