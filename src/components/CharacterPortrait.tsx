import React from 'react';
import type { CharacterId } from '../game/types';

interface CharacterPortraitProps {
  character: CharacterId;
  size?: number;
  className?: string;
}

export const CharacterPortrait: React.FC<CharacterPortraitProps> = ({
  character,
  size = 76,
  className = '',
}) => {
  if (character === 'rowan') {
    // Mayor Rowan — warm friendly town mayor with spectacles, tweed jacket, red tie, silver-brown hair
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 96 96"
        className={`shrink-0 rounded-2xl border-2 border-[#d6cbb7] bg-[#fdebd8] shadow-sm ${className}`}
        aria-label="Mayor Rowan portrait"
      >
        <defs>
          <linearGradient id="bgRowan" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#fff4e4" />
            <stop offset="100%" stopColor="#f3d7ba" />
          </linearGradient>
        </defs>
        <rect width="96" height="96" fill="url(#bgRowan)" />
        {/* Sun halo */}
        <circle cx="48" cy="44" r="32" fill="#fffaf0" opacity="0.65" />
        {/* Shoulders / coat */}
        <path d="M18 96 C20 72 32 66 48 66 C64 66 76 72 78 96 Z" fill="#3b566e" />
        <path d="M40 66 L48 80 L56 66 Z" fill="#fffaf0" />
        <path d="M46 69 L50 69 L51 82 L48 86 L45 82 Z" fill="#e85d4a" />
        {/* Lapels */}
        <path d="M35 67 L46 82 L38 82 L30 70 Z" fill="#2c4356" />
        <path d="M61 67 L50 82 L58 82 L66 70 Z" fill="#2c4356" />
        {/* Neck */}
        <rect x="42" y="57" width="12" height="12" rx="4" fill="#f0c19d" />
        {/* Hair back */}
        <path d="M26 42 C24 22 72 22 70 42 L68 50 L28 50 Z" fill="#8b7d72" />
        {/* Face */}
        <ellipse cx="48" cy="43" rx="19" ry="20" fill="#f6cbaa" />
        {/* Ears */}
        <circle cx="29" cy="44" r="4" fill="#efbe98" />
        <circle cx="67" cy="44" r="4" fill="#efbe98" />
        {/* Hair front swoop */}
        <path d="M28 38 C28 19 66 16 69 36 C63 29 48 25 32 34 Z" fill="#9c8e82" />
        <path d="M42 21 C49 20 57 22 61 26" stroke="#c8beb3" strokeWidth="2.5" strokeLinecap="round" fill="none" />
        {/* Rosy cheeks */}
        <ellipse cx="37" cy="49" rx="4" ry="2.2" fill="#e87a6a" opacity="0.32" />
        <ellipse cx="59" cy="49" rx="4" ry="2.2" fill="#e87a6a" opacity="0.32" />
        {/* Spectacles */}
        <circle cx="40" cy="43" r="6" fill="#ffffff" fillOpacity="0.25" stroke="#5a4638" strokeWidth="2" />
        <circle cx="56" cy="43" r="6" fill="#ffffff" fillOpacity="0.25" stroke="#5a4638" strokeWidth="2" />
        <line x1="46" y1="43" x2="50" y2="43" stroke="#5a4638" strokeWidth="2" />
        {/* Eyes */}
        <circle cx="40" cy="43" r="2.2" fill="#23303d" />
        <circle cx="56" cy="43" r="2.2" fill="#23303d" />
        {/* Mustache & smile */}
        <path d="M39 52 C43 49 46 51 48 52 C50 51 53 49 57 52 C55 55 50 54 48 53 C46 54 41 55 39 52 Z" fill="#8b7d72" />
        <path d="M43 56 Q48 60 53 56" stroke="#8a4d3b" strokeWidth="2" strokeLinecap="round" fill="none" />
        {/* Tiny mayor pin */}
        <circle cx="60" cy="76" r="3" fill="#f59e0b" />
      </svg>
    );
  }

  if (character === 'pip') {
    // Pip — cheerful master builder with yellow hard-hat/cap, overalls, warm grin, pencil behind ear
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 96 96"
        className={`shrink-0 rounded-2xl border-2 border-[#d6cbb7] bg-[#fff4d6] shadow-sm ${className}`}
        aria-label="Pip portrait"
      >
        <defs>
          <linearGradient id="bgPip" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#fff9e8" />
            <stop offset="100%" stopColor="#f9e2b3" />
          </linearGradient>
        </defs>
        <rect width="96" height="96" fill="url(#bgPip)" />
        <circle cx="48" cy="45" r="32" fill="#ffffff" opacity="0.6" />
        {/* Shoulders / plaid shirt & overalls */}
        <path d="M18 96 C20 71 32 65 48 65 C64 65 76 71 78 96 Z" fill="#e87a4a" />
        <path d="M32 70 L64 70 L66 96 L30 96 Z" fill="#3a6c94" />
        <rect x="33" y="66" width="8" height="14" rx="2" fill="#3a6c94" />
        <rect x="55" y="66" width="8" height="14" rx="2" fill="#3a6c94" />
        <circle cx="37" cy="74" r="2.2" fill="#f5b83d" />
        <circle cx="59" cy="74" r="2.2" fill="#f5b83d" />
        {/* Neck */}
        <rect x="42" y="57" width="12" height="12" rx="4" fill="#d99d73" />
        {/* Pencil behind ear */}
        <rect x="65" y="34" width="4" height="18" rx="1" transform="rotate(24 67 43)" fill="#f5b83d" />
        {/* Face */}
        <ellipse cx="48" cy="45" rx="18" ry="18.5" fill="#e6ae84" />
        {/* Ears */}
        <circle cx="30" cy="46" r="4" fill="#d99d73" />
        <circle cx="66" cy="46" r="4" fill="#d99d73" />
        {/* Curly hair tuft */}
        <circle cx="31" cy="36" r="6" fill="#4f3322" />
        <circle cx="65" cy="36" r="6" fill="#4f3322" />
        {/* Builder cap / helmet */}
        <path d="M26 35 C27 16 69 16 70 35 Z" fill="#f2b224" />
        <rect x="23" y="32" width="50" height="7" rx="3.5" fill="#d9950f" />
        <rect x="44" y="18" width="8" height="14" rx="3" fill="#ffd15c" />
        {/* Freckles */}
        <circle cx="36" cy="50" r="1.2" fill="#a86a42" opacity="0.55" />
        <circle cx="39" cy="51.5" r="1.1" fill="#a86a42" opacity="0.55" />
        <circle cx="57" cy="51.5" r="1.1" fill="#a86a42" opacity="0.55" />
        <circle cx="60" cy="50" r="1.2" fill="#a86a42" opacity="0.55" />
        {/* Eyes */}
        <circle cx="40.5" cy="44" r="2.6" fill="#23303d" />
        <circle cx="55.5" cy="44" r="2.6" fill="#23303d" />
        <circle cx="41.4" cy="43" r="0.9" fill="#ffffff" />
        <circle cx="56.4" cy="43" r="0.9" fill="#ffffff" />
        {/* Brows */}
        <path d="M36 39.5 Q40.5 37 44.5 39.5" stroke="#4f3322" strokeWidth="2.2" strokeLinecap="round" fill="none" />
        <path d="M51.5 39.5 Q55.5 37 60 39.5" stroke="#4f3322" strokeWidth="2.2" strokeLinecap="round" fill="none" />
        {/* Cheerful open smile */}
        <path d="M40 52 Q48 61 56 52 Z" fill="#ffffff" stroke="#7d462b" strokeWidth="1.5" />
      </svg>
    );
  }

  // Mira — bright cartographer & puzzle researcher with beret/bob, scarf, round glasses
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 96 96"
      className={`shrink-0 rounded-2xl border-2 border-[#d6cbb7] bg-[#e2f1fc] shadow-sm ${className}`}
      aria-label="Mira portrait"
    >
      <defs>
        <linearGradient id="bgMira" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#f0f8ff" />
          <stop offset="100%" stopColor="#c7e4fa" />
        </linearGradient>
      </defs>
      <rect width="96" height="96" fill="url(#bgMira)" />
      <circle cx="48" cy="44" r="32" fill="#ffffff" opacity="0.6" />
      {/* Hair back bob */}
      <path d="M24 38 C22 22 74 22 72 38 L74 62 C70 67 64 68 62 62 L34 62 C32 68 26 67 22 62 Z" fill="#2c3e52" />
      {/* Shoulders / teal coat */}
      <path d="M18 96 C20 72 32 66 48 66 C64 66 76 72 78 96 Z" fill="#2a85d8" />
      {/* Cream scarf */}
      <path d="M32 66 Q48 76 64 66 L62 76 Q48 84 34 76 Z" fill="#fbf7ee" />
      <path d="M53 73 L61 92 L52 92 L47 75 Z" fill="#efe4ce" />
      {/* Neck */}
      <rect x="42" y="57" width="12" height="12" rx="4" fill="#f3c7a9" />
      {/* Face */}
      <ellipse cx="48" cy="44" rx="18" ry="19" fill="#fad3b8" />
      {/* Bangs */}
      <path d="M28 38 C32 24 64 24 68 38 C59 31 44 29 30 39 Z" fill="#34495e" />
      {/* Cartographer beret */}
      <ellipse cx="46" cy="24" rx="22" ry="9" transform="rotate(-10 46 24)" fill="#1ca97a" />
      <circle cx="44" cy="15" r="3" fill="#107150" />
      <circle cx="58" cy="23" r="3" fill="#f5b83d" />
      {/* Cheeks */}
      <ellipse cx="36.5" cy="50" rx="3.8" ry="2" fill="#e87a6a" opacity="0.3" />
      <ellipse cx="59.5" cy="50" rx="3.8" ry="2" fill="#e87a6a" opacity="0.3" />
      {/* Glasses */}
      <circle cx="40" cy="44" r="6" fill="#ffffff" fillOpacity="0.2" stroke="#1f2a36" strokeWidth="1.9" />
      <circle cx="56" cy="44" r="6" fill="#ffffff" fillOpacity="0.2" stroke="#1f2a36" strokeWidth="1.9" />
      <line x1="46" y1="44" x2="50" y2="44" stroke="#1f2a36" strokeWidth="1.9" />
      {/* Eyes */}
      <circle cx="40" cy="44" r="2.3" fill="#1f2a36" />
      <circle cx="56" cy="44" r="2.3" fill="#1f2a36" />
      <circle cx="41" cy="43" r="0.8" fill="#ffffff" />
      <circle cx="57" cy="43" r="0.8" fill="#ffffff" />
      {/* Warm smile */}
      <path d="M43 54 Q48 58.5 53 54" stroke="#8a4d3b" strokeWidth="2" strokeLinecap="round" fill="none" />
    </svg>
  );
};
