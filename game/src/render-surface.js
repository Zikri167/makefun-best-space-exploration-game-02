// Surface rendering: coloured sky, layered mountains, seeded terrain,
// crystals, flora, ruin arch, radiation flats, dust storm and lander.

import { VIEW_W, VIEW_H, PALETTE, FONT, clampValue } from './config-palette.js';
import { surfaceHeightAt, SAMPLE_KINDS } from './world-generator.js';
import { hexToRgba } from './render-planets.js';

const SURFACE_SCALE = 0.88;

export function surfaceGroundScreenY(heightValue) {
  return 648 - (heightValue - 300) * 0.82;
}

export function drawSurfaceView(ctx, state) {
  const surf = state.surface;
  const data = surf.data;
  const world = surf.world;
  const camX = clampValue(surf.rover.x - VIEW_W / SURFACE_SCALE / 2, 0, Math.max(0, data.length - VIEW_W / SURFACE_SCALE));
  state.surfaceCamX = camX;
  drawSurfaceSky(ctx, state, world);
  drawDistantMountains(ctx, state, camX, 0.25, 470, hexToRgba(world.color2, 0.55));
  drawDistantMountains(ctx, state, camX, 0.5, 530, hexToRgba(world.color2, 0.8));
  drawTerrain(ctx, state, camX);
  drawRadiationFlats(ctx, state, camX);
  drawSurfaceDecor(ctx, state, camX);
  drawSampleCrystals(ctx, state, camX);
  drawRuinArch(ctx, state, camX);
  drawLander(ctx, state, camX);
  drawDustStorm(ctx, state, camX);
  drawRoverBody(ctx, state, camX);
  drawForegroundRidge(ctx, state, camX);
  drawSurfaceGuides(ctx, state, camX);
}

function toScreenX(camX, wx) {
  return (wx - camX) * SURFACE_SCALE;
}

function drawSurfaceSky(ctx, state, world) {
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  sky.addColorStop(0, '#0a1038');
  sky.addColorStop(0.45, hexToRgba(world.color2, 0.85));
  sky.addColorStop(0.78, hexToRgba(world.color, 0.55));
  sky.addColorStop(1, hexToRgba(world.color, 0.35));
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  for (const star of state.starfield[1].stars) {
    ctx.fillStyle = 'rgba(238, 241, 255, ' + (star.a * 0.5) + ')';
    ctx.beginPath();
    ctx.arc(star.x, star.y * 0.45, star.r, 0, Math.PI * 2);
    ctx.fill();
  }
  const sunX = VIEW_W * 0.6;
  const sunY = 138;
  const sunGlow = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 190);
  sunGlow.addColorStop(0, 'rgba(255, 220, 160, 0.85)');
  sunGlow.addColorStop(0.25, 'rgba(255, 179, 71, 0.4)');
  sunGlow.addColorStop(1, 'rgba(255, 140, 66, 0)');
  ctx.fillStyle = sunGlow;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 190, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffd9a0';
  ctx.beginPath();
  ctx.arc(sunX, sunY, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
  ctx.beginPath();
  ctx.arc(VIEW_W * 0.44, 92, 17, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(10, 20, 50, 0.88)';
  ctx.beginPath();
  ctx.arc(VIEW_W * 0.44 + 7, 87, 15, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.07)';
  for (let i = 0; i < 4; i++) {
    const cloudY = 170 + i * 52;
    const cloudX = ((i * 340 + state.animTime * 6) % (VIEW_W + 320)) - 160;
    ctx.beginPath();
    ctx.ellipse(cloudX, cloudY, 150, 13, 0, 0, Math.PI * 2);
    ctx.ellipse(cloudX + 70, cloudY + 8, 110, 10, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(238, 241, 255, 0.5)';
  for (let i = 0; i < 26; i++) {
    const sporeX = (i * 173 + Math.sin(state.animTime * 0.7 + i) * 14) % VIEW_W;
    const sporeY = 150 + ((i * 97) % 300) + Math.sin(state.animTime * 1.1 + i * 2.1) * 8;
    ctx.beginPath();
    ctx.arc(sporeX, sporeY, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.font = FONT.title;
  ctx.fillStyle = 'rgba(238, 241, 255, 0.92)';
  ctx.textAlign = 'left';
  ctx.fillText(world.name.toUpperCase() + ' — SURFACE SURVEY', 22, 92);
  ctx.font = FONT.body;
  ctx.fillStyle = PALETTE.inkDim;
  ctx.fillText(world.desc, 22, 114);
}

function drawDistantMountains(ctx, state, camX, parallax, baseY, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, VIEW_H);
  for (let sx = 0; sx <= VIEW_W; sx += 16) {
    const wx = camX * parallax + sx / SURFACE_SCALE;
    const peak = Math.sin(wx * 0.004 + parallax * 20) * 74 + Math.sin(wx * 0.011 + 3) * 42 + Math.sin(wx * 0.027) * 14;
    ctx.lineTo(sx, baseY - Math.abs(peak) - 30);
  }
  ctx.lineTo(VIEW_W, VIEW_H);
  ctx.closePath();
  ctx.fill();
}

function drawForegroundRidge(ctx, state, camX) {
  ctx.fillStyle = 'rgba(4, 6, 22, 0.55)';
  ctx.beginPath();
  ctx.moveTo(0, VIEW_H);
  for (let sx = 0; sx <= VIEW_W; sx += 18) {
    const wx = camX * 1.35 + sx / SURFACE_SCALE;
    const rise = Math.sin(wx * 0.006 + 2.2) * 16 + Math.sin(wx * 0.017) * 7;
    ctx.lineTo(sx, VIEW_H - 58 - Math.abs(rise));
  }
  ctx.lineTo(VIEW_W, VIEW_H);
  ctx.closePath();
  ctx.fill();
}

function drawTerrain(ctx, state, camX) {
  const data = state.surface.data;
  const world = state.surface.world;
  const grad = ctx.createLinearGradient(0, 380, 0, VIEW_H);
  grad.addColorStop(0, world.color);
  grad.addColorStop(0.25, world.color2);
  grad.addColorStop(1, '#0a0e2c');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(-10, VIEW_H);
  for (let sx = -10; sx <= VIEW_W + 10; sx += 10) {
    const wx = camX + sx / SURFACE_SCALE;
    ctx.lineTo(sx, surfaceGroundScreenY(surfaceHeightAt(data, wx)));
  }
  ctx.lineTo(VIEW_W + 10, VIEW_H);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.4)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let sx = -10; sx <= VIEW_W + 10; sx += 10) {
    const wx = camX + sx / SURFACE_SCALE;
    const y = surfaceGroundScreenY(surfaceHeightAt(data, wx));
    if (sx === -10) ctx.moveTo(sx, y);
    else ctx.lineTo(sx, y);
  }
  ctx.stroke();
  ctx.strokeStyle = 'rgba(5, 7, 26, 0.3)';
  ctx.lineWidth = 3;
  for (const offset of [34, 72, 118]) {
    ctx.beginPath();
    for (let sx = -10; sx <= VIEW_W + 10; sx += 14) {
      const wx = camX + sx / SURFACE_SCALE;
      const y = surfaceGroundScreenY(surfaceHeightAt(data, wx)) + offset;
      if (sx === -10) ctx.moveTo(sx, y);
      else ctx.lineTo(sx, y);
    }
    ctx.stroke();
  }
  ctx.font = FONT.small;
  ctx.fillStyle = 'rgba(238, 241, 255, 0.55)';
  ctx.textAlign = 'center';
  for (let marker = 0; marker <= data.length; marker += 500) {
    const sx = toScreenX(camX, marker);
    if (sx < -30 || sx > VIEW_W + 30) continue;
    const y = surfaceGroundScreenY(surfaceHeightAt(data, marker));
    ctx.fillRect(sx - 1, y, 2, 14);
    ctx.fillText(marker + 'm', sx, y + 28);
  }
}

function drawRadiationFlats(ctx, state, camX) {
  const data = state.surface.data;
  for (const zone of data.radiationZones) {
    const x0 = toScreenX(camX, zone.x);
    const x1 = toScreenX(camX, zone.x + zone.w);
    if (x1 < 0 || x0 > VIEW_W) continue;
    ctx.fillStyle = 'rgba(255, 93, 115, 0.15)';
    ctx.beginPath();
    const steps = 14;
    for (let i = 0; i <= steps; i++) {
      const wx = zone.x + (zone.w * i) / steps;
      const sx = toScreenX(camX, wx);
      const sy = surfaceGroundScreenY(surfaceHeightAt(data, wx)) - 44;
      if (i === 0) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    }
    for (let i = steps; i >= 0; i--) {
      const wx = zone.x + (zone.w * i) / steps;
      ctx.lineTo(toScreenX(camX, wx), surfaceGroundScreenY(surfaceHeightAt(data, wx)) + 2);
    }
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 93, 115, 0.7)';
    ctx.setLineDash([6, 5]);
    ctx.stroke();
    ctx.setLineDash([]);
    const midY = surfaceGroundScreenY(surfaceHeightAt(data, zone.x + zone.w / 2));
    ctx.font = FONT.small;
    ctx.fillStyle = '#ffb3c0';
    ctx.textAlign = 'center';
    ctx.fillText('RADIATION FLAT', (x0 + x1) / 2, midY - 54);
  }
}

function drawSurfaceDecor(ctx, state, camX) {
  const data = state.surface.data;
  const world = state.surface.world;
  for (const rock of data.rocks) {
    const sx = toScreenX(camX, rock.x);
    if (sx < -40 || sx > VIEW_W + 40) continue;
    const gy = surfaceGroundScreenY(surfaceHeightAt(data, rock.x));
    ctx.fillStyle = 'rgba(10, 14, 44, 0.65)';
    ctx.beginPath();
    ctx.moveTo(sx - 14 * rock.s, gy);
    ctx.lineTo(sx - 5 * rock.s, gy - 13 * rock.s);
    ctx.lineTo(sx + 8 * rock.s, gy - 9 * rock.s);
    ctx.lineTo(sx + 15 * rock.s, gy);
    ctx.closePath();
    ctx.fill();
  }
  for (const plant of data.flora) {
    const sx = toScreenX(camX, plant.x);
    if (sx < -30 || sx > VIEW_W + 30) continue;
    const gy = surfaceGroundScreenY(surfaceHeightAt(data, plant.x));
    const h = 30 * plant.s;
    ctx.strokeStyle = world.id === 'thicket' ? '#2f9e5f' : hexToRgba(world.color, 0.85);
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(sx, gy);
    ctx.quadraticCurveTo(sx + plant.lean * 20, gy - h * 0.6, sx + plant.lean * 34, gy - h);
    ctx.stroke();
    ctx.fillStyle = world.id === 'thicket' ? '#7dffb0' : world.color;
    ctx.beginPath();
    ctx.arc(sx + plant.lean * 34, gy - h, 4.6 * plant.s, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = hexToRgba(world.color, 0.6);
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(sx, gy);
    ctx.quadraticCurveTo(sx - 12, gy - h * 0.4, sx - 16, gy - h * 0.62);
    ctx.stroke();
  }
}

function drawSampleCrystals(ctx, state, camX) {
  const data = state.surface.data;
  for (const sample of data.samples) {
    if (sample.taken) continue;
    const sx = toScreenX(camX, sample.x);
    if (sx < -50 || sx > VIEW_W + 50) continue;
    const gy = surfaceGroundScreenY(surfaceHeightAt(data, sample.x));
    const bob = Math.sin(state.animTime * 2.6 + sample.x * 0.05) * 3;
    const color = SAMPLE_KINDS[sample.kind].color;
    const glow = ctx.createRadialGradient(sx, gy - 14 + bob, 2, sx, gy - 14 + bob, 42);
    glow.addColorStop(0, hexToRgba(color, 0.5));
    glow.addColorStop(1, hexToRgba(color, 0));
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(sx, gy - 14 + bob, 42, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(sx, gy - 34 + bob);
    ctx.lineTo(sx + 8, gy - 14 + bob);
    ctx.lineTo(sx + 4, gy - 2);
    ctx.lineTo(sx - 4, gy - 2);
    ctx.lineTo(sx - 8, gy - 14 + bob);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
    ctx.beginPath();
    ctx.moveTo(sx, gy - 34 + bob);
    ctx.lineTo(sx + 4, gy - 18 + bob);
    ctx.lineTo(sx - 2, gy - 18 + bob);
    ctx.closePath();
    ctx.fill();
    ctx.font = FONT.small;
    ctx.fillStyle = color;
    ctx.textAlign = 'center';
    ctx.fillText(SAMPLE_KINDS[sample.kind].name.toUpperCase(), sx, gy - 46 + bob);
  }
}

function drawRuinArch(ctx, state, camX) {
  const data = state.surface.data;
  const sx = toScreenX(camX, data.ruinX);
  if (sx < -160 || sx > VIEW_W + 160) return;
  const gy = surfaceGroundScreenY(surfaceHeightAt(data, data.ruinX));
  ctx.fillStyle = 'rgba(20, 24, 54, 0.92)';
  ctx.fillRect(sx - 62, gy - 96, 20, 96);
  ctx.fillRect(sx + 42, gy - 96, 20, 96);
  ctx.fillRect(sx - 70, gy - 116, 140, 22);
  ctx.strokeStyle = 'rgba(255, 209, 102, 0.75)';
  ctx.lineWidth = 2;
  ctx.strokeRect(sx - 62, gy - 96, 20, 96);
  ctx.strokeRect(sx + 42, gy - 96, 20, 96);
  ctx.strokeRect(sx - 70, gy - 116, 140, 22);
  if (!data.artifactTaken) {
    const pulse = 0.6 + 0.4 * Math.sin(state.animTime * 3);
    ctx.fillStyle = 'rgba(255, 209, 102, ' + pulse + ')';
    ctx.beginPath();
    ctx.arc(sx, gy - 40, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = FONT.small;
    ctx.fillStyle = PALETTE.warn;
    ctx.textAlign = 'center';
    ctx.fillText('RUIN ARTIFACT', sx, gy - 130);
  } else {
    ctx.font = FONT.small;
    ctx.fillStyle = PALETTE.inkDim;
    ctx.textAlign = 'center';
    ctx.fillText('RUIN — EMPTIED', sx, gy - 130);
  }
}

function drawLander(ctx, state, camX) {
  const data = state.surface.data;
  const sx = toScreenX(camX, data.landerX);
  if (sx < -140 || sx > VIEW_W + 140) return;
  const gy = surfaceGroundScreenY(surfaceHeightAt(data, data.landerX));
  ctx.fillStyle = 'rgba(126, 232, 250, 0.10)';
  ctx.beginPath();
  ctx.ellipse(sx, gy + 4, 86, 13, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#dfe6ff';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(sx - 16, gy - 34);
  ctx.lineTo(sx - 30, gy);
  ctx.moveTo(sx + 16, gy - 34);
  ctx.lineTo(sx + 30, gy);
  ctx.stroke();
  ctx.fillStyle = '#dfe6ff';
  ctx.beginPath();
  ctx.moveTo(sx - 26, gy - 36);
  ctx.lineTo(sx - 12, gy - 62);
  ctx.lineTo(sx + 14, gy - 62);
  ctx.lineTo(sx + 27, gy - 36);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#33509e';
  ctx.fillRect(sx - 26, gy - 44, 53, 8);
  ctx.fillStyle = PALETTE.glass;
  ctx.beginPath();
  ctx.arc(sx + 1, gy - 52, 6, 0, Math.PI * 2);
  ctx.fill();
  const blink = Math.sin(state.animTime * 3.2) > 0;
  ctx.fillStyle = blink ? '#7dffb0' : 'rgba(125, 255, 176, 0.3)';
  ctx.beginPath();
  ctx.arc(sx + 1, gy - 68, 3.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.font = FONT.head;
  ctx.fillStyle = PALETTE.glass;
  ctx.textAlign = 'center';
  ctx.fillText('PETREL LANDER', sx, gy - 82);
  ctx.font = FONT.small;
  ctx.fillStyle = PALETTE.inkDim;
  ctx.fillText('L to lift off', sx, gy + 24);
}

function drawDustStorm(ctx, state, camX) {
  const data = state.surface.data;
  const sx = toScreenX(camX, data.stormX);
  if (sx < -320 || sx > VIEW_W + 320) return;
  const grad = ctx.createLinearGradient(sx - 180, 0, sx + 60, 0);
  grad.addColorStop(0, 'rgba(214, 164, 96, 0)');
  grad.addColorStop(0.55, 'rgba(214, 164, 96, 0.4)');
  grad.addColorStop(1, 'rgba(180, 120, 60, 0.62)');
  ctx.fillStyle = grad;
  ctx.fillRect(sx - 180, 120, 240, VIEW_H - 120);
  ctx.strokeStyle = 'rgba(255, 226, 170, 0.5)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 7; i++) {
    const y = 200 + i * 62 + Math.sin(state.animTime * 4 + i * 1.8) * 10;
    ctx.beginPath();
    ctx.moveTo(sx - 120 + Math.sin(state.animTime * 3 + i) * 18, y);
    ctx.quadraticCurveTo(sx - 40, y - 16, sx + 30, y + 6);
    ctx.stroke();
  }
  ctx.font = FONT.head;
  ctx.fillStyle = '#ffe2aa';
  ctx.textAlign = 'center';
  ctx.fillText('DUST STORM', sx - 112, 150);
}

function drawRoverBody(ctx, state, camX) {
  const surf = state.surface;
  const rover = surf.rover;
  const sx = toScreenX(camX, rover.x);
  const gy = surfaceGroundScreenY(surfaceHeightAt(surf.data, rover.x));
  const airborne = surf.data ? rover.y > surfaceHeightAt(surf.data, rover.x) + 2 : false;
  const bodyY = airborne ? surfaceGroundScreenY(rover.y) : gy;
  ctx.save();
  ctx.translate(sx, bodyY);
  ctx.rotate(rover.angle * 0.7);
  ctx.scale(1.3, 1.3);
  const beam = ctx.createLinearGradient(20, -16, 230, -6);
  beam.addColorStop(0, 'rgba(255, 240, 190, 0.42)');
  beam.addColorStop(1, 'rgba(255, 240, 190, 0)');
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(20, -20);
  ctx.lineTo(230, -30);
  ctx.lineTo(230, 12);
  ctx.lineTo(20, -10);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#dfe6ff';
  ctx.fillRect(-28, -30, 56, 20);
  ctx.fillStyle = '#33509e';
  ctx.fillRect(-28, -30, 56, 7);
  ctx.fillStyle = PALETTE.ember;
  ctx.fillRect(15, -27, 11, 13);
  ctx.fillStyle = '#fff3c4';
  ctx.beginPath();
  ctx.arc(27, -18, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#dfe6ff';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-6, -30);
  ctx.lineTo(-6, -48);
  ctx.stroke();
  ctx.fillStyle = PALETTE.glass;
  ctx.fillRect(-12, -54, 13, 7);
  const wheelSpin = rover.x * 0.06;
  for (const wx of [-18, 0, 18]) {
    ctx.fillStyle = '#101736';
    ctx.beginPath();
    ctx.arc(wx, -6, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#a7b4e8';
    ctx.lineWidth = 1.8;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(wx + Math.cos(wheelSpin) * 5, -6 + Math.sin(wheelSpin) * 5);
    ctx.lineTo(wx - Math.cos(wheelSpin) * 5, -6 - Math.sin(wheelSpin) * 5);
    ctx.moveTo(wx + Math.cos(wheelSpin + Math.PI / 2) * 5, -6 + Math.sin(wheelSpin + Math.PI / 2) * 5);
    ctx.lineTo(wx - Math.cos(wheelSpin + Math.PI / 2) * 5, -6 - Math.sin(wheelSpin + Math.PI / 2) * 5);
    ctx.stroke();
    ctx.fillStyle = '#dfe6ff';
    ctx.beginPath();
    ctx.arc(wx, -6, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  ctx.font = FONT.small;
  ctx.fillStyle = PALETTE.glass;
  ctx.textAlign = 'center';
  ctx.fillText('ROVER', sx, bodyY - 80);
  if (Math.abs(rover.vx) > 40) {
    ctx.fillStyle = 'rgba(214, 200, 170, 0.5)';
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.arc(sx - Math.sign(rover.vx) * (34 + i * 14), gy - 4 - i * 3, 4.5 + i * 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawSurfaceGuides(ctx, state, camX) {
  const surf = state.surface;
  const data = surf.data;
  const landerSx = toScreenX(camX, data.landerX);
  if (landerSx < 30 || landerSx > VIEW_W - 30) {
    const dir = landerSx < 30 ? -1 : 1;
    const x = dir < 0 ? 52 : VIEW_W - 52;
    ctx.fillStyle = PALETTE.glass;
    ctx.beginPath();
    ctx.moveTo(x + dir * 12, 150);
    ctx.lineTo(x - dir * 8, 142);
    ctx.lineTo(x - dir * 8, 158);
    ctx.closePath();
    ctx.fill();
    ctx.font = FONT.small;
    ctx.textAlign = 'center';
    ctx.fillText('LANDER ' + Math.round(Math.abs(surf.rover.x - data.landerX)) + 'm', x, 176);
  }
  let nearest = null;
  let nearestDist = Infinity;
  for (const sample of data.samples) {
    if (sample.taken) continue;
    const d = Math.abs(sample.x - surf.rover.x);
    if (d < nearestDist) {
      nearestDist = d;
      nearest = sample;
    }
  }
  if (nearest) {
    const sx = toScreenX(camX, nearest.x);
    if (sx < 30 || sx > VIEW_W - 30) {
      const dir = sx < 30 ? -1 : 1;
      const x = dir < 0 ? 52 : VIEW_W - 52;
      ctx.fillStyle = SAMPLE_KINDS[nearest.kind].color;
      ctx.beginPath();
      ctx.moveTo(x + dir * 12, 196);
      ctx.lineTo(x - dir * 8, 188);
      ctx.lineTo(x - dir * 8, 204);
      ctx.closePath();
      ctx.fill();
      ctx.font = FONT.small;
      ctx.textAlign = 'center';
      ctx.fillText('SAMPLE ' + Math.round(nearestDist) + 'm', x, 222);
    }
  }
}
