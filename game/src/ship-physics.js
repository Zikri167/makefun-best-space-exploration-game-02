// Ship physics: thrust with real momentum and drift, star gravity for
// slingshots, planet tugs, nebula currents. Fuel burns only on thrust.

import { SHIP_TUNING, clampValue, distanceBetween, angleDifference, radiationRadiusAt } from './config-palette.js';
import { bodyPositionAt } from './world-generator.js';
import { discoverAtlas, pushLog } from './atlas-log.js';

export function createShip(startX, startY) {
  return {
    x: startX, y: startY, vx: 0, vy: 0, angle: -0.4,
    fuel: SHIP_TUNING.startFuel, maxFuel: SHIP_TUNING.startFuel,
    hull: SHIP_TUNING.startHull, maxHull: SHIP_TUNING.startHull,
    energy: SHIP_TUNING.startEnergy, maxEnergy: SHIP_TUNING.startEnergy,
    credits: 120, samples: {}, cargoUsed: 0, cargoMax: 8,
    upgrades: { engine: false, tank: false, scanner: false, cargo: false, shield: false },
    thrusting: false, boosting: false, slingshotTimer: 0,
  };
}

export function cargoCount(ship) {
  let total = 0;
  for (const key of Object.keys(ship.samples)) total += ship.samples[key];
  return total;
}

export function stepShip(state, input, dt) {
  const ship = state.ship;
  const tuning = SHIP_TUNING;
  const engineMul = ship.upgrades.engine ? 1.35 : 1;
  let thrust = 0;
  let boost = false;
  if (state.autopilot && state.route && state.route.targetId) {
    const auto = autopilotControls(state);
    ship.angle += clampValue(angleDifference(auto.desiredAngle, ship.angle), -tuning.turnRate * dt, tuning.turnRate * dt);
    thrust = auto.thrust;
    boost = auto.boost;
    if (auto.brake) {
      const damp = Math.max(0, 1 - tuning.brakeDamping * dt);
      ship.vx *= damp;
      ship.vy *= damp;
    }
    if (input.thrust || input.left || input.right) state.autopilot = false;
  } else {
    if (input.left) ship.angle -= tuning.turnRate * dt;
    if (input.right) ship.angle += tuning.turnRate * dt;
    if (input.thrust) thrust = 1;
    if (input.reverse) thrust = -0.45;
    boost = input.boost && input.thrust;
  }
  ship.thrusting = thrust > 0 && ship.fuel > 0;
  ship.boosting = boost && ship.fuel > 0;
  if (ship.fuel > 0 && thrust !== 0) {
    const accel = (boost ? tuning.boostAccel : tuning.thrustAccel) * engineMul * thrust;
    ship.vx += Math.cos(ship.angle) * accel * dt;
    ship.vy += Math.sin(ship.angle) * accel * dt;
    const burn = (boost ? tuning.fuelPerBoostSecond : tuning.fuelPerThrustSecond) * Math.abs(thrust) * dt;
    ship.fuel = Math.max(0, ship.fuel - burn);
    state.stats.fuelBurned += burn;
    emitThrustParticles(state, boost);
  }
  applyStarGravity(state, dt);
  applyPlanetGravity(state, dt);
  applyNebulaCurrents(state, dt);
  if (input.brake) {
    const damp = Math.max(0, 1 - tuning.brakeDamping * dt);
    ship.vx *= damp;
    ship.vy *= damp;
    if (ship.fuel > 0) ship.fuel = Math.max(0, ship.fuel - 0.35 * dt);
  }
  const drift = Math.max(0, 1 - tuning.driftDamping * dt);
  ship.vx *= drift;
  ship.vy *= drift;
  const speed = Math.sqrt(ship.vx * ship.vx + ship.vy * ship.vy);
  if (speed > tuning.maxSpeed) {
    ship.vx = (ship.vx / speed) * tuning.maxSpeed;
    ship.vy = (ship.vy / speed) * tuning.maxSpeed;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  ship.x = clampValue(ship.x, 30, state.sector.width - 30);
  ship.y = clampValue(ship.y, 30, state.sector.height - 30);
  ship.energy = Math.min(ship.maxEnergy, ship.energy + tuning.energyRegen * dt);
  applyRadiationAndStorms(state, dt);
  updateSlingshotFeat(state, dt);
  emitDriftTrail(state, dt);
}

function applyStarGravity(state, dt) {
  const ship = state.ship;
  const star = state.sector.star;
  const dx = star.x - ship.x;
  const dy = star.y - ship.y;
  const dist = Math.max(120, Math.sqrt(dx * dx + dy * dy));
  const pull = 260000 / (dist * dist);
  ship.vx += (dx / dist) * pull * dt;
  ship.vy += (dy / dist) * pull * dt;
  if (dist < star.r + 26) {
    ship.hull = Math.max(0, ship.hull - 26 * dt);
    ship.vx -= (dx / dist) * 260 * dt;
    ship.vy -= (dy / dist) * 260 * dt;
    if (!state.warnedStar) {
      state.warnedStar = true;
      pushLog(state, 'WARNING: hull heating at the star\u2019s edge — pull away', 'warn');
    }
  }
}

function applyPlanetGravity(state, dt) {
  const ship = state.ship;
  for (const world of state.sector.worlds) {
    const dist = distanceBetween(ship.x, ship.y, world.x, world.y);
    const reach = world.r * 4.2;
    if (dist < reach && dist > world.r + 4) {
      const pull = 9000 / (dist * dist);
      ship.vx += ((world.x - ship.x) / dist) * pull * dt;
      ship.vy += ((world.y - ship.y) / dist) * pull * dt;
    }
    if (dist < world.r + 10) {
      const speed = Math.sqrt(ship.vx * ship.vx + ship.vy * ship.vy);
      if (speed > 150) {
        ship.hull = Math.max(0, ship.hull - (speed - 150) * 0.08);
        pushLog(state, 'Hard contact with ' + world.name + ' — hull stressed', 'warn');
      }
      const push = (world.r + 12 - dist) / Math.max(1, dist);
      ship.x -= (world.x - ship.x) * push;
      ship.y -= (world.y - ship.y) * push;
      ship.vx *= 0.55;
      ship.vy *= 0.55;
    }
  }
}

function applyNebulaCurrents(state, dt) {
  const ship = state.ship;
  for (const nebula of state.sector.nebulae) {
    const nx = (ship.x - nebula.x) / nebula.rx;
    const ny = (ship.y - nebula.y) / nebula.ry;
    const inside = nx * nx + ny * ny;
    if (inside < 1) {
      const strength = (1 - inside) * dt;
      ship.vx += nebula.pushX * strength;
      ship.vy += nebula.pushY * strength;
      state.currentNebula = nebula.name;
    }
  }
}

function applyRadiationAndStorms(state, dt) {
  const ship = state.ship;
  const star = state.sector.star;
  const distStar = distanceBetween(ship.x, ship.y, star.x, star.y);
  const radR = radiationRadiusAt(state.time);
  state.inRadiation = distStar < radR;
  if (state.inRadiation) {
    const shieldMul = ship.upgrades.shield ? 0.35 : 1;
    const depth = 1 - distStar / radR;
    ship.hull = Math.max(0, ship.hull - (0.55 + depth * 1.5) * shieldMul * dt);
  }
  state.inStorm = false;
  for (const storm of state.sector.storms) {
    storm.x += storm.vx * dt;
    storm.y += storm.vy * dt;
    if (storm.x < 200 || storm.x > state.sector.width - 200) storm.vx *= -1;
    if (storm.y < 200 || storm.y > state.sector.height - 200) storm.vy *= -1;
    const d = distanceBetween(ship.x, ship.y, storm.x, storm.y);
    if (d < storm.r) {
      state.inStorm = true;
      const shieldMul = ship.upgrades.shield ? 0.4 : 1;
      ship.hull = Math.max(0, ship.hull - 2.2 * shieldMul * dt);
      ship.energy = Math.max(0, ship.energy - 6 * dt);
      if (!storm.weathered) {
        storm.weathered = true;
        discoverAtlas(state, 'f-storm', 'Feat: Storm Weathered — crossed a star storm and held course');
      }
    }
  }
}

function updateSlingshotFeat(state, dt) {
  const ship = state.ship;
  const star = state.sector.star;
  const dist = distanceBetween(ship.x, ship.y, star.x, star.y);
  const speed = Math.sqrt(ship.vx * ship.vx + ship.vy * ship.vy);
  if (dist < 620 && speed > 190 && !ship.thrusting) {
    ship.slingshotTimer += dt;
    if (ship.slingshotTimer > 0.7) {
      discoverAtlas(state, 'f-slingshot', 'Feat: Ember Slingshot — the star threw you onward, fuel saved');
    }
  } else {
    ship.slingshotTimer = Math.max(0, ship.slingshotTimer - dt);
  }
}

function emitThrustParticles(state, boost) {
  const ship = state.ship;
  const back = ship.angle + Math.PI;
  const count = boost ? 6 : 4;
  for (let i = 0; i < count; i++) {
    const spread = state.rng.range(-0.26, 0.26);
    const speed = state.rng.range(110, boost ? 280 : 200);
    state.particles.push({
      x: ship.x + Math.cos(back) * 30, y: ship.y + Math.sin(back) * 30,
      vx: ship.vx * 0.35 + Math.cos(back + spread) * speed,
      vy: ship.vy * 0.35 + Math.sin(back + spread) * speed,
      life: state.rng.range(0.45, 0.95), maxLife: 0.95,
      size: state.rng.range(3.4, boost ? 7.2 : 5.6), color: boost ? '#7ee8fa' : '#ffb347', kind: 'thrust',
    });
  }
}

function emitDriftTrail(state, dt) {
  const ship = state.ship;
  const speed = Math.sqrt(ship.vx * ship.vx + ship.vy * ship.vy);
  state.trailTimer = (state.trailTimer || 0) - dt;
  if (speed > 60 && state.trailTimer <= 0) {
    state.trailTimer = 0.06;
    state.particles.push({
      x: ship.x, y: ship.y, vx: 0, vy: 0, life: 2.2, maxLife: 2.2,
      size: 3.1, color: 'rgba(126, 232, 250, 0.6)', kind: 'trail',
    });
  }
  for (let i = state.particles.length - 1; i >= 0; i--) {
    const p = state.particles[i];
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.life <= 0) state.particles.splice(i, 1);
  }
  if (state.particles.length > 420) state.particles.splice(0, state.particles.length - 420);
}

export function estimateRoute(state, targetBody) {
  const ship = state.ship;
  const pos = bodyPositionAt(state.sector, targetBody, state.time);
  const dist = distanceBetween(ship.x, ship.y, pos.x, pos.y);
  let cost = dist * 0.021;
  const star = state.sector.star;
  const closest = closestApproachToSegment(ship.x, ship.y, pos.x, pos.y, star.x, star.y);
  let slingshot = false;
  if (closest < 640 && dist > 700) {
    slingshot = true;
    cost *= 0.62;
  }
  const braking = 3.5;
  cost += braking;
  return {
    targetId: targetBody.id, targetName: targetBody.name, distance: Math.round(dist),
    cost: Math.round(cost * 10) / 10, slingshot, ok: ship.fuel >= cost,
    tx: pos.x, ty: pos.y,
  };
}

function closestApproachToSegment(ax, ay, bx, by, px, py) {
  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return distanceBetween(ax, ay, px, py);
  let t = ((px - ax) * dx + (py - ay) * dy) / lenSq;
  t = clampValue(t, 0, 1);
  return distanceBetween(ax + dx * t, ay + dy * t, px, py);
}

function autopilotControls(state) {
  const ship = state.ship;
  const target = state.route;
  const dx = target.tx - ship.x;
  const dy = target.ty - ship.y;
  const dist = Math.sqrt(dx * dx + dy * dy);
  const desiredAngle = Math.atan2(dy, dx);
  const aligned = Math.abs(angleDifference(desiredAngle, ship.angle)) < 0.35;
  const speed = Math.sqrt(ship.vx * ship.vx + ship.vy * ship.vy);
  const wantSpeed = clampValue(dist * 0.55, 24, 210);
  let thrust = 0;
  if (aligned && speed < wantSpeed && dist > 60) thrust = 1;
  const brake = speed > wantSpeed + 26 && dist < 700;
  return { desiredAngle, thrust, boost: dist > 1500 && aligned && speed < 180, brake };
}

export function nearestLandable(state) {
  const ship = state.ship;
  let best = null;
  let bestDist = Infinity;
  const candidates = [...state.sector.worlds, ...state.sector.moons];
  for (const body of candidates) {
    const pos = bodyPositionAt(state.sector, body, state.time);
    const d = distanceBetween(ship.x, ship.y, pos.x, pos.y) - body.r;
    if (d < bestDist) {
      bestDist = d;
      best = body;
    }
  }
  return { body: best, surfaceDist: bestDist };
}

export function nearestStation(state) {
  const ship = state.ship;
  let best = null;
  let bestDist = Infinity;
  for (const station of state.sector.stations) {
    const d = distanceBetween(ship.x, ship.y, station.x, station.y) - station.r;
    if (d < bestDist) {
      bestDist = d;
      best = station;
    }
  }
  return { body: best, surfaceDist: bestDist };
}

export function nearestSite(state) {
  const ship = state.ship;
  let best = null;
  let bestDist = Infinity;
  for (const site of state.sector.sites) {
    const d = distanceBetween(ship.x, ship.y, site.x, site.y);
    if (d < bestDist) {
      bestDist = d;
      best = site;
    }
  }
  return { body: best, dist: bestDist };
}
