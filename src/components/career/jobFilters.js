import { isBusinessOwnerJob } from '../../engine/venuePortfolio';
import {
  ADULT_AGE,
  checkJobEligibility,
  getCharacterCareerTier,
  getEraById,
  getFactionById,
  getJobArchetype,
  getRequiredPlanetsForJob,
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

const STAT_LABEL = {
  health: 'Health',
  intellect: 'Intellect',
  combat: 'Combat',
  charisma: 'Charisma',
};

function getForceAlignmentTag(value) {
  if (value >= 25) return 'light';
  if (value <= -25) return 'dark';
  return 'neutral';
}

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

export function buildJobRequirements(job, state, catalog) {
  const reqs = [];
  const fac = getFactionById(catalog, job.faction);
  const requiredPlanets = getRequiredPlanetsForJob(job, catalog);
  const playerTier = getCharacterCareerTier(state, catalog);

  if (requiredPlanets.length > 0) {
    const met = requiredPlanets.some((p) => p.id === state.currentPlanetId);
    reqs.push({
      id: 'planet',
      label: `Planet: ${requiredPlanets.map((p) => p.name).join(' / ')}`,
      met,
    });
  }

  if (job.rankTier > playerTier) {
    reqs.push({
      id: 'tier',
      label: `Rank Tier ${job.rankTier} (promotion track from Tier ${playerTier})`,
      met: false,
    });
  }

  const minAge = job.requirements?.minAge ?? job.requirements?.min_age ?? ADULT_AGE;
  if (minAge > 0) {
    const ageMet = state.age >= minAge;
    reqs.push({
      id: 'age',
      label: ageMet
        ? `Age ${minAge}+`
        : `Age ${state.age}/${minAge} (${minAge - state.age} yr left)`,
      met: ageMet,
    });
  }

  if (Array.isArray(job.requirements?.species) && job.requirements.species.length > 0) {
    const allowed = job.requirements.species
      .map((s) => s[0].toUpperCase() + s.slice(1))
      .join(' / ');
    reqs.push({
      id: 'species',
      label: `Species: ${allowed}`,
      met: job.requirements.species.includes(state.speciesId),
    });
  }

  if (job.requirements?.education && job.requirements.education !== 'None') {
    reqs.push({
      id: 'education',
      label: job.requirements.education,
      met: true,
    });
  }

  const minRep = job.requirements?.minFactionRep ?? job.requirements?.reputation ?? 0;
  if (minRep > 0) {
    const currentRep = Math.round(state.factionRep?.[job.faction] ?? 0);
    const repMet = currentRep >= minRep;
    reqs.push({
      id: 'rep',
      label: repMet
        ? `${fac?.shortName ?? job.faction} Standing ${currentRep}/${minRep}`
        : `${fac?.shortName ?? job.faction} Standing ${currentRep}/${minRep} (Need +${minRep - currentRep})`,
      met: repMet,
    });
  }

  const minStats = job.requirements?.minStats ?? {};
  for (const [statKey, threshold] of Object.entries(minStats)) {
    if (typeof threshold === 'number') {
      const currentVal = Math.round(state.stats?.[statKey] ?? 0);
      const statMet = currentVal >= threshold;
      reqs.push({
        id: `stat_${statKey}`,
        label: statMet
          ? `${STAT_LABEL[statKey] ?? statKey} ${currentVal}/${threshold}`
          : `${STAT_LABEL[statKey] ?? statKey} ${currentVal}/${threshold} (Need +${threshold - currentVal})`,
        met: statMet,
      });
    }
  }

  if (job.requirements?.force?.requiredSensitive) {
    const minFL = job.requirements.force.minForceLevel ?? 1;
    const curFL = Math.round(state.forceLevel ?? 0);
    const alignList = job.requirements.force.allowedAlignment;
    const alignSuffix =
      Array.isArray(alignList) && alignList.length > 0
        ? ` (${alignList.join('/')})`
        : '';
    const alignMet =
      !Array.isArray(alignList) ||
      alignList.length === 0 ||
      alignList.includes(getForceAlignmentTag(state.forceAlignment ?? 0));
    const flMet = Boolean(state.forceSensitive) && curFL >= minFL && alignMet;
    reqs.push({
      id: 'force',
      label: !state.forceSensitive
        ? `Force Sensitivity Required · Lv ${minFL}+${alignSuffix}`
        : curFL < minFL
          ? `Force Lv ${curFL}/${minFL} (Need +${minFL - curFL})${alignSuffix}`
          : `Force Lv ${curFL}/${minFL}${alignSuffix}`,
      met: flMet,
    });
  }

  if (reqs.length === 0) {
    reqs.push({
      id: 'open',
      label: 'Open entry · No special prerequisites',
      met: true,
    });
  }

  return reqs;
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
}) {
  const q = String(searchQuery ?? '').trim().toLowerCase();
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
    if (eligibleOnly && !checkJobEligibility(state, job, catalog).eligible) {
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
