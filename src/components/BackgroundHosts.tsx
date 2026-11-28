import React, { useEffect, useRef, useState } from 'react';
import { AlertTriangle, Bell, ShieldAlert } from 'lucide-react';
import { db } from '../firebase';
import { getChatDayStartMs, sweepExpiredChatMessages } from '../services/chatReset';
import {
  DeviceWarning,
  acknowledgeWarning,
  sendDeviceHeartbeat,
  subscribeMyWarnings,
} from '../services/adminService';

/**
 * Invisible helpers that live for as long as a signed-in player has the site open:
 *  - registers this device so Cubio can see/target it from /monitor
 *  - shows warnings Cubio sends to this account or device
 *  - clears chat at midnight (a server job also does this; this is the backup)
 */
export const BackgroundHosts: React.FC = () => {
  const [warnings, setWarnings] = useState<DeviceWarning[]>([]);
  const lastDayRef = useRef(getChatDayStartMs());

  useEffect(() => {
    void sendDeviceHeartbeat();
    const t = window.setInterval(() => void sendDeviceHeartbeat(), 5 * 60_000);
    return () => window.clearInterval(t);
  }, []);

  useEffect(() => subscribeMyWarnings(setWarnings), []);

  useEffect(() => {
    // Run once on load (catches "the site was closed at midnight"), then notice the day change.
    void sweepExpiredChatMessages(db).catch(() => {});
    const t = window.setInterval(() => {
      const nowDay = getChatDayStartMs();
      if (nowDay !== lastDayRef.current) {
        lastDayRef.current = nowDay;
        void sweepExpiredChatMessages(db).catch(() => {});
      }
    }, 20_000);
    return () => window.clearInterval(t);
  }, []);

  const current = warnings[0];
  if (!current) return null;

  const tone =
    current.severity === 'final'
      ? { box: 'border-rose-400/70 bg-rose-950/90', btn: 'bg-rose-500 hover:bg-rose-400', Icon: ShieldAlert, label: 'Final warning' }
      : current.severity === 'warning'
        ? { box: 'border-amber-400/70 bg-amber-950/90', btn: 'bg-amber-500 hover:bg-amber-400', Icon: AlertTriangle, label: 'Warning' }
        : { box: 'border-sky-400/70 bg-sky-950/90', btn: 'bg-sky-500 hover:bg-sky-400', Icon: Bell, label: 'Notice' };

  return (
    <div className="fixed inset-0 z-[300] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
      <div className={`w-full max-w-md rounded-3xl border ${tone.box} text-white p-6 shadow-2xl space-y-4`}>
        <div className="flex items-center gap-2 text-sm font-black uppercase tracking-wider">
          <tone.Icon className="w-5 h-5" />
          <span>{tone.label} from Cubio</span>
        </div>
        <p className="text-base font-semibold whitespace-pre-wrap break-words">{current.message}</p>
        <button
          type="button"
          onClick={() => {
            acknowledgeWarning(current.id);
            setWarnings((w) => w.filter((x) => x.id !== current.id));
          }}
          className={`w-full px-4 py-3 rounded-2xl ${tone.btn} text-white text-sm font-black cursor-pointer`}
        >
          I understand
        </button>
      </div>
    </div>
  );
};
