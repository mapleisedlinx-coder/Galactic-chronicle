import { isBusinessOwnerJob } from '../../engine/venuePortfolio';
import {
  buildJobRequirementChecklist,
  createJobEligibilityChecker,
  getEraById,
  getJobArchetype,
} from '../../engine/engine';

export const CLONE_WARS_ERA_ID = 'clone_wars';
export const GALACTIC_CIVIL_WAR_ERA_ID = 'age_of_rebellion';

export const JOB_ERA_SWITCH_PRESETS = [
  {
    id: CLONE_WARS_ERA_ID,
    label: 'Clone Wars',
    span: '22–19 BBY',
  },
  {
    id: GALACTIC_CIVIL_WAR_ERA_ID,
    label: 'Galactic Civil War',
    span: '0–4 ABY',
  },
];

export const JOB_BRANCH_OPTIONS = [
  { id: 'all', label: 'All Branches' },
  { id: 'politics_intel', label: 'Politics & Gov' },
  { id: 'civilian_tech', label: 'Independent & Civilian' },
  { id: 'medical_science', label: 'Medical & Science' },
  { id: 'artisan_merchant', label: 'Trade & Artisan' },
  { id: 'military_combat', label: 'Army & Ground' },
  { id: 'pilot_navy', label: 'Navy & Starfighter' },
  { id: 'force_order', label: 'Force Orders' },
  { id: 'underworld_bounty', label: 'Underworld & Guild' },
];

export const JOB_BRANCH_LABEL = Object.fromEntries(
  JOB_BRANCH_OPTIONS.filter((b) => b.id !== 'all').map((b) => [b.id, b.label])
);

export const TIER_BAND_OPTIONS = [
  { id: 'all', label: 'All Tiers' },
  { id: 'entry', label: 'Entry (I–III)' },
  { id: 'mid', label: 'Mid (IV–VI)' },
  { id: 'senior', label: 'Senior (VII–IX)' },
  { id: 'apex', label: 'Apex (X–XX)' },
];

export const RISK_LABEL = {
  low: { text: 'Low Risk', colorClass: 'text-[#4EBA87]' },
  moderate: { text: 'Moderate Risk', colorClass: 'text-[#E0A43E]' },
  high: { text: 'High Risk', colorClass: 'text-[#E07A3E]' },
  extreme: { text: 'Extreme Risk', colorClass: 'text-[#D65A5A]' },
};

export const TRACK_SHORT_LABEL = {
  political: 'Political Track',
  military: 'Military Track',
  force: 'Force Council Track',
  underworld: 'Syndicate Track',
  corporate_science: 'Commerce & Science Track',
};

export function getEraDisplayLabel(eraId, catalog) {
  if (eraId === CLONE_WARS_ERA_ID) return 'Clone Wars';
  if (eraId === GALACTIC_CIVIL_WAR_ERA_ID) return 'Galactic Civil War';
  const era = getEraById(catalog, eraId);
  return era?.shortName ?? era?.name ?? eraId;
}

export function getEraFilterOptions(catalog, currentEraId) {
  const options = [];
  if (
    currentEraId &&
    currentEraId !== CLONE_WARS_ERA_ID &&
    currentEraId !== GALACTIC_CIVIL_WAR_ERA_ID
  ) {
    const activeEra = getEraById(catalog, currentEraId);
    options.push({
      id: currentEraId,
      label: activeEra?.shortName ?? activeEra?.name ?? currentEraId,
      span: 'Active Era',
      isCurrentEra: true,
    });
  }

  for (const preset of JOB_ERA_SWITCH_PRESETS) {
    options.push({
      id: preset.id,
      label: preset.label,
      span: preset.span,
      isCurrentEra: currentEraId === preset.id,
    });
  }

  return options;
}

export function formatJobSalary(job, eraData) {
  const currency = eraData?.currencyName ?? 'Credits';
  const amount = Number(job?.salary ?? 0).toLocaleString();
  return amount+" "+currency+"/yr"+(isBusinessOwnerJob(job?.id)?" target draw":"");
}

export function buildJobRequirements(job,state,catalog) {
  return buildJobRequirementChecklist(state,job,catalog).map(item=>({
    id:item.id,met:item.met,label:`${item.label}: ${item.currentText} / ${item.requiredText}${item.gapText?' · '+item.gapText:''}`
  }));
}

/**
 * @param {Object} params
 * @param {import('../../engine/types').JobData[]} params.jobs
 * @param {import('../../engine/types').CharacterState} params.state
 * @param {import('../../engine/types').GameCatalog} params.catalog
 * @param {string} [params.selectedEraId]
 * @param {string} [params.factionFilter]
 * @param {string} [params.branchFilter]
 * @param {string} [params.tierBand]
 * @param {string} [params.searchQuery]
 * @param {boolean} [params.eligibleOnly]
 */
export function filterAndSortJobs({
  jobs,
  state,
  catalog,
  selectedEraId,
  factionFilter = 'all',
  branchFilter = 'all',
  tierBand = 'all',
  searchQuery = '',
  eligibleOnly = false,
  checkEligibility,
}) {
  const q = String(searchQuery ?? '').trim().toLowerCase();
  const check=checkEligibility??createJobEligibilityChecker(state,catalog);
  const baseJobs = Array.isArray(jobs) ? jobs : [];
  const filtered = baseJobs.filter((job) => {
    if (selectedEraId && Array.isArray(job.era) && !job.era.includes(selectedEraId)) {
      return false;
    }
    if (factionFilter !== 'all' && job.faction !== factionFilter) {
      return false;
    }
    if (branchFilter !== 'all' && getJobArchetype(job) !== branchFilter) {
      return false;
    }
    if (tierBand === 'entry' && job.rankTier > 3) return false;
    if (tierBand === 'mid' && (job.rankTier < 4 || job.rankTier > 6)) return false;
    if (tierBand === 'senior' && (job.rankTier < 7 || job.rankTier > 9)) return false;
    if (tierBand === 'apex' && job.rankTier < 10) return false;
    if (
      q &&
      !job.title.toLowerCase().includes(q) &&
      !job.rankLabel.toLowerCase().includes(q) &&
      !job.description.toLowerCase().includes(q)
    ) {
      return false;
    }
    if (eligibleOnly && !check(job).eligible) {
      return false;
    }
    return true;
  });

  return [...filtered].sort((a, b) => {
    if (eligibleOnly && a.rankTier !== b.rankTier) return a.rankTier - b.rankTier;
    if (a.faction === state.factionId && b.faction !== state.factionId) return -1;
    if (b.faction === state.factionId && a.faction !== state.factionId) return 1;
    if (a.rankTier !== b.rankTier) return a.rankTier - b.rankTier;
    return a.title.localeCompare(b.title);
  });
}
