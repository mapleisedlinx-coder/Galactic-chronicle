import type { CharacterState } from './character';
import type { ActiveInjuryState } from './progression';

export type MilitaryTheater = 'space' | 'ground';

export type MilitaryBranchClassification = 'navy' | 'army' | 'combined';

export type MilitaryCommandScale = 'frontline' | 'officer' | 'high_command';

export type MilitaryEnemyIntentId =
  | 'heavy_assault'
  | 'defensive_brace'
  | 'flank_surge'
  | 'vulnerable_opening';

export type MilitaryOrderRole = 'strike' | 'defend' | 'flank' | 'special';

export type MilitaryBattleOutcome = 'ongoing' | 'victory' | 'defeat' | 'retreat';

export interface MilitaryMedalRecord {
  id: string;
  name: string;
  theater: MilitaryTheater;
  description: string;
  awardedYear: number;
  battleTitle: string;
}

export interface MilitaryBattleStats {
  damageDealt: number;
  damageTaken: number;
  integrityRestored: number;
  countersLanded: number;
  countersAttempted: number;
  criticalHitsLanded: number;
  criticalHitsTaken: number;
  highestSingleHit: number;
  roundsFought: number;
}

export type MilitaryApproachTacticId = 'stealth_spoof' | 'spearhead_assault' | 'recon_lock';

export type MilitaryObjectiveDirectiveId = 'secure_primary' | 'salvage_intel' | 'protect_squad';

export interface MilitarySquadmateRecord {
  replacementNumber?: number;
  id: string;
  name: string;
  species: string;
  role: string;
  specialtyTrait: string;
  trust: number;
  tours: number;
  readyYear: number;
  lastPost: string;
  morale?: number;
  status: 'ready' | 'wounded' | 'kia' | 'captured' | 'deserted' | 'defected';
  kiaYear?: number;
  kiaLocation?: string;
}

export interface MilitaryKiaMemorial {
  honored?: boolean;
  squadmateId: string;
  name: string;
  species: string;
  role: string;
  toursCompleted: number;
  year: number;
  locationName: string;
  battleTitle: string;
}

export interface MilitaryShipBayBuffs {
  medbayTier: 1 | 2 | 3;
  armoryTier: 1 | 2 | 3;
  holoTableTier: 1 | 2 | 3;
  medbayHealBonus: number;
  armoryAttackBonus: number;
  holoDefenseBonus: number;
  holoStartingMomentum: number;
  summaryParts: string[];
}

export type CampaignHonorTheater = 'fleet' | 'space' | 'ground';

export interface CampaignVictoryRibbonRecord {
  id: string;
  title: string;
  sectorName: string;
  planetId?: string | null;
  theater: CampaignHonorTheater;
  battleTitle: string;
  enemyCommander?: string;
  yearEarned: number;
  ageEarned: number;
  nemesisDefeated?: boolean;
  decisive: boolean;
}

export interface MilitaryCombatState {
  wingRecord?: Partial<Record<'sol'|'orin'|'renn',{tours:number; readyYear:number; lastPost:string}>>;
  squadmates?: MilitarySquadmateRecord[];
  kiaMemorials?: MilitaryKiaMemorial[];
  receipts?: string[];
  battlesWon: number;
  battlesLost: number;
  battlesRetreated: number;
  spaceWins: number;
  groundWins: number;
  currentStreak: number;
  bestStreak: number;
  medals: MilitaryMedalRecord[];
  campaignRibbons?: CampaignVictoryRibbonRecord[];
  deploymentsUsedThisYear: number;
  lastSurpriseYear: number | null;
  totalDamageDealt: number;
  totalDamageTaken: number;
  totalCountersLanded: number;
  totalRoundsFought: number;
  criticalHitsLanded: number;
  highestSingleHit: number;
}

export interface MilitaryOrderOption {
  id: string;
  role: MilitaryOrderRole;
  primaryStat: 'combat' | 'intellect' | 'charisma';
  countersIntent: MilitaryEnemyIntentId;
  resourceCost: number;
  resourceGain: number;
  baseDamage: number;
  selfRestore: number;
  defensePct: number;
  momentumGain: number;
  title: string;
  subtitle: string;
}

export interface MilitaryDeploymentOption {
  front?: import('../frontlines').FrontOrder;
  beacon?: import('../beacon').BeaconTicket;
  id: string;
  theater: MilitaryTheater;
  difficulty: 'standard' | 'veteran' | 'elite';
  minScale: MilitaryCommandScale;
  title: string;
  briefing: string;
  locationName: string;
  targetPlanetId: string | null;
  enemyFactionName: string;
  enemyForceName: string;
  maxRounds: number;
  enemyIntegrity: number;
  enemyPower: number;
  rewardCredits: number;
  rewardMerit: number;
  rewardRep: number;
  warfrontShift: number;
  hegemonyShift: number;
  isSurpriseEngagement?: boolean;
}

export interface MilitaryRoundLogEntry {
  round: number;
  orderTitle: string;
  enemyIntentLabel: string;
  countered: boolean;
  playerCritical: boolean;
  enemyCritical: boolean;
  damageDealt: number;
  damageTaken: number;
  restored: number;
  summary: string;
}

export interface MilitaryBattleSession {
  wing?: 'sol' | 'orin' | 'renn';
  approachId?: MilitaryApproachTacticId;
  approachLabel?: string;
  objectiveId?: MilitaryObjectiveDirectiveId;
  shipBayBuffs?: MilitaryShipBayBuffs;
  id: string;
  theater: MilitaryTheater;
  scale: MilitaryCommandScale;
  deployment: MilitaryDeploymentOption;
  baseEnemyPower?: number;
  unitDesignation: string;
  round: number;
  maxRounds: number;
  playerIntegrity: number;
  playerMaxIntegrity: number;
  enemyIntegrity: number;
  enemyMaxIntegrity: number;
  tacticalResource: number;
  maxTacticalResource: number;
  momentum: number;
  enemyIntent: MilitaryEnemyIntentId;
  enemyIntentLabel: string;
  enemyIntentWarning: string;
  orders: MilitaryOrderOption[];
  log: MilitaryRoundLogEntry[];
  stats: MilitaryBattleStats;
  outcome: MilitaryBattleOutcome;
  statBonusesSummary: string;
  playerAttackBonus: number;
  playerDefenseBonus: number;
  rankTier?: number;
}

export interface MilitaryBattleCommitSummary {
  outcome: Exclude<MilitaryBattleOutcome, 'ongoing'>;
  creditsDelta: number;
  meritDelta: number;
  repDelta: number;
  warfrontNote: string | null;
  newMedal: MilitaryMedalRecord | null;
  earnedRibbon?: CampaignVictoryRibbonRecord | null;
  injurySustained: ActiveInjuryState | null;
  headline: string;
  battleStats: MilitaryBattleStats;
  repairCost?: number;
  streakBonusCredits?: number;
  forgedNpcSummary?: string | null;
}

export interface MilitaryBattleCommitResult {
  state: CharacterState;
  summary: MilitaryBattleCommitSummary;
}

export interface WartimeSurpriseEngagement {
  deployment: MilitaryDeploymentOption;
  scale: MilitaryCommandScale;
  branch: MilitaryBranchClassification;
  alertHeadline: string;
  alertBody: string;
  isFleetNemesisAmbush?: boolean;
  fleetTheaterId?: import('./fleetAndGuilds').FleetBattleTheaterId;
  nemesisName?: string;
  nemesisCallsign?: string;
  nemesisGrudgeTier?: 1 | 2 | 3 | 4;
  nemesisRefitLabels?: string[];
}
