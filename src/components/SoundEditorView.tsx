import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  AvatarConfig,
  DrumInstrument,
  SoundEditorTrack,
  SynthWaveType,
} from '../types';
import { FullScreenGlassShell } from './FullScreenGlassShell';
import {
  BASS_NOTE_ROWS,
  DRUM_ROWS,
  LEAD_NOTE_ROWS,
  SYNTH_TONE_OPTIONS,
  compressRecordedVoiceBlob,
  musicPlayer,
} from '../services/musicEngine';
import {
  SOUND_EDITOR_TEMPLATES,
  createBlankSoundTrack,
  deleteSoundTrack,
  fetchMySoundTracks,
  generateSoundTrackId,
  normalizeSoundTrack,
  saveSoundTrack,
} from '../services/soundStorage';
import { getCurrentUsername, getMyCreatorId } from '../services/mapStorage';
import { isCensoredMapTitle } from '../services/profanityFilter';
import { sounds } from '../services/sound';
import {
  Check,
  Mic,
  Music,
  Play,
  Plus,
  RotateCcw,
  Save,
  Sliders,
  Square,
  Trash2,
  Volume2,
} from 'lucide-react';

interface SoundEditorViewProps {
  avatar: AvatarConfig;
  initialTrackId?: string | null;
  returnMapTitle?: string | null;
  onApplyToMap?: (track: SoundEditorTrack) => void;
  onBack: () => void;
}

const WAVE_OPTIONS: { id: SynthWaveType; label: string }[] = [
  { id: 'triangle', label: 'Triangle' },
  { id: 'square', label: 'Square' },
  { id: 'sine', label: 'Sine' },
  { id: 'sawtooth', label: 'Saw' },
];

export const SoundEditorView: React.FC<SoundEditorViewProps> = ({
  avatar,
  initialTrackId = null,
  returnMapTitle = null,
  onApplyToMap,
  onBack,
}) => {
  const [savedTracks, setSavedTracks] = useState<SoundEditorTrack[]>([]);
  const [loadingLibrary, setLoadingLibrary] = useState(true);
  const [track, setTrack] = useState<SoundEditorTrack>(() =>
    SOUND_EDITOR_TEMPLATES[1].build()
  );
  const [isPlaying, setIsPlaying] = useState(false);
  const [activeStep, setActiveStep] = useState<number>(-1);
  const [stepPage, setStepPage] = useState<0 | 1>(0);
  const [saving, setSaving] = useState(false);
  const [saveBanner, setSaveBanner] = useState<string | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [isRecordingVoice, setIsRecordingVoice] = useState(false);
  const [recordingSec, setRecordingSec] = useState(0);
  const [processingVoice, setProcessingVoice] = useState(false);

  const isDraggingRef = useRef<'add' | 'remove' | null>(null);
  const trackRef = useRef(track);
  trackRef.current = track;
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordStreamRef = useRef<MediaStream | null>(null);
  const recordTimerRef = useRef<number | null>(null);
  const recordAutoStopRef = useRef<number | null>(null);

  useEffect(() => {
    const stopDrag = () => {
      isDraggingRef.current = null;
    };
    window.addEventListener('pointerup', stopDrag);
    return () => {
      window.removeEventListener('pointerup', stopDrag);
      if (recordTimerRef.current !== null) window.clearInterval(recordTimerRef.current);
      if (recordAutoStopRef.current !== null) window.clearTimeout(recordAutoStopRef.current);
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        try {
          mediaRecorderRef.current.stop();
        } catch {}
      }
      if (recordStreamRef.current) {
        recordStreamRef.current.getTracks().forEach((t) => t.stop());
      }
      musicPlayer.stop();
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    setLoadingLibrary(true);
    fetchMySoundTracks()
      .then((list) => {
        if (cancelled) return;
        setSavedTracks(list);
        if (initialTrackId) {
          const matched = list.find((t) => t.id === initialTrackId);
          if (matched) {
            setTrack(normalizeSoundTrack(matched));
          }
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingLibrary(false);
      });
    return () => {
      cancelled = true;
    };
  }, [initialTrackId]);

  const updateTrackState = useCallback(
    (updater: (prev: SoundEditorTrack) => SoundEditorTrack) => {
      setTrack((prev) => {
        const next = updater(prev);
        if (isPlaying) {
          musicPlayer.updateLiveTrack(next);
        }
        return next;
      });
    },
    [isPlaying]
  );

  const handleTogglePlay = () => {
    sounds.playClick();
    if (isPlaying) {
      musicPlayer.stop();
      setIsPlaying(false);
      setActiveStep(-1);
      return;
    }
    setIsPlaying(true);
    musicPlayer.playTrack(trackRef.current, {
      volume: trackRef.current.volume ?? 0.72,
      loop: true,
      onStep: (s) => setActiveStep(s),
    });
  };

  const handleStopRecording = () => {
    if (recordTimerRef.current !== null) {
      window.clearInterval(recordTimerRef.current);
      recordTimerRef.current = null;
    }
    if (recordAutoStopRef.current !== null) {
      window.clearTimeout(recordAutoStopRef.current);
      recordAutoStopRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try {
        mediaRecorderRef.current.stop();
      } catch {}
    }
    setIsRecordingVoice(false);
  };

  const handleStartRecording = async () => {
    sounds.playClick();
    if (isRecordingVoice) {
      handleStopRecording();
      return;
    }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || typeof MediaRecorder === 'undefined') {
      setErrorBanner('Microphone recording is not supported in this browser.');
      return;
    }
    setErrorBanner(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      recordStreamRef.current = stream;
      const chunks: Blob[] = [];
      const recorder = new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunks.push(ev.data);
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        recordStreamRef.current = null;
        if (chunks.length === 0) return;
        setProcessingVoice(true);
        try {
          const blob = new Blob(chunks, { type: recorder.mimeType || 'audio/webm' });
          const { dataUrl, durationSec } = await compressRecordedVoiceBlob(blob);
          updateTrackState((prev) => ({
            ...prev,
            voiceClipDataUrl: dataUrl,
            voiceClipName: `Voice (${durationSec}s)`,
            voiceVolume: prev.voiceVolume ?? 0.9,
            voiceSteps:
              prev.voiceSteps && prev.voiceSteps.length === prev.stepsCount
                ? prev.voiceSteps
                : Array.from({ length: prev.stepsCount }, (_, idx) => idx === 0),
          }));
          setSaveBanner(`Recorded ${durationSec}s voice clip`);
          window.setTimeout(() => setSaveBanner(null), 2400);
        } catch (err) {
          setErrorBanner(
            err instanceof Error ? err.message : 'Could not process recorded voice audio.'
          );
        } finally {
          setProcessingVoice(false);
        }
      };

      setRecordingSec(0);
      setIsRecordingVoice(true);
      recorder.start();
      const startedAt = Date.now();
      recordTimerRef.current = window.setInterval(() => {
        setRecordingSec(Math.min(6, Math.round((Date.now() - startedAt) / 100) / 10));
      }, 100);
      recordAutoStopRef.current = window.setTimeout(() => {
        handleStopRecording();
      }, 6000);
    } catch {
      setErrorBanner('Microphone access was denied or unavailable.');
      setIsRecordingVoice(false);
    }
  };

  const handleStepsCountChange = (nextCount: 16 | 32) => {
    sounds.playClick();
    if (nextCount === 16) setStepPage(0);
    updateTrackState((prev) =>
      normalizeSoundTrack({
        ...prev,
        stepsCount: nextCount,
        leadNotes: Array.from({ length: nextCount }, (_, i) =>
          prev.leadNotes[i % prev.leadNotes.length] ?? null
        ),
        bassNotes: Array.from({ length: nextCount }, (_, i) =>
          prev.bassNotes[i % prev.bassNotes.length] ?? null
        ),
        ...(prev.voiceSteps
          ? {
              voiceSteps: Array.from({ length: nextCount }, (_, i) =>
                Boolean(prev.voiceSteps![i % prev.voiceSteps!.length])
              ),
            }
          : {}),
        drums: {
          kick: Array.from({ length: nextCount }, (_, i) =>
            Boolean(prev.drums.kick[i % prev.drums.kick.length])
          ),
          snare: Array.from({ length: nextCount }, (_, i) =>
            Boolean(prev.drums.snare[i % prev.drums.snare.length])
          ),
          hihat: Array.from({ length: nextCount }, (_, i) =>
            Boolean(prev.drums.hihat[i % prev.drums.hihat.length])
          ),
          clap: Array.from({ length: nextCount }, (_, i) =>
            Boolean(prev.drums.clap[i % prev.drums.clap.length])
          ),
        },
      })
    );
  };

  const toggleLeadCell = (stepIdx: number, note: string, mode?: 'add' | 'remove') => {
    const currentlyActive = trackRef.current.leadNotes[stepIdx] === note;
    const action = mode || (currentlyActive ? 'remove' : 'add');
    isDraggingRef.current = action;

    if (action === 'add' && !currentlyActive) {
      musicPlayer.previewNote(
        note,
        trackRef.current.leadWave,
        trackRef.current.volume ?? 0.65,
        trackRef.current.leadTone || 'synth'
      );
    }

    updateTrackState((prev) => {
      const nextLead = [...prev.leadNotes];
      nextLead[stepIdx] = action === 'add' ? note : currentlyActive ? null : nextLead[stepIdx];
      return { ...prev, leadNotes: nextLead };
    });
  };

  const toggleBassCell = (stepIdx: number, note: string, mode?: 'add' | 'remove') => {
    const currentlyActive = trackRef.current.bassNotes[stepIdx] === note;
    const action = mode || (currentlyActive ? 'remove' : 'add');
    isDraggingRef.current = action;

    if (action === 'add' && !currentlyActive) {
      musicPlayer.previewNote(
        note,
        trackRef.current.bassWave,
        trackRef.current.volume ?? 0.65,
        trackRef.current.bassTone || 'synth'
      );
    }

    updateTrackState((prev) => {
      const nextBass = [...prev.bassNotes];
      nextBass[stepIdx] = action === 'add' ? note : currentlyActive ? null : nextBass[stepIdx];
      return { ...prev, bassNotes: nextBass };
    });
  };

  const toggleDrumCell = (stepIdx: number, drum: DrumInstrument, mode?: 'add' | 'remove') => {
    const currentlyActive = Boolean(trackRef.current.drums[drum][stepIdx]);
    const action = mode || (currentlyActive ? 'remove' : 'add');
    isDraggingRef.current = action;

    if (action === 'add' && !currentlyActive) {
      musicPlayer.previewDrum(drum, trackRef.current.volume ?? 0.72);
    }

    updateTrackState((prev) => {
      const nextRow = [...prev.drums[drum]];
      nextRow[stepIdx] = action === 'add';
      return {
        ...prev,
        drums: {
          ...prev.drums,
          [drum]: nextRow,
        },
      };
    });
  };

  const handleSaveTrack = async (): Promise<SoundEditorTrack | null> => {
    const cleanTitle = (track.title || '').trim() || 'Untitled Beat';
    if (isCensoredMapTitle(cleanTitle)) {
      setErrorBanner('Please choose an appropriate title for your music track.');
      return null;
    }
    setErrorBanner(null);
    setSaving(true);
    try {
      const prepared: SoundEditorTrack = {
        ...track,
        title: cleanTitle,
        authorName: avatar.name || getCurrentUsername() || 'Creator',
        authorId: track.authorId || getMyCreatorId(),
      };
      const saved = await saveSoundTrack(prepared);
      setTrack(saved);
      setSavedTracks((prev) => {
        const filtered = prev.filter((item) => item.id !== saved.id);
        return [saved, ...filtered];
      });
      setSaveBanner('Saved to your Sound Editor library');
      window.setTimeout(() => setSaveBanner(null), 2600);
      return saved;
    } finally {
      setSaving(false);
    }
  };

  const handleApplyAndReturn = async () => {
    sounds.playClick();
    const saved = await handleSaveTrack();
    if (saved && onApplyToMap) {
      musicPlayer.stop();
      setIsPlaying(false);
      onApplyToMap(saved);
    }
  };

  const handleNewBlank = () => {
    sounds.playClick();
    const fresh = createBlankSoundTrack(`Beat ${savedTracks.length + 1}`, 16);
    setStepPage(0);
    setTrack(fresh);
    if (isPlaying) {
      musicPlayer.updateLiveTrack(fresh);
    }
  };

  const handleLoadTemplate = (templateId: string) => {
    const tpl = SOUND_EDITOR_TEMPLATES.find((t) => t.id === templateId);
    if (!tpl) return;
    sounds.playClick();
    const built = {
      ...tpl.build(),
      id: generateSoundTrackId(),
    };
    setStepPage(0);
    setTrack(built);
    if (isPlaying) {
      musicPlayer.updateLiveTrack(built);
    }
  };

  const handleDeleteSaved = async (targetId: string) => {
    sounds.playClick();
    await deleteSoundTrack(targetId);
    setSavedTracks((prev) => prev.filter((t) => t.id !== targetId));
    if (track.id === targetId) {
      handleNewBlank();
    }
  };

  const stepOffset = track.stepsCount === 32 && stepPage === 1 ? 16 : 0;
  const visibleStepIndices = Array.from({ length: 16 }, (_, i) => stepOffset + i);

  return (
    <FullScreenGlassShell
      title="Sound Editor"
      subtitle="Build custom melody, bassline, and drum loops for any Cubio map."
      icon={<Music className="w-5 h-5 text-violet-600 dark:text-violet-300" />}
      onBack={() => {
        musicPlayer.stop();
        onBack();
      }}
      backLabel={returnMapTitle ? `Back to ${returnMapTitle}` : 'Back to Home'}
      maxWidthClass="max-w-6xl"
      headerRight={
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleTogglePlay}
            className={`px-4 py-2 rounded-2xl backdrop-blur-xl border text-xs font-black flex items-center gap-1.5 shadow-md transition cursor-pointer ${
              isPlaying
                ? 'bg-rose-500/85 hover:bg-rose-500 border-rose-300/60 text-white'
                : 'bg-emerald-500/85 hover:bg-emerald-500 border-emerald-300/60 text-white'
            }`}
          >
            {isPlaying ? <Square className="w-3.5 h-3.5 fill-current" /> : <Play className="w-3.5 h-3.5 fill-current" />}
            <span>{isPlaying ? 'Stop' : 'Play Loop'}</span>
          </button>

          <button
            type="button"
            disabled={saving}
            onClick={() => {
              sounds.playClick();
              handleSaveTrack();
            }}
            className="px-4 py-2 rounded-2xl backdrop-blur-xl bg-white/60 hover:bg-white/85 dark:bg-white/15 dark:hover:bg-white/25 border border-white/80 dark:border-white/25 text-slate-900 dark:text-white text-xs font-black flex items-center gap-1.5 shadow-md transition cursor-pointer disabled:opacity-50"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{saving ? 'Saving...' : 'Save Track'}</span>
          </button>

          {onApplyToMap && (
            <button
              type="button"
              disabled={saving}
              onClick={handleApplyAndReturn}
              className="px-4 py-2 rounded-2xl backdrop-blur-xl bg-violet-600/85 hover:bg-violet-500 border border-violet-300/60 text-white text-xs font-black flex items-center gap-1.5 shadow-md transition cursor-pointer disabled:opacity-50"
            >
              <Check className="w-3.5 h-3.5" />
              <span>Use in Map</span>
            </button>
          )}
        </div>
      }
    >
      <div className="space-y-4">
        {saveBanner && (
          <div className="px-4 py-2.5 rounded-2xl backdrop-blur-xl bg-emerald-500/20 border border-emerald-400/50 text-emerald-950 dark:text-emerald-100 text-xs font-black flex items-center gap-2">
            <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-300 shrink-0" />
            <span>{saveBanner}</span>
          </div>
        )}
        {errorBanner && (
          <div className="px-4 py-2.5 rounded-2xl backdrop-blur-xl bg-rose-500/20 border border-rose-400/50 text-rose-950 dark:text-rose-100 text-xs font-black">
            {errorBanner}
          </div>
        )}

        {/* Top Studio Controls + Saved Tracks Library */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Track Properties & Transport */}
          <div className="lg:col-span-8 p-4 sm:p-5 rounded-3xl backdrop-blur-2xl bg-white/45 dark:bg-slate-900/50 border border-white/75 dark:border-white/20 shadow-xl space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex-1 min-w-[200px]">
                <label className="block text-[11px] font-black uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1">
                  Track Name
                </label>
                <input
                  type="text"
                  maxLength={50}
                  value={track.title}
                  onChange={(e) => {
                    const val = e.target.value;
                    setTrack((prev) => ({ ...prev, title: val }));
                  }}
                  placeholder="Enter track title..."
                  className="w-full px-3 py-2 rounded-2xl backdrop-blur-xl bg-white/65 dark:bg-slate-950/45 border border-white/80 dark:border-white/20 text-sm font-black text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-violet-400"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-4 sm:pt-5">
                <button
                  type="button"
                  onClick={handleNewBlank}
                  className="px-3 py-2 rounded-2xl backdrop-blur-xl bg-white/55 hover:bg-white/80 dark:bg-white/10 dark:hover:bg-white/20 border border-white/80 dark:border-white/20 text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>New Blank</span>
                </button>
                <select
                  value=""
                  onChange={(e) => {
                    if (e.target.value) handleLoadTemplate(e.target.value);
                  }}
                  className="px-3 py-2 rounded-2xl backdrop-blur-xl bg-white/55 dark:bg-slate-900/70 border border-white/80 dark:border-white/20 text-xs font-bold text-slate-900 dark:text-white focus:outline-none cursor-pointer"
                >
                  <option value="" disabled>
                    Load Starter Preset...
                  </option>
                  {SOUND_EDITOR_TEMPLATES.map((tpl) => (
                    <option key={tpl.id} value={tpl.id}>
                      {tpl.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Tempo, Steps Length, Volume */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="p-3 rounded-2xl backdrop-blur-xl bg-white/45 dark:bg-white/[0.06] border border-white/70 dark:border-white/15 space-y-1.5">
                <div className="flex items-center justify-between text-xs font-bold">
                  <span className="flex items-center gap-1.5 text-slate-700 dark:text-slate-200">
                    <Sliders className="w-3.5 h-3.5 text-violet-600 dark:text-violet-300" />
                    <span>Tempo</span>
                  </span>
                  <span className="font-mono tabular-nums font-black">{track.bpm} BPM</span>
                </div>
                <input
                  type="range"
                  min={70}
                  max={180}
                  step={2}
                  value={track.bpm}
                  onChange={(e) => {
                    const bpm = Number(e.target.value);
                    updateTrackState((prev) => ({ ...prev, bpm }));
                  }}
                  className="w-full accent-violet-500 cursor-pointer"
                />
              </div>

              <div className="p-3 rounded-2xl backdrop-blur-xl bg-white/45 dark:bg-white/[0.06] border border-white/70 dark:border-white/15 space-y-1.5">
                <div className="flex items-center justify-between text-xs font-bold">
                  <span className="text-slate-700 dark:text-slate-200">Loop Length</span>
                  <span className="font-mono tabular-nums font-black">{track.stepsCount} Steps</span>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {([16, 32] as const).map((cnt) => (
                    <button
                      key={cnt}
                      type="button"
                      onClick={() => handleStepsCountChange(cnt)}
                      className={`py-1 rounded-xl text-xs font-black border transition cursor-pointer ${
                        track.stepsCount === cnt
                          ? 'bg-violet-600/85 border-violet-300/60 text-white'
                          : 'bg-white/50 dark:bg-white/10 border-white/70 dark:border-white/15 text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      {cnt} Steps
                    </button>
                  ))}
                </div>
              </div>

              <div className="p-3 rounded-2xl backdrop-blur-xl bg-white/45 dark:bg-white/[0.06] border border-white/70 dark:border-white/15 space-y-1.5">
                <div className="flex items-center justify-between text-xs font-bold">
                  <span className="flex items-center gap-1.5 text-slate-700 dark:text-slate-200">
                    <Volume2 className="w-3.5 h-3.5 text-sky-600 dark:text-sky-300" />
                    <span>Volume</span>
                  </span>
                  <span className="font-mono tabular-nums font-black">
                    {Math.round((track.volume ?? 0.72) * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={15}
                  max={100}
                  step={5}
                  value={Math.round((track.volume ?? 0.72) * 100)}
                  onChange={(e) => {
                    const volume = Number(e.target.value) / 100;
                    musicPlayer.setVolume(volume);
                    updateTrackState((prev) => ({ ...prev, volume }));
                  }}
                  className="w-full accent-sky-500 cursor-pointer"
                />
              </div>
            </div>
          </div>

          {/* Saved Tracks Library */}
          <div className="lg:col-span-4 p-4 rounded-3xl backdrop-blur-2xl bg-white/45 dark:bg-slate-900/50 border border-white/75 dark:border-white/20 shadow-xl flex flex-col gap-2.5 max-h-56">
            <div className="flex items-center justify-between">
              <span className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-200">
                Your Saved Tracks
              </span>
              <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 tabular-nums">
                {savedTracks.length}
              </span>
            </div>

            {loadingLibrary ? (
              <div className="flex-1 flex items-center justify-center text-xs font-semibold opacity-70 py-4">
                Loading tracks...
              </div>
            ) : savedTracks.length === 0 ? (
              <div className="flex-1 flex items-center justify-center text-center text-xs opacity-70 px-2 py-4">
                No saved tracks yet. Build a beat below and click Save Track.
              </div>
            ) : (
              <div className="flex-1 overflow-y-auto space-y-1.5 pr-1">
                {savedTracks.map((item) => {
                  const selected = item.id === track.id;
                  return (
                    <div
                      key={item.id}
                      className={`flex items-center justify-between gap-2 px-3 py-2 rounded-2xl backdrop-blur-xl border transition ${
                        selected
                          ? 'bg-violet-500/25 border-violet-300/70 shadow-sm'
                          : 'bg-white/45 hover:bg-white/70 dark:bg-white/[0.06] dark:hover:bg-white/15 border-white/70 dark:border-white/15'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          sounds.playClick();
                          setStepPage(0);
                          const loaded = normalizeSoundTrack(item);
                          setTrack(loaded);
                          if (isPlaying) musicPlayer.updateLiveTrack(loaded);
                        }}
                        className="flex-1 min-w-0 text-left cursor-pointer"
                      >
                        <div className="text-xs font-black truncate">{item.title}</div>
                        <div className="text-[10px] opacity-75 tabular-nums">
                          {item.bpm} BPM · {item.stepsCount} steps
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteSaved(item.id)}
                        title="Delete Track"
                        className="p-1.5 rounded-xl hover:bg-rose-500/25 text-slate-500 hover:text-rose-600 dark:hover:text-rose-300 transition cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Page Switcher for 32-Step Tracks */}
        {track.stepsCount === 32 && (
          <div className="flex items-center justify-between px-4 py-2.5 rounded-2xl backdrop-blur-2xl bg-white/45 dark:bg-slate-900/50 border border-white/75 dark:border-white/20 shadow-md">
            <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
              Viewing Steps {stepOffset + 1} to {stepOffset + 16}
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  sounds.playClick();
                  setStepPage(0);
                }}
                className={`px-3 py-1 rounded-xl text-xs font-black border transition cursor-pointer ${
                  stepPage === 0
                    ? 'bg-violet-600/85 border-violet-300/60 text-white'
                    : 'bg-white/50 dark:bg-white/10 border-white/75 dark:border-white/20'
                }`}
              >
                Bar 1 (1-16)
              </button>
              <button
                type="button"
                onClick={() => {
                  sounds.playClick();
                  setStepPage(1);
                }}
                className={`px-3 py-1 rounded-xl text-xs font-black border transition cursor-pointer ${
                  stepPage === 1
                    ? 'bg-violet-600/85 border-violet-300/60 text-white'
                    : 'bg-white/50 dark:bg-white/10 border-white/75 dark:border-white/20'
                }`}
              >
                Bar 2 (17-32)
              </button>
            </div>
          </div>
        )}

        {/* Section 1: Lead Melody Sequencer */}
        <section className="p-4 sm:p-5 rounded-3xl backdrop-blur-2xl bg-white/45 dark:bg-slate-900/50 border border-white/75 dark:border-white/20 shadow-xl space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-black tracking-tight">Lead Melody</h2>
              <p className="text-[11px] opacity-75">
                Click or drag across notes to build the main tune
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex flex-wrap items-center gap-1 p-1 rounded-2xl backdrop-blur-xl bg-white/50 dark:bg-white/10 border border-white/75 dark:border-white/20">
                {SYNTH_TONE_OPTIONS.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    title={t.desc}
                    onClick={() => {
                      sounds.playClick();
                      updateTrackState((prev) => ({ ...prev, leadTone: t.id }));
                    }}
                    className={`px-2.5 py-1 rounded-xl text-[11px] font-bold transition cursor-pointer ${
                      (track.leadTone || 'synth') === t.id
                        ? 'bg-emerald-600 text-white shadow-sm'
                        : 'text-slate-700 dark:text-slate-200 hover:bg-white/50 dark:hover:bg-white/15'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
              {(track.leadTone || 'synth') === 'synth' || (track.leadTone || 'synth') === 'retro' ? (
                <div className="flex items-center gap-1 p-1 rounded-2xl backdrop-blur-xl bg-white/50 dark:bg-white/10 border border-white/75 dark:border-white/20">
                  {WAVE_OPTIONS.map((w) => (
                    <button
                      key={w.id}
                      type="button"
                      onClick={() => {
                        sounds.playClick();
                        updateTrackState((prev) => ({ ...prev, leadWave: w.id }));
                      }}
                      className={`px-2.5 py-1 rounded-xl text-[11px] font-bold transition cursor-pointer ${
                        track.leadWave === w.id
                          ? 'bg-sky-600 text-white shadow-sm'
                          : 'text-slate-700 dark:text-slate-200 hover:bg-white/50 dark:hover:bg-white/15'
                      }`}
                    >
                      {w.label}
                    </button>
                  ))}
                </div>
              ) : null}
              <button
                type="button"
                onClick={() => {
                  sounds.playClick();
                  updateTrackState((prev) => ({
                    ...prev,
                    leadNotes: prev.leadNotes.map(() => null),
                  }));
                }}
                className="px-2.5 py-1.5 rounded-xl backdrop-blur-xl bg-white/50 hover:bg-white/80 dark:bg-white/10 dark:hover:bg-white/20 border border-white/75 dark:border-white/20 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Clear Lead</span>
              </button>
            </div>
          </div>

          <div className="overflow-x-auto pb-1">
            <div className="min-w-[680px] space-y-1">
              {/* Step numbers */}
              <div className="grid grid-cols-[56px_repeat(16,minmax(0,1fr))] gap-1 text-center text-[10px] font-mono tabular-nums opacity-70 pb-0.5">
                <span />
                {visibleStepIndices.map((stepIdx) => (
                  <span
                    key={stepIdx}
                    className={`rounded-md py-0.5 ${
                      activeStep === stepIdx
                        ? 'bg-emerald-500/35 text-emerald-950 dark:text-emerald-100 font-black opacity-100'
                        : stepIdx % 4 === 0
                        ? 'font-black'
                        : ''
                    }`}
                  >
                    {stepIdx + 1}
                  </span>
                ))}
              </div>

              {LEAD_NOTE_ROWS.map((note) => (
                <div
                  key={note}
                  className="grid grid-cols-[56px_repeat(16,minmax(0,1fr))] gap-1 items-center"
                >
                  <button
                    type="button"
                    onClick={() =>
                      musicPlayer.previewNote(
                        note,
                        track.leadWave,
                        track.volume ?? 0.65,
                        track.leadTone || 'synth'
                      )
                    }
                    className="text-right pr-2 text-[11px] font-mono font-bold text-slate-700 dark:text-slate-200 hover:text-sky-600 dark:hover:text-sky-300 cursor-pointer"
                  >
                    {note}
                  </button>
                  {visibleStepIndices.map((stepIdx) => {
                    const active = track.leadNotes[stepIdx] === note;
                    const isHead = activeStep === stepIdx;
                    const beatDivider = stepIdx % 4 === 0;
                    return (
                      <button
                        key={stepIdx}
                        type="button"
                        onPointerDown={() => toggleLeadCell(stepIdx, note)}
                        onPointerEnter={() => {
                          if (isDraggingRef.current) {
                            toggleLeadCell(stepIdx, note, isDraggingRef.current);
                          }
                        }}
                        aria-label={`Lead ${note} step ${stepIdx + 1}`}
                        className={`h-7 rounded-lg backdrop-blur-md border transition cursor-pointer ${
                          active
                            ? isHead
                              ? 'bg-emerald-400 border-white shadow-md scale-[1.03]'
                              : 'bg-sky-500/80 hover:bg-sky-500 border-sky-200/80 shadow-sm'
                            : isHead
                            ? 'bg-emerald-400/25 border-emerald-300/60'
                            : beatDivider
                            ? 'bg-white/55 hover:bg-white/80 dark:bg-white/[0.12] dark:hover:bg-white/25 border-white/75 dark:border-white/20'
                            : 'bg-white/30 hover:bg-white/60 dark:bg-white/[0.05] dark:hover:bg-white/15 border-white/50 dark:border-white/10'
                        }`}
                      />
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Section 2: Bassline Sequencer */}
        <section className="p-4 sm:p-5 rounded-3xl backdrop-blur-2xl bg-white/45 dark:bg-slate-900/50 border border-white/75 dark:border-white/20 shadow-xl space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-black tracking-tight">Bassline</h2>
              <p className="text-[11px] opacity-75">
                Low groove notes that anchor the rhythm
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex flex-wrap items-center gap-1 p-1 rounded-2xl backdrop-blur-xl bg-white/50 dark:bg-white/10 border border-white/75 dark:border-white/20">
                {SYNTH_TONE_OPTIONS.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    title={t.desc}
                    onClick={() => {
                      sounds.playClick();
                      updateTrackState((prev) => ({ ...prev, bassTone: t.id }));
                    }}
                    className={`px-2.5 py-1 rounded-xl text-[11px] font-bold transition cursor-pointer ${
                      (track.bassTone || 'synth') === t.id
                        ? 'bg-emerald-600 text-white shadow-sm'
                        : 'text-slate-700 dark:text-slate-200 hover:bg-white/50 dark:hover:bg-white/15'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
              {(track.bassTone || 'synth') === 'synth' || (track.bassTone || 'synth') === 'retro' ? (
                <div className="flex items-center gap-1 p-1 rounded-2xl backdrop-blur-xl bg-white/50 dark:bg-white/10 border border-white/75 dark:border-white/20">
                  {WAVE_OPTIONS.map((w) => (
                    <button
                      key={w.id}
                      type="button"
                      onClick={() => {
                        sounds.playClick();
                        updateTrackState((prev) => ({ ...prev, bassWave: w.id }));
                      }}
                      className={`px-2.5 py-1 rounded-xl text-[11px] font-bold transition cursor-pointer ${
                        track.bassWave === w.id
                          ? 'bg-violet-600 text-white shadow-sm'
                          : 'text-slate-700 dark:text-slate-200 hover:bg-white/50 dark:hover:bg-white/15'
                      }`}
                    >
                      {w.label}
                    </button>
                  ))}
                </div>
              ) : null}
              <button
                type="button"
                onClick={() => {
                  sounds.playClick();
                  updateTrackState((prev) => ({
                    ...prev,
                    bassNotes: prev.bassNotes.map(() => null),
                  }));
                }}
                className="px-2.5 py-1.5 rounded-xl backdrop-blur-xl bg-white/50 hover:bg-white/80 dark:bg-white/10 dark:hover:bg-white/20 border border-white/75 dark:border-white/20 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Clear Bass</span>
              </button>
            </div>
          </div>

          <div className="overflow-x-auto pb-1">
            <div className="min-w-[680px] space-y-1">
              {BASS_NOTE_ROWS.map((note) => (
                <div
                  key={note}
                  className="grid grid-cols-[56px_repeat(16,minmax(0,1fr))] gap-1 items-center"
                >
                  <button
                    type="button"
                    onClick={() =>
                      musicPlayer.previewNote(
                        note,
                        track.bassWave,
                        track.volume ?? 0.65,
                        track.bassTone || 'synth'
                      )
                    }
                    className="text-right pr-2 text-[11px] font-mono font-bold text-slate-700 dark:text-slate-200 hover:text-violet-600 dark:hover:text-violet-300 cursor-pointer"
                  >
                    {note}
                  </button>
                  {visibleStepIndices.map((stepIdx) => {
                    const active = track.bassNotes[stepIdx] === note;
                    const isHead = activeStep === stepIdx;
                    const beatDivider = stepIdx % 4 === 0;
                    return (
                      <button
                        key={stepIdx}
                        type="button"
                        onPointerDown={() => toggleBassCell(stepIdx, note)}
                        onPointerEnter={() => {
                          if (isDraggingRef.current) {
                            toggleBassCell(stepIdx, note, isDraggingRef.current);
                          }
                        }}
                        aria-label={`Bass ${note} step ${stepIdx + 1}`}
                        className={`h-7 rounded-lg backdrop-blur-md border transition cursor-pointer ${
                          active
                            ? isHead
                              ? 'bg-emerald-400 border-white shadow-md scale-[1.03]'
                              : 'bg-violet-500/80 hover:bg-violet-500 border-violet-200/80 shadow-sm'
                            : isHead
                            ? 'bg-emerald-400/25 border-emerald-300/60'
                            : beatDivider
                            ? 'bg-white/55 hover:bg-white/80 dark:bg-white/[0.12] dark:hover:bg-white/25 border-white/75 dark:border-white/20'
                            : 'bg-white/30 hover:bg-white/60 dark:bg-white/[0.05] dark:hover:bg-white/15 border-white/50 dark:border-white/10'
                        }`}
                      />
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Section 3: Drum Machine */}
        <section className="p-4 sm:p-5 rounded-3xl backdrop-blur-2xl bg-white/45 dark:bg-slate-900/50 border border-white/75 dark:border-white/20 shadow-xl space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-black tracking-tight">Drums &amp; Percussion</h2>
              <p className="text-[11px] opacity-75">
                Layer kick, snare, hi-hat, and clap beats
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                sounds.playClick();
                updateTrackState((prev) => ({
                  ...prev,
                  drums: {
                    kick: prev.drums.kick.map(() => false),
                    snare: prev.drums.snare.map(() => false),
                    hihat: prev.drums.hihat.map(() => false),
                    clap: prev.drums.clap.map(() => false),
                  },
                }));
              }}
              className="px-2.5 py-1.5 rounded-xl backdrop-blur-xl bg-white/50 hover:bg-white/80 dark:bg-white/10 dark:hover:bg-white/20 border border-white/75 dark:border-white/20 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Clear Drums</span>
            </button>
          </div>

          <div className="overflow-x-auto pb-1">
            <div className="min-w-[680px] space-y-1.5">
              {DRUM_ROWS.map((drum) => (
                <div
                  key={drum.id}
                  className="grid grid-cols-[56px_repeat(16,minmax(0,1fr))] gap-1 items-center"
                >
                  <button
                    type="button"
                    onClick={() =>
                      musicPlayer.previewDrum(drum.id, track.volume ?? 0.72)
                    }
                    className="text-right pr-2 text-[11px] font-bold text-slate-700 dark:text-slate-200 hover:text-amber-600 dark:hover:text-amber-300 cursor-pointer"
                  >
                    {drum.label}
                  </button>
                  {visibleStepIndices.map((stepIdx) => {
                    const active = Boolean(track.drums[drum.id][stepIdx]);
                    const isHead = activeStep === stepIdx;
                    const beatDivider = stepIdx % 4 === 0;
                    return (
                      <button
                        key={stepIdx}
                        type="button"
                        onPointerDown={() => toggleDrumCell(stepIdx, drum.id)}
                        onPointerEnter={() => {
                          if (isDraggingRef.current) {
                            toggleDrumCell(stepIdx, drum.id, isDraggingRef.current);
                          }
                        }}
                        aria-label={`${drum.label} step ${stepIdx + 1}`}
                        className={`h-8 rounded-lg backdrop-blur-md border transition cursor-pointer ${
                          active
                            ? isHead
                              ? 'bg-emerald-400 border-white shadow-md scale-[1.03]'
                              : 'bg-amber-500/85 hover:bg-amber-500 border-amber-200/80 shadow-sm'
                            : isHead
                            ? 'bg-emerald-400/25 border-emerald-300/60'
                            : beatDivider
                            ? 'bg-white/55 hover:bg-white/80 dark:bg-white/[0.12] dark:hover:bg-white/25 border-white/75 dark:border-white/20'
                            : 'bg-white/30 hover:bg-white/60 dark:bg-white/[0.05] dark:hover:bg-white/15 border-white/50 dark:border-white/10'
                        }`}
                      />
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Section 4: Voice Recording Layer */}
        <section className="p-4 sm:p-5 rounded-3xl backdrop-blur-2xl bg-white/45 dark:bg-slate-900/50 border border-white/75 dark:border-white/20 shadow-xl space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-black tracking-tight">Voice Recording</h2>
              <p className="text-[11px] opacity-75">
                Record your own voice (up to 6 seconds) and trigger it inside the beat
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleStartRecording}
                disabled={processingVoice}
                className={`px-3.5 py-2 rounded-2xl backdrop-blur-xl border font-bold text-xs flex items-center gap-1.5 transition cursor-pointer shadow-sm disabled:opacity-50 ${
                  isRecordingVoice
                    ? 'bg-rose-600 hover:bg-rose-500 border-rose-300/70 text-white animate-pulse'
                    : 'bg-white/60 hover:bg-white/85 dark:bg-white/15 dark:hover:bg-white/25 border-white/80 dark:border-white/25 text-slate-900 dark:text-white'
                }`}
              >
                {isRecordingVoice ? (
                  <>
                    <Square className="w-3.5 h-3.5 fill-current" />
                    <span className="tabular-nums">Stop ({recordingSec.toFixed(1)}s / 6.0s)</span>
                  </>
                ) : (
                  <>
                    <Mic className="w-3.5 h-3.5 text-rose-500" />
                    <span>
                      {processingVoice
                        ? 'Processing...'
                        : track.voiceClipDataUrl
                        ? 'Re-record Voice'
                        : 'Record Voice'}
                    </span>
                  </>
                )}
              </button>

              {track.voiceClipDataUrl && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      sounds.playClick();
                      musicPlayer.previewVoiceClip(
                        track.voiceClipDataUrl!,
                        track.voiceVolume ?? 0.9
                      );
                    }}
                    className="px-3 py-2 rounded-2xl backdrop-blur-xl bg-emerald-500/80 hover:bg-emerald-500 border border-emerald-200/70 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer shadow-sm"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    <span>Play Voice</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      sounds.playClick();
                      updateTrackState((prev) => ({
                        ...prev,
                        voiceClipDataUrl: undefined,
                        voiceClipName: undefined,
                        voiceSteps: undefined,
                      }));
                    }}
                    className="px-3 py-2 rounded-2xl backdrop-blur-xl bg-rose-500/20 hover:bg-rose-500/35 border border-rose-300/50 text-rose-700 dark:text-rose-200 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Remove Voice</span>
                  </button>
                </>
              )}
            </div>
          </div>

          {track.voiceClipDataUrl ? (
            <div className="space-y-3 pt-1">
              <div className="flex flex-wrap items-center justify-between gap-3 px-3.5 py-2.5 rounded-2xl backdrop-blur-xl bg-white/40 dark:bg-white/[0.06] border border-white/60 dark:border-white/15">
                <div className="text-xs font-bold">
                  Loaded: <span className="font-black">{track.voiceClipName || 'Voice Clip'}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-bold opacity-80">
                    Voice Vol {Math.round((track.voiceVolume ?? 0.9) * 100)}%
                  </span>
                  <input
                    type="range"
                    min={20}
                    max={140}
                    step={5}
                    value={Math.round((track.voiceVolume ?? 0.9) * 100)}
                    onChange={(e) => {
                      const vv = Number(e.target.value) / 100;
                      updateTrackState((prev) => ({ ...prev, voiceVolume: vv }));
                    }}
                    className="w-28 accent-rose-500 cursor-pointer"
                  />
                </div>
              </div>

              <div className="overflow-x-auto pb-1">
                <div className="min-w-[680px]">
                  <div className="grid grid-cols-[56px_repeat(16,minmax(0,1fr))] gap-1 items-center">
                    <span className="text-right pr-2 text-[11px] font-bold text-slate-700 dark:text-slate-200">
                      Voice
                    </span>
                    {visibleStepIndices.map((stepIdx) => {
                      const active = Boolean(track.voiceSteps?.[stepIdx]);
                      const isHead = activeStep === stepIdx;
                      const beatDivider = stepIdx % 4 === 0;
                      return (
                        <button
                          key={stepIdx}
                          type="button"
                          onClick={() => {
                            sounds.playClick();
                            updateTrackState((prev) => {
                              const len = prev.stepsCount === 32 ? 32 : 16;
                              const next = Array.from(
                                { length: len },
                                (_, i) => Boolean(prev.voiceSteps?.[i])
                              );
                              next[stepIdx] = !next[stepIdx];
                              return { ...prev, voiceSteps: next };
                            });
                          }}
                          aria-label={`Voice trigger step ${stepIdx + 1}`}
                          className={`h-8 rounded-lg backdrop-blur-md border transition cursor-pointer ${
                            active
                              ? isHead
                                ? 'bg-emerald-400 border-white shadow-md scale-[1.03]'
                                : 'bg-rose-500/80 hover:bg-rose-500 border-rose-200/80 shadow-sm'
                              : isHead
                              ? 'bg-emerald-400/25 border-emerald-300/60'
                              : beatDivider
                              ? 'bg-white/55 hover:bg-white/80 dark:bg-white/[0.12] dark:hover:bg-white/25 border-white/75 dark:border-white/20'
                              : 'bg-white/30 hover:bg-white/60 dark:bg-white/[0.05] dark:hover:bg-white/15 border-white/50 dark:border-white/10'
                          }`}
                        />
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="px-4 py-3 rounded-2xl backdrop-blur-xl bg-white/30 dark:bg-white/[0.04] border border-white/55 dark:border-white/10 text-xs opacity-80">
              Press Record Voice, speak or sing into your microphone, and press Stop to layer your voice directly into this music track.
            </div>
          )}
        </section>
      </div>
    </FullScreenGlassShell>
  );
};
