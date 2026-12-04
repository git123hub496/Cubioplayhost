// Censor check utility for Cubio map and world titles.
// Detects profanity, slurs, hate speech, sexual/explicit words, and self-harm terms
// (including leetspeak, repeated characters, and spacing/punctuation bypasses)
// while avoiding false positives on normal words like "Grassland", "Classic", or "Grape".

const EXACT_BLOCKED_TOKENS = new Set<string>([
  'anal',
  'anus',
  'arse',
  'arsehole',
  'ass',
  'asshat',
  'asshole',
  'assholes',
  'asswipe',
  'bastard',
  'bastards',
  'bitch',
  'bitches',
  'bitching',
  'bitchy',
  'blowjob',
  'bollocks',
  'boner',
  'boob',
  'boobs',
  'boobies',
  'bullshit',
  'buttplug',
  'chink',
  'clit',
  'clitoris',
  'cock',
  'cocks',
  'cocksucker',
  'coon',
  'cum',
  'cumming',
  'cumshot',
  'cunt',
  'cunts',
  'dick',
  'dickhead',
  'dicks',
  'dildo',
  'dildos',
  'dipshit',
  'douche',
  'douchebag',
  'dumbass',
  'dyke',
  'ejaculate',
  'fag',
  'faggot',
  'faggots',
  'fags',
  'fap',
  'fuck',
  'fucked',
  'fucker',
  'fuckers',
  'fuckface',
  'fucking',
  'fucks',
  'fucktard',
  'fuk',
  'fck',
  'fucc',
  'gangbang',
  'handjob',
  'hentai',
  'hitler',
  'hoe',
  'hoes',
  'hooker',
  'horny',
  'incest',
  'jackass',
  'jerkoff',
  'jizz',
  'kike',
  'kkk',
  'kys',
  'labia',
  'masturbate',
  'masturbation',
  'milf',
  'molest',
  'molester',
  'moron',
  'motherfucker',
  'motherfucking',
  'nazi',
  'nazis',
  'nigga',
  'niggas',
  'nigger',
  'niggers',
  'nsfw',
  'nude',
  'nudes',
  'nudity',
  'orgasm',
  'orgy',
  'pedo',
  'pedophile',
  'pedophiles',
  'penis',
  'piss',
  'pissoff',
  'porn',
  'porno',
  'pornography',
  'prick',
  'prostitute',
  'pubes',
  'pussy',
  'pussies',
  'queef',
  'rape',
  'raped',
  'raping',
  'rapist',
  'rectum',
  'retard',
  'retarded',
  'retards',
  'rimjob',
  'schlong',
  'scrotum',
  'semen',
  'sex',
  'sexual',
  'sexy',
  'shag',
  'shit',
  'shithead',
  'shithole',
  'shits',
  'shitty',
  'skank',
  'slut',
  'sluts',
  'slutty',
  'smut',
  'spic',
  'spunk',
  'stripper',
  'suckmydick',
  'suicide',
  'testicle',
  'testicles',
  'thot',
  'tit',
  'tits',
  'titties',
  'titty',
  'tosser',
  'tranny',
  'turd',
  'twat',
  'vagina',
  'vulva',
  'wank',
  'wanker',
  'wetback',
  'whore',
  'whores',
  'xxx',
]);

const SEVERE_ROOTS = [
  'fuck',
  'fuk',
  'shit',
  'bitch',
  'cunt',
  'nigger',
  'nigga',
  'faggot',
  'whore',
  'slut',
  'porn',
  'hentai',
  'dildo',
  'asshole',
  'bullshit',
  'dumbass',
  'jackass',
  'motherfuck',
  'dipshit',
  'dickhead',
  'cocksuck',
  'blowjob',
  'handjob',
  'rimjob',
  'masturbat',
  'pedophil',
  'ejaculat',
  'clitoris',
  'scrotum',
  'testicle',
  'ballsack',
  'buttplug',
  'gangbang',
  'cumshot',
  'killyourself',
  'killurself',
  'retard',
  'nazi',
  'hitler',
  'pussy',
  'penis',
  'vagina',
  'orgasm',
  'jizz',
];

function decodeLeetspeak(str: string): string {
  return str
    .replace(/[@4]/g, 'a')
    .replace(/[8]/g, 'b')
    .replace(/[3]/g, 'e')
    .replace(/[1!|]/g, 'i')
    .replace(/[0]/g, 'o')
    .replace(/[5$]/g, 's')
    .replace(/[7+]/g, 't');
}

function normalizeBase(raw: string): string {
  return String(raw || '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .toLowerCase();
}

function collapseSpacedSingleLetters(text: string): string {
  // Collapse runs like "f u c k" or "f.u.c.k" into "fuck"
  return text.replace(
    /(?:^|(?<=[^a-z0-9]))([a-z0-9@$!*+])(?:[\s._-]+([a-z0-9@$!*+])){2,}(?=$|[^a-z0-9])/g,
    (match) => match.replace(/[\s._-]+/g, '')
  );
}

function tokenMatchesBlocked(token: string): boolean {
  const decoded = decodeLeetspeak(token).replace(/[^a-z]/g, '');
  if (!decoded) return false;

  const dedup3 = decoded.replace(/(.)\1{2,}/g, '$1');
  const dedup2 = decoded.replace(/(.)\1+/g, '$1');

  for (const variant of [decoded, dedup3, dedup2]) {
    if (EXACT_BLOCKED_TOKENS.has(variant)) {
      return true;
    }
    for (const root of SEVERE_ROOTS) {
      if (variant.includes(root)) {
        return true;
      }
    }
  }
  return false;
}

export interface TitleCensorResult {
  allowed: boolean;
  reason?: string;
}

export function checkMapTitleCensor(rawTitle: string | undefined | null): TitleCensorResult {
  const normalized = normalizeBase(rawTitle || '');
  if (!normalized.trim()) {
    return { allowed: true };
  }

  // 1. Check spaced-letter bypasses and raw tokens
  const withCollapsedLetters = collapseSpacedSingleLetters(normalized);
  const tokens = withCollapsedLetters
    .split(/[^a-z0-9@$!*+|]+/)
    .filter(Boolean);

  for (const tok of tokens) {
    if (tokenMatchesBlocked(tok)) {
      return {
        allowed: false,
        reason: 'Map name contains inappropriate language and cannot be used.',
      };
    }
  }

  // Also check raw tokens before collapsing spaced letters just in case
  const rawTokens = normalized.split(/[^a-z0-9@$!*+|]+/).filter(Boolean);
  for (const tok of rawTokens) {
    if (tokenMatchesBlocked(tok)) {
      return {
        allowed: false,
        reason: 'Map name contains inappropriate language and cannot be used.',
      };
    }
  }

  // 2. Check separator-stripped string against severe unambiguous roots
  const stripped = decodeLeetspeak(normalized).replace(/[^a-z]/g, '');
  const strippedDedup = stripped.replace(/(.)\1{2,}/g, '$1');
  for (const variant of [stripped, strippedDedup]) {
    for (const root of SEVERE_ROOTS) {
      if (variant.includes(root)) {
        return {
          allowed: false,
          reason: 'Map name contains inappropriate language and cannot be used.',
        };
      }
    }
  }

  return { allowed: true };
}

export function isCensoredMapTitle(rawTitle: string | undefined | null): boolean {
  return !checkMapTitleCensor(rawTitle).allowed;
}

export function censorMapTitleForDisplay(
  rawTitle: string | undefined | null,
  fallback = 'Untitled Map'
): string {
  const original = String(rawTitle || '').trim();
  if (!original) return fallback;

  const check = checkMapTitleCensor(original);
  if (check.allowed) return original;

  // Mask individual bad tokens if possible, otherwise replace full title cleanly
  const parts = original.split(/(\s+)/);
  let masked = false;
  const cleanedParts = parts.map((part) => {
    if (!part.trim()) return part;
    const subTokens = part.split(/[^a-zA-Z0-9@$!*+|]+/).filter(Boolean);
    if (subTokens.some((t) => tokenMatchesBlocked(normalizeBase(t)))) {
      masked = true;
      return '***';
    }
    return part;
  });

  const joined = cleanedParts.join('').trim();
  if (masked && checkMapTitleCensor(joined).allowed) {
    return joined;
  }
  return fallback;
}

const PLACEHOLDER_MAP_TITLES = new Set([
  'untitled',
  'untitled map',
  'untitled stage',
  'my platformer',
  'my custom platformer',
  'new map',
]);

const PLACEHOLDER_WORLD_TITLES = new Set([
  'untitled',
  'untitled world',
  'my adventure world',
  'new world',
]);

export function isPlaceholderOrMissingTitle(
  rawTitle: string | undefined | null,
  kind: 'map' | 'world' = 'map'
): boolean {
  const normalized = String(rawTitle || '')
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase();
  if (!normalized) return true;
  if (kind === 'world') {
    return PLACEHOLDER_WORLD_TITLES.has(normalized) || PLACEHOLDER_MAP_TITLES.has(normalized);
  }
  return PLACEHOLDER_MAP_TITLES.has(normalized);
}

