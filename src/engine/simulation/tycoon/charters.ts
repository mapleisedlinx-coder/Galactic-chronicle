import { clampInteger as clamp } from '../../limits';
import { makeLogId } from '../../enginePrimitives';
import type { CharacterState } from '../../types';
import { COMMERCIAL_CHARTERS, NOBLE_HOUSES } from './catalog';
import { ensureTycoonEmpireState } from './valuation';

export function enactCommercialCharter(
  state: CharacterState,
  charterId: string
): { state: CharacterState; success: boolean; message: string } {
  if (!state.alive || state.prison) {
    return { state, success: false, message: 'Unavailable while detained.' };
  }
  const charter = COMMERCIAL_CHARTERS.find((c) => c.id === charterId);
  if (!charter) return { state, success: false, message: 'Charter not found.' };
  const emp = ensureTycoonEmpireState(state);
  if (emp.enactedCharterIds.includes(charter.id)) {
    return { state, success: false, message: `${charter.name} is already enacted.` };
  }
  if (emp.houseClout < charter.cloutCost) {
    return { state, success: false, message: `Need ${charter.cloutCost} House Clout (have ${emp.houseClout}).` };
  }
  if (state.credits < charter.creditCost) {
    return { state, success: false, message: `Need ${charter.creditCost.toLocaleString()} cr lobbying retainer.` };
  }

  const entry = {
    id: makeLogId('charter', state.currentYear, state.age, state.chronicle.length + 1),
    year: state.currentYear,
    age: state.age,
    type: 'milestone' as const,
    title: `Charter Enacted: ${charter.name}`,
    body: `${charter.description} (+${charter.annualDividendBonus.toLocaleString()} cr/yr, -${Math.round(charter.taxReliefPct * 100)}% tax drag).`,
  };

  return {
    state: {
      ...state,
      credits: state.credits - charter.creditCost,
      factionRep: {
        ...state.factionRep,
        [state.factionId]: clamp((state.factionRep[state.factionId] ?? 0) + charter.repBonus, -100, 100),
      },
      tycoonEmpire: {
        ...emp,
        houseClout: emp.houseClout - charter.cloutCost,
        enactedCharterIds: [...emp.enactedCharterIds, charter.id],
      },
      chronicle: [entry, ...state.chronicle].slice(0, 140),
    },
    success: true,
    message: `Enacted ${charter.name}! Permanent dynasty dividend & tax shelter active.`,
  };
}

export function forgeNobleHouseAlliance(
  state: CharacterState,
  houseId: string
): { state: CharacterState; success: boolean; message: string } {
  if (!state.alive || state.prison) {
    return { state, success: false, message: 'Unavailable while detained.' };
  }
  const house = NOBLE_HOUSES.find((h) => h.id === houseId);
  if (!house) return { state, success: false, message: 'Noble house not found.' };
  const emp = ensureTycoonEmpireState(state);
  if (emp.alliedHouseIds.includes(house.id)) {
    return { state, success: false, message: `Already allied with ${house.name}.` };
  }
  if (emp.houseClout < house.cloutCost) {
    return { state, success: false, message: `Need ${house.cloutCost} House Clout.` };
  }
  if (state.credits < house.creditCost) {
    return { state, success: false, message: `Need ${house.creditCost.toLocaleString()} cr pact endowment.` };
  }

  const entry = {
    id: makeLogId('noble_pact', state.currentYear, state.age, state.chronicle.length + 1),
    year: state.currentYear,
    age: state.age,
    type: 'milestone' as const,
    title: `Dynasty Pact: ${house.name}`,
    body: `Sealed a multi-generation alliance with ${house.name} (+${house.annualDividend.toLocaleString()} cr/yr & +${house.annualClout} Clout/yr).`,
  };

  return {
    state: {
      ...state,
      credits: state.credits - house.creditCost,
      factionRep: {
        ...state.factionRep,
        [state.factionId]: clamp((state.factionRep[state.factionId] ?? 0) + 8, -100, 100),
      },
      stats: {
        ...state.stats,
        charisma: clamp(state.stats.charisma + 2, 0, 100),
      },
      tycoonEmpire: {
        ...emp,
        houseClout: emp.houseClout - house.cloutCost,
        alliedHouseIds: [...emp.alliedHouseIds, house.id],
      },
      chronicle: [entry, ...state.chronicle].slice(0, 140),
    },
    success: true,
    message: `Allied with ${house.name}! (+${house.annualDividend.toLocaleString()} cr/yr).`,
  };
}

export function backSenateCandidate(
  state: CharacterState
): { state: CharacterState; success: boolean; message: string } {
  if (!state.alive || state.prison) {
    return { state, success: false, message: 'Unavailable while detained.' };
  }
  const emp = ensureTycoonEmpireState(state);
  const creditCost = 4500;
  if (state.credits < creditCost) {
    return { state, success: false, message: `Need ${creditCost.toLocaleString()} cr campaign contribution.` };
  }
  const nextCount = emp.backedCandidatesCount + 1;
  const cloutGain = 7;
  const entry = {
    id: makeLogId('senate_back', state.currentYear, state.age, state.chronicle.length + 1),
    year: state.currentYear,
    age: state.age,
    type: 'faction' as const,
    title: `Senate Patronage Campaign #${nextCount}`,
    body: `Your funding helped install an allied delegate—returning +${cloutGain} House Clout, +10 faction standing, and +8 career merit.`,
  };

  return {
    state: {
      ...state,
      credits: state.credits - creditCost,
      promotionMerit: clamp((state.promotionMerit ?? 0) + 8, 0, 100),
      factionRep: {
        ...state.factionRep,
        [state.factionId]: clamp((state.factionRep[state.factionId] ?? 0) + 10, -100, 100),
      },
      tycoonEmpire: {
        ...emp,
        houseClout: emp.houseClout + cloutGain,
        backedCandidatesCount: nextCount,
      },
      chronicle: [entry, ...state.chronicle].slice(0, 140),
    },
    success: true,
    message: `Backed Senate ally! +${cloutGain} House Clout, +10 standing, +8 career merit.`,
  };
}
