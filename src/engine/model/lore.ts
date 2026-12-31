import type { LoreCategory } from './activities';
import type { HousingTierId } from './progression';

export interface LorePerkDefinition {
  id: string;
  title: string;
  summary: string;
  requirementLabel: string;
  unlocked: boolean;
  progressCurrent: number;
  progressTarget: number;
}

export interface LoreMasterySummary {
  studiedCount: number;
  livedEventsCount: number;
  totalMasteryPoints: number;
  countsByCategory: Record<LoreCategory, number>;
  perks: LorePerkDefinition[];
  unlockedPerks: LorePerkDefinition[];
  eventCheckBonusAll: number;
  historicalCheckBonus: number;
  diplomacyCheckBonus: number;
  forceCheckBonus: number;
  checkpointRiskReduction: number;
  heatDampeningPct: number;
}

export type DecisionRippleScope = 'personal' | 'local' | 'sector' | 'galactic';

export type DecisionRippleTone = 'boon' | 'burden' | 'debt' | 'notoriety' | 'alliance';

export interface PersonalRippleTemplate {
  title: string;
  summary: string;
  delayYears?: number;
  tone: DecisionRippleTone;
  followUpHeadline: string;
  followUpText: string;
  creditsDelta?: number;
  moraleDelta?: number;
  healthDelta?: number;
  heatDelta?: number;
  statBonus?: Partial<Record<'intellect' | 'combat' | 'charisma', number>>;
  factionRepDelta?: Record<string, number>;
}

export interface DecisionRippleRecord {
  id: string;
  title: string;
  summary: string;
  sourceEventId: string;
  sourceEventTitle: string;
  createdYear: number;
  triggerYear: number;
  scope: DecisionRippleScope;
  tone: DecisionRippleTone;
  status: 'pending' | 'resolved';
  followUpHeadline: string;
  followUpText: string;
  creditsDelta?: number;
  moraleDelta?: number;
  healthDelta?: number;
  heatDelta?: number;
  statBonus?: Partial<Record<'intellect' | 'combat' | 'charisma', number>>;
  factionRepDelta?: Record<string, number>;
}

export type DailyRoutineId =
  | 'family_homestead_care'
  | 'youngling_school_rhythm'
  | 'youth_club_schedule'
  | 'dawn_commuter'
  | 'cantina_regular'
  | 'garage_tinkerer'
  | 'holo_night_owl'
  | 'quiet_contemplative';

export type HobbyId =
  | 'swoop_racing'
  | 'sabacc_nights'
  | 'holodramas'
  | 'tinkering';

export type CurfewLevel = 'open' | 'cautious' | 'curfew' | 'martial';

export type DailySceneCategory =
  | 'family_childhood'
  | 'checkpoint_law'
  | 'street_encounter'
  | 'cantina_life'
  | 'hobby_moment'
  | 'roommate_home'
  | 'festival_moment';

export type WeddingStyleId = 'intimate_rite' | 'cantina_banquet' | 'planetary_gala';

export interface PlanetLocalDishDef {
  name: string;
  price: number;
  description: string;
  healthDelta: number;
  moraleDelta: number;
}

export interface PlanetDateSpotDef {
  title: string;
  description: string;
  cost: number;
}

export interface PlanetWeddingTraditionDef {
  name: string;
  vowSnippet: string;
  description: string;
}

export interface PlanetNeighborTemplate {
  name: string;
  occupation: string;
  species: string;
}

export interface PlanetLivingProfileData {
  weatherOptions: string[];
  localDish: PlanetLocalDishDef;
  streetSights: string[];
  cantinaName: string;
  dateSpot: PlanetDateSpotDef;
  weddingTradition: PlanetWeddingTraditionDef;
  localCustoms: string;
  neighborNames: PlanetNeighborTemplate[];
}

export interface EraCivicProfileData {
  curfewLevel: CurfewLevel;
  curfewLabel: string;
  patrolPresence: string;
  trendingHoloDrama: string;
  streetMood: string;
}

export interface DailyRoutineDef {
  id: DailyRoutineId;
  name: string;
  tagline: string;
  minAge?: number;
  maxAge?: number;
  annualEffectSummary: string;
  annualDeltas: {
    health?: number;
    morale?: number;
    intellect?: number;
    charisma?: number;
    credits?: number;
    forceIfSensitive?: number;
  };
}

export interface PlanetaryFestivalDef {
  id: string;
  name: string;
  subtitle: string;
  yearMod: number;
  yearOffset: number;
  regions?: string[];
  planetIds?: string[];
  eraIds?: string[];
  cost: number;
  moraleDelta: number;
  affinityDelta: number;
  marketCantinaBoost: number;
  marketCasinoBoost: number;
  marketDrydockBoost: number;
}

export interface HobbyTrackDef {
  id: HobbyId;
  name: string;
  subtitle: string;
  minAge?: number;
  cost: number;
  primaryStat: 'combat' | 'charisma' | 'intellect';
  xpPerSession: number;
  winCredits: number;
  baseMorale: number;
}

export interface DailySceneChoiceEffects {
  credits?: number;
  health?: number;
  morale?: number;
  intellect?: number;
  combat?: number;
  charisma?: number;
  reputation?: number;
  heat?: number;
  roommateAffinity?: number;
}

export interface DailySceneChoiceDef {
  id: string;
  label: string;
  creditCost?: number;
  statCheck?: {
    stat: 'intellect' | 'combat' | 'charisma';
    threshold: number;
  };
  successText: string;
  failText: string;
  successEffects: DailySceneChoiceEffects;
  failEffects: DailySceneChoiceEffects;
}

export interface DailySceneDef {
  id: string;
  category: DailySceneCategory;
  title: string;
  prompt: string;
  minAge?: number;
  maxAge?: number;
  requiresCurfew?: CurfewLevel[];
  requiresRoommate?: boolean;
  requiresFestival?: boolean;
  choices: DailySceneChoiceDef[];
}

export interface DailyLifeCatalogData {
  planetProfiles: Record<string, PlanetLivingProfileData>;
  regionFallbacks: Record<string, PlanetLivingProfileData>;
  eraCivicProfiles: Record<string, EraCivicProfileData>;
  housingViews: Record<HousingTierId, string>;
  routines: DailyRoutineDef[];
  festivals: PlanetaryFestivalDef[];
  hobbies: HobbyTrackDef[];
  scenes: DailySceneDef[];
}

export interface WeddingRecord {
  year: number;
  partnerName: string;
  planetName: string;
  traditionName: string;
  styleId: WeddingStyleId;
}

export interface AnnualInterestGoal {
  ownerId:string; year:number; planetId:string; hobbyId:HobbyId;
  status:'active'|'completed'|'declined';
}
export interface InterestMemento {
  ownerId:string; year:number; planetId:string; planetName:string; hobbyId:HobbyId;
  title:string; evidenceId:string; contactId?:string; contactName?:string;
}
export type UsualRoutineId = 'rest'|'club'|'family_checkin'|'interest_practice';
export interface UsualRoutinePreference {
  ownerId:string; routineId:UsualRoutineId|null;
  lastRunYear?:number; recap?:string;
}

export interface DailyLifeState {
  annualInterest?:AnnualInterestGoal;
  interestMementos?:InterestMemento[];
  usualRoutine?:UsualRoutinePreference;
  routineId: DailyRoutineId;
  roommateRelationshipId: string | null;
  hobbyMastery: Record<HobbyId, number>;
  resolvedSceneYear: number | null;
  lastSceneSummary: string | null;
  lastMealYear: number | null;
  lastFestivalYear: number | null;
  lastHobbyYear: number | null;
  lastDateYear: number | null;
  lastNeighborYear: number | null;
  weddingHistory: WeddingRecord[];
}
