import type { RngFn } from '../enginePrimitives';
import { clampRange as clamp } from '../limits';
import {lifeDecisionBusy} from '../lifeAvailability';
import {isScenarioCurrentJob} from '../sovereignScenario/model';
import { governingAppointment, isGoverningRuler } from '../governance/historicalAuthority';
import { quoteSovereignPublicExpense, spendSovereignPublicExpense } from '../sovereignScenario/treasury';
import { spendActionPoint } from '../actionPoints';
import {getTierAuthorityProfile} from '../governance/authority';
import {findJobInStateOrCatalog} from '../governance/registry';
import {isElectedOfficeJobId,isPoliticalCatalogJob,makeElectedOfficeJobId} from '../elections/office';
import {heldOfficeJurisdictionLock} from '../elections/jurisdiction';
import {getElectionCatalog} from '../elections/rules';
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

/** Executive statecraft requires a verified ruling appointment and public funds,
 * not a historical title or household cash.
 * The same quote guards both the visible controls and actual settlement. */
export function getRegimeDecreeOverview(state:CharacterState,catalog:GameCatalog) {
  const unavailable=(reason:string)=>({rankTier:0,eligible:false,reason});
  const office=(()=>{
    if(!state.alive||state.prison||state.retirement)return unavailable('An active, living office holder is required.');
    if(state.age<AGE_GATES.SENATE_FLOOR_POLITICS)return unavailable(`Executive regime decrees require Age ${AGE_GATES.SENATE_FLOOR_POLITICS}+.`);
    const appointment=governingAppointment(state,catalog);
    if(!appointment||!isGoverningRuler(state,catalog))return unavailable('Requires a verified ruling appointment at the lawful seat.');
    if(isScenarioCurrentJob(state))return unavailable('Use the Sovereign Room and its public statecraft.');
    if(lifeDecisionBusy(state)||state.pendingProceduralEvent)return unavailable('Resolve the current required decision before issuing a decree.');
    const job=findJobInStateOrCatalog(state,catalog,state.currentJobId);
    const noOffice='Requires a current eligible political office at Tier XII+. A former title or historical rank does not confer authority.';
    if(!job||job.rankTier<12||job.faction!==state.factionId)return unavailable(noOffice);
    // A lawful supreme elected office is political by its own actual term,
    // even in an era's nonstandard council/patronage regimes.
    const elected=isElectedOfficeJobId(job.id);
    if(!elected&&!isPoliticalCatalogJob(job))return unavailable(noOffice);
    const profile=getTierAuthorityProfile(state,catalog);
    if((!elected&&profile.trackCategory!=='political')||profile.effectiveAuthorityTier<12)return unavailable(noOffice);
    const rows=state.careerHistory.filter(h=>h.endYear===null);
    const row=rows[0];
    if(rows.length!==1||!row||row.source==='sovereign-scenario'||row.jobId!==job.id||row.title!==job.title||row.factionId!==job.faction||row.rankTier!==job.rankTier||!Number.isSafeInteger(row.startYear)||row.startYear>state.currentYear)
      return unavailable('The current office must have an actual open appointment record.');
    let rank=profile.effectiveAuthorityTier;
    if(elected){
      const held=state.electionState?.heldOffice;
      const def=held&&getElectionCatalog(catalog).tiers.find(t=>t.id===held.tierId&&t.tierNumber===held.tierNumber);
      if(!held||!def||heldOfficeJurisdictionLock(state,catalog,held)||(held.linkedJobId??makeElectedOfficeJobId(held.tierId,held.factionId,held.eraId))!==job.id||held.termYears!==def.termYears||held.termYearsLeft>held.termYears)
        return unavailable('The elected office is not supported by a current lawful term.');
      rank=Math.min(rank,def.unlockedPoliticalRankTier);
    }
    if(rank<12)return unavailable('The recorded current office does not authorize Tier XII executive statecraft.');
    return {rankTier:rank,eligible:true,reason:null};
  })();
  const ovh=ensureLivingOverhaulState(state);
  const choices=OVERHAUL_CATALOG.regimeDecrees.map(decree=>{
    const publicQuote=quoteSovereignPublicExpense(state,catalog,`regime-decree:${decree.id}`);
    const ap=spendActionPoint(state,`regime-decree:${decree.id}`);
    const reason=office.reason??(decree.id==='siphon_sector_treasury'||decree.creditsGain>0?'Public reserves cannot be converted into personal wealth.'
      :office.rankTier<decree.minTier?`Requires current Rank Tier ${decree.minTier}+.`
      :ovh.lastDecreeYear===state.currentYear?'Already enacted an executive regime decree this year.'
      :!ap.allowed?ap.message:!publicQuote?.eligible?publicQuote?.reason??'No available public appropriation.':null);
    return {decree,eligible:reason===null,reason,signature:publicQuote?.signature};
  });
  return {office,choices};
}

export function executeRegimeDecree(
  state: CharacterState,
  decreeId: RegimeDecreeId,
  catalog: GameCatalog,
  rng: RngFn = Math.random, expectedSignature?: string
): { state: CharacterState; ok: boolean; coupTriggered: boolean; message: string } {
  const quote=getRegimeDecreeOverview(state,catalog).choices.find(q=>q.decree.id===decreeId);
  if(!quote?.eligible)return {state,ok:false,coupTriggered:false,message:quote?.reason??'Regime decree not found.'};
  if(expectedSignature!==undefined&&quote.signature!==expectedSignature)return {state,ok:false,coupTriggered:false,message:'The public decree offer changed.'};
  const publicQuote=quoteSovereignPublicExpense(state,catalog,`regime-decree:${decreeId}`);
  if(!publicQuote?.eligible)return {state,ok:false,coupTriggered:false,message:publicQuote?.reason??'No available public appropriation.'};
  const spent=spendSovereignPublicExpense(state,catalog,publicQuote);
  if(!spent.success)return {state,ok:false,coupTriggered:false,message:spent.message};
  const ap=spendActionPoint(spent.state,`regime-decree:${decreeId}`);
  if(!ap.allowed)return {state,ok:false,coupTriggered:false,message:ap.message};
  const decree=quote.decree,ovh=ensureLivingOverhaulState(state);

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
  let nextMorale = clamp(state.stats.morale + decree.moraleDelta, 0, 100);
  let nextRep = clamp(currentRep + decree.factionRepDelta, 0, 100);
  let coupTriggered = false;
  let msg = `Enacted ${decree.title}! Paid ${decree.costCredits.toLocaleString()} cr from public appropriation; household funds unchanged. Regime is now ${nextTitle} (Authority ${nextAuthority}/100, Coup Risk ${nextCoupRisk}%).`;

  if (nextCoupRisk >= 55 && rng() < (nextCoupRisk - 40) / 100) {
    coupTriggered = true;
    const loyaltyCheck = (state.stats.combat ?? 50) + (state.stats.charisma ?? 50);
    if (loyaltyCheck >= 135) {
      nextCoupRisk = Math.max(15, nextCoupRisk - 25);
      msg = `Enacted ${decree.title} — loyalist guards crushed a rival coup plot! Regime holds firm as ${nextTitle}.`;
    } else {
      nextMorale = clamp(nextMorale - 14, 0, 100);
      nextRep = clamp(nextRep - 18, 0, 100);
      nextCoupRisk = Math.max(20, nextCoupRisk - 30);
      msg = `Backlash! ${decree.title} sparked a sector revolt & censure — lost 18 Faction Standing!`;
    }
  }

  if(coupTriggered)msg+=` Public decree cost ${decree.costCredits.toLocaleString()} cr; household funds unchanged.`;
  return {
    ok: true,
    coupTriggered,
    message: msg,
    state: {
      ...ap.state,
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
