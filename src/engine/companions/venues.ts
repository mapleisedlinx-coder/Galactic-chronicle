import { companyCashAction, treasuryOf } from '../businessTreasury';
import { makeChronicle, prependChronicle } from '../chronicle/entries';
import { scaleRewardByMultiplier, spendActionPoint } from '../actionPoints';
import {
  CharacterState,
  GameCatalog,
  OwnedVenueRecord,
  VenueActionId,
  VenueOperatingPolicy,
  VenueTypeId,
} from '../types';
import {
  formatMarketMultiplierPct,
  getPlanetMarketDemandByIdOrName,
  getVenueMarketDemandMultiplier,
} from '../localMarketDemand';
import { checkVenueBusinessAccess } from '../ageAndRoleGates';
import { applyScaledStatMods, enforceAttributeHardCaps } from '../statGrowth';
import { clampStat } from '../limits';

// ============================================================================
// 2. CANTINA BUSINESS & CRIMINAL SYNDICATE VENUE EMPIRE
// ============================================================================

export {
  VENUE_EMPIRE_CATALOG, BUSINESS_OWNER_PROFIT_BONUS, UNDERWORLD_FRONT_BONUS,
  BUSINESS_OWNER_DEED_DISCOUNT, UNDERWORLD_FRONT_FACTIONS, isBusinessOwnerJob,
  isUnderworldFrontOperator, getEffectiveVenuePurchaseCost, computeVenueAnnualNetProfit,
} from '../venuePortfolio';
export type { VenueDefinition } from '../venuePortfolio';
import { VENUE_EMPIRE_CATALOG, BUSINESS_OWNER_PROFIT_BONUS, UNDERWORLD_FRONT_BONUS,
  BUSINESS_OWNER_DEED_DISCOUNT, UNDERWORLD_FRONT_FACTIONS, isBusinessOwnerJob,
  getEffectiveVenuePurchaseCost, computeVenueAnnualNetProfit, getUniqueVenues,
  venuePlanetId, venueDeedKey, getCompanyVenues, venueCapacityForTier } from '../venuePortfolio';
import { getPlanetById, getJobById, resolveHomeworldPlanet } from '../catalogIndex';
import { isJobAgeEligible } from '../ageAndRoleGates';
import { checkBusinessEmpireAccess, computeBusinessEmpireSnapshot, syncBusinessEmpireOnJobChange,
  refreshBusinessEmpirePortfolio, getBusinessTierFromJobId, ensureBusinessEmpireState } from '../businessEmpire';

export interface BusinessOwnerPortfolioSummary {
  isBusinessOwner: boolean;
  isUnderworldFront: boolean;
  isUnderworldFaction: boolean;
  ownedCount: number;
  shadowFrontCount: number;
  deedDiscountPct: number;
  baseProfitBonusPct: number;
  syndicateFrontBonusPct: number;
  totalAnnualVenueProfit: number;
  totalAnnualVenueHeat: number;
  companyVenueCount:number;
  personalVenueCount:number;
  companyAnnualNetProfit:number;
  personalAnnualNetProfit:number;
  localMarketMultiplier: number;
  localMarketTierLabel: string;
  localMarketPlanetName: string;
}

export function getBusinessOwnerPortfolioSummary(
  state: CharacterState,
  catalog?: GameCatalog
): BusinessOwnerPortfolioSummary {
  const venues = getUniqueVenues(state.ownedVenues ?? [],catalog);
  const job=catalog&&getJobById(catalog,state.currentJobId);
  const isBusinessOwner = state.age>=18 && isBusinessOwnerJob(state.currentJobId) && (!catalog||!!job&&isJobAgeEligible(state.age,job));
  const isUnderworldFaction = UNDERWORLD_FRONT_FACTIONS.has(state.factionId);
  const shadowFrontCount = venues.filter((v) => v.operatingPolicy === 'shadow_front').length;
  const isUnderworldFront = isBusinessOwner && (isUnderworldFaction || shadowFrontCount > 0);
  const totalAnnualVenueProfit = venues.reduce(
    (sum, v) => sum + computeVenueAnnualNetProfit(v, state, catalog),
    0
  );
  const companyVenues=getCompanyVenues(state,catalog);
  const companyAnnualNetProfit=companyVenues.reduce((sum,v)=>sum+computeVenueAnnualNetProfit(v,state,catalog),0);
  const totalAnnualVenueHeat = venues.reduce(
    (sum, v) => sum + (v.operatingPolicy === 'shadow_front' ? 3 : 0),
    0
  );
  const localDemand = catalog
    ? getPlanetMarketDemandByIdOrName(state.currentPlanetId, state, catalog)
    : null;
  return {
    isBusinessOwner,
    isUnderworldFront,
    isUnderworldFaction,
    ownedCount: venues.length,
    shadowFrontCount,
    deedDiscountPct: isBusinessOwner ? Math.round(BUSINESS_OWNER_DEED_DISCOUNT * 100) : 0,
    baseProfitBonusPct: isBusinessOwner ? Math.round(BUSINESS_OWNER_PROFIT_BONUS * 100) : 0,
    syndicateFrontBonusPct:
      isBusinessOwner && isUnderworldFaction ? Math.round(UNDERWORLD_FRONT_BONUS * 100) : 0,
    totalAnnualVenueProfit,
    totalAnnualVenueHeat,
    companyVenueCount:companyVenues.length,
    personalVenueCount:venues.length-companyVenues.length,
    companyAnnualNetProfit,
    personalAnnualNetProfit:totalAnnualVenueProfit-companyAnnualNetProfit,
    localMarketMultiplier: localDemand?.ledgerMultiplier ?? 1.0,
    localMarketTierLabel: localDemand?.tierLabel ?? 'Steady',
    localMarketPlanetName: localDemand?.planetName ?? formatPlanetLabel(state.currentPlanetId),
  };
}

function formatPlanetLabel(planetId: string): string {
  return planetId
    .split('_')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

export interface VenuePurchaseOffer {
  allowed:boolean;
  reason:string|null;
  owned?:OwnedVenueRecord;
  planetId:string;
  planetName:string;
  cost:number;
  tier:number;
  requiredTier:number;
  capacity:number;
  count:number;
  companyName?:string;
  branchRequired:boolean;
  canOpenBranch:boolean;
  branchCost:number;
}

function quoteVenue(state:CharacterState,typeId:VenueTypeId,catalog:GameCatalog|undefined,transfer?:OwnedVenueRecord):VenuePurchaseOffer {
  const def=VENUE_EMPIRE_CATALOG.find(v=>v.id===typeId);
  const ref=transfer?.planetId ?? transfer?.planet ?? state.currentPlanetId;
  const planet=catalog&&(getPlanetById(catalog,ref)??resolveHomeworldPlanet(catalog,ref));
  const planetId=planet?.id??venuePlanetId({planet:ref},catalog);
  const planetName=planet?.name??formatPlanetLabel(planetId);
  const owned=getUniqueVenues(state.ownedVenues??[],catalog).find(v=>venueDeedKey(v,catalog)===venueDeedKey({planet:planetName,planetId,typeId},catalog));
  const gate=checkVenueBusinessAccess(state.age);
  const base:VenuePurchaseOffer={allowed:false,reason:null,owned,planetId,planetName,cost:transfer?0:def?.purchaseCost??0,
    tier:0,requiredTier:def?.minCompanyTier??1,capacity:0,count:0,branchRequired:false,canOpenBranch:false,branchCost:0};
  const deny=(reason:string)=>({...base,reason});
  if(!state.alive)return deny('Character is deceased.');
  if(state.prison)return deny('Cannot acquire business venues while imprisoned.');
  if(!gate.allowed)return deny(gate.reason!);
  if(!def)return deny('Venue deed not found.');
  if(!catalog||!planet)return deny('Load the charted local market before acquiring a venue.');
  const lock=checkBusinessEmpireAccess(state,catalog);
  if(lock)return deny(lock);
  const activeJob=getJobById(catalog,state.currentJobId);
  const activeValid=!!activeJob&&isJobAgeEligible(state.age,activeJob)&&getBusinessTierFromJobId(activeJob.id)>0;
  const emp=ensureBusinessEmpireState(state,catalog);
  const snap=computeBusinessEmpireSnapshot({...state,businessEmpire:emp},catalog);
  const count=getCompanyVenues({...state,businessEmpire:emp},catalog).length;
  const branchRequired=!emp.branches.some(b=>b.planetId===planetId);
  Object.assign(base,{tier:snap.tier,capacity:venueCapacityForTier(snap.tier),count,companyName:emp.companyName,
    branchRequired,canOpenBranch:branchRequired&&snap.canOpenBranch&&snap.treasury.cash>=snap.branchOpenCost,branchCost:snap.branchOpenCost,
    cost:transfer?0:activeValid?getEffectiveVenuePurchaseCost(state,def.purchaseCost):def.purchaseCost});
  if(owned && !transfer)return deny(`Already owned on ${planetName}.`);
  if(transfer?.companyOwned)return deny('This venue is already registered under Company HQ.');
  if(snap.tier<def.minCompanyTier)return deny(`Unlocks at Business Tier ${def.minCompanyTier}. Promote through your career ladder.`);
  if(count>=base.capacity)return deny(`Company venue capacity reached (${count}/${base.capacity}). Promote to open more deeds.`);
  if(branchRequired)return deny(snap.tier<4?'Offworld venue deeds require a Tier 4 company branch.':`Open a Company HQ branch on ${planetName} before acquiring or transferring this deed.`);
  if(snap.treasury.arrears>0)return deny('Resolve company arrears before acquiring more premises.');
  if(snap.treasury.cash<base.cost)return deny(`Company reserve needs ${base.cost.toLocaleString()} cr for this deed.`);
  return {...base,allowed:true,reason:null};
}

/** Same quote drives every purchase button and the authoritative mutation. */
export function getVenuePurchaseOffer(state:CharacterState,typeId:VenueTypeId,catalog?:GameCatalog):VenuePurchaseOffer {
  return quoteVenue(state,typeId,catalog);
}
export function getVenueTransferOffer(state:CharacterState,venue:OwnedVenueRecord,catalog?:GameCatalog):VenuePurchaseOffer {
  return quoteVenue(state,venue.typeId,catalog,venue);
}

export function acquireVenueBusiness(
  state: CharacterState,
  typeId: VenueTypeId,
  catalog?: GameCatalog
): { state: CharacterState; summary: string } {
  const offer=getVenuePurchaseOffer(state,typeId,catalog);
  if(!offer.allowed||!catalog)return {state,summary:offer.reason??'Venue acquisition unavailable.'};
  const def=VENUE_EMPIRE_CATALOG.find(v=>v.id===typeId)!;
  const working=state.businessEmpire?state:syncBusinessEmpireOnJobChange(state,catalog);
  if(!working.businessEmpire)return {state,summary:'Open Company HQ before acquiring a venue.'};
  const newVenue:OwnedVenueRecord={
    id:`venue_${offer.planetId}_${typeId}`,name:`${offer.planetName} ${def.name}`,typeId,
    planet:offer.planetName,planetId:offer.planetId,companyOwned:true,securityTier:1,operatingPolicy:'legitimate',
    baseAnnualProfit:def.baseAnnualProfit,
  };
  const projectedYield=computeVenueAnnualNetProfit(newVenue,working,catalog);
  const localMult=getVenueMarketDemandMultiplier(newVenue,working,catalog);
  const marketNote=localMult!==1?` · Local Market ${formatMarketMultiplierPct(localMult)}`:'';
  const summary=`${working.businessEmpire.companyName} registered ${newVenue.name} for ${offer.cost.toLocaleString()} cr. +${projectedYield.toLocaleString()} cr/yr company net receipts${marketNote}; founder dividends follow your equity and dividend policy.`;
  const entry=makeChronicle(working,'venue_buy','career',`Company Venue Acquired: ${newVenue.name}`,summary);
  const result=refreshBusinessEmpirePortfolio({...working,businessEmpire:companyCashAction(working.businessEmpire,state.currentYear,'venue-deed','Corporate venue acquisition',-offer.cost),
    ownedVenues:[...(working.ownedVenues??[]),newVenue],chronicle:prependChronicle(entry,working.chronicle)},catalog);
  return {state:result,summary};
}

export function manageVenueBusiness(
  state: CharacterState,
  venueId: string,
  actionId: VenueActionId,
  catalog?: GameCatalog
): { state: CharacterState; summary: string } {
  if (!state.alive) {
    return { state, summary: 'Character is deceased.' };
  }
  if (state.prison) {
    return { state, summary: 'Cannot manage business venues while imprisoned.' };
  }
  const venueGate = checkVenueBusinessAccess(state.age);
  if (!venueGate.allowed) {
    return { state, summary: venueGate.reason! };
  }
  const currentVenues = state.ownedVenues ?? [];
  const venue = getUniqueVenues(currentVenues,catalog).find((v) => v.id === venueId);
  if (!venue) {
    return { state, summary: 'Venue not found in your portfolio.' };
  }

  if (actionId === 'transfer_to_company') {
    const offer=getVenueTransferOffer(state,venue,catalog);
    if(!offer.allowed||!catalog)return {state,summary:offer.reason??'Transfer unavailable.'};
    const working=state.businessEmpire?state:syncBusinessEmpireOnJobChange(state,catalog);
    if(!working.businessEmpire)return {state,summary:'Open Company HQ first.'};
    const updated={...venue,companyOwned:true,planetId:offer.planetId,planet:offer.planetName};
    const summary=`${venue.name} registered under ${working.businessEmpire.companyName} at no additional deed fee. Its future profits enter company earnings rather than personal asset income.`;
    const entry=makeChronicle(working,'venue_transfer','career','Transferred Venue to Company HQ',summary);
    return {state:refreshBusinessEmpirePortfolio({...working,ownedVenues:currentVenues.map(v=>v.id===venueId?updated:v),
      chronicle:prependChronicle(entry,working.chronicle)},catalog),summary};
  }
  const corporate=Boolean(venue.companyOwned&&state.businessEmpire);
  if(corporate){
    if(!catalog)return {state,summary:'Load Company HQ to manage this corporate venue.'};
    const lock=checkBusinessEmpireAccess(state,catalog);
    if(lock)return {state,summary:lock};
  }
  const refresh=(next:CharacterState)=>corporate&&catalog?refreshBusinessEmpirePortfolio(next,catalog):next;
  if (actionId === 'upgrade_security') {
    if (venue.securityTier >= 3) {
      return {
        state,
        summary: `${venue.name} already has Tier 3 Mandalorian & IG-Droid Perimeter Security.`,
      };
    }
    const nextTier = (venue.securityTier + 1) as 1 | 2 | 3;
    const cost = nextTier === 2 ? 1600 : 3200;
    if (corporate ? treasuryOf(state.businessEmpire!).arrears>0||treasuryOf(state.businessEmpire!).cash<cost : state.credits<cost) {
      return {
        state,
        summary: `Insufficient credits to upgrade security to Tier ${nextTier} (${cost.toLocaleString()} cr required).`,
      };
    }

    const updated: OwnedVenueRecord = {
      ...venue,
      securityTier: nextTier,
    };
    const tierName =
      nextTier === 2 ? 'Tier 2 Gamorrean Enforcers' : 'Tier 3 Mandalorian & IG-Security Grid';
    const summary = `Upgraded ${venue.name} security to ${tierName}! Shakedown protection & annual profits increased (+${computeVenueAnnualNetProfit(updated, state, catalog).toLocaleString()} cr/yr).`;

    return {
      state: refresh({
        ...state,
        ...(corporate?{businessEmpire:companyCashAction(state.businessEmpire!,state.currentYear,'venue-security','Corporate venue security',-cost)}:{credits:state.credits-cost}),
        ownedVenues: currentVenues.map((v) => (v.id === venueId ? updated : v)),
      }),
      summary,
    };
  }

  if (actionId === 'cycle_policy') {
    const order: VenueOperatingPolicy[] = ['legitimate', 'high_roller', 'shadow_front'];
    const nextPolicy = order[(order.indexOf(venue.operatingPolicy) + 1) % order.length];
    const updated: OwnedVenueRecord = {
      ...venue,
      operatingPolicy: nextPolicy,
    };
    const policyLabel =
      nextPolicy === 'legitimate'
        ? 'Legitimate Hospitality (0 Heat, steady yield)'
        : nextPolicy === 'high_roller'
        ? 'High-Roller House Odds (1.3x profit)'
        : 'Shadow Syndicate Smuggler Front (1.65x profit, +3 Heat/yr)';

    const summary = `${venue.name} operating policy switched to ${policyLabel}. Projected yield: +${computeVenueAnnualNetProfit(updated, state, catalog).toLocaleString()} cr/yr.`;

    return {
      state: refresh({
        ...state,
        ownedVenues: currentVenues.map((v) => (v.id === venueId ? updated : v)),
      }),
      summary,
    };
  }

  if(actionId!=='host_special_event')return {state,summary:'Unknown venue action.'};
  // host_special_event
  const apPrecheck = spendActionPoint(state, `venue:event:${venueId}`);
  if (!apPrecheck.allowed) {
    return { state, summary: apPrecheck.message };
  }

  if (venue.lastEventYear === state.currentYear) {
    return {
      state,
      summary: `${venue.name} has already hosted its flagship special event this year.`,
    };
  }

  const netBonus = Math.round(computeVenueAnnualNetProfit(venue, state, catalog) * 0.85);
  const heatDelta =
    venue.operatingPolicy === 'shadow_front'
      ? 4
      : venue.securityTier === 3
      ? -3
      : 0;

  const actualBonus=scaleRewardByMultiplier(netBonus,apPrecheck.multiplier);
  const activeJob=catalog&&getJobById(catalog,state.currentJobId);
  const merit=corporate&&activeJob&&isJobAgeEligible(state.age,activeJob)&&getBusinessTierFromJobId(activeJob.id)>0
    ? scaleRewardByMultiplier(8,apPrecheck.multiplier):0;
  const directPayout=corporate?0:actualBonus;
  const updated: OwnedVenueRecord = {
    ...venue,
    lastEventYear:state.currentYear,
    lastEventNetProfit:corporate?actualBonus:undefined,
  };
  const summary = corporate
    ? `Hosted the flagship event at ${venue.name}: +${actualBonus.toLocaleString()} cr company net receipts at year-end${merit?' · +'+merit+' career merit':''}. Founder payout follows the company dividend policy (no immediate personal payout).`
    : `Hosted flagship event at ${venue.name}! Netted +${actualBonus.toLocaleString()} cr in direct house proceeds and boosted local standing (+4 Charisma).`;
  const entry = makeChronicle(
    state,
    'venue_event',
    'career',
    `Venue Gala: ${venue.name}`,
    summary
  );

  const venueScaled = applyScaledStatMods(apPrecheck.state, { charisma: 4, morale: 4 });
  return {
    state: refresh(enforceAttributeHardCaps({
      ...apPrecheck.state,
      credits: state.credits+directPayout,
      peakCredits:Math.max(state.peakCredits,state.credits+directPayout),
      promotionMerit:Math.min(100,(state.promotionMerit??0)+merit),
      galactic_heat: clampStat((state.galactic_heat ?? 0) + heatDelta, 0, 100),
      stats: venueScaled.stats,
      statProgress: venueScaled.statProgress,
      annualStatGains: venueScaled.annualStatGains,
      ownedVenues: currentVenues.map((v) => (v.id === venueId ? updated : v)),
      chronicle: prependChronicle(entry, state.chronicle),
    })),
    summary,
  };
}

export function getAnnualVenueAndDroidEconomy(
  state: CharacterState,
  catalog?: GameCatalog
): {
  venueIncome: number;
  droidIncome: number;
  creatureUpkeep: number;
  venueHeatDelta: number;
} {
  const venues=getUniqueVenues(state.ownedVenues??[],catalog);
  const venueIncome = venues.filter(v=>!v.companyOwned||!state.businessEmpire).reduce(
    (sum, v) => sum + computeVenueAnnualNetProfit(v, state, catalog),
    0
  );
  const droidIncome = (state.customDroids ?? []).reduce(
    (sum, d) => sum + d.annualDividend,
    0
  );
  const creatureUpkeep = (state.tamedCreatures ?? []).reduce(
    (sum, c) => sum + c.annualUpkeep,
    0
  );
  const venueHeatDelta = venues.reduce(
    (sum, v) => sum + (v.operatingPolicy === 'shadow_front' ? 3 : 0),
    0
  );

  return { venueIncome, droidIncome, creatureUpkeep, venueHeatDelta };
}
