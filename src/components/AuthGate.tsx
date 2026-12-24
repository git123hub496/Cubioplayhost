import React, { Suspense, lazy, useEffect, useState } from 'react';
import { Gamepad2, LogIn, UserPlus, ShieldCheck, FileText } from 'lucide-react';
import { AuthModal } from './AuthModal';
import { GameCanvas } from './GameCanvas';
import { FullScreenGlassShell } from './FullScreenGlassShell';
import { CubioTrailerCard } from './CubioTrailerCard';
import { TermsText } from './TermsView';
import { DEFAULT_MAPS } from '../services/defaultMaps';
import { completePendingNovaIdCallback, getStoredAuthSession } from '../services/authService';
import { acceptTerms, hasAcceptedTerms } from '../services/tosService';
import { attachLocalSkinToAvatar } from '../services/avatarStyle';
import { AvatarConfig } from '../types';

const WikiView = lazy(() =>
  import('./WikiView').then((m) => ({ default: m.WikiView }))
);

function parsePublicWikiRoute(): { isWiki: boolean; slug: string | null } {
  const path = window.location.pathname || '';
  const hash = window.location.hash || '';
  const lowerPath = path.toLowerCase();
  const lowerHash = hash.toLowerCase();

  if (lowerPath === '/wiki' || lowerPath === '/wiki/') {
    return { isWiki: true, slug: null };
  }
  if (lowerPath.startsWith('/wiki/')) {
    const raw = path.slice('/wiki/'.length).replace(/^\/+|\/+$/g, '').trim();
    return { isWiki: true, slug: raw ? decodeURIComponent(raw) : null };
  }
  if (lowerHash === '#wiki' || lowerHash === '#/wiki' || lowerHash === '#/wiki/') {
    return { isWiki: true, slug: null };
  }
  if (lowerHash.startsWith('#/wiki/')) {
    const raw = hash.slice('#/wiki/'.length).replace(/^\/+|\/+$/g, '').trim();
    return { isWiki: true, slug: raw ? decodeURIComponent(raw) : null };
  }
  if (lowerHash.startsWith('#wiki/')) {
    const raw = hash.slice('#wiki/'.length).replace(/^\/+|\/+$/g, '').trim();
    return { isWiki: true, slug: raw ? decodeURIComponent(raw) : null };
  }
  return { isWiki: false, slug: null };
}

const LANDER_SEEN_KEY = 'cubio_lander_seen';

const DEFAULT_AVATAR: AvatarConfig = {
  name: 'White Square',
  color: '#ffffff',
  eyeStyle: 'normal',
  hat: 'none',
  trail: 'none',
};

function readAvatar(): AvatarConfig {
  try {
    const raw = localStorage.getItem('cag_player_avatar');
    if (raw) return attachLocalSkinToAvatar({ ...DEFAULT_AVATAR, ...JSON.parse(raw) });
  } catch {}
  return attachLocalSkinToAvatar(DEFAULT_AVATAR);
}

function isSignedIn(): boolean {
  return Boolean(getStoredAuthSession()?.authenticated);
}

function isFirstVisit(): boolean {
  try {
    return !localStorage.getItem(LANDER_SEEN_KEY);
  } catch {
    return false;
  }
}

/** First visit: a playable taste of the game with sign-in at the bottom. */
const LanderView: React.FC<{ onOpenAuth: (mode: 'login' | 'register' | 'local') => void }> = ({ onOpenAuth }) => {
  const tutorial = DEFAULT_MAPS.find((m) => m.id === 'CAG-TUTORIAL') || DEFAULT_MAPS[0];
  const [round, setRound] = useState(0);
  const [won, setWon] = useState(false);

  return (
    <FullScreenGlassShell
      title="Welcome to Cubio"
      subtitle="Build, play, and share platformer maps"
      icon={<Gamepad2 className="w-5 h-5" />}
      maxWidthClass="max-w-4xl"
    >
      <div className="space-y-4">
        <CubioTrailerCard variant="settings" />

        <div className="rounded-3xl backdrop-blur-2xl bg-white/55 dark:bg-white/10 border border-white/70 dark:border-white/15 p-4 shadow-lg">
          <p className="text-sm font-bold">
            Try the tutorial map right now. Move with A / D or the arrow keys, jump with W, Up or Space,
            dodge the spikes, and reach the checkered flag.
          </p>
        </div>

        <div className="relative rounded-3xl overflow-hidden border border-white/70 dark:border-white/15 shadow-xl aspect-video bg-black">
          <GameCanvas
            key={round}
            map={tutorial}
            avatar={readAvatar()}
            onVictory={() => setWon(true)}
            onExit={() => setRound((r) => r + 1)}
          />
          {won && (
            <div className="absolute inset-0 z-50 flex items-center justify-center bg-slate-950/45 backdrop-blur-xl p-4">
              <div className="max-w-sm rounded-3xl backdrop-blur-2xl bg-white/15 border border-white/30 p-6 text-center space-y-3 text-white shadow-2xl">
                <div className="text-2xl font-black">You cleared it!</div>
                <p className="text-sm font-semibold opacity-90">
                  Make an account to save your progress, build your own maps, and play with friends.
                </p>
                <div className="flex flex-wrap justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => onOpenAuth('register')}
                    className="px-4 py-2 rounded-2xl backdrop-blur-xl bg-emerald-500/90 hover:bg-emerald-400 border border-emerald-300/60 text-white text-sm font-black cursor-pointer"
                  >
                    Create account
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setWon(false);
                      setRound((r) => r + 1);
                    }}
                    className="px-4 py-2 rounded-2xl backdrop-blur-xl bg-white/15 hover:bg-white/25 border border-white/30 text-sm font-black cursor-pointer"
                  >
                    Play again
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Login lives at the bottom */}
        <div className="sticky bottom-3 z-20 rounded-3xl backdrop-blur-2xl bg-white/70 dark:bg-slate-900/60 border border-white/80 dark:border-white/15 shadow-2xl p-4 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="text-xs sm:text-sm font-bold text-center sm:text-left">
            <div className="flex items-center gap-1.5 justify-center sm:justify-start">
              <ShieldCheck className="w-4 h-4" />
              <span>An account is required to continue.</span>
            </div>
            <a href="/terms" className="underline opacity-75 hover:opacity-100 text-xs font-semibold">
              Terms of Service
            </a>
          </div>
          <div className="flex flex-wrap justify-center gap-2">
            <button
              type="button"
              onClick={() => onOpenAuth('login')}
              className="px-5 py-2.5 rounded-2xl backdrop-blur-xl bg-sky-500/90 hover:bg-sky-400 text-white text-sm font-black flex items-center gap-2 shadow cursor-pointer"
            >
              <LogIn className="w-4 h-4" />
              Log in
            </button>
            <button
              type="button"
              onClick={() => onOpenAuth('register')}
              className="px-5 py-2.5 rounded-2xl backdrop-blur-xl bg-emerald-500/90 hover:bg-emerald-400 text-white text-sm font-black flex items-center gap-2 shadow cursor-pointer"
            >
              <UserPlus className="w-4 h-4" />
              Create account
            </button>
            <button
              type="button"
              onClick={() => onOpenAuth('local')}
              className="px-5 py-2.5 rounded-2xl backdrop-blur-xl bg-white/65 hover:bg-white/85 dark:bg-white/10 dark:hover:bg-white/20 border border-white/80 dark:border-white/20 text-slate-900 dark:text-white text-sm font-black shadow cursor-pointer"
            >
              Make a Local Account
            </button>
          </div>
        </div>
      </div>
    </FullScreenGlassShell>
  );
};

/** Shown after sign-in until the current terms are accepted. Cannot be skipped. */
const TermsGate: React.FC = () => {
  const [checked, setChecked] = useState(false);
  return (
    <FullScreenGlassShell
      title="Terms of Service"
      subtitle="You need to agree to use Cubio"
      icon={<FileText className="w-5 h-5" />}
      maxWidthClass="max-w-3xl"
    >
      <div className="space-y-4">
        <div className="rounded-3xl backdrop-blur-2xl bg-white/55 dark:bg-white/10 border border-white/70 dark:border-white/15 p-5 sm:p-8 shadow-lg max-h-[60vh] overflow-y-auto">
          <TermsText />
        </div>
        <div className="sticky bottom-3 z-20 rounded-3xl backdrop-blur-2xl bg-white/70 dark:bg-slate-900/60 border border-white/80 dark:border-white/15 shadow-2xl p-4 space-y-3">
          <label className="flex items-start gap-3 text-sm font-bold cursor-pointer">
            <input
              type="checkbox"
              checked={checked}
              onChange={(e) => setChecked(e.target.checked)}
              className="mt-0.5 w-4 h-4"
            />
            <span>
              I have read and agree to the Terms of Service. I understand that maps and other player
              creations are made by players and do not reflect the opinions of Cubio.
            </span>
          </label>
          <button
            type="button"
            disabled={!checked}
            onClick={acceptTerms}
            className="w-full px-5 py-3 rounded-2xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 disabled:cursor-not-allowed text-white text-sm font-black cursor-pointer"
          >
            I agree, continue
          </button>
        </div>
      </div>
    </FullScreenGlassShell>
  );
};

/**
 * Wraps the whole app. Nobody gets past this without (1) an account session and
 * (2) having accepted the current terms.
 */
export const AuthGate: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [, force] = useState(0);
  const [authMode, setAuthMode] = useState<'login' | 'register' | 'local' | null>(null);
  const [firstVisit] = useState(isFirstVisit);
  const [wikiRoute, setWikiRoute] = useState(parsePublicWikiRoute);

  useEffect(() => {
    void completePendingNovaIdCallback().then((res) => {
      if (!res.handled) return;
      if (res.success) {
        try {
          localStorage.setItem(LANDER_SEEN_KEY, 'true');
          localStorage.setItem('cag_first_login_seen', 'true');
          localStorage.setItem('cag_tutorial_seen', 'true');
        } catch {}
        force((n) => n + 1);
      } else if (res.needsAccountSetup || res.error) {
        setAuthMode('login');
      }
    });

    const syncWiki = () => setWikiRoute(parsePublicWikiRoute());
    const bump = () => force((n) => n + 1);
    window.addEventListener('cag_auth_changed', bump);
    window.addEventListener('cubio_tos_changed', bump);
    window.addEventListener('storage', bump);
    window.addEventListener('popstate', syncWiki);
    window.addEventListener('hashchange', syncWiki);
    return () => {
      window.removeEventListener('cag_auth_changed', bump);
      window.removeEventListener('cubio_tos_changed', bump);
      window.removeEventListener('storage', bump);
      window.removeEventListener('popstate', syncWiki);
      window.removeEventListener('hashchange', syncWiki);
    };
  }, []);

  if ((!isSignedIn() || !hasAcceptedTerms()) && wikiRoute.isWiki) {
    return (
      <Suspense
        fallback={
          <div className="w-screen h-screen flex items-center justify-center p-6">
            <div className="px-6 py-4 rounded-3xl backdrop-blur-2xl bg-white/30 dark:bg-slate-900/50 border border-white/60 dark:border-white/20 shadow-xl text-xs font-black">
              Loading Cubio Wiki...
            </div>
          </div>
        }
      >
        <WikiView
          slug={wikiRoute.slug}
          onSelectSlug={(nextSlug) => {
            const targetPath = nextSlug ? `/wiki/${encodeURIComponent(nextSlug)}` : '/wiki';
            try {
              window.history.pushState(null, '', targetPath);
            } catch {
              window.location.hash = targetPath;
            }
            setWikiRoute({ isWiki: true, slug: nextSlug });
          }}
          onBack={() => {
            try {
              window.history.pushState(null, '', '/');
            } catch {
              window.location.hash = '';
            }
            setWikiRoute({ isWiki: false, slug: null });
          }}
        />
      </Suspense>
    );
  }

  if (!isSignedIn()) {
    const markSeen = () => {
      try {
        localStorage.setItem(LANDER_SEEN_KEY, 'true');
        localStorage.setItem('cag_first_login_seen', 'true');
        localStorage.setItem('cag_tutorial_seen', 'true');
      } catch {}
    };
    return (
      <>
        {firstVisit && authMode === null ? (
          <LanderView onOpenAuth={setAuthMode} />
        ) : (
          // Returning visitors (or anyone who opened a login) get a login screen with no close button.
          <AuthModal
            key={authMode || 'login'}
            initialMode={authMode || 'login'}
            forcedSecure={false}
            onClose={firstVisit ? () => setAuthMode(null) : undefined}
            onAuthenticated={() => {
              markSeen();
              force((n) => n + 1);
            }}
          />
        )}
      </>
    );
  }

  if (!hasAcceptedTerms()) return <TermsGate />;

  return <>{children}</>;
};
