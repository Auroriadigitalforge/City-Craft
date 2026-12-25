import type {
  BuildingDef,
  CharacterId,
  DailyRewardDef,
  DistrictDef,
  FestivalDef,
  LandParcel,
  MissionDef,
  PipePairColor,
  Rotation,
  StoryBeat,
  TownEventDef,
  TownProblemDef,
} from './types';

export const GRID_SIZE = 16; // 16×16 expandable diamond island with mountain ridge
export const MAX_LIVES = 5;
export const LIFE_REGEN_MS = 15 * 60 * 1000; // 15 minutes per life
export const OFFLINE_CAP_MS = 8 * 60 * 60 * 1000; // 8 hours offline production cap
export const DEMOLISH_REFUND_RATE = 0.5; // 50% coin refund

export const PIPE_COLORS: Record<string, PipePairColor> = {
  coral: { id: 'coral', name: 'Coral', hex: '#E85D4A', darkHex: '#B63A29', symbol: '●' },
  azure: { id: 'azure', name: 'Azure', hex: '#2A85D8', darkHex: '#195896', symbol: '▲' },
  emerald: { id: 'emerald', name: 'Emerald', hex: '#1CA97A', darkHex: '#107150', symbol: '■' },
  amber: { id: 'amber', name: 'Amber', hex: '#EDA116', darkHex: '#B37200', symbol: '◆' },
  plum: { id: 'plum', name: 'Plum', hex: '#8F5BD1', darkHex: '#6335A0', symbol: '★' },
  rose: { id: 'rose', name: 'Rose', hex: '#DF4F93', darkHex: '#A72C68', symbol: '♥' },
  teal: { id: 'teal', name: 'Teal', hex: '#119EAE', darkHex: '#096B77', symbol: '✚' },
  olive: { id: 'olive', name: 'Olive', hex: '#7DA227', darkHex: '#526D13', symbol: '⬟' },
};

export const CHARACTERS: Record<
  CharacterId,
  { id: CharacterId; name: string; role: string; accent: string }
> = {
  rowan: { id: 'rowan', name: 'Mayor Rowan', role: 'Town Guide', accent: '#E85D4A' },
  pip: { id: 'pip', name: 'Pip', role: 'Master Builder', accent: '#EDA116' },
  mira: { id: 'mira', name: 'Mira', role: 'Cartographer', accent: '#2A85D8' },
};

export const STORY_BEATS: Record<string, StoryBeat> = {
  intro_welcome: {
    id: 'intro_welcome',
    character: 'rowan',
    speaker: 'Mayor Rowan',
    role: 'Town Guide',
    lines: [
      'Welcome to Harborleaf! Our quiet island town is ready to bloom again, one restored corner at a time.',
      'Solving Mira’s colour-path plans brings stars and coins straight to town. Let’s start with a quick puzzle!',
    ],
    ctaLabel: 'Open Puzzle Map',
  },
  intro_puzzle: {
    id: 'intro_puzzle',
    character: 'mira',
    speaker: 'Mira',
    role: 'Cartographer',
    lines: [
      'Drag from any coloured tile to its matching symbol. Paths run straight up, down, left, or right without crossing.',
      'To complete a town blueprint, every empty tile on the board must be filled!',
    ],
    ctaLabel: 'Let’s Connect',
  },
  intro_city: {
    id: 'intro_city',
    character: 'pip',
    speaker: 'Pip',
    role: 'Master Builder',
    lines: [
      'Nice handiwork! Use your coins in the Build drawer to place homes, workshops, roads, and parks anywhere on unlocked grass.',
      'Homes and shops earn coins over time—tap their coin bubble whenever they are ready to collect!',
    ],
    ctaLabel: 'Start Building',
  },
  district_riverside: {
    id: 'district_riverside',
    character: 'rowan',
    speaker: 'Mayor Rowan',
    role: 'Town Guide',
    lines: [
      'Wonderful news! Your town has grown into the Riverside Market milestone.',
      'Pip unlocked the Riverside Market, Artisan Workshop, and Cobblestone Fountain—plus a bonus hint and coin grant!',
    ],
    ctaLabel: 'Celebrate',
  },
  district_hilltop: {
    id: 'district_hilltop',
    character: 'mira',
    speaker: 'Mira',
    role: 'Cartographer',
    lines: [
      'The Hilltop Observatory district is now open! Harborleaf’s skyline can be seen across the whole bay.',
      'You can now construct the Grand Town Hall and Starlight Observatory. Thank you for bringing our town back to life!',
    ],
    ctaLabel: 'Awesome',
  },
};

export const BUILDING_CATALOG: BuildingDef[] = [
  // === BUILDINGS ===
  {
    id: 'cottage',
    name: 'Sunlit Cottage',
    category: 'Buildings',
    width: 1,
    height: 1,
    canRotate: true,
    cost: 40,
    devScore: 22,
    description: 'Cozy terracotta home that earns steady pocket coins.',
    coinPerMin: 12,
    storageCap: 60,
    maxLevel: 3,
    upgradeCosts: [65, 130],
    color: '#F7EFE0',
    roofColor: '#D9644A',
  },
  {
    id: 'windmill',
    name: 'Meadow Windmill',
    category: 'Buildings',
    width: 2,
    height: 1,
    canRotate: true,
    cost: 95,
    devScore: 48,
    description: 'Timber mill with turning sails overlooking the wheat patch.',
    coinPerMin: 26,
    storageCap: 130,
    maxLevel: 3,
    upgradeCosts: [120, 230],
    color: '#EFE1C6',
    roofColor: '#B55B3D',
  },
  {
    id: 'bakery',
    name: 'Corner Bakery',
    category: 'Buildings',
    width: 1,
    height: 1,
    canRotate: true,
    cost: 80,
    devScore: 38,
    description: 'Warm loaves and brisk morning trade along any lane.',
    coinPerMin: 22,
    storageCap: 110,
    maxLevel: 3,
    upgradeCosts: [105, 195],
    color: '#FBEBD1',
    roofColor: '#3B78A6',
  },
  {
    id: 'market',
    name: 'Riverside Market',
    category: 'Buildings',
    width: 2,
    height: 2,
    canRotate: true,
    cost: 170,
    devScore: 80,
    unlockDistrict: 'riverside',
    description: 'Striped canopy stalls bustling with fresh island goods.',
    coinPerMin: 48,
    storageCap: 240,
    maxLevel: 3,
    upgradeCosts: [200, 360],
    color: '#FAF3E3',
    roofColor: '#D64F60',
  },
  {
    id: 'workshop',
    name: 'Artisan Workshop',
    category: 'Buildings',
    width: 2,
    height: 1,
    canRotate: true,
    cost: 140,
    devScore: 62,
    unlockDistrict: 'riverside',
    description: 'Timber-framed studio crafting lanterns and ceramics.',
    coinPerMin: 36,
    storageCap: 180,
    maxLevel: 3,
    upgradeCosts: [175, 310],
    color: '#E9DFCE',
    roofColor: '#4E6E8A',
  },
  {
    id: 'town_hall',
    name: 'Grand Town Hall',
    category: 'Buildings',
    width: 2,
    height: 2,
    canRotate: true,
    cost: 280,
    devScore: 130,
    unlockDistrict: 'hilltop',
    description: 'Clock-tower landmark anchoring Harborleaf’s civic square.',
    coinPerMin: 75,
    storageCap: 400,
    maxLevel: 3,
    upgradeCosts: [320, 540],
    color: '#F5EDE0',
    roofColor: '#C44A3D',
  },
  {
    id: 'observatory',
    name: 'Starlight Observatory',
    category: 'Buildings',
    width: 2,
    height: 2,
    canRotate: false,
    cost: 340,
    devScore: 165,
    unlockDistrict: 'hilltop',
    description: 'Mira’s gleaming copper dome for mapping stars and islands.',
    coinPerMin: 90,
    storageCap: 480,
    maxLevel: 3,
    upgradeCosts: [380, 620],
    color: '#EDE9DF',
    roofColor: '#2E6C8A',
  },
  // === ADDITIONAL HOUSES ===
  {
    id: 'townhouse',
    name: 'Harbor Townhouse',
    category: 'Buildings',
    width: 1,
    height: 1,
    canRotate: true,
    cost: 65,
    devScore: 32,
    description: 'Tall two-story gabled rowhouse with dormers and window boxes.',
    coinPerMin: 18,
    storageCap: 90,
    maxLevel: 3,
    upgradeCosts: [88, 165],
    color: '#ECE6DA',
    roofColor: '#3A5E7A',
  },
  {
    id: 'beach_bungalow',
    name: 'Seaside Bungalow',
    category: 'Buildings',
    width: 1,
    height: 1,
    canRotate: true,
    cost: 75,
    devScore: 36,
    description: 'Breezy coastal home with a turquoise roof and shaded porch deck.',
    coinPerMin: 21,
    storageCap: 105,
    maxLevel: 3,
    upgradeCosts: [100, 185],
    color: '#FBF5E6',
    roofColor: '#2296A8',
  },
  {
    id: 'alpine_chalet',
    name: 'Alpine Chalet',
    category: 'Buildings',
    width: 1,
    height: 1,
    canRotate: true,
    cost: 95,
    devScore: 46,
    description: 'Cozy timber A-frame chalet with a steep snow-trimmed cedar roof.',
    coinPerMin: 26,
    storageCap: 130,
    maxLevel: 3,
    upgradeCosts: [125, 230],
    color: '#B88454',
    roofColor: '#69442E',
  },
  {
    id: 'country_manor',
    name: 'Timber Manor',
    category: 'Buildings',
    width: 2,
    height: 1,
    canRotate: true,
    cost: 125,
    devScore: 58,
    description: 'Half-timbered estate house with stone chimney and hedged garden.',
    coinPerMin: 32,
    storageCap: 160,
    maxLevel: 3,
    upgradeCosts: [160, 290],
    color: '#F5EFE2',
    roofColor: '#8E4332',
  },

  // === FACTORIES ===
  {
    id: 'lumber_mill',
    name: 'Timber Sawmill',
    category: 'Factories',
    width: 2,
    height: 1,
    canRotate: true,
    cost: 115,
    devScore: 52,
    description: 'Sawmill shed with stacked pine logs, timber yard, and rotating blade vent.',
    coinPerMin: 34,
    storageCap: 170,
    maxLevel: 3,
    upgradeCosts: [145, 260],
    color: '#C7925B',
    roofColor: '#6B4930',
  },
  {
    id: 'textile_mill',
    name: 'Coastal Textile Mill',
    category: 'Factories',
    width: 2,
    height: 1,
    canRotate: true,
    cost: 165,
    devScore: 74,
    description: 'Victorian weaving mill with arched windows, loading bay, and spinning wheel.',
    coinPerMin: 46,
    storageCap: 230,
    maxLevel: 3,
    upgradeCosts: [200, 355],
    color: '#EDE4D3',
    roofColor: '#3E5368',
  },
  {
    id: 'brick_factory',
    name: 'Kiln & Brickworks',
    category: 'Factories',
    width: 2,
    height: 2,
    canRotate: true,
    cost: 190,
    devScore: 88,
    description: 'Red-brick hall with sawtooth skylight roof, tall chimney, and clay pallets.',
    coinPerMin: 54,
    storageCap: 270,
    maxLevel: 3,
    upgradeCosts: [230, 410],
    color: '#B85A44',
    roofColor: '#4E5863',
  },
  {
    id: 'steel_foundry',
    name: 'Harbor Foundry',
    category: 'Factories',
    width: 2,
    height: 2,
    canRotate: true,
    cost: 290,
    devScore: 138,
    unlockDistrict: 'riverside',
    description: 'Heavy ironworks with twin smokestacks, glowing forge bay, and yard crane.',
    coinPerMin: 82,
    storageCap: 420,
    maxLevel: 3,
    upgradeCosts: [340, 580],
    color: '#5E6873',
    roofColor: '#363E47',
  },

  // === LUXURY ===
  {
    id: 'grand_villa',
    name: 'Grand Villa',
    category: 'Luxury',
    width: 2,
    height: 2,
    canRotate: true,
    cost: 260,
    devScore: 145,
    description: 'Mediterranean marble villa with a glowing infinity pool and palms.',
    coinPerMin: 72,
    storageCap: 360,
    maxLevel: 3,
    upgradeCosts: [300, 520],
    color: '#FAF6EE',
    roofColor: '#C86443',
  },
  {
    id: 'glasshouse',
    name: 'Botanical Glasshouse',
    category: 'Luxury',
    width: 2,
    height: 1,
    canRotate: true,
    cost: 210,
    devScore: 112,
    description: 'Victorian glass conservatory gleaming over rare tropical ferns.',
    coinPerMin: 58,
    storageCap: 290,
    maxLevel: 3,
    upgradeCosts: [245, 420],
    color: '#DCEEF6',
    roofColor: '#418276',
  },
  {
    id: 'crystal_hotel',
    name: 'Crystal Hotel',
    category: 'Luxury',
    width: 2,
    height: 2,
    canRotate: true,
    cost: 360,
    devScore: 210,
    unlockDistrict: 'riverside',
    description: 'Boutique glass tower with cantilevered sky-deck and brass awning.',
    coinPerMin: 110,
    storageCap: 560,
    maxLevel: 3,
    upgradeCosts: [420, 720],
    color: '#CFE4F2',
    roofColor: '#255373',
  },
  {
    id: 'yacht_club',
    name: 'Marina Yacht Club',
    category: 'Luxury',
    width: 2,
    height: 1,
    canRotate: true,
    cost: 290,
    devScore: 155,
    description: 'Teak boardwalk lounge with moored speedboat and harbor lanterns.',
    coinPerMin: 82,
    storageCap: 410,
    maxLevel: 3,
    upgradeCosts: [340, 580],
    color: '#F3EEE4',
    roofColor: '#1E5475',
  },

  // === ROADS ===
  {
    id: 'road_cobble',
    name: 'Cobble Road',
    category: 'Roads',
    width: 1,
    height: 1,
    canRotate: false,
    cost: 10,
    devScore: 5,
    description: 'Warm cobblestone path where town cars and vans drive.',
    coinPerMin: 0,
    storageCap: 0,
    maxLevel: 1,
    upgradeCosts: [],
    color: '#C9C0AF',
    roofColor: '#9E9482',
  },
  {
    id: 'road_garden',
    name: 'Garden Walk',
    category: 'Roads',
    width: 1,
    height: 1,
    canRotate: false,
    cost: 16,
    devScore: 8,
    unlockDistrict: 'riverside',
    description: 'Flagstone walkway lined with crisp flower borders.',
    coinPerMin: 0,
    storageCap: 0,
    maxLevel: 1,
    upgradeCosts: [],
    color: '#DDD1B8',
    roofColor: '#77A86A',
  },
  {
    id: 'road_bridge',
    name: 'Stone Bridge',
    category: 'Roads',
    width: 1,
    height: 1,
    canRotate: false,
    cost: 28,
    devScore: 18,
    description: 'Arched timber-and-stone bridge that crosses rivers and canals.',
    coinPerMin: 0,
    storageCap: 0,
    maxLevel: 1,
    upgradeCosts: [],
    color: '#C8A57D',
    roofColor: '#7D5434',
  },

  // === PARKS ===
  {
    id: 'cherry_park',
    name: 'Cherry Park',
    category: 'Parks',
    width: 1,
    height: 1,
    canRotate: false,
    cost: 45,
    devScore: 28,
    description: 'Blossoming sakura tree with a timber bench below.',
    coinPerMin: 0,
    storageCap: 0,
    maxLevel: 1,
    upgradeCosts: [],
    color: '#74B85E',
    roofColor: '#F39AB8',
  },
  {
    id: 'fountain_plaza',
    name: 'Plaza Fountain',
    category: 'Parks',
    width: 1,
    height: 1,
    canRotate: false,
    cost: 75,
    devScore: 44,
    unlockDistrict: 'riverside',
    description: 'Sparkling stone fountain centered on a paved court.',
    coinPerMin: 0,
    storageCap: 0,
    maxLevel: 1,
    upgradeCosts: [],
    color: '#D5CBB7',
    roofColor: '#56B5E2',
  },
  {
    id: 'pond',
    name: 'Lily Pond',
    category: 'Parks',
    width: 2,
    height: 1,
    canRotate: true,
    cost: 65,
    devScore: 36,
    description: 'Tranquil turquoise pond dotted with floating lotus pads and ducks.',
    coinPerMin: 0,
    storageCap: 0,
    maxLevel: 1,
    upgradeCosts: [],
    color: '#52B4D8',
    roofColor: '#7AC480',
  },
  {
    id: 'river_tile',
    name: 'Crystal River',
    category: 'Parks',
    width: 1,
    height: 1,
    canRotate: false,
    cost: 22,
    devScore: 14,
    description: 'Flowing brook tile that connects into lakes and canals.',
    coinPerMin: 0,
    storageCap: 0,
    maxLevel: 1,
    upgradeCosts: [],
    color: '#3DA5D9',
    roofColor: '#8AE0F5',
  },

  // === DECOR ===
  {
    id: 'pine_grove',
    name: 'Pine Grove',
    category: 'Decor',
    width: 1,
    height: 1,
    canRotate: false,
    cost: 20,
    devScore: 14,
    description: 'Cluster of sunlit evergreens framing town edges.',
    coinPerMin: 0,
    storageCap: 0,
    maxLevel: 1,
    upgradeCosts: [],
    color: '#4B8E4C',
    roofColor: '#366D3B',
  },
  {
    id: 'flower_bed',
    name: 'Flower Garden',
    category: 'Decor',
    width: 1,
    height: 1,
    canRotate: false,
    cost: 18,
    devScore: 12,
    description: 'Tidy wooden planter overflowing with marigolds and lavender.',
    coinPerMin: 0,
    storageCap: 0,
    maxLevel: 1,
    upgradeCosts: [],
    color: '#73B258',
    roofColor: '#F3B43A',
  },
];

export const BUILDING_MAP: Record<string, BuildingDef> = Object.fromEntries(
  BUILDING_CATALOG.map((b) => [b.id, b])
);

export const LAND_PARCELS: LandParcel[] = [
  {
    id: 'core',
    name: 'Harborleaf Green',
    x0: 3,
    y0: 3,
    x1: 8,
    y1: 8,
    starCost: 0,
    districtHint: 'Starter heart of town',
  },
  {
    id: 'north_meadow',
    name: 'North Meadow',
    x0: 3,
    y0: 0,
    x1: 8,
    y1: 2,
    starCost: 3,
    districtHint: 'Open hilltop pasture',
  },
  {
    id: 'east_terrace',
    name: 'East Terrace',
    x0: 9,
    y0: 3,
    x1: 11,
    y1: 8,
    starCost: 5,
    districtHint: 'Sunny orchard ridge',
  },
  {
    id: 'south_quay',
    name: 'South Quay',
    x0: 3,
    y0: 9,
    x1: 8,
    y1: 11,
    starCost: 7,
    districtHint: 'Waterfront boardwalk lot',
  },
  {
    id: 'west_grove',
    name: 'West Grove',
    x0: 0,
    y0: 3,
    x1: 2,
    y1: 8,
    starCost: 9,
    districtHint: 'Shaded pine clearing',
  },
  {
    id: 'north_east',
    name: 'Lookout Bluff',
    x0: 9,
    y0: 0,
    x1: 11,
    y1: 2,
    starCost: 11,
    districtHint: 'Ideal spot for the Observatory',
  },
  {
    id: 'corners_south_west',
    name: 'West Landing',
    x0: 0,
    y0: 9,
    x1: 2,
    y1: 11,
    starCost: 12,
    districtHint: 'Quiet riverside cove',
  },
  {
    id: 'corner_north_west',
    name: 'Cedar Crest',
    x0: 0,
    y0: 0,
    x1: 2,
    y1: 2,
    starCost: 12,
    districtHint: 'Highland forest corner',
  },
  {
    id: 'corner_south_east',
    name: 'Marina Point',
    x0: 9,
    y0: 9,
    x1: 11,
    y1: 11,
    starCost: 14,
    districtHint: 'Harbor promenade corner',
  },
  // === EXPANDED OUTER ISLAND LAND (16×16) ===
  {
    id: 'east_plains',
    name: 'East Plains',
    x0: 12,
    y0: 3,
    x1: 15,
    y1: 8,
    starCost: 8,
    districtHint: 'Wide sunlit fields for homes & mills',
  },
  {
    id: 'south_meadows',
    name: 'South Meadows',
    x0: 3,
    y0: 12,
    x1: 8,
    y1: 15,
    starCost: 8,
    districtHint: 'Spacious southern meadow flats',
  },
  {
    id: 'summit_ridge',
    name: 'Summit Ridge',
    x0: 12,
    y0: 0,
    x1: 15,
    y1: 2,
    starCost: 12,
    districtHint: 'Alpine foothills below Harborleaf Peak',
  },
  {
    id: 'east_harbor',
    name: 'East Harbor',
    x0: 12,
    y0: 9,
    x1: 15,
    y1: 11,
    starCost: 10,
    districtHint: 'Breezy bluff facing the eastern sea',
  },
  {
    id: 'timber_valley',
    name: 'Timber Valley',
    x0: 0,
    y0: 12,
    x1: 2,
    y1: 15,
    starCost: 10,
    districtHint: 'River-edge valley by the waterfalls',
  },
  {
    id: 'foundry_point',
    name: 'Foundry Point',
    x0: 9,
    y0: 12,
    x1: 15,
    y1: 15,
    starCost: 12,
    districtHint: 'Broad peninsula ideal for factories',
  },
];

export const DISTRICTS: DistrictDef[] = [
  {
    id: 'garden',
    name: 'Garden Quarter',
    devScoreRequired: 0,
    hintReward: 0,
    coinReward: 0,
    description: 'Cottages, windmills, bakeries, and leafy parks.',
  },
  {
    id: 'riverside',
    name: 'Riverside Market',
    devScoreRequired: 160,
    hintReward: 2,
    coinReward: 120,
    description: 'Unlocks Market, Workshop, Garden Walk & Plaza Fountain.',
    storyBeatId: 'district_riverside',
  },
  {
    id: 'hilltop',
    name: 'Hilltop Observatory',
    devScoreRequired: 380,
    hintReward: 3,
    coinReward: 220,
    description: 'Unlocks Grand Town Hall & Starlight Observatory.',
    storyBeatId: 'district_hilltop',
  },
];

export function getRotatedFootprint(
  def: BuildingDef,
  rotation: Rotation
): { w: number; h: number } {
  if (!def.canRotate) return { w: def.width, h: def.height };
  if (rotation === 90 || rotation === 270) {
    return { w: def.height, h: def.width };
  }
  return { w: def.width, h: def.height };
}

export function getBuildingStats(def: BuildingDef, level: number) {
  const clamped = Math.max(1, Math.min(def.maxLevel, level));
  const rateMult = clamped === 1 ? 1 : clamped === 2 ? 1.55 : 2.25;
  const capMult = clamped === 1 ? 1 : clamped === 2 ? 1.65 : 2.5;
  const devMult = clamped === 1 ? 1 : clamped === 2 ? 1.5 : 2.15;
  return {
    coinPerMin: Math.round(def.coinPerMin * rateMult),
    storageCap: Math.round(def.storageCap * capMult),
    devScore: Math.round(def.devScore * devMult),
  };
}

export function getNextUpgradeCost(def: BuildingDef, level: number): number | null {
  if (level >= def.maxLevel) return null;
  return def.upgradeCosts[level - 1] ?? null;
}

export function getTotalInvestedCost(def: BuildingDef, level: number): number {
  let total = def.cost;
  for (let i = 0; i < level - 1; i++) {
    total += def.upgradeCosts[i] ?? 0;
  }
  return total;
}

export function isCellUnlocked(gx: number, gy: number, unlockedParcels: string[]): boolean {
  for (const parcel of LAND_PARCELS) {
    if (
      unlockedParcels.includes(parcel.id) &&
      gx >= parcel.x0 &&
      gx <= parcel.x1 &&
      gy >= parcel.y0 &&
      gy <= parcel.y1
    ) {
      return true;
    }
  }
  return false;
}

export function getParcelForCell(gx: number, gy: number): LandParcel | undefined {
  return LAND_PARCELS.find((p) => gx >= p.x0 && gx <= p.x1 && gy >= p.y0 && gy <= p.y1);
}

/**
 * Built-in scenic river & crystal lake carved across the island border
 * so both cliffside waterfalls visibly flow from a real living waterway.
 */
export const NATURAL_WATER_CELLS: Array<{ x: number; y: number; kind: 'river' | 'lake' }> = [
  // West winding brook feeding Waterfall 1 (west-south cliff edge)
  { x: 0, y: 5, kind: 'river' },
  { x: 1, y: 5, kind: 'river' },
  { x: 2, y: 5, kind: 'river' },
  { x: 2, y: 6, kind: 'river' },
  { x: 1, y: 6, kind: 'river' },
  { x: 1, y: 7, kind: 'river' },
  { x: 1, y: 8, kind: 'river' },
  { x: 0, y: 8, kind: 'river' },
  { x: 1, y: 9, kind: 'river' },
  { x: 1, y: 10, kind: 'river' },
  { x: 1, y: 11, kind: 'river' },
  { x: 1, y: 12, kind: 'river' },
  { x: 1, y: 13, kind: 'river' },
  { x: 1, y: 14, kind: 'river' },
  { x: 1, y: 15, kind: 'river' },
  // East shimmering Crystal Lake feeding Waterfall 2 (east-south cliff edge)
  { x: 9, y: 6, kind: 'lake' },
  { x: 10, y: 6, kind: 'lake' },
  { x: 9, y: 7, kind: 'lake' },
  { x: 10, y: 7, kind: 'lake' },
  { x: 11, y: 7, kind: 'lake' },
  { x: 12, y: 7, kind: 'lake' },
  { x: 13, y: 7, kind: 'lake' },
  { x: 14, y: 7, kind: 'lake' },
  { x: 15, y: 7, kind: 'lake' },
  { x: 10, y: 8, kind: 'lake' },
  { x: 11, y: 8, kind: 'lake' },
];

export const NATURAL_WATER_SET = new Set(NATURAL_WATER_CELLS.map((c) => `${c.x},${c.y}`));

export function isNaturalWaterCell(gx: number, gy: number): boolean {
  return NATURAL_WATER_SET.has(`${gx},${gy}`);
}

export const FESTIVALS: FestivalDef[] = [
  {
    id: 'sakura_lantern',
    name: 'Sakura Lantern Night',
    subtitle: 'Floating lanterns & blossom breeze',
    description: 'Strings warm fairy lights across roads, releases glowing sky lanterns, and boosts town coin income by 50% for 5 minutes.',
    cost: 60,
    durationMs: 5 * 60 * 1000,
    coinMultiplier: 1.5,
    accentColor: '#E86A9C',
    bannerColors: ['#FF9EC4', '#FFE58F', '#FFFFFF'],
    effectStyle: 'lanterns',
  },
  {
    id: 'harbor_fair',
    name: 'Summer Harbor Fair',
    subtitle: 'Bunting pennants & confetti burst',
    description: 'Hangs vibrant carnival bunting above the streets, cheers up townsfolk, and boosts town coin income by 60% for 5 minutes.',
    cost: 85,
    durationMs: 5 * 60 * 1000,
    coinMultiplier: 1.6,
    accentColor: '#2A85D8',
    bannerColors: ['#E85D4A', '#F5B83D', '#2A85D8', '#1CA97A'],
    effectStyle: 'fair',
  },
  {
    id: 'golden_harvest',
    name: 'Golden Harvest Gala',
    subtitle: 'Amber glow & royal celebration',
    description: 'Dresses Harborleaf in shimmering golden garlands, sparks celebration chimes, and boosts town coin income by 75% for 5 minutes.',
    cost: 120,
    durationMs: 5 * 60 * 1000,
    coinMultiplier: 1.75,
    accentColor: '#D98A00',
    bannerColors: ['#F5B83D', '#E8852A', '#FFF2B2'],
    effectStyle: 'harvest',
  },
];

export const FESTIVAL_MAP: Record<string, FestivalDef> = Object.fromEntries(
  FESTIVALS.map((f) => [f.id, f])
);

export const TOWN_EVENTS: TownEventDef[] = [
  {
    id: 'bakery_rush',
    name: 'Morning Bakery Rush',
    description: 'Islanders are lining up early for warm croissants and coffee along the cobble lanes.',
    bonusLabel: '+85 Coins',
    coinGift: 85,
    hintGift: 0,
    accentColor: '#D97B29',
    weatherHint: 'clear',
  },
  {
    id: 'blossom_parade',
    name: 'Blossom Photo Day',
    description: 'Visiting artists arrived to sketch Harborleaf’s cherry parks and cascading waterfalls.',
    bonusLabel: '+60 Coins · +1 Hint',
    coinGift: 60,
    hintGift: 1,
    accentColor: '#D95F8F',
    weatherHint: 'blossoms',
  },
  {
    id: 'artisan_caravan',
    name: 'Artisan Caravan Visit',
    description: 'Merchants crossed the bay bridge with fine tools and lanterns for the workshop.',
    bonusLabel: '+110 Coins',
    coinGift: 110,
    hintGift: 0,
    accentColor: '#2A85D8',
    weatherHint: 'clear',
  },
  {
    id: 'rainy_tea_hour',
    name: 'Rainy Harbor Tea',
    description: 'A gentle shower brought cozy porch chatter and a surprise tip jar from neighbors.',
    bonusLabel: '+75 Coins · +1 Hint',
    coinGift: 75,
    hintGift: 1,
    accentColor: '#119EAE',
    weatherHint: 'rain',
  },
];

export function getActiveTownEvent(nowMs: number): {
  event: TownEventDef;
  windowKey: string;
  remainingMs: number;
} {
  // Rotates cleanly every 30 minutes so players always see a fresh live event
  const WINDOW_MS = 30 * 60 * 1000;
  const slot = Math.floor(nowMs / WINDOW_MS);
  const event = TOWN_EVENTS[slot % TOWN_EVENTS.length];
  const remainingMs = (slot + 1) * WINDOW_MS - nowMs;
  return {
    event,
    windowKey: `${event.id}_${slot}`,
    remainingMs,
  };
}

export const MISSIONS: MissionDef[] = [
  {
    id: 'first_harvest',
    title: 'First Harvest',
    description: 'Collect 15 coins from your town buildings.',
    target: 15,
    coinReward: 50,
    starReward: 0,
    hintReward: 1,
  },
  {
    id: 'road_builder',
    title: 'Road Network',
    description: 'Build at least 6 road tiles so vehicles can cruise smoothly.',
    target: 6,
    coinReward: 55,
    starReward: 0,
    hintReward: 0,
  },
  {
    id: 'first_blueprint',
    title: 'First Blueprint',
    description: 'Complete Puzzle Level 1 to bring plans back to town.',
    target: 1,
    coinReward: 65,
    starReward: 1,
    hintReward: 0,
  },
  {
    id: 'growing_hamlet',
    title: 'Growing Hamlet',
    description: 'Have 5 buildings, parks, or landmarks in Harborleaf.',
    target: 5,
    coinReward: 90,
    starReward: 0,
    hintReward: 1,
  },
  {
    id: 'festival_host',
    title: 'Festival Spirit',
    description: 'Host your first town festival from the Events menu.',
    target: 1,
    coinReward: 110,
    starReward: 1,
    hintReward: 0,
  },
  {
    id: 'star_collector',
    title: 'Star Collector',
    description: 'Earn 9 total stars across puzzles.',
    target: 9,
    coinReward: 130,
    starReward: 0,
    hintReward: 2,
  },
  {
    id: 'three_star_ace',
    title: 'Master Connector',
    description: 'Achieve a 3-star rating on 3 different puzzles.',
    target: 3,
    coinReward: 140,
    starReward: 1,
    hintReward: 1,
  },
  {
    id: 'luxury_architect',
    title: 'Luxury Architect',
    description: 'Construct any Luxury landmark (Villa, Glasshouse, Hotel, or Yacht Club).',
    target: 1,
    coinReward: 160,
    starReward: 1,
    hintReward: 1,
  },
  {
    id: 'chapter_one',
    title: 'Chapter 1 Complete',
    description: 'Finish all 6 puzzles in the first chapter.',
    target: 6,
    coinReward: 180,
    starReward: 2,
    hintReward: 2,
  },
  {
    id: 'grand_metropolis',
    title: 'Grand Harborleaf',
    description: 'Reach 500 Town Development Score.',
    target: 500,
    coinReward: 250,
    starReward: 2,
    hintReward: 2,
  },
];

export const DAILY_REWARDS: DailyRewardDef[] = [
  { day: 1, label: 'Welcome Stipend', coins: 60, stars: 0, hints: 0 },
  { day: 2, label: 'Builder’s Note', coins: 85, stars: 0, hints: 1 },
  { day: 3, label: 'Harbor Starlight', coins: 110, stars: 1, hints: 0 },
  { day: 4, label: 'Mira’s Compass', coins: 140, stars: 0, hints: 1 },
  { day: 5, label: 'Town Charter', coins: 175, stars: 1, hints: 1 },
  { day: 6, label: 'Festival Purse', coins: 220, stars: 2, hints: 0 },
  { day: 7, label: 'Grand Almanac Gift', coins: 320, stars: 3, hints: 2 },
];

export const TOWN_PROBLEM_COOLDOWN_MS = 5 * 60 * 1000; // A new everyday issue pops up every 5 minutes after solving

export const TOWN_PROBLEMS: TownProblemDef[] = [
  {
    id: 'clogged_drain',
    title: 'Flooded Corner Drain',
    location: 'Cobble Lane Crossing',
    reporter: 'pip',
    description:
      'After last night’s drizzle, rainwater is pooling right over the footpath because fallen blossom leaves packed the street grate tight.',
    options: [
      {
        id: 'clear_grate',
        label: 'Clear the grate & place a leaf screen',
        detail: 'Scoop out the wet leaves and add a simple mesh cover.',
        isCorrect: true,
        feedback:
          'Water drained away in seconds! The mesh screen will keep leaves from blocking the grate again.',
      },
      {
        id: 'paint_sign',
        label: 'Paint a bigger puddle warning sign',
        detail: 'Remind pedestrians to hop over the deep water.',
        isCorrect: false,
        feedback:
          'A sign warns walkers, but the water will keep rising whenever it rains.',
      },
      {
        id: 'fill_sand',
        label: 'Dump sand across the whole lane',
        detail: 'Try to soak up the water with heavy sand bags.',
        isCorrect: false,
        feedback:
          'Wet sand turns into sticky mud and clogs the drain pipe even worse.',
      },
    ],
    coinReward: 75,
    starReward: 0,
    hintReward: 1,
  },
  {
    id: 'bridge_jam',
    title: 'Morning Bridge Traffic Jam',
    location: 'West Brook Stone Bridge',
    reporter: 'rowan',
    description:
      'Bakery vans and timber carts keep meeting head-on at the narrow stone bridge every morning, backing up traffic down both lanes.',
    options: [
      {
        id: 'close_bridge',
        label: 'Close the bridge until noon',
        detail: 'Stop all carts from crossing during breakfast hours.',
        isCorrect: false,
        feedback:
          'Closing the bridge leaves morning deliveries stranded and customers hungry!',
      },
      {
        id: 'stagger_schedule',
        label: 'Set alternating crossing turns & pull-outs',
        detail: 'Add simple yield markers and stagger heavy cart times.',
        isCorrect: true,
        feedback:
          'Traffic flows smoothly again! Both bakers and builders now reach town on time.',
      },
      {
        id: 'honk_louder',
        label: 'Ask drivers to honk louder on approach',
        detail: 'Rely on louder horns so carts hear each other.',
        isCorrect: false,
        feedback:
          'Louder horns wake up nearby cottages without freeing up space on the bridge.',
      },
    ],
    coinReward: 95,
    starReward: 1,
    hintReward: 0,
  },
  {
    id: 'dim_lanterns',
    title: 'Dim Evening Footpath',
    location: 'Harborleaf Green',
    reporter: 'mira',
    description:
      'When dusk settles, the path between the cherry park and cottages gets too dark to see cobblestones and flower beds clearly.',
    options: [
      {
        id: 'solar_lanterns',
        label: 'Space warm shaded lanterns along the path',
        detail: 'Add low-glare solar lamp posts at each bend.',
        isCorrect: true,
        feedback:
          'Lovely warm pools of light guide walkers safely home without disturbing the starry sky!',
      },
      {
        id: 'white_chalk',
        label: 'Draw chalk arrows on the stones',
        detail: 'Trace the edge of the lane every evening.',
        isCorrect: false,
        feedback:
          'Chalk washes away in the first shower and stays hard to spot in the dark.',
      },
      {
        id: 'giant_floodlight',
        label: 'Aim one bright floodlight over the cottages',
        detail: 'Blast the entire square with a single harsh beam.',
        isCorrect: false,
        feedback:
          'Too harsh! The glare shines into bedroom windows and hides the stars above.',
      },
    ],
    coinReward: 85,
    starReward: 0,
    hintReward: 1,
  },
  {
    id: 'stray_sheep',
    title: 'Sheep in the Marigolds',
    location: 'South Flower Garden',
    reporter: 'pip',
    description:
      'Two fluffy sheep found a loose gap beside the meadow and keep nibbling every fresh marigold bed right before sunrise.',
    options: [
      {
        id: 'mend_fence',
        label: 'Mend the fence gap & latch the gate',
        detail: 'Replace the broken rail and leave fresh clover in their pasture.',
        isCorrect: true,
        feedback:
          'The sheep happily munch clover in their own meadow while the marigolds bloom untouched!',
      },
      {
        id: 'shoo_daily',
        label: 'Assign someone to chase them every dawn',
        detail: 'Wake up early and herd them back by hand.',
        isCorrect: false,
        feedback:
          'That wears everyone out, and the clever sheep slip right back through the same gap.',
      },
      {
        id: 'remove_flowers',
        label: 'Stop planting flowers altogether',
        detail: 'Leave the planter boxes bare dirt.',
        isCorrect: false,
        feedback:
          'Neighbors love the town gardens—fixing the fence keeps both flowers and sheep happy.',
      },
    ],
    coinReward: 90,
    starReward: 1,
    hintReward: 0,
  },
  {
    id: 'low_smoke',
    title: 'Smoky Bakery Chimney',
    location: 'Corner Bakery Alley',
    reporter: 'pip',
    description:
      'Every breeze blows dark woodsmoke straight toward the drying laundry lines and open kitchen windows next door.',
    options: [
      {
        id: 'ban_baking',
        label: 'Tell the bakery to stop baking bread',
        detail: 'Keep the ovens cold until the wind changes.',
        isCorrect: false,
        feedback:
          'Harborleaf would miss its warm morning loaves—and the bakery needs its ovens!',
      },
      {
        id: 'flue_cap',
        label: 'Clean the flue & raise the chimney cap',
        detail: 'Use dry seasoned wood so smoke rises cleanly above roofs.',
        isCorrect: true,
        feedback:
          'Cleaner draft, zero soot, and fresh bread aroma wafting gently above the rooftops!',
      },
      {
        id: 'fan_blow',
        label: 'Point a small desk fan at the door',
        detail: 'Hope one tiny fan pushes all the smoke away.',
        isCorrect: false,
        feedback:
          'A desk fan barely reaches the chimney top and leaves soot inside the flue.',
      },
    ],
    coinReward: 100,
    starReward: 0,
    hintReward: 1,
  },
  {
    id: 'muddy_shortcut',
    title: 'Slippery Creek Shortcut',
    location: 'West Brook Path',
    reporter: 'mira',
    description:
      'Residents taking the shortcut along the creek bank keep slipping in soft mud after morning dew and rain showers.',
    options: [
      {
        id: 'rope_barrier',
        label: 'Put up a rope forcing a huge detour',
        detail: 'Make everyone walk twice as far around town.',
        isCorrect: false,
        feedback:
          'Folks still duck under the rope because they need the direct crossing.',
      },
      {
        id: 'gravel_stones',
        label: 'Lay gravel drainage & flat stepping stones',
        detail: 'Firm up the wet soil with raised flagstones.',
        isCorrect: true,
        feedback:
          'Dry, sturdy footing all season long—and the flagstones look charming beside the brook!',
      },
      {
        id: 'cardboard_sheets',
        label: 'Spread old cardboard boxes over the mud',
        detail: 'Cover the slick path with loose paper.',
        isCorrect: false,
        feedback:
          'Wet cardboard turns slippery and falls apart within an hour.',
      },
    ],
    coinReward: 85,
    starReward: 1,
    hintReward: 0,
  },
  {
    id: 'market_signs',
    title: 'Confusing Market Prices',
    location: 'Riverside Market',
    reporter: 'rowan',
    description:
      'Sun-bleached chalkboards make prices hard to read, causing long checkout queues and frustrated shoppers at the stalls.',
    options: [
      {
        id: 'guess_price',
        label: 'Let shoppers guess what each basket costs',
        detail: 'Sort out payments only after packing bags.',
        isCorrect: false,
        feedback:
          'That slows the queue even more and sparks awkward misunderstandings.',
      },
      {
        id: 'clear_plaques',
        label: 'Refresh bold wooden price plaques',
        detail: 'Hang high-contrast tags with clear unit prices at each basket.',
        isCorrect: true,
        feedback:
          'Shoppers breeze through the stalls and stallholders report their best market day yet!',
      },
      {
        id: 'tiny_stickers',
        label: 'Write prices in tiny pencil on the undersides',
        detail: 'Ask buyers to flip every crate upside down.',
        isCorrect: false,
        feedback:
          'Tipping crates spills fresh fruit and makes prices even harder to spot.',
      },
    ],
    coinReward: 95,
    starReward: 0,
    hintReward: 1,
  },
  {
    id: 'noisy_sawmill',
    title: 'Late-Night Sawmill Noise',
    location: 'Timber Valley Edge',
    reporter: 'rowan',
    description:
      'Heavy sawing late into the evening keeps families in nearby cottages awake, though the mill still needs to fill lumber orders.',
    options: [
      {
        id: 'quiet_hours',
        label: 'Shift loud sawing to daytime & pad the shed',
        detail: 'Run quiet stacking at dusk and add timber sound baffles.',
        isCorrect: true,
        feedback:
          'Peaceful nights return to the cottages while every lumber order still ships on time!',
      },
      {
        id: 'free_earplugs',
        label: 'Ignore the schedule and tell folks to sleep earlier',
        detail: 'Keep the loudest saw running past midnight.',
        isCorrect: false,
        feedback:
          'Neighbors stay exhausted and unhappy—a better schedule solves it for everyone.',
      },
      {
        id: 'shut_mill',
        label: 'Lock up the sawmill for the entire month',
        detail: 'Cancel all building lumber deliveries.',
        isCorrect: false,
        feedback:
          'Halting the mill stalls town repairs and puts builders out of work.',
      },
    ],
    coinReward: 120,
    starReward: 1,
    hintReward: 1,
  },
];
