// STARFALL SALVAGE — the salvage ship: thrust physics, drift, fuel,
// and the gravity-assist slingshot chain that multiplies every salvage.

import {
  FUEL_MAX,
  THRUST_BURN,
  ASSIST_WINDOW_MS,
  ASSIST_FUEL_BONUS,
  ASSIST_MIN_SPEED,
  WORLD_WIDTH,
  WORLD_HEIGHT,
} from './config.js';

const THRUST_ACCEL = 260; // world units per second squared
const MAX_SPEED = 460;
const DRAG = 0.4; // exponential velocity damping per second

/** A fresh ship at a world position, facing up. */
export function createShip(x, y) {
  return {
    x,
    y,
    vx: 0,
    vy: 0,
    angle: -Math.PI / 2,
    thrusting: false,
    fuel: FUEL_MAX,
    trail: [],
  };
}

/** Apply WASD / arrow thrust for one tick; burns fuel and turns the nose to velocity. */
export function applyThrust(ship, input, dt) {
  let ax = 0;
  let ay = 0;
  if (input.up) ay -= 1;
  if (input.down) ay += 1;
  if (input.left) ax -= 1;
  if (input.right) ax += 1;
  const len = Math.hypot(ax, ay);
  ship.thrusting = len > 0 && ship.fuel > 0;
  if (!ship.thrusting) return;
  ax /= len;
  ay /= len;
  ship.vx += ax * THRUST_ACCEL * dt;
  ship.vy += ay * THRUST_ACCEL * dt;
  ship.fuel = Math.max(0, ship.fuel - THRUST_BURN * dt);
  ship.angle = Math.atan2(ship.vy, ship.vx);
}

/** Integrate velocity, drag, speed cap, world bounds; record the thrust trail. */
export function updateShip(ship, dt) {
  const damp = Math.exp(-DRAG * dt);
  ship.vx *= damp;
  ship.vy *= damp;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > MAX_SPEED) {
    ship.vx *= MAX_SPEED / speed;
    ship.vy *= MAX_SPEED / speed;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  const margin = 60;
  if (ship.x < margin) { ship.x = margin; ship.vx = Math.abs(ship.vx) * 0.5; }
  if (ship.x > WORLD_WIDTH - margin) { ship.x = WORLD_WIDTH - margin; ship.vx = -Math.abs(ship.vx) * 0.5; }
  if (ship.y < margin) { ship.y = margin; ship.vy = Math.abs(ship.vy) * 0.5; }
  if (ship.y > WORLD_HEIGHT - margin) { ship.y = WORLD_HEIGHT - margin; ship.vy = -Math.abs(ship.vy) * 0.5; }
  ship.trail.push({ x: ship.x, y: ship.y });
  if (ship.trail.length > 26) ship.trail.shift();
}

/**
 * Gravity assist: flying fast through a planet's assist ring chains the slingshot.
 * Same planet twice in a row does not chain; a new planet within the window raises
 * the chain (×1 → ×2 → ×3). Returns the assist, or null when nothing happened.
 */
export function tryGravityAssist(ship, world, state, now) {
  for (const planet of world.planets) {
    const d = Math.hypot(ship.x - planet.x, ship.y - planet.y);
    const ring = planet.size + 110;
    if (d >= ring || d <= planet.size + 10) continue;
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed < ASSIST_MIN_SPEED) return null;
    if (state.lastAssistPlanet === planet.id && now - state.lastAssistAt < 4000) return null;
    const chained =
      state.lastAssistPlanet !== null &&
      state.lastAssistPlanet !== planet.id &&
      now - state.lastAssistAt < ASSIST_WINDOW_MS;
    state.chain = chained ? Math.min(3, state.chain + 1) : 1;
    state.multiplier = state.chain;
    state.bestChain = Math.max(state.bestChain, state.chain);
    state.lastAssistPlanet = planet.id;
    state.lastAssistAt = now;
    ship.fuel = Math.min(FUEL_MAX, ship.fuel + ASSIST_FUEL_BONUS);
    ship.vx *= 1.12;
    ship.vy *= 1.12;
    return { planet, chain: state.chain, multiplier: state.multiplier };
  }
  return null;
}

/** The slingshot chain cools down when no assist happens inside the window. */
export function expireAssistChain(state, now) {
  if (state.chain > 0 && now - state.lastAssistAt > ASSIST_WINDOW_MS) {
    state.chain = 0;
    state.multiplier = 1;
  }
}

/** Refine 10 Ice into 25 fuel. Returns true when the refinery ran. */
export function refineIceToFuel(state) {
  if (state.cargo.ice < 10 || state.ship.fuel >= FUEL_MAX) return false;
  state.cargo.ice -= 10;
  state.ship.fuel = Math.min(FUEL_MAX, state.ship.fuel + 25);
  return true;
}
