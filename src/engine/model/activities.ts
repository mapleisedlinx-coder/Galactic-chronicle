import type {
  CareerMilestoneData,
  EraData,
  FactionData,
  ForcePowerData,
  JobData,
  PlanetData,
  StarshipData,
  StatModifiers,
} from './catalog';
import type { EraTransition, EventData } from './timeline';
import type { CrimeSidegig, MinigameCatalogData, PrisonFacility } from './origins';
import type { CharacterState } from './character';
import type { DecreeDoctrineDef } from './sovereignty';
import type { EligibilityResult } from './story';
import type { DailyLifeCatalogData } from './lore';
import type { FrontierCatalogData } from './frontier';
import type { UnderworldRouteDef } from './underworld';
import type { ElectionCatalogData } from './elections';

export interface PrisonState {
  facilityName: string;
  rulingFactionId: string;
  yearsRemaining: number;
  totalSentence: number;
  securityLevel: number;
  crimeReason: string;
  escapeAttempts: number;
}

export interface LifeActivity {
  id: string;
  name: string;
  category: 'growth' | 'social' | 'wellness' | 'income' | 'force';
  minAge?: number;
  maxAge?: number;
  cost: number;
  requiresForceSensitive: boolean;
  description: string;
  effects: {
    health?: number;
    morale?: number;
    intellect?: number;
    combat?: number;
    charisma?: number;
    credits?: number;
    forceLevel?: number;
    forceAlignment?: number;
  };
  canMeetCompanion?: boolean;
  logText: string;
}

export type LifeAssetType =
  | 'housing'
  | 'vehicle'
  | 'starship'
  | 'droid'
  | 'cybernetic'
  | 'collectible';

export interface LifeAsset {
  id: string;
  name: string;
  type: LifeAssetType;
  minAge?: number;
  price: number;
  annualUpkeep: number;
  annualMoraleBonus: number;
  annualIncomeBonus?: number;
  statBonus?: StatModifiers;
  description: string;
}

export interface PetTemplate {
  id: string;
  name: string;
  species: string;
  minAge?: number;
  price: number;
  annualUpkeep: number;
  moraleBonus: number;
  combatBonus: number;
  lifespan: number;
  description: string;
}

export interface OwnedPetRecord {
  id: string;
  templateId: string;
  name: string;
  species: string;
  age: number;
  maxLifespan: number;
  happiness: number;
  health: number;
  annualUpkeep: number;
  moraleBonus: number;
  combatBonus: number;
}

export interface EducationProgram {
  id: string;
  name: string;
  minAge: number;
  years: number;
  cost: number;
  salaryBonusPct: number;
  requiresForceSensitive?: boolean;
  statBonus: StatModifiers;
  description: string;
}

export interface ActiveEducationState {
  programId: string;
  programName: string;
  yearsRemaining: number;
  totalYears: number;
  /** Older paid courses have valid progress but no itemized payment record. */
  receipt?: {
    owner: string;
    enrolledYear: number;
    enrolledAge: number;
    originalTuition: number;
    tuitionPaid: number;
    sponsorDiscount: number;
    sponsorId?: string;
    scholarship: number;
    planetId: string;
  };
  paused?: boolean;
  studiedYear?: number;
}

export interface GalacticMarketSecurity {
  id: string;
  ticker: string;
  name: string;
  sector: string;
  basePrice: number;
  volatility: number;
  dividendYield: number;
  description: string;
}

export interface PortfolioHolding {
  shares: number;
  avgCost: number;
}

export interface EndgameProject {
  id: string;
  name: string;
  category: string;
  minAge?: number;
  cost: number;
  minRankTier: number;
  requiresForceSensitive?: boolean;
  annualIncome: number;
  legacyPoints: number;
  statBonus: StatModifiers;
  description: string;
}

export interface LifeRibbonDef {
  id: string;
  name: string;
  icon: string;
  description: string;
}

export type RelationshipInteractionType =
  | 'gift'
  | 'compliment'
  | 'deep_talk'
  | 'argue'
  | 'ask_loan'
  | 'breakup'
  | 'mentor_child'
  | 'seek_advice';

export interface LoadEraDataOptions {
  basePath?: string;
  fetcher?: (url: string) => Promise<unknown>;
  forceReload?: boolean;
  /** An explicit source version within this fetcher/base namespace. */
  sourceKey?: string;
}

export type LoadEraJobsOptions = LoadEraDataOptions;

export interface CompanionTemplate {
  name: string;
  role: string;
  species: string;
}

export interface LifeData {
  activities: LifeActivity[];
  assets: LifeAsset[];
  companionPool: CompanionTemplate[];
  pets?: PetTemplate[];
  educationPrograms?: EducationProgram[];
  galacticMarket?: GalacticMarketSecurity[];
  endgameProjects?: EndgameProject[];
  ribbons?: LifeRibbonDef[];
}

export type ActivityCategory =
  | 'mind_body'
  | 'cantina_gambling'
  | 'underworld_heat'
  | 'social_status';

export interface ActivityStatEffects {
  health?: number;
  morale?: number;
  intellect?: number;
  combat?: number;
  charisma?: number;
  forceLevel?: number;
  forceAlignment?: number;
  faction_rep?: number;
  galactic_heat?: number;
  clear_minor_rivalries?: number;
}

export interface ActivityGamblingConfig {
  type: 'sabacc' | 'podrace' | 'dejarik' | 'fence';
  min_payout: number;
  max_payout: number;
  stat: 'intellect' | 'charisma' | 'combat';
}

export interface ActivityData {
  id: string;
  name: string;
  category: ActivityCategory;
  cost: number;
  required_service: string | null;
  max_per_year: number;
  min_age?: number;
  max_age?: number;
  stat_effects: ActivityStatEffects;
  risk_chance: number;
  risk_credits_loss?: number;
  gambling?: ActivityGamblingConfig;
  description: string;
}

export interface ActivityEligibilityResult extends EligibilityResult {
  completedThisYear: boolean;
  usedThisYear: number;
  maxPerYear: number;
  serviceAvailable: boolean;
  missingService: string | null;
  currentPlanetName: string;
  ageLocked: boolean;
  insufficientCredits: boolean;
}

export interface PerformActivityResult {
  state: CharacterState;
  success: boolean;
  outcome: 'success' | 'win' | 'loss' | 'risk' | 'blocked';
  message: string;
  creditsDelta?: number;
}

export type LoreCategory =
  | 'eras'
  | 'battles_legends'
  | 'factions'
  | 'worlds'
  | 'force_traditions'
  | 'species_tech'
  | 'galactic_society'
  | 'underworld';

export interface LoreEntry {
  id: string;
  title: string;
  category: LoreCategory;
  subtitle: string;
  eraIds?: string[];
  factionIds?: string[];
  planetIds?: string[];
  speciesIds?: string[];
  tags?: string[];
  requiresForceSensitive?: boolean;
  summary: string;
  body: string;
  keyFigures: string[];
}

export interface GameCatalog {
  /** Runtime-only provenance of validated complete era registries; not saved. */
  catalogSource?: Readonly<{key:string;revision:number}>;
  eras: EraData[];
  factions: FactionData[];
  jobs: JobData[];
  events: EventData[];
  transitions: EraTransition[];
  planets: PlanetData[];
  starships: StarshipData[];
  forcePowers: ForcePowerData[];
  careerMilestones: CareerMilestoneData[];
  activities: ActivityData[];
  crimes: CrimeSidegig[];
  prisonsByEra: Record<string, PrisonFacility>;
  minigames: MinigameCatalogData;
  life: LifeData;
  lore?: LoreEntry[];
  dailyLife?: DailyLifeCatalogData;
  frontier?: FrontierCatalogData;
  decreeDoctrines?: DecreeDoctrineDef[];
  underworldRoutes?: UnderworldRouteDef[];
  elections?: ElectionCatalogData;
}

export interface CharacterStats {
  health: number;
  morale: number;
  intellect: number;
  combat: number;
  charisma: number;
}
