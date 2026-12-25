import React, { useEffect } from 'react';
import {
  CalendarDays,
  Check,
  Clock,
  Coins,
  Gift,
  Lightbulb,
  Star,
  X,
} from 'lucide-react';
import { DAILY_REWARDS } from '../game/catalog';
import { getDailyRewardStatus } from '../game/saveManager';
import type { DailyRewardDef, DailyRewardState } from '../game/types';

interface DailyRewardModalProps {
  dailyRewards: DailyRewardState;
  nowMs: number;
  onClaim: () => void;
  onClose: () => void;
}

function formatCountdown(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

const RewardPills: React.FC<{ reward: DailyRewardDef; compact?: boolean }> = ({
  reward,
  compact = false,
}) => (
  <div
    className={`flex flex-wrap items-center justify-center gap-x-2 gap-y-1 font-bold tabular-nums ${
      compact ? 'text-[11px]' : 'text-xs sm:text-sm'
    }`}
  >
    <span className="inline-flex items-center gap-0.5 text-[#704A0B]">
      <Coins className={compact ? 'h-3 w-3 text-[#D79B2D]' : 'h-4 w-4 text-[#D79B2D]'} />
      <span>{reward.coins}</span>
    </span>
    {reward.stars > 0 && (
      <span className="inline-flex items-center gap-0.5 text-[#704A0B]">
        <Star
          className={
            compact
              ? 'h-3 w-3 fill-[#F0BC4B] text-[#8F6314]'
              : 'h-4 w-4 fill-[#F0BC4B] text-[#8F6314]'
          }
        />
        <span>{reward.stars}</span>
      </span>
    )}
    {reward.hints > 0 && (
      <span className="inline-flex items-center gap-0.5 text-[#216B4A]">
        <Lightbulb className={compact ? 'h-3 w-3 text-[#2C8A62]' : 'h-4 w-4 text-[#2C8A62]'} />
        <span>{reward.hints}</span>
      </span>
    )}
  </div>
);

export const DailyRewardModal: React.FC<DailyRewardModalProps> = ({
  dailyRewards,
  nowMs,
  onClaim,
  onClose,
}) => {
  const status = getDailyRewardStatus(dailyRewards, nowMs);
  const activeDef = DAILY_REWARDS[status.targetDay - 1] ?? DAILY_REWARDS[0];
  const daySeven = DAILY_REWARDS[6];
  const daysOneToSix = DAILY_REWARDS.slice(0, 6);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const getSlotState = (day: number): 'claimed' | 'today' | 'upcoming' => {
    if (status.canClaim) {
      if (day < status.targetDay) return 'claimed';
      if (day === status.targetDay) return 'today';
      return 'upcoming';
    }
    if (day <= (status.claimedTodayDay ?? 0)) return 'claimed';
    return 'upcoming';
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#231914]/65 p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="daily-rewards-title"
    >
      <div className="vellum-sheet vellum-stitch-frame animate-pop-in relative max-h-[92svh] w-full max-w-md overflow-y-auto rounded-2xl p-5 sm:p-6">
        <span className="brass-rivet absolute left-2 top-2" aria-hidden="true" />
        <span className="brass-rivet absolute right-2 top-2" aria-hidden="true" />
        <span className="brass-rivet absolute bottom-2 left-2" aria-hidden="true" />
        <span className="brass-rivet absolute bottom-2 right-2" aria-hidden="true" />

        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#B88928] bg-[#F5E0A8] text-[#8F6314] shadow-inner">
              <CalendarDays className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-widest text-[#9A7D5B]">
                Harborleaf Almanac
              </p>
              <h2
                id="daily-rewards-title"
                className="font-display text-xl font-bold leading-tight text-[#2B211B] sm:text-2xl"
              >
                Daily Rewards
              </h2>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Close daily rewards"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[#625144] transition-colors hover:bg-[#E5D4B7]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Streak Summary Strip */}
        <div className="vellum-inset mt-3.5 flex flex-wrap items-center justify-between gap-2 rounded-xl px-3.5 py-2 text-xs">
          <span className="font-semibold text-[#625144]">
            Current Streak:{' '}
            <strong className="tabular-nums text-[#2B211B]">
              {status.claimedCountInCycle} / 7 days
            </strong>
          </span>
          {status.canClaim ? (
            <span className="font-bold text-[#216B4A]">
              {status.streakReset ? 'Fresh cycle — Day 1 ready!' : `Day ${status.targetDay} ready!`}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 font-semibold tabular-nums text-[#704A0B]">
              <Clock className="h-3.5 w-3.5 text-[#B57C18]" />
              Next in {formatCountdown(status.msUntilNextDay)}
            </span>
          )}
        </div>

        {/* Days 1–6 Grid */}
        <div className="mt-4 grid grid-cols-3 gap-2 sm:gap-2.5">
          {daysOneToSix.map((reward) => {
            const slot = getSlotState(reward.day);
            const isToday = slot === 'today';
            const isClaimed = slot === 'claimed';
            return (
              <div
                key={reward.day}
                className={`relative flex flex-col items-center justify-between rounded-xl border p-2.5 text-center transition-all ${
                  isToday
                    ? 'border-2 border-[#C78D1F] bg-[#FFF8E4] shadow-[0_6px_14px_rgba(215,155,45,0.28)]'
                    : isClaimed
                      ? 'border-dashed border-[#A78A67] bg-[#E8D9BF]/75 opacity-75'
                      : 'border-[#C9B697] bg-[#FBF4E6]'
                }`}
              >
                <span
                  className={`text-[11px] font-bold uppercase tracking-wide ${
                    isToday ? 'text-[#8F6314]' : 'text-[#625144]'
                  }`}
                >
                  Day {reward.day}
                </span>

                <div className="my-2 flex h-9 w-9 items-center justify-center rounded-full border border-[#BFA176] bg-[#F3E5C8]">
                  {isClaimed ? (
                    <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#2C8A62] text-white">
                      <Check className="h-4 w-4 stroke-[3]" />
                    </span>
                  ) : isToday ? (
                    <Gift className="h-5 w-5 text-[#BE4235]" />
                  ) : (
                    <Coins className="h-4 w-4 text-[#B57C18]" />
                  )}
                </div>

                <RewardPills reward={reward} compact />
              </div>
            );
          })}
        </div>

        {/* Day 7 Grand Prize Showcase */}
        {(() => {
          const slot = getSlotState(7);
          const isToday = slot === 'today';
          const isClaimed = slot === 'claimed';
          return (
            <div
              className={`mt-2.5 flex items-center justify-between gap-3 rounded-xl border-2 px-4 py-3 ${
                isToday
                  ? 'border-[#C78D1F] bg-gradient-to-r from-[#FFF7DF] via-[#FCECC0] to-[#FFF7DF] shadow-[0_6px_16px_rgba(215,155,45,0.3)]'
                  : isClaimed
                    ? 'border-dashed border-[#A78A67] bg-[#E8D9BF]/75 opacity-75'
                    : 'border-[#C79C4A] bg-gradient-to-r from-[#F9F0DC] via-[#F4E3BC] to-[#F9F0DC]'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#A87518] bg-[#F5D687] text-[#7A4C00]">
                  {isClaimed ? (
                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#2C8A62] text-white">
                      <Check className="h-4 w-4 stroke-[3]" />
                    </span>
                  ) : (
                    <Gift className="h-6 w-6 text-[#9E2E22]" />
                  )}
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#8F6314]">
                    Day 7 · Grand Prize
                  </p>
                  <p className="font-display truncate text-sm font-bold text-[#2B211B]">
                    {daySeven.label}
                  </p>
                </div>
              </div>
              <RewardPills reward={daySeven} />
            </div>
          );
        })()}

        {/* Primary Action */}
        <div className="mt-5">
          {status.canClaim ? (
            <button
              onClick={onClaim}
              className="wax-seal-btn flex min-h-[50px] w-full items-center justify-center gap-2 rounded-xl text-sm font-bold"
            >
              <Gift className="h-4 w-4" />
              <span>
                Claim Day {activeDef.day} Reward
              </span>
            </button>
          ) : (
            <button
              onClick={onClose}
              className="vellum-btn flex min-h-[48px] w-full items-center justify-center rounded-xl text-sm font-bold"
            >
              Claimed Today — Close
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
