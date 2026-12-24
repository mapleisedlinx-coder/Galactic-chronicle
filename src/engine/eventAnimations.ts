import type { CharacterState, EventCategory } from './types';

export type EventCinemaTheme =
  | 'transition_klaxon'
  | 'galactic_crisis'
  | 'force_vision'
  | 'career_crest'
  | 'underworld_breach'
  | 'hyperspace_jump'
  | 'personal_glow';

export type OutcomeBurstKind =
  | 'hyperspace'
  | 'victory'
  | 'force'
  | 'credits'
  | 'hazard'
  | 'underworld'
  | 'ribbon'
  | 'jackpot'
  | 'streak'
  | 'tycoon'
  | 'dynasty';

export interface OutcomeBurstConfig {
  id: number;
  kind: OutcomeBurstKind;
  title: string;
  detail?: string;
}

export interface EventCinemaClasses {
  theme: EventCinemaTheme;
  modalClass: string;
  headerEffectClass: string;
  accentLineClass: string;
}

export function getEventEntranceClasses(
  kind: 'event' | 'transition' | 'milestone' | 'duel' | 'heist' | 'combat' | 'hyperspace',
  category?: EventCategory
): EventCinemaClasses {
  if (kind === 'transition') {
    return {
      theme: 'transition_klaxon',
      modalClass: 'cinema-enter-transition',
      headerEffectClass: 'cinema-header-klaxon',
      accentLineClass: 'cinema-sweep-gold-red',
    };
  }
  if (kind === 'milestone') {
    return {
      theme: 'career_crest',
      modalClass: 'cinema-enter-milestone',
      headerEffectClass: 'cinema-header-sunburst',
      accentLineClass: 'cinema-sweep-gold',
    };
  }
  if (kind === 'duel' || (kind === 'event' && category === 'force')) {
    return {
      theme: 'force_vision',
      modalClass: 'cinema-enter-force',
      headerEffectClass: 'cinema-header-kyber',
      accentLineClass: 'cinema-sweep-kyber',
    };
  }
  if (kind === 'heist' || (kind === 'event' && category === 'underworld')) {
    return {
      theme: 'underworld_breach',
      modalClass: 'cinema-enter-underworld',
      headerEffectClass: 'cinema-header-breach',
      accentLineClass: 'cinema-sweep-crimson',
    };
  }
  if (kind === 'hyperspace') {
    return {
      theme: 'hyperspace_jump',
      modalClass: 'cinema-enter-hyperspace',
      headerEffectClass: 'cinema-header-hyperspace',
      accentLineClass: 'cinema-sweep-kyber',
    };
  }
  if (kind === 'combat' || (kind === 'event' && category === 'galactic')) {
    return {
      theme: 'galactic_crisis',
      modalClass: 'cinema-enter-galactic',
      headerEffectClass: 'cinema-header-klaxon',
      accentLineClass: 'cinema-sweep-crimson',
    };
  }
  if (kind === 'event' && category === 'career') {
    return {
      theme: 'career_crest',
      modalClass: 'cinema-enter-career',
      headerEffectClass: 'cinema-header-sunburst',
      accentLineClass: 'cinema-sweep-emerald',
    };
  }
  return {
    theme: 'personal_glow',
    modalClass: 'cinema-enter-personal',
    headerEffectClass: 'cinema-header-holo',
    accentLineClass: 'cinema-sweep-gold',
  };
}

export interface BurstDiffContext {
  source:
    | 'event'
    | 'transition'
    | 'milestone'
    | 'promotion'
    | 'military'
    | 'duel'
    | 'heist'
    | 'hyperspace'
    | 'directive'
    | 'operation'
    | 'activity';
  category?: EventCategory;
  passed?: boolean;
  labelOverride?: string;
}

export function resolveOutcomeBurstFromDiff(
  prev: CharacterState,
  next: CharacterState,
  context: BurstDiffContext,
  seqId: number
): OutcomeBurstConfig | null {
  const prevRibbons = prev.unlockedRibbonIds ?? [];
  const nextRibbons = next.unlockedRibbonIds ?? [];
  const newRibbonCount = nextRibbons.length - prevRibbons.length;
  const creditsDelta = next.credits - prev.credits;
  const forceDelta = next.forceLevel - prev.forceLevel;
  const healthDelta = next.stats.health - prev.stats.health;
  const heatDelta = next.galactic_heat - prev.galactic_heat;
  const died = prev.alive && !next.alive;
  const arrested = !prev.prison && Boolean(next.prison);
  const prevStreak = prev.momentum?.streak ?? 0;
  const nextStreak = next.momentum?.streak ?? 0;
  const crossedStreakTier =
    (prevStreak < 2 && nextStreak >= 2) ||
    (prevStreak < 4 && nextStreak >= 4) ||
    (prevStreak < 7 && nextStreak >= 7) ||
    (prevStreak < 10 && nextStreak >= 10);
  const jackpotGained =
    (next.momentum?.totalJackpots ?? 0) > (prev.momentum?.totalJackpots ?? 0) ||
    creditsDelta >= 8000;
  const prevEmp = prev.tycoonEmpire;
  const nextEmp = next.tycoonEmpire;
  const ipoLaunched = !prevEmp?.ipoPublic && Boolean(nextEmp?.ipoPublic);
  const subAcquired =
    (nextEmp?.acquiredSubsidiaryIds?.length ?? 0) > (prevEmp?.acquiredSubsidiaryIds?.length ?? 0);
  const dynastyExpanded =
    (nextEmp?.ancestralSeatTier ?? 0) > (prevEmp?.ancestralSeatTier ?? 0) ||
    (nextEmp?.enactedCharterIds?.length ?? 0) > (prevEmp?.enactedCharterIds?.length ?? 0) ||
    (nextEmp?.alliedHouseIds?.length ?? 0) > (prevEmp?.alliedHouseIds?.length ?? 0);

  const tokens: string[] = [];
  if (creditsDelta !== 0) {
    tokens.push(`${creditsDelta > 0 ? '+' : ''}${creditsDelta.toLocaleString()} cr`);
  }
  if (forceDelta !== 0) {
    tokens.push(`${forceDelta > 0 ? '+' : ''}${forceDelta} Force`);
  }
  if (healthDelta <= -10) {
    tokens.push(`${healthDelta} Health`);
  }
  if (heatDelta >= 10) {
    tokens.push(`+${heatDelta} Heat`);
  }

  if (died || arrested) {
    return {
      id: seqId,
      kind: 'hazard',
      title: died ? 'CRITICAL FATE' : 'IMPERIAL DETENTION',
      detail: arrested
        ? `${next.prison?.facilityName ?? 'Detention Block'} · ${next.prison?.yearsRemaining ?? 1} yr`
        : tokens[0] ?? 'Chronicle Concluded',
    };
  }

  if (context.source === 'transition') {
    return {
      id: seqId,
      kind: 'hyperspace',
      title: 'GALACTIC ERA SHIFT',
      detail: next.eraId !== prev.eraId ? 'Hyperspace Jump Complete' : tokens.slice(0, 2).join(' · ') || undefined,
    };
  }

  if (context.source === 'milestone' || newRibbonCount > 0) {
    return {
      id: seqId,
      kind: 'ribbon',
      title:
        context.source === 'milestone'
          ? 'CAREER MILESTONE CLAIMED'
          : newRibbonCount > 1
            ? `${newRibbonCount} RIBBONS UNLOCKED`
            : 'LIFE RIBBON UNLOCKED',
      detail: context.labelOverride ?? (tokens.slice(0, 2).join(' · ') || undefined),
    };
  }

  if (context.source === 'promotion') {
    return {
      id: seqId,
      kind: 'victory',
      title: 'RANK ELEVATED',
      detail: context.labelOverride ?? (tokens.slice(0, 2).join(' · ') || undefined),
    };
  }

  if (context.source === 'hyperspace') {
    return {
      id: seqId,
      kind: context.passed === false || healthDelta <= -10 ? 'hazard' : 'hyperspace',
      title: context.passed === false ? 'TRANSIT INTERDICTION' : 'HYPERSPACE VECTOR CLEAR',
      detail: tokens.slice(0, 2).join(' · ') || undefined,
    };
  }

  if (context.source === 'duel' || (context.category === 'force' && forceDelta !== 0)) {
    return {
      id: seqId,
      kind: healthDelta <= -15 && context.passed === false ? 'hazard' : 'force',
      title:
        context.source === 'duel'
          ? context.passed === false
            ? 'SABER CLASH STAGGER'
            : 'KYBER DUEL TRIUMPH'
          : 'FORCE RESONANCE',
      detail: tokens.slice(0, 2).join(' · ') || undefined,
    };
  }

  if (context.source === 'heist' || context.category === 'underworld') {
    return {
      id: seqId,
      kind: context.passed === false || healthDelta <= -12 ? 'hazard' : 'underworld',
      title:
        context.passed === false
          ? 'SYNDICATE COMPROMISED'
          : creditsDelta > 0
            ? 'SYNDICATE SCORE'
            : 'UNDERWORLD MOVE',
      detail: tokens.slice(0, 2).join(' · ') || undefined,
    };
  }

  if (context.source === 'military' || context.source === 'directive' || context.source === 'operation') {
    if (context.passed === false || healthDelta <= -12) {
      return {
        id: seqId,
        kind: 'hazard',
        title: context.source === 'military' ? 'SECTOR RETREAT' : 'OPERATION COMPROMISED',
        detail: tokens.slice(0, 2).join(' · ') || undefined,
      };
    }
    return {
      id: seqId,
      kind: 'victory',
      title:
        context.source === 'military'
          ? 'THEATER VICTORY'
          : context.source === 'directive'
            ? 'DIRECTIVE EXECUTED'
            : 'OPERATION COMPLETE',
      detail: context.labelOverride ?? (tokens.slice(0, 2).join(' · ') || undefined),
    };
  }

  if (healthDelta <= -12) {
    return {
      id: seqId,
      kind: 'hazard',
      title: 'CRITICAL HAZARD',
      detail: tokens.slice(0, 2).join(' · ') || `${healthDelta} Health`,
    };
  }

  if (ipoLaunched || subAcquired) {
    return {
      id: seqId,
      kind: 'tycoon',
      title: ipoLaunched ? 'GALACTIC IPO LAUNCHED!' : 'CONSORTIUM ACQUISITION',
      detail: context.labelOverride ?? (tokens.slice(0, 2).join(' · ') || 'Consortium Expanded'),
    };
  }

  if (dynastyExpanded) {
    return {
      id: seqId,
      kind: 'dynasty',
      title: 'DYNASTY ASCENDANCY',
      detail: context.labelOverride ?? (tokens.slice(0, 2).join(' · ') || 'House Standing Elevated'),
    };
  }

  if (jackpotGained && creditsDelta > 0) {
    return {
      id: seqId,
      kind: 'jackpot',
      title: 'GALACTIC JACKPOT!',
      detail: tokens.slice(0, 2).join(' · '),
    };
  }

  if (crossedStreakTier) {
    const mult = nextStreak >= 10 ? '2.25x' : nextStreak >= 7 ? '1.85x' : nextStreak >= 4 ? '1.50x' : '1.25x';
    return {
      id: seqId,
      kind: 'streak',
      title: `HOT STREAK x${nextStreak} · ${mult}`,
      detail: tokens.slice(0, 2).join(' · ') || 'Momentum Multiplier Active',
    };
  }

  if (creditsDelta >= 500) {
    return {
      id: seqId,
      kind: 'credits',
      title: 'CREDITS SECURED',
      detail: tokens.slice(0, 2).join(' · '),
    };
  }

  if (context.source === 'event') {
    return {
      id: seqId,
      kind:
        context.category === 'force'
          ? 'force'
          : context.category === 'galactic'
            ? 'hyperspace'
            : 'victory',
      title:
        context.category === 'galactic'
          ? 'GALACTIC RESPONSE LOGGED'
          : 'CHRONICLE CHOICE RESOLVED',
      detail: tokens.slice(0, 2).join(' · ') || undefined,
    };
  }

  return null;
}
