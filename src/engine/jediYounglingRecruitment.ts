import jediYounglingJson from '../data/jedi_youngling.json';
import type {
  CharacterState,
  EventData,
  GameCatalog,
  JobData,
  JobOperationDef,
} from './types';

export interface JediYounglingEraConfig {
  eraId: string;
  younglingJobId: string;
  seekerTitle: string;
  templeName: string;
  clanName: string;
  narrative: string;
}

export interface JediYounglingDrillConfig {
  suffix: string;
  title: string;
  subtitle: string;
  riskTier: 'routine' | 'tactical' | 'high_stakes';
  stat: 'combat' | 'forceLevel' | 'intellect' | 'charisma';
  threshold?: number;
  meritReward: number;
  repReward: number;
  stipendMultiplier: number;
  forceAlignmentDelta: number;
  loreTag: string;
}

export interface JediYounglingCatalogConfig {
  eventId: string;
  triggerAge: number;
  templePlanetId: string;
  factionId: string;
  minForceLevelOnJoin: number;
  joinAlignmentDelta: number;
  joinReputationDelta: number;
  joinMoraleDelta: number;
  joinIntellectDelta: number;
  declineMoraleDelta: number;
  declineParentAffinityDelta: number;
  younglingRoutineId: string;
  activeEras: JediYounglingEraConfig[];
  templeDrills: JediYounglingDrillConfig[];
}

export const JEDI_YOUNGLING_CONFIG = jediYounglingJson as JediYounglingCatalogConfig;

const ERA_CONFIG_BY_ID = new Map<string, JediYounglingEraConfig>(
  JEDI_YOUNGLING_CONFIG.activeEras.map((e) => [e.eraId, e])
);

const YOUNGLING_JOB_IDS = new Set<string>(
  JEDI_YOUNGLING_CONFIG.activeEras.map((e) => e.younglingJobId)
);

export function getJediYounglingEraConfig(eraId: string): JediYounglingEraConfig | null {
  return ERA_CONFIG_BY_ID.get(eraId) ?? null;
}

export function isJediYounglingJobId(jobId: string | null | undefined): boolean {
  if (!jobId) return false;
  if (YOUNGLING_JOB_IDS.has(jobId)) return true;
  return /jedi.*youngling|jedaii_youngling|tython_initiate|ossus_initiate/i.test(jobId);
}

export function isJediYounglingJob(job: JobData | null | undefined): boolean {
  if (!job) return false;
  if (isJediYounglingJobId(job.id)) return true;
  return (
    job.faction === JEDI_YOUNGLING_CONFIG.factionId &&
    job.rankTier === 1 &&
    /youngling|initiate/i.test(job.title)
  );
}

export function isActiveJediYoungling(
  state: Pick<
    CharacterState,
    'forceSensitive' | 'factionId' | 'currentJobId' | 'forcePathState'
  >,
  catalog?: GameCatalog
): boolean {
  if (!state.forceSensitive) return false;
  if (isJediYounglingJobId(state.currentJobId)) return true;
  if (catalog && state.currentJobId) {
    const job = catalog.jobs.find((j) => j.id === state.currentJobId);
    if (isJediYounglingJob(job)) return true;
  }
  return false;
}

export function isActiveJediYouthApprentice(
  state: Pick<
    CharacterState,
    'forceSensitive' | 'factionId' | 'currentJobId' | 'forcePathState'
  >,
  catalog?: GameCatalog
): boolean {
  if (!state.forceSensitive) return false;
  if (isActiveJediYoungling(state, catalog)) return true;
  if (state.currentJobId && /padawan|journeyer/i.test(state.currentJobId)) return true;
  if (catalog && state.currentJobId) {
    const job = catalog.jobs.find((j) => j.id === state.currentJobId);
    if (
      job &&
      job.faction === JEDI_YOUNGLING_CONFIG.factionId &&
      job.rankTier <= 2 &&
      /youngling|initiate|padawan|journeyer/i.test(job.title)
    ) {
      return true;
    }
  }
  return false;
}

export function shouldTriggerAge4JediSeekerEvent(
  state: CharacterState,
  catalog?: GameCatalog
): boolean {
  if (!state.alive || state.prison) return false;
  if (!state.forceSensitive) return false;
  if (state.age !== JEDI_YOUNGLING_CONFIG.triggerAge) return false;
  if (state.pendingTransitionId) return false;
  if ((state.triggeredUniqueEvents ?? []).includes(JEDI_YOUNGLING_CONFIG.eventId)) {
    return false;
  }
  if (isActiveJediYouthApprentice(state, catalog)) return false;

  const eraCfg = getJediYounglingEraConfig(state.eraId);
  if (!eraCfg) return false;

  if (catalog) {
    const jobExists = catalog.jobs.some((j) => j.id === eraCfg.younglingJobId);
    if (!jobExists) return false;
  }
  return true;
}

export function buildAge4JediSeekerEvent(
  state: CharacterState,
  catalog?: GameCatalog
): EventData | null {
  const eraCfg = getJediYounglingEraConfig(state.eraId);
  if (!eraCfg) return null;

  const job = catalog?.jobs.find((j) => j.id === eraCfg.younglingJobId);
  const jobTitle = job?.title ?? 'Jedi Temple Youngling';
  const currentHomeworld =
    catalog?.planets.find((p) => p.id === state.currentPlanetId)?.name ??
    state.homeworld ??
    'your homeworld';

  const alreadyOnCoruscant = state.currentPlanetId === JEDI_YOUNGLING_CONFIG.templePlanetId;
  const templeFullName = eraCfg.templeName.toLowerCase().includes('coruscant')
    ? eraCfg.templeName
    : `${eraCfg.templeName} on Coruscant`;
  const joinOutcomeText = alreadyOnCoruscant
    ? `Your guardians embrace you tearfully as the ${eraCfg.seekerTitle} welcomes you through the grand bronze doors of the ${templeFullName}. You join ${eraCfg.clanName} as a ${jobTitle}, unlocking Temple Duty, Youngling drills, and early Force training.`
    : `With your family's blessing, you depart ${currentHomeworld} aboard a gleaming Jedi shuttle bound for Coruscant. Stepping beneath the towering spires of the ${templeFullName}, you are inducted into ${eraCfg.clanName} as a ${jobTitle}—unlocking Temple Duty, Youngling drills, and early Force training.`;

  const declineOutcomeText = `Your family gently declines the ${eraCfg.seekerTitle}'s offer, choosing to keep you close on ${currentHomeworld}. The Seeker bows with warm understanding and leaves a small wooden kyber token in case you ever choose to seek the Force on your own.`;

  return {
    id: JEDI_YOUNGLING_CONFIG.eventId,
    title: 'A Jedi Seeker Arrives for You',
    eras: [state.eraId],
    category: 'force',
    unique: true,
    weight: 100,
    minAge: JEDI_YOUNGLING_CONFIG.triggerAge,
    maxAge: JEDI_YOUNGLING_CONFIG.triggerAge,
    min_age: JEDI_YOUNGLING_CONFIG.triggerAge,
    max_age: JEDI_YOUNGLING_CONFIG.triggerAge,
    requiresForceSensitive: true,
    force_sensitive_only: true,
    prompt: eraCfg.narrative,
    choices: [
      {
        id: 'join_jedi_temple_coruscant',
        label: `Journey to Coruscant & Join the Jedi Order (${jobTitle})`,
        risk_hint: `Move to Coruscant · Join Jedi Order · Become ${jobTitle} · Unlock Temple Duty & Force tabs`,
        success_outcome: {
          text: joinOutcomeText,
          stat_changes: {
            morale: JEDI_YOUNGLING_CONFIG.joinMoraleDelta,
            intellect: JEDI_YOUNGLING_CONFIG.joinIntellectDelta,
          },
          credits_delta: 0,
          reputation_delta: {
            [JEDI_YOUNGLING_CONFIG.factionId]: JEDI_YOUNGLING_CONFIG.joinReputationDelta,
          },
          death_chance: 0,
          force_alignment_delta: JEDI_YOUNGLING_CONFIG.joinAlignmentDelta,
          grant_faction: JEDI_YOUNGLING_CONFIG.factionId,
          move_to_planet_id: JEDI_YOUNGLING_CONFIG.templePlanetId,
          assign_job_id: eraCfg.younglingJobId,
          min_force_level: JEDI_YOUNGLING_CONFIG.minForceLevelOnJoin,
        },
      },
      {
        id: 'decline_stay_with_family',
        label: `Stay Home on ${currentHomeworld} With Family`,
        risk_hint: `Remain on ${currentHomeworld} · +${JEDI_YOUNGLING_CONFIG.declineMoraleDelta} Morale · Strengthen family bonds`,
        success_outcome: {
          text: declineOutcomeText,
          stat_changes: {
            morale: JEDI_YOUNGLING_CONFIG.declineMoraleDelta,
          },
          credits_delta: 0,
          reputation_delta: {},
          death_chance: 0,
          parent_affinity_delta: JEDI_YOUNGLING_CONFIG.declineParentAffinityDelta,
        },
      },
    ],
  };
}

export function buildTempleYounglingDrills(
  job: JobData,
  state: CharacterState
): JobOperationDef[] {
  const salaryBase = Math.max(160, Math.round(job.salary * 0.1));
  return JEDI_YOUNGLING_CONFIG.templeDrills.map((drill) => {
    const isRoutine = drill.riskTier === 'routine';
    const isHigh = drill.riskTier === 'high_stakes';
    const statKey =
      drill.stat === 'forceLevel' && !state.forceSensitive ? 'intellect' : drill.stat;
    const statLabel =
      statKey === 'forceLevel'
        ? 'Force'
        : statKey[0].toUpperCase() + statKey.slice(1);
    const statGain = isHigh ? 5 : isRoutine ? 3 : 4;
    const moraleGain = isHigh ? 8 : isRoutine ? 4 : 6;
    const creditReward = Math.max(80, Math.round(salaryBase * drill.stipendMultiplier));

    return {
      id: `${job.id}__op_${drill.suffix}`,
      title: drill.title,
      subtitle: drill.subtitle,
      riskTier: drill.riskTier,
      statCheck:
        drill.threshold !== undefined
          ? { stat: statKey, threshold: drill.threshold }
          : undefined,
      meritReward: drill.meritReward,
      creditReward,
      repReward: drill.repReward,
      statDeltaSummary: `+${statGain} ${statLabel}, +${moraleGain} Morale, +${drill.forceAlignmentDelta} Light`,
      loreTag: drill.loreTag,
    };
  });
}

export function isTempleYounglingDrillId(operationId: string): boolean {
  return JEDI_YOUNGLING_CONFIG.templeDrills.some((d) =>
    operationId.endsWith(`__op_${d.suffix}`)
  );
}

export function getTempleYounglingDrillConfig(
  operationId: string
): JediYounglingDrillConfig | null {
  return (
    JEDI_YOUNGLING_CONFIG.templeDrills.find((d) =>
      operationId.endsWith(`__op_${d.suffix}`)
    ) ?? null
  );
}
