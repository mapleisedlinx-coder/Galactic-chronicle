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
    multiplierDeltas: { intellect: 0.24, combat: 0.16, charisma: 0.22, forceLevel: 0.18 },
    capDeltas: { intellect: 12, combat: 8, charisma: 11, forceLevel: 10 },
  },
  {
    id: 'tactical_savant',
    name: 'Tactical Savant',
    summary: 'Sharp battlefield instincts and rapid martial conditioning',
    weight: 12,
    multiplierDeltas: { combat: 0.30, intellect: 0.12, charisma: -0.08, forceLevel: 0.05 },
    capDeltas: { combat: 13, intellect: 5, charisma: -5, forceLevel: 2 },
  },
  {
    id: 'silver_luminary',
    name: 'Silver-Tongued Luminary',
    summary: 'Natural magnetism in senate halls, cantinas, and command rooms',
    weight: 12,
    multiplierDeltas: { charisma: 0.32, intellect: 0.10, combat: -0.10, forceLevel: 0.04 },
    capDeltas: { charisma: 14, intellect: 4, combat: -6, forceLevel: 2 },
  },
  {
    id: 'master_scholar',
    name: 'Archive Prodigy',
    summary: 'Retains astrogation charts, engineering theory, and lore with ease',
    weight: 12,
    multiplierDeltas: { intellect: 0.32, charisma: 0.06, combat: -0.12, forceLevel: 0.10 },
    capDeltas: { intellect: 14, charisma: 3, combat: -6, forceLevel: 5 },
  },
  {
    id: 'force_conduit',
    name: 'Luminous Conduit',
    summary: 'Uncommonly open to living kyber currents and meditative focus',
    weight: 9,
    multiplierDeltas: { forceLevel: 0.34, intellect: 0.08, charisma: 0.08, combat: 0.04 },
    capDeltas: { forceLevel: 14, intellect: 4, charisma: 4, combat: 2 },
  },
  {
    id: 'hardscrabble_survivor',
    name: 'Hardscrabble Survivor',
    summary: 'Refined by adversity; fierce in a firefight, slower in formal salons',
    weight: 12,
    multiplierDeltas: { combat: 0.22, intellect: -0.06, charisma: -0.10, forceLevel: -0.04 },
    capDeltas: { combat: 10, intellect: -3, charisma: -5, forceLevel: -2 },
  },
  {
    id: 'balanced_generalist',
    name: 'Steady Generalist',
    summary: 'Even-keeled adaptability without extreme peaks or glaring blind spots',
    weight: 14,
    multiplierDeltas: { intellect: 0.04, combat: 0.04, charisma: 0.04, forceLevel: 0.04 },
    capDeltas: { intellect: 3, combat: 3, charisma: 3, forceLevel: 3 },
  },
  {
    id: 'obsessive_specialist',
    name: 'Obsessive Specialist',
    summary: 'Channels overwhelming drive into a singular discipline at others’ expense',
    weight: 11,
    multiplierDeltas: { intellect: 0.16, combat: -0.14, charisma: -0.12, forceLevel: 0.14 },
    capDeltas: { intellect: 11, combat: -7, charisma: -6, forceLevel: 8 },
  },
  {
    id: 'underdog_grinder',
    name: 'Stubborn Underdog',
    summary: 'Modest natural gifts — climbs slowly through sheer persistence',
    weight: 10,
    multiplierDeltas: { intellect: -0.14, combat: -0.10, charisma: -0.14, forceLevel: -0.10 },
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
    multiplierDeltas: { intellect: 0.10, combat: -0.04 },
    capDeltas: { intellect: 4, combat: -2 },
  },
  {
    label: 'Starport Sparring Yards',
    multiplierDeltas: { combat: 0.10, charisma: -0.03 },
    capDeltas: { combat: 4, charisma: -1 },
  },
  {
    label: 'Merchant Guild Parlor',
    multiplierDeltas: { charisma: 0.10, intellect: 0.04 },
    capDeltas: { charisma: 4, intellect: 2 },
  },
  {
    label: 'Force Leyline Convergence',
    multiplierDeltas: { forceLevel: 0.12, intellect: 0.04 },
    capDeltas: { forceLevel: 5, intellect: 2 },
  },
  {
    label: 'Hyperlane Spacer Crew',
    multiplierDeltas: { combat: 0.06, intellect: 0.06 },
    capDeltas: { combat: 3, intellect: 3 },
  },
  {
    label: 'Diplomatic Envoy Household',
    multiplierDeltas: { charisma: 0.09, combat: -0.05 },
    capDeltas: { charisma: 4, combat: -2 },
  },
  {
    label: 'Moisture Farm Frontier Grit',
    multiplierDeltas: { combat: 0.05, intellect: -0.03, charisma: -0.03 },
    capDeltas: { combat: 3, intellect: -1, charisma: -1 },
  },
  {
    label: 'Uncharted Wilds Temperament',
    multiplierDeltas: { forceLevel: 0.07, combat: 0.05 },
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
  rng?: () => number;
}

const TRAINABLE_KEYS: readonly TrainableStatKey[] = [
  'intellect',
  'combat',
  'charisma',
  'forceLevel',
];

function pickWeightedArchetype(rng: () => number, forceSensitive: boolean): AptitudeArchetypeDef {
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

  // For Focused Specialist, randomize which stat gets the spotlight peak so every run varies
  const primaryStats: TrainableStatKey[] = input.forceSensitive
    ? ['intellect', 'combat', 'charisma', 'forceLevel']
    : ['intellect', 'combat', 'charisma'];
  const specialistFocus = primaryStats[Math.floor(rng() * primaryStats.length) % primaryStats.length];

  const multipliers: Record<TrainableStatKey, number> = {
    intellect: 0.92,
    combat: 0.92,
    charisma: 0.92,
    forceLevel: 0.92,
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
    // 1) Independent bell-curve genetic variance (2d-average centered at 0, range roughly [-0.24, +0.26])
    const bell = (rng() + rng()) / 2 - 0.5;
    const capBell = (rng() + rng()) / 2 - 0.5;
    let mult = 0.94 + bell * 0.5;
    let cap = 78 + Math.round(capBell * 24);

    // 2) Archetype roll
    if (archetype.id === 'obsessive_specialist') {
      if (key === specialistFocus) {
        mult += 0.38;
        cap += 15;
      } else {
        mult -= 0.15;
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
    mult += speciesMod * 0.03;
    cap += Math.round(speciesMod * 1.4);
    if (key === 'forceLevel') {
      mult += (input.species.forceAffinityBonus ?? 0) * 0.8;
      cap += Math.round((input.species.forceAffinityBonus ?? 0) * 35);
    }

    // 5) Origin traits
    if (input.origin) {
      const originMod = input.origin.statBonuses[key] ?? 0;
      mult += originMod * 0.025;
      cap += Math.round(originMod * 1.3);
      if (key === 'forceLevel') {
        mult += (input.origin.forceAffinityBonus ?? 0) * 0.7;
        cap += Math.round((input.origin.forceAffinityBonus ?? 0) * 28);
      }
    }

    // 6) Homeworld environment
    if (isCoreOrInner && (key === 'intellect' || key === 'charisma')) {
      mult += 0.06;
      cap += 2;
    }
    if (isFrontier && key === 'combat') {
      mult += 0.08;
      cap += 3;
    }
    if (isNexus && key === 'forceLevel') {
      mult += 0.14;
      cap += 5;
    }

    // 7) Dynasty Heirloom influence
    if (input.heirloom) {
      const hMod = input.heirloom.statBonuses[key] ?? 0;
      mult += hMod * 0.02;
      cap += hMod;
    }

    // 8) Generational echo if continuing as child
    if (input.parentProfile) {
      const parentMult = input.parentProfile.growthMultipliers[key] ?? 1;
      const parentCap = input.parentProfile.caps[key] ?? 80;
      mult += (parentMult - 1) * 0.22;
      cap += Math.round((parentCap - 80) * 0.22);
    }

    multipliers[key] = round2(clampVal(mult, 0.45, 1.85));
    caps[key] = clampVal(Math.round(cap), 62, 100);
  }

  // Ensure every character has at least one viable specialization avenue (best core stat cap >= 82)
  const coreKeys: Array<'intellect' | 'combat' | 'charisma'> = ['intellect', 'combat', 'charisma'];
  const bestCoreKey = coreKeys.reduce((best, k) => (caps[k] > caps[best] ? k : best), 'intellect');
  if (caps[bestCoreKey] < 82) {
    caps[bestCoreKey] = 82;
    multipliers[bestCoreKey] = Math.max(multipliers[bestCoreKey], 1.05);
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
    intellect: 1.0,
    combat: 1.0,
    charisma: 1.0,
    forceLevel: 1.0,
  },
  caps: {
    intellect: 100,
    combat: 100,
    charisma: 100,
    forceLevel: 100,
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
 * Computes effective growth efficiency for a positive stat delta, combining:
 * - Character's innate growth multiplier (from random birth + species + origin + world + heirloom)
 * - Dynamic cap breakthroughs & tradeoffs (Master mentorship, Stronghold wings, Cybernetics & Kyber)
 * - Diminishing returns curve as current value approaches the personal ceiling (`caps[stat]`)
 * - Age maturity curve (physical Combat tapers slightly later in life; mental stats peak in mid-career)
 */
export function getStatGrowthEfficiency(
  state: CharacterState,
  stat: TrainableStatKey
): {
  multiplier: number;
  baseMultiplier: number;
  diminishingFactor: number;
  ageFactor: number;
  cap: number;
  atCap: boolean;
} {
  const profile = getEffectiveStatProfile(state);
  const baseCap = profile.caps[stat] ?? 100;
  const dynamicAdj = state.statProfile ? getDynamicCapAdjustment(state, stat) : 0;
  const cap = clampVal(baseCap + dynamicAdj, 50, 100);
  const baseMultiplier = clampVal(profile.growthMultipliers[stat] ?? 1, 0.35, 2.0);
  const current =
    stat === 'forceLevel' ? state.forceLevel : state.stats[stat];

  if (current >= cap) {
    return {
      multiplier: 0,
      baseMultiplier,
      diminishingFactor: 0,
      ageFactor: 1,
      cap,
      atCap: true,
    };
  }

  const ratio = cap > 0 ? current / cap : 1;
  let diminishingFactor = 1.0;
  if (ratio >= 0.8) {
    // Steep late-career mastery taper (0.58 -> 0.24)
    const t = clampVal((ratio - 0.8) / 0.2, 0, 1);
    diminishingFactor = 0.58 - t * 0.34;
  } else if (ratio >= 0.55) {
    // Mid-tier taper (1.0 -> 0.58)
    const t = clampVal((ratio - 0.55) / 0.25, 0, 1);
    diminishingFactor = 1.0 - t * 0.42;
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
    multiplier: round2(baseMultiplier * diminishingFactor * ageFactor),
    baseMultiplier,
    diminishingFactor: round2(diminishingFactor),
    ageFactor,
    cap,
    atCap: false,
  };
}

export interface AppliedStatResult {
  stats: CharacterState['stats'];
  forceLevel: number;
  forceAlignment: number;
  statProgress: Partial<Record<TrainableStatKey, number>>;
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
 * diminishing returns near personal ceilings, and fractional XP progress carry-over.
 */
export function applyScaledStatMods(
  state: CharacterState,
  mods?: StatModifiers,
  forceAlignmentDelta = 0,
  options?: { minHealth?: number }
): AppliedStatResult {
  const m = mods ?? {};
  const minHealth = options?.minHealth ?? 0;

  const nextHealth = clampVal(state.stats.health + (m.health ?? 0), minHealth, 100);
  const nextMorale = clampVal(state.stats.morale + (m.morale ?? 0), 0, 100);

  const nextProgress: Partial<Record<TrainableStatKey, number>> = {
    ...(state.statProgress ?? {}),
  };

  const resolveTrainable = (stat: TrainableStatKey, currentVal: number, rawDelta: number): number => {
    if (!rawDelta) return currentVal;
    const eff = getStatGrowthEfficiency(state, stat);
    if (rawDelta < 0) {
      return clampVal(currentVal + rawDelta, 0, 100);
    }
    if (currentVal >= eff.cap) {
      nextProgress[stat] = 0;
      return currentVal;
    }

    // Legacy baseline fallback (no statProfile present on synthetic test fixtures): preserve 1:1 raw gain up to 100
    if (!state.statProfile) {
      return clampVal(currentVal + rawDelta, 0, 100);
    }

    const total = (nextProgress[stat] ?? 0) + rawDelta * eff.multiplier;
    const wholeGain = Math.floor(total + 1e-9);
    const remainder = Math.max(0, total - wholeGain);
    const cappedVal = Math.min(eff.cap, currentVal + wholeGain);
    nextProgress[stat] = cappedVal >= eff.cap ? 0 : round2(remainder);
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
