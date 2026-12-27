import { prependChronicle } from '../chronicle/entries';
import { scaleRewardByMultiplier, spendActionPoint } from '../actionPoints';
import type { CharacterState, ChronicleEntry, GameCatalog, OwnedPetRecord } from '../types';
import { applyScaledStatMods } from '../statGrowth';
import { checkPetAdoptionAccess } from '../ageAndRoleGates';
import { clamp, makeLogId } from '../enginePrimitives';
import { evaluateLifeRibbons } from '../legacyAndCharity';

export function adoptPet(
  state: CharacterState,
  petTemplateId: string,
  catalog: GameCatalog,
  customName?: string
): { state: CharacterState; success: boolean; message: string } {
  if (!state.alive || state.prison) {
    return { state, success: false, message: 'Cannot adopt a companion right now.' };
  }
  const tpl = (catalog.life.pets ?? []).find((p) => p.id === petTemplateId);
  if (!tpl) {
    return { state, success: false, message: 'Pet species not found.' };
  }
  const petGate = checkPetAdoptionAccess(tpl, state.age);
  if (!petGate.allowed) {
    return { state, success: false, message: petGate.reason! };
  }
  const currentPets = state.ownedPets ?? [];
  if (currentPets.length >= 6) {
    return { state, success: false, message: 'Maximum of 6 galactic pets/droids reached.' };
  }
  if (state.credits < tpl.price) {
    return { state, success: false, message: `Requires ${tpl.price.toLocaleString()} credits.` };
  }
  const petName = customName?.trim() || tpl.name;
  const record: OwnedPetRecord = {
    id: `pet_${tpl.id}_${Date.now().toString(36)}_${currentPets.length}`,
    templateId: tpl.id,
    name: petName,
    species: tpl.species,
    age: 1,
    maxLifespan: tpl.lifespan,
    happiness: 85,
    health: 95,
    annualUpkeep: tpl.annualUpkeep,
    moraleBonus: tpl.moraleBonus,
    combatBonus: tpl.combatBonus,
  };
  const entry: ChronicleEntry = {
    id: makeLogId('adopt_pet', state.currentYear, state.age, state.chronicle.length + 1),
    year: state.currentYear,
    age: state.age,
    type: 'life',
    title: `Adopted ${petName}`,
    body: `Welcomed a ${tpl.name} (${tpl.species}) into your crew for ${tpl.price.toLocaleString()} credits.`,
  };
  const petAdoptVitals = applyScaledStatMods(state, {
    morale: tpl.moraleBonus,
    combat: Math.min(4, tpl.combatBonus),
  });
  const adoptedState: CharacterState = {
    ...state,
    credits: state.credits - tpl.price,
    ownedPets: [...currentPets, record],
    stats: petAdoptVitals.stats,
    statProgress: petAdoptVitals.statProgress,
    chronicle: prependChronicle(entry, state.chronicle),
  };
  adoptedState.unlockedRibbonIds = evaluateLifeRibbons(adoptedState, catalog).unlockedRibbonIds;
  return {
    success: true,
    message: `Adopted ${petName}! +${tpl.moraleBonus} Morale.`,
    state: adoptedState,
  };
}

export function interactWithPet(
  state: CharacterState,
  petId: string,
  action: 'play' | 'train' | 'treat'
): { state: CharacterState; success: boolean; message: string } {
  if (!state.alive || state.prison) {
    return { state, success: false, message: 'Unavailable right now.' };
  }
  const apPet = spendActionPoint(state, `pet:${action}:${petId}`);
  if (!apPet.allowed) {
    return { state, success: false, message: apPet.message };
  }
  const pets = state.ownedPets ?? [];
  const target = pets.find((p) => p.id === petId);
  if (!target) {
    return { state, success: false, message: 'Pet not found.' };
  }
  const cost = action === 'treat' ? 180 : 0;
  if (state.credits < cost) {
    return { state, success: false, message: `Requires ${cost} credits.` };
  }
  const updated = pets.map((p) => {
    if (p.id !== petId) return p;
    if (action === 'play') return { ...p, happiness: clamp(p.happiness + 18, 0, 100) };
    if (action === 'train') return { ...p, happiness: clamp(p.happiness + 8, 0, 100), combatBonus: p.combatBonus + 1 };
    return { ...p, health: 100, happiness: clamp(p.happiness + 10, 0, 100) };
  });
  const moraleGain = action === 'play' ? 6 : action === 'treat' ? 4 : 3;
  const combatGain = action === 'train' ? 3 : 0;
  const petTrainVitals = applyScaledStatMods(apPet.state, {
    morale: scaleRewardByMultiplier(moraleGain, apPet.multiplier),
    combat: combatGain > 0 ? Math.max(1, scaleRewardByMultiplier(combatGain, apPet.multiplier)) : 0,
  });
  return {
    success: true,
    message:
      action === 'play'
        ? `Played with ${target.name}! (+${moraleGain} Morale)`
        : action === 'train'
          ? `Trained ${target.name}! (${petTrainVitals.applied.combat > 0 ? `+${petTrainVitals.applied.combat} Combat, ` : ''}+${moraleGain} Morale)`
          : `${target.name} received a full med-bay checkup!`,
    state: {
      ...apPet.state,
      credits: state.credits - cost,
      ownedPets: updated,
      stats: petTrainVitals.stats,
      statProgress: petTrainVitals.statProgress,
    },
  };
}
