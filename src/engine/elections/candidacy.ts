import {isScenarioCurrentJob} from '../sovereignScenario/model';
import type {
  CharacterState,
  ElectionOverview,
  ElectionRegimeMode,
  ElectionTierDef,
  ElectionTierEligibilityView,
  GameCatalog,
} from '../types';
import {
  ADULT_POLITICAL_FLOOR_AGE,
  getElectionCatalog,
  resolveElectionRegimeMode,
  resolveLocalizedOfficeTitle,
  ensureElectionState,
} from './rules';
import { filingJurisdictionLock,heldOfficeJurisdictionLock } from './jurisdiction';
import { getRegisteredElectedOfficeJob, computeElectedOfficeSalaryEquivalent } from './office';

function getCharacterCareerRankTier(state: CharacterState, catalog: GameCatalog): number {
  const currentJob = state.currentJobId
    ? catalog.jobs.find((j) => j.id === state.currentJobId) ??
      getRegisteredElectedOfficeJob(state.currentJobId,state,catalog)
    : undefined;
  return Math.max(1, state.highestRankTier ?? 1, currentJob?.rankTier ?? 0);
}

export function getHighestWonElectionTier(state: CharacterState): number {
  const es = ensureElectionState(state);
  let best = es.heldOffice?.factionId===state.factionId&&es.heldOffice.eraId===state.eraId?es.heldOffice.tierNumber:0;
  for (const h of es.history) {
    if (h.won&&h.factionId===state.factionId&&(!h.eraId||h.eraId===state.eraId)&&(!h.owner||h.owner===state.id)&&h.tierNumber > best) {
      best = h.tierNumber;
    }
  }
  return best;
}

export function getAnnualOfficeStipend(state: CharacterState,catalog?:GameCatalog): number {
  if (state.prison) return 0;
  const held = state.electionState?.heldOffice;
  if (!held || !catalog || heldOfficeJurisdictionLock(state,catalog,held)) return 0;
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
  if(isScenarioCurrentJob(state))reasons.push('Leave the scenario office before filing for another elected appointment.');

  const jurisdiction=filingJurisdictionLock(state,catalog);
  if(jurisdiction)reasons.push(jurisdiction);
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
    effectiveAnnualMandateStipend: getAnnualOfficeStipend(state,catalog),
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
