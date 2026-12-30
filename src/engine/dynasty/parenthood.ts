import { physicalMeetingLock, isAdultCompanion } from '../personal/relationships';
import { romanceReady } from '../people/personality';
import { prependChronicle } from '../chronicle/entries';
import { afterInteraction } from '../sharedLife';
import { spendActionPoint } from '../actionPoints';
import { getEraById, getPlanetById, resolveHomeworldPlanet } from '../catalogIndex';
import { isKinIneligibleForRomance, isLivingSpouseRelationship } from '../deepLifeEngine';
import {
  CHARACTER_GENDERS,
  clamp,
  extractDynastySurname,
  formatGalacticYear,
  getGenderLabel,
  getGenderPronouns,
  getPlayableChildren,
  isChildRelationship,
  makeLogId,
  type RngFn,
} from '../enginePrimitives';
import type {
  CharacterGender,
  CharacterState,
  ChronicleEntry,
  GameCatalog,
  RelationshipRecord,
} from '../types';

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
  if (rel.role === 'Partner' || !romanceReady(state,rel) || state.relationships.some(r=>r.alive!==false&&(r.role==='Partner'||isLivingSpouseRelationship(r)))) {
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
      chronicle: prependChronicle(entry, state.chronicle),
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
  const meetingLock = physicalMeetingLock(state,partner);
  if (meetingLock) return {state,success:false,message:meetingLock};
  if (!isAdultCompanion(partner) || isKinIneligibleForRomance(partner)) return {state,success:false,message:'Choose an eligible adult partner.'};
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
    coParentId: partner.id,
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
      chronicle: prependChronicle(entry, state.chronicle),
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
    coParentId: state.relationships.find(r=>r.alive!==false&&(r.role==="Spouse"||r.role==="Partner"))?.id??"",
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
      chronicle: prependChronicle(entry, state.chronicle),
    },
  };
}
