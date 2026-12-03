import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Bot,
  Check,
  Compass,
  Copy,
  ExternalLink,
  Globe,
  Hammer,
  KeyRound,
  Loader2,
  Map as MapIcon,
  MessageSquare,
  Play,
  Plus,
  Search,
  Send,
  Settings,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { FullScreenGlassShell } from './FullScreenGlassShell';
import { AvatarRenderer } from './AvatarRenderer';
import { sounds } from '../services/sound';
import { getMyCreatorId } from '../services/mapStorage';
import {
  AvatarConfig,
  EyeStyle,
  GameMap,
  HatStyle,
  OpenCubioMap,
  OpenCubioMascotConfig,
  OpenCubioSite,
  TrailStyle,
} from '../types';
import {
  DEFAULT_OPENCUBIO_MASCOT,
  OpenCubioChatMessage,
  deleteOpenCubioMap,
  fetchOpenCubioMapsByUsername,
  getMyOpenCubioSite,
  getOpenCubioExplorePath,
  getOpenCubioSiteByPath,
  getOpenCubioSiteByUsername,
  getOpenCubioSitePath,
  listAllOpenCubioSites,
  normalizeSiteSlug,
  normalizeUsernameForSiteUrl,
  saveOpenCubioSite,
  sendOpenCubioChatbotMessage,
} from '../services/openCubioService';

export type OpenCubioRouteMode = 'hub' | 'site' | 'explore';

interface OpenCubioViewProps {
  mode: OpenCubioRouteMode;
  routeUsername?: string;
  routeSlug?: string;
  avatar: AvatarConfig;
  onBackHome: () => void;
  onNavigateHub: () => void;
  onNavigateSite: (site: OpenCubioSite) => void;
  onNavigateSiteExplore: (username: string) => void;
  onOpenEditor: (site: OpenCubioSite, existingMap?: GameMap) => void;
  onPlayMap: (map: OpenCubioMap, site: OpenCubioSite) => void;
}

const glassCardClass =
  'rounded-3xl backdrop-blur-2xl bg-[#ffd9b3]/80 dark:bg-[#3b1803]/70 border border-[#ffaa55]/60 dark:border-[#9e4708]/50 shadow-lg';
const glassPanelClass =
  'rounded-2xl backdrop-blur-xl bg-white/50 dark:bg-[#291002]/70 border border-white/65 dark:border-[#9e4708]/50';
const glassInputClass =
  'w-full px-3.5 py-2.5 rounded-2xl backdrop-blur-xl bg-white/65 dark:bg-[#291002]/80 border border-white/75 dark:border-[#9e4708]/55 text-sm font-semibold text-[#291002] dark:text-[#fff4e6] placeholder:text-[#291002]/45 dark:placeholder:text-[#fff4e6]/45 outline-none focus:border-[#ff9429] transition';
const primaryBtnClass =
  'bg-[#ff9429] hover:bg-[#ffa64d] dark:bg-[#cc5c00] dark:hover:bg-[#e06600] text-[#291002] dark:text-[#fff4e6] font-semibold shadow-sm transition cursor-pointer disabled:opacity-50';
const secondaryBtnClass =
  'backdrop-blur-xl bg-[#ffa64d]/40 hover:bg-[#ffa64d]/55 dark:bg-[#5c2705]/70 dark:hover:bg-[#733106]/85 border border-[#ff9429]/55 dark:border-[#9e4708]/50 text-[#291002] dark:text-[#fff4e6] font-semibold shadow-sm transition cursor-pointer disabled:opacity-50';

const EYE_OPTIONS: Array<{ id: EyeStyle; label: string }> = [
  { id: 'happy', label: 'Happy' },
  { id: 'normal', label: 'Classic' },
  { id: 'wink', label: 'Wink' },
  { id: 'shades', label: 'Shades' },
  { id: 'starry', label: 'Starry' },
  { id: 'angry', label: 'Fierce' },
];

const HAT_OPTIONS: Array<{ id: HatStyle; label: string }> = [
  { id: 'none', label: 'None' },
  { id: 'crown', label: 'Crown' },
  { id: 'cap', label: 'Cap' },
  { id: 'wizard', label: 'Wizard' },
  { id: 'halo', label: 'Halo' },
  { id: 'headphones', label: 'Phones' },
  { id: 'winterbeanie', label: 'Beanie' },
  { id: 'tophat', label: 'Top Hat' },
];

const TRAIL_OPTIONS: Array<{ id: TrailStyle; label: string }> = [
  { id: 'sparkle', label: 'Sparkle' },
  { id: 'fire', label: 'Flame' },
  { id: 'frost', label: 'Frost' },
  { id: 'rainbow', label: 'Spectrum' },
  { id: 'none', label: 'None' },
];

const COLOR_PRESETS = [
  '#38bdf8',
  '#ff9429',
  '#22c55e',
  '#ec4899',
  '#a855f7',
  '#facc15',
  '#ef4444',
  '#14b8a6',
];

function mascotToAvatar(mascot: OpenCubioMascotConfig): AvatarConfig {
  return {
    name: mascot.name || 'Site Cubio',
    color: mascot.color || '#38bdf8',
    eyeStyle: mascot.eyeStyle || 'happy',
    hat: mascot.hat || 'none',
    trail: mascot.trail || 'none',
  };
}

export const OpenCubioView: React.FC<OpenCubioViewProps> = ({
  mode,
  routeUsername,
  routeSlug,
  avatar,
  onBackHome,
  onNavigateHub,
  onNavigateSite,
  onNavigateSiteExplore,
  onOpenEditor,
  onPlayMap,
}) => {
  const myCreatorId = getMyCreatorId();
  const cleanAccountUsername = useMemo(
    () => normalizeUsernameForSiteUrl(avatar.name || 'player') || 'player',
    [avatar.name]
  );

  // Hub state (create / manage 1 hosted site per account)
  const [mySite, setMySite] = useState<OpenCubioSite | null>(null);
  const [allSites, setAllSites] = useState<OpenCubioSite[]>([]);
  const [loadingHub, setLoadingHub] = useState(false);

  // Builder form state
  const [siteTitle, setSiteTitle] = useState('');
  const [siteSlug, setSiteSlug] = useState('');
  const [tagline, setTagline] = useState('');
  const [mascot, setMascot] = useState<OpenCubioMascotConfig>({ ...DEFAULT_OPENCUBIO_MASCOT });
  const [apiKeyInput, setApiKeyInput] = useState('');
  const [clearStoredKey, setClearStoredKey] = useState(false);
  const [savingSite, setSavingSite] = useState(false);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [copiedUrl, setCopiedUrl] = useState(false);

  // Viewed hosted site / explore state
  const [viewedSite, setViewedSite] = useState<OpenCubioSite | null>(null);
  const [siteMaps, setSiteMaps] = useState<OpenCubioMap[]>([]);
  const [loadingSite, setLoadingSite] = useState(false);
  const [siteNotFound, setSiteNotFound] = useState(false);
  const [exploreQuery, setExploreQuery] = useState('');

  // Hosted Site AI Chatbot state
  const [chatHistory, setChatHistory] = useState<OpenCubioChatMessage[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [chatSending, setChatSending] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);

  const applySiteToForm = useCallback((site: OpenCubioSite) => {
    setSiteTitle(site.siteTitle);
    setSiteSlug(site.siteSlug);
    setTagline(site.tagline);
    setMascot({ ...DEFAULT_OPENCUBIO_MASCOT, ...site.mascot });
    setApiKeyInput('');
    setClearStoredKey(false);
  }, []);

  // Load Hub data
  useEffect(() => {
    if (mode !== 'hub') return;
    let cancelled = false;
    setLoadingHub(true);
    Promise.all([
      getMyOpenCubioSite(myCreatorId, cleanAccountUsername),
      listAllOpenCubioSites(40),
    ])
      .then(([mine, directory]) => {
        if (cancelled) return;
        setMySite(mine);
        setAllSites(directory);
        if (mine) {
          applySiteToForm(mine);
        } else {
          setSiteTitle(`${avatar.name || cleanAccountUsername}'s World`);
          setSiteSlug('world');
          setTagline('Play custom platformer levels built with openCubio.');
          setMascot({
            ...DEFAULT_OPENCUBIO_MASCOT,
            name: `${avatar.name || cleanAccountUsername} Cubio`.slice(0, 24),
            color: avatar.color || '#38bdf8',
          });
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingHub(false);
      });
    return () => {
      cancelled = true;
    };
  }, [mode, myCreatorId, cleanAccountUsername, avatar.name, avatar.color, applySiteToForm]);

  // Load Hosted Site or /opencubio/{username}/explore
  useEffect(() => {
    if (mode === 'hub') return;
    let cancelled = false;
    setLoadingSite(true);
    setSiteNotFound(false);
    setChatHistory([]);
    setChatError(null);

    const load = async () => {
      try {
        const u = String(routeUsername || '').trim();
        const s = String(routeSlug || '').trim();
        const foundSite =
          mode === 'site' && s
            ? await getOpenCubioSiteByPath(u, s)
            : await getOpenCubioSiteByUsername(u);

        if (cancelled) return;
        if (!foundSite) {
          setViewedSite(null);
          setSiteMaps([]);
          setSiteNotFound(true);
          return;
        }
        setViewedSite(foundSite);
        const maps = await fetchOpenCubioMapsByUsername(foundSite.username);
        if (!cancelled) {
          setSiteMaps(maps);
        }
      } finally {
        if (!cancelled) setLoadingSite(false);
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [mode, routeUsername, routeSlug]);

  const handleSaveSite = async (e: React.FormEvent) => {
    e.preventDefault();
    sounds.playClick();
    setSavingSite(true);
    setSaveNotice(null);
    setSaveError(null);

    try {
      const saved = await saveOpenCubioSite({
        ownerId: myCreatorId,
        username: cleanAccountUsername,
        siteSlug,
        siteTitle,
        tagline,
        mascot,
        geminiApiKey: apiKeyInput.trim() || undefined,
        clearApiKey: clearStoredKey,
      });
      setMySite(saved);
      applySiteToForm(saved);
      setAllSites((prev) => {
        const filtered = prev.filter((item) => item.ownerId !== saved.ownerId);
        return [saved, ...filtered];
      });
      sounds.playVictory();
      setSaveNotice(`Live at ${getOpenCubioSitePath(saved)}`);
    } catch (err: any) {
      sounds.playSpikeDeath();
      setSaveError(err?.message || 'Could not save your openCubio site.');
    } finally {
      setSavingSite(false);
    }
  };

  const handleCopyHostedLink = (site: OpenCubioSite) => {
    sounds.playClick();
    const fullUrl = `${window.location.origin}${getOpenCubioSitePath(site)}`;
    navigator.clipboard?.writeText(fullUrl).catch(() => {});
    setCopiedUrl(true);
    window.setTimeout(() => setCopiedUrl(false), 1800);
  };

  const handleDeleteHostedMap = async (mapItem: OpenCubioMap) => {
    if (!viewedSite) return;
    sounds.playErase();
    try {
      await deleteOpenCubioMap(mapItem.id, viewedSite.ownerId, viewedSite.username);
      setSiteMaps((prev) => prev.filter((m) => m.id !== mapItem.id));
    } catch {}
  };

  const handleSendChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!viewedSite || chatSending) return;
    const msg = chatInput.trim();
    if (!msg) return;
    sounds.playClick();
    setChatError(null);
    const nextHistory: OpenCubioChatMessage[] = [...chatHistory, { role: 'user', text: msg }];
    setChatHistory(nextHistory);
    setChatInput('');
    setChatSending(true);
    try {
      const reply = await sendOpenCubioChatbotMessage(viewedSite.ownerId, chatHistory, msg);
      setChatHistory((prev) => [...prev, { role: 'assistant', text: reply }]);
    } catch (err: any) {
      setChatError(err?.message || 'Chatbot could not respond.');
    } finally {
      setChatSending(false);
    }
  };

  const isSiteOwner = useMemo(() => {
    if (!viewedSite) return false;
    return (
      viewedSite.ownerId === myCreatorId ||
      viewedSite.usernameLower === cleanAccountUsername.toLowerCase()
    );
  }, [viewedSite, myCreatorId, cleanAccountUsername]);

  const filteredExploreMaps = useMemo(() => {
    const q = exploreQuery.trim().toLowerCase();
    if (!q) return siteMaps;
    return siteMaps.filter(
      (m) =>
        m.title.toLowerCase().includes(q) ||
        m.description.toLowerCase().includes(q) ||
        m.theme.toLowerCase().includes(q) ||
        m.difficulty.toLowerCase().includes(q)
    );
  }, [siteMaps, exploreQuery]);

  const slugPreview = normalizeSiteSlug(siteSlug) || 'your-site';

  const renderRequiredFooter = () => (
    <footer className={`${glassPanelClass} px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 text-xs`}>
      <span className="font-bold opacity-85">Based of the openCubio</span>
      <a
        href="https://cubioplay.com/opencubio"
        onClick={(e) => {
          e.preventDefault();
          sounds.playClick();
          onNavigateHub();
        }}
        className="inline-flex items-center gap-1.5 font-black text-[#8f3f00] dark:text-[#ffc285] hover:underline"
      >
        <span>cubioplay.com/opencubio</span>
        <ExternalLink className="w-3.5 h-3.5" />
      </a>
    </footer>
  );

  // =========================================================================
  // 1. HUB VIEW (/opencubio)
  // =========================================================================
  if (mode === 'hub') {
    return (
      <FullScreenGlassShell
        title="openCubio"
        subtitle={`Host 1 custom site per account at /${cleanAccountUsername}/your-path with your own Cubio mascot, AI chatbot, and site maps.`}
        icon={<Globe className="w-5 h-5" />}
        onBack={onBackHome}
        backLabel="Home"
        maxWidthClass="max-w-6xl"
        headerRight={
          mySite ? (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  sounds.playClick();
                  onNavigateSite(mySite);
                }}
                className={`${primaryBtnClass} px-3.5 py-2 rounded-2xl text-xs flex items-center gap-1.5`}
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Open My Site</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  sounds.playClick();
                  onNavigateSiteExplore(mySite.username);
                }}
                className={`${secondaryBtnClass} px-3 py-2 rounded-2xl text-xs flex items-center gap-1.5`}
              >
                <Compass className="w-3.5 h-3.5" />
                <span>Site Explore</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  sounds.playClick();
                  onOpenEditor(mySite);
                }}
                className={`${secondaryBtnClass} px-3 py-2 rounded-2xl text-xs flex items-center gap-1.5`}
              >
                <Hammer className="w-3.5 h-3.5" />
                <span>Open Editor</span>
              </button>
            </div>
          ) : undefined
        }
      >
        <div className="flex flex-col justify-between gap-5 min-h-[calc(100vh-140px)]">
          <div className="space-y-5">

            {loadingHub ? (
              <div className={`${glassCardClass} p-10 flex items-center justify-center gap-3`}>
                <Loader2 className="w-5 h-5 animate-spin" />
                <span className="text-sm font-bold">Loading openCubio...</span>
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                {/* Left: Straightforward 1-Site Host Setup */}
                <form onSubmit={handleSaveSite} className={`lg:col-span-7 ${glassCardClass} p-5 space-y-4`}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="text-base font-black">
                        {mySite ? 'Your Hosted Site (1 per account)' : 'Create Your Hosted Site'}
                      </h2>
                      <p className="text-xs opacity-75">
                        Your live URL: cubioplay.com/{cleanAccountUsername}/{slugPreview}
                      </p>
                    </div>
                    {mySite && (
                      <button
                        type="button"
                        onClick={() => handleCopyHostedLink(mySite)}
                        className={`${secondaryBtnClass} px-3 py-1.5 rounded-xl text-[11px] flex items-center gap-1`}
                      >
                        {copiedUrl ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>{copiedUrl ? 'Copied' : 'Copy Link'}</span>
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold uppercase tracking-wider opacity-75 mb-1">
                        Site Title
                      </label>
                      <input
                        type="text"
                        value={siteTitle}
                        onChange={(e) => setSiteTitle(e.target.value)}
                        maxLength={80}
                        placeholder="My Custom Platformer Site"
                        className={glassInputClass}
                        required
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold uppercase tracking-wider opacity-75 mb-1">
                        URL Path (/{cleanAccountUsername}/...)
                      </label>
                      <input
                        type="text"
                        value={siteSlug}
                        onChange={(e) => setSiteSlug(e.target.value)}
                        maxLength={40}
                        placeholder="my-world"
                        className={glassInputClass}
                        required
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider opacity-75 mb-1">
                      Site Tagline
                    </label>
                    <input
                      type="text"
                      value={tagline}
                      onChange={(e) => setTagline(e.target.value)}
                      maxLength={240}
                      placeholder="Short description for visitors..."
                      className={glassInputClass}
                    />
                  </div>

                  {/* Custom Cubio Mascot ("make a cubio thing") */}
                  <div className={`${glassPanelClass} p-4 space-y-3`}>
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <AvatarRenderer avatar={mascotToAvatar(mascot)} size={48} />
                        <div>
                          <div className="text-xs font-black uppercase tracking-wider">
                            Your Site Cubio Mascot
                          </div>
                          <div className="text-[11px] opacity-75">
                            Appears on your site & powers your AI chatbot character
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[10px] font-bold uppercase opacity-75 mb-1">
                          Mascot Name
                        </label>
                        <input
                          type="text"
                          value={mascot.name}
                          onChange={(e) => setMascot((prev) => ({ ...prev, name: e.target.value }))}
                          maxLength={24}
                          placeholder="Site Cubio"
                          className={glassInputClass}
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold uppercase opacity-75 mb-1">
                          Color
                        </label>
                        <div className="flex items-center gap-1.5 flex-wrap pt-1">
                          {COLOR_PRESETS.map((c) => (
                            <button
                              key={c}
                              type="button"
                              onClick={() => setMascot((prev) => ({ ...prev, color: c }))}
                              className={`w-6 h-6 rounded-lg border-2 cursor-pointer transition ${
                                mascot.color.toLowerCase() === c.toLowerCase()
                                  ? 'border-white scale-110 shadow'
                                  : 'border-white/40 opacity-80'
                              }`}
                              style={{ backgroundColor: c }}
                              title={c}
                            />
                          ))}
                          <input
                            type="color"
                            value={mascot.color}
                            onChange={(e) => setMascot((prev) => ({ ...prev, color: e.target.value }))}
                            className="w-7 h-7 rounded-lg border border-white/40 bg-transparent cursor-pointer"
                          />
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <div>
                        <label className="block text-[10px] font-bold uppercase opacity-75 mb-1">
                          Eyes
                        </label>
                        <select
                          value={mascot.eyeStyle}
                          onChange={(e) =>
                            setMascot((prev) => ({ ...prev, eyeStyle: e.target.value as EyeStyle }))
                          }
                          className={glassInputClass}
                        >
                          {EYE_OPTIONS.map((opt) => (
                            <option key={opt.id} value={opt.id}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold uppercase opacity-75 mb-1">
                          Hat
                        </label>
                        <select
                          value={mascot.hat}
                          onChange={(e) =>
                            setMascot((prev) => ({ ...prev, hat: e.target.value as HatStyle }))
                          }
                          className={glassInputClass}
                        >
                          {HAT_OPTIONS.map((opt) => (
                            <option key={opt.id} value={opt.id}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold uppercase opacity-75 mb-1">
                          Trail
                        </label>
                        <select
                          value={mascot.trail}
                          onChange={(e) =>
                            setMascot((prev) => ({ ...prev, trail: e.target.value as TrailStyle }))
                          }
                          className={glassInputClass}
                        >
                          {TRAIL_OPTIONS.map((opt) => (
                            <option key={opt.id} value={opt.id}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[10px] font-bold uppercase opacity-75 mb-1">
                          Greeting Bubble
                        </label>
                        <input
                          type="text"
                          value={mascot.greeting}
                          onChange={(e) => setMascot((prev) => ({ ...prev, greeting: e.target.value }))}
                          maxLength={180}
                          placeholder="Welcome to my site!"
                          className={glassInputClass}
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold uppercase opacity-75 mb-1">
                          AI Chatbot Personality
                        </label>
                        <input
                          type="text"
                          value={mascot.chatbotPersona}
                          onChange={(e) =>
                            setMascot((prev) => ({ ...prev, chatbotPersona: e.target.value }))
                          }
                          maxLength={350}
                          placeholder="Helpful level guide..."
                          className={glassInputClass}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Optional Gemini API Key for AI Chatbot */}
                  <div className={`${glassPanelClass} p-4 space-y-2.5`}>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-xs font-black">
                        <KeyRound className="w-4 h-4 text-[#cc5c00] dark:text-[#ffa64d]" />
                        <span>AI Chatbot Gemini API Key (Optional)</span>
                      </div>
                      {mySite?.hasAiKey && !clearStoredKey && (
                        <span className="px-2.5 py-0.5 rounded-xl bg-emerald-500/20 border border-emerald-400/40 text-[10px] font-black text-emerald-800 dark:text-emerald-200">
                          Key Saved on Server
                        </span>
                      )}
                    </div>
                    <input
                      type="password"
                      value={apiKeyInput}
                      onChange={(e) => {
                        setApiKeyInput(e.target.value);
                        if (e.target.value) setClearStoredKey(false);
                      }}
                      placeholder={
                        mySite?.hasAiKey
                          ? 'Enter a new Gemini API key to replace your saved key...'
                          : 'Paste your Gemini API key (stored securely server-side)...'
                      }
                      className={glassInputClass}
                      autoComplete="off"
                    />
                    {mySite?.hasAiKey && (
                      <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer opacity-80">
                        <input
                          type="checkbox"
                          checked={clearStoredKey}
                          onChange={(e) => setClearStoredKey(e.target.checked)}
                        />
                        <span>Remove saved API key on save</span>
                      </label>
                    )}
                  </div>

                  {saveError && (
                    <div className="px-3.5 py-2.5 rounded-2xl bg-rose-500/20 border border-rose-400/50 text-xs font-bold text-rose-900 dark:text-rose-200">
                      {saveError}
                    </div>
                  )}
                  {saveNotice && (
                    <div className="px-3.5 py-2.5 rounded-2xl bg-emerald-500/20 border border-emerald-400/50 text-xs font-bold text-emerald-900 dark:text-emerald-200">
                      {saveNotice}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="submit"
                      disabled={savingSite}
                      className={`${primaryBtnClass} px-5 py-2.5 rounded-2xl text-xs flex items-center gap-2`}
                    >
                      {savingSite ? <Loader2 className="w-4 h-4 animate-spin" /> : <Settings className="w-4 h-4" />}
                      <span>{mySite ? 'Save Site Changes' : 'Launch My openCubio Site'}</span>
                    </button>

                    {mySite && (
                      <button
                        type="button"
                        onClick={() => {
                          sounds.playClick();
                          onOpenEditor(mySite);
                        }}
                        className={`${secondaryBtnClass} px-4 py-2.5 rounded-2xl text-xs flex items-center gap-1.5`}
                      >
                        <Hammer className="w-4 h-4" />
                        <span>Build Site Level</span>
                      </button>
                    )}
                  </div>
                </form>

                {/* Right: Hosted Sites Directory */}
                <div className={`lg:col-span-5 ${glassCardClass} p-5 flex flex-col gap-3`}>
                  <div>
                    <h2 className="text-base font-black">Hosted openCubio Sites</h2>
                    <p className="text-xs opacity-75">
                      Each site hosts its own isolated level explorer and mascot chatbot.
                    </p>
                  </div>

                  {allSites.length === 0 ? (
                    <div className={`${glassPanelClass} p-6 text-center text-xs opacity-75`}>
                      No openCubio sites hosted yet. Launch the first one on the left!
                    </div>
                  ) : (
                    <div className="space-y-2.5 max-h-[620px] overflow-y-auto pr-1">
                      {allSites.map((site) => (
                        <div
                          key={site.ownerId}
                          className={`${glassPanelClass} p-3.5 flex items-center justify-between gap-3`}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <AvatarRenderer avatar={mascotToAvatar(site.mascot)} size={40} />
                            <div className="min-w-0">
                              <div className="text-sm font-black truncate">{site.siteTitle}</div>
                              <div className="text-[11px] opacity-75 truncate">
                                /{site.username}/{site.siteSlug} · {site.mapCount || 0} map
                                {(site.mapCount || 0) === 1 ? '' : 's'}
                              </div>
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                sounds.playClick();
                                onNavigateSiteExplore(site.username);
                              }}
                              className={`${secondaryBtnClass} px-2.5 py-1.5 rounded-xl text-[11px] flex items-center gap-1`}
                              title="Explore maps on this site"
                            >
                              <Compass className="w-3.5 h-3.5" />
                              <span>Explore</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                sounds.playClick();
                                onNavigateSite(site);
                              }}
                              className={`${primaryBtnClass} px-3 py-1.5 rounded-xl text-[11px] flex items-center gap-1`}
                            >
                              <ExternalLink className="w-3 h-3" />
                              <span>Visit</span>
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {renderRequiredFooter()}
        </div>
      </FullScreenGlassShell>
    );
  }

  // =========================================================================
  // Loading / Not Found for Hosted Site or Site Explore
  // =========================================================================
  if (loadingSite) {
    return (
      <FullScreenGlassShell
        title="openCubio"
        subtitle="Loading hosted site..."
        icon={<Globe className="w-5 h-5" />}
        onBack={onBackHome}
        backLabel="Home"
        maxWidthClass="max-w-6xl"
      >
        <div className="min-h-[60vh] flex items-center justify-center p-6">
          <div className={`${glassCardClass} px-8 py-6 flex items-center gap-3`}>
            <Loader2 className="w-5 h-5 animate-spin" />
            <span className="text-sm font-bold">Loading openCubio site...</span>
          </div>
        </div>
      </FullScreenGlassShell>
    );
  }

  if (siteNotFound || !viewedSite) {
    return (
      <FullScreenGlassShell
        title="openCubio Site Not Found"
        subtitle={`/${routeUsername}${routeSlug ? `/${routeSlug}` : ''}`}
        icon={<Globe className="w-5 h-5" />}
        onBack={onBackHome}
        backLabel="Home"
        maxWidthClass="max-w-4xl"
      >
        <div className="flex flex-col justify-between min-h-[calc(100vh-140px)] gap-5">
          <div className={`${glassCardClass} p-8 text-center space-y-4 my-auto`}>
            <Globe className="w-10 h-10 mx-auto opacity-75" />
            <h1 className="text-xl font-black">openCubio Site Not Found</h1>
            <p className="text-xs opacity-80">
              No hosted site matches /{routeUsername}
              {routeSlug ? `/${routeSlug}` : ''}.
            </p>
            <div className="flex items-center justify-center gap-2.5 pt-2">
              <button
                type="button"
                onClick={onNavigateHub}
                className={`${primaryBtnClass} px-4 py-2 rounded-2xl text-xs`}
              >
                Open openCubio Hub
              </button>
              <button
                type="button"
                onClick={onBackHome}
                className={`${secondaryBtnClass} px-4 py-2 rounded-2xl text-xs`}
              >
                Home
              </button>
            </div>
          </div>
          {renderRequiredFooter()}
        </div>
      </FullScreenGlassShell>
    );
  }

  // =========================================================================
  // 2. SITE-LOCAL EXPLORE VIEW (/opencubio/{username}/explore)
  // =========================================================================
  if (mode === 'explore') {
    return (
      <FullScreenGlassShell
        title={`${viewedSite.siteTitle} · Explore`}
        subtitle={`${getOpenCubioExplorePath(viewedSite.username)} — maps hosted exclusively on @${viewedSite.username}'s site`}
        icon={<Compass className="w-5 h-5" />}
        onBack={() => onNavigateSite(viewedSite)}
        backLabel="Back to Site"
        maxWidthClass="max-w-6xl"
        headerRight={
          isSiteOwner ? (
            <button
              type="button"
              onClick={() => {
                sounds.playClick();
                onOpenEditor(viewedSite);
              }}
              className={`${primaryBtnClass} px-4 py-2 rounded-2xl text-xs flex items-center gap-1.5`}
            >
              <Plus className="w-4 h-4" />
              <span>Create Site Map</span>
            </button>
          ) : undefined
        }
      >
        <div className="flex flex-col justify-between gap-5 min-h-[calc(100vh-140px)]">
          <div className="space-y-5">
            <div className={`${glassCardClass} p-4 flex items-center gap-3`}>
              <Search className="w-4 h-4 opacity-60 shrink-0" />
              <input
                type="text"
                value={exploreQuery}
                onChange={(e) => setExploreQuery(e.target.value)}
                placeholder={`Search maps in ${viewedSite.siteTitle}...`}
                className={glassInputClass}
              />
            </div>

            {filteredExploreMaps.length === 0 ? (
              <div className={`${glassCardClass} p-10 text-center space-y-3`}>
                <MapIcon className="w-9 h-9 mx-auto opacity-65" />
                <div className="text-sm font-black">No Maps Hosted Here Yet</div>
                <p className="text-xs opacity-75">
                  Maps published in the openCubio editor appear here instead of global community maps.
                </p>
                {isSiteOwner && (
                  <button
                    type="button"
                    onClick={() => onOpenEditor(viewedSite)}
                    className={`${primaryBtnClass} px-4 py-2 rounded-2xl text-xs inline-flex items-center gap-1.5`}
                  >
                    <Hammer className="w-3.5 h-3.5" />
                    <span>Open Site Editor</span>
                  </button>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredExploreMaps.map((m) => (
                  <div key={m.id} className={`${glassCardClass} p-4 flex flex-col justify-between gap-3`}>
                    <div className="space-y-1.5">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="text-base font-black truncate">{m.title}</h3>
                        <span className="px-2 py-0.5 rounded-xl bg-white/45 dark:bg-black/30 border border-white/50 text-[10px] font-bold shrink-0">
                          {m.difficulty}
                        </span>
                      </div>
                      <p className="text-xs opacity-75 line-clamp-2 min-h-[2rem]">
                        {m.description || `Hosted on ${viewedSite.siteTitle}`}
                      </p>
                      <div className="text-[11px] opacity-75 font-semibold">
                        by {m.authorName} · {m.theme} · {m.elements.length} blocks
                      </div>
                    </div>

                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          sounds.playClick();
                          onPlayMap(m, viewedSite);
                        }}
                        className={`flex-1 ${primaryBtnClass} py-2 rounded-xl text-xs flex items-center justify-center gap-1.5`}
                      >
                        <Play className="w-3.5 h-3.5 fill-current" />
                        <span>Play</span>
                      </button>
                      {isSiteOwner && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              sounds.playClick();
                              onOpenEditor(viewedSite, m);
                            }}
                            className={`${secondaryBtnClass} px-3 py-2 rounded-xl text-xs`}
                            title="Edit this hosted map"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteHostedMap(m)}
                            className="p-2 rounded-xl backdrop-blur-xl bg-rose-500/20 hover:bg-rose-500/35 border border-rose-400/40 text-rose-900 dark:text-rose-200 cursor-pointer"
                            title="Delete map from site"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {renderRequiredFooter()}
        </div>
      </FullScreenGlassShell>
    );
  }

  // =========================================================================
  // 3. HOSTED SITE PUBLIC VIEW (/{username}/{siteSlug})
  // =========================================================================
  return (
    <FullScreenGlassShell
      title={viewedSite.siteTitle}
      subtitle={`@${viewedSite.username} · ${getOpenCubioSitePath(viewedSite)}`}
      icon={<AvatarRenderer avatar={mascotToAvatar(viewedSite.mascot)} size={28} />}
      onBack={onBackHome}
      backLabel="Home"
      maxWidthClass="max-w-6xl"
      headerRight={
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              sounds.playClick();
              onNavigateSiteExplore(viewedSite.username);
            }}
            className={`${secondaryBtnClass} px-3.5 py-2 rounded-2xl text-xs flex items-center gap-1.5`}
          >
            <Compass className="w-3.5 h-3.5" />
            <span>Site Explore ({siteMaps.length})</span>
          </button>

          {isSiteOwner && (
            <>
              <button
                type="button"
                onClick={() => {
                  sounds.playClick();
                  onOpenEditor(viewedSite);
                }}
                className={`${primaryBtnClass} px-4 py-2 rounded-2xl text-xs flex items-center gap-1.5`}
              >
                <Hammer className="w-3.5 h-3.5" />
                <span>Open Editor</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  sounds.playClick();
                  onNavigateHub();
                }}
                className={`${secondaryBtnClass} px-3 py-2 rounded-2xl text-xs flex items-center gap-1`}
              >
                <Settings className="w-3.5 h-3.5" />
                <span>Manage</span>
              </button>
            </>
          )}
        </div>
      }
    >
      <div className="flex flex-col justify-between gap-5 min-h-[calc(100vh-140px)]">
        <div className="space-y-5">

          {/* Main Grid: Mascot + Hosted Maps + AI Chatbot */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Left/Center: Custom Cubio Mascot Card + Maps Grid */}
            <div className="lg:col-span-7 space-y-5">
              {/* Custom Cubio Thing Banner */}
              <div className={`${glassCardClass} p-5 flex flex-col sm:flex-row items-center gap-5`}>
                <div className={`${glassPanelClass} p-4 flex items-center justify-center shrink-0`}>
                  <AvatarRenderer avatar={mascotToAvatar(viewedSite.mascot)} size={72} />
                </div>
                <div className="space-y-1.5 text-center sm:text-left">
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-xl bg-white/45 dark:bg-black/30 border border-white/50 text-[10px] font-black uppercase tracking-wider">
                    <Sparkles className="w-3 h-3" />
                    <span>{viewedSite.mascot.name}</span>
                  </div>
                  <h2 className="text-lg font-black">{viewedSite.tagline || viewedSite.siteTitle}</h2>
                  <p className="text-xs opacity-85 leading-relaxed">
                    "{viewedSite.mascot.greeting}"
                  </p>
                </div>
              </div>

              {/* Hosted Maps Section */}
              <div className={`${glassCardClass} p-5 space-y-4`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-base font-black">Hosted Maps ({siteMaps.length})</h2>
                    <p className="text-xs opacity-75">
                      Exclusively listed at {getOpenCubioExplorePath(viewedSite.username)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigateSiteExplore(viewedSite.username)}
                    className={`${secondaryBtnClass} px-3 py-1.5 rounded-xl text-xs flex items-center gap-1.5`}
                  >
                    <Compass className="w-3.5 h-3.5" />
                    <span>View All</span>
                  </button>
                </div>

                {siteMaps.length === 0 ? (
                  <div className={`${glassPanelClass} p-6 text-center space-y-2.5`}>
                    <p className="text-xs opacity-80">
                      No levels published to this openCubio site yet.
                    </p>
                    {isSiteOwner && (
                      <button
                        type="button"
                        onClick={() => onOpenEditor(viewedSite)}
                        className={`${primaryBtnClass} px-4 py-2 rounded-xl text-xs inline-flex items-center gap-1.5`}
                      >
                        <Hammer className="w-3.5 h-3.5" />
                        <span>Build Your First Site Map</span>
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {siteMaps.map((m) => (
                      <div key={m.id} className={`${glassPanelClass} p-3.5 flex flex-col justify-between gap-2.5`}>
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-black truncate">{m.title}</span>
                            <span className="text-[10px] font-bold opacity-75 shrink-0">{m.difficulty}</span>
                          </div>
                          <div className="text-[11px] opacity-75 truncate">
                            {m.theme} · {m.elements.length} objects
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              sounds.playClick();
                              onPlayMap(m, viewedSite);
                            }}
                            className={`flex-1 ${primaryBtnClass} py-1.5 rounded-xl text-xs flex items-center justify-center gap-1`}
                          >
                            <Play className="w-3.5 h-3.5 fill-current" />
                            <span>Play</span>
                          </button>
                          {isSiteOwner && (
                            <button
                              type="button"
                              onClick={() => {
                                sounds.playClick();
                                onOpenEditor(viewedSite, m);
                              }}
                              className={`${secondaryBtnClass} px-2.5 py-1.5 rounded-xl text-xs`}
                            >
                              Edit
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Right: Site AI Chatbot Widget */}
            <div className={`lg:col-span-5 ${glassCardClass} p-5 flex flex-col justify-between gap-3 min-h-[420px]`}>
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/30 dark:border-[#9e4708]/40">
                <div className="flex items-center gap-2.5">
                  <AvatarRenderer avatar={mascotToAvatar(viewedSite.mascot)} size={32} />
                  <div>
                    <div className="text-sm font-black flex items-center gap-1.5">
                      <Bot className="w-3.5 h-3.5" />
                      <span>{viewedSite.mascot.name} Chat</span>
                    </div>
                    <div className="text-[10px] opacity-75">
                      {viewedSite.hasAiKey ? 'AI Chatbot Ready' : 'API Key Not Configured'}
                    </div>
                  </div>
                </div>
              </div>

              {!viewedSite.hasAiKey ? (
                <div className={`${glassPanelClass} p-5 my-auto text-center space-y-2.5`}>
                  <MessageSquare className="w-7 h-7 mx-auto opacity-65" />
                  <div className="text-xs font-black">AI Chatbot Disabled</div>
                  <p className="text-[11px] opacity-75">
                    The site owner can add a Gemini API key in openCubio Hub to chat with {viewedSite.mascot.name}.
                  </p>
                  {isSiteOwner && (
                    <button
                      type="button"
                      onClick={onNavigateHub}
                      className={`${primaryBtnClass} px-3.5 py-1.5 rounded-xl text-xs`}
                    >
                      Add API Key
                    </button>
                  )}
                </div>
              ) : (
                <>
                  <div className={`${glassPanelClass} flex-1 p-3 space-y-2.5 max-h-[340px] overflow-y-auto`}>
                    <div className="rounded-xl bg-white/55 dark:bg-[#3b1803]/70 border border-white/60 dark:border-[#9e4708]/45 px-3 py-2 text-xs">
                      <span className="font-black block text-[10px] opacity-70 mb-0.5">
                        {viewedSite.mascot.name}
                      </span>
                      {viewedSite.mascot.greeting || `Ask me anything about ${viewedSite.siteTitle}!`}
                    </div>

                    {chatHistory.map((item, idx) => (
                      <div
                        key={idx}
                        className={`rounded-xl px-3 py-2 text-xs ${
                          item.role === 'user'
                            ? 'bg-[#ff9429]/35 dark:bg-[#cc5c00]/45 border border-[#ff9429]/50 ml-6'
                            : 'bg-white/60 dark:bg-[#3b1803]/75 border border-white/60 dark:border-[#9e4708]/45 mr-6'
                        }`}
                      >
                        <span className="font-black block text-[10px] opacity-70 mb-0.5">
                          {item.role === 'user' ? avatar.name || 'You' : viewedSite.mascot.name}
                        </span>
                        <div className="whitespace-pre-wrap break-words">{item.text}</div>
                      </div>
                    ))}

                    {chatSending && (
                      <div className="flex items-center gap-2 text-xs opacity-75 px-2">
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Thinking...</span>
                      </div>
                    )}
                    {chatError && (
                      <div className="rounded-xl bg-rose-500/20 border border-rose-400/50 px-3 py-2 text-[11px] font-bold text-rose-900 dark:text-rose-200">
                        {chatError}
                      </div>
                    )}
                  </div>

                  <form onSubmit={handleSendChat} className="flex items-center gap-2">
                    <input
                      type="text"
                      value={chatInput}
                      onChange={(e) => setChatInput(e.target.value)}
                      maxLength={500}
                      placeholder={`Ask ${viewedSite.mascot.name}...`}
                      className={glassInputClass}
                    />
                    <button
                      type="submit"
                      disabled={chatSending || !chatInput.trim()}
                      className={`${primaryBtnClass} p-2.5 rounded-2xl shrink-0`}
                      title="Send message"
                    >
                      <Send className="w-4 h-4" />
                    </button>
                  </form>
                </>
              )}
            </div>
          </div>
        </div>

        {renderRequiredFooter()}
      </div>
    </FullScreenGlassShell>
  );
};
