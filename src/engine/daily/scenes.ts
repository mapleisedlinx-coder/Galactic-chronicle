import {simulationIdentityKey} from '../replay/model';
import {planetIdentity,localIdentityPolicy} from '../planetIdentity';
import {planetEconomy} from '../regions';
import {registeredResidenceId} from '../settlements/model';
import { lifeDecisionBusy } from '../lifeAvailability';
import type { RngFn } from '../enginePrimitives';
import { clampInteger as clamp } from '../limits';
import { enforceAttributeHardCaps } from '../statGrowth';
import type {
  CharacterState,
  DailySceneChoiceDef,
  DailySceneChoiceEffects,
  DailySceneDef,
  GameCatalog,
} from '../types';
import { makeChronicle } from '../chronicle/entries';
import {
  applyFactionRepDelta,
  hashSeed,
  ensureDailyLifeState,
  getDailyLifeData,
  getPlanetaryLivingAlmanac,
  resolveCurrentPlanet,
  localActivityLocationLock,
} from './almanac';
import type { PlanetaryLivingAlmanac, ResolvedDailySceneView } from './almanac';

const SCENE_CATEGORY_LABELS: Record<DailySceneDef['category'], string> = {
  checkpoint_law: 'Local Law & Checkpoint',
  street_encounter: 'Street Encounter',
  cantina_life: 'Cantina & Regulars',
  hobby_moment: 'Local Pastime',
  roommate_home: 'Home & Roommate',
  festival_moment: 'Planetary Festival',
  family_childhood: 'Family & Childhood',
};

function interpolateSceneText(text: string, almanac: PlanetaryLivingAlmanac): string {
  return text
    .replace(/\{planet\}/g, almanac.planetName)
    .replace(/\{weather\}/g, almanac.weather.toLowerCase())
    .replace(/\{curfew\}/g, almanac.curfewLabel)
    .replace(/\{cantina\}/g, almanac.cantinaName)
    .replace(/\{dish\}/g, almanac.localDish.name)
    .replace(/\{holodrama\}/g, almanac.trendingHoloDrama)
    .replace(/\{roommate\}/g, almanac.roommate?.name ?? 'your neighbor')
    .replace(/\{festival\}/g, almanac.activeFestival?.name ?? 'the local festival');
}

function computeChoiceCheckChance(
  state: CharacterState,
  statCheck?: DailySceneChoiceDef['statCheck']
): number | null {
  if (!statCheck) return null;
  const val = state.stats[statCheck.stat] ?? 30;
  return clamp(55 + (val - statCheck.threshold) * 2.2, 20, 96);
}

export function getAnnualSliceOfLifeScene(
  state: CharacterState,
  catalog?: GameCatalog
): ResolvedDailySceneView | null {
  if (lifeDecisionBusy(state)||localActivityLocationLock(state,catalog)) return null;
  const daily = ensureDailyLifeState(state);
  if (daily.resolvedSceneYear === state.currentYear) return null;

  const data = getDailyLifeData(catalog);
  if (!data || data.scenes.length === 0) return null;

  const almanac = getPlanetaryLivingAlmanac(state, catalog);
  const world=resolveCurrentPlanet(state,catalog);
  const policy=world&&catalog?localIdentityPolicy(state,world,planetEconomy(state,catalog,world.id).controller):undefined;
  const homeId=registeredResidenceId(state);
  const atHome=!homeId||homeId===state.currentPlanetId;
  const privateScene=(scene:DailySceneDef)=>scene.id.startsWith('scene_infant_')||scene.id==='scene_child_bedtime_holofable'||scene.id==='scene_child_astromech_playtime'||scene.category==='roommate_home';
  const eligible = data.scenes.filter((scene) => {
    // These authored scenes describe civic streets, public venues and
    // neighbourhood institutions, not an isolated field station.
    if(world&&planetIdentity(world).isolated&&!privateScene(scene))return false;
    if(privateScene(scene)&&!atHome)return false;
    if(policy&&(policy.siege||policy.permitLock)&&!privateScene(scene)&&scene.category!=='checkpoint_law')return false;
    if (state.age < 18 && scene.minAge === undefined) return false;
    if (state.age < 3 && scene.category !== 'family_childhood') return false;
    if (scene.minAge !== undefined && state.age < scene.minAge) return false;
    if (scene.maxAge !== undefined && state.age > scene.maxAge) return false;
    if (scene.requiresFestival && !almanac.activeFestival) return false;
    if (scene.requiresRoommate && !almanac.roommate) return false;
    if (scene.requiresCurfew && !scene.requiresCurfew.includes(almanac.curfewLevel)) {
      return false;
    }
    return true;
  });

  if (eligible.length === 0) return null;

  // Give high contextual priority to childhood family scenes for minors, or Festival / Roommate / Curfew checkpoints for adults
  const seed = hashSeed(`${simulationIdentityKey(state)}:${almanac.planetId}:${state.currentYear}:${state.age}:scene`);
  let chosen: DailySceneDef;

  const childhoodScenes = eligible.filter((s) => s.category === 'family_childhood');
  const festivalScene = eligible.find((s) => s.requiresFestival);
  const roommateScene = eligible.find((s) => s.requiresRoommate);
  const checkpointScenes = eligible.filter((s) => s.requiresCurfew && s.requiresCurfew.length > 0);

  if (state.age < 12 && childhoodScenes.length > 0) {
    chosen = childhoodScenes[seed % childhoodScenes.length];
  } else if (state.age < 16 && childhoodScenes.length > 0 && seed % 2 === 0) {
    chosen = childhoodScenes[seed % childhoodScenes.length];
  } else if (festivalScene && seed % 3 === 0) {
    chosen = festivalScene;
  } else if (roommateScene && seed % 4 === 1) {
    chosen = roommateScene;
  } else if (checkpointScenes.length > 0 && (almanac.curfewLevel === 'curfew' || almanac.curfewLevel === 'martial') && seed % 2 === 0) {
    chosen = checkpointScenes[seed % checkpointScenes.length];
  } else {
    chosen = eligible[seed % eligible.length];
  }

  return {
    id: chosen.id+':'+JSON.stringify([state.id,state.currentYear,state.currentPlanetId,state.age,almanac.roommate?.id??null,almanac.activeFestival?.id??null,almanac.curfewLevel]),
    templateId:chosen.id,
    category: chosen.category,
    categoryLabel: SCENE_CATEGORY_LABELS[chosen.category] ?? 'Everyday Life',
    title: interpolateSceneText(chosen.title, almanac),
    prompt: interpolateSceneText(state.age<18&&chosen.id==='scene_holodrama_watch_party'?chosen.prompt.replace('Every cantina holoprojector','Public plaza holoscreens'):chosen.prompt, almanac),
    choices: chosen.choices.map((c) => ({
      ...c,
      label: interpolateSceneText(c.label, almanac),
      successText: interpolateSceneText(c.successText, almanac),
      failText: interpolateSceneText(c.failText, almanac),
      checkChancePct: computeChoiceCheckChance(state, c.statCheck),
      // A child purchasing a toy cannot take on undisclosed extra debt for
      // the possible replacement cells. Preserve adult fines as signed costs.
      requiredCredits:state.age<18&&(c.creditCost??0)>0?Math.max(c.creditCost??0,-(c.successEffects.credits??0),-(c.failEffects.credits??0)):Math.max(0,c.creditCost??0),
    })),
  };
}

function applySceneEffects(
  state: CharacterState,
  effects: DailySceneChoiceEffects
): { nextState: CharacterState; deltaTags: string[] } {
  const deltaTags: string[] = [];
  const nextStats = { ...state.stats };
  let credits = state.credits;
  let factionRep = state.factionRep;
  let heat = state.galactic_heat;
  let relationships = state.relationships;
  const daily = ensureDailyLifeState(state);

  if (effects.credits) {
    credits += effects.credits;
    deltaTags.push(`${effects.credits > 0 ? '+' : ''}${effects.credits} cr`);
  }
  if (effects.health) {
    nextStats.health = clamp(nextStats.health + effects.health, 1, 100);
    deltaTags.push(`${effects.health > 0 ? '+' : ''}${effects.health} Health`);
  }
  if (effects.morale) {
    nextStats.morale = clamp(nextStats.morale + effects.morale, 0, 100);
    deltaTags.push(`${effects.morale > 0 ? '+' : ''}${effects.morale} Morale`);
  }
  if (effects.intellect) {
    nextStats.intellect = clamp(nextStats.intellect + effects.intellect, 0, 100);
    deltaTags.push(`${effects.intellect > 0 ? '+' : ''}${effects.intellect} Intellect`);
  }
  if (effects.combat) {
    nextStats.combat = clamp(nextStats.combat + effects.combat, 0, 100);
    deltaTags.push(`${effects.combat > 0 ? '+' : ''}${effects.combat} Combat`);
  }
  if (effects.charisma) {
    nextStats.charisma = clamp(nextStats.charisma + effects.charisma, 0, 100);
    deltaTags.push(`${effects.charisma > 0 ? '+' : ''}${effects.charisma} Charisma`);
  }
  if (effects.reputation) {
    factionRep = applyFactionRepDelta(factionRep, state.factionId, effects.reputation);
    deltaTags.push(`${effects.reputation > 0 ? '+' : ''}${effects.reputation} Rep`);
  }
  if (effects.heat) {
    heat = clamp(heat + effects.heat, 0, 100);
    deltaTags.push(`${effects.heat > 0 ? '+' : ''}${effects.heat} Heat`);
  }
  if (effects.roommateAffinity && daily.roommateRelationshipId) {
    relationships = relationships.map((r) =>
      r.id === daily.roommateRelationshipId
        ? { ...r, affinity: clamp(r.affinity + effects.roommateAffinity!, 0, 100) }
        : r
    );
    deltaTags.push(`+${effects.roommateAffinity} Roommate Bond`);
  }

  return {
    nextState: enforceAttributeHardCaps({
      ...state,
      credits,
      peakCredits:Math.max(state.peakCredits??state.credits,credits),
      factionRep,
      galactic_heat: heat,
      stats: nextStats,
      relationships,
    }),
    deltaTags,
  };
}

export function resolveSliceOfLifeScene(
  state: CharacterState,
  sceneId: string,
  choiceId: string,
  catalog?: GameCatalog,
  rng: RngFn = Math.random
): { state: CharacterState; success: boolean; passed: boolean; message: string } {
  const activeScene = getAnnualSliceOfLifeScene(state, catalog);
  if (!activeScene || activeScene.id !== sceneId) {
    return {
      state,
      success: false,
      passed: false,
      message: 'This year’s slice-of-life scene has already been resolved.',
    };
  }
  const choice = activeScene.choices.find((c) => c.id === choiceId);
  if (!choice) {
    return { state, success: false, passed: false, message: 'Choice not found.' };
  }
  const upfrontCost = choice.requiredCredits;
  if (upfrontCost > 0 && state.credits < upfrontCost) {
    return {
      state,
      success: false,
      passed: false,
      message: `Need ${upfrontCost.toLocaleString()} cr for this choice.`,
    };
  }

  const passed =
    choice.checkChancePct === null ? true : rng() * 100 < choice.checkChancePct;
  const effects = passed ? choice.successEffects : choice.failEffects;
  const narrative = passed ? choice.successText : choice.failText;
  const { nextState, deltaTags } = applySceneEffects(state, effects);
  const daily = ensureDailyLifeState(nextState);

  const summary =
    deltaTags.length > 0 ? `${narrative} (${deltaTags.join(' · ')})` : narrative;

  const entry = makeChronicle(
    nextState,
    'daily_scene',
    'life',
    activeScene.title,
    summary
  );

  return {
    state: enforceAttributeHardCaps({
      ...nextState,
      dailyLife: {
        ...daily,
        resolvedSceneYear: state.currentYear,
        lastSceneSummary: summary,
      },
      chronicle: [entry, ...nextState.chronicle],
    }),
    success: true,
    passed,
    message: summary,
  };
}
