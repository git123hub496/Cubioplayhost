import type { GameMap } from '../src/types';
import {
  cloneGenome,
  compileMapForLab,
  spawnGenerationAgents,
  stepLabSimulation,
  type LabAgent,
  type LabGenome,
} from '../src/services/aiLabService';

export const DAILY_AI_TEST_CUBIO_COUNT = 20;
const DEFAULT_MAX_GENERATIONS = 12;
const BASE_MAX_TICKS = 1100;
const EXTRA_TICKS_PER_1000PX = 240;
const MAX_ALLOWED_TICKS = 1900;
const SIM_FPS = 60;

export interface DailyAiVerificationResult {
  beatable: boolean;
  cubioCount: number;
  generationsRun: number;
  maxGenerations: number;
  winnersCount: number;
  totalWinnersAcrossRun: number;
  bestProgressPct: number;
  fastestClearTicks: number | null;
  fastestClearMs: number | null;
  attempts: number;
  testedAt: string;
  summary: string;
}

export interface TestDailyMapOptions {
  cubioCount?: number;
  maxGenerations?: number;
  attempts?: number;
}

function yieldEventLoop(): Promise<void> {
  return new Promise((resolve) => setImmediate(resolve));
}

function computeMaxTicksForMap(goalDistPx: number): number {
  const scaled = BASE_MAX_TICKS + Math.round((Math.max(0, goalDistPx) / 1000) * EXTRA_TICKS_PER_1000PX);
  return Math.max(960, Math.min(MAX_ALLOWED_TICKS, scaled));
}

function selectNextSeedGenomes(agents: LabAgent[], existingSeeds: LabGenome[]): LabGenome[] {
  const candidates: LabGenome[] = [];
  for (const a of agents) {
    if (a?.genome && Number.isFinite(a.genome.fitness)) {
      candidates.push(cloneGenome(a.genome));
    }
  }
  for (const s of existingSeeds) {
    if (s && Number.isFinite(s.fitness)) {
      candidates.push(cloneGenome(s));
    }
  }
  candidates.sort((a, b) => b.fitness - a.fitness);

  const unique: LabGenome[] = [];
  const seenIds = new Set<string>();
  for (const g of candidates) {
    if (seenIds.has(g.id)) continue;
    seenIds.add(g.id);
    unique.push(g);
    if (unique.length >= 8) break;
  }
  return unique;
}

function buildVerificationSummary(
  beatable: boolean,
  cubioCount: number,
  winnersCount: number,
  generationsRun: number,
  bestProgressPct: number,
  fastestClearMs: number | null
): string {
  if (beatable) {
    const timePart = fastestClearMs ? ` in ${(fastestClearMs / 1000).toFixed(1)}s` : '';
    return `${winnersCount}/${cubioCount} Cubio.AI bots cleared it on Gen ${generationsRun}${timePart}.`;
  }
  return `0/${cubioCount} Cubio.AI bots cleared after ${generationsRun} gens (best ${bestProgressPct}%).`;
}

/**
 * Runs a real headless Cubio.AI evolutionary playtest using 20 AI Cubios
 * on the real Cubio physics engine (aiLabService) to verify daily map beatability.
 */
export async function testDailyMapWith20Cubios(
  mapData: Record<string, any>,
  options: TestDailyMapOptions = {}
): Promise<DailyAiVerificationResult> {
  const cubioCount = Math.max(
    1,
    Math.min(60, Math.round(options.cubioCount ?? DAILY_AI_TEST_CUBIO_COUNT))
  );
  const maxGenerations = Math.max(
    1,
    Math.min(24, Math.round(options.maxGenerations ?? DEFAULT_MAX_GENERATIONS))
  );
  const attempts = Math.max(1, Math.round(options.attempts ?? 1));

  const elements = Array.isArray(mapData?.elements) ? mapData.elements : [];
  const hasSpawn = elements.some((e: any) => e?.type === 'spawn');
  const hasGoal = elements.some((e: any) => e?.type === 'flag' || e?.type === 'coinvault');

  if (!hasSpawn || !hasGoal || elements.length < 3) {
    return {
      beatable: false,
      cubioCount,
      generationsRun: 0,
      maxGenerations,
      winnersCount: 0,
      totalWinnersAcrossRun: 0,
      bestProgressPct: 0,
      fastestClearTicks: null,
      fastestClearMs: null,
      attempts,
      testedAt: new Date().toISOString(),
      summary: 'Map is missing a valid spawn or finish goal.',
    };
  }

  const gameMap: GameMap = {
    id: String(mapData.id || 'daily-ai-test'),
    title: String(mapData.title || 'Daily Map'),
    description: String(mapData.description || ''),
    authorName: String(mapData.authorName || 'Daily AI'),
    authorId: String(mapData.authorId || 'daily_ai_architect'),
    elements,
    verified: Boolean(mapData.verified),
    playCount: Number(mapData.playCount || 0),
    clearCount: Number(mapData.clearCount || 0),
    likesCount: Number(mapData.likesCount || 0),
    difficulty: (mapData.difficulty || 'Normal') as GameMap['difficulty'],
    theme: String(mapData.theme || 'Grassland'),
    gameMode: (mapData.gameMode || 'classic') as GameMap['gameMode'],
    createdAt: String(mapData.createdAt || new Date().toISOString()),
  };

  const compiled = compileMapForLab(gameMap);
  const maxTicks = computeMaxTicksForMap(compiled.goalDist);

  let seedGenomes: LabGenome[] = [];
  let bestProgressPct = 0;
  let prevBestPct = 0;
  let stagnationCount = 0;
  let fastestClearTicks: number | null = null;
  let totalWinnersAcrossRun = 0;
  let winningGenWinners = 0;
  let generationsRun = 0;
  let beatable = false;

  for (let gen = 1; gen <= maxGenerations; gen++) {
    generationsRun = gen;
    const agents = spawnGenerationAgents(
      compiled,
      cubioCount,
      seedGenomes,
      gen,
      stagnationCount
    );

    let genBestPct = 0;
    let genWinners = 0;

    for (let tick = 0; tick < maxTicks; tick++) {
      const step = stepLabSimulation(agents, compiled, maxTicks);
      if (step.bestProgressPct > genBestPct) {
        genBestPct = step.bestProgressPct;
      }
      if (step.newlyWon.length > 0) {
        for (const winner of step.newlyWon) {
          if (fastestClearTicks === null || winner.ticksAlive < fastestClearTicks) {
            fastestClearTicks = winner.ticksAlive;
          }
        }
      }
      genWinners = step.wonCount;
      // Stop stepping the moment all bots finish or nobody is left alive
      if (step.aliveCount === 0) break;
    }

    if (genBestPct > bestProgressPct) {
      bestProgressPct = genBestPct;
    }

    if (genBestPct <= prevBestPct + 1) {
      stagnationCount += 1;
    } else {
      stagnationCount = 0;
    }
    prevBestPct = Math.max(prevBestPct, genBestPct);

    totalWinnersAcrossRun += genWinners;

    if (genWinners > 0) {
      beatable = true;
      winningGenWinners = genWinners;
      break;
    }

    seedGenomes = selectNextSeedGenomes(agents, seedGenomes);
    await yieldEventLoop();
  }

  const fastestClearMs =
    fastestClearTicks !== null
      ? Math.max(1500, Math.round((fastestClearTicks / SIM_FPS) * 1000))
      : null;

  return {
    beatable,
    cubioCount,
    generationsRun,
    maxGenerations,
    winnersCount: winningGenWinners,
    totalWinnersAcrossRun,
    bestProgressPct: beatable ? 100 : bestProgressPct,
    fastestClearTicks,
    fastestClearMs,
    attempts,
    testedAt: new Date().toISOString(),
    summary: buildVerificationSummary(
      beatable,
      cubioCount,
      winningGenWinners,
      generationsRun,
      beatable ? 100 : bestProgressPct,
      fastestClearMs
    ),
  };
}
