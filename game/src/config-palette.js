// Configuration and survey-instrument palette: every tuning number lives
// here, in deep indigo, ember orange and glass cyan.

export const VIEW_W = 1280;
export const VIEW_H = 800;
export const WORLD_W = 4600;
export const WORLD_H = 3300;
export const MISSION_SECONDS = 720;

export const STAR_PHASES = [
  { id: 'bright', label: 'BRIGHT', until: 240, radiation: 520, glow: 1.0 },
  { id: 'dimming', label: 'DIMMING', until: 420, radiation: 820, glow: 0.78 },
  { id: 'dusk', label: 'DUSK', until: 600, radiation: 1120, glow: 0.52 },
  { id: 'eclipse', label: 'ECLIPSE', until: MISSION_SECONDS, radiation: 1500, glow: 0.22 },
];

export const SHIP_TUNING = {
  thrustAccel: 150,
  boostAccel: 300,
  reverseAccel: 70,
  turnRate: 3.4,
  brakeDamping: 2.6,
  driftDamping: 0.015,
  maxSpeed: 340,
  fuelPerThrustSecond: 1.55,
  fuelPerBoostSecond: 4.4,
  startFuel: 100,
  startHull: 100,
  startEnergy: 100,
  energyRegen: 5,
  scanCost: 24,
  scanRange: 780,
  scanRangeUpgraded: 1180,
  landRange: 120,
  landMaxSpeed: 130,
  dockRange: 110,
  rescueCost: 150,
};

export const SURFACE_TUNING = {
  length: 6400,
  roverAccel: 260,
  roverMaxSpeed: 240,
  roverGravity: 900,
  o2Seconds: 150,
  collectRange: 46,
  liftRange: 90,
};

export const PALETTE = {
  spaceDeep: '#070b24',
  spaceMid: '#0d1440',
  panel: 'rgba(13, 20, 52, 0.88)',
  panelSolid: '#101736',
  panelEdge: '#33509e',
  ink: '#eef1ff',
  inkDim: '#a7b4e8',
  inkFaint: '#6f7fb8',
  ember: '#ff8c42',
  emberSoft: '#ffb347',
  glass: '#7ee8fa',
  glassDeep: '#38b6e8',
  good: '#7dffb0',
  warn: '#ffd166',
  danger: '#ff5d73',
  violet: '#b388ff',
};

export const FONT = {
  title: '700 26px "Segoe UI", system-ui, sans-serif',
  head: '700 15px "Segoe UI", system-ui, sans-serif',
  body: '600 14px "Segoe UI", system-ui, sans-serif',
  small: '600 12px "Segoe UI", system-ui, sans-serif',
  tiny: '600 11px "Segoe UI", system-ui, sans-serif',
  mono: '700 14px "Consolas", "Menlo", monospace',
  monoSmall: '700 12px "Consolas", "Menlo", monospace',
};

export function clampValue(value, low, high) {
  return value < low ? low : value > high ? high : value;
}

export function lerpValue(a, b, t) {
  return a + (b - a) * t;
}

export function distanceBetween(ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  return Math.sqrt(dx * dx + dy * dy);
}

export function angleDifference(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

export function formatMissionClock(seconds) {
  const whole = Math.max(0, Math.floor(seconds));
  const mm = String(Math.floor(whole / 60)).padStart(2, '0');
  const ss = String(whole % 60).padStart(2, '0');
  return 'T+' + mm + ':' + ss;
}

export function starPhaseAt(seconds) {
  for (const phase of STAR_PHASES) {
    if (seconds < phase.until) return phase;
  }
  return STAR_PHASES[STAR_PHASES.length - 1];
}

export function radiationRadiusAt(seconds) {
  const phase = starPhaseAt(seconds);
  const index = STAR_PHASES.indexOf(phase);
  const prev = index === 0 ? 380 : STAR_PHASES[index - 1].radiation;
  const spanStart = index === 0 ? 0 : STAR_PHASES[index - 1].until;
  const t = clampValue((seconds - spanStart) / Math.max(1, phase.until - spanStart), 0, 1);
  return lerpValue(prev, phase.radiation, t);
}
