import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Check,
  Coins,
  Copy,
  Crown,
  Globe,
  KeyRound,
  Layers,
  Loader2,
  Lock,
  LogOut,
  MessageSquare,
  Play,
  Plus,
  RefreshCw,
  Send,
  Share2,
  Timer,
  Trash2,
  Trophy,
  UserMinus,
  Users,
  X,
} from 'lucide-react';
import { AvatarConfig, GameMap } from '../types';
import { FullScreenGlassShell } from './FullScreenGlassShell';
import { AvatarRenderer } from './AvatarRenderer';
import { sounds } from '../services/sound';
import { formatRecordTimeMs, getLocalMaps, getMyCreatorId } from '../services/mapStorage';
import { useParentalControl } from '../services/parentalService';
import {
  CLUB_COLORS,
  CLUB_MAX_MEMBERS,
  CLUB_MESSAGE_MAX_LENGTH,
  Club,
  ClubLevel,
  ClubMember,
  ClubMessage,
  ClubWeeklyScore,
  clubLevelToGameMap,
  createClub,
  deleteClubLevel,
  deleteClubMessage,
  getClubColorOption,
  getClubLevels,
  getClubMembers,
  getClubWeeklyScores,
  getCurrentWeekKey,
  joinClubByCode,
  joinClubById,
  kickClubMember,
  leaveClub,
  listMyClubs,
  listPublicClubs,
  regenerateInviteCode,
  sendClubMessage,
  shareMapToClub,
  subscribeClubMessages,
} from '../services/clubsService';

interface ClubsViewProps {
  avatar: AvatarConfig;
  onPlayMap: (map: GameMap) => void;
  onOpenUserProfile?: (username: string, profileId?: string) => void;
  onBack: () => void;
}

type ClubTab = 'scoreboard' | 'chat' | 'levels' | 'members';
type ScoreCategory = 'coins' | 'clears' | 'daily';

const glassCardClass =
  'rounded-3xl backdrop-blur-2xl bg-white/55 dark:bg-white/10 border border-white/75 dark:border-white/15 shadow-lg';
const glassRowClass =
  'rounded-2xl backdrop-blur-xl bg-white/60 dark:bg-slate-900/45 border border-white/75 dark:border-white/15';
const glassInputClass =
  'w-full px-4 py-2.5 rounded-2xl backdrop-blur-xl bg-white/70 dark:bg-slate-900/60 border border-white/80 dark:border-white/20 text-sm font-semibold text-slate-900 dark:text-white placeholder:text-slate-400 outline-none focus:border-sky-500 transition';
const primaryBtnClass =
  'px-4 py-2.5 rounded-2xl bg-sky-500 hover:bg-sky-600 text-white text-xs font-bold shadow-sm transition cursor-pointer disabled:opacity-50 inline-flex items-center justify-center gap-1.5';
const secondaryBtnClass =
  'px-3.5 py-2 rounded-2xl backdrop-blur-xl bg-white/65 hover:bg-white/90 dark:bg-white/10 dark:hover:bg-white/20 border border-white/80 dark:border-white/20 text-slate-800 dark:text-slate-100 text-xs font-bold shadow-sm transition cursor-pointer disabled:opacity-50 inline-flex items-center justify-center gap-1.5';

export const ClubsView: React.FC<ClubsViewProps> = ({
  avatar,
  onPlayMap,
  onOpenUserProfile,
  onBack,
}) => {
  const myId = useMemo(() => (getMyCreatorId() || 'guest').trim().replace(/[^a-zA-Z0-9_.:-]/g, '_').slice(0, 120), []);
  const weekKey = useMemo(() => getCurrentWeekKey(), []);
  const parental = useParentalControl();

  // Hub state
  const [myClubs, setMyClubs] = useState<Club[]>([]);
  const [publicClubs, setPublicClubs] = useState<Club[]>([]);
  const [loadingHub, setLoadingHub] = useState(true);
  const [hubError, setHubError] = useState<string | null>(null);
  const [hubNotice, setHubNotice] = useState<string | null>(null);

  // Join by code
  const [inviteInput, setInviteInput] = useState('');
  const [joiningCode, setJoiningCode] = useState(false);

  // Create form
  const [showCreate, setShowCreate] = useState(false);
  const [nameInput, setNameInput] = useState('');
  const [tagInput, setTagInput] = useState('');
  const [descInput, setDescInput] = useState('');
  const [colorInput, setColorInput] = useState('sky');
  const [isPublicInput, setIsPublicInput] = useState(true);
  const [creating, setCreating] = useState(false);

  // Active club detail state
  const [activeClub, setActiveClub] = useState<Club | null>(null);
  const [activeTab, setActiveTab] = useState<ClubTab>('scoreboard');
  const [scoreCategory, setScoreCategory] = useState<ScoreCategory>('coins');
  const [members, setMembers] = useState<ClubMember[]>([]);
  const [levels, setLevels] = useState<ClubLevel[]>([]);
  const [scores, setScores] = useState<ClubWeeklyScore[]>([]);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [busyAction, setBusyAction] = useState(false);

  // Club chat state
  const [chatMessages, setChatMessages] = useState<ClubMessage[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [sendingChat, setSendingChat] = useState(false);
  const [loadingChat, setLoadingChat] = useState(false);
  const chatEndRef = React.useRef<HTMLDivElement | null>(null);

  // Share level picker
  const [showSharePicker, setShowSharePicker] = useState(false);
  const [localMaps, setLocalMaps] = useState<GameMap[]>([]);
  const [sharingMapId, setSharingMapId] = useState<string | null>(null);

  const loadHub = useCallback(async () => {
    setLoadingHub(true);
    setHubError(null);
    try {
      const [mine, pub] = await Promise.all([listMyClubs(), listPublicClubs(24)]);
      setMyClubs(mine);
      setPublicClubs(pub);
    } catch {
      setHubError('Could not load clubs right now. Please try again.');
    } finally {
      setLoadingHub(false);
    }
  }, []);

  useEffect(() => {
    void loadHub();
  }, [loadHub]);

  const loadClubDetail = useCallback(
    async (club: Club) => {
      setLoadingDetail(true);
      setHubError(null);
      try {
        const [m, l, s] = await Promise.all([
          getClubMembers(club.id),
          getClubLevels(club.id),
          getClubWeeklyScores(club.id, weekKey),
        ]);
        setMembers(m);
        setLevels(l);
        setScores(s);
      } catch {
        setHubError('Could not load club details.');
      } finally {
        setLoadingDetail(false);
      }
    },
    [weekKey]
  );

  const openClub = useCallback(
    (club: Club) => {
      sounds.playClick();
      setActiveClub(club);
      setActiveTab('scoreboard');
      setShowSharePicker(false);
      setHubNotice(null);
      setHubError(null);
      setChatMessages([]);
      setChatInput('');
      void loadClubDetail(club);
    },
    [loadClubDetail]
  );

  // Live club chat subscription while viewing a club's Chat tab
  useEffect(() => {
    if (!activeClub || activeTab !== 'chat' || parental.isChatBlocked) return;
    setLoadingChat(true);
    const unsub = subscribeClubMessages(
      activeClub.id,
      (msgs) => {
        setChatMessages(msgs);
        setLoadingChat(false);
        window.requestAnimationFrame(() => {
          chatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
        });
      },
      () => {
        setLoadingChat(false);
        setHubError('Could not load club chat right now.');
      }
    );
    return () => unsub();
  }, [activeClub?.id, activeTab, parental.isChatBlocked]);

  const handleSendChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeClub || parental.isChatBlocked || sendingChat) return;
    const trimmed = chatInput.trim();
    if (!trimmed) return;
    setSendingChat(true);
    setHubError(null);
    try {
      await sendClubMessage(activeClub.id, trimmed, avatar);
      setChatInput('');
      sounds.playChatPing();
    } catch (err) {
      setHubError(err instanceof Error ? err.message : 'Could not send message.');
    } finally {
      setSendingChat(false);
    }
  };

  const handleDeleteChatMessage = async (msg: ClubMessage) => {
    if (!activeClub) return;
    setHubError(null);
    try {
      await deleteClubMessage(activeClub.id, msg.id);
      sounds.playErase();
    } catch {
      setHubError('Could not delete message.');
    }
  };

  const handleOpenProfile = (name: string, profileId?: string) => {
    if (!name.trim() || !onOpenUserProfile) return;
    sounds.playClick();
    onOpenUserProfile(name, profileId);
  };

  const myClubIdSet = useMemo(() => new Set(myClubs.map((c) => c.id)), [myClubs]);
  const isOwner = Boolean(activeClub && activeClub.ownerId === myId);
  const isMember = Boolean(activeClub && (myClubIdSet.has(activeClub.id) || members.some((m) => m.playerId === myId)));

  const handleCreateClub = async (e: React.FormEvent) => {
    e.preventDefault();
    setHubError(null);
    setHubNotice(null);
    setCreating(true);
    try {
      const club = await createClub(
        {
          name: nameInput,
          tag: tagInput,
          description: descInput,
          color: colorInput,
          isPublic: isPublicInput,
        },
        avatar
      );
      sounds.playCheckpoint();
      setNameInput('');
      setTagInput('');
      setDescInput('');
      setColorInput('sky');
      setIsPublicInput(true);
      setShowCreate(false);
      setMyClubs((prev) => [club, ...prev.filter((c) => c.id !== club.id)]);
      if (club.isPublic) {
        setPublicClubs((prev) => [club, ...prev.filter((c) => c.id !== club.id)]);
      }
      openClub(club);
    } catch (err) {
      setHubError(err instanceof Error ? err.message : 'Failed to create club.');
    } finally {
      setCreating(false);
    }
  };

  const handleJoinByCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteInput.trim()) return;
    setHubError(null);
    setHubNotice(null);
    setJoiningCode(true);
    try {
      const club = await joinClubByCode(inviteInput, avatar);
      sounds.playCheckpoint();
      setInviteInput('');
      setMyClubs((prev) => [club, ...prev.filter((c) => c.id !== club.id)]);
      openClub(club);
    } catch (err) {
      setHubError(err instanceof Error ? err.message : 'Could not join with that code.');
    } finally {
      setJoiningCode(false);
    }
  };

  const handleJoinPublic = async (club: Club) => {
    setHubError(null);
    setHubNotice(null);
    setBusyAction(true);
    try {
      const joined = await joinClubById(club.id, avatar);
      sounds.playCheckpoint();
      setMyClubs((prev) => [joined, ...prev.filter((c) => c.id !== joined.id)]);
      setPublicClubs((prev) => prev.map((c) => (c.id === joined.id ? joined : c)));
      openClub(joined);
    } catch (err) {
      setHubError(err instanceof Error ? err.message : 'Could not join club.');
    } finally {
      setBusyAction(false);
    }
  };

  const handleLeaveClub = async () => {
    if (!activeClub) return;
    setHubError(null);
    setBusyAction(true);
    try {
      await leaveClub(activeClub.id);
      sounds.playClick();
      const leftId = activeClub.id;
      setMyClubs((prev) => prev.filter((c) => c.id !== leftId));
      setActiveClub(null);
      setHubNotice('Left club.');
      void loadHub();
    } catch (err) {
      setHubError(err instanceof Error ? err.message : 'Could not leave club.');
    } finally {
      setBusyAction(false);
    }
  };

  const handleRegenerateCode = async () => {
    if (!activeClub) return;
    setBusyAction(true);
    setHubError(null);
    try {
      const code = await regenerateInviteCode(activeClub.id);
      sounds.playClick();
      const updated = { ...activeClub, inviteCode: code };
      setActiveClub(updated);
      setMyClubs((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
      setHubNotice(`New invite code generated: ${code}`);
    } catch {
      setHubError('Could not regenerate invite code.');
    } finally {
      setBusyAction(false);
    }
  };

  const handleCopyCode = async () => {
    if (!activeClub?.inviteCode) return;
    try {
      await navigator.clipboard.writeText(activeClub.inviteCode);
      setCopiedCode(true);
      sounds.playClick();
      window.setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      setHubNotice(`Invite code: ${activeClub.inviteCode}`);
    }
  };

  const handleKickMember = async (member: ClubMember) => {
    if (!activeClub || !isOwner || member.playerId === myId) return;
    setBusyAction(true);
    setHubError(null);
    try {
      await kickClubMember(activeClub.id, member.playerId);
      sounds.playErase();
      setMembers((prev) => prev.filter((m) => m.playerId !== member.playerId));
      const updated = { ...activeClub, memberCount: Math.max(1, activeClub.memberCount - 1) };
      setActiveClub(updated);
      setMyClubs((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
    } catch {
      setHubError('Could not remove member.');
    } finally {
      setBusyAction(false);
    }
  };

  const handleOpenSharePicker = () => {
    sounds.playClick();
    setLocalMaps(getLocalMaps());
    setShowSharePicker((prev) => !prev);
  };

  const handleShareMap = async (map: GameMap) => {
    if (!activeClub) return;
    setSharingMapId(map.id);
    setHubError(null);
    setHubNotice(null);
    try {
      const saved = await shareMapToClub(activeClub.id, map);
      sounds.playCheckpoint();
      setLevels((prev) => [saved, ...prev.filter((l) => l.id !== saved.id)]);
      setShowSharePicker(false);
      setHubNotice(`Shared "${saved.title}" with ${activeClub.name}.`);
    } catch (err) {
      setHubError(err instanceof Error ? err.message : 'Could not share level.');
    } finally {
      setSharingMapId(null);
    }
  };

  const handleDeleteLevel = async (level: ClubLevel) => {
    if (!activeClub) return;
    setBusyAction(true);
    setHubError(null);
    try {
      await deleteClubLevel(activeClub.id, level.id);
      sounds.playErase();
      setLevels((prev) => prev.filter((l) => l.id !== level.id));
    } catch {
      setHubError('Could not remove level.');
    } finally {
      setBusyAction(false);
    }
  };

  const rankedScores = useMemo(() => {
    const memberMap = new Map<string, ClubMember>();
    members.forEach((m) => memberMap.set(m.playerId, m));

    const scoreMap = new Map<string, ClubWeeklyScore>();
    scores.forEach((s) => scoreMap.set(s.playerId, s));

    // Include club members with zero stats so the scoreboard always feels alive
    const combined: ClubWeeklyScore[] = members.map((m) => {
      const existing = scoreMap.get(m.playerId);
      if (existing) {
        return {
          ...existing,
          avatar: existing.avatar || m.avatar,
          playerName: existing.playerName || m.name,
        };
      }
      return {
        id: `${weekKey}_${m.playerId}`,
        clubId: activeClub?.id || '',
        weekKey,
        playerId: m.playerId,
        playerName: m.name,
        avatar: m.avatar,
        coinsEarned: 0,
        mapsCleared: 0,
        updatedAt: m.joinedAt,
      };
    });

    // Also include anyone who scored even if member list lagged
    scores.forEach((s) => {
      if (!memberMap.has(s.playerId)) combined.push(s);
    });

    if (scoreCategory === 'coins') {
      return combined.sort((a, b) => b.coinsEarned - a.coinsEarned || b.mapsCleared - a.mapsCleared);
    }
    if (scoreCategory === 'clears') {
      return combined.sort((a, b) => b.mapsCleared - a.mapsCleared || b.coinsEarned - a.coinsEarned);
    }
    return combined.sort((a, b) => {
      const ta = a.bestDailyTimeMs || Number.POSITIVE_INFINITY;
      const tb = b.bestDailyTimeMs || Number.POSITIVE_INFINITY;
      if (ta !== tb) return ta - tb;
      return b.mapsCleared - a.mapsCleared;
    });
  }, [members, scores, scoreCategory, weekKey, activeClub?.id]);

  // Detail View
  if (activeClub) {
    const color = getClubColorOption(activeClub.color);

    return (
      <FullScreenGlassShell
        title={activeClub.name}
        subtitle={activeClub.description || `Owned by ${activeClub.ownerName}`}
        badge={activeClub.tag}
        icon={<Users className="w-5 h-5" style={{ color: color.hex }} />}
        onBack={() => {
          setActiveClub(null);
          setShowSharePicker(false);
          setHubError(null);
          setHubNotice(null);
        }}
        backLabel="All Clubs"
        headerRight={
          <button
            type="button"
            onClick={() => void loadClubDetail(activeClub)}
            className={secondaryBtnClass}
            title="Refresh club"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingDetail ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">Refresh</span>
          </button>
        }
      >
        <div className="space-y-5 pb-10">
          {hubError && (
            <div className="px-4 py-3 rounded-2xl bg-rose-500/15 border border-rose-400/40 text-rose-800 dark:text-rose-200 text-xs font-bold flex items-center justify-between gap-2">
              <span>{hubError}</span>
              <button type="button" onClick={() => setHubError(null)} className="cursor-pointer">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
          {hubNotice && (
            <div className="px-4 py-3 rounded-2xl bg-emerald-500/15 border border-emerald-400/40 text-emerald-800 dark:text-emerald-200 text-xs font-bold flex items-center justify-between gap-2">
              <span>{hubNotice}</span>
              <button type="button" onClick={() => setHubNotice(null)} className="cursor-pointer">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Club Banner Card */}
          <div className={`${glassCardClass} p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4`}>
            <div className="flex items-center gap-4 min-w-0">
              <div
                className="w-14 h-14 rounded-2xl flex items-center justify-center text-white font-black text-lg tracking-wider shadow-md shrink-0"
                style={{ backgroundColor: color.hex }}
              >
                {activeClub.tag}
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-lg font-black text-slate-900 dark:text-white truncate">
                    {activeClub.name}
                  </h2>
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-xl bg-white/70 dark:bg-white/10 border border-white/70 dark:border-white/15 text-[11px] font-bold text-slate-700 dark:text-slate-200">
                    {activeClub.isPublic ? <Globe className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
                    {activeClub.isPublic ? 'Public' : 'Invite Only'}
                  </span>
                </div>
                <p className="text-xs font-semibold text-slate-600 dark:text-slate-300 mt-1">
                  {activeClub.memberCount} / {CLUB_MAX_MEMBERS} members · Week {weekKey}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center gap-2 px-3 py-2 rounded-2xl bg-white/70 dark:bg-slate-900/60 border border-white/80 dark:border-white/15">
                <KeyRound className="w-3.5 h-3.5 text-slate-500 dark:text-slate-300" />
                <span className="font-mono text-xs font-black tracking-widest text-slate-900 dark:text-white">
                  {activeClub.inviteCode}
                </span>
                <button
                  type="button"
                  onClick={() => void handleCopyCode()}
                  className="text-sky-600 dark:text-sky-300 hover:opacity-80 cursor-pointer"
                  title="Copy invite code"
                >
                  {copiedCode ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
                {isOwner && (
                  <button
                    type="button"
                    disabled={busyAction}
                    onClick={() => void handleRegenerateCode()}
                    className="text-slate-500 hover:text-slate-800 dark:text-slate-300 dark:hover:text-white cursor-pointer"
                    title="Generate new invite code"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {!isMember ? (
                <button
                  type="button"
                  disabled={busyAction}
                  onClick={() => void handleJoinPublic(activeClub)}
                  className={primaryBtnClass}
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Join Club</span>
                </button>
              ) : (
                <button
                  type="button"
                  disabled={busyAction}
                  onClick={() => void handleLeaveClub()}
                  className={secondaryBtnClass}
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Leave</span>
                </button>
              )}
            </div>
          </div>

          {/* Tab Selector */}
          <div className="flex flex-wrap gap-2">
            {(
              [
                { id: 'scoreboard', label: 'Weekly Scoreboard', icon: Trophy },
                { id: 'chat', label: 'Chat', icon: MessageSquare },
                { id: 'levels', label: `Private Levels (${levels.length})`, icon: Layers },
                { id: 'members', label: `Members (${members.length || activeClub.memberCount})`, icon: Users },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const selected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    sounds.playClick();
                    setActiveTab(tab.id);
                  }}
                  className={`px-4 py-2 rounded-2xl text-xs font-bold inline-flex items-center gap-1.5 transition cursor-pointer ${
                    selected
                      ? 'bg-sky-500 text-white shadow-sm'
                      : 'backdrop-blur-xl bg-white/55 hover:bg-white/80 dark:bg-white/10 dark:hover:bg-white/20 border border-white/75 dark:border-white/15 text-slate-800 dark:text-slate-100'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {loadingDetail ? (
            <div className={`${glassCardClass} p-12 flex items-center justify-center gap-2 text-sm font-bold text-slate-600 dark:text-slate-300`}>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Loading club data...</span>
            </div>
          ) : activeTab === 'scoreboard' ? (
            <div className={`${glassCardClass} p-5 space-y-4`}>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="text-base font-black text-slate-900 dark:text-white">
                    Friendly Weekly Scoreboard
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    Tracks coins collected, maps cleared, and fastest Daily Map time for {weekKey}.
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      { id: 'coins', label: 'Coins', icon: Coins },
                      { id: 'clears', label: 'Clears', icon: Trophy },
                      { id: 'daily', label: 'Daily Time', icon: Timer },
                    ] as const
                  ).map((cat) => {
                    const Icon = cat.icon;
                    const active = scoreCategory === cat.id;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => {
                          sounds.playClick();
                          setScoreCategory(cat.id);
                        }}
                        className={`px-3 py-1.5 rounded-xl text-[11px] font-bold inline-flex items-center gap-1 transition cursor-pointer ${
                          active
                            ? 'bg-orange-600 text-white dark:bg-orange-500 dark:text-white'
                            : 'bg-white/60 dark:bg-white/10 text-slate-700 dark:text-slate-200 hover:bg-white/85 dark:hover:bg-white/20'
                        }`}
                      >
                        <Icon className="w-3 h-3" />
                        <span>{cat.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {rankedScores.length === 0 ? (
                <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 py-8 text-center">
                  No activity recorded yet this week. Play levels or the Daily Map to appear on the board.
                </p>
              ) : (
                <div className="space-y-2">
                  {rankedScores.map((entry, idx) => {
                    const isMe = entry.playerId === myId;
                    const metric =
                      scoreCategory === 'coins'
                        ? `${entry.coinsEarned.toLocaleString()} coins`
                        : scoreCategory === 'clears'
                        ? `${entry.mapsCleared} clears`
                        : entry.bestDailyTimeMs
                        ? formatRecordTimeMs(entry.bestDailyTimeMs)
                        : 'No run yet';

                    return (
                      <div
                        key={entry.playerId}
                        className={`${glassRowClass} px-4 py-3 flex items-center justify-between gap-3 ${
                          isMe ? 'ring-2 ring-sky-400/70' : ''
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span
                            className={`w-7 h-7 rounded-xl flex items-center justify-center text-xs font-black shrink-0 ${
                              idx === 0
                                ? 'bg-amber-400 text-amber-950'
                                : idx === 1
                                ? 'bg-slate-300 text-slate-800'
                                : idx === 2
                                ? 'bg-orange-300 text-orange-950'
                                : 'bg-white/70 dark:bg-white/10 text-slate-600 dark:text-slate-300'
                            }`}
                          >
                            {idx + 1}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleOpenProfile(entry.playerName, entry.playerId)}
                            className="flex items-center gap-3 min-w-0 text-left hover:opacity-80 transition cursor-pointer"
                            title={`View ${entry.playerName}'s profile`}
                          >
                            <div className="w-9 h-9 rounded-xl bg-white/70 dark:bg-white/10 flex items-center justify-center overflow-hidden shrink-0">
                              <AvatarRenderer avatar={entry.avatar || avatar} size={30} />
                            </div>
                            <div className="min-w-0">
                              <div className="text-sm font-bold text-slate-900 dark:text-white truncate hover:underline">
                                {entry.playerName}
                                {isMe && (
                                  <span className="ml-2 text-[10px] font-black uppercase tracking-wider text-sky-600 dark:text-sky-300 no-underline">
                                    You
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                                {entry.coinsEarned.toLocaleString()} coins · {entry.mapsCleared} clears
                              </div>
                            </div>
                          </button>
                        </div>
                        <div className="text-xs sm:text-sm font-black text-slate-900 dark:text-white whitespace-nowrap shrink-0">
                          {metric}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ) : activeTab === 'chat' ? (
            <div className={`${glassCardClass} p-5 flex flex-col gap-4 h-[min(62vh,520px)]`}>
              <div className="flex items-center justify-between gap-2 shrink-0">
                <div>
                  <h3 className="text-base font-black text-slate-900 dark:text-white">
                    Club Chat
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    Chat live with members of {activeClub.name}.
                  </p>
                </div>
                <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                  {chatMessages.length} message{chatMessages.length === 1 ? '' : 's'}
                </span>
              </div>

              {parental.isChatBlocked ? (
                <div className="flex-1 flex flex-col items-center justify-center gap-2 text-center px-4">
                  <Lock className="w-7 h-7 text-slate-400" />
                  <p className="text-xs font-bold text-slate-600 dark:text-slate-300">
                    Club chat is disabled by CubioParental Service.
                  </p>
                </div>
              ) : (
                <>
                  <div className="flex-1 min-h-0 overflow-y-auto pr-1 space-y-2.5">
                    {loadingChat ? (
                      <div className="h-full flex items-center justify-center gap-2 text-xs font-bold text-slate-500 dark:text-slate-400">
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Loading chat...</span>
                      </div>
                    ) : chatMessages.length === 0 ? (
                      <div className="h-full flex items-center justify-center text-xs font-semibold text-slate-500 dark:text-slate-400">
                        No messages yet. Say hi to your clubmates!
                      </div>
                    ) : (
                      chatMessages.map((msg) => {
                        const isMine = msg.senderId === myId;
                        const canDelete = isMine || isOwner;
                        const timeLabel = msg.createdAt
                          ? new Date(msg.createdAt).toLocaleTimeString([], {
                              hour: '2-digit',
                              minute: '2-digit',
                            })
                          : '';
                        return (
                          <div
                            key={msg.id}
                            className={`flex items-end gap-2 ${isMine ? 'justify-end' : 'justify-start'}`}
                          >
                            {!isMine && (
                              <button
                                type="button"
                                onClick={() => handleOpenProfile(msg.senderName, msg.senderId)}
                                className="w-8 h-8 rounded-xl bg-white/75 dark:bg-white/10 flex items-center justify-center overflow-hidden shrink-0 cursor-pointer hover:opacity-80"
                                title={`View ${msg.senderName}'s profile`}
                              >
                                <AvatarRenderer avatar={msg.senderAvatar || avatar} size={26} />
                              </button>
                            )}
                            <div
                              className={`max-w-[78%] rounded-2xl px-3.5 py-2.5 shadow-sm ${
                                isMine
                                  ? 'bg-sky-500 text-white'
                                  : 'bg-white/75 dark:bg-slate-900/65 text-slate-900 dark:text-white border border-white/80 dark:border-white/15'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-3 mb-0.5">
                                <button
                                  type="button"
                                  onClick={() => handleOpenProfile(msg.senderName, msg.senderId)}
                                  className={`text-[11px] font-black hover:underline cursor-pointer ${
                                    isMine ? 'text-sky-100' : 'text-sky-600 dark:text-sky-300'
                                  }`}
                                >
                                  {msg.senderName}
                                </button>
                                <div className="flex items-center gap-1.5">
                                  {timeLabel && (
                                    <span
                                      className={`text-[10px] font-semibold ${
                                        isMine ? 'text-sky-100/80' : 'text-slate-400'
                                      }`}
                                    >
                                      {timeLabel}
                                    </span>
                                  )}
                                  {canDelete && (
                                    <button
                                      type="button"
                                      onClick={() => void handleDeleteChatMessage(msg)}
                                      className={`cursor-pointer opacity-70 hover:opacity-100 ${
                                        isMine ? 'text-white' : 'text-rose-500'
                                      }`}
                                      title="Delete message"
                                    >
                                      <Trash2 className="w-3 h-3" />
                                    </button>
                                  )}
                                </div>
                              </div>
                              <p className="text-xs sm:text-sm font-medium whitespace-pre-wrap break-words">
                                {msg.text}
                              </p>
                            </div>
                          </div>
                        );
                      })
                    )}
                    <div ref={chatEndRef} />
                  </div>

                  {isMember ? (
                    <form onSubmit={(e) => void handleSendChat(e)} className="flex items-center gap-2 shrink-0">
                      <input
                        type="text"
                        maxLength={CLUB_MESSAGE_MAX_LENGTH}
                        value={chatInput}
                        onChange={(e) => setChatInput(e.target.value)}
                        placeholder={`Message ${activeClub.name}...`}
                        className={glassInputClass}
                      />
                      <button
                        type="submit"
                        disabled={sendingChat || !chatInput.trim()}
                        className={`${primaryBtnClass} shrink-0`}
                      >
                        {sendingChat ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Send className="w-3.5 h-3.5" />
                        )}
                        <span className="hidden sm:inline">Send</span>
                      </button>
                    </form>
                  ) : (
                    <div className="px-4 py-2.5 rounded-2xl bg-white/55 dark:bg-white/10 text-xs font-semibold text-slate-600 dark:text-slate-300 text-center shrink-0">
                      Join this club to send messages in chat.
                    </div>
                  )}
                </>
              )}
            </div>
          ) : activeTab === 'levels' ? (
            <div className={`${glassCardClass} p-5 space-y-4`}>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="text-base font-black text-slate-900 dark:text-white">
                    Shared Private Levels
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    Levels posted here are shared just with members of {activeClub.name}.
                  </p>
                </div>
                {isMember && (
                  <button type="button" onClick={handleOpenSharePicker} className={primaryBtnClass}>
                    <Share2 className="w-3.5 h-3.5" />
                    <span>{showSharePicker ? 'Close Picker' : 'Share One of My Maps'}</span>
                  </button>
                )}
              </div>

              {showSharePicker && (
                <div className={`${glassRowClass} p-4 space-y-3`}>
                  <div className="text-xs font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Pick a saved map to share privately
                  </div>
                  {localMaps.length === 0 ? (
                    <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                      You have no local maps saved yet. Build one in the Level Editor first.
                    </p>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-64 overflow-y-auto pr-1">
                      {localMaps.map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          disabled={sharingMapId !== null}
                          onClick={() => void handleShareMap(m)}
                          className="text-left px-3.5 py-2.5 rounded-2xl bg-white/70 hover:bg-white dark:bg-white/10 dark:hover:bg-white/20 border border-white/80 dark:border-white/15 flex items-center justify-between gap-2 transition cursor-pointer disabled:opacity-50"
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                              {m.title || 'Untitled Map'}
                            </div>
                            <div className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                              {m.theme || 'grassland'} · {m.elements?.length || 0} blocks
                            </div>
                          </div>
                          {sharingMapId === m.id ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                          ) : (
                            <Share2 className="w-3.5 h-3.5 text-sky-500 shrink-0" />
                          )}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {levels.length === 0 ? (
                <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 py-8 text-center">
                  No private levels shared yet. Post a puzzle room or platformer for your clubmates.
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {levels.map((lvl) => {
                    const canRemove = isOwner || lvl.authorId === myId;
                    return (
                      <div key={lvl.id} className={`${glassRowClass} p-4 flex flex-col justify-between gap-3`}>
                        <div className="min-w-0">
                          <div className="flex items-start justify-between gap-2">
                            <h4 className="text-sm font-black text-slate-900 dark:text-white truncate">
                              {lvl.title}
                            </h4>
                            <span className="px-2 py-0.5 rounded-lg bg-white/70 dark:bg-white/10 text-[10px] font-bold text-slate-600 dark:text-slate-300 shrink-0">
                              {lvl.difficulty}
                            </span>
                          </div>
                          <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-0.5">
                            By {lvl.authorName} · {lvl.theme}
                          </p>
                          {lvl.description && (
                            <p className="text-xs text-slate-600 dark:text-slate-300 mt-2 line-clamp-2">
                              {lvl.description}
                            </p>
                          )}
                        </div>
                        <div className="flex items-center gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => {
                              sounds.playClick();
                              onPlayMap(clubLevelToGameMap(lvl));
                            }}
                            className={`${primaryBtnClass} flex-1`}
                          >
                            <Play className="w-3.5 h-3.5 fill-current" />
                            <span>Play</span>
                          </button>
                          {canRemove && (
                            <button
                              type="button"
                              disabled={busyAction}
                              onClick={() => void handleDeleteLevel(lvl)}
                              className={secondaryBtnClass}
                              title="Remove from club"
                            >
                              <Trash2 className="w-3.5 h-3.5 text-rose-500" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ) : (
            <div className={`${glassCardClass} p-5 space-y-3`}>
              <h3 className="text-base font-black text-slate-900 dark:text-white">
                Club Members
              </h3>
              <div className="space-y-2">
                {members.map((m) => (
                  <div
                    key={m.playerId}
                    className={`${glassRowClass} px-4 py-3 flex items-center justify-between gap-3`}
                  >
                    <button
                      type="button"
                      onClick={() => handleOpenProfile(m.name, m.playerId)}
                      className="flex items-center gap-3 min-w-0 text-left hover:opacity-80 transition cursor-pointer"
                      title={`View ${m.name}'s profile`}
                    >
                      <div className="w-10 h-10 rounded-xl bg-white/75 dark:bg-white/10 flex items-center justify-center overflow-hidden shrink-0">
                        <AvatarRenderer avatar={m.avatar || avatar} size={32} />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-bold text-slate-900 dark:text-white truncate hover:underline">
                            {m.name}
                          </span>
                          {m.role === 'owner' && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-amber-400/25 text-amber-800 dark:text-amber-200 text-[10px] font-black uppercase">
                              <Crown className="w-3 h-3" />
                              Owner
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                          {m.playerId === myId ? 'That is you' : 'View profile'}
                        </div>
                      </div>
                    </button>

                    {isOwner && m.playerId !== myId && (
                      <button
                        type="button"
                        disabled={busyAction}
                        onClick={() => void handleKickMember(m)}
                        className={secondaryBtnClass}
                        title="Remove member"
                      >
                        <UserMinus className="w-3.5 h-3.5 text-rose-500" />
                        <span className="hidden sm:inline">Remove</span>
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </FullScreenGlassShell>
    );
  }

  // Hub View
  return (
    <FullScreenGlassShell
      title="Player Clubs"
      subtitle="Team up with friends for private levels and weekly scoreboards"
      badge="Social"
      icon={<Users className="w-5 h-5 text-sky-500" />}
      onBack={onBack}
      headerRight={
        <button
          type="button"
          onClick={() => {
            sounds.playClick();
            setShowCreate((prev) => !prev);
            setHubError(null);
          }}
          className={primaryBtnClass}
        >
          {showCreate ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
          <span>{showCreate ? 'Cancel' : 'Create Club'}</span>
        </button>
      }
    >
      <div className="space-y-6 pb-10">
        {hubError && (
          <div className="px-4 py-3 rounded-2xl bg-rose-500/15 border border-rose-400/40 text-rose-800 dark:text-rose-200 text-xs font-bold flex items-center justify-between gap-2">
            <span>{hubError}</span>
            <button type="button" onClick={() => setHubError(null)} className="cursor-pointer">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
        {hubNotice && (
          <div className="px-4 py-3 rounded-2xl bg-emerald-500/15 border border-emerald-400/40 text-emerald-800 dark:text-emerald-200 text-xs font-bold flex items-center justify-between gap-2">
            <span>{hubNotice}</span>
            <button type="button" onClick={() => setHubNotice(null)} className="cursor-pointer">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Create Club Form */}
        {showCreate && (
          <form onSubmit={(e) => void handleCreateClub(e)} className={`${glassCardClass} p-5 space-y-4`}>
            <h2 className="text-base font-black text-slate-900 dark:text-white">Create a New Club</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2 space-y-1">
                <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Club Name
                </label>
                <input
                  type="text"
                  required
                  maxLength={40}
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  placeholder="Cloud Jumpers"
                  className={glassInputClass}
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Tag (2-5 chars)
                </label>
                <input
                  type="text"
                  required
                  maxLength={5}
                  value={tagInput}
                  onChange={(e) => setTagInput(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
                  placeholder="CLD"
                  className={`${glassInputClass} uppercase tracking-widest`}
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Description
              </label>
              <input
                type="text"
                maxLength={180}
                value={descInput}
                onChange={(e) => setDescInput(e.target.value)}
                placeholder="Weekend escape rooms and Daily Map speedruns"
                className={glassInputClass}
              />
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1.5">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Club Color
                </div>
                <div className="flex flex-wrap gap-2">
                  {CLUB_COLORS.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setColorInput(c.id)}
                      className={`w-7 h-7 rounded-xl transition cursor-pointer ${
                        colorInput === c.id ? 'ring-2 ring-offset-2 ring-slate-900 dark:ring-white scale-110' : 'opacity-75 hover:opacity-100'
                      }`}
                      style={{ backgroundColor: c.hex }}
                      title={c.label}
                    />
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsPublicInput(true)}
                  className={`px-3 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                    isPublicInput ? 'bg-orange-600 text-white dark:bg-orange-500 dark:text-white' : 'bg-white/60 dark:bg-white/10 text-slate-700 dark:text-slate-200'
                  }`}
                >
                  <Globe className="w-3.5 h-3.5" />
                  Public
                </button>
                <button
                  type="button"
                  onClick={() => setIsPublicInput(false)}
                  className={`px-3 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                    !isPublicInput ? 'bg-orange-600 text-white dark:bg-orange-500 dark:text-white' : 'bg-white/60 dark:bg-white/10 text-slate-700 dark:text-slate-200'
                  }`}
                >
                  <Lock className="w-3.5 h-3.5" />
                  Invite Only
                </button>
              </div>
            </div>

            <div className="flex justify-end">
              <button type="submit" disabled={creating} className={primaryBtnClass}>
                {creating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
                <span>Create Club</span>
              </button>
            </div>
          </form>
        )}

        {/* Join by Invite Code */}
        <form onSubmit={(e) => void handleJoinByCode(e)} className={`${glassCardClass} p-4 flex flex-col sm:flex-row items-stretch sm:items-center gap-3`}>
          <div className="flex items-center gap-2.5 px-1 shrink-0">
            <KeyRound className="w-4 h-4 text-sky-500" />
            <span className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-200">
              Join by Invite Code
            </span>
          </div>
          <input
            type="text"
            maxLength={10}
            value={inviteInput}
            onChange={(e) => setInviteInput(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
            placeholder="ABC123"
            className={`${glassInputClass} sm:max-w-[180px] uppercase tracking-widest font-mono`}
          />
          <button type="submit" disabled={joiningCode || inviteInput.trim().length < 4} className={primaryBtnClass}>
            {joiningCode ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null}
            <span>Join</span>
          </button>
        </form>

        {/* My Clubs */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-black uppercase tracking-wider text-slate-700 dark:text-slate-200">
              My Clubs ({myClubs.length})
            </h2>
            <button type="button" onClick={() => void loadHub()} className={secondaryBtnClass}>
              <RefreshCw className={`w-3.5 h-3.5 ${loadingHub ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>

          {loadingHub ? (
            <div className={`${glassCardClass} p-10 flex items-center justify-center gap-2 text-xs font-bold text-slate-600 dark:text-slate-300`}>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Loading clubs...</span>
            </div>
          ) : myClubs.length === 0 ? (
            <div className={`${glassCardClass} p-6 text-center text-xs font-semibold text-slate-600 dark:text-slate-300`}>
              You are not in a club yet. Create one, enter a friend&apos;s invite code, or join a public club below.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {myClubs.map((club) => {
                const color = getClubColorOption(club.color);
                return (
                  <button
                    key={club.id}
                    type="button"
                    onClick={() => openClub(club)}
                    className={`${glassCardClass} p-4 text-left hover:scale-[1.01] transition cursor-pointer flex flex-col justify-between gap-3`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className="w-11 h-11 rounded-2xl flex items-center justify-center text-white font-black text-xs tracking-wider shadow-sm shrink-0"
                        style={{ backgroundColor: color.hex }}
                      >
                        {club.tag}
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-black text-slate-900 dark:text-white truncate">
                          {club.name}
                        </div>
                        <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                          {club.memberCount} / {CLUB_MAX_MEMBERS} · {club.isPublic ? 'Public' : 'Invite Only'}
                        </div>
                      </div>
                    </div>
                    {club.description && (
                      <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2">
                        {club.description}
                      </p>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* Browse Public Clubs */}
        <section className="space-y-3">
          <h2 className="text-sm font-black uppercase tracking-wider text-slate-700 dark:text-slate-200">
            Public Clubs
          </h2>
          {!loadingHub && publicClubs.length === 0 ? (
            <div className={`${glassCardClass} p-6 text-center text-xs font-semibold text-slate-600 dark:text-slate-300`}>
              No public clubs yet. Start the first one!
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {publicClubs.map((club) => {
                const color = getClubColorOption(club.color);
                const joined = myClubIdSet.has(club.id);
                return (
                  <div key={club.id} className={`${glassCardClass} p-4 flex flex-col justify-between gap-3`}>
                    <div className="space-y-2">
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className="w-10 h-10 rounded-2xl flex items-center justify-center text-white font-black text-xs tracking-wider shadow-sm shrink-0"
                          style={{ backgroundColor: color.hex }}
                        >
                          {club.tag}
                        </div>
                        <div className="min-w-0">
                          <div className="text-sm font-black text-slate-900 dark:text-white truncate">
                            {club.name}
                          </div>
                          <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                            {club.memberCount} / {CLUB_MAX_MEMBERS} members
                          </div>
                        </div>
                      </div>
                      {club.description && (
                        <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2">
                          {club.description}
                        </p>
                      )}
                    </div>
                    <div className="flex gap-2">
                      {joined ? (
                        <button type="button" onClick={() => openClub(club)} className={`${secondaryBtnClass} w-full`}>
                          <span>Open Club</span>
                        </button>
                      ) : (
                        <>
                          <button type="button" onClick={() => openClub(club)} className={secondaryBtnClass}>
                            <span>View</span>
                          </button>
                          <button
                            type="button"
                            disabled={busyAction}
                            onClick={() => void handleJoinPublic(club)}
                            className={`${primaryBtnClass} flex-1`}
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>Join</span>
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </FullScreenGlassShell>
  );
};
