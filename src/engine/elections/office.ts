import { clampRange as clamp } from '../limits';
import type {
  CharacterState,
  ElectionTierDef,
  ElectionTierId,
  GameCatalog,
  HeldPoliticalOffice,
  JobData,
} from '../types';
import { heldOfficeJurisdictionLock } from './jurisdiction';
import { ADULT_POLITICAL_FLOOR_AGE, NON_POLITICAL_CAREER_FACTIONS, getElectionCatalog } from './rules';

export const TIER_EXECUTIVE_SALARY_FLOOR: Record<number, number> = {
  1: 5500,
  2: 12000,
  3: 24000,
  4: 48000,
  5: 90000,
  6: 180000,
};

export function makeElectedOfficeJobId(
  tierId: ElectionTierId,
  factionId: string,
  eraId: string
): string {
  return `elected_${tierId}_${factionId}_${eraId}`;
}

export function isElectedOfficeJobId(jobId: string | null | undefined): boolean {
  return Boolean(jobId && jobId.startsWith('elected_'));
}

// Compatibility helper: the elected role is persisted on the holding character, never globally registered.
export function registerElectedOfficeJob(job: JobData): JobData { return job; }
export function getRegisteredElectedOfficeJob(jobId: string | null | undefined, state?: CharacterState | null, catalog?: GameCatalog): JobData | undefined {
  const held = state?.electionState?.heldOffice;
  // Never expose an office as a free catalog posting. Preserve legacy synthetic IDs on the holding save.
  if (!held || !isElectedOfficeJobId(jobId) || state?.currentJobId !== jobId || (catalog&&heldOfficeJurisdictionLock(state,catalog,held))) return undefined;
  return {...buildJobDataForHeldOffice(held,catalog),id:jobId!};
}
export function roundToNearest500(amount: number): number {
  return Math.max(1000, Math.round(amount / 500) * 500);
}

export function computeElectedOfficeSalaryEquivalent(
  tierDef: ElectionTierDef,
  factionId: string,
  eraId: string,
  catalog?: GameCatalog
): number {
  const floor = Math.max(
    tierDef.annualStipend,
    TIER_EXECUTIVE_SALARY_FLOOR[tierDef.tierNumber] ?? tierDef.unlockedPoliticalRankTier * 6000
  );
  const ceiling = Math.round(floor * 2.35);
  const targetRank = tierDef.unlockedPoliticalRankTier;

  if (!catalog || !Array.isArray(catalog.jobs) || catalog.jobs.length === 0) {
    return roundToNearest500(floor);
  }

  // 1) Prefer political jobs in the same faction & era near the target rank tier
  const factionPolitical = catalog.jobs.filter(
    (j) =>
      jobMatchesEra(j, eraId) &&
      j.faction === factionId &&
      isPoliticalCatalogJob(j) &&
      Math.abs(j.rankTier - targetRank) <= 2 &&
      j.salary > 0
  );
  // 2) Otherwise comparable rank jobs in the same faction & era
  const factionSameRank =
    factionPolitical.length > 0
      ? factionPolitical
      : catalog.jobs.filter(
          (j) =>
            jobMatchesEra(j, eraId) &&
            j.faction === factionId &&
            Math.abs(j.rankTier - targetRank) <= 1 &&
            j.salary > 0
        );
  // 3) Fallback to galaxy-wide era jobs at the exact rank tier
  const eraSameRank =
    factionSameRank.length > 0
      ? factionSameRank
      : catalog.jobs.filter(
          (j) =>
            jobMatchesEra(j, eraId) &&
            Math.abs(j.rankTier - targetRank) <= 1 &&
            j.salary > 0
        );

  if (eraSameRank.length === 0) {
    return roundToNearest500(floor);
  }

  const sortedSalaries = eraSameRank.map((j) => j.salary).sort((a, b) => a - b);
  const mid = Math.floor(sortedSalaries.length / 2);
  const medianSalary =
    sortedSalaries.length % 2 === 1
      ? sortedSalaries[mid]
      : Math.round((sortedSalaries[mid - 1] + sortedSalaries[mid]) / 2);

  return roundToNearest500(clamp(medianSalary, floor, ceiling));
}

export function buildJobDataForHeldOffice(
  held: HeldPoliticalOffice,
  catalog?: GameCatalog
): JobData {
  const ec = getElectionCatalog(catalog);
  const tierDef = ec.tiers.find((t) => t.id === held.tierId);
  const rankTier =
    held.unlockedPoliticalRankTier ??
    tierDef?.unlockedPoliticalRankTier ??
    Math.max(2, held.tierNumber * 2);
  const salary =
    typeof held.equivalentSalary === 'number' && held.equivalentSalary > 0
      ? held.equivalentSalary
      : tierDef
        ? computeElectedOfficeSalaryEquivalent(tierDef, held.factionId, held.eraId, catalog)
        : roundToNearest500(
            Math.max(
              held.annualStipend,
              TIER_EXECUTIVE_SALARY_FLOOR[held.tierNumber] ?? rankTier * 6000
            )
          );
  const id = held.linkedJobId || makeElectedOfficeJobId(held.tierId, held.factionId, held.eraId);

  const riskTier: JobData['riskLevel']['level'] =
    held.tierNumber >= 5 ? 'high' : held.tierNumber >= 3 ? 'moderate' : 'low';

  return {
    id,
    title: held.officeTitle,
    era: [held.eraId],
    faction: held.factionId,
    rankTier,
    rankLabel: `Elected Tier ${held.tierRoman} Office`,
    salary,
    riskLevel: {
      level: riskTier,
      annualInjuryChance: held.tierNumber >= 5 ? 0.04 : 0.01,
      annualFatalityChance: held.tierNumber >= 5 ? 0.01 : 0.002,
      notes: 'Public office carries political scrutiny and occasional assassination plots.',
    },
    requirements: {
      minAge: ADULT_POLITICAL_FLOOR_AGE,
      minFactionRep: 0,
      minStats: {},
      force: {
        requiredSensitive: false,
      },
    },
    promotionPath: {
      nextJobId: null,
      yearsRequired: 99,
      minFactionRep: 100,
    },
    annualStatGrowth: {
      charisma: held.tierNumber >= 4 ? 3 : 2,
      intellect: held.tierNumber >= 3 ? 2 : 1,
      factionRep: 2,
    },
    description: `Elected ${held.officeTitle} serving a ${held.termYears}-year mandate representing ${held.planetName}.`,
  };
}

export function registerElectedOfficeJobFromState(
  state: Pick<CharacterState, 'electionState' | 'currentJobId'>,
  catalog?: GameCatalog
): JobData | null {
  const held = state.electionState?.heldOffice;
  if (!held) return null;
  const job = buildJobDataForHeldOffice(held, catalog);
  return job;
}

export function isPoliticalCatalogJob(job: JobData): boolean {
  if (job.requirements?.force?.requiredSensitive) return false;
  if (NON_POLITICAL_CAREER_FACTIONS.has(job.faction)) return false;
  const text = `${job.id} ${job.title} ${job.rankLabel}`.toLowerCase();
  if (/trooper|pilot|gunner|admiral|general|sergeant|commando|corporal|cadet/.test(text)) {
    return false;
  }
  return (
    job.id.includes('_pol_') ||
    /senat|chancellor|moff|governor|mayor|minister|vizier|prefect|syndic|prex|direx|magistrate|councilor|representative|envoy|arbiter|chieftain|diplomat|consul|speaker|viceroy|president|regent|chief of state|head of state/.test(
      text
    )
  );
}

export function jobMatchesEra(job: JobData, eraId: string): boolean {
  return Array.isArray(job.era) ? job.era.includes(eraId) : job.era === eraId;
}
