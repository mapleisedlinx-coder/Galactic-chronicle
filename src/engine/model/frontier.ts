import type { VenueTypeId } from './sandbox';

// ============================================================================
// THE LIVING FRONTIER — STARSHIP HOME, HYPERSPACE VOYAGES, SMUGGLING,
// SHADOW RELIC AUCTIONS, PERSONAL STORY ARCS & ECONOMY HISTORY
// ============================================================================
export type CabinAmenityId =
  | 'dejarik_lounge'
  | 'smuggler_hold'
  | 'bacta_bunk'
  | 'tinker_bench';

export type HyperlaneRouteId = 'safe_core' | 'rim_shortcut' | 'shadow_run';

export type PersonalArcCastSlot = 'roommate' | 'parent' | 'partner' | 'rival' | 'crew';

export interface CabinAmenityDef {
  id: CabinAmenityId;
  name: string;
  cost: number;
  subtitle: string;
  effectSummary: string;
  annualMoraleDelta: number;
  annualHealthDelta: number;
  smugglingEvadeBonus: number;
  transitDiplomacyBonus: number;
  cargoBonus: number;
}

export type FleetFormationId =
  | 'solo_outrider'
  | 'vanguard_wedge'
  | 'convoy_escort_diamond'
  | 'shadow_picket_echelon'
  | 'ackbar_slash'
  | 'marg_sabl_closure';

export interface FleetFormationDef {
  id: FleetFormationId;
  name: string;
  doctrineTag: string;
  subtitle: string;
  effectSummary: string;
  minFleetUnits: number;
  requiresCapitalFlagship?: boolean;
  fleetCombatPowerBonus: number;
  readinessDrainMultiplier: number;
  fleetRewardMultiplier: number;
  fuelFareMultiplier: number;
  encounterChanceDelta: number;
  smugglingPayoutBonusPct: number;
  smugglingEvadeBonus: number;
  transitCombatBonus: number;
  transitDiplomacyBonus: number;
  transitManeuverBonus: number;
  heatDeltaOnRun: number;
}

export interface HyperlaneRouteDef {
  id: HyperlaneRouteId;
  name: string;
  subtitle: string;
  fareMultiplier: number;
  encounterChance: number;
  smugglingBonusPct: number;
  heatDeltaOnRun: number;
}

export interface FrontierChoiceEffects {
  credits?: number;
  health?: number;
  morale?: number;
  intellect?: number;
  combat?: number;
  charisma?: number;
  reputation?: number;
  heat?: number;
  npcAffinity?: number;
}

export interface HyperspaceEncounterChoiceDef {
  id: string;
  label: string;
  costCredits?: number;
  statCheck?: {
    stat: 'intellect' | 'combat' | 'charisma';
    threshold: number;
  };
  usesSmugglerHold?: boolean;
  usesDiplomacy?: boolean;
  successText: string;
  failText: string;
  successEffects: FrontierChoiceEffects;
  failEffects: FrontierChoiceEffects;
}

export interface HyperspaceEncounterDef {
  id: string;
  title: string;
  category: 'patrol' | 'salvage' | 'pirates' | 'story' | 'rescue' | 'hazard';
  routes: HyperlaneRouteId[];
  prompt: string;
  choices: HyperspaceEncounterChoiceDef[];
}

export interface SmugglingContractTemplate {
  id: string;
  cargoName: string;
  isContraband: boolean;
  venueSynergy: VenueTypeId;
  basePayout: number;
  heatOnComplete: number;
  loreBlurb: string;
}

export interface ActiveSmugglingContract {
  id: string;
  templateId: string;
  cargoName: string;
  isContraband: boolean;
  venueSynergy: VenueTypeId;
  originPlanetId: string;
  originPlanetName: string;
  destinationPlanetId: string;
  destinationPlanetName: string;
  payoutCredits: number;
  marketMultiplier: number;
  heatOnComplete: number;
  acceptedYear: number;
  expiresYear: number;
}

export interface ShadowRelicDef {
  id: string;
  name: string;
  eraTag: string;
  openingBid: number;
  maxValuation: number;
  legacyPoints: number;
  bonusSummary: string;
  statBonus: Partial<Record<'combat' | 'intellect' | 'charisma' | 'morale', number>>;
  lore: string;
}

export interface AuctionBidderDef {
  id: string;
  name: string;
  factionLabel: string;
  aggressiveness: number;
  bluffSusceptibility: number;
}

export interface PersonalArcChoiceDef {
  id: string;
  label: string;
  costCredits?: number;
  statCheck?: {
    stat: 'intellect' | 'combat' | 'charisma';
    threshold: number;
  };
  successText: string;
  failText: string;
  successEffects: FrontierChoiceEffects;
  failEffects: FrontierChoiceEffects;
}

export interface PersonalArcChapterDef {
  chapterNumber: number;
  title: string;
  prompt: string;
  choices: PersonalArcChoiceDef[];
}

export interface PersonalArcTemplateDef {
  id: string;
  title: string;
  castSlot: PersonalArcCastSlot;
  minAge?: number;
  subtitle: string;
  chapters: PersonalArcChapterDef[];
}

export interface ActivePersonalArcRecord {
  arcId: string;
  castSlot: PersonalArcCastSlot;
  castNpcId: string;
  castNpcName: string;
  planetName: string;
  currentChapter: number;
  startedYear: number;
  lastPlayedYear: number | null;
}

export interface PendingHyperspaceTransit {
  episode?: import('../mobilityTickets').TransitEpisode | import('../mobilityTickets').LegacyTransitEpisode;
  recoveryOnly?: boolean;
  destinationPlanetId: string;
  destinationPlanetName: string;
  routeId: HyperlaneRouteId;
  encounterId: string;
  fareCredits: number;
  hasContraband: boolean;
}

export interface EconomyHistoryPoint {
  year: number;
  age: number;
  credits: number;
  netAnnual: number;
}

export type ShipModuleCategory = 'weapon' | 'shield';

export type ShipReactorFocus = 'balanced' | 'weapons' | 'shields' | 'engines';

export interface ShipWeaponModuleDef {
  id: string;
  name: string;
  manufacturer: string;
  price: number;
  subtitle: string;
  effectSummary: string;
  firepowerBonus: number;
  spaceCombatBonus: number;
  encounterCombatBonus: number;
  ionDisableBonusPct: number;
  hardpointBreachPct: number;
  fleetPowerBonus: number;
}

export interface ShipShieldModuleDef {
  id: string;
  name: string;
  manufacturer: string;
  price: number;
  subtitle: string;
  effectSummary: string;
  shieldCapacityBonus: number;
  mitigationPct: number;
  shieldRegenBonusPct: number;
  hullIntegrityBonus: number;
  smugglingEvadeBonus: number;
  encounterChanceDelta: number;
  heatDeltaOnRun: number;
  annualHealthDelta: number;
}

export interface ShipModularLoadout {
  weaponSlots: [string | null, string | null];
  shieldSlots: [string | null, string | null];
}

export interface ActiveModularShipBonuses {
  shipId: string | null;
  weaponModules: ShipWeaponModuleDef[];
  shieldModules: ShipShieldModuleDef[];
  firepowerBonus: number;
  spaceCombatBonus: number;
  encounterCombatBonus: number;
  ionDisableBonusPct: number;
  hardpointBreachPct: number;
  fleetPowerBonus: number;
  shieldCapacityBonus: number;
  mitigationPct: number;
  shieldRegenBonusPct: number;
  hullIntegrityBonus: number;
  smugglingEvadeBonus: number;
  encounterChanceDelta: number;
  heatDeltaOnRun: number;
  annualHealthDelta: number;
}

export interface FrontierCatalogData {
  cabinAmenities: CabinAmenityDef[];
  routeProfiles: HyperlaneRouteDef[];
  fleetFormations: FleetFormationDef[];
  shipWeaponModules?: ShipWeaponModuleDef[];
  shipShieldModules?: ShipShieldModuleDef[];
  crewBanterTemplates: string[];
  hyperspaceEncounters: HyperspaceEncounterDef[];
  smugglingTemplates: SmugglingContractTemplate[];
  shadowRelics: ShadowRelicDef[];
  auctionBidders: AuctionBidderDef[];
  personalArcTemplates: PersonalArcTemplateDef[];
}

export interface FrontierState {
  flagshipName: string;
  cabinAmenityId: CabinAmenityId | null;
  selectedRouteId: HyperlaneRouteId;
  selectedFormationId: FleetFormationId;
  reactorFocus?: ShipReactorFocus;
  ownedShipModules?: string[];
  modularLoadoutsByShipId?: Record<string, ShipModularLoadout>;
  lastCrewBanterYear: number | null;
  lastBanterLine: string | null;
  pendingTransit: PendingHyperspaceTransit | null;
  voyageAttempts?: import('../mobilityTickets').VoyageAttemptLedger;
  lastVoyageReceipt?: import('../mobilityTickets').PassageReceipt;
  activeContracts: ActiveSmugglingContract[];
  completedContractsCount: number;
  ownedRelicIds: string[];
  lastAuctionYear: number | null;
  activePersonalArcs: ActivePersonalArcRecord[];
  completedPersonalArcIds: string[];
  sabaccWins: number;
  swoopWins: number;
  economyHistory: EconomyHistoryPoint[];
}
