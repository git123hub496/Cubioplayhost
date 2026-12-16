// Human-like Voice Selection & Natural Prosody Helper for Web Speech API

let cachedVoices: SpeechSynthesisVoice[] = [];
let listenerAttached = false;

function refreshVoices(): SpeechSynthesisVoice[] {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return [];
  try {
    const list = window.speechSynthesis.getVoices();
    if (Array.isArray(list) && list.length > 0) {
      cachedVoices = list;
    }
    if (!listenerAttached && 'addEventListener' in window.speechSynthesis) {
      listenerAttached = true;
      window.speechSynthesis.addEventListener('voiceschanged', () => {
        try {
          const updated = window.speechSynthesis.getVoices();
          if (Array.isArray(updated) && updated.length > 0) {
            cachedVoices = updated;
          }
        } catch {
          // ignore
        }
      });
    }
  } catch {
    // ignore
  }
  return cachedVoices;
}

function scoreVoiceHumanNaturalness(voice: SpeechSynthesisVoice): number {
  const name = `${voice.name || ''} ${voice.voiceURI || ''}`.toLowerCase();
  const lang = (voice.lang || '').toLowerCase();

  let score = 0;

  // Prefer English voices cleanly
  if (lang.startsWith('en-us') || lang.startsWith('en-gb') || lang.startsWith('en-au') || lang.startsWith('en-ca')) {
    score += 40;
  } else if (lang.startsWith('en')) {
    score += 28;
  } else {
    score -= 40;
  }

  // Strongly prefer neural / natural / enhanced human voices
  if (/(online\s*\(natural\)|natural|neural|wavenet|studio|multilingual)/.test(name)) {
    score += 120;
  }
  if (/(enhanced|premium|siri|high\s*quality)/.test(name)) {
    score += 90;
  }
  if (/(google\s+us\s+english|google\s+uk\s+english)/.test(name)) {
    score += 72;
  }

  // Well-known warm, natural-sounding human voices on macOS / Windows / Chrome / Edge
  if (/\b(aria|jenny|guy|ava|andrew|emma|brian|sonia|ryan|libby|samantha|allison|alex|daniel|serena|karen|moira|tessa|nicky|aaron|victoria|oliver|kate|rishi)\b/.test(name)) {
    score += 55;
  }

  // Penalize robotic, novelty, or low-quality legacy voices
  if (/(espeak|festival|mbrola|flite|pico|speech-dispatcher|robot|compact|eloquence)/.test(name)) {
    score -= 140;
  }
  if (/\b(albert|bad news|bahh|bells|boing|bubbles|cellos|fred|good news|hysterical|organ|trinoids|whisper|zarvox|ralph|kathy|junior|deranged)\b/.test(name)) {
    score -= 160;
  }

  // Microsoft legacy non-natural voices are slightly stiffer than Neural/Google/Apple Enhanced
  if (/\b(david|zira|mark|hazel|george|susan)\b/.test(name) && !/(natural|neural|online)/.test(name)) {
    score += 5;
  }

  if (voice.default) {
    score += 4;
  }

  return score;
}

function hashSpeaker(key: string): number {
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) {
    h ^= key.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function pickHumanVoice(speakerKey?: string): SpeechSynthesisVoice | null {
  const voices = refreshVoices();
  if (voices.length === 0) return null;

  const ranked = voices
    .map((v) => ({ v, score: scoreVoiceHumanNaturalness(v) }))
    .sort((a, b) => b.score - a.score);

  // Pick consistently among the top high-quality English voices so different NPCs sound distinct
  const topThreshold = Math.max(ranked[0].score - 28, 30);
  const topPool = ranked.filter((item) => item.score >= topThreshold).slice(0, 5);
  if (topPool.length === 0) {
    return ranked[0]?.v ?? null;
  }

  const idx = speakerKey ? hashSpeaker(speakerKey) % topPool.length : 0;
  return topPool[idx]?.v ?? ranked[0].v;
}

function formatTextForNaturalSpeech(raw: string): string {
  return String(raw || '')
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, '')
    .replace(/cubio-v3/gi, 'Cubio V 3')
    .replace(/cubio-v2/gi, 'Cubio V 2')
    .replace(/CubioAI/g, 'Cubio A I')
    .replace(/\s*[—–]\s*/g, ', ')
    .replace(/\s+/g, ' ')
    .trim();
}

function splitIntoNaturalClauses(text: string): string[] {
  const rawParts = text.match(/[^.!?]+[.!?]*/g) || [text];
  const merged: string[] = [];
  for (const part of rawParts) {
    const clean = part.trim();
    if (!clean) continue;
    if (merged.length > 0 && clean.length < 18) {
      merged[merged.length - 1] = `${merged[merged.length - 1]} ${clean}`.trim();
    } else {
      merged.push(clean);
    }
  }
  return merged.length > 0 ? merged : [text];
}

export function cancelHumanSpeech(): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // ignore
  }
}

export function speakAsHuman(rawText: string, speakerKey = 'Cubio'): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  const clean = formatTextForNaturalSpeech(rawText);
  if (!clean) return;

  try {
    window.speechSynthesis.cancel();
    const chosenVoice = pickHumanVoice(speakerKey);
    const seed = hashSpeaker(speakerKey || 'Cubio');
    const baseRate = 0.96 + ((seed % 5) - 2) * 0.012;
    const basePitch = 0.99 + (((seed >> 3) % 5) - 2) * 0.015;

    const clauses = splitIntoNaturalClauses(clean);
    clauses.forEach((clause, idx) => {
      const utter = new SpeechSynthesisUtterance(clause);
      if (chosenVoice) {
        utter.voice = chosenVoice;
        if (chosenVoice.lang) utter.lang = chosenVoice.lang;
      }

      const isQuestion = clause.endsWith('?');
      const isExclaim = clause.endsWith('!');
      const isLast = idx === clauses.length - 1;

      utter.rate = Math.max(0.88, Math.min(1.06, baseRate + (isExclaim ? 0.025 : 0)));
      utter.pitch = Math.max(
        0.9,
        Math.min(1.12, basePitch + (isQuestion ? 0.045 : isExclaim ? 0.025 : isLast ? -0.02 : 0))
      );
      utter.volume = 0.95;

      window.speechSynthesis.speak(utter);
    });
  } catch {
    // Ignore browser speech synthesis failures
  }
}
