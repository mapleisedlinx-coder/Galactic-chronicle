import { type GroundTerrainKind } from '../combatMaps';

// ============================================================================
// XCOM 2-INSPIRED SQUAD & HIGH-COMMAND PLATOON TACTICAL COMBAT ENGINE
// (8x6 Grid, 2-AP, Cover, Flanking, Overwatch, Data-Driven Echelons & Maps)
// ============================================================================

export type CoverLevel = 'none' | 'half' | 'full';

export interface TacticalTile {
  x: number;
  y: number;
  obstacle: CoverLevel;
  coverHp: number;
  label: string;
  terrain: GroundTerrainKind;
  terrainLabel?: string;
}

export interface SquadUnit {
  id: string;
  name: string;
  role: 'commander' | 'heavy' | 'recon' | 'boss';
  side: 'allied' | 'enemy';
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  ap: number;
  maxAp: number;
  aim: number;
  damageMin: number;
  damageMax: number;
  grenades: number;
  medkits: number;
  overwatching: boolean;
  suppressed: boolean;
  alive: boolean;
  /** Number of visual troopers rendered in this unit's platoon cluster (1..5) */
  clusterSize: number;
  /** Realistic military headcount represented by this tactical element */
  troopCount: number;
  /** Optional tag for Bounty Hunt targets (Quarry / Rival Hunter) */
  isBountyQuarry?: boolean;
  isRivalHunter?: boolean;
  /** Persistent Veteran Squad link for XP & Promotions */
  veteranId?: string;
  rankLabel?: string;
  isSwornAllyHero?: boolean;
}

export interface VeteranDeploymentSpec {
  id: string;
  callsign: string;
  role: 'commander' | 'heavy' | 'recon';
  rankLabel: string;
  hpBonus: number;
  aimBonus: number;
  dmgBonus: number;
  extraGrenades: number;
  extraMedkits: number;
}

export interface ShotTelemetry {
  hitChance: number;
  critChance: number;
  targetCover: CoverLevel;
  flanked: boolean;
  distance: number;
  attackerVantage?: boolean;
  targetInMist?: boolean;
}

export interface TacticalActionEvent {
  kind: 'move' | 'fire' | 'overwatch_fire' | 'grenade' | 'medkit' | 'suppress' | 'overwatch_set' | 'air_strike' | 'hazard';
  actorId: string;
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  hit?: boolean;
  crit?: boolean;
  damage?: number;
  text: string;
}

export interface GroundForceSummary {
  alliedAlive: number;
  alliedTotal: number;
  alliedTroopsAlive: number;
  alliedTroopsTotal: number;
  enemyAlive: number;
  enemyTotal: number;
  enemyTroopsAlive: number;
  enemyTroopsTotal: number;
}

export interface XcomSquadState {
  width: number;
  height: number;
  rankTier: number;
  difficulty: 'standard' | 'veteran' | 'elite';
  echelonLabel: string;
  formationName: string;
  alliedInitialCount: number;
  bactaHealAmount: number;
  mapId: string;
  mapName: string;
  mapBiome: string;
  mapTacticalSummary: string;
  actionsTakenOnTurn1: boolean;
  tiles: TacticalTile[][];
  units: SquadUnit[];
  selectedUnitId: string | null;
  turnNumber: number;
  turnSide: 'allied' | 'enemy';
  finished: boolean;
  won: boolean;
  alliedCasualties: number;
  coverDestroyed: number;
  flanksLanded: number;
  overwatchHits: number;
  airStrikesRemaining: number;
  totalDamageDealt: number;
  totalDamageTaken: number;
  totalRestored: number;
  critsLanded: number;
  critsTaken: number;
  highestSingleHit: number;
  lastNote: string;
  recentEvents: TacticalActionEvent[];
}

export const GRID_W = 8;
export const GRID_H = 6;
