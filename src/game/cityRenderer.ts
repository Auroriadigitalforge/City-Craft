import {
  BUILDING_MAP,
  FESTIVAL_MAP,
  GRID_SIZE,
  LAND_PARCELS,
  NATURAL_WATER_CELLS,
  getRotatedFootprint,
  isCellUnlocked,
  isNaturalWaterCell,
} from './catalog';
import { validatePlacement } from './saveManager';
import type {
  BuildingInstance,
  GameState,
  GridPos,
  RoadTile,
  Rotation,
  WeatherType,
} from './types';

export const TILE_W = 86;
export const TILE_H = 43;

export interface CameraState {
  x: number; // world offset x (in CSS px at zoom 1)
  y: number; // world offset y
  zoom: number;
}

export interface FloatingPop {
  id: string;
  gx: number;
  gy: number;
  text: string;
  createdAt: number;
  color: string;
}

export interface CityRenderInput {
  state: GameState;
  camera: CameraState;
  hoverCell: GridPos | null;
  selectedBuildingId: string | null;
  buildDefId: string | null;
  buildRotation: Rotation;
  movingBuildingId: string | null;
  moveRotation: Rotation;
  floatingPops: FloatingPop[];
  weather: WeatherType;
  timeSec: number;
  /** Ambient pan mode for title screen */
  isTitleBackdrop?: boolean;
}

interface BlossomParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  depth: number; // 0.5 far .. 1.3 near
  alpha: number;
  rot: number;
  vrot: number;
  swaySeed: number;
  color: string;
}

interface RainDrop {
  x: number;
  y: number;
  speed: number;
  len: number;
  depth: number;
  alpha: number;
}

interface RainSplash {
  x: number;
  y: number;
  age: number;
  maxAge: number;
  radius: number;
}

interface SunMote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  phase: number;
}

interface RoadVehicle {
  gx: number;
  gy: number;
  prevX: number;
  prevY: number;
  nextX: number;
  nextY: number;
  t: number;
  speed: number;
  color: string;
  accent: string;
  kind: 'sedan' | 'van' | 'taxi';
}

interface TownPerson {
  gx: number;
  gy: number;
  prevX: number;
  prevY: number;
  nextX: number;
  nextY: number;
  t: number;
  speed: number;
  shirt: string;
  hat: string;
  skin: string;
  sideOffset: number;
  bobPhase: number;
}

interface SkyLantern {
  x: number;
  y: number;
  speed: number;
  size: number;
  swaySeed: number;
  color: string;
}

interface ConfettiPiece {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vrot: number;
  color: string;
  size: number;
}

const blossomPool: BlossomParticle[] = [];
const rainPool: RainDrop[] = [];
const splashPool: RainSplash[] = [];
const motePool: SunMote[] = [];
const vehiclePool: RoadVehicle[] = [];
const peoplePool: TownPerson[] = [];
const lanternPool: SkyLantern[] = [];
const confettiPool: ConfettiPiece[] = [];
let poolsInit = false;
let lastRenderTimeSec = 0;
let lastRoadSignature = '';

function ensureAtmosphericPools() {
  if (poolsInit) return;
  poolsInit = true;
  const petalColors = ['#FFD4E6', '#F9A9CA', '#FFEBF3', '#F58AB8'];
  for (let i = 0; i < 58; i++) {
    const depth = 0.55 + Math.random() * 0.78;
    blossomPool.push({
      x: Math.random(),
      y: Math.random(),
      vx: 0.022 + Math.random() * 0.028 * depth,
      vy: 0.03 + Math.random() * 0.042 * depth,
      size: (3.2 + Math.random() * 3.2) * depth,
      depth,
      alpha: 0.45 + depth * 0.36,
      rot: Math.random() * Math.PI * 2,
      vrot: (Math.random() - 0.5) * 2.8,
      swaySeed: Math.random() * Math.PI * 2,
      color: petalColors[i % petalColors.length],
    });
  }
  for (let i = 0; i < 110; i++) {
    const depth = 0.5 + Math.random() * 0.85;
    rainPool.push({
      x: Math.random(),
      y: Math.random(),
      speed: 0.88 + depth * 0.72,
      len: 12 + depth * 18,
      depth,
      alpha: 0.22 + depth * 0.34,
    });
  }
  for (let i = 0; i < 38; i++) {
    motePool.push({
      x: Math.random(),
      y: Math.random(),
      vx: (Math.random() - 0.5) * 0.012,
      vy: -0.008 - Math.random() * 0.012,
      size: 1.4 + Math.random() * 2.4,
      phase: Math.random() * Math.PI * 2,
    });
  }
  const lanternColors = ['#FFD87A', '#FFB385', '#FFA8C8', '#FFF2B2'];
  for (let i = 0; i < 20; i++) {
    lanternPool.push({
      x: 0.08 + Math.random() * 0.84,
      y: Math.random(),
      speed: 0.032 + Math.random() * 0.035,
      size: 7 + Math.random() * 6,
      swaySeed: Math.random() * Math.PI * 2,
      color: lanternColors[i % lanternColors.length],
    });
  }
  const confettiColors = ['#E85D4A', '#F5B83D', '#2A85D8', '#1CA97A', '#FF8FBE', '#FFF7D4'];
  for (let i = 0; i < 48; i++) {
    confettiPool.push({
      x: Math.random(),
      y: Math.random(),
      vx: (Math.random() - 0.5) * 0.04,
      vy: 0.045 + Math.random() * 0.055,
      rot: Math.random() * Math.PI * 2,
      vrot: (Math.random() - 0.5) * 7,
      color: confettiColors[i % confettiColors.length],
      size: 3 + Math.random() * 3.5,
    });
  }
}

function pickNextRoadNeighbor(
  x: number,
  y: number,
  prevX: number,
  prevY: number,
  roadSet: Set<string>
): { x: number; y: number } {
  const dirs = [
    { x: x + 1, y },
    { x: x - 1, y },
    { x, y: y + 1 },
    { x, y: y - 1 },
  ].filter((d) => roadSet.has(`${d.x},${d.y}`));
  if (dirs.length === 0) return { x, y };
  const forward = dirs.filter((d) => !(d.x === prevX && d.y === prevY));
  const candidates = forward.length > 0 ? forward : dirs;
  return candidates[Math.floor(Math.random() * candidates.length)];
}

function syncRoadEntities(roads: RoadTile[], roadSet: Set<string>, buildingCount: number) {
  const sig = `${roads.length}:${buildingCount}`;
  if (roads.length < 2) {
    vehiclePool.length = 0;
    peoplePool.length = 0;
    lastRoadSignature = sig;
    return;
  }
  const desiredVehicles = Math.min(8, Math.max(2, Math.floor(roads.length / 3)));
  const desiredPeople = Math.min(18, Math.max(5, Math.floor(roads.length * 0.8 + buildingCount * 0.6)));

  if (lastRoadSignature !== sig || vehiclePool.length !== desiredVehicles) {
    lastRoadSignature = sig;
    const carPalette: Array<{ color: string; accent: string; kind: 'sedan' | 'van' | 'taxi' }> = [
      { color: '#D94B43', accent: '#FFE9E6', kind: 'sedan' },
      { color: '#2F7EC4', accent: '#DCEEFF', kind: 'sedan' },
      { color: '#F2B830', accent: '#2E2A22', kind: 'taxi' },
      { color: '#F4F1E8', accent: '#E85D4A', kind: 'van' },
      { color: '#279B74', accent: '#E2F7EE', kind: 'sedan' },
      { color: '#E8853A', accent: '#FFF1E0', kind: 'van' },
    ];
    while (vehiclePool.length < desiredVehicles) {
      const start = roads[Math.floor(Math.random() * roads.length)];
      const next = pickNextRoadNeighbor(start.gx, start.gy, -99, -99, roadSet);
      const pal = carPalette[vehiclePool.length % carPalette.length];
      vehiclePool.push({
        gx: start.gx,
        gy: start.gy,
        prevX: start.gx,
        prevY: start.gy,
        nextX: next.x,
        nextY: next.y,
        t: Math.random(),
        speed: 0.58 + Math.random() * 0.36,
        ...pal,
      });
    }
    if (vehiclePool.length > desiredVehicles) vehiclePool.length = desiredVehicles;

    const shirts = ['#E85D4A', '#2A85D8', '#1CA97A', '#EDA116', '#8F5BD1', '#DF4F93', '#F4F0E6'];
    const skins = ['#F2C9A5', '#DFAC85', '#C28A62', '#8D5B3C', '#F7D8BA'];
    const hats = ['#3B4C5E', '#D9A74A', '#8C4E32', '#F26C82', '#2E6A56'];
    while (peoplePool.length < desiredPeople) {
      const start = roads[Math.floor(Math.random() * roads.length)];
      const next = pickNextRoadNeighbor(start.gx, start.gy, -99, -99, roadSet);
      const idx = peoplePool.length;
      peoplePool.push({
        gx: start.gx,
        gy: start.gy,
        prevX: start.gx,
        prevY: start.gy,
        nextX: next.x,
        nextY: next.y,
        t: Math.random(),
        speed: 0.24 + Math.random() * 0.22,
        shirt: shirts[idx % shirts.length],
        hat: hats[(idx * 3) % hats.length],
        skin: skins[idx % skins.length],
        sideOffset: idx % 2 === 0 ? 14 : -14,
        bobPhase: Math.random() * Math.PI * 2,
      });
    }
    if (peoplePool.length > desiredPeople) peoplePool.length = desiredPeople;
  }
}

function stepRoadEntities(dt: number, roadSet: Set<string>) {
  for (const v of vehiclePool) {
    if (!roadSet.has(`${v.nextX},${v.nextY}`)) {
      const fallback = pickNextRoadNeighbor(v.prevX, v.prevY, -99, -99, roadSet);
      v.nextX = fallback.x;
      v.nextY = fallback.y;
      v.t = 0;
    }
    v.t += v.speed * dt;
    if (v.t >= 1) {
      const arrivedX = v.nextX;
      const arrivedY = v.nextY;
      const chosen = pickNextRoadNeighbor(arrivedX, arrivedY, v.prevX, v.prevY, roadSet);
      v.prevX = arrivedX;
      v.prevY = arrivedY;
      v.nextX = chosen.x;
      v.nextY = chosen.y;
      v.t = v.t - 1;
    }
    v.gx = v.prevX + (v.nextX - v.prevX) * v.t;
    v.gy = v.prevY + (v.nextY - v.prevY) * v.t;
  }

  for (const p of peoplePool) {
    if (!roadSet.has(`${p.nextX},${p.nextY}`)) {
      const fallback = pickNextRoadNeighbor(p.prevX, p.prevY, -99, -99, roadSet);
      p.nextX = fallback.x;
      p.nextY = fallback.y;
      p.t = 0;
    }
    p.t += p.speed * dt;
    if (p.t >= 1) {
      const arrivedX = p.nextX;
      const arrivedY = p.nextY;
      const chosen = pickNextRoadNeighbor(arrivedX, arrivedY, p.prevX, p.prevY, roadSet);
      p.prevX = arrivedX;
      p.prevY = arrivedY;
      p.nextX = chosen.x;
      p.nextY = chosen.y;
      p.t = p.t - 1;
    }
    p.gx = p.prevX + (p.nextX - p.prevX) * p.t;
    p.gy = p.prevY + (p.nextY - p.prevY) * p.t;
  }
}

function drawNaturalWaterTile(
  ctx: CanvasRenderingContext2D,
  gx: number,
  gy: number,
  kind: 'river' | 'lake',
  timeSec: number,
  nightFactor: number,
  reduced: boolean
) {
  const pos = gridToWorld(gx, gy);
  const cx = pos.x;
  const cy = pos.y + TILE_H / 2;

  // Recessed rocky sandy embankment rim
  drawDiamond(ctx, pos.x, pos.y, TILE_W + 2, TILE_H + 1);
  ctx.fillStyle = '#A9926E';
  ctx.fill();

  drawDiamond(ctx, pos.x, pos.y + 1.5, TILE_W - 2, TILE_H - 1);
  const waterTop =
    nightFactor > 0.55
      ? kind === 'lake'
        ? '#1C5B85'
        : '#216796'
      : kind === 'lake'
        ? '#2F9FD1'
        : '#3DAFD9';
  const waterDeep = nightFactor > 0.55 ? '#123D5D' : '#1F7FB0';
  const wg = ctx.createLinearGradient(cx - 24, cy - 12, cx + 24, cy + 12);
  wg.addColorStop(0, waterTop);
  wg.addColorStop(1, waterDeep);
  ctx.fillStyle = wg;
  ctx.fill();

  // Animated sparkling flow ripples & caustics
  const waveShift = reduced ? 0 : Math.sin(timeSec * 2.8 + gx * 1.4 + gy * 1.1) * 4;
  ctx.strokeStyle =
    nightFactor > 0.55 ? 'rgba(170, 224, 255, 0.28)' : 'rgba(235, 252, 255, 0.48)';
  ctx.lineWidth = 1.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - 14 + waveShift, cy - 3);
  ctx.quadraticCurveTo(cx - 4 + waveShift, cy - 6, cx + 6 + waveShift, cy - 3);
  ctx.moveTo(cx - 6 - waveShift * 0.6, cy + 5);
  ctx.quadraticCurveTo(cx + 4 - waveShift * 0.6, cy + 8, cx + 14 - waveShift * 0.6, cy + 5);
  ctx.stroke();

  // Tiny edge reeds & lily pads for organic realism
  const h = tileHash(gx, gy, 17);
  if (h > 0.62) {
    ctx.fillStyle = '#4E9E58';
    ctx.beginPath();
    ctx.ellipse(cx + 12, cy + 3, 5.2, 2.8, 0.2, 0.2, Math.PI * 1.9);
    ctx.fill();
    if (h > 0.82) {
      ctx.fillStyle = '#F7A8C2';
      ctx.beginPath();
      ctx.arc(cx + 12, cy + 2, 2.1, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (h < 0.28) {
    const sway = reduced ? 0 : Math.sin(timeSec * 2.2 + gx) * 1.6;
    ctx.strokeStyle = '#537E44';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(cx - 22, cy + 2);
    ctx.lineTo(cx - 24 + sway, cy - 9);
    ctx.moveTo(cx - 19, cy + 4);
    ctx.lineTo(cx - 18 + sway * 0.8, cy - 8);
    ctx.stroke();
  }
}

function drawVehicleSprite(
  ctx: CanvasRenderingContext2D,
  v: RoadVehicle,
  nightFactor: number
) {
  const from = gridToWorld(v.prevX + 0.5, v.prevY + 0.5);
  const to = gridToWorld(v.nextX + 0.5, v.nextY + 0.5);
  const pos = gridToWorld(v.gx + 0.5, v.gy + 0.5);

  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const len = Math.hypot(dx, dy) || 1;
  // Offset slightly into right-hand driving lane
  const laneX = (-dy / len) * 6;
  const laneY = (dx / len) * 4;
  const x = pos.x + laneX;
  const y = pos.y + laneY;
  const facingRight = dx >= 0;

  ctx.save();
  ctx.translate(x, y);

  // Soft vehicle ground shadow
  ctx.fillStyle = 'rgba(18, 28, 36, 0.34)';
  ctx.beginPath();
  ctx.ellipse(2, 5, 11.5, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Warm headlight cone beams at dusk/night
  if (nightFactor > 0.32) {
    const beamDir = facingRight ? 1 : -1;
    const beamY = dy >= 0 ? 4 : -4;
    const grad = ctx.createLinearGradient(beamDir * 8, beamY * 0.2, beamDir * 34, beamY * 2.2);
    grad.addColorStop(0, `rgba(255, 244, 178, ${(nightFactor * 0.55).toFixed(3)})`);
    grad.addColorStop(1, 'rgba(255, 244, 178, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(beamDir * 8, beamY * 0.2 - 3);
    ctx.lineTo(beamDir * 34, beamY * 2.2 - 10);
    ctx.lineTo(beamDir * 34, beamY * 2.2 + 10);
    ctx.lineTo(beamDir * 8, beamY * 0.2 + 3);
    ctx.closePath();
    ctx.fill();
  }

  ctx.scale(facingRight ? 1 : -1, 1);

  // Tiny wheels
  ctx.fillStyle = '#222A33';
  ctx.beginPath();
  ctx.arc(-6, 3.5, 2.7, 0, Math.PI * 2);
  ctx.arc(6, 3.5, 2.7, 0, Math.PI * 2);
  ctx.fill();

  // Lower chassis
  ctx.fillStyle = v.color;
  ctx.beginPath();
  ctx.roundRect(-10.5, -4, 21, 7.2, 2.5);
  ctx.fill();

  // Cabin / Roof
  if (v.kind === 'van') {
    ctx.fillStyle = v.color;
    ctx.beginPath();
    ctx.roundRect(-9.5, -10.5, 16, 7.5, [2.5, 3.5, 0, 0]);
    ctx.fill();
    ctx.fillStyle = v.accent;
    ctx.fillRect(-7.5, -7.8, 7, 3.2);
  } else {
    ctx.fillStyle = v.color;
    ctx.beginPath();
    ctx.roundRect(-6, -9.2, 12, 6, [3, 3, 0, 0]);
    ctx.fill();
    if (v.kind === 'taxi') {
      ctx.fillStyle = '#FFF5CC';
      ctx.fillRect(-2, -11, 4, 2.2);
    }
  }

  // Glossy windshield highlight
  ctx.fillStyle = nightFactor > 0.45 ? '#FFE599' : '#BFE8FF';
  ctx.fillRect(1.5, -8.2, 4.8, 3.8);
  ctx.fillStyle = '#92C7E8';
  ctx.fillRect(-4.6, -8.2, 4.4, 3.8);

  // Tiny headlight & taillight dots
  ctx.fillStyle = '#FFF4B0';
  ctx.fillRect(9.2, -1.8, 1.8, 2.2);
  ctx.fillStyle = '#E83F38';
  ctx.fillRect(-10.8, -1.8, 1.6, 2.2);

  ctx.restore();
}

function drawTownPerson(
  ctx: CanvasRenderingContext2D,
  p: TownPerson,
  timeSec: number,
  festive: boolean,
  reduced: boolean
) {
  const from = gridToWorld(p.prevX + 0.5, p.prevY + 0.5);
  const to = gridToWorld(p.nextX + 0.5, p.nextY + 0.5);
  const pos = gridToWorld(p.gx + 0.5, p.gy + 0.5);

  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const len = Math.hypot(dx, dy) || 1;
  // Walk along sidewalk edge
  const sx = (-dy / len) * (p.sideOffset * 0.68);
  const sy = (dx / len) * (p.sideOffset * 0.42);
  const hop = reduced
    ? 0
    : festive
      ? Math.abs(Math.sin(timeSec * 8 + p.bobPhase)) * 4.5
      : Math.abs(Math.sin(timeSec * 6.5 + p.bobPhase)) * 1.8;

  const x = pos.x + sx;
  const y = pos.y + sy;

  ctx.save();
  ctx.translate(x, y);

  // Shadow
  ctx.fillStyle = 'rgba(18, 28, 36, 0.25)';
  ctx.beginPath();
  ctx.ellipse(1, 2, 3.5, 1.7, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.translate(0, -hop);
  // Legs
  const stride = reduced ? 0 : Math.sin(timeSec * 7 + p.bobPhase) * 1.8;
  ctx.strokeStyle = '#2B3746';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-1, -1.5);
  ctx.lineTo(-1 - stride, 1.5);
  ctx.moveTo(1, -1.5);
  ctx.lineTo(1 + stride, 1.5);
  ctx.stroke();

  // Torso jacket
  ctx.fillStyle = p.shirt;
  ctx.beginPath();
  ctx.roundRect(-2.6, -7.5, 5.2, 6.4, 2);
  ctx.fill();

  // Festive cheering arm
  if (festive && !reduced) {
    ctx.strokeStyle = p.shirt;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(2.2, -6);
    ctx.lineTo(4.2, -10.5);
    ctx.stroke();
  }

  // Head
  ctx.fillStyle = p.skin;
  ctx.beginPath();
  ctx.arc(0, -10, 2.5, 0, Math.PI * 2);
  ctx.fill();

  // Hair / sun hat
  ctx.fillStyle = p.hat;
  ctx.beginPath();
  ctx.arc(0, -11, 2.5, Math.PI, 0);
  ctx.fill();

  ctx.restore();
}

function drawAnimals(
  ctx: CanvasRenderingContext2D,
  state: GameState,
  timeSec: number,
  reduced: boolean
) {
  // 1) Golden ducks gliding peacefully on natural Crystal Lake & brook
  const duckSpots = [
    { gx: 9.8, gy: 6.8, rx: 0.42, ry: 0.38, speed: 0.42, phase: 0 },
    { gx: 10.6, gy: 7.5, rx: 0.35, ry: 0.42, speed: 0.36, phase: 2.1 },
    { gx: 1.5, gy: 7.6, rx: 0.28, ry: 0.46, speed: 0.34, phase: 1.1 },
  ];
  for (const d of duckSpots) {
    const a = reduced ? d.phase : timeSec * d.speed + d.phase;
    const p = gridToWorld(d.gx + Math.cos(a) * d.rx, d.gy + Math.sin(a) * d.ry);
    const dir = -Math.sin(a) >= 0 ? 1 : -1;
    ctx.save();
    ctx.translate(p.x, p.y);
    // Ripple ring
    ctx.strokeStyle = 'rgba(235, 252, 255, 0.42)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(0, 2, 7, 2.8, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.scale(dir, 1);
    ctx.fillStyle = '#FFFDF5';
    ctx.beginPath();
    ctx.ellipse(0, 0, 4.2, 2.4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2B7A54';
    ctx.beginPath();
    ctx.arc(3.2, -2.5, 2.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#F5A623';
    ctx.fillRect(4.8, -2.8, 2.4, 1.3);
    ctx.restore();
  }

  // 2) Fluffy white sheep grazing on open meadow edges
  const sheepSpots = [
    { gx: 7.8, gy: 7.6, seed: 0.2 },
    { gx: 8.3, gy: 7.2, seed: 1.8 },
    { gx: 3.6, gy: 7.7, seed: 3.4 },
    { gx: 4.5, gy: 1.5, seed: 0.9 },
  ];
  for (const sh of sheepSpots) {
    const unlocked = isCellUnlocked(Math.floor(sh.gx), Math.floor(sh.gy), state.unlockedParcels);
    if (!unlocked && sh.gy < 3) continue;
    const wanderX = reduced ? 0 : Math.sin(timeSec * 0.55 + sh.seed) * 0.22;
    const wanderY = reduced ? 0 : Math.cos(timeSec * 0.42 + sh.seed) * 0.14;
    const p = gridToWorld(sh.gx + wanderX, sh.gy + wanderY);
    const graze = reduced ? 0 : Math.sin(timeSec * 2.2 + sh.seed) > 0.65 ? 2 : 0;
    const dir = Math.cos(timeSec * 0.55 + sh.seed) >= 0 ? 1 : -1;

    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.fillStyle = 'rgba(20, 42, 22, 0.24)';
    ctx.beginPath();
    ctx.ellipse(2, 2.5, 6.2, 2.8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.scale(dir, 1);
    ctx.fillStyle = '#3B342E';
    ctx.fillRect(-3.4, -1, 1.4, 3.6);
    ctx.fillRect(1.8, -1, 1.4, 3.6);
    ctx.fillStyle = '#FBF7EE';
    ctx.beginPath();
    ctx.arc(-2.5, -3.5, 3.4, 0, Math.PI * 2);
    ctx.arc(0.5, -4.2, 3.8, 0, Math.PI * 2);
    ctx.arc(3.2, -3.2, 3.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#4A4038';
    ctx.beginPath();
    ctx.ellipse(5.5, -3.2 + graze, 2.4, 1.9, 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 3) Friendly golden pup trotting near the starter cottage
  const pupA = reduced ? 0 : timeSec * 1.15;
  const pupPos = gridToWorld(4.2 + Math.sin(pupA) * 0.45, 5.2 + Math.cos(pupA * 0.8) * 0.25);
  const pupDir = Math.cos(pupA) >= 0 ? 1 : -1;
  ctx.save();
  ctx.translate(pupPos.x, pupPos.y);
  ctx.scale(pupDir, 1);
  ctx.fillStyle = 'rgba(20, 38, 22, 0.24)';
  ctx.beginPath();
  ctx.ellipse(0, 2, 4.5, 1.8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#C98A42';
  ctx.beginPath();
  ctx.roundRect(-3.8, -3.8, 7.6, 4.2, 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(4, -4.5, 2.2, 0, Math.PI * 2);
  ctx.fill();
  const tailWag = reduced ? 0 : Math.sin(timeSec * 12) * 2.2;
  ctx.strokeStyle = '#B87732';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-3.6, -2.8);
  ctx.lineTo(-6.2, -5.8 + tailWag);
  ctx.stroke();
  ctx.restore();

  // 4) Fluttering butterflies near cherry parks and flower beds
  if (!reduced) {
    const bColors = ['#FFD859', '#FF9EC4', '#9AE4FF'];
    const flora = state.buildings.filter(
      (b) => b.defId === 'cherry_park' || b.defId === 'flower_bed' || b.defId === 'glasshouse'
    );
    flora.slice(0, 6).forEach((b, i) => {
      const p = gridToWorld(b.gx + 0.5, b.gy + 0.5);
      for (let j = 0; j < 2; j++) {
        const phase = timeSec * 2.4 + i * 1.7 + j * 3.1;
        const bx = p.x + Math.cos(phase * 0.7) * 22;
        const by = p.y - 18 + Math.sin(phase * 1.1) * 9;
        const wing = Math.abs(Math.sin(phase * 6)) * 3.5;
        ctx.fillStyle = bColors[(i + j) % bColors.length];
        ctx.beginPath();
        ctx.ellipse(bx - 2, by, wing, 2, -0.4, 0, Math.PI * 2);
        ctx.ellipse(bx + 2, by, wing, 2, 0.4, 0, Math.PI * 2);
        ctx.fill();
      }
    });
  }
}

function drawFestivalDecor(
  ctx: CanvasRenderingContext2D,
  state: GameState,
  timeSec: number,
  reduced: boolean
) {
  const active = state.activeFestival;
  if (!active || Date.now() >= active.endsAt) return;
  const def = FESTIVAL_MAP[active.id];
  if (!def) return;

  // Festive overhead fairy light & bunting festoons strung between road tiles
  const roads = state.roads;
  const pairs: Array<[RoadTile, RoadTile]> = [];
  for (let i = 0; i < roads.length; i++) {
    const a = roads[i];
    const b = roads.find((r) => r.gx === a.gx + 1 && r.gy === a.gy);
    if (b) pairs.push([a, b]);
  }
  ctx.save();
  for (const [a, b] of pairs.slice(0, 12)) {
    const p1 = gridToWorld(a.gx + 0.5, a.gy + 0.5);
    const p2 = gridToWorld(b.gx + 0.5, b.gy + 0.5);
    const midX = (p1.x + p2.x) / 2;
    const midY = (p1.y + p2.y) / 2 - 18;
    const y1 = p1.y - 26;
    const y2 = p2.y - 26;

    // Subtle timber light poles
    ctx.strokeStyle = '#5B4028';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(p1.x, p1.y);
    ctx.lineTo(p1.x, y1);
    ctx.moveTo(p2.x, p2.y);
    ctx.lineTo(p2.x, y2);
    ctx.stroke();

    // Hanging garland wire
    ctx.strokeStyle = 'rgba(72, 56, 40, 0.72)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(p1.x, y1);
    ctx.quadraticCurveTo(midX, midY, p2.x, y2);
    ctx.stroke();

    // Glowing lantern bulbs or bunting flags
    for (let k = 1; k <= 3; k++) {
      const t = k / 4;
      const lx = (1 - t) * (1 - t) * p1.x + 2 * (1 - t) * t * midX + t * t * p2.x;
      const ly = (1 - t) * (1 - t) * y1 + 2 * (1 - t) * t * midY + t * t * y2;
      const col = def.bannerColors[(k + a.gx) % def.bannerColors.length];
      if (def.effectStyle === 'fair') {
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.moveTo(lx - 3.5, ly);
        ctx.lineTo(lx + 3.5, ly);
        ctx.lineTo(lx, ly + 6.5);
        ctx.closePath();
        ctx.fill();
      } else {
        const pulse = reduced ? 1 : 0.78 + 0.22 * Math.sin(timeSec * 4.5 + k * 1.4 + a.gx);
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc(lx, ly + 2.5, 3.2 * pulse, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255, 240, 175, 0.35)';
        ctx.beginPath();
        ctx.arc(lx, ly + 2.5, 6.5 * pulse, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  ctx.restore();
}

function drawSakuraPetal(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  rot: number,
  tumble: number,
  color: string,
  alpha: number
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.scale(1, Math.max(0.28, Math.abs(Math.cos(tumble))));
  ctx.globalAlpha = alpha;

  // Delicate notched cherry-blossom petal shape
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, -size * 0.9);
  ctx.bezierCurveTo(size * 0.95, -size * 0.55, size * 0.85, size * 0.55, 0, size * 0.95);
  ctx.bezierCurveTo(-size * 0.85, size * 0.55, -size * 0.95, -size * 0.55, -size * 0.18, -size * 0.78);
  ctx.lineTo(0, -size * 0.52);
  ctx.lineTo(size * 0.18, -size * 0.78);
  ctx.closePath();
  ctx.fill();

  // Soft luminous center vein highlight
  ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
  ctx.beginPath();
  ctx.ellipse(0, size * 0.1, size * 0.25, size * 0.42, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawGlowingSunbeams(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  sunPx: number,
  sunPy: number,
  timeSec: number,
  nightFactor: number,
  sunsetFactor: number,
  strength: number
) {
  if (strength <= 0.01) return;
  ctx.save();
  ctx.globalCompositeOperation = 'screen';

  const rayCount = 5;
  const maxLen = Math.hypot(width, height) * 1.15;
  const baseColor =
    nightFactor > 0.55
      ? [168, 208, 255]
      : sunsetFactor > 0.25
        ? [255, 198, 122]
        : [255, 242, 186];

  for (let i = 0; i < rayCount; i++) {
    const breath = 0.62 + 0.38 * Math.sin(timeSec * 0.68 + i * 1.45);
    const angle =
      (sunPx < width * 0.5 ? 0.52 : 2.15) +
      (i - 2) * 0.145 +
      Math.sin(timeSec * 0.24 + i * 0.9) * 0.03;
    const spread = 0.048 + (i % 2) * 0.022;

    const endX1 = sunPx + Math.cos(angle - spread) * maxLen;
    const endY1 = sunPy + Math.sin(angle - spread) * maxLen;
    const endX2 = sunPx + Math.cos(angle + spread) * maxLen;
    const endY2 = sunPy + Math.sin(angle + spread) * maxLen;
    const midX = (endX1 + endX2) / 2;
    const midY = (endY1 + endY2) / 2;

    const grad = ctx.createLinearGradient(sunPx, sunPy, midX, midY);
    const alpha = (nightFactor > 0.55 ? 0.12 : sunsetFactor > 0.25 ? 0.22 : 0.19) * breath * strength;
    grad.addColorStop(0, `rgba(${baseColor[0]}, ${baseColor[1]}, ${baseColor[2]}, ${(alpha * 1.25).toFixed(3)})`);
    grad.addColorStop(0.55, `rgba(${baseColor[0]}, ${baseColor[1]}, ${baseColor[2]}, ${(alpha * 0.45).toFixed(3)})`);
    grad.addColorStop(1, `rgba(${baseColor[0]}, ${baseColor[1]}, ${baseColor[2]}, 0)`);

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(sunPx, sunPy);
    ctx.lineTo(endX1, endY1);
    ctx.lineTo(endX2, endY2);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

export function gridToWorld(gx: number, gy: number): { x: number; y: number } {
  return {
    x: (gx - gy) * (TILE_W / 2),
    y: (gx + gy) * (TILE_H / 2),
  };
}

export function worldToGrid(wx: number, wy: number): GridPos {
  const halfW = TILE_W / 2;
  const halfH = TILE_H / 2;
  const gx = Math.floor((wx / halfW + wy / halfH) / 2);
  const gy = Math.floor((wy / halfH - wx / halfW) / 2);
  return { x: gx, y: gy };
}

export function gridToScreen(
  gx: number,
  gy: number,
  camera: CameraState,
  canvasW: number,
  canvasH: number
): { x: number; y: number } {
  const w = gridToWorld(gx, gy);
  return {
    x: canvasW / 2 + (w.x + camera.x) * camera.zoom,
    y: canvasH / 2 + (w.y - (GRID_SIZE * TILE_H) / 2 + camera.y) * camera.zoom,
  };
}

export function screenToGrid(
  sx: number,
  sy: number,
  camera: CameraState,
  canvasW: number,
  canvasH: number
): GridPos {
  const wx = (sx - canvasW / 2) / camera.zoom - camera.x;
  const wy = (sy - canvasH / 2) / camera.zoom - camera.y + (GRID_SIZE * TILE_H) / 2;
  return worldToGrid(wx, wy);
}

function getLightingPhase(state: GameState, timeSec: number): {
  tint: string;
  nightFactor: number;
  sunsetFactor: number;
  skyTop: string;
  skyMid: string;
  skyBottom: string;
  sunColor: string;
  sunX: number;
  sunY: number;
  shadowX: number;
  shadowY: number;
  shadowAlpha: number;
} {
  const mode = state.settings.dayNightMode;
  let phase = 0.18;
  if (mode === 'auto') {
    phase = (timeSec % 140) / 140;
  } else if (mode === 'day') {
    phase = 0.18;
  } else if (mode === 'sunset') {
    phase = 0.61;
  } else {
    phase = 0.85;
  }

  // Sun travels smoothly across top-left -> top-right arc
  if (phase < 0.52) {
    return {
      tint: 'rgba(255, 245, 214, 0.05)',
      nightFactor: 0,
      sunsetFactor: 0,
      skyTop: '#4A9EE2',
      skyMid: '#2D7EC4',
      skyBottom: '#164F86',
      sunColor: 'rgba(255, 244, 198, 0.52)',
      sunX: 0.18,
      sunY: 0.14,
      shadowX: 16,
      shadowY: 9,
      shadowAlpha: 0.24,
    };
  }
  if (phase < 0.7) {
    const t = (phase - 0.52) / 0.18;
    const tri = Math.sin(t * Math.PI);
    return {
      tint: `rgba(255, 118, 52, ${(0.2 * tri).toFixed(3)})`,
      nightFactor: t * 0.48,
      sunsetFactor: tri,
      skyTop: '#E87353',
      skyMid: '#6E4C86',
      skyBottom: '#1F3A68',
      sunColor: 'rgba(255, 190, 96, 0.68)',
      sunX: 0.78,
      sunY: 0.2,
      shadowX: -24,
      shadowY: 11,
      shadowAlpha: 0.34,
    };
  }
  if (phase < 0.92) {
    return {
      tint: 'rgba(10, 20, 48, 0.36)',
      nightFactor: 0.95,
      sunsetFactor: 0,
      skyTop: '#0F1F3A',
      skyMid: '#132A4A',
      skyBottom: '#0A172D',
      sunColor: 'rgba(176, 212, 255, 0.34)',
      sunX: 0.8,
      sunY: 0.16,
      shadowX: -14,
      shadowY: 7,
      shadowAlpha: 0.38,
    };
  }
  const t = (phase - 0.92) / 0.08;
  return {
    tint: `rgba(255, 196, 130, ${(0.16 * (1 - t)).toFixed(3)})`,
    nightFactor: (1 - t) * 0.42,
    sunsetFactor: (1 - t) * 0.5,
    skyTop: '#5FA6E2',
    skyMid: '#3782C4',
    skyBottom: '#1A5284',
    sunColor: 'rgba(255, 224, 152, 0.56)',
    sunX: 0.14,
    sunY: 0.22,
    shadowX: 20,
    shadowY: 10,
    shadowAlpha: 0.26,
  };
}

function tileHash(x: number, y: number, salt = 0): number {
  let n = Math.sin(x * 127.1 + y * 311.7 + salt * 74.7) * 43758.5453;
  return n - Math.floor(n);
}

function drawSailboat(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  dir: number,
  timeSec: number,
  nightFactor: number
) {
  const bob = Math.sin(timeSec * 2.4) * 2.2;
  ctx.save();
  ctx.translate(x, y + bob);
  ctx.scale(dir, 1);

  // Rippling V wake
  ctx.strokeStyle = 'rgba(232, 248, 255, 0.42)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-4, 6);
  ctx.lineTo(-28, 12 + Math.sin(timeSec * 3) * 1.5);
  ctx.moveTo(-4, 6);
  ctx.lineTo(-24, 2 - Math.sin(timeSec * 3) * 1.5);
  ctx.stroke();

  // Dark reflection on water
  ctx.fillStyle = 'rgba(12, 32, 54, 0.28)';
  ctx.beginPath();
  ctx.ellipse(0, 7, 13, 3.8, 0, 0, Math.PI * 2);
  ctx.fill();

  // Wooden hull
  ctx.fillStyle = '#8F5330';
  ctx.beginPath();
  ctx.moveTo(-12, 1);
  ctx.lineTo(13, 1);
  ctx.lineTo(8, 7);
  ctx.lineTo(-9, 7);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#D99E64';
  ctx.fillRect(-10, -1, 20, 2.5);

  // Mast & billowing sails
  ctx.strokeStyle = '#5B3A24';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, -24);
  ctx.stroke();

  const sailTone = nightFactor > 0.5 ? '#D4DEED' : '#FFFBF0';
  ctx.fillStyle = sailTone;
  ctx.beginPath();
  ctx.moveTo(1, -22);
  ctx.quadraticCurveTo(13, -12, 10, -2);
  ctx.lineTo(1, -2);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = nightFactor > 0.5 ? '#B8C6DC' : '#F4E8D4';
  ctx.beginPath();
  ctx.moveTo(-1, -18);
  ctx.quadraticCurveTo(-10, -10, -7, -2);
  ctx.lineTo(-1, -2);
  ctx.closePath();
  ctx.fill();

  // Red pennant
  ctx.fillStyle = '#E85D4A';
  ctx.beginPath();
  ctx.moveTo(0, -24);
  ctx.lineTo(-7, -22);
  ctx.lineTo(0, -20);
  ctx.closePath();
  ctx.fill();

  // Tiny warm lantern on bow at dusk/night
  if (nightFactor > 0.35) {
    ctx.fillStyle = '#FFE48A';
    ctx.beginPath();
    ctx.arc(10, -2, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawSeagull(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  flapPhase: number,
  scale: number
) {
  const wing = Math.sin(flapPhase) * 4.2;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.strokeStyle = 'rgba(255, 253, 248, 0.88)';
  ctx.lineWidth = 1.9;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-8, wing);
  ctx.quadraticCurveTo(-4, -3.5, 0, 0);
  ctx.quadraticCurveTo(4, -3.5, 8, wing);
  ctx.stroke();
  ctx.restore();
}

function drawWaterfall(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  cliffDepth: number,
  timeSec: number,
  reduced: boolean
) {
  // Deep carved rocky recess
  ctx.fillStyle = 'rgba(22, 42, 62, 0.38)';
  ctx.fillRect(x - width / 2 - 4, y - 3, width + 8, cliffDepth + 8);

  // Main shimmering gradient ribbon
  const wfGrad = ctx.createLinearGradient(x, y, x, y + cliffDepth + 4);
  wfGrad.addColorStop(0, '#96E4FF');
  wfGrad.addColorStop(0.55, '#4EB9E8');
  wfGrad.addColorStop(1, '#2D8AC4');
  ctx.fillStyle = wfGrad;
  ctx.fillRect(x - width / 2, y - 2, width, cliffDepth + 6);

  // Animated vertical whitewater streaks
  ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
  const shift = reduced ? 0 : (timeSec * 42) % 18;
  for (let i = 0; i < 3; i++) {
    const sx = x - width * 0.32 + i * (width * 0.32);
    const sy = y + ((shift + i * 7) % (cliffDepth - 6));
    ctx.fillRect(sx - 1.2, sy, 2.4, 13);
  }

  // Crest foam lip
  ctx.fillStyle = 'rgba(240, 252, 255, 0.85)';
  ctx.beginPath();
  ctx.ellipse(x, y, width * 0.65, 3.2, 0, 0, Math.PI * 2);
  ctx.fill();

  // Splash mist & concentric water ripple rings
  const mistPulse = reduced ? 0 : Math.sin(timeSec * 4.2 + x) * 2.5;
  ctx.fillStyle = 'rgba(232, 250, 255, 0.48)';
  ctx.beginPath();
  ctx.arc(x - width * 0.3, y + cliffDepth + 4, 8 + mistPulse * 0.4, 0, Math.PI * 2);
  ctx.arc(x + width * 0.25, y + cliffDepth + 5, 9 - mistPulse * 0.3, 0, Math.PI * 2);
  ctx.arc(x, y + cliffDepth + 1, 11 + mistPulse * 0.5, 0, Math.PI * 2);
  ctx.fill();

  const ringR = reduced ? 16 : 12 + ((timeSec * 16) % 18);
  const ringAlpha = reduced ? 0.28 : Math.max(0, 0.42 * (1 - (ringR - 12) / 18));
  ctx.strokeStyle = `rgba(225, 248, 255, ${ringAlpha.toFixed(3)})`;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.ellipse(x, y + cliffDepth + 7, ringR * 1.4, ringR * 0.46, 0, 0, Math.PI * 2);
  ctx.stroke();
}

function drawDiamond(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  w: number,
  h: number
) {
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + w / 2, cy + h / 2);
  ctx.lineTo(cx, cy + h);
  ctx.lineTo(cx - w / 2, cy + h / 2);
  ctx.closePath();
}

function drawFootprintDiamond(
  ctx: CanvasRenderingContext2D,
  gx: number,
  gy: number,
  w: number,
  h: number
) {
  const top = gridToWorld(gx, gy);
  const right = gridToWorld(gx + w, gy);
  const bottom = gridToWorld(gx + w, gy + h);
  const left = gridToWorld(gx, gy + h);
  ctx.beginPath();
  ctx.moveTo(top.x, top.y);
  ctx.lineTo(right.x, right.y);
  ctx.lineTo(bottom.x, bottom.y);
  ctx.lineTo(left.x, left.y);
  ctx.closePath();
}

function drawFacingArrow(
  ctx: CanvasRenderingContext2D,
  gx: number,
  gy: number,
  w: number,
  h: number,
  rotation: Rotation,
  color: string
) {
  // Midpoints of the 4 diamond edges:
  // 0° -> front-left (W->S), 90° -> front-right (S->E), 180° -> back-right (N->E), 270° -> back-left (N->W)
  const top = gridToWorld(gx, gy);
  const right = gridToWorld(gx + w, gy);
  const bottom = gridToWorld(gx + w, gy + h);
  const left = gridToWorld(gx, gy + h);
  const center = { x: (top.x + bottom.x) / 2, y: (top.y + bottom.y) / 2 };

  const edgeMid =
    rotation === 0
      ? { x: (left.x + bottom.x) / 2, y: (left.y + bottom.y) / 2 }
      : rotation === 90
        ? { x: (right.x + bottom.x) / 2, y: (right.y + bottom.y) / 2 }
        : rotation === 180
          ? { x: (top.x + right.x) / 2, y: (top.y + right.y) / 2 }
          : { x: (top.x + left.x) / 2, y: (top.y + left.y) / 2 };

  const dx = edgeMid.x - center.x;
  const dy = edgeMid.y - center.y;
  const len = Math.hypot(dx, dy) || 1;
  const nx = dx / len;
  const ny = dy / len;
  const tipX = edgeMid.x + nx * 13;
  const tipY = edgeMid.y + ny * 13;
  const px = -ny;
  const py = nx;

  ctx.save();
  ctx.fillStyle = color;
  ctx.strokeStyle = '#1f2a36';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(tipX, tipY);
  ctx.lineTo(edgeMid.x + px * 7, edgeMid.y + py * 7);
  ctx.lineTo(edgeMid.x - px * 7, edgeMid.y - py * 7);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawIsoBox(
  ctx: CanvasRenderingContext2D,
  topX: number,
  topY: number,
  w: number,
  d: number,
  height: number,
  topColor: string,
  leftColor: string,
  rightColor: string,
  stroke?: string
) {
  const hw = w / 2;
  const hh = w / 4;
  const dw = d / 2;
  const dh = d / 4;

  // Compute 4 base corners in iso space relative to top-center
  const pN = { x: topX, y: topY - height };
  const pE = { x: topX + hw, y: topY + hh - height };
  const pS = { x: topX + hw - dw, y: topY + hh + dh - height };
  const pW = { x: topX - dw, y: topY + dh - height };

  // Left face (W -> S)
  ctx.beginPath();
  ctx.moveTo(pW.x, pW.y);
  ctx.lineTo(pS.x, pS.y);
  ctx.lineTo(pS.x, pS.y + height);
  ctx.lineTo(pW.x, pW.y + height);
  ctx.closePath();
  ctx.fillStyle = leftColor;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 0.8;
    ctx.stroke();
  }

  // Right face (S -> E)
  ctx.beginPath();
  ctx.moveTo(pS.x, pS.y);
  ctx.lineTo(pE.x, pE.y);
  ctx.lineTo(pE.x, pE.y + height);
  ctx.lineTo(pS.x, pS.y + height);
  ctx.closePath();
  ctx.fillStyle = rightColor;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 0.8;
    ctx.stroke();
  }

  // Top face
  ctx.beginPath();
  ctx.moveTo(pN.x, pN.y);
  ctx.lineTo(pE.x, pE.y);
  ctx.lineTo(pS.x, pS.y);
  ctx.lineTo(pW.x, pW.y);
  ctx.closePath();
  ctx.fillStyle = topColor;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 0.8;
    ctx.stroke();
  }
}

function drawRoadTile(
  ctx: CanvasRenderingContext2D,
  road: RoadTile,
  roadSet: Set<string>
) {
  const pos = gridToWorld(road.gx, road.gy);
  const cx = pos.x;
  const cy = pos.y + TILE_H / 2;

  const hasN = roadSet.has(`${road.gx},${road.gy - 1}`);
  const hasS = roadSet.has(`${road.gx},${road.gy + 1}`);
  const hasE = roadSet.has(`${road.gx + 1},${road.gy}`);
  const hasW = roadSet.has(`${road.gx - 1},${road.gy}`);

  const baseColor =
    road.style === 'bridge'
      ? '#C8A377'
      : road.style === 'garden'
        ? '#E4DAC3'
        : '#CEC4B1';
  const trimColor =
    road.style === 'bridge'
      ? '#7C5436'
      : road.style === 'garden'
        ? '#70A866'
        : '#A99E8B';

  // Soft diamond curb with grounded drop shadow
  drawDiamond(ctx, pos.x, pos.y + 4, TILE_W - 4, TILE_H - 2);
  ctx.fillStyle = 'rgba(26, 48, 22, 0.22)';
  ctx.fill();

  drawDiamond(ctx, pos.x, pos.y + 2, TILE_W - 6, TILE_H - 4);
  ctx.fillStyle = trimColor;
  ctx.fill();

  drawDiamond(ctx, pos.x, pos.y + 4, TILE_W - 12, TILE_H - 8);
  ctx.fillStyle = baseColor;
  ctx.fill();

  if (road.style === 'bridge') {
    // Timber planks & arched side railings for bridges crossing rivers
    ctx.strokeStyle = '#8F6A44';
    ctx.lineWidth = 1.6;
    for (let i = -3; i <= 3; i++) {
      ctx.beginPath();
      ctx.moveTo(cx - 16 + i * 5, cy - 6 + i * 2);
      ctx.lineTo(cx - 4 + i * 5, cy + 8 + i * 2);
      ctx.stroke();
    }
    ctx.strokeStyle = '#6B462A';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx - 24, cy - 2);
    ctx.quadraticCurveTo(cx, cy - 16, cx + 22, cy + 2);
    ctx.stroke();
    return;
  }

  // Connect arms toward neighbors seamlessly
  ctx.strokeStyle = baseColor;
  ctx.lineWidth = 24;
  ctx.lineCap = 'butt';
  const drawArm = (dx: number, dy: number) => {
    const nPos = gridToWorld(road.gx + dx, road.gy + dy);
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo((cx + nPos.x) / 2, (cy + nPos.y + TILE_H / 2) / 2);
    ctx.stroke();
  };
  if (hasN) drawArm(0, -1);
  if (hasS) drawArm(0, 1);
  if (hasE) drawArm(1, 0);
  if (hasW) drawArm(-1, 0);

  // Subtle beveled cobblestone stones
  const stones = [
    { dx: -11, dy: 2, rx: 5.5, ry: 2.7 },
    { dx: 9, dy: -3, rx: 6.2, ry: 3 },
    { dx: 2, dy: 7, rx: 5, ry: 2.4 },
    { dx: -3, dy: -6, rx: 4.5, ry: 2.2 },
  ];
  for (const s of stones) {
    ctx.fillStyle = 'rgba(84, 72, 56, 0.18)';
    ctx.beginPath();
    ctx.ellipse(cx + s.dx + 1, cy + s.dy + 1, s.rx, s.ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = road.style === 'garden' ? '#F5EFE0' : '#E2D9C8';
    ctx.beginPath();
    ctx.ellipse(cx + s.dx, cy + s.dy, s.rx, s.ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  if (road.style === 'garden') {
    ctx.fillStyle = '#F2B544';
    ctx.beginPath();
    ctx.arc(cx - 18, cy + 1, 2.4, 0, Math.PI * 2);
    ctx.arc(cx + 16, cy - 2, 2.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#EB7A99';
    ctx.beginPath();
    ctx.arc(cx - 12, cy - 6, 2.1, 0, Math.PI * 2);
    ctx.arc(cx + 10, cy + 8, 2.1, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawTree(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  foliageA: string,
  foliageB: string,
  sway: number
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  // Slanted realistic cast shadow
  ctx.fillStyle = 'rgba(18, 40, 22, 0.28)';
  ctx.beginPath();
  ctx.ellipse(9, 4, 16, 6.5, 0.12, 0, Math.PI * 2);
  ctx.fill();

  // Textured bark trunk with root flare
  ctx.fillStyle = '#5E3D27';
  ctx.beginPath();
  ctx.moveTo(-4, 2);
  ctx.lineTo(-2.8, -19);
  ctx.lineTo(2.8, -19);
  ctx.lineTo(4.2, 2);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#7D5438';
  ctx.fillRect(-2.5, -18, 2, 18);

  // Canopy sway with deep shade layer + sunlit crown highlight
  ctx.translate(sway, 0);
  ctx.fillStyle = foliageB;
  ctx.beginPath();
  ctx.arc(-9, -21, 11.5, 0, Math.PI * 2);
  ctx.arc(9, -20, 10.5, 0, Math.PI * 2);
  ctx.arc(0, -30, 13, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = foliageA;
  ctx.beginPath();
  ctx.arc(-7, -25, 9, 0, Math.PI * 2);
  ctx.arc(6, -24, 8, 0, Math.PI * 2);
  ctx.arc(-1, -33, 9.8, 0, Math.PI * 2);
  ctx.fill();

  // Rim light speckle on upper-left crown
  ctx.fillStyle = 'rgba(255, 252, 240, 0.34)';
  ctx.beginPath();
  ctx.arc(-6, -33, 5.2, 0, Math.PI * 2);
  ctx.arc(-10, -25, 3.6, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawPine(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  sway: number
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  // Slanted directional tree shadow
  ctx.fillStyle = 'rgba(16, 36, 20, 0.28)';
  ctx.beginPath();
  ctx.ellipse(8, 3, 13, 5.5, 0.14, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#5D3E28';
  ctx.fillRect(-2.5, -10, 5, 12);

  ctx.translate(sway * 0.6, 0);
  const layers = [
    { w: 15, h: 17, y: -7, c: '#285A32', hi: '#3C7E46' },
    { w: 12, h: 16, y: -18, c: '#336D3B', hi: '#4C9351' },
    { w: 9, h: 15, y: -28, c: '#448A49', hi: '#6CB862' },
  ];
  for (const l of layers) {
    ctx.beginPath();
    ctx.moveTo(0, l.y - l.h);
    ctx.lineTo(l.w, l.y);
    ctx.lineTo(-l.w, l.y);
    ctx.closePath();
    ctx.fillStyle = l.c;
    ctx.fill();

    // Sunlit left slope highlight for realistic 3D pine volume
    ctx.beginPath();
    ctx.moveTo(0, l.y - l.h);
    ctx.lineTo(0, l.y);
    ctx.lineTo(-l.w, l.y);
    ctx.closePath();
    ctx.fillStyle = l.hi;
    ctx.fill();
  }
  ctx.restore();
}

function drawSmokePuff(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  timeSec: number,
  seed: number
) {
  for (let i = 0; i < 4; i++) {
    const p = (timeSec * 0.4 + seed + i * 0.25) % 1;
    const px = x + p * 18 + Math.sin(timeSec * 2 + i * 1.4) * 3;
    const py = y - p * 32;
    const r = 3 + p * 7.5;
    ctx.fillStyle = `rgba(255, 252, 245, ${((1 - p) * 0.56).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawBuildingSprite(
  ctx: CanvasRenderingContext2D,
  inst: BuildingInstance,
  timeSec: number,
  nightFactor: number,
  reducedMotion: boolean
) {
  const def = BUILDING_MAP[inst.defId];
  if (!def) return;
  const { w, h } = getRotatedFootprint(def, inst.rotation);
  const top = gridToWorld(inst.gx, inst.gy);
  const bot = gridToWorld(inst.gx + w, inst.gy + h);
  const cx = (top.x + bot.x) / 2;
  const cy = (top.y + bot.y) / 2;

  // Placement bounce squash-and-stretch
  let bounceScaleX = 1;
  let bounceScaleY = 1;
  if (!reducedMotion && inst.placedAt) {
    const age = (Date.now() - inst.placedAt) / 280;
    if (age >= 0 && age < 1) {
      const s = Math.sin(age * Math.PI);
      bounceScaleY = 1 + 0.16 * s * (1 - age * 0.5);
      bounceScaleX = 1 - 0.1 * s * (1 - age * 0.5);
    }
  }

  const sway = reducedMotion ? 0 : Math.sin(timeSec * 1.8 + inst.gx + inst.gy) * 1.6;
  const winGlow = nightFactor > 0.35 ? '#FFE590' : '#4E7C99';
  const tier = inst.level;

  ctx.save();
  ctx.translate(cx, cy + 4);
  ctx.scale(bounceScaleX, bounceScaleY);
  ctx.translate(-cx, -(cy + 4));

  // Ground contact shadow (never flipped so it stays flush with grid footprint)
  ctx.fillStyle = 'rgba(22, 46, 26, 0.2)';
  drawFootprintDiamond(ctx, inst.gx, inst.gy, w, h);
  ctx.fill();

  // Visual orientation transform so every 90° rotate step visibly turns the building
  const flipX = def.canRotate && (inst.rotation === 90 || inst.rotation === 270);
  const isRear = def.canRotate && (inst.rotation === 180 || inst.rotation === 270);

  // Pre-draw unflipped ground pads for multi-tile/base footprints so they always match the grid diamond
  if (def.id === 'windmill') {
    drawFootprintDiamond(ctx, inst.gx, inst.gy, w, h);
    ctx.fillStyle = '#89BF56';
    ctx.fill();
  } else if (def.id === 'market') {
    drawFootprintDiamond(ctx, inst.gx, inst.gy, w, h);
    ctx.fillStyle = '#DED3BE';
    ctx.fill();
  } else if (def.id === 'workshop') {
    drawFootprintDiamond(ctx, inst.gx, inst.gy, w, h);
    ctx.fillStyle = '#D6CBB8';
    ctx.fill();
  } else if (def.id === 'town_hall') {
    drawFootprintDiamond(ctx, inst.gx, inst.gy, w, h);
    ctx.fillStyle = '#D8CEBA';
    ctx.fill();
  } else if (def.id === 'observatory') {
    drawFootprintDiamond(ctx, inst.gx, inst.gy, w, h);
    ctx.fillStyle = '#D5D0C3';
    ctx.fill();
  } else if (def.id === 'pond') {
    drawFootprintDiamond(ctx, inst.gx, inst.gy, w, h);
    ctx.fillStyle = '#7DC26B';
    ctx.fill();
  } else if (def.id === 'grand_villa') {
    drawFootprintDiamond(ctx, inst.gx, inst.gy, w, h);
    ctx.fillStyle = '#E8DFCC';
    ctx.fill();
  } else if (def.id === 'crystal_hotel') {
    drawFootprintDiamond(ctx, inst.gx, inst.gy, w, h);
    ctx.fillStyle = '#D7D2C8';
    ctx.fill();
  } else if (def.id === 'glasshouse') {
    drawFootprintDiamond(ctx, inst.gx, inst.gy, w, h);
    ctx.fillStyle = '#7DBF6B';
    ctx.fill();
  } else if (def.id === 'yacht_club') {
    drawFootprintDiamond(ctx, inst.gx, inst.gy, w, h);
    ctx.fillStyle = '#2A90C2';
    ctx.fill();
  }

  // Flip upright structure around building center (cx, cy) when facing right/west
  if (flipX) {
    ctx.translate(cx, cy);
    ctx.scale(-1, 1);
    ctx.translate(-cx, -cy);
  }

  // Slight warm-shift tint cue on rear-facing angles (180° / 270°) so all 4 directions feel distinct
  const rearRoofShift = isRear ? 0.14 : 0;

  switch (def.id) {
    case 'cottage': {
      // Base patio
      drawDiamond(ctx, top.x, top.y + 4, TILE_W - 10, TILE_H - 6);
      ctx.fillStyle = '#E6D9C2';
      ctx.fill();

      // House walls
      const wallH = 22 + (tier - 1) * 6;
      drawIsoBox(ctx, top.x, top.y + 6, 48, 48, wallH, '#FAF3E3', '#EFE5D1', '#DDD0BA', '#8C7A62');

      // Warm pitched roof
      const ry = top.y + 6 - wallH;
      const ridgeH = 20 + (tier - 1) * 4;
      const roofMain = tier === 3 ? '#B93E30' : tier === 2 ? '#C9503B' : def.roofColor;
      const roofDark = tier === 3 ? '#8F2D22' : '#AE4130';
      // Left roof slope
      ctx.beginPath();
      ctx.moveTo(top.x - 27, ry + 11);
      ctx.lineTo(top.x, ry - ridgeH);
      ctx.lineTo(top.x + 2, ry + 26);
      ctx.closePath();
      ctx.fillStyle = roofMain;
      ctx.fill();
      // Right roof slope
      ctx.beginPath();
      ctx.moveTo(top.x, ry - ridgeH);
      ctx.lineTo(top.x + 27, ry + 12);
      ctx.lineTo(top.x + 2, ry + 26);
      ctx.closePath();
      ctx.fillStyle = roofDark;
      ctx.fill();

      // Chimney & puff
      const chimX = isRear ? top.x - 15 : top.x + 8;
      ctx.fillStyle = '#9E8576';
      ctx.fillRect(chimX, ry - ridgeH + 2, 7, 15);
      if (!reducedMotion) {
        drawSmokePuff(ctx, chimX + 3.5, ry - ridgeH + 1, timeSec, inst.gx * 0.37);
      }

      // Door & windows (front door shifts to rear garden side on 180/270 so all 4 angles differ clearly)
      if (!isRear) {
        ctx.fillStyle = '#7A4F32';
        ctx.beginPath();
        ctx.roundRect(top.x - 14, ry + 22, 8, 12, [3, 3, 0, 0]);
        ctx.fill();
        ctx.fillStyle = winGlow;
        ctx.fillRect(top.x + 7, ry + 22, 8, 7);
        ctx.fillRect(top.x - 21, ry + 19, 5, 6);
      } else {
        ctx.fillStyle = '#7A4F32';
        ctx.beginPath();
        ctx.roundRect(top.x + 8, ry + 22, 8, 12, [3, 3, 0, 0]);
        ctx.fill();
        ctx.fillStyle = winGlow;
        ctx.fillRect(top.x - 16, ry + 21, 9, 7);
        // Back flower box accent
        ctx.fillStyle = '#4C8F4A';
        ctx.fillRect(top.x - 17, ry + 28, 11, 3.5);
        ctx.fillStyle = '#F5B83D';
        ctx.fillRect(top.x - 16, ry + 27, 3, 2);
        ctx.fillRect(top.x - 11, ry + 27, 3, 2);
      }
      if (tier >= 2 || rearRoofShift > 0) {
        ctx.fillStyle = tier >= 2 ? '#F2B544' : '#B94938';
        ctx.fillRect(top.x - 4, ry + 14, 7, 5);
      }
      break;
    }

    case 'bakery': {
      drawDiamond(ctx, top.x, top.y + 4, TILE_W - 8, TILE_H - 4);
      ctx.fillStyle = '#DFD1B9';
      ctx.fill();

      const wallH = 26 + (tier - 1) * 5;
      drawIsoBox(ctx, top.x, top.y + 6, 52, 52, wallH, '#FBEFD7', '#F2E0BE', '#DEC7A0', '#8C7A62');
      const ry = top.y + 6 - wallH;

      // Mansard / blue roof
      drawIsoBox(ctx, top.x, ry, 54, 54, 10, '#4E92C2', '#3B78A6', '#2B5B82', '#1F405B');
      // Striped shop awning
      ctx.beginPath();
      ctx.moveTo(top.x - 26, ry + wallH - 12);
      ctx.lineTo(top.x, ry + wallH + 2);
      ctx.lineTo(top.x + 2, ry + wallH + 10);
      ctx.lineTo(top.x - 24, ry + wallH - 4);
      ctx.closePath();
      ctx.fillStyle = '#E85D4A';
      ctx.fill();
      // Stripes
      ctx.strokeStyle = '#FFF9EE';
      ctx.lineWidth = 3;
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.moveTo(top.x - 20 + i * 8, ry + wallH - 9 + i * 4);
        ctx.lineTo(top.x - 18 + i * 8, ry + wallH - 1 + i * 4);
        ctx.stroke();
      }
      // Golden croissant/loaf sign
      ctx.fillStyle = '#F2B233';
      ctx.beginPath();
      ctx.arc(top.x + 14, ry + wallH - 4, 5, 0, Math.PI * 2);
      ctx.fill();
      // Window
      ctx.fillStyle = winGlow;
      ctx.fillRect(top.x + 6, ry + 10, 9, 8);
      if (!reducedMotion) {
        drawSmokePuff(ctx, top.x - 8, ry - 4, timeSec, inst.gy * 0.41);
      }
      break;
    }

    case 'windmill': {
      // Base grass pad drawn pre-flip; arrange mill & wheat along footprint axis
      const swapEnds = isRear;
      const dx = w === 2 ? (swapEnds ? 16 : -16) : -2;
      const dy = h === 2 ? (swapEnds ? 10 : -12) : -4;
      const millX = cx + dx;
      const millY = cy + dy;
      const wheatX = cx - dx;
      const wheatY = cy - dy + 6;

      // Wheat rows
      for (let i = -2; i <= 2; i++) {
        ctx.strokeStyle = i % 2 === 0 ? '#E8B73E' : '#F3CC5A';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.moveTo(wheatX - 16 + i * 4, wheatY - 6 + i * 2);
        ctx.lineTo(wheatX + 12 + i * 4, wheatY + 8 + i * 2);
        ctx.stroke();
      }

      // Windmill tower
      const hTower = 44 + (tier - 1) * 7;
      ctx.beginPath();
      ctx.moveTo(millX - 18, millY + 12);
      ctx.lineTo(millX - 11, millY - hTower + 12);
      ctx.lineTo(millX + 11, millY - hTower + 12);
      ctx.lineTo(millX + 18, millY + 12);
      ctx.closePath();
      ctx.fillStyle = '#F2E5CE';
      ctx.fill();
      ctx.strokeStyle = '#9C8265';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      // Door & window
      ctx.fillStyle = '#7A4F32';
      ctx.fillRect(millX - 4, millY + 1, 8, 11);
      ctx.fillStyle = winGlow;
      ctx.fillRect(millX - 3.5, millY - 22, 7, 7);

      // Conical red cap
      ctx.beginPath();
      ctx.moveTo(millX - 14, millY - hTower + 12);
      ctx.lineTo(millX, millY - hTower - 8);
      ctx.lineTo(millX + 14, millY - hTower + 12);
      ctx.closePath();
      ctx.fillStyle = tier === 3 ? '#A63A2B' : '#C65D3B';
      ctx.fill();

      // Rotating 4-blade sails
      const hubY = millY - hTower + 10;
      const angle = reducedMotion ? 0.5 : timeSec * (0.9 + tier * 0.25);
      ctx.save();
      ctx.translate(millX, hubY);
      ctx.rotate(angle);
      for (let i = 0; i < 4; i++) {
        ctx.rotate(Math.PI / 2);
        ctx.strokeStyle = '#6A4428';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(0, -32);
        ctx.stroke();
        ctx.fillStyle = '#FFF7E4';
        ctx.strokeStyle = '#C9B38C';
        ctx.lineWidth = 1;
        ctx.fillRect(2, -30, 8, 22);
        ctx.strokeRect(2, -30, 8, 22);
      }
      ctx.fillStyle = '#5A3A22';
      ctx.beginPath();
      ctx.arc(0, 0, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      break;
    }

    case 'market': {
      // Base plaza drawn pre-flip; twin market halls swap order on rear rotations
      const hallAOff = isRear ? 22 : -22;
      const hallBOff = isRear ? -22 : 22;
      drawIsoBox(ctx, cx + hallAOff, cy - 18, 48, 36, 22 + tier * 3, '#FAF3E3', '#EFE3CE', '#D9C9AE', '#8C7A62');
      // Striped canopy A
      drawIsoBox(ctx, cx + hallAOff, cy - 42 - tier * 3, 52, 40, 8, '#D9535F', '#B63E4A', '#9A2F3A', '#73212A');

      drawIsoBox(ctx, cx + hallBOff, cy - 4, 46, 34, 20 + tier * 3, '#FAF3E3', '#EFE3CE', '#D9C9AE', '#8C7A62');
      drawIsoBox(ctx, cx + hallBOff, cy - 26 - tier * 3, 50, 38, 8, '#2A85D8', '#1F6BB0', '#16528A', '#0E3963');

      // Crates of oranges & greens
      ctx.fillStyle = '#F59E0B';
      ctx.beginPath();
      ctx.arc(cx - 10, cy + 8, 4.5, 0, Math.PI * 2);
      ctx.arc(cx - 3, cy + 12, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#48A959';
      ctx.beginPath();
      ctx.arc(cx + 6, cy + 14, 4.5, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'workshop': {
      const wh = 26 + tier * 4;
      const boxW = w === 2 ? 62 : 44;
      const boxD = h === 2 ? 56 : 40;
      drawIsoBox(ctx, cx, cy - 14, boxW, boxD, wh, '#F1E8D8', '#E5D8C2', '#CFC0A7', '#7A6852');
      // Slate roof
      drawIsoBox(ctx, cx, cy - 14 - wh, boxW + 4, boxD + 4, 12, '#577B9B', '#41617D', '#324B62', '#233647');
      // Tall stone chimney
      drawIsoBox(ctx, cx + 16, cy - 28 - wh, 14, 14, 26, '#A89F92', '#8B8276', '#726A5F');
      if (!reducedMotion) {
        drawSmokePuff(ctx, cx + 16, cy - 52 - wh, timeSec, 0.22);
      }
      // Glowing arched workshop windows
      ctx.fillStyle = winGlow;
      ctx.fillRect(cx - 16, cy - 26, 9, 10);
      ctx.fillRect(cx + 2, cy - 20, 9, 10);
      break;
    }

    case 'town_hall': {
      drawFootprintDiamond(ctx, inst.gx, inst.gy, w, h);
      ctx.fillStyle = '#D8CEBA';
      ctx.fill();

      // Main civic hall
      const hh = 34 + tier * 4;
      drawIsoBox(ctx, cx, cy - 26, 78, 68, hh, '#F8F2E6', '#ECE2CF', '#D5C7B0', '#87765F');
      // Terracotta roof
      drawIsoBox(ctx, cx, cy - 26 - hh, 82, 72, 10, '#CF5343', '#B13F31', '#8F3126', '#692119');
      // Clock tower
      const towerH = 38 + tier * 5;
      drawIsoBox(ctx, cx, cy - 36 - hh, 30, 30, towerH, '#FBF7EE', '#EBE0CC', '#D5C7AF', '#87765F');
      // Spire
      const spireBase = cy - 36 - hh - towerH;
      ctx.beginPath();
      ctx.moveTo(cx - 16, spireBase + 6);
      ctx.lineTo(cx, spireBase - 28);
      ctx.lineTo(cx + 16, spireBase + 6);
      ctx.closePath();
      ctx.fillStyle = '#C44A3D';
      ctx.fill();
      // Clock face
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = '#5B4D3C';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(cx - 7, spireBase + 16, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx - 7, spireBase + 16);
      ctx.lineTo(cx - 7, spireBase + 12);
      ctx.moveTo(cx - 7, spireBase + 16);
      ctx.lineTo(cx - 4, spireBase + 16);
      ctx.stroke();
      // Flag fluttering on top
      const wave = reducedMotion ? 0 : Math.sin(timeSec * 5) * 2.5;
      ctx.strokeStyle = '#5C4A38';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx, spireBase - 28);
      ctx.lineTo(cx, spireBase - 42);
      ctx.stroke();
      ctx.fillStyle = '#F59E0B';
      ctx.beginPath();
      ctx.moveTo(cx, spireBase - 42);
      ctx.lineTo(cx + 14, spireBase - 38 + wave);
      ctx.lineTo(cx, spireBase - 33);
      ctx.closePath();
      ctx.fill();
      // Columns & grand door
      ctx.fillStyle = winGlow;
      ctx.fillRect(cx - 22, cy - 30, 8, 12);
      ctx.fillRect(cx + 12, cy - 30, 8, 12);
      ctx.fillStyle = '#734B2E';
      ctx.fillRect(cx - 6, cy - 22, 12, 16);
      break;
    }

    case 'observatory': {
      drawFootprintDiamond(ctx, inst.gx, inst.gy, w, h);
      ctx.fillStyle = '#D5D0C3';
      ctx.fill();

      // White stone drum base
      drawIsoBox(ctx, cx, cy - 20, 74, 64, 24 + tier * 3, '#F6F4EE', '#E4E0D5', '#CBC6BA', '#7E7A70');
      // Cylindrical tower
      const drumY = cy - 42 - tier * 3;
      ctx.fillStyle = '#EDE9DF';
      ctx.fillRect(cx - 24, drumY - 12, 48, 30);
      ctx.strokeStyle = '#8A8478';
      ctx.strokeRect(cx - 24, drumY - 12, 48, 30);

      // Gleaming copper/teal observatory dome
      const grad = ctx.createRadialGradient(cx - 8, drumY - 30, 4, cx, drumY - 18, 28);
      grad.addColorStop(0, '#6BC3D9');
      grad.addColorStop(0.55, '#2E7D9C');
      grad.addColorStop(1, '#1B4B61');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(cx, drumY - 12, 24, Math.PI, 0);
      ctx.closePath();
      ctx.fill();

      // Telescope slit & peeking brass tube
      ctx.fillStyle = '#182433';
      ctx.beginPath();
      ctx.rect(cx + 3, drumY - 34, 8, 22);
      ctx.fill();
      ctx.strokeStyle = '#F2C14E';
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.moveTo(cx + 7, drumY - 22);
      ctx.lineTo(cx + 22, drumY - 38);
      ctx.stroke();

      // Finial star
      ctx.fillStyle = '#F5B83D';
      ctx.beginPath();
      ctx.arc(cx, drumY - 38, 3.8, 0, Math.PI * 2);
      ctx.fill();

      // Glowing arch window
      ctx.fillStyle = winGlow;
      ctx.beginPath();
      ctx.roundRect(cx - 8, drumY - 2, 16, 12, [6, 6, 0, 0]);
      ctx.fill();
      break;
    }

    case 'cherry_park': {
      drawDiamond(ctx, top.x, top.y + 2, TILE_W - 6, TILE_H - 4);
      ctx.fillStyle = '#87C86B';
      ctx.fill();
      // Park path curve
      ctx.strokeStyle = '#E6D9C0';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(cx - 22, cy + 4);
      ctx.quadraticCurveTo(cx, cy - 2, cx + 22, cy + 4);
      ctx.stroke();
      // Wooden bench
      ctx.fillStyle = '#8D5C38';
      ctx.fillRect(cx + 6, cy + 1, 14, 5);
      // Lush sakura blossom tree
      drawTree(ctx, cx - 6, cy + 2, 1.05, '#F9B4CD', '#E67DA5', sway);
      break;
    }

    case 'fountain_plaza': {
      drawDiamond(ctx, top.x, top.y + 1, TILE_W - 4, TILE_H - 2);
      ctx.fillStyle = '#DED4C0';
      ctx.fill();
      drawDiamond(ctx, top.x, top.y + 4, TILE_W - 14, TILE_H - 8);
      ctx.fillStyle = '#ECE4D3';
      ctx.fill();
      // Marble basin
      ctx.fillStyle = '#CBC4B6';
      ctx.beginPath();
      ctx.ellipse(cx, cy, 22, 12, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#4FB4E0';
      ctx.beginPath();
      ctx.ellipse(cx, cy - 1, 18, 9.5, 0, 0, Math.PI * 2);
      ctx.fill();
      // Center pedestal
      ctx.fillStyle = '#F3EFE6';
      ctx.fillRect(cx - 4, cy - 18, 8, 17);
      // Animated water arcs
      const pulse = reducedMotion ? 0 : Math.sin(timeSec * 6) * 2.2;
      ctx.strokeStyle = '#D7F3FF';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx, cy - 18);
      ctx.quadraticCurveTo(cx - 10, cy - 28 - pulse, cx - 12, cy - 4);
      ctx.moveTo(cx, cy - 18);
      ctx.quadraticCurveTo(cx + 10, cy - 28 + pulse, cx + 12, cy - 4);
      ctx.stroke();
      break;
    }

    case 'pond': {
      drawFootprintDiamond(ctx, inst.gx, inst.gy, w, h);
      ctx.fillStyle = '#7DC26B';
      ctx.fill();
      ctx.fillStyle = '#53B4DC';
      ctx.beginPath();
      ctx.ellipse(cx, cy, w === 2 ? 42 : 28, 22, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#7FD1EE';
      ctx.beginPath();
      ctx.ellipse(cx - 6, cy - 3, 24, 12, 0, 0, Math.PI * 2);
      ctx.fill();
      // Lily pads & lotus flower
      const bob = reducedMotion ? 0 : Math.sin(timeSec * 2.2) * 1.2;
      ctx.fillStyle = '#4CA65E';
      ctx.beginPath();
      ctx.ellipse(cx - 12, cy + 3 + bob, 7, 4, 0, 0.2, Math.PI * 1.9);
      ctx.ellipse(cx + 10, cy - 2 - bob, 6, 3.5, 0, 0.4, Math.PI * 2.1);
      ctx.fill();
      ctx.fillStyle = '#F7A8C2';
      ctx.beginPath();
      ctx.arc(cx - 12, cy + 2 + bob, 3, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'pine_grove': {
      drawPine(ctx, cx - 10, cy - 2, 0.9, sway);
      drawPine(ctx, cx + 10, cy + 1, 0.85, sway);
      drawPine(ctx, cx + 1, cy + 7, 1.05, sway);
      break;
    }

    case 'flower_bed': {
      drawDiamond(ctx, top.x, top.y + 4, TILE_W - 14, TILE_H - 8);
      ctx.fillStyle = '#8F623C';
      ctx.fill();
      drawDiamond(ctx, top.x, top.y + 6, TILE_W - 22, TILE_H - 12);
      ctx.fillStyle = '#5CA04E';
      ctx.fill();
      const blooms = [
        { dx: -12, dy: 0, c: '#F5B82E' },
        { dx: -2, dy: -5, c: '#EC6A5E' },
        { dx: 10, dy: -1, c: '#9B6EE3' },
        { dx: 3, dy: 5, c: '#F5B82E' },
        { dx: -6, dy: 6, c: '#F38FB0' },
        { dx: 14, dy: 5, c: '#EC6A5E' },
      ];
      for (const b of blooms) {
        ctx.fillStyle = b.c;
        ctx.beginPath();
        ctx.arc(cx + b.dx, cy + b.dy, 3.6, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case 'river_tile': {
      drawNaturalWaterTile(ctx, inst.gx, inst.gy, 'river', timeSec, nightFactor, reducedMotion);
      break;
    }

    case 'grand_villa': {
      // Shimmering infinity pool terrace on front courtyard
      drawDiamond(ctx, cx + 10, cy + 4, 62, 32);
      ctx.fillStyle = '#D9D0BE';
      ctx.fill();
      const poolGrad = ctx.createLinearGradient(cx - 12, cy + 12, cx + 28, cy + 28);
      poolGrad.addColorStop(0, '#6AD9F5');
      poolGrad.addColorStop(1, '#2296C7');
      drawDiamond(ctx, cx + 10, cy + 8, 46, 23);
      ctx.fillStyle = poolGrad;
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.6)';
      ctx.lineWidth = 1.4;
      const pShift = reducedMotion ? 0 : Math.sin(timeSec * 3) * 3;
      ctx.beginPath();
      ctx.moveTo(cx - 2 + pShift, cy + 19);
      ctx.lineTo(cx + 18 + pShift, cy + 19);
      ctx.stroke();

      // Main Mediterranean marble wings
      const vh = 28 + tier * 5;
      drawIsoBox(ctx, cx - 10, cy - 16, 62, 50, vh, '#FFFFFF', '#F7F1E5', '#DDD2BF', '#9B8E78');
      // Upper balcony penthouse
      drawIsoBox(ctx, cx - 12, cy - 18 - vh, 40, 34, 14, '#FFFFFF', '#EFE7D7', '#D6C8B2', '#9B8E78');
      // Terracotta luxury hip roofs with gold finial trim
      drawIsoBox(ctx, cx - 10, cy - 18 - vh, 66, 54, 5, '#D26B4B', '#B75336', '#8E3D26', '#692C1B');
      drawIsoBox(ctx, cx - 12, cy - 32 - vh, 44, 38, 6, '#C86443', '#A64C30', '#813821', '#5E2716');
      ctx.fillStyle = '#E8B84A';
      ctx.fillRect(cx - 14, cy - 39 - vh, 4, 4);

      // Tall arched floor-to-ceiling windows glowing warm at night
      ctx.fillStyle = nightFactor > 0.35 ? '#FFE590' : '#7BC1E0';
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.roundRect(cx - 26 + i * 11, cy - 22 + i * 4, 6.5, 13, [3, 3, 0, 0]);
        ctx.fill();
      }
      // Resort palm tree & white lounge umbrella
      drawTree(ctx, cx + 32, cy - 2, 0.72, '#5DB862', '#3F8E47', sway * 0.8);
      ctx.fillStyle = '#FFF9EE';
      ctx.beginPath();
      ctx.arc(cx - 18, cy + 16, 6.5, Math.PI, 0);
      ctx.fill();
      ctx.fillStyle = '#C86443';
      ctx.fillRect(cx - 20, cy + 16, 4, 1.5);
      break;
    }

    case 'crystal_hotel': {
      // Sculpted marble podium & brass entry canopy
      drawIsoBox(ctx, cx, cy - 14, 78, 68, 16, '#F2EDE2', '#E2D9C9', '#C8BDA8', '#877B68');
      ctx.fillStyle = '#D9A738';
      ctx.fillRect(cx - 14, cy - 12, 28, 4.5);

      // Sleek tiered sapphire reflective glass tower
      const towerH = 62 + tier * 10;
      const glassGradL = ctx.createLinearGradient(cx - 28, cy - 26 - towerH, cx + 4, cy - 26);
      glassGradL.addColorStop(0, nightFactor > 0.45 ? '#355A82' : '#73C2E8');
      glassGradL.addColorStop(0.5, nightFactor > 0.45 ? '#203C5C' : '#3E8EC4');
      glassGradL.addColorStop(1, nightFactor > 0.45 ? '#16283E' : '#255F8C');
      drawIsoBox(ctx, cx, cy - 30, 56, 48, towerH, '#88CEE8', '#4A96C7', '#2A638E', '#193D59');

      // Diagonal specular glass reflection bands
      ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
      ctx.beginPath();
      ctx.moveTo(cx - 24, cy - 34);
      ctx.lineTo(cx - 14, cy - 28);
      ctx.lineTo(cx - 14, cy - 28 - towerH);
      ctx.lineTo(cx - 24, cy - 34 - towerH);
      ctx.closePath();
      ctx.fill();

      // Horizontal glowing suite floors
      for (let f = 1; f <= 5; f++) {
        const fy = cy - 30 - (towerH / 6) * f;
        ctx.strokeStyle =
          nightFactor > 0.35
            ? 'rgba(255, 232, 148, 0.85)'
            : 'rgba(220, 245, 255, 0.55)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(cx - 24, fy + 10);
        ctx.lineTo(cx + 2, fy + 22);
        ctx.lineTo(cx + 25, fy + 10);
        ctx.stroke();
      }

      // Cantilevered golden sky-deck crown & antenna spire
      const crownY = cy - 30 - towerH;
      drawIsoBox(ctx, cx, crownY, 62, 52, 6, '#F7F3E9', '#D9B14C', '#B3882B', '#735616');
      ctx.fillStyle = '#4FB065';
      ctx.beginPath();
      ctx.arc(cx - 10, crownY - 6, 4.8, 0, Math.PI * 2);
      ctx.arc(cx + 8, crownY - 8, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#E8C566';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx, crownY - 6);
      ctx.lineTo(cx, crownY - 28);
      ctx.stroke();
      ctx.fillStyle = '#FF5C58';
      ctx.beginPath();
      ctx.arc(cx, crownY - 29, 2.5, 0, Math.PI * 2);
      ctx.fill();
      // Keep gradient variable cleanly referenced for rich sheen
      ctx.fillStyle = glassGradL;
      ctx.globalAlpha = 0.25;
      ctx.fillRect(cx - 20, crownY + 8, 8, towerH - 12);
      ctx.globalAlpha = 1;
      break;
    }

    case 'glasshouse': {
      // Ornate wrought-iron base & curved crystal conservatory dome
      drawIsoBox(ctx, cx, cy - 8, 66, 36, 10, '#6F8B80', '#4A6E62', '#355248', '#233831');

      // Lush tropical ferns glowing inside translucent glass walls
      ctx.fillStyle = '#2F8A4D';
      ctx.beginPath();
      ctx.arc(cx - 14, cy - 20, 11, 0, Math.PI * 2);
      ctx.arc(cx + 12, cy - 18, 10, 0, Math.PI * 2);
      ctx.arc(cx, cy - 26, 12, 0, Math.PI * 2);
      ctx.fill();

      // Translucent curved glass vault with sunlit highlight
      const gGrad = ctx.createLinearGradient(cx - 28, cy - 42, cx + 28, cy - 10);
      gGrad.addColorStop(0, 'rgba(232, 252, 255, 0.72)');
      gGrad.addColorStop(0.5, 'rgba(130, 214, 224, 0.45)');
      gGrad.addColorStop(1, 'rgba(72, 148, 168, 0.62)');
      ctx.fillStyle = gGrad;
      ctx.strokeStyle = '#3C6960';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.ellipse(cx, cy - 18, 30, 22, 0, Math.PI, 0);
      ctx.lineTo(cx + 30, cy - 10);
      ctx.lineTo(cx - 30, cy - 10);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Victorian iron ribs
      for (let i = -2; i <= 2; i++) {
        ctx.beginPath();
        ctx.moveTo(cx + i * 11, cy - 10);
        ctx.quadraticCurveTo(cx + i * 10, cy - 34, cx, cy - 40);
        ctx.stroke();
      }
      // Golden cupola peak
      ctx.fillStyle = '#E8B84A';
      ctx.beginPath();
      ctx.arc(cx, cy - 42, 4.5, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'yacht_club': {
      // Teak boardwalk deck & shimmering harbor slip
      ctx.fillStyle = '#B88754';
      ctx.beginPath();
      ctx.moveTo(cx - 36, cy - 6);
      ctx.lineTo(cx + 6, cy - 26);
      ctx.lineTo(cx + 34, cy - 12);
      ctx.lineTo(cx - 8, cy + 8);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#7D5432';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Sleek white nautical lounge pavilion
      drawIsoBox(ctx, cx - 8, cy - 16, 40, 32, 20 + tier * 3, '#FFFFFF', '#F5F0E6', '#DCD4C5', '#8C8478');
      // Deep navy yacht canopy & brass trim
      drawIsoBox(ctx, cx - 8, cy - 36 - tier * 3, 46, 36, 6, '#2D6C94', '#1E5475', '#133852', '#0D273A');
      ctx.fillStyle = '#F2C14E';
      ctx.fillRect(cx - 10, cy - 46 - tier * 3, 4, 8);

      // Moored luxury speedboat gently bobbing alongside the dock
      const bob = reducedMotion ? 0 : Math.sin(timeSec * 2.6 + inst.gx) * 2;
      ctx.save();
      ctx.translate(cx + 22, cy + 8 + bob);
      ctx.fillStyle = 'rgba(12, 42, 66, 0.32)';
      ctx.beginPath();
      ctx.ellipse(2, 5, 16, 5, -0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.moveTo(-14, 0);
      ctx.lineTo(14, -7);
      ctx.lineTo(18, -2);
      ctx.lineTo(-10, 5);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#2A85D8';
      ctx.beginPath();
      ctx.moveTo(-6, -2);
      ctx.lineTo(8, -6);
      ctx.lineTo(9, -3);
      ctx.lineTo(-5, 1);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      break;
    }
  }

  // Upgrade star pips above upgraded buildings (tier 2+)
  if (tier >= 2) {
    for (let i = 0; i < tier - 1; i++) {
      const sx = cx + (i - (tier - 2) / 2) * 10;
      const sy = top.y - 38;
      ctx.fillStyle = '#F5B83D';
      ctx.strokeStyle = '#7A4C00';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(sx, sy, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }

  ctx.restore();
}

export function renderCityCanvas(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  input: CityRenderInput
) {
  const { state, camera, hoverCell, selectedBuildingId, timeSec, floatingPops, weather } = input;
  const reduced = state.settings.reducedMotion;
  const lighting = getLightingPhase(state, timeSec);
  const rawDt = lastRenderTimeSec > 0 ? timeSec - lastRenderTimeSec : 0.016;
  const dt = Math.max(0.001, Math.min(rawDt, 0.05));
  lastRenderTimeSec = timeSec;
  const festivalActive = Boolean(state.activeFestival && Date.now() < state.activeFestival.endsAt);
  const activeFestivalDef =
    festivalActive && state.activeFestival ? FESTIVAL_MAP[state.activeFestival.id] : null;
  ensureAtmosphericPools();

  // 1) Dramatic multi-stop ocean & horizon sky backdrop
  const seaGrad = ctx.createLinearGradient(0, 0, 0, height);
  seaGrad.addColorStop(0, lighting.skyTop);
  seaGrad.addColorStop(0.52, lighting.skyMid);
  seaGrad.addColorStop(1, lighting.skyBottom);
  ctx.fillStyle = seaGrad;
  ctx.fillRect(0, 0, width, height);

  // Twinkling stars at dusk / night
  if (lighting.nightFactor > 0.3) {
    const starAlpha = Math.min(1, (lighting.nightFactor - 0.3) * 1.45);
    ctx.save();
    for (let i = 0; i < 36; i++) {
      const sx = tileHash(i, 1, 9) * width;
      const sy = tileHash(i, 2, 13) * (height * 0.48);
      const twinkle = 0.45 + 0.55 * Math.sin(timeSec * 2.3 + i * 1.9);
      ctx.fillStyle = `rgba(255, 250, 224, ${(starAlpha * twinkle * 0.85).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(sx, sy, 1 + (i % 3) * 0.55, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Radiant directional sun / moon atmospheric glow
  const sunPx = width * lighting.sunX;
  const sunPy = height * lighting.sunY;
  const sunRad = Math.max(width, height) * 0.52;
  const sunGrad = ctx.createRadialGradient(sunPx, sunPy, 10, sunPx, sunPy, sunRad);
  sunGrad.addColorStop(0, lighting.sunColor);
  sunGrad.addColorStop(0.45, lighting.nightFactor > 0.5 ? 'rgba(90, 140, 210, 0.12)' : 'rgba(255, 232, 178, 0.14)');
  sunGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = sunGrad;
  ctx.fillRect(0, 0, width, height);

  // Distant aerial-perspective mountain islands along upper horizon
  ctx.save();
  const mistAlpha = lighting.nightFactor > 0.5 ? 0.25 : 0.22;
  const mtnColor = lighting.sunsetFactor > 0.2
    ? `rgba(98, 68, 108, ${(0.34 + lighting.sunsetFactor * 0.12).toFixed(2)})`
    : lighting.nightFactor > 0.5
      ? 'rgba(18, 36, 62, 0.55)'
      : `rgba(54, 106, 152, ${mistAlpha})`;
  ctx.fillStyle = mtnColor;
  const hzY = height * 0.31;
  ctx.beginPath();
  ctx.moveTo(-20, hzY);
  ctx.quadraticCurveTo(width * 0.08, hzY - 48, width * 0.17, hzY - 12);
  ctx.quadraticCurveTo(width * 0.26, hzY - 34, width * 0.36, hzY);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(width * 0.68, hzY + 12);
  ctx.quadraticCurveTo(width * 0.78, hzY - 42, width * 0.87, hzY - 10);
  ctx.quadraticCurveTo(width * 0.94, hzY - 38, width + 20, hzY + 12);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Sparkling sunlight ocean shimmer & layered wave crests
  ctx.save();
  ctx.lineCap = 'round';
  const waveCount = 26;
  for (let i = 0; i < waveCount; i++) {
    const seed = i * 191.7;
    const speed = 10 + (i % 4) * 5;
    const wx = ((seed + (reduced ? 0 : timeSec * speed)) % (width + 220)) - 110;
    const wy = ((i * 73) % height) + Math.sin(timeSec * 1.4 + i) * 3.2;
    const wLen = 28 + (i % 5) * 16;
    const distSun = Math.abs(wx - sunPx) / Math.max(1, width * 0.45);
    const sparkle = Math.max(0.08, 0.32 * (1 - Math.min(1, distSun)));
    ctx.strokeStyle =
      lighting.sunsetFactor > 0.3
        ? `rgba(255, 212, 152, ${(sparkle * 1.35).toFixed(3)})`
        : `rgba(235, 248, 255, ${sparkle.toFixed(3)})`;
    ctx.lineWidth = i % 3 === 0 ? 2.4 : 1.5;
    ctx.beginPath();
    ctx.moveTo(wx, wy);
    ctx.quadraticCurveTo(wx + wLen * 0.5, wy - 2.5, wx + wLen, wy);
    ctx.stroke();
  }
  ctx.restore();

  // Apply camera transform
  ctx.save();
  ctx.translate(width / 2, height / 2);
  ctx.scale(camera.zoom, camera.zoom);
  ctx.translate(camera.x, camera.y - (GRID_SIZE * TILE_H) / 2);

  // 2) Island deep ambient drop shadow, foam rings & sculpted rocky cliffs
  const cliffDepth = 52;
  const pN = gridToWorld(0, 0);
  const pE = gridToWorld(GRID_SIZE, 0);
  const pS = gridToWorld(GRID_SIZE, GRID_SIZE);
  const pW = gridToWorld(0, GRID_SIZE);

  // Deep ocean shadow beneath island landmass
  ctx.beginPath();
  ctx.moveTo(pN.x + 12, pN.y + 18);
  ctx.lineTo(pE.x + 28, pE.y + cliffDepth + 16);
  ctx.lineTo(pS.x + 8, pS.y + cliffDepth + 34);
  ctx.lineTo(pW.x - 16, pW.y + cliffDepth + 16);
  ctx.closePath();
  ctx.fillStyle = 'rgba(8, 24, 44, 0.42)';
  ctx.fill();

  // Animated concentric shore foam
  const foamExpand = reduced ? 18 : 18 + Math.sin(timeSec * 1.7) * 4.5;
  ctx.beginPath();
  ctx.moveTo(pN.x, pN.y - foamExpand * 0.55);
  ctx.lineTo(pE.x + foamExpand * 1.45, pE.y + cliffDepth * 0.65);
  ctx.lineTo(pS.x, pS.y + cliffDepth + foamExpand * 1.05);
  ctx.lineTo(pW.x - foamExpand * 1.45, pW.y + cliffDepth * 0.65);
  ctx.closePath();
  ctx.fillStyle = 'rgba(130, 214, 244, 0.24)';
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(pN.x, pN.y - foamExpand * 0.25);
  ctx.lineTo(pE.x + foamExpand * 0.72, pE.y + cliffDepth * 0.5);
  ctx.lineTo(pS.x, pS.y + cliffDepth + foamExpand * 0.52);
  ctx.lineTo(pW.x - foamExpand * 0.72, pW.y + cliffDepth * 0.5);
  ctx.closePath();
  ctx.fillStyle = 'rgba(232, 250, 255, 0.45)';
  ctx.fill();

  // Sculpted Left cliff face (W -> S) with sandstone/slate geological strata
  const leftGrad = ctx.createLinearGradient(pW.x, pW.y, pS.x, pS.y + cliffDepth);
  leftGrad.addColorStop(0, '#C98A5D');
  leftGrad.addColorStop(0.45, '#A96B44');
  leftGrad.addColorStop(1, '#6E4530');
  ctx.beginPath();
  ctx.moveTo(pW.x, pW.y);
  ctx.lineTo(pS.x, pS.y);
  ctx.lineTo(pS.x, pS.y + cliffDepth);
  ctx.lineTo(pW.x, pW.y + cliffDepth);
  ctx.closePath();
  ctx.fillStyle = leftGrad;
  ctx.fill();

  // Sculpted Right cliff face (S -> E) in deeper shade for crisp 3D volume
  const rightGrad = ctx.createLinearGradient(pS.x, pS.y, pE.x, pE.y + cliffDepth);
  rightGrad.addColorStop(0, '#8A5739');
  rightGrad.addColorStop(0.55, '#6C432D');
  rightGrad.addColorStop(1, '#472B1D');
  ctx.beginPath();
  ctx.moveTo(pS.x, pS.y);
  ctx.lineTo(pE.x, pE.y);
  ctx.lineTo(pE.x, pE.y + cliffDepth);
  ctx.lineTo(pS.x, pS.y + cliffDepth);
  ctx.closePath();
  ctx.fillStyle = rightGrad;
  ctx.fill();

  // Faceted rock bevels along both cliffs
  for (let i = 0; i < 9; i++) {
    const t0 = i / 9;
    const t1 = (i + 1) / 9;
    // Left rock ridges
    const lx0 = pW.x + (pS.x - pW.x) * t0;
    const ly0 = pW.y + (pS.y - pW.y) * t0;
    const lx1 = pW.x + (pS.x - pW.x) * t1;
    const ly1 = pW.y + (pS.y - pW.y) * t1;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 224, 186, 0.12)' : 'rgba(34, 18, 12, 0.18)';
    ctx.beginPath();
    ctx.moveTo(lx0, ly0 + 8);
    ctx.lineTo(lx1, ly1 + 8);
    ctx.lineTo(lx1 - 4, ly1 + cliffDepth);
    ctx.lineTo(lx0 + 3, ly0 + cliffDepth);
    ctx.closePath();
    ctx.fill();

    // Right rock ridges
    const rx0 = pS.x + (pE.x - pS.x) * t0;
    const ry0 = pS.y + (pE.y - pS.y) * t0;
    const rx1 = pS.x + (pE.x - pS.x) * t1;
    const ry1 = pS.y + (pE.y - pS.y) * t1;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 210, 170, 0.08)' : 'rgba(20, 10, 8, 0.24)';
    ctx.beginPath();
    ctx.moveTo(rx0, ry0 + 8);
    ctx.lineTo(rx1, ry1 + 8);
    ctx.lineTo(rx1, ry1 + cliffDepth);
    ctx.lineTo(rx0, ry0 + cliffDepth);
    ctx.closePath();
    ctx.fill();
  }

  // Lush overhanging turf lip along cliff tops
  ctx.strokeStyle = '#53913E';
  ctx.lineWidth = 7;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(pW.x, pW.y + 3);
  ctx.lineTo(pS.x, pS.y + 3);
  ctx.lineTo(pE.x, pE.y + 3);
  ctx.stroke();

  ctx.strokeStyle = '#73B452';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(pW.x, pW.y + 1);
  ctx.lineTo(pS.x, pS.y + 1);
  ctx.lineTo(pE.x, pE.y + 1);
  ctx.stroke();

  // Deep waterline ambient occlusion band
  ctx.strokeStyle = 'rgba(12, 34, 52, 0.5)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(pW.x, pW.y + cliffDepth);
  ctx.lineTo(pS.x, pS.y + cliffDepth);
  ctx.lineTo(pE.x, pE.y + cliffDepth);
  ctx.stroke();

  // Twin cascading waterfalls with splash mist
  const wf1X = pW.x + (pS.x - pW.x) * 0.42;
  const wf1Y = pW.y + (pS.y - pW.y) * 0.42;
  drawWaterfall(ctx, wf1X, wf1Y, 22, cliffDepth, timeSec, reduced);

  const wf2X = pS.x + (pE.x - pS.x) * 0.66;
  const wf2Y = pS.y + (pE.y - pS.y) * 0.66;
  drawWaterfall(ctx, wf2X, wf2Y, 16, cliffDepth, timeSec + 1.8, reduced);

  // Orbiting wooden sailboat gently cruising along the outer coast
  if (!reduced) {
    const sailPhase = (timeSec * 0.085) % 1;
    const angle = sailPhase * Math.PI * 2;
    const sx = Math.cos(angle) * 560;
    const sy = 250 + Math.sin(angle) * 240;
    const dir = -Math.sin(angle) >= 0 ? 1 : -1;
    if (sy > 150) {
      drawSailboat(ctx, sx, sy, dir, timeSec, lighting.nightFactor);
    }
  }

  // 3) Grass 12×12 diamond grid tiles with organic grass tufts & wildflowers
  for (let gx = 0; gx < GRID_SIZE; gx++) {
    for (let gy = 0; gy < GRID_SIZE; gy++) {
      const pos = gridToWorld(gx, gy);
      const unlocked = isCellUnlocked(gx, gy, state.unlockedParcels);
      const checker = (gx + gy) % 2 === 0;
      const noise = tileHash(gx, gy, 1);

      drawDiamond(ctx, pos.x, pos.y, TILE_W, TILE_H);
      if (unlocked) {
        const g1 = noise > 0.5 ? '#88C862' : '#82C35D';
        const g2 = noise > 0.5 ? '#7BB956' : '#76B452';
        ctx.fillStyle = checker ? g1 : g2;
      } else {
        ctx.fillStyle = checker ? '#759B75' : '#6C916C';
      }
      ctx.fill();

      ctx.strokeStyle = unlocked
        ? 'rgba(42, 86, 32, 0.14)'
        : 'rgba(28, 52, 32, 0.2)';
      ctx.lineWidth = 1;
      ctx.stroke();

      // Subtle organic grass blades & wildflowers on unlocked tiles
      if (unlocked && noise > 0.58) {
        const tx = pos.x + (tileHash(gx, gy, 2) - 0.5) * 34;
        const ty = pos.y + TILE_H / 2 + (tileHash(gx, gy, 3) - 0.5) * 14;
        ctx.strokeStyle = 'rgba(58, 114, 42, 0.36)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(tx, ty);
        ctx.lineTo(tx - 2, ty - 4);
        ctx.moveTo(tx + 2, ty);
        ctx.lineTo(tx + 4, ty - 3.5);
        ctx.stroke();
        if (noise > 0.84) {
          ctx.fillStyle = tileHash(gx, gy, 4) > 0.5 ? '#FFF3B0' : '#F8B4CD';
          ctx.beginPath();
          ctx.arc(tx + 5, ty - 2, 1.8, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Highlight hovered tile
      if (
        !input.isTitleBackdrop &&
        hoverCell &&
        hoverCell.x === gx &&
        hoverCell.y === gy &&
        !input.buildDefId &&
        !input.movingBuildingId
      ) {
        drawDiamond(ctx, pos.x, pos.y, TILE_W, TILE_H);
        ctx.fillStyle = unlocked
          ? 'rgba(255, 255, 255, 0.26)'
          : 'rgba(245, 184, 61, 0.24)';
        ctx.fill();
        ctx.strokeStyle = unlocked ? '#FFFFFF' : '#F5B83D';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    }
  }

  // 4) Locked parcel dashed fences & star cost badges
  for (const parcel of LAND_PARCELS) {
    if (state.unlockedParcels.includes(parcel.id)) continue;
    const w = parcel.x1 - parcel.x0 + 1;
    const h = parcel.y1 - parcel.y0 + 1;
    drawFootprintDiamond(ctx, parcel.x0, parcel.y0, w, h);
    ctx.fillStyle = 'rgba(24, 52, 34, 0.16)';
    ctx.fill();
    ctx.save();
    ctx.setLineDash([6, 5]);
    ctx.strokeStyle = 'rgba(251, 247, 238, 0.55)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();

    if (!input.isTitleBackdrop) {
      const center = gridToWorld(parcel.x0 + w / 2, parcel.y0 + h / 2);
      ctx.fillStyle = 'rgba(31, 42, 54, 0.78)';
      ctx.beginPath();
      ctx.roundRect(center.x - 28, center.y - 13, 56, 26, 13);
      ctx.fill();
      ctx.strokeStyle = '#F5B83D';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = '#FFE082';
      ctx.font = '700 13px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`★ ${parcel.starCost}`, center.x, center.y + 0.5);
    }
  }

  // 4.5) Built-in scenic Natural River & Crystal Lake feeding both cliff waterfalls
  for (const wc of NATURAL_WATER_CELLS) {
    drawNaturalWaterTile(ctx, wc.x, wc.y, wc.kind, timeSec, lighting.nightFactor, reduced);
  }
  // Tiny shimmer indicator for hovered water tiles
  if (
    !input.isTitleBackdrop &&
    hoverCell &&
    isNaturalWaterCell(hoverCell.x, hoverCell.y) &&
    !input.buildDefId &&
    !input.movingBuildingId
  ) {
    const wp = gridToWorld(hoverCell.x, hoverCell.y);
    drawDiamond(ctx, wp.x, wp.y, TILE_W, TILE_H);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  // 5) Draw roads & bridges (always beneath vehicles & buildings)
  const roadSet = new Set(state.roads.map((r) => `${r.gx},${r.gy}`));
  for (const r of state.roads) {
    drawRoadTile(ctx, r, roadSet);
  }

  // Update & draw moving vehicles on roads + strolling townsfolk + animals
  syncRoadEntities(state.roads, roadSet, state.buildings.length);
  if (!reduced) {
    stepRoadEntities(dt, roadSet);
  }

  // 6) Y-sorted buildings with enhanced directional cast shadows & night warm light pools
  const sortedBuildings = [...state.buildings]
    .filter((b) => b.instanceId !== input.movingBuildingId)
    .sort((a, b) => a.gx + a.gy - (b.gx + b.gy));

  // Cast shadows pass (drawn beneath structures, aligned to sun azimuth for realistic depth)
  for (const inst of sortedBuildings) {
    const def = BUILDING_MAP[inst.defId];
    if (
      !def ||
      def.id === 'pond' ||
      def.id === 'river_tile' ||
      def.id === 'flower_bed' ||
      def.id === 'fountain_plaza'
    )
      continue;
    const { w, h } = getRotatedFootprint(def, inst.rotation);
    const top = gridToWorld(inst.gx, inst.gy);
    const bot = gridToWorld(inst.gx + w, inst.gy + h);
    const cx = (top.x + bot.x) / 2;
    const cy = (top.y + bot.y) / 2;
    ctx.save();

    // Tight base ambient occlusion shadow for grounded architectural realism
    ctx.fillStyle = `rgba(12, 26, 18, ${(lighting.shadowAlpha * 0.62).toFixed(3)})`;
    drawFootprintDiamond(ctx, inst.gx, inst.gy, w, h);
    ctx.fill();

    // Long soft directional cast shadow projected along exact sun vector
    const shadowStretch = def.id === 'crystal_hotel' ? 1.55 : def.id === 'town_hall' ? 1.32 : 1.05;
    const sx = cx + lighting.shadowX * shadowStretch;
    const sy = cy + lighting.shadowY * shadowStretch;
    const shGrad = ctx.createRadialGradient(sx, sy, 4, sx, sy, w * TILE_W * 0.56);
    shGrad.addColorStop(
      0,
      lighting.nightFactor > 0.5
        ? `rgba(8, 16, 36, ${(lighting.shadowAlpha * 1.15).toFixed(3)})`
        : `rgba(18, 38, 22, ${(lighting.shadowAlpha * 1.05).toFixed(3)})`
    );
    shGrad.addColorStop(1, 'rgba(18, 38, 22, 0)');
    ctx.fillStyle = shGrad;
    ctx.beginPath();
    ctx.ellipse(
      sx,
      sy,
      w * TILE_W * 0.5 * shadowStretch,
      h * TILE_H * 0.52,
      lighting.sunsetFactor > 0.25 ? -0.18 : 0.14,
      0,
      Math.PI * 2
    );
    ctx.fill();

    // Cozy warm ground glow pool around buildings at sunset / night
    if (lighting.nightFactor > 0.25 && def.coinPerMin > 0) {
      const glowRadius = def.category === 'Luxury' ? 86 : 64;
      const glow = ctx.createRadialGradient(cx, cy + 6, 4, cx, cy + 6, glowRadius);
      glow.addColorStop(
        0,
        `rgba(255, 212, 118, ${(lighting.nightFactor * (def.category === 'Luxury' ? 0.48 : 0.36)).toFixed(3)})`
      );
      glow.addColorStop(1, 'rgba(255, 196, 86, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(cx, cy + 6, glowRadius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Draw vehicles and pedestrians smoothly navigating the road network
  for (const v of vehiclePool) {
    drawVehicleSprite(ctx, v, lighting.nightFactor);
  }
  for (const p of peoplePool) {
    drawTownPerson(ctx, p, timeSec, festivalActive, reduced);
  }
  drawAnimals(ctx, state, timeSec, reduced);

  for (const inst of sortedBuildings) {
    const isSelected = inst.instanceId === selectedBuildingId && !input.isTitleBackdrop;
    if (isSelected) {
      const def = BUILDING_MAP[inst.defId];
      if (def) {
        const { w, h } = getRotatedFootprint(def, inst.rotation);
        const pulse = reduced ? 1 : 0.72 + Math.sin(timeSec * 5) * 0.28;
        drawFootprintDiamond(ctx, inst.gx, inst.gy, w, h);
        ctx.fillStyle = `rgba(255, 244, 196, ${(0.24 * pulse).toFixed(3)})`;
        ctx.fill();
        ctx.strokeStyle = '#F5B83D';
        ctx.lineWidth = 3.2;
        ctx.stroke();
        if (def.canRotate) {
          drawFacingArrow(ctx, inst.gx, inst.gy, w, h, inst.rotation, '#F5B83D');
        }
      }
    }
    drawBuildingSprite(ctx, inst, timeSec, lighting.nightFactor, reduced);
  }

  // Overhead festival fairy lights & bunting garlands strung across roads
  drawFestivalDecor(ctx, state, timeSec, reduced);

  // 7) Ghost placement / move preview
  const previewDefId = input.movingBuildingId
    ? state.buildings.find((b) => b.instanceId === input.movingBuildingId)?.defId ?? null
    : input.buildDefId;
  const previewRot = input.movingBuildingId ? input.moveRotation : input.buildRotation;

  if (previewDefId && hoverCell) {
    const def = BUILDING_MAP[previewDefId];
    if (def) {
      const { w, h } = getRotatedFootprint(def, previewRot);
      const check = validatePlacement(
        state,
        previewDefId,
        hoverCell.x,
        hoverCell.y,
        previewRot,
        input.movingBuildingId ?? undefined
      );
      drawFootprintDiamond(ctx, hoverCell.x, hoverCell.y, w, h);
      ctx.fillStyle = check.valid
        ? 'rgba(16, 185, 129, 0.35)'
        : 'rgba(232, 93, 74, 0.38)';
      ctx.fill();
      ctx.strokeStyle = check.valid ? '#059669' : '#DC2626';
      ctx.lineWidth = 3;
      ctx.stroke();
      if (def.canRotate) {
        drawFacingArrow(
          ctx,
          hoverCell.x,
          hoverCell.y,
          w,
          h,
          previewRot,
          check.valid ? '#10b981' : '#e85d4a'
        );
      }

      // Ghost building preview
      ctx.save();
      ctx.globalAlpha = 0.78;
      drawBuildingSprite(
        ctx,
        {
          instanceId: '__ghost__',
          defId: previewDefId,
          gx: hoverCell.x,
          gy: hoverCell.y,
          rotation: previewRot,
          level: 1,
          storedCoins: 0,
          lastUpdatedAt: Date.now(),
        },
        timeSec,
        lighting.nightFactor,
        true
      );
      ctx.restore();
    }
  }

  // 8) Collectible coin bobbers above ready buildings
  if (!input.isTitleBackdrop) {
    for (const inst of sortedBuildings) {
      const def = BUILDING_MAP[inst.defId];
      if (!def || def.coinPerMin <= 0 || inst.storedCoins < 5) continue;
      const { w, h } = getRotatedFootprint(def, inst.rotation);
      const center = gridToWorld(inst.gx + w / 2, inst.gy + h / 2);
      const bob = reduced ? 0 : Math.sin(timeSec * 3.5 + inst.gx) * 3.5;
      const by = center.y - 52 + bob;

      ctx.fillStyle = '#FBF7EE';
      ctx.strokeStyle = '#D9950F';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(center.x, by, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#F5B223';
      ctx.beginPath();
      ctx.arc(center.x, by, 9.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#7A4C00';
      ctx.font = '700 10px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('¢', center.x, by + 0.5);
    }
  }

  // 9) Floating +Coins / +DevScore feedback pops
  const now = Date.now();
  for (const pop of floatingPops) {
    const age = (now - pop.createdAt) / 1100;
    if (age >= 1) continue;
    const p = gridToWorld(pop.gx + 0.5, pop.gy + 0.5);
    const alpha = Math.max(0, 1 - age * age);
    const py = p.y - 56 - age * 34;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = '700 15px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.strokeText(pop.text, p.x, py);
    ctx.fillStyle = pop.color;
    ctx.fillText(pop.text, p.x, py);
    ctx.restore();
  }

  ctx.restore();

  // 10) Soaring seagulls drifting gracefully across the bay
  if (!reduced) {
    ctx.save();
    for (let i = 0; i < 4; i++) {
      const gx = ((timeSec * (26 + i * 7) + i * 310) % (width + 160)) - 80;
      const gy = height * (0.14 + (i % 3) * 0.14) + Math.sin(timeSec * 0.9 + i * 2) * 18;
      drawSeagull(ctx, gx, gy, timeSec * 5.2 + i * 1.3, 0.72 + (i % 2) * 0.28);
    }
    ctx.restore();
  }

  // 11) Volumetric layered drifting clouds with soft underside shading
  if (!reduced) {
    ctx.save();
    for (let i = 0; i < 4; i++) {
      const cx = ((timeSec * (9 + i * 3) + i * 390) % (width + 320)) - 160;
      const cy = 54 + i * 94;
      // Cloud base shadow
      ctx.fillStyle =
        lighting.nightFactor > 0.5
          ? 'rgba(110, 134, 175, 0.12)'
          : lighting.sunsetFactor > 0.3
            ? 'rgba(214, 128, 108, 0.22)'
            : 'rgba(194, 218, 240, 0.28)';
      ctx.beginPath();
      ctx.ellipse(cx + 30, cy + 16, 68, 16, 0, 0, Math.PI * 2);
      ctx.fill();

      // Sunlit cloud crown
      ctx.fillStyle =
        lighting.nightFactor > 0.5
          ? 'rgba(205, 222, 246, 0.15)'
          : lighting.sunsetFactor > 0.3
            ? 'rgba(255, 226, 200, 0.4)'
            : 'rgba(255, 255, 255, 0.44)';
      ctx.beginPath();
      ctx.arc(cx, cy + 4, 26, 0, Math.PI * 2);
      ctx.arc(cx + 28, cy - 10, 34, 0, Math.PI * 2);
      ctx.arc(cx + 62, cy - 2, 28, 0, Math.PI * 2);
      ctx.arc(cx + 84, cy + 8, 20, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // 12) Rich Atmospheric Particle Effects: Glowing Sunbeams, Floating Blossoms & Rain
  if (state.settings.weatherEnabled && !reduced) {

    // Always layer gentle glowing sunbeams when clear (strong) or blossoms (soft dreamy shafts)
    const beamStrength = weather === 'clear' ? 1.0 : weather === 'blossoms' ? 0.52 : 0;
    if (beamStrength > 0) {
      drawGlowingSunbeams(
        ctx,
        width,
        height,
        sunPx,
        sunPy,
        timeSec,
        lighting.nightFactor,
        lighting.sunsetFactor,
        beamStrength
      );

      // Drifting glowing golden dust motes (or warm fireflies at night)
      ctx.save();
      for (const m of motePool) {
        m.x = (m.x + (m.vx + Math.sin(timeSec * 0.6 + m.phase) * 0.006) * dt + 1) % 1;
        m.y = (m.y + m.vy * dt + 1) % 1;
        const mx = m.x * width;
        const my = m.y * height;
        const pulse = 0.35 + 0.65 * Math.sin(timeSec * 2.2 + m.phase);
        const moteColor =
          lighting.nightFactor > 0.5
            ? [255, 226, 118]
            : lighting.sunsetFactor > 0.25
              ? [255, 214, 150]
              : [255, 250, 212];
        const glowR = m.size * (lighting.nightFactor > 0.5 ? 4.2 : 3.2);
        const mg = ctx.createRadialGradient(mx, my, 0, mx, my, glowR);
        mg.addColorStop(
          0,
          `rgba(${moteColor[0]}, ${moteColor[1]}, ${moteColor[2]}, ${(0.62 * pulse * beamStrength).toFixed(3)})`
        );
        mg.addColorStop(1, `rgba(${moteColor[0]}, ${moteColor[1]}, ${moteColor[2]}, 0)`);
        ctx.fillStyle = mg;
        ctx.beginPath();
        ctx.arc(mx, my, glowR, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Floating notched sakura cherry blossoms with parallax depth & tumbling sway
    if (weather === 'blossoms') {
      ctx.save();
      for (const b of blossomPool) {
        const gust = Math.sin(timeSec * 1.15 + b.swaySeed) * 0.025 * b.depth;
        b.x = (b.x + (b.vx + gust) * dt + 1) % 1;
        b.y = (b.y + b.vy * dt + 1) % 1;
        b.rot += b.vrot * dt;
        const sx = b.x * width;
        const sy = b.y * height;
        drawSakuraPetal(
          ctx,
          sx,
          sy,
          b.size,
          b.rot,
          timeSec * 1.8 + b.swaySeed,
          b.color,
          b.alpha * (lighting.nightFactor > 0.55 ? 0.72 : 1)
        );
      }
      ctx.restore();
    }

    // Dramatic multi-depth rain streaks + surface splash ripple rings
    if (weather === 'rain') {
      // Subtle cool storm-mist atmosphere
      ctx.fillStyle = 'rgba(32, 56, 86, 0.16)';
      ctx.fillRect(0, 0, width, height);

      ctx.save();
      ctx.lineCap = 'round';
      for (const r of rainPool) {
        r.x = (r.x - 0.19 * r.speed * dt + 1) % 1;
        r.y = (r.y + r.speed * dt) % 1;
        const rx = r.x * width;
        const ry = r.y * height;
        const dx = -r.len * 0.22;
        const dy = r.len;

        const rg = ctx.createLinearGradient(rx, ry, rx + dx, ry + dy);
        rg.addColorStop(0, `rgba(210, 236, 255, 0)`);
        rg.addColorStop(1, `rgba(220, 242, 255, ${r.alpha.toFixed(3)})`);
        ctx.strokeStyle = rg;
        ctx.lineWidth = r.depth > 1.05 ? 1.8 : 1.15;
        ctx.beginPath();
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx + dx, ry + dy);
        ctx.stroke();
      }
      ctx.restore();

      // Spawn surface splash ripples on island & water
      if (splashPool.length < 26 && Math.random() < dt * 24) {
        splashPool.push({
          x: 0.12 + Math.random() * 0.76,
          y: 0.28 + Math.random() * 0.62,
          age: 0,
          maxAge: 0.42 + Math.random() * 0.28,
          radius: 7 + Math.random() * 11,
        });
      }

      ctx.save();
      for (let i = splashPool.length - 1; i >= 0; i--) {
        const sp = splashPool[i];
        sp.age += dt;
        if (sp.age >= sp.maxAge) {
          splashPool.splice(i, 1);
          continue;
        }
        const p = sp.age / sp.maxAge;
        const sx = sp.x * width;
        const sy = sp.y * height;
        const rr = sp.radius * (0.35 + p * 0.9);
        const alpha = (1 - p) * 0.48;
        ctx.strokeStyle = `rgba(228, 248, 255, ${alpha.toFixed(3)})`;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.ellipse(sx, sy, rr, rr * 0.36, 0, 0, Math.PI * 2);
        ctx.stroke();

        // Tiny leaping splash crown on impact
        if (p < 0.35) {
          const hop = (1 - p / 0.35) * 4;
          ctx.fillStyle = `rgba(235, 250, 255, ${(alpha * 1.1).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(sx - rr * 0.35, sy - hop, 1.3, 0, Math.PI * 2);
          ctx.arc(sx + rr * 0.3, sy - hop * 0.8, 1.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    } else if (splashPool.length > 0) {
      splashPool.length = 0;
    }
  }

  // 12.5) Festival Sky Lanterns & Confetti Sparkles
  if (festivalActive && activeFestivalDef && !reduced) {
    ctx.save();
    if (activeFestivalDef.effectStyle === 'lanterns' || activeFestivalDef.effectStyle === 'harvest') {
      for (const l of lanternPool) {
        l.y = (l.y - l.speed * dt + 1) % 1;
        const lx =
          l.x * width + Math.sin(timeSec * 0.9 + l.swaySeed) * 24;
        const ly = l.y * height;
        const halo = ctx.createRadialGradient(lx, ly, 1, lx, ly, l.size * 2.8);
        halo.addColorStop(0, 'rgba(255, 224, 128, 0.58)');
        halo.addColorStop(1, 'rgba(255, 190, 96, 0)');
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(lx, ly, l.size * 2.8, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = l.color;
        ctx.beginPath();
        ctx.roundRect(lx - l.size * 0.55, ly - l.size * 0.7, l.size * 1.1, l.size * 1.35, 3);
        ctx.fill();
        ctx.fillStyle = '#FFF9DB';
        ctx.beginPath();
        ctx.arc(lx, ly + l.size * 0.15, l.size * 0.28, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    if (activeFestivalDef.effectStyle === 'fair' || activeFestivalDef.effectStyle === 'harvest') {
      for (const c of confettiPool) {
        c.x = (c.x + c.vx * dt + 1) % 1;
        c.y = (c.y + c.vy * dt) % 1;
        c.rot += c.vrot * dt;
        ctx.save();
        ctx.translate(c.x * width, c.y * height);
        ctx.rotate(c.rot);
        ctx.fillStyle = c.color;
        ctx.fillRect(-c.size / 2, -c.size * 0.35, c.size, c.size * 0.7);
        ctx.restore();
      }
    }
    ctx.restore();
  }

  // 13) Subtle Day/Sunset/Night atmospheric color glaze
  ctx.fillStyle = lighting.tint;
  ctx.fillRect(0, 0, width, height);

  // 14) Soft cinematic vignette framing the island diorama
  const vig = ctx.createRadialGradient(
    width / 2,
    height / 2,
    Math.min(width, height) * 0.34,
    width / 2,
    height / 2,
    Math.max(width, height) * 0.78
  );
  vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
  vig.addColorStop(1, lighting.nightFactor > 0.5 ? 'rgba(6, 12, 26, 0.52)' : 'rgba(14, 34, 58, 0.24)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, width, height);
}
