import type {HousingTierId} from './progression';
import type { ApprenticeDoctrineId } from './sandbox';
import type { ShipDutyStationId, ShipRoomId } from './divergence';

// ============================================================================
// STREAMLINED YOUTH FOCUS, REAL ESTATE, SHIP OPS, RACKETS & CANTINA
// ============================================================================
export type YouthFocusTrackId =
  | 'scholarly'
  | 'scrappy'
  | 'force_attuned'
  | 'streetwise'
  | 'social';

export interface RealEstateListingDef {
  id: string;
  name: string;
  tier: 1 | 2 | 3 | 4;
  archetypeLabel: string;
  purchasePrice: number;
  leaseCostAnnual: number;
  annualUpkeep: number;
  baseAnnualRent: number;
  moraleBonus: number;
  charismaBonus: number;
  healthBonus: number;
  minAge: number;
  districtAffinity: string;
  description: string;
}

export interface HomeFurnishingDef {
  id: string;
  name: string;
  cost: number;
  annualUpkeep: number;
  moraleBonus: number;
  intellectBonus: number;
  combatBonus: number;
  charismaBonus: number;
  healthBonus: number;
  forceBonus: number;
  rentBoostPct: number;
  heatShield: number;
  description: string;
}

export interface HouseholdActivityDef {
  id: string;
  name: string;
  costCredits: number;
  apCost: number;
  moraleDelta: number;
  healthDelta: number;
  charismaDelta: number;
  affinityDelta: number;
  description: string;
}

export interface OwnedPropertyRecord {
  id: string;
  listingId: string;
  name: string;
  planetId: string;
  planetName: string;
  tier: 1 | 2 | 3 | 4;
  ownership: 'owned' | 'leased';
  mode: 'residence' | 'rental';
  condition: number;
  purchaseValue: number;
  annualUpkeep: number;
  baseAnnualRent: number;
  installedFurnishings: string[];
  acquiredYear: number;
  tenantHappiness: number;
}

export interface RealEstateState {
  /** Explicit independent accommodation, separate from deed designation. */
  accommodationTier?:HousingTierId;
  /** Original invalid records are retained for review/export; no financial rights. */
  quarantinedProperties?:Array<{record:unknown;reason:string}>;
  properties: OwnedPropertyRecord[];
  primaryPropertyId: string | null;
  stewardAutoCollect: boolean;
  lastHouseholdActivityYear: number | null;
  sharedDinnersHosted: number;
  totalRentCollected: number;
  /** Latest settled siege wear, source-bound and bounded per existing deed. */
  lastSiegeWear?: {year:number;entries:Array<{propertyId:string;planetId:string;causeId:string;label:string;loss:number}>};
}

export interface ShipRoomUpgradeDef {
  roomId: ShipRoomId;
  tierNames: [string, string, string];
  upgradeCosts: [number, number, number];
  passiveSummaries: [string, string, string];
}

export interface ShipDutyStationDef {
  id: ShipDutyStationId;
  title: string;
  roomId: ShipRoomId;
  statFocus: 'intellect' | 'combat' | 'charisma' | 'health';
  summary: string;
}

export interface ShipErrandDef {
  id: string;
  title: string;
  subtitle: string;
  riskLevel: 'low' | 'medium' | 'high';
  apCost: number;
  costCredits: number;
  rewardCreditsMin: number;
  rewardCreditsMax: number;
  moraleDelta: number;
  healthDelta: number;
  heatDelta: number;
  meritDelta: number;
  safeForAutopilot: boolean;
}

export interface MasterTrialDef {
  stage: 1 | 2 | 3 | 4;
  title: string;
  bondRequired: number;
  costCredits: number;
  trialPrompt: string;
  statReward: number;
  meritReward: number;
  signatureAbilityLabel: string;
}

export interface ApprenticeDoctrineDef {
  id: ApprenticeDoctrineId;
  name: string;
  skillGainPerMission: number;
  loyaltyDeltaPerMission: number;
  graduationTrait: string;
  summary: string;
}

export interface ApprenticeMissionDef {
  id: string;
  title: string;
  costCredits: number;
  rewardCredits: number;
  readinessGain: number;
  loyaltyDelta: number;
  meritGain: number;
}

export interface RivalChapterDef {
  chapter: 1 | 2 | 3 | 4;
  title: string;
  summary: string;
  counterLabel: string;
  escalationNote: string;
}

export interface SyndicateRacketDef {
  id: string;
  name: string;
  planetFlavor: string;
  setupCost: number;
  baseIncome: number;
  baseHeat: number;
  upgradeCosts: [number, number, number];
  description: string;
}

export interface ActiveRacketRecord {
  id: string;
  racketId: string;
  name: string;
  planetId: string;
  planetName: string;
  tier: 1 | 2 | 3;
  heatLevel: number;
  bustedUntilYear: number | null;
  totalEarned: number;
  lastOpYear: number | null;
}

export interface CantinaRumorLead {
  id: string;
  title: string;
  category: 'market' | 'bounty' | 'heat' | 'smuggling' | 'standing' | 'gambling';
  summary: string;
  yearHeard: number;
  planetName: string;
  claimed: boolean;
  creditBonus: number;
  heatDelta: number;
}

export interface CantinaRegularDef {
  id: string;
  name: string;
  role: string;
  species: string;
  giftCost: number;
  perkSummary: string;
}

export interface CantinaHotLead {
  id: string;
  kind: 'bounty_intel' | 'sabacc_tell' | 'smuggle_corridor' | 'customs_bribe';
  title: string;
  summary: string;
  yearFound: number;
  bonusPct: number;
  used: boolean;
}

export interface UnderworldCantinaState {
  rackets: ActiveRacketRecord[];
  lastCantinaYear: number | null;
  cantinaVisits: number;
  stageStreak: number;
  activeRumors: CantinaRumorLead[];
  bondedRegularIds: string[];
  totalRacketRevenue: number;
  hotLeads?: CantinaHotLead[];
  lastNightOutYear?: number | null;
  lastHustleYear?: number | null;
}

export type WorldStandingTierId =
  | 'pariah'
  | 'wary_stranger'
  | 'outsider'
  | 'known_face'
  | 'local_fixture'
  | 'pillar'
  | 'legend';
