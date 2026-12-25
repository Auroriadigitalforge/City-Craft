import React, { useState } from 'react';
import {
  Volume2,
  VolumeX,
  Sun,
  Sunset,
  Moon,
  Clock,
  CloudRain,
  RotateCcw,
  X,
  AlertTriangle,
  HelpCircle,
} from 'lucide-react';
import { CharacterPortrait } from './CharacterPortrait';
import type { DayNightMode, GameSettings, StoryBeat } from '../game/types';

interface StoryBeatModalProps {
  beat: StoryBeat;
  onFinish: (ctaAction?: boolean) => void;
}

export const StoryBeatModal: React.FC<StoryBeatModalProps> = ({ beat, onFinish }) => {
  const [lineIdx, setLineIdx] = useState(0);
  const isLast = lineIdx >= beat.lines.length - 1;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#182736]/45 p-4 sm:items-center">
      <div className="animate-pop-in w-full max-w-lg rounded-3xl border-2 border-[#d6cbb7] bg-[#fbf7ee] p-5 shadow-2xl sm:p-6">
        <div className="flex items-start gap-4">
          <CharacterPortrait character={beat.character} size={74} />
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-lg font-bold leading-tight text-[#1f2a36]">
                  {beat.speaker}
                </h2>
                <p className="text-xs font-semibold text-[#526071]">{beat.role}</p>
              </div>
              <button
                onClick={() => onFinish(false)}
                className="rounded-lg px-2 py-1 text-xs font-semibold text-[#526071] hover:bg-[#efe8d8]"
              >
                Skip
              </button>
            </div>
            <p className="mt-3 text-sm leading-relaxed text-[#2d3b4a]">
              {beat.lines[lineIdx]}
            </p>
          </div>
        </div>

        <div className="mt-5 flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            {beat.lines.map((_, idx) => (
              <span
                key={idx}
                className={`h-2 rounded-full transition-all ${
                  idx === lineIdx ? 'w-6 bg-[#e85d4a]' : 'w-2 bg-[#d6cbb7]'
                }`}
              />
            ))}
          </div>

          <button
            onClick={() => {
              if (!isLast) setLineIdx((i) => i + 1);
              else onFinish(true);
            }}
            className="min-h-[44px] rounded-2xl border-b-4 border-[#b83826] bg-[#e85d4a] px-6 text-sm font-bold text-white transition-transform hover:brightness-105 active:translate-y-0.5 active:border-b-2"
          >
            {isLast ? beat.ctaLabel ?? 'Got It' : 'Next'}
          </button>
        </div>
      </div>
    </div>
  );
};

interface SettingsModalProps {
  settings: GameSettings;
  lastSavedAt: number;
  onUpdate: (next: Partial<GameSettings>) => void;
  onResetSave: () => void;
  onReplayTutorial?: () => void;
  onClose: () => void;
}

const CYCLE_OPTIONS: Array<{ id: DayNightMode; label: string; icon: React.ReactNode }> = [
  { id: 'auto', label: 'Auto', icon: <Clock className="h-3.5 w-3.5" /> },
  { id: 'day', label: 'Day', icon: <Sun className="h-3.5 w-3.5" /> },
  { id: 'sunset', label: 'Sunset', icon: <Sunset className="h-3.5 w-3.5" /> },
  { id: 'night', label: 'Night', icon: <Moon className="h-3.5 w-3.5" /> },
];

export const SettingsModal: React.FC<SettingsModalProps> = ({
  settings,
  lastSavedAt,
  onUpdate,
  onResetSave,
  onReplayTutorial,
  onClose,
}) => {
  const [confirmReset, setConfirmReset] = useState(false);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#182736]/55 p-4">
      <div className="animate-pop-in w-full max-w-md rounded-3xl border border-[#d6cbb7] bg-[#fbf7ee] p-6 shadow-2xl">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-2xl font-bold text-[#1f2a36]">Settings</h2>
          <button
            onClick={onClose}
            aria-label="Close settings"
            className="flex h-10 w-10 items-center justify-center rounded-xl text-[#526071] hover:bg-[#efe8d8]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-5 flex flex-col gap-4 text-sm">
          {/* Audio mute & sliders */}
          <div className="flex items-center justify-between">
            <span className="font-semibold text-[#1f2a36]">Audio</span>
            <button
              onClick={() => onUpdate({ muted: !settings.muted })}
              className={`flex min-h-[38px] items-center gap-1.5 rounded-xl border px-3 text-xs font-bold ${
                settings.muted
                  ? 'border-[#d6cbb7] bg-[#ece6d8] text-[#526071]'
                  : 'border-[#10b981] bg-[#e6f7f0] text-[#107150]'
              }`}
            >
              {settings.muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
              <span>{settings.muted ? 'Muted' : 'Enabled'}</span>
            </button>
          </div>

          <label className="flex flex-col gap-1">
            <div className="flex justify-between text-xs font-semibold text-[#526071]">
              <span>Sound Effects</span>
              <span className="tabular-nums">{Math.round(settings.sfxVolume * 100)}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={settings.sfxVolume}
              onChange={(e) => onUpdate({ sfxVolume: Number(e.target.value) })}
              className="accent-[#e85d4a]"
            />
          </label>

          <label className="flex flex-col gap-1">
            <div className="flex justify-between text-xs font-semibold text-[#526071]">
              <span>Ambient Music</span>
              <span className="tabular-nums">{Math.round(settings.musicVolume * 100)}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={settings.musicVolume}
              onChange={(e) => onUpdate({ musicVolume: Number(e.target.value) })}
              className="accent-[#2a85d8]"
            />
          </label>

          {/* Day/Night cycle */}
          <div className="border-t border-[#e5dccb] pt-4">
            <p className="mb-2 text-xs font-semibold text-[#526071]">Town Lighting</p>
            <div className="grid grid-cols-4 gap-1.5 rounded-xl bg-[#efe8d8] p-1">
              {CYCLE_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  onClick={() => onUpdate({ dayNightMode: opt.id })}
                  aria-pressed={settings.dayNightMode === opt.id}
                  className={`flex min-h-[38px] items-center justify-center gap-1 rounded-lg text-xs font-bold transition-colors ${
                    settings.dayNightMode === opt.id
                      ? 'bg-white text-[#1f2a36] shadow-sm'
                      : 'text-[#526071] hover:text-[#1f2a36]'
                  }`}
                >
                  {opt.icon}
                  <span className="hidden sm:inline">{opt.label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Weather & Reduced Motion */}
          <div className="grid grid-cols-2 gap-2.5">
            <button
              onClick={() => onUpdate({ weatherEnabled: !settings.weatherEnabled })}
              className={`flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border text-xs font-bold ${
                settings.weatherEnabled
                  ? 'border-[#2a85d8] bg-[#e8f2fc] text-[#1a568a]'
                  : 'border-[#d6cbb7] bg-white text-[#526071]'
              }`}
            >
              <CloudRain className="h-4 w-4" />
              <span>Weather: {settings.weatherEnabled ? 'On' : 'Off'}</span>
            </button>
            <button
              onClick={() => onUpdate({ reducedMotion: !settings.reducedMotion })}
              className={`flex min-h-[42px] items-center justify-center rounded-xl border text-xs font-bold ${
                settings.reducedMotion
                  ? 'border-[#2a85d8] bg-[#e8f2fc] text-[#1a568a]'
                  : 'border-[#d6cbb7] bg-white text-[#526071]'
              }`}
            >
              Motion: {settings.reducedMotion ? 'Reduced' : 'Full'}
            </button>
          </div>

          {/* Local save info & reset */}
          <div className="border-t border-[#e5dccb] pt-4">
            <div className="flex items-center justify-between text-xs text-[#526071]">
              <span>Local save</span>
              <span className="tabular-nums">
                Saved {new Date(lastSavedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </span>
            </div>

            {onReplayTutorial && (
              <button
                onClick={() => {
                  onReplayTutorial();
                  onClose();
                }}
                className="mt-3 flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-xl border border-[#d6cbb7] bg-white text-xs font-bold text-[#1f2a36] hover:bg-[#f4efe2]"
              >
                <HelpCircle className="h-3.5 w-3.5 text-[#2a85d8]" />
                <span>Replay Town & Puzzle Tour</span>
              </button>
            )}

            {!confirmReset ? (
              <button
                onClick={() => setConfirmReset(true)}
                className="mt-3 flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-xl border border-[#f0c7c0] bg-[#fff5f3] text-xs font-bold text-[#b63a29]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Reset Town & Progress</span>
              </button>
            ) : (
              <div className="mt-3 rounded-xl border border-[#f0c7c0] bg-[#fff4f2] p-3">
                <p className="text-xs font-semibold text-[#8c2d20]">
                  Erase your local town, coins, stars, and solved puzzles? This cannot be undone.
                </p>
                <div className="mt-2.5 flex gap-2">
                  <button
                    onClick={() => setConfirmReset(false)}
                    className="min-h-[38px] flex-1 rounded-lg border border-[#d6cbb7] bg-white text-xs font-semibold text-[#1f2a36]"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={() => {
                      setConfirmReset(false);
                      onResetSave();
                    }}
                    className="min-h-[38px] flex-1 rounded-lg bg-[#e85d4a] text-xs font-bold text-white"
                  >
                    Erase Save
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

interface RecoveryModalProps {
  onDismiss: () => void;
}

export const RecoveryModal: React.FC<RecoveryModalProps> = ({ onDismiss }) => (
  <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#182736]/60 p-4">
    <div className="animate-pop-in w-full max-w-sm rounded-3xl border border-[#d6cbb7] bg-[#fbf7ee] p-6 text-center shadow-2xl">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#fff2cc] text-[#c78500]">
        <AlertTriangle className="h-6 w-6" />
      </div>
      <h2 className="font-display mt-3 text-xl font-bold text-[#1f2a36]">Save Recovered</h2>
      <p className="mt-2 text-sm text-[#526071]">
        Your previous local save file could not be read, so we started a fresh Harborleaf town safely.
      </p>
      <button
        onClick={onDismiss}
        className="mt-5 min-h-[46px] w-full rounded-2xl bg-[#e85d4a] font-bold text-white"
      >
        Start Playing
      </button>
    </div>
  </div>
);
