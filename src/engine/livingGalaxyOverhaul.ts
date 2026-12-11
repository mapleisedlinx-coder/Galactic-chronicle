import overhaulCatalogRaw from '../data/overhaul_catalog.json';
import { AGE_GATES, checkIndependentHousingAccess } from './ageAndRoleGates';
import type {
  CharacterState,
  ChronicleEntry,
  GameCatalog,
  LivingGalaxyOverhaulState,
  MilitarySpecializationId,
  OwnedPetRecord,
  PlanetaryDistrictId,
  RegimeDecreeId,
  RelationshipRecord,
  WorkColleagueRecord,
} from './types';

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
  annualStress: number;
  salaryBonusPct: number;
  statRewards: { intellect?: number; combat?: number; charisma?: number };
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

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function appendChronicle(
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
  return [entry, ...(state.chronicle ?? [])].slice(0, 120);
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

// ============================================================================
// 1. FAMILY & LIVING NPC AUTONOMY (SPEND TIME ALL, IN-LAWS, ACADEMIES, CRISES)
// ============================================================================

export function spendTimeWithAllRelatives(
  state: CharacterState
): { state: CharacterState; ok: boolean; message: string } {
  if (!state.alive) return { state, ok: false, message: 'Character is deceased.' };
  const ovh = ensureLivingOverhaulState(state);
  if (ovh.lastSpendTimeAllYear === state.currentYear) {
    return { state, ok: false, message: 'Already held a family & friends gathering this year.' };
  }
  const living = state.relationships.filter((r) => r.alive !== false && !r.detained);
  if (living.length === 0) {
    return { state, ok: false, message: 'No available living relatives or friends to visit.' };
  }

  const nextRels = state.relationships.map((r) => {
    if (r.alive === false || r.detained) return r;
    return {
      ...r,
      affinity: clamp(r.affinity + 8, 0, 100),
    };
  });

  const moraleGain = Math.min(12, 4 + living.length);
  const message = `Spent quality time with all ${living.length} living relatives & friends (+8 affinity each, +${moraleGain} Morale).`;

  return {
    ok: true,
    message,
    state: {
      ...state,
      relationships: nextRels,
      stats: {
        ...state.stats,
        morale: clamp(state.stats.morale + moraleGain, 0, 100),
      },
      livingOverhaul: {
        ...ovh,
        lastSpendTimeAllYear: state.currentYear,
      },
      chronicle: appendChronicle(state, 'Family & Circle Gathering', message, 'life'),
    },
  };
}

export function enrollChildInAcademy(
  state: CharacterState,
  childId: string,
  academyId: string
): { state: CharacterState; ok: boolean; message: string } {
  const child = state.relationships.find((r) => r.id === childId && r.isChild && r.alive !== false);
  if (!child) return { state, ok: false, message: 'Living child not found.' };
  const academy = OVERHAUL_CATALOG.childAcademies.find((a) => a.id === academyId);
  if (!academy) return { state, ok: false, message: 'Academy program not found.' };

  const childAge = child.age ?? 0;
  if (childAge < academy.minAge || childAge > academy.maxAge) {
    return {
      state,
      ok: false,
      message: `${child.name} must be age ${academy.minAge}–${academy.maxAge} to enroll in ${academy.name}.`,
    };
  }
  if (academy.requiresForceSensitive && !child.forceSensitive && !state.forceSensitive) {
    return {
      state,
      ok: false,
      message: `${academy.name} requires Force sensitivity.`,
    };
  }
  if (state.credits < academy.annualCost) {
    return {
      state,
      ok: false,
      message: `Need ${academy.annualCost.toLocaleString()} cr tuition for ${academy.name}.`,
    };
  }

  const nextRels = state.relationships.map((r) => {
    if (r.id !== childId) return r;
    const prevBonuses = r.mentorStatBonuses ?? {};
    return {
      ...r,
      academyId: academy.id,
      affinity: clamp(r.affinity + 6, 0, 100),
      mentorStatBonuses: {
        intellect: (prevBonuses.intellect ?? 0) + (academy.statBonuses.intellect ?? 0),
        combat: (prevBonuses.combat ?? 0) + (academy.statBonuses.combat ?? 0),
        charisma: (prevBonuses.charisma ?? 0) + (academy.statBonuses.charisma ?? 0),
        forceLevel: (prevBonuses.forceLevel ?? 0) + (academy.statBonuses.forceLevel ?? 0),
      },
    };
  });

  const message = `Enrolled ${child.name} in ${academy.name} (${academy.perkLabel}) for ${academy.annualCost.toLocaleString()} cr.`;
  return {
    ok: true,
    message,
    state: {
      ...state,
      credits: state.credits - academy.annualCost,
      relationships: nextRels,
      chronicle: appendChronicle(state, `Child Enrolled: ${academy.name}`, message, 'life'),
    },
  };
}

export function resolveNpcLifeCrisis(
  state: CharacterState,
  relId: string,
  action: 'visit' | 'bail' | 'intervention' | 'rehab'
): { state: CharacterState; ok: boolean; message: string } {
  const rel = state.relationships.find((r) => r.id === relId && r.alive !== false);
  if (!rel) return { state, ok: false, message: 'Relative not found.' };

  if (action === 'visit') {
    if (!rel.detained) return { state, ok: false, message: `${rel.name} is not detained.` };
    const nextRels = state.relationships.map((r) =>
      r.id === relId ? { ...r, affinity: clamp(r.affinity + 12, 0, 100) } : r
    );
    const msg = `Visited ${rel.name} at the sector detention block (+12 affinity).`;
    return {
      ok: true,
      message: msg,
      state: {
        ...state,
        relationships: nextRels,
        chronicle: appendChronicle(state, `Detention Visit: ${rel.name}`, msg, 'life'),
      },
    };
  }

  if (action === 'bail') {
    if (!rel.detained) return { state, ok: false, message: `${rel.name} is not detained.` };
    const cost = rel.bailCost ?? 1500;
    if (state.credits < cost) {
      return { state, ok: false, message: `Need ${cost.toLocaleString()} cr to post bail for ${rel.name}.` };
    }
    const nextRels = state.relationships.map((r) =>
      r.id === relId
        ? { ...r, detained: false, detentionReason: undefined, bailCost: undefined, affinity: clamp(r.affinity + 20, 0, 100) }
        : r
    );
    const msg = `Posted ${cost.toLocaleString()} cr bail to free ${rel.name} from detention (+20 affinity).`;
    return {
      ok: true,
      message: msg,
      state: {
        ...state,
        credits: state.credits - cost,
        relationships: nextRels,
        stats: { ...state.stats, morale: clamp(state.stats.morale + 5, 0, 100) },
        chronicle: appendChronicle(state, `Bailed Out ${rel.name}`, msg, 'life'),
      },
    };
  }

  if (action === 'intervention') {
    if (!rel.addiction) return { state, ok: false, message: `${rel.name} is not struggling with an addiction.` };
    const success = (state.stats.charisma ?? 50) + rel.affinity >= 95;
    const nextRels = state.relationships.map((r) =>
      r.id === relId
        ? {
            ...r,
            addiction: success ? null : r.addiction,
            affinity: clamp(r.affinity + (success ? 10 : -5), 0, 100),
          }
        : r
    );
    const msg = success
      ? `Held a heartfelt intervention for ${rel.name} — they overcame ${rel.addiction}!`
      : `Confronted ${rel.name} about ${rel.addiction}, but they refused help (-5 affinity). Med-Rehab may be required.`;
    return {
      ok: true,
      message: msg,
      state: {
        ...state,
        relationships: nextRels,
        chronicle: appendChronicle(state, `Intervention: ${rel.name}`, msg, 'life'),
      },
    };
  }

  // Med-Rehab
  if (!rel.addiction) return { state, ok: false, message: `${rel.name} does not need Med-Rehab.` };
  const rehabCost = 2200;
  if (state.credits < rehabCost) {
    return { state, ok: false, message: `Need ${rehabCost.toLocaleString()} cr for Core Med-Rehab.` };
  }
  const nextRels = state.relationships.map((r) =>
    r.id === relId ? { ...r, addiction: null, affinity: clamp(r.affinity + 18, 0, 100) } : r
  );
  const msg = `Funded Core Med-Rehab (${rehabCost.toLocaleString()} cr) for ${rel.name}, curing their ${rel.addiction} (+18 affinity).`;
  return {
    ok: true,
    message: msg,
    state: {
      ...state,
      credits: state.credits - rehabCost,
      relationships: nextRels,
      stats: { ...state.stats, morale: clamp(state.stats.morale + 6, 0, 100) },
      chronicle: appendChronicle(state, `Med-Rehab Recovery: ${rel.name}`, msg, 'life'),
    },
  };
}

export function generateInLawsForSpouse(
  state: CharacterState,
  spouse: RelationshipRecord,
  rng: () => number = Math.random
): RelationshipRecord[] {
  const existingInLaws = state.relationships.some((r) => r.isInLaw);
  if (existingInLaws) return [];
  const parts = spouse.name.trim().split(/\s+/);
  const surname = parts.length > 1 ? parts[parts.length - 1] : spouse.name;
  const firsts = OVERHAUL_CATALOG.colleagueFirstNames;
  const motherFirst = firsts[Math.floor(rng() * firsts.length)] ?? 'Lyra';
  const career =
    OVERHAUL_CATALOG.npcAutonomousCareers[
      Math.floor(rng() * OVERHAUL_CATALOG.npcAutonomousCareers.length)
    ] ?? 'Sector Merchant';

  return [
    {
      id: `inlaw_${Date.now().toString(36)}_${Math.floor(rng() * 999)}`,
      name: `${motherFirst} ${surname}`,
      role: 'In-Law',
      relationTitle: 'Parent-in-Law',
      species: spouse.species,
      speciesId: spouse.speciesId,
      affinity: Math.round(42 + rng() * 36),
      age: Math.max(40, (spouse.age ?? state.age) + 24),
      occupation: career,
      alive: true,
      isInLaw: true,
      loreBio: `${spouse.name}'s parent, a proud ${career} keeping a sharp eye on your marriage.`,
    },
  ];
}

// ============================================================================
// 2. CREATURE / PET BREEDING
// ============================================================================

export function breedOwnedPets(
  state: CharacterState,
  petAId: string,
  petBId: string,
  customName?: string
): { state: CharacterState; ok: boolean; message: string; offspring?: OwnedPetRecord } {
  const ovh = ensureLivingOverhaulState(state);
  if (ovh.lastPetBredYear === state.currentYear) {
    return { state, ok: false, message: 'You already bred companions once this year.' };
  }
  const pets = state.ownedPets ?? [];
  const petA = pets.find((p) => p.id === petAId);
  const petB = pets.find((p) => p.id === petBId);
  if (!petA || !petB || petA.id === petB.id) {
    return { state, ok: false, message: 'Select two distinct owned creatures to breed.' };
  }
  if (pets.length >= 6) {
    return { state, ok: false, message: 'Menagerie full (max 6 creatures).' };
  }

  const offspringName =
    customName && customName.trim().length > 0
      ? customName.trim().slice(0, 28)
      : `${petA.name.slice(0, 4)}${petB.name.slice(-4)} Jr.`;
  const offspring: OwnedPetRecord = {
    id: `pet_offspring_${Date.now().toString(36)}`,
    templateId: petA.templateId,
    name: offspringName,
    species: petA.species === petB.species ? petA.species : `${petA.species}-${petB.species} Hybrid`,
    age: 0,
    maxLifespan: Math.max(petA.maxLifespan, petB.maxLifespan) + 2,
    happiness: 85,
    health: 100,
    annualUpkeep: Math.max(120, Math.round((petA.annualUpkeep + petB.annualUpkeep) * 0.45)),
    moraleBonus: Math.max(petA.moraleBonus, petB.moraleBonus) + 1,
    combatBonus: Math.max(petA.combatBonus ?? 0, petB.combatBonus ?? 0),
  };

  const msg = `${petA.name} and ${petB.name} welcomed a newborn ${offspring.species} named ${offspring.name}!`;
  return {
    ok: true,
    message: msg,
    offspring,
    state: {
      ...state,
      ownedPets: [...pets, offspring],
      stats: { ...state.stats, morale: clamp(state.stats.morale + 7, 0, 100) },
      livingOverhaul: {
        ...ovh,
        lastPetBredYear: state.currentYear,
      },
      chronicle: appendChronicle(state, `Newborn Companion: ${offspring.name}`, msg, 'life'),
    },
  };
}

// ============================================================================
// 3. SIMULTANEOUS NIGHT HOLO-UNIVERSITY & CAREER RENEGOTIATION & COLLEAGUES
// ============================================================================

export function enrollNightUniversity(
  state: CharacterState,
  programId: string
): { state: CharacterState; ok: boolean; message: string } {
  if (state.age < 16) {
    return { state, ok: false, message: 'Night Holo-University requires adulthood (age 16+).' };
  }
  const ovh = ensureLivingOverhaulState(state);
  if (ovh.activeNightUniversity) {
    return {
      state,
      ok: false,
      message: `Already enrolled in ${ovh.activeNightUniversity.programName}.`,
    };
  }
  if (ovh.completedNightDegrees.includes(programId)) {
    return { state, ok: false, message: 'You have already earned this Night Holo-University degree.' };
  }
  const prog = OVERHAUL_CATALOG.nightUniversityPrograms.find((p) => p.id === programId);
  if (!prog) return { state, ok: false, message: 'Program not found.' };
  if (state.credits < prog.tuitionCost) {
    return {
      state,
      ok: false,
      message: `Need ${prog.tuitionCost.toLocaleString()} cr tuition for ${prog.name}.`,
    };
  }

  const msg = `Enrolled in ${prog.name} (${prog.yearsRequired} yrs, +${prog.salaryBonusPct}% lifetime salary) while keeping your active career!`;
  return {
    ok: true,
    message: msg,
    state: {
      ...state,
      credits: state.credits - prog.tuitionCost,
      livingOverhaul: {
        ...ovh,
        activeNightUniversity: {
          programId: prog.id,
          programName: prog.name,
          yearsCompleted: 0,
          yearsRequired: prog.yearsRequired,
          salaryBonusPct: prog.salaryBonusPct,
        },
      },
      chronicle: appendChronicle(state, `Night Holo-University Enrolled`, msg, 'career'),
    },
  };
}

export function renegotiateCareerContract(
  state: CharacterState,
  catalog: GameCatalog,
  rng: () => number = Math.random
): { state: CharacterState; ok: boolean; granted: boolean; message: string } {
  if (!state.currentJobId) {
    return { state, ok: false, granted: false, message: 'Hold an active career post to renegotiate salary.' };
  }
  const ovh = ensureLivingOverhaulState(state);
  if (ovh.lastRaiseRequestYear === state.currentYear) {
    return { state, ok: false, granted: false, message: 'Already renegotiated your contract this year.' };
  }
  if (ovh.careerRaisePct >= 45) {
    return { state, ok: false, granted: false, message: 'Your stipend is already at maximum negotiated cap (+45%).' };
  }

  const job = catalog.jobs.find((j) => j.id === state.currentJobId);
  const charisma = state.stats.charisma ?? 50;
  const rep = state.factionRep[state.factionId] ?? 50;
  const chance = clamp(0.35 + (charisma - 40) * 0.006 + (rep - 45) * 0.005 + Math.min(0.15, state.yearsInCurrentJob * 0.03), 0.22, 0.9);
  const granted = rng() < chance;

  if (granted) {
    const bump = Math.min(45 - ovh.careerRaisePct, 8 + Math.floor(rng() * 8));
    const msg = `Command approved a +${bump}% contract raise for ${job?.title ?? 'your post'} (total negotiated bonus: +${ovh.careerRaisePct + bump}%).`;
    return {
      ok: true,
      granted: true,
      message: msg,
      state: {
        ...state,
        stats: { ...state.stats, morale: clamp(state.stats.morale + 6, 0, 100) },
        livingOverhaul: {
          ...ovh,
          careerRaisePct: ovh.careerRaisePct + bump,
          lastRaiseRequestYear: state.currentYear,
        },
        chronicle: appendChronicle(state, 'Salary Raise Approved', msg, 'career'),
      },
    };
  }

  const msg = `Superiors declined your raise request for ${job?.title ?? 'your post'} (-4 Morale). Build Faction Standing or Charisma and retry next year.`;
  return {
    ok: true,
    granted: false,
    message: msg,
    state: {
      ...state,
      stats: { ...state.stats, morale: clamp(state.stats.morale - 4, 0, 100) },
      livingOverhaul: {
        ...ovh,
        lastRaiseRequestYear: state.currentYear,
      },
      chronicle: appendChronicle(state, 'Raise Request Denied', msg, 'career'),
    },
  };
}

export function ensureJobColleagues(
  state: CharacterState,
  catalog: GameCatalog,
  rng: () => number = Math.random
): CharacterState {
  if (!state.currentJobId) return state;
  const ovh = ensureLivingOverhaulState(state);
  if (ovh.colleaguesJobId === state.currentJobId && ovh.colleagues.length > 0) {
    return state;
  }

  const job = catalog.jobs.find((j) => j.id === state.currentJobId);
  const jobTitle = job?.title ?? 'Operations Officer';
  const firsts = OVERHAUL_CATALOG.colleagueFirstNames;
  const lasts = OVERHAUL_CATALOG.colleagueLastNames;
  const pers = OVERHAUL_CATALOG.colleaguePersonalities;

  const roster: WorkColleagueRecord[] = Array.from({ length: 4 }, (_, idx) => {
    const f = firsts[(Math.floor(rng() * firsts.length) + idx * 3) % firsts.length] ?? 'Kaelen';
    const l = lasts[(Math.floor(rng() * lasts.length) + idx * 5) % lasts.length] ?? 'Voss';
    const p = pers[(Math.floor(rng() * pers.length) + idx) % pers.length] ?? 'Loyal';
    const roles = [`Senior ${jobTitle}`, `Fellow ${jobTitle}`, 'Watch Commander', 'Operations Liaison'];
    return {
      id: `col_${state.currentJobId}_${idx}_${Math.floor(rng() * 9999)}`,
      name: `${f} ${l}`,
      roleTitle: roles[idx % roles.length],
      personality: p,
      affinity: Math.round(35 + rng() * 45),
      isRival: idx === 3,
    };
  });

  return {
    ...state,
    livingOverhaul: {
      ...ovh,
      colleaguesJobId: state.currentJobId,
      colleagues: roster,
    },
  };
}

export function interactWithColleague(
  state: CharacterState,
  colleagueId: string,
  actionId: ColleagueActionDef['id'],
  catalog: GameCatalog,
  rng: () => number = Math.random
): { state: CharacterState; ok: boolean; message: string } {
  const prepared = ensureJobColleagues(state, catalog, rng);
  const ovh = ensureLivingOverhaulState(prepared);
  const col = ovh.colleagues.find((c) => c.id === colleagueId);
  if (!col) return { state, ok: false, message: 'Colleague not found.' };
  if (col.lastInteractedYear === state.currentYear) {
    return { state, ok: false, message: `Already interacted with ${col.name} this year.` };
  }
  const action = OVERHAUL_CATALOG.colleagueActions.find((a) => a.id === actionId);
  if (!action) return { state, ok: false, message: 'Colleague action not found.' };
  if (prepared.credits < action.costCredits) {
    return { state, ok: false, message: `Need ${action.costCredits} cr for ${action.label}.` };
  }

  const nextCredits = prepared.credits - action.costCredits;
  const nextStats = { ...prepared.stats };
  let nextPromoBoost = prepared.politicalPromotionBoost ?? 0;
  let nextRep = prepared.factionRep[prepared.factionId] ?? 50;
  const nextRels = [...prepared.relationships];
  let affinityDelta = 0;
  let becameRival = col.isRival;
  let msg = '';

  if (actionId === 'train_together') {
    affinityDelta = 10;
    nextPromoBoost = clamp(nextPromoBoost + 5, 0, 60);
    nextStats.intellect = clamp(nextStats.intellect + 1, 0, 100);
    nextStats.combat = clamp(nextStats.combat + 1, 0, 100);
    msg = `Drilled alongside ${col.name} (+10 bond, +5 Promotion Leverage, +1 Intellect & Combat).`;
  } else if (actionId === 'cantina_drink') {
    affinityDelta = 16;
    becameRival = false;
    nextStats.morale = clamp(nextStats.morale + 7, 0, 100);
    msg = `Shared Corellian ale with ${col.name} at the officers' cantina (+16 bond, +7 Morale).`;
  } else if (actionId === 'endorse_promotion') {
    affinityDelta = 18;
    becameRival = false;
    nextRep = clamp(nextRep + 3, 0, 100);
    nextStats.charisma = clamp(nextStats.charisma + 2, 0, 100);
    msg = `Endorsed ${col.name} to senior command, cementing a loyal workplace ally (+18 bond, +3 Faction Rep, +2 Charisma).`;
  } else if (actionId === 'sabotage_rival') {
    const success = rng() < clamp(0.45 + ((prepared.stats.intellect ?? 50) - 45) * 0.006, 0.25, 0.85);
    affinityDelta = -28;
    becameRival = true;
    if (success) {
      nextPromoBoost = clamp(nextPromoBoost + 10, 0, 60);
      msg = `Outmaneuvered ${col.name} in front of command (+10 Promotion Leverage, they are now a bitter rival).`;
    } else {
      nextRep = clamp(nextRep - 6, 0, 100);
      msg = `Your sabotage against ${col.name} backfired (-6 Faction Rep, fierce workplace rivalry)!`;
    }
  } else if (actionId === 'romance_colleague') {
    const accepted = col.affinity >= 55 || rng() < 0.55;
    if (accepted) {
      affinityDelta = 14;
      const alreadyInCircle = nextRels.some((r) => r.name === col.name);
      if (!alreadyInCircle) {
        nextRels.push({
          id: `rel_col_${col.id}`,
          name: col.name,
          role: 'Partner',
          species: 'Human',
          affinity: clamp(col.affinity + 14, 55, 95),
          age: Math.max(18, prepared.age + Math.round((rng() - 0.5) * 6)),
          occupation: col.roleTitle,
          alive: true,
          loreBio: `Met while serving together as ${col.roleTitle}.`,
        });
      }
      nextStats.morale = clamp(nextStats.morale + 8, 0, 100);
      msg = `${col.name} agreed to a romantic dinner — added to your Personal Life circle (+8 Morale)!`;
    } else {
      affinityDelta = -8;
      nextStats.morale = clamp(nextStats.morale - 3, 0, 100);
      msg = `${col.name} politely kept things strictly professional (-8 bond).`;
    }
  }

  const nextColleagues = ovh.colleagues.map((c) =>
    c.id === colleagueId
      ? {
          ...c,
          affinity: clamp(c.affinity + affinityDelta, 0, 100),
          isRival: becameRival,
          lastInteractedYear: state.currentYear,
        }
      : c
  );

  return {
    ok: true,
    message: msg,
    state: {
      ...prepared,
      credits: nextCredits,
      stats: nextStats,
      politicalPromotionBoost: nextPromoBoost,
      factionRep: {
        ...prepared.factionRep,
        [prepared.factionId]: nextRep,
      },
      relationships: nextRels,
      livingOverhaul: {
        ...ovh,
        colleagues: nextColleagues,
      },
      chronicle: appendChronicle(prepared, `Colleague: ${col.name}`, msg, 'career'),
    },
  };
}

// ============================================================================
// 4. MILITARY 2.0 (SPECIALIZATIONS, COMBAT THERAPY, AWOL / COURT-MARTIAL)
// ============================================================================

export function selectMilitarySpecialization(
  state: CharacterState,
  specId: MilitarySpecializationId
): { state: CharacterState; ok: boolean; message: string } {
  if (state.age < AGE_GATES.ADULT_ROUTINES) {
    return {
      state,
      ok: false,
      message: `Military specialization requires Age ${AGE_GATES.ADULT_ROUTINES}+.`,
    };
  }
  const spec = OVERHAUL_CATALOG.militarySpecializations.find((s) => s.id === specId);
  if (!spec) return { state, ok: false, message: 'Military specialization not found.' };
  const ovh = ensureLivingOverhaulState(state);
  const msg = `Designated Military Specialization: ${spec.name} (${spec.summary}).`;
  return {
    ok: true,
    message: msg,
    state: {
      ...state,
      livingOverhaul: {
        ...ovh,
        militarySpecializationId: spec.id,
      },
      chronicle: appendChronicle(state, `Military Specialization: ${spec.name}`, msg, 'career'),
    },
  };
}

export function performMilitaryLifeAction(
  state: CharacterState,
  actionId: 'combat_therapy' | 'go_awol',
  rng: () => number = Math.random
): { state: CharacterState; ok: boolean; message: string } {
  if (state.age < AGE_GATES.ADULT_ROUTINES) {
    return {
      state,
      ok: false,
      message: `Military service actions require Age ${AGE_GATES.ADULT_ROUTINES}+.`,
    };
  }
  const ovh = ensureLivingOverhaulState(state);
  if (actionId === 'combat_therapy') {
    if (ovh.lastCombatTherapyYear === state.currentYear) {
      return { state, ok: false, message: 'Already completed Med-Bay Combat Trauma Therapy this year.' };
    }
    const cost = ovh.militarySpecializationId === 'combat_medic' ? 200 : 650;
    if (state.credits < cost) {
      return { state, ok: false, message: `Need ${cost} cr for Post-Deployment Bacta & Mind Therapy.` };
    }
    const nextStress = Math.max(0, (state.storyEngine?.stress ?? 0) - 24);
    const msg = `Completed Post-Deployment Combat Therapy (-24 Stress, +12 Morale, +8 Health).`;
    return {
      ok: true,
      message: msg,
      state: {
        ...state,
        credits: state.credits - cost,
        stats: {
          ...state.stats,
          morale: clamp(state.stats.morale + 12, 0, 100),
          health: clamp(state.stats.health + 8, 0, 100),
        },
        storyEngine: state.storyEngine
          ? { ...state.storyEngine, stress: nextStress }
          : state.storyEngine,
        livingOverhaul: {
          ...ovh,
          lastCombatTherapyYear: state.currentYear,
        },
        chronicle: appendChronicle(state, 'Post-Deployment Therapy', msg, 'life'),
      },
    };
  }

  // Go AWOL!
  if (!state.currentJobId) {
    return { state, ok: false, message: 'No active military post to desert.' };
  }
  const escaped = rng() < 0.58;
  if (escaped) {
    const msg = `Went AWOL from active service and vanished into the Outer Rim lanes! Discharged from post (+14 Morale, +15 Galactic Heat).`;
    return {
      ok: true,
      message: msg,
      state: {
        ...state,
        currentJobId: null,
        stats: {
          ...state.stats,
          morale: clamp(state.stats.morale + 14, 0, 100),
        },
        galactic_heat: clamp((state.galactic_heat ?? 0) + 15, 0, 100),
        livingOverhaul: {
          ...ovh,
          awolCount: ovh.awolCount + 1,
          colleaguesJobId: null,
          colleagues: [],
        },
        chronicle: appendChronicle(state, 'Went AWOL — Escaped Patrols', msg, 'warning'),
      },
    };
  }

  const fine = Math.min(state.credits, 2500);
  const msg = `Military Police intercepted your AWOL attempt! Court-martialed, fined ${fine.toLocaleString()} cr, and stripped of command.`;
  return {
    ok: true,
    message: msg,
    state: {
      ...state,
      credits: state.credits - fine,
      currentJobId: null,
      stats: {
        ...state.stats,
        morale: clamp(state.stats.morale - 14, 0, 100),
      },
      livingOverhaul: {
        ...ovh,
        awolCount: ovh.awolCount + 1,
        colleaguesJobId: null,
        colleagues: [],
      },
      chronicle: appendChronicle(state, 'Court-Martialed for Desertion', msg, 'warning'),
    },
  };
}

// ============================================================================
// 5. POLITICS 2.0 — AUTHORITARIAN STATECRAFT & REGIME DECREES (TIER 12+)
// ============================================================================

export function executeRegimeDecree(
  state: CharacterState,
  decreeId: RegimeDecreeId,
  catalog: GameCatalog,
  rng: () => number = Math.random
): { state: CharacterState; ok: boolean; coupTriggered: boolean; message: string } {
  if (state.age < AGE_GATES.SENATE_FLOOR_POLITICS) {
    return {
      state,
      ok: false,
      coupTriggered: false,
      message: `Executive regime decrees require Age ${AGE_GATES.SENATE_FLOOR_POLITICS}+.`,
    };
  }
  const decree = OVERHAUL_CATALOG.regimeDecrees.find((d) => d.id === decreeId);
  if (!decree) return { state, ok: false, coupTriggered: false, message: 'Regime decree not found.' };

  const activeJob = catalog.jobs.find((j) => j.id === state.currentJobId);
  const currentTier = Math.max(activeJob?.rankTier ?? 0, state.highestRankTier ?? 0);
  if (currentTier < decree.minTier) {
    return {
      state,
      ok: false,
      coupTriggered: false,
      message: `Requires Rank Tier ${decree.minTier}+ to enact ${decree.title}.`,
    };
  }
  const ovh = ensureLivingOverhaulState(state);
  if (ovh.lastDecreeYear === state.currentYear) {
    return { state, ok: false, coupTriggered: false, message: 'Already enacted an executive regime decree this year.' };
  }
  if (state.credits < decree.costCredits) {
    return {
      state,
      ok: false,
      coupTriggered: false,
      message: `Need ${decree.costCredits.toLocaleString()} cr to execute ${decree.title}.`,
    };
  }

  const nextAuthority = clamp(ovh.regimeAuthority + decree.authorityDelta, 0, 100);
  let nextCoupRisk = clamp(ovh.regimeCoupRisk + decree.coupRiskDelta, 0, 100);
  const nextEnacted = ovh.enactedDecreeIds.includes(decreeId)
    ? ovh.enactedDecreeIds
    : [...ovh.enactedDecreeIds, decreeId];
  const nextSuspended = ovh.electionsSuspended || decreeId === 'suspend_elections';
  const nextTitle: LivingGalaxyOverhaulState['regimeTitle'] =
    decreeId === 'proclaim_sovereign_mandate' || nextAuthority >= 85
      ? 'Supreme Sovereign Mandate'
      : nextAuthority >= 60
        ? 'Autocratic Directorate'
        : nextAuthority >= 35
          ? 'Emergency Executive'
          : 'Constitutional';

  const currentRep = state.factionRep[state.factionId] ?? 50;
  let nextCredits = state.credits - decree.costCredits + decree.creditsGain;
  let nextMorale = clamp(state.stats.morale + decree.moraleDelta, 0, 100);
  let nextRep = clamp(currentRep + decree.factionRepDelta, 0, 100);
  let coupTriggered = false;
  let msg = `Enacted ${decree.title}! Regime is now ${nextTitle} (Authority ${nextAuthority}/100, Coup Risk ${nextCoupRisk}%).`;

  if (nextCoupRisk >= 55 && rng() < (nextCoupRisk - 40) / 100) {
    coupTriggered = true;
    const loyaltyCheck = (state.stats.combat ?? 50) + (state.stats.charisma ?? 50);
    if (loyaltyCheck >= 135) {
      nextCoupRisk = Math.max(15, nextCoupRisk - 25);
      msg = `Enacted ${decree.title} — loyalist guards crushed a rival coup plot! Regime holds firm as ${nextTitle}.`;
    } else {
      const penalty = Math.min(nextCredits, 25000);
      nextCredits -= penalty;
      nextMorale = clamp(nextMorale - 14, 0, 100);
      nextRep = clamp(nextRep - 18, 0, 100);
      nextCoupRisk = Math.max(20, nextCoupRisk - 30);
      msg = `Backlash! ${decree.title} sparked a sector revolt & censure — lost ${penalty.toLocaleString()} cr and -18 Faction Standing!`;
    }
  }

  return {
    ok: true,
    coupTriggered,
    message: msg,
    state: {
      ...state,
      credits: nextCredits,
      stats: { ...state.stats, morale: nextMorale },
      factionRep: {
        ...state.factionRep,
        [state.factionId]: nextRep,
      },
      livingOverhaul: {
        ...ovh,
        regimeAuthority: nextAuthority,
        regimeCoupRisk: nextCoupRisk,
        regimeTitle: nextTitle,
        electionsSuspended: nextSuspended,
        enactedDecreeIds: nextEnacted,
        lastDecreeYear: state.currentYear,
      },
      chronicle: appendChronicle(
        state,
        `Regime Decree: ${decree.title}`,
        msg,
        coupTriggered ? 'warning' : 'milestone'
      ),
    },
  };
}

// ============================================================================
// 6. PLANETARY DISTRICTS (INTRA-PLANET MOVING) & ESTATE STEWARD
// ============================================================================

export function relocatePlanetaryDistrict(
  state: CharacterState,
  districtId: PlanetaryDistrictId
): { state: CharacterState; ok: boolean; message: string } {
  const housingGate = checkIndependentHousingAccess(state.age);
  if (!housingGate.allowed) {
    return {
      state,
      ok: false,
      message: housingGate.reason ?? `District relocation requires Age ${AGE_GATES.INDEPENDENT_HOUSING}+.`,
    };
  }
  const ovh = ensureLivingOverhaulState(state);
  if (ovh.currentDistrictId === districtId) {
    return { state, ok: false, message: 'You already reside in this district.' };
  }
  const dist = OVERHAUL_CATALOG.planetaryDistricts.find((d) => d.id === districtId);
  if (!dist) return { state, ok: false, message: 'District not found.' };
  if (state.credits < dist.moveCost) {
    return { state, ok: false, message: `Need ${dist.moveCost.toLocaleString()} cr moving fee.` };
  }

  const msg = `Relocated on ${state.homeworld} to ${dist.name} (Living Cost ×${dist.livingCostMult.toFixed(2)}).`;
  return {
    ok: true,
    message: msg,
    state: {
      ...state,
      credits: state.credits - dist.moveCost,
      stats: {
        ...state.stats,
        morale: clamp(state.stats.morale + dist.annualMoraleDelta, 0, 100),
      },
      livingOverhaul: {
        ...ovh,
        currentDistrictId: districtId,
      },
      chronicle: appendChronicle(state, `Relocated: ${dist.name}`, msg, 'life'),
    },
  };
}

export function toggleEstateSteward(
  state: CharacterState
): { state: CharacterState; enabled: boolean; message: string } {
  const ovh = ensureLivingOverhaulState(state);
  if (state.age < AGE_GATES.INDEPENDENT_HOUSING) {
    return {
      state,
      enabled: ovh.estateStewardEnabled,
      message: `Droid Estate Steward unlocks at Age ${AGE_GATES.INDEPENDENT_HOUSING}+.`,
    };
  }
  const enabled = !ovh.estateStewardEnabled;
  const msg = enabled
    ? 'Droid Estate Steward activated: automatically maintains owned assets, venues & pets each year.'
    : 'Droid Estate Steward paused.';
  return {
    enabled,
    message: msg,
    state: {
      ...state,
      livingOverhaul: {
        ...ovh,
        estateStewardEnabled: enabled,
      },
    },
  };
}

export function maintainAllOwnedProperties(
  state: CharacterState
): { state: CharacterState; ok: boolean; repairedCount: number; totalCost: number; message: string } {
  if (state.age < AGE_GATES.INDEPENDENT_HOUSING) {
    return {
      state,
      ok: false,
      repairedCount: 0,
      totalCost: 0,
      message: `Independent estate maintenance unlocks at Age ${AGE_GATES.INDEPENDENT_HOUSING}+.`,
    };
  }
  const venues = state.ownedVenues ?? [];
  const hasStronghold = Boolean(state.stronghold);
  const assetCount = state.ownedAssetIds.length;
  const totalHoldings = venues.length + (hasStronghold ? 1 : 0) + assetCount;
  if (totalHoldings === 0) {
    return { state, ok: false, repairedCount: 0, totalCost: 0, message: 'No owned assets, venues, or strongholds to maintain.' };
  }
  const cost = Math.min(4500, totalHoldings * 320);
  if (state.credits < cost) {
    return {
      state,
      ok: false,
      repairedCount: 0,
      totalCost: cost,
      message: `Need ${cost.toLocaleString()} cr to service all ${totalHoldings} holdings.`,
    };
  }

  const nextVenues = venues.map((v) => ({
    ...v,
    baseAnnualProfit: Math.round(v.baseAnnualProfit * 1.04),
  }));
  const nextPets = (state.ownedPets ?? []).map((p) => ({
    ...p,
    health: 100,
    happiness: clamp(p.happiness + 12, 0, 100),
  }));

  const msg = `Serviced all ${totalHoldings} holdings in one sweep for ${cost.toLocaleString()} cr (+4% venue yield, +5 Morale).`;
  return {
    ok: true,
    repairedCount: totalHoldings,
    totalCost: cost,
    message: msg,
    state: {
      ...state,
      credits: state.credits - cost,
      ownedVenues: nextVenues,
      ownedPets: nextPets,
      stats: { ...state.stats, morale: clamp(state.stats.morale + 5, 0, 100) },
      chronicle: appendChronicle(state, 'All Holdings Maintained', msg, 'life'),
    },
  };
}

// ============================================================================
// 7. GALACTIC EXCHANGE PERCENTAGE INVESTING HELPER (25% / 50% / 100%)
// ============================================================================

export function computeExchangePercentQuantity(
  credits: number,
  unitPrice: number,
  freeCargoSpace: number,
  percent: 25 | 50 | 100
): number {
  if (credits <= 0 || unitPrice <= 0 || freeCargoSpace <= 0) return 0;
  const budget = Math.floor((credits * percent) / 100);
  const affordable = Math.floor(budget / unitPrice);
  return Math.max(0, Math.min(freeCargoSpace, affordable));
}

// ============================================================================
// 8. ANNUAL SIMULATION TICK (CALLED IN ageUpYear)
// ============================================================================

export function tickLivingGalaxyOverhaulYear(
  state: CharacterState,
  catalog: GameCatalog,
  rng: () => number = Math.random
): CharacterState {
  if (!state.alive) return state;
  let next = state;
  let ovh = ensureLivingOverhaulState(next);
  const nextStats = { ...next.stats };
  let nextChronicle = next.chronicle;
  let nextCredits = next.credits;
  let nextPets = next.ownedPets;

  // A. Night Holo-University progression while keeping full-time job
  if (ovh.activeNightUniversity) {
    const prog = OVERHAUL_CATALOG.nightUniversityPrograms.find(
      (p) => p.id === ovh.activeNightUniversity?.programId
    );
    const completedYears = ovh.activeNightUniversity.yearsCompleted + 1;
    if (next.storyEngine) {
      next = {
        ...next,
        storyEngine: {
          ...next.storyEngine,
          stress: clamp((next.storyEngine.stress ?? 0) + (prog?.annualStress ?? 8), 0, 100),
        },
      };
    }
    if (completedYears >= ovh.activeNightUniversity.yearsRequired) {
      if (prog) {
        nextStats.intellect = clamp(nextStats.intellect + (prog.statRewards.intellect ?? 0), 0, 100);
        nextStats.combat = clamp(nextStats.combat + (prog.statRewards.combat ?? 0), 0, 100);
        nextStats.charisma = clamp(nextStats.charisma + (prog.statRewards.charisma ?? 0), 0, 100);
      }
      nextStats.morale = clamp(nextStats.morale + 10, 0, 100);
      const bonus = ovh.activeNightUniversity.salaryBonusPct;
      const degName = ovh.activeNightUniversity.programName;
      const degId = ovh.activeNightUniversity.programId;
      ovh = {
        ...ovh,
        activeNightUniversity: null,
        completedNightDegrees: [...ovh.completedNightDegrees, degId],
        nightDegreeSalaryBonusPct: ovh.nightDegreeSalaryBonusPct + bonus,
      };
      nextChronicle = appendChronicle(
        { ...next, chronicle: nextChronicle },
        `Graduated: ${degName}`,
        `Earned ${degName} while working full-time! Permanent +${bonus}% career salary multiplier unlocked.`,
        'milestone'
      );
    } else {
      ovh = {
        ...ovh,
        activeNightUniversity: {
          ...ovh.activeNightUniversity,
          yearsCompleted: completedYears,
        },
      };
    }
  }

  // B. Planetary District annual morale/charisma effects
  const district = OVERHAUL_CATALOG.planetaryDistricts.find((d) => d.id === ovh.currentDistrictId);
  if (district && next.age >= 16 && !next.prison) {
    nextStats.morale = clamp(nextStats.morale + district.annualMoraleDelta, 0, 100);
    if (district.annualCharismaDelta !== 0) {
      nextStats.charisma = clamp(nextStats.charisma + district.annualCharismaDelta, 0, 100);
    }
  }

  // C. Estate Steward Auto-Maintenance
  if (ovh.estateStewardEnabled && nextCredits >= 300 && ((next.ownedVenues?.length ?? 0) > 0 || (nextPets?.length ?? 0) > 0)) {
    nextCredits -= 300;
    if (nextPets && nextPets.length > 0) {
      nextPets = nextPets.map((p) => ({
        ...p,
        health: Math.min(100, p.health + 12),
        happiness: Math.min(100, p.happiness + 10),
      }));
    }
  }

  // D. Living NPC Autonomous Life Events (Career changes, Detention, Addiction, Child Academy growth)
  const nextRels = next.relationships.map((rel) => {
    if (rel.alive === false) return rel;
    const updated = { ...rel };

    if (updated.isChild && updated.academyId) {
      const ac = OVERHAUL_CATALOG.childAcademies.find((a) => a.id === updated.academyId);
      if (ac && (updated.age ?? 0) <= ac.maxAge) {
        const prevB = updated.mentorStatBonuses ?? {};
        updated.mentorStatBonuses = {
          intellect: (prevB.intellect ?? 0) + Math.ceil((ac.statBonuses.intellect ?? 0) * 0.4),
          combat: (prevB.combat ?? 0) + Math.ceil((ac.statBonuses.combat ?? 0) * 0.4),
          charisma: (prevB.charisma ?? 0) + Math.ceil((ac.statBonuses.charisma ?? 0) * 0.4),
          forceLevel: (prevB.forceLevel ?? 0) + Math.ceil((ac.statBonuses.forceLevel ?? 0) * 0.4),
        };
      }
    }

    const relAge = updated.age ?? 25;
    if (relAge >= 18 && !updated.detained && !updated.addiction && rng() < 0.055) {
      const roll = rng();
      if (roll < 0.48) {
        const newJob =
          OVERHAUL_CATALOG.npcAutonomousCareers[
            Math.floor(rng() * OVERHAUL_CATALOG.npcAutonomousCareers.length)
          ] ?? 'Sector Navigator';
        if (updated.occupation !== newJob) {
          updated.occupation = newJob;
          nextChronicle = appendChronicle(
            { ...next, chronicle: nextChronicle },
            `${updated.name}'s New Post`,
            `Your ${updated.relationTitle ?? updated.role.toLowerCase()} ${updated.name} took a new position as a ${newJob}.`,
            'life'
          );
        }
      } else if (roll < 0.76) {
        const reason =
          OVERHAUL_CATALOG.npcDetentionReasons[
            Math.floor(rng() * OVERHAUL_CATALOG.npcDetentionReasons.length)
          ] ?? 'Curfew violation';
        const bail = 900 + Math.floor(rng() * 1400);
        updated.detained = true;
        updated.detentionReason = reason;
        updated.bailCost = bail;
        nextChronicle = appendChronicle(
          { ...next, chronicle: nextChronicle },
          `${updated.name} Detained`,
          `${updated.name} was detained for: ${reason}. Visit them or post ${bail.toLocaleString()} cr bail in Life → Circle.`,
          'warning'
        );
      } else {
        const sub =
          OVERHAUL_CATALOG.npcAddictionSubstances[
            Math.floor(rng() * OVERHAUL_CATALOG.npcAddictionSubstances.length)
          ] ?? 'Glitterstim Spice';
        updated.addiction = sub;
        nextChronicle = appendChronicle(
          { ...next, chronicle: nextChronicle },
          `${updated.name} Struggling`,
          `${updated.name} developed a dependency on ${sub}. Stage an Intervention or fund Med-Rehab in Life → Circle.`,
          'warning'
        );
      }
    } else if (updated.detained && rng() < 0.35) {
      updated.detained = false;
      updated.detentionReason = undefined;
      updated.bailCost = undefined;
    }

    return updated;
  });

  let finalState: CharacterState = {
    ...next,
    credits: nextCredits,
    stats: nextStats,
    relationships: nextRels,
    ownedPets: nextPets,
    livingOverhaul: ovh,
    chronicle: nextChronicle,
  };
  if (finalState.currentJobId && ovh.colleaguesJobId !== finalState.currentJobId) {
    finalState = ensureJobColleagues(finalState, catalog, rng);
  }
  return finalState;
}
