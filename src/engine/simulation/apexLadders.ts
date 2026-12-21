import type { CharacterState, FactionApexLadderGroup, GameCatalog, JobData } from '../types';
import { getCharacterCareerTier, getFactionById, getJobById, getJobsForEra } from '../catalogIndex';
import { getPromotionOptions } from './promotions';

export interface ApexJobLadderStep {
  job: JobData;
  tier: number;
  roman: string;
  echelonLabel: string;
  status: 'completed' | 'current' | 'next_eligible' | 'next_locked' | 'upcoming';
  isDirectNext: boolean;
  eligibleToPromote: boolean;
  unmetReasons: string[];
  requiredStatsSummary: string;
}

const APEX_TIER_ROMAN: Record<number, string> = {
  16: 'XVI',
  17: 'XVII',
  18: 'XVIII',
  19: 'XIX',
  20: 'XX',
};

/**
 * Resolves the character's Tier 16–20 Apex & Supremacy job ladder from the era's career data.
 * Traces the active job's promotion chain first (both backward and forward across Tiers 16–20),
 * falling back to the active faction's primary Tier 16–20 ladder when unassigned or on a standalone role.
 */
export function getApexJobLadderForCharacter(
  state: CharacterState,
  catalog: GameCatalog
): ApexJobLadderStep[] {
  const eraJobs = getJobsForEra(catalog, state.eraId);
  if (eraJobs.length === 0) return [];

  const byId = new Map<string, JobData>();
  for (const job of catalog.jobs) {
    byId.set(job.id, job);
  }
  const currentJob = getJobById(catalog, state.currentJobId);
  const promoOptions = currentJob ? getPromotionOptions(state, catalog) : [];
  const promoById = new Map(promoOptions.map((opt) => [opt.targetJob.id, opt]));

  const getNextId = (job: JobData): string | null =>
    job.promotionPath?.nextJobId ??
    job.promotion_path ??
    (Array.isArray(job.promotion_paths) && job.promotion_paths.length > 0
      ? job.promotion_paths[0]
      : null);

  const collected = new Map<number, JobData>();

  // 1. Trace forward from currentJob up through Tier 20
  if (currentJob) {
    let cursor: JobData | undefined = currentJob;
    const visited = new Set<string>();
    while (cursor && !visited.has(cursor.id)) {
      visited.add(cursor.id);
      if (cursor.rankTier >= 16 && cursor.rankTier <= 20 && !collected.has(cursor.rankTier)) {
        collected.set(cursor.rankTier, cursor);
      }
      const nextId = getNextId(cursor);
      cursor = nextId ? byId.get(nextId) : undefined;
    }

    // Also trace backward if currently inside Tier 17–20 so passed Tier 16–19 steps are shown
    if (currentJob.rankTier >= 17) {
      let backTargetId: string | null = currentJob.id;
      let guard = 0;
      while (backTargetId && guard < 10) {
        guard += 1;
        const parent = eraJobs.find((j) => {
          const nid = getNextId(j);
          return (
            nid === backTargetId ||
            (Array.isArray(j.promotion_paths) && j.promotion_paths.includes(backTargetId!))
          );
        });
        if (!parent) break;
        if (parent.rankTier >= 16 && parent.rankTier <= 20 && !collected.has(parent.rankTier)) {
          collected.set(parent.rankTier, parent);
        }
        if (parent.rankTier <= 16) break;
        backTargetId = parent.id;
      }
    }
  }

  // 2. If active career doesn't reach Tier 16–20 (e.g. unassigned or Business Owner),
  // resolve the primary Tier 16→20 chain for the player's current faction in this era.
  if (collected.size < 5) {
    const factionT16 = eraJobs.filter(
      (j) => j.rankTier === 16 && j.faction === state.factionId
    );
    const poolT16 =
      factionT16.length > 0
        ? factionT16
        : eraJobs.filter((j) => j.rankTier === 16);

    const preferredSeed =
      poolT16.find((j) => Boolean(j.requirements?.force_sensitivity) === Boolean(state.forceSensitive)) ??
      poolT16[0];

    if (preferredSeed) {
      let cursor: JobData | undefined = preferredSeed;
      const visited = new Set<string>();
      while (cursor && !visited.has(cursor.id)) {
        visited.add(cursor.id);
        if (cursor.rankTier >= 16 && cursor.rankTier <= 20 && !collected.has(cursor.rankTier)) {
          collected.set(cursor.rankTier, cursor);
        }
        const nextId = getNextId(cursor);
        cursor = nextId ? byId.get(nextId) : undefined;
      }
    }
  }

  const currentTier = getCharacterCareerTier(state, catalog);
  const steps: ApexJobLadderStep[] = [];
  for (const tier of [16, 17, 18, 19, 20]) {
    const job = collected.get(tier);
    if (!job) continue;
    const directOpt = promoById.get(job.id);
    const isCurrent = currentJob?.id === job.id;
    const isCompleted = !isCurrent && currentTier > tier;
    const isDirectNext = Boolean(directOpt);
    const eligibleToPromote = Boolean(directOpt?.eligible);

    const status: ApexJobLadderStep['status'] = isCurrent
      ? 'current'
      : isCompleted
        ? 'completed'
        : isDirectNext
          ? eligibleToPromote
            ? 'next_eligible'
            : 'next_locked'
          : 'upcoming';

    const minStats = job.requirements?.minStats ?? {};
    const statParts: string[] = [];
    if (minStats.intellect) statParts.push(`INT ${minStats.intellect}+`);
    if (minStats.combat) statParts.push(`CMB ${minStats.combat}+`);
    if (minStats.charisma) statParts.push(`CHR ${minStats.charisma}+`);
    if (job.requirements?.force_sensitivity) {
      statParts.push(`Force ${job.requirements.force?.minForceLevel ?? 60}+`);
    }
    const minRep = job.requirements?.minFactionRep ?? job.requirements?.reputation ?? 0;
    if (minRep > 0) statParts.push(`Rep ${minRep}+`);

    steps.push({
      job,
      tier,
      roman: APEX_TIER_ROMAN[tier] ?? `${tier}`,
      echelonLabel:
        tier >= 18
          ? 'Echelon VII · Eternal Cosmic Sovereignty'
          : 'Echelon VI · Superweapon & Sector Hegemony',
      status,
      isDirectNext,
      eligibleToPromote,
      unmetReasons: directOpt?.reasons ?? [],
      requiredStatsSummary: statParts.length > 0 ? statParts.join(' · ') : 'Sovereign Charter',
    });
  }

  return steps;
}

/**
 * Resolves all distinct Tier 16–20 Apex & Supremacy career ladders available across every
 * active faction in the current era, ordered with the player's active faction first.
 */
export function getAllFactionApexLaddersForEra(
  state: CharacterState,
  catalog: GameCatalog
): FactionApexLadderGroup[] {
  const eraJobs = getJobsForEra(catalog, state.eraId);
  if (eraJobs.length === 0) return [];

  const byId = new Map<string, JobData>(catalog.jobs.map((j) => [j.id, j]));
  const currentJob = getJobById(catalog, state.currentJobId);
  const promoOptions = currentJob ? getPromotionOptions(state, catalog) : [];
  const eligiblePromoIds = new Set(
    promoOptions.filter((o) => o.eligible).map((o) => o.targetJob.id)
  );

  const getNextId = (job: JobData): string | null =>
    job.promotionPath?.nextJobId ??
    job.promotion_path ??
    (Array.isArray(job.promotion_paths) && job.promotion_paths.length > 0
      ? job.promotion_paths[0]
      : null);

  const tier16Seeds = eraJobs.filter((j) => j.rankTier === 16);
  const groups: FactionApexLadderGroup[] = [];
  const seenKeys = new Set<string>();

  for (const seed of tier16Seeds) {
    const chain: JobData[] = [];
    let cursor: JobData | undefined = seed;
    const visited = new Set<string>();
    while (cursor && !visited.has(cursor.id)) {
      visited.add(cursor.id);
      if (cursor.rankTier >= 16 && cursor.rankTier <= 20) {
        chain.push(cursor);
      }
      const nextId = getNextId(cursor);
      cursor = nextId ? byId.get(nextId) : undefined;
    }
    if (chain.length === 0) continue;

    const isShadowTrack = seed.id.includes('_uw_shadow_vigo_');
    const isForceTrack = Boolean(seed.requirements?.force_sensitivity);
    const trackLabel = isShadowTrack
      ? 'Shadow Vigo Syndicate'
      : isForceTrack
        ? 'Force Apex Order'
        : 'Sovereign Command';
    const dedupeKey = `${seed.faction}:${trackLabel}`;
    if (seenKeys.has(dedupeKey)) continue;
    seenKeys.add(dedupeKey);

    const faction = getFactionById(catalog, seed.faction);
    groups.push({
      factionId: seed.faction,
      factionName: faction?.name ?? seed.faction,
      factionShortName: faction?.shortName ?? seed.faction,
      isPlayerFaction: seed.faction === state.factionId,
      trackLabel,
      steps: chain
        .sort((a, b) => a.rankTier - b.rankTier)
        .map((job) => {
          const minStats = job.requirements?.minStats ?? {};
          const parts: string[] = [];
          if (minStats.intellect) parts.push(`INT ${minStats.intellect}+`);
          if (minStats.combat) parts.push(`CMB ${minStats.combat}+`);
          if (minStats.charisma) parts.push(`CHR ${minStats.charisma}+`);
          if (job.requirements?.force_sensitivity) {
            parts.push(`Force ${job.requirements.force?.minForceLevel ?? 60}+`);
          }
          const minRep = job.requirements?.minFactionRep ?? job.requirements?.reputation ?? 0;
          if (minRep > 0) parts.push(`Rep ${minRep}+`);
          return {
            job,
            tier: job.rankTier,
            roman: APEX_TIER_ROMAN[job.rankTier] ?? `${job.rankTier}`,
            echelonLabel:
              job.rankTier >= 18
                ? 'Echelon VII · Eternal Sovereignty'
                : 'Echelon VI · Sector Hegemony',
            isCurrent: currentJob?.id === job.id,
            isEligibleNext: eligiblePromoIds.has(job.id),
            requiredStatsSummary: parts.length > 0 ? parts.join(' · ') : 'Sovereign Charter',
          };
        }),
    });
  }

  return groups.sort((a, b) => {
    if (a.isPlayerFaction !== b.isPlayerFaction) return a.isPlayerFaction ? -1 : 1;
    return a.factionName.localeCompare(b.factionName) || a.trackLabel.localeCompare(b.trackLabel);
  });
}
