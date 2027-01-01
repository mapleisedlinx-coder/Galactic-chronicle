import type { CharacterOriginId } from './timeline';
import type { WorldStandingTierId } from './settlement';

export interface WorldStandingTierDef {
  id: WorldStandingTierId;
  label: string;
  minScore: number;
  maxScore: number;
  rentDiscountPct: number;
  mealDiscountPct: number;
  checkpointProtection: boolean;
  annualMoraleDelta: number;
  perkSummary: string;
}

export interface HomeworldRootTraitDef {
  id: string;
  name: string;
  tagline: string;
  bonusSummary: string;
  bonuses: {
    intellect?: number;
    combat?: number;
    charisma?: number;
    forceLevel?: number;
    morale?: number;
    travelDiscountPct?: number;
    rentDiscountPct?: number;
    standingGainBonus?: number;
  };
}

export interface WorldStoryChoiceDef {
  id: string;
  label: string;
  statCheck?: {
    stat: 'intellect' | 'combat' | 'charisma' | 'forceLevel';
    difficulty: number;
  };
  costCredits?: number;
  standingDelta: number;
  creditsDelta: number;
  moraleDelta: number;
  repDelta: number;
  heatDelta: number;
  outcomeSuccess: string;
  outcomeFail: string;
}

export interface WorldStoryChapterDef {
  chapter: 1 | 2 | 3;
  title: string;
  landmark: string;
  memoryTag: string;
  prompt: string;
  choices: WorldStoryChoiceDef[];
}

export interface WorldNarrativeProfileDef {
  id: string;
  landmarks: string[];
  sensoryFlavor: string;
  homeworldTrait: HomeworldRootTraitDef;
  arrivalIntro: string;
  storylineTitle: string;
  chapters: WorldStoryChapterDef[];
}

export interface PlanetWorldRecord {
  planetId: string;
  planetName: string;
  standing: number;
  yearsLived: number;
  visits: number;
  lastSeenControllerId: string;
  storyChapter: 0 | 1 | 2 | 3;
  storyCompleted: boolean;
  notableMemories: string[];
  firstVisitYear: number;
  lastVisitYear: number;
  /** At most one rewarded arrival offer per actual world/year. Zero ordinal marks an already visited legacy site. */
  arrivalOfferYear?: number;
  arrivalOfferVisit?: number;
}

export interface PendingWorldArrivalChoice {
  id: string;
  label: string;
  hint: string;
  costCredits?: number;
  statCheck?: { stat: 'intellect' | 'combat' | 'charisma'; difficulty: number };
  standingDelta: number;
  creditsDelta: number;
  moraleDelta: number;
  repDelta: number;
  heatDelta: number;
  outcomeText: string;
}

export interface PendingWorldArrival {
  episode?: import('../mobilityTickets').ArrivalEpisode;
  recoveryOnly?: boolean;
  planetId: string;
  planetName: string;
  region: string;
  controllerId: string;
  controllerName: string;
  landmark: string;
  reason: 'first_visit' | 'regime_change';
  previousControllerName?: string;
  frictionLevel: 'allied' | 'neutral' | 'tense' | 'hostile';
  curfewLabel: string;
  introProse: string;
  checkpointNote: string;
  choices: PendingWorldArrivalChoice[];
}

export interface WorldRegimeAssessment {
  controllerId: string;
  controllerName: string;
  frictionLevel: 'allied' | 'neutral' | 'tense' | 'hostile';
  frictionLabel: string;
  curfewLevel: 'open' | 'cautious' | 'curfew' | 'martial';
  curfewLabel: string;
  travelFareModifierPct: number;
  checkpointRiskPct: number;
  heatGainModifier: number;
  summary: string;
}

export interface WorldStoryState {
  homeworldPlanetId: string;
  homeworldName: string;
  homeworldTraitId: string;
  homeworldTraitName: string;
  worldRecords: Record<string, PlanetWorldRecord>;
  pendingArrival: PendingWorldArrival | null;
  lastStoryStepYear: number | null;
  lastRegimeAlertYear: number | null;
}

export interface SpeciesHeritageActionDef {
  id: string;
  label: string;
  description: string;
  cost: number;
  cooldownYears: number;
  effects: {
    health?: number;
    morale?: number;
    intellect?: number;
    combat?: number;
    charisma?: number;
    credits?: number;
    factionRep?: number;
    relationshipBoost?: number;
    stressDelta?: number;
  };
  chronicleText: string;
}

export interface SpeciesHeritageDef {
  speciesId: string;
  title: string;
  summary: string;
  passiveNote: string;
  nativeLanguages: string[];
  actions: SpeciesHeritageActionDef[];
}

export interface GalacticLanguageDef {
  id: string;
  name: string;
  region: string;
  studyCost: number;
  minIntellect: number;
  protocolDroidCovers: boolean;
  bonusSummary: string;
}

export interface StarWarsIllnessDef {
  id: string;
  name: string;
  severity: 'mild' | 'moderate' | 'severe';
  annualHealthPenalty: number;
  annualMoralePenalty: number;
  cureCost: number;
  treatmentLabel: string;
  description: string;
  loreFlavor: string;
}

export interface ActiveIllnessRecord {
  id: string;
  name: string;
  severity: 'mild' | 'moderate' | 'severe';
  contractedYear: number;
  yearsActive: number;
}

export interface ViceDef {
  id: string;
  name: string;
  costPerUse: number;
  stressRelief: number;
  moraleBoost: number;
  healthRisk: number;
  rehabCost: number;
  rehabLabel: string;
  description: string;
}

export interface ActiveViceRecord {
  id: string;
  severity: number; // 0-100
  lastIndulgedYear: number | null;
}

export interface MentalWellnessActionDef {
  id: string;
  label: string;
  cost: number;
  stressDelta: number;
  moraleDelta: number;
  healthDelta: number;
  description: string;
}

export interface WardrobeStyleDef {
  id: string;
  name: string;
  cost: number;
  description: string;
  charismaBonus: number;
  attireOverride?: string;
  outfitPrimary?: string;
  outfitTrim?: string;
}

export interface EpithetDef {
  id: string;
  title: string;
  requirement: string;
  flavor: string;
}

export interface InsurancePlanDef {
  id: 'medbay_life' | 'starship_hull' | 'property_siege';
  name: string;
  annualPremium: number;
  coverageSummary: string;
}

export interface ChildUpbringingRecord {
  childId: string;
  focus: 'academy' | 'trade' | 'force_watch' | 'compassion' | 'martial';
  personalityTrait: string;
  lastGuidedYear: number;
  sessionsCount: number;
}

export interface SandboxRulesConfig {
  challenge?: number;
  difficulty?: 'casual' | 'standard' | 'hard' | 'survival';
  childMortality?:import('../childMortality').ChildMortality;
  history?: 'fixed' | 'adaptive' | 'free';
  instability?: number;
  frequency?: number;
  startingAge?: number;
  profession?: number;
  vocationRank?: number;
  forcePotential?: number;
  lifespan?: number;
  extraLives?: boolean;
  unlimitedActions?: boolean;
  ironman?: boolean;
  noAgeLimit?: boolean;
  startingCreditsOverride?: number;
  forceLock?: 'default' | 'always' | 'never';
}

export interface ScenarioGoalDef {
  id: string;
  label: string;
  type: string;
  target: number;
  targetStr?: string;
}

export interface ScenarioDef {
  id: string;
  title: string;
  subtitle: string;
  difficulty: 'Standard' | 'Hard';
  eraId: string;
  startingYear: number;
  speciesId: string;
  homeworld: string;
  factionId: string;
  originId: CharacterOriginId;
  startingAge: number;
  forceSensitive: boolean;
  startingCredits: number;
  statBonuses?: Partial<Record<'health' | 'morale' | 'intellect' | 'combat' | 'charisma', number>>;
  briefing: string;
  goals: ScenarioGoalDef[];
}

export interface ActiveScenarioProgress {
  scenarioId: string;
  title: string;
  subtitle: string;
  completedGoalIds: string[];
  completed: boolean;
  completedYear: number | null;
}

export interface LifetimeAchievementDef {
  id: string;
  title: string;
  category: string;
  description: string;
}

export type WillDirectiveId =
  | 'primary_heir'
  | 'equal_children'
  | 'spouse_and_heirs'
  | 'galactic_charity';

export interface AdultActivityDef {
  id: string;
  name: string;
  category: 'nightlife' | 'romance' | 'high_stakes' | 'underbelly';
  cost: number;
  summary: string;
  requiresPartnerOrSpouse?: boolean;
  moraleDelta: number;
  stressDelta: number;
  charismaDelta?: number;
  combatDelta?: number;
  healthRisk?: number;
  heatDelta?: number;
  scandalChance?: number;
  gambleWinMin?: number;
  gambleWinMax?: number;
  gambleWinChance?: number;
  viceRiskId?: string;
}

export interface BodyModDef {
  id: string;
  name: string;
  kind: 'tattoo' | 'cyber_aesthetic';
  cost: number;
  description: string;
  statBonuses: Partial<Record<'morale' | 'intellect' | 'combat' | 'charisma', number>>;
  alignmentDelta?: number;
}

export interface DeepLifeState {
  knownLanguages: string[];
  speciesActionCooldowns: Record<string, number>;
  speciesActionsPerformed: number;
  activeIllnesses: ActiveIllnessRecord[];
  curedIllnessCount: number;
  vices: Record<string, ActiveViceRecord>;
  rehabCompletedCount: number;
  stress: number;
  traumaNote: string | null;
  lastWellnessYear: number | null;
  ownedWardrobeIds: string[];
  equippedWardrobeId: string;
  showScarsOnPortrait: boolean;
  unlockedEpithetIds: string[];
  equippedEpithetId: string | null;
  activeInsuranceIds: Array<'medbay_life' | 'starship_hull' | 'property_siege'>;
  bankruptciesFiled: number;
  lastBankruptcyYear: number | null;
  prenupSigned: boolean;
  divorceCount: number;
  childFocusById: Record<string, ChildUpbringingRecord>;
  parentCareCount: number;
  siblingReconcileCount: number;
  lastFamilyActionYear: number | null;
  /** 18+ Adult life systems */
  matureContentEnabled: boolean;
  ownedBodyModIds: string[];
  willDirective: WillDirectiveId;
  willFiled?: boolean;
  adultNightsCount: number;
  scandalsSurvived: number;
  lastAdultActivityYear: number | null;
}
