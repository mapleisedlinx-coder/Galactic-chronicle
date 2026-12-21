import { clampRange as clamp } from '../limits';
import { ensureGalacticExpansionState } from '../travelLog';
import { checkGearForgeAccess } from '../ageAndRoleGates';
import type { CharacterState, ForgedGearItem } from '../types';
import { EXPANSION_CATALOG, pushExpansionChronicle } from './state';
import type { ExpansionActionResult, ForgedGearBonusSummary } from './state';

// ============================================================================
// PILLAR 2: LIGHTSABER & GEAR FORGE, FORCE DUEL MODAL & BOUNTY HUNT MODAL
// ============================================================================
export function getForgedGearBonuses(state: CharacterState): ForgedGearBonusSummary {
  const exp = ensureGalacticExpansionState(state);
  let combatBonus = 0;
  let duelBonus = 0;
  let intimidationBonus = 0;
  let activeLightsaber: ForgedGearItem | null = null;

  for (const item of exp.forgedArsenal) {
    if (!item.equipped) continue;
    combatBonus += item.combatBonus;
    duelBonus += item.duelBonus;
    intimidationBonus += item.intimidationBonus;
    if (item.category === 'lightsaber') {
      activeLightsaber = item;
    }
  }

  return { combatBonus, duelBonus, intimidationBonus, activeLightsaber };
}

export function forgeLightsaber(
  state: CharacterState,
  params: {
    customName: string;
    kyberId: string;
    hiltFormId: string;
    emitterId: string;
    powerCellId: string;
  }
): ExpansionActionResult {
  const gate = checkGearForgeAccess(state);
  if (!gate.allowed) {
    return { state, success: false, message: gate.reason ?? 'Cannot forge weapons right now.' };
  }
  const exp = ensureGalacticExpansionState(state);
  const kyber = EXPANSION_CATALOG.forgeCatalog.kyberCrystals.find((k) => k.id === params.kyberId);
  const hilt = EXPANSION_CATALOG.forgeCatalog.hiltForms.find((h) => h.id === params.hiltFormId);
  const emitter = EXPANSION_CATALOG.forgeCatalog.emitters.find((e) => e.id === params.emitterId);
  const cell = EXPANSION_CATALOG.forgeCatalog.powerCells.find((p) => p.id === params.powerCellId);

  if (!kyber || !hilt || !emitter || !cell) {
    return { state, success: false, message: 'Select all four lightsaber components before forging.' };
  }

  const forgeRumor = exp.activeRumors.find((r) => r.category === 'forge' && !r.consumed);
  const rawCost = kyber.cost + hilt.cost + emitter.cost + cell.cost;
  const finalCost = forgeRumor
    ? Math.round(rawCost * (1 - forgeRumor.discountPct / 100))
    : rawCost;

  if (state.credits < finalCost) {
    return {
      state,
      success: false,
      message: `Need ${finalCost.toLocaleString()} cr to forge this lightsaber.`,
    };
  }

  const cleanName = params.customName.trim() || `${kyber.name.split(' ')[0]} ${hilt.name}`;
  const item: ForgedGearItem = {
    id: `saber_${Date.now()}_${Math.floor(Math.random() * 9999)}`,
    category: 'lightsaber',
    customName: cleanName,
    kyberId: kyber.id,
    kyberName: kyber.name,
    bladeHex: kyber.hex,
    bladeGlowHex: kyber.glowHex,
    hiltFormId: hilt.id,
    hiltFormName: hilt.name,
    emitterId: emitter.id,
    powerCellId: cell.id,
    accentHex: kyber.hex,
    combatBonus: kyber.combatBonus + hilt.combatBonus + emitter.combatBonus + cell.combatBonus,
    duelBonus: kyber.duelBonus + hilt.duelBonus + emitter.duelBonus + cell.duelBonus,
    intimidationBonus: hilt.intimidation + (kyber.alignmentTag === 'dark' ? 5 : 2),
    equipped: true,
    vaultedAsHeirloom: true,
    forgedEraId: state.eraId,
    forgedYear: state.currentYear,
    forgedByName: state.name,
  };

  const nextArsenal = [
    item,
    ...exp.forgedArsenal.map((it) =>
      it.category === 'lightsaber' ? { ...it, equipped: false } : it
    ),
  ];

  const nextRumors = forgeRumor
    ? exp.activeRumors.map((r) => (r.id === forgeRumor.id ? { ...r, consumed: true } : r))
    : exp.activeRumors;

  const alignShift =
    kyber.alignmentTag === 'dark' ? -6 : kyber.alignmentTag === 'light' ? 4 : 0;

  const nextVaultIds = Array.from(new Set([item.id, ...exp.dynastyVault.vaultedItemIds])).slice(0, 4);

  let next: CharacterState = {
    ...state,
    credits: state.credits - finalCost,
    forceAlignment: clamp(state.forceAlignment + alignShift, -100, 100),
    expansionState: {
      ...exp,
      activeRumors: nextRumors,
      forgedArsenal: nextArsenal,
      dynastyVault: {
        ...exp.dynastyVault,
        vaultedItemIds: nextVaultIds,
      },
    },
  };

  next = pushExpansionChronicle(
    next,
    `Lightsaber Forged: ${cleanName}`,
    `Constructed "${cleanName}" (${kyber.name} · ${hilt.name}) for ${finalCost.toLocaleString()} cr.`,
    'milestone'
  );
  return {
    state: next,
    success: true,
    message: `Forged "${cleanName}" (+${item.duelBonus} Duel · +${item.combatBonus} Combat)${forgeRumor ? ' with Kyber lead discount!' : '.'}`,
  };
}

export function forgeNonForceGear(
  state: CharacterState,
  blueprintId: string,
  customName: string
): ExpansionActionResult {
  const gate = checkGearForgeAccess(state);
  if (!gate.allowed) {
    return { state, success: false, message: gate.reason ?? 'Cannot forge gear right now.' };
  }
  const exp = ensureGalacticExpansionState(state);
  const bp = EXPANSION_CATALOG.forgeCatalog.nonForceBlueprints.find((b) => b.id === blueprintId);
  if (!bp) return { state, success: false, message: 'Gear blueprint not found.' };
  if (state.credits < bp.cost) {
    return { state, success: false, message: `Need ${bp.cost.toLocaleString()} cr to forge ${bp.name}.` };
  }

  const cleanName = customName.trim() || bp.name;
  const item: ForgedGearItem = {
    id: `gear_${bp.category}_${Date.now()}_${Math.floor(Math.random() * 9999)}`,
    category: bp.category as ForgedGearItem['category'],
    customName: cleanName,
    accentHex: bp.accentHex,
    combatBonus: bp.combatBonus,
    duelBonus: bp.duelBonus,
    intimidationBonus: bp.intimidation,
    equipped: true,
    vaultedAsHeirloom: true,
    forgedEraId: state.eraId,
    forgedYear: state.currentYear,
    forgedByName: state.name,
  };

  const nextArsenal = [
    item,
    ...exp.forgedArsenal.map((it) =>
      it.category === item.category ? { ...it, equipped: false } : it
    ),
  ];
  const nextVaultIds = Array.from(new Set([item.id, ...exp.dynastyVault.vaultedItemIds])).slice(0, 4);

  let next: CharacterState = {
    ...state,
    credits: state.credits - bp.cost,
    expansionState: {
      ...exp,
      forgedArsenal: nextArsenal,
      dynastyVault: {
        ...exp.dynastyVault,
        vaultedItemIds: nextVaultIds,
      },
    },
  };
  next = pushExpansionChronicle(
    next,
    `Masterwork Gear Forged: ${cleanName}`,
    `Commissioned "${cleanName}" (+${item.combatBonus} Combat) for ${bp.cost.toLocaleString()} cr.`,
    'milestone'
  );
  return { state: next, success: true, message: `Forged and equipped "${cleanName}".` };
}

export function equipForgedGear(state: CharacterState, itemId: string): ExpansionActionResult {
  const exp = ensureGalacticExpansionState(state);
  const target = exp.forgedArsenal.find((i) => i.id === itemId);
  if (!target) return { state, success: false, message: 'Forged item not found.' };
  const nextArsenal = exp.forgedArsenal.map((i) => {
    if (i.id === itemId) return { ...i, equipped: true };
    if (i.category === target.category) return { ...i, equipped: false };
    return i;
  });
  return {
    state: {
      ...state,
      expansionState: { ...exp, forgedArsenal: nextArsenal },
    },
    success: true,
    message: `Equipped ${target.customName}.`,
  };
}

export function toggleVaultHeirloom(state: CharacterState, itemId: string): ExpansionActionResult {
  const exp = ensureGalacticExpansionState(state);
  const target = exp.forgedArsenal.find((i) => i.id === itemId);
  if (!target) return { state, success: false, message: 'Item not found.' };
  const willVault = !target.vaultedAsHeirloom;
  const nextArsenal = exp.forgedArsenal.map((i) =>
    i.id === itemId ? { ...i, vaultedAsHeirloom: willVault } : i
  );
  const nextVaultIds = willVault
    ? Array.from(new Set([...exp.dynastyVault.vaultedItemIds, itemId]))
    : exp.dynastyVault.vaultedItemIds.filter((id) => id !== itemId);

  return {
    state: {
      ...state,
      expansionState: {
        ...exp,
        forgedArsenal: nextArsenal,
        dynastyVault: { ...exp.dynastyVault, vaultedItemIds: nextVaultIds },
      },
    },
    success: true,
    message: willVault
      ? `${target.customName} locked into the Dynasty Inheritance Vault.`
      : `${target.customName} removed from the Dynasty Vault.`,
  };
}
