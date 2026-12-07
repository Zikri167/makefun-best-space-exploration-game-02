// Surface rover operations: seeded terrain, sample crystals, radiation
// flats, a walking dust storm, and oxygen as the clock.

import { SURFACE_TUNING, clampValue, distanceBetween } from './config-palette.js';
import { buildSurfaceFor, surfaceHeightAt, SAMPLE_KINDS } from './world-generator.js';
import { discoverAtlas, pushLog } from './atlas-log.js';
import { cargoCount } from './ship-physics.js';

export function landOnWorld(state, world) {
  const surface = buildSurfaceFor(world);
  const startHeight = surfaceHeightAt(surface, surface.landerX);
  state.surface = {
    data: surface,
    world,
    rover: { x: surface.landerX + 70, y: startHeight, vx: 0, vy: 0, angle: 0, grounded: true },
    o2: SURFACE_TUNING.o2Seconds,
    collectedHere: 0,
    cargoStaged: [],
    message: 'Touchdown on ' + world.name + '. Rover rolling.',
  };
  world.visited = true;
  state.mode = 'surface';
  state.stats.landings += 1;
  pushLog(state, 'Landed on ' + world.name + ' — O2 ' + SURFACE_TUNING.o2Seconds + 's, samples glinting east', 'info');
  if (state.audio) state.audio.playLand();
}

export function liftOff(state) {
  const surf = state.surface;
  if (!surf) return false;
  const distToLander = Math.abs(surf.rover.x - surf.data.landerX);
  if (distToLander > SURFACE_TUNING.liftRange) {
    pushLog(state, 'Too far from the lander to lift off', 'warn');
    return false;
  }
  const ship = state.ship;
  for (const kind of surf.cargoStaged) {
    ship.samples[kind] = (ship.samples[kind] || 0) + 1;
  }
  ship.cargoUsed = cargoCount(ship);
  state.surface = null;
  state.mode = 'space';
  state.ship.vx *= 0.3;
  state.ship.vy *= 0.3;
  pushLog(state, 'Lift-off: ' + surf.collectedHere + ' sample(s) secured in the hold', 'discovery');
  if (state.audio) state.audio.playLand();
  return true;
}

export function stepRover(state, input, dt) {
  const surf = state.surface;
  if (!surf) return;
  const rover = surf.rover;
  const data = surf.data;
  let drive = 0;
  if (input.left) drive -= 1;
  if (input.right) drive += 1;
  if (input.thrust) drive += 1;
  if (input.reverse) drive -= 1;
  const groundHere = surfaceHeightAt(data, rover.x);
  const groundAhead = surfaceHeightAt(data, rover.x + 26);
  const slope = (groundAhead - groundHere) / 26;
  rover.vx += drive * SURFACE_TUNING.roverAccel * dt * (1 - clampValue(Math.abs(slope), 0, 0.5));
  rover.vx *= Math.max(0, 1 - (input.brake ? 4.5 : 1.1) * dt);
  rover.vx = clampValue(rover.vx, -SURFACE_TUNING.roverMaxSpeed, SURFACE_TUNING.roverMaxSpeed);
  rover.x = clampValue(rover.x + rover.vx * dt, 40, data.length - 40);
  const groundY = surfaceHeightAt(data, rover.x);
  rover.vy -= SURFACE_TUNING.roverGravity * dt;
  rover.y += rover.vy * dt;
  if (rover.y <= groundY) {
    if (rover.vy < -340) {
      state.ship.hull = Math.max(0, state.ship.hull - 3);
      pushLog(state, 'Rover landed hard — hull -3', 'warn');
    }
    rover.y = groundY;
    rover.vy = 0;
    rover.grounded = true;
  } else {
    rover.grounded = false;
  }
  rover.angle = Math.atan2(surfaceHeightAt(data, rover.x + 18) - surfaceHeightAt(data, rover.x - 18), 36);
  if (input.jump && rover.grounded) {
    rover.vy = 330;
    rover.grounded = false;
    if (state.audio) state.audio.playBlip();
  }
  surf.o2 -= dt * (Math.abs(rover.vx) > 30 ? 1.15 : 0.85);
  data.stormX -= data.stormSpeed * dt;
  if (data.stormX < -500) data.stormX = data.length + 700;
  collectSurfaceSamples(state);
  checkSurfaceHazards(state, dt);
  checkRuinArtifact(state);
  if (surf.o2 <= 0) {
    surf.o2 = 0;
    emergencyRecall(state);
  }
}

function collectSurfaceSamples(state) {
  const surf = state.surface;
  const rover = surf.rover;
  for (const sample of surf.data.samples) {
    if (sample.taken) continue;
    const sy = surfaceHeightAt(surf.data, sample.x);
    if (distanceBetween(rover.x, rover.y, sample.x, sy) < SURFACE_TUNING.collectRange) {
      if (cargoCount(state.ship) + surf.cargoStaged.length >= state.ship.cargoMax) {
        surf.message = 'Cargo full — return to the lander';
        continue;
      }
      sample.taken = true;
      surf.cargoStaged.push(sample.kind);
      surf.collectedHere += 1;
      state.stats.samplesCollected += 1;
      surf.message = SAMPLE_KINDS[sample.kind].name + ' secured (' + surf.cargoStaged.length + ' aboard)';
      pushLog(state, 'Sample secured: ' + SAMPLE_KINDS[sample.kind].name + ' on ' + surf.world.name, 'discovery');
      discoverAtlas(state, 's-' + sample.kind, 'Atlas: ' + SAMPLE_KINDS[sample.kind].name + ' — first specimen charted');
      if (state.audio) state.audio.playDiscovery();
    }
  }
}

function checkSurfaceHazards(state, dt) {
  const surf = state.surface;
  const rover = surf.rover;
  for (const zone of surf.data.radiationZones) {
    if (rover.x > zone.x && rover.x < zone.x + zone.w) {
      const shieldMul = state.ship.upgrades.shield ? 0.35 : 1;
      state.ship.hull = Math.max(0, state.ship.hull - 1.4 * shieldMul * dt);
      surf.message = 'Radiation flat — hull draining, keep moving';
    }
  }
  const stormDist = Math.abs(rover.x - surf.data.stormX);
  if (stormDist < 260) {
    surf.o2 -= dt * 1.6;
    rover.vx -= 90 * dt;
    surf.message = 'Dust storm! O2 filters choking — drive clear';
  }
}

function checkRuinArtifact(state) {
  const surf = state.surface;
  if (surf.data.artifactTaken) return;
  if (Math.abs(surf.rover.x - surf.data.ruinX) < 70) {
    surf.data.artifactTaken = true;
    state.data += 90;
    state.ship.credits += 60;
    surf.message = 'Ruin artifact recovered: +90 data, +60 credits';
    pushLog(state, 'Ruin artifact on ' + surf.world.name + ': +90 data, +60 credits', 'discovery');
    if (state.audio) state.audio.playDiscovery();
  }
}

function emergencyRecall(state) {
  const surf = state.surface;
  pushLog(state, 'O2 exhausted — emergency recall. Staged samples lost', 'warn');
  state.ship.hull = Math.max(0, state.ship.hull - 6);
  state.surface = null;
  state.mode = 'space';
  if (state.audio) state.audio.playAlarm();
}

export function surfaceStatus(state) {
  const surf = state.surface;
  if (!surf) return null;
  return {
    worldName: surf.world.name,
    o2: Math.max(0, surf.o2),
    o2Max: SURFACE_TUNING.o2Seconds,
    distToLander: Math.round(Math.abs(surf.rover.x - surf.data.landerX)),
    staged: surf.cargoStaged.length,
    message: surf.message,
    stormDist: Math.round(Math.abs(surf.rover.x - surf.data.stormX)),
  };
}
