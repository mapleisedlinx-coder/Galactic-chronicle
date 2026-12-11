import storyEngineJson from '../data/story_engine.json';
import { AGE_GATES } from './ageAndRoleGates';
import { makeUniqueChronicleId } from './chronicleIds';
import type {
  AcquiredScarRecord,
  AutonomousNpcSchemeRecord,
  BattleScarDef,
  CharacterState,
  ChronicleEntry,
  CopingMechanismDef,
  CopingMechanismId,
  CountdownClockRecord,
  DelayedRippleRecord,
  EventChoice,
  EventChoiceStressPreview,
  EventData,
  EventNarrativeMeta,
  GameCatalog,
  HallOfLegendsEntry,
  LeverageHookRecord,
  LivingMemoryKind,
  LivingMemoryRecord,
  PersonalityTraitDef,
  PersonalityTraitId,
  SecretRecord,
  StatModifiers,
  StoryEngineState,
  StorytellerDirectorDef,
  StorytellerDirectorId,
  StorytellerPacingPhase,
} from './types';

// ============================================================================
// DATA-DRIVEN STORY ENGINE CATALOG
// ============================================================================

interface RawSecretTemplate {
  id: string;
  title: string;
  severity: 'minor' | 'moderate' | 'major';
  hookStrength: 'weak' | 'strong';
  summary: string;
}

interface RawClockTemplate {
  id: string;
  title: string;
  kind: 'threat' | 'opportunity';
  maxSegments: number;
  tickPerYear: number;
  minAge: number;
  requiresForce?: boolean;
  actionLabel: string;
  summary: string;
  completionSummary: string;
  defuseSummary: string;
}

interface RawNpcSchemeTemplate {
  id: string;
  agendaTitle: string;
  roleLabel: string;
  stance: 'hostile' | 'rival' | 'friendly';
  maxProgress: number;
  summary: string;
  completionEffect: string;
}

interface RawQbnChoice {
  id: string;
  label: string;
  tags: string[];
  effects?: EventChoice['effects'];
  outcomeText: string;
  stressDelta?: number;
  grantTraitId?: PersonalityTraitId;
  grantScarId?: string;
  grantHookTarget?: string;
  grantHookStrength?: 'weak' | 'strong';
  grantSecretSubject?: string;
  spawnClockTemplateId?: string;
  spawnRipple?: {
    delayYears: number;
    title: string;
    narrative: string;
    creditsDelta?: number;
    repDelta?: number;
    stressDelta?: number;
    spawnClockTemplateId?: string;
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
  requiresAnySecret?: boolean;
  requiresLegend?: boolean;
  requiresActiveScheme?: boolean;
  minStress?: number;
  title: string;
  prompt: string;
  choices: RawQbnChoice[];
}

interface RawStoryEngineCatalog {
  directors: StorytellerDirectorDef[];
  personalityTraits: PersonalityTraitDef[];
  copingMechanisms: CopingMechanismDef[];
  scarsAndMarks: BattleScarDef[];
  secretTemplates: RawSecretTemplate[];
  clockTemplates: RawClockTemplate[];
  npcSchemeTemplates: RawNpcSchemeTemplate[];
  qbnStorylets: RawQbnStorylet[];
}

const CATALOG = storyEngineJson as unknown as RawStoryEngineCatalog;

export const STORYTELLER_DIRECTORS: readonly StorytellerDirectorDef[] = CATALOG.directors;
export const PERSONALITY_TRAITS: readonly PersonalityTraitDef[] = CATALOG.personalityTraits;
export const COPING_MECHANISMS: readonly CopingMechanismDef[] = CATALOG.copingMechanisms;
export const BATTLE_SCARS_CATALOG: readonly BattleScarDef[] = CATALOG.scarsAndMarks;
export const SECRET_TEMPLATES: readonly RawSecretTemplate[] = CATALOG.secretTemplates;
export const CLOCK_TEMPLATES: readonly RawClockTemplate[] = CATALOG.clockTemplates;
export const NPC_SCHEME_TEMPLATES: readonly RawNpcSchemeTemplate[] = CATALOG.npcSchemeTemplates;
export const QBN_STORYLETS: readonly RawQbnStorylet[] = CATALOG.qbnStorylets;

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

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Math.round(value)));
}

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

function pickRandom<T>(items: readonly T[], rng: () => number): T | null {
  if (items.length === 0) return null;
  const idx = Math.floor(rng() * items.length);
  return items[Math.max(0, Math.min(items.length - 1, idx))] ?? items[0] ?? null;
}

export function getStorytellerDirector(
  id: StorytellerDirectorId | undefined
): StorytellerDirectorDef {
  return (
    STORYTELLER_DIRECTORS.find((d) => d.id === id) ?? STORYTELLER_DIRECTORS[0]!
  );
}

export function getPersonalityTrait(
  id: PersonalityTraitId
): PersonalityTraitDef | undefined {
  return PERSONALITY_TRAITS.find((t) => t.id === id);
}

export function getStressStatusInfo(stress: number): {
  level: 'composed' | 'tense' | 'strained' | 'critical';
  label: string;
  colorClass: string;
  barClass: string;
} {
  if (stress >= 75) {
    return {
      level: 'critical',
      label: 'On the Brink',
      colorClass: 'text-[#FCA5A5]',
      barClass: 'bg-[#E06C75]',
    };
  }
  if (stress >= 50) {
    return {
      level: 'strained',
      label: 'Strained',
      colorClass: 'text-[#F4D18C]',
      barClass: 'bg-[#E0A43E]',
    };
  }
  if (stress >= 25) {
    return {
      level: 'tense',
      label: 'Tense',
      colorClass: 'text-[#93C5FD]',
      barClass: 'bg-[#4EA8DE]',
    };
  }
  return {
    level: 'composed',
    label: 'Composed',
    colorClass: 'text-[#7BE3B0]',
    barClass: 'bg-[#4EBA87]',
  };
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

export function recordCharacterToHallOfLegends(
  state: CharacterState,
  catalog: GameCatalog,
  legacyScore: number
): HallOfLegendsEntry {
  const era = catalog.eras.find((e) => e.id === state.eraId);
  const job = catalog.jobs.find((j) => j.id === state.currentJobId);
  const planet = catalog.planets.find((p) => p.id === state.currentPlanetId);
  const se = ensureStoryEngineState(state);
  const sigTrait = getPersonalityTrait(se.traits[0] ?? 'honorable')?.name ?? 'Steadfast';
  const topMemory = [...se.memories].sort((a, b) => b.emotionalWeight - a.emotionalWeight)[0];
  const alignmentTag =
    state.forceAlignment >= 25 ? 'light' : state.forceAlignment <= -25 ? 'dark' : 'neutral';

  const entry: HallOfLegendsEntry = {
    id: `legend_${state.id}`,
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
    signatureTrait: sigTrait,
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

  const existing = loadHallOfLegends();
  const prev = existing.find((e) => e.id === entry.id);
  const merged: HallOfLegendsEntry = prev
    ? { ...entry, cameosEnabled: prev.cameosEnabled, cameoCount: prev.cameoCount }
    : entry;
  const next = [merged, ...existing.filter((e) => e.id !== entry.id)].sort(
    (a, b) => b.legacyScore - a.legacyScore
  );
  saveHallOfLegends(next);
  return merged;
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

function deriveInitialTraits(state: CharacterState): PersonalityTraitId[] {
  const origin = state.originId ?? 'rim_homesteader';
  const map: Record<string, PersonalityTraitId[]> = {
    core_aristocrat: ['ambitious', 'charismatic'],
    rim_homesteader: ['stoic', 'compassionate'],
    temple_foundling: ['honorable', 'scholarly'],
    syndicate_runner: ['reckless', 'paranoid'],
    mandalorian_orphan: ['defiant', 'honorable'],
    republic_academy_scholar: ['scholarly', 'honorable'],
  };
  const seeded: PersonalityTraitId[] = map[origin] ? [...map[origin]] : ['stoic', 'honorable'];
  if (state.forceSensitive && !seeded.includes('scholarly') && !seeded.includes('defiant')) {
    seeded.push('compassionate');
  }
  return seeded.slice(0, 3);
}

export function createInitialStoryEngineState(
  state: CharacterState,
  storytellerId: StorytellerDirectorId = 'archivist_classic'
): StoryEngineState {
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
    directorId: storytellerId,
    dramaticTension: storytellerId === 'outer_rim_chaos' ? 35 : 18,
    pacingPhase: 'calm',
    yearsSinceLastMajorBeat: 0,
    consecutiveCrises: 0,
    traits: deriveInitialTraits(state),
    stress: 8,
    stressBreaksCount: 0,
    lastCopingYear: null,
    scars: [],
    secrets: [],
    hooks: [],
    memories: [rootMemory],
    clocks: [],
    pendingRipples: [],
    npcSchemes: [],
    usedStoryletIds: [],
    lastStoryletYear: null,
    lastLegendCameoId: null,
  };
}

export function ensureStoryEngineState(state: CharacterState): StoryEngineState {
  if (state.storyEngine) {
    return {
      ...state.storyEngine,
      traits: Array.isArray(state.storyEngine.traits) && state.storyEngine.traits.length > 0
        ? state.storyEngine.traits
        : deriveInitialTraits(state),
      scars: state.storyEngine.scars ?? [],
      secrets: state.storyEngine.secrets ?? [],
      hooks: state.storyEngine.hooks ?? [],
      memories: state.storyEngine.memories ?? [],
      clocks: state.storyEngine.clocks ?? [],
      pendingRipples: state.storyEngine.pendingRipples ?? [],
      npcSchemes: state.storyEngine.npcSchemes ?? [],
      usedStoryletIds: state.storyEngine.usedStoryletIds ?? [],
    };
  }
  return createInitialStoryEngineState(state, 'archivist_classic');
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
  for (const traitId of se.traits) {
    const def = getPersonalityTrait(traitId);
    if (!def) continue;
    out.health += def.statBonuses.health ?? 0;
    out.morale += def.statBonuses.morale ?? 0;
    out.intellect += def.statBonuses.intellect ?? 0;
    out.combat += def.statBonuses.combat ?? 0;
    out.charisma += def.statBonuses.charisma ?? 0;
  }
  for (const scar of se.scars) {
    out.health += scar.statBonuses.health ?? 0;
    out.morale += scar.statBonuses.morale ?? 0;
    out.intellect += scar.statBonuses.intellect ?? 0;
    out.combat += scar.statBonuses.combat ?? 0;
    out.charisma += scar.statBonuses.charisma ?? 0;
  }
  return out;
}

// ============================================================================
// PILLAR 1: STORYTELLER DIRECTOR & BATTLE SCARS
// ============================================================================

export function setStorytellerDirector(
  state: CharacterState,
  directorId: StorytellerDirectorId
): { state: CharacterState; success: boolean; message: string } {
  const se = ensureStoryEngineState(state);
  const def = getStorytellerDirector(directorId);
  if (se.directorId === def.id) {
    return { state, success: false, message: `Storyteller is already set to ${def.name}.` };
  }
  const entry: ChronicleEntry = {
    id: makeUniqueChronicleId('chron_director', state.currentYear, state.chronicle),
    year: state.currentYear,
    age: state.age,
    type: 'life',
    title: `Storyteller Mode: ${def.name}`,
    body: `Switched narrative pacing director to ${def.name} (${def.shortLabel}) — ${def.tagline}`,
  };
  return {
    success: true,
    message: `Storyteller Director set to ${def.name} (${def.shortLabel}).`,
    state: {
      ...state,
      storyEngine: {
        ...se,
        directorId: def.id,
      },
      chronicle: [entry, ...state.chronicle].slice(0, 120),
    },
  };
}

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
// PILLAR 2: CK3 TRAITS, STRESS, COPING & SECRETS / HOOKS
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

export function evaluateChoiceStressPreview(
  state: CharacterState,
  event: EventData,
  choice: EventChoice
): EventChoiceStressPreview {
  const se = ensureStoryEngineState(state);
  const director = getStorytellerDirector(se.directorId);
  const tags = inferChoiceTags(choice, event);
  const baseMetaDelta = event.narrativeMeta?.choiceEffectsMeta?.[choice.id]?.stressDelta ?? 0;

  let totalDelta = baseMetaDelta;
  let primaryTrait: string | null = null;
  let alignment: 'honors' | 'clashes' | 'neutral' = 'neutral';

  for (const traitId of se.traits) {
    const def = getPersonalityTrait(traitId);
    if (!def) continue;
    const clashes = def.clashedTags.some((t) => tags.includes(t));
    const honors = def.honoredTags.some((t) => tags.includes(t));

    if (clashes) {
      const add = Math.round(14 * director.stressMultiplier);
      totalDelta += add;
      if (!primaryTrait) {
        primaryTrait = def.name;
        alignment = 'clashes';
      }
    } else if (honors) {
      totalDelta -= 8;
      if (!primaryTrait) {
        primaryTrait = def.name;
        alignment = 'honors';
      }
    }
  }

  // Stoic dampens positive Stress gain
  if (totalDelta > 0 && se.traits.includes('stoic')) {
    totalDelta = Math.max(2, Math.round(totalDelta * 0.7));
  }

  if (totalDelta === 0) {
    return {
      stressDelta: 0,
      traitName: null,
      alignment: 'neutral',
      label: '',
    };
  }
  const sign = totalDelta > 0 ? '+' : '';
  const traitSuffix =
    primaryTrait && alignment === 'clashes'
      ? ` · Clashes with ${primaryTrait}`
      : primaryTrait && alignment === 'honors'
        ? ` · Honors ${primaryTrait}`
        : '';
  return {
    stressDelta: totalDelta,
    traitName: primaryTrait,
    alignment,
    label: `${sign}${totalDelta} Stress${traitSuffix}`,
  };
}

export function grantPersonalityTrait(
  state: CharacterState,
  traitId: PersonalityTraitId
): CharacterState {
  const se = ensureStoryEngineState(state);
  if (se.traits.includes(traitId)) return state;
  const def = getPersonalityTrait(traitId);
  if (!def) return state;

  // Remove opposing trait if present; keep up to 4 traits
  const filtered = se.traits.filter((t) => t !== def.oppositeId);
  const nextTraits = [...filtered, traitId].slice(-4);
  return {
    ...state,
    storyEngine: {
      ...se,
      traits: nextTraits,
    },
  };
}

export function executeCopingMechanism(
  state: CharacterState,
  copingId: CopingMechanismId
): { state: CharacterState; success: boolean; message: string } {
  if (!state.alive) return { state, success: false, message: 'Character is deceased.' };
  if (state.prison) return { state, success: false, message: 'Cannot use coping routines while imprisoned.' };
  if (state.actionsRemaining <= 0) {
    return { state, success: false, message: 'No annual actions remaining. Advance a year first.' };
  }
  const def = COPING_MECHANISMS.find((c) => c.id === copingId);
  if (!def) return { state, success: false, message: 'Unknown coping option.' };
  const copingMinAge =
    copingId === 'cantina_spice_binge' || copingId === 'high_stakes_sabacc'
      ? AGE_GATES.SABACC_GAMBLING
      : copingId === 'dark_side_catharsis'
        ? AGE_GATES.GEAR_FORGE
        : copingId === 'obsessive_tinkering'
          ? AGE_GATES.TINKERING_HOBBY
          : 0;
  if (state.age < copingMinAge) {
    return {
      state,
      success: false,
      message: `${def.name} requires Age ${copingMinAge}+.`,
    };
  }
  if (def.requiresForce && !state.forceSensitive) {
    return { state, success: false, message: 'Requires Force sensitivity.' };
  }

  const se = ensureStoryEngineState(state);
  if (se.stress < def.minStress) {
    return {
      state,
      success: false,
      message: `Only needed when Stress reaches ${def.minStress}+ (currently ${se.stress}/100).`,
    };
  }
  if (state.credits < def.costCredits) {
    return {
      state,
      success: false,
      message: `Requires ${def.costCredits.toLocaleString()} cr.`,
    };
  }

  const nextStress = clamp(se.stress - def.stressRelief, 0, 100);
  const eff = def.effects;
  const entry: ChronicleEntry = {
    id: makeUniqueChronicleId('chron_cope', state.currentYear, state.chronicle),
    year: state.currentYear,
    age: state.age,
    type: 'life',
    title: `Stress Relief: ${def.name}`,
    body: `${def.summary} Stress fell from ${se.stress} → ${nextStress}.`,
  };

  let nextState: CharacterState = {
    ...state,
    credits: state.credits - def.costCredits,
    actionsRemaining: Math.max(0, state.actionsRemaining - 1),
    forceAlignment: clamp(state.forceAlignment + (eff.forceAlignment ?? 0), -100, 100),
    forceLevel: state.forceSensitive
      ? clamp(state.forceLevel + (eff.forceLevel ?? 0), 0, 100)
      : state.forceLevel,
    stats: {
      health: clamp(state.stats.health + (eff.health ?? 0), 0, 100),
      morale: clamp(state.stats.morale + (eff.morale ?? 0), 0, 100),
      intellect: clamp(state.stats.intellect + (eff.intellect ?? 0), 0, 100),
      combat: clamp(state.stats.combat + (eff.combat ?? 0), 0, 100),
      charisma: clamp(state.stats.charisma + (eff.charisma ?? 0), 0, 100),
    },
    storyEngine: {
      ...se,
      stress: nextStress,
      lastCopingYear: state.currentYear,
    },
    chronicle: [entry, ...state.chronicle].slice(0, 120),
  };

  if (def.grantTraitId) {
    nextState = grantPersonalityTrait(nextState, def.grantTraitId);
  }

  return {
    success: true,
    message: `${def.name}: Stress reduced to ${nextStress}/100 (-${def.stressRelief}).`,
    state: nextState,
  };
}

function pickRelevantNpcName(state: CharacterState, rng: () => number): string {
  const candidates: string[] = [];
  for (const r of state.relationships ?? []) {
    if (r.alive !== false && r.name) candidates.push(r.name);
  }
  for (const rv of state.rivals ?? []) {
    if (rv.status === 'active' && rv.name) candidates.push(rv.name);
  }
  for (const sch of state.storyEngine?.npcSchemes ?? []) {
    if (sch.status === 'active') candidates.push(sch.actorName);
  }
  if (candidates.length > 0) {
    return pickRandom(candidates, rng) ?? FALLBACK_NPC_NAMES[0]!;
  }
  return pickRandom(FALLBACK_NPC_NAMES, rng) ?? 'Kaelen Voss';
}

export function addSecretAndHook(
  state: CharacterState,
  subjectName: string,
  rng: () => number = Math.random,
  isPlayerSecret = false
): { state: CharacterState; secret: SecretRecord; hook: LeverageHookRecord | null } {
  const se = ensureStoryEngineState(state);
  const tpl = pickRandom(SECRET_TEMPLATES, rng) ?? SECRET_TEMPLATES[0]!;
  const secret: SecretRecord = {
    id: `sec_${tpl.id}_${state.currentYear}_${se.secrets.length + 1}`,
    templateId: tpl.id,
    title: tpl.title,
    subjectName,
    isPlayerSecret,
    severity: tpl.severity,
    summary: fillSlots(tpl.summary, { subjectName }),
    discoveredYear: state.currentYear,
    exposed: false,
    exposureRisk: isPlayerSecret ? 25 : 15,
  };

  const hook: LeverageHookRecord | null = isPlayerSecret
    ? null
    : {
        id: `hook_${state.currentYear}_${se.hooks.length + 1}`,
        targetName: subjectName,
        strength: tpl.hookStrength,
        reason: `Proof of ${tpl.title}`,
        acquiredYear: state.currentYear,
        used: false,
      };

  const nextState: CharacterState = {
    ...state,
    storyEngine: {
      ...se,
      secrets: [secret, ...se.secrets].slice(0, 12),
      hooks: hook ? [hook, ...se.hooks].slice(0, 12) : se.hooks,
    },
  };

  return { state: nextState, secret, hook };
}

export function investigateNpcSecret(
  state: CharacterState,
  catalog: GameCatalog,
  rng: () => number = Math.random
): { state: CharacterState; success: boolean; message: string } {
  if (!state.alive) return { state, success: false, message: 'Character is deceased.' };
  if (state.prison) return { state, success: false, message: 'Cannot investigate secrets while imprisoned.' };
  if (state.age < 14) {
    return { state, success: false, message: 'Requires Age 14+ to run intelligence inquiries.' };
  }
  if (state.actionsRemaining <= 0) {
    return { state, success: false, message: 'No annual actions remaining.' };
  }

  const subject = pickRelevantNpcName(state, rng);
  const added = addSecretAndHook(state, subject, rng, false);
  const se = ensureStoryEngineState(added.state);
  const isParanoid = se.traits.includes('paranoid');
  const nextStress = clamp(se.stress + (isParanoid ? -8 : 2), 0, 100);
  const planet = catalog.planets.find((p) => p.id === state.currentPlanetId);

  const entry: ChronicleEntry = {
    id: makeUniqueChronicleId('chron_secret', state.currentYear, state.chronicle),
    year: state.currentYear,
    age: state.age,
    type: 'faction',
    title: `Secret Uncovered: ${added.secret.title}`,
    body: `${added.secret.summary} You now hold a ${added.hook?.strength ?? 'weak'} Leverage Hook over ${subject}.`,
  };

  let nextState: CharacterState = {
    ...added.state,
    actionsRemaining: Math.max(0, state.actionsRemaining - 1),
    stats: {
      ...state.stats,
      intellect: clamp(state.stats.intellect + 2, 0, 100),
    },
    storyEngine: {
      ...se,
      stress: nextStress,
    },
    chronicle: [entry, ...state.chronicle].slice(0, 120),
  };

  nextState = recordLivingMemory(nextState, {
    kind: 'secret',
    title: `Uncovered ${subject}'s ${added.secret.title}`,
    summary: added.secret.summary,
    planetId: state.currentPlanetId,
    planetName: planet?.name ?? state.homeworld,
    npcName: subject,
    emotionalWeight: added.secret.severity === 'major' ? 8 : 6,
  });

  return {
    success: true,
    message: `Uncovered "${added.secret.title}" on ${subject} and gained a ${added.hook?.strength ?? 'weak'} Hook!`,
    state: nextState,
  };
}

export function executeSecretOrHookAction(
  state: CharacterState,
  secretOrHookId: string,
  actionKind: 'blackmail' | 'call_in_favor' | 'expose_holonet' | 'bury_secret',
  catalog: GameCatalog
): { state: CharacterState; success: boolean; message: string } {
  if (!state.alive) return { state, success: false, message: 'Character is deceased.' };
  if (state.prison) return { state, success: false, message: 'Unavailable while imprisoned.' };
  if (state.age < 14) {
    return { state, success: false, message: 'Requires Age 14+ to leverage intelligence secrets and hooks.' };
  }

  const se = ensureStoryEngineState(state);
  const secret = se.secrets.find((s) => s.id === secretOrHookId);
  const hook = se.hooks.find((h) => h.id === secretOrHookId);

  if (actionKind === 'bury_secret') {
    if (!secret || !secret.isPlayerSecret || secret.exposed) {
      return { state, success: false, message: 'No active personal secret selected to bury.' };
    }
    if (state.credits < 1200) {
      return { state, success: false, message: 'Requires 1,200 cr to scrub holo-logs and silence witnesses.' };
    }
    const nextSecrets = se.secrets.map((s) =>
      s.id === secret.id ? { ...s, exposureRisk: Math.max(0, s.exposureRisk - 35) } : s
    );
    return {
      success: true,
      message: `Scrubbed records for "${secret.title}" (-1,200 cr, exposure risk reduced).`,
      state: {
        ...state,
        credits: state.credits - 1200,
        storyEngine: {
          ...se,
          stress: clamp(se.stress - 8, 0, 100),
          secrets: nextSecrets,
        },
      },
    };
  }

  const targetName = hook?.targetName ?? secret?.subjectName;
  if (!targetName) {
    return { state, success: false, message: 'Selected secret or hook was not found.' };
  }
  if (hook?.used || secret?.exposed) {
    return { state, success: false, message: 'That leverage has already been spent.' };
  }

  const isStrong = hook?.strength === 'strong' || secret?.severity === 'major';
  const nextHooks = se.hooks.map((h) =>
    h.id === secretOrHookId || (secret && h.targetName === secret.subjectName && !h.used)
      ? { ...h, used: true }
      : h
  );
  const nextSecrets = se.secrets.map((s) =>
    s.id === secretOrHookId || (hook && s.subjectName === hook.targetName && !s.exposed)
      ? { ...s, exposed: actionKind === 'expose_holonet' ? true : s.exposed }
      : s
  );

  const planet = catalog.planets.find((p) => p.id === state.currentPlanetId);
  const isHonorable = se.traits.includes('honorable');
  const isRuthless = se.traits.includes('ruthless');

  if (actionKind === 'blackmail') {
    const payout = isStrong ? 5200 : 2800;
    const stressDelta = isHonorable ? 16 : isRuthless ? -10 : 4;
    const entry: ChronicleEntry = {
      id: makeUniqueChronicleId('chron_blackmail', state.currentYear, state.chronicle),
      year: state.currentYear,
      age: state.age,
      type: 'faction',
      title: `Blackmail Executed: ${targetName}`,
      body: `Leveraged secret proof against ${targetName} for +${payout.toLocaleString()} cr in silence payments.`,
    };
    let nextState: CharacterState = {
      ...state,
      credits: state.credits + payout,
      peakCredits: Math.max(state.peakCredits, state.credits + payout),
      forceAlignment: clamp(state.forceAlignment - 8, -100, 100),
      storyEngine: {
        ...se,
        stress: clamp(se.stress + stressDelta, 0, 100),
        hooks: nextHooks,
        secrets: nextSecrets,
      },
      chronicle: [entry, ...state.chronicle].slice(0, 120),
    };
    nextState = queueDelayedRipple(nextState, {
      originTitle: `Blackmailed ${targetName}`,
      delayYears: 3,
      title: `${targetName}'s Quiet Retaliation`,
      narrative: `${targetName} never forgot your extortion in ${formatYearShort(state.currentYear)} and quietly funded hostile brokers against you.`,
      stressDelta: 10,
      spawnClockTemplateId: 'clock_rival_smear',
    });
    return {
      success: true,
      message: `Blackmailed ${targetName} for +${payout.toLocaleString()} cr!`,
      state: nextState,
    };
  }

  if (actionKind === 'call_in_favor') {
    const repGain = isStrong ? 12 : 7;
    const meritGain = isStrong ? 12 : 6;
    // Also relieves 2 segments from the most urgent active Threat Clock!
    let relievedClockTitle: string | null = null;
    const nextClocks = se.clocks.map((clk) => {
      if (!relievedClockTitle && clk.status === 'active' && clk.kind === 'threat') {
        relievedClockTitle = clk.title;
        const nextSeg = Math.max(0, clk.segments - 2);
        return {
          ...clk,
          segments: nextSeg,
          status: nextSeg === 0 ? ('defused' as const) : ('active' as const),
          resolvedYear: nextSeg === 0 ? state.currentYear : null,
        };
      }
      return clk;
    });
    const entry: ChronicleEntry = {
      id: makeUniqueChronicleId('chron_favor', state.currentYear, state.chronicle),
      year: state.currentYear,
      age: state.age,
      type: 'faction',
      title: `Favor Called In: ${targetName}`,
      body: `${targetName} repaid their obligation (+${repGain} Faction Standing, +${meritGain} Promotion Merit${relievedClockTitle ? `, eased "${relievedClockTitle}"` : ''}).`,
    };
    return {
      success: true,
      message: `Called in your Hook on ${targetName} (+${repGain} Standing, +${meritGain} Merit${relievedClockTitle ? `, eased ${relievedClockTitle}` : ''}).`,
      state: {
        ...state,
        promotionMerit: clamp((state.promotionMerit ?? 0) + meritGain, 0, 100),
        factionRep: {
          ...state.factionRep,
          [state.factionId]: clamp((state.factionRep[state.factionId] ?? 0) + repGain, -100, 100),
        },
        storyEngine: {
          ...se,
          stress: clamp(se.stress - 8, 0, 100),
          hooks: nextHooks,
          secrets: nextSecrets,
          clocks: nextClocks,
        },
        chronicle: [entry, ...state.chronicle].slice(0, 120),
      },
    };
  }

  // expose_holonet
  let foiledSchemeTitle: string | null = null;
  const nextSchemes = se.npcSchemes.map((sch) => {
    if (
      sch.status === 'active' &&
      (sch.actorName.toLowerCase() === targetName.toLowerCase() || (!foiledSchemeTitle && sch.stance !== 'friendly'))
    ) {
      foiledSchemeTitle = sch.agendaTitle;
      return { ...sch, status: 'foiled' as const };
    }
    return sch;
  });
  const entry: ChronicleEntry = {
    id: makeUniqueChronicleId('chron_expose', state.currentYear, state.chronicle),
    year: state.currentYear,
    age: state.age,
    type: 'faction',
    title: `HoloNet Exposé: ${targetName}`,
    body: `Broadcast damning proof against ${targetName} across ${planet?.name ?? state.homeworld}'s HoloNet feeds${foiledSchemeTitle ? `, collapsing their scheme "${foiledSchemeTitle}"` : ''}.`,
  };
  let nextState: CharacterState = {
    ...state,
    stats: {
      ...state.stats,
      charisma: clamp(state.stats.charisma + 3, 0, 100),
      morale: clamp(state.stats.morale + 5, 0, 100),
    },
    factionRep: {
      ...state.factionRep,
      [state.factionId]: clamp((state.factionRep[state.factionId] ?? 0) + 6, -100, 100),
    },
    storyEngine: {
      ...se,
      stress: clamp(se.stress - 6, 0, 100),
      hooks: nextHooks,
      secrets: nextSecrets,
      npcSchemes: nextSchemes,
    },
    chronicle: [entry, ...state.chronicle].slice(0, 120),
  };
  nextState = recordLivingMemory(nextState, {
    kind: 'triumph',
    title: `Exposed ${targetName} on the HoloNet`,
    summary: `Shattered ${targetName}'s reputation with leaked proof on ${planet?.name ?? state.homeworld}.`,
    planetId: state.currentPlanetId,
    planetName: planet?.name ?? state.homeworld,
    npcName: targetName,
    emotionalWeight: 7,
  });

  return {
    success: true,
    message: `Exposed ${targetName} across the HoloNet${foiledSchemeTitle ? ` — foiled "${foiledSchemeTitle}"!` : '!'}`,
    state: nextState,
  };
}

// ============================================================================
// PILLAR 3: LIVING MEMORY GRAPH & MODULAR QBN STORYLETS
// ============================================================================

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

  // Keep up to 40 memories, favoring recent + highest weight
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
  rng: () => number = Math.random,
  forceTrigger = false
): { state: CharacterState; event: EventData | null } {
  const se = ensureStoryEngineState(state);
  const director = getStorytellerDirector(se.directorId);

  // Respect cooldown unless forced or Stress is critical
  const stressCritical = se.stress >= 72;
  if (
    !forceTrigger &&
    !stressCritical &&
    se.lastStoryletYear !== null &&
    state.currentYear - se.lastStoryletYear < (se.directorId === 'outer_rim_chaos' ? 1 : 2)
  ) {
    return { state, event: null };
  }

  // Storyteller pacing roll
  const effectiveChance =
    se.pacingPhase === 'climax'
      ? Math.min(0.85, director.storyletChance + 0.22)
      : se.pacingPhase === 'recovery'
        ? director.storyletChance * 0.6
        : director.storyletChance;

  if (!forceTrigger && !stressCritical && rng() > effectiveChance) {
    return { state, event: null };
  }

  const legends = loadHallOfLegends().filter(
    (l) => l.cameosEnabled && l.id !== `legend_${state.id}`
  );
  const activeSchemes = se.npcSchemes.filter((s) => s.status === 'active');
  const activeSecrets = se.secrets.filter((s) => !s.exposed);

  const eligible = QBN_STORYLETS.filter((tpl) => {
    if (se.usedStoryletIds.includes(tpl.id) && tpl.sourceKind !== 'stress_break') return false;
    if (tpl.minAge !== undefined && state.age < tpl.minAge) return false;
    if (tpl.maxAge !== undefined && state.age > tpl.maxAge) return false;
    if (tpl.requiresForce && !state.forceSensitive) return false;
    if (tpl.minStress !== undefined && se.stress < tpl.minStress) return false;
    if (tpl.requiresAnyScar && se.scars.length === 0) return false;
    if (tpl.requiresAnySecret && activeSecrets.length === 0) return false;
    if (tpl.requiresLegend && legends.length === 0) return false;
    if (tpl.requiresActiveScheme && activeSchemes.length === 0) return false;
    if (tpl.requiresMemoryKind) {
      const hasMem = se.memories.some(
        (m) => m.kind === tpl.requiresMemoryKind && m.year < state.currentYear
      );
      if (!hasMem) return false;
    }
    return true;
  });

  if (eligible.length === 0) return { state, event: null };

  // Prioritize Stress Break > Legend Cameo / Memory Callback > General QBN Storylet
  const stressStorylet = eligible.find((e) => e.sourceKind === 'stress_break');
  const personalStorylets = eligible.filter(
    (e) =>
      e.sourceKind === 'memory_callback' ||
      e.sourceKind === 'legend_cameo' ||
      e.sourceKind === 'scar_callback' ||
      e.sourceKind === 'secret_callback' ||
      e.sourceKind === 'npc_scheme'
  );
  const chosen =
    (stressCritical && stressStorylet) ||
    (personalStorylets.length > 0 && rng() < 0.72
      ? pickRandom(personalStorylets, rng)
      : pickRandom(eligible, rng));

  if (!chosen) return { state, event: null };

  // Resolve real world slots from CharacterState!
  const planet = catalog.planets.find((p) => p.id === state.currentPlanetId);
  const faction = catalog.factions.find((f) => f.id === state.factionId);
  const matchedMemory = chosen.requiresMemoryKind
    ? [...se.memories]
        .filter((m) => m.kind === chosen.requiresMemoryKind && m.year < state.currentYear)
        .sort((a, b) => a.callbackUsedCount - b.callbackUsedCount || b.emotionalWeight - a.emotionalWeight)[0]
    : se.memories[0];
  const matchedScar = se.scars[0];
  const matchedSecret = activeSecrets[0];
  const matchedLegend =
    legends.find((l) => l.id !== se.lastLegendCameoId) ?? legends[0];
  const matchedScheme = activeSchemes[0];
  const npcName =
    matchedMemory?.npcName ||
    matchedSecret?.subjectName ||
    matchedScheme?.actorName ||
    pickRelevantNpcName(state, rng);

  const slots: Record<string, string> = {
    npcName,
    planetName: matchedMemory?.planetName || planet?.name || state.homeworld,
    originYear: matchedMemory ? formatYearShort(matchedMemory.year) : formatYearShort(state.currentYear - 2),
    currentYear: formatYearShort(state.currentYear),
    scarName: matchedScar?.name ?? 'battle scar',
    secretTitle: matchedSecret?.title ?? 'encrypted dossier',
    legendName: matchedLegend?.name ?? 'an ancient wanderer',
    legendTitle: matchedLegend?.finalTitle ?? 'Galactic Legend',
    legendEra: matchedLegend?.eraLabel ?? 'a bygone era',
    legendDeed: matchedLegend?.notableDeed ?? 'shaping the Rim',
    schemeActor: matchedScheme?.actorName ?? npcName,
    schemeTitle: matchedScheme?.agendaTitle ?? 'shadow intrigue',
    factionName: faction?.shortName ?? 'your faction',
  };

  const kickerByKind: Record<EventNarrativeMeta['sourceKind'], string> = {
    memory_callback: `Memory Callback · ${slots.originYear}`,
    scar_callback: `Scar & Reputation · ${slots.scarName}`,
    stress_break: `Stress Breaking Point · ${se.stress}/100 Stress`,
    secret_callback: `Secrets & Leverage · ${slots.secretTitle}`,
    legend_cameo: `Hall of Legends Cameo · ${slots.legendName}`,
    npc_scheme: `Autonomous NPC Scheme · ${slots.schemeActor}`,
    delayed_ripple: `Delayed Consequence · ${slots.originYear}`,
    qbn_storylet: `Storyteller Beat · ${director.name}`,
  };

  const choiceTagsByChoiceId: Record<string, string[]> = {};
  const choiceEffectsMeta: NonNullable<EventNarrativeMeta['choiceEffectsMeta']> = {};

  const choices: EventChoice[] = chosen.choices.map((c) => {
    choiceTagsByChoiceId[c.id] = c.tags;
    choiceEffectsMeta[c.id] = {
      stressDelta: c.stressDelta,
      grantTraitId: c.grantTraitId,
      grantScarId: c.grantScarId,
      grantHookTarget: c.grantHookTarget ? fillSlots(c.grantHookTarget, slots) : undefined,
      grantHookStrength: c.grantHookStrength,
      grantSecretSubject: c.grantSecretSubject ? fillSlots(c.grantSecretSubject, slots) : undefined,
      spawnClockTemplateId: c.spawnClockTemplateId,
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
      effects: c.effects,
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
      usedStoryletIds:
        chosen.sourceKind === 'stress_break'
          ? se.usedStoryletIds
          : [...se.usedStoryletIds, chosen.id].slice(-40),
      lastStoryletYear: state.currentYear,
      lastLegendCameoId:
        chosen.sourceKind === 'legend_cameo' && matchedLegend
          ? matchedLegend.id
          : se.lastLegendCameoId,
      stressBreaksCount:
        chosen.sourceKind === 'stress_break'
          ? se.stressBreaksCount + 1
          : se.stressBreaksCount,
    },
  };

  return { state: nextState, event };
}

// ============================================================================
// PILLAR 4: CITIZEN SLEEPER COUNTDOWN CLOCKS & DELAYED RIPPLES
// ============================================================================

export function spawnCountdownClock(
  state: CharacterState,
  templateId: string,
  sourceNpcName?: string | null
): CharacterState {
  const se = ensureStoryEngineState(state);
  const activeCount = se.clocks.filter((c) => c.status === 'active').length;
  if (activeCount >= 4) return state;
  if (se.clocks.some((c) => c.templateId === templateId && c.status === 'active')) {
    return state;
  }
  const tpl = CLOCK_TEMPLATES.find((t) => t.id === templateId);
  if (!tpl) return state;
  if (state.age < tpl.minAge) return state;
  if (tpl.requiresForce && !state.forceSensitive) return state;

  const clock: CountdownClockRecord = {
    id: `clk_${tpl.id}_${state.currentYear}_${se.clocks.length + 1}`,
    templateId: tpl.id,
    title: tpl.title,
    kind: tpl.kind,
    segments: tpl.kind === 'threat' ? 1 : 1,
    maxSegments: tpl.maxSegments,
    tickPerYear: tpl.tickPerYear,
    actionLabel: tpl.actionLabel,
    summary: tpl.summary,
    completionSummary: tpl.completionSummary,
    defuseSummary: tpl.defuseSummary,
    sourceNpcName: sourceNpcName ?? null,
    startedYear: state.currentYear,
    status: 'active',
    resolvedYear: null,
  };

  return {
    ...state,
    storyEngine: {
      ...se,
      clocks: [clock, ...se.clocks].slice(0, 12),
    },
  };
}

function applyClockResolutionEffects(
  state: CharacterState,
  clock: CountdownClockRecord,
  outcome: 'completed' | 'defused'
): CharacterState {
  const se = ensureStoryEngineState(state);
  let creditsDelta = 0;
  let healthDelta = 0;
  let moraleDelta = 0;
  let intellectDelta = 0;
  let combatDelta = 0;
  let charismaDelta = 0;
  let forceDelta = 0;
  let repDelta = 0;
  let meritDelta = 0;
  let stressDelta = 0;

  if (clock.kind === 'threat' && outcome === 'completed') {
    if (clock.templateId === 'clock_bounty_tracker') {
      creditsDelta = -2800;
      healthDelta = -10;
      stressDelta = 16;
    } else if (clock.templateId === 'clock_faction_audit') {
      repDelta = -12;
      creditsDelta = -2200;
      stressDelta = 14;
    } else if (clock.templateId === 'clock_syndicate_reprisal') {
      creditsDelta = -3500;
      moraleDelta = -8;
      stressDelta = 18;
    } else if (clock.templateId === 'clock_rival_smear') {
      repDelta = -10;
      charismaDelta = -6;
      stressDelta = 14;
    } else {
      repDelta = -12;
      stressDelta = 22;
    }
  } else if (clock.kind === 'threat' && outcome === 'defused') {
    moraleDelta = 6;
    intellectDelta = 4;
    repDelta = 6;
    stressDelta = -10;
    if (clock.templateId === 'clock_syndicate_reprisal') {
      creditsDelta = 1500;
      combatDelta = 4;
    }
  } else if (clock.kind === 'opportunity' && outcome === 'completed') {
    if (clock.templateId === 'clock_kyber_pilgrimage') {
      forceDelta = 10;
      moraleDelta = 8;
      stressDelta = -18;
      creditsDelta = 3000;
    } else if (clock.templateId === 'clock_trade_windfall') {
      creditsDelta = 9500;
      repDelta = 8;
      moraleDelta = 6;
    } else if (clock.templateId === 'clock_ancient_holocron') {
      intellectDelta = 8;
      forceDelta = 6;
      charismaDelta = 4;
      creditsDelta = 4500;
    } else if (clock.templateId === 'clock_alliance_coalition') {
      repDelta = 16;
      meritDelta = 18;
      charismaDelta = 8;
      stressDelta = -12;
    } else {
      creditsDelta = 6500;
      intellectDelta = 6;
      combatDelta = 6;
      stressDelta = -10;
    }
  }

  const nextCredits = Math.max(0, state.credits + creditsDelta);
  const body = outcome === 'defused' ? clock.defuseSummary : clock.completionSummary;
  const entry: ChronicleEntry = {
    id: makeUniqueChronicleId('chron_clock', state.currentYear, state.chronicle),
    year: state.currentYear,
    age: state.age,
    type: clock.kind === 'threat' && outcome === 'completed' ? 'warning' : 'milestone',
    title:
      outcome === 'defused'
        ? `Threat Defused: ${clock.title}`
        : clock.kind === 'opportunity'
          ? `Opportunity Realized: ${clock.title}`
          : `Clock Struck Zero: ${clock.title}`,
    body,
  };

  let nextState: CharacterState = {
    ...state,
    credits: nextCredits,
    peakCredits: Math.max(state.peakCredits, nextCredits),
    promotionMerit: clamp((state.promotionMerit ?? 0) + meritDelta, 0, 100),
    forceLevel: state.forceSensitive
      ? clamp(state.forceLevel + forceDelta, 0, 100)
      : state.forceLevel,
    factionRep: {
      ...state.factionRep,
      [state.factionId]: clamp((state.factionRep[state.factionId] ?? 0) + repDelta, -100, 100),
    },
    stats: {
      health: clamp(state.stats.health + healthDelta, 0, 100),
      morale: clamp(state.stats.morale + moraleDelta, 0, 100),
      intellect: clamp(state.stats.intellect + intellectDelta, 0, 100),
      combat: clamp(state.stats.combat + combatDelta, 0, 100),
      charisma: clamp(state.stats.charisma + charismaDelta, 0, 100),
    },
    storyEngine: {
      ...se,
      stress: clamp(se.stress + stressDelta, 0, 100),
      clocks: se.clocks.map((c) =>
        c.id === clock.id
          ? {
              ...c,
              segments: outcome === 'defused' ? 0 : c.maxSegments,
              status: outcome,
              resolvedYear: state.currentYear,
            }
          : c
      ),
    },
    chronicle: [entry, ...state.chronicle].slice(0, 120),
  };

  nextState = recordLivingMemory(nextState, {
    kind: clock.kind === 'threat' && outcome === 'completed' ? 'loss' : 'triumph',
    title:
      outcome === 'defused'
        ? `Defused ${clock.title}`
        : clock.kind === 'opportunity'
          ? `Completed ${clock.title}`
          : `Ambushed by ${clock.title}`,
    summary: body,
    npcName: clock.sourceNpcName,
    emotionalWeight: 7,
  });

  return nextState;
}

export function actOnCountdownClock(
  state: CharacterState,
  clockId: string,
  useHookId?: string
): { state: CharacterState; success: boolean; message: string } {
  if (!state.alive) return { state, success: false, message: 'Character is deceased.' };
  if (state.prison) return { state, success: false, message: 'Cannot act on clocks while imprisoned.' };

  const se = ensureStoryEngineState(state);
  const clock = se.clocks.find((c) => c.id === clockId && c.status === 'active');
  if (!clock) return { state, success: false, message: 'Active countdown clock not found.' };

  const hook = useHookId
    ? se.hooks.find((h) => h.id === useHookId && !h.used)
    : undefined;

  if (!hook && state.actionsRemaining <= 0) {
    return { state, success: false, message: 'No annual actions remaining (or spend a Leverage Hook).' };
  }

  const stepPower = hook?.strength === 'strong' ? 3 : 2;
  const baseState: CharacterState = {
    ...state,
    actionsRemaining: hook ? state.actionsRemaining : Math.max(0, state.actionsRemaining - 1),
    storyEngine: {
      ...se,
      hooks: hook
        ? se.hooks.map((h) => (h.id === hook.id ? { ...h, used: true } : h))
        : se.hooks,
    },
  };

  if (clock.kind === 'threat') {
    const nextSeg = Math.max(0, clock.segments - stepPower);
    if (nextSeg === 0) {
      const resolved = applyClockResolutionEffects(baseState, clock, 'defused');
      return {
        success: true,
        message: `Threat defused: ${clock.title}!`,
        state: resolved,
      };
    }
    const updatedSe = ensureStoryEngineState(baseState);
    return {
      success: true,
      message: `${clock.actionLabel}: pushed "${clock.title}" back to ${nextSeg}/${clock.maxSegments}.`,
      state: {
        ...baseState,
        storyEngine: {
          ...updatedSe,
          clocks: updatedSe.clocks.map((c) =>
            c.id === clock.id ? { ...c, segments: nextSeg } : c
          ),
        },
      },
    };
  }

  // Opportunity clock
  const nextSeg = Math.min(clock.maxSegments, clock.segments + stepPower);
  if (nextSeg >= clock.maxSegments) {
    const resolved = applyClockResolutionEffects(baseState, clock, 'completed');
    return {
      success: true,
      message: `Opportunity completed: ${clock.title}!`,
      state: resolved,
    };
  }
  const updatedSe = ensureStoryEngineState(baseState);
  return {
    success: true,
    message: `${clock.actionLabel}: advanced "${clock.title}" to ${nextSeg}/${clock.maxSegments}.`,
    state: {
      ...baseState,
      storyEngine: {
        ...updatedSe,
        clocks: updatedSe.clocks.map((c) =>
          c.id === clock.id ? { ...c, segments: nextSeg } : c
        ),
      },
    },
  };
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
    stressDelta?: number;
    moraleDelta?: number;
    spawnClockTemplateId?: string;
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
    stressDelta: input.stressDelta,
    moraleDelta: input.moraleDelta,
    spawnClockTemplateId: input.spawnClockTemplateId,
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
// PILLAR 5: STARSECTOR AUTONOMOUS NPC SCHEMES
// ============================================================================

export function spawnAutonomousNpcScheme(
  state: CharacterState,
  catalog: GameCatalog,
  rng: () => number = Math.random
): CharacterState {
  const se = ensureStoryEngineState(state);
  const active = se.npcSchemes.filter((s) => s.status === 'active');
  if (active.length >= 3 || state.age < 14) return state;

  const available = NPC_SCHEME_TEMPLATES.filter(
    (t) => !active.some((a) => a.templateId === t.id)
  );
  const tpl = pickRandom(available, rng);
  if (!tpl) return state;

  const actorName = pickRelevantNpcName(state, rng);
  const planet = catalog.planets.find((p) => p.id === state.currentPlanetId);
  const planetName = planet?.name ?? state.homeworld;

  const scheme: AutonomousNpcSchemeRecord = {
    id: `sch_${tpl.id}_${state.currentYear}_${se.npcSchemes.length + 1}`,
    templateId: tpl.id,
    actorName,
    actorRole: tpl.roleLabel,
    factionId: state.factionId,
    planetName,
    agendaTitle: tpl.agendaTitle,
    stance: tpl.stance,
    progress: 1,
    maxProgress: tpl.maxProgress,
    summary: fillSlots(tpl.summary, { actorName, planetName }),
    completionEffect: fillSlots(tpl.completionEffect, { actorName, planetName }),
    startedYear: state.currentYear,
    status: 'active',
  };

  return {
    ...state,
    storyEngine: {
      ...se,
      npcSchemes: [scheme, ...se.npcSchemes].slice(0, 10),
    },
  };
}

export function interveneInNpcScheme(
  state: CharacterState,
  schemeId: string,
  action: 'sabotage' | 'fund' | 'expose',
  catalog: GameCatalog
): { state: CharacterState; success: boolean; message: string } {
  if (!state.alive) return { state, success: false, message: 'Character is deceased.' };
  if (state.prison) return { state, success: false, message: 'Cannot intervene in schemes while imprisoned.' };
  if (state.actionsRemaining <= 0) {
    return { state, success: false, message: 'No annual actions remaining.' };
  }

  const se = ensureStoryEngineState(state);
  const scheme = se.npcSchemes.find((s) => s.id === schemeId && s.status === 'active');
  if (!scheme) return { state, success: false, message: 'Active NPC scheme not found.' };

  if (action === 'fund' && state.credits < 1500) {
    return { state, success: false, message: 'Requires 1,500 cr to fund this agenda.' };
  }

  let nextProgress = scheme.progress;
  let nextStatus: AutonomousNpcSchemeRecord['status'] = 'active';
  let creditsDelta = 0;
  let repDelta = 0;
  let moraleDelta = 0;
  let stressDelta = 0;
  let msg = '';

  if (action === 'sabotage') {
    nextProgress = Math.max(0, scheme.progress - 2);
    if (nextProgress === 0) {
      nextStatus = 'foiled';
      creditsDelta = 1800;
      repDelta = 8;
      moraleDelta = 6;
      stressDelta = -8;
      msg = `Foiled ${scheme.actorName}'s scheme "${scheme.agendaTitle}" (+1,800 cr salvage, +8 Standing)!`;
    } else {
      repDelta = 3;
      msg = `Sabotaged ${scheme.actorName}'s "${scheme.agendaTitle}" (now ${nextProgress}/${scheme.maxProgress}).`;
    }
  } else if (action === 'fund') {
    creditsDelta = -1500;
    nextProgress = Math.min(scheme.maxProgress, scheme.progress + 2);
    repDelta = 6;
    if (nextProgress >= scheme.maxProgress) {
      nextStatus = 'completed';
      creditsDelta += 3600;
      moraleDelta = 6;
      stressDelta = -8;
      msg = `Your funding pushed ${scheme.actorName}'s "${scheme.agendaTitle}" to completion (+2,100 net cr, +6 Standing)!`;
    } else {
      msg = `Funded ${scheme.actorName}'s "${scheme.agendaTitle}" (-1,500 cr, now ${nextProgress}/${scheme.maxProgress}).`;
    }
  } else {
    // expose
    nextStatus = 'foiled';
    repDelta = 7;
    moraleDelta = 4;
    msg = `Exposed ${scheme.actorName}'s "${scheme.agendaTitle}" across ${scheme.planetName} (+7 Standing)!`;
  }

  const entry: ChronicleEntry = {
    id: makeUniqueChronicleId('chron_scheme', state.currentYear, state.chronicle),
    year: state.currentYear,
    age: state.age,
    type: 'faction',
    title: `Scheme Intervention: ${scheme.actorName}`,
    body: msg,
  };

  let nextState: CharacterState = {
    ...state,
    credits: Math.max(0, state.credits + creditsDelta),
    peakCredits: Math.max(state.peakCredits, state.credits + creditsDelta),
    actionsRemaining: Math.max(0, state.actionsRemaining - 1),
    factionRep: {
      ...state.factionRep,
      [state.factionId]: clamp((state.factionRep[state.factionId] ?? 0) + repDelta, -100, 100),
    },
    stats: {
      ...state.stats,
      morale: clamp(state.stats.morale + moraleDelta, 0, 100),
    },
    storyEngine: {
      ...se,
      stress: clamp(se.stress + stressDelta, 0, 100),
      npcSchemes: se.npcSchemes.map((s) =>
        s.id === scheme.id ? { ...s, progress: nextProgress, status: nextStatus } : s
      ),
    },
    chronicle: [entry, ...state.chronicle].slice(0, 120),
  };

  if (nextStatus === 'foiled') {
    const planet = catalog.planets.find((p) => p.id === state.currentPlanetId);
    nextState = recordLivingMemory(nextState, {
      kind: 'triumph',
      title: `Foiled ${scheme.actorName}'s Plot`,
      summary: `Dismantled "${scheme.agendaTitle}" on ${scheme.planetName}.`,
      planetId: state.currentPlanetId,
      planetName: planet?.name ?? scheme.planetName,
      npcName: scheme.actorName,
      emotionalWeight: 7,
    });
  }

  return { success: true, message: msg, state: nextState };
}

// ============================================================================
// ANNUAL STORY ENGINE TICK & POST-CHOICE CONSEQUENCE HOOK
// ============================================================================

export function tickStoryEngineYear(
  state: CharacterState,
  catalog: GameCatalog,
  rng: () => number = Math.random
): { state: CharacterState; emergentEvent: EventData | null } {
  if (!state.alive) return { state, emergentEvent: null };

  let working: CharacterState = {
    ...state,
    storyEngine: ensureStoryEngineState(state),
  };
  let se = working.storyEngine!;
  const director = getStorytellerDirector(se.directorId);

  // 1. Advance RimWorld-style Storyteller Tension & Pacing Phase
  let nextTension = se.dramaticTension;
  let nextPhase: StorytellerPacingPhase = se.pacingPhase;
  let nextYearsSince = se.yearsSinceLastMajorBeat + 1;
  let nextCrises = se.consecutiveCrises;

  if (nextPhase === 'recovery') {
    nextTension = clamp(nextTension - 14, 10, 100);
    if (nextYearsSince >= Math.max(1, director.recoveryYearsAfterClimax)) {
      nextPhase = 'calm';
      nextCrises = 0;
    }
  } else if (nextPhase === 'climax') {
    nextPhase = director.recoveryYearsAfterClimax > 0 ? 'recovery' : 'rising';
    nextTension = clamp(nextTension - 22, 15, 100);
    nextYearsSince = 0;
  } else {
    const riseStep = Math.round((10 + director.crisisBias * 14) * (0.7 + rng() * 0.6));
    nextTension = clamp(nextTension + riseStep, 0, 100);
    if (nextTension >= 72) {
      nextPhase = 'climax';
      nextCrises += 1;
    } else if (nextTension >= 38) {
      nextPhase = 'rising';
    } else {
      nextPhase = 'calm';
    }
  }

  // Natural slight Stress decay during calm/recovery years
  const passiveStressShift =
    nextPhase === 'recovery' || nextPhase === 'calm'
      ? -6
      : nextPhase === 'climax'
        ? Math.round(5 * director.stressMultiplier)
        : 0;

  working = {
    ...working,
    storyEngine: {
      ...se,
      dramaticTension: nextTension,
      pacingPhase: nextPhase,
      yearsSinceLastMajorBeat: nextYearsSince,
      consecutiveCrises: nextCrises,
      stress: clamp(se.stress + passiveStressShift, 0, 100),
    },
  };

  // 2. Fire matured Delayed Ripples (Suzerain / Fallen London butterfly effects)
  se = working.storyEngine!;
  const maturedRipples = se.pendingRipples.filter((r) => r.triggerYear <= working.currentYear);
  const remainingRipples = se.pendingRipples.filter((r) => r.triggerYear > working.currentYear);
  if (maturedRipples.length > 0) {
    working = {
      ...working,
      storyEngine: { ...se, pendingRipples: remainingRipples },
    };
    for (const rip of maturedRipples) {
      const credits = Math.max(0, working.credits + (rip.creditsDelta ?? 0));
      const rep = clamp(
        (working.factionRep[working.factionId] ?? 0) + (rip.repDelta ?? 0),
        -100,
        100
      );
      const ripEntry: ChronicleEntry = {
        id: makeUniqueChronicleId('chron_ripple', working.currentYear, working.chronicle),
        year: working.currentYear,
        age: working.age,
        type: (rip.stressDelta ?? 0) > 0 ? 'warning' : 'milestone',
        title: `Ripple from ${formatYearShort(rip.originYear)}: ${rip.title}`,
        body: `${rip.narrative} (Echo of "${rip.originTitle}")`,
      };
      const curSe = ensureStoryEngineState(working);
      working = {
        ...working,
        credits,
        peakCredits: Math.max(working.peakCredits, credits),
        factionRep: { ...working.factionRep, [working.factionId]: rep },
        stats: {
          ...working.stats,
          morale: clamp(working.stats.morale + (rip.moraleDelta ?? 0), 0, 100),
        },
        storyEngine: {
          ...curSe,
          stress: clamp(curSe.stress + (rip.stressDelta ?? 0), 0, 100),
        },
        chronicle: [ripEntry, ...working.chronicle].slice(0, 120),
      };
      if (rip.spawnClockTemplateId) {
        working = spawnCountdownClock(working, rip.spawnClockTemplateId);
      }
    }
  }

  // 3. Tick Active Countdown Clocks
  se = ensureStoryEngineState(working);
  const completedThreatClocks: CountdownClockRecord[] = [];
  const tickedClocks = se.clocks.map((clk) => {
    if (clk.status !== 'active' || clk.tickPerYear <= 0) return clk;
    const tickAmt =
      director.clockTickRate >= 1.25 && rng() < 0.35
        ? clk.tickPerYear + 1
        : director.clockTickRate <= 0.8 && rng() < 0.3
          ? 0
          : clk.tickPerYear;
    const nextSeg = Math.min(clk.maxSegments, clk.segments + tickAmt);
    const updated = { ...clk, segments: nextSeg };
    if (nextSeg >= clk.maxSegments) {
      completedThreatClocks.push(updated);
    }
    return updated;
  });
  working = {
    ...working,
    storyEngine: { ...se, clocks: tickedClocks },
  };
  for (const clk of completedThreatClocks) {
    working = applyClockResolutionEffects(working, clk, 'completed');
  }

  // 4. Advance Autonomous NPC Schemes (Starsector living galaxy)
  se = ensureStoryEngineState(working);
  const finishedSchemes: AutonomousNpcSchemeRecord[] = [];
  const steppedSchemes = se.npcSchemes.map((sch) => {
    if (sch.status !== 'active') return sch;
    const advance = rng() < 0.65 * director.schemePace ? 1 : 0;
    const nextProg = Math.min(sch.maxProgress, sch.progress + advance);
    if (nextProg >= sch.maxProgress) {
      const done = { ...sch, progress: nextProg, status: 'completed' as const };
      finishedSchemes.push(done);
      return done;
    }
    return { ...sch, progress: nextProg };
  });
  working = {
    ...working,
    storyEngine: { ...se, npcSchemes: steppedSchemes },
  };

  for (const sch of finishedSchemes) {
    const isFriendly = sch.stance === 'friendly';
    const curSe = ensureStoryEngineState(working);
    const entry: ChronicleEntry = {
      id: makeUniqueChronicleId('chron_sch_done', working.currentYear, working.chronicle),
      year: working.currentYear,
      age: working.age,
      type: isFriendly ? 'milestone' : 'faction',
      title: `Galactic Agenda Completed: ${sch.actorName}`,
      body: sch.completionEffect,
    };
    working = {
      ...working,
      credits: Math.max(0, working.credits + (isFriendly ? 2400 : sch.templateId === 'scheme_spice_monopoly' ? -1800 : 0)),
      factionRep: {
        ...working.factionRep,
        [working.factionId]: clamp(
          (working.factionRep[working.factionId] ?? 0) + (isFriendly ? 8 : -6),
          -100,
          100
        ),
      },
      storyEngine: {
        ...curSe,
        stress: clamp(curSe.stress + (isFriendly ? -6 : 8), 0, 100),
      },
      chronicle: [entry, ...working.chronicle].slice(0, 120),
    };
    if (sch.templateId === 'scheme_bounty_ring') {
      working = spawnCountdownClock(working, 'clock_bounty_tracker', sch.actorName);
    }
  }

  // Keep 1-2 living autonomous schemes active for ages 16+
  if (
    working.age >= 16 &&
    ensureStoryEngineState(working).npcSchemes.filter((s) => s.status === 'active').length < 2 &&
    rng() < 0.45
  ) {
    working = spawnAutonomousNpcScheme(working, catalog, rng);
  }

  // Organically spawn a Countdown Clock when Tension rises and slots are open
  const activeClocks = ensureStoryEngineState(working).clocks.filter((c) => c.status === 'active');
  if (working.age >= 14 && activeClocks.length < 2 && rng() < 0.28 * director.clockTickRate) {
    const wantThreat = rng() < director.crisisBias;
    const pool = CLOCK_TEMPLATES.filter(
      (t) =>
        t.kind === (wantThreat ? 'threat' : 'opportunity') &&
        working.age >= t.minAge &&
        (!t.requiresForce || working.forceSensitive)
    );
    const picked = pickRandom(pool, rng);
    if (picked) {
      working = spawnCountdownClock(working, picked.id);
    }
  }

  // 5. Optionally synthesize a bespoke QBN / Memory Callback / Legend Cameo storylet
  const generated = tryGenerateEmergentStorylet(working, catalog, rng, false);
  return { state: generated.state, emergentEvent: generated.event };
}

export function applyStoryEnginePostChoice(
  state: CharacterState,
  event: EventData,
  choice: EventChoice,
  checkPassed: boolean,
  catalog: GameCatalog,
  rng: () => number = Math.random
): CharacterState {
  let working: CharacterState = {
    ...state,
    storyEngine: ensureStoryEngineState(state),
  };

  // 1. Apply trait-aligned Stress delta
  const preview = evaluateChoiceStressPreview(working, event, choice);
  const se = ensureStoryEngineState(working);
  const nextStress = clamp(se.stress + preview.stressDelta, 0, 100);
  working = {
    ...working,
    storyEngine: {
      ...se,
      stress: nextStress,
      yearsSinceLastMajorBeat: 0,
    },
  };

  // 2. Apply QBN narrativeMeta special hooks (traits, scars, hooks, secrets, clocks, delayed ripples)
  const meta = event.narrativeMeta?.choiceEffectsMeta?.[choice.id];
  const planet = catalog.planets.find((p) => p.id === working.currentPlanetId);
  const planetName = planet?.name ?? working.homeworld;

  if (meta) {
    if (meta.grantTraitId) {
      working = grantPersonalityTrait(working, meta.grantTraitId);
    }
    if (meta.grantScarId) {
      working = awardBattleScarOrMark(
        working,
        meta.grantScarId,
        `Earned during "${event.title}" on ${planetName}.`,
        planetName
      );
    }
    if (meta.grantHookTarget) {
      const curSe = ensureStoryEngineState(working);
      const newHook: LeverageHookRecord = {
        id: `hook_ev_${working.currentYear}_${curSe.hooks.length + 1}`,
        targetName: meta.grantHookTarget,
        strength: meta.grantHookStrength ?? 'weak',
        reason: `Owed from "${event.title}"`,
        acquiredYear: working.currentYear,
        used: false,
      };
      working = {
        ...working,
        storyEngine: {
          ...curSe,
          hooks: [newHook, ...curSe.hooks].slice(0, 12),
        },
      };
    }
    if (meta.grantSecretSubject) {
      working = addSecretAndHook(working, meta.grantSecretSubject, rng, false).state;
    }
    if (meta.spawnClockTemplateId) {
      working = spawnCountdownClock(working, meta.spawnClockTemplateId);
    }
    if (meta.spawnRipple) {
      working = queueDelayedRipple(working, {
        originTitle: event.title,
        delayYears: meta.spawnRipple.delayYears,
        title: meta.spawnRipple.title,
        narrative: meta.spawnRipple.narrative,
        creditsDelta: meta.spawnRipple.creditsDelta,
        repDelta: meta.spawnRipple.repDelta,
        stressDelta: meta.spawnRipple.stressDelta,
        spawnClockTemplateId: meta.spawnRipple.spawnClockTemplateId,
      });
    }
  }

  // 3. Record structured Living Memory for notable events so future years can remember & quote them!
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

  // 4. Severe failed combat check can leave a permanent RimWorld-style Battle Scar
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
