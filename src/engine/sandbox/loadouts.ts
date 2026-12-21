import { AGE_GATES } from '../ageAndRoleGates';
import { enforceAttributeHardCaps } from '../statGrowth';
import type {
  CharacterLoadoutState,
  CharacterState,
  LoadoutItemDef,
  LoadoutSlotType,
  TrainableStatKey,
} from '../types';

// ============================================================================
// 4. CYBERNETICS & LOADOUT EQUIPMENT SLOTS (WITH FORCE TRADEOFFS)
// ============================================================================
export const LOADOUT_CATALOG: readonly LoadoutItemDef[] = [
  {
    id: 'gear_westar_pistols',
    name: 'Twin Westar-35 Blaster Pistols',
    slot: 'weapon_relic',
    price: 2800,
    minAge: 16,
    checkBonuses: { combat: 5, charisma: 2 },
    capModifiers: { combat: 2 },
    summary: '+5 Combat Check · +2 Charisma · +2 Combat Cap',
    description: 'Balanced Mandalorian alloy sidearms prized by duelists and bounty hunters.',
  },
  {
    id: 'gear_darksaber_vibroblade',
    name: 'Cortosis-Weave Vibrosword',
    slot: 'weapon_relic',
    price: 6200,
    minAge: 18,
    checkBonuses: { combat: 9, all: 2 },
    capModifiers: { combat: 4 },
    summary: '+9 Combat Check · +2 All Checks · +4 Combat Cap',
    description: 'High-frequency dueling blade capable of deflecting lightsaber strikes.',
  },
  {
    id: 'gear_beskar_cuirass',
    name: 'Pure Beskar Cuirass & Vambraces',
    slot: 'armor_chassis',
    price: 7500,
    minAge: 16,
    checkBonuses: { combat: 6, all: 3 },
    capModifiers: { combat: 3 },
    summary: '+6 Combat Check · +3 All Checks · +3 Combat Cap',
    description: 'Forged Mandalorian armor plates virtually impervious to blaster bolts.',
  },
  {
    id: 'gear_senatorial_robes',
    name: 'Chandrila Silk Diplomatic Regalia',
    slot: 'armor_chassis',
    price: 4200,
    minAge: 18,
    checkBonuses: { charisma: 8, intellect: 3 },
    capModifiers: { charisma: 4 },
    summary: '+8 Charisma Check · +3 Intellect Check · +4 Charisma Cap',
    description: 'Micro-shielded ceremonial vestments carrying core-world authority.',
  },
  {
    id: 'cyber_combat_reflex',
    name: 'Neural Reflex Booster Implant',
    slot: 'cyber_implant',
    price: 5400,
    minAge: 18,
    isCybernetic: true,
    checkBonuses: { combat: 8, intellect: 3 },
    capModifiers: { combat: 6, forceLevel: -5 },
    summary: '+6 Combat Cap · +8 Combat Check · Tradeoff: -5 Force Cap',
    description: 'Subdermal adrenaline & targeting co-processor; dulls organic Living Force sensitivity.',
  },
  {
    id: 'cyber_aj6_cognitive',
    name: 'AJ-6 Cyborg Construct Headband',
    slot: 'cyber_implant',
    price: 6000,
    minAge: 18,
    isCybernetic: true,
    checkBonuses: { intellect: 10 },
    capModifiers: { intellect: 7, charisma: -3, forceLevel: -6 },
    summary: '+7 Intellect Cap · +10 Intellect Check · Tradeoff: -6 Force Cap, -3 Charisma Cap',
    description: 'Cloud City neural-grid interface directly linked to Sector holo-databases.',
  },
  {
    id: 'cyber_synth_chassis',
    name: 'Full Durasteel Cyber-Chassis',
    slot: 'cyber_implant',
    price: 11500,
    minAge: 20,
    isCybernetic: true,
    checkBonuses: { combat: 12, all: 4 },
    capModifiers: { combat: 8, intellect: 3, forceLevel: -10 },
    summary: '+8 Combat Cap · +3 Intellect Cap · +12 Combat Check · Tradeoff: -10 Force Cap',
    description: 'Heavy prosthetic frame ("More machine now than man") trading spiritual Force ceiling for raw combat dominance.',
  },
  {
    id: 'kyber_ilum_blue',
    name: 'Ilum Guardian Kyber Crystal',
    slot: 'kyber_crystal',
    price: 4800,
    minAge: 12,
    requiresForceSensitive: true,
    checkBonuses: { forceLevel: 7, combat: 4 },
    capModifiers: { forceLevel: 5, combat: 2 },
    summary: '+5 Force Cap · +7 Force Check · +4 Combat Check',
    description: 'Resonant ice-cavern crystal harmonizing saber strikes with serene clarity.',
  },
  {
    id: 'kyber_corusca_crimson',
    name: 'Bled Synthetic Sith Kyber',
    slot: 'kyber_crystal',
    price: 6800,
    minAge: 16,
    requiresForceSensitive: true,
    checkBonuses: { forceLevel: 9, combat: 6 },
    capModifiers: { forceLevel: 6, combat: 3, charisma: -2 },
    summary: '+6 Force Cap · +3 Combat Cap · +9 Force Check · Tradeoff: -2 Charisma Cap',
    description: 'Overcharged crimson focus crystal amplifying aggressive Force projection.',
  },
  {
    id: 'kyber_solari_relic',
    name: 'Ancient Solari Heart-Crystal',
    slot: 'kyber_crystal',
    price: 9600,
    minAge: 18,
    requiresForceSensitive: true,
    checkBonuses: { forceLevel: 10, all: 4 },
    capModifiers: { forceLevel: 7, intellect: 3 },
    summary: '+7 Force Cap · +3 Intellect Cap · +10 Force Check · +4 All Checks',
    description: 'Pre-Republic master crystal steeped in ancient Je’daii equilibrium.',
  },
];

export function ensureLoadoutState(state: CharacterState): CharacterLoadoutState {
  return (
    state.loadout ?? {
      ownedItemIds: [],
      equippedBySlot: {},
    }
  );
}

export function buyLoadoutItem(
  state: CharacterState,
  itemId: string
): { state: CharacterState; success: boolean; message: string } {
  if (!state.alive) return { state, success: false, message: 'Character is deceased.' };
  if (state.prison) return { state, success: false, message: 'Unavailable while incarcerated.' };
  const item = LOADOUT_CATALOG.find((i) => i.id === itemId);
  if (!item) return { state, success: false, message: 'Equipment item not found.' };

  const loadout = ensureLoadoutState(state);
  if (loadout.ownedItemIds.includes(item.id)) {
    return { state, success: false, message: `Already own ${item.name}.` };
  }
  if (state.age < item.minAge) {
    return { state, success: false, message: `Requires Age ${item.minAge}+ to equip ${item.name}.` };
  }
  if (item.requiresForceSensitive && !state.forceSensitive) {
    return { state, success: false, message: `${item.name} requires Force Sensitivity.` };
  }
  if (state.credits < item.price) {
    return { state, success: false, message: `Need ${item.price.toLocaleString()} credits for ${item.name}.` };
  }

  return {
    success: true,
    message: `Acquired and equipped ${item.name}!`,
    state: enforceAttributeHardCaps({
      ...state,
      credits: state.credits - item.price,
      loadout: {
        ownedItemIds: [...loadout.ownedItemIds, item.id],
        equippedBySlot: {
          ...loadout.equippedBySlot,
          [item.slot]: item.id,
        },
      },
    }),
  };
}

export function equipLoadoutItem(
  state: CharacterState,
  slot: LoadoutSlotType,
  itemId: string | null
): { state: CharacterState; success: boolean; message: string } {
  if (!state.alive) return { state, success: false, message: 'Character is deceased.' };
  if (state.prison) return { state, success: false, message: 'Unavailable while incarcerated.' };
  const loadout = ensureLoadoutState(state);
  if (itemId !== null) {
    const item = LOADOUT_CATALOG.find((i) => i.id === itemId);
    if (!item || item.slot !== slot) {
      return { state, success: false, message: 'Invalid loadout item for slot.' };
    }
    if (!loadout.ownedItemIds.includes(itemId)) {
      return { state, success: false, message: 'You do not own this item yet.' };
    }
    if (state.age < item.minAge) {
      return { state, success: false, message: `Requires Age ${item.minAge}+ to equip ${item.name}.` };
    }
    if (item.requiresForceSensitive && !state.forceSensitive) {
      return { state, success: false, message: 'Requires Force Sensitivity.' };
    }
  }

  return {
    success: true,
    message: itemId
      ? `Equipped ${LOADOUT_CATALOG.find((i) => i.id === itemId)?.name ?? 'item'}.`
      : `Unequipped ${slot.replace('_', ' ')} slot.`,
    state: enforceAttributeHardCaps({
      ...state,
      loadout: {
        ...loadout,
        equippedBySlot: {
          ...loadout.equippedBySlot,
          [slot]: itemId,
        },
      },
    }),
  };
}

export function getLoadoutCapModifiers(
  state: CharacterState
): Partial<Record<TrainableStatKey, number>> {
  const loadout = ensureLoadoutState(state);
  const totals: Partial<Record<TrainableStatKey, number>> = {};
  for (const itemId of Object.values(loadout.equippedBySlot)) {
    if (!itemId) continue;
    const item = LOADOUT_CATALOG.find((i) => i.id === itemId);
    if (!item) continue;
    for (const key of ['intellect', 'combat', 'charisma', 'forceLevel'] as const) {
      const mod = item.capModifiers[key] ?? 0;
      if (mod !== 0) {
        totals[key] = (totals[key] ?? 0) + mod;
      }
    }
  }
  return totals;
}

export function getLoadoutCheckBonuses(state: CharacterState): {
  all: number;
  combat: number;
  intellect: number;
  charisma: number;
  forceLevel: number;
} {
  const loadout = ensureLoadoutState(state);
  const res = { all: 0, combat: 0, intellect: 0, charisma: 0, forceLevel: 0 };
  for (const itemId of Object.values(loadout.equippedBySlot)) {
    if (!itemId) continue;
    const item = LOADOUT_CATALOG.find((i) => i.id === itemId);
    if (!item) continue;
    res.all += item.checkBonuses.all ?? 0;
    res.combat += item.checkBonuses.combat ?? 0;
    res.intellect += item.checkBonuses.intellect ?? 0;
    res.charisma += item.checkBonuses.charisma ?? 0;
    res.forceLevel += item.checkBonuses.forceLevel ?? 0;
  }

  // Stronghold Modular Wings (Age 18+ sovereign deed)
  const bactaLv = state.stronghold?.wingLevels?.bacta_suite ?? 0;
  const archiveLv = state.stronghold?.wingLevels?.holocron_archive ?? 0;
  const shadowLv = state.stronghold?.wingLevels?.shadow_relay ?? 0;
  const hangarLv = state.stronghold?.wingLevels?.orbital_hangar ?? 0;
  res.all += bactaLv;
  res.intellect += archiveLv * 2 + shadowLv;
  res.forceLevel += archiveLv * 2;
  res.charisma += shadowLv * 2;
  res.combat += hangarLv * 2;

  // Starship Hardware Refits (Age 16+ pilot license)
  if (state.age >= AGE_GATES.STARSHIP_COMMAND) {
    for (const sid of state.ownedStarshipIds ?? []) {
      const upgrades = state.shipUpgradesByShipId?.[sid] ?? [];
      if (upgrades.includes('quad_turrets')) {
        res.combat += 3;
      }
      if (upgrades.includes('deflector_plating')) {
        res.combat += 2;
      }
      if (upgrades.includes('hyperdrive_coils')) {
        res.intellect += 2;
      }
      if (upgrades.includes('smuggling_baffles')) {
        res.charisma += 2;
      }
    }
  }

  // Excavated Ancient Relics in Private Vault (Age 16+ curation license)
  if (state.age >= AGE_GATES.ARCHAEOLOGY_EXPEDITION) {
    for (const relic of state.archaeology?.ownedRelics ?? []) {
      if (relic.statKey === 'forceLevel') {
        if (state.forceSensitive) {
          res.forceLevel += relic.statBonus;
        }
      } else {
        res[relic.statKey] += relic.statBonus;
      }
    }
  }

  // Custom Droids with Unwiped Heuristic Cores (Age 14+ workshop)
  if (state.age >= AGE_GATES.CUSTOM_DROID_WORKSHOP) {
    for (const droid of state.customDroids ?? []) {
      const mk = droid.markLevel ?? 1;
      if (droid.modelId === 'astromech_r_series') res.intellect += mk * 2;
      else if (droid.modelId === 'protocol_3po') res.charisma += mk * 2;
      else if (droid.modelId === 'assassin_hk_ig') res.combat += mk * 2;
      else if (droid.modelId === 'explorer_bd_unit') {
        res.intellect += mk;
        res.all += mk;
      } else if (droid.modelId === 'med_21b_surgical') {
        res.all += mk;
      }
    }
  }

  // Tamed Exotic Star Wars Creatures (Age 18+ beastmaster handler)
  if (state.age >= AGE_GATES.EXOTIC_CREATURE_TAMING) {
    for (const creature of state.tamedCreatures ?? []) {
      res.combat += Math.floor((creature.combatBonus ?? 0) / 3);
      res.charisma += Math.floor((creature.charismaBonus ?? 0) / 2);
    }
  }

  return res;
}
