import type { JobData } from './catalog';
import type { CharacterState } from './character';

// ============================================================================
// UNDERWORLD SYNDICATE SMUGGLING ROUTE CONTROL & ALL-FACTION APEX LADDERS
// ============================================================================
export type UnderworldRouteControlTier =
  | 'outsider'
  | 'foothold'
  | 'contested'
  | 'dominant'
  | 'monopoly';

export type UnderworldRouteActionId =
  | 'bribe_customs'
  | 'deploy_enforcers'
  | 'run_ghost_convoy'
  | 'sabotage_rival_cartel';

export interface UnderworldRouteDef {
  id: string;
  name: string;
  sectorSpan: string;
  commodity: string;
  baseAnnualYield: number;
  baseCustomsRisk: number;
  preferredSyndicates: string[];
  defaultRivals: Record<string, number>;
  loreNote: string;
  eraYieldMultiplier?: Record<string, number>;
}

export interface UnderworldRouteState {
  routeId: string;
  playerInfluence: number; // 0..100
  rivalInfluences: Record<string, number>; // factionId -> 0..100
  customsHeat: number; // 0..100
  controlTier: UnderworldRouteControlTier;
  opsUsedThisYear: number;
  lastActionYear?: number;
}

export interface UnderworldSmugglingState {
  routes: Record<string, UnderworldRouteState>;
  totalDividendsEarned: number;
  routesControlledCount: number;
  monopolyCount: number;
  vigoCouncilStanding: number; // 0..100
  lastAuditYear?: number;
}

export interface UnderworldRouteActionOption {
  id: UnderworldRouteActionId;
  label: string;
  costCredits: number;
  summary: string;
  heatDeltaPreview: number;
  influenceDeltaPreview: string;
  disabledReason: string | null;
}

export interface UnderworldRouteSummary {
  def: UnderworldRouteDef;
  state: UnderworldRouteState;
  controlTierLabel: string;
  topRivalFactionId: string | null;
  topRivalName: string;
  topRivalInfluence: number;
  projectedAnnualDividend: number;
  maxOpsPerYear: number;
  actions: UnderworldRouteActionOption[];
}

export interface UnderworldVigoStep {
  job: JobData;
  tier: number;
  isVigoRole: boolean;
  isShadowVigoRole: boolean;
  status: 'completed' | 'current' | 'next_eligible' | 'next_locked' | 'available_entry' | 'upcoming';
  eligible: boolean;
  unmetReasons: string[];
}

export interface UnderworldSyndicateSummary {
  isUnderworldFaction: boolean;
  activeSyndicateId: string;
  activeSyndicateName: string;
  currentRoleIsVigo: boolean;
  currentRoleIsShadowVigo: boolean;
  vigoCouncilStanding: number;
  routesControlledCount: number;
  monopolyCount: number;
  totalProjectedAnnualDividend: number;
  totalDividendsEarned: number;
  averageCustomsHeat: number;
  promotionFastTrackActive: boolean;
  smugglingPromotionMeritBonus: number;
  tycoonSynergy?: {
    depotCount: number;
    routeDividendBonusPct: number;
    convoyOddsBonus: number;
    scarcityDividendBonusPct: number;
    scarceRegionCount: number;
    controlledLanes: number;
    monopolyLanes: number;
    supplyShieldPct: number;
  };
  vigoLadder: UnderworldVigoStep[];
  routes: UnderworldRouteSummary[];
}

export interface UnderworldRouteActionResult {
  state: CharacterState;
  success: boolean;
  outcome: 'success' | 'fail' | 'blocked';
  message: string;
  creditsDelta: number;
  influenceDelta: number;
  heatDelta: number;
}

export interface FactionApexLadderGroup {
  factionId: string;
  factionName: string;
  factionShortName: string;
  isPlayerFaction: boolean;
  trackLabel: string;
  steps: Array<{
    job: JobData;
    tier: number;
    roman: string;
    echelonLabel: string;
    isCurrent: boolean;
    isEligibleNext: boolean;
    requiredStatsSummary: string;
  }>;
}
