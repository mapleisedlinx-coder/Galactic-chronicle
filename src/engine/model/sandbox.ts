import type { TrainableStatKey } from './story';

// ============================================================================
// SANDBOX EXPANSION SYSTEMS (Mentorship, Planetary Trade, Stronghold,
// Cybernetic Loadouts, Sector Sieges, Starship Refits)
// ============================================================================
export interface MasterCandidateDef {
  id: string;
  name: string;
  title: string;
  species: string;
  specialty: TrainableStatKey;
  requiresForceSensitive?: boolean;
  minAge: number;
  tuitionCost: number;
  capBreakthrough: number;
  loreNote: string;
}

export interface ActiveMasterRecord {
  id: string;
  name: string;
  title: string;
  species: string;
  specialty: TrainableStatKey;
  bond: number;
  trainedYears: number;
  capBonusGranted: number;
  breakthroughUnlocked: boolean;
}

export interface ApprenticeRecord {
  id: string;
  name: string;
  species: string;
  specialty: TrainableStatKey;
  age: number;
  skill: number;
  loyalty: number;
  alignmentTone: 'light' | 'pragmatic' | 'shadow';
  status: 'training' | 'graduated_ally' | 'fallen_rival';
  yearsTrained: number;
}

export type ApprenticeDoctrineId = 'balanced' | 'aggressive' | 'diplomatic' | 'clandestine';

export interface MentorshipState {
  activeMaster: ActiveMasterRecord | null;
  completedMasterIds: string[];
  apprentice: ApprenticeRecord | null;
  capBreakthroughs: Partial<Record<TrainableStatKey, number>>;
  masterStage?: number;
  unlockedManeuvers?: string[];
  apprenticeDoctrine?: ApprenticeDoctrineId;
  apprenticeMissionsDone?: number;
}

export type TradeCommodityId =
  | 'coaxium'
  | 'bacta_vials'
  | 'beskar_ore'
  | 'tibanna_gas'
  | 'spice_ryll'
  | 'kyber_shards';

export interface TradeCommodityDef {
  id: TradeCommodityId;
  name: string;
  basePrice: number;
  unitMass: number;
  contraband: boolean;
  description: string;
}

export interface PlanetCommodityQuote {
  commodityId: TradeCommodityId;
  price: number;
  trend: 'surplus' | 'steady' | 'shortage' | 'blockade_boom';
  deltaPct: number;
}

export interface TradeManifestState {
  cargo: Partial<Record<TradeCommodityId, number>>;
  avgCost: Partial<Record<TradeCommodityId, number>>;
  totalProfitEarned: number;
  smugglingRunsCompleted: number;
}

export type StrongholdId =
  | 'coruscant_spire'
  | 'mandalorian_enclave'
  | 'outer_rim_bastion'
  | 'hidden_temple';

export type StrongholdWingId =
  | 'bacta_suite'
  | 'holocron_archive'
  | 'shadow_relay'
  | 'orbital_hangar';

export interface StrongholdTemplateDef {
  id: StrongholdId;
  name: string;
  planetId: string;
  cost: number;
  annualUpkeep: number;
  annualIncome: number;
  tagline: string;
  description: string;
}

export interface StrongholdWingDef {
  id: StrongholdWingId;
  name: string;
  maxLevel: number;
  baseCost: number;
  annualIncomePerLevel: number;
  annualUpkeepPerLevel: number;
  effectSummary: string;
}

export interface StrongholdState {
  strongholdId: StrongholdId;
  name: string;
  planetId: string;
  foundedYear: number;
  wingLevels: Partial<Record<StrongholdWingId, number>>;
}

export type LoadoutSlotType =
  | 'weapon_relic'
  | 'armor_chassis'
  | 'cyber_implant'
  | 'kyber_crystal';

export interface LoadoutItemDef {
  id: string;
  name: string;
  slot: LoadoutSlotType;
  price: number;
  minAge: number;
  requiresForceSensitive?: boolean;
  isCybernetic?: boolean;
  checkBonuses: Partial<Record<'all' | 'combat' | 'intellect' | 'charisma' | 'forceLevel', number>>;
  capModifiers: Partial<Record<TrainableStatKey, number>>;
  summary: string;
  description: string;
}

export interface CharacterLoadoutState {
  ownedItemIds: string[];
  equippedBySlot: Partial<Record<LoadoutSlotType, string | null>>;
}

export type StarshipUpgradeId =
  | 'hyperdrive_coils'
  | 'deflector_plating'
  | 'smuggling_baffles'
  | 'quad_turrets';

export interface StarshipUpgradeDef {
  id: StarshipUpgradeId;
  name: string;
  price: number;
  summary: string;
  description: string;
}

export interface SectorSiegeRecord {
  id: string;
  eraId?:string;
  planetId: string;
  planetName: string;
  attackerFactionId: string;
  defenderFactionId: string;
  /** 0 (defender routs attackers) to 100 (attacker conquers & flips world) */
  warfrontProgress: number;
  intensity: number;
  blockadeActive: boolean;
  startedYear: number;
  yearsActive: number;
}

export type JediTrialId =
  | 'trial_of_skill'
  | 'trial_of_flesh'
  | 'trial_of_spirit'
  | 'trial_of_insight';

export type JediOrderTitle =
  | 'Youngling'
  | 'Initiate'
  | 'Padawan'
  | 'Jedi Knight'
  | 'Jedi Master'
  | 'Jedi Grand Master';

export type SithRuleRole =
  | 'Uninitiated'
  | 'Sith Acolyte'
  | 'Rule of Two Apprentice'
  | 'Dark Lord of the Sith';

export type ForcePathActionId =
  | 'toggle_conceal_force'
  | 'walk_hidden_path'
  | 'confront_inquisitor'
  | 'attempt_jedi_trial'
  | 'pledge_rule_of_two'
  | 'challenge_sith_master'
  | 'recruit_secret_apprentice';

export interface ForcePathState {
  /** 0-100: Imperial Inquisitorius / Sith Hunter / Jedi Watchman detection meter during hostile eras */
  inquisitorScrutiny: number;
  /** True when the Force user is actively masking their signature (-18 scrutiny/yr, lowers open Force gains slightly) */
  concealedSignature: boolean;
  completedJediTrialIds: JediTrialId[];
  jediOrderTitle: JediOrderTitle | null;
  sithRuleRole: SithRuleRole | null;
  sithMasterName: string | null;
  secretApprenticeName: string | null;
  inquisitorsDefeated: number;
  hiddenPathSavedCount: number;
}

export type SenateLobbyActionId =
  | 'persuade_delegation'
  | 'bribe_bloc'
  | 'coerce_rivals'
  | 'toggle_stance'
  | 'call_roll_vote';

export interface SenateLawPolicyEffects {
  salaryPct?: number;
  militarySalaryPct?: number;
  taxCostPct?: number;
  travelFarePct?: number;
  annualHeatDelta?: number;
  underworldHeatDelta?: number;
  inquisitorScrutinyDelta?: number;
  forceTrainingRiskDelta?: number;
  moraleAnnualDelta?: number;
  annualStipendDelta?: number;
  campaignScandalRiskDelta?: number;
}

export type SenateLawApplicabilityScope =
  | 'all_citizens'
  | 'military_and_underworld'
  | 'force_sensitives'
  | 'political_and_civic'
  | 'travelers_and_merchants';

export interface EnactedSenateLaw {
  id: string;
  lawKey: string;
  title: string;
  chamberName: string;
  source: 'senate_floor' | 'draft_legislation';
  category: SenateBillRecord['category'];
  enactedYear: number;
  expiresYear: number;
  durationYears: number;
  scope: SenateLawApplicabilityScope;
  appliesToLabel: string;
  effectSummary: string;
  effects: SenateLawPolicyEffects;
}

export interface ActiveSenateLawImpactItem {
  law: EnactedSenateLaw;
  yearsRemaining: number;
  appliesToPlayer: boolean;
  applicabilityNote: string;
}

export interface ActiveSenatePolicySummary {
  activeLaws: ActiveSenateLawImpactItem[];
  applicableCount: number;
  salaryPct: number;
  taxCostPct: number;
  travelFarePct: number;
  annualHeatDelta: number;
  inquisitorScrutinyDelta: number;
  forceTrainingRiskDelta: number;
  moraleAnnualDelta: number;
  annualStipendDelta: number;
  campaignScandalRiskDelta: number;
  highlights: string[];
}

export interface SenateBillRecord {
  id: string;
  title: string;
  chamberName: string;
  category: 'military' | 'taxation' | 'force_oversight' | 'superproject' | 'executive';
  sponsorFactionId: string;
  summary: string;
  /** 0-100: Current projected Aye vote share in the chamber (passes at >= 51%) */
  supportPct: number;
  /** Whether the player is campaigning for Aye ('aye') or Nay ('nay') */
  playerStance: 'aye' | 'nay';
  lobbyActionsThisBill: number;
  introducedYear: number;
  ayeEffectSummary: string;
  nayEffectSummary: string;
  ayeLawSummary?: string;
  nayLawSummary?: string;
}

export interface SenateVoteHistoryEntry {
  billId: string;
  title: string;
  year: number;
  passed: boolean;
  finalSupportPct: number;
  playerStance: 'aye' | 'nay';
  playerWonVote: boolean;
}

export interface SenateChamberState {
  activeBill: SenateBillRecord | null;
  billsPassedCount: number;
  billsDefeatedCount: number;
  annualSenateStipendBonus: number;
  history: SenateVoteHistoryEntry[];
  activeLaws?: EnactedSenateLaw[];
}

// ============================================================================
// PERSONAL DROID WORKSHOP & EXOTIC STAR WARS CREATURES
// ============================================================================
export type CustomDroidModelId =
  | 'astromech_r_series'
  | 'protocol_3po'
  | 'assassin_hk_ig'
  | 'explorer_bd_unit'
  | 'med_21b_surgical';

export type DroidTaskId =
  | 'slice_terminal'
  | 'starship_overhaul'
  | 'tactical_sweep'
  | 'diplomatic_protocol';

export interface CustomDroidRecord {
  id: string;
  designation: string;
  modelId: CustomDroidModelId;
  modelName: string;
  chassisClass: string;
  rescueMarks?: number;
  markLevel: 1 | 2 | 3;
  personalityQuirk: string;
  memoryYearsIntact: number;
  inheritedFromGeneration: number;
  annualDividend: number;
  passiveBonusLabel: string;
  lastTaskYear?: number;
}

export type ExoticCreatureSpeciesId =
  | 'loth_cat'
  | 'tooka'
  | 'voorpak'
  | 'massiff_tracker'
  | 'blurrg_mount'
  | 'juvenile_rancor';

export interface TamedCreatureRecord {
  id: string;
  name: string;
  speciesId: ExoticCreatureSpeciesId;
  speciesName: string;
  homeworld: string;
  bondLevel: number;
  moraleBonus: number;
  combatBonus: number;
  charismaBonus: number;
  annualUpkeep: number;
  lastBondYear?: number;
}

// ============================================================================
// CANTINA BUSINESS & CRIMINAL SYNDICATE VENUE EMPIRE
// ============================================================================
export type VenueTypeId =
  | 'spaceport_cantina'
  | 'nar_shaddaa_casino'
  | 'corellian_drydock'
  | 'spice_bacta_refinery';

export type VenueOperatingPolicy = 'legitimate' | 'high_roller' | 'shadow_front';

export type VenueActionId = 'upgrade_security' | 'cycle_policy' | 'host_special_event' | 'transfer_to_company';

export interface OwnedVenueRecord {
  id: string;
  name: string;
  typeId: VenueTypeId;
  planet: string;
  /** Charted deed identity; display name remains presentation only. */
  planetId?: string;
  /** Corporate holdings deliver profits through Company HQ, never direct personal passive income. */
  companyOwned?: boolean;
  /** Current-year corporate event net receipts, accounted once at annual settlement. */
  lastEventNetProfit?: number;
  securityTier: 1 | 2 | 3;
  operatingPolicy: VenueOperatingPolicy;
  baseAnnualProfit: number;
  lastEventYear?: number;
}

// ============================================================================
// FORCE GHOST & HOLOCRON LEGACY SYSTEM (MULTI-GENERATION DYNASTY)
// ============================================================================
export type HolocronTradition = 'jedi' | 'sith' | 'unaligned';

export type HolocronActionId =
  | 'record_personal_holocron'
  | 'attune_force_ghost'
  | 'study_holocron'
  | 'commune_ancestor_ghost';

export interface HolocronArtifactRecord {
  id: string;
  title: string;
  creatorName: string;
  creatorGeneration: number;
  tradition: HolocronTradition;
  recordedPowerIds: string[];
  wisdomBonus: number;
  chaptersRecorded: number;
  createdYear: number;
}

export interface ForceGhostSpiritRecord {
  ancestorName: string;
  ancestorGeneration: number;
  tradition: HolocronTradition;
  forceLevelAtPassing: number;
  masteredPowerIds: string[];
  epitaph: string;
}

export interface HolocronLegacyState {
  personalHolocron?: HolocronArtifactRecord;
  inheritedHolocrons: HolocronArtifactRecord[];
  attunedForceGhost: boolean;
  ghostTradition?: HolocronTradition;
  ancestorGhost?: ForceGhostSpiritRecord;
  lastCommuneYear?: number;
}
