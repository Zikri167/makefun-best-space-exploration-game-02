// Atlas and discovery log: thirty findings, each logged with a mission
// timestamp; some findings reveal new sites on the chart.

import { formatMissionClock } from './config-palette.js';
import { atlasDefinitions } from './world-generator.js';

export function createAtlas() {
  const defs = atlasDefinitions();
  const found = {};
  for (const def of defs) found[def.id] = false;
  return { defs, found, count: 0, total: defs.length };
}

export function pushLog(state, text, kind) {
  state.log.unshift({ t: state.time, stamp: formatMissionClock(state.time), text, kind: kind || 'info' });
  if (state.log.length > 40) state.log.length = 40;
}

export function discoverAtlas(state, atlasId, logText) {
  if (!state.atlas.found.hasOwnProperty(atlasId)) return false;
  if (state.atlas.found[atlasId]) return false;
  state.atlas.found[atlasId] = true;
  state.atlas.count += 1;
  state.stats.discoveries += 1;
  state.data += 12;
  pushLog(state, logText || ('Atlas: ' + atlasName(state, atlasId) + ' charted'), 'discovery');
  spawnDiscoveryBurst(state);
  return true;
}

export function atlasName(state, atlasId) {
  const def = state.atlas.defs.find((d) => d.id === atlasId);
  return def ? def.name : atlasId;
}

export function atlasIdForBody(body) {
  const prefixes = { world: 'w-', moon: 'm-', station: 'st-', site: 'site-' };
  const prefix = prefixes[body.kind];
  return prefix ? prefix + body.id : null;
}

export function discoverBody(state, body, via) {
  const atlasId = atlasIdForBody(body);
  if (!atlasId) return false;
  const verb = via === 'scan' ? 'Scan resolves' : via === 'dock' ? 'Docked at' : via === 'enter' ? 'Entered' : 'Surveyed';
  const fresh = discoverAtlas(state, atlasId, verb + ' ' + body.name + ' — ' + body.desc);
  if (fresh && body.id === 'sunken-ruin') {
    revealFarDark(state);
  }
  if (fresh && body.kind === 'site' && body.siteType === 'anomaly') {
    discoverAtlas(state, 'f-anomaly', 'Feat: Anomaly Survivor — the instruments still sing');
  }
  return fresh;
}

export function revealFarDark(state) {
  let revealed = 0;
  for (const site of state.sector.sites) {
    if (!site.known && (site.id === 'far-beacon' || site.id === 'listening-dark')) {
      site.known = true;
      revealed += 1;
    }
  }
  if (revealed > 0) pushLog(state, 'Ruin star-chart decoded: far sites marked on your chart', 'intel');
}

export function spawnDiscoveryBurst(state) {
  const cx = state.mode === 'surface' && state.surface ? state.surface.rover.x : state.ship.x;
  const cy = state.mode === 'surface' && state.surface ? state.surface.rover.y : state.ship.y;
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * Math.PI * 2;
    const speed = 60 + (i % 5) * 26;
    state.particles.push({
      x: cx, y: cy, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed,
      life: 0.9, maxLife: 0.9, size: 3.2, color: i % 3 === 0 ? '#ffb347' : '#7ee8fa', kind: 'burst',
    });
  }
}

export function scoreAndGrade(state) {
  const atlasPoints = state.atlas.count * 100;
  const contractPoints = state.contracts.done * 250;
  const creditPoints = Math.round(state.ship.credits * 0.4);
  const dataPoints = Math.round(state.data * 0.5);
  const timeBonus = state.over && state.over.won ? Math.max(0, Math.round((720 - state.time) * 1.2)) : 0;
  const score = atlasPoints + contractPoints + creditPoints + dataPoints + timeBonus;
  let grade = 'D';
  if (score >= 4200) grade = 'S';
  else if (score >= 3200) grade = 'A';
  else if (score >= 2300) grade = 'B';
  else if (score >= 1400) grade = 'C';
  return { score, grade, atlasPoints, contractPoints, creditPoints, dataPoints, timeBonus };
}
