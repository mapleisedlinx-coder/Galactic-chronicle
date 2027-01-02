import {hasActiveMedicalInsurance} from './insuranceCoverage';
import {isReplayLife} from '../replay/model';
import {tickReplayProgress} from '../replay/progress';
import type { ActiveScenarioProgress, CharacterState, DeepLifeState, SandboxRulesConfig } from '../types';
import { readSafeJson, writeSafeJson } from '../safeStorage';
import { computeChallengeLegacyScoreEstimate, saveWeeklyChallengeRecord } from '../weeklyChallenge';
import {
  ACHIEVEMENTS_STORAGE_KEY,
  MIN_EPITHET_AGE,
  getScenarioById,
  ensureDeepLifeState,
} from './profile';
import { isLivingSpouseRelationship } from './relationships';

export function evaluateUnlockedEpithets(state: CharacterState): string[] {
  if (state.age < MIN_EPITHET_AGE) {
    return [];
  }
  const dl = ensureDeepLifeState(state);
  const unlocked = new Set<string>(dl.unlockedEpithetIds);
  const worldsVisited = Object.keys(state.worldStory?.worldRecords ?? {}).length;
  const completedWorldStory = Object.values(state.worldStory?.worldRecords ?? {}).some((w) => w.storyCompleted);
  const maxWorldStanding = Object.values(state.worldStory?.worldRecords ?? {}).reduce(
    (max, w) => Math.max(max, w.standing),
    0
  );
  const childrenCount = state.relationships.filter((r) => r.isChild || /child|son|daughter|heir/i.test(r.role)).length;
  const ownedProps = (state.realEstate?.properties?.length ?? 0) + (state.ownedVenues?.length ?? 0);

  if (worldsVisited >= 3) unlocked.add('epithet_horizon_walker');
  if (state.galactic_heat >= 40 || (state.crimeNotoriety ?? 0) >= 40) unlocked.add('epithet_ghost_outer_rim');
  if (state.credits >= 100000 || ownedProps >= 2) unlocked.add('epithet_architect_fortune');
  if (state.stats.combat >= 75) unlocked.add('epithet_ironclad_duelist');
  if (state.stats.charisma >= 75 || maxWorldStanding >= 70) unlocked.add('epithet_voice_of_the_people');
  if (dl.knownLanguages.length >= 3) unlocked.add('epithet_polyglot_envoy');
  if (state.forceSensitive && state.forceAlignment >= 60) unlocked.add('epithet_beacon_of_light');
  if (state.forceSensitive && state.forceAlignment <= -60) unlocked.add('epithet_shadow_sovereign');
  if (dl.curedIllnessCount >= 1 || state.criminalRecord >= 1 || dl.rehabCompletedCount >= 1) {
    unlocked.add('epithet_unbroken');
  }
  if (childrenCount >= 2 || (state.generation ?? 1) >= 2) unlocked.add('epithet_pillar_dynasty');
  if (completedWorldStory) unlocked.add('epithet_world_champion');
  if (state.stats.intellect >= 80) unlocked.add('epithet_grand_savant');
  if (state.speciesId === 'droid' && (dl.speciesActionsPerformed >= 1 || state.age >= 25)) {
    unlocked.add('epithet_free_automaton');
  }
  if (state.speciesId === 'clone' && (dl.speciesActionsPerformed >= 1 || state.age >= 18)) {
    unlocked.add('epithet_brother_unbroken');
  }
  if ((state.underworldCantina?.rackets?.length ?? 0) >= 1) unlocked.add('epithet_syndicate_kingpin');
  if ((state.highestRankTier ?? 1) >= 6 || state.age >= 70) unlocked.add('epithet_living_legend');

  return Array.from(unlocked);
}

export function evaluateScenarioProgress(state: CharacterState): ActiveScenarioProgress | null {
  const active = state.activeScenario;
  if (!active) return null;
  const def = getScenarioById(active.scenarioId);
  if (!def) return active;

  const dl = ensureDeepLifeState(state);
  const worldsVisited = Object.keys(state.worldStory?.worldRecords ?? {}).length;
  const completedWorldStories = Object.values(state.worldStory?.worldRecords ?? {}).filter(
    (w) => w.storyCompleted
  ).length;
  const maxStanding = Object.values(state.worldStory?.worldRecords ?? {}).reduce(
    (m, w) => Math.max(m, w.standing),
    0
  );
  const hasFamilyOrHome =
    state.relationships.some((r) => (r.alive !== false && r.isChild) || isLivingSpouseRelationship(r)) ||
    (state.realEstate?.properties?.length ?? 0) > 0;

  const completedGoalIds = new Set<string>(active.completedGoalIds);
  for (const goal of def.goals) {
    let met = false;
    switch (goal.type) {
      case 'worlds_visited':
        met = worldsVisited >= goal.target;
        break;
      case 'reach_age':
        met = state.age >= goal.target && state.alive;
        break;
      case 'force_or_world_story':
        met = state.forceLevel >= goal.target || completedWorldStories >= 1;
        break;
      case 'learn_language':
        met = Boolean(goal.targetStr && dl.knownLanguages.includes(goal.targetStr));
        break;
      case 'credits':
        met = state.credits >= goal.target || state.peakCredits >= goal.target;
        break;
      case 'world_story_complete':
        met = completedWorldStories >= goal.target;
        break;
      case 'species_action':
        met = dl.speciesActionsPerformed >= goal.target;
        break;
      case 'languages_count':
        met = dl.knownLanguages.length >= goal.target;
        break;
      case 'tier_or_credits':
        met = (state.highestRankTier ?? 1) >= 3 || state.credits >= goal.target;
        break;
      case 'family_or_home':
        met = hasFamilyOrHome;
        break;
      case 'local_standing':
        met = maxStanding >= goal.target;
        break;
      case 'stat_intellect':
        met = state.stats.intellect >= goal.target;
        break;
      case 'stat_combat':
        met = state.stats.combat >= goal.target;
        break;
      case 'epithets_count':
        met = dl.unlockedEpithetIds.length >= goal.target;
        break;
      case 'wardrobe':
        met = Boolean(goal.targetStr && dl.equippedWardrobeId === goal.targetStr);
        break;
      case 'min_rank_tier': {
        const histMax = (state.careerHistory ?? []).reduce(
          (m, e) => Math.max(m, e.rankTier ?? 1),
          1
        );
        met = Math.max(1, histMax, state.highestRankTier ?? 1) >= goal.target;
        break;
      }
      case 'min_legacy_score':
        met = computeChallengeLegacyScoreEstimate(state) >= goal.target;
        break;
      default:
        break;
    }
    if (met) completedGoalIds.add(goal.id);
  }

  const allDone = def.goals.every((g) => completedGoalIds.has(g.id));
  return {
    ...active,
    completedGoalIds: Array.from(completedGoalIds),
    completed: allDone,
    completedYear: allDone ? active.completedYear ?? state.currentYear : null,
  };
}

export function loadUnlockedAchievements(): Record<string, string> {
  const parsed = readSafeJson<unknown>(ACHIEVEMENTS_STORAGE_KEY, {});
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
  const clean: Record<string, string> = {};
  for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
    if (typeof v === 'string') clean[k] = v;
  }
  return clean;
}

export function saveUnlockedAchievements(map: Record<string, string>): void {
  writeSafeJson(ACHIEVEMENTS_STORAGE_KEY, map);
}

export function evaluateLifetimeAchievements(
  state: CharacterState,
  existingMap: Record<string, string> = loadUnlockedAchievements()
): { unlockedMap: Record<string, string>; newlyUnlockedIds: string[] } {
  if(isReplayLife(state))return {unlockedMap:existingMap,newlyUnlockedIds:[]};
  const dl = ensureDeepLifeState(state);
  const next = { ...existingMap };
  const newlyUnlockedIds: string[] = [];
  const nowIso = new Date().toISOString();

  const check = (id: string, condition: boolean) => {
    if (condition && !next[id]) {
      next[id] = nowIso;
      newlyUnlockedIds.push(id);
    }
  };

  const worldsVisited = Object.keys(state.worldStory?.worldRecords ?? {}).length;
  const completedWorldStory = Object.values(state.worldStory?.worldRecords ?? {}).some((w) => w.storyCompleted);

  check('ach_first_world_story', completedWorldStory);
  check('ach_galaxy_hopper', worldsVisited >= 5);
  check('ach_polyglot', dl.knownLanguages.length >= 4);
  check('ach_species_pride', dl.speciesActionsPerformed >= 3);
  check('ach_bespoke_style', dl.equippedWardrobeId !== 'faction_default');
  check('ach_titled_legend', Boolean(dl.equippedEpithetId));
  check('ach_plague_survivor', dl.curedIllnessCount >= 1);
  check('ach_clean_slate', dl.rehabCompletedCount >= 1 || (dl.lastWellnessYear !== null && dl.stress <= 15));
  check('ach_insured_mogul', hasActiveMedicalInsurance(state));
  check('ach_phoenix_bankruptcy', dl.bankruptciesFiled >= 1);
  check('ach_guided_heir', Object.keys(dl.childFocusById).length >= 1);
  check('ach_family_keeper', dl.parentCareCount >= 1 || dl.siblingReconcileCount >= 1);
  check('ach_romance_drama', dl.prenupSigned || dl.divorceCount >= 1 || state.relationships.some((r) => /spouse/i.test(r.role)));
  check('ach_millionaire', state.credits >= 250000 || state.peakCredits >= 250000);
  check('ach_force_paragon', state.forceSensitive && state.forceLevel >= 70 && Math.abs(state.forceAlignment) >= 60);
  check('ach_ironman_veteran', Boolean(state.sandboxRules?.ironman && state.age >= 40 && state.alive));
  check('ach_scenario_victor', Boolean(state.activeScenario?.completed));
  check('ach_sentient_free', (state.speciesId === 'droid' || state.speciesId === 'clone') && state.age >= 25);

  if (newlyUnlockedIds.length > 0) {
    saveUnlockedAchievements(next);
  }
  return { unlockedMap: next, newlyUnlockedIds };
}

export function syncDeepLifeMilestones(state: CharacterState): CharacterState {
  const dl = ensureDeepLifeState(state);
  const unlockedEpithetIds = evaluateUnlockedEpithets(state);
  const nextDl: DeepLifeState = {
    ...dl,
    unlockedEpithetIds,
    equippedEpithetId: state.age < MIN_EPITHET_AGE ? null : dl.equippedEpithetId,
  };
  const withEpithets: CharacterState = {
    ...state,
    deepLife: nextDl,
  };
  const nextScenario = evaluateScenarioProgress(withEpithets);
  if (nextScenario && nextScenario.scenarioId.startsWith('weekly_')) {
    const def = getScenarioById(nextScenario.scenarioId);
    const weekId = nextScenario.scenarioId.replace(/^weekly_/, '');
    saveWeeklyChallengeRecord({
      weekId,
      title: def?.title ?? nextScenario.title,
      completedGoals: nextScenario.completedGoalIds.length,
      totalGoals: def?.goals.length ?? 3,
      completed: nextScenario.completed,
      bestLegacyScore: computeChallengeLegacyScoreEstimate(withEpithets),
      characterName: withEpithets.name,
      updatedAt: new Date().toISOString(),
    });
  }
  const updated: CharacterState = {
    ...withEpithets,
    activeScenario: nextScenario,
  };
  evaluateLifetimeAchievements(updated);
  return tickReplayProgress(updated);
}

export function createScenarioInitialProgress(scenarioId: string): ActiveScenarioProgress | null {
  const def = getScenarioById(scenarioId);
  if (!def) return null;
  return {
    scenarioId: def.id,
    title: def.title,
    subtitle: def.subtitle,
    completedGoalIds: [],
    completed: false,
    completedYear: null,
  };
}

export function buildSandboxRulesSummary(rules: SandboxRulesConfig | undefined): string[] {
  if (!rules) return [];
  const notes: string[] = [];
  if (rules.ironman) notes.push('Ironman Mode');
  if (rules.noAgeLimit) notes.push('No Age Cap');
  if (rules.startingCreditsOverride && rules.startingCreditsOverride > 0) {
    notes.push(`${rules.startingCreditsOverride.toLocaleString()} cr Start`);
  }
  if (rules.forceLock === 'always') notes.push('Force Locked On');
  if (rules.forceLock === 'never') notes.push('Non-Force Locked');
  return notes;
}
