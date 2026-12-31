import { registeredResidenceId } from './settlements/model';
import { beginThread } from './turningPoints/record';
import type { RngFn } from './enginePrimitives';
import { clampInteger as clamp } from './limits';
import realEstateJson from '../data/real_estate.json';
import { spendActionPoint, isOutOfActions } from './actionPoints';
import { lifeDecisionBusy } from './lifeAvailability';
import { checkIndependentHousingAccess } from './ageAndRoleGates';
import { makeMonotonicChronicleId } from './chronicleIds';
import { applyScaledStatMods, enforceAttributeHardCaps } from './statGrowth';
import type {
  CharacterState,
  ChronicleEntry,
  HomeFurnishingDef,
  HouseholdActivityDef,
  HousingTierId,
  OwnedPropertyRecord,
  RealEstateListingDef,
  RealEstateState,
} from './types';

interface RealEstateCatalogFile {
  listings: RealEstateListingDef[];
  furnishings: HomeFurnishingDef[];
  householdActivities: HouseholdActivityDef[];
}

const CATALOG = realEstateJson as RealEstateCatalogFile;

export const REAL_ESTATE_LISTINGS: RealEstateListingDef[] = CATALOG.listings;
export const HOME_FURNISHINGS: HomeFurnishingDef[] = CATALOG.furnishings;
export const HOUSEHOLD_ACTIVITIES: HouseholdActivityDef[] = CATALOG.householdActivities;

function formatPlanetName(planetId: string): string {
  return planetId
    .split(/[_-]/)
    .map((w) => (w ? w[0].toUpperCase() + w.slice(1) : ''))
    .join(' ');
}

function mapTierToLegacyHousingId(tier: 1 | 2 | 3 | 4): HousingTierId {
  switch (tier) {
    case 1:
      return 'spacer_berth';
    case 2:
      return 'sector_apartment';
    case 3:
      return 'core_spire';
    case 4:
      return 'planetary_estate';
  }
}

function mapLegacyHousingTierToListingId(tierId: HousingTierId | undefined): string | null {
  switch (tierId) {
    case 'sector_apartment':
      return 'sector_sky_apartment';
    case 'core_spire':
      return 'cloud_spire_suite';
    case 'planetary_estate':
      return 'republica_manor';
    default:
      return null;
  }
}

export function ensureRealEstateState(state: CharacterState): RealEstateState {
  if (state.realEstate) {
    return {
      ...state.realEstate,
      properties: state.realEstate.properties.map((p) => ({
        ...p,
        installedFurnishings: [...(p.installedFurnishings ?? [])],
      })),
    };
  }

  const migratedProperties: OwnedPropertyRecord[] = [];
  const legacyListingId = mapLegacyHousingTierToListingId(state.housingTierId);
  if (legacyListingId) {
    const def = REAL_ESTATE_LISTINGS.find((l) => l.id === legacyListingId);
    if (def) {
      migratedProperties.push({
        id: `prop_migrated_${def.id}`,
        listingId: def.id,
        name: def.name,
        planetId: state.currentPlanetId,
        planetName: formatPlanetName(state.currentPlanetId),
        tier: def.tier,
        ownership: 'leased',
        mode: 'residence',
        condition: 90,
        purchaseValue: def.purchasePrice,
        annualUpkeep: def.leaseCostAnnual,
        baseAnnualRent: def.baseAnnualRent,
        installedFurnishings: [],
        acquiredYear: state.currentYear,
        tenantHappiness: 80,
      });
    }
  }

  return {
    properties: migratedProperties,
    primaryPropertyId: migratedProperties[0]?.id ?? null,
    stewardAutoCollect: Boolean(state.livingOverhaul?.estateStewardEnabled),
    lastHouseholdActivityYear: null,
    sharedDinnersHosted: 0,
    totalRentCollected: 0,
  };
}

/** Neglected rentals must be habitable before tenants return. No rent is
 * collected on a vacant property; upkeep remains payable. */
export function rentalCondition(p: OwnedPropertyRecord): 'occupied' | 'at-risk' | 'vacant' | 'private' {
  if (p.mode !== 'rental' || p.ownership !== 'owned') return 'private';
  if (p.condition < 45 || p.tenantHappiness < 35) return 'vacant';
  if (p.condition < 65 || p.tenantHappiness < 55) return 'at-risk';
  return 'occupied';
}

export function propertyAnnualGrossRent(p: OwnedPropertyRecord): number {
  const status = rentalCondition(p);
  if (status === 'private' || status === 'vacant') return 0;
  const rentBoostPct = p.installedFurnishings.reduce(
    (sum, fid) => sum + (HOME_FURNISHINGS.find(f => f.id === fid)?.rentBoostPct ?? 0), 0);
  return Math.round(p.baseAnnualRent * (1 + rentBoostPct / 100) *
    Math.max(0.45, p.condition / 100) * (0.85 + p.tenantHappiness / 100 * 0.25));
}

export function propertySaleProceeds(p: OwnedPropertyRecord): number {
  if (p.ownership !== 'owned') return 0;
  const conditionDiscount = 0.72 + p.condition / 100 * 0.28;
  // A neglected building needs repairs whether it is listed for tenants or private.
  const remediationDiscount = p.condition < 45 ? 0.7 : p.condition < 65 ? 0.88 : 1;
  return Math.round(p.purchaseValue * conditionDiscount * remediationDiscount);
}

export function rentalRepairQuote(state: CharacterState, id: string) {
  const p = state.realEstate?.properties.find(prop => prop.id === id);
  if (!p || rentalCondition(p) === 'private' || rentalCondition(p) === 'occupied') return null;
  const cost = Math.max(120, Math.round(p.annualUpkeep * 0.75 + p.purchaseValue * (Math.max(0, 85 - p.condition) / 100) * 0.12));
  const reason = propertyManagementLock(state) || (lifeDecisionBusy(state) || state.sandboxRules?.challenge != null ? 'Finish current decisions first.' :
    isOutOfActions(state) ? 'Requires 1 AP.' : state.credits < cost ? 'Insufficient credits.' : '');
  return { cost, reason, owner: state.id, year: state.currentYear, propertyId: p.id };
}

export function restoreRentalProperty(state: CharacterState, quote: NonNullable<ReturnType<typeof rentalRepairQuote>>) {
  const current = rentalRepairQuote(state, quote.propertyId);
  if (!current || current.reason || quote.owner !== current.owner || quote.year !== current.year || quote.cost !== current.cost)
    return { state, success: false, message: current?.reason || 'This repair quote is no longer available.' };
  const spent = spendActionPoint(state, 'rental-restoration', 1);
  if (!spent.allowed) return { state, success: false, message: spent.message };
  const p = state.realEstate!.properties.find(prop => prop.id === quote.propertyId)!;
  const next = { ...spent.state, credits: spent.state.credits - current.cost,
    realEstate: { ...state.realEstate!, properties: state.realEstate!.properties.map(prop =>
      prop.id === p.id ? { ...prop, condition: Math.max(prop.condition, 85), tenantHappiness: Math.max(prop.tenantHappiness, 75) } : prop) },
    chronicle: appendPropertyChronicle(spent.state, 're_restore', 'Tenants returned to ' + p.name,
      'Paid ' + current.cost.toLocaleString() + ' cr for repairs and tenant relief. The home is habitable and available for rent again.') };
  return { state: next, success: true, message: 'Restored ' + p.name + ': rent can resume next year.' };
}

export function getPropertyAnnualYieldAndBonuses(
  state: CharacterState
): {
  primaryHome: OwnedPropertyRecord | null;
  netAnnualRent: number;
  annualUpkeepTotal: number;
  moraleBonus: number;
  charismaBonus: number;
  healthBonus: number;
  intellectBonus: number;
  combatBonus: number;
  forceBonus: number;
  heatShield: number;
} {
  const re = ensureRealEstateState(state);
  const primaryHome =
    re.properties.find((p) => p.id === re.primaryPropertyId && p.mode === 'residence') ??
    re.properties.find((p) => p.mode === 'residence') ??
    null;

  let grossRent = 0;
  let annualUpkeepTotal = 0;
  let moraleBonus = 0;
  let charismaBonus = 0;
  let healthBonus = 0;
  let intellectBonus = 0;
  let combatBonus = 0;
  let forceBonus = 0;
  let heatShield = 0;

  for (const prop of re.properties) {
    const def = REAL_ESTATE_LISTINGS.find((l) => l.id === prop.listingId);
    const installed = prop.installedFurnishings
      .map((fid) => HOME_FURNISHINGS.find((f) => f.id === fid))
      .filter((f): f is HomeFurnishingDef => Boolean(f));

    const furnishingUpkeep = installed.reduce((sum, f) => sum + f.annualUpkeep, 0);
    annualUpkeepTotal += prop.annualUpkeep + furnishingUpkeep;

    if (prop.mode === 'rental' && prop.ownership === 'owned') {
      grossRent += propertyAnnualGrossRent(prop);
    } else if (primaryHome && prop.id === primaryHome.id) {
      moraleBonus += def?.moraleBonus ?? 0;
      charismaBonus += def?.charismaBonus ?? 0;
      healthBonus += def?.healthBonus ?? 0;
      for (const f of installed) {
        moraleBonus += f.moraleBonus;
        charismaBonus += f.charismaBonus;
        healthBonus += f.healthBonus;
        intellectBonus += f.intellectBonus;
        combatBonus += f.combatBonus;
        forceBonus += state.forceSensitive ? f.forceBonus : 0;
        heatShield += f.heatShield;
      }
    }
  }

  return {
    primaryHome,
    netAnnualRent: grossRent - annualUpkeepTotal,
    annualUpkeepTotal,
    moraleBonus,
    charismaBonus,
    healthBonus,
    intellectBonus,
    combatBonus,
    forceBonus,
    heatShield,
  };
}

function appendPropertyChronicle(
  state: CharacterState,
  prefix: string,
  title: string,
  body: string
): ChronicleEntry[] {
  const entry: ChronicleEntry = {
    id: makeMonotonicChronicleId(prefix, state.currentYear, state.age, state.chronicle.length + 1),
    year: state.currentYear,
    age: state.age,
    type: 'life',
    title,
    body,
  };
  return [entry, ...(state.chronicle ?? [])].slice(0, 150);
}

export function buyOrLeaseProperty(
  state: CharacterState,
  listingId: string,
  ownership: 'owned' | 'leased'
): { state: CharacterState; success: boolean; message: string } {
  if (!state.alive) return { state, success: false, message: 'Character is deceased.' };
  if (state.prison) return { state, success: false, message: 'Cannot acquire real estate while detained.' };

  const gate = checkIndependentHousingAccess(state.age);
  if (!gate.allowed) {
    return { state, success: false, message: gate.reason ?? 'Requires adulthood to acquire property.' };
  }

  const listing = REAL_ESTATE_LISTINGS.find((l) => l.id === listingId);
  if (!listing) return { state, success: false, message: 'Property listing not found.' };
  if (state.age < listing.minAge) {
    return { state, success: false, message: `Requires Age ${listing.minAge}+ for ${listing.name}.` };
  }

  if (ownership === 'leased' && state.credits < listing.leaseCostAnnual) {
    return {
      state,
      success: false,
      message: `Need ${listing.leaseCostAnnual.toLocaleString()} cr for first-year lease of ${listing.name}.`,
    };
  }
  if (ownership === 'owned' && state.credits < listing.purchasePrice) {
    return {
      state,
      success: false,
      message: `Need ${listing.purchasePrice.toLocaleString()} cr to buy ${listing.name} outright.`,
    };
  }

  const re = ensureRealEstateState(state);
  const planetName = formatPlanetName(state.currentPlanetId);
  const cost = ownership === 'owned' ? listing.purchasePrice : listing.leaseCostAnnual;

  let serial = re.properties.length + 1;
  while (re.properties.some(p => p.id === `prop_${state.currentYear}_${serial}_${listing.id}`)) serial++;
  const newProp: OwnedPropertyRecord = {
    id: `prop_${state.currentYear}_${serial}_${listing.id}`,
    listingId: listing.id,
    name: `${listing.name} (${planetName})`,
    planetId: state.currentPlanetId,
    planetName,
    tier: listing.tier,
    ownership,
    mode: re.primaryPropertyId ? 'rental' : 'residence',
    condition: 100,
    purchaseValue: listing.purchasePrice,
    annualUpkeep: ownership === 'owned' ? listing.annualUpkeep : listing.leaseCostAnnual,
    baseAnnualRent: listing.baseAnnualRent,
    installedFurnishings: [],
    acquiredYear: state.currentYear,
    tenantHappiness: 86,
  };

  // Leased properties cannot be sublet as owned rentals; keep them residences if no primary or spare
  if (ownership === 'leased') {
    newProp.mode = 'residence';
  }

  const primaryPropertyId = re.primaryPropertyId ?? newProp.id;
  const nextRe: RealEstateState = {
    ...re,
    properties: [...re.properties, newProp],
    primaryPropertyId,
  };

  const title = ownership === 'owned' ? `Purchased ${listing.name}` : `Leased ${listing.name}`;
  const body =
    ownership === 'owned'
      ? `Closed deed on ${newProp.name} for ${cost.toLocaleString()} cr (${newProp.mode === 'rental' ? `Available to rent for ~${listing.baseAnnualRent.toLocaleString()} cr/yr` : 'Designated as your primary residence'}).`
      : `Signed lease on ${newProp.name} for ${cost.toLocaleString()} cr/yr.`;

  return {
    success: true,
    message: `${title} on ${planetName}!`,
    state: enforceAttributeHardCaps({
      ...beginThread(state, 'home', title + ' on ' + planetName + '.', {
        ref: newProp.id, subject: newProp.name, variant: ownership === 'owned',
      }),
      credits: state.credits - cost,
      housingTierId:
        primaryPropertyId === newProp.id
          ? mapTierToLegacyHousingId(listing.tier)
          : state.housingTierId,
      stats: {
        ...state.stats,
        morale: clamp(state.stats.morale + 5, 0, 100),
      },
      realEstate: nextRe,
      chronicle: appendPropertyChronicle(state, 're_buy', title, body),
    }),
  };
}

// Inherited property is held in trust until independent housing unlocks.
// Ownership records remain visible to the heir, but all owner-controlled
// decisions share the same age gate as buying and leasing.
function propertyManagementLock(state: CharacterState): string | null {
  if (!state.alive) return 'Character is deceased.';
  if (state.prison) return 'Unavailable while detained.';
  return checkIndependentHousingAccess(state.age).reason;
}

export function setPrimaryResidence(
  state: CharacterState,
  propertyId: string
): { state: CharacterState; success: boolean; message: string } {
  const lock = propertyManagementLock(state);
  if (lock) return { state, success: false, message: lock };
  const re = ensureRealEstateState(state);
  const target = re.properties.find((p) => p.id === propertyId);
  if (!target) return { state, success: false, message: 'Property not found.' };

  const previous = re.properties.find(p=>p.id===re.primaryPropertyId);
  const changed = re.primaryPropertyId!==target.id;
  const updatedProps = re.properties.map((p) => {
    if (p.id === propertyId) {
      return { ...p, mode: 'residence' as const };
    }
    if (p.id === re.primaryPropertyId && p.ownership === 'owned') {
      return { ...p, mode: 'rental' as const };
    }
    return p;
  });

  return {
    success: true,
    message: `${target.name} is now your primary household residence.`,
    state: {
      ...state,
      housingTierId: mapTierToLegacyHousingId(target.tier),
      chronicle: changed ? appendPropertyChronicle(state,'re_primary',
        `Primary Residence: ${target.name}`,
        previous ? `Changed primary residence from ${previous.name} to ${target.name}. Existing deeds and leases are unchanged.` :
          `Designated ${target.name} as the primary residence.`) : state.chronicle,
      realEstate: {
        ...re,
        primaryPropertyId: target.id,
        properties: updatedProps,
      },
    },
  };
}

export function togglePropertyRentalMode(
  state: CharacterState,
  propertyId: string
): { state: CharacterState; success: boolean; message: string } {
  const lock = propertyManagementLock(state);
  if (lock) return { state, success: false, message: lock };
  const re = ensureRealEstateState(state);
  const target = re.properties.find((p) => p.id === propertyId);
  if (!target) return { state, success: false, message: 'Property not found.' };
  if (target.ownership !== 'owned') {
    return { state, success: false, message: 'Only owned properties can be rented out to tenants.' };
  }
  const nextMode = target.mode === 'rental' ? 'residence' : 'rental';
  const nextPrimary =
    nextMode === 'rental' && re.primaryPropertyId === target.id
      ? (re.properties.find((p) => p.id !== target.id && p.mode === 'residence')?.id ?? null)
      : nextMode === 'residence' && !re.primaryPropertyId
        ? target.id
        : re.primaryPropertyId;

  return {
    success: true,
    message:
      nextMode === 'rental'
        ? `${target.name} listed for tenants (${propertyAnnualGrossRent({...target, mode:'rental'}).toLocaleString()} cr/yr gross rent at current condition).`
        : `${target.name} switched back to private personal quarters.`,
    state: {
      ...state,
      housingTierId: nextPrimary ? mapTierToLegacyHousingId(re.properties.find(p=>p.id===nextPrimary)!.tier) : 'spacer_berth',
      realEstate: {
        ...re,
        primaryPropertyId: nextPrimary,
        properties: re.properties.map((p) => (p.id === propertyId ? { ...p, mode: nextMode } : p)),
      },
    },
  };
}

export function installHomeFurnishing(
  state: CharacterState,
  propertyId: string,
  furnishingId: string
): { state: CharacterState; success: boolean; message: string } {
  const lock = propertyManagementLock(state);
  if (lock) return { state, success: false, message: lock };
  const re = ensureRealEstateState(state);
  const prop = re.properties.find((p) => p.id === propertyId);
  if (!prop) return { state, success: false, message: 'Select a property first.' };
  const furn = HOME_FURNISHINGS.find((f) => f.id === furnishingId);
  if (!furn) return { state, success: false, message: 'Furnishing upgrade not found.' };
  if (prop.installedFurnishings.includes(furn.id)) {
    return { state, success: false, message: `${furn.name} is already installed in ${prop.name}.` };
  }
  if (state.credits < furn.cost) {
    return {
      state,
      success: false,
      message: `Need ${furn.cost.toLocaleString()} cr to install ${furn.name}.`,
    };
  }

  const nextProps = re.properties.map((p) =>
    p.id === prop.id
      ? {
          ...p,
          installedFurnishings: [...p.installedFurnishings, furn.id],
          tenantHappiness: clamp(p.tenantHappiness + 8, 0, 100),
          purchaseValue: p.purchaseValue + Math.round(furn.cost * 0.65),
        }
      : p
  );

  return {
    success: true,
    message: `Installed ${furn.name} in ${prop.name}!`,
    state: {
      ...state,
      credits: state.credits - furn.cost,
      stats: {
        ...state.stats,
        morale: clamp(state.stats.morale + 3, 0, 100),
      },
      realEstate: {
        ...re,
        properties: nextProps,
      },
      chronicle: appendPropertyChronicle(
        state,
        're_furn',
        `Upgraded Home: ${furn.name}`,
        `Installed ${furn.name} inside ${prop.name}. ${furn.description}`
      ),
    },
  };
}

export function sellOrTerminateProperty(
  state: CharacterState,
  propertyId: string
): { state: CharacterState; success: boolean; message: string } {
  const lock = propertyManagementLock(state);
  if (lock) return { state, success: false, message: lock };
  const re = ensureRealEstateState(state);
  const prop = re.properties.find((p) => p.id === propertyId);
  if (!prop) return { state, success: false, message: 'Property not found.' };

  const saleProceeds = propertySaleProceeds(prop);

  const remaining = re.properties.filter((p) => p.id !== propertyId);
  const nextPrimary =
    re.primaryPropertyId === propertyId ? (remaining.find(p => p.mode === 'residence')?.id ?? null) : re.primaryPropertyId;
  const primaryObj = remaining.find((p) => p.id === nextPrimary);

  return {
    success: true,
    message:
      prop.ownership === 'owned'
        ? `Sold ${prop.name} for ${saleProceeds.toLocaleString()} cr.`
        : `Ended lease on ${prop.name}.`,
    state: {
      ...state,
      credits: state.credits + saleProceeds,
      housingTierId: primaryObj ? mapTierToLegacyHousingId(primaryObj.tier) : 'spacer_berth',
      realEstate: {
        ...re,
        properties: remaining,
        primaryPropertyId: nextPrimary,
      },
      chronicle: appendPropertyChronicle(
        state,
        're_sell',
        prop.ownership === 'owned' ? `Sold ${prop.name}` : `Ended Lease: ${prop.name}`,
        prop.ownership === 'owned'
          ? `Liquidated deed on ${prop.name} for ${saleProceeds.toLocaleString()} cr.`
          : `Vacated leased residence ${prop.name}.`
      ),
    },
  };
}

export function hostHouseholdActivity(
  state: CharacterState,
  activityId: string
): { state: CharacterState; success: boolean; message: string } {
  const lock = propertyManagementLock(state);
  if (lock) return { state, success: false, message: lock };

  const re = ensureRealEstateState(state);
  if (re.lastHouseholdActivityYear === state.currentYear) {
    return {
      state,
      success: false,
      message: 'You already hosted a household activity this year.',
    };
  }
  const act = HOUSEHOLD_ACTIVITIES.find((a) => a.id === activityId);
  if (!act) return { state, success: false, message: 'Household activity not found.' };
  if (state.credits < act.costCredits) {
    return {
      state,
      success: false,
      message: `Need ${act.costCredits.toLocaleString()} cr for ${act.name}.`,
    };
  }
  const apSpend = spendActionPoint(state, `household:${act.id}`, act.apCost);
  if (!apSpend.allowed) {
    return { state, success: false, message: apSpend.message };
  }

  const nextProps =
    act.id === 'chore_day'
      ? re.properties.map((p) => ({
          ...p,
          condition: clamp(p.condition + 22, 0, 100),
          tenantHappiness: clamp(p.tenantHappiness + 6, 0, 100),
        }))
      : re.properties;

  const nextRels = state.relationships.map((r) => {
    if (r.alive === false || r.detained) return r;
    return {
      ...r,
      affinity: clamp(r.affinity + act.affinityDelta, 0, 100),
    };
  });

  const scaled = applyScaledStatMods(apSpend.state, {
    morale: act.moraleDelta,
    health: act.healthDelta,
    charisma: act.charismaDelta,
  });

  const homeLabel =
    re.properties.find((p) => p.id === re.primaryPropertyId)?.name ??
    `your ${formatPlanetName(state.currentPlanetId)} quarters`;

  return {
    success: true,
    message: `${act.name} completed (+${act.moraleDelta} Morale, +${act.affinityDelta} Family Bond).`,
    state: enforceAttributeHardCaps({
      ...apSpend.state,
      credits: state.credits - act.costCredits,
      stats: scaled.stats,
      statProgress: scaled.statProgress,
      annualStatGains: scaled.annualStatGains,
      relationships: nextRels,
      realEstate: {
        ...re,
        properties: nextProps,
        lastHouseholdActivityYear: state.currentYear,
        sharedDinnersHosted:
          act.id === 'shared_dinner' ? re.sharedDinnersHosted + 1 : re.sharedDinnersHosted,
      },
      chronicle: appendPropertyChronicle(
        state,
        're_home',
        act.name,
        `${act.name} at ${homeLabel}: ${act.description}`
      ),
    }),
  };
}

export function toggleRealEstateSteward(state: CharacterState): CharacterState {
  if (propertyManagementLock(state)) return state;
  const re = ensureRealEstateState(state);
  const nextVal = !re.stewardAutoCollect;
  return {
    ...state,
    realEstate: {
      ...re,
      stewardAutoCollect: nextVal,
    },
    livingOverhaul: state.livingOverhaul
      ? { ...state.livingOverhaul, estateStewardEnabled: nextVal }
      : state.livingOverhaul,
  };
}

export const estateStewardAnnualFee = (estate: RealEstateState) => 220 * estate.properties.length;

// Use the same immutable start-of-year quote for the ledger and the actual settlement.
export function annualPropertyQuote(state:CharacterState) {
  if(!state.alive||state.age<16||state.prison||state.sandboxRules?.challenge!=null||!state.realEstate?.properties.length)return undefined;
  const info=getPropertyAnnualYieldAndBonuses(state);
  const fee = estateStewardAnnualFee(state.realEstate);
  const steward=!!state.realEstate.stewardAutoCollect&&state.credits+info.netAnnualRent>=fee;
  const localHome=info.primaryHome?.mode==='residence'&&info.primaryHome.planetId===(registeredResidenceId(state)??state.currentPlanetId);
  return {net:info.netAnnualRent-(steward?fee:0),rent:Math.max(0,info.netAnnualRent),steward,localHome};
}

export function tickAnnualRealEstate(
  state: CharacterState,
  rng: RngFn = Math.random,
  settled?: ReturnType<typeof annualPropertyQuote> | null
): CharacterState {
  if (!state.alive || state.age < 16 || state.prison || state.sandboxRules?.challenge != null || settled === null || !state.realEstate || state.realEstate.properties.length === 0) {
    return state;
  }

  const re = ensureRealEstateState(state);
  const yieldInfo = getPropertyAnnualYieldAndBonuses(state);
  const stewardMaintFee = re.stewardAutoCollect ? estateStewardAnnualFee(re) : 0;
  const canPaySteward = state.credits + yieldInfo.netAnnualRent >= stewardMaintFee;
  const effectiveSteward = settled?.steward ?? (re.stewardAutoCollect && canPaySteward);

  const updatedProps = re.properties.map((p) => {
    const naturalWear = p.mode === 'rental' ? 5 : 2;
    const nextCondition = effectiveSteward
      ? clamp(p.condition + 10, 40, 100)
      : clamp(p.condition - naturalWear, 25, 100);
    const moodDrift = nextCondition >= 75 ? 2 : -4;
    const nextMood = clamp(p.tenantHappiness + moodDrift + (rng() < 0.25 ? 2 : 0), 20, 100);
    return {
      ...p,
      condition: nextCondition,
      tenantHappiness: nextMood,
    };
  });

  const netCreditsDelta = yieldInfo.netAnnualRent - (effectiveSteward ? stewardMaintFee : 0);
  const scaled = applyScaledStatMods(state, {
    morale: yieldInfo.moraleBonus > 0 ? Math.min(4, Math.ceil(yieldInfo.moraleBonus / 3)) : 0,
    health: yieldInfo.healthBonus > 0 ? Math.min(3, Math.ceil(yieldInfo.healthBonus / 2)) : 0,
    charisma: yieldInfo.charismaBonus > 0 ? Math.min(2, Math.ceil(yieldInfo.charismaBonus / 3)) : 0,
    intellect: yieldInfo.intellectBonus > 0 ? 1 : 0,
    combat: yieldInfo.combatBonus > 0 ? 1 : 0,
    forceLevel: yieldInfo.forceBonus > 0 && state.forceSensitive ? 1 : 0,
  });

  const rentEarnedThisYear = settled?.rent ?? Math.max(0, yieldInfo.netAnnualRent);

  return enforceAttributeHardCaps({
    ...state,
    credits: settled ? state.credits : Math.max(0, state.credits + netCreditsDelta),
    galactic_heat: Math.max(0, (state.galactic_heat ?? 0) - yieldInfo.heatShield),
    stats: scaled.stats,
    forceLevel: scaled.forceLevel,
    statProgress: scaled.statProgress,
    realEstate: {
      ...re,
      properties: updatedProps,
      totalRentCollected: re.totalRentCollected + rentEarnedThisYear,
    },
    chronicle: updatedProps.reduce((entries, prop, index) => {
      const previous = rentalCondition(re.properties[index]);
      const current = rentalCondition(prop);
      if (propertyManagementLock(state) || state.sandboxRules?.challenge != null) return entries;
      if (current === 'vacant' && previous !== 'vacant')
        return appendPropertyChronicle({ ...state, chronicle: entries }, 're_vacant',
          'Tenants left ' + prop.name, 'Neglected maintenance or tenant concerns have left the rental vacant. No rent will be collected until the property recovers; upkeep still applies.');
      if (current === 'at-risk' && previous === 'occupied')
        return appendPropertyChronicle({ ...state, chronicle: entries }, 're_warning',
          'Tenant complaints at ' + prop.name, 'The tenants are considering leaving. Arrange repairs or hire an estate steward before rental income stops.');
      return entries;
    }, state.chronicle),
  });
}
