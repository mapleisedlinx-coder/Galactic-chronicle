import { clampInteger as clamp } from '../limits';
import type { CharacterState } from '../types';
import { CATALOG, MIN_EPITHET_AGE, appendChronicle, getEpithetById, ensureDeepLifeState } from './profile';
import { evaluateUnlockedEpithets, syncDeepLifeMilestones } from './achievements';

export function selectOrBuyWardrobeStyle(
  state: CharacterState,
  styleId: string
): { state: CharacterState; ok: boolean; message: string } {
  const dl = ensureDeepLifeState(state);
  const style = CATALOG.wardrobeStyles.find((w) => w.id === styleId);
  if (!style) return { state, ok: false, message: 'Wardrobe style not found.' };

  const alreadyOwned = dl.ownedWardrobeIds.includes(style.id);
  if (!alreadyOwned && state.credits < style.cost) {
    return { state, ok: false, message: `Requires ${style.cost.toLocaleString()} credits.` };
  }

  const nextOwned = alreadyOwned ? dl.ownedWardrobeIds : [...dl.ownedWardrobeIds, style.id];
  const nextCredits = alreadyOwned ? state.credits : state.credits - style.cost;
  const charismaBoost = !alreadyOwned && style.charismaBonus > 0 ? Math.min(3, style.charismaBonus) : 0;

  let updated: CharacterState = {
    ...state,
    credits: nextCredits,
    stats: {
      ...state.stats,
      charisma: clamp(state.stats.charisma + charismaBoost, 0, 100),
    },
    deepLife: {
      ...dl,
      ownedWardrobeIds: nextOwned,
      equippedWardrobeId: style.id,
    },
    chronicle: alreadyOwned
      ? state.chronicle
      : appendChronicle(state, 'life', `Acquired and tailored ${style.name} for your personal wardrobe.`),
  };
  updated = syncDeepLifeMilestones(updated);
  return {
    state: updated,
    ok: true,
    message: alreadyOwned ? `Now wearing ${style.name}.` : `Purchased & equipped ${style.name}.`,
  };
}

export function togglePortraitScarsVisibility(state: CharacterState): CharacterState {
  const dl = ensureDeepLifeState(state);
  return {
    ...state,
    deepLife: {
      ...dl,
      showScarsOnPortrait: !dl.showScarsOnPortrait,
    },
  };
}

export function equipEpithet(
  state: CharacterState,
  epithetId: string | null
): { state: CharacterState; ok: boolean; message: string } {
  if (epithetId && state.age < MIN_EPITHET_AGE) {
    return {
      state,
      ok: false,
      message: 'Public titles and epithets unlock once you reach adulthood (Age 18).',
    };
  }
  const dl = ensureDeepLifeState(state);
  const unlocked = evaluateUnlockedEpithets(state);
  if (epithetId && !unlocked.includes(epithetId)) {
    return { state, ok: false, message: 'That epithet has not been earned yet.' };
  }
  const def = getEpithetById(epithetId);
  let updated: CharacterState = {
    ...state,
    deepLife: {
      ...dl,
      unlockedEpithetIds: unlocked,
      equippedEpithetId: epithetId,
    },
  };
  updated = syncDeepLifeMilestones(updated);
  return {
    state: updated,
    ok: true,
    message: def ? `Equipped public title: "${def.title}".` : 'Cleared public epithet.',
  };
}

export function getBodyModOrTattoo(
  state: CharacterState,
  modId: string
): { state: CharacterState; ok: boolean; message: string } {
  if (state.age < MIN_EPITHET_AGE) {
    return { state, ok: false, message: 'Tattoos and cosmetic body modifications require Age 18+.' };
  }
  const dl = ensureDeepLifeState(state);
  const mod = CATALOG.bodyMods.find((m) => m.id === modId);
  if (!mod) return { state, ok: false, message: 'Body modification not found.' };
  if (dl.ownedBodyModIds.includes(mod.id)) {
    return { state, ok: false, message: `You already bear ${mod.name}.` };
  }
  if (state.credits < mod.cost) {
    return { state, ok: false, message: `Requires ${mod.cost.toLocaleString()} credits.` };
  }

  const b = mod.statBonuses;
  const nextForceAlignment =
    state.forceSensitive && mod.alignmentDelta
      ? clamp(state.forceAlignment + mod.alignmentDelta, -100, 100)
      : state.forceAlignment;

  let updated: CharacterState = {
    ...state,
    credits: state.credits - mod.cost,
    forceAlignment: nextForceAlignment,
    stats: {
      ...state.stats,
      morale: clamp(state.stats.morale + (b.morale ?? 0), 0, 100),
      intellect: clamp(state.stats.intellect + (b.intellect ?? 0), 0, 100),
      combat: clamp(state.stats.combat + (b.combat ?? 0), 0, 100),
      charisma: clamp(state.stats.charisma + (b.charisma ?? 0), 0, 100),
    },
    deepLife: {
      ...dl,
      ownedBodyModIds: [...dl.ownedBodyModIds, mod.id],
    },
    chronicle: appendChronicle(
      state,
      'life',
      `Visited an 18+ parlor for ${mod.name} (${mod.kind === 'tattoo' ? 'permanent ink' : 'aesthetic cyber-mod'}).`
    ),
  };
  updated = syncDeepLifeMilestones(updated);
  return { state: updated, ok: true, message: `Acquired ${mod.name}.` };
}
