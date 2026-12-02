import React from 'react';
import { SURVIVAL_ITEMS, SurvivalItemId } from '../services/survivalService';
import { getModItemCustomSvg, resolveSurvivalItemDef } from '../services/survivalModService';

interface SurvivalItemIconProps {
  itemId: SurvivalItemId;
  size?: number;
  className?: string;
}

export const SurvivalItemIcon: React.FC<SurvivalItemIconProps> = ({
  itemId,
  size = 26,
  className = '',
}) => {
  const customSvg = getModItemCustomSvg(itemId);
  if (customSvg) {
    return (
      <img
        src={customSvg}
        alt={itemId}
        style={{ width: size, height: size }}
        className={`object-contain ${className}`}
      />
    );
  }
  const def = SURVIVAL_ITEMS[itemId] || resolveSurvivalItemDef(itemId);

  // Tools: Pickaxes
  if (
    itemId === 'wood_pickaxe' ||
    itemId === 'stone_pickaxe' ||
    itemId === 'iron_pickaxe' ||
    itemId === 'gold_pickaxe' ||
    itemId === 'crystal_pickaxe'
  ) {
    const headCol =
      itemId === 'crystal_pickaxe'
        ? '#38bdf8'
        : itemId === 'gold_pickaxe'
        ? '#facc15'
        : itemId === 'iron_pickaxe'
        ? '#e2e8f0'
        : itemId === 'stone_pickaxe'
        ? '#94a3b8'
        : '#d97706';
    const headEdge =
      itemId === 'crystal_pickaxe'
        ? '#7e22ce'
        : itemId === 'gold_pickaxe'
        ? '#a16207'
        : itemId === 'iron_pickaxe'
        ? '#475569'
        : itemId === 'stone_pickaxe'
        ? '#334155'
        : '#78350f';
    return (
      <svg width={size} height={size} viewBox="0 0 32 32" className={className}>
        {/* Wood or Gold handle */}
        <path
          d="M6 26 L20 12"
          stroke={itemId === 'crystal_pickaxe' ? '#b45309' : '#92400e'}
          strokeWidth="4"
          strokeLinecap="round"
        />
        <path
          d="M6 26 L20 12"
          stroke={itemId === 'crystal_pickaxe' ? '#facc15' : '#d97706'}
          strokeWidth="2"
          strokeLinecap="round"
        />
        {/* Curved pickaxe head */}
        <path
          d="M11 6 C17 5, 24 8, 27 15 L23 17 C21 12, 16 10, 12 10 Z"
          fill={headCol}
          stroke={headEdge}
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        <path
          d="M14 8 C18 8, 22 10, 24 14"
          stroke="#ffffff"
          strokeOpacity="0.75"
          strokeWidth="1.3"
          fill="none"
          strokeLinecap="round"
        />
        {itemId === 'crystal_pickaxe' && (
          <circle cx="20" cy="11" r="2" fill="#e879f9" />
        )}
      </svg>
    );
  }

  // Weapons: Swords
  if (
    itemId === 'wood_sword' ||
    itemId === 'stone_sword' ||
    itemId === 'iron_sword' ||
    itemId === 'gold_sword' ||
    itemId === 'crystal_sword'
  ) {
    const bladeCol =
      itemId === 'crystal_sword'
        ? '#38bdf8'
        : itemId === 'gold_sword'
        ? '#fde047'
        : itemId === 'iron_sword'
        ? '#f1f5f9'
        : itemId === 'stone_sword'
        ? '#cbd5e1'
        : '#d97706';
    const bladeEdge =
      itemId === 'crystal_sword'
        ? '#7e22ce'
        : itemId === 'gold_sword'
        ? '#b45309'
        : itemId === 'iron_sword'
        ? '#0284c7'
        : itemId === 'stone_sword'
        ? '#475569'
        : '#78350f';
    return (
      <svg width={size} height={size} viewBox="0 0 32 32" className={className}>
        {/* Blade */}
        <path
          d="M13 19 L25 5 L27 7 L15 21 Z"
          fill={bladeCol}
          stroke={bladeEdge}
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        {itemId === 'crystal_sword' && (
          <path d="M16 17 L24 7" stroke="#e0f2fe" strokeWidth="1.4" strokeLinecap="round" />
        )}
        {/* Crossguard */}
        <path
          d="M9 15 L17 23"
          stroke={itemId === 'crystal_sword' ? '#facc15' : '#475569'}
          strokeWidth="3.5"
          strokeLinecap="round"
        />
        {/* Grip & pommel */}
        <path
          d="M6 26 L12 20"
          stroke="#78350f"
          strokeWidth="3.2"
          strokeLinecap="round"
        />
        <circle
          cx="5.5"
          cy="26.5"
          r="2.2"
          fill={itemId === 'crystal_sword' ? '#a855f7' : '#facc15'}
          stroke={itemId === 'crystal_sword' ? '#6b21a8' : '#92400e'}
          strokeWidth="1"
        />
      </svg>
    );
  }

  // Torch
  if (itemId === 'torch') {
    return (
      <svg width={size} height={size} viewBox="0 0 32 32" className={className}>
        <rect x="13.5" y="13" width="5" height="15" rx="1" fill="#92400e" stroke="#451a03" strokeWidth="1.2" />
        <ellipse cx="16" cy="9.5" rx="5.5" ry="6.5" fill="#fb923c" />
        <ellipse cx="16" cy="10" rx="3.2" ry="4.5" fill="#fde047" />
        <circle cx="16" cy="10.5" r="1.5" fill="#ffffff" />
      </svg>
    );
  }

  // Stick
  if (itemId === 'stick') {
    return (
      <svg width={size} height={size} viewBox="0 0 32 32" className={className}>
        <path d="M6 26 L25 7" stroke="#78350f" strokeWidth="5.5" strokeLinecap="round" />
        <path d="M6 26 L25 7" stroke="#d97706" strokeWidth="3" strokeLinecap="round" />
        <path d="M15 17 L18 11" stroke="#92400e" strokeWidth="2.4" strokeLinecap="round" />
      </svg>
    );
  }

  // Coal Lump
  if (itemId === 'coal') {
    return (
      <svg width={size} height={size} viewBox="0 0 32 32" className={className}>
        <polygon
          points="9,8 21,6 27,14 23,25 11,26 5,18"
          fill="#1e293b"
          stroke="#0f172a"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        <polygon points="10,10 18,9 15,15 8,16" fill="#475569" opacity="0.8" />
        <polygon points="18,16 24,15 22,22 15,22" fill="#334155" opacity="0.7" />
      </svg>
    );
  }

  // Iron & Gold Ingots
  if (itemId === 'iron_ingot' || itemId === 'gold_ingot') {
    const topC = itemId === 'gold_ingot' ? '#fef08a' : '#f8fafc';
    const midC = itemId === 'gold_ingot' ? '#facc15' : '#cbd5e1';
    const sideC = itemId === 'gold_ingot' ? '#ca8a04' : '#64748b';
    return (
      <svg width={size} height={size} viewBox="0 0 32 32" className={className}>
        <polygon
          points="5,19 11,10 27,10 21,19"
          fill={topC}
          stroke={sideC}
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
        <polygon
          points="5,19 21,19 21,24 5,24"
          fill={midC}
          stroke={sideC}
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
        <polygon
          points="21,19 27,10 27,15 21,24"
          fill={sideC}
          stroke={sideC}
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  // Sky Crystal
  if (itemId === 'crystal') {
    return (
      <svg width={size} height={size} viewBox="0 0 32 32" className={className}>
        <polygon
          points="16,3 25,13 21,27 11,27 7,13"
          fill="#38bdf8"
          stroke="#0284c7"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        <polygon points="16,3 25,13 16,18 7,13" fill="#bae6fd" opacity="0.8" />
        <polygon points="16,18 21,27 11,27" fill="#a855f7" opacity="0.65" />
      </svg>
    );
  }

  // Cavern Ruby
  if (itemId === 'ruby') {
    return (
      <svg width={size} height={size} viewBox="0 0 32 32" className={className}>
        <polygon
          points="16,4 26,12 22,26 10,26 6,12"
          fill="#f43f5e"
          stroke="#9f1239"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        <polygon points="16,4 26,12 16,17 6,12" fill="#fda4af" opacity="0.78" />
        <polygon points="16,17 22,26 10,26" fill="#be123c" opacity="0.7" />
      </svg>
    );
  }

  // Raw Fish & Cooked Fish
  if (itemId === 'raw_fish' || itemId === 'cooked_fish') {
    const isCooked = itemId === 'cooked_fish';
    return (
      <svg width={size} height={size} viewBox="0 0 32 32" className={className}>
        <polygon
          points="24,16 30,10 30,22"
          fill={isCooked ? '#d97706' : '#0284c7'}
          stroke={isCooked ? '#78350f' : '#0369a1'}
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
        <ellipse
          cx="15"
          cy="16"
          rx="10"
          ry="6.5"
          fill={isCooked ? '#f59e0b' : '#38bdf8'}
          stroke={isCooked ? '#92400e' : '#0284c7'}
          strokeWidth="1.5"
        />
        <circle cx="9.5" cy="14.5" r="1.5" fill="#0f172a" />
        <circle cx="9.2" cy="14.2" r="0.5" fill="#ffffff" />
        {isCooked ? (
          <path d="M13 13 L16 19 M17 13 L20 19" stroke="#78350f" strokeWidth="1.6" strokeLinecap="round" />
        ) : (
          <path d="M14 14 Q17 16 14 18" stroke="#bae6fd" strokeWidth="1.6" fill="none" strokeLinecap="round" />
        )}
      </svg>
    );
  }

  // Raw Meat & Cooked Roast
  if (itemId === 'raw_meat' || itemId === 'cooked_roast') {
    const isCooked = itemId === 'cooked_roast';
    return (
      <svg width={size} height={size} viewBox="0 0 32 32" className={className}>
        <path
          d="M7 18 C5 11, 12 6, 20 8 C26 9, 28 16, 24 21 C20 26, 9 25, 7 18 Z"
          fill={isCooked ? '#c2410c' : '#fb7185'}
          stroke={isCooked ? '#7c2d12' : '#be123c'}
          strokeWidth="1.6"
        />
        <circle cx="20" cy="14" r="3" fill="#fef3c7" stroke={isCooked ? '#9a3412' : '#e11d48'} strokeWidth="1.2" />
        {isCooked ? (
          <path d="M11 14 L15 18 M13 11 L17 15" stroke="#431407" strokeWidth="1.8" strokeLinecap="round" />
        ) : (
          <path d="M10 15 Q14 12 16 17" stroke="#ffe4e6" strokeWidth="2" fill="none" strokeLinecap="round" />
        )}
      </svg>
    );
  }

  // Crafter Workbench Cube
  if (itemId === 'crafter') {
    return (
      <svg width={size} height={size} viewBox="0 0 32 32" className={className}>
        <rect x="4" y="4" width="24" height="24" fill="#d97706" stroke="#78350f" strokeWidth="1.6" />
        <rect x="4" y="4" width="24" height="6" fill="#f59e0b" />
        <rect x="8" y="9" width="16" height="14" fill="#fef3c7" stroke="#78350f" strokeWidth="1.2" />
        <line x1="13.3" y1="9" x2="13.3" y2="23" stroke="#92400e" strokeWidth="1.2" />
        <line x1="18.6" y1="9" x2="18.6" y2="23" stroke="#92400e" strokeWidth="1.2" />
        <line x1="8" y1="13.6" x2="24" y2="13.6" stroke="#92400e" strokeWidth="1.2" />
        <line x1="8" y1="18.3" x2="24" y2="18.3" stroke="#92400e" strokeWidth="1.2" />
      </svg>
    );
  }

  // Cooker Furnace Cube
  if (itemId === 'cooker') {
    return (
      <svg width={size} height={size} viewBox="0 0 32 32" className={className}>
        <rect x="4" y="4" width="24" height="24" fill="#64748b" stroke="#334155" strokeWidth="1.6" />
        <rect x="6" y="6" width="20" height="5" fill="#94a3b8" />
        <rect x="8" y="13" width="16" height="12" fill="#0f172a" />
        <ellipse cx="16" cy="20" rx="5.5" ry="4" fill="#f97316" />
        <ellipse cx="16" cy="21" rx="3" ry="2.2" fill="#fde047" />
      </svg>
    );
  }

  // Cozy Bed
  if (itemId === 'bed') {
    return (
      <svg width={size} height={size} viewBox="0 0 32 32" className={className}>
        <rect x="3" y="13" width="3" height="14" fill="#78350f" />
        <rect x="26" y="16" width="3" height="11" fill="#78350f" />
        <rect x="5" y="19" width="22" height="5" fill="#92400e" />
        <rect x="5" y="14" width="7" height="5" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="1" />
        <rect x="11" y="14" width="16" height="6" fill="#e11d48" stroke="#9f1239" strokeWidth="1" />
      </svg>
    );
  }

  // Wood Ladder
  if (itemId === 'ladder') {
    return (
      <svg width={size} height={size} viewBox="0 0 32 32" className={className}>
        <rect x="7" y="3" width="3.5" height="26" fill="#b45309" stroke="#78350f" strokeWidth="1" />
        <rect x="21.5" y="3" width="3.5" height="26" fill="#b45309" stroke="#78350f" strokeWidth="1" />
        <rect x="8" y="7" width="16" height="3" fill="#f59e0b" />
        <rect x="8" y="14.5" width="16" height="3" fill="#f59e0b" />
        <rect x="8" y="22" width="16" height="3" fill="#f59e0b" />
      </svg>
    );
  }

  // Wood Door
  if (itemId === 'door') {
    return (
      <svg width={size} height={size} viewBox="0 0 32 32" className={className}>
        <rect x="8" y="3" width="16" height="26" fill="#b45309" stroke="#78350f" strokeWidth="1.6" />
        <rect x="11" y="6" width="10" height="8" fill="#d97706" stroke="#78350f" strokeWidth="1" />
        <rect x="11" y="17" width="10" height="8" fill="#92400e" stroke="#78350f" strokeWidth="1" />
        <circle cx="21" cy="16" r="1.6" fill="#fde047" />
      </svg>
    );
  }

  // Wood Fence
  if (itemId === 'fence') {
    return (
      <svg width={size} height={size} viewBox="0 0 32 32" className={className}>
        <rect x="6" y="7" width="5" height="21" fill="#b45309" stroke="#78350f" strokeWidth="1" />
        <rect x="21" y="7" width="5" height="21" fill="#b45309" stroke="#78350f" strokeWidth="1" />
        <rect x="3" y="11" width="26" height="3.5" fill="#f59e0b" stroke="#78350f" strokeWidth="1" />
        <rect x="3" y="19" width="26" height="3.5" fill="#f59e0b" stroke="#78350f" strokeWidth="1" />
      </svg>
    );
  }

  // Glass Window Pane
  if (itemId === 'window_pane') {
    return (
      <svg width={size} height={size} viewBox="0 0 32 32" className={className}>
        <rect x="5" y="5" width="22" height="22" fill="rgba(186,230,253,0.65)" stroke="#92400e" strokeWidth="2.5" />
        <line x1="16" y1="5" x2="16" y2="27" stroke="#92400e" strokeWidth="1.8" />
        <line x1="5" y1="16" x2="27" y2="16" stroke="#92400e" strokeWidth="1.8" />
        <path d="M8 12 L13 8 M19 23 L24 19" stroke="#ffffff" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
    );
  }

  // Crystal Lantern
  if (itemId === 'crystal_lamp') {
    return (
      <svg width={size} height={size} viewBox="0 0 32 32" className={className}>
        <rect x="11" y="4" width="10" height="3" fill="#475569" />
        <rect x="9" y="7" width="14" height="17" fill="#0f172a" stroke="#64748b" strokeWidth="1.6" />
        <polygon points="16,9 21,15.5 16,22 11,15.5" fill="#38bdf8" stroke="#a855f7" strokeWidth="1.2" />
        <rect x="10" y="24" width="12" height="3.5" fill="#475569" />
      </svg>
    );
  }

  // Campfire
  if (itemId === 'campfire') {
    return (
      <svg width={size} height={size} viewBox="0 0 32 32" className={className}>
        <ellipse cx="16" cy="17" rx="7" ry="9" fill="#f97316" />
        <ellipse cx="16" cy="18" rx="4.2" ry="6" fill="#fde047" />
        <rect x="5" y="22" width="22" height="4.5" rx="1" fill="#78350f" />
        <rect x="7" y="25" width="18" height="3.5" rx="1" fill="#475569" />
      </svg>
    );
  }

  // Reef Coral
  if (itemId === 'coral') {
    return (
      <svg width={size} height={size} viewBox="0 0 32 32" className={className}>
        <path d="M16 27 L16 10 M16 18 L9 12 M16 15 L23 9 M9 18 L9 10" stroke="#f472b6" strokeWidth="3.5" strokeLinecap="round" />
        <circle cx="9" cy="10" r="2.2" fill="#fb7185" />
        <circle cx="16" cy="9" r="2.2" fill="#fb7185" />
        <circle cx="23" cy="9" r="2.2" fill="#f472b6" />
      </svg>
    );
  }

  // Glow Mushroom
  if (itemId === 'glow_shroom') {
    return (
      <svg width={size} height={size} viewBox="0 0 32 32" className={className}>
        <rect x="13" y="16" width="6" height="11" rx="2" fill="#e0f2fe" stroke="#7dd3fc" strokeWidth="1.2" />
        <path d="M6 17 C6 8, 26 8, 26 17 Z" fill="#22d3ee" stroke="#7e22ce" strokeWidth="1.4" />
        <circle cx="12" cy="13" r="1.6" fill="#e879f9" />
        <circle cx="19" cy="12.5" r="1.4" fill="#ffffff" />
      </svg>
    );
  }

  // Sharp Square Block Icons (Grass, Dirt, Sand, Stone, Snow, Ice, Ores, Glass, Brick, Wood, Leaves, Cactus, Planks)
  const topColor = def?.color || '#94a3b8';
  const baseColor = def?.accentColor || '#475569';
  const isOre =
    itemId === 'coal_ore' ||
    itemId === 'iron_ore' ||
    itemId === 'gold_ore' ||
    itemId === 'crystal_ore' ||
    itemId === 'ruby_ore';

  return (
    <svg width={size} height={size} viewBox="0 0 32 32" className={className}>
      <rect
        x="4"
        y="4"
        width="24"
        height="24"
        fill={isOre ? '#64748b' : itemId === 'glass' ? 'rgba(224,242,254,0.6)' : topColor}
        stroke="rgba(255,255,255,0.7)"
        strokeWidth="1.5"
      />
      {(itemId === 'grass' ||
        itemId === 'snow' ||
        itemId === 'jungle_grass' ||
        itemId === 'blossom_grass' ||
        itemId === 'mycelium') && (
        <>
          <rect x="4" y="12" width="24" height="16" fill={baseColor} />
          <rect
            x="4"
            y="4"
            width="24"
            height="9"
            fill={
              itemId === 'snow'
                ? '#ffffff'
                : itemId === 'jungle_grass'
                ? '#34d399'
                : itemId === 'blossom_grass'
                ? '#f472b6'
                : itemId === 'mycelium'
                ? '#a78bfa'
                : '#84cc16'
            }
          />
        </>
      )}
      {(itemId === 'wood' ||
        itemId === 'palm_wood' ||
        itemId === 'cherry_wood' ||
        itemId === 'swamp_wood') && (
        <>
          <line x1="10" y1="5" x2="10" y2="27" stroke={baseColor} strokeWidth="2" />
          <line x1="17" y1="5" x2="17" y2="27" stroke={baseColor} strokeWidth="1.6" />
          <line x1="23" y1="5" x2="23" y2="27" stroke={baseColor} strokeWidth="2" />
        </>
      )}
      {itemId === 'bamboo' && (
        <>
          <rect x="11" y="4" width="10" height="24" fill="#22c55e" stroke="#15803d" strokeWidth="1.2" />
          <line x1="10" y1="12" x2="22" y2="12" stroke="#14532d" strokeWidth="2" />
          <line x1="10" y1="20" x2="22" y2="20" stroke="#14532d" strokeWidth="2" />
        </>
      )}
      {itemId === 'magma_stone' && (
        <>
          <path d="M6 10 L14 14 L10 24 M18 6 L16 16 L25 22" stroke="#fb923c" strokeWidth="2.2" fill="none" />
          <rect x="12" y="12" width="4" height="4" fill="#fde047" />
        </>
      )}
      {itemId === 'shroom_cap' && (
        <>
          <circle cx="10" cy="11" r="2.2" fill="#38bdf8" />
          <circle cx="20" cy="10" r="2.6" fill="#c4b5fd" />
          <circle cx="15" cy="20" r="2.2" fill="#38bdf8" />
        </>
      )}
      {(itemId === 'cherry_leaves' || itemId === 'swamp_leaves') && (
        <>
          <rect x="7" y="8" width="5" height="5" fill={baseColor} />
          <rect x="18" y="13" width="6" height="5" fill={baseColor} />
          <rect x="10" y="20" width="5" height="4" fill={baseColor} />
        </>
      )}
      {itemId === 'packed_ice' && (
        <path d="M7 22 L15 8 M16 24 L25 12" stroke="#e0f2fe" strokeWidth="2" strokeLinecap="round" />
      )}
      {(itemId === 'moss_stone' || itemId === 'obsidian' || itemId === 'basalt') && (
        <>
          <rect x="6" y="7" width="8" height="4" fill={baseColor} />
          <rect x="17" y="15" width="9" height="4" fill={baseColor} />
          <rect x="8" y="21" width="7" height="4" fill={baseColor} />
        </>
      )}
      {itemId === 'planks' && (
        <>
          <line x1="4" y1="12" x2="28" y2="12" stroke="#92400e" strokeWidth="1.5" />
          <line x1="4" y1="20" x2="28" y2="20" stroke="#92400e" strokeWidth="1.5" />
          <line x1="16" y1="4" x2="16" y2="12" stroke="#92400e" strokeWidth="1.5" />
          <line x1="12" y1="20" x2="12" y2="28" stroke="#92400e" strokeWidth="1.5" />
        </>
      )}
      {itemId === 'brick' && (
        <>
          <line x1="4" y1="12" x2="28" y2="12" stroke="#ffe4e6" strokeWidth="1.4" />
          <line x1="4" y1="20" x2="28" y2="20" stroke="#ffe4e6" strokeWidth="1.4" />
          <line x1="16" y1="4" x2="16" y2="12" stroke="#ffe4e6" strokeWidth="1.4" />
          <line x1="11" y1="12" x2="11" y2="20" stroke="#ffe4e6" strokeWidth="1.4" />
          <line x1="21" y1="20" x2="21" y2="28" stroke="#ffe4e6" strokeWidth="1.4" />
        </>
      )}
      {(itemId === 'sandstone' || itemId === 'snow_brick' || itemId === 'mossy_brick') && (
        <>
          <line x1="4" y1="12" x2="28" y2="12" stroke={baseColor} strokeWidth="1.4" />
          <line x1="4" y1="20" x2="28" y2="20" stroke={baseColor} strokeWidth="1.4" />
          <line x1="16" y1="4" x2="16" y2="12" stroke={baseColor} strokeWidth="1.4" />
          <line x1="11" y1="12" x2="11" y2="20" stroke={baseColor} strokeWidth="1.4" />
        </>
      )}
      {itemId === 'stone_slab' && (
        <rect x="7" y="7" width="18" height="18" fill="none" stroke="#475569" strokeWidth="1.6" />
      )}
      {(itemId === 'iron_block' || itemId === 'gold_block' || itemId === 'crystal_block') && (
        <rect x="8" y="8" width="16" height="16" fill="none" stroke={baseColor} strokeWidth="1.8" />
      )}
      {itemId === 'crate' && (
        <>
          <rect x="6" y="6" width="20" height="20" fill="none" stroke="#78350f" strokeWidth="1.8" />
          <line x1="6" y1="6" x2="26" y2="26" stroke="#78350f" strokeWidth="1.6" />
          <line x1="26" y1="6" x2="6" y2="26" stroke="#78350f" strokeWidth="1.6" />
        </>
      )}
      {itemId === 'bookshelf' && (
        <>
          <rect x="6" y="7" width="20" height="7" fill="#1e293b" />
          <rect x="6" y="18" width="20" height="7" fill="#1e293b" />
          <rect x="8" y="8" width="4" height="6" fill="#ef4444" />
          <rect x="13" y="8" width="4" height="6" fill="#38bdf8" />
          <rect x="18" y="8" width="5" height="6" fill="#22c55e" />
          <rect x="8" y="19" width="5" height="6" fill="#eab308" />
          <rect x="14" y="19" width="4" height="6" fill="#a855f7" />
          <rect x="19" y="19" width="5" height="6" fill="#f97316" />
        </>
      )}
      {itemId === 'glass' && (
        <path d="M8 22 L20 8 M15 24 L24 14" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" />
      )}
      {itemId === 'cactus' && (
        <>
          <line x1="11" y1="5" x2="11" y2="27" stroke="#14532d" strokeWidth="1.6" />
          <line x1="21" y1="5" x2="21" y2="27" stroke="#14532d" strokeWidth="1.6" />
          <circle cx="8" cy="11" r="1.1" fill="#fef08a" />
          <circle cx="24" cy="19" r="1.1" fill="#fef08a" />
        </>
      )}
      {isOre && (
        <>
          <rect x="8" y="8" width="5" height="5" fill={baseColor} />
          <rect x="19" y="10" width="4" height="4" fill={baseColor} />
          <rect x="11" y="18" width="5" height="5" fill={baseColor} />
          <rect x="20" y="19" width="4" height="4" fill={baseColor} />
        </>
      )}
      <rect x="5" y="5" width="22" height="4" fill="rgba(255,255,255,0.28)" />
    </svg>
  );
};
