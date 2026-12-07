// STARFALL SALVAGE — static tuning for one star system: planets, sites, resources, missions.
// Every number here is a design decision, not a copy of any other game.

export const WORLD_WIDTH = 11000;
export const WORLD_HEIGHT = 11000;
export const STAR_RADIUS = 170;
export const STAR_NAME = 'Solarek';

export const WIN_ORE_EQ = 12000;
export const FUEL_MAX = 100;
export const THRUST_BURN = 7; // fuel burned per second of thrust
export const SALVAGE_FUEL_COST = 5;
export const SALVAGE_RANGE = 240; // world units: how close the ship must be to salvage
export const ASSIST_WINDOW_MS = 15000; // chain window between gravity assists
export const ASSIST_FUEL_BONUS = 8;
export const ASSIST_MIN_SPEED = 130;

// One resource's fiction: label, HUD colour, ore-equivalent weight, HUD glyph.
export const RESOURCE_DEFS = {
  ore: { label: 'ORE', color: '#f0a44e', weight: 1.0, glyph: '◆' },
  ice: { label: 'ICE', color: '#7fd4ff', weight: 0.6, glyph: '◇' },
  gas: { label: 'GAS', color: '#b78cff', weight: 0.8, glyph: '○' },
  alloy: { label: 'ALLOY', color: '#d7dee8', weight: 2.0, glyph: '■' },
  relic: { label: 'RELIC', color: '#ffd94d', weight: 6.0, glyph: '✦' },
  data: { label: 'DATA', color: '#5cff9d', weight: 1.5, glyph: '▣' },
};

export const RESOURCE_KEYS = ['ore', 'ice', 'gas', 'alloy', 'relic', 'data'];

// Eight original planets. orbit = distance from the star, size = drawn radius,
// angle/speed = starting orbit position and drift. Each planet holds 3 salvage sites.
export const PLANETS = [
  {
    id: 'ashkara', name: 'Ashkara', kind: 'Rocky Forge-World', orbit: 950, size: 46,
    angle: 0.6, speed: 0.010, base: '#c96f3f', deep: '#5e2c14', atmo: '#ff9a5c',
    sites: [
      { name: 'Ashkara Ridge', resource: 'ore', amount: 800 },
      { name: 'Ember Quarry', resource: 'ore', amount: 600 },
      { name: 'Foundry Wreck', resource: 'alloy', amount: 250 },
    ],
  },
  {
    id: 'veyra', name: 'Veyra', kind: 'Ocean World', orbit: 1450, size: 58,
    angle: 2.4, speed: 0.008, base: '#3fa8c9', deep: '#0d3d5c', atmo: '#7fd4ff',
    sites: [
      { name: 'Veyra Shelf', resource: 'ice', amount: 900 },
      { name: 'Tide Array', resource: 'data', amount: 300 },
      { name: 'Brine Vent', resource: 'gas', amount: 700 },
    ],
  },
  {
    id: 'koldun', name: 'Koldun', kind: 'Ice World', orbit: 1950, size: 52,
    angle: 4.1, speed: 0.0065, base: '#bcd8ea', deep: '#4a6b8a', atmo: '#cfeaff',
    sites: [
      { name: 'Koldun Glacier', resource: 'ice', amount: 1100 },
      { name: 'Frost Hollow', resource: 'ice', amount: 800 },
      { name: 'Frozen Beacon', resource: 'relic', amount: 120 },
    ],
  },
  {
    id: 'tethra', name: 'Tethra', kind: 'Desert World', orbit: 2500, size: 64,
    angle: 5.3, speed: 0.005, base: '#d9a441', deep: '#7a4d12', atmo: '#ffd27f',
    sites: [
      { name: 'Tethra Dunes', resource: 'ore', amount: 900 },
      { name: 'Dust Spire', resource: 'gas', amount: 800 },
      { name: 'Buried Hauler', resource: 'alloy', amount: 300 },
    ],
  },
  {
    id: 'zynth', name: 'Zynth', kind: 'Ringed Gas Giant', orbit: 3100, size: 112,
    angle: 1.2, speed: 0.0038, ring: true, base: '#9a7fd4', deep: '#3d2a6b', atmo: '#c9aaff',
    sites: [
      { name: 'Storm Shelf', resource: 'gas', amount: 1000 },
      { name: 'Zynth Halo', resource: 'gas', amount: 900 },
      { name: 'Cloud Archive', resource: 'data', amount: 350 },
    ],
  },
  {
    id: 'omera', name: 'Omera', kind: 'Volcanic World', orbit: 3700, size: 48,
    angle: 3.4, speed: 0.003, base: '#d44a2e', deep: '#4d0f05', atmo: '#ff7a4d',
    sites: [
      { name: 'Magma Foundry', resource: 'alloy', amount: 350 },
      { name: 'Cinder Field', resource: 'ore', amount: 700 },
      { name: 'Ashen Vault', resource: 'relic', amount: 100 },
    ],
  },
  {
    id: 'pyrel', name: 'Pyrel', kind: 'Crystal World', orbit: 4300, size: 56,
    angle: 0.3, speed: 0.0024, base: '#b46fe0', deep: '#3d1a5e', atmo: '#e0aaff',
    sites: [
      { name: 'Prism Flats', resource: 'data', amount: 400 },
      { name: 'Shard Reef', resource: 'alloy', amount: 300 },
      { name: 'Echo Monolith', resource: 'relic', amount: 110 },
    ],
  },
  {
    id: 'nymbus', name: 'Nymbus', kind: 'Relic World', orbit: 4900, size: 60,
    angle: 2.9, speed: 0.002, base: '#7fb069', deep: '#2c4a22', atmo: '#a8e08a',
    sites: [
      { name: 'First Landing', resource: 'relic', amount: 150 },
      { name: 'Signal Ruin', resource: 'data', amount: 450 },
      { name: 'Green Hollow', resource: 'ore', amount: 800 },
    ],
  },
];

// Twelve missions: the campaign checklist shown on the right of the screen.
export const MISSIONS = [
  { id: 'first-scan', title: 'First Scan', desc: 'Scan any site' },
  { id: 'first-salvage', title: 'First Salvage', desc: 'Salvage any site' },
  { id: 'three-planets', title: 'Wayfarer', desc: 'Visit 3 planets' },
  { id: 'ore-1000', title: 'Ore Haul', desc: 'Hold 1,000 Ore' },
  { id: 'slingshot-2', title: 'Double Assist', desc: 'Chain a SLINGSHOT ×2' },
  { id: 'slingshot-3', title: 'Triple Assist', desc: 'Chain a SLINGSHOT ×3' },
  { id: 'relic-hunt', title: 'Relic Hunter', desc: 'Salvage a Relic site' },
  { id: 'data-100', title: 'Archivist', desc: 'Hold 100 Data' },
  { id: 'salvage-10', title: 'Salvager', desc: 'Salvage 10 sites' },
  { id: 'ore-eq-5000', title: 'Halfway Haul', desc: 'Reach 5,000 ore-equivalent' },
  { id: 'all-planets', title: 'Grand Tour', desc: 'Visit all 8 planets' },
  { id: 'grand-haul', title: 'Grand Haul', desc: 'Reach 12,000 ore-equivalent' },
];
