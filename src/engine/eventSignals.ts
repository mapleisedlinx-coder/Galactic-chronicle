import type {
  CharacterState,
  EventCategory,
  GameCatalog,
} from './types';
import { nextChronicleSeq } from './chronicleIds';
import { getEraById, getEventById, getFactionById, getPlanetById } from './catalogIndex';
import { getLoreForChronicleEntry, getLoreForEra, getLoreForEvent } from './loreQueries';

export type EventSignalKind = 'galactic' | 'character';

export type EventSignalSource =
  | 'era_transition'
  | 'galactic_milestone'
  | 'random_event'
  | 'career_milestone';

export type DatapadVisualMode =
  | 'normal'
  | 'galactic'
  | 'character'
  | 'character_force'
  | 'character_underworld'
  | 'character_career';

export interface EventStatDeltas {
  health: number;
  morale: number;
  intellect: number;
  combat: number;
  charisma: number;
  forceLevel: number;
  forceAlignment: number;
}

export interface EventImpactSignal {
  id: string;
  kind: EventSignalKind;
  source: EventSignalSource;
  category?: EventCategory | 'milestone' | 'transition' | 'career_milestone';
  title: string;
  summary: string;
  year: number;
  age: number;
  statDeltas: EventStatDeltas;
  creditsDelta: number;
  eraChangedTo?: string;
  factionChangedTo?: string;
  planetChangedTo?: string;
  matchedLoreId?: string;
}

export interface EventDeltaChip {
  key: string;
  label: string;
  delta: number;
  formatted: string;
  tone: 'positive' | 'negative' | 'neutral';
}

export interface ComputeEventSignalMeta {
  kind: EventSignalKind;
  source: EventSignalSource;
  category?: EventImpactSignal['category'];
  title: string;
  summary: string;
  matchedLoreId?: string;
}

export function computeStateEventDeltas(
  prev: CharacterState,
  next: CharacterState,
  meta: ComputeEventSignalMeta,
  catalog: GameCatalog
): EventImpactSignal {
  const statDeltas: EventStatDeltas = {
    health: next.stats.health - prev.stats.health,
    morale: next.stats.morale - prev.stats.morale,
    intellect: next.stats.intellect - prev.stats.intellect,
    combat: next.stats.combat - prev.stats.combat,
    charisma: next.stats.charisma - prev.stats.charisma,
    forceLevel: next.forceLevel - prev.forceLevel,
    forceAlignment: next.forceAlignment - prev.forceAlignment,
  };

  const creditsDelta = next.credits - prev.credits;
  const eraChangedTo =
    next.eraId !== prev.eraId
      ? getEraById(catalog, next.eraId)?.name ?? next.eraId
      : undefined;
  const factionChangedTo =
    next.factionId !== prev.factionId
      ? getFactionById(catalog, next.factionId)?.shortName ?? next.factionId
      : undefined;
  const planetChangedTo =
    next.currentPlanetId !== prev.currentPlanetId
      ? getPlanetById(catalog, next.currentPlanetId)?.name ?? next.currentPlanetId
      : undefined;

  return {
    id: `${meta.source}_${next.currentYear}_${next.chronicle.length}_${meta.title.slice(0, 16)}_${nextChronicleSeq()}`,
    kind: meta.kind,
    source: meta.source,
    category: meta.category,
    title: meta.title,
    summary: meta.summary,
    year: next.currentYear,
    age: next.age,
    statDeltas,
    creditsDelta,
    eraChangedTo,
    factionChangedTo,
    planetChangedTo,
    matchedLoreId: meta.matchedLoreId,
  };
}

/**
 * Inspects a before/after ageUpYear state transition to surface any newly triggered
 * Galactic Milestone (which does not open a modal) or incoming major event signal.
 */
export function detectAgeUpEventSignal(
  prev: CharacterState,
  next: CharacterState,
  catalog: GameCatalog
): EventImpactSignal | null {
  const prevIds = new Set(prev.chronicle.map((c) => c.id));
  const newlyAdded = next.chronicle.filter((c) => !prevIds.has(c.id));

  // 1. Check for a newly fired Galactic Milestone in the Chronicle (excluding personal Life Ribbon / birth awards)
  const isPersonalMilestone = (title: string): boolean =>
    /^(Life Ribbon Earned|Ribbon Earned|Born on|Dynasty Heirloom|Milestone Achieved)/i.test(
      title.trim()
    );
  const newGalacticMilestone = newlyAdded.find(
    (c) => c.type === 'milestone' && !isPersonalMilestone(c.title)
  );
  if (newGalacticMilestone) {
    const matchedLore =
      getLoreForChronicleEntry(newGalacticMilestone, next, catalog) ??
      getLoreForEra(next.eraId, catalog).find((e) => e.category === 'battles_legends') ??
      getLoreForEra(next.eraId, catalog)[0];

    return computeStateEventDeltas(
      prev,
      next,
      {
        kind: 'galactic',
        source: 'galactic_milestone',
        category: 'milestone',
        title: newGalacticMilestone.title,
        summary: newGalacticMilestone.body,
        matchedLoreId: matchedLore?.id,
      },
      catalog
    );
  }

  // 1b. If only a personal milestone (e.g. Life Ribbon earned) fired without a Galactic Milestone
  const newPersonalMilestone = newlyAdded.find(
    (c) => c.type === 'milestone' && isPersonalMilestone(c.title)
  );
  if (newPersonalMilestone && !next.pendingEventId) {
    const matchedLore = getLoreForChronicleEntry(newPersonalMilestone, next, catalog);
    return computeStateEventDeltas(
      prev,
      next,
      {
        kind: 'character',
        source: 'career_milestone',
        category: 'personal',
        title: newPersonalMilestone.title,
        summary: newPersonalMilestone.body,
        matchedLoreId: matchedLore?.id,
      },
      catalog
    );
  }

  // 2. If a pending random event was queued, surface a quiet preview signal only once resolved;
  // during pending modal display, getDatapadVisualMode handles shell accent transformation directly.
  if (next.pendingEventId) {
    const ev = getEventById(catalog, next.pendingEventId, next);
    if (ev && ev.category === 'galactic') {
      const matched = getLoreForEvent(ev, next, catalog);
      return computeStateEventDeltas(
        prev,
        next,
        {
          kind: 'galactic',
          source: 'random_event',
          category: 'galactic',
          title: ev.title,
          summary: ev.prompt,
          matchedLoreId: matched?.id,
        },
        catalog
      );
    }
  }

  return null;
}

export function getDatapadVisualMode(
  state: CharacterState | null,
  activeSignal: EventImpactSignal | null,
  catalog: GameCatalog
): DatapadVisualMode {
  if (!state) return 'normal';

  // Active modals take top visual priority on the Datapad shell
  if (state.pendingTransitionId) {
    return 'galactic';
  }
  if (state.pendingCareerMilestoneId) {
    return 'character_career';
  }
  if (state.pendingEventId) {
    const pendingEvent = getEventById(catalog, state.pendingEventId, state);
    if (pendingEvent) {
      return mapEventCategoryToMode(pendingEvent.category);
    }
    return 'character';
  }

  // Otherwise reflect the most recent active event impact signal
  if (activeSignal) {
    if (activeSignal.kind === 'galactic') {
      return 'galactic';
    }
    if (activeSignal.category === 'force') return 'character_force';
    if (activeSignal.category === 'underworld') return 'character_underworld';
    if (activeSignal.category === 'career' || activeSignal.category === 'career_milestone') {
      return 'character_career';
    }
    return 'character';
  }

  return 'normal';
}

export function mapEventCategoryToMode(category: EventCategory): DatapadVisualMode {
  switch (category) {
    case 'galactic':
      return 'galactic';
    case 'force':
      return 'character_force';
    case 'underworld':
      return 'character_underworld';
    case 'career':
      return 'character_career';
    default:
      return 'character';
  }
}

export function formatEventDeltaItems(signal: EventImpactSignal): EventDeltaChip[] {
  const items: EventDeltaChip[] = [];

  if (signal.creditsDelta !== 0) {
    const sign = signal.creditsDelta > 0 ? '+' : '';
    items.push({
      key: 'credits',
      label: 'Credits',
      delta: signal.creditsDelta,
      formatted: `${sign}${signal.creditsDelta.toLocaleString()} cr`,
      tone: signal.creditsDelta > 0 ? 'positive' : 'negative',
    });
  }

  const statLabels: Array<{ key: keyof EventStatDeltas; label: string }> = [
    { key: 'health', label: 'Health' },
    { key: 'morale', label: 'Morale' },
    { key: 'intellect', label: 'Intellect' },
    { key: 'combat', label: 'Combat' },
    { key: 'charisma', label: 'Charisma' },
    { key: 'forceLevel', label: 'Force' },
    { key: 'forceAlignment', label: 'Alignment' },
  ];

  for (const { key, label } of statLabels) {
    const val = signal.statDeltas[key];
    if (val !== 0) {
      const sign = val > 0 ? '+' : '';
      items.push({
        key,
        label,
        delta: val,
        formatted: `${sign}${val} ${label}`,
        tone:
          key === 'forceAlignment'
            ? 'neutral'
            : val > 0
              ? 'positive'
              : 'negative',
      });
    }
  }

  return items;
}
