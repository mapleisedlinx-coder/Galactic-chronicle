import { prependChronicle } from '../chronicle/entries';
import { ensureGalacticExpansionState } from '../travelLog';
import expansionData from '../../data/galactic_expansion.json';
import { makeUniqueChronicleId } from '../chronicleIds';
import type {
  CharacterState,
  ChronicleEntry,
  DynastyAncestorSummary,
  ForgedGearItem,
  GalacticExpansionState,
  GameCatalog,
} from '../types';

export const EXPANSION_CATALOG = expansionData;

export interface ExpansionActionResult {
  state: CharacterState;
  success: boolean;
  message: string;
}

export interface CrewPassiveSummary {
  combatAttackPct: number;
  combatDefensePct: number;
  duelFocusPct: number;
  bountyPowerPct: number;
  convoySafetyPct: number;
  espionageEdgePct: number;
  avgLoyalty: number;
}

export interface ForgedGearBonusSummary {
  combatBonus: number;
  duelBonus: number;
  intimidationBonus: number;
  activeLightsaber: ForgedGearItem | null;
}

export interface DynastyInheritancePreview {
  dynastyName: string;
  nextGeneration: number;
  inheritedCredits: number;
  reservedLiabilities: number;
  publicRestitution: number;
  inheritedCreditPct: number;
  inheritedRepPct: number;
  carriedFactionCount: number;
  inheritedItems: ForgedGearItem[];
  inheritedFlagshipName: string | null;
  inheritedFlagshipId: string | null;
}

export interface HoloBiographyReport {
  characterName: string;
  dynastyName: string;
  generation: number;
  speciesName: string;
  eraName: string;
  age: number;
  alive: boolean;
  currentYear: number;
  credits: number;
  currentCareerTitle: string;
  visitedPlanets: Array<{ id: string; name: string; gridCoord: string }>;
  factionsServed: string[];
  factionsBetrayed: string[];
  forgedHeirlooms: ForgedGearItem[];
  militaryWins: number;
  militaryBattles: number;
  duelsWon: number;
  duelsFought: number;
  bountiesCompleted: number;
  bountiesAlive: number;
  sabaccWins: number;
  convoysCompleted: number;
  coupsExecuted: number;
  canonDivergenceCount: number;
  canonDivergencePct: number;
  flippedWorldSummaries: Array<{ planetName: string; gridCoord: string; newController: string }>;
  ancestors: DynastyAncestorSummary[];
}

export function resolveCurrentJobTitle(state: CharacterState, catalog: GameCatalog): string {
  if (state.currentJobId) {
    const found = catalog.jobs.find((j) => j.id === state.currentJobId);
    if (found) return found.title;
  }
  if (state.careerHistory.length > 0) {
    return state.careerHistory[state.careerHistory.length - 1].title;
  }
  return 'Galactic Citizen';
}

export function pushExpansionChronicle(
  state: CharacterState,
  title: string,
  body: string,
  type: ChronicleEntry['type']
): CharacterState {
  const id = makeUniqueChronicleId('chron_exp', state.currentYear, state.chronicle, state.age);
  const entry: ChronicleEntry = {
    id,
    year: state.currentYear,
    age: state.age,
    type,
    title,
    body,
  };
  return {
    ...state,
    chronicle: prependChronicle(entry, state.chronicle),
  };
}

export function updateExpansionState(
  state: CharacterState,
  updater: (exp: GalacticExpansionState) => GalacticExpansionState
): CharacterState {
  const current = ensureGalacticExpansionState(state);
  return {
    ...state,
    expansionState: updater(current),
  };
}
