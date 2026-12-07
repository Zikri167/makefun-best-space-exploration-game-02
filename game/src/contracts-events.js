// Contracts and live events: a six-contract chain plus timed distress
// beacons, enterable anomalies and site surveys that interrupt the plan.

import { MISSION_SECONDS, distanceBetween } from './config-palette.js';
import { contractDefinitions, bodyPositionAt } from './world-generator.js';
import { discoverAtlas, discoverBody, pushLog } from './atlas-log.js';
import { nearestSite } from './ship-physics.js';

export function createContracts() {
  return { defs: contractDefinitions(), index: 0, done: 0, justPaid: null };
}

export function contractProgress(state) {
  const def = state.contracts.defs[state.contracts.index];
  if (!def) return null;
  let value = 0;
  if (def.metric === 'scannedBodies') value = state.stats.scannedBodies;
  else if (def.metric === 'samplesCollected') value = state.stats.samplesCollected;
  else if (def.metric === 'sampleCredits') value = state.stats.sampleCredits;
  else if (def.metric === 'anomaliesEntered') value = state.stats.anomaliesEntered;
  else if (def.metric === 'relayWithScanner') value = state.stats.relayWithScanner;
  else if (def.metric === 'beaconLit') value = state.stats.beaconLit;
  return { def, value: Math.min(value, def.target), target: def.target, complete: value >= def.target };
}

export function stepContracts(state) {
  const progress = contractProgress(state);
  if (!progress || !progress.complete) return;
  const def = progress.def;
  state.ship.credits += def.reward;
  state.contracts.done += 1;
  state.contracts.index += 1;
  state.contracts.justPaid = { title: def.title, reward: def.reward, until: state.time + 5 };
  pushLog(state, 'Contract complete: ' + def.title + ' (+' + def.reward + ' credits)', 'discovery');
  if (state.audio) state.audio.playContract();
  const next = state.contracts.defs[state.contracts.index];
  if (next) pushLog(state, 'New contract: ' + next.title + ' — ' + next.text, 'intel');
}

export function createEvents() {
  return { distress: null, nextDistressAt: 95, distressCount: 0 };
}

export function stepEvents(state, dt) {
  const events = state.events;
  if (!events.distress && state.time >= events.nextDistressAt && state.mode === 'space') {
    spawnDistress(state);
  }
  if (events.distress) {
    events.distress.expiresIn -= dt;
    const d = distanceBetween(state.ship.x, state.ship.y, events.distress.x, events.distress.y);
    if (d < 80) {
      rescueDistress(state);
    } else if (events.distress.expiresIn <= 0) {
      pushLog(state, 'Distress signal faded — the crew drifted beyond reach', 'warn');
      events.distress = null;
      events.nextDistressAt = state.time + 150;
    }
  }
  checkSiteInteractions(state);
  checkMissionEnd(state, dt);
}

function spawnDistress(state) {
  const events = state.events;
  const angle = state.rng.range(0, Math.PI * 2);
  const dist = state.rng.range(900, 1500);
  const x = Math.max(200, Math.min(state.sector.width - 200, state.ship.x + Math.cos(angle) * dist));
  const y = Math.max(200, Math.min(state.sector.height - 200, state.ship.y + Math.sin(angle) * dist));
  events.distress = { x, y, expiresIn: 75, reward: 190 };
  events.distressCount += 1;
  state.banner = { text: 'DISTRESS BEACON — crew stranded, reach them before the signal dies', until: state.time + 8, kind: 'warn' };
  pushLog(state, 'Distress beacon detected — rescue pays 190 credits + reputation', 'warn');
  if (state.audio) state.audio.playAlarm();
}

function rescueDistress(state) {
  const events = state.events;
  state.ship.credits += events.distress.reward;
  state.data += 40;
  discoverAtlas(state, 'f-rescue', 'Feat: Distress Answered — a crew tows home behind you');
  pushLog(state, 'Crew rescued: +190 credits, +40 data, and a charted shortcut', 'discovery');
  state.banner = { text: 'CREW RESCUED — +190 CREDITS', until: state.time + 4, kind: 'good' };
  events.distress = null;
  events.nextDistressAt = state.time + 170;
  if (state.audio) state.audio.playContract();
}

function checkSiteInteractions(state) {
  if (state.mode !== 'space') return;
  const near = nearestSite(state);
  if (!near.body) return;
  const site = near.body;
  if (site.siteType === 'beacon' && near.dist < 90) {
    if (!site.visited) {
      site.visited = true;
      site.known = true;
      state.stats.beaconLit = 1;
      discoverBody(state, site, 'survey');
      endMission(state, true, 'The Far Beacon burns again. Every world of the Ember Archipelago stands charted in its light.');
    }
    return;
  }
  if (near.dist < site.r + 70 && !site.visited) {
    site.visited = true;
    site.known = true;
    if (site.siteType === 'ruin') {
      state.data += 160;
      discoverBody(state, site, 'survey');
      pushLog(state, 'Sunken Ruin surveyed: +160 data', 'discovery');
    } else if (site.siteType === 'wreck') {
      state.ship.credits += 140;
      state.data += 30;
      discoverBody(state, site, 'survey');
      pushLog(state, 'Alabaster salvaged: +140 credits, +30 data', 'discovery');
    } else if (site.siteType === 'anomaly') {
      enterAnomaly(state, site);
    }
    if (state.audio) state.audio.playDiscovery();
  }
}

function enterAnomaly(state, site) {
  const shieldMul = state.ship.upgrades.shield ? 0.45 : 1;
  const hullCost = Math.round(state.rng.range(9, 20) * shieldMul);
  const dataGain = site.id === 'listening-dark' ? 320 : 240;
  state.ship.hull = Math.max(0, state.ship.hull - hullCost);
  state.data += dataGain;
  state.stats.anomaliesEntered += 1;
  discoverBody(state, site, 'enter');
  pushLog(state, site.name + ': +' + dataGain + ' data, hull -' + hullCost + '. The instruments still sing', 'discovery');
  state.banner = { text: site.name.toUpperCase() + ' — +' + dataGain + ' DATA, HULL -' + hullCost, until: state.time + 5, kind: 'warn' };
}

export function checkMissionEnd(state, dt) {
  if (state.over) return;
  if (state.atlas.count >= state.atlas.total) {
    endMission(state, true, 'Atlas complete: all thirty findings charted. The Cartographer\u2019s Wake is drawn in full.');
    return;
  }
  if (state.ship.hull <= 0) {
    endMission(state, false, 'The Petrel broke apart under the strain. The chart ends mid-line.');
    return;
  }
  if (state.time >= MISSION_SECONDS) {
    endMission(state, false, 'Eclipse. Embris went dark with the archipelago half-charted, and the routes home went with it.');
    return;
  }
  if (state.mode === 'space') {
    const speed = Math.sqrt(state.ship.vx * state.ship.vx + state.ship.vy * state.ship.vy);
    if (state.ship.fuel <= 0 && speed < 10) {
      state.strandedTimer = (state.strandedTimer || 0) + (dt || 0.016);
      if (state.strandedTimer > 1.6) {
        if (!state.rescueUsed && state.ship.credits >= 150) {
          state.rescueUsed = true;
          state.ship.credits -= 150;
          const lantern = state.sector.stations[0];
          state.ship.x = lantern.x + 90;
          state.ship.y = lantern.y;
          state.ship.vx = 0;
          state.ship.vy = 0;
          state.ship.fuel = 32;
          state.strandedTimer = 0;
          pushLog(state, 'Rescue tow: -150 credits. Delivered to Port Lantern with 32 fuel', 'warn');
          state.banner = { text: 'RESCUE TOW — 150 CREDITS. NO SECOND TOW.', until: state.time + 5, kind: 'warn' };
        } else {
          endMission(state, false, 'Stranded in the dark with empty tanks. The Wake ends here.');
        }
      }
    } else {
      state.strandedTimer = 0;
    }
  }
}

export function endMission(state, won, reason) {
  if (state.over) return;
  state.over = { won, reason, at: state.time };
  state.mode = 'end';
  pushLog(state, won ? 'MISSION COMPLETE' : 'MISSION LOST', won ? 'discovery' : 'warn');
  if (state.audio) {
    if (won) state.audio.playContract();
    else state.audio.playAlarm();
  }
}

export function activeBanner(state) {
  if (state.contracts.justPaid && state.time < state.contracts.justPaid.until) {
    return { text: 'CONTRACT PAID: ' + state.contracts.justPaid.title.toUpperCase() + ' +' + state.contracts.justPaid.reward + ' CR', kind: 'good' };
  }
  if (state.events.distress) {
    return { text: 'DISTRESS BEACON — ' + Math.ceil(state.events.distress.expiresIn) + 's TO REACH THE CREW', kind: 'warn' };
  }
  if (state.banner && state.time < state.banner.until) return state.banner;
  if (state.inRadiation) return { text: 'RADIATION ZONE — HULL DRAINING, EMBRIS IS FAILING', kind: 'danger' };
  if (state.inStorm) return { text: 'STAR STORM — INSTRUMENTS DRAINING', kind: 'warn' };
  return null;
}
