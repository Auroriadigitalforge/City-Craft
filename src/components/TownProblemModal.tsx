import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  ClipboardList,
  Clock,
  Coins,
  Lightbulb,
  MapPin,
  Star,
  X,
} from 'lucide-react';
import { CHARACTERS, TOWN_PROBLEMS } from '../game/catalog';
import { audio } from '../game/audio';
import type {
  TownProblemDef,
  TownProblemOption,
  TownProblemsState,
} from '../game/types';

interface TownProblemModalProps {
  townProblems: TownProblemsState;
  nowMs: number;
  onSolve: (problemId: string, optionId: string) => boolean;
  onClose: () => void;
}

function formatShortCountdown(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

const RewardSummary: React.FC<{
  coins: number;
  stars: number;
  hints: number;
  large?: boolean;
}> = ({ coins, stars, hints, large = false }) => (
  <div
    className={`flex flex-wrap items-center gap-x-3 gap-y-1 font-bold tabular-nums ${
      large ? 'justify-center text-sm sm:text-base' : 'text-xs'
    }`}
  >
    <span className="inline-flex items-center gap-1 text-[#704A0B]">
      <Coins className={large ? 'h-4 w-4 text-[#D79B2D]' : 'h-3.5 w-3.5 text-[#D79B2D]'} />
      <span>+{coins}</span>
    </span>
    {stars > 0 && (
      <span className="inline-flex items-center gap-1 text-[#704A0B]">
        <Star
          className={
            large
              ? 'h-4 w-4 fill-[#F0BC4B] text-[#8F6314]'
              : 'h-3.5 w-3.5 fill-[#F0BC4B] text-[#8F6314]'
          }
        />
        <span>+{stars}</span>
      </span>
    )}
    {hints > 0 && (
      <span className="inline-flex items-center gap-1 text-[#216B4A]">
        <Lightbulb className={large ? 'h-4 w-4 text-[#2C8A62]' : 'h-3.5 w-3.5 text-[#2C8A62]'} />
        <span>+{hints} Hint{hints === 1 ? '' : 's'}</span>
      </span>
    )}
  </div>
);

export const TownProblemModal: React.FC<TownProblemModalProps> = ({
  townProblems,
  nowMs,
  onSolve,
  onClose,
}) => {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [wrongFeedback, setWrongFeedback] = useState<{ optionId: string; text: string } | null>(
    null
  );
  const [solvedResult, setSolvedResult] = useState<{
    problem: TownProblemDef;
    option: TownProblemOption;
  } | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const remainingMs = Math.max(0, townProblems.nextProblemAt - nowMs);
  const isCooldown = remainingMs > 0;
  const safeIndex =
    ((townProblems.currentIndex % TOWN_PROBLEMS.length) + TOWN_PROBLEMS.length) %
    TOWN_PROBLEMS.length;
  const activeProblem = TOWN_PROBLEMS[safeIndex];
  const reporter = CHARACTERS[activeProblem.reporter];

  const handleSelectOption = (optionId: string) => {
    audio.click();
    setSelectedId(optionId);
    if (wrongFeedback && wrongFeedback.optionId !== optionId) {
      setWrongFeedback(null);
    }
  };

  const handleApplySolution = () => {
    if (!selectedId || isCooldown) return;
    const chosen = activeProblem.options.find((o) => o.id === selectedId);
    if (!chosen) return;

    if (!chosen.isCorrect) {
      audio.invalid();
      setWrongFeedback({ optionId: chosen.id, text: chosen.feedback });
      return;
    }

    const solved = onSolve(activeProblem.id, chosen.id);
    if (solved) {
      setWrongFeedback(null);
      setSolvedResult({ problem: activeProblem, option: chosen });
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#231914]/65 p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="town-problem-title"
    >
      <div className="vellum-sheet vellum-stitch-frame animate-pop-in relative max-h-[92svh] w-full max-w-lg overflow-y-auto rounded-2xl p-5 sm:p-6">
        <span className="brass-rivet absolute left-2 top-2" aria-hidden="true" />
        <span className="brass-rivet absolute right-2 top-2" aria-hidden="true" />
        <span className="brass-rivet absolute bottom-2 left-2" aria-hidden="true" />
        <span className="brass-rivet absolute bottom-2 right-2" aria-hidden="true" />

        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#B88928] bg-[#F5E0A8] text-[#8F6314] shadow-inner">
              <ClipboardList className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-widest text-[#9A7D5B]">
                Town Notice Board
              </p>
              <h2
                id="town-problem-title"
                className="font-display text-xl font-bold leading-tight text-[#2B211B] sm:text-2xl"
              >
                {solvedResult
                  ? 'Problem Solved!'
                  : isCooldown
                    ? 'All Caught Up'
                    : activeProblem.title}
              </h2>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Close town notice board"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[#625144] transition-colors hover:bg-[#E5D4B7]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Solved Outcome State */}
        {solvedResult ? (
          <div className="mt-4">
            <div className="vellum-inset rounded-xl p-4 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border-2 border-[#184E37] bg-[#2C8A62] text-white shadow">
                <CheckCircle2 className="h-7 w-7" />
              </div>
              <p className="font-display mt-3 text-base font-bold text-[#2B211B]">
                {solvedResult.problem.title}
              </p>
              <p className="mt-1.5 text-sm leading-relaxed text-[#4E3E33]">
                {solvedResult.option.feedback}
              </p>
            </div>

            <div className="mt-3.5 rounded-xl border-2 border-[#C79C4A] bg-gradient-to-r from-[#FFF7DF] via-[#FCECC0] to-[#FFF7DF] px-4 py-3 text-center">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#8F6314]">
                Reward Earned
              </p>
              <div className="mt-1.5">
                <RewardSummary
                  coins={solvedResult.problem.coinReward}
                  stars={solvedResult.problem.starReward}
                  hints={solvedResult.problem.hintReward}
                  large
                />
              </div>
            </div>

            <p className="mt-3 text-center text-xs text-[#625144]">
              Total town problems solved:{' '}
              <strong className="tabular-nums text-[#2B211B]">{townProblems.solvedCount}</strong>
            </p>

            <button
              onClick={() => {
                audio.click();
                onClose();
              }}
              className="wax-seal-emerald mt-4 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl text-sm font-bold"
            >
              <Check className="h-4 w-4 stroke-[3]" />
              <span>Done</span>
            </button>
          </div>
        ) : isCooldown ? (
          /* Cooldown State */
          <div className="mt-4">
            <div className="vellum-inset rounded-xl p-5 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-[#BFA176] bg-[#F3E5C8] text-[#8F6314]">
                <Clock className="h-6 w-6" />
              </div>
              <p className="font-display mt-3 text-base font-bold text-[#2B211B]">
                Harborleaf is running smoothly!
              </p>
              <p className="mt-1.5 text-sm leading-relaxed text-[#625144]">
                Neighbors have no new errands right now. Check back soon for the next everyday town
                issue.
              </p>
              <div className="mt-4 inline-flex items-center gap-1.5 rounded-lg border border-[#C79C4A] bg-[#FFF8E4] px-3.5 py-1.5 text-xs font-bold tabular-nums text-[#704A0B]">
                <Clock className="h-3.5 w-3.5 text-[#B57C18]" />
                <span>Next notice in {formatShortCountdown(remainingMs)}</span>
              </div>
            </div>

            <p className="mt-3 text-center text-xs text-[#625144]">
              Problems solved so far:{' '}
              <strong className="tabular-nums text-[#2B211B]">{townProblems.solvedCount}</strong>
            </p>

            <button
              onClick={() => {
                audio.click();
                onClose();
              }}
              className="vellum-btn mt-4 flex min-h-[46px] w-full items-center justify-center rounded-xl text-sm font-bold"
            >
              Close Notice Board
            </button>
          </div>
        ) : (
          /* Active Problem View */
          <div className="mt-3.5">
            {/* Reporter & Location Meta Strip */}
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="inline-flex items-center gap-2 font-semibold text-[#4E3E33]">
                <span
                  className="h-2.5 w-2.5 rounded-full border border-[#2B211B]/25"
                  style={{ backgroundColor: reporter.accent }}
                  aria-hidden="true"
                />
                <span>
                  <strong className="text-[#2B211B]">{reporter.name}</strong>
                  <span className="text-[#8A735B]"> · {reporter.role}</span>
                </span>
              </div>
              <span className="inline-flex items-center gap-1 font-medium text-[#625144]">
                <MapPin className="h-3.5 w-3.5 text-[#BE4235]" />
                {activeProblem.location}
              </span>
            </div>

            {/* Situation Description + Reward Preview */}
            <div className="vellum-inset mt-3 rounded-xl p-3.5">
              <p className="text-sm leading-relaxed text-[#2B211B]">{activeProblem.description}</p>
              <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-[#D6C4A5] pt-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#8A735B]">
                  Reward for Solving
                </span>
                <RewardSummary
                  coins={activeProblem.coinReward}
                  stars={activeProblem.starReward}
                  hints={activeProblem.hintReward}
                />
              </div>
            </div>

            {/* Selectable Solution Options */}
            <p className="mt-4 text-[11px] font-bold uppercase tracking-widest text-[#9A7D5B]">
              Choose the best fix
            </p>
            <div className="mt-2 flex flex-col gap-2">
              {activeProblem.options.map((opt) => {
                const isSelected = selectedId === opt.id;
                const isWrongThis = wrongFeedback?.optionId === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => handleSelectOption(opt.id)}
                    aria-pressed={isSelected}
                    className={`flex w-full items-start gap-3 rounded-xl border-2 px-3.5 py-3 text-left transition-all ${
                      isWrongThis
                        ? 'border-[#B84738] bg-[#FCECE9]'
                        : isSelected
                          ? 'border-[#C78D1F] bg-[#FFF7DF] shadow-[0_4px_12px_rgba(215,155,45,0.22)]'
                          : 'border-[#C9B697] bg-[#FBF4E6] hover:border-[#A98A5F] hover:bg-[#FFF9ED]'
                    }`}
                  >
                    <span
                      className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 text-[10px] font-bold ${
                        isWrongThis
                          ? 'border-[#9E3122] bg-[#BE4235] text-white'
                          : isSelected
                            ? 'border-[#9A6A12] bg-[#D79B2D] text-white'
                            : 'border-[#A78A67] bg-[#F6ECDA]'
                      }`}
                      aria-hidden="true"
                    >
                      {isWrongThis ? '!' : isSelected ? <Check className="h-3 w-3 stroke-[3]" /> : ''}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-bold leading-snug text-[#2B211B]">
                        {opt.label}
                      </span>
                      <span className="mt-0.5 block text-xs leading-snug text-[#625144]">
                        {opt.detail}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Inline Retry Feedback */}
            {wrongFeedback && (
              <div
                role="alert"
                className="mt-3 flex items-start gap-2 rounded-xl border border-[#C97B6E] bg-[#FDF0EC] px-3.5 py-2.5 text-xs leading-relaxed text-[#7F271C]"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#BE4235]" />
                <div>
                  <strong className="font-bold">Not quite right — try another option. </strong>
                  <span>{wrongFeedback.text}</span>
                </div>
              </div>
            )}

            {/* Submit Button */}
            <div className="mt-4 flex items-center gap-2.5">
              <button
                type="button"
                onClick={handleApplySolution}
                disabled={!selectedId}
                className={`flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl text-sm font-bold transition-all ${
                  selectedId
                    ? 'wax-seal-btn'
                    : 'cursor-not-allowed border border-[#C9B697] bg-[#E8DAC1] text-[#8F7C66]'
                }`}
              >
                <Check className="h-4 w-4" />
                <span>Apply Solution</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
