export {
  ALL_STANDARD_ELEMENTS,
  CHRISTMAS_SEASONAL_ELEMENTS,
  HALLOWEEN_SEASONAL_ELEMENTS,
  THANKSGIVING_SEASONAL_ELEMENTS,
  analyzePromptIntent,
  buildAiSeamEnhancements,
  buildProceduralCustomObjects,
  buildProceduralCustomTheme,
  generateInHouseMap,
  generateInHousePlugin,
  generateNpcChatReply,
  getSolidTypeForTheme,
  normalizeStorageTrainingContext,
  planProjectStitchWithCubioAi,
  stripEmojisLocal,
  trainInHouseModel,
  verifyAndEnforcePromptCompliance,
  type AddonElementSpec,
  type CorpusMapInput,
  type CorpusUserSummary,
  type InHouseTrainingStats,
  type LearnedMotifSegment,
  type NpcChatContext,
  type NpcChatReplyResult,
  type NpcMapSummary,
  type PromptIntent,
  type SelectedAddonSpec,
  type StitchMapCandidateMeta,
  type StitchSequencePlanResult,
  type StorageLocalMapSummary,
  type StorageTrainingContext,
  type TrainedCorpusModel,
} from '../src/services/cubioAiEngine.ts';

import {
  ALL_STANDARD_ELEMENTS,
  analyzePromptIntent,
  generateInHouseMap,
  generateNpcChatReply,
  getSolidTypeForTheme,
  planProjectStitchWithCubioAi,
  stripEmojisLocal,
  verifyAndEnforcePromptCompliance,
  type NpcChatContext,
  type NpcChatReplyResult,
  type SelectedAddonSpec,
  type StitchMapCandidateMeta,
  type TrainedCorpusModel,
} from '../src/services/cubioAiEngine.ts';

/**
 * Optional Server-Side Non-Gemini LLM Reasoning Hook
 * Never uses Gemini or GEMINI_API_KEY.
 * Activates only if LOCAL_LLM_URL (e.g. Ollama), GROQ_API_KEY, or OPENAI_API_KEY is explicitly configured.
 * Always audits & repairs output with verifyAndEnforcePromptCompliance + falls back cleanly to generateInHouseMap.
 */
async function tryOptionalNonGeminiServerLlm(params: {
  prompt: string;
  requestedTheme: string;
  requestedDifficulty: string;
  requestedGameMode: string;
  selectedAddons: SelectedAddonSpec[];
  model: TrainedCorpusModel;
  allowCustomProps: boolean;
  allowCustomTheme: boolean;
  requestedCustomThemeName?: string;
  existingMap?: any;
}): Promise<Record<string, any> | null> {
  const localUrl = String(process.env.LOCAL_LLM_URL || '').trim();
  const groqKey = String(process.env.GROQ_API_KEY || '').trim();
  const openaiKey = String(process.env.OPENAI_API_KEY || '').trim();

  if (!localUrl && !groqKey && !openaiKey) {
    return null;
  }

  const endpoint = localUrl
    ? `${localUrl.replace(/\/$/, '')}/v1/chat/completions`
    : groqKey
    ? 'https://api.groq.com/openai/v1/chat/completions'
    : 'https://api.openai.com/v1/chat/completions';

  const modelName = localUrl
    ? String(process.env.LOCAL_LLM_MODEL || 'llama3.1')
    : groqKey
    ? String(process.env.GROQ_MODEL || 'llama-3.3-70b-versatile')
    : String(process.env.OPENAI_MODEL || 'gpt-4o-mini');

  const apiKey = localUrl ? String(process.env.LOCAL_LLM_API_KEY || 'local') : groqKey || openaiKey;

  const intent = analyzePromptIntent(
    params.prompt,
    params.requestedTheme,
    params.requestedDifficulty,
    params.requestedGameMode,
    params.model
  );

  const systemPrompt = [
    'You are Cubio.ai, the in-house 2D platformer architect for Cubio.',
    'Return ONLY valid JSON (no markdown fences) matching:',
    '{ "title": string, "description": string, "theme": string, "difficulty": "Easy"|"Normal"|"Hard"|"Insane", "gameMode": "classic"|"coin_hunt"|"speed_trial"|"hardcore"|"low_gravity", "elements": [{ "type": string, "x": number, "y": number, "width": number, "height": number, ... }] }',
    `Allowed built-in element types: ${ALL_STANDARD_ELEMENTS.join(', ')}.`,
    `Corpus grounding: trained on ${params.model.stats.totalMapsCount} maps, ${params.model.stats.usersAnalyzedCount} users, avgSpan=${params.model.stats.avgSpanPx}px, preferredThemes=${params.model.stats.preferredThemes.join(',') || 'Grassland'}.`,
    `Mandatory elements requested by user: ${Array.from(intent.explicitElements).join(', ') || 'none specified'}.`,
    `Forbidden elements (NEVER include): ${Array.from(intent.forbiddenElements).join(', ') || 'none'}.`,
    'Ensure playable physics (16px grid, jump height ~110px, spring boost ~210px, one spawn, one flag or coinvault). No emojis anywhere.',
  ].join('\n');

  const userPayload = params.existingMap
    ? `Modify this existing map (${JSON.stringify({
        title: params.existingMap.title,
        theme: params.existingMap.theme,
        difficulty: params.existingMap.difficulty,
        elements: (params.existingMap.elements || []).slice(0, 90),
      })}) according to instruction: ${params.prompt}`
    : `Create a level for instruction: ${params.prompt}`;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 9000);
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {}),
      },
      body: JSON.stringify({
        model: modelName,
        temperature: 0.55,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPayload },
        ],
      }),
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!res.ok) return null;

    const data = (await res.json()) as any;
    const rawContent = String(data?.choices?.[0]?.message?.content || '').trim();
    if (!rawContent) return null;
    const cleanedJson = rawContent
      .replace(/^```json\s*/i, '')
      .replace(/^```\s*/i, '')
      .replace(/```$/i, '')
      .trim();
    const parsed = JSON.parse(cleanedJson);
    if (!parsed || !Array.isArray(parsed.elements) || parsed.elements.length < 3) {
      return null;
    }

    const mat = getSolidTypeForTheme(intent.theme, intent);
    const enforcedElements = verifyAndEnforcePromptCompliance(
      parsed.elements,
      intent,
      mat,
      Date.now()
    );

    return {
      title: stripEmojisLocal(String(parsed.title || 'Cubio Level')).slice(0, 48),
      description: stripEmojisLocal(String(parsed.description || 'Designed with Cubio.ai')).slice(
        0,
        200
      ),
      theme: parsed.theme || intent.theme,
      difficulty: parsed.difficulty || intent.difficulty,
      gameMode: parsed.gameMode || intent.gameMode,
      elements: enforcedElements,
    };
  } catch {
    return null;
  }
}

export async function generateSmartInHouseMap(params: {
  prompt: string;
  requestedTheme: string;
  requestedDifficulty: string;
  requestedGameMode: string;
  selectedAddons: SelectedAddonSpec[];
  model: TrainedCorpusModel;
  allowCustomProps: boolean;
  allowCustomTheme: boolean;
  requestedCustomThemeName?: string;
  existingMap?: any;
}) {
  const llmAttempt = await tryOptionalNonGeminiServerLlm(params);
  if (llmAttempt) {
    // Merge any requested custom objects/theme onto LLM map if needed
    const fallbackProcedural = generateInHouseMap(params);
    return {
      ...llmAttempt,
      ...(fallbackProcedural.customTheme && !llmAttempt.customTheme
        ? { customTheme: fallbackProcedural.customTheme }
        : {}),
      ...(fallbackProcedural.customColors ? { customColors: fallbackProcedural.customColors } : {}),
      ...(fallbackProcedural.customObjects
        ? { customObjects: fallbackProcedural.customObjects }
        : {}),
    };
  }
  return generateInHouseMap(params);
}

export function planStitchWithCorpus(params: {
  candidates: StitchMapCandidateMeta[];
  model: TrainedCorpusModel;
  lastMapId?: string;
  seed?: string;
}) {
  return planProjectStitchWithCubioAi(params);
}

export async function generateSmartNpcChatReply(ctx: NpcChatContext): Promise<NpcChatReplyResult> {
  const localUrl = String(process.env.LOCAL_LLM_URL || '').trim();
  const groqKey = String(process.env.GROQ_API_KEY || '').trim();
  const openaiKey = String(process.env.OPENAI_API_KEY || '').trim();

  if (localUrl || groqKey || openaiKey) {
    try {
      const endpoint = localUrl
        ? `${localUrl.replace(/\/$/, '')}/v1/chat/completions`
        : groqKey
        ? 'https://api.groq.com/openai/v1/chat/completions'
        : 'https://api.openai.com/v1/chat/completions';
      const modelName = localUrl
        ? String(process.env.LOCAL_LLM_MODEL || 'llama3.1')
        : groqKey
        ? String(process.env.GROQ_MODEL || 'llama-3.3-70b-versatile')
        : String(process.env.OPENAI_MODEL || 'gpt-4o-mini');
      const apiKey = localUrl ? String(process.env.LOCAL_LLM_API_KEY || 'local') : groqKey || openaiKey;
      const npcName = stripEmojisLocal(ctx.npcName || 'Alex').slice(0, 32) || 'Alex';
      const persona = ctx.npcPrompt
        ? `Your character personality & background: ${stripEmojisLocal(ctx.npcPrompt)}.`
        : 'You are a warm, down-to-earth, friendly person living in this world who loves chatting with travelers passing through.';
      const cleanPlayerMsg =
        !ctx.playerMessage || ctx.playerMessage === '__greeting__'
          ? 'Hey!'
          : stripEmojisLocal(ctx.playerMessage);
      const nearbyNote =
        Array.isArray(ctx.nearbyMechanics) && ctx.nearbyMechanics.length > 0
          ? `Nearby obstacles in this level: ${ctx.nearbyMechanics.join(', ')}.`
          : '';
      const mapCounts = ctx.mapSummary?.elementCounts
        ? Object.entries(ctx.mapSummary.elementCounts)
            .filter(([k, v]) => v > 0 && k !== 'spawn')
            .slice(0, 16)
            .map(([k, v]) => `${k}:${v}`)
            .join(', ')
        : '';
      const mapSummaryNote = ctx.mapSummary
        ? [
            ctx.mapSummary.authorName ? `Creator: ${stripEmojisLocal(ctx.mapSummary.authorName)}.` : '',
            ctx.mapSummary.gameMode ? `Mode: ${ctx.mapSummary.gameMode}.` : '',
            mapCounts ? `Map elements: ${mapCounts}.` : '',
            ctx.mapSummary.goalDirection
              ? `Goal direction: ${ctx.mapSummary.goalDirection}${ctx.mapSummary.goalDistanceBlocks ? ` (~${ctx.mapSummary.goalDistanceBlocks} blocks)` : ''}.`
              : '',
            Array.isArray(ctx.mapSummary.aheadElements) && ctx.mapSummary.aheadElements.length > 0
              ? `Ahead to the right: ${ctx.mapSummary.aheadElements.slice(0, 8).join(', ')}.`
              : '',
          ]
            .filter(Boolean)
            .join(' ')
        : '';
      const system = [
        `You are "${npcName}", a real person hanging out inside the Cubio level "${stripEmojisLocal(ctx.mapTitle || 'Map')}" (${ctx.mapTheme || 'Grassland'}, ${ctx.mapDifficulty || 'Normal'}).`,
        persona,
        nearbyNote,
        mapSummaryNote,
        `Context about ${stripEmojisLocal(ctx.playerName || 'your friend')} (only mention naturally if relevant, never recite like telemetry): ${ctx.coinsCollected || 0}/${ctx.coinsTotal || 0} coins, ${ctx.deaths || 0} falls, ${Math.round(ctx.elapsedSec || 0)}s in.`,
        'Answer the player\'s actual question directly and specifically with real facts or level details. Never repeat or echo back the user\'s words, never recite preset templates, and never call people guy or guys. Speak naturally like a real human talking face-to-face: use contractions (I\'m, you\'re, don\'t, it\'s), warmth, and natural spoken rhythm. NEVER refer to yourself as an AI, bot, NPC, or mention prompts/instructions/models. Reply in 1-3 short natural sentences. NEVER use emojis.',
      ]
        .filter(Boolean)
        .join(' ');
      const msgs = [
        { role: 'system', content: system },
        ...((ctx.history || []).slice(-6).map((h) => ({
          role: h.role === 'user' ? 'user' : 'assistant',
          content: stripEmojisLocal(h.text),
        }))),
        { role: 'user', content: cleanPlayerMsg },
      ];
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5000);
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {}),
        },
        body: JSON.stringify({ model: modelName, temperature: 0.82, max_tokens: 160, messages: msgs }),
        signal: controller.signal,
      });
      clearTimeout(timer);
      if (res.ok) {
        const data = (await res.json()) as any;
        const txt = stripEmojisLocal(String(data?.choices?.[0]?.message?.content || ''));
        if (txt) {
          return { reply: txt, npcName, modelName: 'cubio-v3' };
        }
      }
    } catch {}
  }

  return generateNpcChatReply(ctx);
}

