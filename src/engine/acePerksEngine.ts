import acePerksJson from '../data/ace_perks.json';
import { makeMonotonicChronicleId } from './chronicleIds';
import type {
  AcePerkDef,
  CharacterState,
  ChronicleEntry,
  CombatProgressionState,
} from './types';

export interface SalvageRefitDef {
  id: 'hull_reinforce' | 'shield_capacitor' | 'targeting_computer';
  name: string;
  maxLevel: number;
  baseSalvageCost: number;
  baseCreditCost: number;
  bonusPerLevelSummary: string;
}

interface AcePerksCatalogFile {
  maxEquippedPerks: number;
  perks: AcePerkDef[];
  salvageRefits: SalvageRefitDef[];
}

const CATALOG = acePerksJson as AcePerksCatalogFile;

export const ACE_PERKS_CATALOG: readonly AcePerkDef[] = CATALOG.perks ?? [];
export const SALVAGE_REFITS_CATALOG: readonly SalvageRefitDef[] = CATALOG.salvageRefits ?? [];
export const MAX_EQUIPPED_ACE_PERKS: number = CATALOG.maxEquippedPerks ?? 3;

export interface ComputedAceBattleModifiers {
  damagePct: number;
  hardpointDamagePct: number;
  shieldCapacityPct: number;
  shieldRegenPct: number;
  cooldownReductionPct: number;
  cpRateBonus: number;
  salvageBonusParts: number;
  bountyCaptureBonusPct: number;
  lootCreditsBonusPct: number;
  activePerkNames: string[];
}

export function ensureCombatProgression(state: CharacterState): CombatProgressionState {
  const existing = state.combatProgression;
  if (!existing) {
    return {
      aceXp: 0,
      salvageParts: 0,
      unlockedPerkIds: [],
      equippedPerkIds: [],
      salvageRefits: {
        hullReinforceLevel: 0,
        shieldCapacitorLevel: 0,
        targetingComputerLevel: 0,
      },
      battlesWon: 0,
      hardpointsDestroyedTotal: 0,
      bountiesCapturedAlive: 0,
    };
  }
  return {
    aceXp: Math.max(0, existing.aceXp ?? 0),
    salvageParts: Math.max(0, existing.salvageParts ?? 0),
    unlockedPerkIds: Array.isArray(existing.unlockedPerkIds) ? [...existing.unlockedPerkIds] : [],
    equippedPerkIds: Array.isArray(existing.equippedPerkIds)
      ? existing.equippedPerkIds.slice(0, MAX_EQUIPPED_ACE_PERKS)
      : [],
    salvageRefits: {
      hullReinforceLevel: Math.max(0, existing.salvageRefits?.hullReinforceLevel ?? 0),
      shieldCapacitorLevel: Math.max(0, existing.salvageRefits?.shieldCapacitorLevel ?? 0),
      targetingComputerLevel: Math.max(0, existing.salvageRefits?.targetingComputerLevel ?? 0),
    },
    battlesWon: Math.max(0, existing.battlesWon ?? 0),
    hardpointsDestroyedTotal: Math.max(0, existing.hardpointsDestroyedTotal ?? 0),
    bountiesCapturedAlive: Math.max(0, existing.bountiesCapturedAlive ?? 0),
  };
}

export function computeAceRankTitle(aceXp: number): {
  title: string;
  level: number;
  nextThreshold: number | null;
} {
  const tiers: Array<{ minXp: number; title: string }> = [
    { minXp: 0, title: 'Flight Cadet' },
    { minXp: 60, title: 'Starfighter Wingman' },
    { minXp: 150, title: 'Squadron Ace' },
    { minXp: 280, title: 'Task Force Commander' },
    { minXp: 450, title: 'Fleet Tactician' },
    { minXp: 680, title: 'Sector Star Marshal' },
    { minXp: 950, title: 'Galactic Grand Ace' },
  ];
  let idx = 0;
  for (let i = 0; i < tiers.length; i += 1) {
    if (aceXp >= tiers[i].minXp) idx = i;
  }
  const next = tiers[idx + 1] ?? null;
  return {
    title: tiers[idx].title,
    level: idx + 1,
    nextThreshold: next ? next.minXp : null,
  };
}

export function getActiveAcePerkModifiers(state: CharacterState): ComputedAceBattleModifiers {
  const prog = ensureCombatProgression(state);
  const out: ComputedAceBattleModifiers = {
    damagePct: prog.salvageRefits.targetingComputerLevel * 7,
    hardpointDamagePct: prog.salvageRefits.targetingComputerLevel * 10,
    shieldCapacityPct: prog.salvageRefits.hullReinforceLevel * 8,
    shieldRegenPct: prog.salvageRefits.shieldCapacitorLevel * 10,
    cooldownReductionPct: prog.salvageRefits.shieldCapacitorLevel * 6,
    cpRateBonus: 0,
    salvageBonusParts: 0,
    bountyCaptureBonusPct: 0,
    lootCreditsBonusPct: 0,
    activePerkNames: [],
  };

  for (const perkId of prog.equippedPerkIds) {
    const def = ACE_PERKS_CATALOG.find((p) => p.id === perkId);
    if (!def) continue;
    out.activePerkNames.push(def.name);
    out.damagePct += def.modifiers.damagePct ?? 0;
    out.hardpointDamagePct += def.modifiers.hardpointDamagePct ?? 0;
    out.shieldCapacityPct += def.modifiers.shieldCapacityPct ?? 0;
    out.shieldRegenPct += def.modifiers.shieldRegenPct ?? 0;
    out.cooldownReductionPct += def.modifiers.cooldownReductionPct ?? 0;
    out.cpRateBonus += def.modifiers.cpRateBonus ?? 0;
    out.salvageBonusParts += def.modifiers.salvageBonusParts ?? 0;
    out.bountyCaptureBonusPct += def.modifiers.bountyCaptureBonusPct ?? 0;
    out.lootCreditsBonusPct += def.modifiers.lootCreditsBonusPct ?? 0;
  }

  out.cooldownReductionPct = Math.min(45, out.cooldownReductionPct);
  return out;
}

function appendProgressionChronicle(
  state: CharacterState,
  prefix: string,
  title: string,
  body: string
): ChronicleEntry[] {
  const entry: ChronicleEntry = {
    id: makeMonotonicChronicleId(prefix, state.currentYear, state.age, state.chronicle.length + 1),
    year: state.currentYear,
    age: state.age,
    type: 'career',
    title,
    body,
  };
  return [entry, ...(state.chronicle ?? [])].slice(0, 150);
}

export function unlockAcePerk(
  state: CharacterState,
  perkId: string
): { state: CharacterState; success: boolean; message: string } {
  if (!state.alive) return { state, success: false, message: 'Character is deceased.' };
  const def = ACE_PERKS_CATALOG.find((p) => p.id === perkId);
  if (!def) return { state, success: false, message: 'Ace Perk not found.' };

  const prog = ensureCombatProgression(state);
  if (prog.unlockedPerkIds.includes(perkId)) {
    return { state, success: false, message: `${def.name} is already unlocked.` };
  }
  if (prog.aceXp < def.xpCost) {
    return {
      state,
      success: false,
      message: `Need ${def.xpCost} Ace XP to unlock ${def.name} (${prog.aceXp} available).`,
    };
  }
  if (prog.salvageParts < def.salvageCost) {
    return {
      state,
      success: false,
      message: `Need ${def.salvageCost} Salvage Parts to unlock ${def.name} (${prog.salvageParts} available).`,
    };
  }

  const nextUnlocked = [...prog.unlockedPerkIds, perkId];
  const nextEquipped =
    prog.equippedPerkIds.length < MAX_EQUIPPED_ACE_PERKS
      ? [...prog.equippedPerkIds, perkId]
      : prog.equippedPerkIds;

  return {
    success: true,
    message:
      nextEquipped.includes(perkId)
        ? `Unlocked & equipped Ace Perk: ${def.name}!`
        : `Unlocked Ace Perk: ${def.name}! Unequip a slot to activate it.`,
    state: {
      ...state,
      combatProgression: {
        ...prog,
        aceXp: prog.aceXp - def.xpCost,
        salvageParts: prog.salvageParts - def.salvageCost,
        unlockedPerkIds: nextUnlocked,
        equippedPerkIds: nextEquipped,
      },
      chronicle: appendProgressionChronicle(
        state,
        'ace_perk',
        `Ace Doctrine Mastered: ${def.name}`,
        `${def.summary} ${def.loreNote}`
      ),
    },
  };
}

export function toggleEquipAcePerk(
  state: CharacterState,
  perkId: string
): { state: CharacterState; success: boolean; message: string } {
  const def = ACE_PERKS_CATALOG.find((p) => p.id === perkId);
  if (!def) return { state, success: false, message: 'Ace Perk not found.' };

  const prog = ensureCombatProgression(state);
  if (!prog.unlockedPerkIds.includes(perkId)) {
    return { state, success: false, message: `Unlock ${def.name} before equipping it.` };
  }

  if (prog.equippedPerkIds.includes(perkId)) {
    return {
      success: true,
      message: `Unequipped ${def.name}.`,
      state: {
        ...state,
        combatProgression: {
          ...prog,
          equippedPerkIds: prog.equippedPerkIds.filter((id) => id !== perkId),
        },
      },
    };
  }

  if (prog.equippedPerkIds.length >= MAX_EQUIPPED_ACE_PERKS) {
    return {
      state,
      success: false,
      message: `All ${MAX_EQUIPPED_ACE_PERKS} Ace Perk slots are full. Unequip one first.`,
    };
  }

  return {
    success: true,
    message: `Equipped ${def.name} for live fleet & bounty combat!`,
    state: {
      ...state,
      combatProgression: {
        ...prog,
        equippedPerkIds: [...prog.equippedPerkIds, perkId],
      },
    },
  };
}

export function getSalvageRefitCost(
  refitId: SalvageRefitDef['id'],
  currentLevel: number
): { salvageCost: number; creditCost: number; maxLevel: number } {
  const def = SALVAGE_REFITS_CATALOG.find((r) => r.id === refitId);
  const baseSalvage = def?.baseSalvageCost ?? 2;
  const baseCredits = def?.baseCreditCost ?? 1200;
  return {
    salvageCost: baseSalvage + currentLevel,
    creditCost: Math.round(baseCredits * (1 + currentLevel * 0.65)),
    maxLevel: def?.maxLevel ?? 4,
  };
}

export function applySalvageShipRefit(
  state: CharacterState,
  refitId: SalvageRefitDef['id']
): { state: CharacterState; success: boolean; message: string } {
  if (!state.alive) return { state, success: false, message: 'Character is deceased.' };
  const def = SALVAGE_REFITS_CATALOG.find((r) => r.id === refitId);
  if (!def) return { state, success: false, message: 'Refit blueprint not found.' };

  const prog = ensureCombatProgression(state);
  const currentLevel =
    refitId === 'hull_reinforce'
      ? prog.salvageRefits.hullReinforceLevel
      : refitId === 'shield_capacitor'
        ? prog.salvageRefits.shieldCapacitorLevel
        : prog.salvageRefits.targetingComputerLevel;

  const quote = getSalvageRefitCost(refitId, currentLevel);
  if (currentLevel >= quote.maxLevel) {
    return { state, success: false, message: `${def.name} is already at Max Mark ${quote.maxLevel}.` };
  }
  if (prog.salvageParts < quote.salvageCost) {
    return {
      state,
      success: false,
      message: `Need ${quote.salvageCost} Salvage Parts (${prog.salvageParts} in cargo hold).`,
    };
  }
  if (state.credits < quote.creditCost) {
    return {
      state,
      success: false,
      message: `Need ${quote.creditCost.toLocaleString()} cr for drydock labor.`,
    };
  }

  const nextRefits = {
    ...prog.salvageRefits,
    hullReinforceLevel:
      refitId === 'hull_reinforce' ? currentLevel + 1 : prog.salvageRefits.hullReinforceLevel,
    shieldCapacitorLevel:
      refitId === 'shield_capacitor' ? currentLevel + 1 : prog.salvageRefits.shieldCapacitorLevel,
    targetingComputerLevel:
      refitId === 'targeting_computer'
        ? currentLevel + 1
        : prog.salvageRefits.targetingComputerLevel,
  };

  return {
    success: true,
    message: `Installed ${def.name} Mk.${currentLevel + 1}! (${def.bonusPerLevelSummary})`,
    state: {
      ...state,
      credits: state.credits - quote.creditCost,
      combatProgression: {
        ...prog,
        salvageParts: prog.salvageParts - quote.salvageCost,
        salvageRefits: nextRefits,
      },
      chronicle: appendProgressionChronicle(
        state,
        'ship_refit',
        `Salvage Refit: ${def.name} Mk.${currentLevel + 1}`,
        `Welded ${quote.salvageCost} salvaged battle components (${quote.creditCost.toLocaleString()} cr labor). ${def.bonusPerLevelSummary}.`
      ),
    },
  };
}

export function awardCombatProgression(
  state: CharacterState,
  params: {
    won: boolean;
    theater: 'space' | 'ground' | 'bounty' | 'duel' | 'showdown';
    hardpointsDestroyed?: number;
    capturedAlive?: boolean;
    difficulty?: 'standard' | 'veteran' | 'elite';
  }
): { state: CharacterState; xpGained: number; salvageGained: number; summary: string } {
  const prog = ensureCombatProgression(state);
  const activeMods = getActiveAcePerkModifiers(state);
  const diffMult =
    params.difficulty === 'elite' ? 1.5 : params.difficulty === 'veteran' ? 1.25 : 1.0;

  const baseXp =
    params.theater === 'space'
      ? 45
      : params.theater === 'bounty'
        ? 38
        : params.theater === 'ground'
          ? 35
          : 30;
  const hpBonus = (params.hardpointsDestroyed ?? 0) * 8;
  const xpGained = Math.round(
    (params.won ? baseXp + hpBonus + (params.capturedAlive ? 15 : 0) : Math.round(baseXp * 0.35)) *
      diffMult
  );

  const baseSalvage = params.won
    ? params.theater === 'space'
      ? 2 + Math.min(2, Math.floor((params.hardpointsDestroyed ?? 0) / 2))
      : 1
    : 0;
  const salvageGained = params.won ? baseSalvage + activeMods.salvageBonusParts : 0;

  const nextProg: CombatProgressionState = {
    ...prog,
    aceXp: prog.aceXp + xpGained,
    salvageParts: prog.salvageParts + salvageGained,
    battlesWon: prog.battlesWon + (params.won ? 1 : 0),
    hardpointsDestroyedTotal: prog.hardpointsDestroyedTotal + (params.hardpointsDestroyed ?? 0),
    bountiesCapturedAlive: prog.bountiesCapturedAlive + (params.capturedAlive ? 1 : 0),
  };

  const partsText = salvageGained > 0 ? ` · +${salvageGained} Salvage Parts` : '';
  return {
    state: {
      ...state,
      combatProgression: nextProg,
    },
    xpGained,
    salvageGained,
    summary: `Ace Command: +${xpGained} Ace XP${partsText}`,
  };
}
