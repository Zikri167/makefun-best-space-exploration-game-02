// Celestial body rendering: the star's corona, worlds with terminator
// shading and rings, moons, stations, sites and the Petrel herself.

import { PALETTE, FONT } from './config-palette.js';
import { makeRng } from './seeded-random.js';

export function drawStarBody(ctx, sx, sy, sr, glowStrength, time) {
  const halo = ctx.createRadialGradient(sx, sy, sr * 0.4, sx, sy, sr * 4.6);
  halo.addColorStop(0, 'rgba(255, 179, 71, ' + (0.5 * glowStrength) + ')');
  halo.addColorStop(0.35, 'rgba(255, 140, 66, ' + (0.22 * glowStrength) + ')');
  halo.addColorStop(1, 'rgba(255, 140, 66, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(sx, sy, sr * 4.6, 0, Math.PI * 2);
  ctx.fill();
  const corona = ctx.createRadialGradient(sx - sr * 0.25, sy - sr * 0.25, sr * 0.1, sx, sy, sr);
  corona.addColorStop(0, '#fff3c4');
  corona.addColorStop(0.45, '#ffb347');
  corona.addColorStop(0.8, '#ff8c42');
  corona.addColorStop(1, '#e85d26');
  ctx.fillStyle = corona;
  ctx.beginPath();
  ctx.arc(sx, sy, sr, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 220, 160, 0.65)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + Math.sin(time * 0.7 + i) * 0.08;
    const len = sr * (1.25 + 0.35 * Math.sin(time * 1.3 + i * 1.7));
    ctx.beginPath();
    ctx.moveTo(sx + Math.cos(a) * sr * 0.98, sy + Math.sin(a) * sr * 0.98);
    ctx.lineTo(sx + Math.cos(a) * len, sy + Math.sin(a) * len);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(120, 40, 10, 0.35)';
  ctx.beginPath();
  ctx.arc(sx + sr * 0.3, sy + sr * 0.2, sr * 0.16, 0, Math.PI * 2);
  ctx.arc(sx - sr * 0.35, sy - sr * 0.1, sr * 0.11, 0, Math.PI * 2);
  ctx.fill();
}

export function drawWorldBody(ctx, body, sx, sy, sr, starScreen, time) {
  if (!body.known) {
    drawUnknownContact(ctx, sx, sy, sr, time);
    return;
  }
  const lightAngle = Math.atan2(starScreen.y - sy, starScreen.x - sx);
  const lx = sx + Math.cos(lightAngle) * sr * 0.55;
  const ly = sy + Math.sin(lightAngle) * sr * 0.55;
  ctx.save();
  ctx.beginPath();
  ctx.arc(sx, sy, sr * 1.35, 0, Math.PI * 2);
  const atmo = ctx.createRadialGradient(sx, sy, sr * 0.8, sx, sy, sr * 1.35);
  atmo.addColorStop(0, hexToRgba(body.color, 0.28));
  atmo.addColorStop(1, hexToRgba(body.color, 0));
  ctx.fillStyle = atmo;
  ctx.fill();
  ctx.restore();
  if (body.ring) drawRingBand(ctx, sx, sy, sr, false);
  const grad = ctx.createRadialGradient(lx, ly, sr * 0.1, sx, sy, sr * 1.05);
  grad.addColorStop(0, lighten(body.color, 0.35));
  grad.addColorStop(0.55, body.color);
  grad.addColorStop(1, body.color2);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(sx, sy, sr, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.beginPath();
  ctx.arc(sx, sy, sr, 0, Math.PI * 2);
  ctx.clip();
  drawSurfaceDetail(ctx, body, sx, sy, sr, time);
  const shadow = ctx.createLinearGradient(lx, ly, sx - Math.cos(lightAngle) * sr, sy - Math.sin(lightAngle) * sr);
  shadow.addColorStop(0, 'rgba(4, 6, 24, 0)');
  shadow.addColorStop(0.62, 'rgba(4, 6, 24, 0.08)');
  shadow.addColorStop(1, 'rgba(4, 6, 24, 0.72)');
  ctx.fillStyle = shadow;
  ctx.fillRect(sx - sr, sy - sr, sr * 2, sr * 2);
  ctx.restore();
  ctx.strokeStyle = hexToRgba(body.color, 0.8);
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(sx, sy, sr, 0, Math.PI * 2);
  ctx.stroke();
  if (body.ring) drawRingBand(ctx, sx, sy, sr, true);
}

function drawSurfaceDetail(ctx, body, sx, sy, sr, time) {
  const rng = makeRng(body.seed);
  if (body.id === 'vesper') {
    const bands = ['rgba(255, 240, 200, 0.35)', 'rgba(154, 90, 46, 0.4)', 'rgba(255, 220, 170, 0.3)', 'rgba(120, 64, 30, 0.35)'];
    for (let i = 0; i < 7; i++) {
      const y = sy - sr + (i / 7) * sr * 2;
      ctx.fillStyle = bands[i % bands.length];
      ctx.fillRect(sx - sr, y, sr * 2, sr * 0.22);
    }
    ctx.fillStyle = 'rgba(232, 93, 38, 0.55)';
    ctx.beginPath();
    ctx.ellipse(sx + sr * 0.3, sy + sr * 0.25, sr * 0.26, sr * 0.13, 0, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  for (let i = 0; i < 9; i++) {
    const bx = sx + rng.range(-0.7, 0.7) * sr;
    const by = sy + rng.range(-0.7, 0.7) * sr;
    const br = rng.range(0.12, 0.34) * sr;
    ctx.fillStyle = i % 2 === 0 ? hexToRgba(body.color2, 0.5) : 'rgba(255, 255, 255, 0.16)';
    ctx.beginPath();
    ctx.arc(bx, by, br, 0, Math.PI * 2);
    ctx.fill();
  }
  if (body.id === 'brine') {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(sx + rng.range(-0.4, 0.4) * sr, sy + rng.range(-0.4, 0.4) * sr, sr * (0.2 + i * 0.14), 0.4, 2.4);
      ctx.stroke();
    }
  }
  if (body.id === 'hollow' || body.id === 'pale-reach') {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
    ctx.beginPath();
    ctx.ellipse(sx, sy - sr * 0.82, sr * 0.5, sr * 0.2, 0, 0, Math.PI * 2);
    ctx.ellipse(sx, sy + sr * 0.85, sr * 0.42, sr * 0.16, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  if (body.id === 'emberfall' || body.id === 'cinder') {
    ctx.fillStyle = 'rgba(255, 190, 90, 0.8)';
    for (let i = 0; i < 6; i++) {
      ctx.beginPath();
      ctx.arc(sx + rng.range(-0.6, 0.6) * sr, sy + rng.range(-0.6, 0.6) * sr, sr * 0.05, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawRingBand(ctx, sx, sy, sr, frontHalf) {
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(-0.32);
  const bands = [
    { rx: 1.55, w: 5, color: 'rgba(255, 226, 170, 0.85)' },
    { rx: 1.78, w: 3.4, color: 'rgba(214, 164, 96, 0.7)' },
    { rx: 1.98, w: 2.2, color: 'rgba(255, 240, 200, 0.55)' },
  ];
  for (const band of bands) {
    ctx.strokeStyle = band.color;
    ctx.lineWidth = band.w;
    ctx.beginPath();
    if (frontHalf) ctx.ellipse(0, 0, sr * band.rx, sr * band.rx * 0.32, 0, 0.15, Math.PI - 0.15);
    else ctx.ellipse(0, 0, sr * band.rx, sr * band.rx * 0.32, 0, Math.PI + 0.15, Math.PI * 2 - 0.15);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawMoonBody(ctx, body, sx, sy, sr, starScreen) {
  if (!body.known) {
    drawUnknownContact(ctx, sx, sy, Math.max(10, sr), 0);
    return;
  }
  const lightAngle = Math.atan2(starScreen.y - sy, starScreen.x - sx);
  const lx = sx + Math.cos(lightAngle) * sr * 0.5;
  const ly = sy + Math.sin(lightAngle) * sr * 0.5;
  const grad = ctx.createRadialGradient(lx, ly, sr * 0.1, sx, sy, sr * 1.05);
  grad.addColorStop(0, lighten(body.color, 0.3));
  grad.addColorStop(0.6, body.color);
  grad.addColorStop(1, body.color2);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(sx, sy, sr, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(20, 24, 48, 0.3)';
  ctx.beginPath();
  ctx.arc(sx + sr * 0.25, sy - sr * 0.15, sr * 0.22, 0, Math.PI * 2);
  ctx.arc(sx - sr * 0.3, sy + sr * 0.3, sr * 0.16, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(238, 241, 255, 0.5)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(sx, sy, sr, 0, Math.PI * 2);
  ctx.stroke();
}

export function drawStationBody(ctx, body, sx, sy, sr, time) {
  if (!body.known) {
    drawUnknownContact(ctx, sx, sy, sr + 6, time);
    return;
  }
  ctx.save();
  ctx.translate(sx, sy);
  ctx.strokeStyle = body.color;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, sr, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, sr * 0.55, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = body.color;
  ctx.fillRect(-sr * 1.5, -3, sr * 3, 6);
  ctx.fillStyle = '#101736';
  ctx.beginPath();
  ctx.arc(0, 0, sr * 0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = body.color;
  ctx.beginPath();
  ctx.arc(0, 0, sr * 0.16, 0, Math.PI * 2);
  ctx.fill();
  const blink = Math.sin(time * 3) > 0;
  ctx.fillStyle = blink ? '#7dffb0' : 'rgba(125, 255, 176, 0.25)';
  ctx.beginPath();
  ctx.arc(-sr * 1.5, 0, 3.4, 0, Math.PI * 2);
  ctx.arc(sr * 1.5, 0, 3.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawSiteBody(ctx, body, sx, sy, sr, time) {
  if (!body.known) {
    drawUnknownContact(ctx, sx, sy, Math.max(12, sr * 0.7), time);
    return;
  }
  ctx.save();
  ctx.translate(sx, sy);
  if (body.siteType === 'anomaly') {
    for (let i = 0; i < 3; i++) {
      ctx.strokeStyle = hexToRgba(body.color, 0.75 - i * 0.2);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, sr * (0.45 + i * 0.28) + Math.sin(time * 2 + i) * 2, time * (0.6 + i * 0.3), time * (0.6 + i * 0.3) + 4.2);
      ctx.stroke();
    }
    ctx.fillStyle = body.color;
    ctx.beginPath();
    ctx.arc(0, 0, 4, 0, Math.PI * 2);
    ctx.fill();
  } else if (body.siteType === 'beacon') {
    ctx.strokeStyle = body.color;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(0, -sr);
    ctx.lineTo(sr * 0.5, sr * 0.6);
    ctx.lineTo(-sr * 0.5, sr * 0.6);
    ctx.closePath();
    ctx.stroke();
    const pulse = 0.6 + 0.4 * Math.sin(time * 2.6);
    ctx.fillStyle = 'rgba(255, 179, 71, ' + pulse + ')';
    ctx.beginPath();
    ctx.arc(0, -sr * 0.15, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 179, 71, 0.35)';
    ctx.beginPath();
    ctx.arc(0, -sr * 0.15, sr * (0.7 + 0.2 * Math.sin(time * 2.6)), 0, Math.PI * 2);
    ctx.stroke();
  } else if (body.siteType === 'ruin') {
    ctx.strokeStyle = body.color;
    ctx.lineWidth = 2.4;
    ctx.strokeRect(-sr * 0.7, -sr * 0.4, sr * 1.4, sr * 0.8);
    ctx.beginPath();
    ctx.moveTo(-sr * 0.7, -sr * 0.4);
    ctx.lineTo(0, -sr * 0.95);
    ctx.lineTo(sr * 0.7, -sr * 0.4);
    ctx.stroke();
    ctx.fillStyle = body.color;
    ctx.fillRect(-3, -sr * 0.1, 6, sr * 0.5);
  } else {
    ctx.strokeStyle = body.color;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-sr * 0.8, sr * 0.3);
    ctx.lineTo(sr * 0.2, -sr * 0.5);
    ctx.lineTo(sr * 0.85, sr * 0.1);
    ctx.lineTo(sr * 0.3, sr * 0.55);
    ctx.lineTo(-sr * 0.4, sr * 0.5);
    ctx.closePath();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(sr * 0.2, -sr * 0.5);
    ctx.lineTo(sr * 0.55, -sr * 0.95);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawUnknownContact(ctx, sx, sy, sr, time) {
  ctx.save();
  ctx.fillStyle = 'rgba(16, 23, 54, 0.92)';
  ctx.beginPath();
  ctx.arc(sx, sy, sr, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(167, 180, 232, 0.75)';
  ctx.setLineDash([5, 5]);
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(sx, sy, sr + 5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = PALETTE.inkDim;
  ctx.font = '700 ' + Math.max(14, sr) + 'px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('?', sx, sy + 1);
  ctx.restore();
}

export function drawShipBody(ctx, sx, sy, angle, thrusting, boosting, time) {
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(angle);
  if (thrusting) {
    const flameLen = boosting ? 38 + Math.sin(time * 31) * 7 : 27 + Math.sin(time * 27) * 5;
    const glow = ctx.createRadialGradient(-15, 0, 1, -15, 0, flameLen * 0.85);
    glow.addColorStop(0, boosting ? 'rgba(160, 240, 255, 0.55)' : 'rgba(255, 200, 110, 0.55)');
    glow.addColorStop(1, 'rgba(255, 140, 66, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(-15, 0, flameLen * 0.85, 0, Math.PI * 2);
    ctx.fill();
    const flame = ctx.createLinearGradient(-14, 0, -14 - flameLen, 0);
    flame.addColorStop(0, boosting ? '#e6fdff' : '#fff3c4');
    flame.addColorStop(0.45, boosting ? '#38b6e8' : '#ff9a3d');
    flame.addColorStop(1, 'rgba(255, 140, 66, 0)');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(-13, -6);
    ctx.lineTo(-14 - flameLen, 0);
    ctx.lineTo(-13, 6);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 240, 0.9)';
    ctx.beginPath();
    ctx.moveTo(-13, -2.6);
    ctx.lineTo(-14 - flameLen * 0.55, 0);
    ctx.lineTo(-13, 2.6);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#e8eeff';
  ctx.beginPath();
  ctx.moveTo(21, 0);
  ctx.lineTo(7, -7.5);
  ctx.lineTo(-7, -6.5);
  ctx.lineTo(-15, -14.5);
  ctx.lineTo(-17, -4.5);
  ctx.lineTo(-17, 4.5);
  ctx.lineTo(-15, 14.5);
  ctx.lineTo(-7, 6.5);
  ctx.lineTo(7, 7.5);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#101736';
  ctx.lineWidth = 1.7;
  ctx.stroke();
  ctx.fillStyle = '#33509e';
  ctx.beginPath();
  ctx.moveTo(21, 0);
  ctx.lineTo(7, -7.5);
  ctx.lineTo(-2, -5.5);
  ctx.lineTo(4, 0);
  ctx.lineTo(-2, 5.5);
  ctx.lineTo(7, 7.5);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#5f7fd6';
  ctx.beginPath();
  ctx.moveTo(-7, -6.5);
  ctx.lineTo(-15, -14.5);
  ctx.lineTo(-13.5, -5);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-7, 6.5);
  ctx.lineTo(-15, 14.5);
  ctx.lineTo(-13.5, 5);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(16, 23, 54, 0.55)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(12, -4);
  ctx.lineTo(-4, -3);
  ctx.moveTo(12, 4);
  ctx.lineTo(-4, 3);
  ctx.stroke();
  ctx.fillStyle = PALETTE.ember;
  ctx.fillRect(-8, -1.6, 9, 3.2);
  ctx.fillStyle = PALETTE.glass;
  ctx.beginPath();
  ctx.ellipse(10, 0, 6, 3.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.beginPath();
  ctx.ellipse(11.5, -1.2, 2.4, 1.1, -0.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2a2f45';
  ctx.fillRect(-17.5, -3.2, 4.5, 6.4);
  ctx.fillStyle = thrusting ? '#ffd982' : PALETTE.ember;
  ctx.fillRect(-16.5, -2, 3, 4);
  const blink = Math.sin(time * 4) > 0.2;
  ctx.fillStyle = blink ? '#ff5d73' : 'rgba(255, 93, 115, 0.35)';
  ctx.beginPath();
  ctx.arc(-14.5, -13.5, 2.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = blink ? '#7dffb0' : 'rgba(125, 255, 176, 0.35)';
  ctx.beginPath();
  ctx.arc(-14.5, 13.5, 2.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 243, 196, 0.95)';
  ctx.beginPath();
  ctx.arc(19, 0, 1.7, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawBodyLabel(ctx, sx, sy, sr, name, sub, color, above) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = FONT.head;
  ctx.fillStyle = 'rgba(5, 7, 26, 0.72)';
  const w = Math.max(ctx.measureText(name).width, sub ? ctx.measureText(sub).width : 0) + 16;
  const h = sub ? 38 : 22;
  const y = above ? sy - sr - 10 - h : sy + sr + 10;
  ctx.fillRect(sx - w / 2, y, w, h);
  ctx.strokeStyle = 'rgba(51, 80, 158, 0.8)';
  ctx.lineWidth = 1;
  ctx.strokeRect(sx - w / 2, y, w, h);
  ctx.fillStyle = color || PALETTE.ink;
  ctx.fillText(name, sx, y + 16);
  if (sub) {
    ctx.font = FONT.small;
    ctx.fillStyle = PALETTE.inkDim;
    ctx.fillText(sub, sx, y + 32);
  }
  ctx.restore();
}

export function hexToRgba(hex, alpha) {
  const value = hex.replace('#', '');
  const r = parseInt(value.substring(0, 2), 16);
  const g = parseInt(value.substring(2, 4), 16);
  const b = parseInt(value.substring(4, 6), 16);
  return 'rgba(' + r + ', ' + g + ', ' + b + ', ' + alpha + ')';
}

export function lighten(hex, amount) {
  const value = hex.replace('#', '');
  const r = Math.min(255, Math.round(parseInt(value.substring(0, 2), 16) + 255 * amount));
  const g = Math.min(255, Math.round(parseInt(value.substring(2, 4), 16) + 255 * amount));
  const b = Math.min(255, Math.round(parseInt(value.substring(4, 6), 16) + 255 * amount));
  return 'rgb(' + r + ', ' + g + ', ' + b + ')';
}
