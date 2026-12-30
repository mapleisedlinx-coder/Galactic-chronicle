import { clampInteger as clamp } from '../limits';
import deepLifeCatalogJson from '../../data/deep_life_systems.json';
import type {
  AdultActivityDef,
  BodyModDef,
  CharacterState,
  ChronicleEntry,
  DeepLifeState,
  EpithetDef,
  GalacticLanguageDef,
  InsurancePlanDef,
  LifetimeAchievementDef,
  MentalWellnessActionDef,
  ScenarioDef,
  SpeciesHeritageDef,
  StarWarsIllnessDef,
  ViceDef,
  WardrobeStyleDef,
} from '../types';
import { makeUniqueChronicleId } from '../chronicleIds';
import { getWeeklyChallengeByScenarioId } from '../weeklyChallenge';
import { getExtraCuratedScenarioById } from '../curatedScenarios';

interface DeepLifeCatalog {
  speciesHeritages: SpeciesHeritageDef[];
  languages: GalacticLanguageDef[];
  illnesses: StarWarsIllnessDef[];
  vices: ViceDef[];
  mentalWellnessActions: MentalWellnessActionDef[];
  wardrobeStyles: WardrobeStyleDef[];
  epithets: EpithetDef[];
  insurancePlans: InsurancePlanDef[];
  scenarios: ScenarioDef[];
  achievements: LifetimeAchievementDef[];
  adultActivities: AdultActivityDef[];
  bodyMods: BodyModDef[];
}

export const CATALOG = deepLifeCatalogJson as unknown as DeepLifeCatalog;

export const ACHIEVEMENTS_STORAGE_KEY = 'galactic_chronicle_achievements_v1';
export const MIN_EPITHET_AGE = 18;

export function appendChronicle(
  state: CharacterState,
  category: 'life' | 'family' | 'finance' | 'health' | 'milestone',
  text: string
): ChronicleEntry[] {
  const entryType: ChronicleEntry['type'] =
    category === 'milestone' ? 'milestone' : 'life';
  const titleMap: Record<'life' | 'family' | 'finance' | 'health' | 'milestone', string> = {
    life: 'Personal Milestone',
    family: 'Family & Household',
    finance: 'Financial Registry',
    health: 'Medbay & Wellness',
    milestone: 'Galactic Distinction',
  };
  return [
    ...state.chronicle,
    {
      id: makeUniqueChronicleId('deep', state.currentYear, state.chronicle, state.age),
      year: state.currentYear,
      age: state.age,
      type: entryType,
      title: titleMap[category],
      body: text,
    },
  ];
}

export function getDeepLifeCatalog(): DeepLifeCatalog {
  return CATALOG;
}

export function getSpeciesHeritageProfile(speciesId: string): SpeciesHeritageDef {
  return (
    CATALOG.speciesHeritages.find((h) => h.speciesId === speciesId) ??
    CATALOG.speciesHeritages[0]
  );
}

export function getWardrobeStyleById(styleId: string | null | undefined): WardrobeStyleDef {
  return (
    CATALOG.wardrobeStyles.find((w) => w.id === styleId) ??
    CATALOG.wardrobeStyles[0]
  );
}

export function getEpithetById(epithetId: string | null | undefined): EpithetDef | null {
  if (!epithetId) return null;
  return CATALOG.epithets.find((e) => e.id === epithetId) ?? null;
}

export function getScenarioById(scenarioId: string | null | undefined): ScenarioDef | null {
  if (!scenarioId) return null;
  const curated = CATALOG.scenarios.find((s) => s.id === scenarioId);
  if (curated) return curated;
  const extra = getExtraCuratedScenarioById(scenarioId);
  if (extra) return extra;
  return getWeeklyChallengeByScenarioId(scenarioId)?.scenarioDef ?? null;
}

export function createInitialDeepLifeState(speciesId: string): DeepLifeState {
  const heritage = getSpeciesHeritageProfile(speciesId);
  const native = Array.from(new Set(['basic', ...heritage.nativeLanguages]));
  return {
    knownLanguages: native,
    speciesActionCooldowns: {},
    speciesActionsPerformed: 0,
    activeIllnesses: [],
    curedIllnessCount: 0,
    vices: {},
    rehabCompletedCount: 0,
    stress: 8,
    traumaNote: null,
    lastWellnessYear: null,
    ownedWardrobeIds: ['faction_default'],
    equippedWardrobeId: 'faction_default',
    showScarsOnPortrait: true,
    unlockedEpithetIds: [],
    equippedEpithetId: null,
    activeInsuranceIds: [],
    bankruptciesFiled: 0,
    lastBankruptcyYear: null,
    prenupSigned: false,
    divorceCount: 0,
    childFocusById: {},
    parentCareCount: 0,
    siblingReconcileCount: 0,
    lastFamilyActionYear: null,
    matureContentEnabled: true,
    ownedBodyModIds: [],
    willDirective: 'primary_heir',
    adultNightsCount: 0,
    scandalsSurvived: 0,
    lastAdultActivityYear: null,
  };
}

export function ensureDeepLifeState(state: CharacterState): DeepLifeState {
  const base = createInitialDeepLifeState(state.speciesId);
  const existing = state.deepLife;
  if (!existing) return base;
  const isMinor = state.age < MIN_EPITHET_AGE;
  return {
    ...base,
    ...existing,
    knownLanguages:
      Array.isArray(existing.knownLanguages) && existing.knownLanguages.length > 0
        ? Array.from(new Set(existing.knownLanguages))
        : base.knownLanguages,
    ownedWardrobeIds:
      Array.isArray(existing.ownedWardrobeIds) && existing.ownedWardrobeIds.length > 0
        ? Array.from(new Set(['faction_default', ...existing.ownedWardrobeIds]))
        : base.ownedWardrobeIds,
    activeIllnesses: Array.isArray(existing.activeIllnesses) ? existing.activeIllnesses : [],
    unlockedEpithetIds: isMinor
      ? []
      : Array.isArray(existing.unlockedEpithetIds)
        ? existing.unlockedEpithetIds
        : [],
    equippedEpithetId: isMinor ? null : existing.equippedEpithetId ?? null,
    activeInsuranceIds: Array.isArray(existing.activeInsuranceIds) ? existing.activeInsuranceIds : [],
    vices: existing.vices ?? {},
    speciesActionCooldowns: existing.speciesActionCooldowns ?? {},
    childFocusById: existing.childFocusById ?? {},
    stress: clamp(existing.stress ?? 8, 0, 100),
    matureContentEnabled: existing.matureContentEnabled ?? true,
    ownedBodyModIds: Array.isArray(existing.ownedBodyModIds) ? Array.from(new Set(existing.ownedBodyModIds)) : [],
    willDirective: existing.willDirective ?? 'primary_heir',
    adultNightsCount: existing.adultNightsCount ?? 0,
    scandalsSurvived: existing.scandalsSurvived ?? 0,
    lastAdultActivityYear: existing.lastAdultActivityYear ?? null,
  };
}
