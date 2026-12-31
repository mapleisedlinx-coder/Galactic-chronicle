import {isReplayLife} from './replay/model';
import { prependChronicle } from './chronicle/entries';
import type { RngFn } from './enginePrimitives';
import { clampInteger as clamp } from './limits';
import storyEngineJson from '../data/story_engine.json';
import { makeUniqueChronicleId } from './chronicleIds';
import { getOriginTraitById } from './origins';
import type {
  AcquiredScarRecord,
  BattleScarDef,
  CharacterState,
  DelayedRippleRecord,
  EventChoice,
  EventData,
  EventNarrativeMeta,
  GameCatalog,
  HallOfLegendsEntry,
  LivingMemoryKind,
  LivingMemoryRecord,
  StatModifiers,
  StoryEngineState,
} from './types';

// ============================================================================
// DATA-DRIVEN CHRONICLE ARCHIVE & HALL OF LEGENDS CATALOG
// ============================================================================

interface RawQbnChoice {
  id: string;
  label: string;
  tags: string[];
  effects?: Omit<NonNullable<EventChoice['effects']>, 'factionRep'> & { factionRep?: number | Record<string, number> };
  outcomeText: string;
  grantScarId?: string;
  spawnRipple?: {
    delayYears: number;
    title: string;
    narrative: string;
    creditsDelta?: number;
    repDelta?: number;
    moraleDelta?: number;
  };
}

interface RawQbnStorylet {
  id: string;
  sourceKind: EventNarrativeMeta['sourceKind'];
  category: EventData['category'];
  minAge?: number;
  maxAge?: number;
  requiresForce?: boolean;
  requiresMemoryKind?: LivingMemoryKind;
  requiresAnyScar?: boolean;
  requiresLegend?: boolean;
  title: string;
  prompt: string;
  choices: RawQbnChoice[];
}

interface RawStoryEngineCatalog {
  scarsAndMarks: BattleScarDef[];
  qbnStorylets: RawQbnStorylet[];
}

const CATALOG = storyEngineJson as unknown as RawStoryEngineCatalog;

export const BATTLE_SCARS_CATALOG: readonly BattleScarDef[] = CATALOG.scarsAndMarks ?? [];
export const QBN_STORYLETS: readonly RawQbnStorylet[] = CATALOG.qbnStorylets ?? [];

export const HALL_OF_LEGENDS_STORAGE_KEY = 'galactic_chronicle_hall_of_legends_v1';

const FALLBACK_NPC_NAMES = [
  'Kaelen Voss',
  'Mirella Sorn',
  'Daxen Taro',
  'Veyra Kall',
  'Torin Drall',
  'Sera Antilles',
  'Orson Kren',
  'Nala Qel-Droma',
  'Brenn Marek',
  'Lyra Fenn',
];

function formatYearShort(year: number): string {
  if (year < 0) return `${Math.abs(year)} BBY`;
  if (year === 0) return '0 BBY';
  return `${year} ABY`;
}

function fillSlots(template: string, slots: Record<string, string>): string {
  return template.replace(/\{([a-zA-Z0-9_]+)\}/g, (_match, key: string) => {
    return slots[key] ?? `{${key}}`;
  });
}

function pickRandom<T>(items: readonly T[], rng: RngFn): T | null {
  if (items.length === 0) return null;
  const idx = Math.floor(rng() * items.length);
  return items[Math.max(0, Math.min(items.length - 1, idx))] ?? items[0] ?? null;
}

// ============================================================================
// CROSS-RUN GALACTIC HALL OF LEGENDS (localStorage, safe in Node tests)
// ============================================================================

let memoryHallOfLegendsFallback: HallOfLegendsEntry[] = [];

function getStorageSafe(): Storage | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

export function loadHallOfLegends(): HallOfLegendsEntry[] {
  const storage = getStorageSafe();
  if (!storage) {
    return [...memoryHallOfLegendsFallback];
  }
  try {
    const raw = storage.getItem(HALL_OF_LEGENDS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed as HallOfLegendsEntry[];
  } catch {
    return [];
  }
}

export function saveHallOfLegends(entries: HallOfLegendsEntry[]): void {
  const trimmed = entries.slice(0, 30);
  const storage = getStorageSafe();
  if (!storage) {
    memoryHallOfLegendsFallback = [...trimmed];
    return;
  }
  try {
    storage.setItem(HALL_OF_LEGENDS_STORAGE_KEY, JSON.stringify(trimmed));
  } catch {
    memoryHallOfLegendsFallback = [...trimmed];
  }
}

export function clearHallOfLegendsForTests(): void {
  memoryHallOfLegendsFallback = [];
  const storage = getStorageSafe();
  if (storage) {
    try {
      storage.removeItem(HALL_OF_LEGENDS_STORAGE_KEY);
    } catch {
      // ignore
    }
  }
}

export function buildHallOfLegendsEntry(
  state: CharacterState,
  catalog: GameCatalog,
  legacyScore: number
): HallOfLegendsEntry {
  const era = catalog.eras.find((e) => e.id === state.eraId);
  const job = catalog.jobs.find((j) => j.id === state.currentJobId);
  const planet = catalog.planets.find((p) => p.id === state.currentPlanetId);
  const se = ensureStoryEngineState(state);
  const originName = getOriginTraitById(state.originId)?.name ?? 'Galactic Traveler';
  const topMemory = [...se.memories].sort((a, b) => b.emotionalWeight - a.emotionalWeight)[0];
  const alignmentTag =
    state.forceAlignment >= 25 ? 'light' : state.forceAlignment <= -25 ? 'dark' : 'neutral';

  const signatureLabel = state.forceSensitive
    ? alignmentTag === 'light'
      ? 'Light Paragon'
      : alignmentTag === 'dark'
        ? 'Dark Ascendant'
        : 'Balanced Force-User'
    : originName;

  const entry: HallOfLegendsEntry = {
    id: `legend_${state.id}`,
    ...(isReplayLife(state)?{replayOnly:true as const}:{}),
    name: state.name,
    speciesName: state.speciesName,
    eraId: state.eraId,
    eraLabel: era?.name ?? state.eraId,
    finalTitle:
      job?.title ??
      state.retirement?.formerJobTitle ??
      state.careerHistory[state.careerHistory.length - 1]?.title ??
      'Galactic Citizen',
    alignmentTag,
    signatureTrait: signatureLabel,
    notableDeed:
      topMemory?.title ??
      (se.scars.length > 0
        ? `Bore the mark "${se.scars[0]!.name}" on ${planet?.name ?? state.homeworld}`
        : `Walked the galaxy on ${planet?.name ?? state.homeworld}`),
    planetName: planet?.name ?? state.homeworld,
    archivedYear: state.currentYear,
    legacyScore,
    cameosEnabled: true,
    cameoCount: 0,
  };

  return entry;
}

function mergeLegend(entry:HallOfLegendsEntry): HallOfLegendsEntry[] {
  const existing=loadHallOfLegends();
  const prev = existing.find((e) => e.id === entry.id);
  const merged: HallOfLegendsEntry = prev
    ? { ...entry, cameosEnabled: prev.cameosEnabled, cameoCount: prev.cameoCount }
    : entry;
  const next = [merged, ...existing.filter((e) => e.id !== entry.id)].sort(
    (a, b) => b.legacyScore - a.legacyScore
  );
  return next;
}
export function recordCharacterToHallOfLegends(state:CharacterState,catalog:GameCatalog,legacyScore:number):HallOfLegendsEntry {
  const entry=buildHallOfLegendsEntry(state,catalog,legacyScore);
  if(entry.replayOnly)return entry;
  const next=mergeLegend(entry);
  saveHallOfLegends(next);
  return next.find(e=>e.id===entry.id)??entry;
}

/** The pending record is removed only when the Hall itself is durable.
 * A retry keeps the same character ID and existing cameo preferences. */
export function persistHallOfLegendsEntry(entry:HallOfLegendsEntry):boolean {
 if(entry.replayOnly)return true;
 const storage=getStorageSafe();
 if(!storage)return false;
 try {
   storage.setItem(HALL_OF_LEGENDS_STORAGE_KEY,JSON.stringify(mergeLegend(entry).slice(0,30)));
   return true;
 } catch {return false;}
}

export function toggleHallOfLegendsCameo(entryId: string): HallOfLegendsEntry[] {
  const next = loadHallOfLegends().map((e) =>
    e.id === entryId ? { ...e, cameosEnabled: !e.cameosEnabled } : e
  );
  saveHallOfLegends(next);
  return next;
}

export function removeHallOfLegendsEntry(entryId: string): HallOfLegendsEntry[] {
  const next = loadHallOfLegends().filter((e) => e.id !== entryId);
  saveHallOfLegends(next);
  return next;
}

function incrementLegendCameoCount(entryId: string): void {
  const next = loadHallOfLegends().map((e) =>
    e.id === entryId ? { ...e, cameoCount: e.cameoCount + 1 } : e
  );
  saveHallOfLegends(next);
}

// ============================================================================
// INITIALIZATION & MIGRATION
// ============================================================================

export function createInitialStoryEngineState(state: CharacterState): StoryEngineState {
  const rootMemory: LivingMemoryRecord = {
    id: `mem_origin_${state.currentYear}`,
    kind: 'origin',
    title: `Born on ${state.homeworld}`,
    summary: `Began life on ${state.homeworld} during ${formatYearShort(state.currentYear)} as a ${state.speciesName}.`,
    year: state.currentYear,
    age: state.age,
    planetId: state.currentPlanetId,
    planetName: state.homeworld,
    npcName: state.relationships[0]?.name ?? null,
    factionId: state.factionId,
    emotionalWeight: 7,
    callbackUsedCount: 0,
  };

  return {
    scars: [],
    memories: [rootMemory],
    pendingRipples: [],
    usedStoryletIds: [],
    lastStoryletYear: null,
    lastLegendCameoId: null,
  };
}

export function ensureStoryEngineState(state: CharacterState): StoryEngineState {
  if (state.storyEngine) {
    const raw = state.storyEngine as Partial<StoryEngineState>;
    const normalizedMemories: LivingMemoryRecord[] = Array.isArray(raw.memories)
      ? raw.memories.map((m) => ({
          ...m,
          kind: (m.kind as string) === 'secret' ? 'triumph' : m.kind,
        }))
      : [];
    return {
      scars: Array.isArray(raw.scars) ? raw.scars : [],
      memories: normalizedMemories,
      pendingRipples: Array.isArray(raw.pendingRipples)
        ? raw.pendingRipples.map((r) => ({
            id: r.id,
            originYear: r.originYear,
            originTitle: r.originTitle,
            triggerYear: r.triggerYear,
            title: r.title,
            narrative: r.narrative,
            creditsDelta: r.creditsDelta,
            repDelta: r.repDelta,
            moraleDelta: r.moraleDelta,
          }))
        : [],
      usedStoryletIds: Array.isArray(raw.usedStoryletIds) ? raw.usedStoryletIds : [],
      lastStoryletYear: raw.lastStoryletYear ?? null,
      lastLegendCameoId: raw.lastLegendCameoId ?? null,
    };
  }
  return createInitialStoryEngineState(state);
}

export function getStoryEngineStatBonuses(state: CharacterState): StatModifiers {
  const se = state.storyEngine;
  if (!se) return {};
  const out: Required<Pick<StatModifiers, 'health' | 'morale' | 'intellect' | 'combat' | 'charisma'>> = {
    health: 0,
    morale: 0,
    intellect: 0,
    combat: 0,
    charisma: 0,
  };
  for (const scar of se.scars ?? []) {
    out.health += scar.statBonuses.health ?? 0;
    out.morale += scar.statBonuses.morale ?? 0;
    out.intellect += scar.statBonuses.intellect ?? 0;
    out.combat += scar.statBonuses.combat ?? 0;
    out.charisma += scar.statBonuses.charisma ?? 0;
  }
  return out;
}

// ============================================================================
// BATTLE SCARS & REPUTATION MARKS
// ============================================================================

export function awardBattleScarOrMark(
  state: CharacterState,
  scarId: string,
  originNote: string,
  planetName?: string
): CharacterState {
  const se = ensureStoryEngineState(state);
  if (se.scars.some((s) => s.scarId === scarId)) return state;
  const def = BATTLE_SCARS_CATALOG.find((s) => s.id === scarId);
  if (!def) return state;

  const pName = planetName ?? state.homeworld;
  const record: AcquiredScarRecord = {
    id: `scar_${scarId}_${state.currentYear}`,
    scarId: def.id,
    name: def.name,
    kind: def.kind,
    acquiredYear: state.currentYear,
    acquiredAge: state.age,
    planetName: pName,
    originNote,
    statBonuses: { ...def.statBonuses },
  };
  const withScar: CharacterState = {
    ...state,
    storyEngine: {
      ...se,
      scars: [record, ...se.scars].slice(0, 8),
    },
  };
  return recordLivingMemory(withScar, {
    kind: 'scar',
    title: `Marked: ${def.name}`,
    summary: `${originNote} (${def.summary})`,
    planetId: state.currentPlanetId,
    planetName: pName,
    emotionalWeight: 8,
  });
}

// ============================================================================
// LIVING MEMORY GRAPH & MODULAR STORYLETS
// ============================================================================

export function inferChoiceTags(choice: EventChoice, event?: EventData): string[] {
  const explicit = event?.narrativeMeta?.choiceTagsByChoiceId?.[choice.id];
  if (explicit && explicit.length > 0) return explicit;

  const text = `${choice.label} ${choice.risk_hint ?? choice.riskHint ?? ''}`.toLowerCase();
  const tags = new Set<string>();
  const eff = choice.effects;

  if (/mercy|spare|protect|save|help|rescue|heal|shield|refugee|donate/.test(text)) {
    tags.add('mercy');
    tags.add('protect');
  }
  if (/honor|oath|report|duty|loyal|stand ground|truth/.test(text)) {
    tags.add('honor');
    tags.add('loyal');
  }
  if (/betray|sell out|extort|blackmail|bribe|steal|smuggle|skimm|exploit|kill|execute|crush/.test(text)) {
    tags.add('ruthless');
    tags.add('betray');
    tags.add('crime');
  }
  if (/deceive|lie|forge|covert|spy|infiltrat|sabotage|slic/.test(text)) {
    tags.add('deceive');
    tags.add('investigate');
  }
  if (/meditat|calm|patience|endure|quiet|study|research|archive|holocron/.test(text)) {
    tags.add('meditate');
    tags.add('study');
  }
  if (/charge|duel|attack|defy|rebel|risk|gamble|wager|bold/.test(text)) {
    tags.add('bold');
    tags.add('defy');
  }
  if (/retreat|flee|yield|comply|submit|ignore|walk away/.test(text)) {
    tags.add('yield');
    tags.add('caution');
  }
  if (/negotiat|persuad|charm|diplomat|rally|toast|alliance/.test(text)) {
    tags.add('diplomacy');
    tags.add('charm');
  }

  if (typeof eff?.forceAlignment === 'number') {
    if (eff.forceAlignment >= 6) tags.add('honor');
    if (eff.forceAlignment <= -6) tags.add('ruthless');
  }
  if (choice.stat_check?.stat === 'intellect') tags.add('study');
  if (choice.stat_check?.stat === 'combat') tags.add('bold');
  if (choice.stat_check?.stat === 'charisma') tags.add('diplomacy');

  return Array.from(tags);
}

function pickRelevantNpcName(state: CharacterState, rng: RngFn): string {
  const candidates: string[] = [];
  for (const r of state.relationships ?? []) {
    if (r.alive !== false && r.name) candidates.push(r.name);
  }
  for (const rv of state.rivals ?? []) {
    if (rv.status === 'active' && rv.name) candidates.push(rv.name);
  }
  if (candidates.length > 0) {
    return pickRandom(candidates, rng) ?? FALLBACK_NPC_NAMES[0]!;
  }
  return pickRandom(FALLBACK_NPC_NAMES, rng) ?? 'Kaelen Voss';
}

export function recordLivingMemory(
  state: CharacterState,
  input: {
    kind: LivingMemoryKind;
    title: string;
    summary: string;
    planetId?: string;
    planetName?: string;
    npcName?: string | null;
    factionId?: string | null;
    emotionalWeight?: number;
  }
): CharacterState {
  const se = ensureStoryEngineState(state);
  const existingDuplicate = se.memories.some(
    (m) => m.title === input.title && m.year === state.currentYear
  );
  if (existingDuplicate) return state;

  const mem: LivingMemoryRecord = {
    id: `mem_${input.kind}_${state.currentYear}_${se.memories.length + 1}`,
    kind: input.kind,
    title: input.title,
    summary: input.summary,
    year: state.currentYear,
    age: state.age,
    planetId: input.planetId ?? state.currentPlanetId,
    planetName: input.planetName ?? state.homeworld,
    npcName: input.npcName ?? null,
    factionId: input.factionId ?? state.factionId,
    emotionalWeight: clamp(input.emotionalWeight ?? 6, 1, 10),
    callbackUsedCount: 0,
  };

  const merged = [mem, ...se.memories].slice(0, 40);
  return {
    ...state,
    storyEngine: {
      ...se,
      memories: merged,
    },
  };
}

export function tryGenerateEmergentStorylet(
  state: CharacterState,
  catalog: GameCatalog,
  rng: RngFn = Math.random,
  forceTrigger = false
): { state: CharacterState; event: EventData | null } {
  const se = ensureStoryEngineState(state);

  if (
    !forceTrigger &&
    se.lastStoryletYear !== null &&
    state.currentYear - se.lastStoryletYear < 2
  ) {
    return { state, event: null };
  }

  if (!forceTrigger && rng() > 0.42) {
    return { state, event: null };
  }

  const legends = (isReplayLife(state)?[]:loadHallOfLegends()).filter(
    (l) => l.cameosEnabled && l.id !== `legend_${state.id}`
  );

  const eligible = QBN_STORYLETS.filter((tpl) => {
    if (se.usedStoryletIds.includes(tpl.id)) return false;
    if (tpl.minAge !== undefined && state.age < tpl.minAge) return false;
    if (tpl.maxAge !== undefined && state.age > tpl.maxAge) return false;
    if (tpl.requiresForce && !state.forceSensitive) return false;
    if (tpl.requiresAnyScar && se.scars.length === 0) return false;
    if (tpl.requiresLegend && legends.length === 0) return false;
    if (tpl.requiresMemoryKind) {
      const hasMem = se.memories.some(
        (m) => m.kind === tpl.requiresMemoryKind && m.year < state.currentYear
      );
      if (!hasMem) return false;
    }
    return true;
  });

  if (eligible.length === 0) return { state, event: null };

  const personalStorylets = eligible.filter(
    (e) =>
      e.sourceKind === 'memory_callback' ||
      e.sourceKind === 'legend_cameo' ||
      e.sourceKind === 'scar_callback'
  );
  const chosen =
    personalStorylets.length > 0 && rng() < 0.72
      ? pickRandom(personalStorylets, rng)
      : pickRandom(eligible, rng);

  if (!chosen) return { state, event: null };

  const planet = catalog.planets.find((p) => p.id === state.currentPlanetId);
  const faction = catalog.factions.find((f) => f.id === state.factionId);
  const matchedMemory = chosen.requiresMemoryKind
    ? [...se.memories]
        .filter((m) => m.kind === chosen.requiresMemoryKind && m.year < state.currentYear)
        .sort((a, b) => a.callbackUsedCount - b.callbackUsedCount || b.emotionalWeight - a.emotionalWeight)[0]
    : se.memories[0];
  const matchedScar = se.scars[0];
  const matchedLegend =
    legends.find((l) => l.id !== se.lastLegendCameoId) ?? legends[0];
  const npcName = matchedMemory?.npcName || pickRelevantNpcName(state, rng);

  const slots: Record<string, string> = {
    npcName,
    planetName: matchedMemory?.planetName || planet?.name || state.homeworld,
    originYear: matchedMemory ? formatYearShort(matchedMemory.year) : formatYearShort(state.currentYear - 2),
    currentYear: formatYearShort(state.currentYear),
    scarName: matchedScar?.name ?? 'battle scar',
    legendName: matchedLegend?.name ?? 'an ancient wanderer',
    legendTitle: matchedLegend?.finalTitle ?? 'Galactic Legend',
    legendEra: matchedLegend?.eraLabel ?? 'a bygone era',
    legendDeed: matchedLegend?.notableDeed ?? 'shaping the Rim',
    factionName: faction?.shortName ?? 'your faction',
  };

  const kickerByKind: Record<EventNarrativeMeta['sourceKind'], string> = {
    memory_callback: `Memory Callback · ${slots.originYear}`,
    scar_callback: `Scar & Reputation · ${slots.scarName}`,
    legend_cameo: `Hall of Legends Cameo · ${slots.legendName}`,
    delayed_ripple: `Delayed Consequence · ${slots.originYear}`,
    qbn_storylet: `Galactic Vignette · ${slots.planetName}`,
  };

  const choiceTagsByChoiceId: Record<string, string[]> = {};
  const choiceEffectsMeta: NonNullable<EventNarrativeMeta['choiceEffectsMeta']> = {};

  const choices: EventChoice[] = chosen.choices.map((c) => {
    const rawEffects=c.effects;
    const factionRep=rawEffects?.factionRep;
    const effects: EventChoice['effects']=rawEffects?{...rawEffects,factionRep:typeof factionRep==='number'?{[state.factionId]:factionRep}:factionRep}:undefined;
    choiceTagsByChoiceId[c.id] = c.tags;
    choiceEffectsMeta[c.id] = {
      grantScarId: c.grantScarId,
      spawnRipple: c.spawnRipple
        ? {
            ...c.spawnRipple,
            title: fillSlots(c.spawnRipple.title, slots),
            narrative: fillSlots(c.spawnRipple.narrative, slots),
          }
        : undefined,
    };
    return {
      id: c.id,
      label: fillSlots(c.label, slots),
      effects,
      outcomeText: fillSlots(c.outcomeText, slots),
    };
  });

  const event: EventData = {
    id: `story_${chosen.id}_${state.currentYear}`,
    title: fillSlots(chosen.title, slots),
    category: chosen.category,
    weight: 100,
    prompt: fillSlots(chosen.prompt, slots),
    choices,
    narrativeMeta: {
      sourceKind: chosen.sourceKind,
      kickerLabel: kickerByKind[chosen.sourceKind],
      originNote:
        chosen.sourceKind === 'memory_callback' && matchedMemory
          ? `Echoing "${matchedMemory.title}" (${formatYearShort(matchedMemory.year)})`
          : chosen.sourceKind === 'legend_cameo' && matchedLegend
            ? `Past Playthrough Legend · ${matchedLegend.speciesName} · ${matchedLegend.eraLabel}`
            : undefined,
      choiceTagsByChoiceId,
      choiceEffectsMeta,
    },
  };

  const nextMemories = matchedMemory
    ? se.memories.map((m) =>
        m.id === matchedMemory.id
          ? { ...m, callbackUsedCount: m.callbackUsedCount + 1 }
          : m
      )
    : se.memories;

  if (chosen.sourceKind === 'legend_cameo' && matchedLegend) {
    incrementLegendCameoCount(matchedLegend.id);
  }

  const nextState: CharacterState = {
    ...state,
    storyEngine: {
      ...se,
      memories: nextMemories,
      usedStoryletIds: [...se.usedStoryletIds, chosen.id].slice(-40),
      lastStoryletYear: state.currentYear,
      lastLegendCameoId:
        chosen.sourceKind === 'legend_cameo' && matchedLegend
          ? matchedLegend.id
          : se.lastLegendCameoId,
    },
  };

  return { state: nextState, event };
}

export function queueDelayedRipple(
  state: CharacterState,
  input: {
    originTitle: string;
    delayYears: number;
    title: string;
    narrative: string;
    creditsDelta?: number;
    repDelta?: number;
    moraleDelta?: number;
  }
): CharacterState {
  const se = ensureStoryEngineState(state);
  const ripple: DelayedRippleRecord = {
    id: `rip_${state.currentYear}_${se.pendingRipples.length + 1}`,
    originYear: state.currentYear,
    originTitle: input.originTitle,
    triggerYear: state.currentYear + Math.max(1, input.delayYears),
    title: input.title,
    narrative: input.narrative,
    creditsDelta: input.creditsDelta,
    repDelta: input.repDelta,
    moraleDelta: input.moraleDelta,
  };
  return {
    ...state,
    storyEngine: {
      ...se,
      pendingRipples: [...se.pendingRipples, ripple].slice(-12),
    },
  };
}

// ============================================================================
// ANNUAL CHRONICLE ARCHIVE TICK & POST-CHOICE CONSEQUENCE HOOK
// ============================================================================

export function tickStoryEngineYear(
  state: CharacterState,
  catalog: GameCatalog,
  rng: RngFn = Math.random
): { state: CharacterState; emergentEvent: EventData | null } {
  if (!state.alive) return { state, emergentEvent: null };

  let working: CharacterState = {
    ...state,
    storyEngine: ensureStoryEngineState(state),
  };
  const se = working.storyEngine!;

  // 1. Fire matured Delayed Ripples
  const maturedRipples = se.pendingRipples.filter((r) => r.triggerYear <= working.currentYear);
  const remainingRipples = se.pendingRipples.filter((r) => r.triggerYear > working.currentYear);
  if (maturedRipples.length > 0) {
    working = {
      ...working,
      storyEngine: { ...se, pendingRipples: remainingRipples },
    };
    for (const rip of maturedRipples) {
      const credits = working.credits + (rip.creditsDelta ?? 0);
      const rep = clamp(
        (working.factionRep[working.factionId] ?? 0) + (rip.repDelta ?? 0),
        -100,
        100
      );
      const ripEntry: ChronicleEntryLike = {
        id: makeUniqueChronicleId('chron_ripple', working.currentYear, working.chronicle),
        year: working.currentYear,
        age: working.age,
        type: (rip.creditsDelta ?? 0) < 0 || (rip.repDelta ?? 0) < 0 ? 'warning' : 'milestone',
        title: `Ripple from ${formatYearShort(rip.originYear)}: ${rip.title}`,
        body: `${rip.narrative} (Echo of "${rip.originTitle}")`,
      };
      working = {
        ...working,
        credits,
        peakCredits: Math.max(working.peakCredits, credits),
        factionRep: { ...working.factionRep, [working.factionId]: rep },
        stats: {
          ...working.stats,
          morale: clamp(working.stats.morale + (rip.moraleDelta ?? 0), 0, 100),
        },
        chronicle: prependChronicle(ripEntry, working.chronicle),
      };
    }
  }

  // 2. Optionally synthesize a Memory Callback, Scar Callback, or Legend Cameo vignette
  const generated = tryGenerateEmergentStorylet(working, catalog, rng, false);
  return { state: generated.state, emergentEvent: generated.event };
}

type ChronicleEntryLike = CharacterState['chronicle'][number];

export function applyStoryEnginePostChoice(
  state: CharacterState,
  event: EventData,
  choice: EventChoice,
  checkPassed: boolean,
  catalog: GameCatalog,
  rng: RngFn = Math.random
): CharacterState {
  let working: CharacterState = {
    ...state,
    storyEngine: ensureStoryEngineState(state),
  };

  // 1. Apply QBN narrativeMeta special hooks (scars, delayed ripples)
  const meta = event.narrativeMeta?.choiceEffectsMeta?.[choice.id];
  const planet = catalog.planets.find((p) => p.id === working.currentPlanetId);
  const planetName = planet?.name ?? working.homeworld;

  if (meta) {
    if (meta.grantScarId) {
      working = awardBattleScarOrMark(
        working,
        meta.grantScarId,
        `Earned during "${event.title}" on ${planetName}.`,
        planetName
      );
    }
    if (meta.spawnRipple) {
      working = queueDelayedRipple(working, {
        originTitle: event.title,
        delayYears: meta.spawnRipple.delayYears,
        title: meta.spawnRipple.title,
        narrative: meta.spawnRipple.narrative,
        creditsDelta: meta.spawnRipple.creditsDelta,
        repDelta: meta.spawnRipple.repDelta,
        moraleDelta: meta.spawnRipple.moraleDelta,
      });
    }
  }

  // 2. Record structured Living Memory for notable events so future years can remember & quote them
  const tags = inferChoiceTags(choice, event);
  const memKind: LivingMemoryKind = !checkPassed
    ? 'loss'
    : tags.includes('betray') || tags.includes('blackmail')
      ? 'betrayal'
      : tags.includes('mercy') || tags.includes('loyal') || tags.includes('protect')
        ? 'bond'
        : 'triumph';

  working = recordLivingMemory(working, {
    kind: memKind,
    title: event.title,
    summary: `Chose "${choice.label}" on ${planetName}.`,
    planetId: working.currentPlanetId,
    planetName,
    npcName: pickRelevantNpcName(working, rng),
    emotionalWeight: event.category === 'galactic' || Boolean(event.narrativeMeta) ? 8 : 6,
  });

  // 3. Severe failed combat check can leave a permanent Battle Scar
  if (!checkPassed && choice.stat_check?.stat === 'combat' && rng() < 0.35) {
    const physicalScars = BATTLE_SCARS_CATALOG.filter((s) => s.kind === 'physical_scar');
    const pickedScar = pickRandom(physicalScars, rng);
    if (pickedScar) {
      working = awardBattleScarOrMark(
        working,
        pickedScar.id,
        `Sustained during "${event.title}" on ${planetName}.`,
        planetName
      );
    }
  }

  return working;
}
