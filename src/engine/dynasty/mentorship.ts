import { prependChronicle } from '../chronicle/entries';
import { spendActionPoint } from '../actionPoints';
import { getBestHyperdriveShip, getCurrentPlanet } from '../catalogIndex';
import { clamp, isChildRelationship, makeLogId } from '../enginePrimitives';
import { applyScaledStatMods } from '../statGrowth';
import type {
  CharacterState,
  ChronicleEntry,
  GameCatalog,
  HeirMentorshipFocus,
  StatModifiers,
} from '../types';

/**
 * Focused dynasty heir mentorship (Combat Drills, Diplomatic Tutoring, or Force Attunement)
 * that strengthens the child's affinity, starting inherited stats, and aptitude caps upon Continue as Child.
 */
export function mentorDynastyChild(
  state: CharacterState,
  childId: string,
  focus: HeirMentorshipFocus,
  _catalog: GameCatalog
): { state: CharacterState; success: boolean; message: string } {
  if (!state.alive) return { state, success: false, message: 'Character is deceased.' };
  if (state.prison) return { state, success: false, message: 'Unavailable while incarcerated.' };
  const apSpend = spendActionPoint(state, `dynasty:mentor:${focus}`);
  if (!apSpend.allowed) return { state, success: false, message: apSpend.message };

  const child = state.relationships.find((r) => r.id === childId);
  if (!child || !isChildRelationship(child)) {
    return { state, success: false, message: 'Selected child not found in household.' };
  }
  if (child.lastMentoredYear === state.currentYear) {
    return {
      state,
      success: false,
      message: `${child.name} has already completed an annual mentorship session this year.`,
    };
  }
  if (focus === 'force' && !child.forceSensitive && !state.forceSensitive) {
    return {
      state,
      success: false,
      message: 'Force Attunement requires either parent or child to be Force-sensitive.',
    };
  }

  const prevBonuses = child.mentorStatBonuses ?? {};
  const nextBonuses = { ...prevBonuses };
  const parentMods: StatModifiers = { morale: 4 };
  let focusTitle = '';
  let childGainText = '';

  if (focus === 'combat') {
    nextBonuses.combat = clamp((prevBonuses.combat ?? 0) + 4, 0, 28);
    nextBonuses.intellect = clamp((prevBonuses.intellect ?? 0) + 1, 0, 28);
    parentMods.combat = 2;
    focusTitle = 'Combat & Tactical Drills';
    childGainText = '+4 Inherited Combat, +1 Intellect';
  } else if (focus === 'diplomacy') {
    nextBonuses.charisma = clamp((prevBonuses.charisma ?? 0) + 4, 0, 28);
    nextBonuses.intellect = clamp((prevBonuses.intellect ?? 0) + 2, 0, 28);
    parentMods.charisma = 2;
    focusTitle = 'Statecraft & Galactic Lore';
    childGainText = '+4 Inherited Charisma, +2 Intellect';
  } else {
    nextBonuses.forceLevel = clamp((prevBonuses.forceLevel ?? 0) + 5, 0, 30);
    nextBonuses.intellect = clamp((prevBonuses.intellect ?? 0) + 2, 0, 28);
    parentMods.forceLevel = state.forceSensitive ? 2 : 0;
    parentMods.intellect = 1;
    focusTitle = 'Force Attunement Meditation';
    childGainText = '+5 Inherited Force, +2 Intellect';
  }

  const vitals = applyScaledStatMods(state, parentMods);
  const nextRelationships = state.relationships.map((r) => {
    if (r.id !== childId) return r;
    return {
      ...r,
      affinity: clamp(r.affinity + 12, 0, 100),
      mentorshipPoints: (r.mentorshipPoints ?? 0) + 1,
      mentorStatBonuses: nextBonuses,
      lastMentoredYear: state.currentYear,
      forceSensitive: focus === 'force' ? true : r.forceSensitive,
    };
  });

  const entry: ChronicleEntry = {
    id: makeLogId('mentor', state.currentYear, state.age, state.chronicle.length + 1),
    year: state.currentYear,
    age: state.age,
    type: 'life',
    title: `Mentored Heir ${child.name} (${focusTitle})`,
    body: `Guided ${child.name} through ${focusTitle}, raising their affinity (+12) and strengthening their dynasty readiness (${childGainText}, +2 Aptitude Cap).`,
  };

  return {
    success: true,
    message: `Mentored ${child.name} (${childGainText}, +12 Affinity).`,
    state: {
      ...apSpend.state,
      relationships: nextRelationships,
      stats: vitals.stats,
      statProgress: vitals.statProgress,
      forceLevel: vitals.forceLevel,
      chronicle: prependChronicle(entry, state.chronicle),
    },
  };
}

/**
 * Explicitly relocates a child from their birth/current world to the parent's current planet,
 * while preserving the child's locked birthPlanetId & birthHomeworld.
 */
export function relocateChildToParentPlanet(
  state: CharacterState,
  childId: string,
  catalog: GameCatalog
): { state: CharacterState; success: boolean; message: string } {
  if(state.age<18)return {state,success:false,message:'Relocating a child requires adulthood.'};
  if (!state.alive) return { state, success: false, message: 'Character is deceased.' };
  if (state.prison) return { state, success: false, message: 'Unavailable while incarcerated.' };

  const child = state.relationships.find((r) => r.id === childId);
  if (!child || child.alive===false || !isChildRelationship(child)) {
    return { state, success: false, message: 'Child record not found.' };
  }

  if(child.custody?.plan==="other"&&(child.age??18)<18)return {state,success:false,message:"Review the custody agreement before moving this child."};
  const targetPlanet = getCurrentPlanet(state, catalog);
  if (!targetPlanet) {
    return { state, success: false, message: 'Current parent planet unavailable.' };
  }

  const childCurrentId = child.currentPlanetId ?? child.birthPlanetId ?? state.birthPlanetId;
  if (childCurrentId === targetPlanet.id) {
    return {
      state,
      success: false,
      message: `${child.name} is already residing on ${targetPlanet.name}.`,
    };
  }

  const hasShip = Boolean(getBestHyperdriveShip(state, catalog));
  const escortCost = hasShip ? 0 : 150;
  if (state.credits < escortCost) {
    return {
      state,
      success: false,
      message: `Requires ${escortCost} credits for commercial shuttle escort.`,
    };
  }

  const nextRelationships = state.relationships.map((r) =>
    r.id === childId
      ? {
          ...r,
          currentPlanetId: targetPlanet.id,
          currentHomeworld: targetPlanet.name,
        }
      : r
  );

  const entry: ChronicleEntry = {
    id: makeLogId('relocate', state.currentYear, state.age, state.chronicle.length + 1),
    year: state.currentYear,
    age: state.age,
    type: 'life',
    title: `Brought ${child.name} to ${targetPlanet.name}`,
    body: `Arranged ${hasShip ? 'family starship transport' : 'escorted commercial passage (150 cr)'} to relocate ${child.name} to ${targetPlanet.name}. Their birthplace remains ${child.birthHomeworld ?? 'recorded in family archives'}.`,
  };

  return {
    success: true,
    message: `Relocated ${child.name} to ${targetPlanet.name}${escortCost > 0 ? ` (-${escortCost} cr)` : ''}.`,
    state: {
      ...state,
      credits: state.credits - escortCost,
      relationships: nextRelationships,
      chronicle: prependChronicle(entry, state.chronicle),
    },
  };
}
