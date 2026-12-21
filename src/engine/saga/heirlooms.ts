import sagaCatalog from '../../data/saga_expansion.json';
import { AGE_GATES } from '../ageAndRoleGates';
import { applyAttributeModPatch } from '../statGrowth';
import type { CharacterState, LivingHeirloomRecord } from '../types';
import { ensureSagaExpansionState, pushSagaChronicle, updateSagaState } from './state';
import type { SagaActionResult } from './state';

// ============================================================================
// PILLAR 5: LIVING HEIRLOOMS & MULTI-GENERATION DYNASTY
// ============================================================================
export function getHeirloomTierLabel(tier: number): string {
  if (tier >= 4) return 'Tier IV · Mythic Relic';
  if (tier === 3) return 'Tier III · Legendary';
  if (tier === 2) return 'Tier II · Proven';
  return 'Tier I · Forged';
}

export function forgeLivingHeirloom(
  state: CharacterState,
  blueprintId: string,
  customName?: string
): SagaActionResult {
  if (!state.alive) return { state, success: false, message: 'Character is deceased.' };
  if (state.prison) return { state, success: false, message: 'Unavailable while imprisoned.' };
  if (state.age < AGE_GATES.GEAR_FORGE) {
    return {
      state,
      success: false,
      message: `Commissioning a Living Heirloom requires Age ${AGE_GATES.GEAR_FORGE}+.`,
    };
  }
  const saga = ensureSagaExpansionState(state);
  const bp = sagaCatalog.livingHeirloomBlueprints.find((b) => b.id === blueprintId);
  if (!bp) return { state, success: false, message: 'Heirloom blueprint not found.' };
  if (saga.livingHeirlooms.length >= 4) {
    return { state, success: false, message: 'Dynasty vault supports up to 4 Living Heirlooms.' };
  }
  if (state.credits < bp.forgeCost) {
    return { state, success: false, message: `Need ${bp.forgeCost.toLocaleString()} cr to commission ${bp.defaultName}.` };
  }

  const record: LivingHeirloomRecord = {
    id: `heirloom_${bp.id}_${Date.now()}`,
    blueprintId: bp.id,
    customName: (customName && customName.trim()) || `${state.dynastyName || state.name.split(' ').slice(-1)[0]} ${bp.defaultName}`,
    category: bp.category as LivingHeirloomRecord['category'],
    accentHex: bp.accentHex,
    tier: 1,
    renownXp: 0,
    deeds: [`Forged by ${state.name} in ${state.currentYear < 0 ? `${Math.abs(state.currentYear)} BBY` : `${state.currentYear} ABY`}`],
    createdByName: state.name,
    createdYear: state.currentYear,
    generationsHeld: 1,
  };

  const bs = bp.baseStats as Record<string, number | undefined>;
  let next: CharacterState = applyAttributeModPatch(
    {
      ...state,
      credits: state.credits - bp.forgeCost,
      sagaExpansion: {
        ...saga,
        livingHeirlooms: [...saga.livingHeirlooms, record],
      },
    },
    {
      forceLevel: state.forceSensitive ? (bs.forceLevel ?? 0) : 0,
      combat: bs.combat ?? 0,
      intellect: bs.intellect ?? 0,
      charisma: bs.charisma ?? 0,
      health: bs.health ?? 0,
    }
  );
  next = pushSagaChronicle(next, `Living Heirloom Forged: ${record.customName}`, bp.lore, 'milestone');
  return { state: next, success: true, message: `Forged ${record.customName} (Tier I)! Earns Renown from battles & milestones.` };
}

export function awardHeirloomRenown(
  state: CharacterState,
  renownGain: number,
  deedText: string
): CharacterState {
  const saga = ensureSagaExpansionState(state);
  if (saga.livingHeirlooms.length === 0) return state;

  const updated = saga.livingHeirlooms.map((h) => {
    const nextXp = h.renownXp + renownGain;
    const deeds = [deedText, ...h.deeds].slice(0, 8);
    return { ...h, renownXp: nextXp, deeds };
  });
  return updateSagaState(state, (s) => ({ ...s, livingHeirlooms: updated }));
}

export function upgradeLivingHeirloom(state: CharacterState, heirloomId: string): SagaActionResult {
  if (!state.alive) return { state, success: false, message: 'Character is deceased.' };
  if (state.prison) return { state, success: false, message: 'Unavailable while imprisoned.' };
  if (state.age < AGE_GATES.GEAR_FORGE) {
    return {
      state,
      success: false,
      message: `Upgrading Living Heirlooms requires Age ${AGE_GATES.GEAR_FORGE}+.`,
    };
  }
  const saga = ensureSagaExpansionState(state);
  const target = saga.livingHeirlooms.find((h) => h.id === heirloomId);
  if (!target) return { state, success: false, message: 'Heirloom not found.' };
  if (target.tier >= 4) return { state, success: false, message: `${target.customName} has reached Mythic Relic (Tier IV)!` };

  const xpNeeded = target.tier * 80;
  const creditCost = target.tier * 2500;
  if (target.renownXp < xpNeeded) {
    return {
      state,
      success: false,
      message: `Needs ${xpNeeded} Renown XP (currently ${target.renownXp}). Win battles, conquests, or heists to inscribe deeds.`,
    };
  }
  if (state.credits < creditCost) {
    return { state, success: false, message: `Need ${creditCost.toLocaleString()} cr to temper ${target.customName}.` };
  }

  const bp = sagaCatalog.livingHeirloomBlueprints.find((b) => b.id === target.blueprintId);
  const tb = (bp?.tierBonusPerLevel ?? { combat: 2, charisma: 2 }) as Record<string, number | undefined>;
  const nextTier = target.tier + 1;

  let next: CharacterState = applyAttributeModPatch(
    {
      ...state,
      credits: state.credits - creditCost,
      sagaExpansion: {
        ...saga,
        livingHeirlooms: saga.livingHeirlooms.map((h) =>
          h.id === heirloomId
            ? {
                ...h,
                tier: nextTier,
                deeds: [`Ascended to ${getHeirloomTierLabel(nextTier)} under ${state.name}`, ...h.deeds].slice(0, 8),
              }
            : h
        ),
      },
    },
    {
      forceLevel: state.forceSensitive ? (tb.forceLevel ?? 0) : 0,
      combat: tb.combat ?? 0,
      intellect: tb.intellect ?? 0,
      charisma: tb.charisma ?? 0,
      health: tb.health ?? 0,
    }
  );
  next = pushSagaChronicle(
    next,
    `Heirloom Ascended: ${target.customName}`,
    `${target.customName} reached ${getHeirloomTierLabel(nextTier)}, empowering your bloodline across generations!`,
    'milestone'
  );
  return { state: next, success: true, message: `${target.customName} ascended to ${getHeirloomTierLabel(nextTier)}!` };
}
