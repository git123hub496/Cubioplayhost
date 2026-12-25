import React, { useState } from 'react';
import { Apple, Check, Copy, Download, Monitor, Smartphone, Terminal, Wrench } from 'lucide-react';
import { FullScreenGlassShell } from './FullScreenGlassShell';

const card =
  'rounded-3xl backdrop-blur-2xl bg-white/55 dark:bg-white/10 border border-white/70 dark:border-white/15 p-5 sm:p-6 shadow-lg';
const primaryBtn =
  'w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-2xl bg-sky-500 hover:bg-sky-400 text-white text-base font-black shadow-lg cursor-pointer';

type Os = 'windows' | 'mac' | 'linux' | 'android' | 'other';

function detectOs(): Os {
  const ua = (navigator.userAgent || '').toLowerCase();
  if (ua.includes('windows')) return 'windows';
  if (ua.includes('android')) return 'android';
  if (ua.includes('cros')) return 'other';
  if (ua.includes('mac')) return 'mac';
  if (ua.includes('linux')) return 'linux';
  return 'other';
}

const SITE = 'https://cubioplay.com';
const FILES = {
  windows: { href: '/downloads/Install-Cubio.bat', name: 'Install-Cubio.bat' },
  mac: { href: '/downloads/install-cubio-mac.command', name: 'install-cubio-mac.command' },
  linux: { href: '/downloads/install-cubio-linux.sh', name: 'install-cubio-linux.sh' },
  android: { href: '/downloads/Cubio-debug.apk', name: 'Cubio-debug.apk' },
} as const;

const CopyBox: React.FC<{ command: string }> = ({ command }) => {
  const [done, setDone] = useState(false);
  return (
    <div className="flex gap-2">
      <input
        readOnly
        value={command}
        onFocus={(e) => e.currentTarget.select()}
        className="flex-1 min-w-0 px-3 py-2.5 rounded-2xl bg-slate-900/80 text-white font-mono text-xs outline-none"
      />
      <button
        type="button"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(command);
            setDone(true);
            window.setTimeout(() => setDone(false), 1800);
          } catch {}
        }}
        className="px-4 py-2.5 rounded-2xl bg-sky-500 hover:bg-sky-400 text-white text-xs font-black inline-flex items-center gap-1.5 cursor-pointer shrink-0"
      >
        {done ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />} {done ? 'Copied' : 'Copy'}
      </button>
    </div>
  );
};

const Steps: React.FC<{ steps: string[] }> = ({ steps }) => (
  <ol className="space-y-2 text-sm font-semibold">
    {steps.map((step, i) => (
      <li key={step} className="flex gap-3">
        <span className="w-6 h-6 shrink-0 rounded-full bg-sky-500 text-white text-xs font-black flex items-center justify-center">
          {i + 1}
        </span>
        <span className="pt-0.5">{step}</span>
      </li>
    ))}
  </ol>
);

const Notes: React.FC<{ items: React.ReactNode[] }> = ({ items }) => (
  <div className="rounded-2xl bg-white/50 dark:bg-white/5 p-3 text-xs font-semibold space-y-1.5 opacity-90">
    <div className="flex items-center gap-1.5 font-black">
      <Wrench className="w-3.5 h-3.5" /> Good to know
    </div>
    <ul className="list-disc pl-5 space-y-1">
      {items.map((n, i) => (
        <li key={i}>{n}</li>
      ))}
    </ul>
  </div>
);

const Header: React.FC<{ icon: React.ReactNode; name: string; sub: string; mine: boolean }> = ({ icon, name, sub, mine }) => (
  <div className="flex items-center gap-3">
    <div className="w-12 h-12 rounded-2xl bg-sky-500 text-white flex items-center justify-center shadow">{icon}</div>
    <div className="min-w-0">
      <h2 className="text-xl font-black">{name}</h2>
      <p className="text-xs font-bold opacity-70">{sub}</p>
    </div>
    {mine && (
      <span className="ml-auto text-[11px] font-black px-2.5 py-1 rounded-full bg-sky-500/20 text-sky-700 dark:text-sky-300">
        Your computer
      </span>
    )}
  </div>
);

/** Public page at /download. */
export const DownloadView: React.FC<{ onBack?: () => void }> = ({ onBack }) => {
  const os = detectOs();
  const ring = (id: Os) => (os === id ? ' ring-2 ring-sky-400' : '');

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
        {/* Windows */}
        <div className={card + ' space-y-4' + ring('windows')}>
          <Header icon={<Monitor className="w-6 h-6" />} name="Windows" sub="Windows 10 and 11 · free · tiny download" mine={os === 'windows'} />
          <a href={FILES.windows.href} download={FILES.windows.name} className={primaryBtn}>
            <Download className="w-5 h-5" /> Download for Windows
          </a>
          <Steps
            steps={[
              'Download Install-Cubio.bat.',
              'Open it (double-click) and choose Yes.',
              'Cubio appears on your desktop and in the Start menu.',
            ]}
          />
          <Notes
            items={[
              'It needs Microsoft Edge or Google Chrome, which most PCs already have.',
              'It installs just for you, so no administrator password is needed.',
              <>
                Windows may warn about the file because it is a script. Choose <b>Keep</b>, or <b>More info</b> then{' '}
                <b>Run anyway</b>.
              </>,
              'To remove it, open Settings, then Apps, then Cubio, then Uninstall.',
            ]}
          />
        </div>

        {/* macOS */}
        <div className={card + ' space-y-4' + ring('mac')}>
          <Header icon={<Apple className="w-6 h-6" />} name="macOS" sub="macOS 10.13 or newer · free · tiny download" mine={os === 'mac'} />
          <Steps
            steps={[
              'Open Terminal (press Command + Space, type Terminal, press Return).',
              'Copy the command below, paste it into Terminal, and press Return.',
              'Click Install. Cubio appears in your Applications folder (Home, then Applications).',
            ]}
          />
          <CopyBox command={`curl -fsSL ${SITE}${FILES.mac.href} | bash`} />
          <p className="text-xs font-semibold opacity-80">
            Prefer a file?{' '}
            <a href={FILES.mac.href} download={FILES.mac.name} className="underline font-black">
              Download it
            </a>
            , then in Terminal run: <span className="font-mono">bash ~/Downloads/{FILES.mac.name}</span>
          </p>
          <Notes
            items={[
              'It opens Cubio in its own window using Chrome, Edge, Brave, Chromium or Vivaldi. Without one of those it opens in your normal browser (Safari is fine).',
              'It installs just for you, so no administrator password is needed.',
              <>
                To remove it, drag Cubio to the Trash, or run <span className="font-mono">bash ~/Library/Application\ Support/Cubio/uninstall.sh</span>.
              </>,
            ]}
          />
        </div>

        {/* Linux */}
        <div className={card + ' space-y-4' + ring('linux')}>
          <Header icon={<Terminal className="w-6 h-6" />} name="Linux" sub="Most desktop distros · free · tiny download" mine={os === 'linux'} />
          <Steps
            steps={[
              'Open a terminal.',
              'Copy the command below, paste it in, and press Enter.',
              'Find Cubio in your app menu (and on your desktop, if you have one).',
            ]}
          />
          <CopyBox command={`curl -fsSL ${SITE}${FILES.linux.href} | bash`} />
          <p className="text-xs font-semibold opacity-80">
            Prefer a file?{' '}
            <a href={FILES.linux.href} download={FILES.linux.name} className="underline font-black">
              Download it
            </a>
            , then run: <span className="font-mono">bash ~/Downloads/{FILES.linux.name}</span>
          </p>
          <Notes
            items={[
              'It opens Cubio in its own window using Chrome, Chromium, Edge, Brave or Vivaldi. Without one of those it opens in your normal browser.',
              'It installs just for you (no sudo) and needs curl, which almost every distro has.',
              <>
                To remove it, run <span className="font-mono">bash ~/.local/share/cubio/uninstall.sh</span>.
              </>,
            ]}
          />
        </div>

        {/* Android APK */}
        <div className={card + ' space-y-4' + ring('android')}>
          <Header icon={<Smartphone className="w-6 h-6" />} name="Android" sub="APK debug build · free · ~21 MB" mine={os === 'android'} />
          <a href={FILES.android.href} download={FILES.android.name} className={primaryBtn}>
            <Download className="w-5 h-5" /> Download Android APK
          </a>
          <Steps
            steps={[
              'Download Cubio-debug.apk on your Android phone or tablet.',
              'Open the downloaded file from your notifications or Files app.',
              'Allow installing unknown apps if prompted, then tap Install.',
            ]}
          />
          <Notes
            items={[
              'This is the direct debug APK build (Cubio-debug.apk).',
              'If Android asks about installing from your browser or Files app, tap Settings and turn on Allow from this source.',
              'You can remove it anytime by holding the Cubio icon and tapping Uninstall.',
            ]}
          />
        </div>

        <p className="text-center text-xs font-bold opacity-65">
          On iPhone or iPad? Open cubioplay.com in Safari and use <b>Add to Home Screen</b>.
        </p>
      </div>
    </FullScreenGlassShell>
  );
};
