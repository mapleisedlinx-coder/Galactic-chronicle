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

export interface VenueDefinition {
  id: VenueTypeId;
  name: string;
  purchaseCost: number;
  baseAnnualProfit: number;
  description: string;
  specialtyEventLabel: string;
}

export const VENUE_EMPIRE_CATALOG: VenueDefinition[] = [
  {
    id: 'spaceport_cantina',
    name: 'Outer Rim Spaceport Cantina & Lounge',
    purchaseCost: 3500,
    baseAnnualProfit: 1150,
    description:
      'Dimly lit jizz-wailer stage, Corellian ale taps, and private smuggling booths where pilots, bounty hunters, and locals spend their credits.',
    specialtyEventLabel: 'Host Jizz-Band Gala & Broker Booths',
  },
  {
    id: 'nar_shaddaa_casino',
    name: 'High-Stakes Sabacc & Pazaak Casino',
    purchaseCost: 7500,
    baseAnnualProfit: 2450,
    description:
      'Glittering neon gaming floor hosting Corellian Spike Sabacc tables, hologram lugjack machines, and VIP Hutt high-rollers.',
    specialtyEventLabel: 'Host Sector Championship Sabacc Night',
  },
  {
    id: 'corellian_drydock',
    name: 'Orbital Starship Repair & Mod Drydock',
    purchaseCost: 11000,
    baseAnnualProfit: 3400,
    description:
      'Private orbital berth servicing freighters, hyperdrive overhauls, and discreet transponder modifications for independent captains.',
    specialtyEventLabel: 'Fulfill Fleet Hyperdrive Overhaul Contract',
  },
  {
    id: 'spice_bacta_refinery',
    name: 'Medical Bacta & Exotic Spice Refinery',
    purchaseCost: 16500,
    baseAnnualProfit: 5200,
    description:
      'High-volume industrial synthesizer capable of refining pure medical-grade bacta by day or illicit syndicate spice shipments by night.',
    specialtyEventLabel: 'Export Bulk Sector Supply Shipment',
  },
];

export const BUSINESS_OWNER_PROFIT_BONUS = 0.25;
export const UNDERWORLD_FRONT_BONUS = 0.1;
export const BUSINESS_OWNER_DEED_DISCOUNT = 0.15;

export const UNDERWORLD_FRONT_FACTIONS = new Set<string>([
  'hutt_cartel',
  'crimson_dawn',
  'pyke_syndicate',
  'black_sun',
  'bounty_hunters_guild',
]);

export function isBusinessOwnerJob(jobId: string | null | undefined): boolean {
  return Boolean(jobId && /_civ_business_owner(?:_t\d+)?$/i.test(jobId));
}

export function isUnderworldFrontOperator(
  state: Pick<CharacterState, 'currentJobId' | 'factionId' | 'ownedVenues'>
): boolean {
  if (!isBusinessOwnerJob(state.currentJobId)) return false;
  return (
    UNDERWORLD_FRONT_FACTIONS.has(state.factionId) ||
    (state.ownedVenues ?? []).some((v) => v.operatingPolicy === 'shadow_front')
  );
}

export function getEffectiveVenuePurchaseCost(
  state: Pick<CharacterState, 'currentJobId'>,
  baseCost: number
): number {
  if (isBusinessOwnerJob(state.currentJobId)) {
    return Math.round(baseCost * (1 - BUSINESS_OWNER_DEED_DISCOUNT));
  }
  return baseCost;
}

export function computeVenueAnnualNetProfit(
  venue: OwnedVenueRecord,
  state?: CharacterState | Pick<CharacterState, 'currentJobId' | 'factionId'>,
  catalog?: GameCatalog
): number {
  const securityMultiplier =
    venue.securityTier === 3 ? 1.35 : venue.securityTier === 2 ? 1.15 : 1.0;
  const policyMultiplier =
    venue.operatingPolicy === 'shadow_front'
      ? 1.65
      : venue.operatingPolicy === 'high_roller'
      ? 1.3
      : 1.0;
  let proprietorMultiplier = 1.0;
  if (state && isBusinessOwnerJob(state.currentJobId)) {
    proprietorMultiplier += BUSINESS_OWNER_PROFIT_BONUS;
    if (
      venue.operatingPolicy === 'shadow_front' &&
      UNDERWORLD_FRONT_FACTIONS.has(state.factionId)
    ) {
      proprietorMultiplier += UNDERWORLD_FRONT_BONUS;
    }
  }
  const marketMultiplier =
    state && catalog && 'eraId' in state
      ? getVenueMarketDemandMultiplier(venue, state, catalog)
      : 1.0;
  return Math.round(
    venue.baseAnnualProfit *
      securityMultiplier *
      policyMultiplier *
      proprietorMultiplier *
      marketMultiplier
  );
}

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
  localMarketMultiplier: number;
  localMarketTierLabel: string;
  localMarketPlanetName: string;
}

export function getBusinessOwnerPortfolioSummary(
  state: CharacterState,
  catalog?: GameCatalog
): BusinessOwnerPortfolioSummary {
  const venues = state.ownedVenues ?? [];
  const isBusinessOwner = isBusinessOwnerJob(state.currentJobId);
  const isUnderworldFaction = UNDERWORLD_FRONT_FACTIONS.has(state.factionId);
  const shadowFrontCount = venues.filter((v) => v.operatingPolicy === 'shadow_front').length;
  const isUnderworldFront = isBusinessOwner && (isUnderworldFaction || shadowFrontCount > 0);
  const totalAnnualVenueProfit = venues.reduce(
    (sum, v) => sum + computeVenueAnnualNetProfit(v, state, catalog),
    0
  );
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

export function acquireVenueBusiness(
  state: CharacterState,
  typeId: VenueTypeId,
  catalog?: GameCatalog
): { state: CharacterState; summary: string } {
  if (!state.alive) {
    return { state, summary: 'Character is deceased.' };
  }
  if (state.prison) {
    return { state, summary: 'Cannot acquire business venues while imprisoned.' };
  }
  const venueGate = checkVenueBusinessAccess(state.age);
  if (!venueGate.allowed) {
    return { state, summary: venueGate.reason! };
  }
  const def = VENUE_EMPIRE_CATALOG.find((v) => v.id === typeId);
  if (!def) {
    return { state, summary: 'Venue deed not found.' };
  }

  const planetLabel = formatPlanetLabel(state.currentPlanetId);
  const currentVenues = state.ownedVenues ?? [];
  if (currentVenues.some((v) => v.typeId === typeId && v.planet === planetLabel)) {
    return {
      state,
      summary: `You already own a ${def.name} on ${planetLabel}.`,
    };
  }

  const effectiveCost = getEffectiveVenuePurchaseCost(state, def.purchaseCost);
  const discounted = effectiveCost < def.purchaseCost;

  if (state.credits < effectiveCost) {
    return {
      state,
      summary: `Insufficient credits to purchase ${def.name} (${effectiveCost.toLocaleString()} cr required).`,
    };
  }

  const newVenue: OwnedVenueRecord = {
    id: `venue_${def.id}_${state.currentYear}_${currentVenues.length + 1}`,
    name: `${planetLabel} ${def.name}`,
    typeId: def.id,
    planet: planetLabel,
    securityTier: 1,
    operatingPolicy: 'legitimate',
    baseAnnualProfit: def.baseAnnualProfit,
    lastEventYear: undefined,
  };

  const projectedYield = computeVenueAnnualNetProfit(newVenue, state, catalog);
  const localMult = getVenueMarketDemandMultiplier(newVenue, state, catalog);
  const marketNote =
    catalog && localMult !== 1
      ? ` · Local Market ${formatMarketMultiplierPct(localMult)}`
      : '';
  const discountNote = discounted ? ' (15% Business Owner discount applied)' : '';
  const summary = `Purchased ${newVenue.name} for ${effectiveCost.toLocaleString()} cr${discountNote}! Projected annual net profit: +${projectedYield.toLocaleString()} cr/yr${marketNote}.`;
  const entry = makeChronicle(
    state,
    'venue_buy',
    'career',
    `Venue Acquired: ${newVenue.name}`,
    summary
  );

  return {
    state: {
      ...state,
      credits: state.credits - effectiveCost,
      ownedVenues: [...currentVenues, newVenue],
      chronicle: prependChronicle(entry, state.chronicle),
    },
    summary,
  };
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
  const venue = currentVenues.find((v) => v.id === venueId);
  if (!venue) {
    return { state, summary: 'Venue not found in your portfolio.' };
  }

  if (actionId === 'upgrade_security') {
    if (venue.securityTier >= 3) {
      return {
        state,
        summary: `${venue.name} already has Tier 3 Mandalorian & IG-Droid Perimeter Security.`,
      };
    }
    const nextTier = (venue.securityTier + 1) as 1 | 2 | 3;
    const cost = nextTier === 2 ? 1600 : 3200;
    if (state.credits < cost) {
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
      state: {
        ...state,
        credits: state.credits - cost,
        ownedVenues: currentVenues.map((v) => (v.id === venueId ? updated : v)),
      },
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
      state: {
        ...state,
        ownedVenues: currentVenues.map((v) => (v.id === venueId ? updated : v)),
      },
      summary,
    };
  }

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

  const updated: OwnedVenueRecord = {
    ...venue,
    lastEventYear: state.currentYear,
  };

  const summary = `Hosted flagship event at ${venue.name}! Netted +${netBonus.toLocaleString()} cr in direct house proceeds and boosted local standing (+4 Charisma).`;
  const entry = makeChronicle(
    state,
    'venue_event',
    'career',
    `Venue Gala: ${venue.name}`,
    summary
  );

  const venueScaled = applyScaledStatMods(apPrecheck.state, { charisma: 4, morale: 4 });
  return {
    state: enforceAttributeHardCaps({
      ...apPrecheck.state,
      credits: state.credits + scaleRewardByMultiplier(netBonus, apPrecheck.multiplier),
      peakCredits: Math.max(state.peakCredits, state.credits + scaleRewardByMultiplier(netBonus, apPrecheck.multiplier)),
      galactic_heat: clampStat((state.galactic_heat ?? 0) + heatDelta, 0, 100),
      stats: venueScaled.stats,
      statProgress: venueScaled.statProgress,
      annualStatGains: venueScaled.annualStatGains,
      ownedVenues: currentVenues.map((v) => (v.id === venueId ? updated : v)),
      chronicle: prependChronicle(entry, state.chronicle),
    }),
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
  const venueIncome = (state.ownedVenues ?? []).reduce(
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
  const venueHeatDelta = (state.ownedVenues ?? []).reduce(
    (sum, v) => sum + (v.operatingPolicy === 'shadow_front' ? 3 : 0),
    0
  );

  return { venueIncome, droidIncome, creatureUpkeep, venueHeatDelta };
}
