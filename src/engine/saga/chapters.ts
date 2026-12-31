import type { RngFn } from '../enginePrimitives';
import { clampRange as clamp } from '../limits';
import sagaCatalog from '../../data/saga_expansion.json';
import type {
  CharacterState,
  GameCatalog,
  LivingHeirloomRecord,
  SagaExpansionState,
  YearEndDigestSummary,
} from '../types';
import {
  ensureSagaExpansionState,
  pushSagaChronicle,
  syncDynastyFamilyTree,
  updateSagaState,
} from './state';
import type { SagaActionResult } from './state';
import { getAnnualTurfDividends } from './heists';
import { awardHeirloomRenown } from './heirlooms';

// ============================================================================
// PILLAR 6: MULTI-YEAR BRANCHING SAGAS, ANNUAL TICK & HEIR INHERITANCE
// ============================================================================
export function startMultiYearSaga(state: CharacterState, sagaId: string): SagaActionResult {
  const sagaState = ensureSagaExpansionState(state);
  const def = sagaCatalog.multiYearSagas.find((s) => s.id === sagaId);
  if (!def) return { state, success: false, message: 'Saga not found.' };
  if (state.age < def.minAge) return { state, success: false, message: `Requires age ${def.minAge}+.` };
  if (sagaState.completedSagaIds.includes(sagaId)) {
    return { state, success: false, message: 'You have already completed this saga.' };
  }
  if (sagaState.activeSagas.some((a) => a.sagaId === sagaId)) {
    return { state, success: false, message: 'This saga is already active.' };
  }

  let next = updateSagaState(state, (s) => ({
    ...s,
    activeSagas: [
      ...s.activeSagas,
      {
        sagaId: def.id,
        title: def.title,
        currentChapter: 1,
        startedYear: state.currentYear,
        lastPlayedYear: null,
        choiceHistory: [],
      },
    ],
  }));
  next = pushSagaChronicle(next, `Multi-Year Saga Begun: ${def.title}`, def.summary, 'event');
  return { state: next, success: true, message: `Started saga: ${def.title}!` };
}

export function resolveMultiYearSagaChapter(
  state: CharacterState,
  sagaId: string,
  choiceId: string,
  rng: RngFn = Math.random
): SagaActionResult {
  const sagaState = ensureSagaExpansionState(state);
  const active = sagaState.activeSagas.find((a) => a.sagaId === sagaId);
  if (!active) return { state, success: false, message: 'Saga is not active.' };
  if (active.lastPlayedYear === state.currentYear) {
    return { state, success: false, message: 'Wait until next year for the next chapter of this saga to unfold.' };
  }
  const def = sagaCatalog.multiYearSagas.find((s) => s.id === sagaId);
  const chapDef = def?.chapters.find((c) => c.chapter === active.currentChapter);
  const choice = chapDef?.choices.find((c) => c.id === choiceId);
  if (!def || !chapDef || !choice) return { state, success: false, message: 'Invalid chapter choice.' };

  const statKey = choice.stat as 'combat' | 'intellect' | 'charisma';
  const passed = state.stats[statKey] + Math.round((rng() - 0.35) * 24) >= choice.threshold;
  const creditsDelta = passed ? choice.creditsDelta : Math.round(choice.creditsDelta * 0.4);
  const repDelta = passed ? choice.repDelta : Math.round(choice.repDelta * 0.5);
  const finished = active.currentChapter >= def.chapters.length;

  let next: CharacterState = {
    ...state,
    credits: state.credits + creditsDelta,
    peakCredits: Math.max(state.peakCredits, state.credits + creditsDelta),
    factionRep: {
      ...state.factionRep,
      [state.factionId]: clamp((state.factionRep[state.factionId] ?? 0) + repDelta, -100, 100),
    },
    sagaExpansion: {
      ...sagaState,
      activeSagas: finished
        ? sagaState.activeSagas.filter((a) => a.sagaId !== sagaId)
        : sagaState.activeSagas.map((a) =>
            a.sagaId === sagaId
              ? {
                  ...a,
                  currentChapter: a.currentChapter + 1,
                  lastPlayedYear: state.currentYear,
                  choiceHistory: [...a.choiceHistory, choice.label],
                }
              : a
          ),
      completedSagaIds: finished
        ? Array.from(new Set([...sagaState.completedSagaIds, sagaId]))
        : sagaState.completedSagaIds,
    },
  };

  if (finished) {
    next = awardHeirloomRenown(next, 50, `Completed the saga "${def.title}"`);
  }
  next = pushSagaChronicle(
    next,
    finished ? `Saga Concluded: ${def.title}` : `${def.title} — Ch. ${active.currentChapter}: ${chapDef.title}`,
    `${choice.outcomeText} (${creditsDelta >= 0 ? '+' : ''}${creditsDelta.toLocaleString()} cr, ${repDelta >= 0 ? '+' : ''}${repDelta} Rep)`,
    finished ? 'milestone' : 'event'
  );
  return {
    state: next,
    success: true,
    message: finished
      ? `Completed "${def.title}"! +${creditsDelta.toLocaleString()} cr.`
      : `Chapter ${active.currentChapter} resolved! Next chapter unlocks next year.`,
  };
}

export function tickSagaExpansionYear(
  prevState: CharacterState,
  nextState: CharacterState,
  catalog?: GameCatalog
): CharacterState {
  if (!nextState.alive) {
    return syncDynastyFamilyTree(nextState, catalog);
  }
  const saga = ensureSagaExpansionState(nextState, catalog);

  // 1. Heal wounded XCOM veteran troopers
  let healedTroopers = 0;
  const updatedSquad = saga.veteranSquad.map((t) => {
    if (t.woundedYearsRemaining > 0) {
      const rem = Math.max(0, t.woundedYearsRemaining - 1);
      if (rem === 0) healedTroopers += 1;
      return { ...t, woundedYearsRemaining: rem };
    }
    return t;
  });

  // 2. Collect passive Syndicate Turf dividends
  const turfDividends = getAnnualTurfDividends(nextState);

  // 3. Track Grey Force Balance years
  let greyForceNote: string | null = null;
  let nextGrey = saga.greyForcePath;
  if (nextState.forceSensitive && Math.abs(nextState.forceAlignment) <= 25) {
    const balanceYears = nextGrey.balanceYears + 1;
    nextGrey = { ...nextGrey, balanceYears };
    if (nextGrey.awakened) {
      greyForceNote = `Grey Balance sustained (${balanceYears} yrs): +1 Force clarity`;
    }
  }

  // 4. Active Conquest / Saga reminder notes
  const conquestNote = saga.activeConquest
    ? `Invasion of ${saga.activeConquest.planetName}: ${saga.activeConquest.stage === 'orbital_blockade' ? 'Stage 1 Space RTS Ready' : 'Stage 2 XCOM Ground Assault Ready'}`
    : null;
  const readySaga = saga.activeSagas.find((a) => a.lastPlayedYear !== nextState.currentYear);
  const sagaNote = readySaga ? `Chapter ${readySaga.currentChapter} ready: ${readySaga.title}` : null;

  const creditDelta = nextState.credits + turfDividends - prevState.credits;
  const headlineParts: string[] = [];
  if (turfDividends > 0) headlineParts.push(`+${turfDividends.toLocaleString()} cr Turf Dividends`);
  if (healedTroopers > 0) headlineParts.push(`${healedTroopers} Veteran${healedTroopers > 1 ? 's' : ''} cleared from Med-Bay`);
  if (sagaNote) headlineParts.push(sagaNote);
  if (conquestNote) headlineParts.push(conquestNote);

  const digest: YearEndDigestSummary = {
    year: nextState.currentYear,
    age: nextState.age,
    creditDelta,
    turfDividends,
    healedTroopers,
    conquestNote,
    sagaNote,
    greyForceNote,
    headline:
      headlineParts.length > 0
        ? headlineParts.join(' · ')
        : `Year ${nextState.currentYear < 0 ? `${Math.abs(nextState.currentYear)} BBY` : `${nextState.currentYear} ABY`} recorded (${creditDelta >= 0 ? '+' : ''}${creditDelta.toLocaleString()} cr net).`,
  };

  let out: CharacterState = {
    ...nextState,
    credits: nextState.credits + turfDividends,
    peakCredits: Math.max(nextState.peakCredits, nextState.credits + turfDividends),
    forceLevel:
      nextGrey.awakened && nextState.forceSensitive
        ? clamp(nextState.forceLevel + 1, 0, 100)
        : nextState.forceLevel,
    sagaExpansion: {
      ...saga,
      veteranSquad: updatedSquad,
      greyForcePath: nextGrey,
      lastYearDigest: digest,
    },
  };

  out = syncDynastyFamilyTree(out, catalog);
  return out;
}

export function inheritSagaExpansionForHeir(
  parentState: CharacterState,
  heirState: CharacterState,
  catalog?: GameCatalog,
  childRelationshipId?: string,
): CharacterState {
  const syncedParent = syncDynastyFamilyTree(
    childRelationshipId ? parentState : { ...parentState, alive: false },
    catalog
  );
  const parentSaga = ensureSagaExpansionState(syncedParent, catalog);

  // Heirlooms pass down and increment generationsHeld!
  const inheritedHeirlooms: LivingHeirloomRecord[] = parentSaga.livingHeirlooms.map((h) => ({
    ...h,
    generationsHeld: h.generationsHeld + 1,
    renownXp: h.renownXp + 40,
    deeds: [`Inherited by ${heirState.name} (Gen ${heirState.generation ?? 2})`, ...h.deeds].slice(0, 8),
  }));

  // Carry forward Veteran Squad legacy + Syndicate Turf + Dynasty Tree
  const inheritedSaga: SagaExpansionState = {
    veteranSquad: parentSaga.veteranSquad.map((t) => ({ ...t, woundedYearsRemaining: 0 })),
    activeConquest: null,
    conqueredPlanetIds: [...parentSaga.conqueredPlanetIds],
    loyaltyProgress: {},
    forceSpecializationId: null,
    greyForcePath: {
      awakened: false,
      balanceYears: 0,
      unlockedPowerIds: [],
      sanctuaryPlanetId: parentSaga.greyForcePath.sanctuaryPlanetId,
    },
    mandalorianCreed: {
      sworn: parentSaga.mandalorianCreed.sworn,
      sect: parentSaga.mandalorianCreed.sect,
      livingWatersRedeemed: false,
      beskarIngots: Math.max(1, parentSaga.mandalorianCreed.beskarIngots),
      forgedPieceIds: [...parentSaga.mandalorianCreed.forgedPieceIds],
      ralliedClanIds: [],
      holdsDarksaber: parentSaga.mandalorianCreed.holdsDarksaber,
      isMandalore: false,
    },
    underworldEmpire: {
      activeHeist: null,
      completedHeistIds: [],
      totalHeistPayout: 0,
      controlledTurfIds: [...parentSaga.underworldEmpire.controlledTurfIds],
      turfWarsWon: 0,
      rivalSyndicateHeat: {},
      lastTurfWarYear: null,
    },
    livingHeirlooms: inheritedHeirlooms,
    dynastyTreeNodes: childRelationshipId
      ? parentSaga.dynastyTreeNodes.flatMap(n=>n.id==='node_rel_'+childRelationshipId
        ? [{...n,id:'node_char_'+heirState.id,role:'heir' as const}]
        : [{...n,parentId:n.parentId==='node_rel_'+childRelationshipId?'node_char_'+heirState.id:n.parentId}])
      : parentSaga.dynastyTreeNodes,
    activeSagas: [],
    completedSagaIds: [],
    lastLifeMilestoneYear: null,
    lastYearDigest: null,
  };

  let out: CharacterState = {
    ...heirState,
    sagaExpansion: inheritedSaga,
  };
  out = syncDynastyFamilyTree(out, catalog);
  return out;
}
