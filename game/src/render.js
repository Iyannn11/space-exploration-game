// STARFALL SALVAGE — all drawing: parallax starfield, nebulae, the star,
// gradient planets with atmosphere glow, the ship with thrust flame and trail,
// salvage bursts, the minimap, and every HUD panel update.

import { RESOURCE_DEFS, RESOURCE_KEYS, WIN_ORE_EQ } from './config.js';
import { missionProgress } from './log.js';

/** Seeded random so the starfield is the same every run. */
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeStarLayer(count, depth, seed) {
  const rnd = mulberry32(seed);
  const stars = [];
  for (let i = 0; i < count; i++) {
    stars.push({
      x: rnd() * 2400,
      y: rnd() * 2400,
      r: 0.6 + rnd() * 1.6,
      tw: rnd() * Math.PI * 2,
      tint: rnd() < 0.7 ? '#ffffff' : rnd() < 0.5 ? '#bcd8ff' : '#ffe9c4',
    });
  }
  return { stars, depth };
}

function makeNebulae() {
  const rnd = mulberry32(99);
  const colors = ['#1b2f5e', '#3d1b5e', '#0e3a4a', '#4a1b2e', '#1b4a3a', '#2a2a5e'];
  return colors.map((color, i) => ({
    x: 300 + rnd() * 1800,
    y: 200 + rnd() * 1400,
    r: 260 + rnd() * 320,
    color,
    phase: i,
  }));
}

/** Build the renderer for a canvas: context, star layers, nebulae, HUD handles. */
export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  return {
    canvas,
    ctx,
    stars: [makeStarLayer(260, 0.25, 11), makeStarLayer(180, 0.5, 23), makeStarLayer(120, 1.0, 37)],
    nebulae: makeNebulae(),
    lastMissionsDone: -1,
    lastLogLength: -1,
  };
}

/** Fit the canvas to the window. */
export function resizeRenderer(renderer) {
  renderer.canvas.width = window.innerWidth;
  renderer.canvas.height = window.innerHeight;
}

/** World point -> screen point through the camera. */
export function worldToScreen(camera, canvas, wx, wy) {
  return {
    x: (wx - camera.x) * camera.zoom + canvas.width / 2,
    y: (wy - camera.y) * camera.zoom + canvas.height / 2,
  };
}

/** Screen point -> world point through the camera. */
export function screenToWorld(camera, canvas, sx, sy) {
  return {
    x: (sx - canvas.width / 2) / camera.zoom + camera.x,
    y: (sy - canvas.height / 2) / camera.zoom + camera.y,
  };
}

/** One full frame: space, star, orbits, planets, sites, ship, particles, minimap. */
export function drawScene(renderer, state, camera, time) {
  const { ctx, canvas } = renderer;
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  // Deep-space backdrop.
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#070b1a');
  bg.addColorStop(0.55, '#05070f');
  bg.addColorStop(1, '#0a0616');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  drawNebulae(renderer, camera, time);
  drawStarfield(renderer, camera, time);
  drawStar(renderer, state, camera);
  drawOrbits(renderer, state, camera);
  for (const planet of state.world.planets) drawPlanet(renderer, planet, camera);
  for (const planet of state.world.planets) {
    for (const site of planet.sites) drawSite(renderer, site, camera, time);
  }
  drawParticles(renderer, state, camera);
  drawShip(renderer, state, camera, time);
  drawMinimap(renderer, state, camera);
}

function drawNebulae(renderer, camera, time) {
  const { ctx, canvas } = renderer;
  for (const neb of renderer.nebulae) {
    const px = (neb.x - camera.x * 0.12) % 2400;
    const py = (neb.y - camera.y * 0.12) % 1800;
    const sx = ((px + 2400) % 2400) - 600 + Math.sin(time * 0.00008 + neb.phase) * 12;
    const sy = ((py + 1800) % 1800) - 450;
    if (sx < -neb.r || sx > canvas.width + neb.r || sy < -neb.r || sy > canvas.height + neb.r) continue;
    const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, neb.r);
    g.addColorStop(0, `${neb.color}55`);
    g.addColorStop(1, '#00000000');
    ctx.fillStyle = g;
    ctx.fillRect(sx - neb.r, sy - neb.r, neb.r * 2, neb.r * 2);
  }
}

function drawStarfield(renderer, camera, time) {
  const { ctx, canvas } = renderer;
  for (const layer of renderer.stars) {
    const ox = camera.x * layer.depth;
    const oy = camera.y * layer.depth;
    for (const s of layer.stars) {
      let sx = (s.x - ox) % 2400;
      let sy = (s.y - oy) % 2400;
      if (sx < 0) sx += 2400;
      if (sy < 0) sy += 2400;
      const px = sx - 600;
      const py = sy - 600;
      if (px < -4 || px > canvas.width + 4 || py < -4 || py > canvas.height + 4) continue;
      const alpha = 0.45 + 0.55 * Math.abs(Math.sin(time * 0.001 + s.tw));
      ctx.globalAlpha = alpha;
      ctx.fillStyle = s.tint;
      ctx.beginPath();
      ctx.arc(px, py, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

function drawStar(renderer, state, camera) {
  const { ctx } = renderer;
  const star = state.world.star;
  const p = worldToScreen(camera, renderer.canvas, star.x, star.y);
  const r = star.radius * camera.zoom;
  const glow = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r * 3.2);
  glow.addColorStop(0, 'rgba(255, 214, 130, 0.55)');
  glow.addColorStop(0.35, 'rgba(255, 170, 80, 0.18)');
  glow.addColorStop(1, 'rgba(255, 170, 80, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(p.x, p.y, r * 3.2, 0, Math.PI * 2);
  ctx.fill();
  const core = ctx.createRadialGradient(p.x - r * 0.25, p.y - r * 0.25, 0, p.x, p.y, r);
  core.addColorStop(0, '#fff6d8');
  core.addColorStop(0.55, '#ffd27f');
  core.addColorStop(1, '#ff9a3d');
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 246, 216, 0.9)';
  ctx.font = `600 ${Math.max(13, 15 * camera.zoom)}px "Segoe UI", system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText(star.name, p.x, p.y + r + 22);
}

/** Faint orbit rings so the player can read the system at a glance. */
function drawOrbits(renderer, state, camera) {
  const { ctx } = renderer;
  const star = state.world.star;
  const c = worldToScreen(camera, renderer.canvas, star.x, star.y);
  ctx.strokeStyle = 'rgba(140, 180, 255, 0.10)';
  ctx.lineWidth = 1;
  for (const planet of state.world.planets) {
    ctx.beginPath();
    ctx.arc(c.x, c.y, planet.orbit * camera.zoom, 0, Math.PI * 2);
    ctx.stroke();
  }
}

/** One planet: atmosphere glow, shaded sphere, surface bands or craters, ring, label. */
function drawPlanet(renderer, planet, camera) {
  const { ctx, canvas } = renderer;
  const p = worldToScreen(camera, canvas, planet.x, planet.y);
  const r = Math.max(6, planet.size * camera.zoom);
  if (p.x < -r * 4 || p.x > canvas.width + r * 4 || p.y < -r * 4 || p.y > canvas.height + r * 4) return;

  // Atmosphere glow.
  const atmo = ctx.createRadialGradient(p.x, p.y, r * 0.8, p.x, p.y, r * 1.55);
  atmo.addColorStop(0, hexA(planet.atmo, 0.35));
  atmo.addColorStop(1, hexA(planet.atmo, 0));
  ctx.fillStyle = atmo;
  ctx.beginPath();
  ctx.arc(p.x, p.y, r * 1.55, 0, Math.PI * 2);
  ctx.fill();

  // Ring for the gas giant, drawn behind the sphere's front edge.
  if (planet.ring) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(-0.42);
    ctx.strokeStyle = 'rgba(220, 200, 255, 0.55)';
    ctx.lineWidth = Math.max(2, r * 0.10);
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.9, r * 0.5, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(220, 200, 255, 0.22)';
    ctx.lineWidth = Math.max(1, r * 0.05);
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 2.25, r * 0.62, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Shaded sphere with a light side toward the star.
  const g = ctx.createRadialGradient(p.x - r * 0.4, p.y - r * 0.4, r * 0.1, p.x, p.y, r);
  g.addColorStop(0, planet.base);
  g.addColorStop(0.6, shade(planet.base, planet.deep, 0.55));
  g.addColorStop(1, planet.deep);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
  ctx.fill();

  // Surface character: bands for the gas giant, craters for rocky worlds.
  ctx.save();
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
  ctx.clip();
  if (planet.ring) {
    for (let i = -2; i <= 2; i++) {
      ctx.fillStyle = `rgba(255, 255, 255, ${0.05 + Math.abs(i) * 0.02})`;
      ctx.fillRect(p.x - r, p.y + i * r * 0.32, r * 2, r * 0.16);
    }
  } else {
    const rnd = mulberry32(planet.id.length * 131 + 7);
    for (let i = 0; i < 7; i++) {
      const cx = p.x + (rnd() - 0.5) * r * 1.4;
      const cy = p.y + (rnd() - 0.5) * r * 1.4;
      ctx.fillStyle = 'rgba(0, 0, 0, 0.18)';
      ctx.beginPath();
      ctx.arc(cx, cy, r * (0.08 + rnd() * 0.12), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Night side.
  const night = ctx.createLinearGradient(p.x - r, p.y - r, p.x + r, p.y + r);
  night.addColorStop(0, 'rgba(0,0,0,0)');
  night.addColorStop(1, 'rgba(0,0,10,0.45)');
  ctx.fillStyle = night;
  ctx.fillRect(p.x - r, p.y - r, r * 2, r * 2);
  ctx.restore();

  // Label.
  ctx.fillStyle = 'rgba(223, 233, 255, 0.95)';
  ctx.font = `600 ${Math.max(12, 14 * camera.zoom)}px "Segoe UI", system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.shadowColor = 'rgba(0,0,0,0.8)';
  ctx.shadowBlur = 4;
  ctx.fillText(planet.name.toUpperCase(), p.x, p.y + r + 20);
  ctx.shadowBlur = 0;
  if (planet.visited) {
    ctx.fillStyle = '#ffd94d';
    ctx.font = `600 ${Math.max(10, 11 * camera.zoom)}px "Segoe UI", system-ui, sans-serif`;
    ctx.fillText('✓ VISITED', p.x, p.y + r + 36);
  }
}

/** One salvage site: a pulsing diamond marker with its resource glyph. */
function drawSite(renderer, site, camera, time) {
  const { ctx, canvas } = renderer;
  const p = worldToScreen(camera, canvas, site.x, site.y);
  if (p.x < -30 || p.x > canvas.width + 30 || p.y < -30 || p.y > canvas.height + 30) return;
  const def = RESOURCE_DEFS[site.resource];
  const pulse = 1 + 0.18 * Math.sin(time * 0.004 + site.x * 0.01);
  const r = 11 * pulse;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(Math.PI / 4);
  ctx.fillStyle = site.salvaged ? 'rgba(120, 140, 170, 0.35)' : hexA(def.color, 0.9);
  ctx.strokeStyle = site.salvaged ? 'rgba(160, 180, 210, 0.5)' : '#ffffff';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.rect(-r / 1.4, -r / 1.4, r * 1.4, r * 1.4);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  if (!site.salvaged) {
    ctx.fillStyle = '#0a1020';
    ctx.font = 'bold 11px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(def.glyph, p.x, p.y + 0.5);
    ctx.textBaseline = 'alphabetic';
  }
}

/** Salvage / assist bursts: expanding fading rings and sparks. */
function drawParticles(renderer, state, camera) {
  const { ctx } = renderer;
  for (const pt of state.particles) {
    const p = worldToScreen(camera, renderer.canvas, pt.x, pt.y);
    const life = pt.life / pt.maxLife;
    ctx.globalAlpha = Math.max(0, life);
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 2 + (1 - life) * 5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

/** The ship: trail, sleek dart hull, cockpit glow, flickering thrust flame. */
function drawShip(renderer, state, camera, time) {
  const { ctx, canvas } = renderer;
  const ship = state.ship;
  const p = worldToScreen(camera, canvas, ship.x, ship.y);

  // Trail.
  if (ship.trail.length > 1) {
    ctx.strokeStyle = 'rgba(111, 215, 255, 0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ship.trail.forEach((t, i) => {
      const tp = worldToScreen(camera, canvas, t.x, t.y);
      if (i === 0) ctx.moveTo(tp.x, tp.y);
      else ctx.lineTo(tp.x, tp.y);
    });
    ctx.stroke();
  }

  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(ship.angle);
  const s = Math.max(0.8, camera.zoom);

  // Thrust flame.
  if (ship.thrusting) {
    const flick = 14 + Math.sin(time * 0.05) * 5 + Math.random() * 4;
    const flame = ctx.createLinearGradient(-10, 0, -10 - flick, 0);
    flame.addColorStop(0, 'rgba(255, 220, 120, 0.95)');
    flame.addColorStop(0.5, 'rgba(255, 140, 60, 0.8)');
    flame.addColorStop(1, 'rgba(255, 80, 40, 0)');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(-9, -5);
    ctx.lineTo(-10 - flick, 0);
    ctx.lineTo(-9, 5);
    ctx.closePath();
    ctx.fill();
  }

  // Hull: a sleek dart with swept wings.
  const hull = ctx.createLinearGradient(-12, 0, 16, 0);
  hull.addColorStop(0, '#8fa8c8');
  hull.addColorStop(0.5, '#dfe9f5');
  hull.addColorStop(1, '#5f7ea8');
  ctx.fillStyle = hull;
  ctx.strokeStyle = '#0a1424';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(17 * s, 0);
  ctx.lineTo(-8 * s, 10 * s);
  ctx.lineTo(-4 * s, 0);
  ctx.lineTo(-8 * s, -10 * s);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Cockpit glow.
  ctx.fillStyle = '#6fd7ff';
  ctx.beginPath();
  ctx.arc(7 * s, 0, 2.6 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Slingshot ring flash while the chain is hot.
  if (state.chain > 0) {
    ctx.strokeStyle = `rgba(255, 217, 77, ${0.5 + 0.3 * Math.sin(time * 0.006)})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 30 + 6 * Math.sin(time * 0.004), 0, Math.PI * 2);
    ctx.stroke();
  }
}

/** Small system map in the bottom-right corner: star, planets, sites, ship. */
function drawMinimap(renderer, state, camera) {
  const { ctx, canvas } = renderer;
  const size = 178;
  const x0 = canvas.width - size - 14;
  const y0 = canvas.height - size - 14;
  const scale = size / 11000;
  ctx.fillStyle = 'rgba(6, 10, 22, 0.78)';
  ctx.strokeStyle = 'rgba(120, 180, 255, 0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.rect(x0, y0, size, size);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = 'rgba(223, 233, 255, 0.9)';
  ctx.font = '600 10px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('SYSTEM MAP', x0 + 8, y0 + 15);

  const mx = (wx) => x0 + wx * scale;
  const my = (wy) => y0 + wy * scale;
  ctx.fillStyle = '#ffd27f';
  ctx.beginPath();
  ctx.arc(mx(state.world.star.x), my(state.world.star.y), 4, 0, Math.PI * 2);
  ctx.fill();
  for (const planet of state.world.planets) {
    ctx.fillStyle = planet.visited ? '#ffd94d' : planet.base;
    ctx.beginPath();
    ctx.arc(mx(planet.x), my(planet.y), planet.ring ? 5 : 3.5, 0, Math.PI * 2);
    ctx.fill();
    for (const site of planet.sites) {
      if (site.salvaged) continue;
      ctx.fillStyle = RESOURCE_DEFS[site.resource].color;
      ctx.fillRect(mx(site.x) - 1.5, my(site.y) - 1.5, 3, 3);
    }
  }
  // Ship.
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(mx(state.ship.x), my(state.ship.y), 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.7)';
  ctx.beginPath();
  ctx.arc(mx(state.ship.x), my(state.ship.y), 6, 0, Math.PI * 2);
  ctx.stroke();
  // Viewport box.
  const vw = (canvas.width / camera.zoom) * scale;
  const vh = (canvas.height / camera.zoom) * scale;
  ctx.strokeStyle = 'rgba(111, 215, 255, 0.5)';
  ctx.strokeRect(mx(camera.x) - vw / 2, my(camera.y) - vh / 2, vw, vh);
}

// ---------------------------------------------------------------- HUD (DOM)

function el(id) {
  return document.getElementById(id);
}

function fmt(n) {
  return Math.floor(n).toLocaleString('en-US');
}

/** Refresh every HUD number, bar and list from the live run state. */
export function updateHud(renderer, state) {
  for (const key of RESOURCE_KEYS) {
    const node = el(`res-${key}`);
    if (node) node.textContent = fmt(state.cargo[key]);
  }
  const oreEq = el('ore-eq-value');
  if (oreEq) oreEq.textContent = fmt(state.oreEq);
  const fuelFill = el('fuel-fill');
  if (fuelFill) fuelFill.style.width = `${state.ship.fuel}%`;
  const fuelText = el('fuel-text');
  if (fuelText) fuelText.textContent = `${Math.round(state.ship.fuel)} / ${100}`;
  const mult = el('mult-badge');
  if (mult) {
    mult.textContent = `SLINGSHOT ×${state.multiplier}`;
    mult.classList.toggle('hot', state.multiplier > 1);
  }
  const progress = el('progress-line');
  if (progress) {
    progress.textContent =
      `PLANETS ${state.planetsVisited.size}/8  •  SITES ${state.stats.salvaged}/24  •  ` +
      `MISSIONS ${state.missions.filter((m) => m.done).length}/12  •  ` +
      `ORE-EQ ${fmt(state.oreEq)} / ${fmt(WIN_ORE_EQ)}`;
  }

  const doneCount = state.missions.filter((m) => m.done).length;
  if (doneCount !== renderer.lastMissionsDone) {
    renderer.lastMissionsDone = doneCount;
    const list = el('missions-list');
    if (list) {
      list.innerHTML = state.missions
        .map(
          (m) =>
            `<div class="mission${m.done ? ' done' : ''}"><span class="mission-check">${m.done ? '✓' : '○'}</span>` +
            `<span class="mission-title">${m.title}</span>` +
            `<span class="mission-prog">${missionProgress(m, state)}</span></div>`,
        )
        .join('');
    }
    const mc = el('missions-count');
    if (mc) mc.textContent = `${doneCount}/12`;
  }

  if (state.log.length !== renderer.lastLogLength) {
    renderer.lastLogLength = state.log.length;
    const list = el('log-list');
    if (list) {
      list.innerHTML = state.log
        .slice(0, 6)
        .map((e) => `<div class="log-entry ${e.kind}">${e.text}</div>`)
        .join('');
    }
  }
}

/** Big centre banner, e.g. the SLINGSHOT ×3 payoff. */
export function showBanner(state, title, sub, holdMs = 2600) {
  const banner = el('banner');
  const titleEl = el('banner-title');
  const subEl = el('banner-sub');
  if (!banner || !titleEl || !subEl) return;
  titleEl.textContent = title;
  subEl.textContent = sub;
  banner.classList.add('show');
  state.bannerUntil = holdMs === Infinity ? Infinity : performance.now() + holdMs;
}

/** Hide the banner once its time is up. */
export function updateBanner(state, now) {
  if (state.bannerUntil !== undefined && now > state.bannerUntil) {
    const banner = el('banner');
    if (banner) banner.classList.remove('show');
    state.bannerUntil = 0;
  }
}

/** Open the scan panel for one salvage site. */
export function showSitePanel(state, site, planet) {
  const panel = el('scan-panel');
  if (!panel) return;
  const missions = el('missions-panel');
  if (missions) missions.classList.add('hidden');
  const def = RESOURCE_DEFS[site.resource];
  const dist = Math.round(Math.hypot(state.ship.x - site.x, state.ship.y - site.y));
  const inRange = dist <= 240;
  const gained = site.amount * state.multiplier;
  panel.innerHTML =
    `<div class="panel-kicker">SCAN — ${planet.kind.toUpperCase()}</div>` +
    `<div class="panel-title">${site.name}</div>` +
    `<div class="panel-sub">${planet.name} • ${fmt(dist)} units away</div>` +
    `<div class="panel-rows">` +
    `<div class="panel-row"><span>RESOURCE</span><b style="color:${def.color}">${def.glyph} ${def.label} ${fmt(site.amount)}</b></div>` +
    `<div class="panel-row"><span>SLINGSHOT</span><b>×${state.multiplier}</b></div>` +
    `<div class="panel-row"><span>YIELD NOW</span><b style="color:#ffd94d">${fmt(gained)} ${def.label}</b></div>` +
    `<div class="panel-row"><span>FUEL COST</span><b>−${5} fuel</b></div>` +
    `<div class="panel-row"><span>STATUS</span><b>${site.salvaged ? 'SALVAGED ✓' : inRange ? 'IN RANGE — READY' : 'TOO FAR — FLY CLOSER'}</b></div>` +
    `</div>` +
    `<button id="scan-salvage" ${site.salvaged || !inRange ? 'disabled' : ''}>SALVAGE — ${fmt(gained)} ${def.label} ×${state.multiplier}</button>` +
    `<button id="scan-close" class="ghost">CLOSE [ESC]</button>`;
  panel.classList.add('show');
  state.selected = { kind: 'site', site, planet };
}

/** Open the scan panel for a whole planet: its three sites at a glance. */
export function showPlanetPanel(state, planet) {
  const panel = el('scan-panel');
  if (!panel) return;
  const missions = el('missions-panel');
  if (missions) missions.classList.add('hidden');
  const rows = planet.sites
    .map((s) => {
      const def = RESOURCE_DEFS[s.resource];
      return `<div class="panel-row"><span style="color:${def.color}">${def.glyph} ${s.name}</span><b>${s.salvaged ? 'SALVAGED ✓' : `${fmt(s.amount)} ${def.label}`}</b></div>`;
    })
    .join('');
  panel.innerHTML =
    `<div class="panel-kicker">PLANET SCAN</div>` +
    `<div class="panel-title">${planet.name}</div>` +
    `<div class="panel-sub">${planet.kind} • orbit ${fmt(planet.orbit)} • ${planet.visited ? 'VISITED ✓' : 'UNVISITED'}</div>` +
    `<div class="panel-rows">${rows}</div>` +
    `<div class="panel-hint">Click a diamond marker to scan a site.</div>` +
    `<button id="scan-close" class="ghost">CLOSE [ESC]</button>`;
  panel.classList.add('show');
  state.selected = { kind: 'planet', planet };
}

/** Hide the scan panel. */
export function hideScanPanel(state) {
  const panel = el('scan-panel');
  if (panel) panel.classList.remove('show');
  const missions = el('missions-panel');
  if (missions) missions.classList.remove('hidden');
  state.selected = null;
}

/** The end screen: mission complete, with the final score huge. */
export function showWinOverlay(state, score, reason) {
  const overlay = el('win-overlay');
  if (!overlay) return;
  const missionsDone = state.missions.filter((m) => m.done).length;
  el('win-score').textContent = fmt(score);
  el('win-reason').textContent = reason;
  el('win-stats').innerHTML =
    `<div class="win-stat"><span>ORE-EQUIVALENT</span><b>${fmt(state.oreEq)}</b></div>` +
    `<div class="win-stat"><span>PLANETS VISITED</span><b>${state.planetsVisited.size} / 8</b></div>` +
    `<div class="win-stat"><span>SITES SALVAGED</span><b>${state.stats.salvaged} / 24</b></div>` +
    `<div class="win-stat"><span>MISSIONS DONE</span><b>${missionsDone} / 12</b></div>` +
    `<div class="win-stat"><span>BEST SLINGSHOT</span><b>×${state.bestChain}</b></div>` +
    `<div class="win-stat"><span>FUEL LEFT</span><b>${Math.round(state.ship.fuel)}</b></div>`;
  overlay.classList.add('show');
}

// ---------------------------------------------------------------- colour helpers

/** A hex colour with an alpha channel, e.g. hexA('#ff9a5c', 0.35). */
function hexA(hex, alpha) {
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/** Blend a hex colour toward another by t (0 = first, 1 = second). */
function shade(a, b, t) {
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const r = Math.round(((pa >> 16) & 255) + (((pb >> 16) & 255) - ((pa >> 16) & 255)) * t);
  const g = Math.round(((pa >> 8) & 255) + (((pb >> 8) & 255) - ((pa >> 8) & 255)) * t);
  const bl = Math.round((pa & 255) + ((pb & 255) - (pa & 255)) * t);
  return `rgb(${r}, ${g}, ${bl})`;
}
