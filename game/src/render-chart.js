// Sector chart view: the whole archipelago on one sheet — fuel-range ring,
// plotted course with cost, contract target and legend.

import { VIEW_W, VIEW_H, PALETTE, FONT, formatMissionClock, starPhaseAt, radiationRadiusAt } from './config-palette.js';
import { bodyPositionAt, SAMPLE_KINDS } from './world-generator.js';
import { drawPanel, drawBar } from './render-hud.js';
import { contractProgress } from './contracts-events.js';
import { hexToRgba } from './render-planets.js';

const CHART = { x: 24, y: 74, w: 900, h: 640 };

export function chartTransform(state) {
  const scale = Math.min(CHART.w / state.sector.width, CHART.h / state.sector.height);
  const ox = CHART.x + (CHART.w - state.sector.width * scale) / 2;
  const oy = CHART.y + (CHART.h - state.sector.height * scale) / 2;
  return {
    scale,
    toX: (wx) => ox + wx * scale,
    toY: (wy) => oy + wy * scale,
    toWorldX: (sx) => (sx - ox) / scale,
    toWorldY: (sy) => (sy - oy) / scale,
  };
}

export function drawChartView(ctx, state) {
  ctx.fillStyle = '#070b24';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  drawChartHeader(ctx, state);
  drawPanel(ctx, CHART.x, CHART.y, CHART.w, CHART.h);
  const t = chartTransform(state);
  ctx.save();
  ctx.beginPath();
  ctx.rect(CHART.x + 2, CHART.y + 2, CHART.w - 4, CHART.h - 4);
  ctx.clip();
  drawChartGrid(ctx, state, t);
  drawChartNebulae(ctx, state, t);
  drawChartRadiation(ctx, state, t);
  drawChartFuelRange(ctx, state, t);
  drawChartRoute(ctx, state, t);
  drawChartBodies(ctx, state, t);
  drawChartShip(ctx, state, t);
  ctx.restore();
  drawChartSidePanel(ctx, state);
  drawChartFooter(ctx, state);
}

function drawChartHeader(ctx, state) {
  drawPanel(ctx, 0, 0, VIEW_W, 56);
  ctx.font = FONT.title;
  ctx.fillStyle = PALETTE.ink;
  ctx.textAlign = 'left';
  ctx.fillText('SECTOR CHART — EMBER ARCHIPELAGO', 16, 36);
  ctx.font = FONT.mono;
  ctx.fillStyle = PALETTE.emberSoft;
  ctx.textAlign = 'right';
  ctx.fillText(formatMissionClock(state.time) + ' · ' + starPhaseAt(state.time).label, VIEW_W - 16, 24);
  ctx.font = FONT.small;
  ctx.fillStyle = PALETTE.inkDim;
  ctx.fillText('Click a body to plot a course · M or Esc to return', VIEW_W - 16, 44);
}

function drawChartGrid(ctx, state, t) {
  ctx.strokeStyle = 'rgba(51, 80, 158, 0.22)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let wx = 0; wx <= state.sector.width; wx += 400) {
    ctx.moveTo(t.toX(wx), t.toY(0));
    ctx.lineTo(t.toX(wx), t.toY(state.sector.height));
  }
  for (let wy = 0; wy <= state.sector.height; wy += 400) {
    ctx.moveTo(t.toX(0), t.toY(wy));
    ctx.lineTo(t.toX(state.sector.width), t.toY(wy));
  }
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 179, 71, 0.14)';
  const star = state.sector.star;
  for (const world of state.sector.worlds) {
    const d = Math.sqrt(Math.pow(world.x - star.x, 2) + Math.pow(world.y - star.y, 2));
    ctx.beginPath();
    ctx.arc(t.toX(star.x), t.toY(star.y), d * t.scale, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawChartNebulae(ctx, state, t) {
  for (const nebula of state.sector.nebulae) {
    const x = t.toX(nebula.x);
    const y = t.toY(nebula.y);
    const rx = nebula.rx * t.scale;
    const ry = nebula.ry * t.scale;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1, ry / rx);
    const grad = ctx.createRadialGradient(0, 0, 4, 0, 0, rx);
    grad.addColorStop(0, nebula.color.replace('0.10', '0.32').replace('0.08', '0.28').replace('0.09', '0.30'));
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    const labelDx = nebula.id === 'cold-current' ? rx * 0.55 : -rx * 0.55;
    chartLabel(ctx, x + labelDx, y + 4, nebula.name, 'rgba(167, 180, 232, 0.92)');
  }
}

function drawChartRadiation(ctx, state, t) {
  const star = state.sector.star;
  const x = t.toX(star.x);
  const y = t.toY(star.y);
  const r = radiationRadiusAt(state.time) * t.scale;
  ctx.fillStyle = 'rgba(255, 93, 115, 0.08)';
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 93, 115, 0.75)';
  ctx.setLineDash([7, 5]);
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = 'rgba(255, 179, 71, 0.5)';
  ctx.setLineDash([3, 5]);
  ctx.beginPath();
  ctx.arc(x, y, 620 * t.scale, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.font = FONT.small;
  ctx.fillStyle = '#ffb3c0';
  ctx.textAlign = 'center';
  ctx.fillText('RADIATION FRONT', x - r * 0.82, y + r * 0.42);
  ctx.fillStyle = PALETTE.emberSoft;
  ctx.fillText('SLINGSHOT RING', x, y + 620 * t.scale + 14);
}

function drawChartFuelRange(ctx, state, t) {
  const x = t.toX(state.ship.x);
  const y = t.toY(state.ship.y);
  const rangeUnits = state.ship.fuel / 0.021;
  const r = rangeUnits * t.scale;
  ctx.fillStyle = 'rgba(126, 232, 250, 0.05)';
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(126, 232, 250, 0.65)';
  ctx.setLineDash([8, 6]);
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.font = FONT.small;
  ctx.fillStyle = PALETTE.glass;
  ctx.textAlign = 'left';
  ctx.fillText('FUEL RANGE ≈' + Math.round(rangeUnits) + 'u — dashed ring around the Petrel', CHART.x + 14, CHART.y + CHART.h - 14);
}

function drawChartRoute(ctx, state, t) {
  if (!state.route) return;
  const x0 = t.toX(state.ship.x);
  const y0 = t.toY(state.ship.y);
  const x1 = t.toX(state.route.tx);
  const y1 = t.toY(state.route.ty);
  ctx.strokeStyle = state.route.ok ? PALETTE.glass : PALETTE.danger;
  ctx.lineWidth = 2.4;
  ctx.setLineDash([9, 6]);
  ctx.lineDashOffset = -state.animTime * 24;
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  if (state.route.slingshot) {
    const star = state.sector.star;
    const sx = t.toX(star.x);
    const sy = t.toY(star.y);
    const mx = (x0 + x1) / 2;
    const my = (y0 + y1) / 2;
    ctx.quadraticCurveTo(mx + (sx - mx) * 0.45, my + (sy - my) * 0.45, x1, y1);
  } else {
    ctx.lineTo(x1, y1);
  }
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.arc(x1, y1, 12 + Math.sin(state.animTime * 3.4) * 2.5, 0, Math.PI * 2);
  ctx.stroke();
  const label = state.route.targetName + ' · ' + state.route.distance + 'u · fuel ≈ ' + state.route.cost + (state.route.slingshot ? ' · slingshot −38%' : '') + (state.route.ok ? '' : ' · INSUFFICIENT');
  ctx.font = FONT.head;
  const w = ctx.measureText(label).width + 18;
  const anchorX = 640;
  const anchorY = 640;
  const midX = x0 + (x1 - x0) * 0.55;
  const midY = y0 + (y1 - y0) * 0.55;
  ctx.strokeStyle = 'rgba(126, 232, 250, 0.45)';
  ctx.lineWidth = 1.2;
  ctx.setLineDash([3, 4]);
  ctx.beginPath();
  ctx.moveTo(anchorX, anchorY - 13);
  ctx.lineTo(midX, midY);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = 'rgba(5, 7, 26, 0.92)';
  ctx.fillRect(anchorX - w / 2, anchorY - 13, w, 26);
  ctx.strokeStyle = state.route.ok ? PALETTE.glassDeep : PALETTE.danger;
  ctx.lineWidth = 1.4;
  ctx.strokeRect(anchorX - w / 2, anchorY - 13, w, 26);
  ctx.fillStyle = state.route.ok ? PALETTE.glass : '#ffb3c0';
  ctx.textAlign = 'center';
  ctx.fillText(label, anchorX, anchorY + 4);
}

function drawChartBodies(ctx, state, t) {
  const star = state.sector.star;
  const starX = t.toX(star.x);
  const starY = t.toY(star.y);
  const starGrad = ctx.createRadialGradient(starX, starY, 2, starX, starY, 26);
  starGrad.addColorStop(0, '#fff3c4');
  starGrad.addColorStop(0.5, '#ffb347');
  starGrad.addColorStop(1, 'rgba(255, 140, 66, 0)');
  ctx.fillStyle = starGrad;
  ctx.beginPath();
  ctx.arc(starX, starY, 26, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffb347';
  ctx.beginPath();
  ctx.arc(starX, starY, 9, 0, Math.PI * 2);
  ctx.fill();
  chartLabel(ctx, starX, starY + 24, 'Embris', PALETTE.emberSoft);
  for (const storm of state.sector.storms) {
    const x = t.toX(storm.x);
    const y = t.toY(storm.y);
    ctx.fillStyle = 'rgba(255, 93, 115, 0.25)';
    ctx.beginPath();
    ctx.arc(x, y, storm.r * t.scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 140, 160, 0.7)';
    ctx.stroke();
    chartLabel(ctx, x, y - storm.r * t.scale - 4, 'storm', '#ffb3c0');
  }
  for (const world of state.sector.worlds) {
    const x = t.toX(world.x);
    const y = t.toY(world.y);
    const r = Math.max(7, world.r * t.scale * 1.6);
    if (world.known) {
      const grad = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, 1, x, y, r);
      grad.addColorStop(0, world.color);
      grad.addColorStop(1, world.color2);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
      if (world.ring) {
        ctx.strokeStyle = 'rgba(255, 226, 170, 0.8)';
        ctx.beginPath();
        ctx.ellipse(x, y, r * 1.7, r * 0.5, -0.3, 0, Math.PI * 2);
        ctx.stroke();
      }
      chartLabel(ctx, x, y + r + 13, world.name, world.color);
      ctx.font = '600 9px "Segoe UI", system-ui, sans-serif';
      ctx.fillStyle = PALETTE.inkFaint;
      ctx.textAlign = 'center';
      ctx.fillText(SAMPLE_KINDS[world.sampleKind].name, x, y + r + 24);
    } else {
      ctx.fillStyle = 'rgba(16, 23, 54, 0.95)';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(167, 180, 232, 0.6)';
      ctx.setLineDash([3, 3]);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = PALETTE.inkDim;
      ctx.font = FONT.small;
      ctx.textAlign = 'center';
      ctx.fillText('?', x, y + 4);
      chartLabel(ctx, x, y + r + 13, 'unknown', PALETTE.inkFaint);
    }
  }
  for (const moon of state.sector.moons) {
    const pos = bodyPositionAt(state.sector, moon, state.time);
    const x = t.toX(pos.x);
    const y = t.toY(pos.y);
    ctx.fillStyle = moon.known ? moon.color : 'rgba(167, 180, 232, 0.4)';
    ctx.beginPath();
    ctx.arc(x, y, 4.5, 0, Math.PI * 2);
    ctx.fill();
    if (moon.known) chartLabel(ctx, x, y - 10, moon.name, moon.color);
  }
  for (const station of state.sector.stations) {
    const x = t.toX(station.x);
    const y = t.toY(station.y);
    ctx.strokeStyle = station.known ? station.color : 'rgba(167, 180, 232, 0.5)';
    ctx.lineWidth = 1.8;
    ctx.strokeRect(x - 7, y - 7, 14, 14);
    ctx.fillStyle = station.known ? station.color : 'rgba(167, 180, 232, 0.5)';
    ctx.fillRect(x - 2, y - 2, 4, 4);
    chartLabel(ctx, x, y + 20, station.known ? station.name : '? station', station.known ? station.color : PALETTE.inkFaint);
  }
  for (const site of state.sector.sites) {
    const x = t.toX(site.x);
    const y = t.toY(site.y);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = site.known ? site.color : 'rgba(167, 180, 232, 0.45)';
    ctx.fillRect(-5, -5, 10, 10);
    ctx.restore();
    chartLabel(ctx, x, y + 19, site.known ? site.name : '? site', site.known ? site.color : PALETTE.inkFaint);
  }
  if (state.events.distress) {
    const x = t.toX(state.events.distress.x);
    const y = t.toY(state.events.distress.y);
    ctx.fillStyle = PALETTE.warn;
    ctx.font = FONT.head;
    ctx.textAlign = 'center';
    ctx.fillText('SOS', x, y + 5);
  }
}

function chartLabel(ctx, x, y, text, color) {
  ctx.font = FONT.small;
  const w = ctx.measureText(text).width + 8;
  const clampedX = Math.max(CHART.x + w / 2 + 4, Math.min(CHART.x + CHART.w - w / 2 - 4, x));
  ctx.fillStyle = 'rgba(5, 7, 26, 0.78)';
  ctx.fillRect(clampedX - w / 2, y - 10, w, 14);
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.fillText(text, clampedX, y + 1);
}

function drawChartShip(ctx, state, t) {
  const x = t.toX(state.ship.x);
  const y = t.toY(state.ship.y);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(state.ship.angle);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(10, 0);
  ctx.lineTo(-7, -5);
  ctx.lineTo(-4, 0);
  ctx.lineTo(-7, 5);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = PALETTE.glass;
  ctx.beginPath();
  ctx.arc(x, y, 13 + Math.sin(state.animTime * 3) * 2, 0, Math.PI * 2);
  ctx.stroke();
  chartLabel(ctx, x, y - 18, 'PETREL', PALETTE.glass);
}

function drawChartSidePanel(ctx, state) {
  const x = 936;
  const y = 74;
  const w = 320;
  drawPanel(ctx, x, y, w, 640);
  ctx.textAlign = 'left';
  ctx.font = FONT.head;
  ctx.fillStyle = PALETTE.glass;
  ctx.fillText('ROUTE PLANNER', x + 14, y + 26);
  let cy = y + 52;
  if (state.route) {
    ctx.textAlign = 'left';
    ctx.font = FONT.body;
    ctx.fillStyle = PALETTE.ink;
    ctx.fillText('Course: ' + state.route.targetName, x + 14, cy);
    cy += 20;
    ctx.font = FONT.monoSmall;
    ctx.fillStyle = PALETTE.inkDim;
    ctx.fillText('Distance ' + state.route.distance + 'u', x + 14, cy);
    cy += 17;
    ctx.fillStyle = state.route.ok ? PALETTE.good : PALETTE.danger;
    ctx.fillText('Fuel needed ≈ ' + state.route.cost + ' / ' + Math.round(state.ship.fuel) + ' aboard', x + 14, cy);
    cy += 17;
    ctx.fillStyle = PALETTE.inkDim;
    ctx.fillText(state.route.slingshot ? 'Slingshot past Embris: −38% fuel' : 'Direct leg — no slingshot bonus', x + 14, cy);
    cy += 17;
    ctx.fillText(state.route.ok ? 'Enter in flight view: autopilot' : 'Refuel, or bend the route past the star', x + 14, cy);
    cy += 26;
  } else {
    ctx.textAlign = 'left';
    ctx.font = FONT.body;
    ctx.fillStyle = PALETTE.inkDim;
    ctx.fillText('No course plotted.', x + 14, cy);
    cy += 20;
    ctx.font = FONT.small;
    ctx.fillText('Click any body on the chart.', x + 14, cy);
    cy += 26;
  }
  drawBar(ctx, x + 14, cy, w - 28, 14, state.ship.fuel / state.ship.maxFuel, PALETTE.emberSoft, 'FUEL', Math.round(state.ship.fuel) + '/' + state.ship.maxFuel);
  cy += 36;
  ctx.textAlign = 'left';
  ctx.font = FONT.head;
  ctx.fillStyle = PALETTE.emberSoft;
  ctx.fillText('NEXT CONTRACT TARGET', x + 14, cy);
  cy += 22;
  const progress = contractProgress(state);
  ctx.font = FONT.body;
  ctx.fillStyle = PALETTE.ink;
  if (progress) {
    ctx.fillText(progress.def.title, x + 14, cy);
    cy += 18;
    ctx.font = FONT.small;
    ctx.fillStyle = PALETTE.inkDim;
    ctx.fillText(progress.def.text + ' (' + progress.value + '/' + progress.target + ')', x + 14, cy);
    cy += 18;
    ctx.fillText('Reward +' + progress.def.reward + ' CR', x + 14, cy);
    cy += 28;
  } else {
    ctx.fillText('All contracts fulfilled.', x + 14, cy);
    cy += 28;
  }
  ctx.textAlign = 'left';
  ctx.font = FONT.head;
  ctx.fillStyle = PALETTE.glass;
  ctx.fillText('LEGEND', x + 14, cy);
  cy += 24;
  const legend = [
    [PALETTE.ember, 'Embris — dying star, gravity well'],
    [PALETTE.danger, 'Radiation front — grows each phase'],
    [PALETTE.emberSoft, 'Slingshot ring — free speed inside'],
    [PALETTE.glass, 'Fuel range — your one-tank reach'],
    ['#7dffb0', 'Station — fuel, repairs, upgrades'],
    [PALETTE.violet, 'Anomaly — data at hull risk'],
    ['#ffb347', 'Far Beacon — light it to win'],
  ];
  ctx.font = FONT.small;
  for (const [color, text] of legend) {
    ctx.fillStyle = color;
    ctx.fillRect(x + 14, cy - 8, 10, 10);
    ctx.fillStyle = PALETTE.ink;
    ctx.textAlign = 'left';
    ctx.fillText(text, x + 32, cy + 1);
    cy += 20;
  }
  cy += 10;
  ctx.textAlign = 'left';
  ctx.font = FONT.head;
  ctx.fillStyle = PALETTE.glass;
  ctx.fillText('SURVEY LEDGER', x + 14, cy);
  cy += 22;
  ctx.font = FONT.monoSmall;
  ctx.fillStyle = PALETTE.ink;
  const rows = [
    'Atlas ' + state.atlas.count + '/' + state.atlas.total,
    'Data ' + Math.round(state.data) + ' · Credits ' + Math.round(state.ship.credits),
    'Samples in hold: ' + Object.values(state.ship.samples).reduce((a, b) => a + b, 0),
    'Worlds known: ' + state.sector.worlds.filter((w2) => w2.known).length + '/8',
    'Eclipse in ' + formatMissionClock(Math.max(0, 720 - state.time)).slice(2),
  ];
  for (const row of rows) {
    ctx.textAlign = 'left';
    ctx.fillText(row, x + 14, cy);
    cy += 18;
  }
}

function drawChartFooter(ctx, state) {
  drawPanel(ctx, 0, VIEW_H - 44, VIEW_W, 44);
  ctx.font = FONT.body;
  ctx.fillStyle = PALETTE.inkDim;
  ctx.textAlign = 'left';
  ctx.fillText('Far worlds pay better samples but cost more fuel — and the radiation front is coming for the inner routes.', 16, VIEW_H - 17);
  ctx.textAlign = 'right';
  ctx.fillStyle = PALETTE.ink;
  ctx.fillText('M / Esc — back to flight', VIEW_W - 16, VIEW_H - 17);
}
