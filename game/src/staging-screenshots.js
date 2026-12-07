// Deterministic staging: a ?shot= parameter rebuilds the same rich
// mid-mission moment on every load for screenshots and verification.

import { estimateRoute } from './ship-physics.js';
import { landOnWorld } from './surface-rover.js';
import { findBody, surfaceHeightAt } from './world-generator.js';

export function parseStagingRequest() {
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  const seed = params.get('seed') || 'ember-7';
  return { shot, seed };
}

export function applyStaging(state, shot) {
  if (shot === 'cover') stageCover(state);
  else if (shot === 'surface') stageSurface(state);
  else if (shot === 'chart') stageChart(state);
  else if (shot === 'atlas') stageAtlas(state);
  else return false;
  state.frozen = true;
  return true;
}

function markKnown(state, ids) {
  for (const id of ids) {
    const body = findBody(state.sector, id);
    if (body) body.known = true;
  }
}

function markFound(state, ids) {
  for (const id of ids) {
    if (state.atlas.found.hasOwnProperty(id) && !state.atlas.found[id]) {
      state.atlas.found[id] = true;
      state.atlas.count += 1;
    }
  }
}

function setLog(state, entries) {
  state.log = entries.map((entry) => ({ t: entry[0], stamp: entry[1], text: entry[2], kind: entry[3] }));
}

function setMoonAngle(state, moonId, angle) {
  const moon = findBody(state.sector, moonId);
  if (moon) moon.orbitPhase = angle - state.time * moon.orbitSpeed;
}

function stageCover(state) {
  state.time = 268;
  state.animTime = 7.3;
  state.mode = 'space';
  markKnown(state, ['cinder', 'vesper', 'brine', 'thicket', 'hollow', 'moth', 'silt', 'port-lantern', 'sunken-ruin', 'alabaster-wreck', 'listening-dark', 'far-beacon']);
  for (const id of ['cinder', 'vesper', 'thicket', 'hollow']) findBody(state.sector, id).visited = true;
  markFound(state, ['w-cinder', 'w-vesper', 'w-brine', 'w-thicket', 'w-hollow', 'm-moth', 'm-silt', 'st-port-lantern', 'site-sunken-ruin', 'site-alabaster-wreck', 's-ember', 's-pearl', 's-spore', 's-frost', 'f-first-scan', 'f-slingshot', 'f-storm']);
  const ship = state.ship;
  ship.x = 2620;
  ship.y = 1310;
  ship.vx = 165;
  ship.vy = -75;
  ship.angle = Math.atan2(-75, 165);
  ship.thrusting = true;
  ship.boosting = false;
  ship.fuel = 62;
  ship.hull = 84;
  ship.energy = 71;
  ship.credits = 640;
  ship.samples = { spore: 3, frost: 2, ember: 2, pearl: 2 };
  ship.cargoUsed = 9;
  ship.upgrades.engine = true;
  ship.upgrades.cargo = true;
  ship.cargoMax = 14;
  state.data = 412;
  state.stats = { scannedBodies: 9, samplesCollected: 11, sampleCredits: 150, anomaliesEntered: 0, relayWithScanner: 0, beaconLit: 0, landings: 3, scansFired: 6, fuelBurned: 88, discoveries: 17 };
  state.contracts.index = 2;
  state.contracts.done = 2;
  setMoonAngle(state, 'moth', 0.85);
  setMoonAngle(state, 'silt', -1.2);
  state.camera = { x: 2980, y: 1240, zoom: 0.55 };
  state.route = estimateRoute(state, findBody(state.sector, 'brine'));
  state.scan = { active: true, r: 292, maxR: 780, found: 1, hitIds: { vesper: true }, lastFound: { id: 'vesper', at: 267.4 } };
  state.events.distress = { x: 3350, y: 1250, expiresIn: 52, reward: 190 };
  state.banner = { text: 'DISTRESS BEACON — crew stranded east of Vesper', until: state.time + 60, kind: 'warn' };
  setLog(state, [
    [268, 'T+04:28', 'Scan resolves Vesper — a ringed giant. Auric dust on its high plateaus', 'discovery'],
    [252, 'T+04:12', 'Sample secured: Spore Bloom on Thicket', 'discovery'],
    [227, 'T+03:47', 'Contract complete: Ground Truth (+180 credits)', 'discovery'],
    [200, 'T+03:20', 'Docked at Port Lantern — first berthing logged', 'info'],
    [178, 'T+02:58', 'Scan resolves Brine — a shallow ocean world. Brine pearls in tidal flats', 'discovery'],
    [151, 'T+02:31', 'Feat: Ember Slingshot — the star threw you onward, fuel saved', 'intel'],
  ]);
  placeCoverParticles(state);
}

function placeCoverParticles(state) {
  const ship = state.ship;
  state.particles = [];
  const backX = -Math.cos(ship.angle);
  const backY = -Math.sin(ship.angle);
  const sideX = -backY;
  const sideY = backX;
  for (let i = 0; i < 30; i++) {
    const dist = 34 + i * 12.5;
    const sway = Math.sin(i * 1.7) * (3 + i * 0.55);
    const hot = i < 12;
    state.particles.push({
      x: ship.x + backX * dist + sideX * sway,
      y: ship.y + backY * dist + sideY * sway,
      vx: backX * 60, vy: backY * 60,
      life: 0.95 - i * 0.026, maxLife: 0.95,
      size: hot ? 6.8 - i * 0.3 : 4.6 - (i - 12) * 0.14,
      color: hot ? (i % 3 === 0 ? '#ffd982' : '#ffb347') : 'rgba(126, 232, 250, 0.6)',
      kind: hot ? 'thrust' : 'trail',
    });
  }
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2;
    state.particles.push({
      x: ship.x + Math.cos(a) * 52, y: ship.y + Math.sin(a) * 52,
      vx: Math.cos(a) * 80, vy: Math.sin(a) * 80,
      life: 0.6, maxLife: 0.9, size: 3.4,
      color: i % 3 === 0 ? '#ffb347' : '#7ee8fa', kind: 'burst',
    });
  }
  const vesper = findBody(state.sector, 'vesper');
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2 + 0.2;
    const reach = vesper.r + 26 + (i % 4) * 22;
    state.particles.push({
      x: vesper.x + Math.cos(a) * reach, y: vesper.y + Math.sin(a) * reach * 0.82,
      vx: Math.cos(a) * 70, vy: Math.sin(a) * 70,
      life: 0.72, maxLife: 0.9, size: 3.6 - (i % 3) * 0.5,
      color: i % 3 === 0 ? '#ffd982' : '#7ee8fa', kind: 'burst',
    });
  }
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + 0.55;
    state.particles.push({
      x: vesper.x + Math.cos(a) * (vesper.r + 8), y: vesper.y + Math.sin(a) * (vesper.r + 8) * 0.82,
      vx: Math.cos(a) * 40, vy: Math.sin(a) * 40,
      life: 0.85, maxLife: 0.9, size: 4.4,
      color: '#fff3c4', kind: 'burst',
    });
  }
}

function stageSurface(state) {
  state.time = 318;
  state.animTime = 4.1;
  markKnown(state, ['cinder', 'vesper', 'brine', 'thicket', 'hollow', 'moth', 'port-lantern', 'sunken-ruin', 'alabaster-wreck']);
  markFound(state, ['w-cinder', 'w-vesper', 'w-brine', 'w-thicket', 'w-hollow', 'm-moth', 'st-port-lantern', 'site-sunken-ruin', 'site-alabaster-wreck', 's-ember', 's-pearl', 's-spore', 's-frost', 'f-first-scan', 'f-slingshot', 'f-storm', 'm-silt']);
  const thicket = findBody(state.sector, 'thicket');
  state.ship.x = thicket.x;
  state.ship.y = thicket.y - thicket.r - 40;
  state.ship.fuel = 54;
  state.ship.hull = 81;
  state.ship.credits = 585;
  state.ship.samples = { frost: 2, ember: 1 };
  state.ship.cargoUsed = 3;
  state.ship.upgrades.cargo = true;
  state.ship.cargoMax = 14;
  state.data = 468;
  state.stats = { scannedBodies: 10, samplesCollected: 13, sampleCredits: 150, anomaliesEntered: 0, relayWithScanner: 0, beaconLit: 0, landings: 4, scansFired: 7, fuelBurned: 104, discoveries: 17 };
  state.contracts.index = 2;
  state.contracts.done = 2;
  landOnWorld(state, thicket);
  const surf = state.surface;
  surf.rover.x = 900;
  surf.rover.vx = 120;
  surf.rover.y = surfaceHeightAt(surf.data, 900);
  surf.o2 = 102;
  surf.collectedHere = 2;
  surf.cargoStaged = ['spore', 'spore'];
  surf.message = 'Spore Bloom secured (2 aboard) — storm closing from the east';
  surf.data.ruinX = 1430;
  surf.data.stormX = 1320;
  surf.data.radiationZones = [{ x: 640, w: 260 }, { x: 4300, w: 520 }];
  if (surf.data.samples.length >= 4) {
    surf.data.samples[0].x = 820;
    surf.data.samples[0].taken = true;
    surf.data.samples[1].x = 1120;
    surf.data.samples[1].taken = false;
    surf.data.samples[2].x = 1240;
    surf.data.samples[2].taken = false;
    surf.data.samples[3].x = 1560;
    surf.data.samples[3].taken = false;
  }
  setLog(state, [
    [318, 'T+05:18', 'Sample secured: Spore Bloom on Thicket', 'discovery'],
    [301, 'T+05:01', 'Landed on Thicket — O2 150s, samples glinting east', 'info'],
    [268, 'T+04:28', 'Scan resolves Vesper — a ringed giant. Auric dust on its high plateaus', 'discovery'],
    [252, 'T+04:12', 'Sample secured: Spore Bloom on Thicket', 'discovery'],
    [227, 'T+03:47', 'Contract complete: Ground Truth (+180 credits)', 'discovery'],
    [178, 'T+02:58', 'Scan resolves Brine — a shallow ocean world. Brine pearls in tidal flats', 'discovery'],
  ]);
}

function stageChart(state) {
  state.time = 335;
  state.animTime = 9.6;
  state.mode = 'chart';
  markKnown(state, ['cinder', 'vesper', 'brine', 'thicket', 'hollow', 'emberfall', 'pale-reach', 'moth', 'silt', 'ashling', 'port-lantern', 'sunken-ruin', 'alabaster-wreck', 'listening-dark', 'glass-reef', 'far-beacon']);
  markFound(state, ['w-cinder', 'w-vesper', 'w-brine', 'w-thicket', 'w-hollow', 'w-emberfall', 'w-pale-reach', 'm-moth', 'm-silt', 'm-ashling', 'st-port-lantern', 'site-sunken-ruin', 'site-alabaster-wreck', 'site-listening-dark', 'site-glass-reef', 's-ember', 's-pearl', 's-spore', 's-frost', 'f-first-scan', 'f-slingshot', 'f-storm', 'f-anomaly']);
  const ship = state.ship;
  ship.x = 730;
  ship.y = 2350;
  ship.vx = 40;
  ship.vy = -25;
  ship.angle = -0.55;
  ship.fuel = 78;
  ship.hull = 76;
  ship.energy = 88;
  ship.credits = 705;
  ship.samples = { spore: 2, ember: 3 };
  ship.cargoUsed = 5;
  ship.upgrades.engine = true;
  ship.upgrades.cargo = true;
  ship.cargoMax = 14;
  state.data = 764;
  state.stats = { scannedBodies: 14, samplesCollected: 17, sampleCredits: 260, anomaliesEntered: 1, relayWithScanner: 0, beaconLit: 0, landings: 5, scansFired: 10, fuelBurned: 142, discoveries: 23 };
  state.contracts.index = 4;
  state.contracts.done = 4;
  state.route = estimateRoute(state, findBody(state.sector, 'pale-reach'));
  state.events.distress = { x: 2900, y: 1900, expiresIn: 64, reward: 190 };
  setLog(state, [
    [335, 'T+05:35', 'Course plotted: Pale Reach via Ember slingshot', 'intel'],
    [318, 'T+05:18', 'The Listening Dark: +320 data, hull -14. The instruments still sing', 'discovery'],
    [290, 'T+04:50', 'Contract complete: Fair Trade (+160 credits)', 'discovery'],
    [268, 'T+04:28', 'Scan resolves Vesper — a ringed giant. Auric dust on its high plateaus', 'discovery'],
  ]);
}

function stageAtlas(state) {
  state.time = 455;
  state.animTime = 2.2;
  state.mode = 'atlas';
  markKnown(state, ['cinder', 'vesper', 'brine', 'thicket', 'hollow', 'emberfall', 'moth', 'silt', 'ashling', 'port-lantern', 'sunken-ruin', 'alabaster-wreck', 'listening-dark', 'glass-reef']);
  const missing = ['w-pale-reach', 'm-cairn', 'w-auric', 's-void', 'site-far-beacon', 'st-relay-nine'];
  for (const def of state.atlas.defs) {
    if (!missing.includes(def.id)) markFound(state, [def.id]);
  }
  const ship = state.ship;
  ship.x = 2900;
  ship.y = 2100;
  ship.angle = 0.4;
  ship.fuel = 88;
  ship.maxFuel = 150;
  ship.hull = 79;
  ship.energy = 92;
  ship.credits = 760;
  ship.samples = { ember: 2, pearl: 1 };
  ship.cargoUsed = 3;
  ship.upgrades.engine = true;
  ship.upgrades.tank = true;
  ship.upgrades.scanner = true;
  state.data = 1020;
  state.stats = { scannedBodies: 16, samplesCollected: 23, sampleCredits: 1240, anomaliesEntered: 1, relayWithScanner: 0, beaconLit: 0, landings: 7, scansFired: 14, fuelBurned: 210, discoveries: 24 };
  state.contracts.index = 4;
  state.contracts.done = 4;
  setLog(state, [
    [455, 'T+07:35', 'Atlas review: 24 of 30 findings charted', 'intel'],
    [430, 'T+07:10', 'Fitted: Scanner Mk II — Scan range 780 → 1180', 'discovery'],
    [398, 'T+06:38', 'Crew rescued: +190 credits, +40 data, and a charted shortcut', 'discovery'],
    [360, 'T+06:00', 'Emberfall surveyed: ember crystals in fresh craters', 'discovery'],
  ]);
}
