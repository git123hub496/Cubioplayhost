import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, Play, Wifi, X } from 'lucide-react';
import { GameMap } from '../types';
import { AvatarRenderer } from './AvatarRenderer';
import { MapThumbnail } from './MapThumbnail';
import { BtTag, OfficialTag } from './OfficialTag';
import { isBtUser, isOfficialCubioUser } from '../services/cubioService';
import { sounds } from '../services/sound';
import {
  CubioShareIncomingDrop,
  acceptCubioShareDrop,
  declineCubioShareDrop,
  subscribeCubioShare,
} from '../services/cubioShareService';

interface CubioShareDropModalProps {
  suppressOverlay?: boolean;
  onPlayMap: (map: GameMap) => void;
}

export const CubioShareDropModal: React.FC<CubioShareDropModalProps> = ({
  suppressOverlay = false,
  onPlayMap,
}) => {
  const [incomingDrops, setIncomingDrops] = useState<CubioShareIncomingDrop[]>([]);

  useEffect(() => {
    return subscribeCubioShare((snap) => {
      setIncomingDrops(snap.incomingDrops);
    });
  }, []);

  if (suppressOverlay || incomingDrops.length === 0) {
    return null;
  }

  const activeDrop = incomingDrops[0];
  const map = activeDrop.map;

  return createPortal(
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 backdrop-blur-xl bg-[#1a0901]/65 text-[#291002] dark:text-[#fff4e6]">
      <div className="w-full max-w-md rounded-3xl backdrop-blur-3xl bg-[#ffd9b3]/95 dark:bg-[#291002]/95 border border-[#ffaa55]/70 dark:border-[#9e4708]/60 shadow-2xl p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="p-2 rounded-2xl backdrop-blur-xl bg-[#ffa64d]/35 dark:bg-[#5c2705]/70 border border-[#ff9429]/55 dark:border-[#9e4708]/50 text-[#b34d00] dark:text-[#ffae52] shrink-0">
              <Wifi className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-black tracking-tight">CubioShare Drop</h2>
              <p className="text-[11px] opacity-75 truncate">
                Incoming map over your Wi-Fi network
              </p>
            </div>
          </div>

          {incomingDrops.length > 1 && (
            <span className="text-[11px] font-bold opacity-75 tabular-nums shrink-0">
              1 of {incomingDrops.length}
            </span>
          )}
        </div>

        {/* Sender info */}
        <div className="p-3 rounded-2xl backdrop-blur-xl bg-white/55 dark:bg-[#3b1803]/70 border border-white/70 dark:border-[#9e4708]/50 flex items-center gap-3">
          <div className="p-1.5 rounded-2xl backdrop-blur-xl bg-[#ffc285]/75 dark:bg-[#291002]/75 border border-[#ffaa55]/60 dark:border-[#9e4708]/50 shrink-0">
            <AvatarRenderer avatar={activeDrop.fromAvatar} size={36} />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-sm font-black truncate">{activeDrop.fromName}</span>
              {isOfficialCubioUser(activeDrop.fromName) && <OfficialTag size="xs" />}
              {isBtUser(activeDrop.fromName) && <BtTag size="xs" />}
            </div>
            <p className="text-xs opacity-75">would like to share a map with you</p>
          </div>
        </div>

        {/* Map Preview */}
        <div className="rounded-2xl backdrop-blur-xl bg-white/55 dark:bg-[#3b1803]/70 border border-white/70 dark:border-[#9e4708]/50 overflow-hidden">
          <div className="h-36 w-full overflow-hidden">
            <MapThumbnail map={map} className="w-full h-full object-cover" />
          </div>
          <div className="p-3.5 space-y-1">
            <div className="text-sm font-black truncate">{map.title || 'Untitled Map'}</div>
            <div className="text-xs opacity-75">
              {map.theme || 'Grassland'} · {map.difficulty || 'Normal'} ·{' '}
              <span className="tabular-nums">{Array.isArray(map.elements) ? map.elements.length : 0}</span> items
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => {
              sounds.playClick();
              declineCubioShareDrop(activeDrop.transferId);
            }}
            className="py-2.5 px-3 rounded-2xl backdrop-blur-xl bg-white/55 hover:bg-white/75 dark:bg-[#3b1803]/75 dark:hover:bg-[#4d2004]/85 border border-white/70 dark:border-[#9e4708]/55 text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
            <span>Decline</span>
          </button>

          <button
            type="button"
            onClick={() => {
              sounds.playCheckpoint();
              acceptCubioShareDrop(activeDrop.transferId);
            }}
            className="py-2.5 px-3 rounded-2xl backdrop-blur-xl bg-[#ffa64d]/40 hover:bg-[#ffa64d]/55 dark:bg-[#5c2705]/70 dark:hover:bg-[#733106]/85 border border-[#ff9429]/55 dark:border-[#9e4708]/50 text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer"
          >
            <Check className="w-3.5 h-3.5" />
            <span>Save Map</span>
          </button>

          <button
            type="button"
            onClick={() => {
              sounds.playVictory();
              const saved = acceptCubioShareDrop(activeDrop.transferId);
              if (saved) {
                onPlayMap(saved);
              }
            }}
            className="py-2.5 px-3 rounded-2xl bg-[#ff9429] hover:bg-[#ffa64d] dark:bg-[#cc5c00] dark:hover:bg-[#e06600] text-[#291002] dark:text-[#fff4e6] text-xs font-bold flex items-center justify-center gap-1.5 shadow-sm transition cursor-pointer"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            <span>Accept &amp; Play</span>
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};
