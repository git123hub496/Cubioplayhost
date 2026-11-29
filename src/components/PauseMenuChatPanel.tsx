import React, { useEffect, useMemo, useRef, useState } from 'react';
import { MapPin, MessageSquare, Send, Users } from 'lucide-react';
import { AvatarConfig, ChatMessage, ChatRoom } from '../types';
import {
  fetchDiscoverablePlayers,
  parseAvatarJsonSafe,
  sendChatMessage,
  subscribeChatMessages,
  subscribeChatRooms,
} from '../services/chatService';
import {
  markChatRoomRead,
  setActiveOpenChatRoomId,
  subscribeChatUnreadState,
} from '../services/chatNotificationService';
import { getMyCreatorId } from '../services/mapStorage';
import { AvatarRenderer } from './AvatarRenderer';
import { MapPreviewCard, ReactionBar, ShareMapModal, extractMapIds } from './ChatExtras';
import { sounds } from '../services/sound';

interface PauseMenuChatPanelProps {
  avatar: AvatarConfig;
  initialRoomId?: string | null;
}

export const PauseMenuChatPanel: React.FC<PauseMenuChatPanelProps> = ({
  avatar,
  initialRoomId,
}) => {
  const myId = getMyCreatorId();
  const myName = (avatar.name || 'Player').trim() || 'Player';

  const [rooms, setRooms] = useState<ChatRoom[]>([]);
  const [selectedRoomId, setSelectedRoomId] = useState<string>(initialRoomId || '');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [unreadByRoom, setUnreadByRoom] = useState<Record<string, number>>({});
  const [draftReply, setDraftReply] = useState('');
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [showShareMap, setShowShareMap] = useState(false);
  const [discoverableUsers, setDiscoverableUsers] = useState<
    Array<{ id: string; name: string; avatar?: AvatarConfig | null }>
  >([]);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const unreadRef = useRef<Record<string, number>>({});
  unreadRef.current = unreadByRoom;

  useEffect(() => {
    fetchDiscoverablePlayers().then(setDiscoverableUsers).catch(() => {});
  }, []);

  useEffect(() => {
    return subscribeChatUnreadState((state) => {
      setUnreadByRoom(state.byRoom);
    });
  }, []);

  useEffect(() => {
    if (initialRoomId) {
      setSelectedRoomId(initialRoomId);
    }
  }, [initialRoomId]);

  useEffect(() => {
    return subscribeChatRooms(myId, myName, (nextRooms) => {
      setRooms(nextRooms);
      setSelectedRoomId((prev) => {
        if (prev && nextRooms.some((r) => r.id === prev)) return prev;
        if (initialRoomId && nextRooms.some((r) => r.id === initialRoomId)) {
          return initialRoomId;
        }
        const unreadRoom = nextRooms.find((r) => (unreadRef.current[r.id] || 0) > 0);
        if (unreadRoom) return unreadRoom.id;
        return nextRooms[0]?.id || '';
      });
    });
  }, [myId, myName, initialRoomId]);

  useEffect(() => {
    setActiveOpenChatRoomId(selectedRoomId || null);
    return () => {
      setActiveOpenChatRoomId(null);
    };
  }, [selectedRoomId]);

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

  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRoom || !draftReply.trim() || sending) return;
    setSending(true);
    setSendError(null);
    sounds.playClick();
    const text = draftReply.trim();
    try {
      setDraftReply('');
      await sendChatMessage(selectedRoom.id, {
        senderId: myId,
        senderName: myName,
        senderAvatarJson: JSON.stringify(avatar),
        text,
        type: 'text',
      });
    } catch (err) {
      setDraftReply(text);
      setSendError(err instanceof Error ? err.message : 'Message failed to send.');
    } finally {
      setSending(false);
    }
  };

  const formatTimestamp = (iso: string) => {
    try {
      const d = new Date(iso);
      if (Number.isNaN(d.getTime())) return '';
      return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } catch {
      return '';
    }
  };

  return (
    <aside
      onClick={(e) => e.stopPropagation()}
      className="w-full lg:w-[370px] xl:w-[410px] shrink-0 flex flex-col rounded-3xl backdrop-blur-2xl bg-white/[0.08] border border-white/20 shadow-2xl overflow-hidden text-white max-h-[520px]"
    >
      {/* Header */}
      <div className="px-4 py-3 border-b border-white/15 backdrop-blur-xl bg-white/[0.06] flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-8 h-8 rounded-2xl backdrop-blur-md bg-sky-500/25 border border-sky-300/40 flex items-center justify-center shrink-0">
            <MessageSquare className="w-4 h-4 text-sky-300" />
          </div>
          <div className="min-w-0">
            <div className="text-sm font-black tracking-tight truncate">Texts</div>
            <div className="text-[10px] text-slate-300 truncate">
              Read and reply without leaving the map
            </div>
          </div>
        </div>
        {selectedRoom && (
          <span className="px-2.5 py-1 rounded-xl backdrop-blur-md bg-white/10 border border-white/15 text-[10px] font-bold text-slate-200 flex items-center gap-1 shrink-0 max-w-[140px] truncate">
            <Users className="w-3 h-3 text-sky-300 shrink-0" />
            <span className="truncate">{selectedRoom.name}</span>
          </span>
        )}
      </div>

      {/* Room Switcher */}
      {rooms.length > 0 && (
        <div className="px-3 py-2 border-b border-white/15 backdrop-blur-xl bg-white/[0.04] flex items-center gap-1.5 overflow-x-auto">
          {rooms.map((room) => {
            const active = room.id === selectedRoomId;
            const unread = unreadByRoom[room.id] || 0;
            return (
              <button
                key={room.id}
                type="button"
                onClick={() => {
                  sounds.playClick();
                  setSelectedRoomId(room.id);
                }}
                className={`px-2.5 py-1.5 rounded-xl border text-[11px] font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition cursor-pointer backdrop-blur-md ${
                  active
                    ? 'bg-sky-500/35 border-sky-300/60 text-white shadow-sm'
                    : 'bg-white/[0.08] hover:bg-white/15 border-white/15 text-slate-200'
                }`}
              >
                <span className="max-w-[110px] truncate">{room.name}</span>
                {unread > 0 && (
                  <span className="px-1.5 py-0.5 rounded-md bg-sky-400 text-slate-950 text-[9px] font-black tabular-nums">
                    {unread}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}

      {/* Messages Feed */}
      <div className="flex-1 min-h-[210px] max-h-[310px] overflow-y-auto p-3.5 space-y-2.5">
        {rooms.length === 0 ? (
          <div className="h-full min-h-[180px] flex flex-col items-center justify-center text-center px-4 gap-2 text-slate-300">
            <MessageSquare className="w-7 h-7 text-sky-300/70" />
            <div className="text-xs font-bold text-white">No chats yet</div>
            <div className="text-[11px] text-slate-300">
              Start a conversation from Chat on the main screen to text while playing.
            </div>
          </div>
        ) : messages.length === 0 ? (
          <div className="h-full min-h-[180px] flex items-center justify-center text-xs font-semibold text-slate-300">
            No messages yet in this chat.
          </div>
        ) : (
          messages.map((msg) => {
            const isMine =
              msg.senderId === myId ||
              msg.senderName.trim().toLowerCase() === myName.toLowerCase();
            const senderAv = resolveUserAvatar(msg.senderName, msg.senderAvatarJson, msg.senderId);
            const timeLabel = formatTimestamp(msg.createdAt);

            return (
              <div
                key={msg.id}
                className={`flex items-end gap-2 ${isMine ? 'justify-end' : 'justify-start'}`}
              >
                {!isMine && (
                  <div className="shrink-0 mb-0.5">
                    <AvatarRenderer avatar={senderAv} size={22} />
                  </div>
                )}
                <div
                  className={`max-w-[80%] rounded-2xl backdrop-blur-xl px-3 py-2 border shadow-sm ${
                    isMine
                      ? 'bg-sky-500/30 border-sky-300/45 text-white'
                      : 'bg-white/12 border-white/20 text-slate-100'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-[9px] font-bold text-slate-200/80 mb-0.5">
                    <span className="truncate">{isMine ? 'You' : msg.senderName}</span>
                    {timeLabel && <span className="shrink-0 opacity-75">{timeLabel}</span>}
                  </div>
                  {msg.type === 'party_invite' && msg.partyCode ? (
                    <div className="text-xs font-semibold text-emerald-200 break-words">
                      Quick Party Invite ({msg.partyCode}): {msg.partyMapTitle || msg.text}
                    </div>
                  ) : (
                    <>
                      {msg.text && (
                        <div className="text-xs font-medium break-words whitespace-pre-wrap">
                          {msg.text}
                        </div>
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
                    </>
                  )}
                  <ReactionBar roomId={selectedRoom!.id} message={msg} myName={myName} />
                </div>
                {isMine && (
                  <div className="shrink-0 mb-0.5">
                    <AvatarRenderer avatar={senderAv} size={22} />
                  </div>
                )}
              </div>
            );
          })
        )}
        <div ref={messagesEndRef} />
      </div>

      {sendError && (
        <div className="px-3 py-1.5 text-[11px] font-bold text-rose-200 bg-rose-500/20 border-t border-rose-400/40">
          {sendError}
        </div>
      )}

      {/* Reply Box */}
      <form
        onSubmit={handleSendReply}
        className="p-3 border-t border-white/15 backdrop-blur-xl bg-white/[0.06] flex items-center gap-2"
      >
        <button
          type="button"
          disabled={!selectedRoom}
          onClick={() => {
            sounds.playClick();
            setShowShareMap(true);
          }}
          className="p-2 rounded-2xl backdrop-blur-md bg-emerald-500/80 hover:bg-emerald-400 border border-emerald-300/50 text-white cursor-pointer disabled:opacity-45 shrink-0"
          title="Share a map"
        >
          <MapPin className="w-3.5 h-3.5" />
        </button>
        <input
          type="text"
          value={draftReply}
          onChange={(e) => setDraftReply(e.target.value)}
          disabled={!selectedRoom || sending}
          placeholder={selectedRoom ? `Reply in ${selectedRoom.name}...` : 'Select a chat to reply'}
          className="flex-1 min-w-0 px-3 py-2 rounded-2xl backdrop-blur-md bg-white/10 border border-white/25 text-xs text-white placeholder-slate-300/75 focus:outline-none focus:border-sky-300/70 disabled:opacity-50"
        />
        <button
          type="submit"
          disabled={!selectedRoom || !draftReply.trim() || sending}
          className="px-3.5 py-2 rounded-2xl backdrop-blur-md bg-sky-500/80 hover:bg-sky-400/90 border border-sky-300/50 text-white text-xs font-black flex items-center gap-1.5 transition cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed shrink-0"
        >
          <Send className="w-3.5 h-3.5" />
          <span>Send</span>
        </button>
      </form>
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
    </aside>
  );
};
