import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  HelpCircle,
  Loader2,
  MessageSquare,
  Plus,
  RotateCcw,
  Search,
  Send,
  X,
} from 'lucide-react';
import { FullScreenGlassShell } from './FullScreenGlassShell';
import { AvatarRenderer } from './AvatarRenderer';
import { BtTag, OfficialTag } from './OfficialTag';
import { isBtUser, isOfficialCubioUser } from '../services/cubioService';
import { sounds } from '../services/sound';
import {
  FORUM_ANSWER_MAX,
  FORUM_BODY_MAX,
  FORUM_TITLE_MAX,
  ForumAnswer,
  ForumPost,
  ForumPostStatus,
  createForumQuestion,
  getCurrentForumActor,
  isMyForumPost,
  parseForumAvatar,
  postForumAnswer,
  setForumQuestionStatus,
  subscribeForumAnswers,
  subscribeForumPosts,
} from '../services/forumService';

interface ForumsViewProps {
  onBack: () => void;
}

function formatForumTime(iso?: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleString([], {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

const glassCardClass =
  'rounded-3xl backdrop-blur-2xl bg-[#ffd9b3]/80 dark:bg-[#3b1803]/70 border border-[#ffaa55]/60 dark:border-[#9e4708]/50 shadow-lg';
const glassRowClass =
  'rounded-2xl backdrop-blur-xl bg-white/50 dark:bg-[#291002]/70 border border-white/65 dark:border-[#9e4708]/50';
const glassInputClass =
  'w-full px-4 py-2.5 rounded-2xl backdrop-blur-xl bg-white/65 dark:bg-[#291002]/80 border border-white/75 dark:border-[#9e4708]/55 text-sm font-semibold text-[#291002] dark:text-[#fff4e6] placeholder:text-[#291002]/45 dark:placeholder:text-[#fff4e6]/45 outline-none focus:border-[#ff9429] transition';
const primaryBtnClass =
  'backdrop-blur-2xl bg-[#ff9429]/75 hover:bg-[#ffa64d]/90 dark:bg-[#cc5c00]/75 dark:hover:bg-[#e06600]/90 border border-white/55 dark:border-[#ffae52]/40 text-white dark:text-[#fff4e8] font-semibold shadow-md transition cursor-pointer disabled:opacity-50';
const secondaryBtnClass =
  'backdrop-blur-2xl bg-white/35 hover:bg-white/50 dark:bg-white/[0.1] dark:hover:bg-white/[0.18] border border-white/60 dark:border-white/20 text-[#291002] dark:text-[#fff4e8] font-semibold shadow-sm transition cursor-pointer disabled:opacity-50';

export const ForumsView: React.FC<ForumsViewProps> = ({ onBack }) => {
  const actor = useMemo(() => getCurrentForumActor(), []);
  const [posts, setPosts] = useState<ForumPost[]>([]);
  const [loadingPosts, setLoadingPosts] = useState(true);
  const [filterStatus, setFilterStatus] = useState<'all' | ForumPostStatus>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Composer state
  const [showAskForm, setShowAskForm] = useState(false);
  const [titleInput, setTitleInput] = useState('');
  const [bodyInput, setBodyInput] = useState('');
  const [creatingPost, setCreatingPost] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Selected thread state
  const [selectedPostId, setSelectedPostId] = useState<string | null>(null);
  const [answers, setAnswers] = useState<ForumAnswer[]>([]);
  const [loadingAnswers, setLoadingAnswers] = useState(false);
  const [answerInput, setAnswerInput] = useState('');
  const [postingAnswer, setPostingAnswer] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [threadError, setThreadError] = useState<string | null>(null);

  useEffect(() => {
    setLoadingPosts(true);
    const unsub = subscribeForumPosts(
      (rows) => {
        setPosts(rows);
        setLoadingPosts(false);
      },
      () => {
        setLoadingPosts(false);
      }
    );
    return () => unsub();
  }, []);

  const selectedPost = useMemo(
    () => (selectedPostId ? posts.find((p) => p.id === selectedPostId) || null : null),
    [posts, selectedPostId]
  );

  useEffect(() => {
    if (!selectedPostId) {
      setAnswers([]);
      setLoadingAnswers(false);
      return;
    }
    setLoadingAnswers(true);
    setThreadError(null);
    const unsub = subscribeForumAnswers(
      selectedPostId,
      (rows) => {
        setAnswers(rows);
        setLoadingAnswers(false);
      },
      () => {
        setLoadingAnswers(false);
      }
    );
    return () => unsub();
  }, [selectedPostId]);

  const filteredPosts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return posts.filter((p) => {
      if (filterStatus !== 'all' && p.status !== filterStatus) return false;
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        p.body.toLowerCase().includes(q) ||
        p.authorName.toLowerCase().includes(q)
      );
    });
  }, [posts, filterStatus, searchQuery]);

  const openCount = useMemo(() => posts.filter((p) => p.status === 'open').length, [posts]);
  const completedCount = useMemo(
    () => posts.filter((p) => p.status === 'completed').length,
    [posts]
  );

  const handleCreateQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (creatingPost) return;
    setFormError(null);
    setCreatingPost(true);
    sounds.playClick();
    try {
      const created = await createForumQuestion({ title: titleInput, body: bodyInput });
      sounds.playCheckpoint();
      setTitleInput('');
      setBodyInput('');
      setShowAskForm(false);
      setSelectedPostId(created.id);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to post question.');
    } finally {
      setCreatingPost(false);
    }
  };

  const handlePostAnswer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPost || postingAnswer) return;
    setThreadError(null);
    setPostingAnswer(true);
    sounds.playClick();
    try {
      await postForumAnswer(selectedPost.id, answerInput);
      sounds.playCoin();
      setAnswerInput('');
    } catch (err) {
      setThreadError(err instanceof Error ? err.message : 'Failed to post answer.');
    } finally {
      setPostingAnswer(false);
    }
  };

  const handleToggleComplete = async () => {
    if (!selectedPost || updatingStatus) return;
    setThreadError(null);
    setUpdatingStatus(true);
    sounds.playClick();
    try {
      const nextStatus: ForumPostStatus =
        selectedPost.status === 'completed' ? 'open' : 'completed';
      await setForumQuestionStatus(selectedPost, nextStatus);
      if (nextStatus === 'completed') {
        sounds.playVictory();
      }
    } catch (err) {
      setThreadError(err instanceof Error ? err.message : 'Failed to update question status.');
    } finally {
      setUpdatingStatus(false);
    }
  };

  const renderAuthorBadge = (authorName: string) => (
    <span className="inline-flex items-center gap-1.5 min-w-0">
      <span className="font-bold text-xs truncate">{authorName}</span>
      {isOfficialCubioUser(authorName) && <OfficialTag size="xs" />}
      {isBtUser(authorName) && <BtTag size="xs" />}
    </span>
  );

  return (
    <FullScreenGlassShell
      title="Forums"
      subtitle="Ask questions, answer community posts, and mark yours complete"
      icon={<HelpCircle className="w-5 h-5 text-[#b34d00] dark:text-[#ffae52]" />}
      onBack={onBack}
      backLabel="Home"
      maxWidthClass="max-w-5xl"
      headerRight={
        <button
          type="button"
          onClick={() => {
            sounds.playClick();
            setSelectedPostId(null);
            setShowAskForm((prev) => !prev);
            setFormError(null);
          }}
          className={`px-4 py-2 rounded-2xl ${primaryBtnClass} text-xs flex items-center gap-1.5`}
        >
          {showAskForm ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
          <span>{showAskForm ? 'Close' : 'Ask Question'}</span>
        </button>
      }
    >
      <div className="space-y-5 text-[#291002] dark:text-[#fff4e6]">
        {/* Ask Question Composer */}
        {showAskForm && (
          <form onSubmit={handleCreateQuestion} className={`${glassCardClass} p-5 sm:p-6 space-y-4`}>
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#ffaa55]/45 dark:border-[#9e4708]/45">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-2xl backdrop-blur-xl bg-[#ffc285]/75 dark:bg-[#291002]/75 border border-[#ffaa55]/65 dark:border-[#9e4708]/50">
                  <AvatarRenderer avatar={actor.avatar} size={28} />
                </div>
                <div>
                  <h2 className="text-base font-black tracking-tight">Ask a Question</h2>
                  <p className="text-[11px] opacity-75">Posting as {actor.name}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  sounds.playClick();
                  setShowAskForm(false);
                }}
                className="p-2 rounded-2xl backdrop-blur-xl bg-white/50 hover:bg-white/75 dark:bg-[#291002]/70 dark:hover:bg-[#3b1803] border border-white/65 dark:border-[#9e4708]/50 cursor-pointer"
                aria-label="Close question form"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="forum-title"
                  className="text-xs font-black uppercase tracking-wider opacity-75"
                >
                  Question Title
                </label>
                <span className="text-[11px] opacity-65 font-semibold">
                  {titleInput.length}/{FORUM_TITLE_MAX}
                </span>
              </div>
              <input
                id="forum-title"
                type="text"
                value={titleInput}
                onChange={(e) => {
                  setTitleInput(e.target.value.slice(0, FORUM_TITLE_MAX));
                  if (formError) setFormError(null);
                }}
                placeholder="What do you need help with?"
                required
                className={glassInputClass}
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="forum-body"
                  className="text-xs font-black uppercase tracking-wider opacity-75"
                >
                  Details
                </label>
                <span className="text-[11px] opacity-65 font-semibold">
                  {bodyInput.length}/{FORUM_BODY_MAX}
                </span>
              </div>
              <textarea
                id="forum-body"
                rows={4}
                value={bodyInput}
                onChange={(e) => {
                  setBodyInput(e.target.value.slice(0, FORUM_BODY_MAX));
                  if (formError) setFormError(null);
                }}
                placeholder="Explain your question clearly so others can help..."
                required
                className={`${glassInputClass} resize-y min-h-[110px]`}
              />
            </div>

            {formError && (
              <div className="px-4 py-2.5 rounded-2xl backdrop-blur-xl bg-rose-500/20 border border-rose-400/50 text-xs font-bold text-rose-900 dark:text-rose-200">
                {formError}
              </div>
            )}

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  sounds.playClick();
                  setShowAskForm(false);
                }}
                className={`px-4 py-2.5 rounded-2xl ${secondaryBtnClass} text-xs`}
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={creatingPost || !titleInput.trim() || !bodyInput.trim()}
                className={`px-5 py-2.5 rounded-2xl ${primaryBtnClass} text-xs inline-flex items-center gap-2`}
              >
                {creatingPost ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Posting...</span>
                  </>
                ) : (
                  <>
                    <Send className="w-3.5 h-3.5" />
                    <span>Post Question</span>
                  </>
                )}
              </button>
            </div>
          </form>
        )}

        {/* Thread Detail View */}
        {selectedPost ? (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  sounds.playClick();
                  setSelectedPostId(null);
                }}
                className={`px-4 py-2 rounded-2xl ${secondaryBtnClass} text-xs inline-flex items-center gap-1.5`}
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>All Questions</span>
              </button>

              {isMyForumPost(selectedPost) && (
                <button
                  type="button"
                  disabled={updatingStatus}
                  onClick={handleToggleComplete}
                  className={`px-4 py-2 rounded-2xl text-xs font-bold inline-flex items-center gap-1.5 shadow-sm transition cursor-pointer disabled:opacity-50 ${
                    selectedPost.status === 'completed'
                      ? secondaryBtnClass
                      : 'backdrop-blur-xl bg-emerald-600 hover:bg-emerald-500 border border-emerald-300/60 text-white'
                  }`}
                >
                  {updatingStatus ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : selectedPost.status === 'completed' ? (
                    <RotateCcw className="w-3.5 h-3.5" />
                  ) : (
                    <CheckCircle2 className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {selectedPost.status === 'completed' ? 'Reopen Question' : 'Mark as Complete'}
                  </span>
                </button>
              )}
            </div>

            {/* Question Card */}
            <div className={`${glassCardClass} p-5 sm:p-6 space-y-4`}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="p-2 rounded-2xl backdrop-blur-xl bg-[#ffc285]/75 dark:bg-[#291002]/75 border border-[#ffaa55]/65 dark:border-[#9e4708]/50 shrink-0">
                    <AvatarRenderer
                      avatar={parseForumAvatar(selectedPost.authorAvatarJson, selectedPost.authorName)}
                      size={36}
                    />
                  </div>
                  <div className="min-w-0">
                    {renderAuthorBadge(selectedPost.authorName)}
                    <div className="text-[11px] opacity-70 flex items-center gap-1.5 mt-0.5">
                      <Clock className="w-3 h-3" />
                      <span>{formatForumTime(selectedPost.createdAt)}</span>
                    </div>
                  </div>
                </div>

                <span
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs font-black backdrop-blur-md border shrink-0 ${
                    selectedPost.status === 'completed'
                      ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-900 dark:text-emerald-200'
                      : 'bg-[#ffa64d]/35 dark:bg-[#5c2705]/70 border-[#ff9429]/55 dark:border-[#9e4708]/55 text-[#291002] dark:text-[#ffae52]'
                  }`}
                >
                  {selectedPost.status === 'completed' ? (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Complete</span>
                    </>
                  ) : (
                    <>
                      <HelpCircle className="w-3.5 h-3.5" />
                      <span>Open</span>
                    </>
                  )}
                </span>
              </div>

              <div className="space-y-2">
                <h2 className="text-lg sm:text-xl font-black tracking-tight break-words">
                  {selectedPost.title}
                </h2>
                <p className="text-sm leading-relaxed whitespace-pre-wrap break-words opacity-90">
                  {selectedPost.body}
                </p>
              </div>
            </div>

            {threadError && (
              <div className="px-4 py-2.5 rounded-2xl backdrop-blur-xl bg-rose-500/20 border border-rose-400/50 text-xs font-bold text-rose-900 dark:text-rose-200">
                {threadError}
              </div>
            )}

            {/* Answers Section */}
            <div className={`${glassCardClass} p-5 sm:p-6 space-y-4`}>
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#ffaa55]/45 dark:border-[#9e4708]/45">
                <div className="flex items-center gap-2 text-sm font-black">
                  <MessageSquare className="w-4 h-4 text-[#b34d00] dark:text-[#ffae52]" />
                  <span>Answers ({answers.length})</span>
                </div>
                {selectedPost.status === 'completed' && (
                  <span className="text-[11px] font-bold text-emerald-800 dark:text-emerald-200">
                    Marked complete by creator
                  </span>
                )}
              </div>

              {loadingAnswers ? (
                <div className="py-8 flex items-center justify-center gap-2 text-xs font-semibold opacity-75">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Loading answers...</span>
                </div>
              ) : answers.length === 0 ? (
                <div className={`${glassRowClass} p-6 text-center text-xs font-semibold opacity-75`}>
                  No answers yet. Be the first to answer below.
                </div>
              ) : (
                <div className="space-y-3">
                  {answers.map((ans) => (
                    <div key={ans.id} className={`${glassRowClass} p-4 space-y-2.5`}>
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="p-1.5 rounded-xl backdrop-blur-xl bg-[#ffc285]/70 dark:bg-[#3b1803]/75 border border-[#ffaa55]/55 dark:border-[#9e4708]/50 shrink-0">
                            <AvatarRenderer
                              avatar={parseForumAvatar(ans.authorAvatarJson, ans.authorName)}
                              size={26}
                            />
                          </div>
                          {renderAuthorBadge(ans.authorName)}
                        </div>
                        <span className="text-[11px] opacity-65 shrink-0">
                          {formatForumTime(ans.createdAt)}
                        </span>
                      </div>
                      <p className="text-xs sm:text-sm leading-relaxed whitespace-pre-wrap break-words opacity-90">
                        {ans.body}
                      </p>
                    </div>
                  ))}
                </div>
              )}

              {/* Answer Composer */}
              <form
                onSubmit={handlePostAnswer}
                className="pt-3 border-t border-[#ffaa55]/45 dark:border-[#9e4708]/45 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="forum-answer-input"
                    className="text-xs font-black uppercase tracking-wider opacity-75"
                  >
                    Your Answer (as {actor.name})
                  </label>
                  <span className="text-[11px] opacity-65 font-semibold">
                    {answerInput.length}/{FORUM_ANSWER_MAX}
                  </span>
                </div>
                <textarea
                  id="forum-answer-input"
                  rows={3}
                  value={answerInput}
                  onChange={(e) => {
                    setAnswerInput(e.target.value.slice(0, FORUM_ANSWER_MAX));
                    if (threadError) setThreadError(null);
                  }}
                  placeholder="Write a helpful answer..."
                  required
                  className={`${glassInputClass} resize-y min-h-[88px]`}
                />
                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={postingAnswer || !answerInput.trim()}
                    className={`px-5 py-2.5 rounded-2xl ${primaryBtnClass} text-xs inline-flex items-center gap-2`}
                  >
                    {postingAnswer ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Posting...</span>
                      </>
                    ) : (
                      <>
                        <Send className="w-3.5 h-3.5" />
                        <span>Post Answer</span>
                      </>
                    )}
                  </button>
                </div>
              </form>
            </div>
          </div>
        ) : (
          /* Question List View */
          <div className="space-y-4">
            {/* Search & Status Filter Bar */}
            <div className={`${glassCardClass} p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3`}>
              <div className="relative flex-1 min-w-0">
                <Search className="w-4 h-4 opacity-55 absolute left-3.5 top-3" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search forum questions..."
                  className={`${glassInputClass} pl-10`}
                />
              </div>

              <div className="flex items-center gap-1.5 p-1 rounded-2xl backdrop-blur-xl bg-white/45 dark:bg-[#291002]/65 border border-white/65 dark:border-[#9e4708]/50 shrink-0">
                {(
                  [
                    { id: 'all', label: `All (${posts.length})` },
                    { id: 'open', label: `Open (${openCount})` },
                    { id: 'completed', label: `Complete (${completedCount})` },
                  ] as const
                ).map((tab) => {
                  const active = filterStatus === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => {
                        sounds.playClick();
                        setFilterStatus(tab.id);
                      }}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                        active
                          ? primaryBtnClass
                          : 'opacity-75 hover:opacity-100 hover:bg-white/40 dark:hover:bg-white/10'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {loadingPosts ? (
              <div className={`${glassCardClass} py-14 flex items-center justify-center gap-2 text-xs font-semibold opacity-75`}>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Loading questions...</span>
              </div>
            ) : filteredPosts.length === 0 ? (
              <div className={`${glassCardClass} p-10 text-center space-y-3`}>
                <HelpCircle className="w-9 h-9 mx-auto text-[#b34d00] dark:text-[#ffae52] opacity-80" />
                <div className="space-y-1">
                  <p className="text-base font-black">No forum questions found</p>
                  <p className="text-xs opacity-75">
                    {searchQuery.trim()
                      ? 'Try another search term or clear your filter.'
                      : 'Ask the first question to get started.'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    sounds.playClick();
                    setShowAskForm(true);
                  }}
                  className={`px-5 py-2.5 rounded-2xl ${primaryBtnClass} text-xs inline-flex items-center gap-1.5`}
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Ask Question</span>
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {filteredPosts.map((post) => {
                  const isMine = isMyForumPost(post);
                  return (
                    <button
                      key={post.id}
                      type="button"
                      onClick={() => {
                        sounds.playClick();
                        setSelectedPostId(post.id);
                      }}
                      className={`w-full text-left ${glassCardClass} hover:bg-[#ffd9b3]/95 dark:hover:bg-[#4d2004]/80 p-4 sm:p-5 transition cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-4`}
                    >
                      <div className="flex items-start gap-3.5 min-w-0 flex-1">
                        <div className="p-2 rounded-2xl backdrop-blur-xl bg-[#ffc285]/75 dark:bg-[#291002]/75 border border-[#ffaa55]/65 dark:border-[#9e4708]/50 shrink-0">
                          <AvatarRenderer
                            avatar={parseForumAvatar(post.authorAvatarJson, post.authorName)}
                            size={34}
                          />
                        </div>

                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-xl text-[10px] font-black uppercase tracking-wider backdrop-blur-md border ${
                                post.status === 'completed'
                                  ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-900 dark:text-emerald-200'
                                  : 'bg-[#ffa64d]/35 dark:bg-[#5c2705]/70 border-[#ff9429]/55 dark:border-[#9e4708]/55 text-[#291002] dark:text-[#ffae52]'
                              }`}
                            >
                              {post.status === 'completed' ? (
                                <>
                                  <CheckCircle2 className="w-3 h-3" />
                                  <span>Complete</span>
                                </>
                              ) : (
                                <>
                                  <HelpCircle className="w-3 h-3" />
                                  <span>Open</span>
                                </>
                              )}
                            </span>
                            {isMine && (
                              <span className="px-2 py-0.5 rounded-xl backdrop-blur-md bg-white/55 dark:bg-[#291002]/75 border border-white/65 dark:border-[#9e4708]/50 text-[10px] font-bold">
                                Yours
                              </span>
                            )}
                            <span className="text-sm sm:text-base font-black tracking-tight truncate">
                              {post.title}
                            </span>
                          </div>

                          <p className="text-xs opacity-75 line-clamp-2 break-words">
                            {post.body}
                          </p>

                          <div className="flex flex-wrap items-center gap-3 pt-1 text-[11px] opacity-75">
                            {renderAuthorBadge(post.authorName)}
                            <span>{formatForumTime(post.createdAt)}</span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                        <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl backdrop-blur-xl bg-white/55 dark:bg-[#291002]/75 border border-white/65 dark:border-[#9e4708]/50 text-xs font-bold">
                          <MessageSquare className="w-3.5 h-3.5 text-[#b34d00] dark:text-[#ffae52]" />
                          <span>
                            {post.answerCount || 0}{' '}
                            {(post.answerCount || 0) === 1 ? 'answer' : 'answers'}
                          </span>
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </FullScreenGlassShell>
  );
};
