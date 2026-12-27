import { prependChronicle } from '../chronicle/entries';
import type {
  CharacterState,
  ChronicleEntry,
  StrongholdId,
  StrongholdState,
  StrongholdTemplateDef,
  StrongholdWingDef,
  StrongholdWingId,
  TrainableStatKey,
} from '../types';
import { makeSandboxLogId } from './shared';

// ============================================================================
// 3. PERSONAL STRONGHOLD / HEADQUARTERS & MODULAR WINGS
// ============================================================================
export const STRONGHOLD_TEMPLATES: readonly StrongholdTemplateDef[] = [
  {
    id: 'coruscant_spire',
    name: 'Coruscant Senate District Spire',
    planetId: 'coruscant',
    cost: 28000,
    annualUpkeep: 1800,
    annualIncome: 4200,
    tagline: 'Core World Political Penthouse',
    description: 'High-altitude skylounge overlooking the Galactic Senate plaza with private landing pads.',
  },
  {
    id: 'mandalorian_enclave',
    name: 'Armored Beskar Bastion',
    planetId: 'mandalore',
    cost: 22000,
    annualUpkeep: 1300,
    annualIncome: 2900,
    tagline: 'Fortified Clan Covert',
    description: 'Subterranean beskar foundry & orbital defense bunker built for endurance and tactical ops.',
  },
  {
    id: 'outer_rim_bastion',
    name: 'Smuggler’s Asteroid Redoubt',
    planetId: 'nar_shaddaa',
    cost: 16500,
    annualUpkeep: 900,
    annualIncome: 3400,
    tagline: 'Off-Ledger Shadowport',
    description: 'Hollowed asteroid docking bay outside Republic/Imperial customs jurisdiction.',
  },
  {
    id: 'hidden_temple',
    name: 'Ancient Kyber Sanctuary',
    planetId: 'tython',
    cost: 20000,
    annualUpkeep: 1000,
    annualIncome: 2400,
    tagline: 'Force Vergence Praxeum',
    description: 'Secluded stone spire aligned with ancient Jedi/Je’daii ley lines.',
  },
];

export const STRONGHOLD_WINGS: readonly StrongholdWingDef[] = [
  {
    id: 'bacta_suite',
    name: 'Automated Bacta Medical Suite',
    maxLevel: 3,
    baseCost: 5500,
    annualIncomePerLevel: 0,
    annualUpkeepPerLevel: 300,
    effectSummary: '+3 Health & +2 Morale passive regeneration per year per level',
  },
  {
    id: 'holocron_archive',
    name: 'Holocron & Tactical Archive',
    maxLevel: 3,
    baseCost: 6500,
    annualIncomePerLevel: 400,
    annualUpkeepPerLevel: 250,
    effectSummary: '+2 Intellect & Force Ceiling per level · +2 all Intellect/Force checks per level',
  },
  {
    id: 'shadow_relay',
    name: 'Shadow Intelligence Relay',
    maxLevel: 3,
    baseCost: 7000,
    annualIncomePerLevel: 1600,
    annualUpkeepPerLevel: 300,
    effectSummary: '-4 Galactic Heat/yr · +1,600 cr/yr syndicate/intel tribute per level',
  },
  {
    id: 'orbital_hangar',
    name: 'Orbital Hangar & Combat Bay',
    maxLevel: 3,
    baseCost: 6800,
    annualIncomePerLevel: 900,
    annualUpkeepPerLevel: 280,
    effectSummary: '+10 Cargo Tons · +2 Combat Ceiling & +2 Combat check per level',
  },
];

export function establishStronghold(
  state: CharacterState,
  templateId: StrongholdId
): { state: CharacterState; success: boolean; message: string } {
  if (!state.alive) return { state, success: false, message: 'Character is deceased.' };
  if (state.prison) return { state, success: false, message: 'Unavailable while incarcerated.' };
  if (state.stronghold) {
    return { state, success: false, message: `Already commanding ${state.stronghold.name}.` };
  }
  const tpl = STRONGHOLD_TEMPLATES.find((t) => t.id === templateId);
  if (!tpl) return { state, success: false, message: 'Stronghold blueprint not found.' };
  if (state.age < 18) return { state, success: false, message: 'Requires Age 18+ to hold sovereign deeds.' };
  if (state.credits < tpl.cost) {
    return { state, success: false, message: `Need ${tpl.cost.toLocaleString()} credits to construct ${tpl.name}.` };
  }

  const stronghold: StrongholdState = {
    strongholdId: tpl.id,
    name: tpl.name,
    planetId: tpl.planetId,
    foundedYear: state.currentYear,
    wingLevels: {},
  };

  const entry: ChronicleEntry = {
    id: makeSandboxLogId('sh_found', state.currentYear, state.age, state.chronicle.length + 1),
    year: state.currentYear,
    age: state.age,
    type: 'milestone',
    title: `Stronghold Established: ${tpl.name}`,
    body: `Chartered ${tpl.name} on ${tpl.planetId.toUpperCase()} for ${tpl.cost.toLocaleString()} cr (+${tpl.annualIncome.toLocaleString()} cr/yr base revenue).`,
  };

  return {
    success: true,
    message: `Established ${tpl.name}! Build modular wings to expand passive bonuses.`,
    state: {
      ...state,
      credits: state.credits - tpl.cost,
      stronghold,
      chronicle: prependChronicle(entry, state.chronicle),
    },
  };
}

export function upgradeStrongholdWing(
  state: CharacterState,
  wingId: StrongholdWingId
): { state: CharacterState; success: boolean; message: string } {
  if (!state.alive) return { state, success: false, message: 'Character is deceased.' };
  if (state.prison) return { state, success: false, message: 'Unavailable while incarcerated.' };
  if (state.age < 18) {
    return {
      state,
      success: false,
      message: 'Requires Age 18+ to direct stronghold wing construction (held in family trust until adulthood).',
    };
  }
  if (!state.stronghold) return { state, success: false, message: 'Establish a Stronghold first.' };
  const wing = STRONGHOLD_WINGS.find((w) => w.id === wingId);
  if (!wing) return { state, success: false, message: 'Stronghold wing not found.' };

  const currentLevel = state.stronghold.wingLevels[wingId] ?? 0;
  if (currentLevel >= wing.maxLevel) {
    return { state, success: false, message: `${wing.name} is already at Max Level ${wing.maxLevel}.` };
  }
  const nextLevel = currentLevel + 1;
  const cost = wing.baseCost * nextLevel;
  if (state.credits < cost) {
    return { state, success: false, message: `Need ${cost.toLocaleString()} credits for ${wing.name} Lv ${nextLevel}.` };
  }

  const nextStronghold: StrongholdState = {
    ...state.stronghold,
    wingLevels: {
      ...state.stronghold.wingLevels,
      [wingId]: nextLevel,
    },
  };

  const entry: ChronicleEntry = {
    id: makeSandboxLogId('sh_wing', state.currentYear, state.age, state.chronicle.length + 1),
    year: state.currentYear,
    age: state.age,
    type: 'life',
    title: `Stronghold Upgraded: ${wing.name} (Lv ${nextLevel})`,
    body: `Constructed Level ${nextLevel} of ${wing.name} at ${state.stronghold.name} for ${cost.toLocaleString()} cr. ${wing.effectSummary}.`,
  };

  return {
    success: true,
    message: `Upgraded ${wing.name} to Level ${nextLevel}!`,
    state: {
      ...state,
      credits: state.credits - cost,
      stronghold: nextStronghold,
      chronicle: prependChronicle(entry, state.chronicle),
    },
  };
}

export function getStrongholdAnnualEconomy(state: CharacterState): {
  income: number;
  upkeep: number;
  healthRegen: number;
  moraleRegen: number;
  heatReduction: number;
} {
  if (!state.stronghold) {
    return { income: 0, upkeep: 0, healthRegen: 0, moraleRegen: 0, heatReduction: 0 };
  }
  const tpl = STRONGHOLD_TEMPLATES.find((t) => t.id === state.stronghold?.strongholdId);
  let income = tpl?.annualIncome ?? 0;
  let upkeep = tpl?.annualUpkeep ?? 0;
  for (const wing of STRONGHOLD_WINGS) {
    const lv = state.stronghold.wingLevels[wing.id] ?? 0;
    income += lv * wing.annualIncomePerLevel;
    upkeep += lv * wing.annualUpkeepPerLevel;
  }
  const bactaLv = state.stronghold.wingLevels.bacta_suite ?? 0;
  const shadowLv = state.stronghold.wingLevels.shadow_relay ?? 0;
  return {
    income,
    upkeep,
    healthRegen: bactaLv * 3,
    moraleRegen: bactaLv * 2,
    heatReduction: shadowLv * 4,
  };
}

export function getStrongholdCapBonuses(
  state: CharacterState
): Partial<Record<TrainableStatKey, number>> {
  if (!state.stronghold) return {};
  const archiveLv = state.stronghold.wingLevels.holocron_archive ?? 0;
  const hangarLv = state.stronghold.wingLevels.orbital_hangar ?? 0;
  return {
    intellect: archiveLv * 2,
    forceLevel: archiveLv * 2,
    combat: hangarLv * 2,
  };
}
