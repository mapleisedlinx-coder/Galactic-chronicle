import type { RngFn } from './enginePrimitives';
import type {
  CharacterState,
  LegacyHeirloomDef,
  OriginTraitDef,
  PlanetData,
  SpeciesDefinition,
  StatGrowthProfile,
  StatModifiers,
  TrainableStatKey,
} from './types';

export const ATTRIBUTE_HARD_MIN = 0;
export const ATTRIBUTE_HARD_MAX = 100;

function clampVal(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n));
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

interface AptitudeArchetypeDef {
  id: string;
  name: string;
  summary: string;
  weight: number;
  multiplierDeltas: Partial<Record<TrainableStatKey, number>>;
  capDeltas: Partial<Record<TrainableStatKey, number>>;
}

export const APTITUDE_ARCHETYPES: readonly AptitudeArchetypeDef[] = [
  {
    id: 'polymath_prodigy',
    name: 'Galactic Polymath',
    summary: 'Rare broad-spectrum brilliance across strategy, arms, and diplomacy',
    weight: 8,
    multiplierDeltas: { intellect: 0.16, combat: 0.11, charisma: 0.15, forceLevel: 0.12 },
    capDeltas: { intellect: 12, combat: 8, charisma: 11, forceLevel: 10 },
  },
  {
    id: 'tactical_savant',
    name: 'Tactical Savant',
    summary: 'Sharp battlefield instincts and steady martial conditioning',
    weight: 12,
    multiplierDeltas: { combat: 0.20, intellect: 0.08, charisma: -0.06, forceLevel: 0.03 },
    capDeltas: { combat: 13, intellect: 5, charisma: -5, forceLevel: 2 },
  },
  {
    id: 'silver_luminary',
    name: 'Silver-Tongued Luminary',
    summary: 'Natural magnetism in senate halls, cantinas, and command rooms',
    weight: 12,
    multiplierDeltas: { charisma: 0.21, intellect: 0.07, combat: -0.07, forceLevel: 0.03 },
    capDeltas: { charisma: 14, intellect: 4, combat: -6, forceLevel: 2 },
  },
  {
    id: 'master_scholar',
    name: 'Archive Prodigy',
    summary: 'Retains astrogation charts, engineering theory, and lore with ease',
    weight: 12,
    multiplierDeltas: { intellect: 0.21, charisma: 0.04, combat: -0.08, forceLevel: 0.07 },
    capDeltas: { intellect: 14, charisma: 3, combat: -6, forceLevel: 5 },
  },
  {
    id: 'force_conduit',
    name: 'Luminous Conduit',
    summary: 'Uncommonly open to living kyber currents and meditative focus',
    weight: 9,
    multiplierDeltas: { forceLevel: 0.22, intellect: 0.05, charisma: 0.05, combat: 0.03 },
    capDeltas: { forceLevel: 14, intellect: 4, charisma: 4, combat: 2 },
  },
  {
    id: 'hardscrabble_survivor',
    name: 'Hardscrabble Survivor',
    summary: 'Refined by adversity; fierce in a firefight, slower in formal salons',
    weight: 12,
    multiplierDeltas: { combat: 0.15, intellect: -0.04, charisma: -0.07, forceLevel: -0.03 },
    capDeltas: { combat: 10, intellect: -3, charisma: -5, forceLevel: -2 },
  },
  {
    id: 'balanced_generalist',
    name: 'Steady Generalist',
    summary: 'Even-keeled adaptability without extreme peaks or glaring blind spots',
    weight: 14,
    multiplierDeltas: { intellect: 0.03, combat: 0.03, charisma: 0.03, forceLevel: 0.03 },
    capDeltas: { intellect: 3, combat: 3, charisma: 3, forceLevel: 3 },
  },
  {
    id: 'obsessive_specialist',
    name: 'Obsessive Specialist',
    summary: 'Channels overwhelming drive into a singular discipline at others’ expense',
    weight: 11,
    multiplierDeltas: { intellect: 0.11, combat: -0.09, charisma: -0.08, forceLevel: 0.09 },
    capDeltas: { intellect: 11, combat: -7, charisma: -6, forceLevel: 8 },
  },
  {
    id: 'underdog_grinder',
    name: 'Stubborn Underdog',
    summary: 'Modest natural gifts — climbs slowly through sheer persistence',
    weight: 10,
    multiplierDeltas: { intellect: -0.10, combat: -0.07, charisma: -0.10, forceLevel: -0.07 },
    capDeltas: { intellect: -6, combat: -4, charisma: -6, forceLevel: -4 },
  },
];

interface UpbringingFactorDef {
  label: string;
  multiplierDeltas: Partial<Record<TrainableStatKey, number>>;
  capDeltas: Partial<Record<TrainableStatKey, number>>;
}

const UPBRINGING_FACTORS: readonly UpbringingFactorDef[] = [
  {
    label: 'Archive Holodisk Upbringing',
    multiplierDeltas: { intellect: 0.07, combat: -0.03 },
    capDeltas: { intellect: 4, combat: -2 },
  },
  {
    label: 'Starport Sparring Yards',
    multiplierDeltas: { combat: 0.07, charisma: -0.02 },
    capDeltas: { combat: 4, charisma: -1 },
  },
  {
    label: 'Merchant Guild Parlor',
    multiplierDeltas: { charisma: 0.07, intellect: 0.03 },
    capDeltas: { charisma: 4, intellect: 2 },
  },
  {
    label: 'Force Leyline Convergence',
    multiplierDeltas: { forceLevel: 0.08, intellect: 0.03 },
    capDeltas: { forceLevel: 5, intellect: 2 },
  },
  {
    label: 'Hyperlane Spacer Crew',
    multiplierDeltas: { combat: 0.04, intellect: 0.04 },
    capDeltas: { combat: 3, intellect: 3 },
  },
  {
    label: 'Diplomatic Envoy Household',
    multiplierDeltas: { charisma: 0.06, combat: -0.03 },
    capDeltas: { charisma: 4, combat: -2 },
  },
  {
    label: 'Moisture Farm Frontier Grit',
    multiplierDeltas: { combat: 0.04, intellect: -0.02, charisma: -0.02 },
    capDeltas: { combat: 3, intellect: -1, charisma: -1 },
  },
  {
    label: 'Uncharted Wilds Temperament',
    multiplierDeltas: { forceLevel: 0.05, combat: 0.04 },
    capDeltas: { forceLevel: 3, combat: 2 },
  },
];

export interface RollStatProfileInput {
  species: SpeciesDefinition;
  origin: OriginTraitDef | null;
  homePlanet: PlanetData | null;
  heirloom: LegacyHeirloomDef | null;
  forceSensitive: boolean;
  parentProfile?: StatGrowthProfile | null;
  rng?: RngFn;
}

const TRAINABLE_KEYS: readonly TrainableStatKey[] = [
  'intellect',
  'combat',
  'charisma',
  'forceLevel',
];

function pickWeightedArchetype(rng: RngFn, forceSensitive: boolean): AptitudeArchetypeDef {
  const pool = forceSensitive
    ? APTITUDE_ARCHETYPES
    : APTITUDE_ARCHETYPES.filter((a) => a.id !== 'force_conduit');
  const totalWeight = pool.reduce((sum, a) => sum + a.weight, 0);
  let roll = rng() * totalWeight;
  for (const item of pool) {
    roll -= item.weight;
    if (roll <= 0) return item;
  }
  return pool[pool.length - 1];
}

export function rollStatGrowthProfile(input: RollStatProfileInput): StatGrowthProfile {
  const rng = input.rng ?? Math.random;
  const archetype = pickWeightedArchetype(rng, input.forceSensitive);
  const upbringing =
    UPBRINGING_FACTORS[Math.floor(rng() * UPBRINGING_FACTORS.length) % UPBRINGING_FACTORS.length] ??
    UPBRINGING_FACTORS[0];

  // For Obsessive Specialist, randomize which stat gets the spotlight peak so every run varies
  const primaryStats: TrainableStatKey[] = input.forceSensitive
    ? ['intellect', 'combat', 'charisma', 'forceLevel']
    : ['intellect', 'combat', 'charisma'];
  const specialistFocus = primaryStats[Math.floor(rng() * primaryStats.length) % primaryStats.length];

  const multipliers: Record<TrainableStatKey, number> = {
    intellect: 0.58,
    combat: 0.58,
    charisma: 0.58,
    forceLevel: 0.58,
  };
  const caps: Record<TrainableStatKey, number> = {
    intellect: 78,
    combat: 78,
    charisma: 78,
    forceLevel: 76,
  };

  const regionLower = (input.homePlanet?.region ?? '').toLowerCase();
  const isCoreOrInner = regionLower.includes('core') || regionLower.includes('inner');
  const isFrontier =
    regionLower.includes('outer') || regionLower.includes('wild') || regionLower.includes('unknown');
  const isNexus = Boolean(input.homePlanet?.force_nexus);

  for (const key of TRAINABLE_KEYS) {
    // 1) Independent bell-curve genetic variance (calibrated for multi-decade progression)
    const bell = (rng() + rng()) / 2 - 0.5;
    const capBell = (rng() + rng()) / 2 - 0.5;
    let mult = 0.58 + bell * 0.34;
    let cap = 78 + Math.round(capBell * 24);

    // 2) Archetype roll
    if (archetype.id === 'obsessive_specialist') {
      if (key === specialistFocus) {
        mult += 0.25;
        cap += 15;
      } else {
        mult -= 0.10;
        cap -= 6;
      }
    } else {
      mult += archetype.multiplierDeltas[key] ?? 0;
      cap += archetype.capDeltas[key] ?? 0;
    }

    // 3) Upbringing quirk
    mult += upbringing.multiplierDeltas[key] ?? 0;
    cap += upbringing.capDeltas[key] ?? 0;

    // 4) Species modifiers
    const speciesMod = input.species.statModifiers[key] ?? 0;
    mult += speciesMod * 0.018;
    cap += Math.round(speciesMod * 1.4);
    if (key === 'forceLevel') {
      mult += (input.species.forceAffinityBonus ?? 0) * 0.5;
      cap += Math.round((input.species.forceAffinityBonus ?? 0) * 35);
    }

    // 5) Origin traits
    if (input.origin) {
      const originMod = input.origin.statBonuses[key] ?? 0;
      mult += originMod * 0.016;
      cap += Math.round(originMod * 1.3);
      if (key === 'forceLevel') {
        mult += (input.origin.forceAffinityBonus ?? 0) * 0.45;
        cap += Math.round((input.origin.forceAffinityBonus ?? 0) * 28);
      }
    }

    // 6) Homeworld environment
    if (isCoreOrInner && (key === 'intellect' || key === 'charisma')) {
      mult += 0.04;
      cap += 2;
    }
    if (isFrontier && key === 'combat') {
      mult += 0.05;
      cap += 3;
    }
    if (isNexus && key === 'forceLevel') {
      mult += 0.09;
      cap += 5;
    }

    // 7) Dynasty Heirloom influence
    if (input.heirloom) {
      const hMod = input.heirloom.statBonuses[key] ?? 0;
      mult += hMod * 0.014;
      cap += hMod;
    }

    // 8) Generational echo if continuing as child
    if (input.parentProfile) {
      const parentMult = input.parentProfile.growthMultipliers[key] ?? 0.58;
      const parentCap = input.parentProfile.caps[key] ?? 80;
      mult += (parentMult - 0.58) * 0.22;
      cap += Math.round((parentCap - 80) * 0.22);
    }

    multipliers[key] = round2(clampVal(mult, 0.25, 1.15));
    caps[key] = clampVal(Math.round(cap), 62, ATTRIBUTE_HARD_MAX);
  }

  // Ensure every character has at least one viable specialization avenue (best core stat cap >= 82)
  const coreKeys: Array<'intellect' | 'combat' | 'charisma'> = ['intellect', 'combat', 'charisma'];
  const bestCoreKey = coreKeys.reduce((best, k) => (caps[k] > caps[best] ? k : best), 'intellect');
  if (caps[bestCoreKey] < 82) {
    caps[bestCoreKey] = 82;
    multipliers[bestCoreKey] = Math.max(multipliers[bestCoreKey], 0.65);
  }

  const factors: string[] = [
    `Species: ${input.species.name}`,
    input.origin ? `Origin: ${input.origin.name}` : 'Origin: Uncharted Birth',
    input.homePlanet
      ? `World: ${input.homePlanet.name} (${input.homePlanet.region}${isNexus ? ', Force Nexus' : ''})`
      : 'World: Galactic Nomad',
    `Upbringing: ${upbringing.label}`,
  ];
  if (input.heirloom) {
    factors.push(`Heirloom: ${input.heirloom.name}`);
  }
  if (input.parentProfile) {
    factors.push(`Dynasty Echo: Inherited aptitude variance`);
  }

  return {
    archetypeId: archetype.id,
    archetypeName: archetype.name,
    archetypeSummary: archetype.summary,
    upbringingTrait: upbringing.label,
    growthMultipliers: multipliers,
    caps,
    factors,
  };
}

const DEFAULT_FALLBACK_PROFILE: StatGrowthProfile = {
  archetypeId: 'balanced_generalist',
  archetypeName: 'Steady Generalist',
  archetypeSummary: 'Standard galactic baseline aptitude',
  upbringingTrait: 'Standard Citizen Upbringing',
  growthMultipliers: {
    intellect: 0.6,
    combat: 0.6,
    charisma: 0.6,
    forceLevel: 0.6,
  },
  caps: {
    intellect: ATTRIBUTE_HARD_MAX,
    combat: ATTRIBUTE_HARD_MAX,
    charisma: ATTRIBUTE_HARD_MAX,
    forceLevel: ATTRIBUTE_HARD_MAX,
  },
  factors: ['Legacy Chronicle Baseline'],
};

export function getEffectiveStatProfile(state: CharacterState): StatGrowthProfile {
  return state.statProfile ?? DEFAULT_FALLBACK_PROFILE;
}

const LOADOUT_CAP_MODIFIERS: Record<string, Partial<Record<TrainableStatKey, number>>> = {
  gear_westar_pistols: { combat: 2 },
  gear_darksaber_vibroblade: { combat: 4 },
  gear_beskar_cuirass: { combat: 3 },
  gear_senatorial_robes: { charisma: 4 },
  cyber_combat_reflex: { combat: 6, forceLevel: -5 },
  cyber_aj6_cognitive: { intellect: 7, charisma: -3, forceLevel: -6 },
  cyber_synth_chassis: { combat: 8, intellect: 3, forceLevel: -10 },
  kyber_ilum_blue: { forceLevel: 5, combat: 2 },
  kyber_corusca_crimson: { forceLevel: 6, combat: 3, charisma: -2 },
  kyber_solari_relic: { forceLevel: 7, intellect: 3 },
};

export function getDynamicCapAdjustment(
  state: CharacterState,
  stat: TrainableStatKey
): number {
  let delta = state.mentorship?.capBreakthroughs?.[stat] ?? 0;

  if (state.stronghold) {
    const archiveLv = state.stronghold.wingLevels?.holocron_archive ?? 0;
    const hangarLv = state.stronghold.wingLevels?.orbital_hangar ?? 0;
    if (stat === 'intellect' || stat === 'forceLevel') {
      delta += archiveLv * 2;
    } else if (stat === 'combat') {
      delta += hangarLv * 2;
    }
  }

  for (const itemId of Object.values(state.loadout?.equippedBySlot ?? {})) {
    if (!itemId) continue;
    delta += LOADOUT_CAP_MODIFIERS[itemId]?.[stat] ?? 0;
  }

  return delta;
}

/**
 * Returns the strict hard ceiling for a trainable attribute, combining the character's
 * personal StatGrowthProfile ceiling + dynamic breakthroughs/loadout adjustments,
 * strictly clamped to [50, ATTRIBUTE_HARD_MAX (100)].
 */
export function getEffectiveAttributeCap(
  state: CharacterState,
  stat: TrainableStatKey
): number {
  const profile = getEffectiveStatProfile(state);
  const baseCap = profile.caps[stat] ?? ATTRIBUTE_HARD_MAX;
  const dynamicAdj = state.statProfile ? getDynamicCapAdjustment(state, stat) : 0;
  return clampVal(Math.round(baseCap + dynamicAdj), 50, ATTRIBUTE_HARD_MAX);
}

/**
 * Computes effective growth efficiency for a positive stat delta, combining:
 * - Character's innate growth multiplier (calibrated for multi-decade mastery)
 * - 4-tier diminishing returns curve (Foundational 0-35%, Journeyman 35-60%, Veteran 60-80%, Grandmaster 80-100%)
 * - Annual per-stat training fatigue (throttles single-year stat spamming)
 * - Age maturity curve (physical Combat tapers later in life; mental stats peak in mid-career)
 * - Strict hard-cap boundary (`min(100, effectiveCap)`)
 */
export function getStatGrowthEfficiency(
  state: CharacterState,
  stat: TrainableStatKey
): {
  multiplier: number;
  baseMultiplier: number;
  diminishingFactor: number;
  fatigueFactor: number;
  ageFactor: number;
  cap: number;
  atCap: boolean;
  nextPointProgress: number;
} {
  const profile = getEffectiveStatProfile(state);
  const cap = getEffectiveAttributeCap(state, stat);
  const baseMultiplier = clampVal(profile.growthMultipliers[stat] ?? 0.6, 0.25, 1.85);
  const current =
    stat === 'forceLevel' ? state.forceLevel : state.stats[stat];
  const rawProgress = clampVal(state.statProgress?.[stat] ?? 0, 0, 0.99);

  if (current >= cap) {
    return {
      multiplier: 0,
      baseMultiplier,
      diminishingFactor: 0,
      fatigueFactor: 0,
      ageFactor: 1,
      cap,
      atCap: true,
      nextPointProgress: 0,
    };
  }

  const ratio = cap > 0 ? current / cap : 1;
  let diminishingFactor = 1.0;
  if (ratio >= 0.8) {
    // Grandmaster tier (80% -> 100% of cap): steep multi-decade taper (0.24 -> 0.08)
    const t = clampVal((ratio - 0.8) / 0.2, 0, 1);
    diminishingFactor = 0.24 - t * 0.16;
  } else if (ratio >= 0.6) {
    // Veteran tier (60% -> 80% of cap): substantial taper (0.52 -> 0.24)
    const t = clampVal((ratio - 0.6) / 0.2, 0, 1);
    diminishingFactor = 0.52 - t * 0.28;
  } else if (ratio >= 0.35) {
    // Journeyman tier (35% -> 60% of cap): smooth taper (1.00 -> 0.52)
    const t = clampVal((ratio - 0.35) / 0.25, 0, 1);
    diminishingFactor = 1.0 - t * 0.48;
  }

  const gainedThisYear = Math.max(0, state.annualStatGains?.[stat] ?? 0);
  let fatigueFactor = 1.0;
  if (gainedThisYear >= 4) {
    fatigueFactor = 0.3;
  } else if (gainedThisYear >= 2) {
    fatigueFactor = 0.55;
  }

  let ageFactor = 1.0;
  if (stat === 'combat') {
    if (state.age >= 65) ageFactor = 0.68;
    else if (state.age >= 45) ageFactor = 0.86;
  } else {
    if (state.age >= 65) ageFactor = 0.92;
    else if (state.age >= 45) ageFactor = 1.04;
  }

  return {
    multiplier: round2(baseMultiplier * diminishingFactor * fatigueFactor * ageFactor),
    baseMultiplier,
    diminishingFactor: round2(diminishingFactor),
    fatigueFactor,
    ageFactor,
    cap,
    atCap: false,
    nextPointProgress: round2(rawProgress),
  };
}

export interface AppliedStatResult {
  stats: CharacterState['stats'];
  forceLevel: number;
  forceAlignment: number;
  statProgress: Partial<Record<TrainableStatKey, number>>;
  annualStatGains: Partial<Record<TrainableStatKey, number>>;
  applied: {
    health: number;
    morale: number;
    intellect: number;
    combat: number;
    charisma: number;
    forceLevel: number;
  };
}

/**
 * Applies StatModifiers to a character while honoring their rolled StatGrowthProfile,
 * 4-tier diminishing returns, annual single-stat training fatigue, fractional XP progress carry-over,
 * and strict hard caps (`0..100` and `<= effectiveCap`).
 */
export function applyScaledStatMods(
  state: CharacterState,
  mods?: StatModifiers,
  forceAlignmentDelta = 0,
  options?: { minHealth?: number }
): AppliedStatResult {
  const m = mods ?? {};
  const minHealth = options?.minHealth ?? ATTRIBUTE_HARD_MIN;

  const nextHealth = clampVal(
    state.stats.health + (m.health ?? 0),
    minHealth,
    ATTRIBUTE_HARD_MAX
  );
  const nextMorale = clampVal(
    state.stats.morale + (m.morale ?? 0),
    ATTRIBUTE_HARD_MIN,
    ATTRIBUTE_HARD_MAX
  );

  const nextProgress: Partial<Record<TrainableStatKey, number>> = {
    ...(state.statProgress ?? {}),
  };
  const nextAnnualGains: Partial<Record<TrainableStatKey, number>> = {
    ...(state.annualStatGains ?? {}),
  };

  const resolveTrainable = (
    stat: TrainableStatKey,
    currentVal: number,
    rawDelta: number
  ): number => {
    const eff = getStatGrowthEfficiency(state, stat);
    const hardCap = Math.min(ATTRIBUTE_HARD_MAX, eff.cap);
    const clampedCurrent = clampVal(currentVal, ATTRIBUTE_HARD_MIN, hardCap);

    if (!rawDelta) {
      if (clampedCurrent >= hardCap) {
        nextProgress[stat] = 0;
      }
      return clampedCurrent;
    }

    if (rawDelta < 0) {
      return clampVal(clampedCurrent + rawDelta, ATTRIBUTE_HARD_MIN, hardCap);
    }

    if (clampedCurrent >= hardCap) {
      nextProgress[stat] = 0;
      return hardCap;
    }

    // Even synthetic states without a rolled statProfile still enforce hard cap [0, 100] and slower baseline pacing
    if (!state.statProfile) {
      const scaledFallback = (nextProgress[stat] ?? 0) + rawDelta * eff.multiplier;
      const wholeGain = Math.floor(scaledFallback + 1e-9);
      const remainder = Math.max(0, scaledFallback - wholeGain);
      const cappedVal = Math.min(hardCap, clampedCurrent + wholeGain);
      const actualGain = Math.max(0, cappedVal - clampedCurrent);
      if (actualGain > 0) {
        nextAnnualGains[stat] = (nextAnnualGains[stat] ?? 0) + actualGain;
      }
      nextProgress[stat] = cappedVal >= hardCap ? 0 : round2(remainder);
      return cappedVal;
    }

    const total = (nextProgress[stat] ?? 0) + rawDelta * eff.multiplier;
    const wholeGain = Math.floor(total + 1e-9);
    const remainder = Math.max(0, total - wholeGain);
    const cappedVal = Math.min(hardCap, clampedCurrent + wholeGain);
    const actualGain = Math.max(0, cappedVal - clampedCurrent);
    if (actualGain > 0) {
      nextAnnualGains[stat] = (nextAnnualGains[stat] ?? 0) + actualGain;
    }
    nextProgress[stat] = cappedVal >= hardCap ? 0 : round2(remainder);
    return cappedVal;
  };

  const nextIntellect = resolveTrainable('intellect', state.stats.intellect, m.intellect ?? 0);
  const nextCombat = resolveTrainable('combat', state.stats.combat, m.combat ?? 0);
  const nextCharisma = resolveTrainable('charisma', state.stats.charisma, m.charisma ?? 0);
  const nextForceLevel = state.forceSensitive
    ? resolveTrainable('forceLevel', state.forceLevel, m.forceLevel ?? 0)
    : 0;
  const nextForceAlignment = state.forceSensitive
    ? clampVal(state.forceAlignment + (m.forceAlignment ?? 0) + forceAlignmentDelta, -100, 100)
    : 0;

  return {
    stats: {
      health: nextHealth,
      morale: nextMorale,
      intellect: nextIntellect,
      combat: nextCombat,
      charisma: nextCharisma,
    },
    forceLevel: nextForceLevel,
    forceAlignment: nextForceAlignment,
    statProgress: nextProgress,
    annualStatGains: nextAnnualGains,
    applied: {
      health: nextHealth - state.stats.health,
      morale: nextMorale - state.stats.morale,
      intellect: nextIntellect - state.stats.intellect,
      combat: nextCombat - state.stats.combat,
      charisma: nextCharisma - state.stats.charisma,
      forceLevel: nextForceLevel - state.forceLevel,
    },
  };
}

/**
 * Convenience helper that applies StatModifiers through the scaled progression engine
 * and returns a fully updated, hard-capped CharacterState.
 */
export function applyAttributeModPatch(
  state: CharacterState,
  mods?: StatModifiers,
  forceAlignmentDelta = 0,
  options?: { minHealth?: number }
): CharacterState {
  const res = applyScaledStatMods(state, mods, forceAlignmentDelta, options);
  return enforceAttributeHardCaps({
    ...state,
    stats: res.stats,
    forceLevel: res.forceLevel,
    forceAlignment: res.forceAlignment,
    statProgress: res.statProgress,
    annualStatGains: res.annualStatGains,
  });
}

/**
 * Universal invariant gate: guarantees NO attribute ever exceeds ATTRIBUTE_HARD_MAX (100)
 * or the character's active effective personal cap (`min(100, baseCap + dynamicAdj)`).
 * Safe to invoke on character creation, gear unequipping, state commits, and save hydration.
 */
export function enforceAttributeHardCaps(state: CharacterState): CharacterState {
  const health = clampVal(Math.round(state.stats.health), ATTRIBUTE_HARD_MIN, ATTRIBUTE_HARD_MAX);
  const morale = clampVal(Math.round(state.stats.morale), ATTRIBUTE_HARD_MIN, ATTRIBUTE_HARD_MAX);

  const intCap = getEffectiveAttributeCap(state, 'intellect');
  const cmbCap = getEffectiveAttributeCap(state, 'combat');
  const chrCap = getEffectiveAttributeCap(state, 'charisma');
  const frcCap = getEffectiveAttributeCap(state, 'forceLevel');

  const intellect = clampVal(Math.round(state.stats.intellect), ATTRIBUTE_HARD_MIN, intCap);
  const combat = clampVal(Math.round(state.stats.combat), ATTRIBUTE_HARD_MIN, cmbCap);
  const charisma = clampVal(Math.round(state.stats.charisma), ATTRIBUTE_HARD_MIN, chrCap);
  const forceLevel = state.forceSensitive
    ? clampVal(Math.round(state.forceLevel), ATTRIBUTE_HARD_MIN, frcCap)
    : 0;
  const forceAlignment = state.forceSensitive
    ? clampVal(Math.round(state.forceAlignment), -100, 100)
    : 0;

  let progressChanged = false;
  const prevProgress = state.statProgress ?? {};
  const nextProgress: Partial<Record<TrainableStatKey, number>> = { ...prevProgress };
  const capChecks: Array<[TrainableStatKey, number, number]> = [
    ['intellect', intellect, intCap],
    ['combat', combat, cmbCap],
    ['charisma', charisma, chrCap],
    ['forceLevel', forceLevel, frcCap],
  ];
  for (const [key, val, cap] of capChecks) {
    if (val >= cap && (nextProgress[key] ?? 0) > 0) {
      nextProgress[key] = 0;
      progressChanged = true;
    }
  }

  const statsChanged =
    health !== state.stats.health ||
    morale !== state.stats.morale ||
    intellect !== state.stats.intellect ||
    combat !== state.stats.combat ||
    charisma !== state.stats.charisma;
  const forceChanged =
    forceLevel !== state.forceLevel || forceAlignment !== state.forceAlignment;

  if (!statsChanged && !forceChanged && !progressChanged) {
    return state;
  }

  return {
    ...state,
    stats: {
      health,
      morale,
      intellect,
      combat,
      charisma,
    },
    forceLevel,
    forceAlignment,
    statProgress: progressChanged ? nextProgress : state.statProgress,
  };
}

export function formatStatProfileSummary(
  profile: StatGrowthProfile,
  forceSensitive: boolean
): string {
  const parts = [
    `INT ${profile.growthMultipliers.intellect.toFixed(2)}x (Cap ${profile.caps.intellect})`,
    `CBM ${profile.growthMultipliers.combat.toFixed(2)}x (Cap ${profile.caps.combat})`,
    `CHR ${profile.growthMultipliers.charisma.toFixed(2)}x (Cap ${profile.caps.charisma})`,
  ];
  if (forceSensitive) {
    parts.push(`FRC ${profile.growthMultipliers.forceLevel.toFixed(2)}x (Cap ${profile.caps.forceLevel})`);
  }
  return `${profile.archetypeName} · ${profile.upbringingTrait} (${parts.join(' · ')})`;
}
