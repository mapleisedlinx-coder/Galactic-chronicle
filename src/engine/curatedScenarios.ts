import deepLifeCatalogJson from '../data/deep_life_systems.json';
import { generateRandomCitizenName } from './characterRandomizer';
import { isLivingSpouseRelationship } from './personal/relationships';
import type {
  CharacterState,
  CreateCharacterOptions,
  GameCatalog,
  ScenarioDef,
  ScenarioGoalDef,
} from './types';

export const EXTRA_CURATED_SCENARIOS: ScenarioDef[] = [
  {
    id: 'scenario_corellian_dynasty',
    title: 'Corellian Trade Dynasty',
    subtitle: 'New Republic · House Founder & Merchant Heir',
    difficulty: 'Standard',
    eraId: 'new_republic',
    startingYear: 9,
    speciesId: 'human',
    homeworld: 'Corellia',
    factionId: 'independent_civilian',
    originId: 'core_aristocrat',
    startingAge: 21,
    forceSensitive: false,
    startingCredits: 4500,
    statBonuses: {
      charisma: 14,
      intellect: 10,
    },
    briefing:
      'Imperial charters are void and the Corellian shipyards are wide open in 9 ABY. Turn a modest family stake into a 100,000-credit commercial house with roots that outlive you.',
    goals: [
      {
        id: 'amass_100k',
        label: 'Accumulate 100,000 credits in personal wealth',
        type: 'credits',
        target: 100000,
      },
      {
        id: 'corellian_standing_65',
        label: 'Reach 65+ Local Standing on any planet',
        type: 'local_standing',
        target: 65,
      },
      {
        id: 'secure_dynasty_root',
        label: 'Marry, raise an heir, or purchase a family property',
        type: 'family_or_home',
        target: 1,
      },
    ],
  },
  {
    id: 'scenario_imperial_admiral',
    title: 'Admiral Under Scrutiny',
    subtitle: 'Reign of the Empire · Fleet Officer at the Razor Edge',
    difficulty: 'Hard',
    eraId: 'reign_of_empire',
    startingYear: -10,
    speciesId: 'human',
    homeworld: 'Coruscant',
    factionId: 'galactic_empire',
    originId: 'fleet_line_heir',
    startingAge: 22,
    forceSensitive: false,
    startingCredits: 2400,
    statBonuses: {
      combat: 12,
      intellect: 12,
      charisma: 8,
    },
    briefing:
      'In 10 BBY, Imperial Navy politics are deadlier than Rebel ambushes. Climb into senior command, keep your intellect razor-sharp, and survive the ISB long enough to carve out a legacy.',
    goals: [
      {
        id: 'imperial_rank_4',
        label: 'Reach Career Rank Tier 4 or higher',
        type: 'min_rank_tier',
        target: 4,
      },
      {
        id: 'imperial_intellect_80',
        label: 'Reach 80+ Intellect under scrutiny',
        type: 'stat_intellect',
        target: 80,
      },
      {
        id: 'imperial_age_40',
        label: 'Survive to Age 40 with career intact',
        type: 'reach_age',
        target: 40,
      },
    ],
  },
];

const BASE_SCENARIOS = ((deepLifeCatalogJson as unknown as { scenarios?: ScenarioDef[] }).scenarios ?? []);

export function getExtraCuratedScenarioById(scenarioId: string | null | undefined): ScenarioDef | null {
  if (!scenarioId) return null;
  return EXTRA_CURATED_SCENARIOS.find((s) => s.id === scenarioId) ?? null;
}

export function getAllCuratedScenarios(): ScenarioDef[] {
  return [...BASE_SCENARIOS, ...EXTRA_CURATED_SCENARIOS];
}

export function getCuratedScenarioById(scenarioId: string | null | undefined): ScenarioDef | null {
  if (!scenarioId) return null;
  return getAllCuratedScenarios().find((s) => s.id === scenarioId) ?? null;
}

export interface EvaluatedScenarioGoal {
  id: string;
  label: string;
  completed: boolean;
  progressText: string;
}

export interface EvaluatedScenarioView {
  scenarioId: string;
  title: string;
  subtitle: string;
  difficulty: 'Standard' | 'Hard';
  briefing: string;
  completedCount: number;
  totalCount: number;
  completed: boolean;
  completedYear: number | null;
  goals: EvaluatedScenarioGoal[];
}

function describeGoalProgress(state: CharacterState, goal: ScenarioGoalDef, done: boolean): string {
  if (done) return 'Complete';
  const dl = state.deepLife;
  const worldsVisited = Object.keys(state.worldStory?.worldRecords ?? {}).length;
  const completedStories = Object.values(state.worldStory?.worldRecords ?? {}).filter(
    (w) => w.storyCompleted
  ).length;
  const maxStanding = Object.values(state.worldStory?.worldRecords ?? {}).reduce(
    (m, w) => Math.max(m, w.standing),
    0
  );
  const peakRank = Math.max(
    1,
    state.highestRankTier ?? 1,
    ...(state.careerHistory ?? []).map((e) => e.rankTier ?? 1)
  );

  switch (goal.type) {
    case 'worlds_visited':
      return `${worldsVisited} / ${goal.target} worlds`;
    case 'reach_age':
      return `Age ${state.age} / ${goal.target}`;
    case 'force_or_world_story':
      return `Force ${state.forceLevel}/${goal.target} · ${completedStories} story`;
    case 'learn_language':
      return dl?.knownLanguages.includes(goal.targetStr ?? '') ? 'Fluent' : 'Not yet learned';
    case 'credits':
      return `${Math.max(state.credits, state.peakCredits ?? 0).toLocaleString()} / ${goal.target.toLocaleString()} cr`;
    case 'world_story_complete':
      return `${completedStories} / ${goal.target} completed`;
    case 'species_action':
      return `${dl?.speciesActionsPerformed ?? 0} / ${goal.target} done`;
    case 'languages_count':
      return `${dl?.knownLanguages.length ?? 1} / ${goal.target} tongues`;
    case 'tier_or_credits':
      return `Tier ${peakRank}/3 · ${state.credits.toLocaleString()}/${goal.target.toLocaleString()} cr`;
    case 'family_or_home': {
      const hasHome = (state.realEstate?.properties?.length ?? 0) > 0;
      const hasFam = state.relationships.some(
        (r) => (r.alive !== false && r.isChild) || isLivingSpouseRelationship(r)
      );
      return hasHome || hasFam ? 'Complete' : 'No home or family yet';
    }
    case 'local_standing':
      return `${maxStanding} / ${goal.target} standing`;
    case 'stat_intellect':
      return `${state.stats.intellect} / ${goal.target} Intellect`;
    case 'stat_combat':
      return `${state.stats.combat} / ${goal.target} Combat`;
    case 'epithets_count':
      return `${dl?.unlockedEpithetIds.length ?? 0} / ${goal.target} epithets`;
    case 'wardrobe':
      return dl?.equippedWardrobeId === goal.targetStr ? 'Equipped' : 'Not equipped';
    case 'min_rank_tier':
      return `Tier ${peakRank} / ${goal.target}`;
    default:
      return 'In progress';
  }
}

export function evaluateCuratedScenarioView(state: CharacterState): EvaluatedScenarioView | null {
  const active = state.activeScenario;
  if (!active) return null;
  const def = getCuratedScenarioById(active.scenarioId);
  if (!def) return null;

  const doneSet = new Set(active.completedGoalIds ?? []);
  const goals: EvaluatedScenarioGoal[] = def.goals.map((g) => {
    const completed = doneSet.has(g.id);
    return {
      id: g.id,
      label: g.label,
      completed,
      progressText: describeGoalProgress(state, g, completed),
    };
  });
  const completedCount = goals.filter((g) => g.completed).length;

  return {
    scenarioId: def.id,
    title: def.title,
    subtitle: def.subtitle,
    difficulty: def.difficulty,
    briefing: def.briefing,
    completedCount,
    totalCount: goals.length,
    completed: active.completed || (goals.length > 0 && completedCount === goals.length),
    completedYear: active.completedYear,
    goals,
  };
}

export function buildScenarioLaunchOptions(
  scenarioId: string,
  catalog: GameCatalog,
  customName?: string
): CreateCharacterOptions | null {
  const def = getCuratedScenarioById(scenarioId);
  if (!def) return null;

  const era = catalog.eras.find((e) => e.id === def.eraId) ?? catalog.eras[0];
  const resolvedName =
    customName?.trim() ||
    generateRandomCitizenName(undefined, Math.random, {
      speciesId: def.speciesId,
      factionId: def.factionId,
      eraId: era?.id ?? def.eraId,
      style: 'species_era',
    });

  return {
    name: resolvedName,
    eraId: era?.id ?? def.eraId,
    speciesId: def.speciesId,
    homeworld: def.homeworld,
    factionId: def.factionId,
    startingYear: def.startingYear,
    startingAge: def.startingAge,
    forceSensitive: def.forceSensitive,
    originId: def.originId,
    scenarioId: def.id,
  };
}
