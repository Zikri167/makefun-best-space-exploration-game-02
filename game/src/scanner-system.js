// Scanner system: an energy pulse that resolves question-mark contacts
// into named places, with log entries and atlas credit.

import { SHIP_TUNING, distanceBetween } from './config-palette.js';
import { allBodies, bodyPositionAt } from './world-generator.js';
import { discoverAtlas, discoverBody, pushLog } from './atlas-log.js';

export function scannerRange(state) {
  return state.ship.upgrades.scanner ? SHIP_TUNING.scanRangeUpgraded : SHIP_TUNING.scanRange;
}

export function fireScan(state) {
  const ship = state.ship;
  if (state.scan.active) return false;
  if (ship.energy < SHIP_TUNING.scanCost) {
    pushLog(state, 'Scanner starved: needs ' + SHIP_TUNING.scanCost + ' energy', 'warn');
    return false;
  }
  ship.energy -= SHIP_TUNING.scanCost;
  state.scan = { active: true, r: 10, maxR: scannerRange(state), found: 0, hitIds: {} };
  state.stats.scansFired += 1;
  discoverAtlas(state, 'f-first-scan', 'Feat: First Light Scan — the archipelago answers');
  if (state.audio) state.audio.playScan();
  return true;
}

export function stepScan(state, dt) {
  if (!state.scan.active) return;
  const ship = state.ship;
  state.scan.r += 520 * dt;
  const bodies = allBodies(state.sector);
  for (const body of bodies) {
    if (state.scan.hitIds[body.id]) continue;
    const pos = bodyPositionAt(state.sector, body, state.time);
    const d = distanceBetween(ship.x, ship.y, pos.x, pos.y);
    if (d <= state.scan.r) {
      state.scan.hitIds[body.id] = true;
      if (!body.known) {
        body.known = true;
        state.scan.lastFound = { id: body.id, at: state.time };
        state.scan.found += 1;
        state.stats.scannedBodies += 1;
        state.data += 8;
        discoverBody(state, body, 'scan');
        if (state.audio) state.audio.playDiscovery();
      } else if (!body.visited && body.kind !== 'station') {
        state.data += 2;
      }
    }
  }
  if (state.scan.r >= state.scan.maxR) {
    state.scan.active = false;
    if (state.scan.found === 0) {
      pushLog(state, 'Scan complete: no new contacts in range', 'info');
    } else {
      pushLog(state, 'Scan complete: ' + state.scan.found + ' new contact' + (state.scan.found === 1 ? '' : 's') + ' charted', 'discovery');
    }
  }
}

export function proximitySurvey(state) {
  const ship = state.ship;
  const bodies = allBodies(state.sector);
  for (const body of bodies) {
    if (body.known) continue;
    const pos = bodyPositionAt(state.sector, body, state.time);
    const d = distanceBetween(ship.x, ship.y, pos.x, pos.y);
    if (d < body.r + 150) {
      body.known = true;
      state.data += 5;
      discoverBody(state, body, 'survey');
      if (state.audio) state.audio.playDiscovery();
    }
  }
}
