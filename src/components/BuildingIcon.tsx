import React from 'react';

interface BuildingIconProps {
  defId: string;
  color: string;
  roofColor: string;
  className?: string;
}

const INK = '#2B211B';

/**
 * Handcrafted miniature storybook-woodblock SVG architectural thumbnails
 * for every item in Harborleaf's 28-item catalog.
 */
export const BuildingIcon: React.FC<BuildingIconProps> = ({
  defId,
  color,
  roofColor,
  className = 'h-10 w-10',
}) => {
  const renderArt = () => {
    switch (defId) {
      case 'cottage':
        return (
          <>
            <ellipse cx="24" cy="39" rx="16" ry="5" fill="#74A859" opacity="0.45" />
            <rect x="11" y="22" width="26" height="16" rx="1.5" fill={color} stroke={INK} strokeWidth="1.8" />
            <rect x="30" y="10" width="5" height="9" fill="#B68B6B" stroke={INK} strokeWidth="1.6" />
            <polygon points="7,23 24,10 41,23" fill={roofColor} stroke={INK} strokeWidth="1.8" strokeLinejoin="round" />
            <rect x="20" y="28" width="8" height="10" rx="1" fill="#7C4D30" stroke={INK} strokeWidth="1.5" />
            <rect x="13.5" y="26" width="4.5" height="4.5" fill="#FFE6A3" stroke={INK} strokeWidth="1.2" />
            <rect x="30" y="26" width="4.5" height="4.5" fill="#FFE6A3" stroke={INK} strokeWidth="1.2" />
          </>
        );
      case 'windmill':
        return (
          <>
            <ellipse cx="24" cy="40" rx="17" ry="4.5" fill="#74A859" opacity="0.48" />
            <polygon points="15,39 19,17 29,17 33,39" fill={color} stroke={INK} strokeWidth="1.8" strokeLinejoin="round" />
            <polygon points="17,18 24,9 31,18" fill={roofColor} stroke={INK} strokeWidth="1.8" strokeLinejoin="round" />
            <line x1="11" y1="8" x2="37" y2="30" stroke="#7A4F2B" strokeWidth="2.4" strokeLinecap="round" />
            <line x1="35" y1="7" x2="13" y2="31" stroke="#7A4F2B" strokeWidth="2.4" strokeLinecap="round" />
            <polygon points="12,9 18,14 14,17 9,12" fill="#FBF4E4" stroke={INK} strokeWidth="1.1" />
            <polygon points="36,29 30,24 34,21 39,26" fill="#FBF4E4" stroke={INK} strokeWidth="1.1" />
            <polygon points="34,8 29,14 33,17 37,11" fill="#FBF4E4" stroke={INK} strokeWidth="1.1" />
            <polygon points="14,30 19,24 15,21 11,27" fill="#FBF4E4" stroke={INK} strokeWidth="1.1" />
            <circle cx="24" cy="19" r="3" fill="#D79B2D" stroke={INK} strokeWidth="1.5" />
          </>
        );
      case 'bakery':
        return (
          <>
            <ellipse cx="24" cy="39" rx="16" ry="5" fill="#C9B798" opacity="0.55" />
            <rect x="9" y="19" width="30" height="19" rx="1.5" fill={color} stroke={INK} strokeWidth="1.8" />
            <polygon points="7,20 11,11 37,11 41,20" fill={roofColor} stroke={INK} strokeWidth="1.8" strokeLinejoin="round" />
            {/* Striped awning */}
            <path d="M8,24 L40,24 L37,29 L11,29 Z" fill="#C75B43" stroke={INK} strokeWidth="1.4" strokeLinejoin="round" />
            <line x1="16" y1="24" x2="15" y2="29" stroke="#FFF6E5" strokeWidth="3" />
            <line x1="24" y1="24" x2="24" y2="29" stroke="#FFF6E5" strokeWidth="3" />
            <line x1="32" y1="24" x2="33" y2="29" stroke="#FFF6E5" strokeWidth="3" />
            <rect x="13" y="30" width="9" height="6" rx="0.8" fill="#FFE6A3" stroke={INK} strokeWidth="1.2" />
            <rect x="27" y="30" width="7" height="8" rx="1" fill="#6F4529" stroke={INK} strokeWidth="1.3" />
            <path d="M24,6 C22,8 26,8 24,10" stroke="#A69580" strokeWidth="1.5" fill="none" strokeLinecap="round" />
          </>
        );
      case 'market':
        return (
          <>
            <ellipse cx="24" cy="39" rx="18" ry="5" fill="#C7B69A" opacity="0.55" />
            <rect x="7" y="21" width="34" height="16" rx="1.5" fill={color} stroke={INK} strokeWidth="1.8" />
            <polygon points="5,22 10,12 38,12 43,22" fill={roofColor} stroke={INK} strokeWidth="1.8" strokeLinejoin="round" />
            <line x1="15" y1="12" x2="13" y2="22" stroke="#FAF3E3" strokeWidth="3" />
            <line x1="24" y1="12" x2="24" y2="22" stroke="#FAF3E3" strokeWidth="3" />
            <line x1="33" y1="12" x2="35" y2="22" stroke="#FAF3E3" strokeWidth="3" />
            <rect x="11" y="28" width="9" height="7" fill="#E6A93B" stroke={INK} strokeWidth="1.3" />
            <rect x="22" y="29" width="7" height="8" fill="#5D3D27" stroke={INK} strokeWidth="1.3" />
            <rect x="31" y="28" width="7" height="7" fill="#74A859" stroke={INK} strokeWidth="1.3" />
          </>
        );
      case 'workshop':
        return (
          <>
            <ellipse cx="24" cy="39" rx="17" ry="4.8" fill="#C9B89D" opacity="0.55" />
            <rect x="8" y="18" width="32" height="19" rx="1.2" fill={color} stroke={INK} strokeWidth="1.8" />
            <line x1="18" y1="18" x2="18" y2="37" stroke="#6B4D33" strokeWidth="1.6" />
            <line x1="30" y1="18" x2="30" y2="37" stroke="#6B4D33" strokeWidth="1.6" />
            <line x1="8" y1="27" x2="40" y2="27" stroke="#6B4D33" strokeWidth="1.6" />
            <polygon points="6,19 24,8 42,19" fill={roofColor} stroke={INK} strokeWidth="1.8" strokeLinejoin="round" />
            <rect x="21" y="28" width="6" height="9" fill="#6F4529" stroke={INK} strokeWidth="1.3" />
            <circle cx="13" cy="22.5" r="2.6" fill="#FFD97D" stroke={INK} strokeWidth="1.2" />
            <circle cx="35" cy="22.5" r="2.6" fill="#FFD97D" stroke={INK} strokeWidth="1.2" />
          </>
        );
      case 'town_hall':
        return (
          <>
            <ellipse cx="24" cy="40" rx="18" ry="4.5" fill="#C9B99F" opacity="0.5" />
            <rect x="8" y="22" width="32" height="16" fill={color} stroke={INK} strokeWidth="1.7" />
            <rect x="18" y="10" width="12" height="28" fill={color} stroke={INK} strokeWidth="1.7" />
            <polygon points="16,11 24,3 32,11" fill={roofColor} stroke={INK} strokeWidth="1.7" strokeLinejoin="round" />
            <polygon points="6,23 18,16 18,23" fill={roofColor} stroke={INK} strokeWidth="1.5" strokeLinejoin="round" />
            <polygon points="30,23 30,16 42,23" fill={roofColor} stroke={INK} strokeWidth="1.5" strokeLinejoin="round" />
            <circle cx="24" cy="17" r="3.6" fill="#FFF7DF" stroke={INK} strokeWidth="1.4" />
            <line x1="24" y1="17" x2="24" y2="14.8" stroke={INK} strokeWidth="1.2" strokeLinecap="round" />
            <line x1="24" y1="17" x2="26.2" y2="17" stroke={INK} strokeWidth="1.2" strokeLinecap="round" />
            <path d="M21,38 L21,31 A3,3 0 0 1 27,31 L27,38 Z" fill="#5D3D27" stroke={INK} strokeWidth="1.3" />
          </>
        );
      case 'observatory':
        return (
          <>
            <ellipse cx="24" cy="40" rx="17" ry="4.8" fill="#BFAf95" opacity="0.5" />
            <rect x="10" y="23" width="28" height="15" rx="2" fill={color} stroke={INK} strokeWidth="1.8" />
            <path d="M11,23 A13,13 0 0 1 37,23 Z" fill={roofColor} stroke={INK} strokeWidth="1.8" />
            <line x1="24" y1="10" x2="31" y2="4" stroke="#D79B2D" strokeWidth="2.6" strokeLinecap="round" />
            <circle cx="32" cy="3.5" r="2" fill="#FFF0B8" stroke={INK} strokeWidth="1" />
            <path d="M24,10 L24,23" stroke="#E8F4FA" strokeWidth="1.8" opacity="0.55" />
            <rect x="20" y="29" width="8" height="9" rx="1" fill="#4E3B2B" stroke={INK} strokeWidth="1.4" />
            <circle cx="15" cy="29" r="2.2" fill="#FFE6A3" stroke={INK} strokeWidth="1.1" />
            <circle cx="33" cy="29" r="2.2" fill="#FFE6A3" stroke={INK} strokeWidth="1.1" />
          </>
        );
      case 'townhouse':
        return (
          <>
            <ellipse cx="24" cy="40" rx="13" ry="4.2" fill="#74A859" opacity="0.4" />
            <rect x="13" y="14" width="22" height="25" rx="1" fill={color} stroke={INK} strokeWidth="1.8" />
            <polygon points="10,15 24,5 38,15" fill={roofColor} stroke={INK} strokeWidth="1.8" strokeLinejoin="round" />
            <rect x="16" y="17" width="5" height="5" fill="#FFE6A3" stroke={INK} strokeWidth="1.2" />
            <rect x="27" y="17" width="5" height="5" fill="#FFE6A3" stroke={INK} strokeWidth="1.2" />
            <rect x="16" y="26" width="5" height="5" fill="#FFE6A3" stroke={INK} strokeWidth="1.2" />
            <rect x="27" y="29" width="6" height="10" fill="#73452A" stroke={INK} strokeWidth="1.3" />
          </>
        );
      case 'beach_bungalow':
        return (
          <>
            <ellipse cx="24" cy="39" rx="17" ry="4.8" fill="#E3C88E" opacity="0.7" />
            <rect x="9" y="34" width="30" height="4" fill="#B68A5B" stroke={INK} strokeWidth="1.4" />
            <rect x="12" y="21" width="24" height="13" fill={color} stroke={INK} strokeWidth="1.7" />
            <polygon points="6,22 24,11 42,22" fill={roofColor} stroke={INK} strokeWidth="1.8" strokeLinejoin="round" />
            <rect x="15" y="24" width="6" height="5" fill="#BEE9F5" stroke={INK} strokeWidth="1.2" />
            <rect x="25" y="24" width="7" height="10" fill="#7C5231" stroke={INK} strokeWidth="1.3" />
          </>
        );
      case 'alpine_chalet':
        return (
          <>
            <ellipse cx="24" cy="40" rx="16" ry="4.6" fill="#5D8750" opacity="0.45" />
            <rect x="12" y="24" width="24" height="14" fill={color} stroke={INK} strokeWidth="1.8" />
            <polygon points="6,29 24,7 42,29" fill={roofColor} stroke={INK} strokeWidth="1.8" strokeLinejoin="round" />
            <polyline points="12,21 24,7 36,21" fill="none" stroke="#FFFBF2" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
            <rect x="19" y="29" width="10" height="9" fill="#4D311E" stroke={INK} strokeWidth="1.3" />
            <polygon points="20,21 24,16 28,21" fill="#FFE6A3" stroke={INK} strokeWidth="1.2" />
          </>
        );
      case 'country_manor':
        return (
          <>
            <ellipse cx="24" cy="40" rx="18" ry="4.6" fill="#74A859" opacity="0.45" />
            <rect x="7" y="20" width="34" height="18" fill={color} stroke={INK} strokeWidth="1.7" />
            <rect x="33" y="8" width="5" height="11" fill="#9A8F82" stroke={INK} strokeWidth="1.4" />
            <polygon points="5,21 15,11 33,11 43,21" fill={roofColor} stroke={INK} strokeWidth="1.8" strokeLinejoin="round" />
            <line x1="17" y1="20" x2="17" y2="38" stroke="#6B4D33" strokeWidth="1.5" />
            <line x1="31" y1="20" x2="31" y2="38" stroke="#6B4D33" strokeWidth="1.5" />
            <rect x="21" y="27" width="6" height="11" fill="#6D3F26" stroke={INK} strokeWidth="1.3" />
            <rect x="10" y="25" width="4.5" height="4.5" fill="#FFE6A3" stroke={INK} strokeWidth="1.1" />
            <rect x="33.5" y="25" width="4.5" height="4.5" fill="#FFE6A3" stroke={INK} strokeWidth="1.1" />
          </>
        );
      case 'lumber_mill':
        return (
          <>
            <ellipse cx="24" cy="40" rx="18" ry="4.6" fill="#A08B68" opacity="0.5" />
            <rect x="7" y="20" width="24" height="17" fill={color} stroke={INK} strokeWidth="1.8" />
            <polygon points="5,21 19,11 33,21" fill={roofColor} stroke={INK} strokeWidth="1.8" strokeLinejoin="round" />
            <circle cx="19" cy="28" r="6" fill="#D5DADE" stroke={INK} strokeWidth="1.5" />
            <circle cx="19" cy="28" r="2" fill="#8C5F34" />
            {/* Stacked logs */}
            <circle cx="35" cy="34" r="3" fill="#9A683B" stroke={INK} strokeWidth="1.2" />
            <circle cx="40" cy="34" r="3" fill="#87572E" stroke={INK} strokeWidth="1.2" />
            <circle cx="37.5" cy="29" r="3" fill="#B57E4C" stroke={INK} strokeWidth="1.2" />
          </>
        );
      case 'textile_mill':
        return (
          <>
            <ellipse cx="24" cy="40" rx="18" ry="4.6" fill="#BFB39E" opacity="0.52" />
            <rect x="7" y="17" width="34" height="21" fill={color} stroke={INK} strokeWidth="1.7" />
            <polygon points="7,17 15,10 15,17 24,10 24,17 33,10 33,17 41,17" fill={roofColor} stroke={INK} strokeWidth="1.5" strokeLinejoin="round" />
            <rect x="11" y="23" width="5" height="7" rx="2.5" fill="#B7D7E8" stroke={INK} strokeWidth="1.2" />
            <rect x="20" y="23" width="5" height="7" rx="2.5" fill="#B7D7E8" stroke={INK} strokeWidth="1.2" />
            <rect x="30" y="28" width="8" height="10" fill="#6F4F35" stroke={INK} strokeWidth="1.3" />
          </>
        );
      case 'brick_factory':
        return (
          <>
            <ellipse cx="24" cy="40" rx="18" ry="4.6" fill="#B09E8B" opacity="0.5" />
            <rect x="33" y="5" width="6" height="24" fill="#9E4B39" stroke={INK} strokeWidth="1.6" />
            <circle cx="36" cy="3.5" r="2.2" fill="#E6DFD5" opacity="0.85" />
            <rect x="7" y="19" width="28" height="19" fill={color} stroke={INK} strokeWidth="1.8" />
            <polygon points="7,19 16,12 16,19 25,12 25,19 35,19" fill={roofColor} stroke={INK} strokeWidth="1.6" strokeLinejoin="round" />
            <path d="M13,38 L13,29 A5,5 0 0 1 23,29 L23,38 Z" fill="#F29E38" stroke={INK} strokeWidth="1.4" />
          </>
        );
      case 'steel_foundry':
        return (
          <>
            <ellipse cx="24" cy="40" rx="18" ry="4.6" fill="#969A9E" opacity="0.5" />
            <rect x="12" y="6" width="5.5" height="20" fill="#4A525B" stroke={INK} strokeWidth="1.5" />
            <rect x="29" y="6" width="5.5" height="20" fill="#4A525B" stroke={INK} strokeWidth="1.5" />
            <rect x="7" y="20" width="34" height="18" fill={color} stroke={INK} strokeWidth="1.8" />
            <polygon points="5,20 24,13 43,20" fill={roofColor} stroke={INK} strokeWidth="1.6" strokeLinejoin="round" />
            <rect x="17" y="27" width="14" height="11" fill="#F08A24" stroke={INK} strokeWidth="1.5" />
            <rect x="20" y="30" width="8" height="8" fill="#FFD36B" />
            <line x1="38" y1="20" x2="43" y2="12" stroke="#D79B2D" strokeWidth="2.4" strokeLinecap="round" />
          </>
        );
      case 'grand_villa':
        return (
          <>
            <ellipse cx="24" cy="40" rx="18" ry="4.8" fill="#E3DAC6" opacity="0.65" />
            <rect x="8" y="17" width="32" height="17" fill={color} stroke={INK} strokeWidth="1.7" />
            <polygon points="6,18 24,9 42,18" fill={roofColor} stroke={INK} strokeWidth="1.7" strokeLinejoin="round" />
            <rect x="11" y="32" width="26" height="6" rx="2" fill="#3CA2C9" stroke={INK} strokeWidth="1.4" />
            <path d="M21,32 L21,25 A3,3 0 0 1 27,25 L27,32 Z" fill="#5D3D27" stroke={INK} strokeWidth="1.2" />
            <circle cx="14" cy="24" r="2.2" fill="#FFE6A3" stroke={INK} strokeWidth="1.1" />
            <circle cx="34" cy="24" r="2.2" fill="#FFE6A3" stroke={INK} strokeWidth="1.1" />
          </>
        );
      case 'glasshouse':
        return (
          <>
            <ellipse cx="24" cy="40" rx="17" ry="4.6" fill="#74A859" opacity="0.55" />
            <path d="M8,36 L8,21 A16,13 0 0 1 40,21 L40,36 Z" fill={color} stroke={INK} strokeWidth="1.7" />
            <path d="M24,8 L24,36 M15,12 L15,36 M33,12 L33,36 M8,24 L40,24" stroke={roofColor} strokeWidth="1.5" />
            <circle cx="18" cy="31" r="4" fill="#469156" opacity="0.7" />
            <circle cx="30" cy="30" r="4.5" fill="#357A45" opacity="0.72" />
          </>
        );
      case 'crystal_hotel':
        return (
          <>
            <ellipse cx="24" cy="41" rx="16" ry="4.2" fill="#BDB9AF" opacity="0.5" />
            <rect x="12" y="8" width="24" height="31" rx="1.5" fill={color} stroke={INK} strokeWidth="1.8" />
            <rect x="10" y="6" width="28" height="4" rx="1" fill={roofColor} stroke={INK} strokeWidth="1.5" />
            <line x1="18" y1="10" x2="18" y2="39" stroke="#5A8FB0" strokeWidth="1.2" />
            <line x1="24" y1="10" x2="24" y2="39" stroke="#5A8FB0" strokeWidth="1.2" />
            <line x1="30" y1="10" x2="30" y2="39" stroke="#5A8FB0" strokeWidth="1.2" />
            <rect x="15" y="31" width="18" height="4" fill="#D79B2D" stroke={INK} strokeWidth="1.3" />
          </>
        );
      case 'yacht_club':
        return (
          <>
            <ellipse cx="24" cy="38" rx="18" ry="5.5" fill="#2C7F9E" opacity="0.75" />
            <rect x="9" y="18" width="24" height="14" fill={color} stroke={INK} strokeWidth="1.7" />
            <polygon points="7,19 21,11 35,19" fill={roofColor} stroke={INK} strokeWidth="1.7" strokeLinejoin="round" />
            <polygon points="22,35 39,35 36,39 25,39" fill="#FFFBF0" stroke={INK} strokeWidth="1.3" />
            <polygon points="31,34 31,21 39,32" fill="#F2E7D0" stroke={INK} strokeWidth="1.2" />
          </>
        );
      case 'road_cobble':
        return (
          <>
            <polygon points="24,10 42,24 24,38 6,24" fill={color} stroke={INK} strokeWidth="1.8" strokeLinejoin="round" />
            <polygon points="16,22 24,17 31,22 23,27" fill="#B5AB9A" stroke="#7A7060" strokeWidth="1" />
            <polygon points="19,28 27,24 33,28 25,32" fill="#D7CEBD" stroke="#7A7060" strokeWidth="1" />
          </>
        );
      case 'road_garden':
        return (
          <>
            <polygon points="24,10 42,24 24,38 6,24" fill={roofColor} stroke={INK} strokeWidth="1.8" strokeLinejoin="round" />
            <polygon points="24,15 36,24 24,33 12,24" fill={color} stroke="#9E917B" strokeWidth="1.2" />
            <circle cx="14" cy="18" r="2.2" fill="#F39AB8" />
            <circle cx="34" cy="30" r="2.2" fill="#F5B83D" />
          </>
        );
      case 'road_bridge':
        return (
          <>
            <ellipse cx="24" cy="33" rx="18" ry="6" fill="#2C7F9E" opacity="0.8" />
            <path d="M6,26 Q24,10 42,26 L42,32 Q24,19 6,32 Z" fill={color} stroke={INK} strokeWidth="1.8" strokeLinejoin="round" />
            <path d="M6,22 Q24,6 42,22" fill="none" stroke={roofColor} strokeWidth="2.4" strokeLinecap="round" />
          </>
        );
      case 'cherry_park':
        return (
          <>
            <ellipse cx="24" cy="38" rx="16" ry="5" fill={color} stroke={INK} strokeWidth="1.4" />
            <path d="M23,36 L23,21 M25,36 L25,22" stroke="#6B442A" strokeWidth="3.2" strokeLinecap="round" />
            <circle cx="24" cy="18" r="9.5" fill={roofColor} stroke={INK} strokeWidth="1.6" />
            <circle cx="16" cy="21" r="6" fill="#F7B7CD" stroke={INK} strokeWidth="1.3" />
            <circle cx="32" cy="20" r="6.2" fill="#E87DA5" stroke={INK} strokeWidth="1.3" />
          </>
        );
      case 'fountain_plaza':
        return (
          <>
            <ellipse cx="24" cy="33" rx="17" ry="8" fill={color} stroke={INK} strokeWidth="1.6" />
            <ellipse cx="24" cy="31" rx="12" ry="5.5" fill={roofColor} stroke={INK} strokeWidth="1.4" />
            <rect x="22" y="18" width="4" height="12" fill="#EDE6D8" stroke={INK} strokeWidth="1.3" />
            <path d="M24,18 Q16,13 15,29 M24,18 Q32,13 33,29" fill="none" stroke="#E4F7FF" strokeWidth="2" strokeLinecap="round" />
            <circle cx="24" cy="16" r="2.2" fill="#FFFFFF" />
          </>
        );
      case 'pond':
        return (
          <>
            <ellipse cx="24" cy="26" rx="18" ry="11" fill={roofColor} stroke={INK} strokeWidth="1.5" />
            <ellipse cx="24" cy="26" rx="14" ry="8" fill={color} stroke="#1B5D7A" strokeWidth="1.4" />
            <circle cx="18" cy="25" r="3.4" fill="#6EC274" stroke="#2D6E35" strokeWidth="1" />
            <circle cx="29" cy="28" r="2.9" fill="#6EC274" stroke="#2D6E35" strokeWidth="1" />
            <circle cx="18" cy="24" r="1.4" fill="#F7B7CD" />
          </>
        );
      case 'river_tile':
        return (
          <>
            <polygon points="24,10 42,24 24,38 6,24" fill={color} stroke="#1D5A75" strokeWidth="1.8" strokeLinejoin="round" />
            <path d="M14,22 Q20,18 26,22 T36,22" fill="none" stroke={roofColor} strokeWidth="2" strokeLinecap="round" />
            <path d="M12,28 Q19,24 27,28" fill="none" stroke="#FFFFFF" strokeWidth="1.6" strokeLinecap="round" opacity="0.8" />
          </>
        );
      case 'pine_grove':
        return (
          <>
            <ellipse cx="24" cy="39" rx="16" ry="4.5" fill={color} opacity="0.6" />
            <rect x="22" y="31" width="4" height="7" fill="#6B442A" />
            <polygon points="10,33 17,15 24,33" fill={roofColor} stroke={INK} strokeWidth="1.4" strokeLinejoin="round" />
            <polygon points="24,34 31,18 38,34" fill={roofColor} stroke={INK} strokeWidth="1.4" strokeLinejoin="round" />
            <polygon points="16,32 24,8 32,32" fill={color} stroke={INK} strokeWidth="1.6" strokeLinejoin="round" />
          </>
        );
      case 'flower_bed':
        return (
          <>
            <polygon points="24,16 40,26 24,36 8,26" fill={color} stroke="#6B442A" strokeWidth="2" strokeLinejoin="round" />
            <circle cx="19" cy="23" r="3" fill={roofColor} stroke={INK} strokeWidth="0.9" />
            <circle cx="29" cy="24" r="3" fill="#B785E0" stroke={INK} strokeWidth="0.9" />
            <circle cx="24" cy="29" r="3" fill="#E86A8C" stroke={INK} strokeWidth="0.9" />
            <circle cx="24" cy="22" r="2.2" fill="#FFF2B2" />
          </>
        );
      default:
        return (
          <>
            <rect x="10" y="18" width="28" height="20" rx="2" fill={color} stroke={INK} strokeWidth="1.8" />
            <polygon points="7,19 24,8 41,19" fill={roofColor} stroke={INK} strokeWidth="1.8" strokeLinejoin="round" />
          </>
        );
    }
  };

  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
      {renderArt()}
    </svg>
  );
};
