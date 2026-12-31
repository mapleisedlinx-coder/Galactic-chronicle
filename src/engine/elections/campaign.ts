import { difficultyPolicy } from '../difficulty';
import { prependChronicle } from '../chronicle/entries';
import { clampRange as clamp } from '../limits';
import { spendActionPoint } from '../actionPoints';
import { makeMonotonicChronicleId } from '../chronicleIds';
import { computeActiveSenateLawEffects } from '../institutions/senate';
import type {
  ActiveElectionCampaign,
  CharacterState,
  ChronicleEntry,
  ElectionActionDef,
  ElectionCampaignActionId,
  ElectionPlankDef,
  ElectionRegimeMode,
  ElectionRegimeModeDef,
  ElectionTierId,
  GameCatalog,
} from '../types';
import { ADULT_POLITICAL_FLOOR_AGE, getElectionCatalog, resolveElectionRegimeMode, ensureElectionState } from './rules';
import type { RngFn } from './rules';
import { evaluateElectionTierEligibility } from './candidacy';
import { campaignJurisdictionLock } from './jurisdiction';

export function getPlankRegimeBonus(plank: ElectionPlankDef, regime: ElectionRegimeMode): number {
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
    id: campaignId,owner:state.id,route:state.timeline?.id??state.id,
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
    chronicle: prependChronicle(entry, state.chronicle),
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

/** Recheck the same authored age as filing candidacy before any later decision. */
export function campaignAgeLock(state: CharacterState, campaign: ActiveElectionCampaign, catalog: GameCatalog): string | null {
  const tier = getElectionCatalog(catalog).tiers.find(t => t.id === campaign.tierId);
  if (!tier) return 'Unknown political office tier.';
  const minimum = Math.max(ADULT_POLITICAL_FLOOR_AGE, tier.minAge);
  return state.age < minimum ? `Requires Age ${minimum}+ for this campaign.` : null;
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

  const ageLock = campaignAgeLock(state, campaign, catalog)||campaignJurisdictionLock(state,catalog,campaign,'action');
  if (ageLock) return { state, success: false, message: ageLock };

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
    totalActionsTaken: completedElectionCampaignActions(campaign.totalActionsTaken) + 1,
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
  const ageLock = campaignAgeLock(state, campaign, catalog)||campaignJurisdictionLock(state,catalog,campaign,'action');
  if (ageLock) return { state, success: false, message: ageLock };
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
      chronicle: prependChronicle(entry, state.chronicle),
    },
    success: true,
    message: `Withdrew candidacy for ${campaign.officeTitle}.`,
  };
}

/** Active participation is mandatory for an earned elected office. */
export function requiredElectionCampaignActions(tierNumber:number,state?:Pick<CharacterState,'sandboxRules'>):number {
  return (tierNumber>=5?3:tierNumber>=3?2:1)+(state?(difficultyPolicy(state).demanding?1:0):0);
}

export function completedElectionCampaignActions(value:number|undefined):number {return typeof value==='number'&&Number.isSafeInteger(value)&&value>=0?value:0;}
