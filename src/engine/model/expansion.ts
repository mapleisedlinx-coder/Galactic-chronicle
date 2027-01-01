// ============================================================================
// 4-PILLAR GALACTIC LIFE EXPANSION TYPES
// ============================================================================
export type CompanionAlignment = 'light' | 'pragmatic' | 'underworld';

export type CompanionBonusType =
  | 'convoy_safety'
  | 'combat_attack'
  | 'combat_defense'
  | 'bounty_power'
  | 'duel_focus'
  | 'espionage_edge';

export interface CompanionRosterMember {
  id: string;
  name: string;
  role: string;
  species: string;
  alignment: CompanionAlignment;
  loyalty: number; // 0-100
  bonusType: CompanionBonusType;
  bonusValue: number;
  bonusLabel: string;
  annualUpkeep: number;
  lastReaction: string;
  interactedThisYear: boolean;
}

export interface ActiveRumorLead {
  id: string;
  title: string;
  category: 'forge' | 'convoy' | 'bounty' | 'espionage';
  summary: string;
  discountPct: number;
  targetSector: string;
  consumed: boolean;
}

export type ForgedItemCategory =
  | 'lightsaber'
  | 'beskar_armor'
  | 'custom_blaster'
  | 'starship_hardpoint';

export interface ForgedGearItem {
  id: string;
  category: ForgedItemCategory;
  customName: string;
  kyberId?: string;
  kyberName?: string;
  bladeHex?: string;
  bladeGlowHex?: string;
  hiltFormId?: string;
  hiltFormName?: string;
  emitterId?: string;
  powerCellId?: string;
  accentHex: string;
  combatBonus: number;
  duelBonus: number;
  intimidationBonus: number;
  equipped: boolean;
  vaultedAsHeirloom: boolean;
  forgedEraId: string;
  forgedYear: number;
  forgedByName: string;
}

export interface ForceDuelCareerStats {
  duelsFought: number;
  duelsWon: number;
  duelsLost: number;
  masteredFormIds: string[];
  criticalClashes: number;
}

export interface BountyHuntCareerStats {
  huntsCompleted: number;
  capturedAliveCount: number;
  eliminatedCount: number;
  rivalHuntersDefeated: number;
  totalBountyCredits: number;
}

export interface ConvoyRunRecord {
  id: string;
  hyperlaneId: string;
  hyperlaneName: string;
  stopsVisited: string[];
  profitCredits: number;
  survivedAmbush: boolean;
  year: number;
}

export interface ProxyEspionageState {
  covertIntel: number; // 0-100
  plantedMoles: string[];
  coupsExecuted: number;
  bribedEnclaves: string[];
}

export interface DynastyAncestorSummary {
  generation: number;
  name: string;
  eraName: string;
  yearsLived: string;
  careerTitle: string;
  notableHeirloom: string | null;
  battlesWon: number;
  duelsWon: number;
  bountiesCompleted: number;
  worldsFlipped: number;
}

export interface DynastyVaultState {
  dynastyName: string;
  generationNumber: number;
  vaultedItemIds: string[];
  vaultedFlagshipId: string | null;
  ancestors: DynastyAncestorSummary[];
}

export interface TravelLogRecord {
  planetId: string;
  fromPlanetId?: string | null;
  year: number;
  age: number;
  eraId: string;
  mode: 'birth' | 'ship' | 'commercial' | 'convoy' | 'blockade' | 'stationed';
  controllerId: string;
  passage?: import('../mobilityTickets').PassageReceipt;
}

export interface GalacticExpansionState {
  crew: CompanionRosterMember[];
  strongholdSafeHouseActive: boolean;
  sabaccHandsWon: number;
  sabaccHandsPlayed: number;
  sabaccNetCredits: number;
  activeRumors: ActiveRumorLead[];
  forgedArsenal: ForgedGearItem[];
  duelStats: ForceDuelCareerStats;
  bountyStats: BountyHuntCareerStats;
  convoyHistory: ConvoyRunRecord[];
  proxyEspionage: ProxyEspionageState;
  dynastyVault: DynastyVaultState;
  visitedPlanetIds: string[];
  travelHistory?: TravelLogRecord[];
  factionsServed: string[];
  factionsBetrayed: string[];
}

export interface ForceDuelRoundEntry {
  round: number;
  actionName: string;
  enemyStanceLabel: string;
  damageDealt: number;
  damageTaken: number;
  countered: boolean;
  playerCritical: boolean;
  enemyCritical: boolean;
  summary: string;
}

export interface ForceDuelSession {
  id: string;
  opponentId: string;
  opponentName: string;
  opponentTitle: string;
  opponentAlignment: 'light' | 'dark';
  round: number;
  maxRounds: number;
  playerHp: number;
  playerMaxHp: number;
  enemyHp: number;
  enemyMaxHp: number;
  forcePool: number;
  maxForcePool: number;
  enemyStance: string;
  enemyStanceLabel: string;
  enemyStanceWarning: string;
  rewardCredits: number;
  outcome: 'ongoing' | 'victory' | 'defeat';
  log: ForceDuelRoundEntry[];
  weaponName: string;
  bladeHex: string;
  playerBonusAttack: number;
  totalDamageDealt: number;
  totalDamageTaken: number;
  countersLanded: number;
  criticalHitsLanded: number;
  alignmentShiftTotal: number;
  mitigationBonusPct?: number;
  critBonusPct?: number;
  forceCostDiscount?: number;
  trainingSummary?: string[];
}

export interface SabaccCard {
  id: string;
  value: number; // -10 to +10, or 0 (Sylop)
  suit: 'Circle' | 'Triangle' | 'Square' | 'Sylop';
}

export interface SabaccTableSession {
  phase: 'wager' | 'playing' | 'showdown';
  stakeId: string;
  wager: number;
  pot: number;
  opponentTitle: string;
  aiSkill: number;
  turn: number;
  maxTurns: number;
  playerHand: SabaccCard[];
  opponentHand: SabaccCard[];
  faceUpDiscard: SabaccCard;
  stood: boolean;
  cheated: boolean;
  caughtCheating: boolean;
  shiftTriggered: boolean;
  statusMessage: string;
  outcome: 'ongoing' | 'win' | 'lose' | 'push' | 'caught';
  payoutDelta: number;
}

export interface BountyHuntSession {
  id: string;
  contractId: string;
  targetName: string;
  species: string;
  charge: string;
  targetPlanetId: string;
  targetPlanetName: string;
  targetGridCoord: string;
  hyperlaneHint: string;
  sectorHint: string;
  localIntel: string;
  basePayout: number;
  difficulty: number;
  rivalHunterName: string;
  stage: 'track' | 'confront' | 'resolved';
  cluesUnlocked: number; // 1 to 3
  candidatePlanetIds: string[];
  rivalAmbushActive: boolean;
  rivalDefeated: boolean;
  outcome: 'ongoing' | 'captured_alive' | 'eliminated' | 'escaped';
  payoutEarned: number;
  summaryText: string;
}

export interface HyperlaneConvoySession {
  id: string;
  hyperlaneId: string;
  hyperlaneName: string;
  hyperlaneColor: string;
  routePlanetIds: string[];
  routePlanetNames: string[];
  currentStopIndex: number;
  cargoUnits: number;
  cargoInvestment: number;
  escortLevel: 'none' | 'gunship' | 'corvette';
  escortCost: number;
  hullIntegrity: number;
  accumulatedRevenue: number;
  activeEncounter: {
    kind: 'clear' | 'customs_checkpoint' | 'pirate_ambush' | 'booming_port';
    title: string;
    description: string;
  } | null;
  log: string[];
  completed: boolean;
  netProfit: number;
  survivedAmbush: boolean;
}
