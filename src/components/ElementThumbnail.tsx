import React, { useId } from 'react';
import { ResolvedThemePalette, lerpColor } from '../services/themeRenderer';

interface ElementThumbnailProps {
  type: string;
  customImg?: string;
  size?: number;
  className?: string;
  themePalette?: ResolvedThemePalette;
}

export const ElementThumbnail: React.FC<ElementThumbnailProps> = ({
  type,
  customImg,
  size = 24,
  className = '',
  themePalette,
}) => {
  const gradUid = useId().replace(/:/g, '');
  const iceGradId = `iceGrad_${gradUid}`;
  const lavaGradId = `lavaGrad_${gradUid}`;
  const pal = themePalette;
  const isPaper = pal?.name === 'Paper';

  const groundFill = isPaper ? '#d1d5db' : (pal?.groundColor || '#573d2a');
  const groundDark = isPaper ? '#6b7280' : (pal ? lerpColor(groundFill, '#090d16', 0.34) : '#382618');
  const groundRim = isPaper ? '#f3f4f6' : (pal ? lerpColor(groundFill, '#ffffff', 0.18) : '#78553a');
  const grassTop = isPaper ? '#ffffff' : (pal?.grassTopColor || '#22c55e');
  const grassHi = isPaper ? '#e5e7eb' : (pal?.grassHighlight || '#4ade80');
  const grassBorder = isPaper ? '#111827' : 'none';

  const platFill = isPaper ? '#ffffff' : (pal?.platformColor || '#b45309');
  const platHi = isPaper ? '#d1d5db' : (pal?.platformHighlight || '#d97706');
  const platStroke = isPaper ? '#111827' : (pal ? lerpColor(platFill, '#090d16', 0.4) : '#78350f');

  const themeAccent = isPaper ? '#111827' : (pal?.accentColor || '#38bdf8');
  const movingTrack = isPaper ? '#64748b' : (pal ? lerpColor('#38bdf8', themeAccent, 0.35) : '#38bdf8');
  const movingBody = isPaper ? '#ffffff' : (pal ? lerpColor('#0284c7', platFill, 0.25) : '#0284c7');
  const movingStroke = isPaper ? '#111827' : (pal ? lerpColor('#7dd3fc', platHi, 0.3) : '#7dd3fc');
  const movingHi = isPaper ? '#e5e7eb' : (pal ? lerpColor('#bae6fd', grassHi, 0.25) : '#bae6fd');

  const foliageBase = isPaper ? '#e5e7eb' : (pal?.grassTopColor || '#22c55e');
  const foliageLight = isPaper ? '#ffffff' : (pal?.grassHighlight || '#4ade80');
  const foliageDark = isPaper ? '#9ca3af' : (pal ? lerpColor(foliageBase, '#090d16', 0.34) : '#16a34a');
  const woodDark = isPaper ? '#1f2937' : (pal ? lerpColor(platFill, '#1c1209', 0.28) : '#78350f');
  const woodMid = isPaper ? '#9ca3af' : (pal?.platformColor || '#b45309');
  const woodLight = isPaper ? '#e5e7eb' : (pal?.platformHighlight || '#d97706');

  const stoneFill = isPaper ? '#e5e7eb' : (pal ? lerpColor('#64748b', groundFill, 0.25) : '#64748b');
  const stoneStroke = isPaper ? '#111827' : (pal ? lerpColor('#1e293b', groundFill, 0.35) : '#1e293b');
  const stoneMortar = isPaper ? '#6b7280' : (pal ? lerpColor('#334155', groundFill, 0.3) : '#334155');
  const crumbleFill = isPaper ? '#d1d5db' : (pal ? lerpColor('#78716c', groundFill, 0.32) : '#78716c');
  const crumbleTop = isPaper ? '#ffffff' : (pal ? lerpColor('#a8a29e', groundRim, 0.3) : '#a8a29e');
  const crumbleStroke = isPaper ? '#111827' : '#44403c';

  const waterFill = isPaper ? '#e5e7eb' : (pal ? lerpColor('#0ea5e9', themeAccent, 0.16) : '#0ea5e9');
  const waterStroke = isPaper ? '#111827' : '#7dd3fc';
  const waterWave = isPaper ? '#374151' : '#e0f2fe';

  const flowerStemA = isPaper ? '#374151' : foliageBase;
  const flowerStemB = isPaper ? '#6b7280' : foliageLight;
  const flowerPetalA = isPaper ? '#d1d5db' : (pal ? lerpColor('#f472b6', themeAccent, 0.45) : '#f472b6');
  const flowerPetalB = isPaper ? '#ffffff' : (pal ? lerpColor('#38bdf8', foliageLight, 0.45) : '#38bdf8');
  const flowerCenter = isPaper ? '#111827' : '#fef08a';

  const rockBody = isPaper ? '#d1d5db' : (pal ? lerpColor('#475569', groundFill, 0.28) : '#475569');
  const rockStroke = isPaper ? '#111827' : '#1e293b';

  const thumbBackdropStyle: React.CSSProperties = {
    width: size,
    height: size,
    ...(isPaper
      ? { background: '#f6f4ee', borderColor: 'rgba(17, 24, 39, 0.28)' }
      : pal
      ? {
          background: `linear-gradient(180deg, ${lerpColor(pal.skyTop, '#000000', 0.22)} 0%, ${lerpColor(pal.skyBottom, '#000000', 0.28)} 100%)`,
          borderColor: 'rgba(255, 255, 255, 0.2)',
        }
      : {}),
  };

  // If custom addon element with uploaded/drawn image
  if (customImg) {
    return (
      <div
        className={`relative shrink-0 rounded-md overflow-hidden bg-black/40 border border-white/20 flex items-center justify-center p-0.5 ${className}`}
        style={thumbBackdropStyle}
      >
        <img
          src={customImg}
          alt={type}
          className={`w-full h-full object-contain ${isPaper ? 'grayscale contrast-125 brightness-105' : ''}`}
        />
      </div>
    );
  }

  return (
    <div
      className={`relative shrink-0 rounded-md overflow-hidden shadow-sm flex items-center justify-center border border-white/15 bg-black/40 ${isPaper ? 'grayscale contrast-125' : ''} ${className}`}
      style={thumbBackdropStyle}
    >
      {type === 'grass' && (
        <svg viewBox="0 0 24 24" className="w-full h-full">
          {/* Earth base */}
          <rect x="1" y="7" width="22" height="16" rx="1" fill={groundFill} stroke={grassBorder} strokeWidth={isPaper ? 0.9 : 0} />
          <rect x="4" y="12" width="3" height="3" fill={groundDark} />
          <rect x="14" y="15" width="4" height="3" fill={groundDark} />
          <rect x="9" y="18" width="3" height="3" fill={groundDark} />
          {/* Grass top */}
          <rect x="1" y="6" width="22" height="6" fill={grassTop} stroke={grassBorder} strokeWidth={isPaper ? 0.7 : 0} />
          {/* Grass tufts */}
          <polygon points="1,6 4,1 7,6" fill={grassHi} stroke={grassBorder} strokeWidth={isPaper ? 0.5 : 0} />
          <polygon points="7,6 10,2 13,6" fill={grassHi} stroke={grassBorder} strokeWidth={isPaper ? 0.5 : 0} />
          <polygon points="13,6 16,1 19,6" fill={grassHi} stroke={grassBorder} strokeWidth={isPaper ? 0.5 : 0} />
          <polygon points="18,6 21,3 23,6" fill={grassHi} stroke={grassBorder} strokeWidth={isPaper ? 0.5 : 0} />
        </svg>
      )}

      {type === 'ground' && (
        <svg viewBox="0 0 24 24" className="w-full h-full">
          {/* Dirt and stone block */}
          <rect x="1" y="1" width="22" height="22" rx="2" fill={groundFill} stroke={groundDark} strokeWidth="1" />
          <rect x="1" y="1" width="22" height="3" fill={groundRim} />
          <rect x="4" y="7" width="4" height="3" rx="0.5" fill={groundDark} />
          <rect x="13" y="6" width="5" height="4" rx="0.5" fill={groundDark} />
          <rect x="6" y="14" width="6" height="4" rx="0.5" fill={groundDark} />
          <rect x="15" y="13" width="4" height="3" rx="0.5" fill={groundDark} />
        </svg>
      )}

      {type === 'ice' && (
        <svg viewBox="0 0 24 24" className="w-full h-full">
          <defs>
            <linearGradient id={iceGradId} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#e0f2fe" />
              <stop offset="55%" stopColor="#7dd3fc" />
              <stop offset="100%" stopColor="#0284c7" />
            </linearGradient>
          </defs>
          <rect x="1" y="1" width="22" height="22" rx="2.5" fill={`url(#${iceGradId})`} stroke="#bae6fd" strokeWidth="1" />
          <rect x="1" y="1" width="22" height="4" rx="1.5" fill="#f0f9ff" fillOpacity="0.85" />
          <polygon points="4,19 10,6 13,6 7,19" fill="#ffffff" fillOpacity="0.45" />
          <polygon points="12,19 16,10 18,10 14,19" fill="#ffffff" fillOpacity="0.35" />
        </svg>
      )}

      {type === 'platform' && (
        <svg viewBox="0 0 24 24" className="w-full h-full">
          {/* Floating platform */}
          <rect x="1" y="8" width="22" height="8" rx="1.5" fill={platFill} stroke={platStroke} strokeWidth="1" />
          <rect x="1" y="8" width="22" height="2" fill={platHi} />
          <line x1="8" y1="10" x2="8" y2="16" stroke={platStroke} strokeWidth="1" />
          <line x1="16" y1="10" x2="16" y2="16" stroke={platStroke} strokeWidth="1" />
        </svg>
      )}

      {type === 'movingplatform' && (
        <svg viewBox="0 0 24 24" className="w-full h-full">
          {/* Dashed track */}
          <line x1="2" y1="12" x2="22" y2="12" stroke={movingTrack} strokeWidth="1.2" strokeDasharray="2 2" />
          {/* Moving platform bar */}
          <rect x="4" y="8" width="16" height="7" rx="2" fill={movingBody} stroke={movingStroke} strokeWidth="1" />
          <rect x="4" y="8" width="16" height="2" fill={movingHi} />
          {/* Directional arrows */}
          <polygon points="1,12 4,9.5 4,14.5" fill={movingTrack} />
          <polygon points="23,12 20,9.5 20,14.5" fill={movingTrack} />
        </svg>
      )}

      {type === 'fallingplatform' && (
        <svg viewBox="0 0 24 24" className="w-full h-full">
          {/* Suspended amber plank */}
          <rect x="2" y="5" width="20" height="6" rx="1.5" fill={pal ? lerpColor('#d97706', platFill, 0.35) : '#d97706'} stroke={isPaper ? '#111827' : '#fef3c7'} strokeWidth="0.9" />
          <rect x="2" y="5" width="20" height="2" fill={isPaper ? '#e5e7eb' : '#fbbf24'} />
          <circle cx="5.5" cy="8" r="1" fill="#78350f" />
          <circle cx="18.5" cy="8" r="1" fill="#78350f" />
          {/* Downward chevrons */}
          <polyline points="8,14 12,17.5 16,14" fill="none" stroke={isPaper ? '#374151' : '#f59e0b'} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
          <polyline points="9,18.5 12,21.5 15,18.5" fill="none" stroke={isPaper ? '#6b7280' : '#fbbf24'} strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      )}

      {type === 'crumble' && (
        <svg viewBox="0 0 24 24" className="w-full h-full">
          {/* Cracked stone block */}
          <rect x="2" y="3" width="20" height="18" rx="2" fill={crumbleFill} stroke={crumbleStroke} strokeWidth="1.2" />
          <rect x="2" y="3" width="20" height="3" fill={crumbleTop} />
          {/* Fracture cracks */}
          <polyline points="11,3 9,9 13,13 10,21" fill="none" stroke="#1c1917" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
          <polyline points="9,9 4,12" fill="none" stroke="#1c1917" strokeWidth="1.1" strokeLinecap="round" />
          <polyline points="13,13 19,11" fill="none" stroke="#1c1917" strokeWidth="1.1" strokeLinecap="round" />
        </svg>
      )}

      {type === 'spike' && (
        <svg viewBox="0 0 24 24" className="w-full h-full">
          {/* Sharp metal spikes with blood/danger tip */}
          <polygon points="3,21 7,5 11,21" fill="#cbd5e1" stroke="#475569" strokeWidth="1" />
          <polygon points="7,5 6,10 8,10" fill={isPaper ? '#111827' : '#ef4444'} />
          <polygon points="12,21 16,5 20,21" fill="#cbd5e1" stroke="#475569" strokeWidth="1" />
          <polygon points="16,5 15,10 17,10" fill={isPaper ? '#111827' : '#ef4444'} />
        </svg>
      )}

      {type === 'lava' && (
        <svg viewBox="0 0 24 24" className="w-full h-full">
          {/* Molten bubbling lava */}
          <defs>
            <linearGradient id={lavaGradId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#f97316" />
              <stop offset="60%" stopColor="#ea580c" />
              <stop offset="100%" stopColor="#991b1b" />
            </linearGradient>
          </defs>
          <rect x="1" y="1" width="22" height="22" rx="2" fill={`url(#${lavaGradId})`} />
          {/* Surface wave */}
          <path d="M1,6 Q6,3 12,6 T23,6 L23,23 L1,23 Z" fill="#ea580c" />
          <circle cx="8" cy="14" r="3" fill="#facc15" />
          <circle cx="16" cy="11" r="2" fill="#facc15" />
          <circle cx="13" cy="18" r="1.5" fill="#fef08a" />
        </svg>
      )}

      {type === 'flag' && (
        <svg viewBox="0 0 24 24" className="w-full h-full">
          {/* Silver pole */}
          <rect x="5" y="3" width="2" height="19" fill="#e2e8f0" />
          {/* Gold finial */}
          <circle cx="6" cy="3" r="2" fill="#facc15" />
          {/* Checkered flag */}
          <rect x="7" y="5" width="4" height="4" fill="#ffffff" stroke="#94a3b8" strokeWidth="0.5" />
          <rect x="11" y="5" width="4" height="4" fill="#0f172a" />
          <rect x="7" y="9" width="4" height="4" fill="#0f172a" />
          <rect x="11" y="9" width="4" height="4" fill="#ffffff" stroke="#94a3b8" strokeWidth="0.5" />
          <rect x="7" y="13" width="4" height="4" fill="#ffffff" stroke="#94a3b8" strokeWidth="0.5" />
          <rect x="11" y="13" width="4" height="4" fill="#0f172a" />
        </svg>
      )}

      {type === 'spawn' && (
        <svg viewBox="0 0 24 24" className="w-full h-full">
          {/* Cyan spawn beacon */}
          <circle cx="12" cy="12" r="9" fill="none" stroke="#38bdf8" strokeWidth="1.5" strokeDasharray="3 2" />
          <circle cx="12" cy="12" r="5" fill="#0284c7" stroke="#bae6fd" strokeWidth="1" />
          <circle cx="12" cy="12" r="2" fill="#ffffff" />
        </svg>
      )}

      {type === 'spring' && (
        <svg viewBox="0 0 24 24" className="w-full h-full">
          {/* Metal base plate */}
          <rect x="3" y="19" width="18" height="3" rx="0.5" fill="#475569" />
          {/* Coil */}
          <path
            d="M6,18 L18,15 L6,12 L18,9 L6,6"
            fill="none"
            stroke="#e2e8f0"
            strokeWidth="2"
            strokeLinecap="round"
          />
          {/* Red bounce pad top */}
          <rect x="4" y="3" width="16" height="4" rx="1" fill="#ef4444" stroke="#b91c1c" strokeWidth="1" />
        </svg>
      )}

      {type === 'coin' && (
        <svg viewBox="0 0 24 24" className="w-full h-full">
          {/* Star Coin */}
          <circle cx="12" cy="12" r="9" fill="#eab308" stroke="#ca8a04" strokeWidth="1.5" />
          <circle cx="12" cy="12" r="7" fill="#fef08a" />
          <polygon
            points="12,6 13.5,9.5 17,9.5 14,11.8 15.2,15.2 12,13 8.8,15.2 10,11.8 7,9.5 10.5,9.5"
            fill="#ca8a04"
          />
        </svg>
      )}

      {type === 'checkpoint' && (
        <svg viewBox="0 0 24 24" className="w-full h-full">
          {/* Checkpoint banner pole */}
          <rect x="5" y="3" width="2" height="19" fill="#64748b" />
          <polygon points="7,4 19,10 7,16" fill="#10b981" stroke="#059669" strokeWidth="1" />
        </svg>
      )}

      {type === 'pumpkin' && (
        <svg viewBox="0 0 24 24" className="w-full h-full">
          {/* Orange pumpkin */}
          <rect x="11" y="2" width="2" height="4" rx="0.5" fill="#15803d" />
          <ellipse cx="12" cy="13" rx="8.5" ry="7.5" fill="#ea580c" />
          <ellipse cx="12" cy="13" rx="5" ry="7.5" fill="#f97316" />
          <ellipse cx="12" cy="13" rx="2" ry="7.5" fill="#fb923c" />
        </svg>
      )}

      {type === 'jackolantern' && (
        <svg viewBox="0 0 24 24" className="w-full h-full">
          {/* Glowing Jack-o-lantern */}
          <rect x="11" y="2" width="2" height="4" rx="0.5" fill="#15803d" />
          <ellipse cx="12" cy="13" rx="8.5" ry="7.5" fill="#c2410c" />
          <ellipse cx="12" cy="13" rx="5" ry="7.5" fill="#ea580c" />
          {/* Glowing eyes & mouth */}
          <polygon points="9,10 7.5,12.5 10.5,12.5" fill="#fef08a" />
          <polygon points="15,10 13.5,12.5 16.5,12.5" fill="#fef08a" />
          <path d="M7,15 Q12,19 17,15 Q12,17 7,15 Z" fill="#fef08a" />
        </svg>
      )}

      {type === 'text' && (
        <svg viewBox="0 0 24 24" className="w-full h-full">
          {/* Text prop icon */}
          <rect x="3" y="4" width="18" height="3" rx="1" fill="#38bdf8" />
          <rect x="10.5" y="6" width="3" height="13" rx="0.5" fill="#38bdf8" />
          <line x1="7" y1="19" x2="17" y2="19" stroke="#38bdf8" strokeWidth="2" strokeLinecap="round" />
        </svg>
      )}

      {type === 'snowman' && (
        <svg viewBox="0 0 24 24" className="w-full h-full">
          {/* Snowman */}
          <circle cx="12" cy="16" r="6" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="0.8" />
          <circle cx="12" cy="8.5" r="4.2" fill="#ffffff" stroke="#cbd5e1" strokeWidth="0.8" />
          <circle cx="10.5" cy="7.5" r="0.7" fill="#0f172a" />
          <circle cx="13.5" cy="7.5" r="0.7" fill="#0f172a" />
          <polygon points="12,8.5 15,9 12,9.5" fill="#ea580c" />
          <rect x="9.5" y="4" width="5" height="2.5" fill="#1e293b" />
          <rect x="8" y="6" width="8" height="1" fill="#1e293b" />
          <rect x="9" y="11" width="6" height="1.5" fill="#dc2626" />
        </svg>
      )}

      {type === 'present' && (
        <svg viewBox="0 0 24 24" className="w-full h-full">
          {/* Christmas Gift Box */}
          <rect x="3" y="7" width="18" height="14" rx="1.5" fill="#dc2626" stroke="#991b1b" strokeWidth="0.8" />
          <rect x="10" y="7" width="4" height="14" fill="#facc15" />
          <rect x="3" y="12.5" width="18" height="3" fill="#facc15" />
          <circle cx="9" cy="5.5" r="2" fill="#facc15" />
          <circle cx="15" cy="5.5" r="2" fill="#facc15" />
          <circle cx="12" cy="6" r="1.5" fill="#eab308" />
        </svg>
      )}

      {type === 'christmastree' && (
        <svg viewBox="0 0 24 24" className="w-full h-full">
          {/* Christmas Tree */}
          <rect x="10.5" y="19" width="3" height="4" fill="#78350f" />
          <polygon points="4,19 20,19 12,12" fill="#166534" />
          <polygon points="6,14 18,14 12,7" fill="#15803d" />
          <polygon points="8,9 16,9 12,3" fill="#16a34a" />
          <circle cx="12" cy="2.5" r="1.5" fill="#facc15" />
          <circle cx="9" cy="15" r="1" fill="#ef4444" />
          <circle cx="15" cy="16" r="1" fill="#3b82f6" />
          <circle cx="11" cy="10" r="1" fill="#facc15" />
        </svg>
      )}

      {type === 'candycane' && (
        <svg viewBox="0 0 24 24" className="w-full h-full">
          {/* Candy cane */}
          <path
            d="M8,21 L8,9 C8,4.5 16,4.5 16,9"
            fill="none"
            stroke="#ffffff"
            strokeWidth="3.5"
            strokeLinecap="round"
          />
          <path
            d="M8,21 L8,9 C8,4.5 16,4.5 16,9"
            fill="none"
            stroke="#dc2626"
            strokeWidth="3.5"
            strokeLinecap="round"
            strokeDasharray="3 3"
          />
        </svg>
      )}

      {type === 'turkey' && (
        <svg viewBox="0 0 24 24" className="w-full h-full">
          <ellipse cx="6" cy="11" rx="3" ry="6" transform="rotate(-28 6 11)" fill="#dc2626" />
          <ellipse cx="9" cy="8" rx="3" ry="6.5" transform="rotate(-12 9 8)" fill="#ea580c" />
          <ellipse cx="12" cy="7.5" rx="3" ry="7" fill="#f59e0b" />
          <ellipse cx="15" cy="8" rx="3" ry="6.5" transform="rotate(12 15 8)" fill="#d97706" />
          <ellipse cx="18" cy="11" rx="3" ry="6" transform="rotate(28 18 11)" fill="#b91c1c" />
          <ellipse cx="12" cy="15" rx="5.5" ry="4.8" fill="#78350f" />
          <circle cx="15.5" cy="10.5" r="3" fill="#92400e" />
          <circle cx="16.5" cy="10" r="0.7" fill="#ffffff" />
          <polygon points="18,10.5 21,11.5 18,12.5" fill="#facc15" />
          <path d="M17.5,12 Q16.5,14.5 17.8,15.2" stroke="#ef4444" strokeWidth="1.3" fill="none" strokeLinecap="round" />
        </svg>
      )}

      {type === 'cornucopia' && (
        <svg viewBox="0 0 24 24" className="w-full h-full">
          <path d="M18,19 Q19,11 13,10 Q6,9 4,17 Q10,20 18,19 Z" fill="#92400e" stroke="#451a03" strokeWidth="0.9" />
          <ellipse cx="6.5" cy="15.5" rx="3.2" ry="4.5" transform="rotate(-14 6.5 15.5)" fill="#78350f" stroke="#d97706" strokeWidth="0.8" />
          <circle cx="5.5" cy="14" r="2.2" fill="#ea580c" />
          <circle cx="7.5" cy="16.5" r="2" fill="#facc15" />
          <circle cx="4.5" cy="17" r="1.7" fill="#dc2626" />
          <ellipse cx="8" cy="13.5" rx="1.6" ry="1.2" fill="#16a34a" />
        </svg>
      )}

      {type === 'pumpkinpie' && (
        <svg viewBox="0 0 24 24" className="w-full h-full">
          <polygon points="3,14 21,9 19,17 5,19" fill="#d97706" />
          <polygon points="3,14 21,9 19,14 5,16" fill="#ea580c" />
          <path d="M3,14 L5,19 L19,17 L21,9" fill="none" stroke="#92400e" strokeWidth="1.4" strokeLinejoin="round" />
          <ellipse cx="12" cy="11.5" rx="2.6" ry="1.8" fill="#fef3c7" />
          <circle cx="12" cy="10" r="1.4" fill="#ffffff" />
        </svg>
      )}

      {type === 'haybale' && (
        <svg viewBox="0 0 24 24" className="w-full h-full">
          <rect x="2" y="4" width="20" height="16" rx="2" fill="#eab308" stroke="#a16207" strokeWidth="1" />
          <line x1="2" y1="8" x2="22" y2="8" stroke="#ca8a04" strokeWidth="1" />
          <line x1="2" y1="16" x2="22" y2="16" stroke="#ca8a04" strokeWidth="1" />
          <rect x="7" y="4" width="1.6" height="16" fill="#78350f" />
          <rect x="15.4" y="4" width="1.6" height="16" fill="#78350f" />
          <line x1="4" y1="12" x2="20" y2="12" stroke="#fef08a" strokeWidth="1" strokeDasharray="3 2" />
        </svg>
      )}

      {type === 'ghostlantern' && (
        <svg viewBox="0 0 24 24" className="w-full h-full">
          <path d="M5 12a7 7 0 0 1 14 0v8l-2.5-2-2.5 2-2-2-2 2-2.5-2L5 20Z" fill="#f8fafc" stroke="#64748b" strokeWidth="1.2" />
          <circle cx="9.5" cy="11" r="1.4" fill="#0f172a" />
          <circle cx="14.5" cy="11" r="1.4" fill="#0f172a" />
          <circle cx="9.5" cy="10.7" r="0.6" fill="#38bdf8" />
          <circle cx="14.5" cy="10.7" r="0.6" fill="#38bdf8" />
        </svg>
      )}

      {type === 'cauldron' && (
        <svg viewBox="0 0 24 24" className="w-full h-full">
          <ellipse cx="12" cy="14" rx="8" ry="6.5" fill="#1e293b" stroke="#0f172a" strokeWidth="1.2" />
          <rect x="4" y="8" width="16" height="3" rx="1.5" fill="#334155" />
          <ellipse cx="12" cy="8.5" rx="6" ry="1.6" fill="#84cc16" />
          <circle cx="10" cy="5.5" r="1.4" fill="#bef264" />
          <circle cx="14" cy="4.2" r="1.1" fill="#bef264" />
        </svg>
      )}

      {type === 'cherryblossom' && (
        <svg viewBox="0 0 24 24" className="w-full h-full">
          <rect x="10" y="12" width="4" height="10" rx="1" fill="#5c3a21" />
          <circle cx="8" cy="10" r="4.5" fill="#f9a8d4" />
          <circle cx="16" cy="10" r="4.5" fill="#f472b6" />
          <circle cx="12" cy="7" r="5" fill="#fbcfe8" />
        </svg>
      )}

      {type === 'bunny' && (
        <svg viewBox="0 0 24 24" className="w-full h-full">
          <ellipse cx="9.5" cy="6" rx="1.8" ry="4.5" fill="#f8fafc" stroke="#94a3b8" strokeWidth="1" />
          <ellipse cx="14.5" cy="6" rx="1.8" ry="4.5" fill="#f8fafc" stroke="#94a3b8" strokeWidth="1" />
          <circle cx="12" cy="12" r="4.2" fill="#ffffff" stroke="#94a3b8" strokeWidth="1" />
          <ellipse cx="12" cy="17.5" rx="4.8" ry="3.8" fill="#ffffff" stroke="#94a3b8" strokeWidth="1" />
          <circle cx="10.6" cy="11.5" r="0.8" fill="#0f172a" />
          <circle cx="13.4" cy="11.5" r="0.8" fill="#0f172a" />
          <circle cx="12" cy="12.8" r="0.8" fill="#fb7185" />
        </svg>
      )}

      {type === 'rainbowegg' && (
        <svg viewBox="0 0 24 24" className="w-full h-full">
          <ellipse cx="12" cy="12" rx="6.5" ry="8.5" fill="#fbcfe8" stroke="#9d174d" strokeWidth="1.2" />
          <rect x="6" y="8" width="12" height="2.6" fill="#7dd3fc" />
          <rect x="5.7" y="11" width="12.6" height="2.6" fill="#fde047" />
          <rect x="6.5" y="14" width="11" height="2.6" fill="#86efac" />
          <ellipse cx="12" cy="12" rx="6.5" ry="8.5" fill="none" stroke="#9d174d" strokeWidth="1.2" />
        </svg>
      )}

      {type === 'picnicbasket' && (
        <svg viewBox="0 0 24 24" className="w-full h-full">
          <path d="M6 12a6 6 0 0 1 12 0" fill="none" stroke="#92400e" strokeWidth="2" />
          <rect x="4" y="12" width="16" height="9" rx="2" fill="#d97706" stroke="#78350f" strokeWidth="1" />
          <rect x="3" y="10" width="18" height="4" rx="1" fill="#ffffff" stroke="#991b1b" strokeWidth="0.9" />
          <rect x="5" y="10" width="3" height="2" fill="#ef4444" />
          <rect x="11" y="10" width="3" height="2" fill="#ef4444" />
          <rect x="17" y="10" width="2" height="2" fill="#ef4444" />
        </svg>
      )}

      {type === 'mapletree' && (
        <svg viewBox="0 0 24 24" className="w-full h-full">
          <rect x="10" y="12" width="4" height="10" rx="1" fill="#5c3a21" />
          <circle cx="8" cy="10" r="4.5" fill="#ea580c" />
          <circle cx="16" cy="10" r="4.5" fill="#b91c1c" />
          <circle cx="12" cy="7" r="5" fill="#f59e0b" />
        </svg>
      )}

      {type === 'leafpile' && (
        <svg viewBox="0 0 24 24" className="w-full h-full">
          <path d="M2 19a10 7 0 0 1 20 0Z" fill="#9a3412" />
          <ellipse cx="7" cy="16" rx="3" ry="1.8" fill="#dc2626" />
          <ellipse cx="12" cy="13" rx="3.4" ry="2" fill="#f59e0b" />
          <ellipse cx="17" cy="16" rx="3" ry="1.8" fill="#ea580c" />
        </svg>
      )}

      {type === 'acorn' && (
        <svg viewBox="0 0 24 24" className="w-full h-full">
          <path d="M12 4l1.5-2" stroke="#78350f" strokeWidth="2" strokeLinecap="round" />
          <ellipse cx="12" cy="14" rx="5.5" ry="6.2" fill="#eab308" stroke="#713f12" strokeWidth="1.2" />
          <path d="M5.5 11a6.5 4.2 0 0 1 13 0Z" fill="#78350f" />
          <circle cx="10" cy="13" r="1.2" fill="#fef08a" />
        </svg>
      )}

      {type === 'scarecrow' && (
        <svg viewBox="0 0 24 24" className="w-full h-full">
          <rect x="11" y="6" width="2" height="16" fill="#78350f" />
          <rect x="4" y="10" width="16" height="2" fill="#78350f" />
          <rect x="8" y="10" width="8" height="7" rx="1" fill="#b45309" stroke="#451a03" strokeWidth="0.9" />
          <circle cx="12" cy="7.5" r="3" fill="#fde68a" stroke="#92400e" strokeWidth="0.9" />
          <polygon points="7,6 17,6 12.5,1" fill="#451a03" />
        </svg>
      )}

      {type === 'balloon' && (
        <svg viewBox="0 0 24 24" className="w-full h-full">
          <path d="M12 14 Q10 18 12 22" fill="none" stroke="#e2e8f0" strokeWidth="1.2" />
          <polygon points="10.5,15 13.5,15 12,13" fill="#db2777" />
          <ellipse cx="12" cy="8.5" rx="5.5" ry="6.5" fill="#ec4899" stroke="#831843" strokeWidth="1" />
          <ellipse cx="10" cy="6.5" rx="1.3" ry="2.1" transform="rotate(-25 10 6.5)" fill="#fbcfe8" />
        </svg>
      )}

      {type === 'bdaycake' && (
        <svg viewBox="0 0 24 24" className="w-full h-full">
          <ellipse cx="12" cy="20" rx="10" ry="2" fill="#e2e8f0" />
          <rect x="4" y="13" width="16" height="7" rx="1.5" fill="#9333ea" stroke="#581c87" strokeWidth="1" />
          <rect x="4" y="13" width="16" height="2.6" rx="1" fill="#fef08a" />
          <rect x="7" y="8" width="10" height="5.5" rx="1" fill="#ec4899" stroke="#9d174d" strokeWidth="0.9" />
          <rect x="7" y="8" width="10" height="2" rx="0.8" fill="#fef9c3" />
          <rect x="11" y="4" width="2" height="4" fill="#38bdf8" />
          <ellipse cx="12" cy="2.6" rx="1.4" ry="2" fill="#facc15" />
        </svg>
      )}

      {type === 'partystar' && (
        <svg viewBox="0 0 24 24" className="w-full h-full">
          <polygon
            points="12,2 14.9,8.3 21.8,9 16.6,13.6 18.1,20.4 12,16.9 5.9,20.4 7.4,13.6 2.2,9 9.1,8.3"
            fill="#facc15"
            stroke="#a16207"
            strokeWidth="1.2"
          />
          <circle cx="10.2" cy="9.5" r="1.4" fill="#fef9c3" />
        </svg>
      )}

      {type === 'giftbanner' && (
        <svg viewBox="0 0 24 24" className="w-full h-full">
          <path d="M1 6 Q12 12 23 6" fill="none" stroke="#fef9c3" strokeWidth="1.6" />
          <polygon points="2,7 6,8.5 4,15" fill="#facc15" stroke="#3b0764" strokeWidth="0.7" />
          <polygon points="6.5,8.6 10.5,9.5 8.5,16" fill="#ec4899" stroke="#3b0764" strokeWidth="0.7" />
          <polygon points="10.5,9.5 14.5,9.5 12.5,16.5" fill="#38bdf8" stroke="#3b0764" strokeWidth="0.7" />
          <polygon points="14.5,9.5 18.5,8.6 16.5,16" fill="#a855f7" stroke="#3b0764" strokeWidth="0.7" />
          <polygon points="18.5,8.5 22,7 20,15" fill="#4ade80" stroke="#3b0764" strokeWidth="0.7" />
        </svg>
      )}

      {type === 'chaser' && (
        <svg viewBox="0 0 24 24" className="w-full h-full">
          {/* Spikes */}
          <polygon points="3,6 6,1 9,6" fill="#ef4444" />
          <polygon points="9,6 12,0 15,6" fill="#ef4444" />
          <polygon points="15,6 18,1 21,6" fill="#ef4444" />
          {/* Body */}
          <rect x="2" y="6" width="20" height="15" rx="3" fill="#991b1b" stroke="#ef4444" strokeWidth="1" />
          {/* Angry glowing eyes */}
          <polygon points="5,11 10,13 5,14" fill="#ffffff" />
          <polygon points="19,11 14,13 19,14" fill="#ffffff" />
          <circle cx="8" cy="13" r="1.2" fill="#ef4444" />
          <circle cx="16" cy="13" r="1.2" fill="#ef4444" />
          {/* Feet */}
          <rect x="5" y="21" width="4" height="2" rx="1" fill="#0f172a" />
          <rect x="15" y="21" width="4" height="2" rx="1" fill="#0f172a" />
        </svg>
      )}

      {type === 'hopper' && (
        <svg viewBox="0 0 24 24" className="w-full h-full">
          {/* Spring feet */}
          <path d="M6,22 L8,18 L6,16 M18,22 L16,18 L18,16" stroke="#94a3b8" strokeWidth="2" fill="none" />
          {/* Dome slime body */}
          <rect x="3" y="5" width="18" height="12" rx="5" fill="#10b981" stroke="#6ee7b7" strokeWidth="1" />
          <circle cx="9" cy="4" r="1.5" fill="#a7f3d0" />
          <circle cx="15" cy="4" r="1.5" fill="#a7f3d0" />
          <circle cx="9" cy="10" r="2.2" fill="#ffffff" />
          <circle cx="15" cy="10" r="2.2" fill="#ffffff" />
          <circle cx="9.5" cy="10" r="1" fill="#064e3b" />
          <circle cx="15.5" cy="10" r="1" fill="#064e3b" />
        </svg>
      )}

      {type === 'flyer' && (
        <svg viewBox="0 0 24 24" className="w-full h-full">
          {/* Wings */}
          <polygon points="6,12 1,6 3,15" fill="#c084fc" />
          <polygon points="18,12 23,6 21,15" fill="#c084fc" />
          {/* Core */}
          <ellipse cx="12" cy="12" rx="6.5" ry="5.5" fill="#7e22ce" stroke="#d8b4fe" strokeWidth="1" />
          <circle cx="10" cy="11.5" r="1.5" fill="#fef08a" />
          <circle cx="14" cy="11.5" r="1.5" fill="#fef08a" />
        </svg>
      )}

      {type === 'turret' && (
        <svg viewBox="0 0 24 24" className="w-full h-full">
          {/* Base */}
          <rect x="4" y="18" width="16" height="4" rx="1" fill="#475569" />
          {/* Housing */}
          <rect x="6" y="7" width="12" height="11" rx="3" fill="#ea580c" stroke="#fdba74" strokeWidth="1" />
          {/* Barrel */}
          <rect x="13" y="10" width="9" height="4" rx="1" fill="#1e293b" stroke="#94a3b8" strokeWidth="0.8" />
          <circle cx="21" cy="12" r="1.5" fill="#fef08a" />
          <circle cx="12" cy="12" r="2.2" fill="#38bdf8" />
        </svg>
      )}

      {type === 'shieldguard' && (
        <svg viewBox="0 0 24 24" className="w-full h-full">
          {/* Helmet Plume */}
          <path d="M9,5 Q12,1 16,3 L14,6 Z" fill="#ef4444" />
          {/* Steel Armor Body */}
          <rect x="3" y="6" width="13" height="14" rx="2.5" fill="#475569" stroke="#0f172a" strokeWidth="1" />
          {/* Visor & Eye */}
          <rect x="8" y="9" width="6" height="3" rx="1" fill="#0f172a" />
          <circle cx="12" cy="10.5" r="1.1" fill="#fbbf24" />
          {/* Heavy Front Shield */}
          <rect x="14" y="4.5" width="7" height="17" rx="2" fill="#cbd5e1" stroke="#0f172a" strokeWidth="1.2" />
          <circle cx="17.5" cy="13" r="1.8" fill="#f59e0b" />
          {/* Boots */}
          <rect x="4" y="20" width="4" height="2" rx="1" fill="#0f172a" />
          <rect x="10" y="20" width="4" height="2" rx="1" fill="#0f172a" />
        </svg>
      )}

      {type === 'spider' && (
        <svg viewBox="0 0 24 24" className="w-full h-full">
          {/* Silk Thread */}
          <line x1="12" y1="1" x2="12" y2="9" stroke="#e2e8f0" strokeWidth="1.4" />
          {/* Spider Legs */}
          <path d="M9,12 L5,9 L3,13 M9,14 L4,14 L2,18 M9,16 L5,19 L4,22" stroke="#1e1b4b" strokeWidth="1.6" strokeLinecap="round" fill="none" />
          <path d="M15,12 L19,9 L21,13 M15,14 L20,14 L22,18 M15,16 L19,19 L20,22" stroke="#1e1b4b" strokeWidth="1.6" strokeLinecap="round" fill="none" />
          {/* Abdomen */}
          <ellipse cx="12" cy="14" rx="5" ry="4.5" fill="#4c1d95" stroke="#0f172a" strokeWidth="1" />
          {/* Glowing Red Eyes */}
          <circle cx="10.2" cy="15" r="1" fill="#ef4444" />
          <circle cx="13.8" cy="15" r="1" fill="#ef4444" />
          {/* Fangs */}
          <polygon points="10.2,17.8 11,20 11.8,17.8" fill="#f8fafc" />
          <polygon points="12.2,17.8 13,20 13.8,17.8" fill="#f8fafc" />
        </svg>
      )}

      {type === 'spikeball' && (
        <svg viewBox="0 0 24 24" className="w-full h-full">
          {/* Spikes */}
          <polygon points="12,1 14,5 10,5" fill="#e2e8f0" />
          <polygon points="12,23 14,19 10,19" fill="#e2e8f0" />
          <polygon points="1,12 5,10 5,14" fill="#e2e8f0" />
          <polygon points="23,12 19,10 19,14" fill="#e2e8f0" />
          <polygon points="4,4 8,6 6,8" fill="#e2e8f0" />
          <polygon points="20,4 16,6 18,8" fill="#e2e8f0" />
          <polygon points="4,20 8,18 6,16" fill="#e2e8f0" />
          <polygon points="20,20 16,18 18,16" fill="#e2e8f0" />
          {/* Core */}
          <circle cx="12" cy="12" r="6.5" fill="#e11d48" stroke="#fda4af" strokeWidth="1" />
          <circle cx="12" cy="12" r="2.2" fill="#0f172a" />
        </svg>
      )}

      {type === 'coinvault' && (
        <svg viewBox="0 0 24 24" className="w-full h-full">
          <rect x="3" y="2" width="18" height="20" rx="3" fill="#334155" stroke="#facc15" strokeWidth="1.5" />
          <rect x="6" y="5" width="12" height="14" rx="1.5" fill="#0f172a" />
          <circle cx="12" cy="12" r="4" fill="none" stroke="#eab308" strokeWidth="1.5" />
          <rect x="9.5" y="10.5" width="5" height="4" rx="1" fill="#facc15" />
          <path d="M10.5,10.5 A1.5,1.5 0 0,1 13.5,10.5" fill="none" stroke="#fef08a" strokeWidth="1.2" />
        </svg>
      )}

      {type === 'arrow' && (
        <svg viewBox="0 0 24 24" className="w-full h-full">
          <polygon points="3,9 13,9 13,5 21,12 13,19 13,15 3,15" fill="#38bdf8" />
        </svg>
      )}

      {type === 'portal' && (
        <svg viewBox="0 0 24 24" className="w-full h-full">
          <ellipse cx="12" cy="12" rx="7.5" ry="10" fill="#083344" stroke="#22d3ee" strokeWidth="2" />
          <ellipse cx="12" cy="12" rx="4.8" ry="7" fill="#0e7490" stroke="#a5f3fc" strokeWidth="1.2" />
          <ellipse cx="12" cy="12" rx="2.2" ry="3.6" fill="#ecfeff" />
        </svg>
      )}

      {type === 'gravityflip' && (
        <svg viewBox="0 0 24 24" className="w-full h-full">
          <rect x="2.5" y="2.5" width="19" height="19" rx="4" fill="#31105f" stroke="#a78bfa" strokeWidth="1.5" />
          <polygon points="12,5 16.5,10 13.8,10 13.8,12 10.2,12 10.2,10 7.5,10" fill="#38bdf8" />
          <polygon points="12,19 16.5,14 13.8,14 13.8,12 10.2,12 10.2,14 7.5,14" fill="#e879f9" />
        </svg>
      )}

      {type === 'scaleblock' && (
        <svg viewBox="0 0 24 24" className="w-full h-full">
          <rect x="2.5" y="2.5" width="19" height="19" rx="4" fill="#064e3b" stroke="#6ee7b7" strokeWidth="1.5" />
          <polyline points="8,10 5,5 10,5" fill="none" stroke="#ffffff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          <polyline points="16,14 19,19 14,19" fill="none" stroke="#fde68a" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          <text x="12" y="14" textAnchor="middle" fill="#ffffff" fontSize="6.5" fontWeight="900">2x</text>
        </svg>
      )}

      {type === 'invisibilitytoken' && (
        <svg viewBox="0 0 24 24" className="w-full h-full">
          <circle cx="12" cy="12" r="9" fill="rgba(56,189,248,0.22)" stroke="#67e8f9" strokeWidth="1.5" strokeDasharray="3 2" />
          <circle cx="12" cy="12" r="5.5" fill="rgba(167,139,250,0.28)" stroke="#c4b5fd" strokeWidth="1.1" />
          <path d="M7.5 12 C9.5 9.2 14.5 9.2 16.5 12 C14.5 14.8 9.5 14.8 7.5 12 Z" fill="none" stroke="#e0f2fe" strokeWidth="1.4" />
          <circle cx="12" cy="12" r="1.4" fill="#e0f2fe" />
          <line x1="8" y1="16" x2="16" y2="8" stroke="#f0abfc" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      )}

      {type === 'key' && (
        <svg viewBox="0 0 24 24" className="w-full h-full">
          <circle cx="8" cy="12" r="5" fill="none" stroke="#facc15" strokeWidth="2.4" />
          <circle cx="8" cy="12" r="1.5" fill="#fef08a" />
          <line x1="12.5" y1="12" x2="21" y2="12" stroke="#facc15" strokeWidth="2.4" strokeLinecap="round" />
          <line x1="17" y1="12" x2="17" y2="16" stroke="#facc15" strokeWidth="2.2" strokeLinecap="round" />
          <line x1="20" y1="12" x2="20" y2="15" stroke="#facc15" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      )}

      {type === 'lockeddoor' && (
        <svg viewBox="0 0 24 24" className="w-full h-full">
          <rect x="5" y="2" width="14" height="20" rx="2" fill="#475569" stroke="#facc15" strokeWidth="1.4" />
          <rect x="7" y="4" width="10" height="16" rx="1" fill="#1e293b" />
          <circle cx="12" cy="11" r="2.2" fill="#facc15" />
          <polygon points="11,12.5 13,12.5 13.6,16.5 10.4,16.5" fill="#facc15" />
        </svg>
      )}

      {type === 'water' && (
        <svg viewBox="0 0 24 24" className="w-full h-full">
          <path d="M2,8 Q6,5 10,8 T18,8 T22,8 L22,22 L2,22 Z" fill={waterFill} fillOpacity="0.68" stroke={waterStroke} strokeWidth="1.3" />
          <path d="M2,8 Q6,5 10,8 T18,8 T22,8" fill="none" stroke={waterWave} strokeWidth="1.6" />
          <circle cx="7" cy="15" r="1.5" fill={waterWave} fillOpacity="0.7" />
          <circle cx="15" cy="13" r="1.2" fill={waterWave} fillOpacity="0.7" />
          <circle cx="12" cy="18" r="1.1" fill={waterWave} fillOpacity="0.6" />
        </svg>
      )}

      {type === 'bouncewall' && (
        <svg viewBox="0 0 24 24" className="w-full h-full">
          <rect x="7" y="2" width="10" height="20" rx="2" fill="#500724" stroke="#f472b6" strokeWidth="1.4" />
          <rect x="7.5" y="3.5" width="2.5" height="17" rx="1" fill="#fda4af" />
          <rect x="14" y="3.5" width="2.5" height="17" rx="1" fill="#fda4af" />
          <polyline points="2.5,9 5.5,12 2.5,15" fill="none" stroke="#f472b6" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
          <polyline points="21.5,9 18.5,12 21.5,15" fill="none" stroke="#f472b6" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      )}

      {type === 'boostpad' && (
        <svg viewBox="0 0 24 24" className="w-full h-full">
          <rect x="2" y="8" width="20" height="8" rx="2" fill="#0f172a" stroke="#22d3ee" strokeWidth="1.4" />
          <polyline points="6,10 9,12 6,14" fill="none" stroke="#67e8f9" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          <polyline points="11,10 14,12 11,14" fill="none" stroke="#34d399" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          <polyline points="16,10 19,12 16,14" fill="none" stroke="#67e8f9" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      )}

      {type === 'sawblade' && (
        <svg viewBox="0 0 24 24" className="w-full h-full">
          <line x1="2" y1="12" x2="22" y2="12" stroke="#94a3b8" strokeWidth="1.5" strokeDasharray="2 2" />
          <polygon points="12,2 14,6 18,4 17,8 22,10 18,12 22,14 17,16 18,20 14,18 12,22 10,18 6,20 7,16 2,14 6,12 2,10 7,8 6,4 10,6" fill="#e2e8f0" stroke="#475569" strokeWidth="0.9" />
          <circle cx="12" cy="12" r="4.5" fill="none" stroke="#f43f5e" strokeWidth="1.6" />
          <circle cx="12" cy="12" r="1.8" fill="#0f172a" />
        </svg>
      )}

      {type === 'tree' && (
        <svg viewBox="0 0 24 24" className="w-full h-full">
          <rect x="10" y="13" width="4" height="9" rx="0.8" fill={woodDark} />
          <circle cx="8" cy="11" r="4.5" fill={foliageDark} />
          <circle cx="16" cy="11" r="4.5" fill={foliageDark} />
          <circle cx="12" cy="7.5" r="5" fill={foliageBase} />
          <circle cx="10.5" cy="6.5" r="2.2" fill={foliageLight} />
        </svg>
      )}

      {type === 'pinetree' && (
        <svg viewBox="0 0 24 24" className="w-full h-full">
          <rect x="10.2" y="17" width="3.6" height="5" fill={woodDark} />
          <polygon points="12,10 5,18 19,18" fill={foliageDark} />
          <polygon points="12,6 6.5,13.5 17.5,13.5" fill={foliageBase} />
          <polygon points="12,2.5 8,9 16,9" fill={foliageBase} />
          <polygon points="12,2.5 8,9 10.5,8" fill={foliageLight} />
        </svg>
      )}

      {type === 'bush' && (
        <svg viewBox="0 0 24 24" className="w-full h-full">
          <circle cx="7.5" cy="15.5" r="4.5" fill={foliageDark} />
          <circle cx="16.5" cy="15.5" r="4.5" fill={foliageDark} />
          <circle cx="12" cy="12.5" r="5.5" fill={foliageBase} />
          <circle cx="10.5" cy="10.5" r="2.2" fill={foliageLight} />
          <circle cx="8.5" cy="14" r="1" fill={isPaper ? '#111827' : themeAccent} />
          <circle cx="15" cy="13.5" r="1" fill={isPaper ? '#111827' : themeAccent} />
        </svg>
      )}

      {type === 'flower' && (
        <svg viewBox="0 0 24 24" className="w-full h-full">
          <line x1="8" y1="21" x2="8" y2="11" stroke={flowerStemA} strokeWidth="1.6" />
          <line x1="16" y1="21" x2="16" y2="8" stroke={flowerStemB} strokeWidth="1.6" />
          <circle cx="8" cy="11" r="3" fill={flowerPetalA} />
          <circle cx="8" cy="11" r="1.3" fill={flowerCenter} />
          <circle cx="16" cy="8" r="3.2" fill={flowerPetalB} />
          <circle cx="16" cy="8" r="1.4" fill={flowerCenter} />
        </svg>
      )}

      {type === 'rock' && (
        <svg viewBox="0 0 24 24" className="w-full h-full">
          <polygon points="3,20 5,11 11,7 18,9 21,15 20,20" fill={rockBody} stroke={rockStroke} strokeWidth="1" />
          <polygon points="5,11 11,7 18,9 14,12 8,12" fill={foliageBase} />
          <polygon points="9,9 13,8 14,10 10,10" fill={foliageLight} />
        </svg>
      )}

      {type === 'lantern' && (
        <svg viewBox="0 0 24 24" className="w-full h-full">
          <rect x="6" y="20" width="6" height="2" fill="#334155" />
          <rect x="8" y="4" width="2" height="17" fill="#334155" />
          <path d="M9,5 Q14,2 16,6" fill="none" stroke="#475569" strokeWidth="1.8" />
          <rect x="13.5" y="7" width="5" height="6" rx="1" fill={isPaper ? '#f3f4f6' : (pal ? lerpColor('#fde047', themeAccent, 0.35) : '#fde047')} stroke="#1e293b" strokeWidth="1" />
          <polygon points="12.5,7 16,4.5 19.5,7" fill="#0f172a" />
        </svg>
      )}

      {type === 'fence' && (
        <svg viewBox="0 0 24 24" className="w-full h-full">
          <rect x="2" y="10" width="20" height="2.2" fill={woodDark} />
          <rect x="2" y="16" width="20" height="2.2" fill={woodDark} />
          <polygon points="4,21 4,7 6,4.5 8,7 8,21" fill={woodMid} stroke={woodDark} strokeWidth={isPaper ? 0.6 : 0} />
          <polygon points="10,21 10,7 12,4.5 14,7 14,21" fill={woodMid} stroke={woodDark} strokeWidth={isPaper ? 0.6 : 0} />
          <polygon points="16,21 16,7 18,4.5 20,7 20,21" fill={woodMid} stroke={woodDark} strokeWidth={isPaper ? 0.6 : 0} />
        </svg>
      )}

      {type === 'signpost' && (
        <svg viewBox="0 0 24 24" className="w-full h-full">
          <rect x="10.5" y="12" width="3" height="10" fill={woodDark} />
          <rect x="4" y="5" width="16" height="9" rx="1.5" fill={woodMid} stroke={woodDark} strokeWidth="1" />
          <line x1="7" y1="8.2" x2="17" y2="8.2" stroke={isPaper ? '#111827' : '#fef3c7'} strokeWidth="1.4" />
          <line x1="8.5" y1="11" x2="15.5" y2="11" stroke={isPaper ? '#111827' : '#fef3c7'} strokeWidth="1.4" />
        </svg>
      )}

      {type === 'slime' && (
        <svg viewBox="0 0 24 24" className="w-full h-full">
          <rect x="2" y="2" width="20" height="20" rx="4" fill="#22c55e" fillOpacity="0.82" stroke="#86efac" strokeWidth="1.3" />
          <rect x="4" y="4" width="16" height="4" rx="2" fill="#ffffff" fillOpacity="0.35" />
          <circle cx="8" cy="14" r="2.2" fill="#ffffff" fillOpacity="0.45" />
          <circle cx="15" cy="11" r="1.6" fill="#ffffff" fillOpacity="0.55" />
          <circle cx="14" cy="17" r="1.3" fill="#ffffff" fillOpacity="0.45" />
        </svg>
      )}

      {type === 'beatblock' && (
        <svg viewBox="0 0 24 24" className="w-full h-full">
          <rect x="2" y="4" width="10" height="10" rx="2" fill="#ef4444" stroke="#fecaca" strokeWidth="1.2" />
          <rect x="12" y="10" width="10" height="10" rx="2" fill="none" stroke="#60a5fa" strokeWidth="1.4" strokeDasharray="2.5 1.5" />
        </svg>
      )}

      {type === 'boss' && (
        <svg viewBox="0 0 24 24" className="w-full h-full">
          <polygon points="6,7 8,2 11,5 12,1.5 13,5 16,2 18,7" fill="#fbbf24" />
          <rect x="4" y="7" width="16" height="14" rx="3" fill="#991b1b" stroke="#f87171" strokeWidth="1.2" />
          <rect x="6" y="11" width="12" height="4" rx="1.5" fill="#0f172a" />
          <circle cx="9.5" cy="13" r="1.3" fill="#fde047" />
          <circle cx="14.5" cy="13" r="1.3" fill="#fde047" />
          <rect x="8" y="17" width="8" height="2" fill="#fef2f2" />
        </svg>
      )}

      {type === 'chest' && (
        <svg viewBox="0 0 24 24" className="w-full h-full">
          <rect x="3" y="7" width="18" height="13" rx="2.5" fill="#92400e" stroke="#fbbf24" strokeWidth="1.3" />
          <line x1="3" y1="12" x2="21" y2="12" stroke="#fbbf24" strokeWidth="1.4" />
          <rect x="10" y="10.5" width="4" height="4.5" rx="1" fill="#fde047" />
        </svg>
      )}

      {type === 'windfan' && (
        <svg viewBox="0 0 24 24" className="w-full h-full">
          <path d="M7,9 Q9,4 7,2 M12,9 Q14,4 12,1 M17,9 Q19,4 17,2" fill="none" stroke="#bae6fd" strokeWidth="1.5" strokeLinecap="round" />
          <rect x="3" y="11" width="18" height="10" rx="2" fill="#1e293b" stroke="#38bdf8" strokeWidth="1.3" />
          <circle cx="12" cy="16" r="3" fill="#7dd3fc" />
          <circle cx="12" cy="16" r="1.2" fill="#0284c7" />
        </svg>
      )}

      {type === 'bumperorb' && (
        <svg viewBox="0 0 24 24" className="w-full h-full">
          <circle cx="12" cy="12" r="9" fill="#ec4899" stroke="#fef08a" strokeWidth="1.5" />
          <circle cx="12" cy="12" r="5.5" fill="none" stroke="#ffffff" strokeWidth="1.4" />
          <circle cx="12" cy="12" r="2.2" fill="#fef08a" />
        </svg>
      )}

      {type === 'switchblock' && (
        <svg viewBox="0 0 24 24" className="w-full h-full">
          <rect x="4" y="8" width="16" height="8" rx="2" fill="#ef4444" stroke="#fecaca" strokeWidth="1.2" />
          <rect x="2" y="14" width="20" height="6" rx="1.5" fill="#1e293b" stroke="#94a3b8" strokeWidth="1" />
          <circle cx="12" cy="17" r="1.3" fill="#fef08a" />
        </svg>
      )}

      {type === 'bridgeblock' && (
        <svg viewBox="0 0 24 24" className="w-full h-full">
          <rect x="2" y="7" width="20" height="8" rx="2" fill="#ef4444" fillOpacity="0.25" stroke="#f87171" strokeWidth="1.4" strokeDasharray="3 2" />
          <line x1="5" y1="11" x2="19" y2="11" stroke="#fecaca" strokeWidth="1.2" strokeDasharray="2 2" />
        </svg>
      )}

      {type === 'trigger' && (
        <svg viewBox="0 0 24 24" className="w-full h-full">
          <rect x="3" y="3" width="18" height="18" rx="4" fill="#38bdf8" fillOpacity="0.25" stroke="#bae6fd" strokeWidth="1.4" strokeDasharray="3 2" />
          <polygon points="12,6 18,12 12,18 6,12" fill="#e0f2fe" stroke="#0284c7" strokeWidth="1.2" />
        </svg>
      )}

      {type === 'spawner' && (
        <svg viewBox="0 0 24 24" className="w-full h-full">
          <rect x="3" y="3" width="18" height="18" rx="3.5" fill="#0f172a" stroke="#ef4444" strokeWidth="1.5" />
          <circle cx="12" cy="12" r="5" fill="#ef4444" fillOpacity="0.65" stroke="#ffffff" strokeWidth="1.2" strokeDasharray="2.5 2" />
          <line x1="8" y1="4" x2="8" y2="20" stroke="#cbd5e1" strokeOpacity="0.45" strokeWidth="1.2" />
          <line x1="16" y1="4" x2="16" y2="20" stroke="#cbd5e1" strokeOpacity="0.45" strokeWidth="1.2" />
        </svg>
      )}

      {type === 'starcoin' && (
        <svg viewBox="0 0 24 24" className="w-full h-full">
          <circle cx="12" cy="12" r="10.2" fill="#f59e0b" stroke="#fef08a" strokeWidth="1.5" />
          <circle cx="12" cy="12" r="7.8" fill="#facc15" />
          <polygon
            points="12,5 13.9,9.2 18.5,9.5 14.9,12.5 16,17 12,14.5 8,17 9.1,12.5 5.5,9.5 10.1,9.2"
            fill="#fefce8"
            stroke="#92400e"
            strokeWidth="1.1"
          />
        </svg>
      )}

      {type === 'crate' && (
        <svg viewBox="0 0 24 24" className="w-full h-full">
          <rect x="2.5" y="2.5" width="19" height="19" rx="2.5" fill="#b45309" stroke="#fde68a" strokeOpacity="0.65" strokeWidth="1.2" />
          <rect x="5" y="5" width="14" height="14" rx="1" fill="#78350f" />
          <line x1="6" y1="6" x2="18" y2="18" stroke="#d97706" strokeWidth="2.4" strokeLinecap="round" />
          <line x1="5" y1="10" x2="19" y2="10" stroke="#451a03" strokeWidth="1" />
          <line x1="5" y1="14" x2="19" y2="14" stroke="#451a03" strokeWidth="1" />
          <circle cx="4" cy="4" r="0.9" fill="#e2e8f0" />
          <circle cx="20" cy="4" r="0.9" fill="#e2e8f0" />
          <circle cx="4" cy="20" r="0.9" fill="#e2e8f0" />
          <circle cx="20" cy="20" r="0.9" fill="#e2e8f0" />
        </svg>
      )}

      {type === 'fogzone' && (
        <svg viewBox="0 0 24 24" className="w-full h-full">
          <rect x="2.5" y="2.5" width="19" height="19" rx="3" fill="#0f172a" stroke="#94a3b8" strokeWidth="1.3" strokeDasharray="3 2" />
          <circle cx="12" cy="12" r="6" fill="#fef08a" fillOpacity="0.22" />
          <circle cx="12" cy="12" r="2.6" fill="#fef08a" />
          <path d="M4,17 Q8,15 12,17 T20,17" fill="none" stroke="#cbd5e1" strokeOpacity="0.6" strokeWidth="1.3" strokeLinecap="round" />
        </svg>
      )}

      {type === 'gravitypipe' && (
        <svg viewBox="0 0 24 24" className="w-full h-full">
          <path d="M 3 10 Q 12 13 21 10 L 21 16 Q 12 19 3 16 Z" fill="#475569" stroke="#cbd5e1" strokeWidth="1" />
          <path d="M 3 10.5 Q 12 13.5 21 10.5" fill="none" stroke="#94a3b8" strokeWidth="1.4" />
          <rect x="1.5" y="8" width="3" height="10" rx="1" fill="#334155" stroke="#e2e8f0" strokeWidth="1" />
          <rect x="19.5" y="8" width="3" height="10" rx="1" fill="#334155" stroke="#e2e8f0" strokeWidth="1" />
          <path d="M 11 12 L 10 14.5 L 12 15.5 L 11 17.5" fill="none" stroke="#f59e0b" strokeWidth="1.2" strokeLinecap="round" />
        </svg>
      )}

      {type === 'trapdoor' && (
        <svg viewBox="0 0 24 24" className="w-full h-full">
          <rect x="2" y="8" width="20" height="4.5" rx="1" fill="#78350f" stroke="#fde68a" strokeWidth="1" />
          <circle cx="4.5" cy="10.25" r="1.4" fill="#94a3b8" />
          <circle cx="19.5" cy="10.25" r="1.4" fill="#94a3b8" />
          <path d="M 12 15 L 12 20 M 9.5 17.5 L 12 20.5 L 14.5 17.5" fill="none" stroke="#38bdf8" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      )}

      {type === 'blackhole' && (
        <svg viewBox="0 0 24 24" className="w-full h-full">
          <circle cx="12" cy="12" r="9.5" fill="#1e1b4b" fillOpacity="0.55" stroke="#a855f7" strokeWidth="1.1" strokeDasharray="2.5 2" />
          <ellipse cx="12" cy="12" rx="9" ry="3.2" transform="rotate(-18 12 12)" fill="none" stroke="#e879f9" strokeWidth="1.4" />
          <circle cx="12" cy="12" r="4.6" fill="#030014" stroke="#e9d5ff" strokeWidth="1.3" />
          <circle cx="15.5" cy="7" r="1" fill="#38bdf8" />
          <circle cx="8" cy="16.5" r="0.9" fill="#c084fc" />
        </svg>
      )}

      {type === 'conveyor' && (
        <svg viewBox="0 0 24 24" className="w-full h-full">
          <rect x="2" y="8" width="20" height="8" rx="3" fill="#1e293b" stroke="#38bdf8" strokeWidth="1.4" />
          <polyline points="7,10.5 9.5,12 7,13.5" fill="none" stroke="#38bdf8" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
          <polyline points="11.5,10.5 14,12 11.5,13.5" fill="none" stroke="#38bdf8" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
          <polyline points="16,10.5 18.5,12 16,13.5" fill="none" stroke="#38bdf8" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      )}

      {type === 'glassblock' && (
        <svg viewBox="0 0 24 24" className="w-full h-full">
          <rect x="3" y="3" width="18" height="18" rx="3.5" fill="rgba(186,230,253,0.35)" stroke="#ffffff" strokeWidth="1.5" />
          <line x1="6" y1="18" x2="17" y2="7" stroke="#ffffff" strokeOpacity="0.65" strokeWidth="2" strokeLinecap="round" />
          <line x1="11" y1="18" x2="18" y2="11" stroke="#ffffff" strokeOpacity="0.45" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      )}

      {type === 'dashring' && (
        <svg viewBox="0 0 24 24" className="w-full h-full">
          <circle cx="12" cy="12" r="8.5" fill="rgba(56,189,248,0.22)" stroke="#38bdf8" strokeWidth="2.4" />
          <polyline points="10,8.5 14.5,12 10,15.5" fill="none" stroke="#e0f2fe" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      )}

      {type === 'laserbeam' && (
        <svg viewBox="0 0 24 24" className="w-full h-full">
          <rect x="7" y="2" width="10" height="4" rx="1.2" fill="#334155" />
          <rect x="7" y="18" width="10" height="4" rx="1.2" fill="#334155" />
          <rect x="9.5" y="6" width="5" height="12" fill="#fb7185" />
          <rect x="11" y="6" width="2" height="12" fill="#ffe4e6" />
        </svg>
      )}

      {type === 'shieldorb' && (
        <svg viewBox="0 0 24 24" className="w-full h-full">
          <path d="M12 3.5 L19 6.5 Q18.5 15.5 12 20.5 Q5.5 15.5 5 6.5 Z" fill="#0284c7" stroke="#fde047" strokeWidth="1.8" strokeLinejoin="round" />
        </svg>
      )}

      {type === 'cloudpad' && (
        <svg viewBox="0 0 24 24" className="w-full h-full">
          <rect x="2.5" y="11" width="19" height="7" rx="3.5" fill="#ffffff" fillOpacity="0.92" stroke="#bae6fd" strokeWidth="1.2" />
          <circle cx="8" cy="11.5" r="3.5" fill="#ffffff" />
          <circle cx="13" cy="10.2" r="4" fill="#ffffff" />
          <circle cx="17" cy="12" r="2.8" fill="#ffffff" />
        </svg>
      )}

      {type === 'dragonegg' && (
        <svg viewBox="0 0 24 24" className="w-full h-full">
          <ellipse cx="12" cy="19.5" rx="7" ry="2.2" fill="#475569" stroke="#94a3b8" strokeWidth="1" />
          <path
            d="M12 3 C16.5 4.2 18 11 16.5 18.5 Q12 20 7.5 18.5 C6 11 7.5 4.2 12 3 Z"
            fill="#1e293b"
            stroke="#f97316"
            strokeWidth="1.4"
          />
          <polyline points="10.5,8 12.6,10.8 10.6,13.5 13.5,16" fill="none" stroke="#38bdf8" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="9.6" cy="12" r="1.2" fill="#f59e0b" />
        </svg>
      )}

      {type === 'metal' && (
        <svg viewBox="0 0 24 24" className="w-full h-full">
          <rect x="2.5" y="4" width="19" height="16" rx="1.8" fill="#64748b" stroke="#cbd5e1" strokeWidth="1.4" />
          <line x1="4" y1="8" x2="20" y2="8" stroke="#94a3b8" strokeWidth="1.2" />
          <line x1="5" y1="18" x2="18" y2="6" stroke="#e2e8f0" strokeOpacity="0.4" strokeWidth="2.2" />
          <circle cx="5.5" cy="7" r="1.1" fill="#e2e8f0" />
          <circle cx="18.5" cy="7" r="1.1" fill="#e2e8f0" />
          <circle cx="5.5" cy="17" r="1.1" fill="#e2e8f0" />
          <circle cx="18.5" cy="17" r="1.1" fill="#e2e8f0" />
        </svg>
      )}

      {type === 'brick' && (
        <svg viewBox="0 0 24 24" className="w-full h-full">
          <rect x="2.5" y="4" width="19" height="16" rx="1.2" fill="#991b1b" stroke="#450a0a" strokeWidth="1.2" />
          <line x1="2.5" y1="9.3" x2="21.5" y2="9.3" stroke="#d6d3d1" strokeWidth="1.3" />
          <line x1="2.5" y1="14.7" x2="21.5" y2="14.7" stroke="#d6d3d1" strokeWidth="1.3" />
          <line x1="12" y1="4" x2="12" y2="9.3" stroke="#d6d3d1" strokeWidth="1.3" />
          <line x1="7.5" y1="9.3" x2="7.5" y2="14.7" stroke="#d6d3d1" strokeWidth="1.3" />
          <line x1="16.5" y1="9.3" x2="16.5" y2="14.7" stroke="#d6d3d1" strokeWidth="1.3" />
          <line x1="12" y1="14.7" x2="12" y2="20" stroke="#d6d3d1" strokeWidth="1.3" />
        </svg>
      )}

      {type === 'wood' && (
        <svg viewBox="0 0 24 24" className="w-full h-full">
          <rect x="2.5" y="4" width="19" height="16" rx="1.4" fill="#92400e" stroke="#451a03" strokeWidth="1.2" />
          <line x1="2.5" y1="9.3" x2="21.5" y2="9.3" stroke="#451a03" strokeWidth="1.1" />
          <line x1="2.5" y1="14.7" x2="21.5" y2="14.7" stroke="#451a03" strokeWidth="1.1" />
          <line x1="4" y1="6.7" x2="15" y2="6.7" stroke="#b45309" strokeWidth="1.2" />
          <circle cx="17" cy="12" r="1.2" fill="#451a03" />
          <line x1="13" y1="14.7" x2="13" y2="20" stroke="#451a03" strokeWidth="1.1" />
        </svg>
      )}

      {type === 'stone' && (
        <svg viewBox="0 0 24 24" className="w-full h-full">
          <rect x="2.5" y="4" width="19" height="16" rx="1.2" fill={stoneFill} stroke={stoneStroke} strokeWidth="1.2" />
          <line x1="2.5" y1="12" x2="21.5" y2="12" stroke={stoneMortar} strokeWidth="1.4" />
          <line x1="14" y1="4" x2="14" y2="12" stroke={stoneMortar} strokeWidth="1.4" />
          <line x1="9" y1="12" x2="9" y2="20" stroke={stoneMortar} strokeWidth="1.4" />
          <line x1="3.5" y1="5.2" x2="20.5" y2="5.2" stroke={isPaper ? '#ffffff' : '#cbd5e1'} strokeOpacity={isPaper ? 0.9 : 0.6} strokeWidth="1.2" />
        </svg>
      )}

      {type === 'girder' && (
        <svg viewBox="0 0 24 24" className="w-full h-full">
          <rect x="2" y="6" width="20" height="3" fill="#64748b" stroke="#1e293b" strokeWidth="0.9" />
          <rect x="2" y="15" width="20" height="3" fill="#64748b" stroke="#1e293b" strokeWidth="0.9" />
          <line x1="3.5" y1="9" x2="8.5" y2="15" stroke="#94a3b8" strokeWidth="2" />
          <line x1="8.5" y1="15" x2="13.5" y2="9" stroke="#94a3b8" strokeWidth="2" />
          <line x1="13.5" y1="9" x2="18.5" y2="15" stroke="#94a3b8" strokeWidth="2" />
          <line x1="18.5" y1="15" x2="21" y2="11" stroke="#94a3b8" strokeWidth="2" />
        </svg>
      )}

      {type === 'scaffold' && (
        <svg viewBox="0 0 24 24" className="w-full h-full">
          <rect x="2.5" y="4" width="19" height="3.2" rx="1" fill="#d97706" stroke="#78350f" strokeWidth="0.9" />
          <line x1="4.5" y1="7.2" x2="4.5" y2="20" stroke="#94a3b8" strokeWidth="2" />
          <line x1="19.5" y1="7.2" x2="19.5" y2="20" stroke="#94a3b8" strokeWidth="2" />
          <line x1="4.5" y1="7.5" x2="19.5" y2="19.5" stroke="#cbd5e1" strokeWidth="1.4" />
          <line x1="19.5" y1="7.5" x2="4.5" y2="19.5" stroke="#cbd5e1" strokeWidth="1.4" />
        </svg>
      )}

      {type === 'pillar' && (
        <svg viewBox="0 0 24 24" className="w-full h-full">
          <rect x="6" y="3" width="12" height="3" rx="0.8" fill="#e2e8f0" stroke="#64748b" strokeWidth="0.9" />
          <rect x="7.8" y="6" width="8.4" height="12" fill="#cbd5e1" stroke="#64748b" strokeWidth="0.9" />
          <line x1="10.2" y1="6.5" x2="10.2" y2="17.5" stroke="#94a3b8" strokeWidth="1" />
          <line x1="13.8" y1="6.5" x2="13.8" y2="17.5" stroke="#94a3b8" strokeWidth="1" />
          <rect x="6" y="18" width="12" height="3" rx="0.8" fill="#e2e8f0" stroke="#64748b" strokeWidth="0.9" />
        </svg>
      )}

      {type === 'particleemitter' && (
        <svg viewBox="0 0 24 24" className="w-full h-full">
          <circle cx="12" cy="14" r="5" fill="#0f172a" stroke="#38bdf8" strokeWidth="1.8" />
          <circle cx="12" cy="14" r="2.2" fill="#38bdf8" />
          <circle cx="8" cy="7" r="1.4" fill="#fde047" />
          <circle cx="12.5" cy="4.5" r="1.6" fill="#38bdf8" />
          <circle cx="16.5" cy="7.5" r="1.3" fill="#f97316" />
          <circle cx="5.5" cy="11" r="1.1" fill="#e0f2fe" />
          <circle cx="18.5" cy="11.5" r="1.1" fill="#fde047" />
        </svg>
      )}

      {type === 'door' && (
        <svg viewBox="0 0 24 24" className="w-full h-full">
          <rect x="5" y="2.5" width="14" height="19" rx="2.5" fill="#0f172a" stroke="#cbd5e1" strokeWidth="1.3" />
          <rect x="7" y="4.5" width="10" height="16.5" rx="1.5" fill="#b45309" />
          <rect x="8.5" y="6.2" width="7" height="5" rx="0.8" fill="#78350f" />
          <rect x="8.5" y="12.8" width="7" height="5" rx="0.8" fill="#78350f" />
          <circle cx="15.2" cy="12.2" r="1.2" fill="#fde047" />
        </svg>
      )}

      {type === 'cubio_npc' && (
        <svg viewBox="0 0 24 24" className="w-full h-full">
          <rect x="6.5" y="18.5" width="4" height="2.6" rx="1.2" fill="#1e293b" />
          <rect x="13.5" y="18.5" width="4" height="2.6" rx="1.2" fill="#1e293b" />
          <rect x="4.5" y="4.5" width="15" height="14.8" rx="4" fill="#38bdf8" stroke="#ffffff" strokeWidth="1.3" />
          <circle cx="9.6" cy="10.8" r="1.4" fill="#0f172a" />
          <circle cx="14.4" cy="10.8" r="1.4" fill="#0f172a" />
          <circle cx="10" cy="10.3" r="0.5" fill="#ffffff" />
          <circle cx="14.8" cy="10.3" r="0.5" fill="#ffffff" />
          <path d="M9.3 14.5 Q12 16.8 14.7 14.5" fill="none" stroke="#0f172a" strokeWidth="1.4" strokeLinecap="round" />
        </svg>
      )}

      {type === 'npc_car' && (
        <svg viewBox="0 0 24 24" className="w-full h-full">
          <rect x="5" y="6.5" width="12.5" height="6" rx="2" fill="#38bdf8" stroke="#0f172a" strokeWidth="1" />
          <rect x="2.5" y="11" width="19" height="6.5" rx="2.5" fill="#38bdf8" stroke="#0f172a" strokeWidth="1.1" />
          <rect x="7" y="8" width="3.5" height="3" rx="0.6" fill="#0f172a" />
          <rect x="12" y="8" width="4" height="3" rx="0.6" fill="#0f172a" />
          <circle cx="7" cy="18" r="2.4" fill="#0f172a" stroke="#cbd5e1" strokeWidth="0.9" />
          <circle cx="17" cy="18" r="2.4" fill="#0f172a" stroke="#cbd5e1" strokeWidth="0.9" />
        </svg>
      )}

      {type === 'car_truck' && (
        <svg viewBox="0 0 24 24" className="w-full h-full">
          <rect x="2" y="6" width="13.5" height="11" rx="1.8" fill="#e2e8f0" stroke="#334155" strokeWidth="1.1" />
          <rect x="3" y="10.5" width="11.5" height="2" fill="#f59e0b" />
          <path d="M16 9 L20.5 9 Q22 9 22 11 L22 17 L16 17 Z" fill="#f59e0b" stroke="#0f172a" strokeWidth="1" />
          <rect x="17.5" y="10.5" width="3.5" height="2.8" rx="0.5" fill="#0f172a" />
          <circle cx="6.5" cy="18" r="2.3" fill="#0f172a" stroke="#cbd5e1" strokeWidth="0.9" />
          <circle cx="18.5" cy="18" r="2.3" fill="#0f172a" stroke="#cbd5e1" strokeWidth="0.9" />
        </svg>
      )}

      {type === 'car_sportscar' && (
        <svg viewBox="0 0 24 24" className="w-full h-full">
          <path d="M2 15.5 L2 11.5 L6.5 11.5 L9.5 8 L15.5 8 L19 11.5 L22 12.5 L22 15.5 Z" fill="#ef4444" stroke="#0f172a" strokeWidth="1.1" />
          <path d="M9.5 11.2 L10.5 9 L15 9 L17.5 11.2 Z" fill="#0f172a" />
          <rect x="3.5" y="13.2" width="16.5" height="1.2" fill="#f8fafc" />
          <circle cx="7" cy="16.8" r="2.3" fill="#0f172a" stroke="#cbd5e1" strokeWidth="0.9" />
          <circle cx="17.5" cy="16.8" r="2.3" fill="#0f172a" stroke="#cbd5e1" strokeWidth="0.9" />
        </svg>
      )}

      {type === 'car_bus' && (
        <svg viewBox="0 0 24 24" className="w-full h-full">
          <rect x="2" y="6.5" width="20" height="10.5" rx="2.5" fill="#eab308" stroke="#0f172a" strokeWidth="1.1" />
          <rect x="4" y="8.5" width="4" height="3.5" rx="0.7" fill="#0f172a" />
          <rect x="9.5" y="8.5" width="4" height="3.5" rx="0.7" fill="#0f172a" />
          <rect x="15" y="8.5" width="4.5" height="3.5" rx="0.7" fill="#0f172a" />
          <rect x="2.5" y="13.2" width="19" height="1.4" fill="#1e293b" />
          <circle cx="6.8" cy="18" r="2.2" fill="#0f172a" stroke="#cbd5e1" strokeWidth="0.9" />
          <circle cx="17.2" cy="18" r="2.2" fill="#0f172a" stroke="#cbd5e1" strokeWidth="0.9" />
        </svg>
      )}

      {type === 'car_train' && (
        <svg viewBox="0 0 24 24" className="w-full h-full">
          <rect x="2" y="7.5" width="8.5" height="9" rx="1.4" fill="#334155" stroke="#0f172a" strokeWidth="1" />
          <rect x="11.5" y="6.5" width="10.5" height="10" rx="2.5" fill="#dc2626" stroke="#0f172a" strokeWidth="1" />
          <rect x="15.5" y="8.5" width="4" height="3.2" rx="0.6" fill="#0f172a" />
          <circle cx="20.6" cy="13.8" r="1.2" fill="#fef08a" />
          <rect x="2" y="13.2" width="19.5" height="1.5" fill="#fde047" />
          <circle cx="5.5" cy="17.6" r="2" fill="#0f172a" stroke="#cbd5e1" strokeWidth="0.8" />
          <circle cx="14.5" cy="17.6" r="2" fill="#0f172a" stroke="#cbd5e1" strokeWidth="0.8" />
          <circle cx="19" cy="17.6" r="2" fill="#0f172a" stroke="#cbd5e1" strokeWidth="0.8" />
        </svg>
      )}

      {type === 'car_train_track' && (
        <svg viewBox="0 0 24 24" className="w-full h-full">
          <rect x="2" y="13" width="20" height="4" rx="1" fill="#334155" opacity="0.55" />
          <rect x="4" y="11.5" width="2.6" height="6" rx="0.6" fill="#78350f" />
          <rect x="8.8" y="11.5" width="2.6" height="6" rx="0.6" fill="#78350f" />
          <rect x="13.6" y="11.5" width="2.6" height="6" rx="0.6" fill="#78350f" />
          <rect x="18.2" y="11.5" width="2.6" height="6" rx="0.6" fill="#78350f" />
          <rect x="2" y="9.5" width="20" height="3" rx="0.8" fill="#64748b" />
          <rect x="2" y="9.5" width="20" height="1.1" fill="#e2e8f0" />
        </svg>
      )}

      {type === 'exp_giant_3x' && (
        <svg viewBox="0 0 24 24" className="w-full h-full">
          <rect x="3" y="3" width="18" height="18" rx="5" fill="#f97316" fillOpacity="0.35" stroke="#fb923c" strokeWidth="1.5" />
          <text x="12" y="15.2" textAnchor="middle" fill="#ffffff" fontSize="9.5" fontWeight="900">
            3X
          </text>
        </svg>
      )}

      {type === 'exp_enemy_morph' && (
        <svg viewBox="0 0 24 24" className="w-full h-full">
          <rect x="3" y="3" width="18" height="18" rx="5" fill="#a855f7" fillOpacity="0.35" stroke="#c084fc" strokeWidth="1.5" />
          <rect x="7" y="7.5" width="10" height="9" rx="2.5" fill="#ef4444" stroke="#ffffff" strokeWidth="1" />
          <rect x="9.2" y="10.4" width="1.8" height="2.1" fill="#0f172a" />
          <rect x="13" y="10.4" width="1.8" height="2.1" fill="#0f172a" />
        </svg>
      )}

      {type === 'exp_magnet' && (
        <svg viewBox="0 0 24 24" className="w-full h-full">
          <rect x="3" y="3" width="18" height="18" rx="5" fill="#ef4444" fillOpacity="0.32" stroke="#f87171" strokeWidth="1.5" />
          <path d="M7.5 13.5 A4.5 4.5 0 0 1 16.5 13.5" fill="none" stroke="#ef4444" strokeWidth="2.8" />
          <rect x="6.2" y="13.2" width="2.6" height="3.8" fill="#f8fafc" />
          <rect x="15.2" y="13.2" width="2.6" height="3.8" fill="#f8fafc" />
        </svg>
      )}

      {type === 'exp_slowmo' && (
        <svg viewBox="0 0 24 24" className="w-full h-full">
          <rect x="3" y="3" width="18" height="18" rx="5" fill="#06b6d4" fillOpacity="0.32" stroke="#22d3ee" strokeWidth="1.5" />
          <circle cx="12" cy="12" r="5" fill="none" stroke="#ffffff" strokeWidth="1.6" />
          <path d="M12 8.8 V12 L14.8 13" fill="none" stroke="#ffffff" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      )}

      {type === 'exp_phase' && (
        <svg viewBox="0 0 24 24" className="w-full h-full">
          <rect x="3" y="3" width="18" height="18" rx="5" fill="#e2e8f0" fillOpacity="0.28" stroke="#f8fafc" strokeWidth="1.5" />
          <path d="M7.5 12 A4.5 4.5 0 0 1 16.5 12 V17 L14.2 15.4 L12 17 L9.8 15.4 L7.5 17 Z" fill="#f8fafc" />
          <circle cx="10.4" cy="11.5" r="0.9" fill="#0f172a" />
          <circle cx="13.6" cy="11.5" r="0.9" fill="#0f172a" />
        </svg>
      )}

      {type === 'exp_rainbow_bounce' && (
        <svg viewBox="0 0 24 24" className="w-full h-full">
          <defs>
            <linearGradient id="expRbGrad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#f43f5e" />
              <stop offset="35%" stopColor="#facc15" />
              <stop offset="68%" stopColor="#34d399" />
              <stop offset="100%" stopColor="#818cf8" />
            </linearGradient>
          </defs>
          <rect x="2.5" y="6" width="19" height="12" rx="3.5" fill="url(#expRbGrad)" stroke="#ffffff" strokeWidth="1.4" />
          <path d="M8.5 13.5 L12 9.5 L15.5 13.5" fill="none" stroke="#ffffff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      )}

      {type === 'exp_surprise_box' && (
        <svg viewBox="0 0 24 24" className="w-full h-full">
          <rect x="3" y="3" width="18" height="18" rx="4" fill="#facc15" fillOpacity="0.72" stroke="#fef08a" strokeWidth="1.5" />
          <text x="12" y="16" textAnchor="middle" fill="#ffffff" fontSize="13" fontWeight="900">
            ?
          </text>
        </svg>
      )}

      {type === 'exp_turbo_ice' && (
        <svg viewBox="0 0 24 24" className="w-full h-full">
          <rect x="2.5" y="6.5" width="19" height="11" rx="3" fill="#06b6d4" fillOpacity="0.7" stroke="#e0f2fe" strokeWidth="1.4" />
          <path d="M7.5 9.5 L10.5 12 L7.5 14.5 M13 9.5 L16 12 L13 14.5" fill="none" stroke="#ffffff" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      )}

      {type === 'exp_zero_g_zone' && (
        <svg viewBox="0 0 24 24" className="w-full h-full">
          <rect x="3" y="3" width="18" height="18" rx="6" fill="#818cf8" fillOpacity="0.28" stroke="#a5b4fc" strokeWidth="1.4" strokeDasharray="3 2" />
          <circle cx="9.5" cy="10" r="1.4" fill="#e0e7ff" />
          <circle cx="14.5" cy="13.5" r="1.8" fill="#e0e7ff" />
          <circle cx="12" cy="7.5" r="0.9" fill="#ffffff" />
        </svg>
      )}
    </div>
  );
};
