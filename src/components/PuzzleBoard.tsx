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
  } | null>(null);
  const [invalidFlash, setInvalidFlash] = useState(false);
  const [outOfLivesModal, setOutOfLivesModal] = useState(false);
  const [flowStreak, setFlowStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [bursts, setBursts] = useState<
    Array<{ id: string; x: number; y: number; color: string }>
  >([]);
  const [collectedBonusKeys, setCollectedBonusKeys] = useState<string[]>([]);
  const [guideStepIdx, setGuideStepIdx] = useState(0);

  const gridRef = useRef<HTMLDivElement | null>(null);
  const strokeChangedRef = useRef(false);
  const winTriggeredRef = useRef(false);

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

  // Reset board when level changes
  useEffect(() => {
    setBoard(createInitialBoard(level));
    setPaused(false);
    setConfirmAction(null);
    setWinResult(null);
    setFlowStreak(0);
    setBestStreak(0);
    setBursts([]);
    setCollectedBonusKeys([]);
    setGuideStepIdx(0);
    strokeChangedRef.current = false;
    winTriggeredRef.current = false;
  }, [level.id]);

  const stats = useMemo(() => getPuzzleStats(level, board), [level, board]);
  const endpoints = useMemo(() => getLevelEndpoints(level), [level]);

  // Check completion strictly once per win (includes Bonus Tile & Flow Streak rewards!)
  useEffect(() => {
    if (stats.isComplete && !winTriggeredRef.current && !board.activeColor) {
      winTriggeredRef.current = true;
      const earnedStars = calculateStars(level, Math.max(1, board.moves));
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
      // Detect crossing a Bonus Golden Coin Tile
      const bKey = `${cell.x},${cell.y}`;
      if (
        bonusTiles.some((t) => t.x === cell.x && t.y === cell.y) &&
        !collectedBonusKeys.includes(bKey)
      ) {
        setCollectedBonusKeys((prev) => [...prev, bKey]);
        spawnBurst(cell.x, cell.y, '#F5B83D');
        audio.coinCollect();
        onToast('Bonus coin tile! +10¢ on win', 'success');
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
    onToast(`Revealed ${PIPE_COLORS[res.revealedColor]?.name ?? 'a'} path.`, 'success');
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
    <div className="flex h-full w-full flex-col bg-gradient-to-b from-[#d8edf9] via-[#e7f2eb] to-[#f2ece0] text-[#1f2a36]">
      {/* Top HUD */}
      <header className="pt-safe flex shrink-0 items-center justify-between gap-2 border-b border-[#d6cbb7] bg-[#fbf7ee]/95 px-3 py-2.5 shadow-sm sm:px-6">
        <button
          onClick={() => requestExit('map')}
          className="flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#d6cbb7] bg-white px-3 text-sm font-semibold text-[#1f2a36] transition-colors hover:bg-[#f4efe2] active:scale-[0.98]"
        >
          <ArrowLeft className="h-4 w-4" />
          <span className="hidden whitespace-nowrap sm:inline">Map</span>
        </button>

        <div className="min-w-0 text-center">
          <p className="truncate text-[11px] font-semibold text-[#526071] tabular-nums">
            Level {level.id} · {level.chapterTitle}
          </p>
          <h1 className="font-display truncate text-base font-bold leading-tight sm:text-lg">
            {level.title}
          </h1>
        </div>

        <div className="flex items-center gap-2">
          <div className="hidden items-center gap-1 text-sm font-bold tabular-nums text-[#c93d35] sm:flex">
            <Heart className="h-4 w-4 fill-[#e85d4a] text-[#e85d4a]" />
            <span>{state.lives.current}</span>
          </div>
          <button
            onClick={() => setPaused(true)}
            aria-label="Pause puzzle"
            className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#d6cbb7] bg-white text-[#1f2a36] transition-colors hover:bg-[#f4efe2]"
          >
            <Pause className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Main Board Area */}
      <main className="flex min-h-0 flex-1 flex-col items-center justify-center gap-3 px-3 py-3 sm:gap-4 sm:py-5">
        {/* Compact progress strip */}
        <div className="flex w-full max-w-[460px] items-center justify-between gap-4 px-1 text-xs font-semibold tabular-nums sm:text-sm">
          <span className="text-[#1f2a36]">
            Pairs{' '}
            <strong className={stats.connectedPairs === stats.totalPairs ? 'text-[#107150]' : ''}>
              {stats.connectedPairs}/{stats.totalPairs}
            </strong>
          </span>

          <div className="flex flex-1 items-center gap-2">
            <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-[#dcd3c1]">
              <div
                className="h-full rounded-full transition-transform duration-150 ease-out"
                style={{
                  width: '100%',
                  transformOrigin: 'left',
                  transform: `scaleX(${stats.coveragePct / 100})`,
                  backgroundColor:
                    stats.filledCells === stats.playableCells ? '#10b981' : '#2a85d8',
                }}
              />
            </div>
            <span className="min-w-[38px] text-right font-bold text-[#1f2a36]">
              {stats.coveragePct}%
            </span>
          </div>

          <span className="text-[#526071]">
            Moves <strong className="text-[#1f2a36]">{board.moves}</strong>
          </span>
        </div>

        {/* Live Flow Streak & Bonus Tile readout */}
        {(flowStreak >= 2 || bonusTiles.length > 0) && (
          <div className="flex w-full max-w-[460px] items-center justify-center gap-4 text-xs font-bold">
            {bonusTiles.length > 0 && (
              <span className="flex items-center gap-1 tabular-nums text-[#8a5d00]">
                <Coins className="h-3.5 w-3.5 text-[#d9950f]" />
                Bonus {collectedBonusKeys.length}/{bonusTiles.length}
              </span>
            )}
            {flowStreak >= 2 && (
              <span className="animate-pop-in flex items-center gap-1 tabular-nums text-[#107150]">
                <Sparkles className="h-3.5 w-3.5 text-[#10b981]" />
                Flow ×{flowStreak}
              </span>
            )}
          </div>
        )}

        {/* Friendly Level 1 Interactive Tutorial Bar by Mira */}
        {level.id === 1 && !state.tutorial.puzzleDone && (
          <div className="animate-pop-in flex w-full max-w-[460px] items-center justify-between gap-2 rounded-2xl border border-[#bcd6ec] bg-[#eef6fc] px-3.5 py-2 text-xs text-[#1f3b56]">
            <span>
              <strong>Mira:</strong> Drag between matching symbols without crossing. Fill every empty tile!
            </span>
            <button
              onClick={onDismissPuzzleTutorial}
              aria-label="Dismiss puzzle guide"
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg hover:bg-[#d8e9f8]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* Helpful reminder when all pairs are connected but cells remain empty */}
        {isBoardFullButIncomplete && (
          <p className="text-center text-xs font-semibold text-[#c94432]">
            Almost there! Stretch paths to fill the remaining {stats.playableCells - stats.filledCells}{' '}
            empty tile{stats.playableCells - stats.filledCells === 1 ? '' : 's'}.
          </p>
        )}

        {/* Responsive Square Puzzle Board */}
        <div
          ref={gridRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className={`relative aspect-square w-full max-w-[min(460px,calc(100svh-250px))] touch-none select-none overflow-hidden rounded-2xl border-[3px] bg-[#2a3746] p-1.5 shadow-[0_14px_34px_rgba(31,42,54,0.22)] ${
            invalidFlash ? 'animate-invalid-shake border-[#e85d4a]' : 'border-[#8a7a64]'
          }`}
        >
          {/* Underlying cell grid */}
          <div
            className="grid h-full w-full gap-[3px] rounded-xl"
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
                  className={`relative flex items-center justify-center rounded-lg ${
                    obs
                      ? 'border border-[#5a6673] bg-gradient-to-br from-[#8c96a0] to-[#5d6873] shadow-inner'
                      : checker
                        ? 'bg-[#f4eee2]'
                        : 'bg-[#ebe3d4]'
                  }`}
                >
                  {obs && (
                    <svg viewBox="0 0 36 36" className="h-[72%] w-[72%]" aria-label="Boulder obstacle">
                      <polygon
                        points="7,28 4,16 14,7 26,9 32,19 27,29"
                        fill="#737e89"
                        stroke="#4b5561"
                        strokeWidth="2"
                        strokeLinejoin="round"
                      />
                      <polygon points="10,16 16,10 24,11 22,19" fill="#9ea8b3" opacity="0.65" />
                    </svg>
                  )}
                </div>
              );
            })}
          </div>

          {/* SVG continuous rounded pipe paths + colorblind-friendly endpoint symbols */}
          <svg
            viewBox="0 0 100 100"
            className="pointer-events-none absolute inset-1.5 h-[calc(100%-12px)] w-[calc(100%-12px)] overflow-visible"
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
                  <path
                    d={d}
                    fill="none"
                    stroke={col.darkHex}
                    strokeWidth={pipeOutlineWidth}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    opacity={0.92}
                  />
                  <path
                    d={d}
                    fill="none"
                    stroke={col.hex}
                    strokeWidth={pipeWidth}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  {/* Subtle inner specular shine */}
                  <path
                    d={d}
                    fill="none"
                    stroke="#ffffff"
                    strokeWidth={pipeWidth * 0.24}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    opacity={connected || isHinted ? 0.48 : 0.28}
                  />
                  {/* Animated flowing luminous energy pulses along connected pipes */}
                  {(connected || isHinted) && (
                    <path
                      d={d}
                      fill="none"
                      stroke="#fffdf2"
                      strokeWidth={pipeWidth * 0.34}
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

            {/* Endpoints with unique symbols for colorblind clarity */}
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
                  {active && (
                    <circle
                      cx={cx}
                      cy={cy}
                      r={r * 1.24}
                      fill="none"
                      stroke={col.hex}
                      strokeWidth={1.4}
                      className="animate-endpoint-pulse"
                    />
                  )}
                  {(connected || hinted) && (
                    <circle
                      cx={cx}
                      cy={cy}
                      r={r * 1.18}
                      fill={col.hex}
                      opacity={0.28}
                    />
                  )}
                  <circle
                    cx={cx}
                    cy={cy}
                    r={active ? r * 1.08 : r}
                    fill={col.hex}
                    stroke={hinted ? '#ffd86e' : '#fbf7ee'}
                    strokeWidth={hinted ? 1.5 : 1.1}
                  />
                  <text
                    x={cx}
                    y={cy + 0.35}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fill="#ffffff"
                    style={{
                      fontSize: `${cellSizeView * 0.34}px`,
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

        {/* Bottom Puzzle Action Bar (Thumb-friendly >=48px controls) */}
        <div className="pb-safe flex w-full max-w-[460px] items-center justify-between gap-2.5">
          <button
            onClick={handleUndo}
            disabled={board.undoStack.length === 0}
            className="flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-2xl border border-[#d6cbb7] bg-[#fbf7ee] px-3 text-sm font-bold text-[#1f2a36] shadow-sm transition-all hover:bg-white active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-45"
          >
            <Undo2 className="h-4 w-4" />
            <span>Undo</span>
          </button>

          <button
            onClick={requestClear}
            disabled={!hasAnyProgress(board)}
            className="flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-2xl border border-[#d6cbb7] bg-[#fbf7ee] px-3 text-sm font-bold text-[#1f2a36] shadow-sm transition-all hover:bg-white active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-45"
          >
            <RotateCcw className="h-4 w-4" />
            <span>Clear</span>
          </button>

          <button
            onClick={handleHint}
            className={`flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-2xl border-b-2 px-3 text-sm font-bold shadow-sm transition-all active:scale-[0.97] ${
              state.hints > 0
                ? 'border-[#b87b00] bg-[#f5b83d] text-[#2b1f00] hover:brightness-105'
                : 'border-[#c5bba8] bg-[#e5ddd0] text-[#6d6558]'
            }`}
          >
            <Lightbulb className="h-4 w-4" />
            <span className="tabular-nums">Hint ({state.hints})</span>
          </button>
        </div>
      </main>

      {/* Pause Modal */}
      {paused && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#182736]/55 p-4">
          <div className="animate-pop-in w-full max-w-xs rounded-3xl border border-[#d6cbb7] bg-[#fbf7ee] p-6 text-center shadow-2xl">
            <h2 className="font-display text-2xl font-bold text-[#1f2a36]">Paused</h2>
            <p className="mt-1 text-xs font-medium text-[#526071] tabular-nums">
              Level {level.id} · {level.title}
            </p>
            <div className="mt-5 flex flex-col gap-2.5">
              <button
                onClick={() => setPaused(false)}
                className="min-h-[48px] w-full rounded-2xl border-b-4 border-[#b83826] bg-[#e85d4a] font-bold text-white"
              >
                Resume
              </button>
              <button
                onClick={() => {
                  setPaused(false);
                  requestClear();
                }}
                className="min-h-[46px] w-full rounded-2xl border border-[#d6cbb7] bg-white font-semibold text-[#1f2a36]"
              >
                Restart Board
              </button>
              <button
                onClick={() => {
                  setPaused(false);
                  onOpenSettings();
                }}
                className="min-h-[46px] w-full rounded-2xl border border-[#d6cbb7] bg-white font-semibold text-[#1f2a36]"
              >
                Settings
              </button>
              <button
                onClick={() => {
                  setPaused(false);
                  requestExit('map');
                }}
                className="min-h-[44px] w-full rounded-2xl text-sm font-semibold text-[#526071] hover:bg-[#efe8d8]"
              >
                Exit to Puzzle Map
              </button>
              <button
                onClick={() => {
                  setPaused(false);
                  requestExit('city');
                }}
                className="min-h-[44px] w-full rounded-2xl text-sm font-semibold text-[#526071] hover:bg-[#efe8d8]"
              >
                Exit to Town
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation dialog protecting lives */}
      {confirmAction && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#182736]/60 p-4">
          <div className="animate-pop-in w-full max-w-sm rounded-3xl border border-[#d6cbb7] bg-[#fbf7ee] p-6 text-center shadow-2xl">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#fde7e3] text-[#c93d35]">
              <Heart className="h-6 w-6 fill-[#e85d4a]" />
            </div>
            <h2 className="font-display mt-3 text-xl font-bold text-[#1f2a36]">
              {confirmAction === 'clear' ? 'Clear & Restart?' : 'Leave Puzzle?'}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#526071]">
              {confirmAction === 'clear'
                ? 'Restarting an unfinished attempt uses 1 life. You can use Undo anytime for free instead.'
                : 'Leaving an unfinished puzzle uses 1 life. Your next life regenerates every 15 minutes.'}
            </p>
            <div className="mt-5 flex gap-2.5">
              <button
                onClick={() => setConfirmAction(null)}
                className="min-h-[46px] flex-1 rounded-2xl border border-[#d6cbb7] bg-white font-semibold text-[#1f2a36]"
              >
                Keep Playing
              </button>
              <button
                onClick={() => {
                  if (confirmAction === 'clear') performClear(true);
                  else performExit(confirmAction === 'exitMap' ? 'map' : 'city');
                }}
                className="min-h-[46px] flex-1 rounded-2xl bg-[#e85d4a] font-bold text-white"
              >
                {confirmAction === 'clear' ? 'Clear (-1)' : 'Leave (-1)'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Out of Lives supportive modal */}
      {outOfLivesModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#182736]/60 p-4">
          <div className="animate-pop-in w-full max-w-sm rounded-3xl border border-[#d6cbb7] bg-[#fbf7ee] p-6 text-center shadow-2xl">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#fde7e3]">
              <Heart className="h-7 w-7 text-[#e85d4a]" />
            </div>
            <h2 className="font-display mt-3 text-2xl font-bold text-[#1f2a36]">
              Out of Lives
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#526071]">
              Take a cozy stroll in your town while your lives recharge. Your next life arrives in{' '}
              <strong className="tabular-nums text-[#1f2a36]">{regenText || '15:00'}</strong>.
            </p>
            <button
              onClick={onExitToCity}
              className="mt-5 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl border-b-4 border-[#b83826] bg-[#e85d4a] font-bold text-white"
            >
              <Home className="h-4 w-4" />
              <span>Visit Town</span>
            </button>
          </div>
        </div>
      )}

      {/* Victory Celebration Modal */}
      {winResult && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#182736]/55 p-4">
          <div className="animate-pop-in w-full max-w-sm rounded-3xl border-2 border-[#e5d4a8] bg-[#fbf7ee] p-6 text-center shadow-2xl">
            <p className="text-xs font-bold text-[#107150]">Blueprint Complete</p>
            <h2 className="font-display mt-1 text-2xl font-bold text-[#1f2a36]">
              {level.title}
            </h2>

            {/* Stars reveal */}
            <div className="my-5 flex items-center justify-center gap-3">
              {[1, 2, 3].map((s, idx) => (
                <div
                  key={s}
                  className={s <= winResult.stars ? 'animate-star-pop' : ''}
                  style={{ animationDelay: `${idx * 100}ms` }}
                >
                  <Star
                    className={`h-12 w-12 ${
                      s <= winResult.stars
                        ? 'fill-[#f5b83d] text-[#c78500] drop-shadow-[0_3px_8px_rgba(245,184,61,0.45)]'
                        : 'fill-[#e5dccb] text-[#cfc3ad]'
                    }`}
                  />
                </div>
              ))}
            </div>

            {/* Deterministic rewards breakdown */}
            <div className="rounded-2xl border border-[#e5dccb] bg-[#f4eee2] p-3.5 text-sm">
              <div className="flex items-center justify-between py-1">
                <span className="text-[#526071]">
                  {winResult.isFirstTime ? 'First-Time Coins' : 'Replay Bonus'}
                </span>
                <span className="flex items-center gap-1 font-bold tabular-nums text-[#8a5d00]">
                  <Coins className="h-4 w-4 text-[#d9950f]" />+{winResult.earnedCoins}
                </span>
              </div>
              {winResult.bonusCoins > 0 && (
                <div className="flex items-center justify-between border-t border-[#e0d7c5] py-1">
                  <span className="text-[#526071]">Streak & Coin Tiles</span>
                  <span className="flex items-center gap-1 font-bold tabular-nums text-[#107150]">
                    <Sparkles className="h-3.5 w-3.5 text-[#10b981]" />+{winResult.bonusCoins}
                  </span>
                </div>
              )}
              <div className="flex items-center justify-between border-t border-[#e0d7c5] py-1">
                <span className="text-[#526071]">New Stars</span>
                <span className="flex items-center gap-1 font-bold tabular-nums text-[#8a5d00]">
                  <Star className="h-4 w-4 fill-[#f5b83d] text-[#c78500]" />
                  +{winResult.gainedStars}
                </span>
              </div>
              <div className="flex items-center justify-between border-t border-[#e0d7c5] py-1 text-xs">
                <span className="text-[#526071]">Moves Used (3★ target ≤ {level.threeStarMaxMoves})</span>
                <span className="font-bold tabular-nums text-[#1f2a36]">{winResult.moves}</span>
              </div>
            </div>

            <div className="mt-5 flex flex-col gap-2.5">
              {hasNextLevel && (
                <button
                  onClick={onNextLevel}
                  className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl border-b-4 border-[#b83826] bg-[#e85d4a] font-bold text-white shadow-sm hover:brightness-105"
                >
                  <span>Next Level</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              )}
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  onClick={onExitToCity}
                  className="flex min-h-[46px] items-center justify-center gap-1.5 rounded-2xl border border-[#d6cbb7] bg-white text-sm font-semibold text-[#1f2a36] hover:bg-[#f4efe2]"
                >
                  <Home className="h-4 w-4" />
                  <span>Town</span>
                </button>
                <button
                  onClick={onExitToMap}
                  className="flex min-h-[46px] items-center justify-center gap-1.5 rounded-2xl border border-[#d6cbb7] bg-white text-sm font-semibold text-[#1f2a36] hover:bg-[#f4efe2]"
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
