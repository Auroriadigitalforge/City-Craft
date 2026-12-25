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
  onUnlockParcel: (parcelId: string) => boolean;
  onClaimMission: (missionId: string) => void;
  onStartFestival: (festivalId: FestivalId) => void;
  onClaimEventGift: () => void;
  onAdvanceCityTutorial: () => void;
  onSkipCityTutorial: () => void;
  onReplayTutorial: () => void;
  onOpenPuzzleMap: () => void;
  onOpenSettings: () => void;
  onToggleMute: () => void;
  onCycleWeather: () => void;
  onReturnTitle: () => void;
  onToast: (text: string, tone?: 'info' | 'success' | 'warn') => void;
}

const CATEGORIES: BuildingCategory[] = ['Buildings', 'Luxury', 'Roads', 'Parks', 'Decor'];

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
  onUnlockParcel,
  onClaimMission,
  onStartFestival,
  onClaimEventGift,
  onAdvanceCityTutorial,
  onSkipCityTutorial,
  onReplayTutorial,
  onOpenPuzzleMap,
  onOpenSettings,
  onToggleMute,
  onCycleWeather,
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
  const [movingBuildingId, setMovingBuildingId] = useState<string | null>(null);
  const [moveRotation, setMoveRotation] = useState<Rotation>(0);
  const [confirmDemolish, setConfirmDemolish] = useState(false);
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

  // Set nice initial zoom for desktop vs mobile
  const recenterCamera = useCallback(() => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const zoom = Math.max(0.56, Math.min(1.15, Math.min(w / 780, h / 560)));
    cameraRef.current = { x: 0, y: 12, zoom };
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
        else if (expandParcel) setExpandParcel(null);
        else if (movingBuildingId) {
          setMovingBuildingId(null);
          setHoverInfo(null);
        } else if (buildDefId) {
          setBuildDefId(null);
          setHoverInfo(null);
        } else if (selectedBuildingId) {
          setSelectedBuildingId(null);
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
    expandParcel,
    movingBuildingId,
    onRotateBuilding,
    selectedBuildingId,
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
        setConfirmDemolish(false);
        return;
      }

      // Empty unlocked tile clicked -> clear selection
      setSelectedBuildingId(null);
      setConfirmDemolish(false);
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
        cam.x = Math.max(-420, Math.min(420, dragStartRef.current.camX + dx / cam.zoom));
        cam.y = Math.max(-280, Math.min(280, dragStartRef.current.camY + dy / cam.zoom));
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
    cameraRef.current.zoom = Math.max(0.48, Math.min(1.85, cameraRef.current.zoom + delta));
  };

  // Basic two-finger touch pinch-to-zoom
  const handleTouchMove = (e: React.TouchEvent<HTMLCanvasElement>) => {
    if (e.touches.length === 2) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      const dist = Math.hypot(dx, dy);
      if (pinchDistRef.current !== null) {
        const diff = (dist - pinchDistRef.current) * 0.004;
        cameraRef.current.zoom = Math.max(0.48, Math.min(1.85, cameraRef.current.zoom + diff));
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
  const showCityTutorial =
    !state.tutorial.cityDone &&
    !state.tutorial.skipped &&
    !buildOpen &&
    !buildDefId &&
    !movingBuildingId &&
    !selectedBuildingId &&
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

      {/* TOP HUD (Low-occlusion perimeter clusters, pointer-events: none wrapper, NO backdrop-blur) */}
      <div className="pt-safe pointer-events-none absolute inset-x-0 top-0 z-20 flex items-start justify-between gap-2 px-3 py-2.5 sm:px-5 sm:py-3.5">
        {/* Left: Resources & District progress */}
        <div className="pointer-events-auto flex flex-col gap-1.5">
          <div className="flex items-center gap-3 rounded-2xl border border-[#d6cbb7] bg-[#fbf7ee]/95 px-3.5 py-2 shadow-md sm:gap-4 sm:px-4">
            <div className="flex items-center gap-1.5 text-sm font-bold tabular-nums text-[#8a5d00]">
              <Coins className="h-4 w-4 text-[#e09d12]" />
              <span>{state.coins}</span>
            </div>
            <span className="h-4 w-px bg-[#dcd2be]" aria-hidden="true" />
            <div className="flex items-center gap-1.5 text-sm font-bold tabular-nums text-[#8a5d00]">
              <Star className="h-4 w-4 fill-[#f5b83d] text-[#c78500]" />
              <span>{state.stars}</span>
            </div>
            <span className="h-4 w-px bg-[#dcd2be]" aria-hidden="true" />
            <div
              className="flex items-center gap-1 text-sm font-bold tabular-nums text-[#c93d35]"
              title={regenText ? `Next life in ${regenText}` : 'Lives full'}
            >
              <Heart className="h-4 w-4 fill-[#e85d4a] text-[#e85d4a]" />
              <span>{state.lives.current}</span>
              {regenText && (
                <span className="hidden text-[11px] font-semibold text-[#526071] sm:inline">
                  {regenText}
                </span>
              )}
            </div>
          </div>

          <div className="hidden items-center gap-2 rounded-xl border border-[#d6cbb7]/90 bg-[#fbf7ee]/92 px-3 py-1.5 text-xs shadow-sm sm:flex">
            <span className="font-bold text-[#1f2a36]">{currentDistrict.name}</span>
            <span className="text-[#526071]">·</span>
            <span className="tabular-nums text-[#526071]">
              Score <strong className="text-[#1f2a36]">{devScore}</strong>
              {nextDistrict ? ` / ${nextDistrict.devScoreRequired}` : ' (Max)'}
            </span>
          </div>

          {activeFest && (
            <button
              onClick={() => setFestivalsOpen(true)}
              className="flex items-center gap-1.5 self-start rounded-xl border border-[#e8a832] bg-[#fff8e6]/95 px-3 py-1 text-xs font-bold text-[#8a5d00] shadow-sm"
            >
              <PartyPopper className="h-3.5 w-3.5 text-[#d97706]" />
              <span className="truncate">{activeFest.name}</span>
              <span className="tabular-nums">
                · {Math.floor(activeFestRemaining / 60)}:
                {String(activeFestRemaining % 60).padStart(2, '0')}
              </span>
            </button>
          )}
        </div>

        {/* Right: Missions, Festivals/Events, Weather, Help, Audio & Settings */}
        <div className="pointer-events-auto flex items-center gap-1.5 sm:gap-2">
          <button
            onClick={() => {
              setMissionsOpen(true);
              audio.click();
            }}
            aria-label="Open town missions"
            title="Town Missions"
            className="relative flex h-11 w-11 items-center justify-center rounded-xl border border-[#d6cbb7] bg-[#fbf7ee]/95 text-[#1f2a36] shadow-md transition-transform hover:bg-white active:scale-95"
          >
            <Target className="h-5 w-5 text-[#107150]" />
            {readyMissionCount > 0 && (
              <span className="absolute -right-1 -top-1 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#10b981] px-1 text-[10px] font-bold text-white shadow">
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
            className="relative flex h-11 w-11 items-center justify-center rounded-xl border border-[#d6cbb7] bg-[#fbf7ee]/95 text-[#1f2a36] shadow-md transition-transform hover:bg-white active:scale-95"
          >
            <PartyPopper className="h-5 w-5 text-[#d95f8f]" />
            {hasEventGift && (
              <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-[#e85d4a] text-[9px] font-bold text-white shadow">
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
            className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#d6cbb7] bg-[#fbf7ee]/95 text-[#1f2a36] shadow-md transition-transform hover:bg-white active:scale-95"
          >
            {weather === 'clear' ? (
              <Sun className="h-5 w-5 text-[#d98a00]" />
            ) : weather === 'blossoms' ? (
              <Flower2 className="h-5 w-5 text-[#d95f8f]" />
            ) : (
              <CloudRain className="h-5 w-5 text-[#2a85d8]" />
            )}
          </button>
          <button
            onClick={() => {
              onReplayTutorial();
              audio.click();
            }}
            aria-label="Show town tour"
            title="Town Tour"
            className="hidden h-11 w-11 items-center justify-center rounded-xl border border-[#d6cbb7] bg-[#fbf7ee]/95 text-[#1f2a36] shadow-md transition-transform hover:bg-white active:scale-95 sm:flex"
          >
            <HelpCircle className="h-5 w-5 text-[#526071]" />
          </button>
          <button
            onClick={onToggleMute}
            aria-label={state.settings.muted ? 'Unmute audio' : 'Mute audio'}
            className="hidden h-11 w-11 items-center justify-center rounded-xl border border-[#d6cbb7] bg-[#fbf7ee]/95 text-[#1f2a36] shadow-md transition-transform hover:bg-white active:scale-95 sm:flex"
          >
            {state.settings.muted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
          </button>
          <button
            onClick={onOpenSettings}
            aria-label="Open settings"
            className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#d6cbb7] bg-[#fbf7ee]/95 text-[#1f2a36] shadow-md transition-transform hover:bg-white active:scale-95"
          >
            <Settings className="h-5 w-5" />
          </button>
        </div>
      </div>

      {/* Camera zoom & recenter (right middle, unobtrusive) */}
      <div className="absolute right-3 top-1/2 z-10 flex -translate-y-1/2 flex-col gap-1.5 sm:right-5">
        <button
          onClick={() => {
            cameraRef.current.zoom = Math.min(1.85, cameraRef.current.zoom + 0.16);
          }}
          aria-label="Zoom in"
          className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#d6cbb7] bg-[#fbf7ee]/92 text-[#1f2a36] shadow-sm hover:bg-white"
        >
          <Plus className="h-4 w-4" />
        </button>
        <button
          onClick={() => {
            cameraRef.current.zoom = Math.max(0.48, cameraRef.current.zoom - 0.16);
          }}
          aria-label="Zoom out"
          className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#d6cbb7] bg-[#fbf7ee]/92 text-[#1f2a36] shadow-sm hover:bg-white"
        >
          <Minus className="h-4 w-4" />
        </button>
        <button
          onClick={recenterCamera}
          aria-label="Recenter camera"
          className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#d6cbb7] bg-[#fbf7ee]/92 text-[#1f2a36] shadow-sm hover:bg-white"
        >
          <Compass className="h-4 w-4" />
        </button>
      </div>

      {/* Active Placement / Move Floating Helper Bar */}
      {(buildDefId || movingBuildingId) && (
        <div className="pointer-events-auto absolute inset-x-0 top-20 z-30 flex justify-center px-4 sm:top-22">
          <div className="animate-pop-in flex flex-wrap items-center justify-center gap-2 rounded-2xl border border-[#d6cbb7] bg-[#fbf7ee]/98 px-4 py-2.5 shadow-xl">
            <span className="text-sm font-bold text-[#1f2a36]">
              {movingBuildingId
                ? 'Moving building'
                : `Placing ${BUILDING_MAP[buildDefId!]?.name}`}
            </span>
            {hoverInfo && (
              <span
                className={`text-xs font-semibold ${
                  hoverInfo.valid ? 'text-[#107150]' : 'text-[#c94432]'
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
                  className="flex min-h-[38px] items-center gap-1 rounded-xl border border-[#d6cbb7] bg-white px-3 text-xs font-bold text-[#1f2a36]"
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
                className="flex min-h-[38px] items-center gap-1 rounded-xl bg-[#e8e0cf] px-3 text-xs font-bold text-[#1f2a36]"
              >
                <X className="h-3.5 w-3.5" />
                <span>Cancel</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Building Inspector Card */}
      {selectedBuilding && selectedDef && selectedStats && !movingBuildingId && !buildDefId && (
        <div className="pointer-events-auto absolute bottom-20 left-3 right-3 z-30 mx-auto max-w-md rounded-2xl border border-[#d6cbb7] bg-[#fbf7ee]/98 p-4 shadow-2xl sm:bottom-22 sm:left-5 sm:right-auto sm:mx-0 sm:w-[340px]">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-xs font-semibold text-[#526071] tabular-nums">
                {selectedDef.category} · Tier {selectedBuilding.level}/{selectedDef.maxLevel}
              </p>
              <h3 className="font-display text-lg font-bold text-[#1f2a36]">
                {selectedDef.name}
              </h3>
            </div>
            <button
              onClick={() => {
                setSelectedBuildingId(null);
                setConfirmDemolish(false);
              }}
              aria-label="Close inspector"
              className="flex h-9 w-9 items-center justify-center rounded-xl text-[#526071] hover:bg-[#efe8d8]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <p className="mt-1 text-xs leading-relaxed text-[#526071]">
            {selectedDef.description}
          </p>

          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-semibold tabular-nums text-[#1f2a36]">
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
            <div className="mt-3.5 grid grid-cols-2 gap-2">
              {selectedBuilding.storedCoins >= 1 && (
                <button
                  onClick={() => {
                    const got = onCollectBuilding(selectedBuilding.instanceId);
                    if (got > 0) {
                      addPop(selectedBuilding.gx, selectedBuilding.gy, `+${got}¢`, '#b37200');
                      audio.coinCollect();
                    }
                  }}
                  className="col-span-2 flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-[#f5b83d] text-xs font-bold text-[#2b1f00] hover:brightness-105"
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
                      addPop(selectedBuilding.gx, selectedBuilding.gy, 'Upgraded!', '#107150');
                      audio.upgrade();
                    }
                  }}
                  className="col-span-2 flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-[#10b981] text-xs font-bold text-white transition-opacity hover:brightness-105 disabled:opacity-45"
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
                className="flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-[#d6cbb7] bg-white text-xs font-semibold text-[#1f2a36]"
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
                  className="flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-[#d6cbb7] bg-white text-xs font-semibold text-[#1f2a36] active:scale-[0.97]"
                >
                  <RotateCw className="h-3.5 w-3.5" />
                  <span className="tabular-nums">Rotate ({selectedBuilding.rotation}°)</span>
                </button>
              )}

              <button
                onClick={() => setConfirmDemolish(true)}
                className={`flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-[#f0c7c0] bg-[#fff5f3] text-xs font-semibold text-[#b63a29] ${
                  selectedDef.canRotate ? 'col-span-2' : ''
                }`}
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span className="tabular-nums">Demolish (+{refundAmount}¢)</span>
              </button>
            </div>
          ) : (
            <div className="mt-3.5 rounded-xl border border-[#f0c7c0] bg-[#fff4f2] p-3">
              <p className="text-xs font-semibold text-[#8c2d20]">
                Remove {selectedDef.name} and refund{' '}
                <span className="tabular-nums">{refundAmount}</span> coins (50%)?
              </p>
              <div className="mt-2.5 flex gap-2">
                <button
                  onClick={() => setConfirmDemolish(false)}
                  className="min-h-[38px] flex-1 rounded-lg border border-[#d6cbb7] bg-white text-xs font-semibold text-[#1f2a36]"
                >
                  Keep
                </button>
                <button
                  onClick={() => {
                    const got = onDemolishBuilding(selectedBuilding.instanceId);
                    addPop(selectedBuilding.gx, selectedBuilding.gy, `+${got}¢`, '#b63a29');
                    setSelectedBuildingId(null);
                    setConfirmDemolish(false);
                    audio.undo();
                  }}
                  className="min-h-[38px] flex-1 rounded-lg bg-[#e85d4a] text-xs font-bold text-white"
                >
                  Confirm
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Categorized Build Drawer */}
      {buildOpen && !buildDefId && !movingBuildingId && (
        <div className="pointer-events-auto animate-pop-in absolute inset-x-0 bottom-[76px] z-30 mx-auto max-w-3xl px-2 sm:bottom-[84px] sm:px-4">
          <div className="rounded-3xl border border-[#d6cbb7] bg-[#fbf7ee]/98 p-3.5 shadow-2xl">
            <div className="flex items-center justify-between gap-2 pb-2.5">
              <div className="flex items-center gap-1 overflow-x-auto no-scrollbar rounded-xl bg-[#efe8d8] p-1">
                {CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    onClick={() => {
                      setActiveCategory(cat);
                      audio.click();
                    }}
                    className={`min-h-[36px] whitespace-nowrap rounded-lg px-3 text-xs font-bold transition-colors ${
                      activeCategory === cat
                        ? 'bg-white text-[#1f2a36] shadow-sm'
                        : 'text-[#526071] hover:text-[#1f2a36]'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
              <button
                onClick={() => setBuildOpen(false)}
                aria-label="Close build menu"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-[#526071] hover:bg-[#efe8d8]"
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
                      setBuildOpen(false);
                      audio.click();
                    }}
                    className={`flex min-w-[146px] shrink-0 flex-col justify-between rounded-2xl border p-3 text-left transition-all ${
                      locked
                        ? 'cursor-not-allowed border-[#d6cbb7]/70 bg-[#ece6d8] opacity-70'
                        : canAfford
                          ? 'border-[#d6cbb7] bg-white hover:border-[#2a85d8] active:scale-[0.97]'
                          : 'border-[#e0d7c5] bg-[#f7f2e8]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      {/* Swatch icon thumbnail */}
                      <div
                        className="flex h-9 w-9 items-center justify-center rounded-xl border border-black/10 shadow-inner"
                        style={{
                          background: `linear-gradient(135deg, ${item.roofColor} 0%, ${item.roofColor} 48%, ${item.color} 48%, ${item.color} 100%)`,
                        }}
                      >
                        {locked && <Lock className="h-4 w-4 text-white drop-shadow" />}
                      </div>
                      <span className="text-[11px] font-semibold tabular-nums text-[#526071]">
                        {item.width}×{item.height}
                      </span>
                    </div>

                    <div className="mt-2">
                      <p className="truncate text-xs font-bold text-[#1f2a36]">{item.name}</p>
                      {locked ? (
                        <p className="mt-0.5 truncate text-[10px] font-semibold text-[#8c5a00]">
                          {reqDist?.name} ({reqDist?.devScoreRequired})
                        </p>
                      ) : (
                        <p className="mt-0.5 text-[10px] font-medium tabular-nums text-[#526071]">
                          +{item.devScore} dev
                          {item.coinPerMin > 0 ? ` · ${item.coinPerMin}¢/m` : ''}
                        </p>
                      )}
                    </div>

                    <div
                      className={`mt-2 flex items-center gap-1 text-xs font-bold tabular-nums ${
                        canAfford ? 'text-[#8a5d00]' : 'text-[#b63a29]'
                      }`}
                    >
                      <Coins className="h-3.5 w-3.5 text-[#d9950f]" />
                      <span>{item.cost}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Land Expansion Confirmation Modal */}
      {expandParcel && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#182736]/55 p-4">
          <div className="animate-pop-in w-full max-w-sm rounded-3xl border border-[#d6cbb7] bg-[#fbf7ee] p-6 text-center shadow-2xl">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#fff2cc] text-[#c78500]">
              <Star className="h-6 w-6 fill-[#f5b83d]" />
            </div>
            <h2 className="font-display mt-3 text-2xl font-bold text-[#1f2a36]">
              Unlock {expandParcel.name}
            </h2>
            <p className="mt-1 text-sm text-[#526071]">{expandParcel.districtHint}</p>
            <p className="mt-3 text-sm font-semibold text-[#1f2a36] tabular-nums">
              Adds{' '}
              {(expandParcel.x1 - expandParcel.x0 + 1) * (expandParcel.y1 - expandParcel.y0 + 1)}{' '}
              buildable grass tiles.
            </p>
            <div className="mt-4 rounded-xl bg-[#f2ecdf] py-2.5 text-sm font-bold tabular-nums text-[#8a5d00]">
              Cost: ★ {expandParcel.starCost} · You have ★ {state.stars}
            </div>
            <div className="mt-5 flex gap-2.5">
              <button
                onClick={() => setExpandParcel(null)}
                className="min-h-[46px] flex-1 rounded-2xl border border-[#d6cbb7] bg-white font-semibold text-[#1f2a36]"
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
                      '#107150'
                    );
                    audio.districtUnlock();
                    setExpandParcel(null);
                  } else {
                    audio.invalid();
                  }
                }}
                className="flex min-h-[46px] flex-1 items-center justify-center gap-1 rounded-2xl bg-[#10b981] font-bold text-white disabled:opacity-45"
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

      {/* BOTTOM ACTION BAR (Compact thumb-zone bar, low occlusion) */}
      <div className="pb-safe pointer-events-none absolute inset-x-0 bottom-0 z-20 flex items-end justify-between gap-2.5 px-3 py-3 sm:px-5 sm:py-4">
        <div className="pointer-events-auto flex items-center gap-2">
          <button
            onClick={() => {
              setBuildOpen((o) => !o);
              setBuildDefId(null);
              setMovingBuildingId(null);
              setSelectedBuildingId(null);
              audio.click();
            }}
            className={`flex min-h-[50px] items-center gap-2 rounded-2xl border-b-4 px-5 text-sm font-bold shadow-lg transition-transform active:translate-y-0.5 active:border-b-2 ${
              buildOpen
                ? 'border-[#1d5b91] bg-[#2a85d8] text-white'
                : 'border-[#c5b9a3] bg-[#fbf7ee] text-[#1f2a36]'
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
                  addPop(5.5, 5.5, `+${got}¢`, '#b37200');
                }
              }}
              className="flex min-h-[50px] items-center gap-1.5 rounded-2xl border-b-4 border-[#b87b00] bg-[#f5b83d] px-4 text-sm font-bold text-[#2b1f00] shadow-lg transition-transform active:translate-y-0.5 active:border-b-2"
            >
              <Sparkles className="h-4 w-4" />
              <span className="tabular-nums">+{totalReadyCoins}¢</span>
            </button>
          )}
        </div>

        <button
          onClick={onOpenPuzzleMap}
          className="pointer-events-auto flex min-h-[50px] items-center gap-2 rounded-2xl border-b-4 border-[#b83826] bg-[#e85d4a] px-6 text-sm font-bold text-white shadow-lg transition-transform hover:brightness-105 active:translate-y-0.5 active:border-b-2 sm:px-7"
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
