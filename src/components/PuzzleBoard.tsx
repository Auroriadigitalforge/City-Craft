import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Heart,
  Lightbulb,
  Pause,
  RotateCcw,
  Star,
  Undo2,
  Coins,
  ArrowRight,
  Map,
  Home,
  Sparkles,
  X,
} from 'lucide-react';
import { PIPE_COLORS } from '../game/catalog';
import { audio } from '../game/audio';
import {
  applyHint,
  beginStroke,
  calculateStars,
  clearBoardPaths,
  createInitialBoard,
  endStroke,
  extendStroke,
  getLevelEndpoints,
  getPuzzleStats,
  hasAnyProgress,
  isObstacle,
  isPathConnected,
  undoMove,
} from '../game/puzzleLogic';
import { formatRegenTimer } from './PuzzleMap';
import type { GameState, GridPos, PuzzleBoardState, PuzzleLevelDef } from '../game/types';

interface PuzzleBoardProps {
  level: PuzzleLevelDef;
  state: GameState;
  nowMs: number;
  hasNextLevel: boolean;
  onComplete: (
    levelId: number,
    stars: number,
    moves: number,
    bonusCoins?: number
  ) => {
    earnedCoins: number;
    gainedStars: number;
    isFirstTime: boolean;
  };
  onConsumeHint: () => boolean;
  onConsumeLife: () => boolean;
  onDismissPuzzleTutorial: () => void;
  onExitToMap: () => void;
  onExitToCity: () => void;
  onNextLevel: () => void;
  onOpenSettings: () => void;
  onToast: (text: string, tone?: 'info' | 'success' | 'warn') => void;
}

export const PuzzleBoard: React.FC<PuzzleBoardProps> = ({
  level,
  state,
  nowMs,
  hasNextLevel,
  onComplete,
  onConsumeHint,
  onConsumeLife,
  onDismissPuzzleTutorial,
  onExitToMap,
  onExitToCity,
  onNextLevel,
  onOpenSettings,
  onToast,
}) => {
  const [board, setBoard] = useState<PuzzleBoardState>(() => createInitialBoard(level));
  const [paused, setPaused] = useState(false);
  const [confirmAction, setConfirmAction] = useState<'clear' | 'exitMap' | 'exitCity' | null>(null);
  const [winResult, setWinResult] = useState<{
    stars: number;
    moves: number;
    earnedCoins: number;
    gainedStars: number;
    isFirstTime: boolean;
    bonusCoins: number;
    usedHint: boolean;
  } | null>(null);
  const [invalidFlash, setInvalidFlash] = useState(false);
  const [outOfLivesModal, setOutOfLivesModal] = useState(false);
  const [flowStreak, setFlowStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [bursts, setBursts] = useState<
    Array<{ id: string; x: number; y: number; color: string }>
  >([]);
  const [guideStepIdx, setGuideStepIdx] = useState(0);

  const gridRef = useRef<HTMLDivElement | null>(null);
  const strokeChangedRef = useRef(false);
  const winTriggeredRef = useRef(false);
  const toastedBonusKeysRef = useRef<Set<string>>(new Set());

  // Deterministic 1–2 Bonus Coin Tiles placed along interior cells of the solution
  const bonusTiles = useMemo(() => {
    const candidates: GridPos[] = [];
    for (const path of Object.values(level.solution)) {
      if (path.length >= 4) {
        candidates.push(path[Math.floor(path.length / 2)]);
      }
    }
    const desired = level.size >= 6 ? 2 : 1;
    return candidates.slice(0, desired);
  }, [level]);

  // First path for Level 1 animated ghost guide
  const tutorialGuidePath = useMemo(() => {
    if (level.id !== 1 || state.tutorial.puzzleDone) return null;
    const firstKey = Object.keys(level.solution)[0];
    if (!firstKey) return null;
    const cur = board.paths[firstKey] ?? [];
    if (isPathConnected(level, firstKey, cur)) return null;
    return { colorId: firstKey, path: level.solution[firstKey] };
  }, [board.paths, level, state.tutorial.puzzleDone]);

  useEffect(() => {
    if (!tutorialGuidePath || state.settings.reducedMotion) return;
    const len = tutorialGuidePath.path.length;
    const id = window.setInterval(() => {
      setGuideStepIdx((i) => (i + 1) % (len + 1));
    }, 360);
    return () => window.clearInterval(id);
  }, [tutorialGuidePath, state.settings.reducedMotion]);

  const spawnBurst = useCallback((gx: number, gy: number, color: string) => {
    const id = `${Date.now()}-${Math.random()}`;
    setBursts((prev) => [...prev.slice(-6), { id, x: gx, y: gy, color }]);
    window.setTimeout(() => {
      setBursts((prev) => prev.filter((b) => b.id !== id));
    }, 620);
  }, []);

  // Derive collected bonus tiles directly from current non-hinted paths so Undo/Clear/backtrack stay 100% honest
  const collectedBonusKeys = useMemo(() => {
    const keys: string[] = [];
    for (const bt of bonusTiles) {
      const coveredByPlayer = Object.entries(board.paths).some(([colorId, pts]) => {
        if (board.hintedColors.includes(colorId)) return false;
        return pts.some((p) => p.x === bt.x && p.y === bt.y);
      });
      if (coveredByPlayer) {
        keys.push(`${bt.x},${bt.y}`);
      }
    }
    return keys;
  }, [board.hintedColors, board.paths, bonusTiles]);

  // Reset board when level changes
  useEffect(() => {
    setBoard(createInitialBoard(level));
    setPaused(false);
    setConfirmAction(null);
    setWinResult(null);
    setFlowStreak(0);
    setBestStreak(0);
    setBursts([]);
    setGuideStepIdx(0);
    toastedBonusKeysRef.current = new Set();
    strokeChangedRef.current = false;
    winTriggeredRef.current = false;
  }, [level.id]);

  const stats = useMemo(() => getPuzzleStats(level, board), [level, board]);
  const endpoints = useMemo(() => getLevelEndpoints(level), [level]);
  const usedHint = board.hintedColors.length > 0;

  // Check completion strictly once per win (caps at 2 stars if any hint was used)
  useEffect(() => {
    if (stats.isComplete && !winTriggeredRef.current && !board.activeColor) {
      winTriggeredRef.current = true;
      const earnedStars = calculateStars(level, Math.max(1, board.moves), usedHint);
      const tileBonus = collectedBonusKeys.length * 10;
      const streakBonus = bestStreak >= 2 ? (bestStreak - 1) * 5 : 0;
      const totalBonus = tileBonus + streakBonus;
      const res = onComplete(level.id, earnedStars, board.moves, totalBonus);
      if (level.id === 1 && !state.tutorial.puzzleDone) {
        onDismissPuzzleTutorial();
      }
      audio.puzzleWin();
      setWinResult({
        stars: earnedStars,
        moves: board.moves,
        bonusCoins: totalBonus,
        usedHint,
        ...res,
      });
    }
  }, [
    bestStreak,
    board.activeColor,
    board.moves,
    collectedBonusKeys.length,
    level,
    onComplete,
    onDismissPuzzleTutorial,
    state.tutorial.puzzleDone,
    stats.isComplete,
    usedHint,
  ]);

  const getCellFromClientPoint = useCallback(
    (clientX: number, clientY: number): GridPos | null => {
      const el = gridRef.current;
      if (!el) return null;
      const rect = el.getBoundingClientRect();
      const relX = clientX - rect.left;
      const relY = clientY - rect.top;
      if (relX < 0 || relY < 0 || relX >= rect.width || relY >= rect.height) {
        return null;
      }
      const x = Math.floor((relX / rect.width) * level.size);
      const y = Math.floor((relY / rect.height) * level.size);
      if (x < 0 || y < 0 || x >= level.size || y >= level.size) return null;
      return { x, y };
    },
    [level.size]
  );

  const flashInvalid = useCallback(() => {
    setInvalidFlash(true);
    audio.invalid();
    window.setTimeout(() => setInvalidFlash(false), 200);
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (paused || winResult || confirmAction || outOfLivesModal) return;
    if (state.lives.current <= 0 && !hasAnyProgress(board)) {
      setOutOfLivesModal(true);
      return;
    }
    const cell = getCellFromClientPoint(e.clientX, e.clientY);
    if (!cell) return;
    if (isObstacle(level, cell.x, cell.y)) {
      flashInvalid();
      return;
    }
    e.currentTarget.setPointerCapture(e.pointerId);
    const res = beginStroke(level, board, cell.x, cell.y);
    if (res.blocked) {
      onToast('Hinted path is locked in place.', 'info');
      return;
    }
    if (res.started) {
      strokeChangedRef.current = false;
      setBoard(res.board);
      audio.drawStep(0);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!board.activeColor || paused || winResult) return;
    const cell = getCellFromClientPoint(e.clientX, e.clientY);
    if (!cell) return;
    const res = extendStroke(level, board, cell.x, cell.y);
    if (res.changed) {
      strokeChangedRef.current = true;
      setBoard(res.board);
      // Detect crossing a Bonus Golden Coin Tile (burst & toast once per tile)
      const bKey = `${cell.x},${cell.y}`;
      if (
        !res.trimmed &&
        bonusTiles.some((t) => t.x === cell.x && t.y === cell.y) &&
        !toastedBonusKeysRef.current.has(bKey)
      ) {
        toastedBonusKeysRef.current.add(bKey);
        spawnBurst(cell.x, cell.y, '#F5B83D');
        audio.coinCollect();
        onToast('Bonus coin tile! +10¢ if path stays on win', 'success');
      }
      if (res.connected) {
        const colHex = PIPE_COLORS[board.activeColor]?.hex ?? '#10b981';
        spawnBurst(cell.x, cell.y, colHex);
        setFlowStreak((prev) => {
          const next = prev + 1;
          setBestStreak((b) => Math.max(b, next));
          return next;
        });
        audio.pairConnect();
      } else if (!res.trimmed) {
        const len = res.board.paths[board.activeColor]?.length ?? 0;
        audio.drawStep(len);
      }
    } else if (res.invalid) {
      // Soft feedback only once per bounce
      if (!invalidFlash) {
        setInvalidFlash(true);
        setFlowStreak(0);
        audio.invalid();
        window.setTimeout(() => setInvalidFlash(false), 180);
      }
    }
  };

  const handlePointerUp = () => {
    if (!board.activeColor) return;
    setBoard((prev) => endStroke(prev, strokeChangedRef.current));
    strokeChangedRef.current = false;
  };

  const handleUndo = useCallback(() => {
    const next = undoMove(board);
    if (next) {
      setBoard(next);
      setFlowStreak(0);
      audio.undo();
    }
  }, [board]);

  const handleHint = useCallback(() => {
    if (winResult) return;
    if (state.hints <= 0) {
      onToast('No hints left. Finish a chapter or unlock a district to earn more!', 'warn');
      audio.invalid();
      return;
    }
    const res = applyHint(level, board);
    if (!res) {
      onToast('All paths are already solved!', 'info');
      return;
    }
    const ok = onConsumeHint();
    if (!ok) return;
    setBoard(res.board);
    audio.hint();
    onToast(
      `Revealed ${PIPE_COLORS[res.revealedColor]?.name ?? 'a'} path (max 2★ this puzzle).`,
      'info'
    );
  }, [board, level, onConsumeHint, onToast, state.hints, winResult]);

  const performClear = useCallback(
    (spendLife: boolean) => {
      if (spendLife && hasAnyProgress(board) && !state.levelProgress[level.id]?.completed) {
        const ok = onConsumeLife();
        if (!ok) {
          setConfirmAction(null);
          setOutOfLivesModal(true);
          return;
        }
        onToast('Board cleared (-1 life).', 'info');
      }
      setBoard((prev) => clearBoardPaths(level, prev));
      setConfirmAction(null);
      audio.undo();
    },
    [board, level, onConsumeLife, onToast, state.levelProgress]
  );

  const performExit = useCallback(
    (target: 'map' | 'city') => {
      // Leaving an unfinished board with drawn moves consumes 1 life per confirmed lives rule
      if (
        hasAnyProgress(board) &&
        !winResult &&
        !state.levelProgress[level.id]?.completed &&
        state.lives.current > 0
      ) {
        onConsumeLife();
        onToast('Left unfinished puzzle (-1 life).', 'warn');
      }
      setConfirmAction(null);
      if (target === 'map') onExitToMap();
      else onExitToCity();
    },
    [board, level.id, onConsumeLife, onExitToCity, onExitToMap, onToast, state.levelProgress, state.lives.current, winResult]
  );

  // Keyboard shortcuts (Esc pause, Z undo, H hint)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (winResult) return;
      if (e.key === 'Escape') {
        if (confirmAction) setConfirmAction(null);
        else setPaused((p) => !p);
      } else if ((e.key === 'z' || e.key === 'Z') && !paused) {
        handleUndo();
      } else if ((e.key === 'h' || e.key === 'H') && !paused) {
        handleHint();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [confirmAction, handleHint, handleUndo, paused, winResult]);

  const requestClear = () => {
    if (!hasAnyProgress(board)) return;
    if (state.levelProgress[level.id]?.completed) {
      performClear(false);
    } else {
      setConfirmAction('clear');
    }
  };

  const requestExit = (target: 'map' | 'city') => {
    if (hasAnyProgress(board) && !winResult && !state.levelProgress[level.id]?.completed) {
      setConfirmAction(target === 'map' ? 'exitMap' : 'exitCity');
    } else {
      if (target === 'map') onExitToMap();
      else onExitToCity();
    }
  };

  const cellSizeView = 100 / level.size;
  const regenText = formatRegenTimer(state.lives.nextRegenAt, nowMs);

  // Dynamic pipe thickness scales nicely with grid size
  const pipeWidth = level.size <= 5 ? 7.8 : level.size === 6 ? 6.6 : 5.6;
  const pipeOutlineWidth = pipeWidth + 2.4;

  const isBoardFullButIncomplete =
    stats.connectedPairs === stats.totalPairs && stats.filledCells < stats.playableCells;

  return (
    <div className="drafting-mat flex h-full w-full flex-col text-[#2B211B]">
      {/* Stitched Vellum Top Header */}
      <header className="pt-safe vellum-sheet flex shrink-0 items-center justify-between gap-2 border-x-0 border-t-0 px-3 py-2.5 sm:px-6">
        <button
          onClick={() => requestExit('map')}
          className="vellum-btn flex min-h-[42px] items-center gap-1.5 rounded-xl px-3 text-sm font-semibold"
        >
          <ArrowLeft className="h-4 w-4" />
          <span className="hidden whitespace-nowrap sm:inline">Map</span>
        </button>

        <div className="min-w-0 text-center">
          <p className="truncate text-[11px] font-semibold uppercase tracking-wide text-[#625144] tabular-nums">
            Blueprint {level.id} · {level.chapterTitle}
          </p>
          <h1 className="font-display truncate text-base font-bold leading-tight text-[#2B211B] sm:text-lg">
            {level.title}
          </h1>
        </div>

        <div className="flex items-center gap-2">
          <div
            className="vellum-inset flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-bold tabular-nums text-[#8F2A21] sm:text-sm"
            title={regenText ? `Next life in ${regenText}` : 'Lives full'}
          >
            <Heart className="h-4 w-4 fill-[#BE4235] text-[#872A21]" />
            <span>{state.lives.current}</span>
          </div>
          <button
            onClick={() => setPaused(true)}
            aria-label="Pause puzzle"
            className="vellum-icon-btn flex h-10 w-10 items-center justify-center rounded-xl"
          >
            <Pause className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Main Board Area */}
      <main className="flex min-h-0 flex-1 flex-col items-center justify-center gap-3 px-3 py-3 sm:gap-4 sm:py-5">
        {/* Compact stitched progress ledger */}
        <div className="vellum-sheet flex w-full max-w-[464px] items-center justify-between gap-4 rounded-xl px-3.5 py-2 text-xs font-semibold tabular-nums sm:text-sm">
          <span className="text-[#2B211B]">
            Pairs{' '}
            <strong className={stats.connectedPairs === stats.totalPairs ? 'text-[#216B4A]' : ''}>
              {stats.connectedPairs}/{stats.totalPairs}
            </strong>
          </span>

          <div className="flex flex-1 items-center gap-2">
            <div className="h-2.5 flex-1 overflow-hidden rounded-full border border-[#A58966] bg-[#D8C5A5] shadow-inner">
              <div
                className="h-full rounded-full transition-transform duration-150 ease-out"
                style={{
                  width: '100%',
                  transformOrigin: 'left',
                  transform: `scaleX(${stats.coveragePct / 100})`,
                  backgroundColor:
                    stats.filledCells === stats.playableCells ? '#2C8A62' : '#2C7F9E',
                }}
              />
            </div>
            <span className="min-w-[38px] text-right font-bold text-[#2B211B]">
              {stats.coveragePct}%
            </span>
          </div>

          <span className="text-[#625144]">
            Moves <strong className="text-[#2B211B]">{board.moves}</strong>
          </span>
        </div>

        {/* Live Flow Streak, Bonus Tile & Hint Star Cap readout */}
        {(flowStreak >= 2 || bonusTiles.length > 0 || usedHint) && (
          <div className="flex w-full max-w-[464px] flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs font-bold">
            {bonusTiles.length > 0 && (
              <span className="flex items-center gap-1 tabular-nums text-[#704A0B]">
                <Coins className="h-3.5 w-3.5 text-[#D79B2D]" />
                Bonus {collectedBonusKeys.length}/{bonusTiles.length}
              </span>
            )}
            {flowStreak >= 2 && (
              <span className="animate-pop-in flex items-center gap-1 tabular-nums text-[#216B4A]">
                <Sparkles className="h-3.5 w-3.5 text-[#2C8A62]" />
                Flow ×{flowStreak}
              </span>
            )}
            {usedHint && (
              <span className="flex items-center gap-1 rounded-md border border-dashed border-[#B88928] bg-[#F5E7C4] px-2 py-0.5 text-[#704A0B]">
                <Lightbulb className="h-3.5 w-3.5 text-[#B57C18]" />
                Hint used · 2★ max
              </span>
            )}
          </div>
        )}

        {/* Friendly Level 1 Interactive Tutorial Bar by Mira */}
        {level.id === 1 && !state.tutorial.puzzleDone && (
          <div className="vellum-sheet animate-pop-in flex w-full max-w-[464px] items-center justify-between gap-2 rounded-xl border-dashed border-[#7D6245] px-3.5 py-2 text-xs text-[#2B211B]">
            <span>
              <strong className="font-display text-[#2C7F9E]">Mira:</strong> Drag between matching ceramic pins without crossing. Fill every empty tile!
            </span>
            <button
              onClick={onDismissPuzzleTutorial}
              aria-label="Dismiss puzzle guide"
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[#625144] hover:bg-[#E5D4B7]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* Helpful reminder when all pairs are connected but cells remain empty */}
        {isBoardFullButIncomplete && (
          <p className="text-center text-xs font-bold text-[#8F2A21]">
            Almost there! Stretch paths to fill the remaining {stats.playableCells - stats.filledCells}{' '}
            empty tile{stats.playableCells - stats.filledCells === 1 ? '' : 's'}.
          </p>
        )}

        {/* Walnut & Brass Corner-Bracket Framed Puzzle Board */}
        <div
          ref={gridRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className={`walnut-frame relative aspect-square w-full max-w-[min(464px,calc(100svh-254px))] touch-none select-none overflow-hidden rounded-2xl p-2 ${
            invalidFlash ? 'animate-invalid-shake !border-[#BE4235]' : ''
          }`}
        >
          {/* Decorative Brass Corner Brackets */}
          <span className="brass-corner left-1 top-1 rounded-tl-lg border-l-[2.5px] border-t-[2.5px]" aria-hidden="true" />
          <span className="brass-corner right-1 top-1 rounded-tr-lg border-r-[2.5px] border-t-[2.5px]" aria-hidden="true" />
          <span className="brass-corner bottom-1 left-1 rounded-bl-lg border-b-[2.5px] border-l-[2.5px]" aria-hidden="true" />
          <span className="brass-corner bottom-1 right-1 rounded-br-lg border-b-[2.5px] border-r-[2.5px]" aria-hidden="true" />

          {/* Recessed ivory & sandstone cell grid */}
          <div
            className="grid h-full w-full gap-[3px] rounded-xl bg-[#241913] p-[1px]"
            style={{
              gridTemplateColumns: `repeat(${level.size}, minmax(0, 1fr))`,
              gridTemplateRows: `repeat(${level.size}, minmax(0, 1fr))`,
            }}
          >
            {Array.from({ length: level.size * level.size }).map((_, idx) => {
              const x = idx % level.size;
              const y = Math.floor(idx / level.size);
              const obs = isObstacle(level, x, y);
              const checker = (x + y) % 2 === 0;
              return (
                <div
                  key={`${x},${y}`}
                  className={`relative flex items-center justify-center rounded-md ${
                    obs
                      ? 'border border-[#4C423A] bg-gradient-to-br from-[#877C72] to-[#564D46] shadow-inner'
                      : checker
                        ? 'bg-[#F5ECD9] shadow-[inset_0_1px_0_rgba(255,255,255,0.65),inset_0_-1px_0_rgba(148,120,86,0.22)]'
                        : 'bg-[#E9DCC3] shadow-[inset_0_1px_0_rgba(255,255,255,0.45),inset_0_-1px_0_rgba(138,110,76,0.24)]'
                  }`}
                >
                  {obs && (
                    <svg viewBox="0 0 36 36" className="h-[74%] w-[74%]" aria-label="Boulder obstacle">
                      <polygon
                        points="7,28 4,16 14,7 26,9 32,19 27,29"
                        fill="#786F66"
                        stroke="#2B211B"
                        strokeWidth="2"
                        strokeLinejoin="round"
                      />
                      <polygon points="10,16 16,10 24,11 22,19" fill="#B2A79B" opacity="0.65" />
                      <line x1="15" y1="21" x2="23" y2="25" stroke="#473E36" strokeWidth="1.4" strokeLinecap="round" />
                    </svg>
                  )}
                </div>
              );
            })}
          </div>

          {/* SVG inked ceramic pipe paths + glazed ceramic endpoint pins */}
          <svg
            viewBox="0 0 100 100"
            className="pointer-events-none absolute inset-2 h-[calc(100%-16px)] w-[calc(100%-16px)] overflow-visible"
          >
            {/* Paths */}
            {Object.entries(board.paths).map(([colorId, pts]) => {
              if (pts.length < 2) return null;
              const col = PIPE_COLORS[colorId];
              if (!col) return null;
              const d = pts
                .map(
                  (pt, i) =>
                    `${i === 0 ? 'M' : 'L'} ${(pt.x + 0.5) * cellSizeView} ${(pt.y + 0.5) * cellSizeView}`
                )
                .join(' ');
              const connected = isPathConnected(level, colorId, pts);
              const isHinted = board.hintedColors.includes(colorId);
              return (
                <g key={colorId}>
                  {/* Soft sepia-ink channel drop shadow */}
                  <path
                    d={d}
                    fill="none"
                    stroke="rgba(43, 33, 27, 0.34)"
                    strokeWidth={pipeOutlineWidth + 1.1}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    transform="translate(0, 0.55)"
                  />
                  {/* Dark inked rim */}
                  <path
                    d={d}
                    fill="none"
                    stroke={col.darkHex}
                    strokeWidth={pipeOutlineWidth}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    opacity={0.95}
                  />
                  {/* Main gouache pigment body */}
                  <path
                    d={d}
                    fill="none"
                    stroke={col.hex}
                    strokeWidth={pipeWidth}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  {/* Subtle ceramic specular sheen */}
                  <path
                    d={d}
                    fill="none"
                    stroke="#FFFBF2"
                    strokeWidth={pipeWidth * 0.24}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    opacity={connected || isHinted ? 0.5 : 0.3}
                  />
                  {/* Golden brass-drafting stitch on hinted locked paths */}
                  {isHinted && (
                    <path
                      d={d}
                      fill="none"
                      stroke="#FFE082"
                      strokeWidth={pipeWidth * 0.3}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeDasharray="1.8 2.6"
                      opacity={0.92}
                    />
                  )}
                  {/* Animated fluid shimmer along player-connected pipes */}
                  {connected && !isHinted && (
                    <path
                      d={d}
                      fill="none"
                      stroke="#FFFDF2"
                      strokeWidth={pipeWidth * 0.32}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      opacity={0.78}
                      className="animate-pipe-flow"
                    />
                  )}
                </g>
              );
            })}

            {/* Deterministic shimmering Bonus Coin Tiles */}
            {bonusTiles.map((bt, idx) => {
              const key = `${bt.x},${bt.y}`;
              if (collectedBonusKeys.includes(key)) return null;
              const bx = (bt.x + 0.5) * cellSizeView;
              const by = (bt.y + 0.5) * cellSizeView;
              return (
                <g key={`bonus-${idx}`} className="animate-coin-shimmer">
                  <circle cx={bx} cy={by} r={cellSizeView * 0.21} fill="#F5B83D" opacity={0.32} />
                  <circle
                    cx={bx}
                    cy={by}
                    r={cellSizeView * 0.145}
                    fill="#F5B83D"
                    stroke="#FFF4CC"
                    strokeWidth={0.9}
                  />
                  <text
                    x={bx}
                    y={by + 0.25}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fill="#7A4C00"
                    style={{ fontSize: `${cellSizeView * 0.17}px`, fontWeight: 800 }}
                  >
                    ¢
                  </text>
                </g>
              );
            })}

            {/* Level 1 animated ghost guide showing players how to trace the first pair */}
            {tutorialGuidePath && guideStepIdx < tutorialGuidePath.path.length && (() => {
              const pt = tutorialGuidePath.path[guideStepIdx];
              const tracePts = tutorialGuidePath.path.slice(0, guideStepIdx + 1);
              const td = tracePts
                .map(
                  (p, i) =>
                    `${i === 0 ? 'M' : 'L'} ${(p.x + 0.5) * cellSizeView} ${(p.y + 0.5) * cellSizeView}`
                )
                .join(' ');
              const col = PIPE_COLORS[tutorialGuidePath.colorId]?.hex ?? '#E85D4A';
              return (
                <g opacity={0.58}>
                  {tracePts.length >= 2 && (
                    <path
                      d={td}
                      fill="none"
                      stroke={col}
                      strokeWidth={pipeWidth * 0.5}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeDasharray="1.8 2.4"
                    />
                  )}
                  <circle
                    cx={(pt.x + 0.5) * cellSizeView}
                    cy={(pt.y + 0.5) * cellSizeView}
                    r={cellSizeView * 0.24}
                    fill="#ffffff"
                    stroke={col}
                    strokeWidth={1.1}
                  />
                </g>
              );
            })()}

            {/* Glazed ceramic & brass endpoint pins with unique colorblind-friendly symbols */}
            {endpoints.map((ep, idx) => {
              const col = PIPE_COLORS[ep.colorId];
              if (!col) return null;
              const cx = (ep.x + 0.5) * cellSizeView;
              const cy = (ep.y + 0.5) * cellSizeView;
              const r = cellSizeView * 0.34;
              const active = board.activeColor === ep.colorId;
              const connected = isPathConnected(level, ep.colorId, board.paths[ep.colorId] ?? []);
              const hinted = board.hintedColors.includes(ep.colorId);

              return (
                <g key={`${ep.colorId}-${idx}`}>
                  {/* Subtle pin contact shadow */}
                  <circle cx={cx} cy={cy + 0.65} r={r} fill="rgba(43, 33, 27, 0.3)" />
                  {active && (
                    <circle
                      cx={cx}
                      cy={cy}
                      r={r * 1.26}
                      fill="none"
                      stroke={col.hex}
                      strokeWidth={1.5}
                      className="animate-endpoint-pulse"
                    />
                  )}
                  {(connected || hinted) && (
                    <circle
                      cx={cx}
                      cy={cy}
                      r={r * 1.2}
                      fill={hinted ? '#F0BC4B' : col.hex}
                      opacity={hinted ? 0.36 : 0.28}
                    />
                  )}
                  <circle
                    cx={cx}
                    cy={cy}
                    r={active ? r * 1.09 : r}
                    fill={col.hex}
                    stroke={hinted ? '#FFE082' : connected ? '#D79B2D' : '#2B211B'}
                    strokeWidth={hinted ? 1.7 : connected ? 1.35 : 1.05}
                  />
                  {/* Inner ceramic rim highlight */}
                  <circle
                    cx={cx}
                    cy={cy}
                    r={(active ? r * 1.09 : r) * 0.8}
                    fill="none"
                    stroke="rgba(255, 251, 240, 0.45)"
                    strokeWidth={0.65}
                  />
                  <text
                    x={cx}
                    y={cy + 0.35}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fill="#FFFBF2"
                    style={{
                      fontSize: `${cellSizeView * 0.33}px`,
                      fontWeight: 700,
                    }}
                  >
                    {col.symbol}
                  </text>
                </g>
              );
            })}

            {/* Pair connection & bonus coin ripple/sparkle bursts */}
            {bursts.map((b) => {
              const bx = (b.x + 0.5) * cellSizeView;
              const by = (b.y + 0.5) * cellSizeView;
              return (
                <g key={b.id}>
                  <circle
                    cx={bx}
                    cy={by}
                    r={cellSizeView * 0.32}
                    fill="none"
                    stroke={b.color}
                    strokeWidth={1.8}
                    className="animate-connect-ripple"
                  />
                  {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => {
                    const rad = (deg * Math.PI) / 180;
                    const tx = Math.cos(rad) * 18;
                    const ty = Math.sin(rad) * 18;
                    return (
                      <circle
                        key={deg}
                        cx={bx}
                        cy={by}
                        r={1.3}
                        fill={b.color}
                        className="animate-spark-fly"
                        style={
                          {
                            '--tx': `${tx.toFixed(1)}px`,
                            '--ty': `${ty.toFixed(1)}px`,
                          } as React.CSSProperties
                        }
                      />
                    );
                  })}
                </g>
              );
            })}
          </svg>
        </div>

        {/* Bottom Puzzle Action Bar (Stitched Vellum & Amber Wax Seal) */}
        <div className="pb-safe flex w-full max-w-[464px] items-center justify-between gap-2.5">
          <button
            onClick={handleUndo}
            disabled={board.undoStack.length === 0}
            className="vellum-btn flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl px-3 text-sm font-bold disabled:cursor-not-allowed disabled:opacity-45"
          >
            <Undo2 className="h-4 w-4" />
            <span>Undo</span>
          </button>

          <button
            onClick={requestClear}
            disabled={!hasAnyProgress(board)}
            className="vellum-btn flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl px-3 text-sm font-bold disabled:cursor-not-allowed disabled:opacity-45"
          >
            <RotateCcw className="h-4 w-4" />
            <span>Clear</span>
          </button>

          <button
            onClick={handleHint}
            title="Reveals one solved path. Using a hint caps this run at 2 stars."
            className={`flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl px-3 text-sm font-bold ${
              state.hints > 0
                ? 'wax-seal-amber'
                : 'vellum-inset cursor-not-allowed text-[#786552]'
            }`}
          >
            <Lightbulb className="h-4 w-4" />
            <span className="tabular-nums">Hint ({state.hints})</span>
          </button>
        </div>
      </main>

      {/* Pause Modal */}
      {paused && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#231914]/60 p-4">
          <div className="vellum-sheet vellum-stitch-frame animate-pop-in w-full max-w-xs rounded-2xl p-6 text-center">
            <span className="brass-rivet absolute left-2 top-2" aria-hidden="true" />
            <span className="brass-rivet absolute right-2 top-2" aria-hidden="true" />
            <h2 className="font-display text-2xl font-bold text-[#2B211B]">Paused</h2>
            <p className="mt-1 text-xs font-medium text-[#625144] tabular-nums">
              Blueprint {level.id} · {level.title}
            </p>
            <div className="mt-5 flex flex-col gap-2.5">
              <button
                onClick={() => setPaused(false)}
                className="wax-seal-btn min-h-[48px] w-full rounded-xl font-bold"
              >
                Resume
              </button>
              <button
                onClick={() => {
                  setPaused(false);
                  requestClear();
                }}
                className="vellum-btn min-h-[46px] w-full rounded-xl text-sm font-semibold"
              >
                Restart Board
              </button>
              <button
                onClick={() => {
                  setPaused(false);
                  onOpenSettings();
                }}
                className="vellum-btn min-h-[46px] w-full rounded-xl text-sm font-semibold"
              >
                Settings
              </button>
              <button
                onClick={() => {
                  setPaused(false);
                  requestExit('map');
                }}
                className="min-h-[42px] w-full rounded-xl text-sm font-semibold text-[#625144] hover:bg-[#E5D4B7]"
              >
                Exit to Puzzle Map
              </button>
              <button
                onClick={() => {
                  setPaused(false);
                  requestExit('city');
                }}
                className="min-h-[42px] w-full rounded-xl text-sm font-semibold text-[#625144] hover:bg-[#E5D4B7]"
              >
                Exit to Town
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation dialog protecting lives */}
      {confirmAction && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#231914]/65 p-4">
          <div className="vellum-sheet vellum-stitch-frame animate-pop-in w-full max-w-sm rounded-2xl p-6 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-[#CFA29A] bg-[#F7E9E4] text-[#8F2A21]">
              <Heart className="h-6 w-6 fill-[#BE4235]" />
            </div>
            <h2 className="font-display mt-3 text-xl font-bold text-[#2B211B]">
              {confirmAction === 'clear' ? 'Clear & Restart?' : 'Leave Blueprint?'}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#625144]">
              {confirmAction === 'clear'
                ? 'Restarting an unfinished attempt uses 1 life. You can use Undo anytime for free instead.'
                : 'Leaving an unfinished puzzle uses 1 life. Your next life regenerates every 15 minutes.'}
            </p>
            <div className="mt-5 flex gap-2.5">
              <button
                onClick={() => setConfirmAction(null)}
                className="vellum-btn min-h-[46px] flex-1 rounded-xl text-sm font-semibold"
              >
                Keep Playing
              </button>
              <button
                onClick={() => {
                  if (confirmAction === 'clear') performClear(true);
                  else performExit(confirmAction === 'exitMap' ? 'map' : 'city');
                }}
                className="wax-seal-btn min-h-[46px] flex-1 rounded-xl text-sm font-bold"
              >
                {confirmAction === 'clear' ? 'Clear (-1)' : 'Leave (-1)'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Out of Lives supportive modal */}
      {outOfLivesModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#231914]/65 p-4">
          <div className="vellum-sheet vellum-stitch-frame animate-pop-in w-full max-w-sm rounded-2xl p-6 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-xl border border-[#CFA29A] bg-[#F7E9E4]">
              <Heart className="h-7 w-7 text-[#BE4235]" />
            </div>
            <h2 className="font-display mt-3 text-2xl font-bold text-[#2B211B]">
              Out of Lives
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#625144]">
              Take a cozy stroll in Harborleaf while your lives recharge. Your next life arrives in{' '}
              <strong className="tabular-nums text-[#2B211B]">{regenText || '15:00'}</strong>.
            </p>
            <button
              onClick={onExitToCity}
              className="wax-seal-btn mt-5 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl font-bold"
            >
              <Home className="h-4 w-4" />
              <span>Visit Town</span>
            </button>
          </div>
        </div>
      )}

      {/* Victory Celebration Tally Slip */}
      {winResult && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#231914]/62 p-4">
          <div className="vellum-sheet vellum-stitch-frame animate-pop-in w-full max-w-sm rounded-2xl p-6 text-center">
            <span className="brass-rivet absolute left-2 top-2" aria-hidden="true" />
            <span className="brass-rivet absolute right-2 top-2" aria-hidden="true" />
            <span className="brass-rivet absolute bottom-2 left-2" aria-hidden="true" />
            <span className="brass-rivet absolute bottom-2 right-2" aria-hidden="true" />
            <p className="text-[11px] font-bold uppercase tracking-widest text-[#216B4A]">
              Blueprint Sealed &amp; Complete
            </p>
            <h2 className="font-display mt-1 text-2xl font-bold text-[#2B211B]">
              {level.title}
            </h2>

            {/* Staggered wax-stamped gold stars reveal */}
            <div className="my-5 flex items-center justify-center gap-3">
              {[1, 2, 3].map((s, idx) => (
                <div
                  key={s}
                  className={s <= winResult.stars ? 'animate-star-pop' : ''}
                  style={{ animationDelay: `${idx * 110}ms` }}
                >
                  <Star
                    className={`h-12 w-12 ${
                      s <= winResult.stars
                        ? 'fill-[#F0BC4B] text-[#8F6314] drop-shadow-[0_3px_8px_rgba(215,155,45,0.45)]'
                        : 'fill-[#DFCEB2] text-[#BBA27C]'
                    }`}
                  />
                </div>
              ))}
            </div>

            {/* Stitched vellum tally breakdown */}
            <div className="vellum-inset rounded-xl p-3.5 text-sm">
              <div className="flex items-center justify-between py-1">
                <span className="text-[#625144]">
                  {winResult.isFirstTime ? 'First-Time Coins' : 'Replay Bonus'}
                </span>
                <span className="flex items-center gap-1 font-bold tabular-nums text-[#704A0B]">
                  <Coins className="h-4 w-4 text-[#D79B2D]" />+{winResult.earnedCoins}
                </span>
              </div>
              {winResult.bonusCoins > 0 && (
                <div className="flex items-center justify-between border-t border-dashed border-[#BFA176] py-1">
                  <span className="text-[#625144]">Streak &amp; Coin Tiles</span>
                  <span className="flex items-center gap-1 font-bold tabular-nums text-[#216B4A]">
                    <Sparkles className="h-3.5 w-3.5 text-[#2C8A62]" />+{winResult.bonusCoins}
                  </span>
                </div>
              )}
              <div className="flex items-center justify-between border-t border-dashed border-[#BFA176] py-1">
                <span className="text-[#625144]">New Stars</span>
                <span className="flex items-center gap-1 font-bold tabular-nums text-[#704A0B]">
                  <Star className="h-4 w-4 fill-[#F0BC4B] text-[#8F6314]" />
                  +{winResult.gainedStars}
                </span>
              </div>
              <div className="flex items-center justify-between border-t border-dashed border-[#BFA176] py-1 text-xs">
                <span className="text-[#625144]">
                  {winResult.usedHint
                    ? 'Moves Used (Hint cap: 2★ max)'
                    : `Moves Used (3★ target ≤ ${level.threeStarMaxMoves})`}
                </span>
                <span className="font-bold tabular-nums text-[#2B211B]">{winResult.moves}</span>
              </div>
              {winResult.usedHint && (
                <p className="mt-1 border-t border-dashed border-[#BFA176] pt-1.5 text-left text-[11px] font-semibold text-[#704A0B]">
                  Replay without hints to earn the 3rd star.
                </p>
              )}
            </div>

            <div className="mt-5 flex flex-col gap-2.5">
              {hasNextLevel && (
                <button
                  onClick={onNextLevel}
                  className="wax-seal-btn flex min-h-[50px] w-full items-center justify-center gap-2 rounded-xl font-bold"
                >
                  <span>Next Blueprint</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              )}
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  onClick={onExitToCity}
                  className="vellum-btn flex min-h-[46px] items-center justify-center gap-1.5 rounded-xl text-sm font-semibold"
                >
                  <Home className="h-4 w-4" />
                  <span>Town</span>
                </button>
                <button
                  onClick={onExitToMap}
                  className="vellum-btn flex min-h-[46px] items-center justify-center gap-1.5 rounded-xl text-sm font-semibold"
                >
                  <Map className="h-4 w-4" />
                  <span>Map</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
