import { prependChronicle } from '../chronicle/entries';
import overhaulCatalogRaw from '../../data/overhaul_catalog.json';
import type {
  CharacterState,
  ChronicleEntry,
  LivingGalaxyOverhaulState,
  MilitarySpecializationId,
  PlanetaryDistrictId,
  RegimeDecreeId,
} from '../types';

// ============================================================================
// LIVING GALAXY OVERHAUL ENGINE (BitLife Community-Inspired Life & Career 2.0)
// Strictly data-driven via src/data/overhaul_catalog.json
// ============================================================================

export interface ChildAcademyDef {
  id: string;
  name: string;
  subtitle: string;
  annualCost: number;
  minAge: number;
  maxAge: number;
  requiresForceSensitive: boolean;
  statBonuses: { intellect?: number; combat?: number; charisma?: number; forceLevel?: number };
  perkLabel: string;
}

export interface NightUniversityProgramDef {
  id: string;
  name: string;
  yearsRequired: number;
  tuitionCost: number;
  salaryBonusPct: number;
  statRewards: { intellect?: number; combat?: number; charisma?: number; health?: number };
  description: string;
}

export interface MilitarySpecDef {
  id: MilitarySpecializationId;
  name: string;
  subtitle: string;
  spaceAttackBonus: number;
  spaceDefenseBonus: number;
  groundAttackBonus: number;
  groundDefenseBonus: number;
  ionCooldownScale: number;
  summary: string;
}

export interface RegimeDecreeDef {
  id: RegimeDecreeId;
  title: string;
  subtitle: string;
  minTier: number;
  costCredits: number;
  authorityDelta: number;
  coupRiskDelta: number;
  creditsGain: number;
  factionRepDelta: number;
  moraleDelta: number;
  summary: string;
}

export interface PlanetaryDistrictDef {
  id: PlanetaryDistrictId;
  name: string;
  moveCost: number;
  livingCostMult: number;
  crimeRiskDelta: number;
  annualMoraleDelta: number;
  annualCharismaDelta: number;
  description: string;
}

export interface ColleagueActionDef {
  id: 'train_together' | 'cantina_drink' | 'endorse_promotion' | 'sabotage_rival' | 'romance_colleague';
  label: string;
  subtitle: string;
  costCredits: number;
}

export interface OverhaulCatalogData {
  childAcademies: ChildAcademyDef[];
  nightUniversityPrograms: NightUniversityProgramDef[];
  militarySpecializations: MilitarySpecDef[];
  regimeDecrees: RegimeDecreeDef[];
  planetaryDistricts: PlanetaryDistrictDef[];
  colleagueActions: ColleagueActionDef[];
  colleagueFirstNames: string[];
  colleagueLastNames: string[];
  colleaguePersonalities: string[];
  npcAutonomousCareers: string[];
  npcDetentionReasons: string[];
  npcAddictionSubstances: string[];
}

export const OVERHAUL_CATALOG: OverhaulCatalogData = overhaulCatalogRaw as OverhaulCatalogData;

export function appendChronicle(
  state: CharacterState,
  title: string,
  body: string,
  type: ChronicleEntry['type'] = 'life'
): ChronicleEntry[] {
  const entry: ChronicleEntry = {
    id: `ovh_${state.currentYear}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    year: state.currentYear,
    age: state.age,
    type,
    title,
    body,
  };
  return prependChronicle(entry, state.chronicle ?? []);
}

export function createDefaultLivingOverhaulState(): LivingGalaxyOverhaulState {
  return {
    lastSpendTimeAllYear: null,
    activeNightUniversity: null,
    completedNightDegrees: [],
    nightDegreeSalaryBonusPct: 0,
    careerRaisePct: 0,
    lastRaiseRequestYear: null,
    colleaguesJobId: null,
    colleagues: [],
    militarySpecializationId: null,
    lastCombatTherapyYear: null,
    awolCount: 0,
    regimeAuthority: 15,
    regimeCoupRisk: 0,
    regimeTitle: 'Constitutional',
    electionsSuspended: false,
    enactedDecreeIds: [],
    lastDecreeYear: null,
    currentDistrictId: 'civic_plaza',
    estateStewardEnabled: false,
    lastPetBredYear: null,
  };
}

export function ensureLivingOverhaulState(state: CharacterState): LivingGalaxyOverhaulState {
  const defaults = createDefaultLivingOverhaulState();
  if (!state.livingOverhaul) return defaults;
  return {
    ...defaults,
    ...state.livingOverhaul,
    completedNightDegrees: [...(state.livingOverhaul.completedNightDegrees ?? [])],
    colleagues: [...(state.livingOverhaul.colleagues ?? [])],
    enactedDecreeIds: [...(state.livingOverhaul.enactedDecreeIds ?? [])],
  };
}

export function getOverhaulSalaryMultiplier(state: CharacterState): number {
  const ovh = ensureLivingOverhaulState(state);
  return 1 + (ovh.nightDegreeSalaryBonusPct + ovh.careerRaisePct) / 100;
}

export function getDistrictLivingCostMultiplier(state: CharacterState): number {
  const ovh = ensureLivingOverhaulState(state);
  const def = OVERHAUL_CATALOG.planetaryDistricts.find((d) => d.id === ovh.currentDistrictId);
  return def?.livingCostMult ?? 1.0;
}

export function getMilitarySpecializationCombatBonus(state: CharacterState): {
  specName: string | null;
  spaceAttackBonus: number;
  spaceDefenseBonus: number;
  groundAttackBonus: number;
  groundDefenseBonus: number;
  ionCooldownScale: number;
} {
  const ovh = ensureLivingOverhaulState(state);
  if (!ovh.militarySpecializationId) {
    return {
      specName: null,
      spaceAttackBonus: 0,
      spaceDefenseBonus: 0,
      groundAttackBonus: 0,
      groundDefenseBonus: 0,
      ionCooldownScale: 1,
    };
  }
  const spec = OVERHAUL_CATALOG.militarySpecializations.find((s) => s.id === ovh.militarySpecializationId);
  if (!spec) {
    return {
      specName: null,
      spaceAttackBonus: 0,
      spaceDefenseBonus: 0,
      groundAttackBonus: 0,
      groundDefenseBonus: 0,
      ionCooldownScale: 1,
    };
  }
  return {
    specName: spec.name,
    spaceAttackBonus: spec.spaceAttackBonus,
    spaceDefenseBonus: spec.spaceDefenseBonus,
    groundAttackBonus: spec.groundAttackBonus,
    groundDefenseBonus: spec.groundDefenseBonus,
    ionCooldownScale: spec.ionCooldownScale,
  };
}
