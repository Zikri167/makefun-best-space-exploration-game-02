// World generation: one seed builds the sector — dying star, eight worlds,
// moons, stations, sites, currents, storms. Far worlds pay better.

import { WORLD_W, WORLD_H } from './config-palette.js';
import { makeRng, makeValueNoise, hashSeedText } from './seeded-random.js';

export const SAMPLE_KINDS = {
  ember: { name: 'Ember Crystal', value: 55, color: '#ff9a5c' },
  pearl: { name: 'Brine Pearl', value: 70, color: '#7ee8fa' },
  spore: { name: 'Spore Bloom', value: 62, color: '#7dffb0' },
  frost: { name: 'Frost Core', value: 66, color: '#cfe8ff' },
  auric: { name: 'Auric Dust', value: 84, color: '#ffd166' },
  void: { name: 'Void Shard', value: 130, color: '#b388ff' },
};

function makeWorld(id, name, x, y, r, color, color2, sampleKind, richness, hazard, desc, extra) {
  return Object.assign({
    id, kind: 'world', name, x, y, r, color, color2, sampleKind, richness, hazard, desc,
    landable: true, known: false, visited: false, ring: false, seed: hashSeedText(id),
  }, extra || {});
}

export function buildSector(seed) {
  const rng = makeRng(seed);
  const star = { id: 'embris', name: 'Embris', x: 1450, y: 1450, r: 92 };
  const worlds = [
    makeWorld('cinder', 'Cinder', 2080, 1040, 46, '#ff7a59', '#8a2f1d', 'ember', 5, 1, 'A scorched inner rock. Ember crystals glint in fresh craters.'),
    makeWorld('vesper', 'Vesper', 2760, 1520, 96, '#f2c078', '#9a5a2e', 'auric', 6, 1, 'A ringed giant. Auric dust settles thick on its high plateaus.', { ring: true }),
    makeWorld('brine', 'Brine', 3480, 940, 62, '#4db8ff', '#14508a', 'pearl', 7, 2, 'A shallow ocean world. Brine pearls grow in tidal flats.'),
    makeWorld('thicket', 'Thicket', 2420, 2380, 58, '#6fe08a', '#1d6a3a', 'spore', 7, 2, 'Jungle under a green haze. Spore blooms open at dusk.'),
    makeWorld('hollow', 'Hollow', 1120, 2560, 52, '#cfe8ff', '#5a7aa8', 'frost', 5, 1, 'A quiet ice world close to Port Lantern. Frost cores in the cracks.'),
    makeWorld('emberfall', 'Emberfall', 3340, 2180, 66, '#ff5d3a', '#6a1408', 'ember', 9, 3, 'Volcanoes rain ember crystals — and the ground bites back.'),
    makeWorld('auric', 'Auric', 3980, 1680, 56, '#ffd166', '#9a6a1d', 'auric', 9, 2, 'Golden dunes to the horizon. Auric dust in every hollow.'),
    makeWorld('pale-reach', 'Pale Reach', 4240, 640, 60, '#a8c8ff', '#3a5a9a', 'frost', 10, 3, 'The far ice. Rich frost cores, thin light, long way home.'),
  ];
  const moons = [
    { id: 'ashling', kind: 'moon', name: 'Ashling', parentId: 'cinder', orbitR: 140, orbitSpeed: 0.05, orbitPhase: rng.range(0, 6.28), r: 20, color: '#c9a18a', color2: '#6a4a38', sampleKind: 'ember', richness: 3, hazard: 1, landable: true, known: false, visited: false, desc: 'Cinder\u2019s ash moon.', seed: hashSeedText('ashling') },
    { id: 'moth', kind: 'moon', name: 'Moth', parentId: 'vesper', orbitR: 215, orbitSpeed: 0.032, orbitPhase: rng.range(0, 6.28), r: 24, color: '#e8dcc8', color2: '#8a7a5a', sampleKind: 'void', richness: 4, hazard: 1, landable: true, known: false, visited: false, desc: 'A pale moon threading Vesper\u2019s rings. Void shards wash up here.', seed: hashSeedText('moth') },
    { id: 'silt', kind: 'moon', name: 'Silt', parentId: 'brine', orbitR: 125, orbitSpeed: 0.06, orbitPhase: rng.range(0, 6.28), r: 18, color: '#9ad8e8', color2: '#3a6a7a', sampleKind: 'pearl', richness: 3, hazard: 1, landable: true, known: false, visited: false, desc: 'Brine\u2019s tidal moon.', seed: hashSeedText('silt') },
    { id: 'cairn', kind: 'moon', name: 'Cairn', parentId: 'pale-reach', orbitR: 130, orbitSpeed: 0.045, orbitPhase: rng.range(0, 6.28), r: 19, color: '#b8c8e8', color2: '#4a5a7a', sampleKind: 'void', richness: 5, hazard: 2, landable: true, known: false, visited: false, desc: 'A cairn of black glass orbiting Pale Reach.', seed: hashSeedText('cairn') },
  ];
  const stations = [
    { id: 'port-lantern', kind: 'station', name: 'Port Lantern', x: 640, y: 2380, r: 34, color: '#ffd166', known: true, visited: true, landable: false, desc: 'Home berth. Fuel, repairs, upgrades, fair prices.' },
    { id: 'relay-nine', kind: 'station', name: 'Relay Nine', x: 3780, y: 2680, r: 34, color: '#7ee8fa', known: false, visited: false, landable: false, desc: 'A far relay station. Better prices, longer odds.' },
  ];
  const sites = [
    { id: 'sunken-ruin', kind: 'site', siteType: 'ruin', name: 'Sunken Ruin', x: 2680, y: 2620, r: 30, color: '#b8a888', known: false, visited: false, landable: false, desc: 'Survey it up close: +160 data and a chart of the far dark.' },
    { id: 'alabaster-wreck', kind: 'site', siteType: 'wreck', name: 'Wreck of the Alabaster', x: 1880, y: 1920, r: 28, color: '#d8d8e8', known: false, visited: false, landable: false, desc: 'Salvage her hold: +140 credits of charts and parts.' },
    { id: 'listening-dark', kind: 'site', siteType: 'anomaly', name: 'The Listening Dark', x: 3080, y: 620, r: 52, color: '#b388ff', known: false, visited: false, landable: false, desc: 'An anomaly that listens back. Enter for +320 data; hull at risk.' },
    { id: 'glass-reef', kind: 'site', siteType: 'anomaly', name: 'Glass Reef', x: 1620, y: 600, r: 46, color: '#7ee8fa', known: false, visited: false, landable: false, desc: 'A reef of frozen light near the star. Enter for +240 data; hull at risk.' },
    { id: 'far-beacon', kind: 'site', siteType: 'beacon', name: 'The Far Beacon', x: 4440, y: 2960, r: 36, color: '#ff8c42', known: false, visited: false, landable: false, desc: 'Light it before the eclipse and the archipelago is charted.' },
  ];
  const nebulae = [
    { id: 'ember-drift', name: 'Ember Drift', x: 2250, y: 1450, rx: 520, ry: 300, pushX: 46, pushY: 6, color: 'rgba(255, 140, 66, 0.10)' },
    { id: 'cold-current', name: 'Cold Current', x: 2900, y: 2650, rx: 620, ry: 280, pushX: -38, pushY: -10, color: 'rgba(126, 232, 250, 0.08)' },
    { id: 'violet-shoal', name: 'Violet Shoal', x: 3400, y: 1500, rx: 480, ry: 420, pushX: 10, pushY: 40, color: 'rgba(179, 136, 255, 0.09)' },
  ];
  const storms = [
    { id: 'storm-1', x: 2600, y: 900, vx: 22, vy: 12, r: 190 },
    { id: 'storm-2', x: 1500, y: 2600, vx: 16, vy: -14, r: 165 },
  ];
  return { seed, star, worlds, moons, stations, sites, nebulae, storms, width: WORLD_W, height: WORLD_H };
}

export function bodyPositionAt(sector, body, time) {
  if (body.kind !== 'moon') return { x: body.x, y: body.y };
  const parent = sector.worlds.find((w) => w.id === body.parentId);
  const a = body.orbitPhase + time * body.orbitSpeed;
  return { x: parent.x + Math.cos(a) * body.orbitR, y: parent.y + Math.sin(a) * body.orbitR };
}

export function allBodies(sector) {
  return [...sector.worlds, ...sector.moons, ...sector.stations, ...sector.sites];
}

export function findBody(sector, id) {
  return allBodies(sector).find((b) => b.id === id) || null;
}

export function atlasDefinitions() {
  const defs = [];
  const worldNames = [['cinder', 'Cinder'], ['vesper', 'Vesper'], ['brine', 'Brine'], ['thicket', 'Thicket'], ['hollow', 'Hollow'], ['emberfall', 'Emberfall'], ['auric', 'Auric'], ['pale-reach', 'Pale Reach']];
  for (const [id, name] of worldNames) defs.push({ id: 'w-' + id, bodyId: id, name, kind: 'World', hint: 'Scan or visit this world' });
  const moonNames = [['ashling', 'Ashling'], ['moth', 'Moth'], ['silt', 'Silt'], ['cairn', 'Cairn']];
  for (const [id, name] of moonNames) defs.push({ id: 'm-' + id, bodyId: id, name, kind: 'Moon', hint: 'Scan this moon' });
  defs.push({ id: 'st-port-lantern', bodyId: 'port-lantern', name: 'Port Lantern', kind: 'Station', hint: 'Dock at home berth' });
  defs.push({ id: 'st-relay-nine', bodyId: 'relay-nine', name: 'Relay Nine', kind: 'Station', hint: 'Dock at the far relay' });
  defs.push({ id: 'site-sunken-ruin', bodyId: 'sunken-ruin', name: 'Sunken Ruin', kind: 'Site', hint: 'Survey the ruin up close' });
  defs.push({ id: 'site-alabaster-wreck', bodyId: 'alabaster-wreck', name: 'Wreck of the Alabaster', kind: 'Site', hint: 'Salvage the wreck' });
  defs.push({ id: 'site-listening-dark', bodyId: 'listening-dark', name: 'The Listening Dark', kind: 'Anomaly', hint: 'Enter the anomaly' });
  defs.push({ id: 'site-glass-reef', bodyId: 'glass-reef', name: 'Glass Reef', kind: 'Anomaly', hint: 'Enter the anomaly' });
  defs.push({ id: 'site-far-beacon', bodyId: 'far-beacon', name: 'The Far Beacon', kind: 'Site', hint: 'Reach the far beacon' });
  for (const key of Object.keys(SAMPLE_KINDS)) {
    defs.push({ id: 's-' + key, bodyId: null, name: SAMPLE_KINDS[key].name, kind: 'Sample', hint: 'Collect this sample on a surface' });
  }
  defs.push({ id: 'f-first-scan', bodyId: null, name: 'First Light Scan', kind: 'Feat', hint: 'Fire your first scan pulse' });
  defs.push({ id: 'f-slingshot', bodyId: null, name: 'Ember Slingshot', kind: 'Feat', hint: 'Ride the star\u2019s gravity to gain speed' });
  defs.push({ id: 'f-rescue', bodyId: null, name: 'Distress Answered', kind: 'Feat', hint: 'Rescue a stranded crew' });
  defs.push({ id: 'f-anomaly', bodyId: null, name: 'Anomaly Survivor', kind: 'Feat', hint: 'Enter an anomaly and live' });
  defs.push({ id: 'f-storm', bodyId: null, name: 'Storm Weathered', kind: 'Feat', hint: 'Cross a star storm' });
  return defs;
}

export function contractDefinitions() {
  return [
    { id: 'c1', title: 'First Light Survey', text: 'Scan 3 worlds or moons', metric: 'scannedBodies', target: 3, reward: 120 },
    { id: 'c2', title: 'Ground Truth', text: 'Collect 4 surface samples', metric: 'samplesCollected', target: 4, reward: 180 },
    { id: 'c3', title: 'Fair Trade', text: 'Earn 240 credits selling samples', metric: 'sampleCredits', target: 240, reward: 160 },
    { id: 'c4', title: 'Into the Listening Dark', text: 'Enter any anomaly and survive', metric: 'anomaliesEntered', target: 1, reward: 260 },
    { id: 'c5', title: 'The Long Relay', text: 'Dock at Relay Nine with Scanner Mk II fitted', metric: 'relayWithScanner', target: 1, reward: 320 },
    { id: 'c6', title: 'Light the Far Beacon', text: 'Reach the Far Beacon before the eclipse', metric: 'beaconLit', target: 1, reward: 500 },
  ];
}

export function buildSurfaceFor(world) {
  const rng = makeRng(world.seed);
  const noise = makeValueNoise(world.seed ^ 0x9e3779b9);
  const length = 6400;
  const step = 16;
  const heights = [];
  for (let x = 0; x <= length; x += step) {
    const rolling = noise.ridge(x * 0.0016, 3.7, 4);
    const detail = noise.at(x * 0.012, 9.1) * 0.18;
    const hills = Math.sin(x * 0.0038 + world.seed * 0.001) * 46 + Math.sin(x * 0.0091 + 1.7) * 20;
    let h = 250 + rolling * 310 + detail * 80 + hills;
    const crater = Math.exp(-Math.pow((x - 2600) / 260, 2)) * -80;
    const plateau = Math.exp(-Math.pow((x - 4700) / 420, 2)) * 95;
    h += crater + plateau;
    heights.push(h);
  }
  const samples = [];
  const sampleCount = world.richness + 3;
  for (let i = 0; i < sampleCount; i++) {
    const x = 700 + (length - 1100) * (i / Math.max(1, sampleCount - 1)) + rng.range(-160, 160);
    samples.push({ id: world.id + '-sample-' + i, x: Math.round(x), taken: false, kind: world.sampleKind, value: SAMPLE_KINDS[world.sampleKind].value });
  }
  const flora = [];
  for (let i = 0; i < 74; i++) flora.push({ x: rng.range(120, length - 120), s: rng.range(0.7, 1.8), lean: rng.range(-0.25, 0.25) });
  const rocks = [];
  for (let i = 0; i < 38; i++) rocks.push({ x: rng.range(80, length - 80), s: rng.range(0.5, 1.8) });
  const radiationZones = [
    { x: 2100 + rng.range(-200, 200), w: 420 },
    { x: 4300 + rng.range(-200, 200), w: 520 },
  ];
  return {
    worldId: world.id, length, step, heights, samples, flora, rocks, radiationZones,
    landerX: 320, ruinX: 5600, artifactTaken: false,
    stormX: length + 600, stormSpeed: 55 + world.hazard * 12,
    skyTop: world.color2, skyBottom: world.color, ground: world.color2, accent: world.color,
  };
}

export function surfaceHeightAt(surface, x) {
  const clamped = Math.max(0, Math.min(surface.length, x));
  const idx = clamped / surface.step;
  const i0 = Math.floor(idx);
  const i1 = Math.min(surface.heights.length - 1, i0 + 1);
  const t = idx - i0;
  return surface.heights[i0] * (1 - t) + surface.heights[i1] * t;
}
