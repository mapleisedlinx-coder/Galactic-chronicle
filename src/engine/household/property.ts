import type { RngFn } from '../enginePrimitives';
import { clampRange as clamp } from '../limits';
import { AGE_GATES, checkIndependentHousingAccess } from '../ageAndRoleGates';
import type {
  CharacterState,
  GameCatalog,
  LivingGalaxyOverhaulState,
  PlanetaryDistrictId,
  RegimeDecreeId,
} from '../types';
import { OVERHAUL_CATALOG, appendChronicle, ensureLivingOverhaulState } from './state';

// ============================================================================
// 5. POLITICS 2.0 — AUTHORITARIAN STATECRAFT & REGIME DECREES (TIER 12+)
// ============================================================================

export function executeRegimeDecree(
  state: CharacterState,
  decreeId: RegimeDecreeId,
  catalog: GameCatalog,
  rng: RngFn = Math.random
): { state: CharacterState; ok: boolean; coupTriggered: boolean; message: string } {
  if (state.age < AGE_GATES.SENATE_FLOOR_POLITICS) {
    return {
      state,
      ok: false,
      coupTriggered: false,
      message: `Executive regime decrees require Age ${AGE_GATES.SENATE_FLOOR_POLITICS}+.`,
    };
  }
  const decree = OVERHAUL_CATALOG.regimeDecrees.find((d) => d.id === decreeId);
  if (!decree) return { state, ok: false, coupTriggered: false, message: 'Regime decree not found.' };

  const activeJob = catalog.jobs.find((j) => j.id === state.currentJobId);
  const currentTier = Math.max(activeJob?.rankTier ?? 0, state.highestRankTier ?? 0);
  if (currentTier < decree.minTier) {
    return {
      state,
      ok: false,
      coupTriggered: false,
      message: `Requires Rank Tier ${decree.minTier}+ to enact ${decree.title}.`,
    };
  }
  const ovh = ensureLivingOverhaulState(state);
  if (ovh.lastDecreeYear === state.currentYear) {
    return { state, ok: false, coupTriggered: false, message: 'Already enacted an executive regime decree this year.' };
  }
  if (state.credits < decree.costCredits) {
    return {
      state,
      ok: false,
      coupTriggered: false,
      message: `Need ${decree.costCredits.toLocaleString()} cr to execute ${decree.title}.`,
    };
  }

  const nextAuthority = clamp(ovh.regimeAuthority + decree.authorityDelta, 0, 100);
  let nextCoupRisk = clamp(ovh.regimeCoupRisk + decree.coupRiskDelta, 0, 100);
  const nextEnacted = ovh.enactedDecreeIds.includes(decreeId)
    ? ovh.enactedDecreeIds
    : [...ovh.enactedDecreeIds, decreeId];
  const nextSuspended = ovh.electionsSuspended || decreeId === 'suspend_elections';
  const nextTitle: LivingGalaxyOverhaulState['regimeTitle'] =
    decreeId === 'proclaim_sovereign_mandate' || nextAuthority >= 85
      ? 'Supreme Sovereign Mandate'
      : nextAuthority >= 60
        ? 'Autocratic Directorate'
        : nextAuthority >= 35
          ? 'Emergency Executive'
          : 'Constitutional';

  const currentRep = state.factionRep[state.factionId] ?? 50;
  let nextCredits = state.credits - decree.costCredits + decree.creditsGain;
  let nextMorale = clamp(state.stats.morale + decree.moraleDelta, 0, 100);
  let nextRep = clamp(currentRep + decree.factionRepDelta, 0, 100);
  let coupTriggered = false;
  let msg = `Enacted ${decree.title}! Regime is now ${nextTitle} (Authority ${nextAuthority}/100, Coup Risk ${nextCoupRisk}%).`;

  if (nextCoupRisk >= 55 && rng() < (nextCoupRisk - 40) / 100) {
    coupTriggered = true;
    const loyaltyCheck = (state.stats.combat ?? 50) + (state.stats.charisma ?? 50);
    if (loyaltyCheck >= 135) {
      nextCoupRisk = Math.max(15, nextCoupRisk - 25);
      msg = `Enacted ${decree.title} — loyalist guards crushed a rival coup plot! Regime holds firm as ${nextTitle}.`;
    } else {
      const penalty = Math.min(nextCredits, 25000);
      nextCredits -= penalty;
      nextMorale = clamp(nextMorale - 14, 0, 100);
      nextRep = clamp(nextRep - 18, 0, 100);
      nextCoupRisk = Math.max(20, nextCoupRisk - 30);
      msg = `Backlash! ${decree.title} sparked a sector revolt & censure — lost ${penalty.toLocaleString()} cr and -18 Faction Standing!`;
    }
  }

  return {
    ok: true,
    coupTriggered,
    message: msg,
    state: {
      ...state,
      credits: nextCredits,
      stats: { ...state.stats, morale: nextMorale },
      factionRep: {
        ...state.factionRep,
        [state.factionId]: nextRep,
      },
      livingOverhaul: {
        ...ovh,
        regimeAuthority: nextAuthority,
        regimeCoupRisk: nextCoupRisk,
        regimeTitle: nextTitle,
        electionsSuspended: nextSuspended,
        enactedDecreeIds: nextEnacted,
        lastDecreeYear: state.currentYear,
      },
      chronicle: appendChronicle(
        state,
        `Regime Decree: ${decree.title}`,
        msg,
        coupTriggered ? 'warning' : 'milestone'
      ),
    },
  };
}

// ============================================================================
// 6. PLANETARY DISTRICTS (INTRA-PLANET MOVING) & ESTATE STEWARD
// ============================================================================

export function relocatePlanetaryDistrict(
  state: CharacterState,
  districtId: PlanetaryDistrictId
): { state: CharacterState; ok: boolean; message: string } {
  const housingGate = checkIndependentHousingAccess(state.age);
  if (!housingGate.allowed) {
    return {
      state,
      ok: false,
      message: housingGate.reason ?? `District relocation requires Age ${AGE_GATES.INDEPENDENT_HOUSING}+.`,
    };
  }
  const ovh = ensureLivingOverhaulState(state);
  if (ovh.currentDistrictId === districtId) {
    return { state, ok: false, message: 'You already reside in this district.' };
  }
  const dist = OVERHAUL_CATALOG.planetaryDistricts.find((d) => d.id === districtId);
  if (!dist) return { state, ok: false, message: 'District not found.' };
  if (state.credits < dist.moveCost) {
    return { state, ok: false, message: `Need ${dist.moveCost.toLocaleString()} cr moving fee.` };
  }

  const msg = `Relocated on ${state.homeworld} to ${dist.name} (Living Cost ×${dist.livingCostMult.toFixed(2)}).`;
  return {
    ok: true,
    message: msg,
    state: {
      ...state,
      credits: state.credits - dist.moveCost,
      stats: {
        ...state.stats,
        morale: clamp(state.stats.morale + dist.annualMoraleDelta, 0, 100),
      },
      livingOverhaul: {
        ...ovh,
        currentDistrictId: districtId,
      },
      chronicle: appendChronicle(state, `Relocated: ${dist.name}`, msg, 'life'),
    },
  };
}

export function toggleEstateSteward(
  state: CharacterState
): { state: CharacterState; enabled: boolean; message: string } {
  const ovh = ensureLivingOverhaulState(state);
  if (state.age < AGE_GATES.INDEPENDENT_HOUSING) {
    return {
      state,
      enabled: ovh.estateStewardEnabled,
      message: `Droid Estate Steward unlocks at Age ${AGE_GATES.INDEPENDENT_HOUSING}+.`,
    };
  }
  const enabled = !ovh.estateStewardEnabled;
  const msg = enabled
    ? 'Droid Estate Steward activated: automatically maintains owned assets, venues & pets each year.'
    : 'Droid Estate Steward paused.';
  return {
    enabled,
    message: msg,
    state: {
      ...state,
      livingOverhaul: {
        ...ovh,
        estateStewardEnabled: enabled,
      },
    },
  };
}

export function maintainAllOwnedProperties(
  state: CharacterState
): { state: CharacterState; ok: boolean; repairedCount: number; totalCost: number; message: string } {
  if (state.age < AGE_GATES.INDEPENDENT_HOUSING) {
    return {
      state,
      ok: false,
      repairedCount: 0,
      totalCost: 0,
      message: `Independent estate maintenance unlocks at Age ${AGE_GATES.INDEPENDENT_HOUSING}+.`,
    };
  }
  const venues = state.ownedVenues ?? [];
  const hasStronghold = Boolean(state.stronghold);
  const assetCount = state.ownedAssetIds.length;
  const totalHoldings = venues.length + (hasStronghold ? 1 : 0) + assetCount;
  if (totalHoldings === 0) {
    return { state, ok: false, repairedCount: 0, totalCost: 0, message: 'No owned assets, venues, or strongholds to maintain.' };
  }
  const cost = Math.min(4500, totalHoldings * 320);
  if (state.credits < cost) {
    return {
      state,
      ok: false,
      repairedCount: 0,
      totalCost: cost,
      message: `Need ${cost.toLocaleString()} cr to service all ${totalHoldings} holdings.`,
    };
  }

  const nextVenues = venues.map((v) => ({
    ...v,
    baseAnnualProfit: Math.round(v.baseAnnualProfit * 1.04),
  }));
  const nextPets = (state.ownedPets ?? []).map((p) => ({
    ...p,
    health: 100,
    happiness: clamp(p.happiness + 12, 0, 100),
  }));

  const msg = `Serviced all ${totalHoldings} holdings in one sweep for ${cost.toLocaleString()} cr (+4% venue yield, +5 Morale).`;
  return {
    ok: true,
    repairedCount: totalHoldings,
    totalCost: cost,
    message: msg,
    state: {
      ...state,
      credits: state.credits - cost,
      ownedVenues: nextVenues,
      ownedPets: nextPets,
      stats: { ...state.stats, morale: clamp(state.stats.morale + 5, 0, 100) },
      chronicle: appendChronicle(state, 'All Holdings Maintained', msg, 'life'),
    },
  };
}

// ============================================================================
// 7. GALACTIC EXCHANGE PERCENTAGE INVESTING HELPER (25% / 50% / 100%)
// ============================================================================

export function computeExchangePercentQuantity(
  credits: number,
  unitPrice: number,
  freeCargoSpace: number,
  percent: 25 | 50 | 100
): number {
  if (credits <= 0 || unitPrice <= 0 || freeCargoSpace <= 0) return 0;
  const budget = Math.floor((credits * percent) / 100);
  const affordable = Math.floor(budget / unitPrice);
  return Math.max(0, Math.min(freeCargoSpace, affordable));
}
