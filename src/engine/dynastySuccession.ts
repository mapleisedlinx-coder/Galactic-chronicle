import { afterInteraction } from './sharedLife';
import { inheritLine } from './infiniteLives';
import { hasActionPoints, spendActionPoint } from './actionPoints';
import { inheritAncestralEchoesForHeir } from './ancestralEchoes';
import { inheritCanonDivergencesForHeir } from './canonDivergence';
import {
  getActiveFactionsForEra,
  getBestHyperdriveShip,
  getCurrentPlanet,
  getEraById,
  getPlanetById,
  resolveHomeworldPlanet,
} from './catalogIndex';
import { buildInheritedChronicleSystemsForChild } from './chronicleSystems';
import { archiveCloseTiesForHeir } from './closeTies';
import { ensureDebtState } from './creditSinks';
import {
  ensureDeepLifeState,
  isKinIneligibleForRomance,
  isLivingSpouseRelationship,
} from './deepLifeEngine';
import { inheritDestinies } from './destinies';
import { inheritDiplomaticSummitsForHeir } from './diplomaticSummit';
import { inheritDivergenceEngineForHeir } from './divergenceEngine';
import { buildInheritedHolocronAndDroidsForChild } from './droidsVenuesHolocrons';
import { ensureElectionState } from './elections';
import {
  ADULT_AGE,
  CHARACTER_GENDERS,
  clamp,
  emptyMinigameStats,
  extractDynastySurname,
  formatGalacticYear,
  getGenderLabel,
  getGenderPronouns,
  getPlayableChildren,
  isChildRelationship,
  makeLogId,
  normalizeCharacterGender,
  SAVE_SCHEMA_VERSION,
  type RngFn,
} from './enginePrimitives';
import { ensureEverydayExpandedState } from './everydayExpanded';
import { getHeirloomById } from './expandedSystems';
import { inheritSector } from './farshore';
import { inheritForgeAssetsForHeir } from './forgeAndShowdowns';
import { ensureFrontierState } from './frontier/state';
import { getSupremacyThronePerks } from './governance/supremacy';
import { inheritHorizons } from './horizonAtlas';
import { inheritHouse } from './bloodlines';
import { inheritHome } from './homecoming';
import { inheritTycoonEmpireForHeir } from './simulation/tycoonEmpire';
import { ensureGalacticCrisesState } from './galacticCrises';
import { inheritGalacticMarketForHeir } from './galacticMarket';
import { buildInheritedSystems2To7ForChild } from './operations/annualOperations';
import { getHoloNetNewsHistory } from './holoNetNews';
import { inheritRescue } from './lastLight';
import { getLegacyScore } from './legacyAndCharity';
import { inheritLegacyInstitutionForHeir } from './legacyInstitutionEngine';
import { inheritLegends } from './legends';
import { inheritMail } from './letters';
import { inheritLivingCompanionsForHeir } from './livingCompanions';
import { inheritLivingGalaxy5ForHeir } from './livingGalaxy/legacy';
import { inheritWorld } from './livingWorld';
import { createDefaultMilitaryCombatState } from './military/rules';
import { inheritedWinds } from './regions';
import { inheritSagaExpansionForHeir } from './saga/chapters';
import { LOADOUT_CATALOG } from './sandbox/loadouts';
import { inheritShadowRivalsForHeir } from './shadowGalaxyRivals';
import { applyScaledStatMods, formatStatProfileSummary, rollStatGrowthProfile } from './statGrowth';
import {
  createInitialStoryEngineState,
  recordCharacterToHallOfLegends,
  recordLivingMemory,
} from './storyEngine';
import type {
  CharacterGender,
  CharacterState,
  ChildInheritancePreview,
  ChronicleEntry,
  ContinueAsChildResult,
  EstateWillPlanId,
  GameCatalog,
  HeirMentorshipFocus,
  HousingTierId,
  PortfolioHolding,
  ReconciledWillState,
  RelationshipRecord,
  StatModifiers,
  SuccessionHeirPreviewEntry,
  SuccessionReadinessPreview,
  UnifiedWillDirectiveId,
  WillDirectiveId,
} from './types';
import { inheritUnderworldNetworkForHeir } from './underworldSmuggling';
import { inheritWorldStoryForHeir } from './worldStoryEngine';

export const ADOPTION_COST = 800;
export const MIN_PARENT_AGE = 18;
export const MAX_CHILDREN = 6;

export const CHILD_FIRST_NAMES = [
  'Aryn', 'Bryn', 'Cade', 'Dara', 'Elen', 'Fenn', 'Garr', 'Hera', 'Ilan', 'Jaina',
  'Kieran', 'Lira', 'Milo', 'Nera', 'Orin', 'Pella', 'Quin', 'Reya', 'Soren', 'Tavin',
  'Vela', 'Wren', 'Yara', 'Zev', 'Jacen', 'Kira', 'Bram', 'Lyra', 'Corran', 'Talia',
  'Kaelen', 'Renn', 'Jaro', 'Sora', 'Varek', 'Nadia', 'Dax', 'Maren', 'Cal', 'Ahsoka',
  'Cassian', 'Sabine', 'Ezra', 'Orson', 'Merrin', 'Zayne', 'Bastila', 'Torian', 'Avar', 'Elzar',
  'Iden', 'Wedge', 'Revan', 'Satele', 'Theron', 'Lana', 'Arcann', 'Senya', 'Koth', 'Juhani',
  'Carth', 'Mission', 'Atton', 'Visas', 'Mira', 'Brianna', 'Mical', 'Meetra', 'Nomi', 'Ulic',
  'Cay', 'Zannah', 'Stellan', 'Bell', 'Loden', 'Keeve', 'Vernestra', 'Imri', 'Reath', 'Cohmac',
  'Orla', 'Affie', 'Leox', 'Lourna', 'Porter', 'Dagan', 'Santari', 'Cere', 'Eno', 'Trilla',
  'Taron', 'Quinlan', 'Barriss', 'Luminara', 'Aayla', 'Kit', 'Shaak', 'Depa', 'Caleb', 'Kanan',
  'Omega', 'Fennec', 'Dash', 'Kyle', 'Mara', 'Anakin', 'Tahiri', 'Tenel', 'Zekk', 'Jagged',
  'Ganner', 'Kyp', 'Tionne', 'Cilghal', 'Mon', 'Breha', 'Winter', 'Tycho', 'Gavin', 'Poe',
  'Zorii', 'Jannah', 'Tallie', 'Kaydel', 'Enfys', 'Qi’ra', 'Sana', 'Aphra', 'Ciena', 'Thane',
  'Rae', 'Norra', 'Temmin', 'Eli', 'Thalias', 'Che’ri', 'Vah’nya', 'Ferus', 'Siri', 'Bant',
] as const;

export function canCourtRelationship(state: CharacterState, rel: RelationshipRecord): boolean {
  if (!state.alive || state.prison || state.age < MIN_PARENT_AGE) return false;
  if (isChildRelationship(rel)) return false;
  if (rel.alive === false || rel.detained) return false;
  if (typeof rel.age === 'number' && rel.age < MIN_PARENT_AGE) return false;
  if (isKinIneligibleForRomance(rel) || isLivingSpouseRelationship(rel)) return false;
  if (rel.role === 'Partner') {
    return false;
  }
  if ((rel.species ?? '').toLowerCase() === 'droid') return false;
  return rel.affinity >= 65;
}

export function courtCompanion(
  state: CharacterState,
  relationshipId: string
): { state: CharacterState; success: boolean; message: string } {
  if (!state.alive) return { state, success: false, message: 'Character is deceased.' };
  if (state.prison) return { state, success: false, message: 'Unavailable while incarcerated.' };
  if (state.age < MIN_PARENT_AGE) {
    return { state, success: false, message: `Must be at least Age ${MIN_PARENT_AGE} to begin a romance.` };
  }
  const apSpend = spendActionPoint(state, 'dynasty:court');
  if (!apSpend.allowed) return { state, success: false, message: apSpend.message };
  const idx = state.relationships.findIndex((r) => r.id === relationshipId);
  if (idx === -1) return { state, success: false, message: 'Companion not found.' };
  const rel = state.relationships[idx];
  if (!canCourtRelationship(state, rel)) {
    return {
      state,
      success: false,
      message: `${rel.name} is not eligible to court right now (requires organic companion at 65+ affinity).`,
    };
  }

  const updatedRel: RelationshipRecord = {
    ...rel,
    role: 'Partner',
    affinity: clamp(rel.affinity + 10, 0, 100),
  };
  const relationships = [...state.relationships];
  relationships[idx] = afterInteraction(state, updatedRel, 'court', 'You decided to become partners.');

  const entry: ChronicleEntry = {
    id: makeLogId('romance', state.currentYear, state.age, state.chronicle.length + 1),
    year: state.currentYear,
    age: state.age,
    type: 'life',
    title: `Romantic Partner — ${rel.name}`,
    body: `Your bond with ${rel.name} (${rel.species}) deepened into a committed partnership.`,
  };

  return {
    success: true,
    message: `You and ${rel.name} are now partners!`,
    state: {
      ...apSpend.state,
      relationships,
      stats: { ...apSpend.state.stats, morale: clamp(apSpend.state.stats.morale + 8, 0, 100) },
      chronicle: [entry, ...state.chronicle].slice(0, 120),
    },
  };
}

function pickUniqueChildName(
  surname: string,
  existingRelationships: RelationshipRecord[],
  parentName: string,
  customFirstName: string | undefined,
  rng: RngFn
): string {
  const cleanCustom = customFirstName?.trim();
  if (cleanCustom) {
    return cleanCustom.includes(' ') ? cleanCustom : `${cleanCustom} ${surname}`;
  }
  const taken = new Set([
    (parentName ?? '').toLowerCase(),
    ...existingRelationships.map((r) => (r.name ?? '').toLowerCase()),
  ]);
  for (let i = 0; i < 12; i++) {
    const first = CHILD_FIRST_NAMES[Math.floor(rng() * CHILD_FIRST_NAMES.length)];
    const full = `${first} ${surname}`;
    if (!taken.has(full.toLowerCase())) return full;
  }
  const fallback = CHILD_FIRST_NAMES[Math.floor(rng() * CHILD_FIRST_NAMES.length)];
  return `${fallback} ${surname}`;
}

export function haveChildWithPartner(
  state: CharacterState,
  partnerId: string,
  catalog: GameCatalog,
  customFirstName?: string,
  rng: RngFn = Math.random
): { state: CharacterState; success: boolean; message: string; child?: RelationshipRecord } {
  if (!state.alive) return { state, success: false, message: 'Character is deceased.' };
  if (state.prison) return { state, success: false, message: 'Unavailable while incarcerated.' };
  if (state.age < MIN_PARENT_AGE) {
    return { state, success: false, message: `Must be at least Age ${MIN_PARENT_AGE} to start a family.` };
  }
  const existingChildren = getPlayableChildren(state);
  if (existingChildren.length >= MAX_CHILDREN) {
    return { state, success: false, message: `Household limit reached (${MAX_CHILDREN} children).` };
  }

  const partner = state.relationships.find((r) => r.id === partnerId);
  if (!partner || (partner.role !== 'Partner' && partner.role !== 'Spouse')) {
    return { state, success: false, message: 'Requires a Partner or Spouse to have a child.' };
  }
  if (partner.alive === false || partner.detained) {
    return { state, success: false, message: `${partner.name} is unavailable right now.` };
  }
  if (typeof partner.age === 'number' && partner.age < MIN_PARENT_AGE) {
    return {
      state,
      success: false,
      message: `Both partners must be at least Age ${MIN_PARENT_AGE} to start a family.`,
    };
  }
  if (partner.affinity < 60) {
    return {
      state,
      success: false,
      message: `Build affinity with ${partner.name} to 60+ before starting a family.`,
    };
  }

  const apSpend = spendActionPoint(state, 'dynasty:have_child');
  if (!apSpend.allowed) return { state, success: false, message: apSpend.message };

  const era = getEraById(catalog, state.eraId) ?? catalog.eras[0];
  const partnerSpeciesMatch = era.speciesPool.find(
    (s) => s.name.toLowerCase() === (partner.species ?? '').toLowerCase()
  );
  const parentSpeciesMatch =
    era.speciesPool.find((s) => s.id === state.speciesId) ?? era.speciesPool[0];
  const childSpecies =
    partnerSpeciesMatch && rng() < 0.45 ? partnerSpeciesMatch : parentSpeciesMatch;

  const surname = state.dynastyName || extractDynastySurname(state.name);
  const childName = pickUniqueChildName(
    surname,
    state.relationships,
    state.name,
    customFirstName,
    rng
  );

  const forceOdds = state.forceSensitive
    ? 0.55 + (childSpecies?.forceAffinityBonus ?? 0)
    : 0.22 + (childSpecies?.forceAffinityBonus ?? 0);
  const childForceSensitive = rng() < Math.min(0.85, forceOdds);

  const birthPlanet =
    getPlanetById(catalog, state.currentPlanetId) ??
    resolveHomeworldPlanet(catalog, state.homeworld) ??
    catalog.planets[0];
  const birthPlanetId = birthPlanet?.id ?? state.currentPlanetId ?? 'coruscant';
  const birthHomeworld = birthPlanet?.name ?? state.homeworld;

  const childGender: CharacterGender =
    CHARACTER_GENDERS[Math.floor(rng() * CHARACTER_GENDERS.length)] ?? 'non-binary';
  const childPronouns = getGenderPronouns(childGender);

  const childRecord: RelationshipRecord = {
    id: `child_${state.currentYear}_${state.relationships.length}_${Math.floor(rng() * 10000)}`,
    name: childName,
    role: 'Child',
    relationTitle:
      childGender === 'male' ? 'Son' : childGender === 'female' ? 'Daughter' : 'Child',
    gender: childGender,
    species: childSpecies?.name ?? state.speciesName,
    speciesId: childSpecies?.id ?? state.speciesId,
    affinity: 86,
    isChild: true,
    age: 0,
    birthYear: state.currentYear,
    birthPlanetId,
    birthHomeworld,
    forceSensitive: childForceSensitive,
  };

  const relationships = [...state.relationships, childRecord];
  const entry: ChronicleEntry = {
    id: makeLogId('child', state.currentYear, state.age, state.chronicle.length + 1),
    year: state.currentYear,
    age: state.age,
    type: 'milestone',
    title: `Child Born on ${birthHomeworld} — ${childName}`,
    body: `You and ${partner.name} welcomed your ${childPronouns.childNoun} ${childName} (${getGenderLabel(childGender)} ${childRecord.species}) on ${birthHomeworld} in ${formatGalacticYear(state.currentYear)}.${
      childForceSensitive
        ? ' A faint, unmistakable spark of the Force lingers around your newborn.'
        : ''
    }`,
  };

  return {
    success: true,
    child: childRecord,
    message: `Welcomed your child ${childName} (${childRecord.species})!`,
    state: {
      ...apSpend.state,
      relationships,
      stats: { ...apSpend.state.stats, morale: clamp(apSpend.state.stats.morale + 12, 0, 100) },
      chronicle: [entry, ...state.chronicle].slice(0, 120),
    },
  };
}

export function adoptFoundling(
  state: CharacterState,
  catalog: GameCatalog,
  customFirstName?: string,
  rng: RngFn = Math.random
): { state: CharacterState; success: boolean; message: string; child?: RelationshipRecord } {
  if (!state.alive) return { state, success: false, message: 'Character is deceased.' };
  if (state.prison) return { state, success: false, message: 'Unavailable while incarcerated.' };
  if (state.age < MIN_PARENT_AGE) {
    return {
      state,
      success: false,
      message: `Must be at least Age ${MIN_PARENT_AGE} to adopt a foundling.`,
    };
  }
  const apSpend = spendActionPoint(state, 'dynasty:adopt');
  if (!apSpend.allowed) return { state, success: false, message: apSpend.message };
  if (state.credits < ADOPTION_COST) {
    return {
      state,
      success: false,
      message: `Requires ${ADOPTION_COST.toLocaleString()} credits for guild adoption charter & care.`,
    };
  }
  const existingChildren = getPlayableChildren(state);
  if (existingChildren.length >= MAX_CHILDREN) {
    return { state, success: false, message: `Household limit reached (${MAX_CHILDREN} children).` };
  }

  const era = getEraById(catalog, state.eraId) ?? catalog.eras[0];
  const speciesPool = era.speciesPool.length > 0 ? era.speciesPool : catalog.eras[0].speciesPool;
  const childSpecies = speciesPool[Math.floor(rng() * speciesPool.length)] ?? speciesPool[0];
  const childAge = Math.floor(rng() * 6);
  const surname = state.dynastyName || extractDynastySurname(state.name);
  const childName = pickUniqueChildName(
    surname,
    state.relationships,
    state.name,
    customFirstName,
    rng
  );
  const childForceSensitive = rng() < Math.min(0.75, 0.28 + (childSpecies?.forceAffinityBonus ?? 0));

  const birthPlanet =
    getPlanetById(catalog, state.currentPlanetId) ??
    resolveHomeworldPlanet(catalog, state.homeworld) ??
    catalog.planets[0];
  const birthPlanetId = birthPlanet?.id ?? state.currentPlanetId ?? 'coruscant';
  const birthHomeworld = birthPlanet?.name ?? state.homeworld;

  const childGender: CharacterGender =
    CHARACTER_GENDERS[Math.floor(rng() * CHARACTER_GENDERS.length)] ?? 'non-binary';

  const childRecord: RelationshipRecord = {
    id: `child_${state.currentYear}_${state.relationships.length}_${Math.floor(rng() * 10000)}`,
    name: childName,
    role: 'Adopted Child',
    relationTitle:
      childGender === 'male'
        ? 'Adopted Son'
        : childGender === 'female'
          ? 'Adopted Daughter'
          : 'Adopted Child',
    gender: childGender,
    species: childSpecies?.name ?? state.speciesName,
    speciesId: childSpecies?.id ?? state.speciesId,
    affinity: 78,
    isChild: true,
    age: childAge,
    birthYear: state.currentYear - childAge,
    birthPlanetId,
    birthHomeworld,
    forceSensitive: childForceSensitive,
  };

  const relationships = [...state.relationships, childRecord];
  const entry: ChronicleEntry = {
    id: makeLogId('adopt', state.currentYear, state.age, state.chronicle.length + 1),
    year: state.currentYear,
    age: state.age,
    type: 'milestone',
    title: `Adopted Foundling on ${birthHomeworld} — ${childName}`,
    body: `You filed a ward charter (${ADOPTION_COST.toLocaleString()} cr) on ${birthHomeworld} and took in ${childName}, a ${childAge}-year-old ${getGenderLabel(childGender).toLowerCase()} ${childRecord.species} foundling, as your heir.${
      childForceSensitive
        ? ' Quiet instincts hint that the Force moves strongly through this young ward.'
        : ''
    }`,
  };

  return {
    success: true,
    child: childRecord,
    message: `Adopted ${childName} (${childRecord.species}, Age ${childAge}) as your child!`,
    state: {
      ...apSpend.state,
      credits: state.credits - ADOPTION_COST,
      relationships,
      stats: { ...apSpend.state.stats, morale: clamp(apSpend.state.stats.morale + 9, 0, 100) },
      chronicle: [entry, ...state.chronicle].slice(0, 120),
    },
  };
}

/**
 * Reconciles the legacy dual-will fields (`deepLife.willDirective` & `everydayExpanded.estateWillPlan`)
 * into a single authoritative succession model with zero double-stacking perks.
 */
export function reconcileWillDirectives(parent: CharacterState): ReconciledWillState {
  const plan: EstateWillPlanId = parent.everydayExpanded?.estateWillPlan ?? 'balanced_family';
  const rawDirective = parent.deepLife?.willDirective;
  const willFiled = Boolean(parent.deepLife?.willFiled);

  // Legacy saves initialized primary_heir before any explicit will was filed.
  const effectiveDirective: WillDirectiveId =
    plan === 'charitable_relief' && !willFiled
      ? 'galactic_charity'
      : plan === 'eldest_heir_vault' && !willFiled
        ? 'primary_heir'
        : rawDirective === 'primary_heir' && !willFiled && !parent.designatedHeirId
          ? 'equal_children'
          : rawDirective ?? 'equal_children';

  // Charity triggers from either field without ever stacking the +5 INT / +5 CHA / +6 Light perk twice.
  const grantsCharityBonus =
    effectiveDirective === 'galactic_charity' || plan === 'charitable_relief';

  const grantsInstitutionEndowment =
    plan === 'institution_endowment' && Boolean(parent.legacyInstitution);

  const grantsEldestVaultBonus =
    plan === 'eldest_heir_vault' && effectiveDirective !== 'galactic_charity';

  let unifiedId: UnifiedWillDirectiveId = 'equal_children';
  if (effectiveDirective === 'galactic_charity' || (plan === 'charitable_relief' && !willFiled)) {
    unifiedId = 'galactic_charity';
  } else if (plan === 'institution_endowment') {
    unifiedId = 'institution_endowment';
  } else if (effectiveDirective === 'spouse_and_heirs') {
    unifiedId = 'spouse_and_heirs';
  } else if (effectiveDirective === 'primary_heir') {
    unifiedId = 'primary_heir';
  }

  const labelMap: Record<UnifiedWillDirectiveId, { label: string; summary: string }> = {
    equal_children: {
      label: 'Equal Family Split',
      summary: 'Divides net credits, starships, properties, and venues evenly among living children (stronghold to primary heir).',
    },
    primary_heir: {
      label: 'Primary Heir Vault',
      summary: 'Transfers 100% of net credits, ships, properties, stronghold, and portfolio to your designated heir.',
    },
    spouse_and_heirs: {
      label: '50% Spouse / 50% Heirs',
      summary: 'Reserves half of net credits for your living spouse before dividing remaining cash, ships, and properties evenly across children.',
    },
    institution_endowment: {
      label: 'Institution Endowment',
      summary: 'Endows up to 10,000 cr into your founded institution treasury before family inheritance.',
    },
    galactic_charity: {
      label: 'Galactic Relief Endowment',
      summary: 'Donates estate to Outer Rim relief (+5 INT, +5 CHA, +6 Light once to your heir).',
    },
  };

  return {
    unifiedId,
    directive: effectiveDirective,
    estateWillPlan: plan,
    label: labelMap[unifiedId].label,
    summary: labelMap[unifiedId].summary,
    willFiled,
    grantsCharityBonus,
    grantsInstitutionEndowment,
    grantsEldestVaultBonus,
  };
}

export function setUnifiedEstateWill(
  state: CharacterState,
  unifiedId: UnifiedWillDirectiveId
): { state: CharacterState; success: boolean; message: string } {
  if (!state.alive) {
    return { state, success: false, message: 'Character is deceased.' };
  }
  if (state.age < 18) {
    return { state, success: false, message: 'Filing a notarized Will & Testament requires Age 18+.' };
  }

  const dl = ensureDeepLifeState(state);
  const exp = ensureEverydayExpandedState(state);

  let nextDirective: WillDirectiveId = 'equal_children';
  let nextPlan: EstateWillPlanId = 'balanced_family';

  if (unifiedId === 'primary_heir') {
    nextDirective = 'primary_heir';
    nextPlan = 'eldest_heir_vault';
  } else if (unifiedId === 'spouse_and_heirs') {
    nextDirective = 'spouse_and_heirs';
    nextPlan = 'balanced_family';
  } else if (unifiedId === 'institution_endowment') {
    nextDirective = state.designatedHeirId ? 'primary_heir' : 'equal_children';
    nextPlan = 'institution_endowment';
  } else if (unifiedId === 'galactic_charity') {
    nextDirective = 'galactic_charity';
    nextPlan = 'charitable_relief';
  }

  const nextState: CharacterState = {
    ...state,
    deepLife: {
      ...dl,
      willDirective: nextDirective,
      willFiled: true,
    },
    everydayExpanded: {
      ...exp,
      estateWillPlan: nextPlan,
    },
  };

  const reconciled = reconcileWillDirectives(nextState);
  const entry: ChronicleEntry = {
    id: makeLogId('will', state.currentYear, state.age, state.chronicle.length + 1),
    year: state.currentYear,
    age: state.age,
    type: 'life',
    title: `Estate Will Filed — ${reconciled.label}`,
    body: `Holo-notarized succession directive: ${reconciled.summary}`,
  };

  return {
    success: true,
    message: `Estate will updated: ${reconciled.label}.`,
    state: {
      ...nextState,
      chronicle: [entry, ...state.chronicle].slice(0, 120),
    },
  };
}

export function designateDynastyHeir(
  state: CharacterState,
  childId: string
): { state: CharacterState; success: boolean; message: string } {
  const children = getPlayableChildren(state);
  const target = children.find((c) => c.id === childId);
  if (!target) {
    return { state, success: false, message: 'Selected living child was not found in your family.' };
  }
  return {
    success: true,
    message: `${target.name} designated as primary dynasty heir.`,
    state: {
      ...state,
      designatedHeirId: target.id,
    },
  };
}

function getOrderedDistributionChildIds(
  children: RelationshipRecord[],
  beneficiaryId?: string
): string[] {
  const ordered = [
    ...(beneficiaryId ? [beneficiaryId] : []),
    ...children.map((c) => c.id).filter((id) => id !== beneficiaryId),
  ];
  return Array.from(new Set(ordered));
}

function distributeEstateItems<T>(
  items: T[],
  orderedChildIds: string[],
  targetChildId: string | undefined,
  splitEqually: boolean,
  isPrimaryCustodian: boolean
): T[] {
  if (items.length === 0) return [];
  if (splitEqually) {
    if (orderedChildIds.length === 0 || !targetChildId) return [];
    const idx = orderedChildIds.indexOf(targetChildId);
    if (idx === -1) return [];
    const divisor = orderedChildIds.length;
    return items.filter((_, i) => i % divisor === idx);
  }
  return isPrimaryCustodian ? [...items] : [];
}

export function calculateChildInheritance(
  parent: CharacterState,
  isPosthumous = !parent.alive,
  childId?: string
): ChildInheritancePreview {
  const children = getPlayableChildren(parent);
  const eldest = [...children].sort((a, b) => (b.age ?? 0) - (a.age ?? 0))[0];
  const chosen = children.find((c) => c.id === parent.designatedHeirId);
  const reconciled = reconcileWillDirectives(parent);
  const directive = reconciled.directive;

  // Preserve the first listed heir for old families. Only fall back to the
  // oldest surviving child when an explicit designation no longer resolves.
  const beneficiaryId = chosen?.id ?? (parent.designatedHeirId ? eldest?.id : children[0]?.id);
  const target = childId ?? beneficiaryId;
  const primary = target === beneficiaryId;
  const orderedChildIds = getOrderedDistributionChildIds(children, beneficiaryId);
  const debt = (parent.debtState?.activeLoans ?? []).reduce(
    (n, l) => n + Math.max(0, l.principalRemaining),
    0
  );
  const estate = Math.max(0, parent.credits - debt);
  const gift =
    isPosthumous && reconciled.grantsInstitutionEndowment
      ? Math.min(10000, estate)
      : 0;
  const spouse = parent.relationships.some(isLivingSpouseRelationship);
  const count = Math.max(1, children.length);
  const pool = isPosthumous ? estate - gift : Math.floor(estate / 2);
  const reserve =
    isPosthumous && directive === 'spouse_and_heirs' && spouse ? Math.floor(pool / 2) : 0;
  const vault =
    reconciled.grantsEldestVaultBonus && isPosthumous
      ? Math.floor((pool - reserve) * 0.15)
      : 0;
  const balance = pool - reserve - vault;
  const base = !isPosthumous
    ? Math.floor(pool / count)
    : directive === 'galactic_charity'
      ? 0
      : directive === 'primary_heir'
        ? primary
          ? balance
          : 0
        : Math.floor(balance / count);
  const custodian = isPosthumous && primary && directive !== 'galactic_charity';
  const splitEqually =
    isPosthumous && (directive === 'equal_children' || directive === 'spouse_and_heirs');

  const uniqueStarships = [...new Set(parent.ownedStarshipIds ?? [])];
  // Exclude the free starter berth ('spaceport_bunk') so equal-split children don't trade a real property for a $0 bunk.
  const heritableAssetIds = [...new Set(parent.ownedAssetIds ?? [])].filter(
    (id) => id !== 'spaceport_bunk'
  );
  const ownedRealEstateIds = (parent.realEstate?.properties ?? [])
    .filter((p) => p.ownership === 'owned')
    .map((p) => p.id);
  const ownedVenueIds = (parent.ownedVenues ?? []).map((v) => v.id);

  const starshipIds = isPosthumous
    ? distributeEstateItems(uniqueStarships, orderedChildIds, target, splitEqually, custodian)
    : [];
  const assetIds = isPosthumous
    ? distributeEstateItems(heritableAssetIds, orderedChildIds, target, splitEqually, custodian)
    : [];
  const realEstatePropertyIds = isPosthumous
    ? distributeEstateItems(ownedRealEstateIds, orderedChildIds, target, splitEqually, custodian)
    : [];
  const venueIds =
    directive === 'galactic_charity'
      ? []
      : isPosthumous
        ? distributeEstateItems(ownedVenueIds, orderedChildIds, target, splitEqually, custodian)
        : distributeEstateItems(
            ownedVenueIds,
            orderedChildIds,
            target,
            directive !== 'primary_heir',
            primary
          );

  const testament = parent.sovereignHorizon?.testament;
  const trustReserve = Math.max(0, Math.round(testament?.trustReserveCredits ?? 0));
  const testamentDesignatedAlive = Boolean(
    testament?.designatedHeirId && children.some((c) => c.id === testament.designatedHeirId)
  );
  const trustTargetId = testamentDesignatedAlive ? testament?.designatedHeirId ?? undefined : beneficiaryId;
  const trustBonus =
    trustReserve > 0
      ? testamentDesignatedAlive
        ? target === trustTargetId
          ? trustReserve
          : 0
        : Math.floor(trustReserve / count)
      : 0;
  const vaultRecipientId = beneficiaryId ?? eldest?.id;

  return {
    debt,
    custodian,
    gift,
    beneficiaryId,
    directive,
    creditsShare: base + (target === vaultRecipientId ? vault : 0) + trustBonus,
    starshipIds,
    assetIds,
    realEstatePropertyIds,
    venueIds,
    isPosthumous,
    childrenCount: children.length,
    trustBonus,
  };
}

/**
 * Generates an interactive Age 50+ Succession & Estate Preview summarizing net estate after debt,
 * unified will rules, designated & backup heirs, Force potential, and exact Continue-as-Child transfer numbers.
 */
export function getSuccessionReadinessPreview(
  parent: CharacterState,
  catalog: GameCatalog
): SuccessionReadinessPreview {
  const children = getPlayableChildren(parent);
  const sortedByAge = [...children].sort((a, b) => (b.age ?? 0) - (a.age ?? 0));
  const reconciledWill = reconcileWillDirectives(parent);

  const chosen = children.find((c) => c.id === parent.designatedHeirId);
  const usingBackupFallback = Boolean(parent.designatedHeirId && !chosen && sortedByAge[0]);
  const primaryHeir = chosen ?? (parent.designatedHeirId ? sortedByAge[0] : children[0]);
  const backupHeir = sortedByAge.find((c) => c.id !== primaryHeir?.id);

  const grossCredits = Math.max(0, parent.credits);
  const totalDebt = (parent.debtState?.activeLoans ?? []).reduce(
    (sum, loan) => sum + Math.max(0, loan.principalRemaining),
    0
  );
  const netEstate = Math.max(0, grossCredits - totalDebt);
  const institutionEndowmentGift = reconciledWill.grantsInstitutionEndowment
    ? Math.min(10000, netEstate)
    : 0;

  const livingSpouse = parent.relationships.find(isLivingSpouseRelationship) ?? null;
  const poolAfterGift = Math.max(0, netEstate - institutionEndowmentGift);
  const spouseReserve =
    reconciledWill.directive === 'spouse_and_heirs' && livingSpouse
      ? Math.floor(poolAfterGift / 2)
      : 0;

  const charityAllocation =
    reconciledWill.directive === 'galactic_charity'
      ? Math.max(0, poolAfterGift - spouseReserve)
      : 0;

  const upbringingEcho = (v: number) => Math.round((v - 50) * 0.12);
  const parentCurrentPlanet = getCurrentPlanet(parent, catalog);

  const era = getEraById(catalog, parent.eraId) ?? catalog.eras[0];
  const allSpecies = [
    ...(era?.speciesPool ?? []),
    ...catalog.eras.flatMap((e) => e.speciesPool),
  ];

  const heirs: SuccessionHeirPreviewEntry[] = children.map((child) => {
    const posthumousPreview = calculateChildInheritance(parent, true, child.id);
    const earlyTransferPreview = calculateChildInheritance(parent, false, child.id);
    const childSpecies =
      allSpecies.find((s) => child.speciesId && s.id === child.speciesId) ??
      allSpecies.find((s) => s.name.toLowerCase() === (child.species ?? '').toLowerCase()) ??
      allSpecies.find((s) => s.id === parent.speciesId) ??
      era?.speciesPool[0];
    const childAge = Math.max(0, child.age ?? 0);
    const isYouth = childAge < ADULT_AGE;
    const ageBoost = Math.min(20, Math.floor(childAge * 1.1));
    const bonus = child.mentorStatBonuses ?? {};
    const charityStat = reconciledWill.grantsCharityBonus ? 5 : 0;

    const currentPid =
      child.currentPlanetId ??
      child.birthPlanetId ??
      parent.currentPlanetId ??
      parent.birthPlanetId ??
      'coruscant';
    const currentPlanetObj = getPlanetById(catalog, currentPid);
    const currentHomeworld =
      child.currentHomeworld ?? currentPlanetObj?.name ?? child.birthHomeworld ?? parent.homeworld;

    return {
      childId: child.id,
      name: child.name,
      age: childAge,
      species: child.species,
      gender: child.gender,
      affinity: child.affinity,
      birthHomeworld: child.birthHomeworld ?? parent.homeworld,
      currentPlanetId: currentPid,
      currentHomeworld,
      isOnParentPlanet: currentPid === (parentCurrentPlanet?.id ?? parent.currentPlanetId),
      forceSensitive: Boolean(child.forceSensitive),
      mentorshipPoints: child.mentorshipPoints ?? 0,
      canMentorThisYear:
        Boolean(parent.alive) && !parent.prison && hasActionPoints(parent) && child.lastMentoredYear !== parent.currentYear,
      isDesignatedHeir: child.id === parent.designatedHeirId,
      isEffectiveBeneficiary: child.id === primaryHeir?.id,
      isBackupHeir: child.id === backupHeir?.id,
      posthumousPreview,
      earlyTransferPreview,
      startingStatsEstimate: {
        intellect: clamp(
          (isYouth ? 14 : 24) +
            ageBoost +
            upbringingEcho(parent.stats.intellect) +
            (childSpecies?.statModifiers.intellect ?? 0) +
            (bonus.intellect ?? 0) +
            charityStat,
          10,
          100
        ),
        combat: clamp(
          (isYouth ? 10 : 22) +
            ageBoost +
            upbringingEcho(parent.stats.combat) +
            (childSpecies?.statModifiers.combat ?? 0) +
            (bonus.combat ?? 0),
          10,
          100
        ),
        charisma: clamp(
          (isYouth ? 16 : 24) +
            ageBoost +
            upbringingEcho(parent.stats.charisma) +
            (childSpecies?.statModifiers.charisma ?? 0) +
            (bonus.charisma ?? 0) +
            charityStat,
          10,
          100
        ),
        forceLevel: child.forceSensitive
          ? clamp((isYouth ? 14 : 24) + 5 + (bonus.forceLevel ?? 0), 10, 100)
          : 0,
      },
    };
  });

  return {
    age: parent.age,
    isAge50Plus: parent.age >= 50,
    hasLivingChildren: children.length > 0,
    reconciledWill,
    grossCredits,
    totalDebt,
    netEstate,
    institutionEndowmentGift,
    institutionName: parent.legacyInstitution?.name ?? null,
    spouseReserve,
    livingSpouseName: livingSpouse?.name ?? null,
    charityAllocation,
    primaryHeirId: primaryHeir?.id,
    primaryHeirName: primaryHeir?.name ?? null,
    backupHeirId: backupHeir?.id,
    backupHeirName: backupHeir?.name ?? null,
    usingBackupFallback,
    starshipsCount: new Set(parent.ownedStarshipIds ?? []).size,
    assetsCount:
      new Set((parent.ownedAssetIds ?? []).filter((id) => id !== 'spaceport_bunk')).size +
      (parent.realEstate?.properties ?? []).filter((p) => p.ownership === 'owned').length +
      (parent.ownedVenues ?? []).length,
    hasStronghold: Boolean(parent.stronghold),
    testamentTrustCredits: Math.max(0, Math.round(parent.sovereignHorizon?.testament?.trustReserveCredits ?? 0)),
    testamentMotto: parent.sovereignHorizon?.testament?.motto ?? null,
    heirs,
  };
}

/**
 * Transitions active gameplay to one of the character's children, preserving galactic era,
 * exact current year, planetary home, triggered historical transitions, family tree links,
 * and dynasty inheritance.
 */
export function continueAsChild(
  parentState: CharacterState,
  childId: string,
  catalog: GameCatalog,
  rng: RngFn = Math.random
): ContinueAsChildResult {
  const children = getPlayableChildren(parentState);
  const child = children.find((c) => c.id === childId);
  if (!child) {
    return {
      state: parentState,
      success: false,
      message: 'Selected child was not found in this character’s family.',
      inheritedCredits: 0,
    };
  }

  const era = getEraById(catalog, parentState.eraId) ?? catalog.eras[0];
  const allSpecies = [
    ...era.speciesPool,
    ...catalog.eras.flatMap((e) => e.speciesPool),
  ];
  const species =
    allSpecies.find((s) => child.speciesId && s.id === child.speciesId) ??
    allSpecies.find((s) => s.name.toLowerCase() === (child.species ?? '').toLowerCase()) ??
    allSpecies.find((s) => s.id === parentState.speciesId) ??
    era.speciesPool[0];

  const validFactions = getActiveFactionsForEra(catalog, era.id);
  const inheritedFaction =
    validFactions.find((f) => f.id === parentState.factionId) ??
    validFactions.find((f) => f.id === era.defaultFactionId) ??
    validFactions[0];

  const childAge = Math.max(0, child.age ?? 0);
  const isYouth = childAge < ADULT_AGE;
  const isPosthumous = !parentState.alive;
  const inheritance = calculateChildInheritance(parentState, isPosthumous, child.id);
  const reconciledWill = reconcileWillDirectives(parentState);

  const upbringingEcho = (parentVal: number) => Math.round((parentVal - 50) * 0.12);
  const ageMaturityBoost = Math.min(20, Math.floor(childAge * 1.1));
  const rollInheritedStat = (base: number, parentVal: number, speciesMod = 0) =>
    clamp(
      base + ageMaturityBoost + upbringingEcho(parentVal) + Math.floor(rng() * 12) - 4 + speciesMod,
      10,
      92
    );

  const stats = {
    health: clamp(86 + Math.floor(rng() * 12) + (species.statModifiers.health ?? 0), 65, 100),
    morale: clamp((isPosthumous ? 62 : 78) + Math.floor(rng() * 14), 45, 100),
    intellect: rollInheritedStat(
      isYouth ? 14 : 24,
      parentState.stats.intellect,
      species.statModifiers.intellect
    ),
    combat: rollInheritedStat(
      isYouth ? 10 : 22,
      parentState.stats.combat,
      species.statModifiers.combat
    ),
    charisma: rollInheritedStat(
      isYouth ? 16 : 24,
      parentState.stats.charisma,
      species.statModifiers.charisma
    ),
  };

  const factionRep: Record<string, number> = {};
  for (const fac of catalog.factions) {
    const parentStanding = parentState.factionRep[fac.id] ?? fac.startingRep;
    const echo = Math.round(parentStanding * 0.25);
    let baseRep = fac.startingRep + clamp(echo, -20, 25);
    if (fac.id === inheritedFaction.id) {
      baseRep = Math.max(baseRep, 20);
    } else if (inheritedFaction.rivals.includes(fac.id)) {
      baseRep = Math.min(baseRep, -15);
    }
    factionRep[fac.id] = clamp(baseRep, -100, 100);
  }

  const childForceSensitive =
    typeof child.forceSensitive === 'boolean'
      ? child.forceSensitive
      : rng() < (parentState.forceSensitive ? 0.55 : 0.22 + species.forceAffinityBonus);

  const childForceLevel = childForceSensitive
    ? clamp((isYouth ? 14 : 24) + Math.floor(rng() * 12), 10, 45)
    : 0;

  const childRelationships: RelationshipRecord[] = [];
  if (parentState.alive) {
    const parentPronouns = getGenderPronouns(parentState.gender);
    childRelationships.push({
      id: `parent_${parentState.id}`,
      name: parentState.name,
      role: 'Parent',
      relationTitle: parentPronouns.parentNoun,
      gender: parentState.gender,
      species: parentState.speciesName,
      speciesId: parentState.speciesId,
      affinity: clamp(Math.max(74, child.affinity), 0, 100),
      age: parentState.age,
      forceSensitive: parentState.forceSensitive,
    });
  }
  const coParent = parentState.relationships.find(
    (r) => r.role === 'Spouse' || r.role === 'Partner'
  );
  if (coParent) {
    const coParentPronouns = getGenderPronouns(coParent.gender);
    childRelationships.push({
      id: `coparent_${coParent.id}`,
      name: coParent.name,
      role: 'Parent',
      relationTitle: coParentPronouns.parentNoun,
      gender: coParent.gender,
      species: coParent.species,
      speciesId: coParent.speciesId,
      affinity: clamp(Math.max(70, Math.round(coParent.affinity * 0.9)), 0, 100),
    });
  }
  for (const sib of children) {
    if (sib.id === child.id) continue;
    childRelationships.push({
      id: `sibling_${sib.id}`,
      name: sib.name,
      role: 'Sibling',
      gender: sib.gender,
      species: sib.species,
      speciesId: sib.speciesId,
      affinity: clamp(68 + Math.floor(rng() * 16), 0, 100),
      age: sib.age,
      forceSensitive: sib.forceSensitive,
    });
  }

  const orderedChildIds = getOrderedDistributionChildIds(children, inheritance.beneficiaryId);
  const splitEqually =
    isPosthumous &&
    (inheritance.directive === 'equal_children' || inheritance.directive === 'spouse_and_heirs');
  const childDistIndex = orderedChildIds.indexOf(child.id);
  const childDistCount = Math.max(1, orderedChildIds.length);
  const totalPropertiesCount =
    inheritance.assetIds.length +
    (inheritance.realEstatePropertyIds?.length ?? 0) +
    (inheritance.venueIds?.length ?? 0);

  const starterAsset = catalog.life.assets.find((a) => a.price === 0);
  const ownedAssetIds = isPosthumous
    ? Array.from(
        new Set([
          ...(starterAsset ? [starterAsset.id] : []),
          ...inheritance.assetIds,
        ])
      )
    : starterAsset
      ? [starterAsset.id]
      : [];

  const inheritedOwnedRealEstate = isPosthumous
    ? (parentState.realEstate?.properties ?? [])
        .filter(
          (p) =>
            p.ownership === 'owned' &&
            (inheritance.realEstatePropertyIds ?? []).includes(p.id)
        )
        .map((p) => ({
          ...p,
          installedFurnishings: [...(p.installedFurnishings ?? [])],
        }))
    : [];
  const primaryInheritedResidence =
    inheritedOwnedRealEstate.find((p) => p.mode === 'residence') ??
    inheritedOwnedRealEstate[0] ??
    null;
  const inheritedHousingTierId: HousingTierId =
    primaryInheritedResidence?.tier === 4
      ? 'planetary_estate'
      : primaryInheritedResidence?.tier === 3
        ? 'core_spire'
        : primaryInheritedResidence?.tier === 2
          ? 'sector_apartment'
          : 'spacer_berth';

  const inheritedPortfolio: Record<string, PortfolioHolding> = (() => {
    if (!isPosthumous || inheritance.directive === 'galactic_charity') return {};
    const source = parentState.portfolio ?? {};
    if (!splitEqually) {
      return inheritance.custodian ? { ...source } : {};
    }
    const split: Record<string, PortfolioHolding> = {};
    for (const [ticker, holding] of Object.entries(source)) {
      const whole = Math.floor(holding.shares / childDistCount);
      const rem = holding.shares % childDistCount;
      const shareCount =
        whole + (childDistIndex >= 0 && childDistIndex < rem ? 1 : 0);
      if (shareCount > 0) {
        split[ticker] = { shares: shareCount, avgCost: holding.avgCost };
      }
    }
    return split;
  })();

  const highestRank = parentState.careerHistory.reduce(
    (best, cur) => (cur.rankTier > best.rankTier ? cur : best),
    { title: 'Independent Citizen', rankTier: 0 }
  );

  const nextGeneration = (parentState.generation ?? 1) + 1;
  const dynastyName = parentState.dynastyName || extractDynastySurname(parentState.name);

  const inheritanceNotes: string[] = [];
  if (inheritance.creditsShare > 0) {
    inheritanceNotes.push(`${inheritance.creditsShare.toLocaleString()} credits`);
  }
  if ((inheritance.trustBonus ?? 0) > 0) {
    inheritanceNotes.push(`${inheritance.trustBonus!.toLocaleString()} cr Living Testament trust`);
  }
  if (inheritance.starshipIds.length > 0) {
    inheritanceNotes.push(
      `${inheritance.starshipIds.length} family starship${inheritance.starshipIds.length === 1 ? '' : 's'}`
    );
  }
  if (totalPropertiesCount > 0) {
    inheritanceNotes.push(
      `${totalPropertiesCount} estate propert${totalPropertiesCount === 1 ? 'y' : 'ies'}`
    );
  }
  const testamentMotto = parentState.sovereignHorizon?.testament?.motto ?? null;
  const mottoClause = testamentMotto ? ` House Motto: “${testamentMotto}”` : '';
  const inheritanceClause =
    inheritanceNotes.length > 0
      ? ` You inherited ${inheritanceNotes.join(' and ')} from the ${dynastyName} estate.${mottoClause}`
      : mottoClause;

  const childBirthPlanet =
    getPlanetById(catalog, child.birthPlanetId) ??
    resolveHomeworldPlanet(catalog, child.birthHomeworld) ??
    getPlanetById(catalog, parentState.currentPlanetId) ??
    resolveHomeworldPlanet(catalog, parentState.homeworld) ??
    catalog.planets[0];
  const childBirthPlanetId =
    child.birthPlanetId ?? childBirthPlanet?.id ?? parentState.currentPlanetId ?? 'coruscant';
  const childHomeworld =
    child.birthHomeworld ?? childBirthPlanet?.name ?? parentState.homeworld;
  const childActivePlanet =
    (child.currentPlanetId ? getPlanetById(catalog, child.currentPlanetId) : undefined) ??
    childBirthPlanet;
  const childActivePlanetId = childActivePlanet?.id ?? childBirthPlanetId;

  const heirloom = parentState.heirloomId ? getHeirloomById(parentState.heirloomId) ?? null : null;
  const rawProfile = rollStatGrowthProfile({
    species,
    origin: null,
    homePlanet: childBirthPlanet ?? null,
    heirloom,
    forceSensitive: childForceSensitive,
    parentProfile: parentState.statProfile ?? null,
    rng,
  });
  const mentorSessions = child.mentorshipPoints ?? 0;
  const mentorCapBonus = Math.min(8, mentorSessions * 2);
  const childStatProfile =
    mentorCapBonus > 0
      ? {
          ...rawProfile,
          caps: {
            intellect: clamp(rawProfile.caps.intellect + mentorCapBonus, 40, 100),
            combat: clamp(rawProfile.caps.combat + mentorCapBonus, 40, 100),
            charisma: clamp(rawProfile.caps.charisma + mentorCapBonus, 40, 100),
            forceLevel:
              rawProfile.caps.forceLevel > 0
                ? clamp(rawProfile.caps.forceLevel + mentorCapBonus, 40, 100)
                : 0,
          },
        }
      : rawProfile;

  const mentorBonus = child.mentorStatBonuses ?? {};
  const cappedChildStats = {
    ...stats,
    intellect: Math.min(stats.intellect + (mentorBonus.intellect ?? 0), childStatProfile.caps.intellect),
    combat: Math.min(stats.combat + (mentorBonus.combat ?? 0), childStatProfile.caps.combat),
    charisma: Math.min(stats.charisma + (mentorBonus.charisma ?? 0), childStatProfile.caps.charisma),
  };
  const cappedChildForceLevel = childForceSensitive
    ? Math.min(childForceLevel + (mentorBonus.forceLevel ?? 0), childStatProfile.caps.forceLevel)
    : 0;

  const parentBestTier = parentState.highestRankTier ?? 1;
  const parentSupremacyPerks = getSupremacyThronePerks(parentState, catalog);
  const inheritedApexTier = Math.max(
    1,
    parentState.heirAppointedTier ?? 1,
    parentSupremacyPerks.heirStartingTier,
    parentBestTier >= 20 ? 12 : parentBestTier >= 18 ? 8 : parentBestTier >= 15 ? 5 : 1
  );
  const inheritedSupremacyTitle =
    parentSupremacyPerks.heirTitle ?? parentState.inheritedSupremacyTitle ?? null;

  const openingEntry: ChronicleEntry = {
    id: makeLogId('heir', parentState.currentYear, childAge, 1),
    year: parentState.currentYear,
    age: childAge,
    type: 'milestone',
    title: `Generation ${nextGeneration} — ${child.name} Takes Up the Chronicle`,
    body: (isPosthumous
      ? `Following the passing of ${parentState.name} (${highestRank.title}) in ${formatGalacticYear(parentState.currentYear)}, ${child.name} (Age ${childAge}, ${species.name}) steps forward on ${childActivePlanet?.name ?? childHomeworld} to carry the ${dynastyName} legacy across ${era.name}.${inheritanceClause}${
          childForceSensitive ? ' The Force resonates clearly within your bloodline.' : ''
        }`
      : `${parentState.name} passed the family datapad to ${child.name} (Age ${childAge}, ${species.name}) on ${childActivePlanet?.name ?? childHomeworld} in ${formatGalacticYear(parentState.currentYear)} during ${era.name}.${inheritanceClause}${
          childForceSensitive ? ' A quiet resonance in the Force guides your path ahead.' : ''
        }`) +
      (inheritedSupremacyTitle
        ? ` Inherited Dynasty Title: ${inheritedSupremacyTitle}.`
        : '') +
      (inheritedApexTier >= 5
        ? ` Dynastic Prestige grants Tier ${inheritedApexTier} starting commission eligibility.`
        : '') +
      ` Innate Aptitude: ${formatStatProfileSummary(childStatProfile, childForceSensitive)}.`,
  };

  const inheritedChildGender: CharacterGender = normalizeCharacterGender(
    child.gender ?? CHARACTER_GENDERS[Math.floor(rng() * CHARACTER_GENDERS.length)]
  );

  const childState: CharacterState = {
    version: SAVE_SCHEMA_VERSION,
    id: `char_${Date.now()}_${Math.floor(rng() * 10000)}`,
    name: child.name,
    gender: inheritedChildGender,
    speciesId: species.id,
    speciesName: species.name,
    homeworld: childHomeworld,
    birthPlanetId: childBirthPlanetId,
    currentPlanetId: childActivePlanetId,
    eraId: era.id,
    currentYear: parentState.currentYear,
    age: childAge,
    activeTempEvent: null,
    pendingPromotionOffer: null,
    lifespanMin: species.lifespanMin,
    lifespanMax: species.lifespanMax,
    alive: true,
    causeOfDeath: null,
    factionId: inheritedFaction.id,
    factionRep,
    stats: cappedChildStats,
    statProfile: childStatProfile,
    statProgress: {},
    credits: inheritance.creditsShare,
    peakCredits: inheritance.creditsShare,
    forceSensitive: childForceSensitive,
    forceLevel: cappedChildForceLevel,
    forceAlignment: 0,
    learnedForcePowerIds: [],
    currentJobId: null,
    yearsInCurrentJob: 0,
    highestRankTier: inheritedApexTier,
    inheritedSupremacyTitle,
    retirement: null,
    careerHistory: [],
    ownedAssetIds,
    ownedStarshipIds: inheritance.starshipIds,
    completedEducationIds: [],
    activeEducation: null,
    ownedPets: isPosthumous
      ? distributeEstateItems(
          (parentState.ownedPets ?? []).map((p) => ({ ...p })),
          orderedChildIds,
          child.id,
          splitEqually,
          inheritance.custodian
        )
      : [],
    tamedCreatures: isPosthumous
      ? distributeEstateItems(
          (parentState.tamedCreatures ?? []).map((c) => ({ ...c })),
          orderedChildIds,
          child.id,
          splitEqually,
          inheritance.custodian
        )
      : [],
    portfolio: inheritedPortfolio,
    marketPrices: { ...(parentState.marketPrices ?? {}) },
    ownedEndgameProjectIds: isPosthumous
      ? distributeEstateItems(
          [...(parentState.ownedEndgameProjectIds ?? [])],
          orderedChildIds,
          child.id,
          splitEqually,
          inheritance.custodian
        )
      : [],
    unlockedRibbonIds: [],
    crimeNotoriety: 0,
    prisonGang: null,
    memoirsPublished: false,
    minigameStats: emptyMinigameStats(),
    unlockedMilestoneIds: isPosthumous ? [...(parentState.unlockedMilestoneIds ?? [])] : [],
    ownedUniqueGear: isPosthumous
      ? distributeEstateItems(
          (parentState.ownedUniqueGear ?? []).map((g) => ({ ...g })),
          orderedChildIds,
          child.id,
          splitEqually,
          inheritance.custodian
        )
      : [],
    relationships: childRelationships,
    actionsRemaining: 3,
    maxActionsPerYear: 3,
    annualApLedger: {
      freeCheckInUsed: false,
      freeMealUsed: false,
      freeTravelUsed: false,
      overtimeUsed: 0,
      overtimeActiveAction: false,
      bonusApGranted: 0,
      actionUsage: {},
    },
    triggeredUniqueEvents: [],
    triggeredMilestones: [...parentState.triggeredMilestones],
    triggeredTransitions: [...parentState.triggeredTransitions],
    pendingTransitionId: null,
    pendingCareerMilestoneId: null,
    pendingEventId: null,
    prison: null,
    criminalRecord: 0,
    politicalCorruption: 0,
    politicalPromotionBoost: 0,
    galactic_heat: 0,
    activities_this_year: {},
    generation: nextGeneration,
    // Keep campaign settings without replaying the founder's starting bonuses or challenge.
    sandboxRules: parentState.sandboxRules && {
      difficulty: parentState.sandboxRules.difficulty,
      history: parentState.sandboxRules.history,
      frequency: parentState.sandboxRules.frequency,
      instability: parentState.sandboxRules.instability,
      ironman: parentState.sandboxRules.ironman,
    },
    dynastyName,
    heirloomId: parentState.heirloomId ?? null,
    parentEntryId: parentState.id,
    mentorship: {
      activeMaster: null,
      completedMasterIds: [],
      apprentice: null,
      capBreakthroughs: {},
    },
    tradeManifest: {
      cargo: {},
      avgCost: {},
      totalProfitEarned: 0,
      smugglingRunsCompleted: 0,
    },
    stronghold: inheritance.custodian ? parentState.stronghold ?? null : null,
    loadout: (() => {
      if (!isPosthumous || !inheritance.custodian || !parentState.loadout) {
        return {
          ownedItemIds: [],
          equippedBySlot: {},
        };
      }
      const ownedItemIds = [...(parentState.loadout.ownedItemIds ?? [])];
      const equippedBySlot: NonNullable<CharacterState['loadout']>['equippedBySlot'] = {};
      for (const [slot, itemId] of Object.entries(parentState.loadout.equippedBySlot ?? {})) {
        if (!itemId) continue;
        const item = LOADOUT_CATALOG.find((i) => i.id === itemId);
        if (!item) continue;
        const minAge = item.minAge ?? 16;
        if (childAge < minAge) continue;
        if (item.requiresForceSensitive && !childForceSensitive) continue;
        equippedBySlot[slot as keyof typeof equippedBySlot] = itemId;
      }
      return {
        ownedItemIds,
        equippedBySlot,
      };
    })(),
    shipUpgradesByShipId: Object.fromEntries(
      Object.entries(parentState.shipUpgradesByShipId ?? {}).filter(([sid]) =>
        inheritance.starshipIds.includes(sid)
      )
    ),
    frontier: (() => {
      if (inheritance.starshipIds.length === 0 || !parentState.frontier) return undefined;
      const inheritedLoadouts: Record<
        string,
        { weaponSlots: [string | null, string | null]; shieldSlots: [string | null, string | null] }
      > = {};
      for (const sid of inheritance.starshipIds) {
        const lo = parentState.frontier.modularLoadoutsByShipId?.[sid];
        if (lo) {
          inheritedLoadouts[sid] = {
            weaponSlots: [lo.weaponSlots[0] ?? null, lo.weaponSlots[1] ?? null],
            shieldSlots: [lo.shieldSlots[0] ?? null, lo.shieldSlots[1] ?? null],
          };
        }
      }
      return {
        ...ensureFrontierState(parentState),
        activeContracts: [],
        pendingTransit: null,
        activePersonalArcs: [],
        modularLoadoutsByShipId: inheritedLoadouts,
      };
    })(),
    activeSieges: [...(parentState.activeSieges ?? [])],
    galacticState: parentState.galacticState
      ? {
          ...parentState.galacticState,
          planetControlOverrides: { ...parentState.galacticState.planetControlOverrides },
          factionPowerBalance: { ...parentState.galacticState.factionPowerBalance },
          activeGalacticDecrees: [...parentState.galacticState.activeGalacticDecrees],
          diplomaticPacts: parentState.galacticState.diplomaticPacts
            ? { ...parentState.galacticState.diplomaticPacts }
            : undefined,
          activeCrises: ensureGalacticCrisesState(parentState.galacticState).activeCrises,
          crisisHistory: ensureGalacticCrisesState(parentState.galacticState).crisisHistory,
          lastCrisisYear: parentState.galacticState.lastCrisisYear ?? null,
        }
      : undefined,
    underworldNetwork:
      isPosthumous && inheritance.custodian
        ? inheritUnderworldNetworkForHeir(parentState, catalog)
        : undefined,
    canonDivergences: inheritCanonDivergencesForHeir(parentState),
    divergenceEngine: inheritDivergenceEngineForHeir(parentState),
    diplomaticSummitState: inheritDiplomaticSummitsForHeir(parentState),
    localLoreMaster: parentState.localLoreMaster,
    legacyInstitution: (() => {
      const inherited = inheritLegacyInstitutionForHeir(parentState);
      if (!inherited) return undefined;
      return inheritance.gift
        ? { ...inherited, treasury: inherited.treasury + inheritance.gift }
        : inherited;
    })(),
    ancestralEchoes: inheritAncestralEchoesForHeir(parentState, catalog),
    shipInterior:
      inheritance.starshipIds.length > 0 && parentState.shipInterior
        ? { ...parentState.shipInterior, lastRoomActionYear: {} }
        : undefined,
    realEstate:
      inheritedOwnedRealEstate.length > 0
        ? {
            properties: inheritedOwnedRealEstate,
            primaryPropertyId: primaryInheritedResidence?.id ?? null,
            stewardAutoCollect: Boolean(parentState.realEstate?.stewardAutoCollect),
            lastHouseholdActivityYear: null,
            sharedDinnersHosted: 0,
            totalRentCollected: 0,
          }
        : undefined,
    everydayExpanded: parentState.everydayExpanded
      ? {
          ...parentState.everydayExpanded,
          legalCasePending: null,
          lastSportOrArtYear: null,
        }
      : undefined,
    shadowRivals: inheritShadowRivalsForHeir(parentState),
    ...inheritForgeAssetsForHeir(parentState),
    livingCompanions: inheritLivingCompanionsForHeir(parentState),
    galacticMarket: inheritGalacticMarketForHeir(parentState),
    housingTierId: inheritedHousingTierId,
    youthTrackId: null,
    activeInjury: null,
    mythicActionsUsedThisYear: [],
    sovereigntyActionsUsedThisYear: [],
    sovereigntyActionCooldowns: {},
    militaryCombat: createDefaultMilitaryCombatState(),
    sovereignHorizon: {
      resolvedDispatchKeys: [],
      showdownsWon: 0,
      showdownsFought: 0,
      inheritedMotto: testamentMotto,
      inheritedTrustCredits: inheritance.trustBonus ?? 0,
    },
    sovereignAgenda: undefined,
    swornBandCharters: undefined,
    parentSummary: {
      name: parentState.name,
      eraId: parentState.eraId,
      diedYear: isPosthumous ? parentState.currentYear : null,
      highestTitle: highestRank.title,
      inheritedCredits: inheritance.creditsShare,
      inheritedStarshipsCount: inheritance.starshipIds.length,
    },
    holoNetNews: getHoloNetNewsHistory(parentState, catalog),
    ...(() => {
      const inheritedDynasty = buildInheritedHolocronAndDroidsForChild(
        parentState,
        inheritance.venueIds
      );
      const inheritedSystems27 = buildInheritedSystems2To7ForChild(parentState);
      return {
        station: parentState.station,
        odyssey: parentState.odyssey,
        customDroids: inheritedDynasty.inheritedDroids,
        ownedVenues: inheritedDynasty.inheritedVenues,
        holocronLegacy: inheritedDynasty.inheritedHolocronLegacy,
        ...inheritedSystems27,
      };
    })(),
    debtState: ensureDebtState({}),
    electionState: ensureElectionState({}),
    chronicle: [openingEntry],
  };

  // Unified charitable estate perk — never double-stacked even if both legacy fields were set
  if (reconciledWill.grantsCharityBonus) {
    childState.stats = {
      ...childState.stats,
      intellect: clamp(childState.stats.intellect + 5, 0, 100),
      charisma: clamp(childState.stats.charisma + 5, 0, 100),
    };
    childState.forceAlignment = clamp(childState.forceAlignment + 6, -100, 100);
  }

  recordCharacterToHallOfLegends(parentState, catalog, getLegacyScore(parentState, catalog));

  childState.winds = inheritedWinds(parentState);
  childState.farshore = inheritSector(parentState, childState);
  childState.lastLight = inheritRescue(parentState);
  childState.destinies = inheritDestinies(parentState);
  childState.legends = inheritLegends(parentState);
  childState.mail = inheritMail(parentState);
  let hydratedChildState = inheritWorld(
    parentState,
    inheritSagaExpansionForHeir(parentState, childState, catalog),
    childId
  );
  hydratedChildState = {
    ...hydratedChildState,
    worldStory: inheritWorldStoryForHeir(parentState, hydratedChildState, catalog),
    storyEngine: createInitialStoryEngineState(hydratedChildState),
    livingGalaxy5: inheritLivingGalaxy5ForHeir(parentState, hydratedChildState, catalog, rng),
    chronicleSystems: buildInheritedChronicleSystemsForChild(
      parentState,
      hydratedChildState,
      catalog,
      rng
    ),
  };
  hydratedChildState = recordLivingMemory(hydratedChildState, {
    kind: 'bond',
    title: `Heir of ${parentState.name}`,
    summary: `Carried forward the legacy of ${parentState.name} (${highestRank.title}) from ${parentState.homeworld}.`,
    npcName: parentState.name,
    planetId: hydratedChildState.currentPlanetId,
    planetName: hydratedChildState.homeworld,
    emotionalWeight: 9,
  });

  const otherSiblings = children.filter((sib) => sib.id !== child.id);
  const dispute =
    isPosthumous && otherSiblings.length > 0
      ? (() => {
          const lowestSib = otherSiblings
            .map((sib) => ({
              sib,
              credits: calculateChildInheritance(parentState, true, sib.id).creditsShare,
            }))
            .sort((a, b) => a.credits - b.credits)[0];
          const share = Math.floor((inheritance.creditsShare - lowestSib.credits) / 2);
          return share > 0 ? { sibling: `sibling_${lowestSib.sib.id}`, share } : undefined;
        })()
      : undefined;
  hydratedChildState = inheritHome(parentState, hydratedChildState, dispute);
  hydratedChildState = inheritHorizons(parentState, hydratedChildState);
  hydratedChildState = inheritHouse(parentState, hydratedChildState);
  hydratedChildState = inheritTycoonEmpireForHeir(parentState, hydratedChildState);
  hydratedChildState = inheritLine(parentState, hydratedChildState);
  const archivedTies = archiveCloseTiesForHeir(parentState);
  if (archivedTies) {
    hydratedChildState = { ...hydratedChildState, closeTieArchive: archivedTies };
  }

  return {
    state: hydratedChildState,
    success: true,
    inheritedCredits: childState.credits,
    message: `Now playing as ${child.name} (Generation ${nextGeneration}, Age ${childAge})${
      childState.credits > 0
        ? ` — inherited ${childState.credits.toLocaleString()} cr`
        : ''
    }.`,
  };
}

/**
 * Focused dynasty heir mentorship (Combat Drills, Diplomatic Tutoring, or Force Attunement)
 * that strengthens the child's affinity, starting inherited stats, and aptitude caps upon Continue as Child.
 */
export function mentorDynastyChild(
  state: CharacterState,
  childId: string,
  focus: HeirMentorshipFocus,
  _catalog: GameCatalog
): { state: CharacterState; success: boolean; message: string } {
  if (!state.alive) return { state, success: false, message: 'Character is deceased.' };
  if (state.prison) return { state, success: false, message: 'Unavailable while incarcerated.' };
  const apSpend = spendActionPoint(state, `dynasty:mentor:${focus}`);
  if (!apSpend.allowed) return { state, success: false, message: apSpend.message };

  const child = state.relationships.find((r) => r.id === childId);
  if (!child || !isChildRelationship(child)) {
    return { state, success: false, message: 'Selected child not found in household.' };
  }
  if (child.lastMentoredYear === state.currentYear) {
    return {
      state,
      success: false,
      message: `${child.name} has already completed an annual mentorship session this year.`,
    };
  }
  if (focus === 'force' && !child.forceSensitive && !state.forceSensitive) {
    return {
      state,
      success: false,
      message: 'Force Attunement requires either parent or child to be Force-sensitive.',
    };
  }

  const prevBonuses = child.mentorStatBonuses ?? {};
  const nextBonuses = { ...prevBonuses };
  const parentMods: StatModifiers = { morale: 4 };
  let focusTitle = '';
  let childGainText = '';

  if (focus === 'combat') {
    nextBonuses.combat = clamp((prevBonuses.combat ?? 0) + 4, 0, 28);
    nextBonuses.intellect = clamp((prevBonuses.intellect ?? 0) + 1, 0, 28);
    parentMods.combat = 2;
    focusTitle = 'Combat & Tactical Drills';
    childGainText = '+4 Inherited Combat, +1 Intellect';
  } else if (focus === 'diplomacy') {
    nextBonuses.charisma = clamp((prevBonuses.charisma ?? 0) + 4, 0, 28);
    nextBonuses.intellect = clamp((prevBonuses.intellect ?? 0) + 2, 0, 28);
    parentMods.charisma = 2;
    focusTitle = 'Statecraft & Galactic Lore';
    childGainText = '+4 Inherited Charisma, +2 Intellect';
  } else {
    nextBonuses.forceLevel = clamp((prevBonuses.forceLevel ?? 0) + 5, 0, 30);
    nextBonuses.intellect = clamp((prevBonuses.intellect ?? 0) + 2, 0, 28);
    parentMods.forceLevel = state.forceSensitive ? 2 : 0;
    parentMods.intellect = 1;
    focusTitle = 'Force Attunement Meditation';
    childGainText = '+5 Inherited Force, +2 Intellect';
  }

  const vitals = applyScaledStatMods(state, parentMods);
  const nextRelationships = state.relationships.map((r) => {
    if (r.id !== childId) return r;
    return {
      ...r,
      affinity: clamp(r.affinity + 12, 0, 100),
      mentorshipPoints: (r.mentorshipPoints ?? 0) + 1,
      mentorStatBonuses: nextBonuses,
      lastMentoredYear: state.currentYear,
      forceSensitive: focus === 'force' ? true : r.forceSensitive,
    };
  });

  const entry: ChronicleEntry = {
    id: makeLogId('mentor', state.currentYear, state.age, state.chronicle.length + 1),
    year: state.currentYear,
    age: state.age,
    type: 'life',
    title: `Mentored Heir ${child.name} (${focusTitle})`,
    body: `Guided ${child.name} through ${focusTitle}, raising their affinity (+12) and strengthening their dynasty readiness (${childGainText}, +2 Aptitude Cap).`,
  };

  return {
    success: true,
    message: `Mentored ${child.name} (${childGainText}, +12 Affinity).`,
    state: {
      ...apSpend.state,
      relationships: nextRelationships,
      stats: vitals.stats,
      statProgress: vitals.statProgress,
      forceLevel: vitals.forceLevel,
      chronicle: [entry, ...state.chronicle].slice(0, 120),
    },
  };
}

/**
 * Explicitly relocates a child from their birth/current world to the parent's current planet,
 * while preserving the child's locked birthPlanetId & birthHomeworld.
 */
export function relocateChildToParentPlanet(
  state: CharacterState,
  childId: string,
  catalog: GameCatalog
): { state: CharacterState; success: boolean; message: string } {
  if (!state.alive) return { state, success: false, message: 'Character is deceased.' };
  if (state.prison) return { state, success: false, message: 'Unavailable while incarcerated.' };

  const child = state.relationships.find((r) => r.id === childId);
  if (!child || !isChildRelationship(child)) {
    return { state, success: false, message: 'Child record not found.' };
  }

  const targetPlanet = getCurrentPlanet(state, catalog);
  if (!targetPlanet) {
    return { state, success: false, message: 'Current parent planet unavailable.' };
  }

  const childCurrentId = child.currentPlanetId ?? child.birthPlanetId ?? state.birthPlanetId;
  if (childCurrentId === targetPlanet.id) {
    return {
      state,
      success: false,
      message: `${child.name} is already residing on ${targetPlanet.name}.`,
    };
  }

  const hasShip = Boolean(getBestHyperdriveShip(state, catalog));
  const escortCost = hasShip ? 0 : 150;
  if (state.credits < escortCost) {
    return {
      state,
      success: false,
      message: `Requires ${escortCost} credits for commercial shuttle escort.`,
    };
  }

  const nextRelationships = state.relationships.map((r) =>
    r.id === childId
      ? {
          ...r,
          currentPlanetId: targetPlanet.id,
          currentHomeworld: targetPlanet.name,
        }
      : r
  );

  const entry: ChronicleEntry = {
    id: makeLogId('relocate', state.currentYear, state.age, state.chronicle.length + 1),
    year: state.currentYear,
    age: state.age,
    type: 'life',
    title: `Brought ${child.name} to ${targetPlanet.name}`,
    body: `Arranged ${hasShip ? 'family starship transport' : 'escorted commercial passage (150 cr)'} to relocate ${child.name} to ${targetPlanet.name}. Their birthplace remains ${child.birthHomeworld ?? 'recorded in family archives'}.`,
  };

  return {
    success: true,
    message: `Relocated ${child.name} to ${targetPlanet.name}${escortCost > 0 ? ` (-${escortCost} cr)` : ''}.`,
    state: {
      ...state,
      credits: state.credits - escortCost,
      relationships: nextRelationships,
      chronicle: [entry, ...state.chronicle].slice(0, 120),
    },
  };
}
