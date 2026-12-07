// Expedition atlas view: thirty findings as a specimen wall, with the
// projected grade, mission statistics and fitted upgrades beside it.

import { VIEW_W, VIEW_H, PALETTE, FONT, formatMissionClock } from './config-palette.js';
import { drawPanel, drawBar } from './render-hud.js';
import { scoreAndGrade } from './atlas-log.js';
import { UPGRADE_CATALOG } from './station-economy.js';
import { contractProgress } from './contracts-events.js';

const KIND_COLORS = {
  World: '#7ee8fa',
  Moon: '#cfe8ff',
  Station: '#7dffb0',
  Site: '#ffb347',
  Anomaly: '#b388ff',
  Sample: '#ffd166',
  Feat: '#ff8c42',
};

export function drawAtlasView(ctx, state) {
  ctx.fillStyle = '#070b24';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  drawAtlasHeader(ctx, state);
  drawAtlasGrid(ctx, state);
  drawAtlasLedger(ctx, state);
  drawAtlasFooter(ctx, state);
}

function drawAtlasHeader(ctx, state) {
  drawPanel(ctx, 0, 0, VIEW_W, 56);
  ctx.font = FONT.title;
  ctx.fillStyle = PALETTE.ink;
  ctx.textAlign = 'left';
  ctx.fillText('EXPEDITION ATLAS — THIRTY FINDINGS', 16, 36);
  ctx.font = FONT.mono;
  ctx.fillStyle = PALETTE.violet;
  ctx.textAlign = 'right';
  ctx.fillText(state.atlas.count + ' / ' + state.atlas.total + ' CHARTED', VIEW_W - 16, 24);
  ctx.font = FONT.small;
  ctx.fillStyle = PALETTE.inkDim;
  ctx.fillText(formatMissionClock(state.time) + ' · Tab or Esc to return', VIEW_W - 16, 44);
}

function drawAtlasGrid(ctx, state) {
  const cols = 5;
  const cardW = 172;
  const cardH = 102;
  const gap = 10;
  const startX = 18;
  const startY = 72;
  state.atlas.defs.forEach((def, index) => {
    const col = index % cols;
    const row = Math.floor(index / cols);
    const x = startX + col * (cardW + gap);
    const y = startY + row * (cardH + gap);
    const found = state.atlas.found[def.id];
    const kindColor = KIND_COLORS[def.kind] || PALETTE.ink;
    ctx.fillStyle = found ? 'rgba(16, 32, 66, 0.95)' : 'rgba(10, 14, 38, 0.9)';
    ctx.fillRect(x, y, cardW, cardH);
    ctx.strokeStyle = found ? kindColor : 'rgba(111, 127, 184, 0.45)';
    ctx.lineWidth = found ? 1.8 : 1.1;
    ctx.strokeRect(x, y, cardW, cardH);
    ctx.fillStyle = kindColor;
    ctx.fillRect(x, y, cardW, 5);
    drawAtlasGlyph(ctx, def, x + cardW / 2, y + 38, found, kindColor);
    ctx.font = FONT.small;
    ctx.fillStyle = kindColor;
    ctx.textAlign = 'center';
    ctx.fillText(def.kind.toUpperCase(), x + cardW / 2, y + 66);
    ctx.font = def.name.length > 18 ? FONT.small : FONT.body;
    ctx.fillStyle = found ? PALETTE.ink : PALETTE.inkFaint;
    ctx.fillText(found ? def.name : '— uncharted —', x + cardW / 2, y + 83);
    ctx.font = '600 10px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = found ? PALETTE.good : PALETTE.inkFaint;
    ctx.fillText(found ? 'CHARTED ✓' : def.hint, x + cardW / 2, y + 96);
  });
}

function drawAtlasGlyph(ctx, def, cx, cy, found, color) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = found ? color : 'rgba(111, 127, 184, 0.5)';
  ctx.fillStyle = found ? color : 'rgba(111, 127, 184, 0.35)';
  ctx.lineWidth = 2;
  if (def.kind === 'World') {
    ctx.beginPath();
    ctx.arc(0, 0, 13, 0, Math.PI * 2);
    if (found) ctx.fill();
    else ctx.stroke();
    if (def.id === 'w-vesper') {
      ctx.beginPath();
      ctx.ellipse(0, 0, 21, 6, -0.3, 0, Math.PI * 2);
      ctx.stroke();
    } else if (found) {
      ctx.fillStyle = 'rgba(10, 16, 44, 0.45)';
      ctx.beginPath();
      ctx.arc(-4, -3, 4.5, 0, Math.PI * 2);
      ctx.arc(5, 4, 3.4, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (def.kind === 'Moon') {
    ctx.beginPath();
    ctx.arc(0, 0, 10, 0, Math.PI * 2);
    if (found) ctx.fill();
    else ctx.stroke();
    ctx.beginPath();
    ctx.arc(4, -3, 8, 0, Math.PI * 2);
    ctx.stroke();
  } else if (def.kind === 'Station') {
    ctx.strokeRect(-11, -11, 22, 22);
    ctx.beginPath();
    ctx.arc(0, 0, 4, 0, Math.PI * 2);
    ctx.fill();
  } else if (def.kind === 'Anomaly') {
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(0, 0, 4 + i * 5, 0.6 + i * 1.1, 0.6 + i * 1.1 + 4.4);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(0, 0, 2.2, 0, Math.PI * 2);
    ctx.fill();
  } else if (def.kind === 'Sample') {
    ctx.beginPath();
    ctx.moveTo(0, -13);
    ctx.lineTo(8, 2);
    ctx.lineTo(3, 12);
    ctx.lineTo(-3, 12);
    ctx.lineTo(-8, 2);
    ctx.closePath();
    if (found) ctx.fill();
    else ctx.stroke();
  } else if (def.kind === 'Feat') {
    ctx.beginPath();
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI / 2 + (i * Math.PI * 2) / 5;
      const a2 = a + Math.PI / 5;
      ctx.lineTo(Math.cos(a) * 13, Math.sin(a) * 13);
      ctx.lineTo(Math.cos(a2) * 5.5, Math.sin(a2) * 5.5);
    }
    ctx.closePath();
    if (found) ctx.fill();
    else ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.moveTo(0, -12);
    ctx.lineTo(10, 8);
    ctx.lineTo(-10, 8);
    ctx.closePath();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, -2, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawAtlasLedger(ctx, state) {
  const x = 946;
  const y = 72;
  const w = 316;
  const h = 640;
  drawPanel(ctx, x, y, w, h);
  const result = scoreAndGrade(state);
  ctx.font = FONT.head;
  ctx.fillStyle = PALETTE.glass;
  ctx.textAlign = 'left';
  ctx.fillText('EXPEDITION LEDGER', x + 14, y + 26);
  ctx.font = '700 64px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = PALETTE.emberSoft;
  ctx.textAlign = 'center';
  ctx.fillText(result.grade, x + 62, y + 108);
  ctx.font = FONT.small;
  ctx.fillStyle = PALETTE.inkDim;
  ctx.fillText('PROJECTED GRADE', x + 62, y + 128);
  ctx.font = FONT.mono;
  ctx.fillStyle = PALETTE.ink;
  ctx.textAlign = 'left';
  ctx.fillText('SCORE ' + result.score, x + 130, y + 84);
  ctx.font = FONT.small;
  ctx.fillStyle = PALETTE.inkDim;
  ctx.fillText('Atlas +' + result.atlasPoints + ' · Contracts +' + result.contractPoints, x + 130, y + 104);
  ctx.fillText('Data +' + result.dataPoints + ' · Credits +' + result.creditPoints, x + 130, y + 121);
  let cy = y + 152;
  drawBar(ctx, x + 14, cy, w - 28, 15, state.atlas.count / state.atlas.total, PALETTE.violet, 'ATLAS', state.atlas.count + '/' + state.atlas.total);
  cy += 42;
  ctx.font = FONT.head;
  ctx.fillStyle = PALETTE.emberSoft;
  ctx.textAlign = 'left';
  ctx.fillText('MISSION STATISTICS', x + 14, cy);
  cy += 24;
  ctx.font = FONT.monoSmall;
  ctx.fillStyle = PALETTE.ink;
  const stats = [
    ['Mission time', formatMissionClock(state.time)],
    ['Data gathered', Math.round(state.data)],
    ['Credits', Math.round(state.ship.credits)],
    ['Samples collected', state.stats.samplesCollected],
    ['Samples sold for', state.stats.sampleCredits + ' CR'],
    ['Landings', state.stats.landings],
    ['Scans fired', state.stats.scansFired],
    ['Fuel burned', Math.round(state.stats.fuelBurned)],
    ['Anomalies entered', state.stats.anomaliesEntered],
    ['Contracts done', state.contracts.done + '/6'],
  ];
  for (const [label, value] of stats) {
    ctx.fillStyle = PALETTE.inkDim;
    ctx.textAlign = 'left';
    ctx.fillText(label, x + 14, cy);
    ctx.fillStyle = PALETTE.ink;
    ctx.textAlign = 'right';
    ctx.fillText(String(value), x + w - 14, cy);
    ctx.textAlign = 'left';
    cy += 17;
  }
  cy += 8;
  ctx.font = FONT.head;
  ctx.fillStyle = PALETTE.glass;
  ctx.fillText('UPGRADES FITTED', x + 14, cy);
  cy += 22;
  ctx.font = FONT.body;
  for (const item of UPGRADE_CATALOG) {
    const owned = state.ship.upgrades[item.id];
    ctx.fillStyle = owned ? PALETTE.good : PALETTE.inkFaint;
    ctx.fillText((owned ? '✓ ' : '· ') + item.name, x + 14, cy);
    ctx.font = FONT.small;
    ctx.fillStyle = PALETTE.inkDim;
    ctx.fillText(owned ? item.blurb : item.price + ' CR at a station', x + 30, cy + 13);
    ctx.font = FONT.body;
    cy += 30;
  }
  cy += 4;
  const progress = contractProgress(state);
  ctx.font = FONT.head;
  ctx.fillStyle = PALETTE.emberSoft;
  ctx.fillText('CURRENT CONTRACT', x + 14, cy);
  cy += 22;
  ctx.font = FONT.body;
  ctx.fillStyle = PALETTE.ink;
  if (progress) {
    ctx.fillText(progress.def.title, x + 14, cy);
    cy += 18;
    ctx.font = FONT.small;
    ctx.fillStyle = PALETTE.inkDim;
    ctx.fillText(progress.def.text + ' (' + progress.value + '/' + progress.target + ')', x + 14, cy);
  } else {
    ctx.fillText('All contracts fulfilled.', x + 14, cy);
  }
}

function drawAtlasFooter(ctx, state) {
  drawPanel(ctx, 0, VIEW_H - 44, VIEW_W, 44);
  ctx.font = FONT.body;
  ctx.fillStyle = PALETTE.inkDim;
  ctx.textAlign = 'left';
  const missing = state.atlas.total - state.atlas.count;
  ctx.fillText(missing === 0 ? 'The atlas is complete — the Wake is drawn in full.' : missing + ' findings still uncharted. Every hint above is a course worth plotting.', 16, VIEW_H - 17);
  ctx.textAlign = 'right';
  ctx.fillStyle = PALETTE.ink;
  ctx.fillText('Tab / Esc — back to flight', VIEW_W - 16, VIEW_H - 17);
}
