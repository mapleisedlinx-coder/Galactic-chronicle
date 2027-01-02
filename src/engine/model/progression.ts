import type { StatModifiers } from './catalog';
import type { CharacterStats } from './activities';
import type { CharacterState } from './character';

export type AcePerkBranch = 'strike_wing' | 'capital_command' | 'defense_salvage';

export interface AcePerkModifiers {
  damagePct?: number;
  hardpointDamagePct?: number;
  shieldCapacityPct?: number;
  shieldRegenPct?: number;
  cooldownReductionPct?: number;
  cpRateBonus?: number;
  salvageBonusParts?: number;
  bountyCaptureBonusPct?: number;
  lootCreditsBonusPct?: number;
}

export interface AcePerkDef {
  id: string;
  name: string;
  branch: AcePerkBranch;
  xpCost: number;
  salvageCost: number;
  summary: string;
  loreNote: string;
  modifiers: AcePerkModifiers;
}

export interface CombatProgressionState {
  aceXp: number;
  salvageParts: number;
  unlockedPerkIds: string[];
  equippedPerkIds: string[];
  salvageRefits: {
    hullReinforceLevel: number;
    shieldCapacitorLevel: number;
    targetingComputerLevel: number;
  };
  battlesWon: number;
  hardpointsDestroyedTotal: number;
  bountiesCapturedAlive: number;
}

export type NpcMemoryKind = 'favor' | 'debt' | 'betrayal' | 'spared' | 'rivalry' | 'alliance';

export interface NpcMemoryEntry {
  id: string;
  contactId?: string;
  identityKey?: string;
  owner?: string;
  route?: string;
  npcName: string;
  role: string;
  factionId: string;
  planetId?: string;
  kind: NpcMemoryKind;
  intensity: number;
  originAge: number;
  originYear: number;
  summary: string;
  resolved: boolean;
  lastEchoAge?: number;
  minWaitYears?: number;
  arcStage?: number;
}

export type NemesisRefitId =
  | 'reinforced_arcs'
  | 'gravity_projectors'
  | 'hunter_interceptors'
  | 'heavy_broadsides';

export type NemesisGrudgeTier = 1 | 2 | 3 | 4;

export interface NemesisMemoryEntry {
  id: string;
  name: string;
  factionId: string;
  tags: string[];
  encounters: number;
  lastSeenYear: number;
  adaptationNote: string;
  grudgeTier?: NemesisGrudgeTier;
  refits?: NemesisRefitId[];
  callsign?: string;
  defeats?: number;
  victories?: number;
  ambushReadyYear?: number;
}

export interface CharacterScarRecord {
  id: string;
  arcId: string;
  title: string;
  acquiredYear: number;
  origin: string;
  bonusSummary: string;
}

export interface FleetLogisticsState {
  combatReadiness: number;
  mothballed: boolean;
  lastUpkeepPaid: number;
  lastMobilizedYear: number | null;
}

export interface ChronicleSystemsState {
  nemesisLedger: NemesisMemoryEntry[];
  scarsAndTransformations: CharacterScarRecord[];
  fleetLogistics: FleetLogisticsState;
  blueOptionsUsedCount: number;
  failForwardCount: number;
}

export interface PinnedCareerGoal {
  jobId: string;
  title: string;
  factionId: string;
  eraId: string;
  rankTier: number;
  salary: number;
  pinnedYear: number;
  minAge?: number;
  minFactionRep?: number;
  requiredPlanetIds?: string[];
  minStats?: {
    health?: number;
    intellect?: number;
    combat?: number;
    charisma?: number;
  };
  forceRequired?: boolean;
  minForceLevel?: number;
  allowedSpecies?: string[];
}

export type AnnualRoutineTrainFocus =
  | 'none'
  | 'weakest'
  | 'intellect'
  | 'combat'
  | 'charisma'
  | 'force';

export type AnnualRoutinePresetId =
  | 'balanced'
  | 'career'
  | 'spacer'
  | 'syndicate'
  | 'youth_growth'
  | 'custom';

export interface AutopilotYear {
  year: number;
  age: number;
  steps: string[];
  actionsSpent: number;
  trainingFees: number;
  creditDelta: number;
  statDeltas: CharacterStats & { forceLevel: number };
}

export interface AnnualRoutineConfig {
  presetId?: AnnualRoutinePresetId;
  autoMedbay: boolean;
  autoFamilyCheckIn: boolean;
  autoWorkShift: boolean;
  autoTrainFocus: AnnualRoutineTrainFocus;
  /** Shared by Autopilot and pinned goal training. Null or absent means unlimited. */
  autoTrainBudget?: number | null;
  autoYouthFocus?: boolean;
  autoHouseholdSteward?: boolean;
  autoShipErrand?: boolean;
  autoRacketCollect?: boolean;
  autoMentorCheckIn?: boolean;
  stopOnEvent?: boolean;
  stopOnLowHealth?: boolean;
  stopOnPromotion?: boolean;
  stopOnRival?: boolean;
}

export interface GalacticOpportunityChoice {
  id: string;
  label: string;
  tag: string;
  costCredits?: number;
  statCheck?: { stat: 'intellect' | 'combat' | 'charisma' | 'forceLevel'; threshold: number };
  successText: string;
  failText?: string;
  successEffects: {
    credits?: number;
    health?: number;
    morale?: number;
    intellect?: number;
    combat?: number;
    charisma?: number;
    forceLevel?: number;
    forceAlignment?: number;
    factionRep?: number;
  };
  failEffects?: {
    credits?: number;
    health?: number;
    morale?: number;
    factionRep?: number;
  };
}

export interface GalacticOpportunity {
  id: string;
  title: string;
  category: 'commerce' | 'intrigue' | 'force' | 'combat' | 'youth' | 'civic';
  locationLabel: string;
  prompt: string;
  choices: [GalacticOpportunityChoice, GalacticOpportunityChoice];
}

export interface FastForwardResult {
  state: CharacterState;
  yearsAdvanced: number;
  stoppedEarly: boolean;
  stopReason: string;
}

export type HousingTierId =
  | 'spacer_berth'
  | 'sector_apartment'
  | 'core_spire'
  | 'planetary_estate';

export interface HousingTierDefinition {
  id: HousingTierId;
  name: string;
  annualCost: number;
  annualMoraleDelta: number;
  annualCharismaDelta: number;
  minCreditsToLease: number;
  description: string;
}

export type YouthTrackId =
  | 'force_initiate_study'
  | 'cadet_academy'
  | 'core_university'
  | 'outer_rim_hustle';

export interface YouthTrackDefinition {
  id: YouthTrackId;
  name: string;
  subtitle: string;
  annualStatBonus: StatModifiers;
  annualCreditsDelta: number;
  requiresForceSensitive?: boolean;
  description: string;
}

export interface SpouseCareerInfo {
  spouseId?:string;
  spouseName: string;
  occupation: string;
  sector: string;
  annualIncome: number;
}

export type MedicalTreatmentOptionId = 'bacta_therapy' | 'cybernetic_prosthetic';

export interface ActiveInjuryState {
  id: string;
  name: string;
  severity: 'moderate' | 'severe';
  sustainedYear: number;
  healthPenalty: number;
  combatPenalty: number;
  description: string;
}

export type MythicSovereignActionId =
  | 'multi_system_concord'
  | 'dynastic_heir_investiture'
  | 'galactic_armada_mobilization'
  | 'oversector_vassal_tribute'
  | 'superweapon_orbital_deterrence'
  | 'galactic_force_conclave'
  | 'transcendent_eternal_pax';

export interface MythicSovereignActionOption {
  id: MythicSovereignActionId;
  title: string;
  subtitle: string;
  minTier: 13 | 14 | 15 | 16 | 17 | 19 | 20;
  tierRoman: 'XIII' | 'XIV' | 'XV' | 'XVI' | 'XVII' | 'XIX' | 'XX';
  costCredits: number;
  unlocked: boolean;
  usedThisYear: boolean;
  lockReason: string | null;
  rewardSummary: string;
  affectedSiteIds?: string[];
  actionCost?: 1;
  publicExpenseSignature?: string;
}

export type DynasticSuccessionLawId =
  | 'hereditary_primogeniture'
  | 'meritocratic_council'
  | 'force_crucible_trial'
  | 'syndicate_bloodline_pact';

export interface DynasticSuccessionLawOption {
  id: DynasticSuccessionLawId;
  title: string;
  subtitle: string;
  minTier: 18 | 19 | 20;
  tierRoman: 'XVIII' | 'XIX' | 'XX';
  guaranteedHeirTier: number;
  inheritanceVaultBonusPct: number;
  statAffinityLabel: string;
  costCredits: number;
  unlocked: boolean;
  enacted: boolean;
  lockReason: string | null;
}

export type CrisisApproach = 'military' | 'diplomatic' | 'covert';

export interface AlternateEraCrisisCampaign {
  stage: 0 | 1 | 2 | 3;
  maxStages: 3;
  status: 'active' | 'resolved';
  stageLog: string[];
  rewardTitle?: string;
  rewardAssetName?: string;
}
