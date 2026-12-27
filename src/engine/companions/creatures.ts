import { makeChronicle, prependChronicle } from '../chronicle/entries';
import { spendActionPoint } from '../actionPoints';
import { CharacterState, ExoticCreatureSpeciesId, TamedCreatureRecord } from '../types';
import { checkExoticCreatureAccess } from '../ageAndRoleGates';
import { applyScaledStatMods } from '../statGrowth';
import { clampStat } from '../limits';

export interface ExoticCreatureDefinition {
  id: ExoticCreatureSpeciesId;
  name: string;
  homeworld: string;
  tameCost: number;
  annualUpkeep: number;
  moraleBonus: number;
  combatBonus: number;
  charismaBonus: number;
  description: string;
}

export const EXOTIC_CREATURES_CATALOG: ExoticCreatureDefinition[] = [
  {
    id: 'loth_cat',
    name: 'Loth-Cat (Lothal Prairie Feline)',
    homeworld: 'Lothal',
    tameCost: 350,
    annualUpkeep: 40,
    moraleBonus: 7,
    combatBonus: 1,
    charismaBonus: 3,
    description:
      'Independent, Force-attuned feline native to the plains of Lothal. Fiercely loyal once bonded and purrs like a sublight engine.',
  },
  {
    id: 'tooka',
    name: 'Coruscanti Tooka Companion',
    homeworld: 'Coruscant / Lothal',
    tameCost: 280,
    annualUpkeep: 35,
    moraleBonus: 6,
    combatBonus: 0,
    charismaBonus: 4,
    description:
      'Affectionate wide-eyed feline prized across starships and apartments from the Core Worlds to the Outer Rim.',
  },
  {
    id: 'voorpak',
    name: 'Naboo Royal Voorpak',
    homeworld: 'Naboo',
    tameCost: 500,
    annualUpkeep: 55,
    moraleBonus: 5,
    combatBonus: 0,
    charismaBonus: 6,
    description:
      'Eight-legged fluffy lap creature favored by Naboo royalty and Core World senators as a symbol of refined prestige.',
  },
  {
    id: 'massiff_tracker',
    name: 'Armored Massiff Tracker Hound',
    homeworld: 'Tatooine / Geonosis',
    tameCost: 850,
    annualUpkeep: 90,
    moraleBonus: 4,
    combatBonus: 6,
    charismaBonus: 1,
    description:
      'Spined reptilian sentry hound trained by Tusken Raiders and Clone ARF troopers for perimeter defense and tracking.',
  },
  {
    id: 'blurrg_mount',
    name: 'Outback Blurrg Saddle-Mount',
    homeworld: 'Ryloth / Arvala-7',
    tameCost: 1400,
    annualUpkeep: 140,
    moraleBonus: 6,
    combatBonus: 7,
    charismaBonus: 2,
    description:
      'Sturdy bipedal reptilian mount with surprising speed and resilience across harsh deserts and Twi’lek freedom fighter camps.',
  },
  {
    id: 'juvenile_rancor',
    name: 'Imprinted Juvenile Rancor',
    homeworld: 'Dathomir',
    tameCost: 3800,
    annualUpkeep: 320,
    moraleBonus: 9,
    combatBonus: 14,
    charismaBonus: 5,
    description:
      'Imprinted at hatching according to Dathomiri Nightsister and Mandalorian beastmaster lore. A terrifyingly loyal apex guardian.',
  },
];

export function tameExoticCreature(
  state: CharacterState,
  speciesId: ExoticCreatureSpeciesId
): { state: CharacterState; summary: string } {
  if (!state.alive) {
    return { state, summary: 'Character is deceased.' };
  }
  if (state.prison) {
    return { state, summary: 'Cannot tame exotic creatures while imprisoned.' };
  }
  const creatureGate = checkExoticCreatureAccess(state.age);
  if (!creatureGate.allowed) {
    return { state, summary: creatureGate.reason! };
  }
  const def = EXOTIC_CREATURES_CATALOG.find((c) => c.id === speciesId);
  if (!def) {
    return { state, summary: 'Creature species not found.' };
  }

  const currentCreatures = state.tamedCreatures ?? [];
  if (currentCreatures.some((c) => c.speciesId === speciesId)) {
    return { state, summary: `You have already bonded with a ${def.name}.` };
  }

  if (state.credits < def.tameCost) {
    return {
      state,
      summary: `Insufficient credits to acquire rations & paddock gear for ${def.name} (${def.tameCost.toLocaleString()} cr required).`,
    };
  }

  const callSigns: Record<ExoticCreatureSpeciesId, string> = {
    loth_cat: 'Merei',
    tooka: 'Pip',
    voorpak: 'Aurore',
    massiff_tracker: 'Krayt',
    blurrg_mount: 'Kuill-Runner',
    juvenile_rancor: 'Pateesa-Rex',
  };

  const newCreature: TamedCreatureRecord = {
    id: `creature_${def.id}_${state.currentYear}`,
    name: callSigns[def.id],
    speciesId: def.id,
    speciesName: def.name,
    homeworld: def.homeworld,
    bondLevel: 40,
    moraleBonus: def.moraleBonus,
    combatBonus: def.combatBonus,
    charismaBonus: def.charismaBonus,
    annualUpkeep: def.annualUpkeep,
    lastBondYear: state.currentYear,
  };

  const scaled = applyScaledStatMods(state, {
    morale: def.moraleBonus,
    combat: def.combatBonus,
    charisma: def.charismaBonus,
  });

  const summary = `Tamed and imprinted ${newCreature.name}, a ${def.name} from ${def.homeworld}! (+${def.moraleBonus} Morale, +${def.combatBonus} Combat, +${def.charismaBonus} Charisma).`;
  const entry = makeChronicle(
    state,
    'tame_creature',
    'life',
    `Exotic Creature Tamed: ${def.name}`,
    summary
  );

  return {
    state: {
      ...state,
      credits: state.credits - def.tameCost,
      stats: scaled.stats,
      statProgress: scaled.statProgress,
      tamedCreatures: [...currentCreatures, newCreature],
      chronicle: prependChronicle(entry, state.chronicle),
    },
    summary,
  };
}

export function bondWithExoticCreature(
  state: CharacterState,
  creatureId: string
): { state: CharacterState; summary: string } {
  if (!state.alive) {
    return { state, summary: 'Character is deceased.' };
  }
  if (state.prison) {
    return { state, summary: 'Cannot bond with exotic beasts while imprisoned.' };
  }
  const creatureGate = checkExoticCreatureAccess(state.age);
  if (!creatureGate.allowed) {
    return { state, summary: creatureGate.reason! };
  }
  const apPrecheck = spendActionPoint(state, `creature:bond:${creatureId}`);
  if (!apPrecheck.allowed) {
    return { state, summary: apPrecheck.message };
  }

  const currentCreatures = state.tamedCreatures ?? [];
  const target = currentCreatures.find((c) => c.id === creatureId);
  if (!target) {
    return { state, summary: 'Creature not found in your menagerie.' };
  }

  const nextBond = clampStat(target.bondLevel + 20, 0, 100);
  const updated: TamedCreatureRecord = {
    ...target,
    bondLevel: nextBond,
    lastBondYear: state.currentYear,
  };

  const scaled = applyScaledStatMods(apPrecheck.state, {
    morale: 6,
    combat: target.combatBonus > 0 ? 3 : 1,
    health: 4,
  });

  const summary = `Trained and patrolled the sector with ${target.name} (${target.speciesName}). Bond level reached ${nextBond}% (+6 Morale, +4 Health).`;
  const entry = makeChronicle(
    state,
    'bond_creature',
    'life',
    `Bonded with ${target.name}`,
    summary
  );

  return {
    state: {
      ...apPrecheck.state,
      stats: scaled.stats,
      statProgress: scaled.statProgress,
      tamedCreatures: currentCreatures.map((c) => (c.id === creatureId ? updated : c)),
      chronicle: prependChronicle(entry, state.chronicle),
    },
    summary,
  };
}
