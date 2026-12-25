import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Compass,
  Map as MapIcon,
  MessageSquare,
  Play,
  Power,
  Radio,
  RefreshCw,
  Search,
  Send,
  Server,
  Shield,
  Users,
  Wifi,
} from 'lucide-react';
import { AvatarConfig, GameMap } from '../types';
import { FullScreenGlassShell } from './FullScreenGlassShell';
import { AvatarRenderer } from './AvatarRenderer';
import { MapThumbnail } from './MapThumbnail';
import { sounds } from '../services/sound';
import {
  CubioServersSnapshot,
  enterCubioServersView,
  joinCubioServer,
  leaveCubioServer,
  refreshCubioServerLocalMaps,
  rescanCubioWifi,
  sendCubioServerChat,
  setCubioWifiGroupCode,
  startCubioServersClient,
  startHostingCubioServer,
  stopHostingCubioServer,
  subscribeCubioServers,
  updateCubioServerHostSettings,
} from '../services/cubioServersService';

interface CubioServersViewProps {
  avatar: AvatarConfig;
  onPlayMap: (map: GameMap) => void;
  onBack: () => void;
}

function formatChatTime(ts: number): string {
  try {
    return new Date(ts).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

export const CubioServersView: React.FC<CubioServersViewProps> = ({
  avatar,
  onPlayMap,
  onBack,
}) => {
  const [snapshot, setSnapshot] = useState<CubioServersSnapshot | null>(null);
  const [serverNameDraft, setServerNameDraft] = useState('');
  const [motdDraft, setMotdDraft] = useState('');
  const [mapSearch, setMapSearch] = useState('');
  const [chatDraft, setChatDraft] = useState('');
  const [showGroupCodeEditor, setShowGroupCodeEditor] = useState(false);
  const [groupCodeDraft, setGroupCodeDraft] = useState('');
  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const draftInitializedRef = useRef(false);

  useEffect(() => {
    startCubioServersClient(avatar);
    const leaveView = enterCubioServersView();
    refreshCubioServerLocalMaps();
    const unsub = subscribeCubioServers((next) => {
      setSnapshot(next);
      if (!draftInitializedRef.current) {
        draftInitializedRef.current = true;
        setServerNameDraft(next.hostConfig.serverName);
        setMotdDraft(next.hostConfig.motd);
        setGroupCodeDraft(next.manualGroupCode || '');
      }
    });
    return () => {
      unsub();
      leaveView();
    };
  }, [avatar]);

  useEffect(() => {
    if (snapshot?.joinedServer?.chatMessages?.length) {
      chatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, [snapshot?.joinedServer?.chatMessages?.length]);

  const joinedServer = snapshot?.joinedServer || null;
  const wifiPeers = snapshot?.wifiPeers || [];
  const servers = snapshot?.servers || [];
  const isHosting = Boolean(snapshot?.isHosting);
  const autoStart = Boolean(snapshot?.hostConfig.autoStart);
  const otherActiveServer = useMemo(
    () => servers.find((s) => s.hostPeerId !== snapshot?.myPeerId) || null,
    [servers, snapshot?.myPeerId]
  );
  const wifiStatusText = useMemo(() => {
    if (!snapshot || snapshot.transport === 'connecting') return 'Finding Wi-Fi...';
    if (snapshot.transport === 'offline' || !snapshot.connected) return 'Wi-Fi Offline';
    return snapshot.networkLabel || 'Wi-Fi Connected';
  }, [snapshot]);

  const filteredWifiMaps = useMemo(() => {
    const list = joinedServer?.wifiMaps || [];
    const q = mapSearch.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (entry) =>
        (entry.map.title || '').toLowerCase().includes(q) ||
        (entry.map.theme || '').toLowerCase().includes(q) ||
        (entry.ownerName || '').toLowerCase().includes(q) ||
        (entry.map.authorName || '').toLowerCase().includes(q)
    );
  }, [joinedServer?.wifiMaps, mapSearch]);

  const mapById = useMemo(() => {
    const map = new Map<string, GameMap>();
    for (const entry of joinedServer?.wifiMaps || []) {
      if (entry.map?.id && !map.has(entry.map.id)) {
        map.set(entry.map.id, entry.map);
      }
    }
    return map;
  }, [joinedServer?.wifiMaps]);

  const handleToggleHosting = () => {
    sounds.playClick();
    if (isHosting) {
      stopHostingCubioServer();
    } else if (otherActiveServer) {
      joinCubioServer(otherActiveServer.serverId);
    } else {
      startHostingCubioServer(
        serverNameDraft.trim() || `${avatar.name || 'Player'}'s Cubio Server`,
        motdDraft.trim() || 'Wi-Fi maps, active players & live server chat'
      );
    }
  };

  const handleToggleAutoStart = () => {
    sounds.playClick();
    const nextAuto = !autoStart;
    updateCubioServerHostSettings({ autoStart: nextAuto });
    if (nextAuto && !isHosting && !otherActiveServer) {
      startHostingCubioServer(serverNameDraft, motdDraft);
    }
  };

  const handleApplyHostText = () => {
    sounds.playClick();
    updateCubioServerHostSettings({
      serverName: serverNameDraft,
      motd: motdDraft,
    });
  };

  const handleApplyGroupCode = (e?: React.FormEvent) => {
    e?.preventDefault();
    sounds.playClick();
    setCubioWifiGroupCode(groupCodeDraft);
  };

  const handleSendChat = (e?: React.FormEvent) => {
    e?.preventDefault();
    const text = chatDraft.trim();
    if (!text) return;
    if (sendCubioServerChat(text)) {
      sounds.playClick();
      setChatDraft('');
    }
  };

  return (
    <FullScreenGlassShell
      title="Cubio Servers"
      subtitle="One server per Wi-Fi — host from this tab or join the active Wi-Fi server"
      badge="Wi-Fi"
      icon={<Server className="w-5 h-5 text-amber-600 dark:text-amber-300" />}
      onBack={onBack}
      backLabel="Back to Home"
      maxWidthClass="max-w-6xl"
      headerRight={
        <div className="flex items-center gap-2">
          <div className="px-3 py-1.5 rounded-2xl backdrop-blur-xl bg-white/45 dark:bg-white/10 border border-white/60 dark:border-white/20 text-xs font-bold flex items-center gap-1.5 text-slate-800 dark:text-slate-100">
            <Wifi
              className={`w-3.5 h-3.5 ${
                snapshot?.connected && snapshot?.transport !== 'offline'
                  ? 'text-emerald-600 dark:text-emerald-300'
                  : snapshot?.transport === 'offline'
                  ? 'text-rose-500 dark:text-rose-300'
                  : 'text-amber-600 dark:text-amber-300'
              }`}
            />
            <span>{wifiStatusText}</span>
          </div>
          <button
            type="button"
            onClick={() => {
              sounds.playClick();
              rescanCubioWifi();
            }}
            className="p-2 rounded-2xl backdrop-blur-xl bg-white/45 hover:bg-white/70 dark:bg-white/10 dark:hover:bg-white/20 border border-white/60 dark:border-white/20 text-slate-800 dark:text-white transition cursor-pointer"
            title="Re-scan Wi-Fi and sync maps"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      }
    >
      <div className="space-y-5">
        {(snapshot?.error || snapshot?.notice) && (
          <div
            className={`p-3.5 rounded-2xl backdrop-blur-2xl border text-xs font-bold flex items-center gap-2.5 shadow-sm ${
              snapshot?.error
                ? 'bg-rose-500/20 border-rose-400/50 text-rose-950 dark:text-rose-100'
                : 'bg-amber-500/20 border-amber-400/50 text-amber-950 dark:text-amber-100'
            }`}
          >
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{snapshot?.error || snapshot?.notice}</span>
          </div>
        )}

        {/* Tab Host Control Glass Card */}
        <section className="p-4 sm:p-5 rounded-3xl backdrop-blur-2xl bg-white/35 dark:bg-white/[0.08] border border-white/65 dark:border-white/20 shadow-xl space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="p-2.5 rounded-2xl backdrop-blur-xl bg-amber-500/20 border border-amber-400/45 text-amber-700 dark:text-amber-300 shrink-0">
                <Radio className="w-5 h-5" />
              </div>
              <div className="space-y-0.5">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-base font-black text-slate-900 dark:text-white">
                    Host a Wi-Fi Server from This Tab
                  </h2>
                  <span
                    className={`px-2.5 py-0.5 rounded-xl backdrop-blur-md text-[10px] font-black uppercase tracking-wider border ${
                      isHosting
                        ? 'bg-emerald-500/25 border-emerald-400/55 text-emerald-900 dark:text-emerald-200'
                        : otherActiveServer
                        ? 'bg-amber-500/25 border-amber-400/55 text-amber-900 dark:text-amber-200'
                        : 'bg-white/40 dark:bg-white/10 border-white/60 dark:border-white/20 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {isHosting ? 'Online' : otherActiveServer ? 'Server Exists' : 'Offline'}
                  </span>
                </div>
                <p className="text-xs text-slate-700 dark:text-slate-300">
                  {otherActiveServer && !isHosting
                    ? `Only one Cubio Server can run on this Wi-Fi. "${otherActiveServer.serverName}" by ${otherActiveServer.hostName} is already online — join it instead.`
                    : 'Your computer hosts this server while the tab is open. Closing the tab or turning off your computer turns the server off.'}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={handleToggleAutoStart}
                className={`px-3.5 py-2.5 rounded-2xl backdrop-blur-xl border text-xs font-bold flex items-center gap-2 transition cursor-pointer ${
                  autoStart
                    ? 'bg-amber-500/30 border-amber-400/60 text-slate-950 dark:text-white shadow-sm'
                    : 'bg-white/40 hover:bg-white/60 dark:bg-white/10 dark:hover:bg-white/20 border-white/65 dark:border-white/20 text-slate-800 dark:text-slate-200'
                }`}
                title="Starts automatically only if no server is already running on your Wi-Fi"
              >
                <Power className="w-3.5 h-3.5" />
                <span>Auto-Start on Tab Open: {autoStart ? 'On' : 'Off'}</span>
              </button>

              {isHosting ? (
                <button
                  type="button"
                  onClick={handleToggleHosting}
                  className="px-4 py-2.5 rounded-2xl backdrop-blur-xl border text-xs font-black flex items-center gap-2 shadow-md transition cursor-pointer bg-rose-500/30 hover:bg-rose-500/45 border-rose-400/60 text-rose-950 dark:text-rose-100"
                >
                  <Server className="w-3.5 h-3.5" />
                  <span>Disable Server</span>
                </button>
              ) : otherActiveServer ? (
                <button
                  type="button"
                  onClick={() => {
                    sounds.playClick();
                    joinCubioServer(otherActiveServer.serverId);
                  }}
                  className="px-4 py-2.5 rounded-2xl backdrop-blur-xl border text-xs font-black flex items-center gap-2 shadow-md transition cursor-pointer bg-amber-500/35 hover:bg-amber-500/55 border-amber-400/65 text-slate-950 dark:text-white"
                >
                  <Server className="w-3.5 h-3.5" />
                  <span>
                    {joinedServer?.serverId === otherActiveServer.serverId
                      ? 'Joined Active Server'
                      : `Join ${otherActiveServer.serverName}`}
                  </span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleToggleHosting}
                  className="px-4 py-2.5 rounded-2xl backdrop-blur-xl border text-xs font-black flex items-center gap-2 shadow-md transition cursor-pointer bg-emerald-500/35 hover:bg-emerald-500/50 border-emerald-400/65 text-emerald-950 dark:text-white"
                >
                  <Server className="w-3.5 h-3.5" />
                  <span>Enable Server</span>
                </button>
              )}
            </div>
          </div>

          {(!otherActiveServer || isHosting) && (
          <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5">
            <div className="md:col-span-4">
              <label className="block text-[10px] font-black uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1">
                Server Name
              </label>
              <input
                type="text"
                value={serverNameDraft}
                maxLength={48}
                onChange={(e) => setServerNameDraft(e.target.value)}
                onBlur={handleApplyHostText}
                placeholder="My Wi-Fi Cubio Server"
                className="w-full px-3.5 py-2 rounded-2xl backdrop-blur-xl bg-white/45 dark:bg-white/[0.08] border border-white/70 dark:border-white/20 text-xs font-bold text-slate-900 dark:text-white placeholder:text-slate-500 dark:placeholder:text-slate-400 focus:outline-none focus:border-amber-400"
              />
            </div>
            <div className="md:col-span-6">
              <label className="block text-[10px] font-black uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1">
                Server Message (MOTD)
              </label>
              <input
                type="text"
                value={motdDraft}
                maxLength={100}
                onChange={(e) => setMotdDraft(e.target.value)}
                onBlur={handleApplyHostText}
                placeholder="Wi-Fi maps, active players & live server chat"
                className="w-full px-3.5 py-2 rounded-2xl backdrop-blur-xl bg-white/45 dark:bg-white/[0.08] border border-white/70 dark:border-white/20 text-xs font-semibold text-slate-900 dark:text-white placeholder:text-slate-500 dark:placeholder:text-slate-400 focus:outline-none focus:border-amber-400"
              />
            </div>
            <div className="md:col-span-2 flex items-end">
              <button
                type="button"
                onClick={handleApplyHostText}
                className="w-full py-2 px-3 rounded-2xl backdrop-blur-xl bg-white/45 hover:bg-white/70 dark:bg-white/10 dark:hover:bg-white/20 border border-white/70 dark:border-white/20 text-xs font-bold text-slate-900 dark:text-white transition cursor-pointer"
              >
                Save Info
              </button>
            </div>
          </div>
          )}
        </section>

        {/* Active Joined Server Hub OR Wi-Fi Discovery Directory */}
        {joinedServer ? (
          <div className="space-y-5">
            {/* Active Server Banner */}
            <section className="p-4 sm:p-5 rounded-3xl backdrop-blur-2xl bg-white/40 dark:bg-white/[0.09] border border-white/70 dark:border-white/20 shadow-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="p-2 rounded-2xl backdrop-blur-xl bg-white/45 dark:bg-white/10 border border-white/70 dark:border-white/20 shrink-0">
                  <AvatarRenderer avatar={joinedServer.hostAvatar} size={38} />
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-lg font-black text-slate-900 dark:text-white truncate">
                      {joinedServer.serverName}
                    </h2>
                    <span className="px-2 py-0.5 rounded-xl backdrop-blur-md bg-emerald-500/20 border border-emerald-400/50 text-[10px] font-black text-emerald-900 dark:text-emerald-200">
                      Connected · {joinedServer.members.length} online
                    </span>
                  </div>
                  <p className="text-xs text-slate-700 dark:text-slate-300 truncate">
                    Host: {joinedServer.hostName} — {joinedServer.motd}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {joinedServer.hostPeerId === snapshot?.myPeerId ? (
                  <button
                    type="button"
                    onClick={handleToggleHosting}
                    className="px-3.5 py-2 rounded-2xl backdrop-blur-xl bg-rose-500/25 hover:bg-rose-500/40 border border-rose-400/55 text-xs font-black text-rose-950 dark:text-rose-100 transition cursor-pointer"
                  >
                    Shut Down Server
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      sounds.playClick();
                      leaveCubioServer();
                    }}
                    className="px-3.5 py-2 rounded-2xl backdrop-blur-xl bg-white/45 hover:bg-white/70 dark:bg-white/10 dark:hover:bg-white/20 border border-white/70 dark:border-white/20 text-xs font-bold text-slate-900 dark:text-white transition cursor-pointer"
                  >
                    All Servers ({servers.length})
                  </button>
                )}
              </div>
            </section>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* Left Column: Active Players & Live Server Chat */}
              <div className="lg:col-span-5 space-y-5">
                {/* Active Users & What They Are Playing */}
                <section className="p-4 sm:p-5 rounded-3xl backdrop-blur-2xl bg-white/35 dark:bg-white/[0.08] border border-white/65 dark:border-white/20 shadow-xl space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Users className="w-4 h-4 text-amber-600 dark:text-amber-300" />
                      <h3 className="text-sm font-black text-slate-900 dark:text-white">
                        Active Users ({joinedServer.members.length})
                      </h3>
                    </div>
                    <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
                      Live Playing Status
                    </span>
                  </div>

                  <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                    {joinedServer.members.map((member) => {
                      const playable = member.activeMapId
                        ? mapById.get(member.activeMapId) || null
                        : null;
                      return (
                        <div
                          key={member.peerId}
                          className="p-2.5 rounded-2xl backdrop-blur-xl bg-white/40 dark:bg-white/[0.07] border border-white/65 dark:border-white/15 flex items-center justify-between gap-2.5"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <AvatarRenderer avatar={member.avatar} size={30} />
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className="text-xs font-black text-slate-900 dark:text-white truncate">
                                  {member.name}
                                </span>
                                {member.peerId === joinedServer.hostPeerId && (
                                  <span className="px-1.5 py-0.5 rounded-lg bg-amber-500/25 border border-amber-400/50 text-[9px] font-black uppercase text-amber-900 dark:text-amber-200 inline-flex items-center gap-0.5">
                                    <Shield className="w-2.5 h-2.5" />
                                    Host
                                  </span>
                                )}
                                {member.peerId === snapshot?.myPeerId && (
                                  <span className="px-1.5 py-0.5 rounded-lg bg-white/45 dark:bg-white/15 text-[9px] font-black text-slate-700 dark:text-slate-200">
                                    You
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] font-medium text-slate-700 dark:text-slate-300 truncate flex items-center gap-1">
                                <Compass className="w-3 h-3 shrink-0 text-amber-600 dark:text-amber-300" />
                                <span className="truncate">{member.activityLabel}</span>
                              </div>
                            </div>
                          </div>

                          {playable && (
                            <button
                              type="button"
                              onClick={() => {
                                sounds.playClick();
                                onPlayMap(playable);
                              }}
                              className="px-2.5 py-1.5 rounded-xl backdrop-blur-xl bg-amber-500/30 hover:bg-amber-500/45 border border-amber-400/60 text-[11px] font-black text-slate-950 dark:text-white flex items-center gap-1 shrink-0 transition cursor-pointer"
                            >
                              <Play className="w-3 h-3" />
                              <span>Play</span>
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </section>

                {/* Live Server Chat */}
                <section className="p-4 sm:p-5 rounded-3xl backdrop-blur-2xl bg-white/35 dark:bg-white/[0.08] border border-white/65 dark:border-white/20 shadow-xl flex flex-col gap-3 h-[360px]">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <MessageSquare className="w-4 h-4 text-amber-600 dark:text-amber-300" />
                      <h3 className="text-sm font-black text-slate-900 dark:text-white">
                        Server Chat
                      </h3>
                    </div>
                    <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
                      {joinedServer.chatMessages.length} messages
                    </span>
                  </div>

                  <div className="flex-1 overflow-y-auto space-y-2 pr-1">
                    {joinedServer.chatMessages.length === 0 ? (
                      <div className="h-full flex items-center justify-center text-center text-xs text-slate-600 dark:text-slate-300 px-4">
                        No chat messages yet. Say hello to everyone on this Wi-Fi server.
                      </div>
                    ) : (
                      joinedServer.chatMessages.map((msg) => (
                        <div
                          key={msg.id}
                          className="p-2.5 rounded-2xl backdrop-blur-xl bg-white/40 dark:bg-white/[0.07] border border-white/60 dark:border-white/15 flex items-start gap-2.5"
                        >
                          <div className="shrink-0 mt-0.5">
                            <AvatarRenderer avatar={msg.senderAvatar} size={24} />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-baseline justify-between gap-2">
                              <span className="text-xs font-black text-slate-900 dark:text-white truncate">
                                {msg.senderName}
                              </span>
                              <span className="text-[10px] text-slate-600 dark:text-slate-400 shrink-0">
                                {formatChatTime(msg.createdAt)}
                              </span>
                            </div>
                            <p className="text-xs text-slate-800 dark:text-slate-200 break-words leading-relaxed">
                              {msg.text}
                            </p>
                          </div>
                        </div>
                      ))
                    )}
                    <div ref={chatEndRef} />
                  </div>

                  <form onSubmit={handleSendChat} className="flex items-center gap-2 pt-1">
                    <input
                      type="text"
                      value={chatDraft}
                      maxLength={320}
                      onChange={(e) => setChatDraft(e.target.value)}
                      placeholder="Message everyone in this server..."
                      className="flex-1 min-w-0 px-3.5 py-2.5 rounded-2xl backdrop-blur-xl bg-white/50 dark:bg-white/[0.09] border border-white/70 dark:border-white/20 text-xs font-medium text-slate-900 dark:text-white placeholder:text-slate-500 dark:placeholder:text-slate-400 focus:outline-none focus:border-amber-400"
                    />
                    <button
                      type="submit"
                      disabled={!chatDraft.trim()}
                      className="px-3.5 py-2.5 rounded-2xl backdrop-blur-xl bg-amber-500/35 hover:bg-amber-500/50 disabled:opacity-45 border border-amber-400/60 text-xs font-black text-slate-950 dark:text-white inline-flex items-center gap-1.5 transition cursor-pointer shrink-0"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>Send</span>
                    </button>
                  </form>
                </section>
              </div>

              {/* Right Column: Maps Made by People on Your Wi-Fi */}
              <section className="lg:col-span-7 p-4 sm:p-5 rounded-3xl backdrop-blur-2xl bg-white/35 dark:bg-white/[0.08] border border-white/65 dark:border-white/20 shadow-xl flex flex-col gap-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <MapIcon className="w-4 h-4 text-amber-600 dark:text-amber-300" />
                    <h3 className="text-sm font-black text-slate-900 dark:text-white">
                      Maps on Your Wi-Fi ({joinedServer.wifiMaps.length})
                    </h3>
                  </div>

                  <div className="relative w-full sm:w-64">
                    <Search className="w-3.5 h-3.5 text-slate-500 dark:text-slate-300 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={mapSearch}
                      onChange={(e) => setMapSearch(e.target.value)}
                      placeholder="Search Wi-Fi maps or creators..."
                      className="w-full pl-8 pr-3 py-2 rounded-2xl backdrop-blur-xl bg-white/45 dark:bg-white/[0.08] border border-white/70 dark:border-white/20 text-xs font-semibold text-slate-900 dark:text-white placeholder:text-slate-500 dark:placeholder:text-slate-400 focus:outline-none focus:border-amber-400"
                    />
                  </div>
                </div>

                {filteredWifiMaps.length === 0 ? (
                  <div className="flex-1 min-h-[260px] rounded-2xl backdrop-blur-xl bg-white/30 dark:bg-white/[0.04] border border-white/55 dark:border-white/15 flex flex-col items-center justify-center text-center p-6 gap-2">
                    <MapIcon className="w-8 h-8 text-amber-600/70 dark:text-amber-300/70" />
                    <p className="text-xs font-bold text-slate-800 dark:text-slate-200">
                      {joinedServer.wifiMaps.length === 0
                        ? 'No maps shared on this Wi-Fi yet.'
                        : 'No maps matched your search.'}
                    </p>
                    <p className="text-[11px] text-slate-600 dark:text-slate-400 max-w-sm">
                      Any saved maps made by connected players on your Wi-Fi show up here automatically.
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[580px] overflow-y-auto pr-1">
                    {filteredWifiMaps.map((entry) => (
                      <div
                        key={`${entry.ownerPeerId}-${entry.map.id}`}
                        className="p-3 rounded-2xl backdrop-blur-xl bg-white/40 dark:bg-white/[0.07] border border-white/65 dark:border-white/15 shadow-sm flex flex-col gap-2.5"
                      >
                        <MapThumbnail
                          map={entry.map}
                          className="w-full h-28 rounded-xl overflow-hidden"
                        />
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="text-xs font-black text-slate-900 dark:text-white truncate">
                              {entry.map.title || 'Untitled Map'}
                            </div>
                            <div className="text-[11px] text-slate-600 dark:text-slate-300 truncate">
                              By {entry.map.authorName || entry.ownerName} · {entry.map.theme}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              sounds.playClick();
                              onPlayMap(entry.map);
                            }}
                            className="px-3 py-1.5 rounded-xl backdrop-blur-xl bg-amber-500/35 hover:bg-amber-500/55 border border-amber-400/65 text-[11px] font-black text-slate-950 dark:text-white inline-flex items-center gap-1 shrink-0 transition cursor-pointer"
                          >
                            <Play className="w-3 h-3" />
                            <span>Play</span>
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Available Servers on Your Wi-Fi */}
            <section className="lg:col-span-7 p-5 rounded-3xl backdrop-blur-2xl bg-white/35 dark:bg-white/[0.08] border border-white/65 dark:border-white/20 shadow-xl space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Server className="w-4 h-4 text-amber-600 dark:text-amber-300" />
                  <h3 className="text-sm font-black text-slate-900 dark:text-white">
                    Servers on Your Wi-Fi ({servers.length})
                  </h3>
                </div>
                <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
                  Local Network
                </span>
              </div>

              {servers.length === 0 ? (
                <div className="p-6 rounded-2xl backdrop-blur-xl bg-white/30 dark:bg-white/[0.05] border border-white/55 dark:border-white/15 text-center space-y-3">
                  <Server className="w-8 h-8 text-amber-600/80 dark:text-amber-300/80 mx-auto" />
                  <div className="space-y-1">
                    <p className="text-xs font-black text-slate-900 dark:text-white">
                      No Cubio Servers are online on this Wi-Fi yet
                    </p>
                    <p className="text-[11px] text-slate-600 dark:text-slate-300">
                      Click Enable Server above to host one from this tab, or wait for someone on your Wi-Fi to turn theirs on.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={handleToggleHosting}
                      className="px-4 py-2 rounded-2xl backdrop-blur-xl bg-emerald-500/35 hover:bg-emerald-500/50 border border-emerald-400/65 text-xs font-black text-emerald-950 dark:text-white inline-flex items-center gap-1.5 transition cursor-pointer"
                    >
                      <Power className="w-3.5 h-3.5" />
                      <span>Enable Server Now</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        sounds.playClick();
                        rescanCubioWifi();
                      }}
                      className="px-4 py-2 rounded-2xl backdrop-blur-xl bg-white/45 hover:bg-white/70 dark:bg-white/10 dark:hover:bg-white/20 border border-white/65 dark:border-white/20 text-xs font-bold text-slate-900 dark:text-white inline-flex items-center gap-1.5 transition cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>Re-scan Wi-Fi</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {servers.map((srv) => (
                    <div
                      key={srv.serverId}
                      className="p-3.5 rounded-2xl backdrop-blur-xl bg-white/40 dark:bg-white/[0.07] border border-white/65 dark:border-white/15 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <AvatarRenderer avatar={srv.hostAvatar} size={34} />
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-black text-slate-900 dark:text-white truncate">
                              {srv.serverName}
                            </span>
                            <span className="px-2 py-0.5 rounded-lg bg-emerald-500/20 border border-emerald-400/50 text-[10px] font-black text-emerald-900 dark:text-emerald-200">
                              {srv.memberCount} online
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-700 dark:text-slate-300 truncate">
                            Host: {srv.hostName} — {srv.motd}
                          </p>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          sounds.playClick();
                          joinCubioServer(srv.serverId);
                        }}
                        className="px-3.5 py-2 rounded-2xl backdrop-blur-xl bg-amber-500/35 hover:bg-amber-500/55 border border-amber-400/65 text-xs font-black text-slate-950 dark:text-white shrink-0 transition cursor-pointer"
                      >
                        Join Server
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Active Users Detected on Wi-Fi */}
            <section className="lg:col-span-5 p-5 rounded-3xl backdrop-blur-2xl bg-white/35 dark:bg-white/[0.08] border border-white/65 dark:border-white/20 shadow-xl space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Users className="w-4 h-4 text-amber-600 dark:text-amber-300" />
                  <h3 className="text-sm font-black text-slate-900 dark:text-white">
                    Active Users on Wi-Fi ({wifiPeers.length})
                  </h3>
                </div>
                <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
                  Live Activity
                </span>
              </div>

              {wifiPeers.length === 0 ? (
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  Scanning your Wi-Fi for active Cubio tabs...
                </p>
              ) : (
                <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
                  {wifiPeers.map((peer) => (
                    <div
                      key={peer.peerId}
                      className="p-2.5 rounded-2xl backdrop-blur-xl bg-white/40 dark:bg-white/[0.07] border border-white/65 dark:border-white/15 flex items-center justify-between gap-2.5"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <AvatarRenderer avatar={peer.avatar} size={30} />
                        <div className="min-w-0">
                          <div className="text-xs font-black text-slate-900 dark:text-white truncate">
                            {peer.name}
                            {peer.peerId === snapshot?.myPeerId ? ' (You)' : ''}
                          </div>
                          <div className="text-[11px] text-slate-700 dark:text-slate-300 truncate">
                            {peer.activityLabel}
                          </div>
                        </div>
                      </div>
                      <span className="px-2 py-0.5 rounded-lg backdrop-blur-md bg-white/45 dark:bg-white/10 border border-white/60 dark:border-white/15 text-[10px] font-bold text-slate-700 dark:text-slate-200 shrink-0">
                        {peer.mapsCount} maps
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}

        {/* Compact Wi-Fi Match Diagnostic & Optional Group Code */}
        <div className="flex flex-col items-center gap-2 pt-1">
          <div className="flex flex-wrap items-center justify-center gap-3 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
            <span>Network: {wifiStatusText}</span>
            <button
              type="button"
              onClick={() => {
                sounds.playClick();
                setShowGroupCodeEditor((prev) => !prev);
              }}
              className="underline hover:text-amber-600 dark:hover:text-amber-300 cursor-pointer"
            >
              {showGroupCodeEditor ? 'Hide manual Wi-Fi code' : "Can't see your Wi-Fi?"}
            </button>
          </div>

          {showGroupCodeEditor && (
            <form
              onSubmit={handleApplyGroupCode}
              className="w-full max-w-md p-3.5 rounded-2xl backdrop-blur-xl bg-white/40 dark:bg-white/[0.08] border border-white/65 dark:border-white/20 flex flex-col gap-2"
            >
              <p className="text-[11px] text-slate-700 dark:text-slate-300">
                Using a VPN, hotspot, or cellular? Enter the same code on both devices to share one Wi-Fi server.
              </p>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={groupCodeDraft}
                  maxLength={20}
                  onChange={(e) => setGroupCodeDraft(e.target.value.toUpperCase())}
                  placeholder="e.g. HOME-1"
                  className="flex-1 min-w-0 px-3 py-1.5 rounded-xl backdrop-blur-xl bg-white/55 dark:bg-white/10 border border-white/70 dark:border-white/20 text-xs font-bold text-slate-900 dark:text-white focus:outline-none focus:border-amber-400"
                />
                <button
                  type="submit"
                  className="px-3 py-1.5 rounded-xl backdrop-blur-xl bg-amber-500/35 hover:bg-amber-500/50 border border-amber-400/60 text-xs font-black text-slate-950 dark:text-white cursor-pointer"
                >
                  Apply
                </button>
                {snapshot?.manualGroupCode && (
                  <button
                    type="button"
                    onClick={() => {
                      sounds.playClick();
                      setGroupCodeDraft('');
                      setCubioWifiGroupCode('');
                    }}
                    className="px-2.5 py-1.5 rounded-xl backdrop-blur-xl bg-white/45 hover:bg-white/70 dark:bg-white/10 border border-white/65 dark:border-white/20 text-xs font-bold text-slate-800 dark:text-white cursor-pointer"
                  >
                    Auto
                  </button>
                )}
              </div>
            </form>
          )}
        </div>
      </div>
    </FullScreenGlassShell>
  );
};
