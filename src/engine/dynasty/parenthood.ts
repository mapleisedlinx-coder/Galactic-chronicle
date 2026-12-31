import {lifeDecisionBusy} from '../lifeAvailability';
import {replayActionRng} from '../replay/model';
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

export interface SpeciesBirthProfile {
  maxBirthsPerYear: number;
  twinChance: number;
  note: string;
}

export interface AnnualBirthQuotaStatus {
  profile: SpeciesBirthProfile;
  birthsUsed: number;
  maxBirthsPerYear: number;
  remaining: number;
  canGiveBirth: boolean;
}

export const DEFAULT_SPECIES_BIRTH_PROFILE: SpeciesBirthProfile = {
  maxBirthsPerYear: 1,
  twinChance: 0.06,
  note: '1 birth per year · 6% twin chance',
};

export const SPECIES_BIRTH_PROFILES: Record<string, SpeciesBirthProfile> = {
  human: { maxBirthsPerYear: 1, twinChance: 0.06, note: '1 birth per year · 6% twin chance' },
  clone: { maxBirthsPerYear: 1, twinChance: 0.06, note: '1 birth per year · 6% twin chance' },
  twilek: { maxBirthsPerYear: 1, twinChance: 0.07, note: '1 birth per year · 7% twin chance' },
  sith_pureblood: { maxBirthsPerYear: 1, twinChance: 0.06, note: '1 birth per year · 6% twin chance' },
  zabrak: { maxBirthsPerYear: 1, twinChance: 0.06, note: '1 birth per year · 6% twin chance' },
  miraluka: { maxBirthsPerYear: 1, twinChance: 0.08, note: '1 birth per year · 8% twin chance' },
  kel_dor: { maxBirthsPerYear: 1, twinChance: 0.05, note: '1 birth per year · 5% twin chance' },
  mirialan: { maxBirthsPerYear: 1, twinChance: 0.06, note: '1 birth per year · 6% twin chance' },
  chiss: { maxBirthsPerYear: 1, twinChance: 0.05, note: '1 birth per year · 5% twin chance' },
  togruta: { maxBirthsPerYear: 1, twinChance: 0.07, note: '1 birth per year · 7% twin chance' },
  wookiee: { maxBirthsPerYear: 1, twinChance: 0.04, note: '1 birth per year · 4% twin chance' },
  lasat: { maxBirthsPerYear: 1, twinChance: 0.05, note: '1 birth per year · 5% twin chance' },
  rodian: { maxBirthsPerYear: 2, twinChance: 0.14, note: 'Up to 2 births per year · 14% twin chance' },
  mon_calamari: { maxBirthsPerYear: 2, twinChance: 0.15, note: 'Up to 2 births per year · 15% twin chance' },
  nautolan: { maxBirthsPerYear: 2, twinChance: 0.16, note: 'Up to 2 births per year · 16% twin chance' },
  bothan: { maxBirthsPerYear: 2, twinChance: 0.12, note: 'Up to 2 births per year · 12% twin chance' },
  droid: {
    maxBirthsPerYear: 0,
    twinChance: 0,
    note: 'Biological births unavailable — adopt a foundling',
  },
};

function normalizeSpeciesKey(speciesOrId?: string): string {
  const raw = (speciesOrId ?? '').trim().toLowerCase();
  if (!raw) return '';
  if (SPECIES_BIRTH_PROFILES[raw]) return raw;
  if (raw.includes('droid')) return 'droid';
  if (raw.includes('clone')) return 'clone';
  if (raw.includes('twi') && raw.includes('lek')) return 'twilek';
  if (raw.includes('mon calamari') || raw.includes('mon_calamari')) return 'mon_calamari';
  if (raw.includes('kel dor') || raw.includes('kel_dor')) return 'kel_dor';
  if (raw.includes('sith pureblood') || raw.includes('sith_pureblood')) return 'sith_pureblood';
  const normalized = raw.replace(/['’]/g, '').replace(/[\s-]+/g, '_');
  return SPECIES_BIRTH_PROFILES[normalized] ? normalized : '';
}

export function getSpeciesBirthProfile(
  speciesId: string,
  partnerSpeciesOrId?: string
): SpeciesBirthProfile {
  const primaryKey = normalizeSpeciesKey(speciesId);
  const primary = SPECIES_BIRTH_PROFILES[primaryKey] ?? DEFAULT_SPECIES_BIRTH_PROFILE;
  const secondaryKey = normalizeSpeciesKey(partnerSpeciesOrId);
  if (!secondaryKey) return primary;

  const secondary = SPECIES_BIRTH_PROFILES[secondaryKey];
  if (primary.maxBirthsPerYear <= 0 || secondary.maxBirthsPerYear <= 0) {
    return SPECIES_BIRTH_PROFILES.droid;
  }

  const maxBirthsPerYear = Math.max(primary.maxBirthsPerYear, secondary.maxBirthsPerYear);
  const twinChance = Number(((primary.twinChance + secondary.twinChance) / 2).toFixed(3));
  const twinPct = Math.round(twinChance * 100);
  const note =
    maxBirthsPerYear === 1
      ? `1 birth per year · ${twinPct}% twin chance`
      : `Up to ${maxBirthsPerYear} births per year · ${twinPct}% twin chance`;

  return { maxBirthsPerYear, twinChance, note };
}

export function countBiologicalBirthsInYear(
  state: CharacterState,
  year: number = state.currentYear
): number {
  const birthEvents = new Set<string>();
  for (const rel of state.relationships) {
    if (!isChildRelationship(rel)) continue;
    if (rel.role === 'Adopted Child') continue;
    if (rel.birthYear !== year) continue;
    birthEvents.add(rel.twinGroupId ?? rel.id);
  }
  return birthEvents.size;
}

export function getAnnualBirthQuotaStatus(
  state: CharacterState,
  partner?: Pick<RelationshipRecord, 'speciesId' | 'species'>
): AnnualBirthQuotaStatus {
  const profile = getSpeciesBirthProfile(
    state.speciesId || state.speciesName,
    partner?.speciesId || partner?.species
  );
  const birthsUsed = countBiologicalBirthsInYear(state, state.currentYear);
  const remaining = Math.max(0, profile.maxBirthsPerYear - birthsUsed);
  return {
    profile,
    birthsUsed,
    maxBirthsPerYear: profile.maxBirthsPerYear,
    remaining,
    canGiveBirth: profile.maxBirthsPerYear > 0 && remaining > 0,
  };
}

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
  if(lifeDecisionBusy(state))return {state,success:false,message:'Resolve current decisions before starting a family.'};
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
  for (const first of CHILD_FIRST_NAMES) {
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
  rng: RngFn = replayActionRng(state,"family")
): {
  state: CharacterState;
  success: boolean;
  message: string;
  child?: RelationshipRecord;
  children?: RelationshipRecord[];
  isTwins?: boolean;
} {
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

  const birthQuota = getAnnualBirthQuotaStatus(state, partner);
  if (birthQuota.maxBirthsPerYear <= 0) {
    return {
      state,
      success: false,
      message: 'Sentient droids cannot have biological children — adopt a foundling instead.',
    };
  }
  if (birthQuota.remaining <= 0) {
    return {
      state,
      success: false,
      message: `Annual birth limit reached (${birthQuota.birthsUsed}/${birthQuota.maxBirthsPerYear} this year). Try again next year.`,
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

  const baseChildRecord: RelationshipRecord = {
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
    currentPlanetId:birthPlanetId,
    currentHomeworld:birthHomeworld,
    alive:true,
    forceSensitive: childForceSensitive,
  };

  const canHaveTwins = existingChildren.length + 2 <= MAX_CHILDREN;
  const isTwins = canHaveTwins && rng() < birthQuota.profile.twinChance;

  if (isTwins) {
    const twinGroupId = `twins_${state.currentYear}_${state.relationships.length}_${Math.floor(rng() * 10000)}`;
    const firstTwin: RelationshipRecord = {
      ...baseChildRecord,
      isTwin: true,
      twinGroupId,
    };

    const secondTwinName = pickUniqueChildName(
      surname,
      [...state.relationships, firstTwin],
      state.name,
      undefined,
      rng
    );
    const secondTwinGender: CharacterGender =
      CHARACTER_GENDERS[Math.floor(rng() * CHARACTER_GENDERS.length)] ?? 'non-binary';
    const secondTwinForceSensitive =
      rng() < Math.min(0.88, forceOdds + (childForceSensitive ? 0.1 : 0));

    const secondTwin: RelationshipRecord = {
      id: `child_${state.currentYear}_${state.relationships.length + 1}_${Math.floor(rng() * 10000)}`,
      name: secondTwinName,
      role: 'Child',
      relationTitle:
        secondTwinGender === 'male'
          ? 'Son'
          : secondTwinGender === 'female'
            ? 'Daughter'
            : 'Child',
      gender: secondTwinGender,
      species: firstTwin.species,
      speciesId: firstTwin.speciesId,
      affinity: 86,
      isChild: true,
      isTwin: true,
      twinGroupId,
      coParentId: partner.id,
      age: 0,
      birthYear: state.currentYear,
      birthPlanetId,
      birthHomeworld,
      currentPlanetId:birthPlanetId,
      currentHomeworld:birthHomeworld,
      alive:true,
      forceSensitive: secondTwinForceSensitive,
    };

    const relationships = [...state.relationships, firstTwin, secondTwin];
    const forceNote =
      firstTwin.forceSensitive && secondTwin.forceSensitive
        ? ' Both newborns resonate with a rare, intertwined spark of the Force.'
        : firstTwin.forceSensitive || secondTwin.forceSensitive
          ? ` A faint, unmistakable spark of the Force lingers around ${firstTwin.forceSensitive ? firstTwin.name : secondTwin.name}.`
          : '';

    const entry: ChronicleEntry = {
      id: makeLogId('twins', state.currentYear, state.age, state.chronicle.length + 1),
      year: state.currentYear,
      age: state.age,
      type: 'milestone',
      title: `Twins Born on ${birthHomeworld} — ${firstTwin.name} & ${secondTwin.name}`,
      body: `You and ${partner.name} welcomed twins — ${firstTwin.name} (${getGenderLabel(childGender)}) and ${secondTwin.name} (${getGenderLabel(secondTwinGender)}), both ${firstTwin.species} — on ${birthHomeworld} in ${formatGalacticYear(state.currentYear)}.${forceNote}`,
    };

    return {
      success: true,
      child: firstTwin,
      children: [firstTwin, secondTwin],
      isTwins: true,
      message: `Twins! Welcomed ${firstTwin.name} and ${secondTwin.name} (${firstTwin.species})!`,
      state: {
        ...apSpend.state,
        relationships,
        stats: { ...apSpend.state.stats, morale: clamp(apSpend.state.stats.morale + 16, 0, 100) },
        chronicle: prependChronicle(entry, state.chronicle),
      },
    };
  }

  const relationships = [...state.relationships, baseChildRecord];
  const entry: ChronicleEntry = {
    id: makeLogId('child', state.currentYear, state.age, state.chronicle.length + 1),
    year: state.currentYear,
    age: state.age,
    type: 'milestone',
    title: `Child Born on ${birthHomeworld} — ${childName}`,
    body: `You and ${partner.name} welcomed your ${childPronouns.childNoun} ${childName} (${getGenderLabel(childGender)} ${baseChildRecord.species}) on ${birthHomeworld} in ${formatGalacticYear(state.currentYear)}.${
      childForceSensitive
        ? ' A faint, unmistakable spark of the Force lingers around your newborn.'
        : ''
    }`,
  };

  return {
    success: true,
    child: baseChildRecord,
    children: [baseChildRecord],
    isTwins: false,
    message: `Welcomed your child ${childName} (${baseChildRecord.species})!`,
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
  rng: RngFn = replayActionRng(state,"family")
): { state: CharacterState; success: boolean; message: string; child?: RelationshipRecord } {
  if (!state.alive) return { state, success: false, message: 'Character is deceased.' };
  if (state.prison) return { state, success: false, message: 'Unavailable while incarcerated.' };
  if(lifeDecisionBusy(state))return {state,success:false,message:'Resolve current decisions before adopting.'};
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
    currentPlanetId:birthPlanetId,
    currentHomeworld:birthHomeworld,
    alive:true,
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
