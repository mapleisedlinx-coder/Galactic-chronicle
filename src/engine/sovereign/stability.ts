import { clamp } from '../enginePrimitives';
import { ensureGalacticTimelineState } from '../governance/timeline';
import type { CareerAuthorityTrack, CharacterState, GameCatalog } from '../types';

export type SovereignStabilityBandId = 'secure' | 'steady' | 'strained' | 'crisis';

export interface SovereignStabilityBand {
  id: SovereignStabilityBandId;
  label: string;
  tone: 'sage' | 'ice' | 'amber' | 'red';
  summary: string;
}

export interface SovereignAgendaHistoryEntry {
  year: number;
  age: number;
  agendaId: string;
  agendaTitle: string;
  choiceId: string;
  choiceLabel: string;
  stabilityDelta: number;
  outcomeSummary: string;
  /** Exact public docket receipt context; older narrative rows remain history only. */
  owner?: string;
  route?: string;
  termId?: string;
  siteId?: string;
  polity?: string;
  eraId?: string;
  publicDebit?: number;
  deferred?: boolean;
}

export interface SovereignAgendaState {
  stabilityScore: number;
  resolvedYear: number | null;
  resolvedAgendaId: string | null;
  resolvedChoiceId: string | null;
  resolvedOutcomeSummary: string | null;
  stableYearsStreak: number;
  history: SovereignAgendaHistoryEntry[];
  fiscalPressure?:{year:number;owner:string;route:string;siteId:string;termId:string;serviceArrears:number;salaryArrears:number;delta:number};
}

export interface SovereignAgendaChoice {
  id: string;
  label: string;
  stance: string;
  detail: string;
  creditDelta: number;
  stabilityDelta: number;
  hegemonyDelta: number;
  repDelta: number;
  heatDelta: number;
  moraleDelta: number;
  affordable: boolean;
  lockReason?: string;
  actionCost: number;
  signature: string;
  previewParts: string[];
}

export interface YearlySovereignAgendaItem {
  id: string;
  title: string;
  kicker: string;
  briefing: string;
  isEmergency: boolean;
  track: CareerAuthorityTrack;
  choices: SovereignAgendaChoice[];
}

export interface YearlySovereignAgendaSnapshot {
  unlocked: boolean;
  actionable:boolean;
  unlockReason: string | null;
  effectiveTier: number;
  siteId?: string;
  termId?: string;
  publicBalance?: number;
  deadlineYear?:number;
  stabilityScore: number;
  stabilityBand: SovereignStabilityBand;
  stableYearsStreak: number;
  resolvedThisYear: boolean;
  resolvedChoiceId: string | null;
  resolvedOutcomeSummary: string | null;
  agenda: YearlySovereignAgendaItem | null;
  recentHistory: SovereignAgendaHistoryEntry[];
}

export const SOVEREIGN_AGENDA_MIN_TIER = 10;

export function getSovereignStabilityBand(score: number): SovereignStabilityBand {
  const s = clamp(Math.round(score), 0, 100);
  if (s >= 75) {
    return {
      id: 'secure',
      label: 'Secure',
      tone: 'sage',
      summary: 'Your institutions hold firm authority across loyal sectors.',
    };
  }
  if (s >= 55) {
    return {
      id: 'steady',
      label: 'Steady',
      tone: 'ice',
      summary: 'Governance is holding, though rival blocs watch for weakness.',
    };
  }
  if (s >= 35) {
    return {
      id: 'strained',
      label: 'Strained',
      tone: 'amber',
      summary: 'Sector unrest and cabinet friction demand decisive stewardship.',
    };
  }
  return {
    id: 'crisis',
    label: 'Crisis',
    tone: 'red',
    summary: 'Your rule is fracturing—emergency stabilization is critical.',
  };
}

export function computeBaselineStabilityScore(
  state: CharacterState,
  catalog: GameCatalog
): number {
  const gState = ensureGalacticTimelineState(state, catalog);
  const hegemony = gState.factionPowerBalance[state.factionId] ?? 50;
  const rep = state.factionRep[state.factionId] ?? 0;
  const heat = state.galactic_heat ?? 0;
  const policiesCount = state.commandState?.activePolicyIds?.length ?? 0;
  const raw =
    48 +
    Math.round((hegemony - 50) * 0.45) +
    Math.round(rep * 0.18) -
    Math.round(heat * 0.28) +
    Math.min(12, policiesCount * 3);
  return clamp(raw, 20, 92);
}

export function readSovereignAgendaState(
  raw: unknown
): SovereignAgendaState | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const obj = raw as Partial<SovereignAgendaState>;
  if (typeof obj.stabilityScore !== 'number' || !Number.isFinite(obj.stabilityScore)) {
    return undefined;
  }
  const history = Array.isArray(obj.history)
    ? obj.history
        .filter(
          (entry): entry is SovereignAgendaHistoryEntry =>
            Boolean(entry) &&
            typeof entry === 'object' &&
            typeof entry.year === 'number' &&
            typeof entry.agendaId === 'string' &&
            typeof entry.choiceId === 'string'
        )
        .slice(0, 12)
    : [];
  return {
    stabilityScore: clamp(Math.round(obj.stabilityScore), 0, 100),
    resolvedYear: typeof obj.resolvedYear === 'number' ? obj.resolvedYear : null,
    resolvedAgendaId: typeof obj.resolvedAgendaId === 'string' ? obj.resolvedAgendaId : null,
    resolvedChoiceId: typeof obj.resolvedChoiceId === 'string' ? obj.resolvedChoiceId : null,
    resolvedOutcomeSummary:
      typeof obj.resolvedOutcomeSummary === 'string' ? obj.resolvedOutcomeSummary : null,
    stableYearsStreak:
      typeof obj.stableYearsStreak === 'number' && obj.stableYearsStreak >= 0
        ? Math.floor(obj.stableYearsStreak)
        : 0,
    history,
    fiscalPressure:obj.fiscalPressure&&Number.isSafeInteger(obj.fiscalPressure.year)&&typeof obj.fiscalPressure.owner==='string'&&typeof obj.fiscalPressure.route==='string'&&typeof obj.fiscalPressure.siteId==='string'&&typeof obj.fiscalPressure.termId==='string'&&[obj.fiscalPressure.serviceArrears,obj.fiscalPressure.salaryArrears].every(x=>Number.isSafeInteger(x)&&x>=0)&&Number.isSafeInteger(obj.fiscalPressure.delta)&&obj.fiscalPressure.delta<=0&&obj.fiscalPressure.delta>=-12?obj.fiscalPressure:undefined,
  };
}

export function ensureSovereignAgendaState(
  state: CharacterState,
  catalog: GameCatalog
): SovereignAgendaState {
  const existing = readSovereignAgendaState(state.sovereignAgenda);
  if (existing) return existing;
  return {
    stabilityScore: computeBaselineStabilityScore(state, catalog),
    resolvedYear: null,
    resolvedAgendaId: null,
    resolvedChoiceId: null,
    resolvedOutcomeSummary: null,
    stableYearsStreak: 0,
    history: [],
  };
}
