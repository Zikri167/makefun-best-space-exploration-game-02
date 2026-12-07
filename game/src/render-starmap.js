// Star-map rendering: parallax starfield, nebula currents, radiation
// front, plotted course, scan ring, thrust particles and drift trail.

import { VIEW_W, VIEW_H, PALETTE, FONT, radiationRadiusAt, starPhaseAt, clampValue } from './config-palette.js';
import { bodyPositionAt, SAMPLE_KINDS } from './world-generator.js';
import { drawStarBody, drawWorldBody, drawMoonBody, drawStationBody, drawSiteBody, drawShipBody, drawBodyLabel, hexToRgba } from './render-planets.js';
import { scannerRange } from './scanner-system.js';

export function worldToScreen(state, wx, wy) {
  const cam = state.camera;
  return {
    x: (wx - cam.x) * cam.zoom + VIEW_W / 2,
    y: (wy - cam.y) * cam.zoom + VIEW_H / 2,
  };
}

export function screenToWorld(state, sx, sy) {
  const cam = state.camera;
  return {
    x: (sx - VIEW_W / 2) / cam.zoom + cam.x,
    y: (sy - VIEW_H / 2) / cam.zoom + cam.y,
  };
}

export function drawSpaceView(ctx, state) {
  const bg = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  bg.addColorStop(0, '#0a1038');
  bg.addColorStop(0.55, PALETTE.spaceDeep);
  bg.addColorStop(1, '#05071a');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  drawStarfieldLayers(ctx, state);
  drawNebulaCurrents(ctx, state);
  drawSectorGrid(ctx, state);
  drawRadiationBoundary(ctx, state);
  drawOrbitRings(ctx, state);
  drawStorms(ctx, state);
  drawRouteLine(ctx, state);
  drawScanRing(ctx, state);
  drawAllBodies(ctx, state);
  drawScanDiscovery(ctx, state);
  drawDistressMarker(ctx, state);
  drawParticles(ctx, state);
  drawPlayerShip(ctx, state);
  drawOffscreenGuides(ctx, state);
}

function drawStarfieldLayers(ctx, state) {
  const layers = state.starfield;
  for (let li = 0; li < layers.length; li++) {
    const layer = layers[li];
    for (const star of layer.stars) {
      let x = (star.x - state.camera.x * layer.parallax) % VIEW_W;
      let y = (star.y - state.camera.y * layer.parallax) % VIEW_H;
      if (x < 0) x += VIEW_W;
      if (y < 0) y += VIEW_H;
      const twinkle = 0.55 + 0.45 * Math.sin(state.animTime * star.tw + star.ph);
      ctx.fillStyle = 'rgba(' + star.tint + ', ' + (star.a * twinkle) + ')';
      ctx.beginPath();
      ctx.arc(x, y, star.r, 0, Math.PI * 2);
      ctx.fill();
      if (star.r > 1.6) {
        ctx.strokeStyle = 'rgba(' + star.tint + ', ' + (0.3 * twinkle) + ')';
        ctx.beginPath();
        ctx.moveTo(x - star.r * 3, y);
        ctx.lineTo(x + star.r * 3, y);
        ctx.moveTo(x, y - star.r * 3);
        ctx.lineTo(x, y + star.r * 3);
        ctx.stroke();
      }
    }
  }
}

function drawNebulaCurrents(ctx, state) {
  for (const nebula of state.sector.nebulae) {
    const p = worldToScreen(state, nebula.x, nebula.y);
    const rx = nebula.rx * state.camera.zoom;
    const ry = nebula.ry * state.camera.zoom;
    if (p.x < -rx || p.x > VIEW_W + rx || p.y < -ry || p.y > VIEW_H + ry) continue;
    const grad = ctx.createRadialGradient(p.x, p.y, 10, p.x, p.y, rx);
    grad.addColorStop(0, nebula.color.replace('0.10', '0.30').replace('0.08', '0.26').replace('0.09', '0.28'));
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.scale(1, ry / rx);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.strokeStyle = 'rgba(167, 180, 232, 0.35)';
    ctx.lineWidth = 1.6;
    const ang = Math.atan2(nebula.pushY, nebula.pushX);
    for (let i = -1; i <= 1; i++) {
      const ox = p.x + Math.cos(ang + Math.PI / 2) * i * 46;
      const oy = p.y + Math.sin(ang + Math.PI / 2) * i * 46;
      ctx.beginPath();
      ctx.moveTo(ox - Math.cos(ang) * 22, oy - Math.sin(ang) * 22);
      ctx.lineTo(ox + Math.cos(ang) * 22, oy + Math.sin(ang) * 22);
      ctx.lineTo(ox + Math.cos(ang) * 12 - Math.cos(ang + Math.PI / 2) * 6, oy + Math.sin(ang) * 12 - Math.sin(ang + Math.PI / 2) * 6);
      ctx.stroke();
    }
    ctx.font = FONT.small;
    const labelText = nebula.name.toUpperCase() + ' CURRENT';
    const labelW = ctx.measureText(labelText).width + 14;
    let labelX = clampValue(p.x, 340, 940);
    let labelY = Math.max(112, p.y - ry - 8);
    if (p.x > 820) {
      labelX = p.x - rx * 0.52;
      labelY = p.y + ry * 0.55;
    }
    ctx.fillStyle = 'rgba(5, 7, 26, 0.78)';
    ctx.fillRect(labelX - labelW / 2, labelY - 11, labelW, 16);
    ctx.fillStyle = 'rgba(167, 180, 232, 0.92)';
    ctx.textAlign = 'center';
    ctx.fillText(labelText, labelX, labelY + 1);
  }
}

function drawSectorGrid(ctx, state) {
  ctx.strokeStyle = 'rgba(51, 80, 158, 0.16)';
  ctx.lineWidth = 1;
  const step = 400;
  const topLeft = screenToWorld(state, 0, 0);
  const bottomRight = screenToWorld(state, VIEW_W, VIEW_H);
  const startX = Math.floor(topLeft.x / step) * step;
  const startY = Math.floor(topLeft.y / step) * step;
  ctx.beginPath();
  for (let x = startX; x <= bottomRight.x; x += step) {
    const p = worldToScreen(state, x, 0);
    ctx.moveTo(p.x, 0);
    ctx.lineTo(p.x, VIEW_H);
  }
  for (let y = startY; y <= bottomRight.y; y += step) {
    const p = worldToScreen(state, 0, y);
    ctx.moveTo(0, p.y);
    ctx.lineTo(VIEW_W, p.y);
  }
  ctx.stroke();
}

function drawRadiationBoundary(ctx, state) {
  const star = state.sector.star;
  const p = worldToScreen(state, star.x, star.y);
  const r = radiationRadiusAt(state.time) * state.camera.zoom;
  const danger = ctx.createRadialGradient(p.x, p.y, star.r * state.camera.zoom, p.x, p.y, r);
  danger.addColorStop(0, 'rgba(255, 93, 115, 0.13)');
  danger.addColorStop(0.85, 'rgba(255, 93, 115, 0.05)');
  danger.addColorStop(1, 'rgba(255, 93, 115, 0)');
  ctx.fillStyle = danger;
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 93, 115, ' + (0.55 + 0.25 * Math.sin(state.animTime * 2.2)) + ')';
  ctx.setLineDash([9, 7]);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = 'rgba(255, 179, 71, 0.4)';
  ctx.setLineDash([3, 6]);
  ctx.beginPath();
  ctx.arc(p.x, p.y, 620 * state.camera.zoom, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  if (p.x + r > 0 && p.x - r < VIEW_W) {
    ctx.font = FONT.small;
    ctx.fillStyle = 'rgba(255, 140, 160, 0.95)';
    ctx.textAlign = 'center';
    ctx.fillText('RADIATION FRONT — ' + starPhaseAt(state.time).label, clampValue(p.x, 130, VIEW_W - 130), Math.max(70, p.y - r - 8));
  }
}

function drawOrbitRings(ctx, state) {
  ctx.strokeStyle = 'rgba(126, 232, 250, 0.13)';
  ctx.lineWidth = 1.2;
  for (const moon of state.sector.moons) {
    const parent = state.sector.worlds.find((w) => w.id === moon.parentId);
    const p = worldToScreen(state, parent.x, parent.y);
    ctx.beginPath();
    ctx.arc(p.x, p.y, moon.orbitR * state.camera.zoom, 0, Math.PI * 2);
    ctx.stroke();
  }
  const star = state.sector.star;
  const sp = worldToScreen(state, star.x, star.y);
  ctx.strokeStyle = 'rgba(255, 179, 71, 0.10)';
  for (const world of state.sector.worlds) {
    const d = Math.sqrt(Math.pow(world.x - star.x, 2) + Math.pow(world.y - star.y, 2));
    ctx.beginPath();
    ctx.arc(sp.x, sp.y, d * state.camera.zoom, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawStorms(ctx, state) {
  for (const storm of state.sector.storms) {
    const p = worldToScreen(state, storm.x, storm.y);
    const r = storm.r * state.camera.zoom;
    if (p.x < -r || p.x > VIEW_W + r || p.y < -r || p.y > VIEW_H + r) continue;
    const grad = ctx.createRadialGradient(p.x, p.y, 6, p.x, p.y, r);
    grad.addColorStop(0, 'rgba(255, 93, 115, 0.34)');
    grad.addColorStop(0.6, 'rgba(179, 136, 255, 0.18)');
    grad.addColorStop(1, 'rgba(179, 136, 255, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 140, 160, 0.65)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, r * (0.35 + i * 0.24), state.animTime * (0.8 + i * 0.3), state.animTime * (0.8 + i * 0.3) + 3.6);
      ctx.stroke();
    }
    ctx.font = FONT.small;
    ctx.fillStyle = 'rgba(255, 170, 185, 0.95)';
    ctx.textAlign = 'center';
    ctx.fillText('STAR STORM', p.x, p.y - r - 6);
  }
}

function drawRouteLine(ctx, state) {
  if (!state.route) return;
  const ship = state.ship;
  const from = worldToScreen(state, ship.x, ship.y);
  const to = worldToScreen(state, state.route.tx, state.route.ty);
  ctx.save();
  ctx.strokeStyle = state.route.ok ? PALETTE.glass : PALETTE.danger;
  ctx.lineWidth = 2.4;
  ctx.setLineDash([10, 7]);
  ctx.lineDashOffset = -state.animTime * 26;
  ctx.beginPath();
  ctx.moveTo(from.x, from.y);
  if (state.route.slingshot) {
    const star = worldToScreen(state, state.sector.star.x, state.sector.star.y);
    const mx = (from.x + to.x) / 2;
    const my = (from.y + to.y) / 2;
    const cx = mx + (star.x - mx) * 0.45;
    const cy = my + (star.y - my) * 0.45;
    ctx.quadraticCurveTo(cx, cy, to.x, to.y);
  } else {
    ctx.lineTo(to.x, to.y);
  }
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = state.route.ok ? PALETTE.glass : PALETTE.danger;
  ctx.lineWidth = 2;
  const pulse = 14 + Math.sin(state.animTime * 3.4) * 3;
  ctx.beginPath();
  ctx.arc(to.x, to.y, pulse, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(to.x - pulse - 6, to.y);
  ctx.lineTo(to.x - pulse + 4, to.y);
  ctx.moveTo(to.x + pulse - 4, to.y);
  ctx.lineTo(to.x + pulse + 6, to.y);
  ctx.moveTo(to.x, to.y - pulse - 6);
  ctx.lineTo(to.x, to.y - pulse + 4);
  ctx.moveTo(to.x, to.y + pulse - 4);
  ctx.lineTo(to.x, to.y + pulse + 6);
  ctx.stroke();
  const midX = (from.x + to.x) / 2;
  const midY = (from.y + to.y) / 2 - 14;
  const label = 'COURSE: ' + state.route.targetName + ' · ' + state.route.distance + 'u · FUEL ≈ ' + state.route.cost + (state.route.slingshot ? ' · SLINGSHOT −38%' : '') + (state.route.ok ? '' : ' · NOT ENOUGH FUEL');
  ctx.font = FONT.head;
  const w = ctx.measureText(label).width + 20;
  ctx.fillStyle = 'rgba(5, 7, 26, 0.88)';
  ctx.fillRect(midX - w / 2, midY - 14, w, 26);
  ctx.strokeStyle = state.route.ok ? PALETTE.glassDeep : PALETTE.danger;
  ctx.lineWidth = 1.4;
  ctx.strokeRect(midX - w / 2, midY - 14, w, 26);
  ctx.fillStyle = state.route.ok ? PALETTE.glass : '#ffb3c0';
  ctx.textAlign = 'center';
  ctx.fillText(label, midX, midY + 4);
  ctx.restore();
}

function drawScanRing(ctx, state) {
  const ship = state.ship;
  const p = worldToScreen(state, ship.x, ship.y);
  if (state.scan.active) {
    const r = state.scan.r * state.camera.zoom;
    const maxR = state.scan.maxR * state.camera.zoom;
    const fade = 1 - r / maxR;
    const wash = ctx.createRadialGradient(p.x, p.y, Math.max(2, r * 0.55), p.x, p.y, r);
    wash.addColorStop(0, 'rgba(126, 232, 250, 0)');
    wash.addColorStop(0.82, 'rgba(126, 232, 250, ' + (0.05 + fade * 0.05) + ')');
    wash.addColorStop(1, 'rgba(126, 232, 250, ' + (0.14 + fade * 0.12) + ')');
    ctx.fillStyle = wash;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.shadowColor = 'rgba(126, 232, 250, 0.9)';
    ctx.shadowBlur = 14;
    ctx.strokeStyle = 'rgba(190, 245, 255, ' + (0.65 + fade * 0.35) + ')';
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    ctx.strokeStyle = 'rgba(126, 232, 250, ' + (0.32 + fade * 0.2) + ')';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(p.x, p.y, Math.max(4, r * 0.74), 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(126, 232, 250, 0.2)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(p.x, p.y, Math.max(3, r * 0.48), 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 233, 176, 0.85)';
    ctx.lineWidth = 3;
    for (let i = 0; i < 3; i++) {
      const a0 = state.animTime * 1.7 + i * 2.09;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, a0, a0 + 0.5);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(190, 245, 255, 0.95)';
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2 + state.animTime * 0.35;
      ctx.beginPath();
      ctx.arc(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r, i % 4 === 0 ? 2.6 : 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.strokeStyle = 'rgba(126, 232, 250, 0.16)';
  ctx.setLineDash([4, 8]);
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(p.x, p.y, scannerRange(state) * state.camera.zoom, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
}

function drawScanDiscovery(ctx, state) {
  const found = state.scan && state.scan.lastFound;
  if (!found || state.time - found.at > 4.5) return;
  const body = findDiscoveryBody(state, found.id);
  if (!body) return;
  const pos = bodyPositionAt(state.sector, body, state.time);
  const p = worldToScreen(state, pos.x, pos.y);
  if (!onScreen(p, 200)) return;
  const age = clampValue((state.time - found.at) / 4.5, 0, 1);
  const bodyR = Math.max(14, (body.r || 30) * state.camera.zoom);
  const glow = ctx.createRadialGradient(p.x, p.y, bodyR * 0.4, p.x, p.y, bodyR * 2.6);
  glow.addColorStop(0, 'rgba(255, 233, 176, ' + (0.3 * (1 - age * 0.5)) + ')');
  glow.addColorStop(0.55, 'rgba(126, 232, 250, ' + (0.13 * (1 - age * 0.5)) + ')');
  glow.addColorStop(1, 'rgba(126, 232, 250, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(p.x, p.y, bodyR * 2.6, 0, Math.PI * 2);
  ctx.fill();
  for (let ring = 0; ring < 3; ring++) {
    const rr = bodyR + 12 + ring * 20 + age * 26;
    ctx.strokeStyle = 'rgba(190, 245, 255, ' + (0.85 - ring * 0.24 - age * 0.25) + ')';
    ctx.lineWidth = ring === 0 ? 3.2 : 2;
    ctx.beginPath();
    ctx.arc(p.x, p.y, rr, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.save();
  ctx.shadowColor = 'rgba(255, 200, 90, 0.95)';
  ctx.shadowBlur = 10;
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 + 0.35;
    const inner = bodyR + 18 + (i % 3) * 9;
    const outer = inner + 16 + (i % 4) * 6;
    ctx.strokeStyle = i % 3 === 0 ? 'rgba(255, 217, 130, 0.95)' : 'rgba(160, 240, 255, 0.9)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(p.x + Math.cos(a) * inner, p.y + Math.sin(a) * inner);
    ctx.lineTo(p.x + Math.cos(a) * outer, p.y + Math.sin(a) * outer);
    ctx.stroke();
    ctx.fillStyle = '#fff3c4';
    ctx.beginPath();
    ctx.arc(p.x + Math.cos(a) * (outer + 5), p.y + Math.sin(a) * (outer + 5), 2.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  drawDiscoveryCallout(ctx, state, body, p, bodyR);
}

function findDiscoveryBody(state, id) {
  const pools = [state.sector.worlds, state.sector.moons, state.sector.stations, state.sector.sites];
  for (const pool of pools) {
    const hit = pool.find((entry) => entry.id === id);
    if (hit) return hit;
  }
  return null;
}

function drawDiscoveryCallout(ctx, state, body, p, bodyR) {
  const sample = body.sampleKind ? SAMPLE_KINDS[body.sampleKind] : null;
  const title = '✦ DISCOVERED — ' + body.name.toUpperCase();
  const detail = body.kind === 'world' && sample
    ? (body.ring ? 'Ringed giant · ' : '') + sample.name + ' charted'
    : 'Contact resolved · charted';
  ctx.font = FONT.head;
  const titleW = ctx.measureText(title).width;
  ctx.font = FONT.small;
  const detailW = ctx.measureText(detail).width;
  const boxW = Math.max(titleW, detailW) + 28;
  const boxH = 44;
  let boxX = clampValue(p.x + 14, 24, VIEW_W - boxW - 24);
  let boxY = clampValue(p.y - bodyR - 98, 84, VIEW_H - boxH - 110);
  const shipScreen = worldToScreen(state, state.ship.x, state.ship.y);
  if (Math.abs(boxX + boxW / 2 - shipScreen.x) < boxW / 2 + 70 && Math.abs(boxY + boxH / 2 - shipScreen.y) < 80) {
    boxY = clampValue(p.y + bodyR + 52, 84, VIEW_H - boxH - 110);
  }
  ctx.strokeStyle = 'rgba(255, 217, 130, 0.75)';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(p.x + bodyR * 0.55, p.y - bodyR * 0.6);
  ctx.lineTo(boxX + 18, boxY + boxH - 4);
  ctx.stroke();
  ctx.fillStyle = '#fff3c4';
  ctx.beginPath();
  ctx.arc(p.x + bodyR * 0.55, p.y - bodyR * 0.6, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(5, 7, 26, 0.92)';
  ctx.fillRect(boxX, boxY, boxW, boxH);
  ctx.strokeStyle = PALETTE.warn;
  ctx.lineWidth = 1.8;
  ctx.strokeRect(boxX, boxY, boxW, boxH);
  ctx.textAlign = 'left';
  ctx.font = FONT.head;
  ctx.fillStyle = '#ffd982';
  ctx.fillText(title, boxX + 14, boxY + 19);
  ctx.font = FONT.small;
  ctx.fillStyle = PALETTE.glass;
  ctx.fillText(detail, boxX + 14, boxY + 36);
}

function drawAllBodies(ctx, state) {
  const star = state.sector.star;
  const starScreen = worldToScreen(state, star.x, star.y);
  const phase = starPhaseAt(state.time);
  drawStarBody(ctx, starScreen.x, starScreen.y, star.r * state.camera.zoom, phase.glow, state.animTime);
  if (labelVisible(starScreen)) drawBodyLabel(ctx, starScreen.x, starScreen.y, star.r * state.camera.zoom, 'EMBRIS', 'dying star · slingshot ring', PALETTE.emberSoft);
  for (const site of state.sector.sites) {
    const p = worldToScreen(state, site.x, site.y);
    if (!onScreen(p, 140)) continue;
    drawSiteBody(ctx, site, p.x, p.y, Math.max(16, site.r * state.camera.zoom), state.animTime);
    if (!labelVisible(p)) continue;
    if (site.known) drawBodyLabel(ctx, p.x, p.y, Math.max(16, site.r * state.camera.zoom), site.name, site.siteType === 'anomaly' ? 'anomaly — enter for data' : site.siteType === 'beacon' ? 'light it to win' : 'survey up close', site.color);
    else drawBodyLabel(ctx, p.x, p.y, 14, 'UNKNOWN CONTACT', 'scan to resolve', PALETTE.inkDim);
  }
  for (const station of state.sector.stations) {
    const p = worldToScreen(state, station.x, station.y);
    if (!onScreen(p, 160)) continue;
    drawStationBody(ctx, station, p.x, p.y, Math.max(20, station.r * state.camera.zoom), state.animTime);
    if (station.known && labelVisible(p)) drawBodyLabel(ctx, p.x, p.y, Math.max(20, station.r * state.camera.zoom), station.name, 'station — L to dock', station.color);
  }
  for (const world of state.sector.worlds) {
    const p = worldToScreen(state, world.x, world.y);
    if (!onScreen(p, 220)) continue;
    drawWorldBody(ctx, world, p.x, p.y, world.r * state.camera.zoom, starScreen, state.animTime);
    if (!labelVisible(p)) continue;
    if (world.known) {
      const sample = SAMPLE_KINDS[world.sampleKind];
      drawBodyLabel(ctx, p.x, p.y, world.r * state.camera.zoom, world.name, sample.name + ' · hazard ' + '▲'.repeat(world.hazard), world.color);
    } else {
      drawBodyLabel(ctx, p.x, p.y, world.r * state.camera.zoom, 'UNKNOWN WORLD', 'scan to resolve', PALETTE.inkDim);
    }
  }
  for (const moon of state.sector.moons) {
    const pos = bodyPositionAt(state.sector, moon, state.time);
    const p = worldToScreen(state, pos.x, pos.y);
    if (!onScreen(p, 120)) continue;
    drawMoonBody(ctx, moon, p.x, p.y, Math.max(9, moon.r * state.camera.zoom), starScreen);
    if (moon.known && labelVisible(p)) {
      const parent = state.sector.worlds.find((w) => w.id === moon.parentId);
      const parentScreen = worldToScreen(state, parent.x, parent.y);
      drawBodyLabel(ctx, p.x, p.y, Math.max(9, moon.r * state.camera.zoom), moon.name, 'moon · landable', moon.color, p.y < parentScreen.y);
    }
  }
}

function labelVisible(p) {
  return p.x > 70 && p.x < VIEW_W - 70 && p.y > 24 && p.y < VIEW_H - 96;
}

function onScreen(p, margin) {
  return p.x > -margin && p.x < VIEW_W + margin && p.y > -margin && p.y < VIEW_H + margin;
}

function drawDistressMarker(ctx, state) {
  const distress = state.events.distress;
  if (!distress) return;
  const p = worldToScreen(state, distress.x, distress.y);
  const pulse = 16 + Math.sin(state.animTime * 5) * 5;
  ctx.strokeStyle = PALETTE.warn;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.arc(p.x, p.y, pulse, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = PALETTE.warn;
  ctx.font = '700 20px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SOS', p.x, p.y + 7);
  drawBodyLabel(ctx, p.x, p.y, pulse, 'DISTRESS', Math.ceil(distress.expiresIn) + 's left', PALETTE.warn);
}

function drawParticles(ctx, state) {
  for (const particle of state.particles) {
    const p = worldToScreen(state, particle.x, particle.y);
    if (!onScreen(p, 60)) continue;
    const t = particle.life / particle.maxLife;
    const core = particle.size * (particle.kind === 'burst' ? Math.max(0.35, t) : 1);
    if (particle.kind === 'thrust' || particle.kind === 'burst') {
      const halo = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, core * 3.4);
      halo.addColorStop(0, particle.color);
      halo.addColorStop(0.4, 'rgba(255, 179, 71, ' + (0.28 * t) + ')');
      halo.addColorStop(1, 'rgba(255, 140, 66, 0)');
      ctx.globalAlpha = clampValue(0.55 * t + 0.2, 0, 1);
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(p.x, p.y, core * 3.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = clampValue(t, 0, 1);
    ctx.fillStyle = particle.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, core, 0, Math.PI * 2);
    ctx.fill();
    if (particle.kind === 'thrust' && t > 0.45) {
      ctx.globalAlpha = clampValue(t, 0, 1);
      ctx.fillStyle = '#fff3c4';
      ctx.beginPath();
      ctx.arc(p.x, p.y, core * 0.45, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

function drawPlayerShip(ctx, state) {
  const ship = state.ship;
  const p = worldToScreen(state, ship.x, ship.y);
  const speed = Math.sqrt(ship.vx * ship.vx + ship.vy * ship.vy);
  if (speed > 24) {
    const ux = ship.vx / speed;
    const uy = ship.vy / speed;
    const trailLen = Math.min(215, 60 + speed * state.camera.zoom * 0.85);
    for (let seg = 0; seg < 9; seg++) {
      const t0 = seg / 9;
      const t1 = (seg + 1) / 9;
      ctx.strokeStyle = 'rgba(126, 232, 250, ' + (0.5 * (1 - t0) + 0.05) + ')';
      ctx.lineWidth = 5.5 * (1 - t0) + 1.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(p.x - ux * trailLen * t0, p.y - uy * trailLen * t0);
      ctx.lineTo(p.x - ux * trailLen * t1, p.y - uy * trailLen * t1);
      ctx.stroke();
    }
    ctx.lineCap = 'butt';
    ctx.strokeStyle = 'rgba(190, 245, 255, 0.85)';
    ctx.lineWidth = 2.2;
    ctx.setLineDash([7, 6]);
    ctx.beginPath();
    ctx.moveTo(p.x + ux * 46, p.y + uy * 46);
    ctx.lineTo(p.x + ship.vx * state.camera.zoom * 0.6, p.y + ship.vy * state.camera.zoom * 0.6);
    ctx.stroke();
    ctx.setLineDash([]);
    const tipX = p.x + ship.vx * state.camera.zoom * 0.6;
    const tipY = p.y + ship.vy * state.camera.zoom * 0.6;
    ctx.fillStyle = 'rgba(190, 245, 255, 0.9)';
    ctx.beginPath();
    ctx.moveTo(tipX + ux * 9, tipY + uy * 9);
    ctx.lineTo(tipX - uy * 5.5, tipY + ux * 5.5);
    ctx.lineTo(tipX + uy * 5.5, tipY - ux * 5.5);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(126, 232, 250, 0.3)';
    ctx.lineWidth = 1.6;
    for (const side of [-1, 1]) {
      const ox = -uy * side * 26;
      const oy = ux * side * 26;
      ctx.beginPath();
      ctx.moveTo(p.x + ox - ux * 30, p.y + oy - uy * 30);
      ctx.lineTo(p.x + ox - ux * (30 + trailLen * 0.55), p.y + oy - uy * (30 + trailLen * 0.55));
      ctx.stroke();
    }
  }
  const halo = ctx.createRadialGradient(p.x, p.y, 6, p.x, p.y, 64);
  halo.addColorStop(0, 'rgba(160, 220, 255, 0.22)');
  halo.addColorStop(0.6, 'rgba(126, 232, 250, 0.08)');
  halo.addColorStop(1, 'rgba(126, 232, 250, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(p.x, p.y, 64, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.scale(2.2, 2.2);
  ctx.translate(-p.x, -p.y);
  drawShipBody(ctx, p.x, p.y, ship.angle, ship.thrusting, ship.boosting, state.animTime);
  ctx.restore();
  ctx.font = FONT.small;
  ctx.fillStyle = 'rgba(5, 7, 26, 0.75)';
  const tagW = ctx.measureText('PETREL').width + 14;
  ctx.fillRect(p.x - tagW / 2, p.y - 66, tagW, 17);
  ctx.fillStyle = PALETTE.glass;
  ctx.textAlign = 'center';
  ctx.fillText('PETREL', p.x, p.y - 53);
  if (state.autopilot) {
    ctx.fillStyle = PALETTE.good;
    ctx.fillText('AUTOPILOT', p.x, p.y + 58);
  }
}

function drawOffscreenGuides(ctx, state) {
  const guides = [];
  if (state.route) guides.push({ x: state.route.tx, y: state.route.ty, label: state.route.targetName, color: PALETTE.glass });
  if (state.events.distress) guides.push({ x: state.events.distress.x, y: state.events.distress.y, label: 'SOS', color: PALETTE.warn });
  for (const guide of guides) {
    const p = worldToScreen(state, guide.x, guide.y);
    if (p.x >= 30 && p.x <= VIEW_W - 30 && p.y >= 70 && p.y <= VIEW_H - 90) continue;
    const cx = VIEW_W / 2;
    const cy = VIEW_H / 2;
    const angle = Math.atan2(p.y - cy, p.x - cx);
    const ex = clampValue(p.x, 44, VIEW_W - 44);
    const ey = clampValue(p.y, 84, VIEW_H - 104);
    ctx.save();
    ctx.translate(ex, ey);
    ctx.rotate(angle);
    ctx.fillStyle = guide.color;
    ctx.beginPath();
    ctx.moveTo(12, 0);
    ctx.lineTo(-7, -7);
    ctx.lineTo(-7, 7);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.font = FONT.small;
    ctx.fillStyle = guide.color;
    ctx.textAlign = 'center';
    ctx.fillText(guide.label.toUpperCase(), ex, ey + 22);
  }
}

export function makeStarfield(seed) {
  const layers = [];
  const tints = ['238, 241, 255', '255, 226, 170', '167, 216, 255'];
  for (let li = 0; li < 3; li++) {
    let s = (seed ^ (li * 2654435761)) >>> 0 || 7;
    const rand = () => {
      s ^= s << 13;
      s ^= s >>> 17;
      s ^= s << 5;
      s >>>= 0;
      return s / 4294967296;
    };
    const stars = [];
    const count = li === 0 ? 150 : li === 1 ? 95 : 55;
    for (let i = 0; i < count; i++) {
      stars.push({
        x: rand() * VIEW_W, y: rand() * VIEW_H,
        r: li === 2 ? 1.2 + rand() * 1.5 : 0.6 + rand() * 1.1,
        a: 0.35 + rand() * 0.6, tw: 0.6 + rand() * 2.2, ph: rand() * 6.28,
        tint: tints[Math.floor(rand() * tints.length)],
      });
    }
    layers.push({ parallax: 0.06 + li * 0.09, stars });
  }
  return layers;
}
