import React, { useState } from 'react';
import {
  Bug,
  CheckCircle2,
  HelpCircle,
  Loader2,
  MessageSquare,
  Send,
  Sparkles,
  User,
} from 'lucide-react';
import { FullScreenGlassShell } from './FullScreenGlassShell';
import { getStoredAuthSession } from '../services/authService';
import { FeedbackCategory, submitFeedback } from '../services/feedbackService';
import { getMyProfile } from '../services/profileService';
import { sounds } from '../services/sound';

const glassCard =
  'rounded-3xl backdrop-blur-2xl bg-white/45 dark:bg-white/10 border border-white/75 dark:border-white/15 p-5 sm:p-7 shadow-xl';
const glassInput =
  'w-full px-4 py-3 rounded-2xl backdrop-blur-xl bg-white/55 dark:bg-slate-900/45 border border-white/75 dark:border-white/20 text-sm font-semibold outline-none focus:ring-2 focus:ring-sky-400 transition';

const CATEGORIES: Array<{
  id: FeedbackCategory;
  label: string;
  desc: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'Idea', label: 'Idea', desc: 'New feature or event', icon: Sparkles },
  { id: 'Bug', label: 'Bug', desc: 'Something broke', icon: Bug },
  { id: 'Gameplay', label: 'Gameplay', desc: 'Levels, pets, or maps', icon: MessageSquare },
  { id: 'Other', label: 'Other', desc: 'General message', icon: HelpCircle },
];

export const FeedbackView: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const session = getStoredAuthSession();
  const profile = getMyProfile();
  const activeName =
    (session?.authenticated && session.username) || profile?.name || 'Guest';

  const [category, setCategory] = useState<FeedbackCategory>('Idea');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [sentSuccess, setSentSuccess] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!message.trim()) {
      setErrorMsg('Please write your feedback before sending.');
      return;
    }
    sounds.playClick();
    setSending(true);
    setErrorMsg(null);
    try {
      await submitFeedback({ category, subject, message });
      sounds.playCheckpoint();
      setSubject('');
      setMessage('');
      setSentSuccess(true);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to send feedback.');
    } finally {
      setSending(false);
    }
  };

  return (
    <FullScreenGlassShell
      title="Feedback"
      subtitle="Send ideas, bug reports, or notes directly to Cubio"
      icon={<MessageSquare className="w-5 h-5" />}
      onBack={onBack}
      backLabel="Home"
    >
      <div className="max-w-2xl mx-auto space-y-4">
        {sentSuccess ? (
          <div className={glassCard + ' text-center space-y-4 py-8'}>
            <div className="w-14 h-14 mx-auto rounded-2xl backdrop-blur-xl bg-emerald-500/25 border border-emerald-300/60 flex items-center justify-center">
              <CheckCircle2 className="w-8 h-8 text-emerald-500 dark:text-emerald-300" />
            </div>
            <div className="space-y-1">
              <h2 className="text-xl font-black tracking-tight">Feedback Sent to Cubio</h2>
              <p className="text-xs sm:text-sm font-medium opacity-80">
                Your message was saved and delivered straight to Cubio at the Monitor.
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => {
                  sounds.playClick();
                  setSentSuccess(false);
                }}
                className="px-5 py-2.5 rounded-2xl backdrop-blur-xl bg-sky-500/85 hover:bg-sky-400 border border-white/60 text-white text-xs font-black shadow-md transition cursor-pointer"
              >
                Send Another Note
              </button>
              <button
                type="button"
                onClick={() => {
                  sounds.playClick();
                  onBack();
                }}
                className="px-5 py-2.5 rounded-2xl backdrop-blur-xl bg-white/55 hover:bg-white/75 dark:bg-white/10 dark:hover:bg-white/20 border border-white/70 dark:border-white/20 text-xs font-black transition cursor-pointer"
              >
                Back Home
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className={glassCard + ' space-y-5'}>
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/45 dark:border-white/15">
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-2xl backdrop-blur-xl bg-white/50 dark:bg-white/10 border border-white/65 dark:border-white/20 text-xs font-bold">
                <User className="w-3.5 h-3.5 opacity-75" />
                <span>Sending as {activeName}</span>
              </div>
              <span className="text-[11px] font-semibold opacity-70">
                Delivered to Cubio Monitor
              </span>
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-black uppercase tracking-wider opacity-75">
                Category
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {CATEGORIES.map((c) => {
                  const Icon = c.icon;
                  const active = category === c.id;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => {
                        sounds.playClick();
                        setCategory(c.id);
                      }}
                      className={`p-3 rounded-2xl backdrop-blur-xl border text-left transition cursor-pointer ${
                        active
                          ? 'bg-sky-500/85 border-sky-200 text-white shadow-md'
                          : 'bg-white/45 hover:bg-white/65 dark:bg-white/10 dark:hover:bg-white/15 border-white/65 dark:border-white/20'
                      }`}
                    >
                      <Icon className="w-4 h-4 mb-1.5" />
                      <div className="text-xs font-black">{c.label}</div>
                      <div className={`text-[10px] ${active ? 'text-sky-100' : 'opacity-65'}`}>
                        {c.desc}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="feedback-subject"
                className="block text-xs font-black uppercase tracking-wider opacity-75"
              >
                Title (Optional)
              </label>
              <input
                id="feedback-subject"
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value.slice(0, 140))}
                placeholder="Short summary of your feedback..."
                className={glassInput}
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="feedback-message"
                  className="block text-xs font-black uppercase tracking-wider opacity-75"
                >
                  Message
                </label>
                <span className="text-[11px] font-semibold opacity-65">
                  {message.length}/2000
                </span>
              </div>
              <textarea
                id="feedback-message"
                value={message}
                onChange={(e) => {
                  setMessage(e.target.value.slice(0, 2000));
                  if (errorMsg) setErrorMsg(null);
                }}
                rows={6}
                placeholder="Write what you would like Cubio to know..."
                className={glassInput + ' resize-y min-h-[140px]'}
              />
            </div>

            {errorMsg && (
              <div className="px-4 py-2.5 rounded-2xl backdrop-blur-xl bg-rose-500/20 border border-rose-300/60 text-xs font-black text-rose-700 dark:text-rose-200">
                {errorMsg}
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="submit"
                disabled={sending || !message.trim()}
                className="px-6 py-3 rounded-2xl backdrop-blur-xl bg-sky-500/90 hover:bg-sky-400 disabled:opacity-50 disabled:cursor-not-allowed border border-white/60 text-white text-sm font-black inline-flex items-center gap-2 shadow-lg transition cursor-pointer"
              >
                {sending ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Sending...</span>
                  </>
                ) : (
                  <>
                    <Send className="w-4 h-4" />
                    <span>Send Feedback</span>
                  </>
                )}
              </button>
            </div>
          </form>
        )}
      </div>
    </FullScreenGlassShell>
  );
};
