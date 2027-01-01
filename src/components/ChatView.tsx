import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AvatarConfig,
  ChatMessage,
  ChatRoom,
  GameMap,
} from '../types';
import { FullScreenGlassShell } from './FullScreenGlassShell';
import {
  acceptChatRoom,
  addMemberToChatRoom,
  blockChatFromRoom,
  BlockedChatUser,
  createChatRoom,
  deleteChatMessage,
  deleteChatRoom,
  denyChatRoom,
  fetchDiscoverablePlayers,
  getChatRoomStatusForUser,
  getRoomOtherMemberName,
  isBroadcastChatRoom,
  isRoomBlockedByAnyOtherMember,
  parseAvatarJsonSafe,
  removeMemberFromChatRoom,
  sendChatMessage,
  subscribeBlockedChatUsers,
  subscribeChatMessages,
  subscribeChatRooms,
  unblockChatUser,
} from '../services/chatService';
import { AvatarRenderer } from './AvatarRenderer';
import { BtTag } from './OfficialTag';
import { isBtUser, isCurrentUserCubio } from '../services/cubioService';
import { MapPreviewCard, ReactionBar, ShareMapModal, extractMapIds } from './ChatExtras';
import {
  PartyData,
  PartyScope,
  createWifiParty,
  joinWifiParty,
} from '../services/partyService';
import { DEFAULT_MAPS } from '../services/defaultMaps';
import { fetchAllExploreMaps, getMyCreatorId } from '../services/mapStorage';
import { sounds } from '../services/sound';
import { markAchievementFlag } from '../services/achievementsService';
import {
  togglePinnedHomescreen,
  usePinnedHomescreen,
} from '../services/pinService';
import {
  Bell,
  BellOff,
  Check,
  Clock,
  Gamepad2,
  Loader2,
  Lock,
  MapPin,
  Megaphone,
  MessageSquare,
  Pin,
  Plus,
  Search,
  Send,
  ShieldAlert,
  ShieldBan,
  Trash2,
  UserPlus,
  Users,
  Wifi,
  Globe,
  X,
} from 'lucide-react';
import {
  getBrowserNotificationPermission,
  isChatNotificationsEnabled,
  markChatRoomRead,
  requestChatNotificationsPermission,
  setActiveOpenChatRoomId,
  setChatNotificationsEnabled,
  subscribeChatNotificationPrefs,
  subscribeChatUnreadState,
} from '../services/chatNotificationService';

interface ChatViewProps {
  avatar: AvatarConfig;
  activeParty: PartyData | null;
  initialRoomId?: string | null;
  onEnterParty: (party: PartyData) => void;
  onBack: () => void;
}

export const ChatView: React.FC<ChatViewProps> = ({
  avatar,
  activeParty,
  initialRoomId,
  onEnterParty,
  onBack,
}) => {
  const myId = getMyCreatorId();
  const myName = (avatar.name || 'Player').trim() || 'Player';
  const pinnedHome = usePinnedHomescreen();
  const isPinned = pinnedHome === 'chat';

  const [rooms, setRooms] = useState<ChatRoom[]>([]);
  const [selectedRoomId, setSelectedRoomId] = useState<string>(initialRoomId || '');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [roomSearch, setRoomSearch] = useState('');
  const [draftMessage, setDraftMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [showShareMap, setShowShareMap] = useState(false);

  // Notification pop-up & unread state
  const [notifEnabled, setNotifEnabled] = useState<boolean>(() => isChatNotificationsEnabled());
  const [browserPerm, setBrowserPerm] = useState<NotificationPermission | 'unsupported'>(() =>
    getBrowserNotificationPermission()
  );
  const [notifBannerDismissed, setNotifBannerDismissed] = useState(false);
  const [requestingNotif, setRequestingNotif] = useState(false);
  const [unreadByRoom, setUnreadByRoom] = useState<Record<string, number>>({});

  // Create chat / group modal
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [isGroupMode, setIsGroupMode] = useState(true);
  const [newRoomName, setNewRoomName] = useState('');
  const [memberInput, setMemberInput] = useState('');
  const [selectedMembers, setSelectedMembers] = useState<string[]>([]);
  const [discoverableUsers, setDiscoverableUsers] = useState<
    Array<{ id: string; name: string; avatar?: AvatarConfig | null }>
  >([]);
  const [creatingRoom, setCreatingRoom] = useState(false);

  // Add member inline
  const [showAddMember, setShowAddMember] = useState(false);
  const [addMemberName, setAddMemberName] = useState('');

  const [confirmDeleteRoomId, setConfirmDeleteRoomId] = useState<string | null>(null);
  const [confirmBlockRoomId, setConfirmBlockRoomId] = useState<string | null>(null);
  const [blockedUsers, setBlockedUsers] = useState<BlockedChatUser[]>([]);
  const [showBlockedModal, setShowBlockedModal] = useState(false);
  const [requestBusy, setRequestBusy] = useState(false);

  // Quick party modal / state
  const [showQuickPartyModal, setShowQuickPartyModal] = useState(false);
  const [quickPartyScope, setQuickPartyScope] = useState<PartyScope>('online');
  const [quickPartyMaps, setQuickPartyMaps] = useState<GameMap[]>(DEFAULT_MAPS);
  const [quickPartyMapId, setQuickPartyMapId] = useState<string>(DEFAULT_MAPS[0].id);
  const [launchingQuickParty, setLaunchingQuickParty] = useState(false);
  const [joiningPartyCode, setJoiningPartyCode] = useState<string | null>(null);
  const [partyError, setPartyError] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (initialRoomId) {
      setSelectedRoomId(initialRoomId);
    }
  }, [initialRoomId]);

  useEffect(() => {
    const unsubPrefs = subscribeChatNotificationPrefs((enabled) => {
      setNotifEnabled(enabled);
      setBrowserPerm(getBrowserNotificationPermission());
    });
    const unsubUnread = subscribeChatUnreadState((state) => {
      setUnreadByRoom(state.byRoom);
    });
    return () => {
      unsubPrefs();
      unsubUnread();
    };
  }, []);

  useEffect(() => {
    setActiveOpenChatRoomId(selectedRoomId || null);
    return () => {
      setActiveOpenChatRoomId(null);
    };
  }, [selectedRoomId]);

  useEffect(() => {
    return subscribeChatRooms(myId, myName, (nextRooms) => {
      setRooms(nextRooms);
      setSelectedRoomId((prev) => {
        if (prev && nextRooms.some((r) => r.id === prev)) return prev;
        return nextRooms[0]?.id || '';
      });
    });
  }, [myId, myName]);

  useEffect(() => {
    return subscribeBlockedChatUsers(setBlockedUsers);
  }, []);

  useEffect(() => {
    if (!selectedRoomId) {
      setMessages([]);
      return;
    }
    return subscribeChatMessages(selectedRoomId, (nextMsgs) => {
      setMessages(nextMsgs);
      const newest = nextMsgs[nextMsgs.length - 1];
      markChatRoomRead(selectedRoomId, newest?.createdAt);
    });
  }, [selectedRoomId]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, selectedRoomId]);

  useEffect(() => {
    fetchDiscoverablePlayers().then(setDiscoverableUsers).catch(() => {});
    fetchAllExploreMaps(false)
      .then((all) => {
        if (all.length > 0) setQuickPartyMaps(all.slice(0, 30));
      })
      .catch(() => {});
  }, []);

  const selectedRoom = useMemo(
    () => rooms.find((r) => r.id === selectedRoomId) || null,
    [rooms, selectedRoomId]
  );

  const userAvatarLookup = useMemo(() => {
    const map = new Map<string, AvatarConfig>();
    map.set(`name:${myName.toLowerCase()}`, avatar);
    if (myId) map.set(`id:${myId}`, avatar);
    for (const u of discoverableUsers) {
      if (u.avatar) {
        if (u.name) map.set(`name:${u.name.trim().toLowerCase()}`, u.avatar);
        if (u.id) map.set(`id:${u.id}`, u.avatar);
      }
    }
    return map;
  }, [avatar, discoverableUsers, myId, myName]);

  const resolveUserAvatar = (
    name: string,
    avatarJson?: string,
    userId?: string
  ): AvatarConfig => {
    const parsed = parseAvatarJsonSafe(avatarJson, name);
    if (parsed) return parsed;
    if (userId && userAvatarLookup.has(`id:${userId}`)) {
      return userAvatarLookup.get(`id:${userId}`)!;
    }
    const clean = (name || 'Player').trim();
    const byName = userAvatarLookup.get(`name:${clean.toLowerCase()}`);
    if (byName) return byName;
    const fallbackColors = ['#38bdf8', '#a855f7', '#34d399', '#f59e0b', '#f472b6', '#818cf8'];
    let hash = 0;
    for (let i = 0; i < clean.length; i++) {
      hash = (hash * 31 + clean.charCodeAt(i)) | 0;
    }
    return {
      name: clean,
      color: fallbackColors[Math.abs(hash) % fallbackColors.length],
      eyeStyle: 'normal',
      hat: 'none',
      trail: 'none',
    };
  };

  const filteredRooms = useMemo(() => {
    const q = roomSearch.trim().toLowerCase();
    if (!q) return rooms;
    return rooms.filter(
      (r) =>
        r.name.toLowerCase().includes(q) ||
        r.memberNames.some((m) => m.toLowerCase().includes(q))
    );
  }, [rooms, roomSearch]);

  const handleAddMemberToDraft = (rawName: string) => {
    const clean = rawName.trim().slice(0, 32);
    if (!clean) return;
    if (clean.toLowerCase() === myName.toLowerCase()) return;
    if (!selectedMembers.some((m) => m.toLowerCase() === clean.toLowerCase())) {
      setSelectedMembers((prev) => [...prev, clean]);
    }
    setMemberInput('');
  };

  const selectedRoomStatus = useMemo(() => {
    if (!selectedRoom) return 'accepted' as const;
    return getChatRoomStatusForUser(selectedRoom, myId, myName);
  }, [selectedRoom, myId, myName]);

  const selectedRoomBlockedByOther = useMemo(() => {
    if (!selectedRoom) return false;
    return isRoomBlockedByAnyOtherMember(selectedRoom, myId, myName);
  }, [selectedRoom, myId, myName]);

  const isBroadcastRoom = useMemo(() => isBroadcastChatRoom(selectedRoom), [selectedRoom]);
  const isCubioAccount = useMemo(() => isCurrentUserCubio(myName), [myName]);
  const canSendInSelectedRoom = !isBroadcastRoom || isCubioAccount;

  const formatChatTime = (iso?: string) => {
    if (!iso) return '';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    return d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  };

  const formatChatDateTime = (iso?: string) => {
    if (!iso) return '';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    return d.toLocaleString([], {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });
  };

  const handleCreateRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (creatingRoom) return;
    const pendingExtra = memberInput.trim();
    const members = [...selectedMembers];
    if (
      pendingExtra &&
      pendingExtra.toLowerCase() !== myName.toLowerCase() &&
      !members.some((m) => m.toLowerCase() === pendingExtra.toLowerCase())
    ) {
      members.push(pendingExtra);
    }
    setCreatingRoom(true);
    setSendError(null);
    sounds.playClick();
    try {
      const room = await createChatRoom({
        name: newRoomName,
        isGroup: isGroupMode || members.length > 1,
        memberNames: members,
        creatorId: myId,
        creatorName: myName,
      });
      setSelectedRoomId(room.id);
      setShowCreateModal(false);
      setNewRoomName('');
      setMemberInput('');
      setSelectedMembers([]);
    } catch (err) {
      setSendError(err instanceof Error ? err.message : 'Could not create chat.');
    } finally {
      setCreatingRoom(false);
    }
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRoom || !draftMessage.trim() || sending || !canSendInSelectedRoom) return;
    setSending(true);
    setSendError(null);
    sounds.playClick();
    const textToSend = draftMessage.trim();
    try {
      setDraftMessage('');
      const senderAvatarJson = JSON.stringify(avatar);
      await sendChatMessage(selectedRoom.id, {
        senderId: myId,
        senderName: myName,
        senderAvatarJson,
        text: textToSend,
        type: 'text',
      });
      markAchievementFlag('sent_chat', true);
    } catch (err) {
      // Put the text back and say what happened instead of silently losing the message.
      setDraftMessage(textToSend);
      setSendError(err instanceof Error ? err.message : 'Message could not be sent.');
    } finally {
      setSending(false);
    }
  };

  const handleLaunchQuickParty = async () => {
    if (!selectedRoom || launchingQuickParty) return;
    setLaunchingQuickParty(true);
    setPartyError(null);
    sounds.playClick();
    try {
      const chosenMap =
        quickPartyMaps.find((m) => m.id === quickPartyMapId) ||
        quickPartyMaps[0] ||
        DEFAULT_MAPS[0];
      const createdParty = await createWifiParty(
        avatar,
        chosenMap,
        'free',
        true,
        quickPartyScope,
        8
      );
      await sendChatMessage(selectedRoom.id, {
        senderId: myId,
        senderName: myName,
        senderAvatarJson: JSON.stringify(avatar),
        text: `${myName} started a ${quickPartyScope === 'wifi' ? 'Wi-Fi Room' : 'Online'} Quick Party on ${chosenMap.title}`,
        type: 'party_invite',
        partyCode: createdParty.id,
        partyScope: quickPartyScope,
        partyMapTitle: chosenMap.title,
      });
      setShowQuickPartyModal(false);
      onEnterParty(createdParty);
    } catch (err: any) {
      setPartyError(err?.message || 'Could not start Quick Party.');
    } finally {
      setLaunchingQuickParty(false);
    }
  };

  const handleJoinQuickParty = async (msg: ChatMessage) => {
    if (!msg.partyCode || joiningPartyCode) return;
    if (activeParty && activeParty.id === msg.partyCode) {
      onEnterParty(activeParty);
      return;
    }
    setJoiningPartyCode(msg.partyCode);
    setPartyError(null);
    sounds.playClick();
    try {
      const joined = await joinWifiParty(
        msg.partyCode,
        avatar,
        msg.partyScope || 'online'
      );
      onEnterParty(joined);
    } catch (err: any) {
      setPartyError(err?.message || 'Party could not be reached or already closed.');
    } finally {
      setJoiningPartyCode(null);
    }
  };

  const handleDeleteRoom = async (roomId: string) => {
    sounds.playErase();
    setConfirmDeleteRoomId(null);
    await deleteChatRoom(roomId);
    setSelectedRoomId((prev) => (prev === roomId ? '' : prev));
  };

  return (
    <FullScreenGlassShell
      title="Chat & Groups"
      subtitle="Message friends, create groups, delete messages or chats, and launch quick parties"
      icon={<MessageSquare className="w-5 h-5 text-sky-600 dark:text-sky-300" />}
      onBack={onBack}
      backLabel="Home"
      maxWidthClass="max-w-6xl"
      headerRight={
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={async () => {
              sounds.playClick();
              if (notifEnabled) {
                setChatNotificationsEnabled(false);
              } else {
                const res = await requestChatNotificationsPermission();
                setBrowserPerm(res.browserPermission);
              }
            }}
            className={`px-3 py-1.5 rounded-2xl backdrop-blur-xl border text-xs font-black flex items-center gap-1.5 transition cursor-pointer ${
              notifEnabled
                ? 'bg-emerald-500/25 border-emerald-300/70 text-emerald-950 dark:text-emerald-100'
                : 'bg-white/45 hover:bg-white/65 dark:bg-white/10 dark:hover:bg-white/20 border-white/70 dark:border-white/20'
            }`}
            title={notifEnabled ? 'Turn off chat notifications' : 'Turn on chat notifications'}
          >
            {notifEnabled ? (
              <Bell className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-300" />
            ) : (
              <BellOff className="w-3.5 h-3.5 opacity-75" />
            )}
            <span className="hidden sm:inline">
              {notifEnabled ? 'Notifications On' : 'Notifications Off'}
            </span>
          </button>
          <button
            type="button"
            onClick={() => {
              sounds.playClick();
              setShowBlockedModal(true);
            }}
            className="px-3 py-1.5 rounded-2xl backdrop-blur-xl bg-white/45 hover:bg-white/65 dark:bg-white/10 dark:hover:bg-white/20 border border-white/70 dark:border-white/20 text-xs font-black flex items-center gap-1.5 transition cursor-pointer"
            title="Manage blocked players"
          >
            <ShieldBan className="w-3.5 h-3.5 text-rose-500" />
            <span className="hidden sm:inline">Blocked ({blockedUsers.length})</span>
          </button>
          <button
            type="button"
            onClick={() => {
              sounds.playClick();
              togglePinnedHomescreen('chat');
            }}
            className={`px-3 py-1.5 rounded-2xl backdrop-blur-xl border text-xs font-black flex items-center gap-1.5 transition cursor-pointer ${
              isPinned
                ? 'bg-sky-500/35 border-sky-300/80 text-sky-950 dark:text-white'
                : 'bg-white/45 hover:bg-white/65 dark:bg-white/10 dark:hover:bg-white/20 border-white/70 dark:border-white/20'
            }`}
            title={isPinned ? 'Unpin Chat from Homescreen' : 'Pin Chat as Homescreen'}
          >
            <Pin className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{isPinned ? 'Pinned Home' : 'Pin as Home'}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              sounds.playClick();
              setShowCreateModal(true);
            }}
            className="px-3.5 py-2 rounded-2xl backdrop-blur-xl bg-sky-500/85 hover:bg-sky-500 text-white text-xs font-black flex items-center gap-1.5 shadow transition cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Chat</span>
          </button>
        </div>
      }
    >
      {/* Top Pop-up Banner: Turn on notifications */}
      {!notifEnabled && !notifBannerDismissed && (
        <div className="mb-3 rounded-2xl backdrop-blur-2xl bg-sky-500/18 dark:bg-sky-500/15 border border-sky-300/70 dark:border-sky-400/40 px-4 py-3 shadow-lg flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-2xl backdrop-blur-xl bg-sky-500/25 border border-sky-300/60 flex items-center justify-center shrink-0">
              <Bell className="w-4 h-4 text-sky-700 dark:text-sky-200" />
            </div>
            <div className="min-w-0">
              <div className="text-xs sm:text-sm font-black tracking-tight">
                Turn on notifications
              </div>
              <p className="text-[11px] opacity-80">
                {browserPerm === 'denied'
                  ? 'Browser pop-ups are blocked in site settings, but turning this on still notifies you while this tab is open.'
                  : 'Get a notification whenever someone texts in chat while you have this tab open.'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={requestingNotif}
              onClick={async () => {
                setRequestingNotif(true);
                try {
                  const res = await requestChatNotificationsPermission();
                  setBrowserPerm(res.browserPermission);
                } finally {
                  setRequestingNotif(false);
                }
              }}
              className="px-3.5 py-1.5 rounded-xl backdrop-blur-xl bg-sky-500/90 hover:bg-sky-500 text-white text-xs font-black shadow cursor-pointer disabled:opacity-60"
            >
              {requestingNotif ? 'Turning on...' : 'Turn on notifications'}
            </button>
            <button
              type="button"
              onClick={() => {
                sounds.playClick();
                setNotifBannerDismissed(true);
              }}
              className="p-1.5 rounded-xl backdrop-blur-xl bg-white/40 hover:bg-white/65 dark:bg-white/10 dark:hover:bg-white/20 border border-white/60 dark:border-white/15 cursor-pointer"
              title="Dismiss"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 h-[calc(100vh-145px)] min-h-[500px]">
        {/* Left Sidebar: Chat & Group List */}
        <aside className="lg:col-span-4 rounded-3xl backdrop-blur-2xl bg-white/45 dark:bg-slate-900/45 border border-white/75 dark:border-white/15 p-4 flex flex-col gap-3 overflow-hidden shadow-xl">
          <div className="relative">
            <Search className="w-3.5 h-3.5 opacity-55 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={roomSearch}
              onChange={(e) => setRoomSearch(e.target.value)}
              placeholder="Search chats or groups..."
              className="w-full pl-8 pr-3 py-2 rounded-2xl backdrop-blur-xl bg-white/55 dark:bg-white/10 border border-white/70 dark:border-white/15 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-sky-400/60"
            />
          </div>

          <div className="flex-1 overflow-y-auto space-y-2 pr-1">
            {filteredRooms.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center px-4 py-10 space-y-3 opacity-80">
                <MessageSquare className="w-8 h-8 text-sky-500/70" />
                <p className="text-xs font-bold">
                  No chats or groups yet. Start a direct chat or group conversation.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    sounds.playClick();
                    setShowCreateModal(true);
                  }}
                  className="px-4 py-2 rounded-2xl backdrop-blur-xl bg-sky-500/80 hover:bg-sky-500 text-white text-xs font-black cursor-pointer"
                >
                  Create Chat / Group
                </button>
              </div>
            ) : (
              filteredRooms.map((room) => {
                const active = room.id === selectedRoomId;
                const roomUnread = active ? 0 : unreadByRoom[room.id] || 0;
                const roomStatus = getChatRoomStatusForUser(room, myId, myName);
                const sentTime = formatChatTime(room.lastMessageAt || room.createdAt);
                const isBroadcastItem = isBroadcastChatRoom(room);
                return (
                  <button
                    key={room.id}
                    type="button"
                    onClick={() => {
                      sounds.playClick();
                      setSelectedRoomId(room.id);
                      markChatRoomRead(room.id, room.lastMessageAt);
                      setConfirmDeleteRoomId(null);
                      setConfirmBlockRoomId(null);
                      setShowAddMember(false);
                    }}
                    className={`w-full text-left p-3 rounded-2xl border transition cursor-pointer ${
                      isBroadcastItem
                        ? active
                          ? 'bg-[#ff851b] dark:bg-[#a33d00] border-[#291002] dark:border-[#ff9b3d] text-[#291002] dark:text-[#fff4e8] ring-2 ring-[#291002] dark:ring-[#ff9b3d]'
                          : 'bg-[#ffd8b0] hover:bg-[#ffc994] dark:bg-[#3f1903] dark:hover:bg-[#522104] border-[#d95f00] dark:border-[#ff851b] text-[#291002] dark:text-[#fff4e8]'
                        : active
                        ? 'bg-sky-500/25 border-sky-400/70 shadow-md backdrop-blur-xl'
                        : roomStatus === 'pending'
                        ? 'bg-amber-500/15 hover:bg-amber-500/25 border-amber-300/60 backdrop-blur-xl'
                        : 'bg-white/40 hover:bg-white/65 dark:bg-white/[0.06] dark:hover:bg-white/15 border-white/65 dark:border-white/15 backdrop-blur-xl'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={`w-8 h-8 rounded-xl border flex items-center justify-center shrink-0 ${
                            isBroadcastItem
                              ? 'bg-[#d95f00] dark:bg-[#ff851b] border-[#291002] dark:border-[#291002] text-[#fff4e8] dark:text-[#291002]'
                              : 'backdrop-blur-md bg-white/55 dark:bg-white/10 border-white/60'
                          }`}
                        >
                          {isBroadcastItem ? (
                            <Megaphone className="w-3.5 h-3.5" />
                          ) : room.isGroup ? (
                            <Users className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-300" />
                          ) : (
                            <AvatarRenderer
                              avatar={resolveUserAvatar(
                                room.memberNames.find(
                                  (m) => m.toLowerCase() !== myName.toLowerCase()
                                ) || room.name
                              )}
                              size={22}
                            />
                          )}
                        </span>
                        <span className="text-xs font-black truncate">{room.name}</span>
                        {!isBroadcastItem &&
                          !room.isGroup &&
                          isBtUser(
                            room.memberNames.find(
                              (m) => m.toLowerCase() !== myName.toLowerCase()
                            ) || room.name
                          ) && <BtTag size="xs" />}
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {isBroadcastItem && (
                          <span className="px-1.5 py-0.5 rounded-lg bg-[#291002] dark:bg-[#ff851b] text-[#fff4e8] dark:text-[#291002] text-[9px] font-black uppercase">
                            Official
                          </span>
                        )}
                        {roomStatus === 'pending' && (
                          <span className="px-1.5 py-0.5 rounded-lg bg-amber-500/85 text-white text-[9px] font-black uppercase">
                            Request
                          </span>
                        )}
                        {roomUnread > 0 && (
                          <span className="px-1.5 py-0.5 rounded-lg bg-[#d95f00] text-white text-[10px] font-black tabular-nums">
                            {roomUnread}
                          </span>
                        )}
                        {!isBroadcastItem && (
                          <span className="text-[10px] font-bold opacity-70">
                            {room.isGroup ? `${room.memberNames.length}` : 'DM'}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center justify-between gap-2 mt-1.5 pl-10">
                      <p className="text-[11px] opacity-80 truncate">
                        {isBroadcastItem
                          ? room.lastMessageText || 'Official announcements from Cubio'
                          : roomStatus === 'pending'
                          ? `Sent by ${room.createdByName}`
                          : room.lastMessageText || 'No messages yet'}
                      </p>
                      {sentTime && !isBroadcastItem && (
                        <span className="text-[10px] opacity-60 shrink-0 tabular-nums">
                          {sentTime}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </aside>

        {/* Right Pane: Active Room Conversation */}
        <section className="lg:col-span-8 rounded-3xl backdrop-blur-2xl bg-white/45 dark:bg-slate-900/45 border border-white/75 dark:border-white/15 flex flex-col overflow-hidden shadow-xl">
          {!selectedRoom ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center p-8 space-y-3 opacity-80">
              <Users className="w-10 h-10 text-sky-500/75" />
              <h2 className="text-lg font-black">Select or Create a Chat</h2>
              <p className="text-xs max-w-sm">
                Create a group or message a friend, remove messages or delete groups anytime, and launch a Quick Party straight from any conversation.
              </p>
            </div>
          ) : (
            <>
              {/* Room Header */}
              <div
                className={`px-4 py-3 border-b flex flex-wrap items-center justify-between gap-2 ${
                  isBroadcastRoom
                    ? 'bg-[#ff851b] dark:bg-[#3f1903] border-[#291002] dark:border-[#ff851b] text-[#291002] dark:text-[#fff4e8]'
                    : 'border-white/60 dark:border-white/15 backdrop-blur-xl bg-white/30 dark:bg-white/[0.04]'
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    {isBroadcastRoom && <Megaphone className="w-4 h-4 shrink-0" />}
                    <h2 className="text-sm sm:text-base font-black truncate">{selectedRoom.name}</h2>
                    <span
                      className={`px-2 py-0.5 rounded-xl border text-[10px] font-black uppercase tracking-wide ${
                        isBroadcastRoom
                          ? 'bg-[#291002] dark:bg-[#ff851b] text-[#fff4e8] dark:text-[#291002] border-[#291002]'
                          : 'backdrop-blur-md bg-white/50 dark:bg-white/10 border-white/60 dark:border-white/15 font-bold normal-case tracking-normal'
                      }`}
                    >
                      {isBroadcastRoom
                        ? 'Official Broadcast'
                        : selectedRoom.isGroup
                        ? 'Group'
                        : 'Direct'}
                    </span>
                  </div>
                  {isBroadcastRoom ? (
                    <p className="text-[11px] font-bold opacity-85 mt-0.5 flex items-center gap-1.5">
                      <Lock className="w-3 h-3 shrink-0" />
                      <span>
                        {isCubioAccount
                          ? 'You are signed in as Cubio. Messages posted here reach all users.'
                          : 'One-way announcements from the official Cubio account. Replies are turned off.'}
                      </span>
                    </p>
                  ) : (
                    <div className="flex flex-wrap items-center gap-1 mt-1">
                      {selectedRoom.memberNames.map((member) => (
                        <span
                          key={member}
                          className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-lg backdrop-blur-md bg-white/45 dark:bg-white/10 border border-white/60 dark:border-white/15 text-[10px] font-semibold"
                        >
                          <AvatarRenderer avatar={resolveUserAvatar(member)} size={14} />
                          <span>{member}</span>
                          {isBtUser(member) && <BtTag size="xs" />}
                          {selectedRoom.isGroup &&
                            member.toLowerCase() !== myName.toLowerCase() &&
                            selectedRoom.memberNames.length > 2 && (
                              <button
                                type="button"
                                onClick={() => removeMemberFromChatRoom(selectedRoom, member)}
                                title={`Remove ${member}`}
                                className="opacity-60 hover:opacity-100 hover:text-rose-500 cursor-pointer"
                              >
                                <X className="w-2.5 h-2.5" />
                              </button>
                            )}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {!isBroadcastRoom && (
                  <div className="flex items-center gap-2 shrink-0">
                    {selectedRoomStatus === 'accepted' && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            sounds.playClick();
                            setShowQuickPartyModal(true);
                          }}
                          className="px-3 py-1.5 rounded-xl backdrop-blur-xl bg-emerald-500/80 hover:bg-emerald-500 text-white text-xs font-black flex items-center gap-1.5 shadow cursor-pointer"
                        >
                          <Gamepad2 className="w-3.5 h-3.5" />
                          <span>Quick Party</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            sounds.playClick();
                            setShowAddMember((v) => !v);
                          }}
                          className="p-2 rounded-xl backdrop-blur-xl bg-white/50 hover:bg-white/75 dark:bg-white/10 dark:hover:bg-white/20 border border-white/70 dark:border-white/15 text-xs font-bold cursor-pointer"
                          title="Add friend to chat or group"
                        >
                          <UserPlus className="w-3.5 h-3.5" />
                        </button>
                      </>
                    )}

                    {confirmBlockRoomId === selectedRoom.id ? (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={async () => {
                            sounds.playErase();
                            setConfirmBlockRoomId(null);
                            await blockChatFromRoom(selectedRoom, myId, myName);
                            setSelectedRoomId('');
                          }}
                          className="px-2.5 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-[11px] font-black cursor-pointer"
                        >
                          Block {getRoomOtherMemberName(selectedRoom, myName)}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmBlockRoomId(null)}
                          className="px-2 py-1.5 rounded-xl backdrop-blur-md bg-white/50 dark:bg-white/10 text-[11px] font-bold cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          sounds.playClick();
                          setConfirmBlockRoomId(selectedRoom.id);
                        }}
                        className="p-2 rounded-xl backdrop-blur-xl bg-amber-500/20 hover:bg-amber-500/35 border border-amber-300/50 text-amber-800 dark:text-amber-200 cursor-pointer"
                        title={`Block ${getRoomOtherMemberName(selectedRoom, myName)}`}
                      >
                        <ShieldBan className="w-3.5 h-3.5" />
                      </button>
                    )}

                    {confirmDeleteRoomId === selectedRoom.id ? (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleDeleteRoom(selectedRoom.id)}
                          className="px-2.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-black cursor-pointer"
                        >
                          Confirm Delete
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteRoomId(null)}
                          className="px-2 py-1.5 rounded-xl backdrop-blur-md bg-white/50 dark:bg-white/10 text-[11px] font-bold cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          sounds.playClick();
                          setConfirmDeleteRoomId(selectedRoom.id);
                        }}
                        className="p-2 rounded-xl backdrop-blur-xl bg-rose-500/20 hover:bg-rose-500/35 border border-rose-300/50 text-rose-700 dark:text-rose-200 cursor-pointer"
                        title="Delete Chat or Group"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                )}
              </div>

              {showAddMember && !isBroadcastRoom && selectedRoomStatus === 'accepted' && (
                <div className="px-4 py-2.5 border-b border-white/50 dark:border-white/15 backdrop-blur-xl bg-white/35 dark:bg-white/[0.06] flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={addMemberName}
                    onChange={(e) => setAddMemberName(e.target.value)}
                    placeholder="Enter username to add..."
                    list="chat-discover-users"
                    className="flex-1 min-w-[160px] px-3 py-1.5 rounded-xl backdrop-blur-md bg-white/65 dark:bg-white/10 border border-white/75 dark:border-white/20 text-xs focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={async () => {
                      if (!addMemberName.trim()) return;
                      sounds.playClick();
                      try {
                        await addMemberToChatRoom(selectedRoom, addMemberName.trim());
                        setAddMemberName('');
                        setShowAddMember(false);
                      } catch (err) {
                        setSendError(err instanceof Error ? err.message : 'Could not add user.');
                      }
                    }}
                    className="px-3 py-1.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-white text-xs font-black cursor-pointer"
                  >
                    Add
                  </button>
                </div>
              )}

              {partyError && (
                <div className="mx-4 mt-2 px-3 py-2 rounded-2xl backdrop-blur-xl bg-rose-500/20 border border-rose-400/50 text-xs font-bold text-rose-800 dark:text-rose-200 flex items-center justify-between">
                  <span>{partyError}</span>
                  <button type="button" onClick={() => setPartyError(null)} className="cursor-pointer">
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {/* Pending Chat Request Gate */}
              {selectedRoomStatus === 'pending' ? (
                <div className="flex-1 flex items-center justify-center p-6">
                  <div className="w-full max-w-md rounded-3xl backdrop-blur-2xl bg-white/55 dark:bg-slate-900/55 border border-white/80 dark:border-white/20 p-6 shadow-2xl space-y-4 text-center">
                    <div className="mx-auto w-14 h-14 rounded-2xl backdrop-blur-xl bg-white/60 dark:bg-white/10 border border-white/75 dark:border-white/20 flex items-center justify-center">
                      <AvatarRenderer
                        avatar={resolveUserAvatar(selectedRoom.createdByName, undefined, selectedRoom.createdById)}
                        size={40}
                      />
                    </div>
                    <div className="space-y-1">
                      <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-xl backdrop-blur-md bg-amber-500/20 border border-amber-400/50 text-[10px] font-black uppercase tracking-wider">
                        <ShieldAlert className="w-3 h-3" />
                        <span>Incoming Chat Request</span>
                      </div>
                      <h3 className="text-lg font-black inline-flex items-center justify-center gap-1.5 flex-wrap">
                        <span>{selectedRoom.createdByName}</span>
                        {isBtUser(selectedRoom.createdByName, selectedRoom.createdById) && (
                          <BtTag size="xs" />
                        )}
                        <span>wants to chat</span>
                      </h3>
                      <p className="text-xs opacity-75">
                        {selectedRoom.isGroup
                          ? `Invited you to group "${selectedRoom.name}".`
                          : 'Accept to start messaging, or deny or block this player.'}
                      </p>
                      <p className="text-[11px] font-semibold opacity-70 inline-flex items-center justify-center gap-1 pt-1">
                        <Clock className="w-3 h-3" />
                        <span>Sent {formatChatDateTime(selectedRoom.createdAt)}</span>
                      </p>
                    </div>

                    <div className="grid grid-cols-3 gap-2 pt-2">
                      <button
                        type="button"
                        disabled={requestBusy}
                        onClick={async () => {
                          setRequestBusy(true);
                          sounds.playClick();
                          try {
                            await acceptChatRoom(selectedRoom, myId, myName);
                          } finally {
                            setRequestBusy(false);
                          }
                        }}
                        className="py-2.5 px-3 rounded-2xl backdrop-blur-xl bg-emerald-500/85 hover:bg-emerald-500 text-white text-xs font-black flex items-center justify-center gap-1.5 shadow cursor-pointer disabled:opacity-60"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>Accept</span>
                      </button>
                      <button
                        type="button"
                        disabled={requestBusy}
                        onClick={async () => {
                          setRequestBusy(true);
                          sounds.playErase();
                          try {
                            await denyChatRoom(selectedRoom, myId, myName);
                            setSelectedRoomId('');
                          } finally {
                            setRequestBusy(false);
                          }
                        }}
                        className="py-2.5 px-3 rounded-2xl backdrop-blur-xl bg-white/55 hover:bg-white/80 dark:bg-white/10 dark:hover:bg-white/20 border border-white/75 dark:border-white/20 text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                      >
                        <X className="w-3.5 h-3.5" />
                        <span>Deny</span>
                      </button>
                      <button
                        type="button"
                        disabled={requestBusy}
                        onClick={async () => {
                          setRequestBusy(true);
                          sounds.playErase();
                          try {
                            await blockChatFromRoom(selectedRoom, myId, myName, selectedRoom.createdByName);
                            setSelectedRoomId('');
                          } finally {
                            setRequestBusy(false);
                          }
                        }}
                        className="py-2.5 px-3 rounded-2xl backdrop-blur-xl bg-rose-500/80 hover:bg-rose-500 text-white text-xs font-black flex items-center justify-center gap-1.5 shadow cursor-pointer disabled:opacity-60"
                      >
                        <ShieldBan className="w-3.5 h-3.5" />
                        <span>Block</span>
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <>
              {/* Messages Feed */}
              <div className="flex-1 overflow-y-auto p-4 space-y-3">
                {messages.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center gap-2 text-xs font-bold opacity-75">
                    {isBroadcastRoom ? (
                      <>
                        <Megaphone className="w-7 h-7 text-[#d95f00] dark:text-[#ff851b]" />
                        <span>
                          {isCubioAccount
                            ? 'No announcements yet. Post your first message to all users below.'
                            : 'No official announcements from Cubio yet.'}
                        </span>
                      </>
                    ) : (
                      <span>No messages yet. Say hello or launch a Quick Party below.</span>
                    )}
                  </div>
                ) : (
                  messages.map((msg) => {
                    const isMine =
                      msg.senderId === myId ||
                      msg.senderName.trim().toLowerCase() === myName.toLowerCase();
                    const canDeleteMsg = isBroadcastRoom
                      ? isCubioAccount
                      : isMine || selectedRoom.createdById === myId || selectedRoom.isGroup;
                    const msgTime = formatChatTime(msg.createdAt);

                    if (isBroadcastRoom) {
                      const senderAv = resolveUserAvatar('Cubio', msg.senderAvatarJson, msg.senderId);
                      return (
                        <div
                          key={msg.id}
                          className="rounded-2xl bg-[#ffd8b0] dark:bg-[#3f1903] border-2 border-[#d95f00] dark:border-[#ff851b] p-4 text-[#291002] dark:text-[#fff4e8]"
                        >
                          <div className="flex items-center justify-between gap-2 mb-2">
                            <div className="flex items-center gap-2 min-w-0">
                              <AvatarRenderer avatar={senderAv} size={24} />
                              <span className="text-xs font-black">Cubio</span>
                              <span className="px-2 py-0.5 rounded-lg bg-[#291002] dark:bg-[#ff851b] text-[#fff4e8] dark:text-[#291002] text-[9px] font-black uppercase inline-flex items-center gap-1">
                                <Megaphone className="w-2.5 h-2.5" />
                                <span>Announcement</span>
                              </span>
                              {msg.createdAt && (
                                <span className="text-[10px] font-bold opacity-75 tabular-nums">
                                  {formatChatDateTime(msg.createdAt)}
                                </span>
                              )}
                            </div>
                            {canDeleteMsg && (
                              <button
                                type="button"
                                onClick={() => {
                                  sounds.playErase();
                                  deleteChatMessage(selectedRoom.id, msg.id);
                                }}
                                className="p-1.5 rounded-lg bg-[#ff851b] dark:bg-[#5a2405] border border-[#291002] dark:border-[#ff851b] cursor-pointer"
                                title="Delete announcement"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            )}
                          </div>
                          {msg.text && (
                            <p className="text-xs sm:text-sm font-bold whitespace-pre-wrap break-words leading-relaxed">
                              {msg.text}
                            </p>
                          )}
                          {msg.type === 'map_share' && msg.mapId ? (
                            <MapPreviewCard
                              mapId={msg.mapId}
                              fallbackTitle={msg.mapTitle}
                              fallbackAuthor={msg.mapAuthor}
                            />
                          ) : (
                            extractMapIds(msg.text).map((id) => <MapPreviewCard key={id} mapId={id} />)
                          )}
                        </div>
                      );
                    }

                    if (msg.type === 'system') {
                      return (
                        <div key={msg.id} className="flex justify-center py-1">
                          <div className="max-w-[90%] px-3.5 py-1.5 rounded-2xl backdrop-blur-2xl bg-white/40 dark:bg-white/[0.08] border border-white/65 dark:border-white/20 shadow-sm text-[11px] font-bold text-slate-800 dark:text-slate-100 text-center">
                            <span>{msg.text}</span>
                            {msgTime && (
                              <span className="ml-2 text-[10px] font-semibold opacity-60 tabular-nums">
                                {msgTime}
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    }

                    if (msg.type === 'party_invite' && msg.partyCode) {
                      const senderAv = resolveUserAvatar(msg.senderName, msg.senderAvatarJson, msg.senderId);
                      return (
                        <div
                          key={msg.id}
                          className={`flex items-end gap-2 ${isMine ? 'justify-end' : 'justify-start'}`}
                        >
                          {!isMine && (
                            <div className="shrink-0 mb-1">
                              <AvatarRenderer avatar={senderAv} size={24} />
                            </div>
                          )}
                          <div className="max-w-xs sm:max-w-sm rounded-2xl backdrop-blur-2xl bg-emerald-500/20 border border-emerald-400/60 p-3.5 shadow-lg space-y-2">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[11px] font-black uppercase tracking-wider text-emerald-900 dark:text-emerald-200 flex items-center gap-1.5">
                                {msg.partyScope === 'wifi' ? (
                                  <Wifi className="w-3.5 h-3.5" />
                                ) : (
                                  <Globe className="w-3.5 h-3.5" />
                                )}
                                <span>Quick Party Invite</span>
                                {msgTime && <span className="font-semibold opacity-75 normal-case">· {msgTime}</span>}
                              </span>
                              {canDeleteMsg && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    sounds.playErase();
                                    deleteChatMessage(selectedRoom.id, msg.id);
                                  }}
                                  className="p-1 rounded-lg hover:bg-rose-500/25 text-rose-700 dark:text-rose-200 cursor-pointer"
                                  title="Delete message"
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              )}
                            </div>

                            <div className="text-xs font-bold flex items-center gap-1 flex-wrap">
                              <span>{msg.senderName}</span>
                              {isBtUser(msg.senderName, msg.senderId) && <BtTag size="xs" />}
                              <span>invited the chat to play</span>
                              <span className="font-black">
                                {msg.partyMapTitle || 'Cubio Level'}
                              </span>
                            </div>

                            <div className="flex items-center justify-between gap-2 pt-1">
                              <span className="px-2.5 py-1 rounded-xl backdrop-blur-md bg-white/55 dark:bg-slate-950/45 border border-white/60 text-xs font-mono font-black">
                                {msg.partyCode}
                              </span>
                              <button
                                type="button"
                                disabled={joiningPartyCode === msg.partyCode}
                                onClick={() => handleJoinQuickParty(msg)}
                                className="px-3.5 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-white text-xs font-black flex items-center gap-1.5 shadow cursor-pointer disabled:opacity-60"
                              >
                                {joiningPartyCode === msg.partyCode ? (
                                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                ) : (
                                  <Gamepad2 className="w-3.5 h-3.5" />
                                )}
                                <span>
                                  {activeParty?.id === msg.partyCode ? 'Open Party' : 'Join Party'}
                                </span>
                              </button>
                            </div>
                            <ReactionBar roomId={selectedRoom.id} message={msg} myName={myName} />
                          </div>
                          {isMine && (
                            <div className="shrink-0 mb-1">
                              <AvatarRenderer avatar={senderAv} size={24} />
                            </div>
                          )}
                        </div>
                      );
                    }

                    const senderAv = resolveUserAvatar(msg.senderName, msg.senderAvatarJson, msg.senderId);
                    return (
                      <div
                        key={msg.id}
                        className={`flex items-end gap-2 ${isMine ? 'justify-end' : 'justify-start'}`}
                      >
                        {!isMine && (
                          <div className="shrink-0 mb-1">
                            <AvatarRenderer avatar={senderAv} size={26} />
                          </div>
                        )}
                        <div
                          className={`group max-w-[82%] sm:max-w-[70%] rounded-2xl backdrop-blur-2xl border px-3.5 py-2.5 shadow-sm ${
                            isMine
                              ? 'bg-sky-500/25 border-sky-300/65 text-slate-900 dark:text-white'
                              : 'bg-white/55 dark:bg-white/10 border-white/75 dark:border-white/15'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-3 mb-0.5">
                            <div className="flex items-center gap-1.5">
                              <span className="text-[10px] font-black opacity-85">
                                {msg.senderName}
                              </span>
                              {isBtUser(msg.senderName, msg.senderId) && <BtTag size="xs" />}
                              {msgTime && (
                                <span className="text-[10px] font-semibold opacity-60 tabular-nums">
                                  {msgTime}
                                </span>
                              )}
                            </div>
                            {canDeleteMsg && (
                              <button
                                type="button"
                                onClick={() => {
                                  sounds.playErase();
                                  deleteChatMessage(selectedRoom.id, msg.id);
                                }}
                                className="opacity-55 hover:opacity-100 text-rose-600 dark:text-rose-300 transition cursor-pointer"
                                title="Delete message"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            )}
                          </div>
                          {msg.text && (
                            <p className="text-xs sm:text-sm font-medium whitespace-pre-wrap break-words">
                              {msg.text}
                            </p>
                          )}
                          {msg.type === 'map_share' && msg.mapId ? (
                            <MapPreviewCard
                              mapId={msg.mapId}
                              fallbackTitle={msg.mapTitle}
                              fallbackAuthor={msg.mapAuthor}
                            />
                          ) : (
                            extractMapIds(msg.text).map((id) => <MapPreviewCard key={id} mapId={id} />)
                          )}
                          <ReactionBar roomId={selectedRoom.id} message={msg} myName={myName} />
                        </div>
                        {isMine && (
                          <div className="shrink-0 mb-1">
                            <AvatarRenderer avatar={senderAv} size={26} />
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
                <div ref={messagesEndRef} />
              </div>

              {sendError && (
                <div className="px-4 py-1.5 text-[11px] font-black text-rose-700 dark:text-rose-300 bg-rose-500/15 border-t border-rose-400/40">
                  {sendError}
                </div>
              )}
              <div className="px-4 pt-1.5 text-[10px] font-bold opacity-65">
                {isBroadcastRoom
                  ? 'Official Cubio announcements stay visible and are not cleared at midnight.'
                  : selectedRoomBlockedByOther
                  ? 'You cannot message in this chat because a participant blocked it.'
                  : 'Chat is cleared every night at midnight (Central Time).'}
              </div>

              {/* Message Composer */}
              {isBroadcastRoom && !canSendInSelectedRoom ? (
                <div className="p-3 border-t-2 border-[#d95f00] dark:border-[#ff851b] bg-[#ffd8b0] dark:bg-[#3f1903] flex items-center justify-center gap-2 text-xs font-black text-[#291002] dark:text-[#fff4e8]">
                  <Lock className="w-4 h-4 shrink-0" />
                  <span>Official Cubio Broadcast — replies are turned off.</span>
                </div>
              ) : (
                <form
                  onSubmit={handleSendMessage}
                  className={`p-3 border-t flex items-center gap-2 ${
                    isBroadcastRoom
                      ? 'border-[#d95f00] dark:border-[#ff851b] bg-[#ffd8b0] dark:bg-[#3f1903]'
                      : 'border-white/60 dark:border-white/15 backdrop-blur-xl bg-white/30 dark:bg-white/[0.04]'
                  }`}
                >
                  <button
                    type="button"
                    disabled={selectedRoomBlockedByOther && !isBroadcastRoom}
                    onClick={() => {
                      sounds.playClick();
                      setShowShareMap(true);
                    }}
                    className={`p-2.5 rounded-2xl border-2 cursor-pointer disabled:opacity-45 ${
                      isBroadcastRoom
                        ? 'bg-[#ff851b] hover:bg-[#ea6d06] dark:bg-[#522104] dark:hover:bg-[#6c2b06] border-[#291002] dark:border-[#ff9b3d] text-[#291002] dark:text-[#fff4e8] ring-2 ring-[#291002] dark:ring-[#ff9b3d] ring-offset-1 ring-offset-[#ffd8b0] dark:ring-offset-[#3f1903]'
                        : 'backdrop-blur-xl bg-emerald-500/85 hover:bg-emerald-500 border-emerald-300/70 text-white shadow'
                    }`}
                    title="Share a map"
                  >
                    <MapPin className="w-4 h-4" />
                  </button>
                  <input
                    type="text"
                    value={draftMessage}
                    disabled={selectedRoomBlockedByOther && !isBroadcastRoom}
                    onChange={(e) => {
                      setDraftMessage(e.target.value);
                      if (sendError) setSendError(null);
                    }}
                    placeholder={
                      isBroadcastRoom
                        ? 'Send an announcement to all users...'
                        : selectedRoomBlockedByOther
                        ? 'Messaging disabled for this chat'
                        : `Message ${selectedRoom.name}...`
                    }
                    className={`flex-1 px-4 py-2.5 rounded-2xl border text-xs sm:text-sm font-semibold focus:outline-none disabled:opacity-50 ${
                      isBroadcastRoom
                        ? 'bg-[#fff4e8] dark:bg-[#291002] border-[#291002] dark:border-[#ff9b3d] text-[#291002] dark:text-[#fff4e8] placeholder-[#7c2d12]/70 dark:placeholder-[#ffc285]/60'
                        : 'backdrop-blur-xl bg-white/65 dark:bg-white/10 border-white/80 dark:border-white/20 focus:ring-2 focus:ring-sky-400/60'
                    }`}
                  />
                  <button
                    type="submit"
                    disabled={!draftMessage.trim() || sending || (selectedRoomBlockedByOther && !isBroadcastRoom)}
                    className={`px-4 py-2.5 rounded-2xl text-xs font-black flex items-center gap-1.5 cursor-pointer disabled:opacity-45 ${
                      isBroadcastRoom
                        ? 'bg-[#ff851b] hover:bg-[#ea6d06] dark:bg-[#d95f00] dark:hover:bg-[#ff851b] text-[#291002] dark:text-[#fff4e8] border-2 border-[#291002] dark:border-[#ff9b3d] ring-2 ring-[#291002] dark:ring-[#ff9b3d] ring-offset-1 ring-offset-[#ffd8b0] dark:ring-offset-[#3f1903]'
                        : 'backdrop-blur-xl bg-sky-500/90 hover:bg-sky-500 text-white shadow'
                    }`}
                  >
                    {isBroadcastRoom ? (
                      <Megaphone className="w-3.5 h-3.5" />
                    ) : (
                      <Send className="w-3.5 h-3.5" />
                    )}
                    <span className="hidden sm:inline">{isBroadcastRoom ? 'Broadcast' : 'Send'}</span>
                  </button>
                </form>
              )}
                </>
              )}
            </>
          )}
        </section>
      </div>

      {showShareMap && selectedRoom && (
        <ShareMapModal
          onClose={() => setShowShareMap(false)}
          onSend={async (map, caption) => {
            await sendChatMessage(selectedRoom.id, {
              senderId: myId,
              senderName: myName,
              senderAvatarJson: JSON.stringify(avatar),
              text: caption,
              type: 'map_share',
              mapId: map.id,
              mapTitle: map.title,
              mapAuthor: map.authorName,
            });
          }}
        />
      )}

      <datalist id="chat-discover-users">
        {discoverableUsers.map((u) => (
          <option key={u.id} value={u.name} />
        ))}
      </datalist>

      {/* New Chat / Group Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-xl bg-slate-950/45">
          <form
            onSubmit={handleCreateRoom}
            className="w-full max-w-md rounded-3xl backdrop-blur-3xl bg-white/75 dark:bg-slate-900/80 border border-white/85 dark:border-white/20 p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-black">New Chat or Group</h2>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="p-2 rounded-2xl bg-white/40 dark:bg-white/10 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setIsGroupMode(false)}
                className={`py-2 rounded-2xl text-xs font-black border cursor-pointer ${
                  !isGroupMode
                    ? 'bg-sky-500/30 border-sky-400 text-sky-950 dark:text-white'
                    : 'bg-white/40 dark:bg-white/10 border-white/60 dark:border-white/15 opacity-75'
                }`}
              >
                Direct Chat
              </button>
              <button
                type="button"
                onClick={() => setIsGroupMode(true)}
                className={`py-2 rounded-2xl text-xs font-black border cursor-pointer ${
                  isGroupMode
                    ? 'bg-indigo-500/30 border-indigo-400 text-indigo-950 dark:text-white'
                    : 'bg-white/40 dark:bg-white/10 border-white/60 dark:border-white/15 opacity-75'
                }`}
              >
                Group Chat
              </button>
            </div>

            <div>
              <label className="text-[11px] font-black uppercase opacity-75 block mb-1">
                {isGroupMode ? 'Group Name' : 'Chat Label (Optional)'}
              </label>
              <input
                type="text"
                value={newRoomName}
                onChange={(e) => setNewRoomName(e.target.value)}
                placeholder={isGroupMode ? 'Squad Lobby' : 'Chat with friend'}
                className="w-full px-3.5 py-2 rounded-2xl backdrop-blur-xl bg-white/65 dark:bg-white/10 border border-white/75 dark:border-white/20 text-xs font-semibold focus:outline-none"
              />
            </div>

            <div className="space-y-2">
              <label className="text-[11px] font-black uppercase opacity-75 block">
                Add Members by Username
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={memberInput}
                  onChange={(e) => setMemberInput(e.target.value)}
                  list="chat-discover-users"
                  placeholder="Type player username..."
                  className="flex-1 px-3.5 py-2 rounded-2xl backdrop-blur-xl bg-white/65 dark:bg-white/10 border border-white/75 dark:border-white/20 text-xs font-semibold focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => handleAddMemberToDraft(memberInput)}
                  className="px-3.5 py-2 rounded-2xl bg-sky-500 text-white text-xs font-black cursor-pointer"
                >
                  Add
                </button>
              </div>

              {selectedMembers.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {selectedMembers.map((m) => (
                    <span
                      key={m}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl backdrop-blur-md bg-sky-500/20 border border-sky-400/50 text-xs font-bold"
                    >
                      <span>{m}</span>
                      {isBtUser(m) && <BtTag size="xs" />}
                      <button
                        type="button"
                        onClick={() =>
                          setSelectedMembers((prev) => prev.filter((x) => x !== m))
                        }
                        className="cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                </div>
              )}

              {discoverableUsers.length > 0 && (
                <div className="pt-1">
                  <p className="text-[10px] font-bold opacity-70 mb-1">Known Players</p>
                  <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto">
                    {discoverableUsers
                      .filter((u) => u.name.toLowerCase() !== myName.toLowerCase())
                      .slice(0, 18)
                      .map((u) => (
                        <button
                          key={u.id}
                          type="button"
                          onClick={() => handleAddMemberToDraft(u.name)}
                          className="inline-flex items-center gap-1.5 px-2 py-1 rounded-xl backdrop-blur-md bg-white/50 hover:bg-white/80 dark:bg-white/10 dark:hover:bg-white/20 border border-white/60 dark:border-white/15 text-[10px] font-bold cursor-pointer"
                        >
                          <AvatarRenderer avatar={resolveUserAvatar(u.name, undefined, u.id)} size={14} />
                          <span>+ {u.name}</span>
                          {isBtUser(u.name, u.id) && <BtTag size="xs" />}
                        </button>
                      ))}
                  </div>
                </div>
              )}
            </div>

            <button
              type="submit"
              disabled={creatingRoom}
              className="w-full py-2.5 rounded-2xl bg-sky-500 hover:bg-sky-400 text-white text-xs font-black shadow cursor-pointer disabled:opacity-60"
            >
              {creatingRoom ? 'Creating...' : 'Create Chat'}
            </button>
          </form>
        </div>
      )}

      {/* Quick Party Launcher Modal */}
      {showQuickPartyModal && selectedRoom && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-xl bg-slate-950/45">
          <div className="w-full max-w-md rounded-3xl backdrop-blur-3xl bg-white/75 dark:bg-slate-900/80 border border-white/85 dark:border-white/20 p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Gamepad2 className="w-5 h-5 text-emerald-500" />
                <h2 className="text-lg font-black">Launch Quick Party</h2>
              </div>
              <button
                type="button"
                onClick={() => setShowQuickPartyModal(false)}
                className="p-2 rounded-2xl bg-white/40 dark:bg-white/10 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs opacity-80">
              Starts a live party right now and drops a clickable invite card into{' '}
              <span className="font-black">{selectedRoom.name}</span>.
            </p>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setQuickPartyScope('online')}
                className={`py-2.5 px-3 rounded-2xl text-xs font-black border flex items-center justify-center gap-1.5 cursor-pointer ${
                  quickPartyScope === 'online'
                    ? 'bg-emerald-500/30 border-emerald-400'
                    : 'bg-white/40 dark:bg-white/10 border-white/60 dark:border-white/15 opacity-75'
                }`}
              >
                <Globe className="w-3.5 h-3.5" />
                <span>Online Party</span>
              </button>
              <button
                type="button"
                onClick={() => setQuickPartyScope('wifi')}
                className={`py-2.5 px-3 rounded-2xl text-xs font-black border flex items-center justify-center gap-1.5 cursor-pointer ${
                  quickPartyScope === 'wifi'
                    ? 'bg-sky-500/30 border-sky-400'
                    : 'bg-white/40 dark:bg-white/10 border-white/60 dark:border-white/15 opacity-75'
                }`}
              >
                <Wifi className="w-3.5 h-3.5" />
                <span>Rooms (Wi-Fi)</span>
              </button>
            </div>

            <div>
              <label className="text-[11px] font-black uppercase opacity-75 block mb-1">
                Starting Map
              </label>
              <select
                value={quickPartyMapId}
                onChange={(e) => setQuickPartyMapId(e.target.value)}
                className="w-full px-3 py-2 rounded-2xl backdrop-blur-xl bg-white/75 dark:bg-slate-900 border border-white/75 dark:border-white/20 text-xs font-bold"
              >
                {quickPartyMaps.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.title} ({m.theme || 'Grassland'})
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              disabled={launchingQuickParty}
              onClick={handleLaunchQuickParty}
              className="w-full py-3 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-white text-xs font-black shadow-lg flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              {launchingQuickParty ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Gamepad2 className="w-4 h-4" />
              )}
              <span>{launchingQuickParty ? 'Starting Party...' : 'Start & Post Party Invite'}</span>
            </button>
          </div>
        </div>
      )}

      {/* Blocked Players Modal */}
      {showBlockedModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-xl bg-slate-950/45">
          <div className="w-full max-w-md rounded-3xl backdrop-blur-3xl bg-white/75 dark:bg-slate-900/80 border border-white/85 dark:border-white/20 p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShieldBan className="w-5 h-5 text-rose-500" />
                <h2 className="text-lg font-black">Blocked Players</h2>
              </div>
              <button
                type="button"
                onClick={() => setShowBlockedModal(false)}
                className="p-2 rounded-2xl bg-white/40 dark:bg-white/10 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {blockedUsers.length === 0 ? (
              <p className="text-xs opacity-75 py-4 text-center">
                No players blocked. You can block incoming chat requests or active chats anytime.
              </p>
            ) : (
              <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                {blockedUsers.map((bu) => (
                  <div
                    key={`${bu.name}_${bu.id || ''}`}
                    className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-2xl backdrop-blur-xl bg-white/55 dark:bg-white/10 border border-white/70 dark:border-white/15"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-black truncate">{bu.name}</div>
                      <div className="text-[10px] opacity-70">
                        Blocked {formatChatDateTime(bu.blockedAt)}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        sounds.playClick();
                        void unblockChatUser(bu.name, bu.id);
                      }}
                      className="px-3 py-1.5 rounded-xl backdrop-blur-md bg-sky-500/85 hover:bg-sky-500 text-white text-[11px] font-black cursor-pointer shrink-0"
                    >
                      Unblock
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </FullScreenGlassShell>
  );
};
