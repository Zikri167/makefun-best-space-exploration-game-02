// Main loop and mission state: boots the game, owns the single state
// object, routes input per mode, advances the clock, draws each frame.

import { VIEW_W, VIEW_H, SHIP_TUNING, clampValue, distanceBetween } from './config-palette.js';
import { makeRng, hashSeedText } from './seeded-random.js';
import { buildSector, findBody, bodyPositionAt, allBodies } from './world-generator.js';
import { createShip, stepShip, estimateRoute, nearestLandable, nearestStation } from './ship-physics.js';
import { fireScan, stepScan, proximitySurvey } from './scanner-system.js';
import { landOnWorld, liftOff, stepRover } from './surface-rover.js';
import { createAtlas, pushLog } from './atlas-log.js';
import { createContracts, createEvents, stepContracts, stepEvents } from './contracts-events.js';
import { dockAtStation, undock, sellAllSamples, buyFuel, buyRepair, buyUpgrade } from './station-economy.js';
import { createInput } from './input-controls.js';
import { createAudio } from './audio-synth.js';
import { drawSpaceView, makeStarfield, screenToWorld } from './render-starmap.js';
import { drawSurfaceView } from './render-surface.js';
import { drawHud, drawSurfaceHud, drawHelpOverlay, drawPauseOverlay, drawEndScreen } from './render-hud.js';
import { drawAtlasView } from './render-atlas.js';
import { drawChartView, chartTransform } from './render-chart.js';
import { parseStagingRequest, applyStaging } from './staging-screenshots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const input = createInput(canvas);

let state = null;
let lastTimestamp = 0;

export function createGameState(seed) {
  const sector = buildSector(seed);
  const lantern = sector.stations[0];
  const fresh = {
    seed,
    rng: makeRng(seed + ':flight'),
    sector,
    ship: createShip(lantern.x + 120, lantern.y - 30),
    atlas: createAtlas(),
    contracts: createContracts(),
    events: createEvents(),
    mode: 'space',
    time: 0,
    animTime: 0,
    paused: false,
    help: false,
    frozen: false,
    over: null,
    data: 0,
    log: [],
    particles: [],
    scan: { active: false, r: 0, maxR: SHIP_TUNING.scanRange, found: 0, hitIds: {} },
    route: null,
    autopilot: false,
    camera: { x: lantern.x + 120, y: lantern.y - 30, zoom: 0.66 },
    starfield: makeStarfield(hashSeedText(String(seed))),
    surface: null,
    surfaceCamX: 0,
    dockedStation: null,
    banner: null,
    inRadiation: false,
    inStorm: false,
    currentNebula: null,
    rescueUsed: false,
    strandedTimer: 0,
    warnedStar: false,
    trailTimer: 0,
    uiRects: [],
    input,
    audio: createAudio(),
    stats: { scannedBodies: 0, samplesCollected: 0, sampleCredits: 0, anomaliesEntered: 0, relayWithScanner: 0, beaconLit: 0, landings: 0, scansFired: 0, fuelBurned: 0, discoveries: 0 },
  };
  fresh.ship.angle = -0.5;
  pushLog(fresh, 'Petrel undocked from Port Lantern. Chart the Ember Archipelago before the eclipse', 'intel');
  pushLog(fresh, 'Contract: First Light Survey — scan 3 worlds or moons (E to scan)', 'intel');
  pushLog(fresh, 'Embris is failing: BRIGHT now, eclipse at T+12:00. Watch the radiation front', 'warn');
  return fresh;
}

function bootGame() {
  const staging = parseStagingRequest();
  state = createGameState(staging.seed);
  if (staging.shot) applyStaging(state, staging.shot);
  fitCanvasToWindow();
  window.addEventListener('resize', fitCanvasToWindow);
  renderFrame();
  window.__wake = state;
  window.__wakeReady = true;
  requestAnimationFrame(frameLoop);
}

function fitCanvasToWindow() {
  const scale = Math.min(window.innerWidth / VIEW_W, window.innerHeight / VIEW_H);
  canvas.style.width = Math.floor(VIEW_W * scale) + 'px';
  canvas.style.height = Math.floor(VIEW_H * scale) + 'px';
}

function frameLoop(timestamp) {
  const dt = lastTimestamp === 0 ? 0.016 : clampValue((timestamp - lastTimestamp) / 1000, 0.001, 0.05);
  lastTimestamp = timestamp;
  if (!state.frozen) updateGame(dt);
  renderFrame();
  requestAnimationFrame(frameLoop);
}

function updateGame(dt) {
  handleGlobalKeys();
  if (state.paused || state.over) {
    if (state.over && input.consumePress('KeyR')) restartMission();
    input.click = null;
    return;
  }
  state.time += dt;
  state.animTime += dt;
  state.currentNebula = null;
  if (state.mode === 'space') updateFlight(dt);
  else if (state.mode === 'surface') updateSurface(dt);
  else if (state.mode === 'station') updateStation(dt);
  else if (state.mode === 'chart') updateChart(dt);
  else if (state.mode === 'atlas') updateAtlas(dt);
  stepContracts(state);
  stepEvents(state, dt);
  refreshRouteTarget();
  if (state.audio) state.audio.setThrust(state.mode === 'space' && state.ship.thrusting, state.ship.boosting);
  input.click = null;
}

function handleGlobalKeys() {
  if (input.consumePress('Digit0')) {
    const muted = state.audio.toggleMute();
    pushLog(state, muted ? 'Sound muted' : 'Sound on', 'info');
  }
  if (input.consumePress('KeyP')) state.paused = !state.paused;
  if (input.consumePress('KeyH')) state.help = !state.help;
  if (input.consumePress('KeyR') && state.over) restartMission();
  if (input.anyKey && state.audio) state.audio.unlock();
}

function restartMission() {
  const seed = state.seed;
  state = createGameState(seed);
  window.__wake = state;
}

function updateFlight(dt) {
  stepShip(state, input, dt);
  stepScan(state, dt);
  proximitySurvey(state);
  updateCamera(dt);
  if (input.consumePress('KeyE')) fireScan(state);
  if (input.consumePress('Enter') && state.route) {
    state.autopilot = true;
    pushLog(state, 'Autopilot engaged: course to ' + state.route.targetName, 'intel');
    if (state.audio) state.audio.playBlip();
  }
  if (input.consumePress('KeyL')) tryLandOrDock();
  if (input.consumePress('KeyM')) state.mode = 'chart';
  if (input.consumePress('Tab')) state.mode = 'atlas';
  if (input.consumePress('Escape')) {
    state.route = null;
    state.autopilot = false;
  }
  if (input.click) plotCourseFromClick(input.click.x, input.click.y, false);
}

function updateSurface(dt) {
  stepRover(state, input, dt);
  if (input.consumePress('KeyL')) liftOff(state);
  if (input.consumePress('Tab')) state.mode = 'atlas';
  if (input.consumePress('KeyM')) state.mode = 'chart';
}

function updateStation(dt) {
  if (input.consumePress('KeyL') || input.consumePress('Escape')) undock(state);
  if (input.consumePress('Tab')) state.mode = 'atlas';
  if (input.consumePress('KeyM')) state.mode = 'chart';
  if (input.click) handleStationClick(input.click.x, input.click.y);
}

function updateChart(dt) {
  if (input.consumePress('KeyM') || input.consumePress('Escape')) {
    state.mode = state.dockedStation ? 'station' : state.surface ? 'surface' : 'space';
  }
  if (input.consumePress('Tab')) state.mode = 'atlas';
  if (input.click) plotCourseFromClick(input.click.x, input.click.y, true);
}

function updateAtlas(dt) {
  if (input.consumePress('Tab') || input.consumePress('Escape')) {
    state.mode = state.dockedStation ? 'station' : state.surface ? 'surface' : 'space';
  }
  if (input.consumePress('KeyM')) state.mode = 'chart';
}

function updateCamera(dt) {
  const ship = state.ship;
  const targetX = ship.x + ship.vx * 0.32;
  const targetY = ship.y + ship.vy * 0.32;
  const blend = clampValue(dt * 3.2, 0, 1);
  state.camera.x += (targetX - state.camera.x) * blend;
  state.camera.y += (targetY - state.camera.y) * blend;
  state.camera.zoom = 0.66;
}

function tryLandOrDock() {
  const ship = state.ship;
  const station = nearestStation(state);
  if (station.body && station.surfaceDist < SHIP_TUNING.dockRange) {
    dockAtStation(state, station.body);
    return;
  }
  const land = nearestLandable(state);
  if (land.body && land.surfaceDist < SHIP_TUNING.landRange) {
    const speed = Math.sqrt(ship.vx * ship.vx + ship.vy * ship.vy);
    if (speed > SHIP_TUNING.landMaxSpeed) {
      pushLog(state, 'Too fast to land on ' + land.body.name + ' — brake below ' + SHIP_TUNING.landMaxSpeed, 'warn');
      return;
    }
    if (!land.body.known) land.body.known = true;
    landOnWorld(state, land.body);
    return;
  }
  pushLog(state, 'Nothing in range to land on or dock with', 'info');
}

function plotCourseFromClick(sx, sy, fromChart) {
  let worldPoint;
  if (fromChart) {
    const t = chartTransform(state);
    worldPoint = { x: t.toWorldX(sx), y: t.toWorldY(sy) };
  } else {
    if (sx > VIEW_W - 292 && sy > 94 && sy < 516) return;
    if (sx < 286 && sy > VIEW_H - 320) return;
    worldPoint = screenToWorld(state, sx, sy);
  }
  let best = null;
  let bestDist = Infinity;
  for (const body of allBodies(state.sector)) {
    const pos = bodyPositionAt(state.sector, body, state.time);
    const d = distanceBetween(worldPoint.x, worldPoint.y, pos.x, pos.y);
    const threshold = fromChart ? 180 : Math.max(90, body.r + 70);
    if (d < threshold && d < bestDist) {
      bestDist = d;
      best = body;
    }
  }
  if (!best) return;
  state.route = estimateRoute(state, best);
  state.autopilot = false;
  pushLog(state, 'Course plotted: ' + state.route.targetName + ' · ' + state.route.distance + 'u · fuel ≈ ' + state.route.cost + (state.route.slingshot ? ' (slingshot −38%)' : '') + (state.route.ok ? '' : ' — NOT ENOUGH FUEL'), state.route.ok ? 'intel' : 'warn');
  if (state.audio) state.audio.playBlip();
}

function handleStationClick(sx, sy) {
  for (const rect of state.uiRects) {
    if (sx >= rect.x && sx <= rect.x + rect.w && sy >= rect.y && sy <= rect.y + rect.h) {
      if (rect.id === 'refuel') buyFuel(state, state.ship.maxFuel);
      else if (rect.id === 'repair') buyRepair(state, state.ship.maxHull);
      else if (rect.id === 'sell') sellAllSamples(state);
      else if (rect.id === 'undock') undock(state);
      else if (rect.id.startsWith('upgrade:')) buyUpgrade(state, rect.id.slice('upgrade:'.length));
      return;
    }
  }
}

function refreshRouteTarget() {
  if (!state.route) return;
  const body = findBody(state.sector, state.route.targetId);
  if (!body) {
    state.route = null;
    return;
  }
  const fresh = estimateRoute(state, body);
  state.route.tx = fresh.tx;
  state.route.ty = fresh.ty;
  state.route.distance = fresh.distance;
  state.route.cost = fresh.cost;
  state.route.slingshot = fresh.slingshot;
  state.route.ok = fresh.ok;
  if (fresh.distance < 70 && state.mode === 'space') {
    pushLog(state, 'Arrived: ' + body.name, 'discovery');
    state.route = null;
    state.autopilot = false;
  }
}

function renderFrame() {
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  if (state.mode === 'surface' && state.surface) {
    drawSurfaceView(ctx, state);
    drawSurfaceHud(ctx, state);
  } else if (state.mode === 'chart') {
    drawChartView(ctx, state);
    drawSharedOverlays();
  } else if (state.mode === 'atlas') {
    drawAtlasView(ctx, state);
    drawSharedOverlays();
  } else {
    drawSpaceView(ctx, state);
    drawHud(ctx, state);
  }
  if (statusEl) {
    statusEl.textContent = 'Atlas ' + state.atlas.count + ' of ' + state.atlas.total + '. Fuel ' + Math.round(state.ship.fuel) + '. Hull ' + Math.round(state.ship.hull) + '.';
  }
}

function drawSharedOverlays() {
  if (state.help) drawHelpOverlay(ctx, state);
  if (state.paused && !state.over) drawPauseOverlay(ctx);
  if (state.over) drawEndScreen(ctx, state);
}

window.addEventListener('error', (event) => {
  if (statusEl) statusEl.textContent = 'Error: ' + event.message;
  console.error(event.message);
});

bootGame();
