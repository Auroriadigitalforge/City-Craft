import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Coins,
  Compass,
  Hammer,
  Heart,
  Map,
  Minus,
  Move,
  Plus,
  RotateCw,
  Settings,
  Star,
  Trash2,
  ArrowUpCircle,
  Volume2,
  VolumeX,
  X,
  Lock,
  Check,
  Sparkles,
  Sun,
  CloudRain,
  Flower2,
  PartyPopper,
  Target,
  HelpCircle,
  Home,
  CalendarDays,
  ClipboardList,
} from 'lucide-react';
import {
  BUILDING_CATALOG,
  BUILDING_MAP,
  DEMOLISH_REFUND_RATE,
  DISTRICTS,
  FESTIVAL_MAP,
  GRID_SIZE,
  LAND_PARCELS,
  MISSIONS,
  getActiveTownEvent,
  getBuildingStats,
  getNextUpgradeCost,
  getParcelForCell,
  getTotalInvestedCost,
  isCellUnlocked,
} from '../game/catalog';
import {
  CameraState,
  FloatingPop,
  renderCityCanvas,
  screenToGrid,
} from '../game/cityRenderer';
import { audio } from '../game/audio';
import {
  calculateDevelopmentScore,
  getMissionProgressValue,
  validatePlacement,
} from '../game/saveManager';
import { formatRegenTimer } from './PuzzleMap';
import {
  CityTutorialCard,
  FestivalsEventsModal,
  MissionsModal,
} from './TownPanels';
import { BuildingIcon } from './BuildingIcon';
import type {
  BuildingCategory,
  FestivalId,
  GameState,
  GridPos,
  LandParcel,
  Rotation,
  WeatherType,
} from '../game/types';

interface CityViewProps {
  state: GameState;
  nowMs: number;
  weather: WeatherType;
  onPlaceBuilding: (defId: string, gx: number, gy: number, rotation: Rotation) => boolean;
  onMoveBuilding: (instanceId: string, gx: number, gy: number, rotation: Rotation) => boolean;
  onRotateBuilding: (instanceId: string) => boolean;
  onUpgradeBuilding: (instanceId: string) => boolean;
  onCollectBuilding: (instanceId: string) => number;
  onCollectAll: () => number;
  onDemolishBuilding: (instanceId: string) => number;
  onDemolishRoad: (gx: number, gy: number) => number;
  onUnlockParcel: (parcelId: string) => boolean;
  onClaimMission: (missionId: string) => void;
  onStartFestival: (festivalId: FestivalId) => void;
  onClaimEventGift: () => void;
  onAdvanceCityTutorial: () => void;
  onSkipCityTutorial: () => void;
  onReplayTutorial: () => void;
  onOpenPuzzleMap: () => void;
  onOpenSettings: () => void;
  onOpenDailyRewards: () => void;
  hasDailyReward: boolean;
  onOpenTownProblems: () => void;
  hasTownProblem: boolean;
  onToggleMute: () => void;
  onCycleWeather: () => void;
  onReturnTitle: () => void;
  onToast: (text: string, tone?: 'info' | 'success' | 'warn') => void;
}

const CATEGORIES: BuildingCategory[] = ['Buildings', 'Factories', 'Luxury', 'Roads', 'Parks', 'Decor'];

export const CityView: React.FC<CityViewProps> = ({
  state,
  nowMs,
  weather,
  onPlaceBuilding,
  onMoveBuilding,
  onRotateBuilding,
  onUpgradeBuilding,
  onCollectBuilding,
  onCollectAll,
  onDemolishBuilding,
  onDemolishRoad,
  onUnlockParcel,
  onClaimMission,
  onStartFestival,
  onClaimEventGift,
  onAdvanceCityTutorial,
  onSkipCityTutorial,
  onReplayTutorial,
  onOpenPuzzleMap,
  onOpenSettings,
  onOpenDailyRewards,
  hasDailyReward,
  onOpenTownProblems,
  hasTownProblem,
  onToggleMute,
  onCycleWeather,
  onReturnTitle,
  onToast,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const cameraRef = useRef<CameraState>({ x: 0, y: 12, zoom: 0.92 });
  const hoverCellRef = useRef<GridPos | null>(null);
  const popsRef = useRef<FloatingPop[]>([]);

  // Interaction refs to keep 60fps canvas loop decoupled from React re-renders
  const isDraggingRef = useRef(false);
  const dragStartRef = useRef<{ x: number; y: number; camX: number; camY: number } | null>(null);
  const movedDistRef = useRef(0);
  const pinchDistRef = useRef<number | null>(null);

  // UI state
  const [buildOpen, setBuildOpen] = useState(false);
  const [activeCategory, setActiveCategory] = useState<BuildingCategory>('Buildings');
  const [buildDefId, setBuildDefId] = useState<string | null>(null);
  const [buildRotation, setBuildRotation] = useState<Rotation>(0);
  const [selectedBuildingId, setSelectedBuildingId] = useState<string | null>(null);
  const [selectedRoadCell, setSelectedRoadCell] = useState<GridPos | null>(null);
  const [movingBuildingId, setMovingBuildingId] = useState<string | null>(null);
  const [moveRotation, setMoveRotation] = useState<Rotation>(0);
  const [confirmDemolish, setConfirmDemolish] = useState(false);
  const [confirmRoadDemolish, setConfirmRoadDemolish] = useState(false);
  const [expandParcel, setExpandParcel] = useState<LandParcel | null>(null);
  const [hoverInfo, setHoverInfo] = useState<{ text: string; valid: boolean } | null>(null);
  const [missionsOpen, setMissionsOpen] = useState(false);
  const [festivalsOpen, setFestivalsOpen] = useState(false);

  // Refs synced for the RAF loop
  const stateRef = useRef(state);
  const weatherRef = useRef(weather);
  const selectedRef = useRef(selectedBuildingId);
  const buildDefRef = useRef(buildDefId);
  const buildRotRef = useRef(buildRotation);
  const movingRef = useRef(movingBuildingId);
  const moveRotRef = useRef(moveRotation);

  useEffect(() => {
    stateRef.current = state;
  }, [state]);
  useEffect(() => {
    weatherRef.current = weather;
  }, [weather]);
  useEffect(() => {
    selectedRef.current = selectedBuildingId;
  }, [selectedBuildingId]);
  useEffect(() => {
    buildDefRef.current = buildDefId;
  }, [buildDefId]);
  useEffect(() => {
    buildRotRef.current = buildRotation;
  }, [buildRotation]);
  useEffect(() => {
    movingRef.current = movingBuildingId;
  }, [movingBuildingId]);
  useEffect(() => {
    moveRotRef.current = moveRotation;
  }, [moveRotation]);

  const addPop = useCallback((gx: number, gy: number, text: string, color = '#1f2a36') => {
    popsRef.current = [
      ...popsRef.current.slice(-16),
      { id: `${Date.now()}-${Math.random()}`, gx, gy, text, createdAt: Date.now(), color },
    ];
  }, []);

  // Set nice initial zoom for desktop vs mobile (centered around the original heart of town)
  const recenterCamera = useCallback(() => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const zoom = Math.max(0.42, Math.min(1.02, Math.min(w / 980, h / 700)));
    cameraRef.current = { x: 0, y: 24, zoom };
  }, []);

  useEffect(() => {
    recenterCamera();
  }, [recenterCamera]);

  // Isolated 60fps Canvas loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    const start = performance.now();

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(window.innerWidth * dpr));
      canvas.height = Math.max(1, Math.floor(window.innerHeight * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    const frame = (now: number) => {
      const t = (now - start) / 1000;
      const aliveNow = Date.now();
      popsRef.current = popsRef.current.filter((p) => aliveNow - p.createdAt < 1100);

      renderCityCanvas(ctx, window.innerWidth, window.innerHeight, {
        state: stateRef.current,
        camera: cameraRef.current,
        hoverCell: hoverCellRef.current,
        selectedBuildingId: selectedRef.current,
        buildDefId: buildDefRef.current,
        buildRotation: buildRotRef.current,
        movingBuildingId: movingRef.current,
        moveRotation: moveRotRef.current,
        floatingPops: popsRef.current,
        weather: weatherRef.current,
        timeSec: t + 14,
      });
      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, []);

  // Keyboard shortcuts (Esc cancel, R rotate)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (confirmDemolish) setConfirmDemolish(false);
        else if (confirmRoadDemolish) setConfirmRoadDemolish(false);
        else if (expandParcel) setExpandParcel(null);
        else if (movingBuildingId) {
          setMovingBuildingId(null);
          setHoverInfo(null);
        } else if (buildDefId) {
          setBuildDefId(null);
          setHoverInfo(null);
        } else if (selectedBuildingId) {
          setSelectedBuildingId(null);
        } else if (selectedRoadCell) {
          setSelectedRoadCell(null);
        } else if (buildOpen) {
          setBuildOpen(false);
        }
      } else if (e.key === 'r' || e.key === 'R') {
        if (movingBuildingId) {
          const next = ((moveRotRef.current + 90) % 360) as Rotation;
          moveRotRef.current = next;
          setMoveRotation(next);
          updateHoverInfo(hoverCellRef.current);
          audio.click();
        } else if (buildDefId) {
          const next = ((buildRotRef.current + 90) % 360) as Rotation;
          buildRotRef.current = next;
          setBuildRotation(next);
          updateHoverInfo(hoverCellRef.current);
          audio.click();
        } else if (selectedBuildingId) {
          if (onRotateBuilding(selectedBuildingId)) {
            audio.click();
          }
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [
    buildDefId,
    buildOpen,
    confirmDemolish,
    confirmRoadDemolish,
    expandParcel,
    movingBuildingId,
    onRotateBuilding,
    selectedBuildingId,
    selectedRoadCell,
  ]);

  const updateHoverInfo = useCallback(
    (cell: GridPos | null) => {
      const defId = movingRef.current
        ? stateRef.current.buildings.find((b) => b.instanceId === movingRef.current)?.defId ?? null
        : buildDefRef.current;
      if (!defId || !cell) {
        setHoverInfo(null);
        return;
      }
      const rot = movingRef.current ? moveRotRef.current : buildRotRef.current;
      const check = validatePlacement(
        stateRef.current,
        defId,
        cell.x,
        cell.y,
        rot,
        movingRef.current ?? undefined
      );
      if (check.valid) {
        setHoverInfo({ text: 'Tap or click to place here', valid: true });
      } else {
        setHoverInfo({ text: check.reason ?? 'Cannot place here', valid: false });
      }
    },
    []
  );

  const findBuildingAt = useCallback((gx: number, gy: number) => {
    const st = stateRef.current;
    return st.buildings.find((b) => {
      const def = BUILDING_MAP[b.defId];
      if (!def) return false;
      const w = def.canRotate && (b.rotation === 90 || b.rotation === 270) ? def.height : def.width;
      const h = def.canRotate && (b.rotation === 90 || b.rotation === 270) ? def.width : def.height;
      return gx >= b.gx && gx < b.gx + w && gy >= b.gy && gy < b.gy + h;
    });
  }, []);

  const handleCanvasClickCell = useCallback(
    (cell: GridPos) => {
      const st = stateRef.current;
      if (cell.x < 0 || cell.y < 0 || cell.x >= GRID_SIZE || cell.y >= GRID_SIZE) {
        if (!buildDefRef.current && !movingRef.current) setSelectedBuildingId(null);
        return;
      }

      // 1) Active MOVE mode
      if (movingRef.current) {
        const b = st.buildings.find((x) => x.instanceId === movingRef.current);
        if (!b) {
          setMovingBuildingId(null);
          return;
        }
        const check = validatePlacement(
          st,
          b.defId,
          cell.x,
          cell.y,
          moveRotRef.current,
          b.instanceId
        );
        if (!check.valid) {
          onToast(check.reason ?? 'Invalid spot', 'warn');
          audio.invalid();
          return;
        }
        if (onMoveBuilding(b.instanceId, cell.x, cell.y, moveRotRef.current)) {
          addPop(cell.x, cell.y, 'Moved!', '#107150');
          setMovingBuildingId(null);
          setHoverInfo(null);
          audio.buildPlace();
        }
        return;
      }

      // 2) Active BUILD mode
      if (buildDefRef.current) {
        const def = BUILDING_MAP[buildDefRef.current];
        if (!def) return;
        const check = validatePlacement(st, def.id, cell.x, cell.y, buildRotRef.current);
        if (!check.valid) {
          onToast(check.reason ?? 'Cannot place there', 'warn');
          audio.invalid();
          return;
        }
        if (st.coins < def.cost) {
          onToast(`Need ${def.cost} coins for ${def.name}.`, 'warn');
          audio.invalid();
          return;
        }
        if (onPlaceBuilding(def.id, cell.x, cell.y, buildRotRef.current)) {
          addPop(cell.x, cell.y, `+${def.devScore} score`, '#107150');
          audio.buildPlace();
          // Keep road tool selected for easy road painting!
          if (def.category !== 'Roads') {
            setBuildDefId(null);
            setHoverInfo(null);
          }
        }
        return;
      }

      // 3) Locked land parcel clicked -> open expansion modal
      if (!isCellUnlocked(cell.x, cell.y, st.unlockedParcels)) {
        const parcel = getParcelForCell(cell.x, cell.y);
        if (parcel) {
          setExpandParcel(parcel);
          setSelectedBuildingId(null);
          audio.click();
        }
        return;
      }

      // 4) Existing building clicked -> quick-collect if coins ready, otherwise select
      const hit = findBuildingAt(cell.x, cell.y);
      if (hit) {
        if (hit.storedCoins >= 5) {
          const got = onCollectBuilding(hit.instanceId);
          if (got > 0) {
            addPop(hit.gx, hit.gy, `+${got}¢`, '#b37200');
            audio.coinCollect();
          }
        } else {
          audio.click();
        }
        setSelectedBuildingId(hit.instanceId);
        setSelectedRoadCell(null);
        setConfirmDemolish(false);
        setConfirmRoadDemolish(false);
        return;
      }

      // 5) Road / bridge tile clicked -> allow inspecting & removing with 50% refund
      const hitRoad = st.roads.find((r) => r.gx === cell.x && r.gy === cell.y);
      if (hitRoad) {
        setSelectedBuildingId(null);
        setSelectedRoadCell({ x: hitRoad.gx, y: hitRoad.gy });
        setConfirmDemolish(false);
        setConfirmRoadDemolish(false);
        audio.click();
        return;
      }

      // Empty unlocked tile clicked -> clear selection
      setSelectedBuildingId(null);
      setSelectedRoadCell(null);
      setConfirmDemolish(false);
      setConfirmRoadDemolish(false);
    },
    [
      addPop,
      findBuildingAt,
      onCollectBuilding,
      onMoveBuilding,
      onPlaceBuilding,
      onToast,
    ]
  );

  // Pointer & Wheel Handlers
  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    isDraggingRef.current = true;
    movedDistRef.current = 0;
    dragStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      camX: cameraRef.current.x,
      camY: cameraRef.current.y,
    };
    const cell = screenToGrid(
      e.clientX,
      e.clientY,
      cameraRef.current,
      window.innerWidth,
      window.innerHeight
    );
    hoverCellRef.current = cell;
    updateHoverInfo(cell);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const cam = cameraRef.current;
    if (isDraggingRef.current && dragStartRef.current) {
      const dx = e.clientX - dragStartRef.current.x;
      const dy = e.clientY - dragStartRef.current.y;
      movedDistRef.current = Math.max(movedDistRef.current, Math.hypot(dx, dy));
      if (movedDistRef.current > 6) {
        cam.x = Math.max(-620, Math.min(620, dragStartRef.current.camX + dx / cam.zoom));
        cam.y = Math.max(-420, Math.min(420, dragStartRef.current.camY + dy / cam.zoom));
      }
    }
    const cell = screenToGrid(
      e.clientX,
      e.clientY,
      cam,
      window.innerWidth,
      window.innerHeight
    );
    hoverCellRef.current = cell;
    updateHoverInfo(cell);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDraggingRef.current) return;
    isDraggingRef.current = false;
    if (movedDistRef.current <= 8) {
      const cell = screenToGrid(
        e.clientX,
        e.clientY,
        cameraRef.current,
        window.innerWidth,
        window.innerHeight
      );
      handleCanvasClickCell(cell);
    }
    dragStartRef.current = null;
  };

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    const delta = e.deltaY > 0 ? -0.09 : 0.09;
    cameraRef.current.zoom = Math.max(0.38, Math.min(1.85, cameraRef.current.zoom + delta));
  };

  // Basic two-finger touch pinch-to-zoom
  const handleTouchMove = (e: React.TouchEvent<HTMLCanvasElement>) => {
    if (e.touches.length === 2) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      const dist = Math.hypot(dx, dy);
      if (pinchDistRef.current !== null) {
        const diff = (dist - pinchDistRef.current) * 0.004;
        cameraRef.current.zoom = Math.max(0.38, Math.min(1.85, cameraRef.current.zoom + diff));
      }
      pinchDistRef.current = dist;
    }
  };
  const handleTouchEnd = () => {
    pinchDistRef.current = null;
  };

  const devScore = useMemo(() => calculateDevelopmentScore(state), [state]);
  const nextDistrict = useMemo(
    () => DISTRICTS.find((d) => !state.unlockedDistricts.includes(d.id)) ?? null,
    [state.unlockedDistricts]
  );
  const currentDistrict = useMemo(
    () =>
      [...DISTRICTS]
        .reverse()
        .find((d) => state.unlockedDistricts.includes(d.id)) ?? DISTRICTS[0],
    [state.unlockedDistricts]
  );

  const totalReadyCoins = useMemo(
    () =>
      state.buildings.reduce((sum, b) => sum + (b.storedCoins >= 5 ? b.storedCoins : 0), 0),
    [state.buildings]
  );

  const selectedBuilding = useMemo(
    () => state.buildings.find((b) => b.instanceId === selectedBuildingId) ?? null,
    [selectedBuildingId, state.buildings]
  );
  const selectedDef = selectedBuilding ? BUILDING_MAP[selectedBuilding.defId] : null;
  const selectedStats =
    selectedBuilding && selectedDef
      ? getBuildingStats(selectedDef, selectedBuilding.level)
      : null;
  const nextUpgradeCost =
    selectedBuilding && selectedDef
      ? getNextUpgradeCost(selectedDef, selectedBuilding.level)
      : null;
  const refundAmount =
    selectedBuilding && selectedDef
      ? Math.round(getTotalInvestedCost(selectedDef, selectedBuilding.level) * DEMOLISH_REFUND_RATE)
      : 0;

  const catalogItems = useMemo(
    () => BUILDING_CATALOG.filter((b) => b.category === activeCategory),
    [activeCategory]
  );

  const regenText = formatRegenTimer(state.lives.nextRegenAt, nowMs);
  const readyMissionCount = useMemo(
    () =>
      MISSIONS.filter(
        (m) =>
          !state.claimedMissions.includes(m.id) &&
          getMissionProgressValue(state, m.id) >= m.target
      ).length,
    [state]
  );
  const activeFest =
    state.activeFestival && nowMs < state.activeFestival.endsAt
      ? FESTIVAL_MAP[state.activeFestival.id]
      : null;
  const activeFestRemaining =
    activeFest && state.activeFestival
      ? Math.max(0, Math.floor((state.activeFestival.endsAt - nowMs) / 1000))
      : 0;
  const eventWindow = getActiveTownEvent(nowMs);
  const hasEventGift = state.claimedEventWindow !== eventWindow.windowKey;
  const selectedRoad = useMemo(
    () =>
      selectedRoadCell
        ? state.roads.find((r) => r.gx === selectedRoadCell.x && r.gy === selectedRoadCell.y) ?? null
        : null,
    [selectedRoadCell, state.roads]
  );
  const selectedRoadDef = selectedRoad
    ? BUILDING_MAP[
        selectedRoad.style === 'garden'
          ? 'road_garden'
          : selectedRoad.style === 'bridge'
            ? 'road_bridge'
            : 'road_cobble'
      ] ?? null
    : null;
  const roadRefundAmount = selectedRoadDef
    ? Math.round(selectedRoadDef.cost * DEMOLISH_REFUND_RATE)
    : 0;

  const showCityTutorial =
    !state.tutorial.cityDone &&
    !state.tutorial.skipped &&
    !buildOpen &&
    !buildDefId &&
    !movingBuildingId &&
    !selectedBuildingId &&
    !selectedRoadCell &&
    !missionsOpen &&
    !festivalsOpen &&
    !expandParcel;

  return (
    <div className="relative h-full w-full overflow-hidden">
      {/* Isolated full-viewport isometric city canvas */}
      <canvas
        ref={canvasRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onWheel={handleWheel}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        className={`block h-full w-full touch-none ${
          buildDefId || movingBuildingId ? 'cursor-crosshair' : 'cursor-grab active:cursor-grabbing'
        }`}
      />

      {/* TOP HUD (Map-maker stitched vellum perimeter ledger, low occlusion) */}
      <div className="pt-safe pointer-events-none absolute inset-x-0 top-0 z-20 flex items-start justify-between gap-2 px-3 py-2.5 sm:px-5 sm:py-3.5">
        {/* Left: Stitched Vellum Ledger & District Crest */}
        <div className="pointer-events-auto flex flex-col gap-1.5">
          <div className="vellum-sheet vellum-stitch-frame flex items-center gap-3 rounded-xl px-3.5 py-2 sm:gap-4 sm:px-4">
            <span className="brass-rivet absolute left-1 top-1 hidden sm:block" aria-hidden="true" />
            <span className="brass-rivet absolute right-1 top-1 hidden sm:block" aria-hidden="true" />
            <span className="brass-rivet absolute bottom-1 left-1 hidden sm:block" aria-hidden="true" />
            <span className="brass-rivet absolute bottom-1 right-1 hidden sm:block" aria-hidden="true" />
            <div className="flex items-center gap-1.5 text-sm font-bold tabular-nums text-[#704A0B]">
              <Coins className="h-4 w-4 text-[#D79B2D]" />
              <span>{state.coins}</span>
            </div>
            <span className="h-4 w-px bg-[#C4AC8B]" aria-hidden="true" />
            <div className="flex items-center gap-1.5 text-sm font-bold tabular-nums text-[#704A0B]">
              <Star className="h-4 w-4 fill-[#F0BC4B] text-[#9A6A12]" />
              <span>{state.stars}</span>
            </div>
            <span className="h-4 w-px bg-[#C4AC8B]" aria-hidden="true" />
            <div
              className="flex items-center gap-1 text-sm font-bold tabular-nums text-[#8F2A21]"
              title={regenText ? `Next life in ${regenText}` : 'Lives full'}
            >
              <Heart className="h-4 w-4 fill-[#BE4235] text-[#872A21]" />
              <span>{state.lives.current}</span>
              {regenText && (
                <span className="hidden text-[11px] font-semibold text-[#625144] sm:inline">
                  {regenText}
                </span>
              )}
            </div>
          </div>

          <div className="vellum-sheet hidden items-center gap-2 rounded-lg px-3 py-1 text-xs sm:flex">
            <span className="font-display font-bold text-[#2B211B]">{currentDistrict.name}</span>
            <span className="text-[#9A7D5B]">·</span>
            <span className="tabular-nums text-[#625144]">
              Score <strong className="text-[#2B211B]">{devScore}</strong>
              {nextDistrict ? ` / ${nextDistrict.devScoreRequired}` : ' (Max)'}
            </span>
          </div>

          {activeFest && (
            <button
              onClick={() => setFestivalsOpen(true)}
              className="wax-seal-amber flex items-center gap-1.5 self-start rounded-lg px-3 py-1 text-xs font-bold"
            >
              <PartyPopper className="h-3.5 w-3.5" />
              <span className="truncate">{activeFest.name}</span>
              <span className="tabular-nums">
                · {Math.floor(activeFestRemaining / 60)}:
                {String(activeFestRemaining % 60).padStart(2, '0')}
              </span>
            </button>
          )}
        </div>

        {/* Right: Brass-rimmed Vellum Icon Seals */}
        <div className="pointer-events-auto flex items-center gap-1.5 sm:gap-2">
          <button
            onClick={() => {
              onOpenDailyRewards();
              audio.click();
            }}
            aria-label="Open daily reward calendar"
            title="Daily Rewards"
            className="vellum-icon-btn relative flex h-11 w-11 items-center justify-center rounded-xl"
          >
            <CalendarDays className="h-5 w-5 text-[#8F6314]" />
            {hasDailyReward && (
              <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full border border-[#75221A] bg-[#BE4235] text-[9px] font-bold text-white shadow">
                !
              </span>
            )}
          </button>
          <button
            onClick={() => {
              onOpenTownProblems();
              audio.click();
            }}
            aria-label="Open town notice board"
            title="Town Notice Board"
            className="vellum-icon-btn relative flex h-11 w-11 items-center justify-center rounded-xl"
          >
            <ClipboardList className="h-5 w-5 text-[#8F3A2D]" />
            {hasTownProblem && (
              <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full border border-[#75221A] bg-[#BE4235] text-[9px] font-bold text-white shadow">
                !
              </span>
            )}
          </button>
          <button
            onClick={() => {
              setMissionsOpen(true);
              audio.click();
            }}
            aria-label="Open town missions"
            title="Town Missions"
            className="vellum-icon-btn relative flex h-11 w-11 items-center justify-center rounded-xl"
          >
            <Target className="h-5 w-5 text-[#2C6E49]" />
            {readyMissionCount > 0 && (
              <span className="absolute -right-1 -top-1 flex h-5 min-w-[20px] items-center justify-center rounded-full border border-[#184E37] bg-[#2C8A62] px-1 text-[10px] font-bold text-white shadow">
                {readyMissionCount}
              </span>
            )}
          </button>
          <button
            onClick={() => {
              setFestivalsOpen(true);
              audio.click();
            }}
            aria-label="Open festivals and events"
            title="Festivals & Events"
            className="vellum-icon-btn relative flex h-11 w-11 items-center justify-center rounded-xl"
          >
            <PartyPopper className="h-5 w-5 text-[#B84C72]" />
            {hasEventGift && (
              <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full border border-[#75221A] bg-[#BE4235] text-[9px] font-bold text-white shadow">
                !
              </span>
            )}
          </button>
          <button
            onClick={() => {
              onCycleWeather();
              audio.click();
            }}
            aria-label={`Weather: ${weather === 'clear' ? 'Sunbeams' : weather === 'blossoms' ? 'Blossoms' : 'Rain'}. Tap to switch.`}
            title={
              weather === 'clear'
                ? 'Sunbeams (tap to switch)'
                : weather === 'blossoms'
                  ? 'Floating Blossoms (tap to switch)'
                  : 'Rain (tap to switch)'
            }
            className="vellum-icon-btn flex h-11 w-11 items-center justify-center rounded-xl"
          >
            {weather === 'clear' ? (
              <Sun className="h-5 w-5 text-[#B57B14]" />
            ) : weather === 'blossoms' ? (
              <Flower2 className="h-5 w-5 text-[#B84C72]" />
            ) : (
              <CloudRain className="h-5 w-5 text-[#2C7F9E]" />
            )}
          </button>
          <button
            onClick={() => {
              onReplayTutorial();
              audio.click();
            }}
            aria-label="Show town tour"
            title="Town Tour"
            className="vellum-icon-btn hidden h-11 w-11 items-center justify-center rounded-xl sm:flex"
          >
            <HelpCircle className="h-5 w-5 text-[#625144]" />
          </button>
          <button
            onClick={onToggleMute}
            aria-label={state.settings.muted ? 'Unmute audio' : 'Mute audio'}
            className="vellum-icon-btn hidden h-11 w-11 items-center justify-center rounded-xl sm:flex"
          >
            {state.settings.muted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
          </button>
          <button
            onClick={() => {
              onReturnTitle();
              audio.click();
            }}
            aria-label="Return to title screen"
            title="Title Screen"
            className="vellum-icon-btn hidden h-11 w-11 items-center justify-center rounded-xl sm:flex"
          >
            <Home className="h-5 w-5 text-[#625144]" />
          </button>
          <button
            onClick={onOpenSettings}
            aria-label="Open settings"
            title="Settings"
            className="vellum-icon-btn flex h-11 w-11 items-center justify-center rounded-xl"
          >
            <Settings className="h-5 w-5" />
          </button>
        </div>
      </div>

      {/* Camera zoom & recenter (right middle, brass-rimmed seals) */}
      <div className="absolute right-3 top-1/2 z-10 flex -translate-y-1/2 flex-col gap-1.5 sm:right-5">
        <button
          onClick={() => {
            cameraRef.current.zoom = Math.min(1.85, cameraRef.current.zoom + 0.16);
          }}
          aria-label="Zoom in"
          className="vellum-icon-btn flex h-10 w-10 items-center justify-center rounded-xl"
        >
          <Plus className="h-4 w-4" />
        </button>
        <button
          onClick={() => {
            cameraRef.current.zoom = Math.max(0.38, cameraRef.current.zoom - 0.16);
          }}
          aria-label="Zoom out"
          className="vellum-icon-btn flex h-10 w-10 items-center justify-center rounded-xl"
        >
          <Minus className="h-4 w-4" />
        </button>
        <button
          onClick={recenterCamera}
          aria-label="Recenter camera"
          className="vellum-icon-btn flex h-10 w-10 items-center justify-center rounded-xl"
        >
          <Compass className="h-4 w-4" />
        </button>
      </div>

      {/* Active Placement / Move Floating Vellum Ribbon */}
      {(buildDefId || movingBuildingId) && (
        <div className="pointer-events-auto absolute inset-x-0 top-20 z-30 flex justify-center px-4 sm:top-22">
          <div className="vellum-sheet vellum-stitch-frame animate-pop-in flex flex-wrap items-center justify-center gap-2 rounded-xl px-4 py-2.5">
            <span className="font-display text-sm font-bold text-[#2B211B]">
              {movingBuildingId
                ? 'Moving structure'
                : `Placing ${BUILDING_MAP[buildDefId!]?.name}`}
            </span>
            {hoverInfo && (
              <span
                className={`text-xs font-semibold ${
                  hoverInfo.valid ? 'text-[#216B4A]' : 'text-[#8F2A21]'
                }`}
              >
                · {hoverInfo.text}
              </span>
            )}
            <div className="ml-1 flex items-center gap-1.5">
              {((movingBuildingId &&
                BUILDING_MAP[
                  state.buildings.find((b) => b.instanceId === movingBuildingId)?.defId ?? ''
                ]?.canRotate) ||
                (buildDefId && BUILDING_MAP[buildDefId]?.canRotate)) && (
                <button
                  onClick={() => {
                    if (movingBuildingId) {
                      const next = ((moveRotRef.current + 90) % 360) as Rotation;
                      moveRotRef.current = next;
                      setMoveRotation(next);
                    } else {
                      const next = ((buildRotRef.current + 90) % 360) as Rotation;
                      buildRotRef.current = next;
                      setBuildRotation(next);
                    }
                    updateHoverInfo(hoverCellRef.current);
                    audio.click();
                  }}
                  className="vellum-btn flex min-h-[38px] items-center gap-1 rounded-lg px-3 text-xs font-bold"
                >
                  <RotateCw className="h-3.5 w-3.5" />
                  <span className="tabular-nums">
                    Rotate ({movingBuildingId ? moveRotation : buildRotation}°)
                  </span>
                </button>
              )}
              <button
                onClick={() => {
                  setBuildDefId(null);
                  setMovingBuildingId(null);
                  setHoverInfo(null);
                }}
                className="vellum-btn flex min-h-[38px] items-center gap-1 rounded-lg px-3 text-xs font-bold"
              >
                <X className="h-3.5 w-3.5" />
                <span>Cancel</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Building Inspector Vellum Sheet */}
      {selectedBuilding && selectedDef && selectedStats && !movingBuildingId && !buildDefId && (
        <div className="vellum-sheet vellum-stitch-frame animate-pop-in pointer-events-auto absolute bottom-20 left-3 right-3 z-30 mx-auto max-w-md rounded-2xl p-4 sm:bottom-22 sm:left-5 sm:right-auto sm:mx-0 sm:w-[348px]">
          <span className="brass-rivet absolute left-1.5 top-1.5" aria-hidden="true" />
          <span className="brass-rivet absolute right-1.5 top-1.5" aria-hidden="true" />
          <div className="flex items-start justify-between gap-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="vellum-inset flex h-12 w-12 shrink-0 items-center justify-center rounded-xl">
                <BuildingIcon
                  defId={selectedDef.id}
                  color={selectedDef.color}
                  roofColor={selectedDef.roofColor}
                  className="h-10 w-10"
                />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-[#625144] tabular-nums">
                  {selectedDef.category} · Tier {selectedBuilding.level}/{selectedDef.maxLevel}
                </p>
                <h3 className="font-display truncate text-lg font-bold text-[#2B211B]">
                  {selectedDef.name}
                </h3>
              </div>
            </div>
            <button
              onClick={() => {
                setSelectedBuildingId(null);
                setConfirmDemolish(false);
              }}
              aria-label="Close inspector"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#625144] hover:bg-[#E5D4B7]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <p className="mt-2 text-xs leading-relaxed text-[#625144]">
            {selectedDef.description}
          </p>

          {/* Architectural tier upgrade preview */}
          {selectedDef.coinPerMin > 0 && selectedBuilding.level < selectedDef.maxLevel && (
            <p className="mt-2 rounded-lg border border-dashed border-[#BFA176] bg-[#EFE3CC]/75 px-2.5 py-1.5 text-[11px] font-semibold text-[#5C442B]">
              {selectedBuilding.level === 1
                ? 'Tier 2 adds a timber side wing, garden hedges & flower boxes.'
                : 'Tier 3 adds stone courtyard trim, glowing lanterns & a brass finial.'}
            </p>
          )}

          <div className="vellum-inset mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 rounded-lg px-3 py-1.5 text-xs font-semibold tabular-nums text-[#2B211B]">
            <span>Dev +{selectedStats.devScore}</span>
            {selectedStats.coinPerMin > 0 && (
              <>
                <span>Rate {selectedStats.coinPerMin}¢/m</span>
                <span>
                  Stored {selectedBuilding.storedCoins}/{selectedStats.storageCap}¢
                </span>
              </>
            )}
          </div>

          {/* Action buttons */}
          {!confirmDemolish ? (
            <div className="mt-3 grid grid-cols-2 gap-2">
              {selectedBuilding.storedCoins >= 1 && (
                <button
                  onClick={() => {
                    const got = onCollectBuilding(selectedBuilding.instanceId);
                    if (got > 0) {
                      addPop(selectedBuilding.gx, selectedBuilding.gy, `+${got}¢`, '#8F6314');
                      audio.coinCollect();
                    }
                  }}
                  className="wax-seal-amber col-span-2 flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl text-xs font-bold"
                >
                  <Coins className="h-4 w-4" />
                  <span className="tabular-nums">Collect {selectedBuilding.storedCoins}¢</span>
                </button>
              )}

              {nextUpgradeCost !== null && (
                <button
                  disabled={state.coins < nextUpgradeCost}
                  onClick={() => {
                    if (onUpgradeBuilding(selectedBuilding.instanceId)) {
                      addPop(selectedBuilding.gx, selectedBuilding.gy, 'Upgraded!', '#216B4A');
                      audio.upgrade();
                    }
                  }}
                  className="wax-seal-emerald col-span-2 flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl text-xs font-bold disabled:opacity-45"
                >
                  <ArrowUpCircle className="h-4 w-4" />
                  <span className="tabular-nums">Upgrade ({nextUpgradeCost}¢)</span>
                </button>
              )}

              <button
                onClick={() => {
                  setMovingBuildingId(selectedBuilding.instanceId);
                  setMoveRotation(selectedBuilding.rotation);
                  setSelectedBuildingId(null);
                  audio.click();
                }}
                className="vellum-btn flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl text-xs font-semibold"
              >
                <Move className="h-3.5 w-3.5" />
                <span>Move</span>
              </button>

              {selectedDef.canRotate && (
                <button
                  onClick={() => {
                    if (onRotateBuilding(selectedBuilding.instanceId)) {
                      audio.click();
                    }
                  }}
                  className="vellum-btn flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl text-xs font-semibold"
                >
                  <RotateCw className="h-3.5 w-3.5" />
                  <span className="tabular-nums">Rotate ({selectedBuilding.rotation}°)</span>
                </button>
              )}

              <button
                onClick={() => setConfirmDemolish(true)}
                className={`flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-[#CFA29A] bg-[#FAF0EB] text-xs font-semibold text-[#8F2A21] transition-colors hover:bg-[#F5E1D9] ${
                  selectedDef.canRotate ? 'col-span-2' : ''
                }`}
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span className="tabular-nums">Demolish (+{refundAmount}¢)</span>
              </button>
            </div>
          ) : (
            <div className="mt-3 rounded-xl border border-dashed border-[#B5645A] bg-[#F7E9E4] p-3">
              <p className="text-xs font-semibold text-[#7A241B]">
                Remove {selectedDef.name} and refund{' '}
                <span className="tabular-nums">{refundAmount}</span> coins (50%)?
              </p>
              <div className="mt-2.5 flex gap-2">
                <button
                  onClick={() => setConfirmDemolish(false)}
                  className="vellum-btn min-h-[38px] flex-1 rounded-lg text-xs font-semibold"
                >
                  Keep
                </button>
                <button
                  onClick={() => {
                    const got = onDemolishBuilding(selectedBuilding.instanceId);
                    addPop(selectedBuilding.gx, selectedBuilding.gy, `+${got}¢`, '#8F2A21');
                    setSelectedBuildingId(null);
                    setConfirmDemolish(false);
                    audio.undo();
                  }}
                  className="wax-seal-btn min-h-[38px] flex-1 rounded-lg text-xs font-bold"
                >
                  Confirm
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Road / Bridge Inspector Vellum Sheet */}
      {selectedRoad && selectedRoadDef && !selectedBuilding && !movingBuildingId && !buildDefId && (
        <div className="vellum-sheet vellum-stitch-frame animate-pop-in pointer-events-auto absolute bottom-20 left-3 right-3 z-30 mx-auto max-w-md rounded-2xl p-4 sm:bottom-22 sm:left-5 sm:right-auto sm:mx-0 sm:w-[320px]">
          <div className="flex items-start justify-between gap-2.5">
            <div className="flex items-center gap-2.5">
              <div className="vellum-inset flex h-11 w-11 shrink-0 items-center justify-center rounded-xl">
                <BuildingIcon
                  defId={selectedRoadDef.id}
                  color={selectedRoadDef.color}
                  roofColor={selectedRoadDef.roofColor}
                  className="h-9 w-9"
                />
              </div>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wide text-[#625144]">
                  Road Tile
                </p>
                <h3 className="font-display text-lg font-bold text-[#2B211B]">
                  {selectedRoadDef.name}
                </h3>
              </div>
            </div>
            <button
              onClick={() => {
                setSelectedRoadCell(null);
                setConfirmRoadDemolish(false);
              }}
              aria-label="Close road inspector"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-[#625144] hover:bg-[#E5D4B7]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-[#625144]">
            {selectedRoadDef.description}
          </p>
          <p className="mt-2 text-xs font-semibold tabular-nums text-[#2B211B]">
            Dev +{selectedRoad.style === 'garden' ? 8 : 5}
          </p>
          {!confirmRoadDemolish ? (
            <button
              onClick={() => setConfirmRoadDemolish(true)}
              className="mt-3 flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-xl border border-[#CFA29A] bg-[#FAF0EB] text-xs font-semibold text-[#8F2A21] transition-colors hover:bg-[#F5E1D9]"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span className="tabular-nums">Remove Road (+{roadRefundAmount}¢)</span>
            </button>
          ) : (
            <div className="mt-3 rounded-xl border border-dashed border-[#B5645A] bg-[#F7E9E4] p-3">
              <p className="text-xs font-semibold text-[#7A241B]">
                Remove this {selectedRoadDef.name.toLowerCase()} for +{roadRefundAmount} coins (50%)?
              </p>
              <div className="mt-2.5 flex gap-2">
                <button
                  onClick={() => setConfirmRoadDemolish(false)}
                  className="vellum-btn min-h-[38px] flex-1 rounded-lg text-xs font-semibold"
                >
                  Keep
                </button>
                <button
                  onClick={() => {
                    const got = onDemolishRoad(selectedRoad.gx, selectedRoad.gy);
                    addPop(selectedRoad.gx, selectedRoad.gy, `+${got}¢`, '#8F2A21');
                    setSelectedRoadCell(null);
                    setConfirmRoadDemolish(false);
                    audio.undo();
                  }}
                  className="wax-seal-btn min-h-[38px] flex-1 rounded-lg text-xs font-bold"
                >
                  Confirm
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Categorized Stitched Vellum Build Drawer */}
      {buildOpen && !buildDefId && !movingBuildingId && (
        <div className="pointer-events-auto animate-pop-in absolute inset-x-0 bottom-[78px] z-30 mx-auto max-w-3xl px-2 sm:bottom-[86px] sm:px-4">
          <div className="vellum-sheet vellum-stitch-frame rounded-2xl p-3.5">
            <span className="brass-rivet absolute left-1.5 top-1.5 hidden sm:block" aria-hidden="true" />
            <span className="brass-rivet absolute right-1.5 top-1.5 hidden sm:block" aria-hidden="true" />
            <div className="flex items-center justify-between gap-2 pb-2.5">
              <div className="vellum-inset no-scrollbar flex items-center gap-1 overflow-x-auto rounded-xl p-1">
                {CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    onClick={() => {
                      setActiveCategory(cat);
                      audio.click();
                    }}
                    className={`min-h-[34px] whitespace-nowrap rounded-lg px-3 text-xs font-bold transition-all ${
                      activeCategory === cat
                        ? 'border border-[#8A6E4F] bg-[#FCF7EC] text-[#2B211B] shadow-sm'
                        : 'text-[#625144] hover:text-[#2B211B]'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
              <button
                onClick={() => setBuildOpen(false)}
                aria-label="Close build menu"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[#625144] hover:bg-[#E5D4B7]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="no-scrollbar flex gap-2.5 overflow-x-auto pb-1">
              {catalogItems.map((item) => {
                const locked =
                  Boolean(item.unlockDistrict) &&
                  !state.unlockedDistricts.includes(item.unlockDistrict!);
                const canAfford = state.coins >= item.cost;
                const reqDist = item.unlockDistrict
                  ? DISTRICTS.find((d) => d.id === item.unlockDistrict)
                  : null;

                return (
                  <button
                    key={item.id}
                    disabled={locked}
                    onClick={() => {
                      if (!canAfford) {
                        onToast(`Need ${item.cost} coins to place ${item.name}.`, 'warn');
                        audio.invalid();
                        return;
                      }
                      setBuildDefId(item.id);
                      setBuildRotation(0);
                      setSelectedBuildingId(null);
                      setSelectedRoadCell(null);
                      setBuildOpen(false);
                      audio.click();
                    }}
                    className={`flex min-w-[152px] shrink-0 flex-col justify-between rounded-xl border p-2.5 text-left transition-all ${
                      locked
                        ? 'cursor-not-allowed border-dashed border-[#B09A7B] bg-[#E8DAC0]/80 opacity-75'
                        : canAfford
                          ? 'border-[#A78A67] bg-[#FCF7EC] shadow-sm hover:-translate-y-0.5 hover:border-[#2C7F9E] active:scale-[0.97]'
                          : 'border-[#C9B697] bg-[#F2E7D3]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="relative flex h-11 w-11 items-center justify-center rounded-lg border border-[#C9B493] bg-[#F3E8D4]">
                        <BuildingIcon
                          defId={item.id}
                          color={item.color}
                          roofColor={item.roofColor}
                          className={`h-10 w-10 ${locked ? 'opacity-40 grayscale' : ''}`}
                        />
                        {locked && (
                          <Lock className="absolute h-4 w-4 text-[#5C442B] drop-shadow" />
                        )}
                      </div>
                      <span className="rounded bg-[#E9DAC0] px-1.5 py-0.5 text-[11px] font-bold tabular-nums text-[#625144]">
                        {item.width}×{item.height}
                      </span>
                    </div>

                    <div className="mt-2">
                      <p className="font-display truncate text-[13px] font-bold leading-snug text-[#2B211B]">
                        {item.name}
                      </p>
                      {locked ? (
                        <p className="mt-0.5 truncate text-[11px] font-semibold text-[#8A5B14]">
                          {reqDist?.name} ({reqDist?.devScoreRequired})
                        </p>
                      ) : (
                        <p className="mt-0.5 text-[11px] font-medium tabular-nums text-[#625144]">
                          +{item.devScore} dev
                          {item.coinPerMin > 0 ? ` · ${item.coinPerMin}¢/m` : ''}
                        </p>
                      )}
                    </div>

                    <div
                      className={`mt-2 flex items-center gap-1 border-t border-dashed border-[#CEB898] pt-1.5 text-xs font-bold tabular-nums ${
                        canAfford ? 'text-[#704A0B]' : 'text-[#8F2A21]'
                      }`}
                    >
                      <Coins className="h-3.5 w-3.5 text-[#D79B2D]" />
                      <span>{item.cost}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Land Expansion Deed Modal */}
      {expandParcel && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#231914]/60 p-4">
          <div className="vellum-sheet vellum-stitch-frame animate-pop-in w-full max-w-sm rounded-2xl p-6 text-center">
            <span className="brass-rivet absolute left-2 top-2" aria-hidden="true" />
            <span className="brass-rivet absolute right-2 top-2" aria-hidden="true" />
            <span className="brass-rivet absolute bottom-2 left-2" aria-hidden="true" />
            <span className="brass-rivet absolute bottom-2 right-2" aria-hidden="true" />
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-[#B88928] bg-[#F5E0A8] text-[#8F6314]">
              <Star className="h-6 w-6 fill-[#E8B239]" />
            </div>
            <p className="mt-3 text-[11px] font-bold uppercase tracking-widest text-[#9A7D5B]">
              Surveyor’s Deed
            </p>
            <h2 className="font-display mt-0.5 text-2xl font-bold text-[#2B211B]">
              {expandParcel.name}
            </h2>
            <p className="mt-1 text-sm text-[#625144]">{expandParcel.districtHint}</p>
            <p className="mt-3 text-sm font-semibold tabular-nums text-[#2B211B]">
              Claims{' '}
              {(expandParcel.x1 - expandParcel.x0 + 1) * (expandParcel.y1 - expandParcel.y0 + 1)}{' '}
              buildable grass tiles.
            </p>
            <div className="vellum-inset mt-4 rounded-lg py-2.5 text-sm font-bold tabular-nums text-[#704A0B]">
              Cost: ★ {expandParcel.starCost} · You have ★ {state.stars}
            </div>
            <div className="mt-5 flex gap-2.5">
              <button
                onClick={() => setExpandParcel(null)}
                className="vellum-btn min-h-[46px] flex-1 rounded-xl text-sm font-semibold"
              >
                Cancel
              </button>
              <button
                disabled={state.stars < expandParcel.starCost}
                onClick={() => {
                  if (onUnlockParcel(expandParcel.id)) {
                    addPop(
                      (expandParcel.x0 + expandParcel.x1) / 2,
                      (expandParcel.y0 + expandParcel.y1) / 2,
                      'Unlocked!',
                      '#216B4A'
                    );
                    audio.districtUnlock();
                    setExpandParcel(null);
                  } else {
                    audio.invalid();
                  }
                }}
                className="wax-seal-emerald flex min-h-[46px] flex-1 items-center justify-center gap-1 rounded-xl text-sm font-bold disabled:opacity-45"
              >
                {state.stars >= expandParcel.starCost ? (
                  <>
                    <Check className="h-4 w-4" />
                    <span>Expand</span>
                  </>
                ) : (
                  <span>Need Stars</span>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* BOTTOM ACTION BAR (Stitched vellum ribbons & terracotta wax seal CTA) */}
      <div className="pb-safe pointer-events-none absolute inset-x-0 bottom-0 z-20 flex items-end justify-between gap-2.5 px-3 py-3 sm:px-5 sm:py-4">
        <div className="pointer-events-auto flex items-center gap-2">
          <button
            onClick={() => {
              setBuildOpen((o) => !o);
              setBuildDefId(null);
              setMovingBuildingId(null);
              setSelectedBuildingId(null);
              setSelectedRoadCell(null);
              audio.click();
            }}
            className={`flex min-h-[50px] items-center gap-2 rounded-xl px-5 text-sm font-bold ${
              buildOpen
                ? 'border border-[#1A5168] border-b-4 bg-[#2C7F9E] text-[#FBF7EE] shadow-lg'
                : 'vellum-btn'
            }`}
          >
            <Hammer className="h-4 w-4" />
            <span>Build</span>
          </button>

          {totalReadyCoins > 0 && (
            <button
              onClick={() => {
                const got = onCollectAll();
                if (got > 0) {
                  audio.coinCollect();
                  addPop(5.5, 5.5, `+${got}¢`, '#8F6314');
                }
              }}
              className="wax-seal-amber flex min-h-[50px] items-center gap-1.5 rounded-xl px-4 text-sm font-bold"
            >
              <Sparkles className="h-4 w-4" />
              <span className="tabular-nums">+{totalReadyCoins}¢</span>
            </button>
          )}
        </div>

        <button
          onClick={onOpenPuzzleMap}
          className="wax-seal-btn pointer-events-auto flex min-h-[50px] items-center gap-2 rounded-xl px-6 text-sm font-bold sm:px-7"
        >
          <Map className="h-4 w-4" />
          <span className="whitespace-nowrap">Play Puzzles</span>
        </button>
      </div>

      {/* Interactive Starting Town Tutorial Coach Card */}
      {showCityTutorial && (
        <CityTutorialCard
          step={state.tutorial.cityStep}
          hasCollectedCoin={state.totalCoinsCollected > 0}
          hasPlacedSomething={state.buildings.length > 3 || state.roads.length > 6}
          onNext={onAdvanceCityTutorial}
          onSkip={onSkipCityTutorial}
          onOpenBuild={() => setBuildOpen(true)}
          onOpenPuzzles={onOpenPuzzleMap}
        />
      )}

      {/* Town Missions Modal */}
      {missionsOpen && (
        <MissionsModal
          state={state}
          onClaimMission={onClaimMission}
          onClose={() => setMissionsOpen(false)}
        />
      )}

      {/* Festivals & Live Events Modal */}
      {festivalsOpen && (
        <FestivalsEventsModal
          state={state}
          nowMs={nowMs}
          onStartFestival={onStartFestival}
          onClaimEventGift={onClaimEventGift}
          onClose={() => setFestivalsOpen(false)}
        />
      )}
    </div>
  );
};
