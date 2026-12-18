import electionsJson from '../data/elections.json';
import { spendActionPoint } from './actionPoints';
import { makeMonotonicChronicleId } from './chronicleIds';
import { recordGameplayDivergenceSignal } from './divergenceEngine';
import { computeActiveSenateLawEffects } from './forceAndSenate';
import type {
  ActiveElectionCampaign,
  CareerHistoryEntry,
  CharacterState,
  ChronicleEntry,
  ElectionActionDef,
  ElectionCampaignActionId,
  ElectionCatalogData,
  ElectionOutcomeBreakdown,
  ElectionOverview,
  ElectionPlankDef,
  ElectionRegimeMode,
  ElectionRegimeModeDef,
  ElectionState,
  ElectionTierDef,
  ElectionTierEligibilityView,
  ElectionTierId,
  GameCatalog,
  HeldPoliticalOffice,
  JobData,
  LegislativeBillDef,
  PendingElectionResolution,
} from './types';

export type RngFn = () => number;

const ADULT_POLITICAL_FLOOR_AGE = 16;

const NON_POLITICAL_CAREER_FACTIONS = new Set([
  'jedi_order',
  'bounty_hunters_guild',
  'hutt_cartel',
  'crimson_dawn',
  'pyke_syndicate',
  'black_sun',
  'mandalorians',
]);

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function getElectionCatalog(catalog?: GameCatalog): ElectionCatalogData {
  return catalog?.elections ?? (electionsJson as unknown as ElectionCatalogData);
}

export function resolveElectionRegimeMode(
  factionId: string,
  catalog?: GameCatalog
): ElectionRegimeModeDef {
  const ec = getElectionCatalog(catalog);
  const modes = Object.values(ec.regimeModes);
  for (const mode of modes) {
    if (mode.factions.includes(factionId)) {
      return mode;
    }
  }
  return ec.regimeModes.democratic_election;
}

export function getLegislativeBills(catalog?: GameCatalog): LegislativeBillDef[] {
  const ec = getElectionCatalog(catalog);
  return ec.legislativeBills ?? [];
}

export function getRallyApplausePhrases(
  factionId: string,
  catalog?: GameCatalog
): string[] {
  const regime = resolveElectionRegimeMode(factionId, catalog);
  if (regime.rallyApplausePhrases && regime.rallyApplausePhrases.length > 0) {
    return regime.rallyApplausePhrases;
  }
  return ['Standing Ovation!', 'Cheers Erupt!', 'Supporters Rallied!'];
}

export function resolveLocalizedOfficeTitle(
  tierDef: ElectionTierDef,
  regimeMode: ElectionRegimeMode,
  factionId: string,
  eraId: string
): string {
  const eraOverride = tierDef.eraTitleOverrides?.[eraId]?.[regimeMode];
  if (eraOverride) return eraOverride;
  const factionOverride = tierDef.factionTitleOverrides?.[factionId];
  if (factionOverride) return factionOverride;
  return tierDef.defaultTitles[regimeMode] ?? tierDef.name;
}

export function ensureElectionState(
  state: Pick<CharacterState, 'electionState'>
): ElectionState {
  const raw = state.electionState;
  if (!raw || typeof raw !== 'object') {
    return {
      activeCampaign: null,
      heldOffice: null,
      pendingResolution: null,
      history: [],
    };
  }
  return {
    activeCampaign: raw.activeCampaign ?? null,
    heldOffice: raw.heldOffice ?? null,
    pendingResolution: raw.pendingResolution ?? null,
    history: Array.isArray(raw.history) ? raw.history : [],
  };
}

const TIER_EXECUTIVE_SALARY_FLOOR: Record<number, number> = {
  1: 5500,
  2: 12000,
  3: 24000,
  4: 48000,
  5: 90000,
  6: 180000,
};

const ELECTED_OFFICE_JOB_REGISTRY = new Map<string, JobData>();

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

export function registerElectedOfficeJob(job: JobData): JobData {
  ELECTED_OFFICE_JOB_REGISTRY.set(job.id, job);
  return job;
}

export function getRegisteredElectedOfficeJob(
  jobId: string | null | undefined
): JobData | undefined {
  if (!jobId) return undefined;
  return ELECTED_OFFICE_JOB_REGISTRY.get(jobId);
}

function roundToNearest500(amount: number): number {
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
  registerElectedOfficeJob(job);
  if (state.currentJobId && isElectedOfficeJobId(state.currentJobId) && state.currentJobId !== job.id) {
    registerElectedOfficeJob({ ...job, id: state.currentJobId });
  }
  return job;
}

function getCharacterCareerRankTier(state: CharacterState, catalog: GameCatalog): number {
  const currentJob = state.currentJobId
    ? catalog.jobs.find((j) => j.id === state.currentJobId) ??
      getRegisteredElectedOfficeJob(state.currentJobId)
    : undefined;
  return Math.max(1, state.highestRankTier ?? 1, currentJob?.rankTier ?? 0);
}

export function getHighestWonElectionTier(state: CharacterState): number {
  const es = ensureElectionState(state);
  let best = es.heldOffice?.tierNumber ?? 0;
  for (const h of es.history) {
    if (h.won && h.tierNumber > best) {
      best = h.tierNumber;
    }
  }
  return best;
}

export function getAnnualOfficeStipend(state: Pick<CharacterState, 'prison' | 'electionState'>): number {
  if (state.prison) return 0;
  const held = state.electionState?.heldOffice;
  if (!held) return 0;
  // Elected offices now act as the player's full-time career job paying their full salary equivalent,
  // avoiding double-dipping; legacy additive mandates retain their stipend fallback.
  return held.inductedAsJob ? 0 : held.annualStipend;
}

function getEffectiveMaxHeatForTier(
  tierDef: ElectionTierDef,
  regimeMode: ElectionRegimeMode
): number {
  return regimeMode === 'syndicate_patronage'
    ? Math.min(90, tierDef.maxHeat + 30)
    : tierDef.maxHeat;
}

export function evaluateElectionTierEligibility(
  state: CharacterState,
  tierDef: ElectionTierDef,
  catalog: GameCatalog
): ElectionTierEligibilityView {
  const regime = resolveElectionRegimeMode(state.factionId, catalog);
  const localizedTitle = resolveLocalizedOfficeTitle(
    tierDef,
    regime.id,
    state.factionId,
    state.eraId
  );
  const effectiveMaxHeat = getEffectiveMaxHeatForTier(tierDef, regime.id);
  const es = ensureElectionState(state);
  const highestWonTier = getHighestWonElectionTier(state);
  const careerTier = getCharacterCareerRankTier(state, catalog);
  const rep = state.factionRep?.[state.factionId] ?? 0;
  const fame = state.celebrity?.fame ?? 0;
  const reasons: string[] = [];

  if (!state.alive) reasons.push('Character is deceased.');
  if (state.prison) reasons.push('Cannot run for office while incarcerated.');

  const requiredAge = Math.max(ADULT_POLITICAL_FLOOR_AGE, tierDef.minAge);
  if (state.age < requiredAge) {
    reasons.push(`Requires Age ${requiredAge}+ (current: ${state.age}).`);
  }

  if (es.pendingResolution) {
    reasons.push(`Resolve pending ${regime.decisionDayLabel} results first.`);
  }
  if (es.activeCampaign) {
    reasons.push(`Already campaigning for ${es.activeCampaign.officeTitle}.`);
  }

  if ((state.galactic_heat ?? 0) > effectiveMaxHeat) {
    reasons.push(
      `Galactic Heat too high (${Math.round(state.galactic_heat ?? 0)} > max ${effectiveMaxHeat}).`
    );
  }

  if (state.credits < tierDef.filingDeposit) {
    reasons.push(
      `Requires ${tierDef.filingDeposit.toLocaleString()} cr filing deposit.`
    );
  }

  let dualGateMode: ElectionTierEligibilityView['dualGateMode'] = 'open_adult';
  let dualGateSummary = 'Open to any adult citizen';

  if (tierDef.requiresPriorTier !== null) {
    const priorOk = highestWonTier >= tierDef.requiresPriorTier;
    const bypass = tierDef.prestigeBypass;
    const prestigeOk = Boolean(
      bypass &&
        (rep >= bypass.minFactionRep ||
          careerTier >= bypass.minCareerTier ||
          fame >= bypass.minFame)
    );

    if (priorOk) {
      dualGateMode = 'prior_office';
      dualGateSummary = `Qualified via Tier ${tierDef.requiresPriorTier}+ elected office`;
    } else if (prestigeOk) {
      dualGateMode = 'prestige_bypass';
      dualGateSummary = 'Qualified via faction standing, rank, or fame';
    } else {
      dualGateMode = 'locked_gate';
      const bypassText = bypass
        ? ` OR Rep ${bypass.minFactionRep}+ / Career Tier ${bypass.minCareerTier}+ / Fame ${bypass.minFame}+`
        : '';
      dualGateSummary = `Requires prior Tier ${tierDef.requiresPriorTier}+ office${bypassText}`;
      reasons.push(dualGateSummary);
    }
  }

  const isCurrentOffice = Boolean(
    es.heldOffice && es.heldOffice.tierId === tierDef.id && es.heldOffice.factionId === state.factionId
  );
  const isTargetCampaign = Boolean(
    es.activeCampaign && es.activeCampaign.tierId === tierDef.id
  );

  const estimatedSalary = computeElectedOfficeSalaryEquivalent(
    tierDef,
    state.factionId,
    state.eraId,
    catalog
  );

  return {
    tier: tierDef,
    localizedTitle,
    estimatedSalary,
    effectiveMaxHeat,
    eligible: reasons.length === 0,
    reasons,
    lockReason: reasons[0] ?? null,
    isCurrentOffice,
    isTargetCampaign,
    dualGateMode,
    dualGateSummary,
  };
}

export function getElectionOverview(
  state: CharacterState,
  catalog: GameCatalog
): ElectionOverview {
  const ec = getElectionCatalog(catalog);
  const regime = resolveElectionRegimeMode(state.factionId, catalog);
  const electionState = ensureElectionState(state);
  const tiers = ec.tiers.map((t) => evaluateElectionTierEligibility(state, t, catalog));
  const availablePlanks = ec.planks.filter((p) => p.regimes.includes(regime.id));

  return {
    regime,
    state: electionState,
    tiers,
    availablePlanks,
    highestHeldTierNumber: getHighestWonElectionTier(state),
    effectiveAnnualMandateStipend: getAnnualOfficeStipend(state),
    canVoteNow: Boolean(
      electionState.activeCampaign &&
        !electionState.pendingResolution &&
        state.currentYear >= electionState.activeCampaign.electionYear
    ),
    isFinalTermYear: Boolean(
      electionState.heldOffice &&
        electionState.heldOffice.termYearsLeft === 1 &&
        !electionState.activeCampaign
    ),
  };
}

function getPlankRegimeBonus(plank: ElectionPlankDef, regime: ElectionRegimeMode): number {
  switch (regime) {
    case 'democratic_election':
      return plank.pollBonusDemocratic;
    case 'authoritarian_lobbying':
      return plank.pollBonusAuthoritarian;
    case 'syndicate_patronage':
      return plank.pollBonusSyndicate;
    case 'council_convocation':
      return plank.pollBonusCouncil;
  }
}

export function declareCandidacy(
  state: CharacterState,
  tierId: ElectionTierId,
  plankIds: string[],
  catalog: GameCatalog,
  rng: RngFn = Math.random
): { state: CharacterState; success: boolean; message: string } {
  const ec = getElectionCatalog(catalog);
  const tierDef = ec.tiers.find((t) => t.id === tierId);
  if (!tierDef) {
    return { state, success: false, message: 'Unknown political office tier.' };
  }

  const check = evaluateElectionTierEligibility(state, tierDef, catalog);
  if (!check.eligible) {
    return { state, success: false, message: check.lockReason ?? 'Not eligible to run.' };
  }

  const regime = resolveElectionRegimeMode(state.factionId, catalog);
  const validPlankSet = new Set(
    ec.planks.filter((p) => p.regimes.includes(regime.id)).map((p) => p.id)
  );
  const uniqueSelected = Array.from(new Set(plankIds)).filter((id) => validPlankSet.has(id));
  if (uniqueSelected.length !== 2) {
    return {
      state,
      success: false,
      message: 'Select exactly 2 valid platform planks for your campaign.',
    };
  }

  const es = ensureElectionState(state);
  const rivalPool = ec.rivalNames;
  const rivalTemplate =
    rivalPool[Math.floor(rng() * rivalPool.length)] ?? rivalPool[0];
  const rep = state.factionRep?.[state.factionId] ?? 0;
  const charisma = state.stats.charisma;
  const fame = state.celebrity?.fame ?? 0;
  const isReelection = Boolean(es.heldOffice && es.heldOffice.tierId === tierId);

  const plankFit = uniqueSelected.reduce((sum, pid) => {
    const p = ec.planks.find((item) => item.id === pid);
    return sum + (p ? getPlankRegimeBonus(p, regime.id) : 0);
  }, 0);

  const initialPlayerPoll = clamp(
    Math.round(
      24 +
        (charisma - 40) * 0.14 +
        rep * 0.14 +
        fame * 0.08 +
        plankFit * 0.5 +
        (isReelection ? 6 : 0)
    ),
    14,
    48
  );
  const initialRivalPoll = clamp(
    Math.round(tierDef.rivalBaseStrength - rep * 0.08 - (isReelection ? 3 : 0)),
    22,
    52
  );

  const planet = catalog.planets.find((p) => p.id === state.currentPlanetId);
  const planetName = planet?.name ?? state.homeworld ?? 'Coruscant';
  const electionYear = state.currentYear + tierDef.campaignYears;
  const campaignId = `elec_${state.currentYear}_${tierDef.id}_${Math.floor(rng() * 10000)}`;

  const activeCampaign: ActiveElectionCampaign = {
    id: campaignId,
    tierId: tierDef.id,
    tierNumber: tierDef.tierNumber,
    tierRoman: tierDef.roman,
    officeTitle: check.localizedTitle,
    factionId: state.factionId,
    eraId: state.eraId,
    regimeMode: regime.id,
    planetId: state.currentPlanetId,
    planetName,
    startedYear: state.currentYear,
    electionYear,
    termYears: tierDef.termYears,
    filingDeposit: tierDef.filingDeposit,
    annualStipend: tierDef.annualStipend,
    unlockedPoliticalRankTier: tierDef.unlockedPoliticalRankTier,
    selectedPlankIds: uniqueSelected,
    playerPollPct: initialPlayerPoll,
    rivalPollPct: Math.min(initialRivalPoll, 92 - initialPlayerPoll),
    warChestCredits: 0,
    scandalExposure: 0,
    debatesWon: 0,
    actionsTakenThisYear: [],
    totalActionsTaken: 0,
    rival: {
      name: rivalTemplate.name,
      species: rivalTemplate.species,
      archetype: rivalTemplate.archetype,
      vulnerability: rivalTemplate.vulnerability,
      baseStrength: tierDef.rivalBaseStrength,
    },
  };

  const entry: ChronicleEntry = {
    id: makeMonotonicChronicleId('elec_start', state.currentYear, state.age, state.chronicle.length + 1),
    year: state.currentYear,
    age: state.age,
    type: 'career',
    title: `Declared Candidacy: ${check.localizedTitle}`,
    body: `Filed a ${regime.processNoun.toLowerCase()} for ${check.localizedTitle} on ${planetName} (${tierDef.filingDeposit.toLocaleString()} cr deposit). Primary opponent: ${rivalTemplate.name} (${rivalTemplate.archetype}).`,
  };

  const nextState: CharacterState = {
    ...state,
    credits: state.credits - tierDef.filingDeposit,
    electionState: {
      ...es,
      activeCampaign,
    },
    chronicle: [entry, ...state.chronicle].slice(0, 120),
  };

  return {
    state: nextState,
    success: true,
    message: `Candidacy filed for ${check.localizedTitle}! ${regime.decisionDayLabel} is set for ${tierDef.campaignYears} year${tierDef.campaignYears === 1 ? '' : 's'} ahead.`,
  };
}

export function getCampaignActionCost(
  campaign: ActiveElectionCampaign,
  actionDef: ElectionActionDef
): number {
  if (actionDef.costMultiplierDeposit <= 0 && actionDef.minCost <= 0) return 0;
  return Math.max(
    actionDef.minCost,
    Math.round(campaign.filingDeposit * actionDef.costMultiplierDeposit)
  );
}

export function getCampaignActionLabel(
  actionId: ElectionCampaignActionId,
  regime: ElectionRegimeModeDef
): string {
  switch (actionId) {
    case 'rally':
      return regime.rallyLabel;
    case 'debate':
      return regime.debateLabel;
    case 'fundraise':
      return regime.fundraiseLabel;
    case 'attack_rival':
      return regime.smearLabel;
    case 'canvass':
      return regime.canvassLabel;
  }
}

export function runCampaignAction(
  state: CharacterState,
  actionId: ElectionCampaignActionId,
  catalog: GameCatalog,
  rng: RngFn = Math.random
): {
  state: CharacterState;
  success: boolean;
  message: string;
  pollGain?: number;
  actionLabel?: string;
} {
  if (!state.alive) return { state, success: false, message: 'Character is deceased.' };
  if (state.prison) return { state, success: false, message: 'Cannot campaign from prison.' };

  const es = ensureElectionState(state);
  if (es.pendingResolution) {
    return { state, success: false, message: 'Acknowledge pending Election Day results first.' };
  }
  const campaign = es.activeCampaign;
  if (!campaign) {
    return { state, success: false, message: 'No active political campaign underway.' };
  }

  const ec = getElectionCatalog(catalog);
  const actionDef = ec.actions.find((a) => a.id === actionId);
  if (!actionDef) {
    return { state, success: false, message: 'Unknown campaign maneuver.' };
  }

  if (
    (actionId === 'debate' || actionId === 'fundraise') &&
    campaign.actionsTakenThisYear.includes(actionId)
  ) {
    const regime = resolveElectionRegimeMode(campaign.factionId, catalog);
    return {
      state,
      success: false,
      message: `${getCampaignActionLabel(actionId, regime)} already completed this galactic year.`,
    };
  }

  const cost = getCampaignActionCost(campaign, actionDef);
  const totalFunds = campaign.warChestCredits + state.credits;
  if (totalFunds < cost) {
    return {
      state,
      success: false,
      message: `Requires ${cost.toLocaleString()} cr (campaign war chest + personal credits).`,
    };
  }

  const apSpend = spendActionPoint(state, `election:${actionId}`, actionDef.apCost);
  if (!apSpend.allowed) {
    return { state, success: false, message: apSpend.message };
  }

  const fromWarChest = Math.min(campaign.warChestCredits, cost);
  const fromPersonal = cost - fromWarChest;
  let nextWarChest = campaign.warChestCredits - fromWarChest;
  const nextPersonalCredits = state.credits - fromPersonal;

  let playerPollPct = campaign.playerPollPct;
  let rivalPollPct = campaign.rivalPollPct;
  let scandalExposure = campaign.scandalExposure;
  let debatesWon = campaign.debatesWon;
  let morale = state.stats.morale;
  let politicalCorruption = state.politicalCorruption ?? 0;

  const regime = resolveElectionRegimeMode(campaign.factionId, catalog);
  const actionLabel = getCampaignActionLabel(actionId, regime);
  const charisma = state.stats.charisma;
  const intellect = state.stats.intellect;
  const fame = state.celebrity?.fame ?? 0;

  let message = '';
  let pollGainDelta = 0;

  const senateLawFx = computeActiveSenateLawEffects(state, catalog);

  if (actionId === 'rally') {
    const bonus = Math.floor(charisma / 30);
    const gain = (actionDef.basePollGain ?? 6) + bonus;
    const rDelta = actionDef.rivalDelta ?? -2;
    playerPollPct += gain;
    rivalPollPct += rDelta;
    pollGainDelta = gain;
    message = `${actionLabel} electrified supporters: +${gain}% support (Rival ${rDelta}%).`;
  } else if (actionId === 'debate') {
    const difficulty = 46 + campaign.tierNumber * 5 - Math.floor(fame / 15);
    const rollScore = Math.max(charisma, intellect) + Math.floor(rng() * 26);
    if (rollScore >= difficulty) {
      const gain = actionDef.basePollGain ?? 10;
      playerPollPct += gain;
      rivalPollPct -= 4;
      debatesWon += 1;
      message = `${actionLabel} victory! Commanded the podium against ${campaign.rival.name} (+${gain}% support, Rival -4%).`;
    } else {
      const loss = Math.abs(actionDef.failPollLoss ?? -4);
      playerPollPct -= loss;
      rivalPollPct += 3;
      message = `${actionLabel} stumbled under cross-examination (-${loss}% support, Rival +3%).`;
    }
  } else if (actionId === 'fundraise') {
    const chestGain =
      (actionDef.baseWarChestGain ?? 3200) +
      campaign.tierNumber * 1600 +
      charisma * 35;
    nextWarChest += chestGain;
    const effectiveFundScandal = clamp(
      actionDef.scandalRisk + senateLawFx.campaignScandalRiskDelta,
      2,
      65
    );
    const triggeredScandal = rng() * 100 < effectiveFundScandal;
    if (triggeredScandal) {
      scandalExposure = clamp(scandalExposure + 12, 0, 100);
      politicalCorruption = clamp(politicalCorruption + 5, 0, 100);
      message = `${actionLabel} raised +${chestGain.toLocaleString()} cr for the war chest, though whispered donor ties raised scandal risk (+12 Scandal).`;
    } else {
      message = `${actionLabel} secured +${chestGain.toLocaleString()} cr for your campaign war chest.`;
    }
  } else if (actionId === 'attack_rival') {
    const insightReduction = intellect >= 55 ? 0.5 : 1;
    const effectiveScandalChance = clamp(
      actionDef.scandalRisk * insightReduction + senateLawFx.campaignScandalRiskDelta,
      2,
      65
    );
    const backfired = rng() * 100 < effectiveScandalChance;
    if (backfired) {
      scandalExposure = clamp(scandalExposure + 16, 0, 100);
      politicalCorruption = clamp(politicalCorruption + 6, 0, 100);
      playerPollPct -= 2;
      rivalPollPct -= 3;
      message = `${actionLabel} leaked awkwardly—${campaign.rival.name} took -3% damage, but media scrutiny hit you (-2% support, +16 Scandal).`;
    } else {
      const gain = actionDef.basePollGain ?? 4;
      const rDelta = actionDef.rivalDelta ?? -9;
      playerPollPct += gain;
      rivalPollPct += rDelta;
      message = `Exploited ${campaign.rival.name}'s ${campaign.rival.vulnerability.toLowerCase()}: +${gain}% support (Rival ${rDelta}%).`;
    }
  } else if (actionId === 'canvass') {
    const gain = actionDef.basePollGain ?? 4;
    const rDelta = actionDef.rivalDelta ?? -1;
    const mGain = actionDef.moraleGain ?? 4;
    playerPollPct += gain;
    rivalPollPct += rDelta;
    morale = clamp(morale + mGain, 0, 100);
    message = `${actionLabel} built grassroots momentum: +${gain}% support and +${mGain} Morale.`;
  }

  playerPollPct = clamp(playerPollPct, 5, 88);
  rivalPollPct = clamp(rivalPollPct, 5, 88);
  if (playerPollPct + rivalPollPct > 96) {
    rivalPollPct = Math.max(4, 96 - playerPollPct);
  }

  const updatedCampaign: ActiveElectionCampaign = {
    ...campaign,
    playerPollPct,
    rivalPollPct,
    warChestCredits: nextWarChest,
    scandalExposure,
    debatesWon,
    actionsTakenThisYear: [...campaign.actionsTakenThisYear, actionId],
    totalActionsTaken: campaign.totalActionsTaken + 1,
  };

  return {
    state: {
      ...apSpend.state,
      credits: nextPersonalCredits,
      politicalCorruption,
      stats: { ...apSpend.state.stats, morale },
      electionState: {
        ...es,
        activeCampaign: updatedCampaign,
      },
    },
    success: true,
    message,
    pollGain: pollGainDelta > 0 ? pollGainDelta : undefined,
    actionLabel,
  };
}

export function withdrawFromCampaign(
  state: CharacterState,
  catalog: GameCatalog
): { state: CharacterState; success: boolean; message: string } {
  const es = ensureElectionState(state);
  const campaign = es.activeCampaign;
  if (!campaign) {
    return { state, success: false, message: 'No active campaign to withdraw from.' };
  }
  const regime = resolveElectionRegimeMode(campaign.factionId, catalog);
  const entry: ChronicleEntry = {
    id: makeMonotonicChronicleId('elec_wd', state.currentYear, state.age, state.chronicle.length + 1),
    year: state.currentYear,
    age: state.age,
    type: 'career',
    title: `Withdrew from ${campaign.officeTitle} Race`,
    body: `Suspended your ${regime.processNoun.toLowerCase()} for ${campaign.officeTitle}, forfeiting the ${campaign.filingDeposit.toLocaleString()} cr deposit.`,
  };

  return {
    state: {
      ...state,
      stats: { ...state.stats, morale: clamp(state.stats.morale - 3, 0, 100) },
      electionState: {
        ...es,
        activeCampaign: null,
      },
      chronicle: [entry, ...state.chronicle].slice(0, 120),
    },
    success: true,
    message: `Withdrew candidacy for ${campaign.officeTitle}.`,
  };
}

function isPoliticalCatalogJob(job: JobData): boolean {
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

function jobMatchesEra(job: JobData, eraId: string): boolean {
  return Array.isArray(job.era) ? job.era.includes(eraId) : job.era === eraId;
}

export function findMatchingPoliticalJobForOffice(
  tierNumber: number,
  unlockedRankTier: number,
  factionId: string,
  eraId: string,
  catalog: GameCatalog
): JobData | null {
  if (NON_POLITICAL_CAREER_FACTIONS.has(factionId)) return null;
  const candidates = catalog.jobs.filter(
    (j) => jobMatchesEra(j, eraId) && j.faction === factionId && isPoliticalCatalogJob(j)
  );
  if (candidates.length === 0) return null;

  const targetTier = unlockedRankTier;
  const scored = candidates
    .map((job) => ({
      job,
      diff: Math.abs(job.rankTier - targetTier),
      inRange: job.rankTier >= Math.max(1, targetTier - 2) && job.rankTier <= targetTier + 2,
    }))
    .filter((item) => item.inRange || tierNumber >= 5)
    .sort((a, b) => a.diff - b.diff || b.job.rankTier - a.job.rankTier);

  return scored[0]?.job ?? null;
}

function closeCareerEntries(
  history: CareerHistoryEntry[],
  endYear: number
): CareerHistoryEntry[] {
  return history.map((entry) =>
    entry.endYear === null
      ? {
          ...entry,
          endYear,
          yearsServed: Math.max(1, endYear - entry.startYear),
        }
      : entry
  );
}

export function resolveElectionDay(
  state: CharacterState,
  catalog: GameCatalog,
  rng: RngFn = Math.random
): { state: CharacterState; won: boolean; resolution: PendingElectionResolution | null } {
  const es = ensureElectionState(state);
  const campaign = es.activeCampaign;
  if (!campaign) {
    return { state, won: false, resolution: null };
  }

  const ec = getElectionCatalog(catalog);
  const regime = resolveElectionRegimeMode(campaign.factionId, catalog);
  const rep = state.factionRep?.[campaign.factionId] ?? 0;
  const fame = state.celebrity?.fame ?? 0;

  const platformFit = campaign.selectedPlankIds.reduce((sum, pid) => {
    const p = ec.planks.find((item) => item.id === pid);
    return sum + (p ? getPlankRegimeBonus(p, regime.id) : 0);
  }, 0);

  const debateMomentum = campaign.debatesWon * 3;
  const standingBonus = Math.round(clamp(rep / 12, -5, 8) + clamp(fame / 25, 0, 4));
  const scandalPenalty = Math.round(campaign.scandalExposure * 0.28);
  const incumbencyBonus =
    es.heldOffice && es.heldOffice.tierNumber >= campaign.tierNumber ? 3 : 0;

  const undecided = Math.max(0, 100 - campaign.playerPollPct - campaign.rivalPollPct);
  const netEdge =
    platformFit +
    debateMomentum +
    standingBonus +
    incumbencyBonus -
    scandalPenalty +
    (rng() - 0.5) * 6;
  const undecidedPlayerShare = clamp(0.5 + netEdge * 0.02, 0.15, 0.85);
  const rawPlayerShare =
    campaign.playerPollPct + undecided * undecidedPlayerShare + netEdge * 0.35;
  let finalPlayerSharePct = clamp(Math.round(rawPlayerShare), 18, 84);
  if (finalPlayerSharePct === 50) {
    finalPlayerSharePct = netEdge >= 0 ? 51 : 49;
  }
  const finalRivalSharePct = 100 - finalPlayerSharePct;
  const won = finalPlayerSharePct > finalRivalSharePct;
  const marginPct = Math.abs(finalPlayerSharePct - finalRivalSharePct);

  const breakdown: ElectionOutcomeBreakdown = {
    basePolling: campaign.playerPollPct,
    platformFit,
    debateMomentum,
    standingBonus,
    scandalPenalty,
    incumbencyBonus,
    finalPlayerSharePct,
    finalRivalSharePct,
    undecidedSplitPct: Math.round(undecided * undecidedPlayerShare),
  };

  let nextJobId = state.currentJobId;
  let nextYearsInJob = state.yearsInCurrentJob;
  let nextCareerHistory = state.careerHistory;
  let nextRetirement = state.retirement;
  let nextHighestRank = state.highestRankTier ?? 1;
  let nextPoliticalPromotionBoost = state.politicalPromotionBoost ?? 0;
  let nextPendingPromotionOffer = state.pendingPromotionOffer ?? null;
  let inductedJobTitle: string | null = null;
  let resignedPriorJobTitle: string | null = null;
  let equivalentSalary: number | undefined;
  const grantedAdditiveMandate = false;
  let nextHeldOffice = es.heldOffice;

  const currentJob = state.currentJobId
    ? catalog.jobs.find((j) => j.id === state.currentJobId) ??
      getRegisteredElectedOfficeJob(state.currentJobId)
    : undefined;
  const tierDef = ec.tiers.find((t) => t.id === campaign.tierId);

  let nextRep = { ...state.factionRep };
  let nextCharisma = state.stats.charisma;
  let nextMorale = state.stats.morale;
  let nextCelebrity = state.celebrity;

  if (won) {
    const prevTerms =
      es.heldOffice && es.heldOffice.tierId === campaign.tierId
        ? es.heldOffice.termsServed
        : 0;
    const electedJobId = makeElectedOfficeJobId(
      campaign.tierId,
      campaign.factionId,
      campaign.eraId
    );
    equivalentSalary = tierDef
      ? computeElectedOfficeSalaryEquivalent(tierDef, campaign.factionId, campaign.eraId, catalog)
      : roundToNearest500(
          Math.max(
            campaign.annualStipend,
            TIER_EXECUTIVE_SALARY_FLOOR[campaign.tierNumber] ??
              campaign.unlockedPoliticalRankTier * 6000
          )
        );

    const isSameSeatReelection = Boolean(
      state.currentJobId && state.currentJobId === electedJobId
    );

    if (state.currentJobId && !isSameSeatReelection) {
      resignedPriorJobTitle =
        currentJob?.title ??
        es.heldOffice?.officeTitle ??
        state.careerHistory.find((entry) => entry.endYear === null)?.title ??
        'Previous Role';
    }

    nextHeldOffice = {
      tierId: campaign.tierId,
      tierNumber: campaign.tierNumber,
      tierRoman: campaign.tierRoman,
      officeTitle: campaign.officeTitle,
      factionId: campaign.factionId,
      eraId: campaign.eraId,
      regimeMode: campaign.regimeMode,
      planetId: campaign.planetId,
      planetName: campaign.planetName,
      electedYear: state.currentYear,
      termYears: campaign.termYears,
      termYearsLeft: campaign.termYears,
      annualStipend: campaign.annualStipend,
      equivalentSalary,
      unlockedPoliticalRankTier: campaign.unlockedPoliticalRankTier,
      approvalRating: clamp(54 + Math.round(marginPct * 0.6), 46, 94),
      inductedAsJob: true,
      linkedJobId: electedJobId,
      termsServed: prevTerms + 1,
    };

    const officeJob = buildJobDataForHeldOffice(nextHeldOffice, catalog);
    registerElectedOfficeJob(officeJob);

    if (!isSameSeatReelection) {
      nextCareerHistory = closeCareerEntries(nextCareerHistory, state.currentYear);
      nextCareerHistory = [
        ...nextCareerHistory,
        {
          jobId: officeJob.id,
          title: officeJob.title,
          factionId: officeJob.faction,
          rankTier: officeJob.rankTier,
          startYear: state.currentYear,
          endYear: null,
          yearsServed: 0,
        },
      ];
      nextJobId = officeJob.id;
      nextYearsInJob = 0;
      nextPoliticalPromotionBoost = 0;
      nextPendingPromotionOffer = null;
    }

    nextRetirement = null;
    nextHighestRank = Math.max(
      nextHighestRank,
      officeJob.rankTier,
      campaign.unlockedPoliticalRankTier
    );
    inductedJobTitle = officeJob.title;

    nextRep[campaign.factionId] = clamp(
      (nextRep[campaign.factionId] ?? 0) + 8 + campaign.tierNumber,
      -100,
      100
    );
    nextCharisma = clamp(nextCharisma + 3, 0, 100);
    nextMorale = clamp(nextMorale + 10, 0, 100);
    if (nextCelebrity) {
      nextCelebrity = {
        ...nextCelebrity,
        fame: clamp(nextCelebrity.fame + 4 + campaign.tierNumber * 2, 0, 100),
      };
    }
  } else {
    nextCharisma = clamp(nextCharisma + 2, 0, 100);
    nextMorale = clamp(nextMorale - 4, 0, 100);
  }

  const headline = won
    ? `${state.name} ${regime.victoryVerb} as ${campaign.officeTitle}`
    : `${campaign.rival.name} Defeats ${state.name} for ${campaign.officeTitle}`;

  const salaryText = equivalentSalary ? `${equivalentSalary.toLocaleString()} cr/yr` : '';
  const summary = won
    ? `Secured ${finalPlayerSharePct}% of the ${regime.seatHolderNoun.toLowerCase()} against ${campaign.rival.name} (${finalRivalSharePct}%).${
        resignedPriorJobTitle
          ? ` Automatically resigned from ${resignedPriorJobTitle} and assumed full-time office as ${campaign.officeTitle} (${salaryText}).`
          : nextHeldOffice && nextHeldOffice.termsServed > 1
            ? ` Re-elected to Term #${nextHeldOffice.termsServed} as ${campaign.officeTitle} (${salaryText}).`
            : ` Assumed full-time office as ${campaign.officeTitle} (${salaryText}).`
      }`
    : `Fell short at ${finalPlayerSharePct}% against ${campaign.rival.name}'s ${finalRivalSharePct}%. Your public profile grew (+2 Charisma), leaving a mark for future campaigns.`;

  const pendingResolution: PendingElectionResolution = {
    campaignId: campaign.id,
    tierId: campaign.tierId,
    tierNumber: campaign.tierNumber,
    tierRoman: campaign.tierRoman,
    officeTitle: campaign.officeTitle,
    factionId: campaign.factionId,
    regimeMode: campaign.regimeMode,
    decisionDayLabel: regime.decisionDayLabel,
    victoryVerb: regime.victoryVerb,
    year: state.currentYear,
    won,
    marginPct,
    rivalName: campaign.rival.name,
    rivalArchetype: campaign.rival.archetype,
    breakdown,
    inductedJobTitle,
    resignedPriorJobTitle,
    equivalentSalary,
    grantedAdditiveMandate,
    annualStipend: equivalentSalary ?? campaign.annualStipend,
    termYears: campaign.termYears,
    headline,
    summary,
  };

  const historyEntry = {
    id: campaign.id,
    year: state.currentYear,
    tierId: campaign.tierId,
    tierNumber: campaign.tierNumber,
    officeTitle: campaign.officeTitle,
    factionId: campaign.factionId,
    regimeMode: campaign.regimeMode,
    won,
    playerSharePct: finalPlayerSharePct,
    rivalSharePct: finalRivalSharePct,
    rivalName: campaign.rival.name,
    inductedJobTitle,
  };

  const chronicleEntry: ChronicleEntry = {
    id: makeMonotonicChronicleId(
      won ? 'elec_win' : 'elec_loss',
      state.currentYear,
      state.age,
      state.chronicle.length + 1
    ),
    year: state.currentYear,
    age: state.age,
    type: won ? 'milestone' : 'career',
    title: `${regime.decisionDayLabel}: ${headline}`,
    body: summary,
  };

  let nextState: CharacterState = {
    ...state,
    currentJobId: nextJobId,
    yearsInCurrentJob: nextYearsInJob,
    careerHistory: nextCareerHistory,
    retirement: nextRetirement,
    highestRankTier: nextHighestRank,
    politicalPromotionBoost: nextPoliticalPromotionBoost,
    pendingPromotionOffer: nextPendingPromotionOffer,
    factionRep: nextRep,
    celebrity: nextCelebrity,
    stats: {
      ...state.stats,
      charisma: nextCharisma,
      morale: nextMorale,
    },
    electionState: {
      activeCampaign: null,
      heldOffice: nextHeldOffice,
      pendingResolution,
      history: [historyEntry, ...es.history].slice(0, 30),
    },
    chronicle: [chronicleEntry, ...state.chronicle].slice(0, 120),
  };

  if (won) {
    nextState = recordGameplayDivergenceSignal(
      nextState,
      {
        kind: 'election_win',
        officeTitle: campaign.officeTitle,
        tierNumber: campaign.tierNumber,
        regimeMode: campaign.regimeMode,
      },
      catalog
    );
  }

  return { state: nextState, won, resolution: pendingResolution };
}

export function dismissPendingElectionResolution(state: CharacterState): CharacterState {
  const es = ensureElectionState(state);
  if (!es.pendingResolution) return state;
  return {
    ...state,
    electionState: {
      ...es,
      pendingResolution: null,
    },
  };
}

export function tickElectionsOnAgeUp(
  state: CharacterState,
  catalog: GameCatalog,
  rng: RngFn = Math.random
): CharacterState {
  if (!state.alive) return state;
  const es = ensureElectionState(state);
  if (!es.activeCampaign && !es.heldOffice) return state;

  let nextState = state;
  let heldOffice = es.heldOffice;
  let activeCampaign = es.activeCampaign;
  let nextJobId = state.currentJobId;
  let nextYearsInJob = state.yearsInCurrentJob;
  let nextCareerHistory = state.careerHistory;
  let nextPoliticalPromotionBoost = state.politicalPromotionBoost ?? 0;
  let nextPendingPromotionOffer = state.pendingPromotionOffer ?? null;
  const addedLogs: ChronicleEntry[] = [];

  if (state.prison) {
    if (heldOffice) {
      if (
        nextJobId &&
        (nextJobId === heldOffice.linkedJobId || isElectedOfficeJobId(nextJobId))
      ) {
        nextCareerHistory = closeCareerEntries(nextCareerHistory, state.currentYear);
        nextJobId = null;
        nextYearsInJob = 0;
        nextPoliticalPromotionBoost = 0;
        nextPendingPromotionOffer = null;
      }
      addedLogs.push({
        id: makeMonotonicChronicleId(
          'elec_impeach',
          state.currentYear,
          state.age,
          state.chronicle.length + 1
        ),
        year: state.currentYear,
        age: state.age,
        type: 'warning',
        title: `Removed from Office: ${heldOffice.officeTitle}`,
        body: `Incarceration forced your removal from ${heldOffice.officeTitle} and terminated your political appointment.`,
      });
      heldOffice = null;
    }
    if (activeCampaign) {
      addedLogs.push({
        id: makeMonotonicChronicleId(
          'elec_forfeit',
          state.currentYear,
          state.age,
          state.chronicle.length + 2
        ),
        year: state.currentYear,
        age: state.age,
        type: 'warning',
        title: `Campaign Suspended: ${activeCampaign.officeTitle}`,
        body: `Arrest ended your campaign for ${activeCampaign.officeTitle}.`,
      });
      activeCampaign = null;
    }
    return {
      ...nextState,
      currentJobId: nextJobId,
      yearsInCurrentJob: nextYearsInJob,
      careerHistory: nextCareerHistory,
      politicalPromotionBoost: nextPoliticalPromotionBoost,
      pendingPromotionOffer: nextPendingPromotionOffer,
      electionState: {
        ...es,
        heldOffice,
        activeCampaign,
      },
      chronicle: [...addedLogs, ...nextState.chronicle].slice(0, 120),
    };
  }

  // Step campaign neglect/reset for the new year first
  if (activeCampaign) {
    const neglectedLastYear = activeCampaign.actionsTakenThisYear.length === 0;
    let nextPlayerPoll = activeCampaign.playerPollPct;
    let nextRivalPoll = activeCampaign.rivalPollPct;
    if (neglectedLastYear) {
      nextPlayerPoll = clamp(nextPlayerPoll - 2, 5, 88);
      nextRivalPoll = clamp(nextRivalPoll + 3, 5, 88);
      if (nextPlayerPoll + nextRivalPoll > 96) {
        nextRivalPoll = Math.max(4, 96 - nextPlayerPoll);
      }
    }
    activeCampaign = {
      ...activeCampaign,
      playerPollPct: nextPlayerPoll,
      rivalPollPct: nextRivalPoll,
      actionsTakenThisYear: [],
    };
  }

  // Resolve Election Day BEFORE concluding an expiring term so a successful re-election
  // rolls seamlessly into the next term without an unemployment gap.
  const electionResolvesToday = Boolean(
    activeCampaign && nextState.currentYear >= activeCampaign.electionYear
  );
  if (electionResolvesToday && activeCampaign) {
    const preElectionState: CharacterState = {
      ...nextState,
      electionState: {
        ...es,
        heldOffice,
        activeCampaign,
      },
    };
    const electionResult = resolveElectionDay(preElectionState, catalog, rng);
    if (electionResult.won) {
      return electionResult.state;
    }
    // Lost Election Day: continue aging the existing heldOffice term (which may expire right now)
    nextState = electionResult.state;
    const postLossEs = ensureElectionState(nextState);
    heldOffice = postLossEs.heldOffice;
    activeCampaign = null;
    nextJobId = nextState.currentJobId;
    nextYearsInJob = nextState.yearsInCurrentJob;
    nextCareerHistory = nextState.careerHistory;
    nextPoliticalPromotionBoost = nextState.politicalPromotionBoost ?? 0;
    nextPendingPromotionOffer = nextState.pendingPromotionOffer ?? null;
  }

  if (heldOffice) {
    const nextYearsLeft = heldOffice.termYearsLeft - 1;
    if (nextYearsLeft <= 0) {
      const wasActiveElectedJob = Boolean(
        nextJobId &&
          (nextJobId === heldOffice.linkedJobId || isElectedOfficeJobId(nextJobId))
      );
      if (wasActiveElectedJob) {
        nextCareerHistory = closeCareerEntries(nextCareerHistory, nextState.currentYear);
        nextJobId = null;
        nextYearsInJob = 0;
        nextPoliticalPromotionBoost = 0;
        nextPendingPromotionOffer = null;
      }
      addedLogs.push({
        id: makeMonotonicChronicleId(
          'elec_term',
          nextState.currentYear,
          nextState.age,
          nextState.chronicle.length + 1
        ),
        year: nextState.currentYear,
        age: nextState.age,
        type: 'career',
        title: `Term Concluded: ${heldOffice.officeTitle}`,
        body: wasActiveElectedJob
          ? `Your ${heldOffice.termYears}-year mandate as ${heldOffice.officeTitle} has concluded. You have stepped down from office and are now unemployed—run for office again or apply for a new career.`
          : `Your ${heldOffice.termYears}-year mandate as ${heldOffice.officeTitle} has concluded cleanly. You may stand for re-election or seek higher office.`,
      });
      heldOffice = null;
    } else {
      const approvalDrift = (nextState.politicalCorruption ?? 0) > 45 ? -3 : 1;
      heldOffice = {
        ...heldOffice,
        termYearsLeft: nextYearsLeft,
        approvalRating: clamp(heldOffice.approvalRating + approvalDrift, 20, 98),
      };
      if (nextYearsLeft === 1 && !activeCampaign) {
        addedLogs.push({
          id: makeMonotonicChronicleId(
            'elec_final_yr',
            nextState.currentYear,
            nextState.age,
            nextState.chronicle.length + 1
          ),
          year: nextState.currentYear,
          age: nextState.age,
          type: 'warning',
          title: `Final Year in Office: ${heldOffice.officeTitle}`,
          body: `Your ${heldOffice.termYears}-year term as ${heldOffice.officeTitle} expires next year. File a 1-year re-election campaign in Career → Run for Office now, or you will leave office and become unemployed.`,
        });
      }
    }
  }

  const latestEs = ensureElectionState(nextState);
  return {
    ...nextState,
    currentJobId: nextJobId,
    yearsInCurrentJob: nextYearsInJob,
    careerHistory: nextCareerHistory,
    politicalPromotionBoost: nextPoliticalPromotionBoost,
    pendingPromotionOffer: nextPendingPromotionOffer,
    electionState: {
      ...latestEs,
      heldOffice,
      activeCampaign,
    },
    chronicle:
      addedLogs.length > 0
        ? [...addedLogs, ...nextState.chronicle].slice(0, 120)
        : nextState.chronicle,
  };
}
