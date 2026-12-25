export type ScreenType = 'TITLE' | 'CITY' | 'PUZZLE_MAP' | 'PUZZLE';

export type CharacterId = 'rowan' | 'pip' | 'mira';

export type BuildingCategory = 'Buildings' | 'Factories' | 'Luxury' | 'Roads' | 'Parks' | 'Decor';

export type Rotation = 0 | 90 | 180 | 270;

export interface GridPos {
  x: number;
  y: number;
}

export interface BuildingDef {
  id: string;
  name: string;
  category: BuildingCategory;
  width: number;
  height: number;
  canRotate: boolean;
  cost: number;
  devScore: number;
  unlockDistrict?: string;
  description: string;
  /** Passive coin income per minute at level 1 (0 for decorative items) */
  coinPerMin: number;
  /** Storage capacity at level 1 (0 for decorative items) */
  storageCap: number;
  /** Max upgrade tier (1 = non-upgradeable like roads/decor, 3 = upgradeable) */
  maxLevel: number;
  /** Base upgrade cost multiplier */
  upgradeCosts: number[];
  /** Visual style hint */
  color: string;
  roofColor: string;
}

export interface BuildingInstance {
  instanceId: string;
  defId: string;
  gx: number;
  gy: number;
  rotation: Rotation;
  level: number;
  storedCoins: number;
  lastUpdatedAt: number;
  placedAt?: number;
}

export interface RoadTile {
  gx: number;
  gy: number;
  style: 'cobble' | 'stone' | 'garden' | 'bridge';
}

export type FestivalId = 'sakura_lantern' | 'harbor_fair' | 'golden_harvest';

export interface FestivalDef {
  id: FestivalId;
  name: string;
  subtitle: string;
  description: string;
  cost: number;
  durationMs: number;
  coinMultiplier: number;
  accentColor: string;
  bannerColors: string[];
  effectStyle: 'lanterns' | 'fair' | 'harvest';
}

export interface ActiveFestivalState {
  id: FestivalId;
  startedAt: number;
  endsAt: number;
}

export interface TownEventDef {
  id: string;
  name: string;
  description: string;
  bonusLabel: string;
  coinGift: number;
  hintGift: number;
  accentColor: string;
  weatherHint: WeatherType;
}

export interface MissionDef {
  id: string;
  title: string;
  description: string;
  target: number;
  coinReward: number;
  starReward: number;
  hintReward: number;
}

export interface TutorialState {
  cityStep: number;
  cityDone: boolean;
  puzzleDone: boolean;
  skipped: boolean;
}

export interface DailyRewardDef {
  day: number; // 1..7
  label: string;
  coins: number;
  stars: number;
  hints: number;
}

export interface DailyRewardState {
  lastClaimDay: string | null; // YYYY-MM-DD in local time
  streak: number; // 0..7 last claimed day slot
  totalClaims: number;
}

export interface TownProblemOption {
  id: string;
  label: string;
  detail: string;
  isCorrect: boolean;
  feedback: string;
}

export interface TownProblemDef {
  id: string;
  title: string;
  location: string;
  reporter: CharacterId;
  description: string;
  options: TownProblemOption[];
  coinReward: number;
  starReward: number;
  hintReward: number;
}

export interface TownProblemsState {
  currentIndex: number; // index into TOWN_PROBLEMS
  solvedCount: number;
  nextProblemAt: number; // epoch ms when the next problem arrives (0 or <= now means active)
}

export interface LandParcel {
  id: string;
  name: string;
  x0: number;
  y0: number;
  x1: number; // inclusive
  y1: number; // inclusive
  starCost: number;
  districtHint: string;
}

export interface DistrictDef {
  id: string;
  name: string;
  devScoreRequired: number;
  hintReward: number;
  coinReward: number;
  description: string;
  storyBeatId?: string;
}

export interface StoryBeat {
  id: string;
  character: CharacterId;
  speaker: string;
  role: string;
  lines: string[];
  ctaLabel?: string;
}

export interface PipePairColor {
  id: string;
  name: string;
  hex: string;
  darkHex: string;
  symbol: string;
}

export interface PuzzleLevelDef {
  id: number;
  chapter: number;
  chapterTitle: string;
  title: string;
  size: number;
  obstacles: GridPos[];
  /** Verified solution paths covering 100% of playable cells */
  solution: Record<string, GridPos[]>;
  firstTimeCoins: number;
  replayBonusCoins: number;
  /** Redraws allowed for 3 stars and 2 stars */
  threeStarMaxMoves: number;
  twoStarMaxMoves: number;
}

export interface LevelProgress {
  completed: boolean;
  bestStars: number;
  firstClaimed: boolean;
  bestMoves?: number;
}

export interface LivesState {
  current: number;
  max: number;
  nextRegenAt: number | null; // epoch ms when next life regenerates, null when full
}

export type DayNightMode = 'auto' | 'day' | 'sunset' | 'night';
export type WeatherType = 'clear' | 'blossoms' | 'rain';

export interface GameSettings {
  sfxVolume: number; // 0..1
  musicVolume: number; // 0..1
  muted: boolean;
  reducedMotion: boolean;
  dayNightMode: DayNightMode;
  weatherEnabled: boolean;
}

export interface GameState {
  saveVersion: number;
  hasStarted: boolean;
  coins: number;
  stars: number;
  hints: number;
  lives: LivesState;
  unlockedParcels: string[];
  unlockedDistricts: string[];
  claimedChapterHints: number[];
  seenStoryBeats: string[];
  levelProgress: Record<number, LevelProgress>;
  buildings: BuildingInstance[];
  roads: RoadTile[];
  settings: GameSettings;
  lastSavedAt: number;
  lastPlayedLevel: number;
  activeFestival: ActiveFestivalState | null;
  festivalsHosted: number;
  claimedMissions: string[];
  claimedEventWindow: string | null;
  totalCoinsCollected: number;
  tutorial: TutorialState;
  dailyRewards: DailyRewardState;
  townProblems: TownProblemsState;
}

export interface ToastMessage {
  id: string;
  text: string;
  tone: 'info' | 'success' | 'warn';
}

export type PuzzleCellType = 'empty' | 'obstacle' | 'endpoint';

export interface PuzzleBoardState {
  levelId: number;
  size: number;
  obstacles: GridPos[];
  /** Map from colorId -> array of grid positions currently traced */
  paths: Record<string, GridPos[]>;
  /** Colors locked/filled via hints */
  hintedColors: string[];
  /** Stack of previous paths snapshots for undo */
  undoStack: Array<Record<string, GridPos[]>>;
  /** Total committed stroke moves used for star scoring */
  moves: number;
  /** Active color currently being dragged */
  activeColor: string | null;
}

export interface ActivePuzzleStats {
  connectedPairs: number;
  totalPairs: number;
  filledCells: number;
  playableCells: number;
  coveragePct: number;
  isComplete: boolean;
}

export interface BuildingPlacementCheck {
  valid: boolean;
  reason?: string;
}
