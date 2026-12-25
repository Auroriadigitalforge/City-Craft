import React, { useState } from 'react';
import {
  ArrowLeft,
  Heart,
  Lightbulb,
  Lock,
  Play,
  Star,
  Coins,
  Check,
  Gift,
} from 'lucide-react';
import { CHAPTERS, PUZZLE_LEVELS } from '../game/levels';
import { getTotalStarsEarned } from '../game/saveManager';
import type { GameState } from '../game/types';

interface PuzzleMapProps {
  state: GameState;
  nowMs: number;
  onSelectLevel: (levelId: number) => void;
  onBackToCity: () => void;
  onClaimChapterBonus: (chapterId: number) => void;
}

export function formatRegenTimer(nextRegenAt: number | null, nowMs: number): string {
  if (!nextRegenAt) return '';
  const rem = Math.max(0, Math.ceil((nextRegenAt - nowMs) / 1000));
  const m = Math.floor(rem / 60);
  const s = rem % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const PuzzleMap: React.FC<PuzzleMapProps> = ({
  state,
  nowMs,
  onSelectLevel,
  onBackToCity,
  onClaimChapterBonus,
}) => {
  // Determine recommended next uncompleted unlocked level
  const recommendedLevel =
    PUZZLE_LEVELS.find((lvl) => !state.levelProgress[lvl.id]?.completed)?.id ??
    PUZZLE_LEVELS[PUZZLE_LEVELS.length - 1].id;

  const initialChapter =
    PUZZLE_LEVELS.find((l) => l.id === recommendedLevel)?.chapter ?? 1;
  const [activeChapter, setActiveChapter] = useState<number>(initialChapter);

  const chapterLevels = PUZZLE_LEVELS.filter((l) => l.chapter === activeChapter);
  const chapterStars = chapterLevels.reduce(
    (sum, l) => sum + (state.levelProgress[l.id]?.bestStars ?? 0),
    0
  );
  const chapterMaxStars = chapterLevels.length * 3;
  const chapterCompletedAll = chapterLevels.every(
    (l) => state.levelProgress[l.id]?.completed
  );
  const bonusClaimed = state.claimedChapterHints.includes(activeChapter);

  const totalStarsEarned = getTotalStarsEarned(state);
  const totalMaxStars = PUZZLE_LEVELS.length * 3;

  const isLevelUnlocked = (levelId: number) => {
    if (levelId === 1) return true;
    return Boolean(state.levelProgress[levelId - 1]?.completed);
  };

  const regenText = formatRegenTimer(state.lives.nextRegenAt, nowMs);

  return (
    <div className="flex h-full w-full flex-col bg-gradient-to-b from-[#d9eefc] via-[#e9f4ec] to-[#f4efe2] text-[#1f2a36]">
      {/* Compact top bar */}
      <header className="pt-safe flex shrink-0 items-center justify-between gap-3 border-b border-[#d6cbb7] bg-[#fbf7ee]/95 px-4 py-3 shadow-sm sm:px-6">
        <button
          onClick={onBackToCity}
          className="flex min-h-[44px] items-center gap-2 rounded-xl border border-[#d6cbb7] bg-white px-3.5 text-sm font-semibold text-[#1f2a36] transition-colors hover:bg-[#f4efe2] active:scale-[0.98]"
        >
          <ArrowLeft className="h-4 w-4" />
          <span className="whitespace-nowrap">Town</span>
        </button>

        <h1 className="font-display truncate text-lg font-bold tracking-tight sm:text-xl">
          Puzzle Map
        </h1>

        <div className="flex items-center gap-3 text-xs font-bold tabular-nums sm:text-sm">
          <div
            className="flex items-center gap-1.5 text-[#c93d35]"
            title={
              state.lives.current >= state.lives.max
                ? 'Lives full'
                : `Next life in ${regenText}`
            }
          >
            <Heart className="h-4 w-4 fill-[#e85d4a] text-[#e85d4a]" />
            <span>
              {state.lives.current}/{state.lives.max}
            </span>
            {state.lives.current < state.lives.max && regenText && (
              <span className="hidden text-[11px] font-semibold text-[#526071] sm:inline">
                ({regenText})
              </span>
            )}
          </div>
          <div className="flex items-center gap-1 text-[#b37200]">
            <Lightbulb className="h-4 w-4 fill-[#f5b83d] text-[#c78500]" />
            <span>{state.hints}</span>
          </div>
          <div className="hidden items-center gap-1 text-[#b37200] sm:flex">
            <Star className="h-4 w-4 fill-[#f5b83d] text-[#c78500]" />
            <span>
              {totalStarsEarned}/{totalMaxStars}
            </span>
          </div>
        </div>
      </header>

      {/* Mobile regen bar when not full */}
      {state.lives.current < state.lives.max && regenText && (
        <div className="flex items-center justify-center gap-2 bg-[#fff2dc] px-4 py-1.5 text-xs font-semibold text-[#8c5a00] sm:hidden">
          <Heart className="h-3.5 w-3.5 fill-[#e85d4a] text-[#e85d4a]" />
          <span className="tabular-nums">Next life in {regenText}</span>
        </div>
      )}

      {/* Main content */}
      <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-5 overflow-y-auto px-4 py-5 sm:px-6 sm:py-7">
        {/* Chapter segmented selector */}
        <div
          role="tablist"
          aria-label="Puzzle chapters"
          className="grid grid-cols-3 gap-2 rounded-2xl border border-[#d6cbb7] bg-[#efe8d8] p-1.5"
        >
          {CHAPTERS.map((ch) => {
            const chLevels = PUZZLE_LEVELS.filter((l) => l.chapter === ch.id);
            const chDone = chLevels.filter((l) => state.levelProgress[l.id]?.completed).length;
            const active = activeChapter === ch.id;
            return (
              <button
                key={ch.id}
                role="tab"
                aria-selected={active}
                onClick={() => setActiveChapter(ch.id)}
                className={`flex min-h-[48px] flex-col items-center justify-center rounded-xl px-2 py-2 text-center transition-all ${
                  active
                    ? 'bg-[#fbf7ee] text-[#1f2a36] shadow-sm'
                    : 'text-[#526071] hover:text-[#1f2a36]'
                }`}
              >
                <span className="truncate text-xs font-bold sm:text-sm">
                  {ch.id}. {ch.title.split(' ')[0]}
                </span>
                <span className="text-[11px] font-medium tabular-nums opacity-80">
                  {chDone}/{chLevels.length} solved
                </span>
              </button>
            );
          })}
        </div>

        {/* Chapter summary header */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#d6cbb7] bg-[#fbf7ee] px-5 py-4 shadow-sm">
          <div>
            <p className="text-xs font-semibold text-[#526071]">
              Chapter {activeChapter} ·{' '}
              {CHAPTERS.find((c) => c.id === activeChapter)?.subtitle}
            </p>
            <h2 className="font-display mt-0.5 text-xl font-bold text-[#1f2a36] sm:text-2xl">
              {CHAPTERS.find((c) => c.id === activeChapter)?.title}
            </h2>
          </div>

          <div className="flex items-center gap-4">
            <div className="text-right">
              <div className="flex items-center justify-end gap-1.5 text-lg font-bold tabular-nums text-[#b37200]">
                <Star className="h-5 w-5 fill-[#f5b83d] text-[#c78500]" />
                <span>
                  {chapterStars} / {chapterMaxStars}
                </span>
              </div>
              <p className="text-xs text-[#526071]">Chapter stars</p>
            </div>

            {chapterCompletedAll && !bonusClaimed ? (
              <button
                onClick={() => onClaimChapterBonus(activeChapter)}
                className="flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#10b981] px-4 text-sm font-bold text-white shadow-sm transition-transform hover:brightness-105 active:scale-95"
              >
                <Gift className="h-4 w-4" />
                <span className="whitespace-nowrap">Claim +2 Hints</span>
              </button>
            ) : bonusClaimed ? (
              <span className="flex items-center gap-1 text-xs font-semibold text-[#107150]">
                <Check className="h-4 w-4" />
                Bonus claimed
              </span>
            ) : null}
          </div>
        </div>

        {/* Level grid nodes */}
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
          {chapterLevels.map((lvl) => {
            const prog = state.levelProgress[lvl.id];
            const unlocked = isLevelUnlocked(lvl.id);
            const completed = Boolean(prog?.completed);
            const bestStars = prog?.bestStars ?? 0;
            const isRecommended = unlocked && lvl.id === recommendedLevel && !completed;
            const pairCount = Object.keys(lvl.solution).length;

            return (
              <button
                key={lvl.id}
                disabled={!unlocked}
                onClick={() => onSelectLevel(lvl.id)}
                className={`group relative flex min-h-[126px] flex-col justify-between rounded-2xl border-2 p-4 text-left transition-all ${
                  !unlocked
                    ? 'cursor-not-allowed border-[#d6cbb7]/70 bg-[#e8e2d5]/70 opacity-70'
                    : isRecommended
                      ? 'border-[#e85d4a] bg-[#fffaf4] shadow-[0_6px_18px_rgba(232,93,74,0.18)] hover:-translate-y-0.5'
                      : completed
                        ? 'border-[#7ec8a7] bg-[#fbf7ee] shadow-sm hover:-translate-y-0.5 hover:border-[#10b981]'
                        : 'border-[#d6cbb7] bg-[#fbf7ee] shadow-sm hover:-translate-y-0.5 hover:border-[#2a85d8]'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2 text-xs font-semibold text-[#526071] tabular-nums">
                      <span>Level {lvl.id}</span>
                      {isRecommended && (
                        <span className="font-bold text-[#e85d4a]">· Next</span>
                      )}
                    </div>
                    <h3 className="font-display mt-0.5 text-lg font-bold text-[#1f2a36]">
                      {lvl.title}
                    </h3>
                  </div>

                  <div
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                      !unlocked
                        ? 'bg-[#d6cbb7]/60 text-[#6e7781]'
                        : completed
                          ? 'bg-[#e6f7f0] text-[#107150]'
                          : isRecommended
                            ? 'bg-[#e85d4a] text-white'
                            : 'bg-[#e4f0fb] text-[#1f5e99]'
                    }`}
                  >
                    {!unlocked ? (
                      <Lock className="h-4 w-4" />
                    ) : completed ? (
                      <Check className="h-4 w-4 stroke-[2.5]" />
                    ) : (
                      <Play className="h-4 w-4 fill-current" />
                    )}
                  </div>
                </div>

                {/* Metadata line (zero pills!) */}
                <p className="mt-2 text-xs font-medium text-[#526071] tabular-nums">
                  {lvl.size}×{lvl.size} grid · {pairCount} pairs
                  {lvl.obstacles.length > 0 ? ` · ${lvl.obstacles.length} rock${lvl.obstacles.length > 1 ? 's' : ''}` : ''}
                </p>

                {/* Stars & coin reward row */}
                <div className="mt-3 flex items-center justify-between border-t border-[#e5dccb] pt-2.5">
                  <div className="flex items-center gap-0.5">
                    {[1, 2, 3].map((s) => (
                      <Star
                        key={s}
                        className={`h-4 w-4 ${
                          s <= bestStars
                            ? 'fill-[#f5b83d] text-[#c78500]'
                            : 'fill-[#e5dccb] text-[#cfc3ad]'
                        }`}
                      />
                    ))}
                  </div>
                  <div className="flex items-center gap-1 text-xs font-bold tabular-nums text-[#8a5d00]">
                    <Coins className="h-3.5 w-3.5 text-[#d9950f]" />
                    <span>
                      {prog?.firstClaimed ? `+${lvl.replayBonusCoins}` : `+${lvl.firstTimeCoins}`}
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Helpful compact legend at bottom */}
        <p className="pb-safe text-center text-xs font-medium text-[#526071]">
          First-time clears award full Coins & new Stars. Replaying improves your Star rating without consuming a life on win.
        </p>
      </main>
    </div>
  );
};
