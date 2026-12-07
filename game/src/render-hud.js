// Heads-up display: resource bars, discovery log, contract card, minimap,
// target card, station shop, help, pause and end screens.

import { VIEW_W, VIEW_H, PALETTE, FONT, formatMissionClock, starPhaseAt, MISSION_SECONDS, clampValue, radiationRadiusAt } from './config-palette.js';
import { activeBanner, contractProgress } from './contracts-events.js';
import { scoreAndGrade } from './atlas-log.js';
import { UPGRADE_CATALOG, stationPriceLines } from './station-economy.js';
import { cargoCount, nearestLandable, nearestStation, nearestSite } from './ship-physics.js';
import { scannerRange } from './scanner-system.js';
import { surfaceStatus } from './surface-rover.js';
import { CONTROL_HELP_LINES } from './input-controls.js';
import { bodyPositionAt } from './world-generator.js';

export function drawHud(ctx, state) {
  drawTopBar(ctx, state);
  drawEventBanner(ctx, state);
  drawDiscoveryLog(ctx, state);
  drawContractCard(ctx, state);
  drawMinimap(ctx, state);
  drawTargetCard(ctx, state);
  drawBottomBar(ctx, state);
  if (state.mode === 'station') drawStationPanel(ctx, state);
  if (state.help) drawHelpOverlay(ctx, state);
  if (state.paused && !state.over) drawPauseOverlay(ctx);
  if (state.over) drawEndScreen(ctx, state);
}

export function drawSurfaceHud(ctx, state) {
  const status = surfaceStatus(state);
  drawPanel(ctx, 0, 0, VIEW_W, 56);
  ctx.font = FONT.head;
  ctx.fillStyle = PALETTE.ink;
  ctx.textAlign = 'left';
  ctx.fillText('PETREL ROVER — ' + (status ? status.worldName.toUpperCase() : ''), 16, 24);
  ctx.font = FONT.small;
  ctx.fillStyle = PALETTE.inkDim;
  ctx.fillText('Gather samples, mind the storm, be back before the O2 dies', 16, 43);
  if (status) {
    const o2Frac = status.o2 / status.o2Max;
    drawBar(ctx, 430, 12, 300, 15, o2Frac, o2Frac < 0.25 ? PALETTE.danger : PALETTE.glass, 'O2', Math.ceil(status.o2) + 's');
    drawBar(ctx, 430, 32, 300, 13, state.ship.hull / state.ship.maxHull, PALETTE.good, 'HULL', Math.round(state.ship.hull));
    ctx.font = FONT.mono;
    ctx.fillStyle = PALETTE.ink;
    ctx.textAlign = 'left';
    ctx.fillText('LANDER ' + status.distToLander + 'm', 760, 26);
    ctx.fillText('SAMPLES ' + status.staged + ' aboard', 760, 47);
    ctx.fillStyle = status.stormDist < 500 ? PALETTE.warn : PALETTE.inkDim;
    ctx.fillText('STORM ' + status.stormDist + 'm', 1010, 26);
    ctx.fillStyle = PALETTE.emberSoft;
    ctx.fillText(formatMissionClock(state.time), 1010, 47);
  }
  drawDiscoveryLog(ctx, state);
  if (status && status.message) {
    ctx.font = FONT.head;
    const w = ctx.measureText(status.message).width + 28;
    drawPanel(ctx, VIEW_W / 2 - w / 2, VIEW_H - 104, w, 34);
    ctx.fillStyle = PALETTE.glass;
    ctx.textAlign = 'center';
    ctx.fillText(status.message, VIEW_W / 2, VIEW_H - 82);
  }
  drawPanel(ctx, 0, VIEW_H - 44, VIEW_W, 44);
  ctx.font = FONT.body;
  ctx.fillStyle = PALETTE.inkDim;
  ctx.textAlign = 'left';
  ctx.fillText('A/D drive · W hop · Space brake · L lift off at lander · P pause · 0 mute', 16, VIEW_H - 17);
  ctx.textAlign = 'right';
  ctx.fillStyle = PALETTE.ink;
  ctx.fillText('Cargo ' + (cargoCount(state.ship) + (status ? status.staged : 0)) + '/' + state.ship.cargoMax, VIEW_W - 16, VIEW_H - 17);
  if (state.help) drawHelpOverlay(ctx, state);
  if (state.paused && !state.over) drawPauseOverlay(ctx);
  if (state.over) drawEndScreen(ctx, state);
}

function drawTopBar(ctx, state) {
  const ship = state.ship;
  drawPanel(ctx, 0, 0, VIEW_W, 56);
  ctx.font = FONT.head;
  ctx.fillStyle = PALETTE.ink;
  ctx.textAlign = 'left';
  ctx.fillText('PETREL · SURVEY SKIFF', 16, 23);
  const phase = starPhaseAt(state.time);
  ctx.font = FONT.small;
  ctx.fillStyle = phase.id === 'bright' ? PALETTE.good : phase.id === 'dimming' ? PALETTE.warn : phase.id === 'dusk' ? PALETTE.emberSoft : PALETTE.danger;
  ctx.fillText('EMBRIS: ' + phase.label + ' · eclipse in ' + formatMissionClock(Math.max(0, MISSION_SECONDS - state.time)).slice(2), 16, 42);
  drawBar(ctx, 250, 12, 150, 14, ship.fuel / ship.maxFuel, ship.fuel < 22 ? PALETTE.danger : PALETTE.emberSoft, 'FUEL', Math.round(ship.fuel) + '/' + ship.maxFuel);
  drawBar(ctx, 250, 33, 150, 11, ship.hull / ship.maxHull, ship.hull < 30 ? PALETTE.danger : PALETTE.good, 'HULL', Math.round(ship.hull));
  drawBar(ctx, 424, 12, 120, 14, ship.energy / ship.maxEnergy, PALETTE.glass, 'SCAN E', Math.round(ship.energy));
  drawBar(ctx, 424, 33, 120, 11, state.atlas.count / state.atlas.total, PALETTE.violet, 'ATLAS', state.atlas.count + '/' + state.atlas.total);
  ctx.font = FONT.mono;
  ctx.fillStyle = PALETTE.ink;
  ctx.textAlign = 'left';
  ctx.fillText('DATA ' + Math.round(state.data), 566, 24);
  ctx.fillText('CR ' + Math.round(ship.credits), 566, 46);
  ctx.fillText('SAMPLES ' + cargoCount(ship) + '/' + ship.cargoMax, 700, 24);
  const speed = Math.round(Math.sqrt(ship.vx * ship.vx + ship.vy * ship.vy));
  ctx.fillText('SPD ' + speed, 700, 46);
  ctx.textAlign = 'right';
  ctx.font = FONT.mono;
  ctx.fillStyle = PALETTE.emberSoft;
  ctx.fillText(formatMissionClock(state.time), VIEW_W - 16, 24);
  ctx.font = FONT.small;
  ctx.fillStyle = state.audio && state.audio.isMuted() ? PALETTE.danger : PALETTE.inkDim;
  ctx.fillText(state.audio && state.audio.isMuted() ? 'SOUND OFF (0)' : 'SOUND ON (0)', VIEW_W - 16, 44);
}

export function drawBar(ctx, x, y, w, h, frac, color, label, valueText) {
  const clamped = clampValue(frac, 0, 1);
  ctx.fillStyle = 'rgba(5, 7, 26, 0.85)';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = color;
  ctx.fillRect(x + 1, y + 1, (w - 2) * clamped, h - 2);
  ctx.strokeStyle = 'rgba(167, 180, 232, 0.55)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x, y, w, h);
  ctx.font = FONT.tiny;
  ctx.fillStyle = PALETTE.ink;
  ctx.textAlign = 'left';
  ctx.fillText(label, x + 4, y + h - 2.5);
  ctx.textAlign = 'right';
  ctx.fillText(String(valueText), x + w - 4, y + h - 2.5);
}

export function drawPanel(ctx, x, y, w, h) {
  ctx.fillStyle = PALETTE.panel;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 1.4;
  ctx.strokeRect(x, y, w, h);
  ctx.strokeStyle = 'rgba(126, 232, 250, 0.25)';
  ctx.strokeRect(x + 3, y + 3, w - 6, h - 6);
}

function drawEventBanner(ctx, state) {
  const banner = activeBanner(state);
  if (!banner) return;
  ctx.font = FONT.head;
  const w = Math.min(760, ctx.measureText(banner.text).width + 36);
  const x = VIEW_W / 2 - w / 2;
  const colors = { good: PALETTE.good, warn: PALETTE.warn, danger: PALETTE.danger };
  ctx.fillStyle = 'rgba(5, 7, 26, 0.92)';
  ctx.fillRect(x, 62, w, 30);
  ctx.strokeStyle = colors[banner.kind] || PALETTE.warn;
  ctx.lineWidth = 1.8;
  ctx.strokeRect(x, 62, w, 30);
  ctx.fillStyle = colors[banner.kind] || PALETTE.warn;
  ctx.textAlign = 'center';
  ctx.fillText(banner.text, VIEW_W / 2, 82);
}

function drawDiscoveryLog(ctx, state) {
  const x = VIEW_W - 286;
  const y = 100;
  const w = 272;
  const h = 302;
  drawPanel(ctx, x, y, w, h);
  ctx.font = FONT.head;
  ctx.fillStyle = PALETTE.glass;
  ctx.textAlign = 'left';
  ctx.fillText('DISCOVERY LOG', x + 12, y + 22);
  ctx.font = FONT.small;
  ctx.fillStyle = PALETTE.inkDim;
  ctx.textAlign = 'right';
  ctx.fillText('ATLAS ' + state.atlas.count + '/' + state.atlas.total, x + w - 12, y + 22);
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.beginPath();
  ctx.moveTo(x + 10, y + 30);
  ctx.lineTo(x + w - 10, y + 30);
  ctx.stroke();
  let lineY = y + 50;
  const entries = state.log.slice(0, 7);
  for (const entry of entries) {
    const color = entry.kind === 'discovery' ? PALETTE.good : entry.kind === 'warn' ? PALETTE.warn : entry.kind === 'intel' ? PALETTE.violet : PALETTE.inkDim;
    ctx.fillStyle = color;
    ctx.fillRect(x + 12, lineY - 8, 5, 5);
    ctx.font = FONT.monoSmall;
    ctx.fillStyle = PALETTE.inkFaint;
    ctx.textAlign = 'left';
    ctx.fillText(entry.stamp, x + 22, lineY);
    ctx.font = FONT.small;
    ctx.fillStyle = PALETTE.ink;
    const lines = wrapText(ctx, entry.text, w - 34);
    for (let i = 0; i < Math.min(2, lines.length); i++) {
      ctx.fillText(lines[i], x + 22, lineY + 14 + i * 13);
    }
    lineY += 14 + Math.min(2, lines.length) * 13 + 7;
    if (lineY > y + h - 16) break;
  }
}

function drawContractCard(ctx, state) {
  const x = VIEW_W - 286;
  const y = 410;
  const w = 272;
  const h = 100;
  drawPanel(ctx, x, y, w, h);
  ctx.font = FONT.head;
  ctx.fillStyle = PALETTE.emberSoft;
  ctx.textAlign = 'left';
  ctx.fillText('SURVEY CONTRACT', x + 12, y + 22);
  const progress = contractProgress(state);
  if (!progress) {
    ctx.font = FONT.body;
    ctx.fillStyle = PALETTE.good;
    ctx.fillText('All contracts fulfilled.', x + 12, y + 48);
    ctx.fillStyle = PALETTE.inkDim;
    ctx.fillText('Light the Far Beacon to finish.', x + 12, y + 68);
    return;
  }
  ctx.font = FONT.body;
  ctx.fillStyle = PALETTE.ink;
  ctx.fillText(progress.def.title, x + 12, y + 44);
  ctx.font = FONT.small;
  ctx.fillStyle = PALETTE.inkDim;
  const lines = wrapText(ctx, progress.def.text, w - 24);
  ctx.fillText(lines[0] || '', x + 12, y + 60);
  drawBar(ctx, x + 12, y + 68, w - 110, 13, progress.value / progress.target, PALETTE.emberSoft, 'PROGRESS', progress.value + '/' + progress.target);
  ctx.font = FONT.monoSmall;
  ctx.fillStyle = PALETTE.good;
  ctx.textAlign = 'right';
  ctx.fillText('+' + progress.def.reward + ' CR', x + w - 12, y + 79);
}

function drawMinimap(ctx, state) {
  const x = 14;
  const y = VIEW_H - 214;
  const w = 264;
  const h = 158;
  drawPanel(ctx, x, y, w, h);
  ctx.font = FONT.small;
  ctx.fillStyle = PALETTE.glass;
  ctx.textAlign = 'left';
  ctx.fillText('SECTOR MAP', x + 10, y + 17);
  ctx.fillStyle = PALETTE.inkFaint;
  ctx.textAlign = 'right';
  ctx.fillText('M — full chart', x + w - 10, y + 17);
  const mapX = x + 10;
  const mapY = y + 24;
  const mapW = w - 20;
  const mapH = h - 34;
  const sx = (wx) => mapX + (wx / state.sector.width) * mapW;
  const sy = (wy) => mapY + (wy / state.sector.height) * mapH;
  ctx.fillStyle = 'rgba(5, 7, 26, 0.7)';
  ctx.fillRect(mapX, mapY, mapW, mapH);
  const star = state.sector.star;
  ctx.strokeStyle = 'rgba(255, 93, 115, 0.6)';
  ctx.setLineDash([3, 3]);
  ctx.beginPath();
  ctx.arc(sx(star.x), sy(star.y), (radiationRadiusAt(state.time) / state.sector.width) * mapW, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = PALETTE.ember;
  ctx.beginPath();
  ctx.arc(sx(star.x), sy(star.y), 4.5, 0, Math.PI * 2);
  ctx.fill();
  for (const storm of state.sector.storms) {
    ctx.fillStyle = 'rgba(255, 93, 115, 0.7)';
    ctx.beginPath();
    ctx.arc(sx(storm.x), sy(storm.y), 4, 0, Math.PI * 2);
    ctx.fill();
  }
  const drawDot = (body, px, py) => {
    ctx.fillStyle = body.known ? (body.color || PALETTE.ink) : 'rgba(167, 180, 232, 0.45)';
    ctx.beginPath();
    ctx.arc(px, py, body.kind === 'world' ? 4 : 3, 0, Math.PI * 2);
    ctx.fill();
    if (body.known && body.kind === 'world') {
      ctx.font = '600 8px "Segoe UI", system-ui, sans-serif';
      ctx.fillStyle = PALETTE.inkDim;
      ctx.textAlign = 'center';
      ctx.fillText(body.name, px, py - 6);
    }
  };
  for (const world of state.sector.worlds) drawDot(world, sx(world.x), sy(world.y));
  for (const moon of state.sector.moons) {
    const pos = bodyPositionAt(state.sector, moon, state.time);
    drawDot(moon, sx(pos.x), sy(pos.y));
  }
  for (const station of state.sector.stations) drawDot(station, sx(station.x), sy(station.y));
  for (const site of state.sector.sites) drawDot(site, sx(site.x), sy(site.y));
  if (state.route) {
    ctx.strokeStyle = PALETTE.glass;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.moveTo(sx(state.ship.x), sy(state.ship.y));
    ctx.lineTo(sx(state.route.tx), sy(state.route.ty));
    ctx.stroke();
    ctx.setLineDash([]);
  }
  if (state.events.distress) {
    ctx.fillStyle = PALETTE.warn;
    ctx.font = '700 10px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('SOS', sx(state.events.distress.x), sy(state.events.distress.y) + 3);
  }
  const shipX = sx(state.ship.x);
  const shipY = sy(state.ship.y);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(shipX, shipY, 3.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = PALETTE.glass;
  ctx.beginPath();
  ctx.arc(shipX, shipY, 6.5, 0, Math.PI * 2);
  ctx.stroke();
}

function drawTargetCard(ctx, state) {
  const x = 14;
  const y = VIEW_H - 312;
  const w = 264;
  const h = 90;
  drawPanel(ctx, x, y, w, h);
  ctx.font = FONT.head;
  ctx.fillStyle = PALETTE.glass;
  ctx.textAlign = 'left';
  ctx.fillText('COURSE PLOT', x + 12, y + 21);
  if (state.route) {
    ctx.font = FONT.body;
    ctx.fillStyle = PALETTE.ink;
    ctx.fillText('→ ' + state.route.targetName, x + 12, y + 42);
    ctx.font = FONT.monoSmall;
    ctx.fillStyle = state.route.ok ? PALETTE.good : PALETTE.danger;
    ctx.fillText(state.route.distance + 'u · fuel ≈ ' + state.route.cost + (state.route.slingshot ? ' · slingshot −38%' : ''), x + 12, y + 60);
    ctx.font = FONT.small;
    ctx.fillStyle = PALETTE.inkDim;
    ctx.fillText(state.autopilot ? 'Autopilot engaged — WASD to take over' : state.route.ok ? 'Enter — engage autopilot' : 'Not enough fuel — refuel or slingshot', x + 12, y + 78);
  } else {
    ctx.font = FONT.body;
    ctx.fillStyle = PALETTE.inkDim;
    ctx.fillText('Click a world to plot a course.', x + 12, y + 44);
    ctx.font = FONT.small;
    ctx.fillText('Routes past Embris save 38% fuel.', x + 12, y + 62);
    ctx.fillText('Scan range ' + scannerRange(state) + 'u · E to scan', x + 12, y + 78);
  }
}

function drawBottomBar(ctx, state) {
  drawPanel(ctx, 0, VIEW_H - 44, VIEW_W, 44);
  ctx.font = FONT.head;
  ctx.textAlign = 'left';
  const prompt = contextPrompt(state);
  ctx.fillStyle = prompt.color;
  ctx.fillText(prompt.text, 16, VIEW_H - 17);
  ctx.font = FONT.body;
  ctx.fillStyle = PALETTE.inkDim;
  ctx.textAlign = 'center';
  ctx.fillText('W thrust · A/D turn · Shift boost · Space brake · E scan · L land/dock · M chart · Tab atlas · P pause', VIEW_W / 2 + 60, VIEW_H - 17);
  ctx.textAlign = 'right';
  ctx.fillStyle = PALETTE.ink;
  const range = Math.round(state.ship.fuel / 0.021);
  ctx.fillText('RANGE ≈' + range + 'u', VIEW_W - 16, VIEW_H - 17);
}

export function contextPrompt(state) {
  if (state.mode === 'station') return { text: 'L — UNDOCK', color: PALETTE.glass };
  if (state.mode !== 'space') return { text: '', color: PALETTE.ink };
  const ship = state.ship;
  const speed = Math.sqrt(ship.vx * ship.vx + ship.vy * ship.vy);
  const station = nearestStation(state);
  if (station.body && station.surfaceDist < 110) return { text: 'L — DOCK AT ' + station.body.name.toUpperCase(), color: PALETTE.good };
  const land = nearestLandable(state);
  if (land.body && land.surfaceDist < 120) {
    if (speed > 130) return { text: 'TOO FAST TO LAND — Space to brake (' + Math.round(speed) + ')', color: PALETTE.warn };
    return { text: 'L — LAND ON ' + land.body.name.toUpperCase(), color: PALETTE.good };
  }
  const site = nearestSite(state);
  if (site.body && site.dist < site.body.r + 160 && site.body.known) {
    return { text: 'SURVEYING ' + site.body.name.toUpperCase() + ' — close in', color: PALETTE.violet };
  }
  if (ship.fuel < 18) return { text: 'LOW FUEL — plot a course to a station', color: PALETTE.danger };
  if (state.currentNebula) return { text: state.currentNebula.toUpperCase() + ' CURRENT PUSHING HULL', color: PALETTE.inkDim };
  return { text: 'E — SCAN · CLICK WORLD — PLOT COURSE', color: PALETTE.inkDim };
}

function drawStationPanel(ctx, state) {
  const station = state.dockedStation;
  if (!station) return;
  ctx.fillStyle = 'rgba(3, 5, 18, 0.66)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const w = 780;
  const h = 560;
  const x = VIEW_W / 2 - w / 2;
  const y = VIEW_H / 2 - h / 2;
  drawPanel(ctx, x, y, w, h);
  ctx.font = FONT.title;
  ctx.fillStyle = station.color;
  ctx.textAlign = 'left';
  ctx.fillText(station.name.toUpperCase(), x + 24, y + 40);
  ctx.font = FONT.body;
  ctx.fillStyle = PALETTE.inkDim;
  ctx.fillText(station.desc, x + 24, y + 62);
  const prices = stationPriceLines(state);
  ctx.font = FONT.mono;
  ctx.fillStyle = PALETTE.ink;
  ctx.textAlign = 'right';
  ctx.fillText('PURSE ' + Math.round(state.ship.credits) + ' CR', x + w - 24, y + 40);
  state.uiRects = [];
  let rowY = y + 92;
  rowY = stationButton(ctx, state, 'refuel', x + 24, rowY, w - 48, 'Refuel to full (' + prices.fuelRoom + ' fuel)', prices.fuelCost + ' CR', prices.fuelRoom > 0 && state.ship.credits >= prices.fuelCost);
  rowY = stationButton(ctx, state, 'repair', x + 24, rowY, w - 48, 'Repair hull to full (' + prices.hullRoom + ' hull)', prices.repairCost + ' CR', prices.hullRoom > 0 && state.ship.credits >= prices.repairCost);
  rowY = stationButton(ctx, state, 'sell', x + 24, rowY, w - 48, 'Sell all samples (' + prices.cargo + ' in hold)', '+' + prices.saleValue + ' CR', prices.saleValue > 0);
  ctx.font = FONT.head;
  ctx.fillStyle = PALETTE.emberSoft;
  ctx.textAlign = 'left';
  ctx.fillText('SHIP UPGRADES', x + 24, rowY + 8);
  rowY += 18;
  for (const item of UPGRADE_CATALOG) {
    const owned = state.ship.upgrades[item.id];
    rowY = stationButton(ctx, state, 'upgrade:' + item.id, x + 24, rowY, w - 48, item.name + ' — ' + item.blurb, owned ? 'FITTED' : item.price + ' CR', !owned && state.ship.credits >= item.price);
  }
  stationButton(ctx, state, 'undock', x + w / 2 - 110, y + h - 56, 220, 'Undock (L)', '', true);
}

function stationButton(ctx, state, id, x, y, w, label, priceText, enabled) {
  const h = 38;
  const hover = state.input && state.input.mouseX >= x && state.input.mouseX <= x + w && state.input.mouseY >= y && state.input.mouseY <= y + h;
  ctx.fillStyle = hover && enabled ? 'rgba(56, 182, 232, 0.22)' : 'rgba(5, 7, 26, 0.75)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = enabled ? PALETTE.panelEdge : 'rgba(111, 127, 184, 0.4)';
  ctx.lineWidth = 1.4;
  ctx.strokeRect(x, y, w, h);
  ctx.font = FONT.body;
  ctx.fillStyle = enabled ? PALETTE.ink : PALETTE.inkFaint;
  ctx.textAlign = 'left';
  ctx.fillText(label, x + 12, y + 24);
  ctx.font = FONT.mono;
  ctx.fillStyle = enabled ? PALETTE.good : PALETTE.inkFaint;
  ctx.textAlign = 'right';
  ctx.fillText(priceText, x + w - 12, y + 24);
  if (enabled) state.uiRects.push({ id, x, y, w, h });
  return y + h + 8;
}

export function drawHelpOverlay(ctx, state) {
  ctx.fillStyle = 'rgba(3, 5, 18, 0.78)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const w = 860;
  const h = 600;
  const x = VIEW_W / 2 - w / 2;
  const y = VIEW_H / 2 - h / 2;
  drawPanel(ctx, x, y, w, h);
  ctx.font = FONT.title;
  ctx.fillStyle = PALETTE.ink;
  ctx.textAlign = 'left';
  ctx.fillText('THE CARTOGRAPHER\u2019S WAKE', x + 28, y + 44);
  ctx.font = FONT.body;
  ctx.fillStyle = PALETTE.inkDim;
  const briefing = [
    'You are the cartographer of the survey skiff Petrel, charting the Ember Archipelago',
    'before its star Embris goes dark. Scan worlds, land your rover, gather samples,',
    'sell them for upgrades, answer distress calls, and light the Far Beacon — or',
    'complete all 30 atlas findings — before the eclipse. Fuel and time make every',
    'route a decision: slingshot past Embris to save fuel, but the radiation front',
    'creeps outward as the light fails.',
  ];
  briefing.forEach((line, i) => ctx.fillText(line, x + 28, y + 74 + i * 19));
  ctx.font = FONT.head;
  ctx.fillStyle = PALETTE.glass;
  ctx.fillText('CONTROLS', x + 28, y + 212);
  ctx.font = FONT.body;
  CONTROL_HELP_LINES.forEach((pair, i) => {
    const col = i < 7 ? 0 : 1;
    const row = i % 7;
    const cx = x + 28 + col * 420;
    const cy = y + 240 + row * 26;
    ctx.fillStyle = PALETTE.emberSoft;
    ctx.fillText(pair[0], cx, cy);
    ctx.fillStyle = PALETTE.ink;
    ctx.fillText(pair[1], cx + 130, cy);
  });
  ctx.font = FONT.head;
  ctx.fillStyle = PALETTE.emberSoft;
  ctx.fillText('WIN: light the Far Beacon or complete the atlas · LOSE: hull gone, stranded, or eclipse', x + 28, y + h - 34);
  ctx.font = FONT.small;
  ctx.fillStyle = PALETTE.inkDim;
  ctx.fillText('H — close help', x + 28, y + h - 14);
}

export function drawPauseOverlay(ctx) {
  ctx.fillStyle = 'rgba(3, 5, 18, 0.55)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  drawPanel(ctx, VIEW_W / 2 - 170, VIEW_H / 2 - 52, 340, 104);
  ctx.font = FONT.title;
  ctx.fillStyle = PALETTE.ink;
  ctx.textAlign = 'center';
  ctx.fillText('PAUSED', VIEW_W / 2, VIEW_H / 2 - 6);
  ctx.font = FONT.body;
  ctx.fillStyle = PALETTE.inkDim;
  ctx.fillText('P — resume · R — restart mission', VIEW_W / 2, VIEW_H / 2 + 24);
}

export function drawEndScreen(ctx, state) {
  ctx.fillStyle = 'rgba(3, 5, 18, 0.72)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const w = 820;
  const h = 520;
  const x = VIEW_W / 2 - w / 2;
  const y = VIEW_H / 2 - h / 2;
  drawPanel(ctx, x, y, w, h);
  const result = scoreAndGrade(state);
  ctx.font = '700 44px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = state.over.won ? PALETTE.good : PALETTE.danger;
  ctx.textAlign = 'center';
  ctx.fillText(state.over.won ? 'ARCHIPELAGO CHARTED' : 'THE WAKE ENDS', VIEW_W / 2, y + 66);
  ctx.font = FONT.body;
  ctx.fillStyle = PALETTE.ink;
  const lines = wrapText(ctx, state.over.reason, w - 120);
  lines.forEach((line, i) => ctx.fillText(line, VIEW_W / 2, y + 100 + i * 20));
  ctx.font = '700 120px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = PALETTE.emberSoft;
  ctx.fillText(result.grade, x + 150, y + 300);
  ctx.font = FONT.small;
  ctx.fillStyle = PALETTE.inkDim;
  ctx.fillText('SURVEY GRADE', x + 150, y + 328);
  ctx.font = FONT.mono;
  ctx.fillStyle = PALETTE.ink;
  ctx.textAlign = 'left';
  const rows = [
    ['FINAL SCORE', result.score],
    ['Atlas findings', state.atlas.count + '/' + state.atlas.total + '  (+' + result.atlasPoints + ')'],
    ['Contracts fulfilled', state.contracts.done + '/6  (+' + result.contractPoints + ')'],
    ['Data gathered', Math.round(state.data) + '  (+' + result.dataPoints + ')'],
    ['Credits held', Math.round(state.ship.credits) + '  (+' + result.creditPoints + ')'],
    ['Time bonus', '+' + result.timeBonus],
    ['Samples collected', state.stats.samplesCollected],
    ['Landings · scans', state.stats.landings + ' · ' + state.stats.scansFired],
    ['Mission time', formatMissionClock(state.time)],
  ];
  rows.forEach((row, i) => {
    const ry = y + 170 + i * 30;
    ctx.fillStyle = PALETTE.inkDim;
    ctx.fillText(row[0], x + 300, ry);
    ctx.fillStyle = PALETTE.ink;
    ctx.textAlign = 'right';
    ctx.fillText(String(row[1]), x + w - 48, ry);
    ctx.textAlign = 'left';
  });
  ctx.font = FONT.head;
  ctx.fillStyle = PALETTE.glass;
  ctx.textAlign = 'center';
  ctx.fillText('R — fly the Wake again', VIEW_W / 2, y + h - 28);
}

export function wrapText(ctx, text, maxWidth) {
  const words = String(text).split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const test = line ? line + ' ' + word : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}
