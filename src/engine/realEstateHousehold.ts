import {propertyIntegrityReason,restoreRealEstateState,deedSaleProceeds,usablePropertyRecords,propertyResidencePlanet,knownPropertyPlanet,habitableProperty} from './propertyIntegrity';
import { beginThread } from './turningPoints/record';
import type { RngFn } from './enginePrimitives';
import { clampInteger as clamp } from './limits';
import realEstateJson from '../data/real_estate.json';
import { spendActionPoint, isOutOfActions } from './actionPoints';
import { regionalCausesAt } from './regionalCauses';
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

export function ensureRealEstateState(state: CharacterState): RealEstateState {
  if (state.realEstate) {
    const restored=restoreRealEstateState(state.realEstate,state.currentYear,state.housingTierId)!;
    const primary=restored.properties.find(p=>p.id===restored.primaryPropertyId&&p.planetId===propertyResidencePlanet(state)&&p.mode==='residence');
    return {...restored,primaryPropertyId:primary?.id??null};
  }

  // A legacy tier is an independent accommodation choice, not evidence of a
  // signed catalog deed or lease. Do not invent one when browsing or buying.
  return {
    accommodationTier:state.housingTierId??'spacer_berth',
    properties: [],
    primaryPropertyId: null,
    stewardAutoCollect: Boolean(state.livingOverhaul?.estateStewardEnabled),
    lastHouseholdActivityYear: null,
    sharedDinnersHosted: 0,
    totalRentCollected: 0,
  };
}

/** Neglected rentals must be habitable before tenants return. No rent is
 * collected on a vacant property; upkeep remains payable. */
export function rentalCondition(p: OwnedPropertyRecord): 'occupied' | 'at-risk' | 'vacant' | 'private' {
  if (propertyIntegrityReason(p)||p.mode !== 'rental' || p.ownership !== 'owned') return 'private';
  if (p.condition < 45 || p.tenantHappiness < 35) return 'vacant';
  if (p.condition < 65 || p.tenantHappiness < 55) return 'at-risk';
  return 'occupied';
}

export function propertyAnnualGrossRent(p: OwnedPropertyRecord): number {
  const status = rentalCondition(p);
  if (propertyIntegrityReason(p)||status === 'private' || status === 'vacant') return 0;
  const rentBoostPct = p.installedFurnishings.reduce(
    (sum, fid) => sum + (HOME_FURNISHINGS.find(f => f.id === fid)?.rentBoostPct ?? 0), 0);
  return Math.round(p.baseAnnualRent * (1 + rentBoostPct / 100) *
    Math.max(0.45, p.condition / 100) * (0.85 + p.tenantHappiness / 100 * 0.25));
}

export function propertySaleProceeds(p: OwnedPropertyRecord): number {return deedSaleProceeds(p);}

export function rentalRepairQuote(state: CharacterState, id: string) {
  const p = usablePropertyRecords(state).find(prop=>prop.id===id);
  if (!p || rentalCondition(p) === 'private' || rentalCondition(p) === 'occupied') return null;
  const cost = Math.max(120, Math.round(p.annualUpkeep * 0.75 + p.purchaseValue * (Math.max(0, 85 - p.condition) / 100) * 0.12));
  const reason = propertyManagementLock(state) || (lifeDecisionBusy(state) || state.sandboxRules?.challenge != null ? 'Finish current decisions first.' :
    isOutOfActions(state) ? 'Requires 1 AP.' : state.credits < cost ? 'Insufficient credits.' : '');
  return {cost,reason,owner:state.id,route:state.timeline?.id??state.id,year:state.currentYear,planetId:state.currentPlanetId,propertyId:p.id,signature:JSON.stringify(p),ap:state.sandboxRules?.unlimitedActions?0:1};
}

export function restoreRentalProperty(state: CharacterState, quote: NonNullable<ReturnType<typeof rentalRepairQuote>>) {
  const current = rentalRepairQuote(state, quote.propertyId);
  if (!current || current.reason || quote.owner !== current.owner || quote.year !== current.year || quote.route!==current.route||quote.planetId!==current.planetId||quote.signature!==current.signature||quote.ap!==current.ap||quote.cost !== current.cost)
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

export function privateHomeRepairQuote(state:CharacterState,id:string){
 const p=usablePropertyRecords(state).find(v=>v.id===id);
 if(!p||p.mode!=='residence'||p.ownership!=='owned'||p.condition>=85)return null;
 const targetCondition=Math.min(85,p.condition+25),cost=Math.max(120,Math.round(p.annualUpkeep*.75+p.purchaseValue*(targetCondition-p.condition)*.0012));
 const reason=propertyManagementLock(state)??(state.currentPlanetId!==p.planetId?'Return to the actual property to arrange repairs.':regionalCausesAt(state,p.planetId).some(v=>v.source==='siege')?'Repairs are unavailable during the active siege.':isOutOfActions(state)?'Requires 1 AP.':!Number.isFinite(state.credits)||state.credits<cost?'Insufficient credits.':'');
 return {owner:state.id,route:state.timeline?.id??state.id,year:state.currentYear,planetId:p.planetId,propertyId:p.id,signature:JSON.stringify([p,state.credits,state.actionsRemaining]),condition:p.condition,targetCondition,cost,ap:state.sandboxRules?.unlimitedActions?0:1,reason};
}
export function repairPrivateHome(state:CharacterState,quote:NonNullable<ReturnType<typeof privateHomeRepairQuote>>){
 const current=privateHomeRepairQuote(state,quote.propertyId);
 if(!current||current.reason||JSON.stringify(current)!==JSON.stringify(quote))return {state,success:false,message:current?.reason||'This property repair quote is no longer available.'};
 const spent=spendActionPoint(state,'private-home-repair');if(!spent.allowed)return {state,success:false,message:spent.message};
 const re=ensureRealEstateState(state),p=re.properties.find(v=>v.id===current.propertyId)!;
 const message='Paid '+current.cost.toLocaleString()+' cr for repairs to '+p.name+'; condition '+current.condition+' → '+current.targetCondition+'. '+(current.targetCondition>=45?'Habitable again if designated as the household home.':'Further repairs are needed before safe occupation.');
 return {success:true,message,state:{...spent.state,credits:spent.state.credits-current.cost,realEstate:{...re,properties:re.properties.map(v=>v.id===p.id?{...v,condition:current.targetCondition}:v)},chronicle:appendPropertyChronicle(spent.state,'re_rebuild','Home repair',message)}};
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
  const primaryHome = re.properties.find((p) => p.id === re.primaryPropertyId && p.mode === 'residence' && p.planetId===propertyResidencePlanet(state) && habitableProperty(p)) ?? null;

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
  const lock=propertyManagementLock(state);if(lock)return {state,success:false,message:lock};
  if(ownership!=='owned'&&ownership!=='leased')return {state,success:false,message:'Select a valid ownership or lease agreement.'};

  const gate = checkIndependentHousingAccess(state.age);
  if (!gate.allowed) {
    return { state, success: false, message: gate.reason ?? 'Requires adulthood to acquire property.' };
  }

  if(!knownPropertyPlanet(state.currentPlanetId))return {state,success:false,message:'An actual charted world is required for a deed or lease.'};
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
    mode: state.currentPlanetId!==propertyResidencePlanet(state)||re.primaryPropertyId||((re.accommodationTier??state.housingTierId??'spacer_berth')!=='spacer_berth') ? 'rental' : 'residence',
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

  const primaryPropertyId = re.primaryPropertyId ?? (newProp.mode==='residence'&&newProp.planetId===propertyResidencePlanet(state)?newProp.id:null);
  const occupiesNewHome=primaryPropertyId===newProp.id&&newProp.planetId===propertyResidencePlanet(state);
  const nextRe: RealEstateState = {
    ...re,
    accommodationTier:occupiesNewHome?'spacer_berth':re.accommodationTier??state.housingTierId??'spacer_berth',
    properties: [...re.properties, newProp],
    primaryPropertyId,
  };

  const title = ownership === 'owned' ? `Purchased ${listing.name}` : `Leased ${listing.name}`;
  const body =
    ownership === 'owned'
      ? `Closed deed on ${newProp.name} for ${cost.toLocaleString()} cr (${newProp.mode === 'rental' ? `Available to rent for ~${listing.baseAnnualRent.toLocaleString()} cr/yr` : occupiesNewHome?'Designated as your primary residence':'Private quarters; your registered household is unchanged'}).`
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
        primaryPropertyId === newProp.id && newProp.planetId===(propertyResidencePlanet(state))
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
  if(lifeDecisionBusy(state)||state.pendingProceduralEvent||state.sandboxRules?.challenge!=null)return 'Resolve current decisions before changing housing or deeds.';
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
  if(!habitableProperty(target))return {state,success:false,message:'This property is not habitable. Arrange lawful repairs or another accommodation first.'};
  if(target.planetId!==(propertyResidencePlanet(state)))return {state,success:false,message:'Register your household on that world before designating an occupied primary home.'};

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
      housingTierId: target.planetId===(propertyResidencePlanet(state))?mapTierToLegacyHousingId(target.tier):re.accommodationTier??'spacer_berth',
      chronicle: changed ? appendPropertyChronicle(state,'re_primary',
        `Primary Residence: ${target.name}`,
        previous ? `Changed primary residence from ${previous.name} to ${target.name}. Existing deeds and leases are unchanged.` :
          `Designated ${target.name} as the primary residence.`) : state.chronicle,
      realEstate: {
        ...re,
        primaryPropertyId: target.id,
        accommodationTier:'spacer_berth',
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
      ? (re.properties.find((p) => p.id !== target.id && p.mode === 'residence'&&p.planetId===propertyResidencePlanet(state)&&habitableProperty(p))?.id ?? null)
      : nextMode === 'residence' && !re.primaryPropertyId&&target.planetId===propertyResidencePlanet(state)&&habitableProperty(target)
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
      housingTierId: nextPrimary&&re.properties.find(p=>p.id===nextPrimary)?.planetId===(propertyResidencePlanet(state)) ? mapTierToLegacyHousingId(re.properties.find(p=>p.id===nextPrimary)!.tier) : re.accommodationTier??'spacer_berth',
      realEstate: {
        ...re,
        primaryPropertyId: nextPrimary,
        accommodationTier: nextMode==='residence'&&nextPrimary===target.id&&target.planetId===propertyResidencePlanet(state)?'spacer_berth':re.accommodationTier,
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
    re.primaryPropertyId === propertyId ? (remaining.find(p => p.mode === 'residence'&&p.planetId===propertyResidencePlanet(state)&&habitableProperty(p))?.id ?? null) : re.primaryPropertyId;
  const primaryObj = remaining.find((p) => p.id === nextPrimary);
  const linkedLegacyLease=prop.ownership==='leased'&&prop.id===`prop_migrated_${prop.listingId}`&&re.accommodationTier===mapTierToLegacyHousingId(prop.tier);
  const accommodationTier=linkedLegacyLease?'spacer_berth':re.accommodationTier??'spacer_berth';

  return {
    success: true,
    message:
      prop.ownership === 'owned'
        ? `Sold ${prop.name} for ${saleProceeds.toLocaleString()} cr.`
        : `Ended lease on ${prop.name}.`,
    state: {
      ...state,
      credits: state.credits + saleProceeds,
      // Observe the actual transaction high-water mark before a later same-year expense.
      peakCredits: Math.max(state.peakCredits, state.credits + saleProceeds),
      housingTierId: primaryObj&&primaryObj.planetId===(propertyResidencePlanet(state)) ? mapTierToLegacyHousingId(primaryObj.tier) : accommodationTier,
      realEstate: {
        ...re,
        properties: remaining,
        primaryPropertyId: nextPrimary,
        accommodationTier,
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

export function householdActivityQuote(state:CharacterState,activityId:string){
 const re=ensureRealEstateState(state),act=HOUSEHOLD_ACTIVITIES.find(a=>a.id===activityId),home=propertyResidencePlanet(state);
 const primary=re.properties.find(p=>p.id===re.primaryPropertyId&&p.planetId===home&&p.mode==='residence');
 const reason=propertyManagementLock(state)??(!act?'Household activity not found.':home!==state.currentPlanetId?'Return to your actual household before hosting a home activity.':primary&&!habitableProperty(primary)?'The designated home is uninhabitable. Repair it or choose independent accommodation first.':regionalCausesAt(state,home).some(v=>v.source==='siege')?'Home gatherings and routine repairs are unavailable during the active siege.':re.lastHouseholdActivityYear===state.currentYear?'You already hosted a household activity this year.':!Number.isFinite(state.credits)||act.costCredits>0&&state.credits<act.costCredits?'Need '+act.costCredits.toLocaleString()+' cr for '+act.name+'.':!state.sandboxRules?.unlimitedActions&&state.actionsRemaining<act.apCost?'Need '+act.apCost+' AP.':'');
 return {eligible:!reason,reason,act,primary};
}
export function hostHouseholdActivity(
 state:CharacterState,activityId:string
):{state:CharacterState;success:boolean;message:string}{
 const q=householdActivityQuote(state,activityId),act=q.act;
 if(!q.eligible||!act)return {state,success:false,message:q.reason};
 const re=ensureRealEstateState(state);
  const apSpend = spendActionPoint(state, `household:${act.id}`, act.apCost);
  if (!apSpend.allowed) {
    return { state, success: false, message: apSpend.message };
  }

  const nextProps =
    act.id === 'chore_day'
      ? re.properties.map((p) => p.id===q.primary?.id&&habitableProperty(p)?({
          ...p,
          condition: clamp(p.condition + 22, 0, 100),
          tenantHappiness: clamp(p.tenantHappiness + 6, 0, 100),
        }):p)
      : re.properties;

  const nextRels = state.relationships.map((r) => {
    if (r.alive === false || r.detained||r.currentPlanetId!==state.currentPlanetId) return r;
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
    re.properties.find((p) => p.id === re.primaryPropertyId&&p.planetId===state.currentPlanetId&&p.mode==='residence')?.name ??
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
  if(!state.alive||state.age<16||state.prison||state.sandboxRules?.challenge!=null||!Array.isArray(state.realEstate?.properties)||!state.realEstate?.properties.length)return undefined;
  const info=getPropertyAnnualYieldAndBonuses(state);
  const fee = estateStewardAnnualFee(ensureRealEstateState(state));
  const steward=!!state.realEstate.stewardAutoCollect&&state.credits+info.netAnnualRent>=fee;
  const localHome=info.primaryHome?.mode==='residence'&&info.primaryHome.planetId===(propertyResidencePlanet(state));
  const siegeWear=usablePropertyRecords(state).slice(0,96).flatMap(p=>{const cause=regionalCausesAt(state,p.planetId).find(v=>v.source==='siege');return cause?[{propertyId:p.id,planetId:p.planetId,causeId:cause.id,label:cause.label,loss:Math.min(12,Math.max(6,Math.round(cause.severity/3)))}]:[];});
  return {net:info.netAnnualRent-(steward?fee:0),rent:Math.max(0,info.netAnnualRent),steward,localHome,year:state.currentYear+1,siegeWear};
}

export function tickAnnualRealEstate(
  state: CharacterState,
  rng: RngFn = Math.random,
  settled?: ReturnType<typeof annualPropertyQuote> | null
): CharacterState {
  if (!state.alive || state.age < 16 || state.prison || state.sandboxRules?.challenge != null || settled === null || !state.realEstate || !Array.isArray(state.realEstate.properties)||state.realEstate.properties.length === 0) {
    return state;
  }

  const re = ensureRealEstateState(state);
  const yieldInfo = getPropertyAnnualYieldAndBonuses(state);
  const stewardMaintFee = re.stewardAutoCollect ? estateStewardAnnualFee(re) : 0;
  const canPaySteward = state.credits + yieldInfo.netAnnualRent >= stewardMaintFee;
  const effectiveSteward = settled?.steward ?? (re.stewardAutoCollect && canPaySteward);

  // Apply only the actual opening-year siege exposure passed by the annual
  // settlement, never a news headline or player location. Direct standalone
  // maintenance does not fabricate a settled regional episode.
  const siegeWear=settled?.year===state.currentYear&&re.lastSiegeWear?.year!==state.currentYear?settled.siegeWear??[]:[];
  const damage:NonNullable<RealEstateState['lastSiegeWear']>['entries']=[];
  const updatedProps = re.properties.map((p) => {
    const naturalWear = p.mode === 'rental' ? 5 : 2;
    const cause=siegeWear.find(v=>v.propertyId===p.id&&v.planetId===p.planetId);
    const maintained=effectiveSteward&&!cause&&(p.mode==='rental'||habitableProperty(p));
    const baseCondition=maintained?Math.min(100,p.condition+10):Math.max(Math.min(25,p.condition),p.condition-naturalWear);
    const loss=cause?Math.min(Math.floor(baseCondition),cause.loss):0;
    if(cause&&loss>0)damage.push({...cause,loss});
    const nextCondition=baseCondition-loss;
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
    credits: settled ? state.credits : state.credits + netCreditsDelta,
    galactic_heat: Math.max(0, (state.galactic_heat ?? 0) - yieldInfo.heatShield),
    stats: scaled.stats,
    forceLevel: scaled.forceLevel,
    statProgress: scaled.statProgress,
    realEstate: {
      ...re,
      properties: updatedProps,
      ...(damage.length?{lastSiegeWear:{year:state.currentYear,entries:damage}}:{}),
      totalRentCollected: re.totalRentCollected + rentEarnedThisYear,
    },
    chronicle: updatedProps.reduce((entries, prop, index) => {
      const previous = rentalCondition(re.properties[index]);
      const current = rentalCondition(prop);
      const hit=damage.find(v=>v.propertyId===prop.id);
      if(hit)entries=appendPropertyChronicle({...state,chronicle:entries},'re_siege','Siege damage at '+prop.name,hit.label+' on '+prop.planetName+' caused '+hit.loss+' additional condition loss. Deed, lease and upkeep remain. '+(prop.condition<45?'The property is not habitable until repaired.':'Review repair options when safe.'));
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

export type PropertyAction='buy'|'lease'|'sell'|'primary'|'rental';
export interface PropertyActionQuote {
 owner:string;route:string;year:number;planetId:string;action:PropertyAction;id:string;signature:string;cost:number;proceeds:number;ap:number;eligible:boolean;reason:string;
}
function performPropertyAction(state:CharacterState,action:PropertyAction,id:string){
 switch(action){
 case 'buy':return buyOrLeaseProperty(state,id,'owned');
 case 'lease':return buyOrLeaseProperty(state,id,'leased');
 case 'sell':return sellOrTerminateProperty(state,id);
 case 'primary':return setPrimaryResidence(state,id);
 case 'rental':return togglePropertyRentalMode(state,id);
 default:return {state,success:false,message:'Unknown property action.'};
 }
}
/** Pure quote ticket is bound to the actual deed or listing, current route,
 * residence, date, affordability and all relevant tenure/condition terms. */
export function quotePropertyAction(state:CharacterState,action:PropertyAction,id:string):PropertyActionQuote{
 const result=performPropertyAction(state,action,id);
 const records=usablePropertyRecords(state);
 const listing=REAL_ESTATE_LISTINGS.find(l=>l.id===id),property=records.find(p=>p.id===id);
 const cost=action==='buy'?listing?.purchasePrice??0:action==='lease'?listing?.leaseCostAnnual??0:0;
 const proceeds=action==='sell'&&property?propertySaleProceeds(property):0;
 return {owner:state.id,route:state.timeline?.id??state.id,year:state.currentYear,planetId:state.currentPlanetId,action,id,cost,proceeds,ap:0,eligible:result.success,reason:result.message,
 signature:JSON.stringify([state.eraId,propertyResidencePlanet(state),state.credits,state.actionsRemaining,state.realEstate?.primaryPropertyId,state.housingTierId,state.realEstate?.accommodationTier,records.map(p=>[p.id,p.ownership,p.mode,p.condition,p.purchaseValue]),action==='buy'||action==='lease'?listing:property])};
}
export function executePropertyAction(state:CharacterState,quote:PropertyActionQuote){
 const current=quotePropertyAction(state,quote.action,quote.id);
 if(!current.eligible||!quote.eligible||quote.owner!==current.owner||quote.route!==current.route||quote.year!==current.year||quote.planetId!==current.planetId||quote.signature!==current.signature||quote.cost!==current.cost||quote.proceeds!==current.proceeds||quote.ap!==current.ap)
   return {state,success:false,message:current.eligible?'Property terms or circumstances changed. Review the fresh quote.':current.reason};
 return performPropertyAction(state,quote.action,quote.id);
}
/** A warning, not a fictional arrears ledger. Paid annual obligations already
 * appear in the signed household receipt. No funds, title, or tenancy are
 * seized here; the player chooses lawful affordable accommodation/disposal. */
export function housingPressureQuote(state:CharacterState){
 const r=state.lastBudget?.receipt;
 if(!state.alive||state.age<18||state.prison||state.credits>=0||!r||r.ownerId!==state.id||r.year!==state.currentYear||r.closingCredits>=0)return null;
 const rentalPaid=Math.max(0,-r.lines.filter(l=>l.sourceId==='housing-rent').reduce((n,l)=>n+l.amount,0));
 const estateNet=Math.max(0,-r.lines.filter(l=>l.sourceId==='property-net').reduce((n,l)=>n+l.amount,0));
 if(!rentalPaid&&!estateNet)return null;
 const owned=usablePropertyRecords(state);
 return {owner:state.id,route:state.timeline?.id??state.id,year:r.year,planetId:propertyResidencePlanet(state),
   closingDebt:-r.closingCredits,rentalPaid,estateNet,propertyIds:owned.map(p=>p.id),message:'Housing obligations contributed to last year’s signed deficit. Review affordable accommodation, a lawful lease termination, rental repairs or sale. Your existing property rights remain intact.'};
}

/** Actual damaged home/recovery context only; no invented shelter or transfer. */
export function housingRecoveryQuote(state:CharacterState){
 const re=ensureRealEstateState(state),home=propertyResidencePlanet(state),p=re.properties.find(v=>v.id===re.primaryPropertyId&&v.planetId===home&&v.mode==='residence')??re.properties.find(v=>v.planetId===home&&v.mode==='residence'&&v.condition<85&&re.lastSiegeWear?.entries.some(e=>e.propertyId===v.id));
 if(!p||!state.alive||state.age<16)return null;
 const active=regionalCausesAt(state,p.planetId).find(v=>v.source==='siege');
 const historical=re.lastSiegeWear?.entries.find(v=>v.propertyId===p.id&&v.planetId===p.planetId);
 if(!active&&p.condition>=45&&(!historical||p.condition>=85))return null;
 const regionalCause=active?{id:active.id,label:active.label}:historical?{id:historical.causeId,label:historical.label}:undefined;
 return {propertyId:p.id,propertyName:p.name,planetId:p.planetId,condition:p.condition,habitable:habitableProperty(p),regionalCause,repair:privateHomeRepairQuote(state,p.id),sale:quotePropertyAction(state,'sell',p.id),message:habitableProperty(p)?'Your home is affected by a recorded siege. Actual deed and upkeep remain; arrange repairs when safe.':'This recorded home is not habitable; its deed or lease and upkeep remain, but no occupied-home bonuses are earned. Review affordable accommodation, paid repair or a lawful sale/lease termination.'};
}
