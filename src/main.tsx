import {createRoot} from 'react-dom/client';
import {registerSW} from 'virtual:pwa-register';
import App from './App.tsx';
import {AuthGate} from './components/AuthGate.tsx';
import {BackgroundHosts} from './components/BackgroundHosts.tsx';
import {EmbedView, getEmbedMapCode} from './components/EmbedView.tsx';
import {TermsView} from './components/TermsView.tsx';
import {DownloadView} from './components/DownloadView.tsx';
import CardCollectView from './components/CardCollectView.tsx';
import {syncLiquidGlassRootClass} from './services/liquidGlassService.ts';
import {GlobalSeasonalBackdrop, getThemeBackgroundClass} from './services/appTheme.ts';
import {recordPageView} from './services/pageViewService.ts';
import './index.css';

// Initialize Apple-only Real Liquid Glass (Mac / iPad / iPhone) vs clean fallback glass before first paint.
syncLiquidGlassRootClass();

// public/404.html stores the path it was asked for, so deep links such as
// /embed/CAG-ABC123 or /terms survive static hosting (GitHub Pages) with no server rewrites.
try {
  const saved = sessionStorage.getItem('cubio_spa_redirect');
  if (saved && saved.startsWith('/')) {
    sessionStorage.removeItem('cubio_spa_redirect');
    window.history.replaceState(null, '', saved);
  }
} catch {}

function isTrustedPreviewHost(originOrUrl: string): boolean {
  if (!originOrUrl) return false;
  try {
    const host = new URL(originOrUrl).hostname.toLowerCase();
    return (
      host === window.location.hostname.toLowerCase() ||
      host === 'aistudio.google.com' ||
      host === 'makersuite.google.com' ||
      host === 'ai.dev' ||
      host.endsWith('.scf.usercontent.goog') ||
      host.endsWith('.aistudio.usercontent.goog')
    );
  } catch {
    return false;
  }
}

function isFramedExternally(): boolean {
  try {
    if (window.self === window.top) return false;
    const ancestors = window.location.ancestorOrigins;
    if (ancestors && ancestors.length > 0) {
      if (isTrustedPreviewHost(ancestors[0])) return false;
    }
    if (document.referrer && isTrustedPreviewHost(document.referrer)) {
      return false;
    }
    return true;
  } catch {
    if (document.referrer && isTrustedPreviewHost(document.referrer)) {
      return false;
    }
    return true;
  }
}

const path = window.location.pathname;
const embedCode = getEmbedMapCode(path);
const isTerms = /^\/terms\/?$/i.test(path);
const isDownload = /^\/download\/?$/i.test(path);
const isCardCollect = /^\/games\/cardcollect\/?$/i.test(path);

registerSW({
  immediate: true,
});

const root = createRoot(document.getElementById('root')!);

if (embedCode) {
  // /embed/{map code} is the ONLY page allowed inside someone else's site.
  void recordPageView('embed-player', { path });
  root.render(<EmbedView code={embedCode} />);
} else if (isFramedExternally()) {
  root.render(
    <div
      className={`fixed inset-0 flex items-center justify-center p-6 text-center ${getThemeBackgroundClass(
        'normal'
      )} text-slate-900 dark:text-white`}
    >
      <GlobalSeasonalBackdrop withParticles={false} fixed={true} />
      <div className="relative z-10 w-full max-w-md rounded-3xl backdrop-blur-2xl bg-white/55 dark:bg-white/10 border border-white/80 dark:border-white/20 p-6 sm:p-8 shadow-2xl space-y-3">
        <div className="text-lg font-black">Cubio can't be embedded here</div>
        <div className="text-sm font-semibold text-slate-700 dark:text-slate-200">
          Only individual maps can be embedded, using their /embed/ link.
        </div>
        <a
          href="https://cubioplay.com"
          target="_top"
          rel="noopener noreferrer"
          className="inline-flex items-center justify-center px-5 py-2.5 rounded-2xl backdrop-blur-xl bg-sky-500/90 hover:bg-sky-400 text-white text-sm font-black shadow transition"
        >
          Open cubioplay.com
        </a>
      </div>
    </div>
  );
} else if (isCardCollect) {
  void recordPageView('cardcollect', { path: '/games/cardcollect' });
  root.render(<CardCollectView />);
} else if (isDownload) {
  // Public page: people can get the installer without making an account first.
  void recordPageView('download', { path: '/download' });
  root.render(
    <DownloadView
      onBack={() => {
        window.location.href = '/';
      }}
    />
  );
} else if (isTerms) {
  void recordPageView('terms', { path: '/terms' });
  root.render(
    <TermsView
      onBack={() => {
        window.location.href = '/';
      }}
    />
  );
} else {
  root.render(
    <AuthGate>
      <App />
      <BackgroundHosts />
    </AuthGate>
  );
}
