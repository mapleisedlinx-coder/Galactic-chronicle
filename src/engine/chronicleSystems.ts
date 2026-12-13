import chronicleSystemsData from '../data/chronicle_systems.json';
import { AGE_GATES, checkFleetCommandAccess } from './ageAndRoleGates';
import type {
  ArchivedClockRecord,
  CharacterScarRecord,
  CharacterState,
  ChronicleEntry,
  ChronicleSystemsState,
  EventData,
  FateDie,
  GalacticDirectorProfileId,
  GameCatalog,
  NemesisMemoryEntry,
  ProgressClock,
  ProgressClockSlotType,
} from './types';
import { makeMonotonicChronicleId } from './chronicleIds';
import { computeFleetAggregateModifiers } from './fleetExpansion';

export interface FateDieSlotDef {
  id: string;
  label: string;
  shortLabel: string;
  description: string;
  primaryStat: 'health' | 'morale' | 'intellect' | 'combat' | 'charisma';
  clockSlot: ProgressClockSlotType;
}

export interface CreedTraitDef {
  id: string;
  name: string;
  shortLabel: string;
  description: string;
  resonantTags: string[];
  dissonantTags: string[];
  factions: string[];
}

export interface BreakingPointChoiceDef {
  id: string;
  title: string;
  costLabel: string;
  effectSummary: string;
  stressDelta: number;
  fateDieCost: number;
  creditsCost: number;
  heatDelta: number;
  alignmentDelta: number;
  permanentTrait: string | null;
}

export interface GalacticDirectorProfileDef {
  id: GalacticDirectorProfileId;
  name: string;
  tagline: string;
  description: string;
  pressureYearsBeforeRelief: number;
  reliefDurationYears: number;
  threatMultiplier: number;
}

export type BlueEventContext =
  | 'combat_blockade'
  | 'political_diplomacy'
  | 'tech_engineering'
  | 'underworld_commerce'
  | 'force_mystic'
  | 'personal_civic';

export interface BlueOptionMatch {
  id: string;
  badge: string;
  label: string;
  description: string;
  sourceName: string;
  creditsBonus: number;
  repBonus: number;
  clockBreakthrough: ProgressClockSlotType;
  stressDelta: number;
  context?: BlueEventContext;
  contextLabel?: string;
  outcomeSummary?: string;
}

export interface HolocronConceptDef {
  id: string;
  title: string;
  badge: string;
  summary: string;
  details: string;
  relatedTerms: string[];
}

export interface FleetLogisticsReport {
  combatReadiness: number;
  mothballed: boolean;
  activeWarships: number;
  activeSquadrons: number;
  baseAnnualUpkeep: number;
  effectiveAnnualUpkeep: number;
  mobilizationCost: number;
  refitToFullCost: number;
  readinessLabel: 'Combat Ready' | 'Degraded' | 'Low Readiness' | 'Mothballed';
}

export interface StarNpcProfile {
  id: string;
  name: string;
  role: string;
  kind: 'ally' | 'nemesis';
  bondOrThreat: number;
  synergyLabel: string;
  tags: string[];
}

export interface CreedImpactPreview {
  stressDelta: number;
  matchingTraitName: string | null;
  polarity: 'resonant' | 'dissonant' | 'neutral';
  willTriggerBreakingPoint: boolean;
}

const DATA = chronicleSystemsData as {
  fateDieSlots: FateDieSlotDef[];
  clockTemplates: Record<
    ProgressClockSlotType,
    Array<{
      id: string;
      title: string;
      segments: number;
      breakthroughKeywords: string[];
      rewardSummary: string;
    }>
  >;
  creedTraits: CreedTraitDef[];
  breakingPointChoices: BreakingPointChoiceDef[];
  directorProfiles: GalacticDirectorProfileDef[];
  blueOptionTemplates: Array<{
    id: string;
    badge: string;
    requirementType:
      | 'droid_or_ship'
      | 'force_power'
      | 'beskar_armor'
      | 'starship_or_module'
      | 'living_companion'
      | 'underworld_rank';
    relevantContexts?: BlueEventContext[];
    label: string;
    description: string;
    creditsBonus: number;
    repBonus: number;
    clockBreakthrough: ProgressClockSlotType;
    stressDelta: number;
    variants?: Partial<
      Record<
        BlueEventContext,
        {
          badge?: string;
          label: string;
          description: string;
          outcomeSummary?: string;
          clockBreakthrough: ProgressClockSlotType;
          creditsMult?: number;
          repMult?: number;
          stressOffset?: number;
          relevanceBoost?: number;
        }
      >
    >;
  }>;
  nemesisTags: Array<{ id: string; label: string; adaptation: string }>;
  transformationArcs: Array<{
    id: string;
    title: string;
    scarOrigin: string;
    bonusSummary: string;
  }>;
  concepts: Record<string, HolocronConceptDef>;
};

const CLOCK_SLOT_ORDER: ProgressClockSlotType[] = ['short_arc', 'project', 'threat', 'galactic'];
const MAX_ACTIVE_CLOCKS = 4;
const STRESS_TIER_THRESHOLDS = [35, 65, 90] as const;

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function makeChronicleEntry(
  character: CharacterState,
  prefix: string,
  type: ChronicleEntry['type'],
  title: string,
  body: string
): ChronicleEntry {
  return {
    id: makeMonotonicChronicleId(
      prefix,
      character.currentYear,
      character.age,
      character.chronicle.length + 1
    ),
    year: character.currentYear,
    age: character.age,
    type,
    title,
    body,
  };
}

export function getFateDieSlots(): FateDieSlotDef[] {
  return DATA.fateDieSlots;
}

export function getCreedTraitDefs(): CreedTraitDef[] {
  return DATA.creedTraits;
}

export function getBreakingPointChoices(): BreakingPointChoiceDef[] {
  return DATA.breakingPointChoices;
}

export function getGalacticDirectorProfiles(): GalacticDirectorProfileDef[] {
  return DATA.directorProfiles;
}

export function getGalacticDirectorProfile(
  profileId?: GalacticDirectorProfileId | null
): GalacticDirectorProfileDef {
  return (
    DATA.directorProfiles.find((p) => p.id === profileId) ?? DATA.directorProfiles[0]
  );
}

export function getHolocronConcept(termId: string): HolocronConceptDef | null {
  return DATA.concepts[termId] ?? null;
}

export function getAllHolocronConcepts(): HolocronConceptDef[] {
  return Object.values(DATA.concepts);
}

export function computeStressTier(stress: number): 0 | 1 | 2 | 3 {
  if (stress >= STRESS_TIER_THRESHOLDS[2]) return 3;
  if (stress >= STRESS_TIER_THRESHOLDS[1]) return 2;
  if (stress >= STRESS_TIER_THRESHOLDS[0]) return 1;
  return 0;
}

function pickInitialCreedTraits(character: CharacterState): string[] {
  const matched = DATA.creedTraits.filter((t) => t.factions.includes(character.factionId));
  const selected: string[] = [];
  for (const trait of matched) {
    if (selected.length < 2) selected.push(trait.id);
  }
  if (selected.length < 2) {
    const fallback = character.forceSensitive
      ? character.forceAlignment < -15
        ? 'sith_ambition'
        : 'jedi_compassionate'
      : 'pragmatic_mercenary';
    if (!selected.includes(fallback)) selected.push(fallback);
  }
  if (selected.length < 2) {
    const second = selected.includes('republic_duty') ? 'smugglers_code' : 'republic_duty';
    selected.push(second);
  }
  return selected.slice(0, 3);
}

function createClockFromSlot(
  slot: ProgressClockSlotType,
  year: number,
  seedOffset = 0
): ProgressClock {
  const templates = DATA.clockTemplates[slot] ?? [];
  const tpl = templates[Math.abs(seedOffset) % Math.max(1, templates.length)] ?? {
    id: `clk_${slot}_default`,
    title: 'Active Galactic Arc',
    segments: 4,
    breakthroughKeywords: [],
    rewardSummary: '+2,500 cr and +5 Faction Standing',
  };
  return {
    id: `${tpl.id}_${year}_${Math.abs(seedOffset) % 97}`,
    templateId: tpl.id,
    slot,
    title: tpl.title,
    filled: slot === 'galactic' ? 1 : 0,
    segments: tpl.segments,
    breakthroughKeywords: tpl.breakthroughKeywords,
    rewardSummary: tpl.rewardSummary,
    startedYear: year,
    lastUpdatedYear: year,
  };
}

/**
 * Citizen Sleeper-inspired Annual Fate Dice roll.
 * Guardrail: strictly floored at 2 dice so low-health characters face tense scarcity
 * without entering an unwinnable death spiral.
 */
export function rollAnnualFateDice(
  character: Pick<CharacterState, 'stats' | 'currentYear'>,
  rng: () => number = Math.random
): FateDie[] {
  const health = character.stats.health ?? 70;
  const morale = character.stats.morale ?? 70;
  const vitality = Math.round(health * 0.65 + morale * 0.35);

  let diceCount = 2;
  if (vitality >= 85) diceCount = 5;
  else if (vitality >= 65) diceCount = 4;
  else if (vitality >= 42) diceCount = 3;
  else diceCount = 2; // Hard minimum floor

  const dice: FateDie[] = [];
  for (let i = 0; i < diceCount; i++) {
    const roll = clamp(Math.floor(rng() * 6) + 1, 1, 6);
    dice.push({
      id: `die_${character.currentYear}_${i}_${roll}`,
      value: roll,
      used: false,
      assignedSlotId: null,
      outcomeTier: null,
    });
  }
  // Sort descending so high-value tactical dice are immediately scannable
  return dice.sort((a, b) => b.value - a.value);
}

function makeSeededRng(seedStr: string): () => number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < seedStr.length; i++) {
    h ^= seedStr.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return () => {
    h = (Math.imul(h, 1664525) + 1013904223) >>> 0;
    return h / 4294967296;
  };
}

/**
 * Safely initializes or migrates ChronicleSystemsState on any new or legacy CharacterState.
 */
export function ensureChronicleSystems(
  character: CharacterState,
  _catalog?: GameCatalog,
  rng?: () => number
): ChronicleSystemsState {
  const effectiveRng =
    rng ??
    makeSeededRng(
      `${character.name || 'traveler'}|${character.currentYear}|${character.age}|${character.factionId}`
    );
  const existing = character.chronicleSystems;
  if (existing) {
    const clampedClocks = CLOCK_SLOT_ORDER.map((slot, idx) => {
      const found = existing.clocks.find((c) => c.slot === slot);
      return found ?? createClockFromSlot(slot, character.currentYear, idx + character.age);
    }).slice(0, MAX_ACTIVE_CLOCKS);

    const dice =
      Array.isArray(existing.fateDice) && existing.fateDice.length >= 2
        ? existing.fateDice
        : rollAnnualFateDice(character, effectiveRng);

    const stress = clamp(existing.creedStress ?? 0, 0, 100);
    return {
      ...existing,
      fateDice: dice,
      fateDiceRolledYear: existing.fateDiceRolledYear ?? character.currentYear,
      clocks: clampedClocks,
      archivedClocks: Array.isArray(existing.archivedClocks) ? existing.archivedClocks : [],
      creedTraitIds:
        Array.isArray(existing.creedTraitIds) && existing.creedTraitIds.length > 0
          ? existing.creedTraitIds.slice(0, 3)
          : pickInitialCreedTraits(character),
      creedStress: stress,
      stressTier: computeStressTier(stress),
      pendingBreakingPoint: Boolean(existing.pendingBreakingPoint),
      permanentStressTraits: Array.isArray(existing.permanentStressTraits)
        ? existing.permanentStressTraits
        : [],
      directorProfileId: existing.directorProfileId ?? 'chronicle_classic',
      directorPhase: existing.directorPhase ?? 'pressure',
      consecutivePressureYears: existing.consecutivePressureYears ?? 0,
      reliefYearsRemaining: existing.reliefYearsRemaining ?? 0,
      threatBudget: clamp(existing.threatBudget ?? 20, 0, 100),
      nemesisLedger: Array.isArray(existing.nemesisLedger) ? existing.nemesisLedger : [],
      scarsAndTransformations: Array.isArray(existing.scarsAndTransformations)
        ? existing.scarsAndTransformations
        : [],
      fleetLogistics: existing.fleetLogistics ?? {
        combatReadiness: 100,
        mothballed: false,
        lastUpkeepPaid: 0,
        lastMobilizedYear: null,
      },
      blueOptionsUsedCount: existing.blueOptionsUsedCount ?? 0,
      failForwardCount: existing.failForwardCount ?? 0,
    };
  }

  const initialClocks = CLOCK_SLOT_ORDER.map((slot, idx) =>
    createClockFromSlot(slot, character.currentYear, idx + character.age)
  );

  return {
    fateDice: rollAnnualFateDice(character, effectiveRng),
    fateDiceRolledYear: character.currentYear,
    clocks: initialClocks,
    archivedClocks: [],
    creedTraitIds: pickInitialCreedTraits(character),
    creedStress: 0,
    stressTier: 0,
    pendingBreakingPoint: false,
    permanentStressTraits: [],
    directorProfileId: 'chronicle_classic',
    directorPhase: 'pressure',
    consecutivePressureYears: 1,
    reliefYearsRemaining: 0,
    threatBudget: 18,
    nemesisLedger: [],
    scarsAndTransformations: [],
    fleetLogistics: {
      combatReadiness: 100,
      mothballed: false,
      lastUpkeepPaid: 0,
      lastMobilizedYear: null,
    },
    blueOptionsUsedCount: 0,
    failForwardCount: 0,
  };
}

/**
 * Advances one of the 4 active Progress Clocks, auto-resolving rewards/complications
 * and archiving completed threads to keep the HUD locked at 4 clocks (Cowan's 4-chunk cap).
 */
export function advanceProgressClock(
  character: CharacterState,
  slotOrClockId: ProgressClockSlotType | string,
  wedges: number,
  sourceNote: string
): { state: CharacterState; completedClock: ArchivedClockRecord | null; summary: string } {
  const sys = ensureChronicleSystems(character);
  const idx = sys.clocks.findIndex((c) => c.id === slotOrClockId || c.slot === slotOrClockId);
  if (idx === -1) {
    return { state: character, completedClock: null, summary: 'No matching active clock.' };
  }

  const target = sys.clocks[idx];
  const nextFilled = clamp(target.filled + wedges, 0, target.segments);
  const clocks = [...sys.clocks];
  let archivedClocks = [...sys.archivedClocks];
  let nextStats = { ...character.stats };
  let nextCredits = character.credits;
  let nextMerit = character.promotionMerit ?? 0;
  let nextRep = { ...character.factionRep };
  let nextStress = sys.creedStress;
  let nextHeat = character.galactic_heat ?? 0;
  let completedClock: ArchivedClockRecord | null = null;
  let summary = `${target.title} (${nextFilled}/${target.segments})`;

  if (nextFilled >= target.segments && wedges > 0) {
    // Clock completed or Threat triggered!
    if (target.slot === 'threat') {
      const fine = Math.min(3500, Math.round(character.credits * 0.12));
      nextCredits = Math.max(0, nextCredits - fine);
      nextStress = clamp(nextStress + 12, 0, 100);
      nextHeat = clamp(nextHeat + 8, 0, 100);
      completedClock = {
        id: target.id,
        title: target.title,
        slot: target.slot,
        completedYear: character.currentYear,
        outcome: 'triggered',
        summary: `Threat Escalated: ${target.title} caught up with you (-${fine.toLocaleString()} cr containment, +12 Creed Stress).`,
      };
    } else if (target.slot === 'short_arc') {
      nextStats.combat = clamp(nextStats.combat + 6, 0, 100);
      nextStats.intellect = clamp(nextStats.intellect + 4, 0, 100);
      nextStats.morale = clamp(nextStats.morale + 5, 0, 100);
      nextCredits += 2400;
      completedClock = {
        id: target.id,
        title: target.title,
        slot: target.slot,
        completedYear: character.currentYear,
        outcome: 'completed',
        summary: `Arc Completed: ${target.title} (+6 Combat, +4 Intellect, +2,400 cr).`,
      };
    } else if (target.slot === 'project') {
      nextMerit = clamp(nextMerit + 24, 0, 100);
      nextCredits += 7500;
      nextRep[character.factionId] = clamp((nextRep[character.factionId] ?? 0) + 10, -100, 100);
      completedClock = {
        id: target.id,
        title: target.title,
        slot: target.slot,
        completedYear: character.currentYear,
        outcome: 'completed',
        summary: `Project Complete: ${target.title} (+24 Duty Merit, +10 Faction Rep, +7,500 cr).`,
      };
    } else {
      nextRep[character.factionId] = clamp((nextRep[character.factionId] ?? 0) + 14, -100, 100);
      nextCredits += 9000;
      nextStress = clamp(nextStress - 8, 0, 100);
      completedClock = {
        id: target.id,
        title: target.title,
        slot: target.slot,
        completedYear: character.currentYear,
        outcome: 'completed',
        summary: `Galactic Flashpoint Resolved: ${target.title} (+14 Faction Rep, +9,000 cr, -8 Stress).`,
      };
    }

    archivedClocks = [completedClock, ...archivedClocks].slice(0, 24);
    // Rotate in a fresh staggered clock for this slot
    clocks[idx] = createClockFromSlot(
      target.slot,
      character.currentYear,
      archivedClocks.length + character.age + 1
    );
    summary = completedClock.summary;
  } else {
    clocks[idx] = {
      ...target,
      filled: nextFilled,
      lastUpdatedYear: character.currentYear,
    };
    const sign = wedges >= 0 ? `+${wedges}` : `${wedges}`;
    summary = `${target.title} ${sign} (${nextFilled}/${target.segments}) via ${sourceNote}`;
  }

  const prevTier = sys.stressTier;
  const newTier = computeStressTier(nextStress);
  const triggeredBp = newTier > prevTier && newTier >= 1;

  const updatedState: CharacterState = {
    ...character,
    credits: nextCredits,
    stats: nextStats,
    promotionMerit: nextMerit,
    factionRep: nextRep,
    galactic_heat: nextHeat,
    chronicleSystems: {
      ...sys,
      clocks,
      archivedClocks,
      creedStress: nextStress,
      stressTier: newTier,
      pendingBreakingPoint: sys.pendingBreakingPoint || triggeredBp,
    },
    chronicle: completedClock
      ? [
          makeChronicleEntry(
            character,
            'clock',
            target.slot === 'threat' ? 'warning' : target.slot === 'galactic' ? 'faction' : 'milestone',
            completedClock.title,
            completedClock.summary
          ),
          ...character.chronicle,
        ].slice(0, 220)
      : character.chronicle,
  };

  return { state: updatedState, completedClock, summary };
}

/**
 * Civilization VI-style Breakthrough Accelerator: when a resonant world action occurs,
 * jump the linked clock forward by +2 wedges immediately.
 */
export function triggerClockBreakthrough(
  character: CharacterState,
  actionText: string,
  preferredSlot?: ProgressClockSlotType
): { state: CharacterState; triggered: boolean; summary: string } {
  const sys = ensureChronicleSystems(character);
  const lower = actionText.toLowerCase();
  const matched =
    (preferredSlot ? sys.clocks.find((c) => c.slot === preferredSlot) : undefined) ??
    sys.clocks.find(
      (c) =>
        c.slot !== 'threat' &&
        c.breakthroughKeywords.some((kw) => lower.includes(kw.toLowerCase()))
    );

  if (!matched) {
    return { state: character, triggered: false, summary: '' };
  }

  const res = advanceProgressClock(
    character,
    matched.id,
    matched.slot === 'threat' ? -2 : 2,
    'Breakthrough Accelerator'
  );
  return { state: res.state, triggered: true, summary: `Breakthrough! ${res.summary}` };
}

/**
 * Assign an unused Annual Fate Die to a tactical slot.
 * 5-6: Clean Success (+2 clock wedges, high reward)
 * 3-4: Success-at-a-Cost (+1 clock wedge, moderate reward + slight stress/cost)
 * 1-2: Dramatic Complication (fail-forward insight/partial progress + Threat Clock tick)
 */
export function assignFateDie(
  character: CharacterState,
  dieId: string,
  slotId: string,
  _catalog?: GameCatalog
): {
  state: CharacterState;
  success: boolean;
  outcomeTier: 'clean_success' | 'cost_success' | 'complication';
  message: string;
} {
  if (!character.alive) {
    return {
      state: character,
      success: false,
      outcomeTier: 'complication',
      message: 'Deceased characters cannot assign Fate Dice.',
    };
  }
  if (character.prison) {
    return {
      state: character,
      success: false,
      outcomeTier: 'complication',
      message: 'Annual Fate Dice operations are suspended while incarcerated.',
    };
  }
  if (character.age < AGE_GATES.ADULT_ROUTINES) {
    return {
      state: character,
      success: false,
      outcomeTier: 'complication',
      message: `Annual Fate Dice tactical operations unlock at Age ${AGE_GATES.ADULT_ROUTINES}+ (currently Age ${character.age}).`,
    };
  }
  const sys = ensureChronicleSystems(character);
  const dieIdx = sys.fateDice.findIndex((d) => d.id === dieId && !d.used);
  const slot = DATA.fateDieSlots.find((s) => s.id === slotId);
  if (dieIdx === -1 || !slot) {
    return {
      state: character,
      success: false,
      outcomeTier: 'complication',
      message: 'Selected Fate Die is already spent or invalid.',
    };
  }

  const die = sys.fateDice[dieIdx];
  const outcomeTier: 'clean_success' | 'cost_success' | 'complication' =
    die.value >= 5 ? 'clean_success' : die.value >= 3 ? 'cost_success' : 'complication';

  const updatedDice = sys.fateDice.map((d, idx) =>
    idx === dieIdx ? { ...d, used: true, assignedSlotId: slotId, outcomeTier } : d
  );

  const director = getGalacticDirectorProfile(sys.directorProfileId);
  const rewardScale = sys.directorProfileId === 'outer_rim_chaos' ? 1.25 : 1.0;

  let nextStats = { ...character.stats };
  let nextCredits = character.credits;
  let nextMerit = character.promotionMerit ?? 0;
  let nextRep = { ...character.factionRep };
  let nextHeat = character.galactic_heat ?? 0;
  let stressDelta = 0;
  let clockSlotToTick: ProgressClockSlotType = slot.clockSlot;
  let clockDelta = 0;
  let message = '';

  if (outcomeTier === 'clean_success') {
    clockDelta = slot.clockSlot === 'threat' ? -2 : 2;
    if (slot.id === 'career_thrust') {
      nextMerit = clamp(nextMerit + 16, 0, 100);
      nextCredits += Math.round(1800 * rewardScale);
      nextStats.intellect = clamp(nextStats.intellect + 2, 0, 100);
      message = `Die [${die.value}] Clean Success on Career Thrust: +16 Duty Merit, +${Math.round(1800 * rewardScale).toLocaleString()} cr, and +2 Project wedges!`;
    } else if (slot.id === 'mastery_drill') {
      nextStats.combat = clamp(nextStats.combat + 3, 0, 100);
      nextStats.morale = clamp(nextStats.morale + 3, 0, 100);
      stressDelta = -5;
      message = `Die [${die.value}] Clean Success on Mastery Drill: +3 Combat, +3 Morale, -5 Stress, and +2 Short Arc wedges!`;
    } else if (slot.id === 'faction_leverage') {
      nextRep[character.factionId] = clamp((nextRep[character.factionId] ?? 0) + 8, -100, 100);
      nextStats.charisma = clamp(nextStats.charisma + 2, 0, 100);
      stressDelta = -4;
      message = `Die [${die.value}] Clean Success with Star Allies: +8 Faction Standing, +2 Charisma, and +2 Galactic Clock wedges!`;
    } else if (slot.id === 'counter_threat') {
      nextHeat = clamp(nextHeat - 12, 0, 100);
      stressDelta = -6;
      message = `Die [${die.value}] Clean Counter-Threat Sweep: -12 Galactic Heat, -6 Stress, and burned -2 wedges off your Threat Clock!`;
    } else {
      const gain = Math.round(3600 * rewardScale);
      nextCredits += gain;
      message = `Die [${die.value}] Clean Convoy Run: +${gain.toLocaleString()} cr profit and +2 Project wedges!`;
    }
  } else if (outcomeTier === 'cost_success') {
    clockDelta = slot.clockSlot === 'threat' ? -1 : 1;
    stressDelta = 5;
    if (slot.id === 'career_thrust') {
      nextMerit = clamp(nextMerit + 9, 0, 100);
      nextCredits += Math.round(900 * rewardScale);
      message = `Die [${die.value}] Success-at-a-Cost on Career Thrust: +9 Merit, +1 Project wedge, but +5 Creed Stress from long hours.`;
    } else if (slot.id === 'mastery_drill') {
      nextStats.combat = clamp(nextStats.combat + 2, 0, 100);
      nextStats.health = clamp(nextStats.health - 2, 10, 100);
      message = `Die [${die.value}] Success-at-a-Cost on Mastery Drill: +2 Combat & +1 Short Arc wedge, at the cost of bruising fatigue (-2 Health, +5 Stress).`;
    } else if (slot.id === 'faction_leverage') {
      nextRep[character.factionId] = clamp((nextRep[character.factionId] ?? 0) + 4, -100, 100);
      nextCredits = Math.max(0, nextCredits - 450);
      message = `Die [${die.value}] Success-at-a-Cost with Allies: +4 Faction Rep & +1 Galactic wedge, costing 450 cr in hospitality.`;
    } else if (slot.id === 'counter_threat') {
      nextHeat = clamp(nextHeat - 6, 0, 100);
      nextCredits = Math.max(0, nextCredits - 600);
      message = `Die [${die.value}] Success-at-a-Cost Sweep: -6 Heat & -1 Threat wedge, costing 600 cr to bribe informants.`;
    } else {
      const gain = Math.round(2100 * rewardScale);
      nextCredits += gain;
      nextHeat = clamp(nextHeat + 5, 0, 100);
      message = `Die [${die.value}] Success-at-a-Cost Convoy: +${gain.toLocaleString()} cr & +1 Project wedge, drawing +5 Sector Heat.`;
    }
  } else {
    // 1-2: Fail-Forward Dramatic Complication (never dead-ends; never destroys core gear)
    clockSlotToTick = 'threat';
    clockDelta = director.threatMultiplier >= 1.2 ? 2 : 1;
    stressDelta = 8;
    nextStats.intellect = clamp(nextStats.intellect + 1, 0, 100);
    nextCredits += Math.round(500 * rewardScale);
    message = `Die [${die.value}] Dramatic Complication on ${slot.label}: You salvage a risky lead (+1 Intellect, +${Math.round(500 * rewardScale)} cr), but Threat Clock ticks +${clockDelta} and +8 Stress.`;
  }

  let nextState: CharacterState = {
    ...character,
    credits: nextCredits,
    stats: nextStats,
    promotionMerit: nextMerit,
    factionRep: nextRep,
    galactic_heat: nextHeat,
    chronicleSystems: {
      ...sys,
      fateDice: updatedDice,
      failForwardCount:
        outcomeTier === 'complication' ? sys.failForwardCount + 1 : sys.failForwardCount,
    },
  };

  if (stressDelta !== 0) {
    nextState = applyCreedStress(nextState, stressDelta, `Fate Die (${slot.label})`).state;
  }

  if (clockDelta !== 0) {
    const clockRes = advanceProgressClock(nextState, clockSlotToTick, clockDelta, slot.label);
    nextState = clockRes.state;
    if (clockRes.completedClock) {
      message += ` ${clockRes.completedClock.summary}`;
    }
  }

  return { state: nextState, success: true, outcomeTier, message };
}

/**
 * Preview Creed Stress impact before clicking an event choice so players consciously
 * weigh roleplay identity against strategic expediency (CK3 + SDT volitional autonomy).
 */
export function evaluateChoiceCreedImpact(
  character: CharacterState,
  choiceText: string
): CreedImpactPreview {
  const sys = ensureChronicleSystems(character);
  const lower = choiceText.toLowerCase();
  const activeTraits = DATA.creedTraits.filter((t) => sys.creedTraitIds.includes(t.id));

  for (const trait of activeTraits) {
    if (trait.dissonantTags.some((tag) => lower.includes(tag))) {
      const resist = sys.permanentStressTraits.includes('Hardened') ? 0.85 : 1.0;
      const gain = Math.round(14 * resist);
      const nextTier = computeStressTier(clamp(sys.creedStress + gain, 0, 100));
      return {
        stressDelta: gain,
        matchingTraitName: trait.shortLabel,
        polarity: 'dissonant',
        willTriggerBreakingPoint: nextTier > sys.stressTier,
      };
    }
  }

  for (const trait of activeTraits) {
    if (trait.resonantTags.some((tag) => lower.includes(tag))) {
      return {
        stressDelta: -6,
        matchingTraitName: trait.shortLabel,
        polarity: 'resonant',
        willTriggerBreakingPoint: false,
      };
    }
  }

  return {
    stressDelta: 0,
    matchingTraitName: null,
    polarity: 'neutral',
    willTriggerBreakingPoint: false,
  };
}

export function applyCreedStress(
  character: CharacterState,
  delta: number,
  reason: string
): { state: CharacterState; triggeredBreakingPoint: boolean; newStress: number } {
  const sys = ensureChronicleSystems(character);
  const hasHardened = sys.permanentStressTraits.includes('Hardened');
  const adjustedDelta = delta > 0 && hasHardened ? Math.max(1, Math.round(delta * 0.85)) : delta;
  const newStress = clamp(sys.creedStress + adjustedDelta, 0, 100);
  const newTier = computeStressTier(newStress);
  const triggeredBreakingPoint = newTier > sys.stressTier && newTier >= 1;

  const updated: CharacterState = {
    ...character,
    chronicleSystems: {
      ...sys,
      creedStress: newStress,
      stressTier: newTier,
      pendingBreakingPoint: sys.pendingBreakingPoint || triggeredBreakingPoint,
    },
    chronicle: triggeredBreakingPoint
      ? [
          makeChronicleEntry(
            character,
            'bp',
            'warning',
            `Creed Breaking Point (Tier ${newTier})`,
            `Triggered by ${reason}. Resolve a Breaking Point choice to regain composure.`
          ),
          ...character.chronicle,
        ].slice(0, 220)
      : character.chronicle,
  };

  return { state: updated, triggeredBreakingPoint, newStress };
}

/**
 * Resolves a Creed Breaking Point using high-friction strategic trade-offs
 * (never allows free zero-cost stress dumping).
 */
export function resolveBreakingPoint(
  character: CharacterState,
  optionId: string
): { state: CharacterState; success: boolean; message: string } {
  const sys = ensureChronicleSystems(character);
  const choice = DATA.breakingPointChoices.find((c) => c.id === optionId);
  if (!choice) {
    return { state: character, success: false, message: 'Invalid Breaking Point coping choice.' };
  }
  const requiredAge =
    choice.id === 'bp_cantina_excess'
      ? AGE_GATES.SABACC_GAMBLING
      : choice.id === 'bp_temple_meditation'
        ? AGE_GATES.JEDI_PADAWAN
        : AGE_GATES.ADULT_ROUTINES;
  if (character.age < requiredAge) {
    return {
      state: character,
      success: false,
      message: `${choice.title} requires Age ${requiredAge}+ (currently Age ${character.age}).`,
    };
  }

  if (choice.creditsCost > 0 && character.credits < choice.creditsCost) {
    return {
      state: character,
      success: false,
      message: `Requires ${choice.creditsCost.toLocaleString()} cr for ${choice.title}.`,
    };
  }

  let nextDice = [...sys.fateDice];
  let nextStats = { ...character.stats };
  if (choice.fateDieCost > 0) {
    const unusedIdx = nextDice.findIndex((d) => !d.used);
    if (unusedIdx !== -1) {
      nextDice[unusedIdx] = {
        ...nextDice[unusedIdx],
        used: true,
        assignedSlotId: 'breaking_point_meditation',
        outcomeTier: 'cost_success',
      };
    } else {
      nextStats.morale = clamp(nextStats.morale - 6, 5, 100);
    }
  }

  if (choice.id === 'bp_temple_meditation') {
    nextStats.intellect = clamp(nextStats.intellect + 4, 0, 100);
  } else if (choice.id === 'bp_cantina_excess') {
    nextStats.morale = clamp(nextStats.morale + 6, 0, 100);
  } else if (choice.id === 'bp_dark_catharsis') {
    nextStats.combat = clamp(nextStats.combat + 5, 0, 100);
  } else if (choice.id === 'bp_hardened_resolve') {
    nextStats.charisma = clamp(nextStats.charisma - 3, 5, 100);
  }

  const newStress = clamp(sys.creedStress + choice.stressDelta, 0, 100);
  const newTier = computeStressTier(newStress);
  const permanentTraits =
    choice.permanentTrait && !sys.permanentStressTraits.includes(choice.permanentTrait)
      ? [...sys.permanentStressTraits, choice.permanentTrait]
      : sys.permanentStressTraits;

  let nextState: CharacterState = {
    ...character,
    credits: Math.max(0, character.credits - choice.creditsCost),
    stats: nextStats,
    galactic_heat: clamp((character.galactic_heat ?? 0) + choice.heatDelta, 0, 100),
    forceAlignment: clamp(character.forceAlignment + choice.alignmentDelta, -100, 100),
    forceLevel:
      choice.id === 'bp_dark_catharsis' && character.forceSensitive
        ? clamp(character.forceLevel + 4, 0, 100)
        : character.forceLevel,
    chronicleSystems: {
      ...sys,
      fateDice: nextDice,
      creedStress: newStress,
      stressTier: newTier,
      pendingBreakingPoint: false,
      permanentStressTraits: permanentTraits,
    },
    chronicle: [
      makeChronicleEntry(
        character,
        'bpres',
        'life',
        `Breaking Point — ${choice.title}`,
        choice.effectSummary
      ),
      ...character.chronicle,
    ].slice(0, 220),
  };

  if (choice.id === 'bp_dark_catharsis') {
    nextState = advanceProgressClock(nextState, 'threat', 1, 'Dark Catharsis').state;
  }

  return {
    state: nextState,
    success: true,
    message: `${choice.title} enacted. Creed Stress is now ${newStress}/100.`,
  };
}

const BLUE_CONTEXT_LABELS: Record<BlueEventContext, string> = {
  combat_blockade: 'Combat & Blockade Counter',
  political_diplomacy: 'Diplomatic Leverage',
  tech_engineering: 'Systems & Slicing Edge',
  underworld_commerce: 'Underworld & Trade Play',
  force_mystic: 'Force & Relic Mastery',
  personal_civic: 'Civic & Ally Resolution',
};

const UPPERCASE_CATALOG_TOKENS = new Set([
  'vcx',
  'yt',
  'tx',
  'btl',
  't65',
  'at',
  'ig',
  'r2',
  'r5',
  'bb',
  'c1',
  'kx',
  'isd',
  'tie',
  'arc',
  'eta',
  'laa',
  'aat',
]);

function humanizeCatalogId(rawId: string): string {
  return rawId
    .replace(/^(fp|ship|comp|asset|evt|proc)_/i, '')
    .split('_')
    .filter(Boolean)
    .map((part) => {
      const lower = part.toLowerCase();
      if (UPPERCASE_CATALOG_TOKENS.has(lower) || /^[a-z]\d+$/.test(lower)) {
        return lower.toUpperCase();
      }
      return lower.charAt(0).toUpperCase() + lower.slice(1);
    })
    .join(' ');
}

function hashSeedValue(seedStr: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < seedStr.length; i++) {
    h ^= seedStr.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function interpolateBlueTemplate(
  text: string,
  tokens: {
    source: string;
    eventTitle: string;
    planet: string;
    faction: string;
    allyRole: string;
  }
): string {
  return text
    .replace(/\{source\}/g, tokens.source)
    .replace(/\{eventTitle\}/g, tokens.eventTitle)
    .replace(/\{planet\}/g, tokens.planet)
    .replace(/\{faction\}/g, tokens.faction)
    .replace(/\{allyRole\}/g, tokens.allyRole);
}

export function classifyBlueEventContext(
  event: Pick<EventData, 'id' | 'title' | 'prompt' | 'category'>
): BlueEventContext {
  const text = `${event.title} ${event.prompt} ${event.id}`.toLowerCase();

  const scores: Record<BlueEventContext, number> = {
    combat_blockade: 0,
    political_diplomacy: 0,
    tech_engineering: 0,
    underworld_commerce: 0,
    force_mystic: 0,
    personal_civic: 0,
  };

  // Category priors (mild unless specialist category)
  if (event.category === 'galactic') {
    scores.combat_blockade += 3;
    scores.political_diplomacy += 2;
  } else if (event.category === 'faction') {
    scores.political_diplomacy += 4;
  } else if (event.category === 'career') {
    scores.tech_engineering += 2;
    scores.political_diplomacy += 2;
  } else if (event.category === 'force') {
    scores.force_mystic += 6;
  } else if (event.category === 'underworld') {
    scores.underworld_commerce += 6;
  } else if (event.category === 'personal') {
    scores.personal_civic += 5;
  }

  const patterns: Array<[BlueEventContext, RegExp, number]> = [
    [
      'combat_blockade',
      /\b(blockade|ambush|checkpoint|frigate|tractor|pirate|raid|siege|assault|battle|duel|bounty|armada|dreadnought|interceptor|skirmish|patrol|fleet|turbolaser|trooper|offensive|warlord|purge)\b/g,
      4,
    ],
    [
      'political_diplomacy',
      /\b(senate|summit|conclave|treaty|vote|council|delegat|diplomac|charter|governor|coalition|edict|legislation|tribunal|chancellor|hearing|rostrum|embassy|propaganda|parley|boycott|protocol)\b/g,
      4,
    ],
    [
      'tech_engineering',
      /\b(slic|droid|terminal|hyperdrive|relay|telemetry|cipher|sabotage|reactor|shipyard|research|prototype|hypergate|anomaly|shield|navcomputer|sensor|decrypt|malware|circuit|comms|array|overclock)\b/g,
      4,
    ],
    [
      'underworld_commerce',
      /\b(smuggl|spice|coaxium|black market|tariff|convoy|casino|sabacc|bribe|vault|heist|syndicate|cartel|debt|cargo|contraband|bounty board|broker|fence|customs|auction|ledger|tax)\b/g,
      4,
    ],
    [
      'force_mystic',
      /\b(force|jedi|sith|kyber|holocron|temple|nexus|vision|dark side|light side|padawan|knight|inquisitor|ashla|bogan|meditat|trial|mystic|prophecy|relic|rakatan|gree)\b/g,
      4,
    ],
    [
      'personal_civic',
      /\b(family|neighbor|festival|wedding|marriage|clinic|academy|friend|spouse|child|sibling|parent|refuge|homeworld|civic|celebrat|feast|cantina|tutor|mentor|illness|grief|household)\b/g,
      4,
    ],
  ];

  for (const [ctx, regex, weight] of patterns) {
    const hits = text.match(regex);
    if (hits) {
      scores[ctx] += hits.length * weight;
    }
  }

  let bestContext: BlueEventContext = 'personal_civic';
  let bestScore = -1;
  (Object.keys(scores) as BlueEventContext[]).forEach((ctx) => {
    if (scores[ctx] > bestScore) {
      bestScore = scores[ctx];
      bestContext = ctx;
    }
  });
  return bestContext;
}

function resolveBlueCapabilitySource(
  requirementType:
    | 'droid_or_ship'
    | 'force_power'
    | 'beskar_armor'
    | 'starship_or_module'
    | 'living_companion'
    | 'underworld_rank',
  character: CharacterState,
  catalog: GameCatalog,
  context: BlueEventContext
): {
  sourceName: string;
  allyRole: string;
  buildPower: number;
  contextFitBonus: number;
} | null {
  if (requirementType === 'droid_or_ship') {
    const hasDroid =
      character.age >= AGE_GATES.CUSTOM_DROID_WORKSHOP &&
      ((character.customDroids?.length ?? 0) > 0 ||
        character.ownedAssetIds.some((id) =>
          /droid|astromech|gonk|protocol|r2|bb|ig/i.test(id)
        ));
    if (!hasDroid) return null;

    const customDroids = character.customDroids ?? [];
    let sourceName = '';
    if (customDroids.length > 0) {
      const preferred =
        customDroids.find((d) =>
          context === 'political_diplomacy'
            ? /protocol|diplom|intel/i.test(`${d.chassisClass} ${d.modelName}`)
            : context === 'combat_blockade'
              ? /tactical|combat|assassin|security/i.test(`${d.chassisClass} ${d.modelName}`)
              : /astro|slic|tech|recon/i.test(`${d.chassisClass} ${d.modelName}`)
        ) ?? customDroids[0];
      sourceName = preferred.designation;
    } else {
      const matchedId = character.ownedAssetIds.find((id) =>
        /droid|astromech|gonk|protocol|r2|bb|ig/i.test(id)
      )!;
      const asset = catalog.life?.assets?.find((a) => a.id === matchedId);
      sourceName = asset?.name ?? humanizeCatalogId(matchedId);
    }

    const buildPower =
      customDroids.length * 1.6 +
      (character.stats.intellect >= 70 ? 1.2 : 0.4) +
      (customDroids.some((d) => d.memoryYearsIntact > 0 || d.markLevel >= 2) ? 0.8 : 0);
    return {
      sourceName,
      allyRole: 'Linked Droid',
      buildPower,
      contextFitBonus:
        context === 'tech_engineering' ? 10 : context === 'underworld_commerce' ? 6 : 2,
    };
  }

  if (requirementType === 'force_power') {
    const hasForcePower =
      character.age >= AGE_GATES.JEDI_PADAWAN &&
      character.forceSensitive &&
      (character.learnedForcePowerIds?.length ?? 0) > 0;
    if (!hasForcePower) return null;

    const contextPatterns: Record<BlueEventContext, RegExp> = {
      combat_blockade: /push|lightning|choke|deflect|valor|tutaminis|kinetic|strike|barrier/i,
      political_diplomacy: /mind|trick|persuasion|sense|empathy|insight|telepath|calm/i,
      tech_engineering: /sense|mechu|sight|focus|precog/i,
      underworld_commerce: /mind|trick|conceal|cloak|illusion|sense/i,
      force_mystic: /holocron|nexus|meditat|vision|lightning|heal|spirit|drain|essence/i,
      personal_civic: /heal|calm|empathy|meditat|bond|sense/i,
    };

    const resolvedPowers = character.learnedForcePowerIds.map((pid) => {
      const found = catalog.forcePowers.find((p) => p.id === pid);
      const name = found?.name ?? humanizeCatalogId(pid);
      return { id: pid, name };
    });
    const bestPower =
      resolvedPowers.find((p) => contextPatterns[context].test(`${p.id} ${p.name}`)) ??
      resolvedPowers[0];

    const buildPower =
      Math.min(4, character.learnedForcePowerIds.length * 0.9) +
      (character.forceLevel >= 70 ? 1.8 : character.forceLevel >= 40 ? 0.9 : 0.2);

    return {
      sourceName: bestPower.name,
      allyRole: 'Force Discipline',
      buildPower,
      contextFitBonus:
        context === 'force_mystic' ? 14 : context === 'political_diplomacy' ? 7 : 3,
    };
  }

  if (requirementType === 'beskar_armor') {
    const hasBeskar =
      character.age >= AGE_GATES.GEAR_FORGE &&
      (Boolean(character.beskarArmorForge) ||
        character.ownedAssetIds.some((id) => /beskar|mandalorian|armor/i.test(id)));
    if (!hasBeskar) return null;

    const matchedArmorId = character.ownedAssetIds.find((id) =>
      /beskar|mandalorian|armor/i.test(id)
    );
    const armorAsset = matchedArmorId
      ? catalog.life?.assets?.find((a) => a.id === matchedArmorId)
      : undefined;

    const forgeBonus = character.beskarArmorForge
      ? Math.min(2.2, ((character.beskarArmorForge.combatBonus ?? 0) + (character.beskarArmorForge.defenseBonus ?? 0)) / 10)
      : 0;
    const sourceName =
      character.beskarArmorForge?.customName ||
      (character.beskarArmorForge?.alloyName
        ? `${character.beskarArmorForge.alloyName} Beskar Plate`
        : armorAsset?.name ??
          (matchedArmorId ? humanizeCatalogId(matchedArmorId) : 'Mandalorian Battleplate'));

    const buildPower =
      (character.beskarArmorForge ? 1.8 : 0.9) +
      forgeBonus +
      (character.stats.combat >= 70 ? 1.2 : 0.3);

    return {
      sourceName,
      allyRole: 'Mandalorian Armor',
      buildPower,
      contextFitBonus:
        context === 'combat_blockade' ? 12 : context === 'underworld_commerce' ? 7 : 2,
    };
  }

  if (requirementType === 'starship_or_module') {
    const hasStarship =
      character.age >= AGE_GATES.STARSHIP_COMMAND &&
      (character.ownedStarshipIds.length > 0 ||
        (character.starshipDeckModules?.length ?? 0) > 0 ||
        Boolean(character.fleetCommand?.hullId));
    if (!hasStarship) return null;

    const firstShipId = character.ownedStarshipIds[0];
    const catalogShip = firstShipId
      ? catalog.starships.find((s) => s.id === firstShipId)
      : undefined;
    const shipAsset = firstShipId
      ? catalog.life?.assets?.find((a) => a.id === firstShipId)
      : undefined;
    const sourceName =
      (context === 'combat_blockade' && character.fleetCommand?.hullName) ||
      catalogShip?.name ||
      shipAsset?.name ||
      (firstShipId ? humanizeCatalogId(firstShipId) : character.fleetCommand?.hullName) ||
      'Custom Refit Starship';

    const modulesCount = character.starshipDeckModules?.length ?? 0;
    const shipUpgradesCount = firstShipId
      ? character.shipUpgradesByShipId?.[firstShipId]?.length ?? 0
      : 0;
    const buildPower =
      Math.min(3, character.ownedStarshipIds.length * 0.8) +
      modulesCount * 0.6 +
      shipUpgradesCount * 0.5 +
      (character.fleetCommand ? 1.2 : 0);

    return {
      sourceName,
      allyRole: 'Custom Vessel',
      buildPower,
      contextFitBonus:
        context === 'combat_blockade'
          ? 12
          : context === 'underworld_commerce'
            ? 9
            : context === 'tech_engineering'
              ? 6
              : 2,
    };
  }

  if (requirementType === 'living_companion') {
    const roster = character.livingCompanions?.roster ?? [];
    const livingRels = character.relationships.filter((r) => r.alive !== false && r.affinity >= 60);
    if (character.age < 14 || (roster.length === 0 && livingRels.length === 0)) {
      return null;
    }

    // Prefer crew companions for high-risk missions; prefer highest non-parent/spouse/mentor or contextual ally
    const isCrewOrCombatRole = (role: string) =>
      /spouse|partner|friend|companion|crew|padawan|apprentice|mentor|master|sibling/i.test(role);

    let chosenName = 'Trusted Star Ally';
    let chosenRole = 'Star Ally';
    let bondStrength = 65;
    let onlyParentFallback = false;

    if (
      roster.length > 0 &&
      (context === 'combat_blockade' ||
        context === 'underworld_commerce' ||
        context === 'tech_engineering' ||
        livingRels.length === 0)
    ) {
      const bestComp = [...roster].sort((a, b) => b.loyalty - a.loyalty)[0];
      chosenName = humanizeCatalogId(bestComp.companionId);
      chosenRole = bestComp.bloodOathActive ? 'Blood-Oath Ally' : 'Crew Companion';
      bondStrength = bestComp.loyalty;
    } else if (livingRels.length > 0) {
      const prioritized = [...livingRels].sort((a, b) => {
        const aPreferred =
          context === 'personal_civic' || context === 'political_diplomacy'
            ? 1
            : isCrewOrCombatRole(a.role)
              ? 2
              : 0;
        const bPreferred =
          context === 'personal_civic' || context === 'political_diplomacy'
            ? 1
            : isCrewOrCombatRole(b.role)
              ? 2
              : 0;
        if (bPreferred !== aPreferred) return bPreferred - aPreferred;
        return b.affinity - a.affinity;
      });
      const ally = prioritized[0];
      chosenName = ally.name;
      chosenRole = ally.relationTitle ?? ally.role;
      bondStrength = ally.affinity;
      onlyParentFallback = /parent|mother|father|guardian/i.test(ally.role) && roster.length === 0;
    }

    const buildPower =
      (bondStrength >= 85 ? 1.8 : bondStrength >= 70 ? 1.0 : 0.4) +
      (roster.some((r) => r.bloodOathActive) ? 1.2 : 0);

    // Prevent starting-year parents from overshadowing specialized combat/tech/Force gear
    const contextFitBonus =
      context === 'personal_civic'
        ? 14
        : context === 'political_diplomacy'
          ? 8
          : onlyParentFallback
            ? -8
            : 2;

    return {
      sourceName: chosenName,
      allyRole: chosenRole,
      buildPower,
      contextFitBonus,
    };
  }

  if (requirementType === 'underworld_rank') {
    const isSyndicateFaction = [
      'hutt_cartel',
      'black_sun',
      'pyke_syndicate',
      'crimson_dawn',
      'bounty_hunters_guild',
    ].includes(character.factionId);
    const routesControlled = character.underworldNetwork?.routesControlledCount ?? 0;
    const hasSyndicateRank =
      character.age >= AGE_GATES.ADULT_ROUTINES && (isSyndicateFaction || routesControlled > 0);
    if (!hasSyndicateRank) return null;

    const fac = catalog.factions.find((f) => f.id === character.factionId);
    const sourceName = isSyndicateFaction
      ? `${fac?.shortName ?? fac?.name ?? humanizeCatalogId(character.factionId)} Cipher`
      : `Shadow Route Syndicate (${routesControlled} Routes)`;

    const buildPower =
      (isSyndicateFaction ? 1.3 : 0.7) +
      Math.min(3, routesControlled * 0.7) +
      ((character.crimeNotoriety ?? 0) >= 40 ? 0.8 : 0);

    return {
      sourceName,
      allyRole: 'Syndicate Contact',
      buildPower,
      contextFitBonus:
        context === 'underworld_commerce' ? 14 : context === 'political_diplomacy' ? 5 : 2,
    };
  }

  return null;
}

/**
 * FTL-style Build-Reactive Blue Options: dynamically inspects both the event's
 * situational context (category + title + prompt) AND the character's specific
 * ships, droids, Force powers, Beskar armor, allies, rank, and syndicate ties.
 */
export function getBlueOptionsForEvent(
  character: CharacterState,
  event: Pick<EventData, 'id' | 'title' | 'prompt' | 'category'>,
  catalog: GameCatalog
): BlueOptionMatch[] {
  const context = classifyBlueEventContext(event);
  const planetName =
    catalog.planets?.find((p) => p.id === character.currentPlanetId)?.name ??
    humanizeCatalogId(character.currentPlanetId || character.homeworld || 'the sector');
  const fac = catalog.factions.find((f) => f.id === character.factionId);
  const factionName = fac?.shortName ?? fac?.name ?? humanizeCatalogId(character.factionId);

  const rankTier = Math.max(1, Math.min(20, character.highestRankTier ?? 1));
  const categoryStakesMult =
    event.category === 'galactic'
      ? 1.24
      : event.category === 'underworld'
        ? 1.2
        : event.category === 'career' || event.category === 'faction'
          ? 1.08
          : event.category === 'force'
            ? 0.96
            : 0.84;

  const relevantStatByContext: Record<BlueEventContext, number> = {
    combat_blockade: character.stats.combat ?? 50,
    political_diplomacy: character.stats.charisma ?? 50,
    tech_engineering: character.stats.intellect ?? 50,
    underworld_commerce: Math.round(((character.stats.charisma ?? 50) + (character.stats.intellect ?? 50)) / 2),
    force_mystic: Math.max(character.forceLevel ?? 0, character.stats.intellect ?? 50),
    personal_civic: Math.round(((character.stats.morale ?? 50) + (character.stats.charisma ?? 50)) / 2),
  };
  const contextStatBonus = Math.max(0, relevantStatByContext[context] - 40) / 160; // up to ~+0.375
  const rankBonusMult = Math.min(0.45, (rankTier - 1) * 0.035);

  const scoredMatches: Array<{ match: BlueOptionMatch; score: number }> = [];

  for (const tpl of DATA.blueOptionTemplates) {
    const resolved = resolveBlueCapabilitySource(tpl.requirementType, character, catalog, context);
    if (!resolved) continue;

    const variant = tpl.variants?.[context];
    const seed = hashSeedValue(`${event.id}|${event.title}|${tpl.id}|${context}`);
    const eventCreditsVariance = 0.9 + ((seed % 21) / 100); // 0.90 .. 1.10 deterministic spread per event
    const eventRepVariance = seed % 3 === 0 ? 1 : 0;

    const buildScaleMult = 1 + contextStatBonus + rankBonusMult + Math.min(0.45, resolved.buildPower * 0.08);
    const rawCredits =
      tpl.creditsBonus *
      (variant?.creditsMult ?? 1.0) *
      categoryStakesMult *
      buildScaleMult *
      eventCreditsVariance;
    const creditsBonus = Math.max(250, Math.round(rawCredits / 25) * 25);

    const repScale = 1 + Math.min(0.45, resolved.buildPower * 0.08 + rankBonusMult * 0.6);
    const repBonus = Math.max(
      2,
      Math.round(tpl.repBonus * (variant?.repMult ?? 1.0) * repScale) + eventRepVariance
    );

    const stressDelta = clamp(
      tpl.stressDelta +
        (variant?.stressOffset ?? 0) -
        (resolved.buildPower >= 3 ? 1 : 0),
      -12,
      -1
    );

    const tokens = {
      source: resolved.sourceName,
      eventTitle: event.title,
      planet: planetName,
      faction: factionName,
      allyRole: resolved.allyRole,
    };

    const badge = variant?.badge ?? tpl.badge;
    const label = interpolateBlueTemplate(variant?.label ?? tpl.label, tokens);
    const description = interpolateBlueTemplate(variant?.description ?? tpl.description, tokens);
    const outcomeSummary = variant?.outcomeSummary
      ? interpolateBlueTemplate(variant.outcomeSummary, tokens)
      : description;
    const clockBreakthrough = variant?.clockBreakthrough ?? tpl.clockBreakthrough;

    const relevanceScore =
      (variant?.relevanceBoost ?? 15) +
      resolved.contextFitBonus +
      resolved.buildPower * 2.5 +
      ((seed % 7) * 0.15);

    scoredMatches.push({
      score: relevanceScore,
      match: {
        id: `${tpl.id}_${context}`,
        badge,
        label,
        description,
        sourceName: resolved.sourceName,
        creditsBonus,
        repBonus,
        clockBreakthrough,
        stressDelta,
        context,
        contextLabel: BLUE_CONTEXT_LABELS[context],
        outcomeSummary,
      },
    });
  }

  scoredMatches.sort((a, b) => b.score - a.score);
  return scoredMatches.slice(0, 2).map((entry) => entry.match);
}

export function resolveBlueOption(
  character: CharacterState,
  event: EventData,
  blueOption: BlueOptionMatch
): { state: CharacterState; outcomeMessage: string } {
  const sys = ensureChronicleSystems(character);
  const nextCredits = character.credits + blueOption.creditsBonus;
  let nextState: CharacterState = {
    ...character,
    credits: nextCredits,
    peakCredits: Math.max(character.peakCredits, nextCredits),
    factionRep: {
      ...character.factionRep,
      [character.factionId]: clamp(
        (character.factionRep[character.factionId] ?? 0) + blueOption.repBonus,
        -100,
        100
      ),
    },
    pendingEventId: null,
    pendingProceduralEvent: null,
    chronicleSystems: {
      ...sys,
      blueOptionsUsedCount: sys.blueOptionsUsedCount + 1,
    },
  };

  nextState = applyCreedStress(nextState, blueOption.stressDelta, `Blue Option (${blueOption.badge})`).state;
  const clockRes = advanceProgressClock(
    nextState,
    blueOption.clockBreakthrough,
    blueOption.clockBreakthrough === 'threat' ? -2 : 2,
    `Blue Option: ${blueOption.badge}`
  );
  nextState = clockRes.state;

  const narrative = blueOption.outcomeSummary ?? blueOption.description;
  const outcomeMessage = `[${blueOption.badge} · ${blueOption.sourceName}] ${narrative} (+${blueOption.creditsBonus.toLocaleString()} cr, +${blueOption.repBonus} Rep, ${clockRes.summary}).`;
  nextState = {
    ...nextState,
    chronicle: [
      makeChronicleEntry(
        nextState,
        'blue',
        'event',
        `${event.title} (${blueOption.badge})`,
        outcomeMessage
      ),
      ...nextState.chronicle,
    ].slice(0, 220),
  };

  return { state: nextState, outcomeMessage };
}

/**
 * Blades in the Dark / Disco Elysium Fail-Forward complication handler:
 * When a standard event stat check fails, convert a flat dead-end into a meaningful
 * dramatic complication that advances the story without destroying core player gear.
 */
export function applyFailForwardComplication(
  character: CharacterState,
  eventTitle: string,
  failedStat: string
): { state: CharacterState; note: string } {
  const sys = ensureChronicleSystems(character);
  let nextState: CharacterState = {
    ...character,
    stats: {
      ...character.stats,
      intellect: clamp(character.stats.intellect + 1, 0, 100),
    },
    chronicleSystems: {
      ...sys,
      failForwardCount: sys.failForwardCount + 1,
    },
  };

  const clockRes = advanceProgressClock(nextState, 'threat', 1, `Fail-Forward (${eventTitle})`);
  nextState = clockRes.state;
  const note = `Fail-Forward Complication (${failedStat}): You still salvage vital leverage (+1 Intellect), while ${clockRes.summary}.`;
  return { state: nextState, note };
}

export function setGalacticDirectorProfile(
  character: CharacterState,
  profileId: GalacticDirectorProfileId
): CharacterState {
  const sys = ensureChronicleSystems(character);
  return {
    ...character,
    chronicleSystems: {
      ...sys,
      directorProfileId: profileId,
    },
  };
}

/**
 * Starsector-inspired Operational Logistics, Combat Readiness, and Peacetime Mothballing.
 */
export function getFleetLogisticsReport(character: CharacterState): FleetLogisticsReport {
  const sys = ensureChronicleSystems(character);
  const fleet = character.fleetCommand;
  const activeWarships =
    (fleet?.hullId ? 1 : 0) + (fleet?.escortShips?.length ?? 0);
  const activeSquadrons = fleet?.wingmenCount ?? 0;

  const inFamilyTrust = character.age < AGE_GATES.FLEET_COMMAND;
  const fleetAgg = fleet ? computeFleetAggregateModifiers(character) : null;
  const baseAnnualUpkeep = inFamilyTrust
    ? 0
    : fleetAgg
      ? fleetAgg.netAnnualFleetUpkeep
      : activeWarships * 2800 + activeSquadrons * 650;

  const mothballed = sys.fleetLogistics.mothballed && activeWarships + activeSquadrons > 0;
  const effectiveAnnualUpkeep = inFamilyTrust
    ? 0
    : mothballed
      ? Math.round(baseAnnualUpkeep * 0.15)
      : baseAnnualUpkeep;

  const combatReadiness = clamp(
    fleet ? Math.min(sys.fleetLogistics.combatReadiness, fleet.readiness ?? 100) : sys.fleetLogistics.combatReadiness,
    0,
    100
  );
  const mobilizationCost = Math.max(1200, Math.round(baseAnnualUpkeep * 0.45));
  const missingCr = Math.max(0, 100 - combatReadiness);
  const refitToFullCost = Math.round(missingCr * (45 + activeWarships * 30));

  const readinessLabel: FleetLogisticsReport['readinessLabel'] = mothballed
    ? 'Mothballed'
    : combatReadiness >= 75
      ? 'Combat Ready'
      : combatReadiness >= 40
        ? 'Degraded'
        : 'Low Readiness';

  return {
    combatReadiness,
    mothballed,
    activeWarships,
    activeSquadrons,
    baseAnnualUpkeep,
    effectiveAnnualUpkeep,
    mobilizationCost,
    refitToFullCost,
    readinessLabel,
  };
}

export function toggleFleetMothball(character: CharacterState): {
  state: CharacterState;
  success: boolean;
  message: string;
} {
  const fleetGate = checkFleetCommandAccess(character.age);
  if (!fleetGate.allowed) {
    return {
      state: character,
      success: false,
      message: fleetGate.reason ?? `Requires Age ${AGE_GATES.FLEET_COMMAND}+ to manage fleet drydock.`,
    };
  }
  const sys = ensureChronicleSystems(character);
  const report = getFleetLogisticsReport(character);
  if (report.activeWarships + report.activeSquadrons === 0) {
    return {
      state: character,
      success: false,
      message: 'Commission a flagship or squadron first before using Orbital Drydock.',
    };
  }

  if (!report.mothballed) {
    const saved = report.baseAnnualUpkeep - Math.round(report.baseAnnualUpkeep * 0.15);
    return {
      state: {
        ...character,
        chronicleSystems: {
          ...sys,
          fleetLogistics: {
            ...sys.fleetLogistics,
            mothballed: true,
          },
        },
        chronicle: [
          makeChronicleEntry(
            character,
            'mothball',
            'career',
            'Fleet Mothballed in Orbital Drydock',
            `Slashed fleet upkeep by 85% (saving ${saved.toLocaleString()} cr/yr) while flying your nimble personal vessel.`
          ),
          ...character.chronicle,
        ].slice(0, 220),
      },
      success: true,
      message: `Capital fleet mothballed in orbital drydock (-85% annual upkeep, saving ${saved.toLocaleString()} cr/yr).`,
    };
  }

  if (character.credits < report.mobilizationCost) {
    return {
      state: character,
      success: false,
      message: `Mobilization requires ${report.mobilizationCost.toLocaleString()} cr to re-crew and fuel capital hulls.`,
    };
  }

  return {
    state: {
      ...character,
      credits: character.credits - report.mobilizationCost,
      fleetCommand: character.fleetCommand
        ? { ...character.fleetCommand, readiness: 100 }
        : character.fleetCommand,
      chronicleSystems: {
        ...sys,
        fleetLogistics: {
          ...sys.fleetLogistics,
          mothballed: false,
          combatReadiness: 100,
          lastMobilizedYear: character.currentYear,
        },
      },
      chronicle: [
        makeChronicleEntry(
          character,
          'mobilize',
          'career',
          'Fleet Mobilized From Drydock',
          `Paid ${report.mobilizationCost.toLocaleString()} cr mobilization refit — Combat Readiness restored to 100%.`
        ),
        ...character.chronicle,
      ].slice(0, 220),
    },
    success: true,
    message: `Fleet mobilized for ${report.mobilizationCost.toLocaleString()} cr. Combat Readiness restored to 100%.`,
  };
}

export function restoreFleetCombatReadiness(character: CharacterState): {
  state: CharacterState;
  success: boolean;
  message: string;
} {
  const fleetGate = checkFleetCommandAccess(character.age);
  if (!fleetGate.allowed) {
    return {
      state: character,
      success: false,
      message: fleetGate.reason ?? `Requires Age ${AGE_GATES.FLEET_COMMAND}+ for fleet drydock refits.`,
    };
  }
  const sys = ensureChronicleSystems(character);
  const report = getFleetLogisticsReport(character);
  if (report.combatReadiness >= 100) {
    return { state: character, success: false, message: 'Fleet Combat Readiness is already at 100%.' };
  }
  if (character.credits < report.refitToFullCost) {
    return {
      state: character,
      success: false,
      message: `Full refit requires ${report.refitToFullCost.toLocaleString()} cr.`,
    };
  }

  return {
    state: {
      ...character,
      credits: character.credits - report.refitToFullCost,
      fleetCommand: character.fleetCommand
        ? { ...character.fleetCommand, readiness: 100 }
        : character.fleetCommand,
      chronicleSystems: {
        ...sys,
        fleetLogistics: {
          ...sys.fleetLogistics,
          combatReadiness: 100,
        },
      },
    },
    success: true,
    message: `Fleet refitted for ${report.refitToFullCost.toLocaleString()} cr. Combat Readiness is 100%.`,
  };
}

/**
 * Wildermyth-inspired Nemesis & Companion Memory Ledger (4-6 prominent Star NPCs).
 */
export function recordNemesisEncounter(
  character: CharacterState,
  rivalName: string,
  factionId: string,
  tagId: string
): CharacterState {
  const sys = ensureChronicleSystems(character);
  const tagDef = DATA.nemesisTags.find((t) => t.id === tagId) ?? DATA.nemesisTags[0];
  const existingIdx = sys.nemesisLedger.findIndex(
    (n) => n.name.toLowerCase() === rivalName.toLowerCase()
  );

  const ledger = [...sys.nemesisLedger];
  if (existingIdx !== -1) {
    const prev = ledger[existingIdx];
    const tags = prev.tags.includes(tagDef.label) ? prev.tags : [...prev.tags, tagDef.label];
    ledger[existingIdx] = {
      ...prev,
      tags: tags.slice(-4),
      encounters: prev.encounters + 1,
      lastSeenYear: character.currentYear,
      adaptationNote: tagDef.adaptation,
    };
  } else {
    ledger.unshift({
      id: `nem_${rivalName.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`,
      name: rivalName,
      factionId,
      tags: [tagDef.label],
      encounters: 1,
      lastSeenYear: character.currentYear,
      adaptationNote: tagDef.adaptation,
    });
  }

  return {
    ...character,
    chronicleSystems: {
      ...sys,
      nemesisLedger: ledger.slice(0, 6),
    },
  };
}

export function adoptTransformationArc(
  character: CharacterState,
  arcId: string
): { state: CharacterState; success: boolean; message: string } {
  if (!character.alive) {
    return { state: character, success: false, message: 'Character is deceased.' };
  }
  if (character.age < AGE_GATES.ADULT_ROUTINES) {
    return {
      state: character,
      success: false,
      message: `Transformation Arcs unlock at Age ${AGE_GATES.ADULT_ROUTINES}+ (currently Age ${character.age}).`,
    };
  }
  const sys = ensureChronicleSystems(character);
  const arc = DATA.transformationArcs.find((a) => a.id === arcId);
  if (!arc) {
    return { state: character, success: false, message: 'Unknown transformation arc.' };
  }
  if (arc.id === 'force_echo_mark' && !character.forceSensitive) {
    return {
      state: character,
      success: false,
      message: `${arc.title} requires Force sensitivity.`,
    };
  }
  if (sys.scarsAndTransformations.some((s) => s.arcId === arcId)) {
    return { state: character, success: false, message: `${arc.title} is already etched into your legend.` };
  }

  const nextStats = { ...character.stats };
  if (arc.id === 'cybernetic_optic') {
    nextStats.intellect = clamp(nextStats.intellect + 5, 0, 100);
    nextStats.combat = clamp(nextStats.combat + 4, 0, 100);
  } else if (arc.id === 'beskar_graft') {
    nextStats.combat = clamp(nextStats.combat + 6, 0, 100);
  } else if (arc.id === 'command_scar') {
    nextStats.charisma = clamp(nextStats.charisma + 5, 0, 100);
  }

  const record: CharacterScarRecord = {
    id: `scar_${arc.id}_${character.currentYear}`,
    arcId: arc.id,
    title: arc.title,
    acquiredYear: character.currentYear,
    origin: arc.scarOrigin,
    bonusSummary: arc.bonusSummary,
  };

  return {
    state: {
      ...character,
      stats: nextStats,
      forceLevel:
        arc.id === 'force_echo_mark' && character.forceSensitive
          ? clamp(character.forceLevel + 6, 0, 100)
          : character.forceLevel,
      chronicleSystems: {
        ...sys,
        scarsAndTransformations: [record, ...sys.scarsAndTransformations].slice(0, 6),
      },
      chronicle: [
        makeChronicleEntry(
          character,
          'scar',
          'milestone',
          `Transformation Arc — ${arc.title}`,
          arc.bonusSummary
        ),
        ...character.chronicle,
      ].slice(0, 220),
    },
    success: true,
    message: `Claimed ${arc.title}: ${arc.bonusSummary}.`,
  };
}

export function getTransformationArcTemplates() {
  return DATA.transformationArcs;
}

export function getStarNpcsSummary(character: CharacterState): StarNpcProfile[] {
  const sys = ensureChronicleSystems(character);
  const stars: StarNpcProfile[] = [];

  // Pull up to 3 top living companions / close allies (non-decaying synergy tiers)
  const living = character.livingCompanions?.roster ?? [];
  for (const c of living.slice(0, 3)) {
    const label = c.companionId
      .replace(/^comp_/, '')
      .replace(/_/g, ' ')
      .replace(/\b\w/g, (ch) => ch.toUpperCase());
    stars.push({
      id: c.companionId,
      name: label,
      role: c.bloodOathActive ? 'Blood-Oath Companion' : 'Crew Companion',
      kind: 'ally',
      bondOrThreat: clamp(c.loyalty, 0, 100),
      synergyLabel: 'Unlocks Star Ally Blue Options & Flanking',
      tags: [c.bloodOathActive ? 'Blood Oath' : 'Trusted Crew', `Loyalty ${c.loyalty}%`],
    });
  }

  if (stars.length < 3) {
    const closeRels = [...character.relationships]
      .filter((r) => r.alive !== false)
      .sort((a, b) => b.affinity - a.affinity)
      .slice(0, 3 - stars.length);
    for (const r of closeRels) {
      stars.push({
        id: r.id,
        name: r.name,
        role: r.role,
        kind: 'ally',
        bondOrThreat: r.affinity,
        synergyLabel: r.affinity >= 60 ? 'Unlocks Star Ally Blue Options' : 'Growing Bond',
        tags: [r.role, `Affinity ${r.affinity}%`],
      });
    }
  }

  // Pull up to 3 persistent Nemeses from Memory Ledger or Shadow Rivals
  for (const nem of sys.nemesisLedger.slice(0, 3)) {
    stars.push({
      id: nem.id,
      name: nem.name,
      role: 'Recurring Nemesis',
      kind: 'nemesis',
      bondOrThreat: clamp(45 + nem.encounters * 15, 45, 100),
      synergyLabel: nem.adaptationNote,
      tags: nem.tags,
    });
  }

  if (stars.filter((s) => s.kind === 'nemesis').length === 0) {
    const rivals = character.shadowRivals?.rivals ?? [];
    for (const rv of rivals.slice(0, 2)) {
      stars.push({
        id: rv.id,
        name: rv.name,
        role: rv.title ?? 'Galactic Rival',
        kind: 'nemesis',
        bondOrThreat: 65,
        synergyLabel: 'Tracks your sector influence & bids against your faction',
        tags: [rv.factionId.replace(/_/g, ' '), `Tier ${rv.rankTier ?? 5}`],
      });
    }
  }

  return stars.slice(0, 6);
}

/**
 * Annual turn hook executed inside ageUpYear:
 * 1. Rolls fresh Annual Fate Dice (minimum floor of 2 dice)
 * 2. Advances the Galactic Director sawtooth pressure/relief curve
 * 3. Processes Fleet Logistics upkeep & Combat Readiness drift
 * 4. During Relief Years, cools Creed Stress & Threat pressure deliberately
 */
export function tickChronicleSystemsOnAgeUp(
  character: CharacterState,
  catalog: GameCatalog,
  rng: () => number = Math.random
): CharacterState {
  const sys = ensureChronicleSystems(character, catalog, rng);
  const profile = getGalacticDirectorProfile(sys.directorProfileId);

  // 1. Roll new Annual Fate Dice for the incoming year
  const freshDice = rollAnnualFateDice(character, rng);

  // 2. Compute Threat & Drama Budget from wealth, fleet power, heat, and active threat clock
  const wealthFactor = Math.min(25, Math.floor(character.credits / 18000));
  const fleetReport = getFleetLogisticsReport(character);
  const fleetFactor = fleetReport.mothballed ? 4 : Math.min(25, fleetReport.activeWarships * 7);
  const heatFactor = Math.round((character.galactic_heat ?? 0) * 0.35);
  const rawBudget = clamp(
    Math.round((15 + wealthFactor + fleetFactor + heatFactor) * profile.threatMultiplier),
    10,
    100
  );

  // Sawtooth cadence: 3-6 pressure years followed by 1-2 guaranteed Relief Years
  let nextPhase = sys.directorPhase;
  let nextConsecutivePressure = sys.consecutivePressureYears;
  let nextReliefRemaining = sys.reliefYearsRemaining;
  let stressCooling = 0;

  if (sys.directorPhase === 'relief') {
    nextReliefRemaining = Math.max(0, sys.reliefYearsRemaining - 1);
    stressCooling = -8;
    if (nextReliefRemaining === 0) {
      nextPhase = 'pressure';
      nextConsecutivePressure = 1;
    }
  } else {
    nextConsecutivePressure += 1;
    if (nextConsecutivePressure > profile.pressureYearsBeforeRelief) {
      nextPhase = 'relief';
      nextReliefRemaining = profile.reliefDurationYears;
      nextConsecutivePressure = 0;
      stressCooling = -6;
    }
  }

  // 3. Fleet Logistics annual upkeep & CR drift:
  // When character.fleetCommand exists, getAnnualSystems2To7Economy already deducted the mothball-aware
  // fleetUpkeep during ageUpYear — never double-charge here! Only record lastUpkeepPaid and drift CR.
  const inFamilyTrust = character.age < AGE_GATES.FLEET_COMMAND;
  const upkeepPaid = inFamilyTrust ? 0 : fleetReport.effectiveAnnualUpkeep;
  const extraUpkeepToDeduct =
    inFamilyTrust || character.fleetCommand ? 0 : Math.min(character.credits, upkeepPaid);
  const nextCredits = Math.max(0, character.credits - extraUpkeepToDeduct);
  const crDelta = inFamilyTrust || fleetReport.mothballed
    ? 0
    : nextPhase === 'relief'
      ? 6
      : fleetReport.activeWarships > 0
        ? -4
        : 0;
  const nextCr = clamp(sys.fleetLogistics.combatReadiness + crDelta, 20, 100);

  // 4. Gently advance the Galactic era clock every other pressure year so eras feel alive
  const nextStress = clamp(sys.creedStress + stressCooling, 0, 100);
  const nextStressTier = computeStressTier(nextStress);

  let nextState: CharacterState = {
    ...character,
    credits: nextCredits,
    chronicleSystems: {
      ...sys,
      fateDice: freshDice,
      fateDiceRolledYear: character.currentYear,
      creedStress: nextStress,
      stressTier: nextStressTier,
      directorPhase: nextPhase,
      consecutivePressureYears: nextConsecutivePressure,
      reliefYearsRemaining: nextReliefRemaining,
      threatBudget: rawBudget,
      fleetLogistics: {
        ...sys.fleetLogistics,
        combatReadiness: nextCr,
        lastUpkeepPaid: upkeepPaid,
      },
    },
  };

  if (nextPhase === 'pressure' && character.currentYear % 2 === 0) {
    nextState = advanceProgressClock(nextState, 'galactic', 1, 'Galactic Director Cycle').state;
  }

  // If entering a Relief Year, log a clean Chronicle beat so the player feels the breathing room
  if (sys.directorPhase === 'pressure' && nextPhase === 'relief') {
    nextState = {
      ...nextState,
      chronicle: [
        makeChronicleEntry(
          nextState,
          'relief',
          'milestone',
          `Relief Year — ${profile.name}`,
          'A calmer Relief Year opens across the sector (-6 Stress). Ideal time to train, bond with Star Allies, or mothball heavy fleets.'
        ),
        ...nextState.chronicle,
      ].slice(0, 220),
    };
  }

  return nextState;
}

/**
 * Dynasty Succession helper called by continueAsChild:
 * Preserves the player's chosen Galactic Director profile while giving the heir a fresh
 * personal chronicle state (0 Creed Stress, no Breaking Point, no inherited scars/nemeses,
 * and fresh un-mothballed fleet drydock readiness).
 */
export function buildInheritedChronicleSystemsForChild(
  parentState: CharacterState,
  childDraft: Pick<
    CharacterState,
    'eraId' | 'factionId' | 'currentYear' | 'age' | 'stats' | 'forceSensitive' | 'forceAlignment'
  >,
  catalog?: GameCatalog,
  rng: () => number = Math.random
): ChronicleSystemsState {
  const fresh = ensureChronicleSystems(
    {
      ...parentState,
      ...childDraft,
      chronicleSystems: undefined,
    },
    catalog,
    rng
  );
  const preservedDirector = parentState.chronicleSystems?.directorProfileId ?? fresh.directorProfileId;
  return {
    ...fresh,
    directorProfileId: preservedDirector,
    creedStress: 0,
    stressTier: 0,
    pendingBreakingPoint: false,
    scarsAndTransformations: [],
    nemesisLedger: [],
    blueOptionsUsedCount: 0,
    failForwardCount: 0,
    fleetLogistics: {
      combatReadiness: 100,
      mothballed: false,
      lastUpkeepPaid: 0,
      lastMobilizedYear: null,
    },
  };
}

