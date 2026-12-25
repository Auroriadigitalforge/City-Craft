import React, { useEffect, useRef } from 'react';
import { Play, Map, Settings, Volume2, VolumeX } from 'lucide-react';
import { renderCityCanvas } from '../game/cityRenderer';
import type { GameState, WeatherType } from '../game/types';

interface TitleScreenProps {
  state: GameState;
  hasExistingSave: boolean;
  weather: WeatherType;
  onStartCity: () => void;
  onOpenPuzzleMap: () => void;
  onOpenSettings: () => void;
  onToggleMute: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  state,
  hasExistingSave,
  weather,
  onStartCity,
  onOpenPuzzleMap,
  onOpenSettings,
  onToggleMute,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef(state);
  const weatherRef = useRef(weather);

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  useEffect(() => {
    weatherRef.current = weather;
  }, [weather]);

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
      const w = window.innerWidth;
      const h = window.innerHeight;
      const zoom = Math.max(0.46, Math.min(0.95, Math.min(w / 1020, h / 740)));
      const panX = stateRef.current.settings.reducedMotion ? 0 : Math.sin(t * 0.22) * 34;
      const panY = stateRef.current.settings.reducedMotion ? 32 : 32 + Math.cos(t * 0.16) * 14;

      renderCityCanvas(ctx, w, h, {
        state: stateRef.current,
        camera: { x: panX, y: panY, zoom },
        hoverCell: null,
        selectedBuildingId: null,
        buildDefId: null,
        buildRotation: 0,
        movingBuildingId: null,
        moveRotation: 0,
        floatingPops: [],
        weather: weatherRef.current,
        timeSec: t + 14,
        isTitleBackdrop: true,
      });
      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return (
    <div className="relative h-full w-full overflow-hidden">
      {/* Live animated isometric diorama backdrop */}
      <canvas ref={canvasRef} className="block h-full w-full" />

      {/* Subtle warm top/bottom scrim for effortless legibility without obscuring the island */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'linear-gradient(180deg, rgba(22,42,66,0.42) 0%, rgba(22,42,66,0.06) 36%, rgba(22,42,66,0.12) 64%, rgba(16,32,52,0.58) 100%)',
        }}
      />

      {/* Minimal corner audio button */}
      <div className="pt-safe absolute right-4 top-4 z-10 flex items-center gap-2">
        <button
          onClick={onToggleMute}
          aria-label={state.settings.muted ? 'Unmute audio' : 'Mute audio'}
          className="flex h-11 w-11 items-center justify-center rounded-xl border border-white/40 bg-[#fbf7ee]/90 text-[#1f2a36] shadow-md transition-transform hover:scale-105 active:scale-95"
        >
          {state.settings.muted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
        </button>
        <button
          onClick={onOpenSettings}
          aria-label="Open settings"
          className="flex h-11 w-11 items-center justify-center rounded-xl border border-white/40 bg-[#fbf7ee]/90 text-[#1f2a36] shadow-md transition-transform hover:scale-105 active:scale-95"
        >
          <Settings className="h-5 w-5" />
        </button>
      </div>

      {/* Centered lockup over calm upper & lower negative space */}
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-between px-6 py-10 sm:py-12">
        {/* Bespoke inline SVG Title Lockup */}
        <div className="flex flex-col items-center text-center">
          <svg
            viewBox="0 0 460 118"
            className="w-[300px] drop-shadow-[0_6px_18px_rgba(14,28,44,0.45)] sm:w-[440px]"
            aria-label="CityCraft Puzzle"
          >
            {/* Subtle wooden/brass plaque icon accent */}
            <g transform="translate(230, 20)">
              <path
                d="M-24 4 L0 -12 L24 4 L24 14 L-24 14 Z"
                fill="#e85d4a"
                stroke="#fbf7ee"
                strokeWidth="2.5"
                strokeLinejoin="round"
              />
              <rect x="-15" y="1" width="30" height="14" rx="2" fill="#fbf7ee" />
              <circle cx="-6" cy="8" r="3" fill="#2a85d8" />
              <circle cx="6" cy="8" r="3" fill="#1ca97a" />
              <path d="M-3 8 L3 8" stroke="#f59e0b" strokeWidth="2.6" strokeLinecap="round" />
            </g>
            <text
              x="230"
              y="74"
              textAnchor="middle"
              fill="#fbf7ee"
              stroke="#1f2a36"
              strokeWidth="7"
              paintOrder="stroke"
              style={{
                fontFamily: 'Fraunces, Georgia, serif',
                fontWeight: 700,
                fontSize: '50px',
                letterSpacing: '-0.5px',
              }}
            >
              CityCraft
            </text>
            <text
              x="230"
              y="108"
              textAnchor="middle"
              fill="#ffd86e"
              stroke="#1f2a36"
              strokeWidth="5"
              paintOrder="stroke"
              style={{
                fontFamily: 'Fraunces, Georgia, serif',
                fontWeight: 600,
                fontSize: '28px',
                letterSpacing: '3px',
              }}
            >
              PUZZLE
            </text>
          </svg>
          <p className="mt-1 text-sm font-medium tracking-wide text-[#fbf7ee] drop-shadow-[0_2px_6px_rgba(0,0,0,0.55)] sm:text-base">
            Connect Colours. Build Your Town.
          </p>
        </div>

        {/* Bottom primary actions + single flat control-hint line */}
        <div className="pointer-events-auto pb-safe flex w-full max-w-sm flex-col items-center gap-3">
          <button
            onClick={onStartCity}
            className="flex min-h-[52px] w-full items-center justify-center gap-2.5 rounded-2xl border-b-4 border-[#b83826] bg-[#e85d4a] px-8 py-3 text-base font-bold text-white shadow-[0_10px_24px_rgba(16,32,52,0.38)] transition-transform hover:brightness-105 active:translate-y-0.5 active:border-b-2"
          >
            <Play className="h-5 w-5 fill-current" />
            <span className="whitespace-nowrap">
              {hasExistingSave && state.hasStarted ? 'Continue Town' : 'Play'}
            </span>
          </button>

          <button
            onClick={onOpenPuzzleMap}
            className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-2xl border border-[#d6cbb7] bg-[#fbf7ee]/95 px-6 py-2.5 text-sm font-semibold text-[#1f2a36] shadow-md transition-transform hover:bg-white active:scale-[0.98]"
          >
            <Map className="h-4 w-4 text-[#2a85d8]" />
            <span className="whitespace-nowrap">Puzzle Map</span>
          </button>

          <p className="mt-1 text-center text-xs font-medium text-[#fbf7ee]/90 drop-shadow-[0_1px_4px_rgba(0,0,0,0.65)]">
            Drag to connect paths · Tap or drag town · Enter to start · Esc to pause
          </p>
        </div>
      </div>
    </div>
  );
};
