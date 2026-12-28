import { getDutyMinigameScenario, getScenarioBriefing } from './minigameScenarios';
import { arcade } from './arcade';
import { getMeritMinigameAssignments, getMeritSpecialty, meritRoleContext } from './simulation/jobMeritProfiles';
import { ADULT_AGE, MIN_DEFECTION_AGE } from './enginePrimitives';
import { AGE_GATES, getJobMinimumAge, isJobAgeEligible } from './ageAndRoleGates';
import { isOutOfActions } from './actionPoints';
import { getRegisteredElectedOfficeJob } from './elections/office';
import { computeLoreMasterySummary } from './livingHistory';
import { getUniversalCreditRiskEventById } from './creditSinks';
import { getEffectivePlanetController } from './governance/timeline';
import { getHighTierTransitionChoices } from './governance/transitions';
import {
  getRegisteredProceduralEvent,
  getRegisteredProceduralJob,
  getRegisteredProceduralJobsForEra,
} from './governance/registry';
import { getCrewPassiveBonuses } from './expandedSystems';
import { getEffectiveShipStats } from './sandbox/starships';
import { getLoadoutCheckBonuses } from './sandbox/loadouts';
import type {
  CareerMilestoneData,
  CharacterState,
  CrimeSidegig,
  EligibilityResult,
  EraData,
  EraTransition,
  EventData,
  FactionData,
  ForcePassiveBonusType,
  ForcePowerData,
  FunMinigameDef,
  GameCatalog,
  JobData,
  JobMinigameDef,
  LifeActivity,
  LifeAsset,
  PlanetData,
  StarshipData,
  StatCheck,
  TransitionFactionOutcome,
} from './types';

interface CatalogIndex {
  erasRef: EraData[];
  erasLen: number;
  erasById: Map<string, EraData>;
  factionsRef: FactionData[];
  factionsLen: number;
  factionsById: Map<string, FactionData>;
  jobsRef: JobData[];
  jobsLen: number;
  jobsById: Map<string, JobData>;
  jobsByEraId: Map<string, JobData[]>;
  jobsByEraFaction: Map<string, JobData[]>;
  eventsRef: EventData[];
  eventsLen: number;
  eventsById: Map<string, EventData>;
  transitionsRef: EraTransition[];
  transitionsLen: number;
  transitionsById: Map<string, EraTransition>;
  planetsRef: PlanetData[];
  planetsLen: number;
  planetsById: Map<string, PlanetData>;
  starshipsRef: StarshipData[];
  starshipsLen: number;
  starshipsById: Map<string, StarshipData>;
  forcePowersRef: ForcePowerData[];
  forcePowersLen: number;
  forcePowersById: Map<string, ForcePowerData>;
  milestonesRef: CareerMilestoneData[] | undefined;
  milestonesLen: number;
  milestonesById: Map<string, CareerMilestoneData>;
}

const catalogIndexCache = new WeakMap<GameCatalog, CatalogIndex>();

function buildIdMap<T extends { id: string }>(items: T[] | undefined): Map<string, T> {
  const map = new Map<string, T>();
  if (!items) return map;
  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    map.set(item.id, item);
  }
  return map;
}

function buildJobIndices(jobs: JobData[]): {
  jobsById: Map<string, JobData>;
  jobsByEraId: Map<string, JobData[]>;
  jobsByEraFaction: Map<string, JobData[]>;
} {
  const jobsById = new Map<string, JobData>();
  const jobsByEraId = new Map<string, JobData[]>();
  const jobsByEraFaction = new Map<string, JobData[]>();
  for (let i = 0; i < jobs.length; i++) {
    const job = jobs[i];
    jobsById.set(job.id, job);
    for (let e = 0; e < job.era.length; e++) {
      const eraId = job.era[e];
      let eraList = jobsByEraId.get(eraId);
      if (!eraList) {
        eraList = [];
        jobsByEraId.set(eraId, eraList);
      }
      eraList.push(job);
      const key = `${eraId}\u0000${job.faction}`;
      let facList = jobsByEraFaction.get(key);
      if (!facList) {
        facList = [];
        jobsByEraFaction.set(key, facList);
      }
      facList.push(job);
    }
  }
  return { jobsById, jobsByEraId, jobsByEraFaction };
}

function getCatalogIndex(catalog: GameCatalog): CatalogIndex {
  let idx = catalogIndexCache.get(catalog);
  const milestones = catalog.careerMilestones ?? [];
  if (!idx) {
    const jobIdx = buildJobIndices(catalog.jobs);
    idx = {
      erasRef: catalog.eras,
      erasLen: catalog.eras.length,
      erasById: buildIdMap(catalog.eras),
      factionsRef: catalog.factions,
      factionsLen: catalog.factions.length,
      factionsById: buildIdMap(catalog.factions),
      jobsRef: catalog.jobs,
      jobsLen: catalog.jobs.length,
      ...jobIdx,
      eventsRef: catalog.events,
      eventsLen: catalog.events.length,
      eventsById: buildIdMap(catalog.events),
      transitionsRef: catalog.transitions,
      transitionsLen: catalog.transitions.length,
      transitionsById: buildIdMap(catalog.transitions),
      planetsRef: catalog.planets,
      planetsLen: catalog.planets.length,
      planetsById: buildIdMap(catalog.planets),
      starshipsRef: catalog.starships,
      starshipsLen: catalog.starships.length,
      starshipsById: buildIdMap(catalog.starships),
      forcePowersRef: catalog.forcePowers,
      forcePowersLen: catalog.forcePowers.length,
      forcePowersById: buildIdMap(catalog.forcePowers),
      milestonesRef: catalog.careerMilestones,
      milestonesLen: milestones.length,
      milestonesById: buildIdMap(milestones),
    };
    catalogIndexCache.set(catalog, idx);
    return idx;
  }

  if (idx.erasRef !== catalog.eras || idx.erasLen !== catalog.eras.length) {
    idx.erasRef = catalog.eras;
    idx.erasLen = catalog.eras.length;
    idx.erasById = buildIdMap(catalog.eras);
  }
  if (idx.factionsRef !== catalog.factions || idx.factionsLen !== catalog.factions.length) {
    idx.factionsRef = catalog.factions;
    idx.factionsLen = catalog.factions.length;
    idx.factionsById = buildIdMap(catalog.factions);
  }
  if (idx.jobsRef !== catalog.jobs || idx.jobsLen !== catalog.jobs.length) {
    idx.jobsRef = catalog.jobs;
    idx.jobsLen = catalog.jobs.length;
    const jobIdx = buildJobIndices(catalog.jobs);
    idx.jobsById = jobIdx.jobsById;
    idx.jobsByEraId = jobIdx.jobsByEraId;
    idx.jobsByEraFaction = jobIdx.jobsByEraFaction;
  }
  if (idx.eventsRef !== catalog.events || idx.eventsLen !== catalog.events.length) {
    idx.eventsRef = catalog.events;
    idx.eventsLen = catalog.events.length;
    idx.eventsById = buildIdMap(catalog.events);
  }
  if (idx.transitionsRef !== catalog.transitions || idx.transitionsLen !== catalog.transitions.length) {
    idx.transitionsRef = catalog.transitions;
    idx.transitionsLen = catalog.transitions.length;
    idx.transitionsById = buildIdMap(catalog.transitions);
  }
  if (idx.planetsRef !== catalog.planets || idx.planetsLen !== catalog.planets.length) {
    idx.planetsRef = catalog.planets;
    idx.planetsLen = catalog.planets.length;
    idx.planetsById = buildIdMap(catalog.planets);
  }
  if (idx.starshipsRef !== catalog.starships || idx.starshipsLen !== catalog.starships.length) {
    idx.starshipsRef = catalog.starships;
    idx.starshipsLen = catalog.starships.length;
    idx.starshipsById = buildIdMap(catalog.starships);
  }
  if (idx.forcePowersRef !== catalog.forcePowers || idx.forcePowersLen !== catalog.forcePowers.length) {
    idx.forcePowersRef = catalog.forcePowers;
    idx.forcePowersLen = catalog.forcePowers.length;
    idx.forcePowersById = buildIdMap(catalog.forcePowers);
  }
  if (idx.milestonesRef !== catalog.careerMilestones || idx.milestonesLen !== milestones.length) {
    idx.milestonesRef = catalog.careerMilestones;
    idx.milestonesLen = milestones.length;
    idx.milestonesById = buildIdMap(milestones);
  }
  return idx;
}

export function getEffectivePlanets(
  state: CharacterState,
  catalog: GameCatalog
): Array<PlanetData & { controlling_faction: string }> {
  return (catalog.planets ?? []).map((planet) => ({
    ...planet,
    controlling_faction: getEffectivePlanetController(state, planet.id, catalog),
  }));
}

export function getEraById(catalog: GameCatalog, eraId: string): EraData | undefined {
  return getCatalogIndex(catalog).erasById.get(eraId);
}

export function getFactionById(catalog: GameCatalog, factionId: string): FactionData | undefined {
  return getCatalogIndex(catalog).factionsById.get(factionId);
}

export function getJobById(catalog: GameCatalog, jobId: string | null): JobData | undefined {
  if (!jobId) return undefined;
  return (
    getCatalogIndex(catalog).jobsById.get(jobId) ??
    getRegisteredProceduralJob(jobId) ??
    getRegisteredElectedOfficeJob(jobId)
  );
}

export function getCharacterCareerTier(
  state: CharacterState,
  catalog: GameCatalog
): number {
  const currentTier = getJobById(catalog, state.currentJobId)?.rankTier ?? 1;
  const historyMaxTier = (state.careerHistory ?? []).reduce(
    (max, entry) => Math.max(max, entry.rankTier ?? 1),
    1
  );
  const recordedMaxTier = state.highestRankTier ?? 1;
  return Math.max(1, currentTier, historyMaxTier, recordedMaxTier);
}

export function getTotalCareerYearsServed(state: CharacterState): number {
  const historyYears = (state.careerHistory ?? []).reduce(
    (sum, entry) => sum + (entry.yearsServed ?? 0),
    0
  );
  const hasOpenEntry = (state.careerHistory ?? []).some((e) => e.endYear === null);
  if (!hasOpenEntry && state.currentJobId && state.yearsInCurrentJob > 0) {
    return historyYears + state.yearsInCurrentJob;
  }
  return historyYears;
}

export function getAnnualPensionTotal(state: CharacterState): number {
  if (state.prison || !state.retirement) return 0;
  return Math.max(0, state.retirement.annualPension ?? 0);
}

export function getEventById(catalog: GameCatalog, eventId: string | null): EventData | undefined {
  if (!eventId) return undefined;
  return (
    getCatalogIndex(catalog).eventsById.get(eventId) ??
    getRegisteredProceduralEvent(eventId) ??
    getUniversalCreditRiskEventById(eventId)
  );
}

export function getTransitionById(
  catalog: GameCatalog,
  transitionId: string | null
): EraTransition | undefined {
  if (!transitionId) return undefined;
  return getCatalogIndex(catalog).transitionsById.get(transitionId);
}

export function getTransitionOutcomeForFaction(
  transition: EraTransition,
  factionId: string
): TransitionFactionOutcome {
  return transition.faction_outcomes[factionId] ?? transition.faction_outcomes.default;
}

export function getTransitionOutcomeForCharacter(
  transition: EraTransition,
  state: CharacterState,
  catalog: GameCatalog
): TransitionFactionOutcome {
  const base = getTransitionOutcomeForFaction(transition, state.factionId);
  // A galactic regime may change around a child, but it must not offer a
  // voluntary political pledge, military posting or sovereignty decision.
  // The identical choice list is used by the resolver and the modal.
  if (state.age < MIN_DEFECTION_AGE) {
    const destination = getEraById(catalog, transition.to_era);
    const householdFaction = destination?.activeFactions.includes(state.factionId)
      ? state.factionId : 'independent_civilian';
    const householdName = getFactionById(catalog, householdFaction)?.name ?? 'civilian protection';
    const youthJob = getJobById(catalog, state.currentJobId);
    const canContinueTraining = youthJob && youthJob.faction === householdFaction &&
      youthJob.era.includes(transition.to_era) && isJobAgeEligible(state.age, youthJob);
    return {
      briefing: 'The adults in your household arrange safety as the galaxy changes. You are too young to pledge allegiance independently.',
      choices: [{
        id: 'guardian_follow_' + transition.id,
        label: 'Stay safe with your family and guardians',
        new_faction_id: householdFaction,
        new_job_id: canContinueTraining ? youthJob.id : null,
        stat_changes: { morale: 1 },
        reputation_changes: {},
        death_chance: 0,
        outcome_text: householdFaction === state.factionId
          ? 'Your guardians keep your household safe through the transition. Your family affiliation remains unchanged.'
          : `Your previous household affiliation no longer operates in this era. Your guardians arrange ${householdName} until you can choose your own allegiance.`,
      }],
    };
  }
  const filteredBaseChoices = state.forceSensitive
    ? base.choices
    : (() => {
        const nonForceChoices = base.choices.filter((c) => {
          if (c.new_faction_id === 'jedi_order') return false;
          if (c.new_job_id) {
            const targetJob = getJobById(catalog, c.new_job_id);
            if (targetJob?.requirements?.force?.requiredSensitive) return false;
          }
          return true;
        });
        return nonForceChoices.length > 0 ? nonForceChoices : base.choices;
      })();
  const highTierChoices = getHighTierTransitionChoices(transition, state, catalog);
  if (highTierChoices.length === 0) {
    return { briefing: base.briefing, choices: filteredBaseChoices };
  }
  return {
    briefing: base.briefing,
    choices: [...highTierChoices, ...filteredBaseChoices],
  };
}

export function getActiveFactionsForEra(catalog: GameCatalog, eraId: string): FactionData[] {
  const era = getEraById(catalog, eraId);
  if (!era) return [];
  const activeSet = new Set(era.activeFactions);
  return catalog.factions.filter(
    (f) => activeSet.has(f.id) && f.eras.includes(eraId)
  );
}

export function getJobsForEra(catalog: GameCatalog, eraId: string, factionId?: string): JobData[] {
  const idx = getCatalogIndex(catalog);
  const base = factionId
    ? (idx.jobsByEraFaction.get(`${eraId}\u0000${factionId}`) ?? [])
    : (idx.jobsByEraId.get(eraId) ?? []);
  const proc = getRegisteredProceduralJobsForEra(eraId, factionId);
  if (proc.length === 0) return base;
  const seen = new Set(base.map((j) => j.id));
  const merged = [...base];
  for (const pj of proc) {
    if (!seen.has(pj.id)) {
      seen.add(pj.id);
      merged.push(pj);
    }
  }
  return merged;
}

function getCharacterStatValue(state: CharacterState, stat: StatCheck['stat']): number {
  if (stat === 'intelligence' || stat === 'intellect') return state.stats.intellect;
  if (stat === 'forceLevel') return state.forceLevel;
  if (stat === 'combat' && state.activeInjury) {
    return Math.max(0, (state.stats.combat ?? 0) - state.activeInjury.combatPenalty);
  }
  return state.stats[stat] ?? 0;
}

export function formatStatCheckLabel(check: StatCheck): string {
  const names: Record<StatCheck['stat'], string> = {
    intelligence: 'Intellect',
    intellect: 'Intellect',
    combat: 'Combat',
    charisma: 'Charisma',
    health: 'Health',
    forceLevel: 'Force',
  };
  return `${names[check.stat] ?? check.stat} ${check.threshold}+`;
}

export const HOMEWORLD_ALIASES: Record<string, string> = {
  'imperial center': 'coruscant',
  dac: 'mon_cala',
  'mon cala': 'mon_cala',
  'canto bight': 'canto_bight',
  cantonica: 'canto_bight',
  endor: 'endor',
  'forest moon of endor': 'endor',
  'outer rim': 'ord_mantell',
  'ord mantell': 'ord_mantell',
  'nar shaddaa': 'nar_shaddaa',
  "d'qar": 'd_qar',
  dqar: 'd_qar',
  'dromund kaas': 'dromund_kaas',
  'starlight sector': 'starlight_sector',
  'ajan kloss': 'ajan_kloss',
  'hosnian prime': 'hosnian_prime',
  'glee anselm': 'glee_anselm',
  'koros major': 'corellia',
  ossus: 'tython',
  'khar delba': 'ziost',
  telos: 'dantooine',
  ruusan: 'onderon',
  apatros: 'kessel',
  bastion: 'eriadu',
  socorro: 'nar_shaddaa',
  zeltros: 'chandrila',
};

export function normalizeHomeworldSlug(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

export function resolveHomeworldPlanet(
  catalog: GameCatalog,
  homeworldNameOrId: string | null | undefined
): PlanetData | undefined {
  if (!homeworldNameOrId) return undefined;
  const trimmed = homeworldNameOrId.trim();
  if (!trimmed) return undefined;
  const lower = trimmed.toLowerCase();

  const aliasId = HOMEWORLD_ALIASES[lower];
  if (aliasId) {
    const aliased = getPlanetById(catalog, aliasId);
    if (aliased) return aliased;
  }

  const byId = getPlanetById(catalog, trimmed) ?? getPlanetById(catalog, lower);
  if (byId) return byId;

  const byName = catalog.planets.find((p) => p.name.toLowerCase() === lower);
  if (byName) return byName;

  const slug = normalizeHomeworldSlug(trimmed);
  if (slug) {
    const bySlug =
      getPlanetById(catalog, slug) ??
      catalog.planets.find((p) => normalizeHomeworldSlug(p.name) === slug);
    if (bySlug) return bySlug;
  }

  return undefined;
}

export function getPlanetById(
  catalog: GameCatalog,
  planetId: string | null | undefined
): PlanetData | undefined {
  if (!planetId) return undefined;
  return getCatalogIndex(catalog).planetsById.get(planetId);
}

export function getCurrentPlanet(
  state: CharacterState,
  catalog: GameCatalog
): PlanetData | undefined {
  return (
    getPlanetById(catalog, state.currentPlanetId) ??
    getPlanetById(catalog, state.birthPlanetId) ??
    resolveHomeworldPlanet(catalog, state.homeworld) ??
    catalog.planets[0]
  );
}

export function getStarshipById(
  catalog: GameCatalog,
  shipId: string | null | undefined
): StarshipData | undefined {
  if (!shipId) return undefined;
  return getCatalogIndex(catalog).starshipsById.get(shipId);
}

export function getAvailableStarshipsForEra(
  catalog: GameCatalog,
  eraId: string
): StarshipData[] {
  return catalog.starships.filter((s) => s.eras.includes(eraId));
}

export function getBestHyperdriveShip(
  state: CharacterState,
  catalog: GameCatalog
): StarshipData | null {
  let best: StarshipData | null = null;
  let bestRating = Infinity;
  for (const id of state.ownedStarshipIds ?? []) {
    const ship = getStarshipById(catalog, id);
    if (!ship) continue;
    const effective = getEffectiveShipStats(state, ship);
    if (effective.hyperdriveRating !== null && effective.hyperdriveRating < bestRating) {
      bestRating = effective.hyperdriveRating;
      best = ship;
    }
  }
  return best;
}

export function getForcePowerById(
  catalog: GameCatalog,
  powerId: string | null | undefined
): ForcePowerData | undefined {
  if (!powerId) return undefined;
  return getCatalogIndex(catalog).forcePowersById.get(powerId);
}

export function getForcePowerPassiveBonusTotal(
  state: CharacterState,
  catalog: GameCatalog,
  bonusType: ForcePassiveBonusType
): number {
  if (!state.forceSensitive || !Array.isArray(state.learnedForcePowerIds)) return 0;
  let total = 0;
  for (const id of state.learnedForcePowerIds) {
    const power = getForcePowerById(catalog, id);
    if (power && power.passive_bonus.type === bonusType) {
      total += power.passive_bonus.value;
    }
  }
  return total;
}

export function getCareerMilestoneById(
  catalog: GameCatalog,
  milestoneId: string | null | undefined
): CareerMilestoneData | undefined {
  if (!milestoneId) return undefined;
  return getCatalogIndex(catalog).milestonesById.get(milestoneId);
}

export function getMilestonePassiveBonusTotal(
  state: CharacterState,
  bonusType: ForcePassiveBonusType
): number {
  let total = 0;
  for (const gear of state.ownedUniqueGear ?? []) {
    if (gear.passiveBonus?.type === bonusType) {
      total += gear.passiveBonus.value;
    }
  }
  return total;
}

export function getMilestoneAnnualStipendTotal(state: CharacterState): number {
  return (state.ownedUniqueGear ?? []).reduce((sum, g) => sum + (g.annualStipend ?? 0), 0);
}

export function getJobArchetype(job: JobData): string {
  if (/_civ_business_owner(?:_t\d+)?$/i.test(job.id)) {
    return 'artisan_merchant';
  }
  const titleLower = job.title.toLowerCase();
  const labelLower = job.rankLabel.toLowerCase();
  const combined = `${titleLower} ${labelLower}`;

  if (
    job.faction === 'hutt_cartel' ||
    job.faction === 'crimson_dawn' ||
    job.faction === 'pyke_syndicate' ||
    job.faction === 'bounty_hunters_guild' ||
    job.faction === 'black_sun' ||
    /\b(smuggler|bounty|syndicate|cartel|fixer|spice|pirate|enforcer|crime lord|crime sovereign|daimyo|capo|vigo|underlord)\b/.test(
      titleLower
    )
  ) {
    return 'underworld_bounty';
  }
  if (
    job.requirements.force.requiredSensitive ||
    job.faction === 'jedi_order' ||
    /\b(inquisitor|jedi|sith lord|sith apprentice|sith acolyte|sith marauder|sith sorcerer|sith inquisitor|darth|padawan|kyber|je'daii|force adept|force mystic|knight of ren|ren acolyte|hidden path)\b/.test(
      titleLower
    )
  ) {
    return 'force_order';
  }
  if (
    /\b(navy|naval|fleet|starfighter|pilot|wing commander|flight captain|tie|x-wing|admiral|commodore|ensign|midshipman|sub-lieutenant|lieutenant junior|star destroyer|cruiser|dreadnought|venator|helmsman|navigator|bomber|vector|swoop|podracer|racing|freighter captain|freight captain)\b/.test(
      combined
    )
  ) {
    return 'pilot_navy';
  }
  if (
    /senat|aide|diplomat|chancellor|moff|intel|isb|spy|agent|courier|attach[eé]|governor|minister|ministry|ambassador|archivist|watcher|keeper|fulcrum|representative|magistrate|justice|mayor|vizier|prefect|commissar|councilor|council advisor|chief of state|head of state|speaker|chair|delegate|lobbyist|policy|parliament|propagand|legislat|envoy|dignitary|civic|compnor|pacification|administrator|administration clerk|political|judiciary|bureau|loyalty officer|loyalist|broadcast director|superweapon project director|war-crimes/.test(
      combined
    )
  ) {
    return 'politics_intel';
  }
  if (
    /medic|doctor|surgeon|healer|biolog|scient|research|bacta|kolto|xenobiol|chemist|genetic|cloner|cyberneticist|physician|med-bay|orderly/.test(
      combined
    )
  ) {
    return 'medical_science';
  }
  if (
    /business owner|proprietor|merchant|trader|broker|guild|banker|magnate|baron|artisan|smith|forgemaster|armorer|cantina|chef|auction|mogul|executive|ceo|director|financier|entrepreneur|shipyard|drydock|shipbreaking|scrapper/.test(
      combined
    )
  ) {
    return 'artisan_merchant';
  }
  if (
    job.faction === 'mandalorians' ||
    /\b(army|trooper|corporal|sergeant|lieutenant|captain|major|colonel|brigadier|general|commander|marshal|commando|soldier|ranger|guard|warrior|sniper|scout|specforce|spec-ops|special forces|militia|saboteur|executioner|vanguard|shock trooper|spear-initiate)\b/.test(
      combined
    )
  ) {
    return 'military_combat';
  }
  return 'civilian_tech';
}

export function findTriggeredCareerMilestone(
  state: CharacterState,
  job: JobData | undefined,
  catalog: GameCatalog,
  allowGeneric = true
): CareerMilestoneData | null {
  if (!state.alive || !job || state.age < ADULT_AGE) return null;
  const alreadyUnlocked = new Set(state.unlockedMilestoneIds ?? []);
  const milestones = catalog.careerMilestones ?? [];

  const matchesBaseCriteria = (ms: CareerMilestoneData): boolean => {
    if (alreadyUnlocked.has(ms.id)) return false;
    if (job.rankTier < ms.min_rank_tier) return false;
    if (ms.eras.length > 0 && !ms.eras.includes(state.eraId)) return false;
    if (
      Array.isArray(ms.required_faction_ids) &&
      ms.required_faction_ids.length > 0 &&
      !ms.required_faction_ids.includes(job.faction)
    ) {
      return false;
    }
    return true;
  };

  for (const ms of milestones) {
    if (ms.trigger_job_ids.length > 0 && ms.trigger_job_ids.includes(job.id) && matchesBaseCriteria(ms)) {
      return ms;
    }
  }

  if (allowGeneric) {
    const arch = getJobArchetype(job);
    for (const ms of milestones) {
      if (ms.trigger_job_ids.length > 0 || !matchesBaseCriteria(ms)) continue;
      const pathMatch =
        (ms.path === 'force' && arch === 'force_order') ||
        (ms.path === 'military' && (arch === 'military_combat' || arch === 'pilot_navy')) ||
        (ms.path === 'political' && arch === 'politics_intel') ||
        (ms.path === 'civilian' &&
          (arch === 'civilian_tech' || arch === 'underworld_bounty' || arch === 'medical_science' || arch === 'artisan_merchant'));
      if (pathMatch) return ms;
    }
  }

  return null;
}

export function getUpcomingCareerMilestonesForEra(
  state: CharacterState,
  catalog: GameCatalog
): CareerMilestoneData[] {
  const unlocked = new Set(state.unlockedMilestoneIds ?? []);
  return (catalog.careerMilestones ?? []).filter(
    (ms) => !unlocked.has(ms.id) && ms.eras.includes(state.eraId)
  );
}

export function evaluateStatCheck(
  state: CharacterState,
  check?: StatCheck,
  catalog?: GameCatalog,
  extraLoreBonus = 0
): { passed: boolean; current: number; threshold: number; bonus: number } {
  if (!check) return { passed: true, current: 100, threshold: 0, bonus: 0 };
  const base = getCharacterStatValue(state, check.stat);
  let bonus = getMilestonePassiveBonusTotal(state, 'all_checks') + extraLoreBonus;
  if (check.stat === 'combat') {
    bonus += getMilestonePassiveBonusTotal(state, 'combat_check');
  } else if (check.stat === 'charisma') {
    bonus += getMilestonePassiveBonusTotal(state, 'diplomacy_check');
  } else if (check.stat === 'intellect' || check.stat === 'intelligence') {
    bonus += getMilestonePassiveBonusTotal(state, 'intellect_check');
  }
  if (catalog) {
    bonus += getForcePowerPassiveBonusTotal(state, catalog, 'all_checks');
    if (check.stat === 'combat') {
      bonus += getForcePowerPassiveBonusTotal(state, catalog, 'combat_check');
    } else if (check.stat === 'charisma') {
      bonus += getForcePowerPassiveBonusTotal(state, catalog, 'diplomacy_check');
    } else if (check.stat === 'intellect' || check.stat === 'intelligence') {
      bonus += getForcePowerPassiveBonusTotal(state, catalog, 'intellect_check');
    }
  }
  const crewBonus = getCrewPassiveBonuses(state);
  bonus += crewBonus.allChecks;
  if (check.stat === 'combat') bonus += crewBonus.combatChecks;
  else if (check.stat === 'charisma') bonus += crewBonus.charismaChecks;
  else if (check.stat === 'intellect' || check.stat === 'intelligence') {
    bonus += crewBonus.intellectChecks;
  }

  const loadoutBonus = getLoadoutCheckBonuses(state);
  bonus += loadoutBonus.all;
  if (check.stat === 'combat') bonus += loadoutBonus.combat;
  else if (check.stat === 'charisma') bonus += loadoutBonus.charisma;
  else if (check.stat === 'intellect' || check.stat === 'intelligence') {
    bonus += loadoutBonus.intellect;
  } else if (check.stat === 'forceLevel') {
    bonus += loadoutBonus.forceLevel;
  }

  const activeMaster = state.mentorship?.activeMaster;
  if (activeMaster) {
    const mappedStat = check.stat === 'intelligence' ? 'intellect' : check.stat;
    if (activeMaster.specialty === mappedStat) {
      bonus += Math.floor(activeMaster.bond / 20);
    }
  }

  if (extraLoreBonus === 0 && (state.loreMastery?.studiedLoreIds?.length ?? 0) > 0) {
    const loreSum = computeLoreMasterySummary(state, catalog);
    bonus += loreSum.eventCheckBonusAll;
    if (check.stat === 'charisma') bonus += loreSum.diplomacyCheckBonus;
    else if (check.stat === 'intellect' || check.stat === 'intelligence') {
      bonus += loreSum.historicalCheckBonus;
    } else if (check.stat === 'forceLevel') {
      bonus += loreSum.forceCheckBonus;
    }
  }

  const current = base + bonus;
  return {
    passed: current >= check.threshold,
    current,
    threshold: check.threshold,
    bonus,
  };
}

export function checkActivityEligibility(
  state: CharacterState,
  activity: LifeActivity
): EligibilityResult {
  const reasons: string[] = [];
  if (!state.alive) reasons.push('Character is deceased');
  if (state.prison) reasons.push('Unavailable while incarcerated');
  if (state.pendingTransitionId) reasons.push('Resolve galactic era crisis first');
  if (state.pendingCareerMilestoneId) reasons.push('Claim your career milestone commendation first');
  if (state.pendingEventId) reasons.push('Resolve active galactic event first');
  if (activity.requiresForceSensitive && !state.forceSensitive) {
    reasons.push('Requires Force Sensitivity');
  }
  const minAge = activity.minAge ?? 0;
  const maxAge = activity.maxAge ?? 200;
  if (state.age < minAge) reasons.push(`Unlocks at Age ${minAge}+`);
  if (state.age > maxAge) reasons.push(`Only available up to Age ${maxAge}`);
  if (activity.cost > 0 && state.credits < activity.cost) {
    reasons.push(`Need ${activity.cost.toLocaleString()} credits`);
  }
  if (isOutOfActions(state)) reasons.push('No annual actions remaining');
  return { eligible: reasons.length === 0, reasons };
}

export function getAvailableActivitiesForCharacter(
  state: CharacterState,
  catalog: GameCatalog
): LifeActivity[] {
  return catalog.life.activities.filter((act) => {
    if (act.requiresForceSensitive && !state.forceSensitive) return false;
    const minAge = act.minAge ?? 0;
    const maxAge = act.maxAge ?? 200;
    return state.age >= minAge && state.age <= maxAge;
  });
}

export function getVisibleActivitiesForCharacter(
  state: CharacterState,
  catalog: GameCatalog
): LifeActivity[] {
  return catalog.life.activities
    .filter((act) => {
      if (act.requiresForceSensitive && !state.forceSensitive) return false;
      const maxAge = act.maxAge ?? 200;
      return state.age <= maxAge;
    })
    .sort((a, b) => {
      const aLocked = state.age < (a.minAge ?? 0);
      const bLocked = state.age < (b.minAge ?? 0);
      if (aLocked !== bLocked) return aLocked ? 1 : -1;
      return (a.minAge ?? 0) - (b.minAge ?? 0);
    });
}

export function checkAssetEligibility(
  state: CharacterState,
  asset: LifeAsset
): EligibilityResult {
  const reasons: string[] = [];
  if (!state.alive) reasons.push('Character is deceased');
  if (state.prison) reasons.push('Unavailable while incarcerated');
  if (state.ownedAssetIds.includes(asset.id)) reasons.push('Already owned');
  const minAge = asset.minAge ?? 0;
  if (state.age < minAge) reasons.push(`Requires Age ${minAge}+`);
  if (state.credits < asset.price) {
    reasons.push(`Need ${asset.price.toLocaleString()} credits`);
  }
  return { eligible: reasons.length === 0, reasons };
}

export function getMinigamesForJob(job: JobData, catalog: GameCatalog): JobMinigameDef[] {
  const archetype = getJobArchetype(job);
  const specialty = getMeritSpecialty(job, archetype);
  const playableTypes = new Set(Object.values(catalog.minigames.jobArchetypes).flat().map(t => t.type));
  const assignments = getMeritMinigameAssignments(job, archetype).filter(([type]) => playableTypes.has(type));
  const baseBonus = Math.max(250, Math.round(job.salary * 0.14));
  return assignments.map(([type, goal, primaryStat], idx) => {
    const rankContext = getJobMinimumAge(job) < 16 ? 'Supervised training simulation' : job.rankTier <= 2 ? 'Qualification' : job.rankTier <= 5 ? 'Specialist assignment' : job.rankTier <= 9 ? 'Team assessment' : job.rankTier <= 13 ? 'Division review' : 'Executive assessment';
    const scenario = getDutyMinigameScenario(type, specialty, goal);
    const briefing = scenario ? getScenarioBriefing(scenario) : arcade[type];
    return {
      id: `${job.id}__duty_${specialty}_${type}`,
      jobId: job.id,
      type,
      scenario,
      title: `${job.title} — ${goal}`,
      subtitle: `${rankContext} for ${job.title} (Tier ${job.rankTier}). ${briefing.goal} ${meritRoleContext(job)}`,
      primaryStat,
      bonusCredits: Math.round(baseBonus * (1 + idx * 0.15)),
    };
  });
}

export function checkFunMinigameEligibility(
  state: CharacterState,
  mg: FunMinigameDef
): EligibilityResult {
  const reasons: string[] = [];
  if (!state.alive) reasons.push('Character is deceased');
  if (state.prison) reasons.push('Unavailable while incarcerated');
  if (state.pendingTransitionId || state.pendingEventId || state.pendingCareerMilestoneId) {
    reasons.push('Resolve active alert first');
  }
  if ((mg.requiresForceSensitive || mg.type === 'lightsaber_duel') && !state.forceSensitive) {
    reasons.push('Requires Force Sensitivity');
  }
  const minAge = Math.max(mg.minAge, ['sabacc','cantina_pazaak'].includes(mg.type) ? AGE_GATES.SABACC_GAMBLING : 0);
  if (state.age < minAge) reasons.push(`Unlocks at Age ${minAge}+`);
  if (mg.cost > 0 && state.credits < mg.cost) reasons.push(`Need ${mg.cost.toLocaleString()} credits`);
  if (isOutOfActions(state)) reasons.push('No annual actions remaining');
  return { eligible: reasons.length === 0, reasons };
}

export function checkJobMinigameEligibility(state: CharacterState, mg: JobMinigameDef, catalog: GameCatalog): EligibilityResult {
  const reasons: string[] = [];
  const job = getJobById(catalog, state.currentJobId);
  if (!state.alive) reasons.push('Character is deceased');
  if (state.prison) reasons.push('Unavailable while incarcerated');
  if (state.pendingTransitionId || state.pendingEventId || state.pendingCareerMilestoneId) reasons.push('Resolve active alert first');
  const canonical = job && mg.jobId === job.id ? getMinigamesForJob(job, catalog).find(v => v.id === mg.id && v.type === mg.type) : undefined;
  if (!job || !canonical) {
    reasons.push('Duty minigame is not part of your active assignment');
  } else if (!isJobAgeEligible(state.age, job)) {
    reasons.push(`Requires Age ${getJobMinimumAge(job)}+ for this assignment`);
  }
  const actual = canonical ?? mg;
  if (actual.primaryStat === 'forceLevel' && !state.forceSensitive && actual.type !== 'lightsaber_duel') reasons.push('Requires Force Sensitivity');
  if (actual.type === 'lightsaber_duel') {
    if (state.age < AGE_GATES.FORCE_DUEL) reasons.push(`Requires Age ${AGE_GATES.FORCE_DUEL}+`);
    if (!state.forceSensitive) reasons.push('Requires Force Sensitivity');
  }
  if ((actual.type === 'sabacc' || actual.type === 'cantina_pazaak') && state.age < AGE_GATES.SABACC_GAMBLING) reasons.push(`Requires Age ${AGE_GATES.SABACC_GAMBLING}+`);
  if (isOutOfActions(state)) reasons.push('No annual actions remaining');
  return { eligible: reasons.length === 0, reasons };
}

export function checkCrimeEligibility(
  state: CharacterState,
  crime: CrimeSidegig
): EligibilityResult {
  const reasons: string[] = [];
  if (!state.alive) reasons.push('Character is deceased');
  if (state.prison) reasons.push('Already serving a sentence');
  if (state.pendingTransitionId || state.pendingEventId || state.pendingCareerMilestoneId) {
    reasons.push('Resolve active alert first');
  }
  const adultOperation = ['crime_spice_run','crime_contraband_pack','crime_carbonite_smuggle_drop','crime_cantina_skim','crime_podrace_fix'].includes(crime.id);
  const minAge = Math.max(crime.minAge,adultOperation ? AGE_GATES.CONTRABAND_SMUGGLING : 0);
  if (state.age < minAge) reasons.push(`Unlocks at Age ${minAge}+`);
  if (isOutOfActions(state)) reasons.push('No annual actions remaining');
  return { eligible: reasons.length === 0, reasons };
}

export function validateCatalog(catalog: GameCatalog): string[] {
  const errors: string[] = [];
  const eraIds = new Set(catalog.eras.map((e) => e.id));
  const factionIds = new Set(catalog.factions.map((f) => f.id));
  const jobIds = new Set(catalog.jobs.map((j) => j.id));

  for (const era of catalog.eras) {
    if (era.nextEraId && !eraIds.has(era.nextEraId)) {
      errors.push(`Era "${era.id}" references missing nextEraId "${era.nextEraId}"`);
    }
    if (!factionIds.has(era.defaultFactionId)) {
      errors.push(`Era "${era.id}" references missing defaultFactionId "${era.defaultFactionId}"`);
    }
    for (const fid of era.activeFactions) {
      if (!factionIds.has(fid)) {
        errors.push(`Era "${era.id}" lists unknown activeFaction "${fid}"`);
      }
    }
  }

  for (const faction of catalog.factions) {
    if (!Array.isArray(faction.rank_ladder) || faction.rank_ladder.length < 5) {
      errors.push(`Faction "${faction.id}" must have at least a 5-tier rank_ladder`);
    }
    for (const eid of faction.eras) {
      if (!eraIds.has(eid)) {
        errors.push(`Faction "${faction.id}" references missing era "${eid}"`);
      }
    }
    for (const rivalId of faction.rivals) {
      if (!factionIds.has(rivalId)) {
        errors.push(`Faction "${faction.id}" rival "${rivalId}" does not exist`);
      }
    }
    for (const target of faction.can_defect_to) {
      if (!factionIds.has(target)) {
        errors.push(`Faction "${faction.id}" can_defect_to target "${target}" does not exist`);
      }
    }
  }

  for (const job of catalog.jobs) {
    if (!factionIds.has(job.faction)) {
      errors.push(`Job "${job.id}" references unknown faction "${job.faction}"`);
    }
    for (const eid of job.era) {
      if (!eraIds.has(eid)) {
        errors.push(`Job "${job.id}" references unknown era "${eid}"`);
      }
    }
    if (job.promotionPath.nextJobId && !jobIds.has(job.promotionPath.nextJobId)) {
      errors.push(`Job "${job.id}" promotion target "${job.promotionPath.nextJobId}" does not exist`);
    }
    const branchIds = job.promotionPath.branchJobIds ?? job.promotion_paths ?? [];
    for (const targetId of branchIds) {
      if (!jobIds.has(targetId)) {
        errors.push(`Job "${job.id}" promotion branch "${targetId}" does not exist`);
      }
    }
    if (
      typeof job.promotion_path !== 'undefined' &&
      job.promotion_path !== job.promotionPath.nextJobId
    ) {
      errors.push(`Job "${job.id}" promotion_path does not match promotionPath.nextJobId`);
    }
    if (typeof job.risk_level === 'number' && (job.risk_level < 0 || job.risk_level > 100)) {
      errors.push(`Job "${job.id}" risk_level must be between 0 and 100`);
    }
  }

  for (const ev of catalog.events) {
    const reqFactions = ev.required_factions ?? ev.factions ?? [];
    for (const fid of reqFactions) {
      if (!factionIds.has(fid)) {
        errors.push(`Event "${ev.id}" references unknown faction "${fid}"`);
      }
    }
    if (!Array.isArray(ev.choices) || ev.choices.length < 2) {
      errors.push(`Event "${ev.id}" must have at least 2 choices`);
    }
  }

  for (const tr of catalog.transitions) {
    if (!eraIds.has(tr.from_era) || !eraIds.has(tr.to_era)) {
      errors.push(`Transition "${tr.id}" has unknown from_era/to_era`);
    }
    if (!tr.faction_outcomes.default) {
      errors.push(`Transition "${tr.id}" missing default faction outcome`);
    }
  }

  for (const planet of catalog.planets ?? []) {
    for (const [eid, fid] of Object.entries(planet.controlling_faction_by_era)) {
      if (!eraIds.has(eid)) errors.push(`Planet "${planet.id}" references unknown era "${eid}"`);
      if (!factionIds.has(fid)) errors.push(`Planet "${planet.id}" references unknown faction "${fid}"`);
    }
  }

  for (const ship of catalog.starships ?? []) {
    for (const eid of ship.eras) {
      if (!eraIds.has(eid)) errors.push(`Starship "${ship.id}" references unknown era "${eid}"`);
    }
    if (ship.faction_restriction && !factionIds.has(ship.faction_restriction)) {
      errors.push(`Starship "${ship.id}" references unknown faction "${ship.faction_restriction}"`);
    }
  }

  for (const power of catalog.forcePowers ?? []) {
    if (power.tier < 1 || power.tier > 3) {
      errors.push(`Force power "${power.id}" has invalid tier ${power.tier}`);
    }
  }

  const shipIds = new Set((catalog.starships ?? []).map((s) => s.id));
  const validPaths = new Set(['military', 'civilian', 'political', 'force']);
  for (const ms of catalog.careerMilestones ?? []) {
    if (!validPaths.has(ms.path)) {
      errors.push(`Career milestone "${ms.id}" has invalid path "${ms.path}"`);
    }
    if (!Array.isArray(ms.trigger_job_ids)) {
      errors.push(`Career milestone "${ms.id}" must declare trigger_job_ids array`);
    }
    for (const eid of ms.eras) {
      if (!eraIds.has(eid)) {
        errors.push(`Career milestone "${ms.id}" references unknown era "${eid}"`);
      }
    }
    if (Array.isArray(ms.required_faction_ids)) {
      for (const fid of ms.required_faction_ids) {
        if (!factionIds.has(fid)) {
          errors.push(`Career milestone "${ms.id}" references unknown faction "${fid}"`);
        }
      }
    }
    if (ms.reward.grant_starship_id && shipIds.size > 0 && !shipIds.has(ms.reward.grant_starship_id)) {
      errors.push(
        `Career milestone "${ms.id}" references unknown grant_starship_id "${ms.reward.grant_starship_id}"`
      );
    }
    if (!Array.isArray(ms.choices) || ms.choices.length < 2) {
      errors.push(`Career milestone "${ms.id}" must have at least 2 ceremony choices`);
    }
  }

  const validActivityCats = new Set([
    'mind_body',
    'cantina_gambling',
    'underworld_heat',
    'social_status',
  ]);
  const allPlanetServices = new Set<string>();
  for (const p of catalog.planets ?? []) {
    for (const s of p.available_services) allPlanetServices.add(s);
  }
  for (const act of catalog.activities ?? []) {
    if (!validActivityCats.has(act.category)) {
      errors.push(`Activity "${act.id}" has invalid category "${act.category}"`);
    }
    if (act.max_per_year < 1) {
      errors.push(`Activity "${act.id}" must have max_per_year >= 1`);
    }
    if (act.risk_chance < 0 || act.risk_chance > 100) {
      errors.push(`Activity "${act.id}" risk_chance must be between 0 and 100`);
    }
    if (act.required_service && allPlanetServices.size > 0 && !allPlanetServices.has(act.required_service)) {
      errors.push(`Activity "${act.id}" requires unknown planet service "${act.required_service}"`);
    }
  }

  return errors;
}
