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

const SEPIA_INK = '#2B211B';
let paperGrainPattern: CanvasPattern | null = null;
let paperGrainAttempted = false;

function getPaperGrainPattern(ctx: CanvasRenderingContext2D): CanvasPattern | null {
  if (paperGrainAttempted) return paperGrainPattern;
  paperGrainAttempted = true;
  if (typeof document === 'undefined') return null;
  const off = document.createElement('canvas');
  off.width = 128;
  off.height = 128;
  const octx = off.getContext('2d');
  if (!octx) return null;
  // Subtle woodblock paper tooth speckles & soft horizontal fiber lines
  let seed = 4173;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 620; i++) {
    const x = rand() * 128;
    const y = rand() * 128;
    const light = rand() > 0.5;
    octx.fillStyle = light ? 'rgba(255, 248, 232, 0.065)' : 'rgba(62, 42, 26, 0.048)';
    octx.fillRect(x, y, rand() > 0.85 ? 2 : 1, 1);
  }
  octx.strokeStyle = 'rgba(72, 48, 30, 0.028)';
  octx.lineWidth = 1;
  for (let y = 3; y < 128; y += 9) {
    octx.beginPath();
    octx.moveTo(0, y);
    octx.lineTo(128, y + (rand() - 0.5) * 1.4);
    octx.stroke();
  }
  paperGrainPattern = ctx.createPattern(off, 'repeat');
  return paperGrainPattern;
}

function drawNauticalChartOverlay(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  nightFactor: number
) {
  ctx.save();
  const lineAlpha = nightFactor > 0.5 ? 0.06 : 0.1;
  ctx.strokeStyle =
    nightFactor > 0.5 ? `rgba(210, 225, 245, ${lineAlpha})` : `rgba(250, 242, 220, ${lineAlpha})`;
  ctx.lineWidth = 1;

  // Faint cartographer rhumb lines radiating from lower-left compass anchor
  const rx = Math.max(76, Math.min(130, width * 0.1));
  const ry = height - Math.max(110, Math.min(150, height * 0.16));
  const maxR = Math.hypot(width, height);
  for (let i = 0; i < 16; i++) {
    const a = (i * Math.PI) / 8;
    ctx.beginPath();
    ctx.moveTo(rx + Math.cos(a) * 32, ry + Math.sin(a) * 32);
    ctx.lineTo(rx + Math.cos(a) * maxR, ry + Math.sin(a) * maxR);
    ctx.stroke();
  }

  // Etched miniature compass rose in lower-left sea margin (only when viewport permits)
  if (width >= 520 && height >= 420) {
    const roseAlpha = nightFactor > 0.5 ? 0.28 : 0.34;
    ctx.save();
    ctx.translate(rx, ry);
    ctx.globalAlpha = roseAlpha;
    ctx.strokeStyle = nightFactor > 0.5 ? '#E9D6A8' : '#FFF7E4';
    ctx.fillStyle = nightFactor > 0.5 ? '#E9D6A8' : '#FFF7E4';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(0, 0, 28, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, 23, 0, Math.PI * 2);
    ctx.stroke();
    for (let i = 0; i < 8; i++) {
      ctx.save();
      ctx.rotate((i * Math.PI) / 4);
      const len = i % 2 === 0 ? 25 : 16;
      const hw = i % 2 === 0 ? 4.2 : 2.8;
      ctx.beginPath();
      ctx.moveTo(0, -len);
      ctx.lineTo(hw, 0);
      ctx.lineTo(0, -3);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(0, -len);
      ctx.lineTo(-hw, 0);
      ctx.lineTo(0, -3);
      ctx.closePath();
      ctx.stroke();
      ctx.restore();
    }
    ctx.beginPath();
    ctx.arc(0, 0, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = '700 9px "Fraunces", Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('N', 0, -36);
    ctx.restore();
  }
  ctx.restore();
}

function drawRiverBoat(
  ctx: CanvasRenderingContext2D,
  gx: number,
  gy: number,
  headingDx: number,
  headingDy: number,
  hullColor: string,
  timeSec: number,
  reduced: boolean
) {
  const pos = gridToWorld(gx, gy);
  const bob = reduced ? 0 : Math.sin(timeSec * 3.1 + gx * 2) * 1.3;
  const x = pos.x;
  const y = pos.y + bob;
  const angle = Math.atan2(headingDy, headingDx) * 0.22;

  ctx.save();
  ctx.translate(x, y);
  // Subtle hatched water wake behind boat
  ctx.strokeStyle = 'rgba(245, 252, 255, 0.58)';
  ctx.lineWidth = 1.2;
  ctx.lineCap = 'round';
  const wakeDir = headingDx >= 0 ? -1 : 1;
  ctx.beginPath();
  ctx.moveTo(wakeDir * 9, 2);
  ctx.lineTo(wakeDir * 19, 5);
  ctx.moveTo(wakeDir * 8, 4);
  ctx.lineTo(wakeDir * 16, 8);
  ctx.stroke();

  ctx.rotate(angle);
  // Water shadow
  ctx.fillStyle = 'rgba(18, 52, 74, 0.28)';
  ctx.beginPath();
  ctx.ellipse(0, 4.5, 11, 3.8, 0, 0, Math.PI * 2);
  ctx.fill();
  // Carved timber skiff hull
  ctx.fillStyle = hullColor;
  ctx.strokeStyle = SEPIA_INK;
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(-11, 0);
  ctx.quadraticCurveTo(0, 6.5, 12, -0.5);
  ctx.lineTo(9, -3.5);
  ctx.lineTo(-8, -3);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Bench thwart & tiny oar
  ctx.fillStyle = '#E6D4B8';
  ctx.fillRect(-3.5, -2.2, 7, 2);
  ctx.strokeStyle = '#6B442A';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(1, -1.5);
  ctx.lineTo(wakeDir * 7, 4.5);
  ctx.stroke();
  ctx.restore();
}

function drawWoodenSurveyPeg(ctx: CanvasRenderingContext2D, wx: number, wy: number) {
  ctx.save();
  ctx.fillStyle = 'rgba(28, 32, 20, 0.26)';
  ctx.beginPath();
  ctx.ellipse(wx + 1.5, wy + 2, 4.5, 2.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#8C5B35';
  ctx.strokeStyle = SEPIA_INK;
  ctx.lineWidth = 1;
  ctx.fillRect(wx - 2.2, wy - 9, 4.4, 10.5);
  ctx.strokeRect(wx - 2.2, wy - 9, 4.4, 10.5);
  ctx.fillStyle = '#D79B2D';
  ctx.beginPath();
  ctx.arc(wx, wy - 9.5, 2.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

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
  let coordHash = 0;
  for (let i = 0; i < roads.length; i++) {
    const r = roads[i];
    coordHash = (coordHash * 31 + r.gx * 17 + r.gy * 13 + 7) | 0;
  }
  const sig = `${roads.length}:${coordHash}:${buildingCount}`;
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
  reduced: boolean,
  isWaterNeighbor?: (nx: number, ny: number) => boolean
) {
  const pos = gridToWorld(gx, gy);
  const cx = pos.x;
  const cy = pos.y + TILE_H / 2;
  const hw = TILE_W / 2;
  const hh = TILE_H / 2;

  const top = { x: cx, y: pos.y };
  const right = { x: cx + hw, y: cy };
  const bottom = { x: cx, y: pos.y + TILE_H };
  const left = { x: cx - hw, y: cy };

  // Fill water seamlessly edge-to-edge so adjacent river/lake tiles form one continuous body
  drawDiamond(ctx, pos.x, pos.y, TILE_W + 1.5, TILE_H + 1);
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

  // Draw sandy rocky embankments ONLY on edges bordering land (eliminates inner diamond seams)
  if (isWaterNeighbor) {
    ctx.save();
    ctx.strokeStyle = nightFactor > 0.55 ? '#6B5D4A' : '#B59E78';
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    if (!isWaterNeighbor(gx, gy - 1)) {
      ctx.beginPath();
      ctx.moveTo(top.x, top.y + 0.5);
      ctx.lineTo(right.x, right.y + 0.5);
      ctx.stroke();
    }
    if (!isWaterNeighbor(gx - 1, gy)) {
      ctx.beginPath();
      ctx.moveTo(top.x, top.y + 0.5);
      ctx.lineTo(left.x, left.y + 0.5);
      ctx.stroke();
    }
    if (!isWaterNeighbor(gx + 1, gy)) {
      ctx.strokeStyle = nightFactor > 0.55 ? '#554A3A' : '#9B8562';
      ctx.beginPath();
      ctx.moveTo(right.x, right.y);
      ctx.lineTo(bottom.x, bottom.y);
      ctx.stroke();
    }
    if (!isWaterNeighbor(gx, gy + 1)) {
      ctx.strokeStyle = nightFactor > 0.55 ? '#554A3A' : '#9B8562';
      ctx.beginPath();
      ctx.moveTo(left.x, left.y);
      ctx.lineTo(bottom.x, bottom.y);
      ctx.stroke();
    }
    ctx.restore();
  }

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

function drawIslandMountain(
  ctx: CanvasRenderingContext2D,
  pN: { x: number; y: number },
  pW: { x: number; y: number },
  pE: { x: number; y: number },
  timeSec: number,
  nightFactor: number,
  sunsetFactor: number,
  reduced: boolean
) {
  // Position sculpted 3-peak alpine ridge snugly behind the island's northern crest
  const baseL = { x: pN.x + (pW.x - pN.x) * 0.44, y: pN.y + (pW.y - pN.y) * 0.44 + 8 };
  const baseR = { x: pN.x + (pE.x - pN.x) * 0.56, y: pN.y + (pE.y - pN.y) * 0.56 + 8 };

  const rockLight =
    nightFactor > 0.45
      ? '#4D5C70'
      : sunsetFactor > 0.25
        ? '#A07C6D'
        : '#8B9096';
  const rockMid =
    nightFactor > 0.45
      ? '#38465A'
      : sunsetFactor > 0.25
        ? '#735754'
        : '#69727D';
  const rockShade =
    nightFactor > 0.45
      ? '#263245'
      : sunsetFactor > 0.25
        ? '#4E3B46'
        : '#4A5463';
  const snowLit =
    nightFactor > 0.45
      ? '#C8D9EC'
      : sunsetFactor > 0.25
        ? '#FFE4CF'
        : '#F7FAFD';
  const snowShade =
    nightFactor > 0.45
      ? '#8FA7C2'
      : sunsetFactor > 0.25
        ? '#D9B1B2'
        : '#CFE0EE';

  ctx.save();

  // Helper to paint a faceted alpine peak with sunlit & shaded faces + jagged snow cap
  const drawPeak = (
    cx: number,
    baseY: number,
    halfW: number,
    height: number,
    snowRatio: number,
    ridgeShift: number
  ) => {
    const peakX = cx + ridgeShift;
    const peakY = baseY - height;

    // Left sunlit granite face
    ctx.beginPath();
    ctx.moveTo(cx - halfW, baseY);
    ctx.lineTo(peakX, peakY);
    ctx.lineTo(cx + halfW * 0.08, baseY);
    ctx.closePath();
    ctx.fillStyle = rockLight;
    ctx.fill();

    // Secondary rocky rib on left slope for sculptural volume
    ctx.beginPath();
    ctx.moveTo(cx - halfW * 0.48, baseY);
    ctx.lineTo(peakX - halfW * 0.14, peakY + height * 0.28);
    ctx.lineTo(cx + halfW * 0.02, baseY);
    ctx.closePath();
    ctx.fillStyle = rockMid;
    ctx.fill();

    // Right shaded slate face
    ctx.beginPath();
    ctx.moveTo(peakX, peakY);
    ctx.lineTo(cx + halfW, baseY);
    ctx.lineTo(cx + halfW * 0.04, baseY);
    ctx.closePath();
    ctx.fillStyle = rockShade;
    ctx.fill();

    // Crisp jagged snow cap (lit left / shaded right)
    const sY = peakY + height * snowRatio;
    const sL = peakX - halfW * snowRatio * 0.92;
    const sR = peakX + halfW * snowRatio * 0.92;
    const sM = cx + halfW * 0.04 * snowRatio + ridgeShift * (1 - snowRatio);

    ctx.beginPath();
    ctx.moveTo(peakX, peakY);
    ctx.lineTo(sL, sY + 6);
    ctx.lineTo(sL + (sM - sL) * 0.35, sY - 4);
    ctx.lineTo(sM - 6, sY + 11);
    ctx.lineTo(sM + 4, sY + 2);
    ctx.closePath();
    ctx.fillStyle = snowLit;
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(peakX, peakY);
    ctx.lineTo(sM + 4, sY + 2);
    ctx.lineTo(sM + (sR - sM) * 0.45, sY + 12);
    ctx.lineTo(sR - 10, sY - 2);
    ctx.lineTo(sR, sY + 7);
    ctx.closePath();
    ctx.fillStyle = snowShade;
    ctx.fill();
  };

  // Flanking back peaks first
  drawPeak(pN.x - 178, baseL.y + 38, 138, 148, 0.34, -10);
  drawPeak(pN.x + 195, baseR.y + 42, 152, 166, 0.38, 14);
  // Central majestic Harborleaf Peak
  drawPeak(pN.x + 4, pN.y + 24, 196, 224, 0.4, -8);

  // Subtle mountain spring ribbon descending from central snowline
  const streamGrad = ctx.createLinearGradient(pN.x - 6, pN.y - 98, pN.x + 12, pN.y + 18);
  streamGrad.addColorStop(0, 'rgba(218, 246, 255, 0.78)');
  streamGrad.addColorStop(1, 'rgba(78, 182, 224, 0.55)');
  ctx.strokeStyle = streamGrad;
  ctx.lineWidth = 4.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(pN.x - 14, pN.y - 96);
  ctx.quadraticCurveTo(pN.x - 2, pN.y - 52, pN.x - 18, pN.y - 16);
  ctx.quadraticCurveTo(pN.x - 10, pN.y + 2, pN.x - 4, pN.y + 18);
  ctx.stroke();

  // Animated alpine cloud mist drifting gently across the mid-slopes
  const mistDrift = reduced ? 0 : Math.sin(timeSec * 0.45) * 18;
  ctx.fillStyle =
    nightFactor > 0.45
      ? 'rgba(170, 196, 224, 0.16)'
      : 'rgba(255, 252, 246, 0.34)';
  ctx.beginPath();
  ctx.ellipse(pN.x - 110 + mistDrift, pN.y - 52, 68, 14, -0.05, 0, Math.PI * 2);
  ctx.ellipse(pN.x + 92 - mistDrift * 0.8, pN.y - 68, 76, 15, 0.04, 0, Math.PI * 2);
  ctx.fill();

  // Pine foothill treeline anchoring mountain naturally into island grass
  for (let i = 0; i < 16; i++) {
    const t = i / 15;
    const fx = pN.x - 230 + t * 470;
    const arch = Math.sin(t * Math.PI);
    const fy = pN.y + 92 - arch * 68 + Math.sin(i * 2.1) * 5;
    const scale = 0.72 + (tileHash(i, 3, 21) * 0.42);
    const topC = nightFactor > 0.45 ? '#2B5342' : '#3E7A45';
    const botC = nightFactor > 0.45 ? '#1E3C31' : '#2C5934';
    // Layered pine silhouette
    ctx.fillStyle = botC;
    ctx.beginPath();
    ctx.moveTo(fx, fy - 24 * scale);
    ctx.lineTo(fx - 10 * scale, fy);
    ctx.lineTo(fx + 10 * scale, fy);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = topC;
    ctx.beginPath();
    ctx.moveTo(fx, fy - 32 * scale);
    ctx.lineTo(fx - 7.5 * scale, fy - 11 * scale);
    ctx.lineTo(fx + 7.5 * scale, fy - 11 * scale);
    ctx.closePath();
    ctx.fill();
  }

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

  // Subtle carved woodblock sepia-ink default edge for tangible hand-inked volume
  const inkStroke = stroke ?? 'rgba(43, 33, 27, 0.38)';
  const lw = stroke ? 0.95 : 0.78;

  // Left face (W -> S)
  ctx.beginPath();
  ctx.moveTo(pW.x, pW.y);
  ctx.lineTo(pS.x, pS.y);
  ctx.lineTo(pS.x, pS.y + height);
  ctx.lineTo(pW.x, pW.y + height);
  ctx.closePath();
  ctx.fillStyle = leftColor;
  ctx.fill();
  ctx.strokeStyle = inkStroke;
  ctx.lineWidth = lw;
  ctx.lineJoin = 'round';
  ctx.stroke();

  // Right face (S -> E)
  ctx.beginPath();
  ctx.moveTo(pS.x, pS.y);
  ctx.lineTo(pE.x, pE.y);
  ctx.lineTo(pE.x, pE.y + height);
  ctx.lineTo(pS.x, pS.y + height);
  ctx.closePath();
  ctx.fillStyle = rightColor;
  ctx.fill();
  ctx.strokeStyle = inkStroke;
  ctx.lineWidth = lw;
  ctx.lineJoin = 'round';
  ctx.stroke();

  // Top face
  ctx.beginPath();
  ctx.moveTo(pN.x, pN.y);
  ctx.lineTo(pE.x, pE.y);
  ctx.lineTo(pS.x, pS.y);
  ctx.lineTo(pW.x, pW.y);
  ctx.closePath();
  ctx.fillStyle = topColor;
  ctx.fill();
  ctx.strokeStyle = inkStroke;
  ctx.lineWidth = lw;
  ctx.lineJoin = 'round';
  ctx.stroke();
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

  // Unflipped Tier 2/3 courtyard edging & lush perimeter hedges on producing buildings
  if (def.coinPerMin > 0 && tier >= 2) {
    drawFootprintDiamond(ctx, inst.gx, inst.gy, w, h);
    ctx.strokeStyle = tier >= 3 ? '#D79B2D' : '#8F704B';
    ctx.lineWidth = tier >= 3 ? 2.4 : 1.6;
    ctx.stroke();
    if (tier >= 3) {
      drawFootprintDiamond(ctx, inst.gx + 0.06, inst.gy + 0.06, Math.max(0.2, w - 0.12), Math.max(0.2, h - 0.12));
      ctx.fillStyle = 'rgba(232, 221, 198, 0.34)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(130, 102, 68, 0.45)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    // Corner courtyard garden hedges & blooming flower boxes
    const pCornerN = gridToWorld(inst.gx + 0.14, inst.gy + 0.14);
    const pCornerS = gridToWorld(inst.gx + w - 0.14, inst.gy + h - 0.14);
    const bushSpots = [
      { x: pCornerN.x - 14, y: pCornerN.y + 10 },
      { x: pCornerS.x + 12, y: pCornerS.y - 10 },
    ];
    for (let bi = 0; bi < bushSpots.length; bi++) {
      const bs = bushSpots[bi];
      ctx.fillStyle = '#3C6E42';
      ctx.strokeStyle = SEPIA_INK;
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.ellipse(bs.x, bs.y, 5.8, 3.6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = tier >= 3 ? '#F5B83D' : '#F38DB0';
      ctx.beginPath();
      ctx.arc(bs.x - 1.5, bs.y - 1, 1.4, 0, Math.PI * 2);
      ctx.arc(bs.x + 1.8, bs.y + 0.4, 1.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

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

      // Clipped isometric glass sheen over left tower face
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(cx - 28, cy - 42);
      ctx.lineTo(cx, cy - 30);
      ctx.lineTo(cx, cy - 30 - towerH);
      ctx.lineTo(cx - 28, cy - 42 - towerH);
      ctx.closePath();
      ctx.clip();
      ctx.fillStyle = glassGradL;
      ctx.globalAlpha = 0.55;
      ctx.fillRect(cx - 30, cy - 44 - towerH, 32, towerH + 18);
      ctx.globalAlpha = 1;

      // Diagonal specular glass reflection band
      ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
      ctx.beginPath();
      ctx.moveTo(cx - 24, cy - 34);
      ctx.lineTo(cx - 14, cy - 28);
      ctx.lineTo(cx - 14, cy - 28 - towerH);
      ctx.lineTo(cx - 24, cy - 34 - towerH);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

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

    case 'townhouse': {
      // Narrow European 2-story gabled rowhouse with dormers & flower boxes
      const th = 32 + tier * 5;
      drawIsoBox(ctx, cx, cy - 10, 44, 40, th, '#F5F0E6', '#ECE6DA', '#D2C9B8', '#8C8478');
      // Steep slate gable roof
      drawIsoBox(ctx, cx, cy - 10 - th, 48, 44, 8, '#4D7596', '#3A5E7A', '#29445B', '#1C3042');
      // Dormer peak & chimney
      drawIsoBox(ctx, cx - 4, cy - 18 - th, 18, 16, 8, '#F5F0E6', '#ECE6DA', '#C8C0B2', '#8C8478');
      ctx.fillStyle = '#3A5E7A';
      ctx.fillRect(cx - 13, cy - 28 - th, 18, 4);
      drawIsoBox(ctx, cx + 11, cy - 18 - th, 8, 8, 12, '#A8624D', '#8C4D3B', '#6B3A2C', '#4D281E');
      // Tall sunlit/night-lit windows with terracotta flower boxes
      ctx.fillStyle = nightFactor > 0.35 ? '#FFE590' : '#7BC1E0';
      for (const wy of [-22, -34]) {
        ctx.fillRect(cx - 12, cy + wy, 6, 8);
        ctx.fillRect(cx + 5, cy + wy + 2, 6, 8);
      }
      ctx.fillStyle = '#539C4D';
      ctx.fillRect(cx - 13, cy - 14, 8, 2.5);
      ctx.fillRect(cx + 4, cy - 12, 8, 2.5);
      // Warm painted front door
      ctx.fillStyle = '#C94D3E';
      ctx.fillRect(cx - 11, cy - 9, 6, 9);
      break;
    }

    case 'beach_bungalow': {
      // Elevated coastal veranda deck
      drawIsoBox(ctx, cx, cy - 4, 54, 48, 5, '#D4B082', '#B89262', '#947249', '#6E5233');
      // Breezy whitewashed cabin walls
      const bh = 18 + tier * 3;
      drawIsoBox(ctx, cx - 2, cy - 9, 40, 36, bh, '#FFFFFF', '#FBF5E6', '#DFD6C4', '#9B9280');
      // Vibrant turquoise hipped roof
      drawIsoBox(ctx, cx - 2, cy - 9 - bh, 48, 42, 7, '#3BB9CC', '#2296A8', '#17707F', '#104D58');
      // Striped porch awning
      ctx.fillStyle = '#E85D4A';
      ctx.fillRect(cx - 18, cy - 12, 16, 4);
      ctx.fillStyle = '#FFF9EE';
      ctx.fillRect(cx - 14, cy - 12, 4, 4);
      ctx.fillRect(cx - 6, cy - 12, 4, 4);
      // Glowing veranda window
      ctx.fillStyle = nightFactor > 0.35 ? '#FFE590' : '#8AD4E8';
      ctx.fillRect(cx + 5, cy - 18, 9, 7);
      // Corner potted palm
      drawTree(ctx, cx + 19, cy - 4, 0.45, '#59B862', '#3A8744', sway * 0.7);
      break;
    }

    case 'alpine_chalet': {
      // Stone hearth foundation
      drawIsoBox(ctx, cx, cy - 4, 50, 44, 6, '#A6A29B', '#87837C', '#69655E', '#4A4742');
      // Warm honey-timber lodge core
      const ch = 18 + tier * 3;
      drawIsoBox(ctx, cx, cy - 10, 40, 36, ch, '#D6A36D', '#B88454', '#8F623A', '#5C3C22');
      // Steep A-frame cedar gable roof dusted with crisp mountain snow
      ctx.beginPath();
      ctx.moveTo(cx - 26, cy - 10 - ch + 8);
      ctx.lineTo(cx, cy - 34 - ch);
      ctx.lineTo(cx + 26, cy - 10 - ch + 8);
      ctx.lineTo(cx + 22, cy - 10 - ch + 14);
      ctx.lineTo(cx, cy - 26 - ch);
      ctx.lineTo(cx - 22, cy - 10 - ch + 14);
      ctx.closePath();
      ctx.fillStyle = '#69442E';
      ctx.fill();
      // Crisp snow trim along eaves & ridge
      ctx.strokeStyle = nightFactor > 0.45 ? '#C4D9F0' : '#F8FBFF';
      ctx.lineWidth = 3.5;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(cx - 25, cy - 10 - ch + 7);
      ctx.lineTo(cx, cy - 34 - ch);
      ctx.lineTo(cx + 25, cy - 10 - ch + 7);
      ctx.stroke();
      // Glowing hearth windows & wooden balcony rail
      ctx.fillStyle = nightFactor > 0.35 ? '#FFDF82' : '#85C4DC';
      ctx.fillRect(cx - 12, cy - 20, 8, 7);
      ctx.fillRect(cx + 4, cy - 19, 8, 7);
      ctx.fillStyle = '#6E4528';
      ctx.fillRect(cx - 14, cy - 13, 28, 2.5);
      // Tiny stone chimney with soft woodsmoke
      drawIsoBox(ctx, cx + 11, cy - 24 - ch, 8, 8, 10, '#A8A49C', '#87837C', '#68645E', '#4A4742');
      if (!reducedMotion) {
        for (let i = 0; i < 2; i++) {
          const p = (timeSec * 0.55 + i * 0.5 + inst.gx * 0.2) % 1;
          ctx.fillStyle = `rgba(242, 240, 235, ${(0.55 * (1 - p)).toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(cx + 12 + p * 8, cy - 36 - ch - p * 22, 3 + p * 4.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      break;
    }

    case 'country_manor': {
      // Manicured hedge border on courtyard
      drawIsoBox(ctx, cx, cy - 4, 80, 44, 5, '#5EA34D', '#47823A', '#34612B', '#23421D');
      // Half-timbered cream estate wings
      const mh = 24 + tier * 4;
      drawIsoBox(ctx, cx - 4, cy - 9, 68, 36, mh, '#FFFFFF', '#F5EFE2', '#DAD0BC', '#8E8474');
      // Decorative dark Tudor timber beams
      ctx.strokeStyle = '#5E422E';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(cx - 28, cy - 15);
      ctx.lineTo(cx - 4, cy - 4);
      ctx.moveTo(cx - 20, cy - 9 - mh);
      ctx.lineTo(cx - 20, cy - 9);
      ctx.moveTo(cx + 10, cy - 9 - mh);
      ctx.lineTo(cx + 10, cy - 9);
      ctx.stroke();
      // Steep terracotta hip roof + front gable dormer
      drawIsoBox(ctx, cx - 4, cy - 9 - mh, 74, 42, 9, '#B05742', '#8E4332', '#6B3023', '#4A2017');
      drawIsoBox(ctx, cx - 12, cy - 18 - mh, 24, 20, 8, '#A64D39', '#823A2A', '#61291D', '#451C14');
      // Tall brick chimney
      drawIsoBox(ctx, cx + 18, cy - 16 - mh, 9, 9, 16, '#A65442', '#874233', '#663126', '#472119');
      // Warm arched manor windows
      ctx.fillStyle = nightFactor > 0.35 ? '#FFE590' : '#85C3DE';
      for (const ox of [-22, -6, 10]) {
        ctx.fillRect(cx + ox, cy - 22, 7, 10);
      }
      break;
    }

    case 'lumber_mill': {
      // Dirt sawdust workyard slab
      drawIsoBox(ctx, cx, cy - 2, 82, 46, 4, '#C8B088', '#AB926C', '#877252', '#63523A');
      // Stacked pine log pile on left yard
      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 3 - r; c++) {
          ctx.fillStyle = '#7C512E';
          ctx.beginPath();
          ctx.ellipse(cx - 24 + c * 6.5 + r * 3.2, cy - 2 - r * 5.2, 3.2, 3.2, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#D9B17C';
          ctx.beginPath();
          ctx.arc(cx - 24 + c * 6.5 + r * 3.2, cy - 2 - r * 5.2, 2.0, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      // Open-sided cedar sawmill shed
      const lh = 20 + tier * 3;
      drawIsoBox(ctx, cx + 10, cy - 6, 52, 34, lh, '#D9A770', '#C7925B', '#9E6E3E', '#6B4928');
      drawIsoBox(ctx, cx + 10, cy - 6 - lh, 58, 38, 6, '#875D3C', '#6B4930', '#4F3421', '#382416');
      // Animated spinning steel sawblade vent accent on front gable
      ctx.save();
      ctx.translate(cx - 6, cy - 10);
      ctx.rotate(reducedMotion ? 0 : timeSec * 4.2);
      ctx.fillStyle = '#DCE4EC';
      ctx.strokeStyle = '#586470';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(0, 0, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#4A5561';
      ctx.beginPath();
      ctx.arc(0, 0, 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      break;
    }

    case 'textile_mill': {
      // Cobble loading yard
      drawIsoBox(ctx, cx, cy - 2, 82, 46, 4, '#C4BCB0', '#A39C91', '#827B72', '#5C5750');
      // Victorian cream-and-brick weaving hall
      const tmh = 26 + tier * 4;
      drawIsoBox(ctx, cx, cy - 6, 70, 36, tmh, '#F2EADF', '#EDE4D3', '#D1C5B0', '#8A8070');
      // Slate industrial roof with twin skylight ridges
      drawIsoBox(ctx, cx, cy - 6 - tmh, 74, 40, 7, '#556B82', '#3E5368', '#2B3B4B', '#1C2833');
      ctx.fillStyle = 'rgba(186, 232, 250, 0.72)';
      ctx.fillRect(cx - 18, cy - 14 - tmh, 16, 4);
      ctx.fillRect(cx + 4, cy - 14 - tmh, 16, 4);
      // Tall arched factory windows glowing warm at dusk/night
      ctx.fillStyle = nightFactor > 0.35 ? '#FFE590' : '#7CB4CF';
      for (const ox of [-22, -8, 6, 20]) {
        ctx.beginPath();
        ctx.roundRect(cx + ox, cy - 22, 7.5, 11, [3.5, 3.5, 0, 0]);
        ctx.fill();
      }
      // Small spinning side wheel / turbine
      ctx.save();
      ctx.translate(cx - 30, cy - 8);
      ctx.rotate(reducedMotion ? 0 : timeSec * 1.8);
      ctx.strokeStyle = '#6B4930';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 7, 0, Math.PI * 2);
      ctx.moveTo(-7, 0);
      ctx.lineTo(7, 0);
      ctx.moveTo(0, -7);
      ctx.lineTo(0, 7);
      ctx.stroke();
      ctx.restore();
      break;
    }

    case 'brick_factory': {
      // Concrete factory pad
      drawIsoBox(ctx, cx, cy - 4, 88, 72, 5, '#B5B8BC', '#94999E', '#74797F', '#4F545A');
      // Red-brick industrial main hall
      const bfh = 26 + tier * 4;
      drawIsoBox(ctx, cx - 6, cy - 10, 62, 52, bfh, '#CC6B52', '#B85A44', '#8F4231', '#5E291E');
      // Sawtooth skylight roof bays
      for (let i = 0; i < 2; i++) {
        drawIsoBox(
          ctx,
          cx - 12 + i * 18,
          cy - 12 - bfh,
          24,
          44,
          9,
          '#697582',
          '#4E5863',
          '#373F47',
          '#23282E'
        );
      }
      // Tall brick smokestack + animated gentle steam/smoke puffs
      const stackX = cx + 22;
      const stackBaseY = cy - 14;
      const stackH = 54 + tier * 6;
      drawIsoBox(ctx, stackX, stackBaseY, 13, 13, stackH, '#5C3A32', '#9E4B3A', '#733528', '#4A2018');
      ctx.fillStyle = '#3B302E';
      ctx.fillRect(stackX - 6, stackBaseY - stackH - 3, 12, 3);
      if (!reducedMotion) {
        for (let i = 0; i < 3; i++) {
          const p = (timeSec * 0.48 + i * 0.33 + inst.gx * 0.1) % 1;
          ctx.fillStyle = `rgba(225, 224, 220, ${(0.58 * (1 - p)).toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(stackX + p * 16, stackBaseY - stackH - 6 - p * 30, 4.5 + p * 7, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      // Terracotta brick pallets stacked in yard
      drawIsoBox(ctx, cx + 12, cy + 10, 14, 10, 6, '#D97254', '#B85339', '#8A3C28', '#5C2619');
      // Glowing kiln doorway
      ctx.fillStyle = '#FF9C38';
      ctx.fillRect(cx - 22, cy - 14, 12, 10);
      break;
    }

    case 'steel_foundry': {
      // Heavy steel apron pad
      drawIsoBox(ctx, cx, cy - 4, 92, 76, 5, '#8A929A', '#6D757D', '#525960', '#383E45');
      // Main dark-iron foundry hall
      const sfh = 30 + tier * 5;
      drawIsoBox(ctx, cx - 4, cy - 10, 68, 56, sfh, '#6E7A87', '#5E6873', '#444C55', '#2A3036');
      drawIsoBox(ctx, cx - 4, cy - 10 - sfh, 72, 60, 8, '#46505C', '#363E47', '#262C33', '#181C21');
      // Glowing amber molten forge bay
      const forgeGlow = reducedMotion ? 1 : 0.8 + Math.sin(timeSec * 5.2) * 0.2;
      ctx.fillStyle = `rgba(255, 146, 46, ${forgeGlow.toFixed(2)})`;
      ctx.fillRect(cx - 22, cy - 14, 16, 12);
      ctx.fillStyle = '#FFE082';
      ctx.fillRect(cx - 19, cy - 10, 10, 7);
      // Twin tall steel-banded smokestacks with gentle plumes
      for (const sx of [cx + 16, cx + 28]) {
        const sH = 60 + tier * 6;
        drawIsoBox(ctx, sx, cy - 18, 11, 11, sH, '#3E454D', '#6C737A', '#4D5359', '#2E3338');
        ctx.fillStyle = '#D96B43';
        ctx.fillRect(sx - 5.5, cy - 18 - sH + 8, 11, 3.5);
        if (!reducedMotion) {
          for (let i = 0; i < 2; i++) {
            const p = (timeSec * 0.52 + i * 0.5 + sx * 0.01) % 1;
            ctx.fillStyle = `rgba(222, 224, 228, ${(0.52 * (1 - p)).toFixed(2)})`;
            ctx.beginPath();
            ctx.arc(sx + p * 18, cy - 22 - sH - p * 32, 4.5 + p * 7.5, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
      // Yellow steel yard crane arm
      ctx.strokeStyle = '#EAB308';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(cx - 32, cy + 12);
      ctx.lineTo(cx - 32, cy - 30);
      ctx.lineTo(cx - 4, cy - 42);
      ctx.stroke();
      ctx.strokeStyle = '#363E47';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(cx - 6, cy - 41);
      ctx.lineTo(cx - 6, cy - 26);
      ctx.stroke();
      break;
    }
  }

  // Distinct Tier 2 & Tier 3 architectural additions: side wing annex, warm awning, lanterns & brass finial
  if (def.coinPerMin > 0 && tier >= 2) {
    // Tier 2 side timber garden annex wing & striped porch awning
    const annexX = cx + (w >= 2 ? 26 : 16);
    const annexY = cy + (w >= 2 ? 2 : -1);
    drawIsoBox(ctx, annexX, annexY, 15, 13, 10, '#F5EADB', '#EAE0CE', '#D2C3AA', SEPIA_INK);
    // Warm sloped annex roof
    ctx.beginPath();
    ctx.moveTo(annexX - 8, annexY - 10);
    ctx.lineTo(annexX, annexY - 16);
    ctx.lineTo(annexX + 9, annexY - 11);
    ctx.lineTo(annexX + 2, annexY - 5);
    ctx.closePath();
    ctx.fillStyle = def.roofColor;
    ctx.fill();
    ctx.strokeStyle = SEPIA_INK;
    ctx.lineWidth = 0.85;
    ctx.stroke();
    // Side window box blossoms
    ctx.fillStyle = '#FFE59A';
    ctx.fillRect(annexX - 4, annexY - 5, 3.2, 3.2);
    ctx.fillStyle = '#4B8249';
    ctx.fillRect(annexX - 5, annexY - 1.8, 5.2, 2);
    ctx.fillStyle = '#E86A8C';
    ctx.fillRect(annexX - 4.2, annexY - 2.3, 1.5, 1.5);
    ctx.fillRect(annexX - 1.4, annexY - 2.3, 1.5, 1.5);
  }

  if (def.coinPerMin > 0 && tier >= 3) {
    // Tier 3 warm glowing doorway lanterns
    const lanternPts = [
      { x: cx - 10, y: cy + 8 },
      { x: cx + 10, y: cy + 8 },
    ];
    for (const lp of lanternPts) {
      if (nightFactor > 0.25) {
        const lg = ctx.createRadialGradient(lp.x, lp.y, 1, lp.x, lp.y, 13);
        lg.addColorStop(0, `rgba(255, 224, 128, ${(0.55 + nightFactor * 0.35).toFixed(2)})`);
        lg.addColorStop(1, 'rgba(255, 200, 90, 0)');
        ctx.fillStyle = lg;
        ctx.beginPath();
        ctx.arc(lp.x, lp.y, 13, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#3C2D22';
      ctx.fillRect(lp.x - 0.8, lp.y - 3, 1.6, 8);
      ctx.fillStyle = '#FFE17A';
      ctx.strokeStyle = '#7A4C00';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.arc(lp.x, lp.y - 3.5, 2.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Tier 3 gilded brass roof finial crest
    const finialX = cx;
    const finialY = top.y - (h >= 2 || w >= 2 ? 36 : 26);
    ctx.strokeStyle = '#7A4C00';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(finialX, finialY + 8);
    ctx.lineTo(finialX, finialY - 2);
    ctx.stroke();
    ctx.fillStyle = '#F5C451';
    ctx.strokeStyle = '#6E460A';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.arc(finialX, finialY - 3, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Upgrade star pips above upgraded buildings (tier 2+)
  if (tier >= 2) {
    for (let i = 0; i < tier - 1; i++) {
      const sx = cx + (i - (tier - 2) / 2) * 11;
      const sy = top.y - 42;
      ctx.fillStyle = '#F5C451';
      ctx.strokeStyle = '#5E3D0B';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.arc(sx, sy, 3.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFF7D6';
      ctx.beginPath();
      ctx.arc(sx - 1, sy - 1, 1.1, 0, Math.PI * 2);
      ctx.fill();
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

  // Printed nautical chart rhumb lines & subtle compass rose in lower-left sea margin
  if (!input.isTitleBackdrop) {
    drawNauticalChartOverlay(ctx, width, height, lighting.nightFactor);
  }

  // Apply camera transform
  ctx.save();
  ctx.translate(width / 2, height / 2);
  ctx.scale(camera.zoom, camera.zoom);
  ctx.translate(camera.x, camera.y - (GRID_SIZE * TILE_H) / 2);

  // 1.8) Sculpted snow-capped Alpine Mountain Range rising behind the northern island crest
  const pN = gridToWorld(0, 0);
  const pE = gridToWorld(GRID_SIZE, 0);
  const pS = gridToWorld(GRID_SIZE, GRID_SIZE);
  const pW = gridToWorld(0, GRID_SIZE);

  drawIslandMountain(
    ctx,
    pN,
    pW,
    pE,
    timeSec,
    lighting.nightFactor,
    lighting.sunsetFactor,
    reduced
  );

  // Soaring alpine birds circling gracefully around Harborleaf Peak
  if (!reduced) {
    ctx.save();
    for (let i = 0; i < 3; i++) {
      const ang = timeSec * (0.28 + i * 0.06) + i * 2.1;
      const bx = pN.x + Math.cos(ang) * (115 + i * 38);
      const by = pN.y - 135 - i * 24 + Math.sin(ang * 1.4) * 18;
      drawSeagull(ctx, bx, by, timeSec * 4.4 + i * 1.8, 0.56 + (i % 2) * 0.16);
    }
    ctx.restore();
  }

  // 2) Island deep ambient drop shadow, foam rings & sculpted rocky cliffs
  const cliffDepth = 56;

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
  for (let i = 0; i < 12; i++) {
    const t0 = i / 12;
    const t1 = (i + 1) / 12;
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

  // Twin cascading waterfalls pixel-locked to river (1,15) and Crystal Lake (15,7) mouths
  const wf1 = gridToWorld(1.5, GRID_SIZE);
  drawWaterfall(ctx, wf1.x, wf1.y, 24, cliffDepth, timeSec, reduced);

  const wf2 = gridToWorld(GRID_SIZE, 7.5);
  drawWaterfall(ctx, wf2.x, wf2.y, 22, cliffDepth, timeSec + 1.8, reduced);

  // Orbiting wooden sailboat gently cruising along the outer 16x16 coast
  if (!reduced) {
    const sailPhase = (timeSec * 0.075) % 1;
    const angle = sailPhase * Math.PI * 2;
    const sx = Math.cos(angle) * 740;
    const sy = 310 + Math.sin(angle) * 320;
    const dir = -Math.sin(angle) >= 0 ? 1 : -1;
    if (sy > 210) {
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

  // 4) Locked parcel stitched fences, wooden survey pegs & vellum star cost tags
  for (const parcel of LAND_PARCELS) {
    if (state.unlockedParcels.includes(parcel.id)) continue;
    const w = parcel.x1 - parcel.x0 + 1;
    const h = parcel.y1 - parcel.y0 + 1;
    drawFootprintDiamond(ctx, parcel.x0, parcel.y0, w, h);
    ctx.fillStyle = 'rgba(32, 46, 30, 0.16)';
    ctx.fill();
    ctx.save();
    ctx.setLineDash([7, 5]);
    ctx.strokeStyle = 'rgba(246, 236, 218, 0.72)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();

    // Wooden corner survey pegs anchoring plot corners
    const corners = [
      gridToWorld(parcel.x0, parcel.y0),
      gridToWorld(parcel.x1 + 1, parcel.y0),
      gridToWorld(parcel.x1 + 1, parcel.y1 + 1),
      gridToWorld(parcel.x0, parcel.y1 + 1),
    ];
    for (const c of corners) {
      drawWoodenSurveyPeg(ctx, c.x, c.y);
    }

    if (!input.isTitleBackdrop) {
      const center = gridToWorld(parcel.x0 + w / 2, parcel.y0 + h / 2);
      ctx.save();
      ctx.fillStyle = '#F6ECDA';
      ctx.strokeStyle = '#6D5236';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(center.x - 30, center.y - 13, 60, 26, 8);
      ctx.fill();
      ctx.stroke();
      // Dashed stitched inset inside tag
      ctx.setLineDash([3, 2.5]);
      ctx.strokeStyle = 'rgba(154, 125, 91, 0.7)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(center.x - 27, center.y - 10, 54, 20, 6);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#8F6314';
      ctx.font = '700 12.5px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`★ ${parcel.starCost}`, center.x, center.y + 0.5);
      ctx.restore();
    }
  }

  // 4.5) Built-in scenic Natural River & Crystal Lake feeding both cliff waterfalls
  const riverTileSet = new Set(
    state.buildings.filter((b) => b.defId === 'river_tile').map((b) => `${b.gx},${b.gy}`)
  );
  const isWaterNeighbor = (nx: number, ny: number) =>
    isNaturalWaterCell(nx, ny) || riverTileSet.has(`${nx},${ny}`);

  for (const wc of NATURAL_WATER_CELLS) {
    drawNaturalWaterTile(
      ctx,
      wc.x,
      wc.y,
      wc.kind,
      timeSec,
      lighting.nightFactor,
      reduced,
      isWaterNeighbor
    );
  }
  // Living wooden skiffs drifting gently along Crystal Lake and the west brook
  const lakeT = reduced ? 0.5 : (Math.sin(timeSec * 0.24) + 1) * 0.5;
  const lakeDir = Math.cos(timeSec * 0.24) >= 0 ? 1 : -1;
  drawRiverBoat(ctx, 10.2 + lakeT * 3.8, 7.52, lakeDir, 0, '#9E5A38', timeSec, reduced);
  const brookT = reduced ? 0.4 : (Math.sin(timeSec * 0.21 + 1.4) + 1) * 0.5;
  const brookDir = Math.cos(timeSec * 0.21 + 1.4) >= 0 ? 1 : -1;
  drawRiverBoat(ctx, 1.5, 9.4 + brookT * 4.2, brookDir * 0.2, brookDir, '#4B7B8C', timeSec + 2, reduced);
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

  // Draw animals beneath taller foreground buildings, and depth-sort vehicles, townsfolk & buildings together
  drawAnimals(ctx, state, timeSec, reduced);

  type DepthItem =
    | { depth: number; order: number; kind: 'vehicle'; v: RoadVehicle }
    | { depth: number; order: number; kind: 'person'; p: TownPerson }
    | { depth: number; order: number; kind: 'building'; inst: BuildingInstance };

  const depthQueue: DepthItem[] = [];
  for (const v of vehiclePool) {
    depthQueue.push({ depth: v.gx + v.gy + 0.15, order: 0, kind: 'vehicle', v });
  }
  for (const p of peoplePool) {
    depthQueue.push({ depth: p.gx + p.gy + 0.15, order: 1, kind: 'person', p });
  }
  for (const inst of sortedBuildings) {
    const def = BUILDING_MAP[inst.defId];
    const fp = def ? getRotatedFootprint(def, inst.rotation) : { w: 1, h: 1 };
    // Sort buildings using their front-most footprint anchor so streets in front render cleanly on top
    const isFlat =
      def?.id === 'pond' ||
      def?.id === 'river_tile' ||
      def?.id === 'flower_bed' ||
      def?.id === 'fountain_plaza';
    const anchor = isFlat ? inst.gx + inst.gy - 2 : inst.gx + fp.w - 1 + (inst.gy + fp.h - 1);
    depthQueue.push({ depth: anchor + 0.35, order: 2, kind: 'building', inst });
  }
  depthQueue.sort((a, b) => (a.depth !== b.depth ? a.depth - b.depth : a.order - b.order));

  for (const item of depthQueue) {
    if (item.kind === 'vehicle') {
      drawVehicleSprite(ctx, item.v, lighting.nightFactor);
    } else if (item.kind === 'person') {
      drawTownPerson(ctx, item.p, timeSec, festivalActive, reduced);
    } else {
      const inst = item.inst;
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

      // Placement / Upgrade dust-puff & golden drafting shimmer ring keyed off inst.placedAt
      if (!reduced && inst.placedAt) {
        const ageMs = Date.now() - inst.placedAt;
        if (ageMs >= 0 && ageMs < 680) {
          const p = ageMs / 680;
          const def = BUILDING_MAP[inst.defId];
          if (def) {
            const { w, h } = getRotatedFootprint(def, inst.rotation);
            const cTop = gridToWorld(inst.gx, inst.gy);
            const cBot = gridToWorld(inst.gx + w, inst.gy + h);
            const px = (cTop.x + cBot.x) / 2;
            const py = (cTop.y + cBot.y) / 2 + 4;
            const r = (w * TILE_W * 0.34) + p * 30;
            const alpha = Math.max(0, (1 - p) * (1 - p));
            ctx.save();
            ctx.strokeStyle =
              inst.level >= 2
                ? `rgba(245, 196, 81, ${(alpha * 0.92).toFixed(3)})`
                : `rgba(246, 236, 218, ${(alpha * 0.85).toFixed(3)})`;
            ctx.lineWidth = inst.level >= 2 ? 3.2 * (1 - p * 0.5) : 4 * (1 - p * 0.5);
            ctx.beginPath();
            ctx.ellipse(px, py, r, r * 0.48, 0, 0, Math.PI * 2);
            ctx.stroke();
            // Subtle upward sparkle puffs on upgrade/placement
            for (let k = 0; k < 6; k++) {
              const ang = (k * Math.PI) / 3 + p * 0.8;
              const sx = px + Math.cos(ang) * (r * 0.82);
              const sy = py + Math.sin(ang) * (r * 0.36) - p * 18;
              ctx.fillStyle =
                inst.level >= 2
                  ? `rgba(255, 224, 128, ${alpha.toFixed(3)})`
                  : `rgba(255, 248, 232, ${(alpha * 0.85).toFixed(3)})`;
              ctx.beginPath();
              ctx.arc(sx, sy, 2.2 + (1 - p) * 2.2, 0, Math.PI * 2);
              ctx.fill();
            }
            ctx.restore();
          }
        }
      }
    }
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
      // Architectural blueprint dashed placement preview
      drawFootprintDiamond(ctx, hoverCell.x, hoverCell.y, w, h);
      ctx.fillStyle = check.valid
        ? 'rgba(44, 138, 98, 0.32)'
        : 'rgba(190, 66, 53, 0.36)';
      ctx.fill();
      ctx.save();
      ctx.setLineDash([7, 4]);
      ctx.strokeStyle = check.valid ? '#1F6B4A' : '#872A21';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.restore();
      if (def.canRotate) {
        drawFacingArrow(
          ctx,
          hoverCell.x,
          hoverCell.y,
          w,
          h,
          previewRot,
          check.valid ? '#2C8A62' : '#BE4235'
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

      // Embossed brass coin medallion with sepia ink outline
      ctx.fillStyle = '#F6ECDA';
      ctx.strokeStyle = SEPIA_INK;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(center.x, by, 14.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = '#D79B2D';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(center.x, by, 12, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = '#E5AD34';
      ctx.beginPath();
      ctx.arc(center.x, by, 9.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#4A2E05';
      ctx.font = '700 10.5px "Fraunces", Georgia, serif';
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

  // 14) Soft warm vignette framing the island diorama
  const vig = ctx.createRadialGradient(
    width / 2,
    height / 2,
    Math.min(width, height) * 0.34,
    width / 2,
    height / 2,
    Math.max(width, height) * 0.78
  );
  vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
  vig.addColorStop(1, lighting.nightFactor > 0.5 ? 'rgba(6, 12, 26, 0.52)' : 'rgba(38, 28, 20, 0.24)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, width, height);

  // 15) Cached subtle woodblock paper-grain tooth across the finished print
  const grain = getPaperGrainPattern(ctx);
  if (grain) {
    ctx.save();
    ctx.fillStyle = grain;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  }
}
