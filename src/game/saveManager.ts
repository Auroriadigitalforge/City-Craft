import {
  BUILDING_MAP,
  DISTRICTS,
  FESTIVAL_MAP,
  GRID_SIZE,
  LAND_PARCELS,
  LIFE_REGEN_MS,
  MAX_LIVES,
  OFFLINE_CAP_MS,
  TOWN_PROBLEMS,
  getBuildingStats,
  getRotatedFootprint,
  isCellUnlocked,
  isNaturalWaterCell,
} from './catalog';
import type {
  BuildingInstance,
  BuildingPlacementCheck,
  DailyRewardState,
  GameState,
  Rotation,
} from './types';

export const SAVE_KEY = 'citycraft_puzzle_save_v1';
export const BACKUP_KEY = 'citycraft_puzzle_backup_v1';
export const SAVE_VERSION = 1;

export function createNewGameState(now = Date.now()): GameState {
  // Starter town: a welcoming little hamlet inside the core 6×6 parcel (3..8, 3..8)
  const starterBuildings: BuildingInstance[] = [
    {
      instanceId: 'starter_cottage_1',
      defId: 'cottage',
      gx: 4,
      gy: 4,
      rotation: 0,
      level: 1,
      storedCoins: 18,
      lastUpdatedAt: now,
    },
    {
      instanceId: 'starter_cherry_1',
      defId: 'cherry_park',
      gx: 6,
      gy: 4,
      rotation: 0,
      level: 1,
      storedCoins: 0,
      lastUpdatedAt: now,
    },
    {
      instanceId: 'starter_pine_1',
      defId: 'pine_grove',
      gx: 7,
      gy: 3,
      rotation: 0,
      level: 1,
      storedCoins: 0,
      lastUpdatedAt: now,
    },
  ];

  const starterRoads = [
    { gx: 4, gy: 5, style: 'cobble' as const },
    { gx: 5, gy: 5, style: 'cobble' as const },
    { gx: 6, gy: 5, style: 'cobble' as const },
    { gx: 6, gy: 6, style: 'cobble' as const },
    { gx: 5, gy: 6, style: 'cobble' as const },
    { gx: 4, gy: 6, style: 'cobble' as const },
  ];

  return {
    saveVersion: SAVE_VERSION,
    hasStarted: false,
    coins: 120,
    stars: 0,
    hints: 3,
    lives: {
      current: MAX_LIVES,
      max: MAX_LIVES,
      nextRegenAt: null,
    },
    unlockedParcels: ['core'],
    unlockedDistricts: ['garden'],
    claimedChapterHints: [],
    seenStoryBeats: [],
    levelProgress: {},
    buildings: starterBuildings,
    roads: starterRoads,
    settings: {
      sfxVolume: 0.7,
      musicVolume: 0.35,
      muted: false,
      reducedMotion: false,
      dayNightMode: 'auto',
      weatherEnabled: true,
    },
    lastSavedAt: now,
    lastPlayedLevel: 1,
    activeFestival: null,
    festivalsHosted: 0,
    claimedMissions: [],
    claimedEventWindow: null,
    totalCoinsCollected: 0,
    tutorial: {
      cityStep: 0,
      cityDone: false,
      puzzleDone: false,
      skipped: false,
    },
    dailyRewards: {
      lastClaimDay: null,
      streak: 0,
      totalClaims: 0,
    },
    townProblems: {
      currentIndex: 0,
      solvedCount: 0,
      nextProblemAt: 0,
    },
  };
}

function validateAndMigrateState(raw: unknown): GameState | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Partial<GameState>;
  if (typeof obj.saveVersion !== 'number' || typeof obj.coins !== 'number') {
    return null;
  }
  const base = createNewGameState(Date.now());
  return {
    ...base,
    ...obj,
    saveVersion: SAVE_VERSION,
    coins: Number.isFinite(obj.coins) && obj.coins >= 0 ? Math.floor(obj.coins) : base.coins,
    stars:
      typeof obj.stars === 'number' && Number.isFinite(obj.stars) && obj.stars >= 0
        ? Math.floor(obj.stars)
        : 0,
    hints:
      typeof obj.hints === 'number' && Number.isFinite(obj.hints) && obj.hints >= 0
        ? Math.floor(obj.hints)
        : 3,
    lives:
      obj.lives && typeof obj.lives.current === 'number'
        ? {
            current: Math.max(0, Math.min(MAX_LIVES, Math.floor(obj.lives.current))),
            max: MAX_LIVES,
            nextRegenAt: typeof obj.lives.nextRegenAt === 'number' ? obj.lives.nextRegenAt : null,
          }
        : base.lives,
    unlockedParcels: Array.isArray(obj.unlockedParcels) && obj.unlockedParcels.includes('core')
      ? obj.unlockedParcels.filter((id) => LAND_PARCELS.some((p) => p.id === id))
      : ['core'],
    unlockedDistricts:
      Array.isArray(obj.unlockedDistricts) && obj.unlockedDistricts.includes('garden')
        ? obj.unlockedDistricts.filter((id) => DISTRICTS.some((d) => d.id === id))
        : ['garden'],
    claimedChapterHints: Array.isArray(obj.claimedChapterHints) ? obj.claimedChapterHints : [],
    seenStoryBeats: Array.isArray(obj.seenStoryBeats) ? obj.seenStoryBeats : [],
    levelProgress: obj.levelProgress && typeof obj.levelProgress === 'object' ? obj.levelProgress : {},
    buildings: Array.isArray(obj.buildings)
      ? obj.buildings.filter((b) => b && typeof b.defId === 'string' && BUILDING_MAP[b.defId])
      : base.buildings,
    roads: Array.isArray(obj.roads)
      ? obj.roads.filter((r) => r && Number.isInteger(r.gx) && Number.isInteger(r.gy))
      : base.roads,
    settings: {
      ...base.settings,
      ...(obj.settings ?? {}),
    },
    lastSavedAt: typeof obj.lastSavedAt === 'number' ? obj.lastSavedAt : Date.now(),
    lastPlayedLevel: typeof obj.lastPlayedLevel === 'number' ? obj.lastPlayedLevel : 1,
    activeFestival:
      obj.activeFestival &&
      typeof obj.activeFestival.id === 'string' &&
      FESTIVAL_MAP[obj.activeFestival.id] &&
      typeof obj.activeFestival.endsAt === 'number'
        ? obj.activeFestival
        : null,
    festivalsHosted:
      typeof obj.festivalsHosted === 'number' && Number.isFinite(obj.festivalsHosted)
        ? Math.max(0, Math.floor(obj.festivalsHosted))
        : 0,
    claimedMissions: Array.isArray(obj.claimedMissions) ? obj.claimedMissions : [],
    claimedEventWindow:
      typeof obj.claimedEventWindow === 'string' ? obj.claimedEventWindow : null,
    totalCoinsCollected:
      typeof obj.totalCoinsCollected === 'number' && Number.isFinite(obj.totalCoinsCollected)
        ? Math.max(0, Math.floor(obj.totalCoinsCollected))
        : 0,
    tutorial: {
      ...base.tutorial,
      ...(obj.tutorial ?? {}),
    },
    dailyRewards:
      obj.dailyRewards && typeof obj.dailyRewards === 'object'
        ? {
            lastClaimDay:
              typeof obj.dailyRewards.lastClaimDay === 'string' &&
              /^\d{4}-\d{2}-\d{2}$/.test(obj.dailyRewards.lastClaimDay)
                ? obj.dailyRewards.lastClaimDay
                : null,
            streak:
              typeof obj.dailyRewards.streak === 'number' &&
              Number.isFinite(obj.dailyRewards.streak)
                ? Math.max(0, Math.min(7, Math.floor(obj.dailyRewards.streak)))
                : 0,
            totalClaims:
              typeof obj.dailyRewards.totalClaims === 'number' &&
              Number.isFinite(obj.dailyRewards.totalClaims)
                ? Math.max(0, Math.floor(obj.dailyRewards.totalClaims))
                : 0,
          }
        : base.dailyRewards,
    townProblems:
      obj.townProblems && typeof obj.townProblems === 'object'
        ? {
            currentIndex:
              typeof obj.townProblems.currentIndex === 'number' &&
              Number.isFinite(obj.townProblems.currentIndex)
                ? Math.max(0, Math.floor(obj.townProblems.currentIndex)) % TOWN_PROBLEMS.length
                : 0,
            solvedCount:
              typeof obj.townProblems.solvedCount === 'number' &&
              Number.isFinite(obj.townProblems.solvedCount)
                ? Math.max(0, Math.floor(obj.townProblems.solvedCount))
                : 0,
            nextProblemAt:
              typeof obj.townProblems.nextProblemAt === 'number' &&
              Number.isFinite(obj.townProblems.nextProblemAt)
                ? Math.max(0, obj.townProblems.nextProblemAt)
                : 0,
          }
        : base.townProblems,
  };
}

export interface LoadSaveResult {
  state: GameState;
  hasExistingSave: boolean;
  recoveredFromBackup: boolean;
  corrupted: boolean;
}

export function loadGameState(): LoadSaveResult {
  try {
    const mainRaw = window.localStorage.getItem(SAVE_KEY);
    if (!mainRaw) {
      return {
        state: createNewGameState(),
        hasExistingSave: false,
        recoveredFromBackup: false,
        corrupted: false,
      };
    }
    const parsed = validateAndMigrateState(JSON.parse(mainRaw));
    if (parsed) {
      return {
        state: tickTimeSystems(parsed, Date.now()).state,
        hasExistingSave: true,
        recoveredFromBackup: false,
        corrupted: false,
      };
    }
    // Primary corrupted, try backup
    const backupRaw = window.localStorage.getItem(BACKUP_KEY);
    if (backupRaw) {
      const backupParsed = validateAndMigrateState(JSON.parse(backupRaw));
      if (backupParsed) {
        return {
          state: tickTimeSystems(backupParsed, Date.now()).state,
          hasExistingSave: true,
          recoveredFromBackup: true,
          corrupted: false,
        };
      }
    }
    return {
      state: createNewGameState(),
      hasExistingSave: false,
      recoveredFromBackup: false,
      corrupted: true,
    };
  } catch {
    return {
      state: createNewGameState(),
      hasExistingSave: false,
      recoveredFromBackup: false,
      corrupted: true,
    };
  }
}

export function saveGameState(state: GameState): boolean {
  try {
    const payload = JSON.stringify({
      ...state,
      lastSavedAt: Date.now(),
    });
    const prev = window.localStorage.getItem(SAVE_KEY);
    if (prev) {
      window.localStorage.setItem(BACKUP_KEY, prev);
    }
    window.localStorage.setItem(SAVE_KEY, payload);
    return true;
  } catch {
    return false;
  }
}

export function clearGameSave(): void {
  try {
    window.localStorage.removeItem(SAVE_KEY);
    window.localStorage.removeItem(BACKUP_KEY);
  } catch {
    // ignore storage errors
  }
}

/**
 * Advances both passive building coin production (capped at storage & 8h offline cap)
 * and 15-minute lives regeneration safely using clamped timestamps.
 */
export function tickTimeSystems(
  state: GameState,
  now: number
): { state: GameState; changed: boolean } {
  let changed = false;

  // 1) Lives regeneration
  let lives = state.lives;
  if (lives.current < lives.max) {
    let nextRegenAt = lives.nextRegenAt;
    if (nextRegenAt === null || nextRegenAt - now > LIFE_REGEN_MS + 1000) {
      nextRegenAt = now + LIFE_REGEN_MS;
      changed = true;
    }
    if (now >= nextRegenAt) {
      const elapsed = now - nextRegenAt;
      const gained = 1 + Math.floor(elapsed / LIFE_REGEN_MS);
      const newCount = Math.min(lives.max, lives.current + gained);
      lives = {
        current: newCount,
        max: lives.max,
        nextRegenAt: newCount >= lives.max ? null : nextRegenAt + gained * LIFE_REGEN_MS,
      };
      changed = true;
    } else if (nextRegenAt !== lives.nextRegenAt) {
      lives = { ...lives, nextRegenAt };
    }
  } else if (lives.nextRegenAt !== null) {
    lives = { ...lives, nextRegenAt: null };
    changed = true;
  }

  // 2) Active festival expiration check & coin multiplier
  let activeFestival = state.activeFestival;
  let festMult = 1;
  if (activeFestival) {
    if (now >= activeFestival.endsAt) {
      activeFestival = null;
      changed = true;
    } else {
      festMult = FESTIVAL_MAP[activeFestival.id]?.coinMultiplier ?? 1;
    }
  }

  // 3) Passive building production (clamped against future clocks & 8h offline cap)
  let buildingsChanged = false;
  const buildings = state.buildings.map((inst) => {
    const def = BUILDING_MAP[inst.defId];
    if (!def || def.coinPerMin <= 0) return inst;
    const stats = getBuildingStats(def, inst.level);
    if (inst.storedCoins >= stats.storageCap) {
      if (inst.lastUpdatedAt !== now) {
        return { ...inst, lastUpdatedAt: now };
      }
      return inst;
    }
    const rawElapsed = Math.max(0, now - inst.lastUpdatedAt);
    const clampedElapsed = Math.min(rawElapsed, OFFLINE_CAP_MS);
    const effRate = stats.coinPerMin * festMult;
    const produced = (clampedElapsed / 60000) * effRate;
    if (produced >= 1) {
      buildingsChanged = true;
      const nextStored = Math.min(stats.storageCap, inst.storedCoins + Math.floor(produced));
      const leftoverMs =
        nextStored >= stats.storageCap
          ? 0
          : ((produced - Math.floor(produced)) / effRate) * 60000;
      return {
        ...inst,
        storedCoins: nextStored,
        lastUpdatedAt: Math.round(now - leftoverMs),
      };
    }
    return inst;
  });

  if (!changed && !buildingsChanged) {
    return { state, changed: false };
  }

  return {
    state: {
      ...state,
      lives,
      activeFestival,
      buildings: buildingsChanged ? buildings : state.buildings,
    },
    changed: true,
  };
}

export function consumeOneLife(state: GameState, now = Date.now()): GameState {
  if (state.lives.current <= 0) return state;
  const nextCount = state.lives.current - 1;
  return {
    ...state,
    lives: {
      current: nextCount,
      max: state.lives.max,
      nextRegenAt: state.lives.nextRegenAt ?? now + LIFE_REGEN_MS,
    },
  };
}

export function calculateDevelopmentScore(state: GameState): number {
  let score = 0;
  for (const inst of state.buildings) {
    const def = BUILDING_MAP[inst.defId];
    if (!def) continue;
    score += getBuildingStats(def, inst.level).devScore;
  }
  for (const r of state.roads) {
    score += r.style === 'garden' ? 8 : 5;
  }
  return score;
}

export function getTotalStarsEarned(state: GameState): number {
  let sum = 0;
  for (const prog of Object.values(state.levelProgress)) {
    sum += prog.bestStars ?? 0;
  }
  return sum;
}

export function getOccupiedCells(
  state: GameState,
  ignoreBuildingId?: string
): Set<string> {
  const occupied = new Set<string>();
  for (const r of state.roads) {
    occupied.add(`${r.gx},${r.gy}`);
  }
  for (const b of state.buildings) {
    if (b.instanceId === ignoreBuildingId) continue;
    const def = BUILDING_MAP[b.defId];
    if (!def) continue;
    const { w, h } = getRotatedFootprint(def, b.rotation);
    for (let dx = 0; dx < w; dx++) {
      for (let dy = 0; dy < h; dy++) {
        occupied.add(`${b.gx + dx},${b.gy + dy}`);
      }
    }
  }
  return occupied;
}

export function validatePlacement(
  state: GameState,
  defId: string,
  gx: number,
  gy: number,
  rotation: Rotation,
  ignoreBuildingId?: string
): BuildingPlacementCheck {
  const def = BUILDING_MAP[defId];
  if (!def) return { valid: false, reason: 'Unknown item' };

  const { w, h } = getRotatedFootprint(def, rotation);
  const isBridge = defId === 'road_bridge';
  const occupied = getOccupiedCells(state, ignoreBuildingId);

  for (let dx = 0; dx < w; dx++) {
    for (let dy = 0; dy < h; dy++) {
      const cx = gx + dx;
      const cy = gy + dy;
      if (cx < 0 || cy < 0 || cx >= GRID_SIZE || cy >= GRID_SIZE) {
        return { valid: false, reason: 'Outside island edge' };
      }
      const naturalWater = isNaturalWaterCell(cx, cy);
      if (naturalWater && !isBridge) {
        return { valid: false, reason: 'Natural river or lake (use a Bridge)' };
      }
      if (!isCellUnlocked(cx, cy, state.unlockedParcels) && !(naturalWater && isBridge)) {
        return { valid: false, reason: 'Expand land with Stars first' };
      }
      if (occupied.has(`${cx},${cy}`)) {
        return { valid: false, reason: 'Tile already occupied' };
      }
    }
  }
  return { valid: true };
}

export function getActiveFestivalMultiplier(state: GameState, nowMs: number): number {
  if (!state.activeFestival || nowMs >= state.activeFestival.endsAt) return 1;
  return FESTIVAL_MAP[state.activeFestival.id]?.coinMultiplier ?? 1;
}

export function getMissionProgressValue(state: GameState, missionId: string): number {
  switch (missionId) {
    case 'first_harvest':
      return state.totalCoinsCollected;
    case 'road_builder':
      return state.roads.length;
    case 'first_blueprint':
      return state.levelProgress[1]?.completed ? 1 : 0;
    case 'growing_hamlet':
      return state.buildings.length;
    case 'festival_host':
      return state.festivalsHosted;
    case 'star_collector':
      return getTotalStarsEarned(state);
    case 'three_star_ace':
      return Object.values(state.levelProgress).filter((p) => p.bestStars >= 3).length;
    case 'luxury_architect':
      return state.buildings.filter((b) => BUILDING_MAP[b.defId]?.category === 'Luxury').length;
    case 'chapter_one':
      return [1, 2, 3, 4, 5, 6].filter((id) => state.levelProgress[id]?.completed).length;
    case 'grand_metropolis':
      return calculateDevelopmentScore(state);
    default:
      return 0;
  }
}

export function checkDistrictUnlocks(state: GameState): {
  state: GameState;
  newlyUnlocked: string[];
  storyBeatId?: string;
} {
  const score = calculateDevelopmentScore(state);
  const newlyUnlocked: string[] = [];
  let bonusCoins = 0;
  let bonusHints = 0;
  let storyBeatId: string | undefined;

  const unlocked = new Set(state.unlockedDistricts);
  for (const dist of DISTRICTS) {
    if (!unlocked.has(dist.id) && score >= dist.devScoreRequired) {
      unlocked.add(dist.id);
      newlyUnlocked.push(dist.name);
      bonusCoins += dist.coinReward;
      bonusHints += dist.hintReward;
      if (dist.storyBeatId && !state.seenStoryBeats.includes(dist.storyBeatId)) {
        storyBeatId = dist.storyBeatId;
      }
    }
  }

  if (newlyUnlocked.length === 0) {
    return { state, newlyUnlocked: [] };
  }

  return {
    state: {
      ...state,
      unlockedDistricts: Array.from(unlocked),
      coins: state.coins + bonusCoins,
      hints: state.hints + bonusHints,
    },
    newlyUnlocked,
    storyBeatId,
  };
}

/** Local YYYY-MM-DD key for daily reward tracking */
export function getLocalDayKey(nowMs: number): string {
  const d = new Date(nowMs);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function parseDayKeyToUtcMs(key: string): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key);
  if (!match) return null;
  const y = Number(match[1]);
  const m = Number(match[2]) - 1;
  const d = Number(match[3]);
  return Date.UTC(y, m, d);
}

export function getCalendarDayDiff(fromKey: string, toKey: string): number {
  const a = parseDayKeyToUtcMs(fromKey);
  const b = parseDayKeyToUtcMs(toKey);
  if (a === null || b === null) return 999;
  return Math.round((b - a) / 86400000);
}

export interface DailyRewardStatus {
  todayKey: string;
  canClaim: boolean;
  /** The 1..7 calendar slot available to claim now (or next tomorrow if already claimed) */
  targetDay: number;
  /** Days already stamped in the current 7-day cycle (0..7) */
  claimedCountInCycle: number;
  /** Day claimed today if !canClaim */
  claimedTodayDay: number | null;
  /** True when the player missed a day and restarted on Day 1 */
  streakReset: boolean;
  msUntilNextDay: number;
}

export function getMsUntilNextDay(nowMs: number): number {
  const d = new Date(nowMs);
  const nextMidnight = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1, 0, 0, 0, 0);
  return Math.max(0, nextMidnight.getTime() - nowMs);
}

export function getDailyRewardStatus(
  daily: DailyRewardState,
  nowMs: number
): DailyRewardStatus {
  const todayKey = getLocalDayKey(nowMs);
  const msUntilNextDay = getMsUntilNextDay(nowMs);

  if (!daily.lastClaimDay) {
    return {
      todayKey,
      canClaim: true,
      targetDay: 1,
      claimedCountInCycle: 0,
      claimedTodayDay: null,
      streakReset: false,
      msUntilNextDay,
    };
  }

  const diff = getCalendarDayDiff(daily.lastClaimDay, todayKey);

  // diff <= 0 guards against backwards system clock double-claims
  if (diff <= 0) {
    const claimed = Math.max(1, Math.min(7, daily.streak || 1));
    return {
      todayKey,
      canClaim: false,
      targetDay: claimed >= 7 ? 1 : claimed + 1,
      claimedCountInCycle: claimed,
      claimedTodayDay: claimed,
      streakReset: false,
      msUntilNextDay,
    };
  }

  if (diff === 1) {
    const prev = Math.max(0, Math.min(7, daily.streak));
    const nextDay = prev >= 7 ? 1 : prev + 1;
    return {
      todayKey,
      canClaim: true,
      targetDay: nextDay,
      claimedCountInCycle: prev >= 7 ? 0 : prev,
      claimedTodayDay: null,
      streakReset: false,
      msUntilNextDay,
    };
  }

  // Missed at least one full calendar day -> start fresh at Day 1
  return {
    todayKey,
    canClaim: true,
    targetDay: 1,
    claimedCountInCycle: 0,
    claimedTodayDay: null,
    streakReset: daily.streak > 0,
    msUntilNextDay,
  };
}
