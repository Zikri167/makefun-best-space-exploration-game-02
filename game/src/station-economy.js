// Station economy: fuel, repairs, sample sales and five upgrades whose
// prices are always visible before buying.

import { SAMPLE_KINDS } from './world-generator.js';
import { discoverBody, pushLog } from './atlas-log.js';
import { cargoCount } from './ship-physics.js';

export const UPGRADE_CATALOG = [
  { id: 'engine', name: 'Engine Mk II', price: 260, blurb: '+35% thrust — shorter legs, easier escapes' },
  { id: 'tank', name: 'Aux Tank', price: 240, blurb: 'Fuel capacity 100 → 150' },
  { id: 'scanner', name: 'Scanner Mk II', price: 300, blurb: 'Scan range 780 → 1180' },
  { id: 'cargo', name: 'Cargo Rack', price: 200, blurb: 'Cargo capacity 8 → 14 samples' },
  { id: 'shield', name: 'Ember Shielding', price: 280, blurb: 'Radiation & storm hull drain cut by 60%' },
];

export function dockAtStation(state, station) {
  state.mode = 'station';
  state.dockedStation = station;
  state.ship.vx = 0;
  state.ship.vy = 0;
  const firstDock = !station.visited;
  station.visited = true;
  station.known = true;
  discoverBody(state, station, 'dock');
  if (station.id === 'relay-nine' && state.ship.upgrades.scanner) {
    state.stats.relayWithScanner = 1;
  }
  pushLog(state, 'Docked at ' + station.name + (firstDock ? ' — first berthing logged' : ''), 'info');
  if (state.audio) state.audio.playBlip();
}

export function undock(state) {
  if (state.mode !== 'station') return;
  pushLog(state, 'Undocked from ' + state.dockedStation.name + ' — clear skies, cartographer', 'info');
  state.mode = 'space';
  state.dockedStation = null;
}

export function sampleSaleValue(state) {
  const farBonus = state.dockedStation && state.dockedStation.id === 'relay-nine' ? 1.3 : 1;
  let total = 0;
  for (const key of Object.keys(state.ship.samples)) {
    total += (state.ship.samples[key] || 0) * SAMPLE_KINDS[key].value * farBonus;
  }
  return Math.round(total);
}

export function sellAllSamples(state) {
  const value = sampleSaleValue(state);
  if (value <= 0) {
    pushLog(state, 'Hold is empty — nothing to sell', 'warn');
    return false;
  }
  state.ship.credits += value;
  state.stats.sampleCredits += value;
  state.ship.samples = {};
  state.ship.cargoUsed = 0;
  pushLog(state, 'Samples sold for ' + value + ' credits', 'discovery');
  if (state.audio) state.audio.playContract();
  return true;
}

export function buyFuel(state, amount) {
  const ship = state.ship;
  const room = ship.maxFuel - ship.fuel;
  const buy = Math.min(amount, room);
  const cost = Math.ceil(buy * 1.1);
  if (buy <= 0.5) {
    pushLog(state, 'Tank already full', 'info');
    return false;
  }
  if (ship.credits < cost) {
    pushLog(state, 'Fuel costs ' + cost + ' credits — not enough in the purse', 'warn');
    return false;
  }
  ship.credits -= cost;
  ship.fuel += buy;
  pushLog(state, 'Refuelled +' + Math.round(buy) + ' for ' + cost + ' credits', 'info');
  if (state.audio) state.audio.playBlip();
  return true;
}

export function buyRepair(state, amount) {
  const ship = state.ship;
  const room = ship.maxHull - ship.hull;
  const buy = Math.min(amount, room);
  const cost = Math.ceil(buy * 1.6);
  if (buy <= 0.5) {
    pushLog(state, 'Hull already sound', 'info');
    return false;
  }
  if (ship.credits < cost) {
    pushLog(state, 'Repairs cost ' + cost + ' credits — not enough in the purse', 'warn');
    return false;
  }
  ship.credits -= cost;
  ship.hull += buy;
  pushLog(state, 'Repaired +' + Math.round(buy) + ' hull for ' + cost + ' credits', 'info');
  if (state.audio) state.audio.playBlip();
  return true;
}

export function buyUpgrade(state, upgradeId) {
  const ship = state.ship;
  const item = UPGRADE_CATALOG.find((u) => u.id === upgradeId);
  if (!item) return false;
  if (ship.upgrades[upgradeId]) {
    pushLog(state, item.name + ' already fitted', 'info');
    return false;
  }
  if (ship.credits < item.price) {
    pushLog(state, item.name + ' costs ' + item.price + ' credits — sell samples first', 'warn');
    return false;
  }
  ship.credits -= item.price;
  ship.upgrades[upgradeId] = true;
  if (upgradeId === 'tank') {
    ship.maxFuel = 150;
    ship.fuel += 50;
  }
  if (upgradeId === 'cargo') ship.cargoMax = 14;
  if (state.dockedStation && state.dockedStation.id === 'relay-nine' && upgradeId === 'scanner') {
    state.stats.relayWithScanner = 1;
  }
  pushLog(state, 'Fitted: ' + item.name + ' — ' + item.blurb, 'discovery');
  if (state.audio) state.audio.playContract();
  return true;
}

export function stationPriceLines(state) {
  const ship = state.ship;
  const fuelRoom = Math.ceil(ship.maxFuel - ship.fuel);
  const hullRoom = Math.ceil(ship.maxHull - ship.hull);
  return {
    fuelCost: Math.ceil(fuelRoom * 1.1),
    fuelRoom,
    repairCost: Math.ceil(hullRoom * 1.6),
    hullRoom,
    saleValue: sampleSaleValue(state),
    cargo: cargoCount(ship),
  };
}
