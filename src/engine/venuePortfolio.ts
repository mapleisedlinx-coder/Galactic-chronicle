import type { CharacterState, GameCatalog, OwnedVenueRecord, VenueTypeId } from './types';
import { isJobAgeEligible } from './ageAndRoleGates';
import { getVenueMarketDemandMultiplier } from './localMarketDemand';
import { getPlanetById, getJobById, resolveHomeworldPlanet, normalizeHomeworldSlug, HOMEWORLD_ALIASES } from './catalogIndex';

export interface VenueDefinition {
  id: VenueTypeId;
  name: string;
  minCompanyTier: number;
  purchaseCost: number;
  baseAnnualProfit: number;
  description: string;
  specialtyEventLabel: string;
}

export const VENUE_EMPIRE_CATALOG: VenueDefinition[] = [
  {
    id: 'spaceport_cantina',
    minCompanyTier: 1,
    name: 'Outer Rim Spaceport Cantina & Lounge',
    purchaseCost: 3500,
    baseAnnualProfit: 1150,
    description:
      'Dimly lit jizz-wailer stage, Corellian ale taps, and private smuggling booths where pilots, bounty hunters, and locals spend their credits.',
    specialtyEventLabel: 'Host Jizz-Band Gala & Broker Booths',
  },
  {
    id: 'nar_shaddaa_casino',
    minCompanyTier: 2,
    name: 'High-Stakes Sabacc & Pazaak Casino',
    purchaseCost: 7500,
    baseAnnualProfit: 2450,
    description:
      'Glittering neon gaming floor hosting Corellian Spike Sabacc tables, hologram lugjack machines, and VIP Hutt high-rollers.',
    specialtyEventLabel: 'Host Sector Championship Sabacc Night',
  },
  {
    id: 'corellian_drydock',
    minCompanyTier: 4,
    name: 'Orbital Starship Repair & Mod Drydock',
    purchaseCost: 11000,
    baseAnnualProfit: 3400,
    description:
      'Private orbital berth servicing freighters, hyperdrive overhauls, and discreet transponder modifications for independent captains.',
    specialtyEventLabel: 'Fulfill Fleet Hyperdrive Overhaul Contract',
  },
  {
    id: 'spice_bacta_refinery',
    minCompanyTier: 6,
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
    getUniqueVenues(state.ownedVenues ?? []).some((v) => v.operatingPolicy === 'shadow_front')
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
  const job=state&&catalog?getJobById(catalog,state.currentJobId):undefined;
  const validProprietor=state&&isBusinessOwnerJob(state.currentJobId)&&(!('age' in state)||state.age>=18&&(!catalog||!!job&&isJobAgeEligible(state.age,job)));
  if (state && validProprietor) {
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


/** Planet display names are not deeds. Charted canonical ID is the identity. */
export function venuePlanetId(venue: Pick<OwnedVenueRecord,'planet'|'planetId'>, catalog?: GameCatalog):string {
  const ref=venue.planetId || venue.planet;
  const normalized=normalizeHomeworldSlug(ref);
  return (catalog && (getPlanetById(catalog,ref) ?? resolveHomeworldPlanet(catalog,ref))?.id)
    || HOMEWORLD_ALIASES[ref.trim().toLowerCase()] || HOMEWORLD_ALIASES[normalized.replaceAll('_',' ')] || normalized;
}
export function venueDeedKey(venue: Pick<OwnedVenueRecord,'planet'|'planetId'|'typeId'>, catalog?:GameCatalog):string {
  return venuePlanetId(venue,catalog)+'::'+venue.typeId;
}
export function getUniqueVenues(venues:readonly OwnedVenueRecord[],catalog?:GameCatalog):OwnedVenueRecord[] {
  const seen=new Set<string>();
  return venues.filter(v=>{const key=venueDeedKey(v,catalog);if(seen.has(key))return false;seen.add(key);return true;});
}
export function getCompanyVenues(state:Pick<CharacterState,'businessEmpire'|'ownedVenues'>,catalog?:GameCatalog):OwnedVenueRecord[] {
  return state.businessEmpire?getUniqueVenues(state.ownedVenues??[],catalog).filter(v=>v.companyOwned):[];
}
/** Capacity follows the actual 1–20 corporate ladder, one deed per tier. */
export const venueCapacityForTier=(tier:number):number=>Math.max(0,Math.min(20,Math.floor(tier)));
