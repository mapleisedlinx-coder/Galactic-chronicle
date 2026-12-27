import type { RngFn } from '../enginePrimitives';
import { clampInteger as clamp } from '../limits';
import type { CharacterState } from '../types';
import { CATALOG, MIN_EPITHET_AGE, appendChronicle, ensureDeepLifeState } from './profile';
import { syncDeepLifeMilestones } from './achievements';
import { isLivingSpouseRelationship } from './relationships';

/** 18+ Adult Life, Nightlife, Romance Drama, Body Mods & Last Will */
export function toggleMatureContentMode(state: CharacterState): CharacterState {
  const dl = ensureDeepLifeState(state);
  return {
    ...state,
    deepLife: {
      ...dl,
      matureContentEnabled: !dl.matureContentEnabled,
    },
  };
}

export function performAdultActivity(
  state: CharacterState,
  activityId: string,
  rng: RngFn = Math.random
): { state: CharacterState; ok: boolean; message: string } {
  if (state.age < MIN_EPITHET_AGE) {
    return { state, ok: false, message: 'Adult nightlife and 18+ activities unlock at Age 18.' };
  }
  const dl = ensureDeepLifeState(state);
  if (!dl.matureContentEnabled) {
    return { state, ok: false, message: 'Enable 18+ Mature Content to access adult nightlife & drama.' };
  }
  const act = CATALOG.adultActivities.find((a) => a.id === activityId);
  if (!act) return { state, ok: false, message: 'Adult activity not found.' };
  if (dl.lastAdultActivityYear === state.currentYear) {
    return { state, ok: false, message: 'You already had a major late-night outing this year.' };
  }
  if (state.credits < act.cost) {
    return { state, ok: false, message: `Requires ${act.cost.toLocaleString()} credits.` };
  }

  const activeSpouseOrPartner = state.relationships.find(
    (r) =>
      isLivingSpouseRelationship(r) ||
      (r.alive !== false && /\b(partner|lover)\b/i.test(r.role))
  );
  if (act.requiresPartnerOrSpouse && !activeSpouseOrPartner) {
    return { state, ok: false, message: 'Requires an active spouse or romantic partner.' };
  }

  let nextCredits = state.credits - act.cost;
  let nextMorale = clamp(state.stats.morale + act.moraleDelta, 0, 100);
  let nextHealth = clamp(state.stats.health - (act.healthRisk ?? 0), 0, 100);
  let nextCharisma = clamp(state.stats.charisma + (act.charismaDelta ?? 0), 0, 100);
  let nextCombat = clamp(state.stats.combat + (act.combatDelta ?? 0), 0, 100);
  let nextStress = clamp(dl.stress + act.stressDelta, 0, 100);
  let nextHeat = clamp(state.galactic_heat + (act.heatDelta ?? 0), 0, 100);
  let scandalsSurvived = dl.scandalsSurvived;
  let traumaNote = dl.traumaNote;
  let nextRels = state.relationships;
  const nextVices = { ...dl.vices };

  const outcomeParts: string[] = [];

  if (act.gambleWinChance !== undefined && act.gambleWinMin !== undefined && act.gambleWinMax !== undefined) {
    const won = rng() < act.gambleWinChance;
    if (won) {
      const span = Math.max(1, act.gambleWinMax - act.gambleWinMin);
      const payout = act.gambleWinMin + Math.round(rng() * span);
      nextCredits += payout;
      nextMorale = clamp(nextMorale + 6, 0, 100);
      outcomeParts.push(`walked away with +${payout.toLocaleString()} cr`);
    } else {
      nextStress = clamp(nextStress + 10, 0, 100);
      nextMorale = clamp(nextMorale - 8, 0, 100);
      if (act.id === 'holo_blackmail_leverage') {
        nextHeat = clamp(nextHeat + 14, 0, 100);
        nextCharisma = clamp(nextCharisma - 4, 0, 100);
        scandalsSurvived += 1;
        outcomeParts.push('the mark burned your cover—sector heat spiked');
      } else {
        outcomeParts.push('the house took your buy-in');
      }
    }
  }

  if (act.scandalChance && activeSpouseOrPartner && rng() < act.scandalChance) {
    scandalsSurvived += 1;
    nextStress = clamp(nextStress + 20, 0, 100);
    nextMorale = clamp(nextMorale - 14, 0, 100);
    traumaNote = `Domestic scandal with ${activeSpouseOrPartner.name}`;
    nextRels = state.relationships.map((r) =>
      r.id === activeSpouseOrPartner.id
        ? { ...r, affinity: clamp(r.affinity - 38, 5, 100) }
        : r
    );
    outcomeParts.push(`${activeSpouseOrPartner.name} caught wind of the rendezvous (-38 bond)`);
  }

  if (act.viceRiskId) {
    const isOrganicVice = act.viceRiskId !== 'high_stakes_sabacc';
    if (!(state.speciesId === 'droid' && isOrganicVice) && rng() < 0.35) {
      const prev = nextVices[act.viceRiskId] ?? { id: act.viceRiskId, severity: 0, lastIndulgedYear: null };
      nextVices[act.viceRiskId] = {
        id: act.viceRiskId,
        severity: clamp(prev.severity + 12, 0, 100),
        lastIndulgedYear: state.currentYear,
      };
    }
  }

  const summarySuffix = outcomeParts.length > 0 ? ` — ${outcomeParts.join('; ')}.` : '.';
  const chronicleMsg = `${act.name}${summarySuffix}`;

  let updated: CharacterState = {
    ...state,
    credits: nextCredits,
    peakCredits: Math.max(state.peakCredits, nextCredits),
    galactic_heat: nextHeat,
    stats: {
      ...state.stats,
      health: nextHealth,
      morale: nextMorale,
      charisma: nextCharisma,
      combat: nextCombat,
    },
    relationships: nextRels,
    deepLife: {
      ...dl,
      stress: nextStress,
      traumaNote,
      vices: nextVices,
      adultNightsCount: dl.adultNightsCount + 1,
      scandalsSurvived,
      lastAdultActivityYear: state.currentYear,
    },
    chronicle: appendChronicle(state, 'life', chronicleMsg),
  };
  updated = syncDeepLifeMilestones(updated);
  return { state: updated, ok: true, message: chronicleMsg };
}
