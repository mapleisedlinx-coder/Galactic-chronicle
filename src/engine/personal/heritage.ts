import { clampInteger as clamp } from '../limits';
import type { CharacterState, DeepLifeState } from '../types';
import { CATALOG, appendChronicle, getSpeciesHeritageProfile, ensureDeepLifeState } from './profile';
import { syncDeepLifeMilestones } from './achievements';

export function hasProtocolDroidTranslator(state: CharacterState): boolean {
  if (state.speciesId === 'droid') return true;
  const customDroids = state.customDroids ?? [];
  if (
    customDroids.some((d) =>
      /protocol|3po|translator|diplomat/i.test(`${d.designation} ${d.modelName} ${d.chassisClass} ${d.passiveBonusLabel}`)
    )
  ) {
    return true;
  }
  const crew = state.shipCrew ?? [];
  return crew.some((c) => /protocol|translator|droid/i.test(`${c.name} ${c.role}`));
}

export function getEffectiveLanguagesInfo(state: CharacterState): {
  knownIds: string[];
  protocolTranslatedIds: string[];
  totalEffectiveCount: number;
  tradeDiscountPct: number;
  diplomacyBonusPct: number;
} {
  const dl = ensureDeepLifeState(state);
  const knownSet = new Set(dl.knownLanguages);
  const hasDroid = hasProtocolDroidTranslator(state);
  const protocolTranslatedIds: string[] = [];

  for (const lang of CATALOG.languages) {
    if (!knownSet.has(lang.id) && hasDroid && lang.protocolDroidCovers) {
      protocolTranslatedIds.push(lang.id);
    }
  }

  const totalEffectiveCount = knownSet.size + protocolTranslatedIds.length;
  const nonBasicCount = Math.max(0, knownSet.size - 1) + Math.floor(protocolTranslatedIds.length / 2);
  const tradeDiscountPct = Math.min(18, nonBasicCount * 3);
  const diplomacyBonusPct = Math.min(20, nonBasicCount * 4);

  return {
    knownIds: Array.from(knownSet),
    protocolTranslatedIds,
    totalEffectiveCount,
    tradeDiscountPct,
    diplomacyBonusPct,
  };
}

export function performSpeciesHeritageAction(
  state: CharacterState,
  actionId: string
): { state: CharacterState; ok: boolean; message: string } {
  const dl = ensureDeepLifeState(state);
  const heritage = getSpeciesHeritageProfile(state.speciesId);
  const action = heritage.actions.find((a) => a.id === actionId);
  if (!action) {
    return { state, ok: false, message: 'That species heritage action is unavailable.' };
  }

  const nextAvailableYear = dl.speciesActionCooldowns[action.id] ?? -999999;
  if (state.currentYear < nextAvailableYear) {
    return {
      state,
      ok: false,
      message: `${action.label} will be ready again in ${nextAvailableYear - state.currentYear} yr.`,
    };
  }
  if (state.credits < action.cost) {
    return { state, ok: false, message: `Requires ${action.cost.toLocaleString()} credits.` };
  }

  const eff = action.effects;
  const nextStats = {
    health: clamp(state.stats.health + (eff.health ?? 0), 0, 100),
    morale: clamp(state.stats.morale + (eff.morale ?? 0), 0, 100),
    intellect: clamp(state.stats.intellect + (eff.intellect ?? 0), 0, 100),
    combat: clamp(state.stats.combat + (eff.combat ?? 0), 0, 100),
    charisma: clamp(state.stats.charisma + (eff.charisma ?? 0), 0, 100),
  };

  const nextFactionRep = { ...state.factionRep };
  if (eff.factionRep) {
    nextFactionRep[state.factionId] = clamp(
      (nextFactionRep[state.factionId] ?? 0) + eff.factionRep,
      -100,
      100
    );
  }

  const nextRelationships = eff.relationshipBoost
    ? state.relationships.map((r) =>
        r.alive !== false ? { ...r, affinity: clamp(r.affinity + eff.relationshipBoost!, 0, 100) } : r
      )
    : state.relationships;

  const nextDeepLife: DeepLifeState = {
    ...dl,
    stress: clamp(dl.stress + (eff.stressDelta ?? 0), 0, 100),
    speciesActionsPerformed: dl.speciesActionsPerformed + 1,
    speciesActionCooldowns: {
      ...dl.speciesActionCooldowns,
      [action.id]: state.currentYear + action.cooldownYears,
    },
  };

  const nextCredits = Math.max(0, state.credits - action.cost + (eff.credits ?? 0));
  let updated: CharacterState = {
    ...state,
    credits: nextCredits,
    peakCredits: Math.max(state.peakCredits, nextCredits),
    stats: nextStats,
    factionRep: nextFactionRep,
    relationships: nextRelationships,
    deepLife: nextDeepLife,
    chronicle: appendChronicle(state, 'life', `${heritage.title}: ${action.chronicleText}`),
  };
  updated = syncDeepLifeMilestones(updated);
  return { state: updated, ok: true, message: action.chronicleText };
}

export function studyGalacticLanguage(
  state: CharacterState,
  languageId: string
): { state: CharacterState; ok: boolean; message: string } {
  const dl = ensureDeepLifeState(state);
  const lang = CATALOG.languages.find((l) => l.id === languageId);
  if (!lang) return { state, ok: false, message: 'Language not found.' };
  if (dl.knownLanguages.includes(lang.id)) {
    return { state, ok: false, message: `You are already fluent in ${lang.name}.` };
  }
  const effectiveCost = state.speciesId === 'human' ? Math.round(lang.studyCost * 0.92) : lang.studyCost;
  if (state.stats.intellect < lang.minIntellect) {
    return {
      state,
      ok: false,
      message: `Requires Intellect ${lang.minIntellect}+ to master ${lang.name}.`,
    };
  }
  if (state.credits < effectiveCost) {
    return { state, ok: false, message: `Requires ${effectiveCost.toLocaleString()} credits.` };
  }

  let updated: CharacterState = {
    ...state,
    credits: state.credits - effectiveCost,
    stats: {
      ...state.stats,
      intellect: clamp(state.stats.intellect + 2, 0, 100),
      charisma: clamp(state.stats.charisma + 2, 0, 100),
    },
    deepLife: {
      ...dl,
      knownLanguages: [...dl.knownLanguages, lang.id],
    },
    chronicle: appendChronicle(
      state,
      'life',
      `Mastered ${lang.name} (${lang.region}). ${lang.bonusSummary}`
    ),
  };
  updated = syncDeepLifeMilestones(updated);
  return { state: updated, ok: true, message: `Fluent in ${lang.name}! ${lang.bonusSummary}` };
}
