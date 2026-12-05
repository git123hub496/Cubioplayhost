import React from 'react';
import { Apple, Download, Monitor, Terminal, Wrench } from 'lucide-react';
import { FullScreenGlassShell } from './FullScreenGlassShell';

const card =
  'rounded-3xl backdrop-blur-2xl bg-white/55 dark:bg-white/10 border border-white/70 dark:border-white/15 p-5 sm:p-6 shadow-lg';

type Os = 'windows' | 'mac' | 'linux' | 'other';

function detectOs(): Os {
  const ua = (navigator.userAgent || '').toLowerCase();
  if (ua.includes('windows')) return 'windows';
  if (ua.includes('android') || ua.includes('cros')) return 'other';
  if (ua.includes('mac')) return 'mac';
  if (ua.includes('linux')) return 'linux';
  return 'other';
}

const WINDOWS_FILE = '/downloads/Install-Cubio.bat';

/** Public page at /download. */
export const DownloadView: React.FC<{ onBack?: () => void }> = ({ onBack }) => {
  const os = detectOs();

  return (
    <FullScreenGlassShell
      title="Download Cubio"
      subtitle="Play Cubio like an app"
      icon={<Download className="w-5 h-5" />}
      onBack={onBack}
      backLabel="Cubio"
      maxWidthClass="max-w-3xl"
    >
      <div className="space-y-4">
        {/* Windows: available now */}
        <div className={card + ' space-y-4 ' + (os === 'windows' ? 'ring-2 ring-sky-400' : '')}>
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-sky-500 text-white flex items-center justify-center shadow">
              <Monitor className="w-6 h-6" />
            </div>
            <div className="min-w-0">
              <h2 className="text-xl font-black">Windows</h2>
              <p className="text-xs font-bold opacity-70">Windows 10 and 11 · free · about 5 KB</p>
            </div>
            {os === 'windows' && (
              <span className="ml-auto text-[11px] font-black px-2.5 py-1 rounded-full bg-sky-500/20 text-sky-700 dark:text-sky-300">
                Your computer
              </span>
            )}
          </div>

          <a
            href={WINDOWS_FILE}
            download="Install-Cubio.bat"
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-2xl bg-sky-500 hover:bg-sky-400 text-white text-base font-black shadow-lg"
          >
            <Download className="w-5 h-5" /> Download for Windows
          </a>

          <ol className="space-y-2 text-sm font-semibold">
            {[
              'Download Install-Cubio.bat.',
              'Open it (double-click) and choose Yes.',
              'Cubio appears on your desktop and in the Start menu.',
            ].map((step, i) => (
              <li key={step} className="flex gap-3">
                <span className="w-6 h-6 shrink-0 rounded-full bg-sky-500 text-white text-xs font-black flex items-center justify-center">
                  {i + 1}
                </span>
                <span className="pt-0.5">{step}</span>
              </li>
            ))}
          </ol>

          <div className="rounded-2xl bg-white/50 dark:bg-white/5 p-3 text-xs font-semibold space-y-1.5 opacity-90">
            <div className="flex items-center gap-1.5 font-black">
              <Wrench className="w-3.5 h-3.5" /> Good to know
            </div>
            <ul className="list-disc pl-5 space-y-1">
              <li>It needs Microsoft Edge or Google Chrome, which most PCs already have.</li>
              <li>It installs just for you, so no administrator password is needed.</li>
              <li>
                Windows may warn about the file because it is a script. Choose <b>Keep</b>, or <b>More info</b> then{' '}
                <b>Run anyway</b>.
              </li>
              <li>To remove it, open Settings, then Apps, then Cubio, then Uninstall.</li>
            </ul>
          </div>
        </div>

        {/* macOS + Linux: in development */}
        <div className="grid sm:grid-cols-2 gap-4">
          {(
            [
              ['mac', 'macOS', <Apple key="a" className="w-6 h-6" />],
              ['linux', 'Linux', <Terminal key="t" className="w-6 h-6" />],
            ] as const
          ).map(([id, name, icon]) => (
            <div key={id} className={card + ' space-y-3 ' + (os === id ? 'ring-2 ring-sky-400' : '')}>
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-slate-500/80 text-white flex items-center justify-center shadow">
                  {icon}
                </div>
                <div>
                  <h2 className="text-xl font-black">{name}</h2>
                  <span className="text-[11px] font-black px-2.5 py-0.5 rounded-full bg-amber-500/25 text-amber-800 dark:text-amber-200">
                    In development
                  </span>
                </div>
              </div>
              <p className="text-sm font-semibold opacity-80">
                {name} is currently in development. For now, play at cubioplay.com in your browser.
              </p>
              <button
                type="button"
                disabled
                className="w-full px-4 py-2.5 rounded-2xl bg-white/50 dark:bg-white/10 border border-white/70 dark:border-white/20 text-sm font-black opacity-60 cursor-not-allowed"
              >
                Coming soon
              </button>
            </div>
          ))}
        </div>

        <p className="text-center text-xs font-bold opacity-65">
          Phone or tablet? Open cubioplay.com in your browser and use <b>Add to Home Screen</b> or <b>Install app</b>.
        </p>
      </div>
    </FullScreenGlassShell>
  );
};
