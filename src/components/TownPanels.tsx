import React, { useState } from 'react';
import {
  Check,
  Coins,
  Gift,
  Lightbulb,
  PartyPopper,
  Sparkles,
  Star,
  Target,
  X,
  Clock,
} from 'lucide-react';
import {
  FESTIVALS,
  MISSIONS,
  getActiveTownEvent,
} from '../game/catalog';
import { getMissionProgressValue } from '../game/saveManager';
import { CharacterPortrait } from './CharacterPortrait';
import type { FestivalId, GameState } from '../game/types';

function formatShortCountdown(ms: number): string {
  const safe = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

interface MissionsModalProps {
  state: GameState;
  onClaimMission: (missionId: string) => void;
  onClose: () => void;
}

export const MissionsModal: React.FC<MissionsModalProps> = ({
  state,
  onClaimMission,
  onClose,
}) => {
  const readyCount = MISSIONS.filter(
    (m) =>
      !state.claimedMissions.includes(m.id) &&
      getMissionProgressValue(state, m.id) >= m.target
  ).length;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#182736]/55 p-4">
      <div className="animate-pop-in flex max-h-[82vh] w-full max-w-lg flex-col rounded-3xl border border-[#d6cbb7] bg-[#fbf7ee] p-5 shadow-2xl sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl font-bold text-[#1f2a36]">Town Missions</h2>
            <p className="mt-0.5 text-xs text-[#526071] tabular-nums">
              {state.claimedMissions.length}/{MISSIONS.length} completed
              {readyCount > 0 ? ` · ${readyCount} ready to claim` : ''}
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close missions"
            className="flex h-10 w-10 items-center justify-center rounded-xl text-[#526071] hover:bg-[#efe8d8]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="no-scrollbar mt-4 flex flex-col gap-2.5 overflow-y-auto pr-0.5">
          {MISSIONS.map((mission) => {
            const claimed = state.claimedMissions.includes(mission.id);
            const cur = Math.min(mission.target, getMissionProgressValue(state, mission.id));
            const pct = Math.min(100, Math.round((cur / mission.target) * 100));
            const ready = !claimed && cur >= mission.target;

            return (
              <div
                key={mission.id}
                className={`rounded-2xl border p-3.5 transition-colors ${
                  claimed
                    ? 'border-[#d6cbb7]/60 bg-[#f2ecdf]/80 opacity-75'
                    : ready
                      ? 'border-[#10b981] bg-[#eefbf5]'
                      : 'border-[#d6cbb7] bg-white'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <Target
                        className={`h-3.5 w-3.5 shrink-0 ${
                          claimed
                            ? 'text-[#107150]'
                            : ready
                              ? 'text-[#059669]'
                              : 'text-[#8c7a62]'
                        }`}
                      />
                      <h3 className="truncate text-sm font-bold text-[#1f2a36]">
                        {mission.title}
                      </h3>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-[#526071]">
                      {mission.description}
                    </p>

                    {/* Progress bar */}
                    <div className="mt-2.5 flex items-center gap-2">
                      <div className="h-2 flex-1 overflow-hidden rounded-full bg-[#e6decb]">
                        <div
                          className="h-full rounded-full transition-transform duration-200"
                          style={{
                            width: '100%',
                            transformOrigin: 'left',
                            transform: `scaleX(${pct / 100})`,
                            backgroundColor: claimed || ready ? '#10b981' : '#2a85d8',
                          }}
                        />
                      </div>
                      <span className="min-w-[46px] text-right text-[11px] font-bold tabular-nums text-[#526071]">
                        {cur}/{mission.target}
                      </span>
                    </div>

                    {/* Reward line */}
                    <div className="mt-2 flex flex-wrap items-center gap-3 text-[11px] font-semibold tabular-nums text-[#7a5700]">
                      <span className="flex items-center gap-1">
                        <Coins className="h-3.5 w-3.5 text-[#d9950f]" />+{mission.coinReward}
                      </span>
                      {mission.starReward > 0 && (
                        <span className="flex items-center gap-1">
                          <Star className="h-3.5 w-3.5 fill-[#f5b83d] text-[#c78500]" />+
                          {mission.starReward}
                        </span>
                      )}
                      {mission.hintReward > 0 && (
                        <span className="flex items-center gap-1 text-[#1a568a]">
                          <Lightbulb className="h-3.5 w-3.5 text-[#2a85d8]" />+
                          {mission.hintReward}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="shrink-0 self-center">
                    {claimed ? (
                      <span className="flex items-center gap-1 text-xs font-bold text-[#107150]">
                        <Check className="h-4 w-4" />
                        Done
                      </span>
                    ) : ready ? (
                      <button
                        onClick={() => onClaimMission(mission.id)}
                        className="min-h-[40px] rounded-xl border-b-2 border-[#087f5b] bg-[#10b981] px-4 text-xs font-bold text-white shadow-sm active:translate-y-0.5"
                      >
                        Claim
                      </button>
                    ) : (
                      <span className="text-xs font-semibold tabular-nums text-[#7a828c]">
                        {pct}%
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

interface FestivalsEventsModalProps {
  state: GameState;
  nowMs: number;
  onStartFestival: (festivalId: FestivalId) => void;
  onClaimEventGift: () => void;
  onClose: () => void;
}

export const FestivalsEventsModal: React.FC<FestivalsEventsModalProps> = ({
  state,
  nowMs,
  onStartFestival,
  onClaimEventGift,
  onClose,
}) => {
  const [tab, setTab] = useState<'festivals' | 'events'>('festivals');
  const activeFest =
    state.activeFestival && nowMs < state.activeFestival.endsAt
      ? state.activeFestival
      : null;
  const { event, windowKey, remainingMs } = getActiveTownEvent(nowMs);
  const eventClaimed = state.claimedEventWindow === windowKey;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#182736]/55 p-4">
      <div className="animate-pop-in flex max-h-[82vh] w-full max-w-lg flex-col rounded-3xl border border-[#d6cbb7] bg-[#fbf7ee] p-5 shadow-2xl sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl font-bold text-[#1f2a36]">
              Festivals & Events
            </h2>
            <p className="mt-0.5 text-xs text-[#526071]">
              Light up Harborleaf streets and claim live island rewards
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close festivals and events"
            className="flex h-10 w-10 items-center justify-center rounded-xl text-[#526071] hover:bg-[#efe8d8]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Clean segmented tabs */}
        <div className="mt-4 flex gap-1 rounded-xl bg-[#efe8d8] p-1">
          <button
            onClick={() => setTab('festivals')}
            className={`flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-lg text-xs font-bold transition-colors ${
              tab === 'festivals'
                ? 'bg-white text-[#1f2a36] shadow-sm'
                : 'text-[#526071] hover:text-[#1f2a36]'
            }`}
          >
            <PartyPopper className="h-3.5 w-3.5" />
            <span>Festivals</span>
          </button>
          <button
            onClick={() => setTab('events')}
            className={`flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-lg text-xs font-bold transition-colors ${
              tab === 'events'
                ? 'bg-white text-[#1f2a36] shadow-sm'
                : 'text-[#526071] hover:text-[#1f2a36]'
            }`}
          >
            <Gift className="h-3.5 w-3.5" />
            <span>Live Event {!eventClaimed ? '(Gift)' : ''}</span>
          </button>
        </div>

        <div className="no-scrollbar mt-4 flex flex-col gap-3 overflow-y-auto pr-0.5">
          {tab === 'festivals' ? (
            FESTIVALS.map((fest) => {
              const isRunning = activeFest?.id === fest.id;
              const remaining = isRunning && activeFest ? activeFest.endsAt - nowMs : 0;
              const canAfford = state.coins >= fest.cost;
              const boostPct = Math.round((fest.coinMultiplier - 1) * 100);

              return (
                <div
                  key={fest.id}
                  className={`rounded-2xl border p-4 ${
                    isRunning
                      ? 'border-[#e8a832] bg-[#fffaf0]'
                      : 'border-[#d6cbb7] bg-white'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span
                          className="inline-block h-3 w-3 shrink-0 rounded-full"
                          style={{ backgroundColor: fest.accentColor }}
                        />
                        <h3 className="font-display text-base font-bold text-[#1f2a36]">
                          {fest.name}
                        </h3>
                      </div>
                      <p className="mt-0.5 text-xs font-medium text-[#526071]">
                        {fest.subtitle} · +{boostPct}% coin income for 5m
                      </p>
                      <p className="mt-2 text-xs leading-relaxed text-[#4b5766]">
                        {fest.description}
                      </p>
                      <div className="mt-2.5 flex items-center gap-1.5">
                        {fest.bannerColors.map((c, idx) => (
                          <span
                            key={idx}
                            className="h-2.5 w-6 rounded-sm border border-black/10"
                            style={{ backgroundColor: c }}
                          />
                        ))}
                      </div>
                    </div>

                    <div className="shrink-0 self-center">
                      {isRunning ? (
                        <div className="text-right">
                          <span className="block text-xs font-bold text-[#107150]">Active</span>
                          <span className="text-xs font-bold tabular-nums text-[#8a5d00]">
                            {formatShortCountdown(remaining)}
                          </span>
                        </div>
                      ) : activeFest ? (
                        <span className="block text-right text-[11px] font-semibold text-[#6e7781]">
                          Busy
                        </span>
                      ) : (
                        <button
                          disabled={!canAfford}
                          title={!canAfford ? `Need ${fest.cost} coins` : `Host ${fest.name}`}
                          onClick={() => onStartFestival(fest.id)}
                          className="flex min-h-[42px] items-center gap-1.5 rounded-xl border-b-2 border-[#b83826] bg-[#e85d4a] px-3.5 text-xs font-bold text-white transition-all hover:brightness-105 active:translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-45"
                        >
                          <Coins className="h-3.5 w-3.5" />
                          <span className="tabular-nums">{fest.cost}</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          ) : (
            <div className="rounded-2xl border border-[#d6cbb7] bg-white p-5">
              <div className="flex items-center justify-between gap-2 text-xs font-semibold text-[#526071]">
                <span className="flex items-center gap-1.5">
                  <Sparkles className="h-4 w-4" style={{ color: event.accentColor }} />
                  Current Island Event
                </span>
                <span className="flex items-center gap-1 tabular-nums">
                  <Clock className="h-3.5 w-3.5" />
                  {formatShortCountdown(remainingMs)}
                </span>
              </div>

              <h3 className="font-display mt-2 text-xl font-bold text-[#1f2a36]">
                {event.name}
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-[#526071]">
                {event.description}
              </p>

              <div className="mt-4 flex items-center justify-between rounded-xl bg-[#f4eee2] px-4 py-3">
                <div>
                  <span className="block text-[11px] font-semibold text-[#526071]">
                    Event Reward
                  </span>
                  <span className="text-sm font-bold tabular-nums text-[#8a5d00]">
                    {event.bonusLabel}
                  </span>
                </div>

                {eventClaimed ? (
                  <span className="flex items-center gap-1 text-xs font-bold text-[#107150]">
                    <Check className="h-4 w-4" />
                    Claimed
                  </span>
                ) : (
                  <button
                    onClick={onClaimEventGift}
                    className="min-h-[42px] rounded-xl border-b-2 border-[#087f5b] bg-[#10b981] px-5 text-xs font-bold text-white shadow-sm hover:brightness-105 active:translate-y-0.5"
                  >
                    Claim Gift
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

interface CityTutorialCardProps {
  step: number;
  hasCollectedCoin: boolean;
  hasPlacedSomething: boolean;
  onNext: () => void;
  onSkip: () => void;
  onOpenBuild: () => void;
  onOpenPuzzles: () => void;
}

const CITY_STEPS = [
  {
    character: 'rowan' as const,
    speaker: 'Mayor Rowan',
    title: 'Welcome to Harborleaf',
    body: 'Drag to pan and scroll/pinch to zoom. Notice cars on roads, townsfolk strolling, grazing sheep, and the river feeding our waterfalls!',
    cta: 'Next Tip',
  },
  {
    character: 'pip' as const,
    speaker: 'Pip',
    title: 'Collect Town Coins',
    body: 'Tap any cottage with a glowing coin bubble (or the yellow collect button below) to gather passive coins.',
    cta: 'Got It',
  },
  {
    character: 'pip' as const,
    speaker: 'Pip',
    title: 'Build & Expand',
    body: 'Open Build to place cottages, luxury landmarks, roads, bridges, and parks. Roads automatically spawn lively vehicles!',
    cta: 'Open Build',
  },
  {
    character: 'mira' as const,
    speaker: 'Mira',
    title: 'Solve Puzzles & Host Festivals',
    body: 'Tap Play Puzzles to earn Stars and Coins. You can also start glowing Festivals and claim Missions from the top HUD.',
    cta: 'Open Puzzles',
  },
];

export const CityTutorialCard: React.FC<CityTutorialCardProps> = ({
  step,
  hasCollectedCoin,
  hasPlacedSomething,
  onNext,
  onSkip,
  onOpenBuild,
  onOpenPuzzles,
}) => {
  const safeStep = Math.max(0, Math.min(CITY_STEPS.length - 1, step));
  const data = CITY_STEPS[safeStep];
  const stepDone =
    (safeStep === 1 && hasCollectedCoin) || (safeStep === 2 && hasPlacedSomething);

  return (
    <div className="pointer-events-auto animate-pop-in absolute bottom-[78px] left-3 right-3 z-30 mx-auto max-w-md rounded-2xl border-2 border-[#d6cbb7] bg-[#fbf7ee]/98 p-3.5 shadow-2xl sm:bottom-[86px] sm:left-5 sm:right-auto sm:mx-0 sm:w-[370px] sm:p-4">
      <div className="flex items-start gap-3">
        <CharacterPortrait character={data.character} size={52} />
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-[11px] font-semibold text-[#526071] tabular-nums">
                Tour {safeStep + 1}/{CITY_STEPS.length} · {data.speaker}
              </p>
              <h3 className="font-display text-base font-bold leading-tight text-[#1f2a36]">
                {data.title}
              </h3>
            </div>
            <button
              onClick={onSkip}
              className="rounded-lg px-2 py-1 text-[11px] font-semibold text-[#526071] hover:bg-[#efe8d8]"
            >
              Skip
            </button>
          </div>
          <p className="mt-1 text-xs leading-relaxed text-[#3a4756]">{data.body}</p>
        </div>
      </div>

      <div className="mt-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          {CITY_STEPS.map((_, idx) => (
            <span
              key={idx}
              className={`h-1.5 rounded-full transition-all ${
                idx === safeStep
                  ? 'w-5 bg-[#e85d4a]'
                  : idx < safeStep
                    ? 'w-2 bg-[#10b981]'
                    : 'w-2 bg-[#d6cbb7]'
              }`}
            />
          ))}
        </div>

        <button
          onClick={() => {
            if (safeStep === 2) {
              onOpenBuild();
              onNext();
            } else if (safeStep === 3) {
              onNext();
              onOpenPuzzles();
            } else {
              onNext();
            }
          }}
          className="flex min-h-[36px] items-center gap-1 rounded-xl border-b-2 border-[#b83826] bg-[#e85d4a] px-4 text-xs font-bold text-white active:translate-y-0.5"
        >
          {stepDone && <Check className="h-3.5 w-3.5" />}
          <span>{stepDone && safeStep < 3 ? 'Next Step' : data.cta}</span>
        </button>
      </div>
    </div>
  );
};
