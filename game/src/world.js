// STARFALL SALVAGE — the star system: planets on their orbits, salvage sites,
// distances and the ore-equivalent score that decides the win.

import {
  PLANETS,
  WORLD_WIDTH,
  WORLD_HEIGHT,
  STAR_RADIUS,
  STAR_NAME,
  RESOURCE_DEFS,
} from './config.js';

/** Build a fresh world: planets with live positions and their 3 sites each. */
export function createWorld() {
  const star = { name: STAR_NAME, x: WORLD_WIDTH / 2, y: WORLD_HEIGHT / 2, radius: STAR_RADIUS };
  const planets = PLANETS.map((p) => ({
    ...p,
    x: 0,
    y: 0,
    visited: false,
    sites: p.sites.map((s, j) => ({
      ...s,
      id: `${p.id}-${j}`,
      planetId: p.id,
      planetName: p.name,
      angle: (j / p.sites.length) * Math.PI * 2 + 0.5,
      dist: p.size + 95,
      x: 0,
      y: 0,
      salvaged: false,
    })),
  }));
  const world = { star, planets };
  updateWorldPositions(world, 0);
  return world;
}

/** Advance every planet along its orbit and move its sites with it. */
export function updateWorldPositions(world, dt) {
  for (const planet of world.planets) {
    planet.angle += planet.speed * dt;
    planet.x = world.star.x + Math.cos(planet.angle) * planet.orbit;
    planet.y = world.star.y + Math.sin(planet.angle) * planet.orbit;
    for (const site of planet.sites) {
      site.x = planet.x + Math.cos(site.angle) * site.dist;
      site.y = planet.y + Math.sin(site.angle) * site.dist;
    }
  }
}

/** Total ore-equivalent value of a cargo hold. */
export function oreEquivalent(cargo) {
  let total = 0;
  for (const [key, amount] of Object.entries(cargo)) {
    total += amount * (RESOURCE_DEFS[key]?.weight ?? 0);
  }
  return Math.floor(total);
}

/** How many sites exist in the whole system (24). */
export function totalSiteCount(world) {
  return world.planets.reduce((n, p) => n + p.sites.length, 0);
}

/** How many sites have been salvaged so far. */
export function salvagedSiteCount(world) {
  return world.planets.reduce((n, p) => n + p.sites.filter((s) => s.salvaged).length, 0);
}

/** The nearest site to a world point within maxDist, or null. */
export function nearestSite(world, x, y, maxDist) {
  let best = null;
  let bestD = maxDist;
  for (const planet of world.planets) {
    for (const site of planet.sites) {
      const d = Math.hypot(site.x - x, site.y - y);
      if (d < bestD) {
        bestD = d;
        best = site;
      }
    }
  }
  return best;
}

/** The planet whose disc (plus a margin) contains a world point, or null. */
export function planetAt(world, x, y) {
  for (const planet of world.planets) {
    if (Math.hypot(planet.x - x, planet.y - y) < planet.size + 40) return planet;
  }
  return null;
}

/** The planet a site belongs to. */
export function planetOfSite(world, site) {
  return world.planets.find((p) => p.id === site.planetId) ?? null;
}
