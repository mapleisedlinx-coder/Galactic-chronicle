// ============================================================================
// #2 PODRACING & SWOOP CIRCUIT CHAMPIONSHIP
// ============================================================================
export type RacerVehicleClass = 'podracer' | 'swoop';

export type RacerUpgradePart = 'engine' | 'cooling' | 'steering';

export interface OwnedRacerRecord {
  chassisId: string;
  name: string;
  vehicleClass: RacerVehicleClass;
  baseSpeed: number;
  engineLevel: number;
  coolingLevel: number;
  steeringLevel: number;
  inheritedFromGeneration?: number;
}

export interface RacingCareerState {
  ownedRacer: OwnedRacerRecord | null;
  racesEntered: number;
  wins: number;
  podiums: number;
  championshipTrophies: string[];
  lastRaceYear?: number;
  /** Paid Redline entry, valid only during lastRaceYear. */
  liveCircuit?: string;
  bestTimes?: Record<string, number>;
}

// ============================================================================
// #3 STARFIGHTER SQUADRON & CAPITAL FLAGSHIP COMMAND
// ============================================================================
export type FleetCategory = 'starfighter_squadron' | 'capital_flagship';

export type FleetShipClass =
  | 'starfighter_squadron'
  | 'corvette'
  | 'frigate'
  | 'cruiser'
  | 'carrier'
  | 'capital_flagship';

export type FleetOperationId =
  | 'sector_patrol'
  | 'convoy_escort'
  | 'corsair_interdiction'
  | 'deep_recon_sweep'
  | 'fleet_strike';

export type FleetLoadoutSlot = 'weapons' | 'defenses' | 'flightDeck';

export type FleetOfficerRole =
  | 'tactician'
  | 'wing_commander'
  | 'chief_engineer'
  | 'boarding_captain';

export type FleetPatrolDirectiveId =
  | 'standby_reserve'
  | 'trade_guard'
  | 'anti_piracy_sweep'
  | 'escort_charter'
  | 'blockade_duty';

export type FleetBattleTheaterId =
  | 'pirate_armada_clash'
  | 'planetary_blockade_assault'
  | 'orbital_shipyard_raid'
  | 'contested_sector_siege';

export type FleetBattleManeuverId =
  | 'hyper_ambush'
  | 'long_range_salvo'
  | 'fighter_screen'
  | 'formation_doctrine'
  | 'focus_flagship'
  | 'ion_boarding_run'
  | 'full_broadside'
  | 'prize_capture_push'
  | 'tactical_withdrawal';

export interface FleetEscortShip {
  id: string;
  hullId: string;
  name: string;
  hullName: string;
  shipClass: FleetShipClass;
  category: FleetCategory;
  power: number;
  integrity: number; // 0-100
  annualUpkeep: number;
  acquiredVia: 'purchased' | 'requisitioned' | 'captured';
  eraAcquired: string;
}

export interface FleetOfficerRecord {
  id: string;
  templateId: string;
  name: string;
  species: string;
  role: FleetOfficerRole;
  roleLabel: string;
  traitName: string;
  rank: 1 | 2 | 3 | 4; // 1=Ensign, 2=Lieutenant, 3=Commander, 4=Commodore
  xp: number;
  battlesFought: number;
  hireCost: number;
  annualSalary: number;
  combatPowerBonus: number;
  tacticalEdgeBonus: number;
  readinessRetentionPct: number;
  repairDiscountPct: number;
  captureChanceBonus: number;
  patrolIncomePct: number;
  upkeepDiscountPct: number;
}

export interface FleetLoadoutState {
  weapons: string | null;
  defenses: string | null;
  flightDeck: string | null;
  ownedIds: string[];
}

export interface FleetPatrolState {
  directiveId: FleetPatrolDirectiveId;
  sectorName: string;
  lastPatrolYear?: number;
}

export interface FleetBattleLogEntry {
  phase: 1 | 2 | 3;
  maneuverLabel: string;
  summary: string;
  edgeDelta: number;
  integrityDelta: number;
  enemyDelta: number;
}

export interface FleetPrizeOffer {
  hullId: string;
  hullName: string;
  shipClass: FleetShipClass;
  category: FleetCategory;
  power: number;
  annualUpkeep: number;
  salvageCredits: number;
  enemyCallsign: string;
}

export interface FleetActiveBattleState {
  id: string;
  theaterId: FleetBattleTheaterId;
  theaterTitle: string;
  sectorName: string;
  enemyCallsign: string;
  enemyCommander: string;
  enemyHullId: string;
  enemyHullName: string;
  phase: 1 | 2 | 3 | 4; // 4 = resolved awaiting prize/close
  fleetIntegrity: number; // 0-100
  enemyStrength: number; // 0-100
  tacticalEdge: number; // -50 to +50
  boardingProgress: number; // 0-100
  outcome?: 'victory' | 'retreat' | 'defeat';
  creditsEarned?: number;
  repEarned?: number;
  prizeOffer?: FleetPrizeOffer | null;
  prizeResolved?: boolean;
  nemesisTier?: 1 | 2 | 3 | 4;
  nemesisRefits?: import('./progression').NemesisRefitId[];
  log: FleetBattleLogEntry[];
}

export interface FleetBattleRecordStats {
  sortiesWon: number;
  majorBattlesWon: number;
  shipsCaptured: number;
}

export interface FleetCommandState {
  hullId: string;
  hullName: string;
  callsign: string;
  category: FleetCategory;
  wingmenCount: number;
  maxWingmen: number;
  upgradeLevel: 1 | 2 | 3;
  readiness: number;
  annualUpkeep: number;
  missionsCompleted: number;
  eraCommissioned: string;
  inheritedFromGeneration?: number;
  lastMissionYear?: number;
  // Expanded Path Fleet Command fields (optional for seamless legacy save migration)
  escortShips?: FleetEscortShip[];
  officers?: FleetOfficerRecord[];
  officerRecruitPool?: FleetOfficerRecord[];
  lastOfficerRefreshYear?: number;
  loadouts?: FleetLoadoutState;
  patrol?: FleetPatrolState;
  activeBattle?: FleetActiveBattleState | null;
  lastMajorBattleYear?: number;
  battleStats?: FleetBattleRecordStats;
  campaignRibbons?: import('./combat').CampaignVictoryRibbonRecord[];
}

// ============================================================================
// #4 BOUNTY HUNTERS' GUILD & CARBONITE QUARRY BOARD
// ============================================================================
export type BountyGuildRank =
  | 'Initiate'
  | 'Tracker'
  | 'Licensed Hunter'
  | 'Guild Master'
  | 'Mythosaur Legend';

export type BountyDeliveryMode = 'warm_carbonite' | 'cold_disintegration';

export interface BountyContractRecord {
  id: string;
  targetName: string;
  targetSpecies: string;
  targetRole: string;
  planetName: string;
  difficulty: number;
  warmPayout: number;
  coldPayout: number;
  trackingStage: number; // 0 = Unstarted/Trail, 1 = Sighted, 2 = Cornered (ready to resolve)
  issuerLabel: string;
}

export interface BountyGuildState {
  isMember: boolean;
  guildStanding: number;
  guildRank: BountyGuildRank;
  completedWarm: number;
  completedCold: number;
  activeContract: BountyContractRecord | null;
  availableBoard: BountyContractRecord[];
  lastBoardRefreshYear?: number;
}

// ============================================================================
// #5 SECRET IDENTITY, DOUBLE-AGENT ESPIONAGE & FULCRUM NETWORK
// ============================================================================
export type SecretHandlerId =
  | 'rebel_fulcrum'
  | 'cis_shadow_intel'
  | 'isb_sleeper_cell'
  | 'hutt_informant_ring'
  | 'jedi_shadow_watch';

export type EspionageOpId =
  | 'leak_classified_intel'
  | 'sabotage_supply_line'
  | 'siphon_black_budget'
  | 'reinforce_cover';

export interface EspionageIdentityState {
  active: boolean;
  codename: string;
  handlerId: SecretHandlerId;
  handlerName: string;
  coverIntegrity: number; // 0..100
  opsCompleted: number;
  creditsSiphoned: number;
  compromised: boolean;
  lastOpYear?: number;
}

// ============================================================================
// #6 GALACTIC HOLODRAMA CELEBRITY, SPORTS & HIGH-SOCIETY FAME
// ============================================================================
export type CelebrityVentureId =
  | 'holodrama_role'
  | 'huttball_match'
  | 'shockboxing_bout'
  | 'coruscant_gala';

export type CelebritySponsorshipId =
  | 'corellian_engineering'
  | 'sorosuub_luxury'
  | 'coruscant_opera_patron'
  | 'holonet_prime_brand';

export interface CelebrityFameState {
  fame: number; // 0..100
  holoNetFollowers: number;
  specialty: string;
  activeSponsorshipId: CelebritySponsorshipId | null;
  productionsCompleted: number;
  sportsVictories: number;
  galasHosted: number;
  lastVentureYear?: number;
}

// ============================================================================
// #7 UNKNOWN REGIONS CARTOGRAPHY & ANCIENT ARTIFACT ARCHAEOLOGY
// ============================================================================
export type UnknownSectorId =
  | 'csilla_fringe'
  | 'lehon_rakatan'
  | 'zeffo_tombs'
  | 'wild_space_spurs'
  | 'exegol_outer_veil';

export interface ExcavatedRelicRecord {
  id: string;
  relicDefId: string;
  name: string;
  originCulture: string;
  passiveBonusLabel: string;
  statKey: 'intellect' | 'combat' | 'charisma' | 'forceLevel';
  statBonus: number;
  museumValue: number;
  discoveredYear: number;
  discoveredGeneration: number;
}

export interface ArchaeologyState {
  chartedHyperlanes: number;
  expeditionsCompleted: number;
  ownedRelics: ExcavatedRelicRecord[];
  relicsDonated: number;
  lastExpeditionYear?: number;
}

// ============================================================================
// #8 SUBORDINATE DELEGATION (TIER 3+), HIGH-LEVEL POLICIES & CONFLICTS (TIER 6+)
// ============================================================================
export type SubordinateDelegationTask =
  | 'duty_merit'
  | 'logistics_revenue'
  | 'counter_intel'
  | 'security_patrol'
  | 'tactical_training';
