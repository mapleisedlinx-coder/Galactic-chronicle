import frontierContentJson from '../data/frontier_content.json';
import { scaleRewardByMultiplier, spendActionPoint } from './actionPoints';
import { AGE_GATES, checkTradeCargoAccess } from './ageAndRoleGates';
import { makeMonotonicChronicleId } from './chronicleIds';
import { applyScaledStatMods, enforceAttributeHardCaps } from './statGrowth';
import { getWarAndDiplomacyEconomyModifiers } from './economyModifiers';
import type {
  ActiveMasterRecord,
  ApprenticeRecord,
  CharacterLoadoutState,
  CharacterState,
  ChronicleEntry,
  GameCatalog,
  LoadoutItemDef,
  LoadoutSlotType,
  MasterCandidateDef,
  MentorshipState,
  PlanetCommodityQuote,
  PlanetData,
  RivalRecord,
  SectorSiegeRecord,
  StarshipData,
  StarshipUpgradeDef,
  StarshipUpgradeId,
  StrongholdId,
  StrongholdState,
  StrongholdTemplateDef,
  StrongholdWingDef,
  StrongholdWingId,
  TradeCommodityDef,
  TradeCommodityId,
  TradeManifestState,
  TrainableStatKey,
} from './types';

type RngFn = () => number;

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Math.round(n)));
}

function makeSandboxLogId(prefix: string, year: number, age: number, seq: number): string {
  return makeMonotonicChronicleId(prefix, year, age, seq);
}

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

// ============================================================================
// 1. MASTER & APPRENTICE LINEAGE SYSTEM
// ============================================================================

export const MASTER_CANDIDATES: readonly MasterCandidateDef[] = [
  {
    id: 'master_kyber_sage',
    name: 'Master Vaelen Ordo',
    title: 'Archivist of the Living Force',
    species: 'Miraluka',
    specialty: 'forceLevel',
    requiresForceSensitive: true,
    minAge: 10,
    tuitionCost: 1400,
    capBreakthrough: 6,
    loreNote: 'Teaches deep kyber communion and raises your Force Attunement ceiling (+6 Cap).',
  },
  {
    id: 'master_echani_blademaster',
    name: 'General Kaelis Voss',
    title: 'Echani Duelist & Tactician',
    species: 'Human',
    specialty: 'combat',
    minAge: 12,
    tuitionCost: 1600,
    capBreakthrough: 6,
    loreNote: 'Drills relentless kinetic parries and blade footwork (+6 Combat Cap on breakthrough).',
  },
  {
    id: 'master_chiss_strategist',
    name: 'Syndic Thraw’nuru',
    title: 'Ascendancy Fleet Theorist',
    species: 'Chiss',
    specialty: 'intellect',
    minAge: 14,
    tuitionCost: 1800,
    capBreakthrough: 6,
    loreNote: 'Decodes tactical art and multi-vector hyperlane math (+6 Intellect Cap on breakthrough).',
  },
  {
    id: 'master_senate_orator',
    name: 'Chancellor Emerita Sera Antilles',
    title: 'Alderaanian Stateswoman',
    species: 'Human',
    specialty: 'charisma',
    minAge: 14,
    tuitionCost: 1500,
    capBreakthrough: 6,
    loreNote: 'Sharpens Senate rhetoric and backroom coalition leverage (+6 Charisma Cap on breakthrough).',
  },
];

export function getEraAccurateMasterCandidates(eraId?: string): readonly MasterCandidateDef[] {
  const era = (eraId ?? '').toLowerCase();
  if (era === 'dawn_of_jedi' || era === 'dawn_of_the_jedi') {
    return [
      {
        ...MASTER_CANDIDATES[0]!,
        name: 'Je’daii Temple Master Ketu-Ra',
        title: 'Keeper of Ashla & Bogan Balance',
        species: 'Miraluka',
        loreNote: 'Guides Tythonian Force alignment between Ashla and Bogan (+6 Force Cap).',
      },
      {
        ...MASTER_CANDIDATES[1]!,
        name: 'Stav Kesh Master Raelis Voss',
        title: 'Martial Arts Grandmaster of Tython',
        species: 'Echani',
        loreNote: 'Drills ancient Force-imbued katana and unarmed Stav Kesh cadences (+6 Combat Cap).',
      },
      {
        ...MASTER_CANDIDATES[2]!,
        name: 'Qigong Kesh Savant Thul-Nuru',
        title: 'Tho Yor Astrogation Sage',
        species: 'Sith Pureblood',
        loreNote: 'Decodes pre-hyperdrive Deep Core star currents and alchemical holocrons (+6 Intellect Cap).',
      },
      {
        ...MASTER_CANDIDATES[3]!,
        name: 'Envoy Emerita Sera Kaleth',
        title: 'Shikaakwa Coalition Arbiter',
        species: 'Human',
        loreNote: 'Forges treaties across the nine worlds of the Tython system (+6 Charisma Cap).',
      },
    ];
  }
  if (era === 'old_republic' || era === 'mandalorian_wars') {
    return [
      {
        ...MASTER_CANDIDATES[0]!,
        name: 'Master Vaelen Qel-Droma',
        title: 'Dantooine Enclave Sage',
        species: 'Miraluka',
        loreNote: 'Teaches Old Republic crystal harmonization and battle meditation (+6 Force Cap).',
      },
      {
        ...MASTER_CANDIDATES[1]!,
        name: 'Rally Master Kaelis Ordo',
        title: 'Echani & Mandalorian Tactician',
        species: 'Human',
        loreNote: 'Drills Outer Rim warfront parries and beskar dueling forms (+6 Combat Cap).',
      },
      {
        ...MASTER_CANDIDATES[2]!,
        name: 'Directorate Strategist Thraw’nuru',
        title: 'SIS & Fleet Intelligence Theorist',
        species: 'Chiss',
        loreNote: 'Decodes Sith Empire battle lines and multi-vector hyperlane math (+6 Intellect Cap).',
      },
      {
        ...MASTER_CANDIDATES[3]!,
        name: 'Supreme Envoy Sera Shan',
        title: 'Coruscant Senate Stateswoman',
        species: 'Human',
        loreNote: 'Sharpens Old Republic Senate rhetoric and Core World coalition leverage (+6 Charisma Cap).',
      },
    ];
  }
  if (era === 'high_republic') {
    return [
      {
        ...MASTER_CANDIDATES[0]!,
        name: 'Wayseeker Master Vaelen Trennis',
        title: 'Starlight Beacon Archivist',
        species: 'Miraluka',
        loreNote: 'Teaches High Republic resonance and symphonic Living Force communion (+6 Force Cap).',
      },
      {
        ...MASTER_CANDIDATES[1]!,
        name: 'Marshal Kaelis Kriss',
        title: 'Frontier Vanguard Blademaster',
        species: 'Human',
        loreNote: 'Drills Nihil-breaker saber cadences and boarding defense (+6 Combat Cap).',
      },
      {
        ...MASTER_CANDIDATES[2]!,
        name: 'Pathfinder Syndic Thraw’nuru',
        title: 'Hyperspace Prospecting Theorist',
        species: 'Chiss',
        loreNote: 'Charts Outer Rim san-tekka vectors and tactical fleet geometry (+6 Intellect Cap).',
      },
      {
        ...MASTER_CANDIDATES[3]!,
        name: 'Chancellor’s Envoy Sera Soh',
        title: 'Republic Great Works Stateswoman',
        species: 'Human',
        loreNote: 'Commands Republic Senate pageantry and frontier diplomacy (+6 Charisma Cap).',
      },
    ];
  }
  if (era === 'new_republic' || era === 'rise_of_first_order' || era === 'rise_of_the_first_order' || era === 'new_jedi_order') {
    return [
      {
        ...MASTER_CANDIDATES[0]!,
        name: 'Praxeum Master Vaelen Solusar',
        title: 'Yavin IV & Ossus Holocron Keeper',
        species: 'Miraluka',
        loreNote: 'Restores New Jedi Order kyber traditions and raises Force Attunement ceiling (+6 Cap).',
      },
      {
        ...MASTER_CANDIDATES[1]!,
        name: 'General Kaelis Antilles',
        title: 'New Republic Special Forces Duelist',
        species: 'Human',
        loreNote: 'Drills shock-commando parries and remnant-hunting tactics (+6 Combat Cap).',
      },
      {
        ...MASTER_CANDIDATES[2]!,
        name: 'Syndic Thraw’nuru',
        title: 'Ascendancy & Remnant Fleet Theorist',
        species: 'Chiss',
        loreNote: 'Decodes Unknown Regions tactical art and multi-vector hyperlane math (+6 Intellect Cap).',
      },
      {
        ...MASTER_CANDIDATES[3]!,
        name: 'Senator Emerita Sera Mothma-Organa',
        title: 'Chandrila & New Republic Stateswoman',
        species: 'Human',
        loreNote: 'Sharpens New Republic Senate rhetoric and coalition diplomacy (+6 Charisma Cap).',
      },
    ];
  }
  return MASTER_CANDIDATES;
}

const APPRENTICE_NAMES = [
  'Kira Solari',
  'Dax Marek',
  'Zara Shan',
  'Talen Kryze',
  'Vex Wren',
  'Lira Dume',
  'Caden Sunrider',
  'Nyx Bridger',
  'Aryn Halcyon',
  'Soren Kestis',
  'Reya Trennis',
  'Imri Cantos',
  'Keeve Rwoh',
  'Bell Zettifar',
  'Tavin Qel-Droma',
  'Vela Surik',
  'Orin Junda',
  'Nera Cordova',
  'Fenn Ordo',
  'Yara Syndulla',
  'Zev Secura',
  'Pella Unduli',
  'Milo Fisto',
  'Elen Koon',
  'Kieran Gios',
  'Dara Kriss',
  'Bryn Mann',
  'Ilan Bindo',
  'Quin Carrick',
  'Talia Katarn',
  'Jaro Solusar',
  'Sora Sebatyne',
  'Varek Rhysode',
  'Nadia Durron',
  'Maren Antilles',
  'Bram Celchu',
  'Lyra Nall',
  'Corran Kestrel',
  'Thalias Nuruodo',
  'Che’ri Sabosen',
  'Renn Vizsla',
  'Merrin Dathomir',
] as const;

const APPRENTICE_SPECIES = [
  'Human',
  'Twi’lek',
  'Zabrak',
  'Togruta',
  'Mirialan',
  'Chiss',
  'Kel Dor',
  'Miraluka',
  'Nautolan',
  'Mon Calamari',
  'Wookiee',
  'Rodian',
] as const;

export function ensureMentorshipState(state: CharacterState): MentorshipState {
  return (
    state.mentorship ?? {
      activeMaster: null,
      completedMasterIds: [],
      apprentice: null,
      capBreakthroughs: {},
    }
  );
}

export function getMasterCapBreakthroughs(
  state: CharacterState
): Partial<Record<TrainableStatKey, number>> {
  return ensureMentorshipState(state).capBreakthroughs ?? {};
}

export function seekMaster(
  state: CharacterState,
  candidateId: string
): { state: CharacterState; success: boolean; message: string } {
  if (!state.alive) return { state, success: false, message: 'Character is deceased.' };
  if (state.prison) return { state, success: false, message: 'Unavailable while incarcerated.' };
  const candidate = getEraAccurateMasterCandidates(state.eraId).find((c) => c.id === candidateId);
  if (!candidate) return { state, success: false, message: 'Master candidate not found.' };

  const mentorship = ensureMentorshipState(state);
  if (mentorship.activeMaster) {
    return {
      state,
      success: false,
      message: `Already studying under ${mentorship.activeMaster.name}. Complete or conclude that apprenticeship first.`,
    };
  }
  if (mentorship.completedMasterIds.includes(candidate.id)) {
    return { state, success: false, message: `You already earned ${candidate.name}’s cap breakthrough.` };
  }
  if (candidate.requiresForceSensitive && !state.forceSensitive) {
    return { state, success: false, message: `${candidate.name} only instructs Force-sensitive students.` };
  }
  if (state.age < candidate.minAge) {
    return { state, success: false, message: `Must be Age ${candidate.minAge}+ to study with ${candidate.name}.` };
  }
  if (state.credits < candidate.tuitionCost) {
    return {
      state,
      success: false,
      message: `Need ${candidate.tuitionCost.toLocaleString()} credits for mentorship retainer.`,
    };
  }

  const activeMaster: ActiveMasterRecord = {
    id: candidate.id,
    name: candidate.name,
    title: candidate.title,
    species: candidate.species,
    specialty: candidate.specialty,
    bond: 28,
    trainedYears: 0,
    capBonusGranted: 0,
    breakthroughUnlocked: false,
  };

  const entry: ChronicleEntry = {
    id: makeSandboxLogId('master_join', state.currentYear, state.age, state.chronicle.length + 1),
    year: state.currentYear,
    age: state.age,
    type: 'life',
    title: `Apprenticed to ${candidate.name}`,
    body: `Paid ${candidate.tuitionCost.toLocaleString()} cr to study under ${candidate.name} (${candidate.title}). Reach 80 Bond through dedicated sessions to unlock a +${candidate.capBreakthrough} ${candidate.specialty} cap breakthrough!`,
  };

  return {
    success: true,
    message: `Apprenticed to ${candidate.name}! Train together to reach 80 Bond for a +${candidate.capBreakthrough} cap breakthrough.`,
    state: {
      ...state,
      credits: state.credits - candidate.tuitionCost,
      mentorship: {
        ...mentorship,
        activeMaster,
      },
      chronicle: [entry, ...state.chronicle].slice(0, 120),
    },
  };
}

export function trainWithMaster(
  state: CharacterState
): { state: CharacterState; success: boolean; message: string } {
  if (!state.alive) return { state, success: false, message: 'Character is deceased.' };
  if (state.prison) return { state, success: false, message: 'Unavailable while incarcerated.' };
  const apPrecheck = spendActionPoint(state, 'mentorship:train_master');
  if (!apPrecheck.allowed) {
    return { state, success: false, message: apPrecheck.message };
  }

  const mentorship = ensureMentorshipState(state);
  const master = mentorship.activeMaster;
  if (!master) {
    return { state, success: false, message: 'No active Master to train under.' };
  }

  const candidate = getEraAccurateMasterCandidates(state.eraId).find((c) => c.id === master.id);
  const breakthroughCap = candidate?.capBreakthrough ?? 6;
  const nextBond = clamp(master.bond + 22, 0, 100);
  const unlockedNow = !master.breakthroughUnlocked && nextBond >= 80;

  const nextCapBreakthroughs = { ...(mentorship.capBreakthroughs ?? {}) };
  if (unlockedNow) {
    nextCapBreakthroughs[master.specialty] =
      (nextCapBreakthroughs[master.specialty] ?? 0) + breakthroughCap;
  }

  const nextCompleted = unlockedNow
    ? Array.from(new Set([...mentorship.completedMasterIds, master.id]))
    : mentorship.completedMasterIds;

  const updatedMaster: ActiveMasterRecord = {
    ...master,
    bond: nextBond,
    trainedYears: master.trainedYears + 1,
    capBonusGranted: unlockedNow ? breakthroughCap : master.capBonusGranted,
    breakthroughUnlocked: master.breakthroughUnlocked || unlockedNow,
  };

  const stateWithBreakthrough: CharacterState = {
    ...state,
    mentorship: {
      ...mentorship,
      activeMaster: updatedMaster,
      completedMasterIds: nextCompleted,
      capBreakthroughs: nextCapBreakthroughs,
    },
  };

  const statMods = { [master.specialty]: unlockedNow ? 6 : 4, morale: 5 };
  const scaled = applyScaledStatMods(stateWithBreakthrough, statMods);
  const gained = scaled.applied[master.specialty];

  const entry: ChronicleEntry = {
    id: makeSandboxLogId('master_train', state.currentYear, state.age, state.chronicle.length + 1),
    year: state.currentYear,
    age: state.age,
    type: unlockedNow ? 'milestone' : 'life',
    title: unlockedNow
      ? `Lineage Breakthrough with ${master.name}`
      : `Intensive Sparring & Study with ${master.name}`,
    body: unlockedNow
      ? `At ${nextBond}/100 Bond, ${master.name} imparted the final secret technique — permanently raising your ${master.specialty} potential cap by +${breakthroughCap}${gained > 0 ? ` and +${gained} ${master.specialty}` : ''}!`
      : `Completed intensive instruction with ${master.name} (Bond ${nextBond}/100${gained > 0 ? `, +${gained} ${master.specialty}` : ''}).`,
  };

  return {
    success: true,
    message: unlockedNow
      ? `Breakthrough! +${breakthroughCap} ${master.specialty} Ceiling unlocked with ${master.name}!`
      : `Trained with ${master.name} (Bond ${nextBond}/100${gained > 0 ? ` · +${gained} ${master.specialty}` : ''}).`,
    state: {
      ...stateWithBreakthrough,
      actionsRemaining: apPrecheck.state.actionsRemaining,
      annualApLedger: apPrecheck.state.annualApLedger,
      stats: scaled.stats,
      forceLevel: scaled.forceLevel,
      statProgress: scaled.statProgress,
      promotionMerit: clamp((state.promotionMerit ?? 0) + scaleRewardByMultiplier(5, apPrecheck.multiplier), 0, 100),
      chronicle: [entry, ...state.chronicle].slice(0, 120),
    },
  };
}

export function dismissMaster(state: CharacterState): { state: CharacterState; success: boolean; message: string } {
  const mentorship = ensureMentorshipState(state);
  if (!mentorship.activeMaster) {
    return { state, success: false, message: 'No active Master to conclude studies with.' };
  }
  const masterName = mentorship.activeMaster.name;
  return {
    success: true,
    message: `Concluded mentorship under ${masterName}.`,
    state: {
      ...state,
      mentorship: {
        ...mentorship,
        activeMaster: null,
      },
    },
  };
}

export function recruitApprentice(
  state: CharacterState,
  specialty: TrainableStatKey,
  rng: RngFn = Math.random
): { state: CharacterState; success: boolean; message: string } {
  if (!state.alive) return { state, success: false, message: 'Character is deceased.' };
  if (state.prison) return { state, success: false, message: 'Unavailable while incarcerated.' };
  if (state.age < 22) {
    return { state, success: false, message: 'Must be Age 22+ to mentor an Apprentice.' };
  }
  if (specialty === 'forceLevel' && !state.forceSensitive) {
    return { state, success: false, message: 'Force-sensitive mastery required to train a Force Padawan.' };
  }
  const mentorship = ensureMentorshipState(state);
  if (mentorship.apprentice && mentorship.apprentice.status === 'training') {
    return { state, success: false, message: `Already mentoring ${mentorship.apprentice.name}.` };
  }
  const cost = 900;
  if (state.credits < cost) {
    return { state, success: false, message: `Need ${cost.toLocaleString()} credits to sponsor an Apprentice.` };
  }

  const name = APPRENTICE_NAMES[Math.floor(rng() * APPRENTICE_NAMES.length) % APPRENTICE_NAMES.length];
  const species = APPRENTICE_SPECIES[Math.floor(rng() * APPRENTICE_SPECIES.length) % APPRENTICE_SPECIES.length];

  const apprentice: ApprenticeRecord = {
    id: `app_${state.currentYear}_${Math.floor(rng() * 9999)}`,
    name,
    species,
    specialty,
    age: 13 + Math.floor(rng() * 5),
    skill: 24,
    loyalty: 62,
    alignmentTone: state.forceAlignment <= -25 ? 'shadow' : state.forceAlignment >= 25 ? 'light' : 'pragmatic',
    status: 'training',
    yearsTrained: 0,
  };

  const entry: ChronicleEntry = {
    id: makeSandboxLogId('app_rec', state.currentYear, state.age, state.chronicle.length + 1),
    year: state.currentYear,
    age: state.age,
    type: 'life',
    title: `Took On Apprentice: ${name}`,
    body: `Accepted ${name} (${species}, Age ${apprentice.age}) as your personal apprentice in ${specialty}. Guide their discipline carefully — neglected or harsh training risks a bitter turncoat.`,
  };

  return {
    success: true,
    message: `Recruited ${name} (${species}) as your Apprentice!`,
    state: {
      ...state,
      credits: state.credits - cost,
      mentorship: {
        ...mentorship,
        apprentice,
      },
      chronicle: [entry, ...state.chronicle].slice(0, 120),
    },
  };
}

export function mentorApprentice(
  state: CharacterState,
  approach: 'balanced' | 'rigorous'
): { state: CharacterState; success: boolean; message: string } {
  if (!state.alive) return { state, success: false, message: 'Character is deceased.' };
  if (state.prison) return { state, success: false, message: 'Unavailable while incarcerated.' };
  const apPrecheck = spendActionPoint(state, `mentorship:mentor_apprentice:${approach}`);
  if (!apPrecheck.allowed) {
    return { state, success: false, message: apPrecheck.message };
  }
  const mentorship = ensureMentorshipState(state);
  const app = mentorship.apprentice;
  if (!app || app.status !== 'training') {
    return { state, success: false, message: 'No apprentice currently in training.' };
  }

  const skillGain = approach === 'rigorous' ? 20 : 14;
  const loyaltyDelta = approach === 'rigorous' ? -5 : 10;
  const nextSkill = clamp(app.skill + skillGain, 0, 100);
  const nextLoyalty = clamp(app.loyalty + loyaltyDelta, 0, 100);
  const graduated = nextSkill >= 90 && nextLoyalty >= 45;
  const fellToRival = nextLoyalty <= 18;

  const nextStatus: ApprenticeRecord['status'] = fellToRival
    ? 'fallen_rival'
    : graduated
      ? 'graduated_ally'
      : 'training';

  const updatedApprentice: ApprenticeRecord = {
    ...app,
    skill: nextSkill,
    loyalty: nextLoyalty,
    status: nextStatus,
    yearsTrained: app.yearsTrained + 1,
  };

  let nextRelationships = [...state.relationships];
  let nextRivals: RivalRecord[] = [...(state.rivals ?? [])];
  let title = `Mentored ${app.name}`;
  let body = `Drilled ${app.name} (${approach} approach): Skill ${nextSkill}/100 · Loyalty ${nextLoyalty}/100.`;

  if (graduated) {
    title = `Apprentice Graduated: ${app.name}`;
    body = `${app.name} mastered your teachings and swore lifelong fealty as a full Knight/Operative ally!`;
    if (!nextRelationships.some((r) => r.name === app.name)) {
      nextRelationships.push({
        id: `rel_${app.id}`,
        name: app.name,
        role: 'Sworn Apprentice',
        species: app.species,
        affinity: Math.max(78, nextLoyalty),
        age: app.age,
        forceSensitive: app.specialty === 'forceLevel',
      });
    }
  } else if (fellToRival) {
    title = `Apprentice Fell & Turned Rival: ${app.name}`;
    body = `Pushed beyond breaking point, ${app.name} abandoned your banner and vowed vengeance across the sector!`;
    nextRivals.unshift({
      id: `rival_${app.id}`,
      name: app.name,
      title: 'Fallen Apprentice',
      species: app.species,
      factionId: state.factionId,
      kind: 'career_rival',
      threatLevel: clamp(46 + Math.round(nextSkill * 0.4), 35, 92),
      bountyAmount: 4500,
      status: 'active',
      spawnYear: state.currentYear,
      lastEncounterYear: state.currentYear,
      reason: 'Bitter schism following harsh apprenticeship.',
    });
  }

  const selfTrainMods = {
    [app.specialty]: approach === 'rigorous' ? 3 : 2,
    charisma: approach === 'balanced' ? 2 : 0,
    morale: fellToRival ? -12 : graduated ? 10 : 3,
  };
  const scaled = applyScaledStatMods(apPrecheck.state, selfTrainMods);

  const entry: ChronicleEntry = {
    id: makeSandboxLogId('app_train', state.currentYear, state.age, state.chronicle.length + 1),
    year: state.currentYear,
    age: state.age,
    type: fellToRival ? 'warning' : graduated ? 'milestone' : 'life',
    title,
    body,
  };

  return {
    success: true,
    message: graduated
      ? `${app.name} graduated as your Sworn Apprentice ally! (+10 Merit)`
      : fellToRival
        ? `${app.name} rebelled and became an active Rival!`
        : `${app.name}: Skill ${nextSkill}/100 · Loyalty ${nextLoyalty}/100`,
    state: {
      ...apPrecheck.state,
      promotionMerit: clamp((state.promotionMerit ?? 0) + scaleRewardByMultiplier(graduated ? 10 : 3, apPrecheck.multiplier), 0, 100),
      stats: scaled.stats,
      forceLevel: scaled.forceLevel,
      statProgress: scaled.statProgress,
      relationships: nextRelationships,
      rivals: nextRivals,
      mentorship: {
        ...mentorship,
        apprentice: updatedApprentice,
      },
      chronicle: [entry, ...state.chronicle].slice(0, 120),
    },
  };
}

export function stepAnnualMentorship(state: CharacterState): MentorshipState {
  const mentorship = ensureMentorshipState(state);
  let nextMaster = mentorship.activeMaster;
  if (nextMaster) {
    nextMaster = {
      ...nextMaster,
      trainedYears: nextMaster.trainedYears + 1,
      bond: clamp(nextMaster.bond + 4, 0, 100),
    };
  }
  let nextApprentice = mentorship.apprentice;
  if (nextApprentice && nextApprentice.status === 'training') {
    nextApprentice = {
      ...nextApprentice,
      age: nextApprentice.age + 1,
      skill: clamp(nextApprentice.skill + 4, 0, 100),
    };
  }
  return {
    ...mentorship,
    activeMaster: nextMaster,
    apprentice: nextApprentice,
  };
}

// ============================================================================
// 2. PLANETARY TRADE & CONTRABAND SMUGGLING
// ============================================================================

export const TRADE_COMMODITIES: readonly TradeCommodityDef[] = [
  {
    id: 'coaxium',
    name: 'Refined Coaxium Hyperfuel',
    basePrice: 280,
    unitMass: 1,
    contraband: false,
    description: 'High-energy starship hyperfuel prized on Core worlds and besieged shipyards.',
  },
  {
    id: 'bacta_vials',
    name: 'Thyferran Bacta Canisters',
    basePrice: 210,
    unitMass: 1,
    contraband: false,
    description: 'Essential trauma medicine commanding massive premiums in war zones.',
  },
  {
    id: 'tibanna_gas',
    name: 'Bespin Tibanna Gas',
    basePrice: 165,
    unitMass: 1,
    contraband: false,
    description: 'Blaster and repulsorlift plasma gas abundant near Cloud City and industrial rims.',
  },
  {
    id: 'beskar_ore',
    name: 'Raw Beskar Ingots',
    basePrice: 520,
    unitMass: 2,
    contraband: false,
    description: 'Rare Mandalorian alloy forged in armor foundries.',
  },
  {
    id: 'spice_ryll',
    name: 'Kessel Ryll Spice (Contraband)',
    basePrice: 360,
    unitMass: 1,
    contraband: true,
    description: 'Illegal syndicate spice carrying high smuggling profits—and customs inspection risks.',
  },
  {
    id: 'kyber_shards',
    name: 'Unregistered Kyber Shards (Contraband)',
    basePrice: 640,
    unitMass: 1,
    contraband: true,
    description: 'Restricted Force-attuned crystals sought by collectors and secret weapons labs.',
  },
];

export function ensureTradeManifest(state: CharacterState): TradeManifestState {
  return (
    state.tradeManifest ?? {
      cargo: {},
      avgCost: {},
      totalProfitEarned: 0,
      smugglingRunsCompleted: 0,
    }
  );
}

export function getMaxCargoCapacity(state: CharacterState, catalog: GameCatalog): number {
  let capacity = 6; // Personal shuttle courier locker baseline
  for (const sid of state.ownedStarshipIds ?? []) {
    const ship = catalog.starships.find((s) => s.id === sid);
    if (ship) {
      capacity += Math.max(4, ship.cargo_capacity);
    }
    const upgrades = state.shipUpgradesByShipId?.[sid] ?? [];
    if (upgrades.includes('smuggling_baffles')) {
      capacity += 12;
    }
  }
  const hangarLevel = state.stronghold?.wingLevels?.orbital_hangar ?? 0;
  capacity += hangarLevel * 10;
  return capacity;
}

export function getUsedCargoSpace(state: CharacterState): number {
  const manifest = ensureTradeManifest(state);
  let used = 0;
  for (const def of TRADE_COMMODITIES) {
    used += (manifest.cargo[def.id] ?? 0) * def.unitMass;
  }
  return used;
}

export function getPlanetCommodityQuotes(
  state: CharacterState,
  planetId: string,
  catalog: GameCatalog
): PlanetCommodityQuote[] {
  const planet = catalog.planets.find((p) => p.id === planetId);
  const siege = (state.activeSieges ?? []).find((s) => s.planetId === planetId);
  const regionLower = (planet?.region ?? '').toLowerCase();
  const isCore = regionLower.includes('core') || regionLower.includes('inner');
  const isOuter = regionLower.includes('outer') || regionLower.includes('hutt') || regionLower.includes('wild');

  return TRADE_COMMODITIES.map((def) => {
    const seed = hashSeed(`${planetId}:${def.id}:${state.currentYear}`);
    let multiplier = 0.84 + ((seed % 42) / 100); // 0.84 .. 1.25

    // Planetary regional lore specializations
    if (def.id === 'tibanna_gas' && (planetId === 'bespin' || planetId === 'kuat')) multiplier *= 0.68;
    if (def.id === 'coaxium' && (planetId === 'kessel' || planetId === 'corellia')) multiplier *= 0.72;
    if (def.id === 'beskar_ore' && planetId === 'mandalore') multiplier *= 0.66;
    if (def.id === 'spice_ryll' && (planetId === 'kessel' || planetId === 'nar_shaddaa')) multiplier *= 0.68;
    if (def.id === 'kyber_shards' && (planet?.force_nexus || planetId === 'ilum')) multiplier *= 0.72;

    if (isCore && (def.id === 'coaxium' || def.id === 'beskar_ore' || def.id === 'kyber_shards')) {
      multiplier *= 1.22;
    }
    if (isOuter && def.id === 'bacta_vials') {
      multiplier *= 1.18;
    }

    const warEcon = getWarAndDiplomacyEconomyModifiers(state);
    if (def.contraband) {
      multiplier *= warEcon.contrabandPriceMultiplier;
    } else {
      multiplier *= warEcon.legalCargoMultiplier;
    }

    let blockadeBoost = false;
    if (siege) {
      if (def.id === 'bacta_vials' || def.id === 'coaxium' || def.id === 'tibanna_gas') {
        multiplier *= siege.blockadeActive ? 1.55 : 1.32;
        blockadeBoost = true;
      } else if (def.contraband && siege.blockadeActive) {
        multiplier *= 1.45;
        blockadeBoost = true;
      }
    }

    const price = Math.max(40, Math.round(def.basePrice * multiplier));
    const deltaPct = Math.round(((price - def.basePrice) / def.basePrice) * 100);
    const trend: PlanetCommodityQuote['trend'] = blockadeBoost
      ? 'blockade_boom'
      : deltaPct >= 18
        ? 'shortage'
        : deltaPct <= -16
          ? 'surplus'
          : 'steady';

    return {
      commodityId: def.id,
      price,
      trend,
      deltaPct,
    };
  });
}

export function buyTradeCargo(
  state: CharacterState,
  commodityId: TradeCommodityId,
  qty: number,
  catalog: GameCatalog
): { state: CharacterState; success: boolean; message: string } {
  if (!state.alive) return { state, success: false, message: 'Character is deceased.' };
  if (state.prison) return { state, success: false, message: 'Unavailable while incarcerated.' };
  const tradeGate = checkTradeCargoAccess(state.age);
  if (!tradeGate.allowed) {
    return {
      state,
      success: false,
      message: tradeGate.reason ?? 'Interstellar commodity trading requires Age 18+.',
    };
  }
  if (qty <= 0) return { state, success: false, message: 'Quantity must be positive.' };

  const def = TRADE_COMMODITIES.find((c) => c.id === commodityId);
  if (!def) return { state, success: false, message: 'Commodity not found.' };

  const quotes = getPlanetCommodityQuotes(state, state.currentPlanetId, catalog);
  const quote = quotes.find((q) => q.commodityId === commodityId);
  const price = quote?.price ?? def.basePrice;
  const totalCost = price * qty;
  if (state.credits < totalCost) {
    return {
      state,
      success: false,
      message: `Need ${totalCost.toLocaleString()} credits to purchase ${qty}× ${def.name}.`,
    };
  }

  const maxCap = getMaxCargoCapacity(state, catalog);
  const used = getUsedCargoSpace(state);
  const neededMass = qty * def.unitMass;
  if (used + neededMass > maxCap) {
    return {
      state,
      success: false,
      message: `Cargo hold full (${used}/${maxCap} tons). Need ${neededMass} tons free.`,
    };
  }

  const manifest = ensureTradeManifest(state);
  const prevQty = manifest.cargo[commodityId] ?? 0;
  const prevAvg = manifest.avgCost[commodityId] ?? price;
  const nextQty = prevQty + qty;
  const nextAvg = Math.round((prevQty * prevAvg + totalCost) / nextQty);

  return {
    success: true,
    message: `Loaded ${qty}× ${def.name} for ${totalCost.toLocaleString()} cr (${price} cr/u).`,
    state: {
      ...state,
      credits: state.credits - totalCost,
      tradeManifest: {
        ...manifest,
        cargo: {
          ...manifest.cargo,
          [commodityId]: nextQty,
        },
        avgCost: {
          ...manifest.avgCost,
          [commodityId]: nextAvg,
        },
      },
    },
  };
}

export function sellTradeCargo(
  state: CharacterState,
  commodityId: TradeCommodityId,
  qty: number,
  catalog: GameCatalog,
  rng: RngFn = Math.random
): { state: CharacterState; success: boolean; message: string } {
  if (!state.alive) return { state, success: false, message: 'Character is deceased.' };
  if (state.prison) return { state, success: false, message: 'Unavailable while incarcerated.' };
  const tradeGate = checkTradeCargoAccess(state.age);
  if (!tradeGate.allowed) {
    return {
      state,
      success: false,
      message: tradeGate.reason ?? 'Interstellar commodity trading requires Age 18+.',
    };
  }
  if (qty <= 0) return { state, success: false, message: 'Quantity must be positive.' };

  const def = TRADE_COMMODITIES.find((c) => c.id === commodityId);
  if (!def) return { state, success: false, message: 'Commodity not found.' };

  const manifest = ensureTradeManifest(state);
  const owned = manifest.cargo[commodityId] ?? 0;
  if (owned <= 0) return { state, success: false, message: `No ${def.name} in cargo hold.` };
  const sellQty = Math.min(owned, qty);

  const quotes = getPlanetCommodityQuotes(state, state.currentPlanetId, catalog);
  const quote = quotes.find((q) => q.commodityId === commodityId);
  const price = quote?.price ?? def.basePrice;
  const gross = sellQty * price;
  const avg = manifest.avgCost[commodityId] ?? price;
  const profit = (price - avg) * sellQty;

  // Contraband Customs Inspection Risk when unloading illegal freight
  let heatGain = 0;
  let customsPenalty = 0;
  if (def.contraband) {
    const bafflesCount = (state.ownedStarshipIds ?? []).filter((sid) =>
      (state.shipUpgradesByShipId?.[sid] ?? []).includes('smuggling_baffles')
    ).length;
    const shadowLevel = state.stronghold?.wingLevels?.shadow_relay ?? 0;
    const scanChance = Math.max(0.05, 0.28 - bafflesCount * 0.1 - shadowLevel * 0.04);
    if (rng() < scanChance) {
      customsPenalty = Math.round(gross * 0.22);
      heatGain = 8;
    } else {
      heatGain = 3;
    }
  }

  const netGain = Math.max(0, gross - customsPenalty);
  const nextCredits = state.credits + netGain;
  const remaining = owned - sellQty;
  const nextCargo = { ...manifest.cargo };
  const nextAvgCost = { ...manifest.avgCost };
  if (remaining <= 0) {
    delete nextCargo[commodityId];
    delete nextAvgCost[commodityId];
  } else {
    nextCargo[commodityId] = remaining;
  }

  const entry: ChronicleEntry = {
    id: makeSandboxLogId('trade_sell', state.currentYear, state.age, state.chronicle.length + 1),
    year: state.currentYear,
    age: state.age,
    type: customsPenalty > 0 ? 'warning' : 'life',
    title: `Cargo Sold: ${sellQty}× ${def.name}`,
    body: `Sold ${sellQty}× ${def.name} on ${
      catalog.planets.find((p) => p.id === state.currentPlanetId)?.name ?? state.currentPlanetId
    } for ${netGain.toLocaleString()} cr (${profit >= 0 ? `+${profit.toLocaleString()}` : profit.toLocaleString()} net profit${
      customsPenalty > 0 ? `, -${customsPenalty.toLocaleString()} customs bribe` : ''
    }).`,
  };

  return {
    success: true,
    message:
      customsPenalty > 0
        ? `Customs bribed (-${customsPenalty.toLocaleString()} cr)! Cleared ${netGain.toLocaleString()} cr.`
        : `Sold ${sellQty}× ${def.name} for +${netGain.toLocaleString()} cr (${profit >= 0 ? `+${profit.toLocaleString()} profit` : `${profit.toLocaleString()} loss`})!`,
    state: {
      ...state,
      credits: nextCredits,
      peakCredits: Math.max(state.peakCredits, nextCredits),
      galactic_heat: clamp((state.galactic_heat ?? 0) + heatGain, 0, 100),
      tradeManifest: {
        ...manifest,
        cargo: nextCargo,
        avgCost: nextAvgCost,
        totalProfitEarned: manifest.totalProfitEarned + Math.max(0, profit - customsPenalty),
        smugglingRunsCompleted: manifest.smugglingRunsCompleted + (def.contraband ? 1 : 0),
      },
      chronicle: [entry, ...state.chronicle].slice(0, 120),
    },
  };
}

// ============================================================================
// 3. PERSONAL STRONGHOLD / HEADQUARTERS & MODULAR WINGS
// ============================================================================

export const STRONGHOLD_TEMPLATES: readonly StrongholdTemplateDef[] = [
  {
    id: 'coruscant_spire',
    name: 'Coruscant Senate District Spire',
    planetId: 'coruscant',
    cost: 28000,
    annualUpkeep: 1800,
    annualIncome: 4200,
    tagline: 'Core World Political Penthouse',
    description: 'High-altitude skylounge overlooking the Galactic Senate plaza with private landing pads.',
  },
  {
    id: 'mandalorian_enclave',
    name: 'Armored Beskar Bastion',
    planetId: 'mandalore',
    cost: 22000,
    annualUpkeep: 1300,
    annualIncome: 2900,
    tagline: 'Fortified Clan Covert',
    description: 'Subterranean beskar foundry & orbital defense bunker built for endurance and tactical ops.',
  },
  {
    id: 'outer_rim_bastion',
    name: 'Smuggler’s Asteroid Redoubt',
    planetId: 'nar_shaddaa',
    cost: 16500,
    annualUpkeep: 900,
    annualIncome: 3400,
    tagline: 'Off-Ledger Shadowport',
    description: 'Hollowed asteroid docking bay outside Republic/Imperial customs jurisdiction.',
  },
  {
    id: 'hidden_temple',
    name: 'Ancient Kyber Sanctuary',
    planetId: 'tython',
    cost: 20000,
    annualUpkeep: 1000,
    annualIncome: 2400,
    tagline: 'Force Vergence Praxeum',
    description: 'Secluded stone spire aligned with ancient Jedi/Je’daii ley lines.',
  },
];

export const STRONGHOLD_WINGS: readonly StrongholdWingDef[] = [
  {
    id: 'bacta_suite',
    name: 'Automated Bacta Medical Suite',
    maxLevel: 3,
    baseCost: 5500,
    annualIncomePerLevel: 0,
    annualUpkeepPerLevel: 300,
    effectSummary: '+3 Health & +2 Morale passive regeneration per year per level',
  },
  {
    id: 'holocron_archive',
    name: 'Holocron & Tactical Archive',
    maxLevel: 3,
    baseCost: 6500,
    annualIncomePerLevel: 400,
    annualUpkeepPerLevel: 250,
    effectSummary: '+2 Intellect & Force Ceiling per level · +2 all Intellect/Force checks per level',
  },
  {
    id: 'shadow_relay',
    name: 'Shadow Intelligence Relay',
    maxLevel: 3,
    baseCost: 7000,
    annualIncomePerLevel: 1600,
    annualUpkeepPerLevel: 300,
    effectSummary: '-4 Galactic Heat/yr · +1,600 cr/yr syndicate/intel tribute per level',
  },
  {
    id: 'orbital_hangar',
    name: 'Orbital Hangar & Combat Bay',
    maxLevel: 3,
    baseCost: 6800,
    annualIncomePerLevel: 900,
    annualUpkeepPerLevel: 280,
    effectSummary: '+10 Cargo Tons · +2 Combat Ceiling & +2 Combat check per level',
  },
];

export function establishStronghold(
  state: CharacterState,
  templateId: StrongholdId
): { state: CharacterState; success: boolean; message: string } {
  if (!state.alive) return { state, success: false, message: 'Character is deceased.' };
  if (state.prison) return { state, success: false, message: 'Unavailable while incarcerated.' };
  if (state.stronghold) {
    return { state, success: false, message: `Already commanding ${state.stronghold.name}.` };
  }
  const tpl = STRONGHOLD_TEMPLATES.find((t) => t.id === templateId);
  if (!tpl) return { state, success: false, message: 'Stronghold blueprint not found.' };
  if (state.age < 18) return { state, success: false, message: 'Requires Age 18+ to hold sovereign deeds.' };
  if (state.credits < tpl.cost) {
    return { state, success: false, message: `Need ${tpl.cost.toLocaleString()} credits to construct ${tpl.name}.` };
  }

  const stronghold: StrongholdState = {
    strongholdId: tpl.id,
    name: tpl.name,
    planetId: tpl.planetId,
    foundedYear: state.currentYear,
    wingLevels: {},
  };

  const entry: ChronicleEntry = {
    id: makeSandboxLogId('sh_found', state.currentYear, state.age, state.chronicle.length + 1),
    year: state.currentYear,
    age: state.age,
    type: 'milestone',
    title: `Stronghold Established: ${tpl.name}`,
    body: `Chartered ${tpl.name} on ${tpl.planetId.toUpperCase()} for ${tpl.cost.toLocaleString()} cr (+${tpl.annualIncome.toLocaleString()} cr/yr base revenue).`,
  };

  return {
    success: true,
    message: `Established ${tpl.name}! Build modular wings to expand passive bonuses.`,
    state: {
      ...state,
      credits: state.credits - tpl.cost,
      stronghold,
      chronicle: [entry, ...state.chronicle].slice(0, 120),
    },
  };
}

export function upgradeStrongholdWing(
  state: CharacterState,
  wingId: StrongholdWingId
): { state: CharacterState; success: boolean; message: string } {
  if (!state.alive) return { state, success: false, message: 'Character is deceased.' };
  if (state.prison) return { state, success: false, message: 'Unavailable while incarcerated.' };
  if (state.age < 18) {
    return {
      state,
      success: false,
      message: 'Requires Age 18+ to direct stronghold wing construction (held in family trust until adulthood).',
    };
  }
  if (!state.stronghold) return { state, success: false, message: 'Establish a Stronghold first.' };
  const wing = STRONGHOLD_WINGS.find((w) => w.id === wingId);
  if (!wing) return { state, success: false, message: 'Stronghold wing not found.' };

  const currentLevel = state.stronghold.wingLevels[wingId] ?? 0;
  if (currentLevel >= wing.maxLevel) {
    return { state, success: false, message: `${wing.name} is already at Max Level ${wing.maxLevel}.` };
  }
  const nextLevel = currentLevel + 1;
  const cost = wing.baseCost * nextLevel;
  if (state.credits < cost) {
    return { state, success: false, message: `Need ${cost.toLocaleString()} credits for ${wing.name} Lv ${nextLevel}.` };
  }

  const nextStronghold: StrongholdState = {
    ...state.stronghold,
    wingLevels: {
      ...state.stronghold.wingLevels,
      [wingId]: nextLevel,
    },
  };

  const entry: ChronicleEntry = {
    id: makeSandboxLogId('sh_wing', state.currentYear, state.age, state.chronicle.length + 1),
    year: state.currentYear,
    age: state.age,
    type: 'life',
    title: `Stronghold Upgraded: ${wing.name} (Lv ${nextLevel})`,
    body: `Constructed Level ${nextLevel} of ${wing.name} at ${state.stronghold.name} for ${cost.toLocaleString()} cr. ${wing.effectSummary}.`,
  };

  return {
    success: true,
    message: `Upgraded ${wing.name} to Level ${nextLevel}!`,
    state: {
      ...state,
      credits: state.credits - cost,
      stronghold: nextStronghold,
      chronicle: [entry, ...state.chronicle].slice(0, 120),
    },
  };
}

export function getStrongholdAnnualEconomy(state: CharacterState): {
  income: number;
  upkeep: number;
  healthRegen: number;
  moraleRegen: number;
  heatReduction: number;
} {
  if (!state.stronghold) {
    return { income: 0, upkeep: 0, healthRegen: 0, moraleRegen: 0, heatReduction: 0 };
  }
  const tpl = STRONGHOLD_TEMPLATES.find((t) => t.id === state.stronghold?.strongholdId);
  let income = tpl?.annualIncome ?? 0;
  let upkeep = tpl?.annualUpkeep ?? 0;
  for (const wing of STRONGHOLD_WINGS) {
    const lv = state.stronghold.wingLevels[wing.id] ?? 0;
    income += lv * wing.annualIncomePerLevel;
    upkeep += lv * wing.annualUpkeepPerLevel;
  }
  const bactaLv = state.stronghold.wingLevels.bacta_suite ?? 0;
  const shadowLv = state.stronghold.wingLevels.shadow_relay ?? 0;
  return {
    income,
    upkeep,
    healthRegen: bactaLv * 3,
    moraleRegen: bactaLv * 2,
    heatReduction: shadowLv * 4,
  };
}

export function getStrongholdCapBonuses(
  state: CharacterState
): Partial<Record<TrainableStatKey, number>> {
  if (!state.stronghold) return {};
  const archiveLv = state.stronghold.wingLevels.holocron_archive ?? 0;
  const hangarLv = state.stronghold.wingLevels.orbital_hangar ?? 0;
  return {
    intellect: archiveLv * 2,
    forceLevel: archiveLv * 2,
    combat: hangarLv * 2,
  };
}

// ============================================================================
// 4. CYBERNETICS & LOADOUT EQUIPMENT SLOTS (WITH FORCE TRADEOFFS)
// ============================================================================

export const LOADOUT_CATALOG: readonly LoadoutItemDef[] = [
  {
    id: 'gear_westar_pistols',
    name: 'Twin Westar-35 Blaster Pistols',
    slot: 'weapon_relic',
    price: 2800,
    minAge: 16,
    checkBonuses: { combat: 5, charisma: 2 },
    capModifiers: { combat: 2 },
    summary: '+5 Combat Check · +2 Charisma · +2 Combat Cap',
    description: 'Balanced Mandalorian alloy sidearms prized by duelists and bounty hunters.',
  },
  {
    id: 'gear_darksaber_vibroblade',
    name: 'Cortosis-Weave Vibrosword',
    slot: 'weapon_relic',
    price: 6200,
    minAge: 18,
    checkBonuses: { combat: 9, all: 2 },
    capModifiers: { combat: 4 },
    summary: '+9 Combat Check · +2 All Checks · +4 Combat Cap',
    description: 'High-frequency dueling blade capable of deflecting lightsaber strikes.',
  },
  {
    id: 'gear_beskar_cuirass',
    name: 'Pure Beskar Cuirass & Vambraces',
    slot: 'armor_chassis',
    price: 7500,
    minAge: 16,
    checkBonuses: { combat: 6, all: 3 },
    capModifiers: { combat: 3 },
    summary: '+6 Combat Check · +3 All Checks · +3 Combat Cap',
    description: 'Forged Mandalorian armor plates virtually impervious to blaster bolts.',
  },
  {
    id: 'gear_senatorial_robes',
    name: 'Chandrila Silk Diplomatic Regalia',
    slot: 'armor_chassis',
    price: 4200,
    minAge: 18,
    checkBonuses: { charisma: 8, intellect: 3 },
    capModifiers: { charisma: 4 },
    summary: '+8 Charisma Check · +3 Intellect Check · +4 Charisma Cap',
    description: 'Micro-shielded ceremonial vestments carrying core-world authority.',
  },
  {
    id: 'cyber_combat_reflex',
    name: 'Neural Reflex Booster Implant',
    slot: 'cyber_implant',
    price: 5400,
    minAge: 18,
    isCybernetic: true,
    checkBonuses: { combat: 8, intellect: 3 },
    capModifiers: { combat: 6, forceLevel: -5 },
    summary: '+6 Combat Cap · +8 Combat Check · Tradeoff: -5 Force Cap',
    description: 'Subdermal adrenaline & targeting co-processor; dulls organic Living Force sensitivity.',
  },
  {
    id: 'cyber_aj6_cognitive',
    name: 'AJ-6 Cyborg Construct Headband',
    slot: 'cyber_implant',
    price: 6000,
    minAge: 18,
    isCybernetic: true,
    checkBonuses: { intellect: 10 },
    capModifiers: { intellect: 7, charisma: -3, forceLevel: -6 },
    summary: '+7 Intellect Cap · +10 Intellect Check · Tradeoff: -6 Force Cap, -3 Charisma Cap',
    description: 'Cloud City neural-grid interface directly linked to Sector holo-databases.',
  },
  {
    id: 'cyber_synth_chassis',
    name: 'Full Durasteel Cyber-Chassis',
    slot: 'cyber_implant',
    price: 11500,
    minAge: 20,
    isCybernetic: true,
    checkBonuses: { combat: 12, all: 4 },
    capModifiers: { combat: 8, intellect: 3, forceLevel: -10 },
    summary: '+8 Combat Cap · +3 Intellect Cap · +12 Combat Check · Tradeoff: -10 Force Cap',
    description: 'Heavy prosthetic frame ("More machine now than man") trading spiritual Force ceiling for raw combat dominance.',
  },
  {
    id: 'kyber_ilum_blue',
    name: 'Ilum Guardian Kyber Crystal',
    slot: 'kyber_crystal',
    price: 4800,
    minAge: 12,
    requiresForceSensitive: true,
    checkBonuses: { forceLevel: 7, combat: 4 },
    capModifiers: { forceLevel: 5, combat: 2 },
    summary: '+5 Force Cap · +7 Force Check · +4 Combat Check',
    description: 'Resonant ice-cavern crystal harmonizing saber strikes with serene clarity.',
  },
  {
    id: 'kyber_corusca_crimson',
    name: 'Bled Synthetic Sith Kyber',
    slot: 'kyber_crystal',
    price: 6800,
    minAge: 16,
    requiresForceSensitive: true,
    checkBonuses: { forceLevel: 9, combat: 6 },
    capModifiers: { forceLevel: 6, combat: 3, charisma: -2 },
    summary: '+6 Force Cap · +3 Combat Cap · +9 Force Check · Tradeoff: -2 Charisma Cap',
    description: 'Overcharged crimson focus crystal amplifying aggressive Force projection.',
  },
  {
    id: 'kyber_solari_relic',
    name: 'Ancient Solari Heart-Crystal',
    slot: 'kyber_crystal',
    price: 9600,
    minAge: 18,
    requiresForceSensitive: true,
    checkBonuses: { forceLevel: 10, all: 4 },
    capModifiers: { forceLevel: 7, intellect: 3 },
    summary: '+7 Force Cap · +3 Intellect Cap · +10 Force Check · +4 All Checks',
    description: 'Pre-Republic master crystal steeped in ancient Je’daii equilibrium.',
  },
];

export function ensureLoadoutState(state: CharacterState): CharacterLoadoutState {
  return (
    state.loadout ?? {
      ownedItemIds: [],
      equippedBySlot: {},
    }
  );
}

export function buyLoadoutItem(
  state: CharacterState,
  itemId: string
): { state: CharacterState; success: boolean; message: string } {
  if (!state.alive) return { state, success: false, message: 'Character is deceased.' };
  if (state.prison) return { state, success: false, message: 'Unavailable while incarcerated.' };
  const item = LOADOUT_CATALOG.find((i) => i.id === itemId);
  if (!item) return { state, success: false, message: 'Equipment item not found.' };

  const loadout = ensureLoadoutState(state);
  if (loadout.ownedItemIds.includes(item.id)) {
    return { state, success: false, message: `Already own ${item.name}.` };
  }
  if (state.age < item.minAge) {
    return { state, success: false, message: `Requires Age ${item.minAge}+ to equip ${item.name}.` };
  }
  if (item.requiresForceSensitive && !state.forceSensitive) {
    return { state, success: false, message: `${item.name} requires Force Sensitivity.` };
  }
  if (state.credits < item.price) {
    return { state, success: false, message: `Need ${item.price.toLocaleString()} credits for ${item.name}.` };
  }

  return {
    success: true,
    message: `Acquired and equipped ${item.name}!`,
    state: enforceAttributeHardCaps({
      ...state,
      credits: state.credits - item.price,
      loadout: {
        ownedItemIds: [...loadout.ownedItemIds, item.id],
        equippedBySlot: {
          ...loadout.equippedBySlot,
          [item.slot]: item.id,
        },
      },
    }),
  };
}

export function equipLoadoutItem(
  state: CharacterState,
  slot: LoadoutSlotType,
  itemId: string | null
): { state: CharacterState; success: boolean; message: string } {
  if (!state.alive) return { state, success: false, message: 'Character is deceased.' };
  if (state.prison) return { state, success: false, message: 'Unavailable while incarcerated.' };
  const loadout = ensureLoadoutState(state);
  if (itemId !== null) {
    const item = LOADOUT_CATALOG.find((i) => i.id === itemId);
    if (!item || item.slot !== slot) {
      return { state, success: false, message: 'Invalid loadout item for slot.' };
    }
    if (!loadout.ownedItemIds.includes(itemId)) {
      return { state, success: false, message: 'You do not own this item yet.' };
    }
    if (state.age < item.minAge) {
      return { state, success: false, message: `Requires Age ${item.minAge}+ to equip ${item.name}.` };
    }
    if (item.requiresForceSensitive && !state.forceSensitive) {
      return { state, success: false, message: 'Requires Force Sensitivity.' };
    }
  }

  return {
    success: true,
    message: itemId
      ? `Equipped ${LOADOUT_CATALOG.find((i) => i.id === itemId)?.name ?? 'item'}.`
      : `Unequipped ${slot.replace('_', ' ')} slot.`,
    state: enforceAttributeHardCaps({
      ...state,
      loadout: {
        ...loadout,
        equippedBySlot: {
          ...loadout.equippedBySlot,
          [slot]: itemId,
        },
      },
    }),
  };
}

export function getLoadoutCapModifiers(
  state: CharacterState
): Partial<Record<TrainableStatKey, number>> {
  const loadout = ensureLoadoutState(state);
  const totals: Partial<Record<TrainableStatKey, number>> = {};
  for (const itemId of Object.values(loadout.equippedBySlot)) {
    if (!itemId) continue;
    const item = LOADOUT_CATALOG.find((i) => i.id === itemId);
    if (!item) continue;
    for (const key of ['intellect', 'combat', 'charisma', 'forceLevel'] as const) {
      const mod = item.capModifiers[key] ?? 0;
      if (mod !== 0) {
        totals[key] = (totals[key] ?? 0) + mod;
      }
    }
  }
  return totals;
}

export function getLoadoutCheckBonuses(state: CharacterState): {
  all: number;
  combat: number;
  intellect: number;
  charisma: number;
  forceLevel: number;
} {
  const loadout = ensureLoadoutState(state);
  const res = { all: 0, combat: 0, intellect: 0, charisma: 0, forceLevel: 0 };
  for (const itemId of Object.values(loadout.equippedBySlot)) {
    if (!itemId) continue;
    const item = LOADOUT_CATALOG.find((i) => i.id === itemId);
    if (!item) continue;
    res.all += item.checkBonuses.all ?? 0;
    res.combat += item.checkBonuses.combat ?? 0;
    res.intellect += item.checkBonuses.intellect ?? 0;
    res.charisma += item.checkBonuses.charisma ?? 0;
    res.forceLevel += item.checkBonuses.forceLevel ?? 0;
  }

  // Stronghold Modular Wings (Age 18+ sovereign deed)
  const bactaLv = state.stronghold?.wingLevels?.bacta_suite ?? 0;
  const archiveLv = state.stronghold?.wingLevels?.holocron_archive ?? 0;
  const shadowLv = state.stronghold?.wingLevels?.shadow_relay ?? 0;
  const hangarLv = state.stronghold?.wingLevels?.orbital_hangar ?? 0;
  res.all += bactaLv;
  res.intellect += archiveLv * 2 + shadowLv;
  res.forceLevel += archiveLv * 2;
  res.charisma += shadowLv * 2;
  res.combat += hangarLv * 2;

  // Starship Hardware Refits (Age 16+ pilot license)
  if (state.age >= AGE_GATES.STARSHIP_COMMAND) {
    for (const sid of state.ownedStarshipIds ?? []) {
      const upgrades = state.shipUpgradesByShipId?.[sid] ?? [];
      if (upgrades.includes('quad_turrets')) {
        res.combat += 3;
      }
      if (upgrades.includes('deflector_plating')) {
        res.combat += 2;
      }
      if (upgrades.includes('hyperdrive_coils')) {
        res.intellect += 2;
      }
      if (upgrades.includes('smuggling_baffles')) {
        res.charisma += 2;
      }
    }
  }

  // Excavated Ancient Relics in Private Vault (Age 16+ curation license)
  if (state.age >= AGE_GATES.ARCHAEOLOGY_EXPEDITION) {
    for (const relic of state.archaeology?.ownedRelics ?? []) {
      if (relic.statKey === 'forceLevel') {
        if (state.forceSensitive) {
          res.forceLevel += relic.statBonus;
        }
      } else {
        res[relic.statKey] += relic.statBonus;
      }
    }
  }

  // Custom Droids with Unwiped Heuristic Cores (Age 14+ workshop)
  if (state.age >= AGE_GATES.CUSTOM_DROID_WORKSHOP) {
    for (const droid of state.customDroids ?? []) {
      const mk = droid.markLevel ?? 1;
      if (droid.modelId === 'astromech_r_series') res.intellect += mk * 2;
      else if (droid.modelId === 'protocol_3po') res.charisma += mk * 2;
      else if (droid.modelId === 'assassin_hk_ig') res.combat += mk * 2;
      else if (droid.modelId === 'explorer_bd_unit') {
        res.intellect += mk;
        res.all += mk;
      } else if (droid.modelId === 'med_21b_surgical') {
        res.all += mk;
      }
    }
  }

  // Tamed Exotic Star Wars Creatures (Age 18+ beastmaster handler)
  if (state.age >= AGE_GATES.EXOTIC_CREATURE_TAMING) {
    for (const creature of state.tamedCreatures ?? []) {
      res.combat += Math.floor((creature.combatBonus ?? 0) / 3);
      res.charisma += Math.floor((creature.charismaBonus ?? 0) / 2);
    }
  }

  return res;
}

// ============================================================================
// 5. STARSHIP HARDWARE REFITS
// ============================================================================

export const STARSHIP_UPGRADES: readonly StarshipUpgradeDef[] = [
  {
    id: 'hyperdrive_coils',
    name: 'Class-0.75 Coaxium Hyperdrive Coils',
    price: 4200,
    summary: 'Boosts hyperdrive (-0.7 rating) or retrofits Class 1.5 hyperdrive onto sublight hulls — unlocks Unknown Regions jumps',
    description: 'Replaces motivator coils or retrofits a compact Class 1.5 hyperdrive ring onto sublight hulls to chart deep-space chaos.',
  },
  {
    id: 'deflector_plating',
    name: 'Reinforced Durasteel & Deflector Array',
    price: 3800,
    summary: '+12 Ship Combat · +2 Combat Checks · Reduces orbital hazard & ambush risk',
    description: 'Military-grade shield emitters and hull reinforcement plates.',
  },
  {
    id: 'smuggling_baffles',
    name: 'Lead-Lined Smuggling Cargo Baffles',
    price: 3400,
    summary: '+12 Trade Cargo Tons · +2 Charisma Checks · -10% Customs Inspection Risk',
    description: 'Sensor-baffled deck compartments concealed beneath standard deck plating.',
  },
  {
    id: 'quad_turrets',
    name: 'Dorsal & Ventral Quad-Laser Turrets',
    price: 4500,
    summary: '+10 Ship Combat · +3 Combat Checks',
    description: 'Synchronized twin turret batteries wired directly to the cockpit fire-control.',
  },
];

export function installStarshipUpgrade(
  state: CharacterState,
  shipId: string,
  upgradeId: StarshipUpgradeId,
  catalog: GameCatalog
): { state: CharacterState; success: boolean; message: string } {
  if (!state.alive) return { state, success: false, message: 'Character is deceased.' };
  if (state.prison) return { state, success: false, message: 'Unavailable while incarcerated.' };
  if (state.age < AGE_GATES.STARSHIP_COMMAND) {
    return {
      state,
      success: false,
      message: `Starship engineering refits require a pilot license (Age ${AGE_GATES.STARSHIP_COMMAND}+).`,
    };
  }
  if (!(state.ownedStarshipIds ?? []).includes(shipId)) {
    return { state, success: false, message: 'You do not own this starship.' };
  }
  const ship = catalog.starships.find((s) => s.id === shipId);
  const upg = STARSHIP_UPGRADES.find((u) => u.id === upgradeId);
  if (!ship || !upg) return { state, success: false, message: 'Starship or upgrade not found.' };

  const currentMap = state.shipUpgradesByShipId ?? {};
  const existing = currentMap[shipId] ?? [];
  if (existing.includes(upgradeId)) {
    return { state, success: false, message: `${ship.name} already has ${upg.name} installed.` };
  }
  if (state.credits < upg.price) {
    return { state, success: false, message: `Need ${upg.price.toLocaleString()} credits for ${upg.name}.` };
  }

  const sublightRetrofitNote =
    upgradeId === 'hyperdrive_coils' && ship.hyperdrive_rating === null
      ? ' (Retrofitted functional Class 1.5 Hyperdrive onto sublight hull!)'
      : '';

  return {
    success: true,
    message: `Installed ${upg.name} on ${ship.name}!${sublightRetrofitNote}`,
    state: {
      ...state,
      credits: state.credits - upg.price,
      shipUpgradesByShipId: {
        ...currentMap,
        [shipId]: [...existing, upgradeId],
      },
    },
  };
}

export function getEffectiveShipStats(
  state: CharacterState,
  ship: StarshipData
): {
  hyperdriveRating: number | null;
  cargoCapacity: number;
  combatRating: number;
  installedUpgrades: StarshipUpgradeId[];
  modularFirepowerBonus: number;
  modularShieldBonus: number;
} {
  const installed = state.shipUpgradesByShipId?.[ship.id] ?? [];
  let hyperdrive = ship.hyperdrive_rating;
  if (installed.includes('hyperdrive_coils')) {
    if (hyperdrive === null) {
      // Retrofit a functional Class 1.5 hyperdrive onto sublight hulls
      hyperdrive = 1.5;
    } else {
      hyperdrive = Math.max(0.5, Math.round((hyperdrive - 0.7) * 100) / 100);
    }
  }
  const cargoCapacity = ship.cargo_capacity + (installed.includes('smuggling_baffles') ? 12 : 0);

  const shipModular = state.frontier?.modularLoadoutsByShipId?.[ship.id];
  const weaponModules = (frontierContentJson.shipWeaponModules ?? []) as Array<{
    id: string;
    firepowerBonus: number;
  }>;
  const shieldModules = (frontierContentJson.shipShieldModules ?? []) as Array<{
    id: string;
    shieldCapacityBonus: number;
  }>;
  const modularFirepowerBonus = (shipModular?.weaponSlots ?? []).reduce((sum, modId) => {
    if (!modId) return sum;
    return sum + (weaponModules.find((w) => w.id === modId)?.firepowerBonus ?? 0);
  }, 0);
  const modularShieldBonus = (shipModular?.shieldSlots ?? []).reduce((sum, modId) => {
    if (!modId) return sum;
    return sum + (shieldModules.find((s) => s.id === modId)?.shieldCapacityBonus ?? 0);
  }, 0);

  const combatRating =
    ship.combat_rating +
    (installed.includes('deflector_plating') ? 12 : 0) +
    (installed.includes('quad_turrets') ? 10 : 0) +
    modularFirepowerBonus +
    Math.round(modularShieldBonus * 0.25);

  return {
    hyperdriveRating: hyperdrive,
    cargoCapacity,
    combatRating,
    installedUpgrades: installed,
    modularFirepowerBonus,
    modularShieldBonus,
  };
}

// ============================================================================
// 6. DYNAMIC SECTOR SIEGES & SHIFTING MAP CONTROL
// ============================================================================

function getEffectivePlanetOwner(
  state: CharacterState,
  planet: PlanetData
): string {
  const override = state.galacticState?.planetControlOverrides?.[planet.id];
  if (override) return override;
  return planet.controlling_faction_by_era[state.eraId] ?? state.factionId;
}

export function pickSiegeCandidatePlanet(
  state: CharacterState,
  catalog: GameCatalog,
  rng: RngFn = Math.random
): SectorSiegeRecord | null {
  const era = catalog.eras.find((e) => e.id === state.eraId);
  if (!era || era.activeFactions.length < 2) return null;

  const existingPlanets = new Set((state.activeSieges ?? []).map((s) => s.planetId));
  const candidates = catalog.planets.filter((p) => !existingPlanets.has(p.id));
  if (candidates.length === 0) return null;

  const planet = candidates[Math.floor(rng() * candidates.length) % candidates.length];
  const defenderFactionId = getEffectivePlanetOwner(state, planet);
  const defenderObj = catalog.factions.find((f) => f.id === defenderFactionId);
  const eraFactions = era.activeFactions.filter((fid) => fid !== defenderFactionId);
  const rivalCandidates = (defenderObj?.rivals ?? []).filter((r) => eraFactions.includes(r));
  const attackerPool = rivalCandidates.length > 0 ? rivalCandidates : eraFactions;
  if (attackerPool.length === 0) return null;

  const attackerFactionId = attackerPool[Math.floor(rng() * attackerPool.length) % attackerPool.length];
  return {
    id: `siege_${planet.id}_${state.currentYear}`,
    planetId: planet.id,
    planetName: planet.name,
    attackerFactionId,
    defenderFactionId,
    warfrontProgress: 42 + Math.floor(rng() * 18),
    intensity: 2 + Math.floor(rng() * 3),
    blockadeActive: rng() < 0.7,
    startedYear: state.currentYear,
    yearsActive: 0,
  };
}

export function stepAnnualSectorSieges(
  state: CharacterState,
  catalog: GameCatalog,
  nextYear: number,
  nextAge: number,
  rng: RngFn = Math.random
): {
  activeSieges: SectorSiegeRecord[];
  planetControlOverrides: Record<string, string>;
  logEntries: ChronicleEntry[];
} {
  const overrides = { ...(state.galacticState?.planetControlOverrides ?? {}) };
  const logEntries: ChronicleEntry[] = [];
  const nextSieges: SectorSiegeRecord[] = [];

  for (const siege of state.activeSieges ?? []) {
    const swing = Math.round((rng() - 0.44) * (14 + siege.intensity * 4));
    const nextProgress = clamp(siege.warfrontProgress + swing, 0, 100);
    const atkName = catalog.factions.find((f) => f.id === siege.attackerFactionId)?.shortName ?? siege.attackerFactionId;
    const defName = catalog.factions.find((f) => f.id === siege.defenderFactionId)?.shortName ?? siege.defenderFactionId;

    if (nextProgress >= 100 && state.sandboxRules?.history === 'fixed') {
      logEntries.push({
        id: makeSandboxLogId('siege_truce', nextYear, nextAge, logEntries.length + 1),
        year: nextYear, age: nextAge, type: 'faction', title: 'Armistice on ' + siege.planetName,
        body: atkName + ' won passage through orbit. Historical borders held after the ceasefire.',
      });
    } else if (nextProgress >= 100) {
      overrides[siege.planetId] = siege.attackerFactionId;
      logEntries.push({
        id: makeSandboxLogId('siege_fall', nextYear, nextAge, logEntries.length + 1),
        year: nextYear,
        age: nextAge,
        type: 'faction',
        title: `World Fallen: ${siege.planetName} Captured by ${atkName}`,
        body: `After ${siege.yearsActive + 1} years of orbital siege, ${atkName} forces broke ${defName} defenses on ${siege.planetName} and seized planetary control!`,
      });
    } else if (nextProgress <= 0) {
      logEntries.push({
        id: makeSandboxLogId('siege_held', nextYear, nextAge, logEntries.length + 1),
        year: nextYear,
        age: nextAge,
        type: 'faction',
        title: `Siege Broken: ${defName} Holds ${siege.planetName}`,
        body: `${defName} fleets shattered the ${atkName} blockade around ${siege.planetName}, restoring safe hyperlane transit.`,
      });
    } else {
      nextSieges.push({
        ...siege,
        warfrontProgress: nextProgress,
        yearsActive: siege.yearsActive + 1,
      });
    }
  }

  // Keep 1-2 active sector sieges rolling in adult eras for dynamic map movement
  if (nextSieges.length < 2 && (nextSieges.length === 0 || rng() < 0.45)) {
    const spawned = pickSiegeCandidatePlanet(
      { ...state, currentYear: nextYear, activeSieges: nextSieges },
      catalog,
      rng
    );
    if (spawned) {
      nextSieges.push(spawned);
      const atkName = catalog.factions.find((f) => f.id === spawned.attackerFactionId)?.shortName ?? spawned.attackerFactionId;
      logEntries.push({
        id: makeSandboxLogId('siege_new', nextYear, nextAge, logEntries.length + 1),
        year: nextYear,
        age: nextAge,
        type: 'warning',
        title: `Sector Flashpoint: Siege of ${spawned.planetName}`,
        body: `${atkName} dreadnoughts have established an orbital siege around ${spawned.planetName}${
          spawned.blockadeActive ? ' with a full trade blockade (+commodity prices)' : ''
        }.`,
      });
    }
  }

  return { activeSieges: nextSieges, planetControlOverrides: overrides, logEntries };
}

export const MIN_SIEGE_INTERVENTION_AGE = 16;

export function participateInSectorSiege(
  state: CharacterState,
  siegeId: string,
  action: 'rally_defense' | 'spearhead_assault' | 'run_blockade',
  _catalog: GameCatalog,
  rng: RngFn = Math.random
): { state: CharacterState; success: boolean; message: string } {
  if (!state.alive) return { state, success: false, message: 'Character is deceased.' };
  if (state.prison) return { state, success: false, message: 'Unavailable while incarcerated.' };
  if (state.age < MIN_SIEGE_INTERVENTION_AGE) {
    return {
      state,
      success: false,
      message: `Characters must be at least Age ${MIN_SIEGE_INTERVENTION_AGE} to intervene in sector conflicts.`,
    };
  }
  const apPrecheck = spendActionPoint(state, `siege:${action}:${siegeId}`);
  if (!apPrecheck.allowed) {
    return { state, success: false, message: apPrecheck.message };
  }

  const sieges = state.activeSieges ?? [];
  const target = sieges.find((s) => s.id === siegeId);
  if (!target) return { state, success: false, message: 'Active sector siege not found.' };

  const overrides = { ...(state.galacticState?.planetControlOverrides ?? {}) };
  const nextRep = { ...state.factionRep };

  const checkBonuses = getLoadoutCheckBonuses(state);
  const hasDeflectorPlating = (state.ownedStarshipIds ?? []).some((sid) =>
    (state.shipUpgradesByShipId?.[sid] ?? []).includes('deflector_plating')
  );
  const hasCoaxiumCoils = (state.ownedStarshipIds ?? []).some((sid) =>
    (state.shipUpgradesByShipId?.[sid] ?? []).includes('hyperdrive_coils')
  );

  if (action === 'run_blockade') {
    const hasShip = (state.ownedStarshipIds?.length ?? 0) > 0;
    const effCombat = state.stats.combat + checkBonuses.all + checkBonuses.combat;
    const effIntellect = state.stats.intellect + checkBonuses.all + checkBonuses.intellect;
    const bonus =
      (hasShip ? 15 : 0) +
      (hasDeflectorPlating ? 8 : 0) +
      (hasCoaxiumCoils ? 8 : 0) +
      (effCombat + effIntellect) * 0.3;
    const passed = rng() * 100 < clamp(48 + bonus, 35, 95);
    if (!passed) {
      const hullDamage = hasDeflectorPlating ? 4 : 8;
      return {
        success: true,
        message: `Interceptor fire clipped your hull breaking the ${target.planetName} blockade! (-${hullDamage} Health, +5 Heat)`,
        state: {
          ...apPrecheck.state,
          galactic_heat: clamp((state.galactic_heat ?? 0) + 5, 0, 100),
          stats: {
            ...state.stats,
            health: clamp(state.stats.health - hullDamage, 5, 100),
          },
        },
      };
    }

    const payout = 3200 + target.intensity * 600;
    const scaled = applyScaledStatMods(apPrecheck.state, { intellect: 2, combat: 2, morale: 6 });
    const entry: ChronicleEntry = {
      id: makeSandboxLogId('siege_block', state.currentYear, state.age, state.chronicle.length + 1),
      year: state.currentYear,
      age: state.age,
      type: 'career',
      title: `Blockade Run: ${target.planetName}`,
      body: `Slipped emergency medical & coaxium freight past orbital pickets on ${target.planetName} (+${payout.toLocaleString()} cr).`,
    };
    return {
      success: true,
      message: `Ran the ${target.planetName} blockade! +${payout.toLocaleString()} cr`,
      state: {
        ...apPrecheck.state,
        credits: state.credits + scaleRewardByMultiplier(payout, apPrecheck.multiplier),
        peakCredits: Math.max(state.peakCredits, state.credits + scaleRewardByMultiplier(payout, apPrecheck.multiplier)),
        stats: scaled.stats,
        statProgress: scaled.statProgress,
        chronicle: [entry, ...state.chronicle].slice(0, 120),
      },
    };
  }

  // Combat / strategic campaign to push warfront toward 0 (defend) or 100 (attack)
  const delta = action === 'spearhead_assault' ? 28 : -28;
  const nextProgress = clamp(target.warfrontProgress + delta, 0, 100);
  const resolvedAttack = nextProgress >= 100;
  const resolvedDefense = nextProgress <= 0;

  let nextSieges = sieges;
  let title = '';
  let body = '';
  const payout = resolvedAttack || resolvedDefense ? 4800 : 1800;

  if (resolvedAttack) {
    if (state.sandboxRules?.history !== 'fixed') overrides[target.planetId] = target.attackerFactionId;
    nextSieges = sieges.filter((s) => s.id !== target.id);
    nextRep[target.attackerFactionId] = clamp((nextRep[target.attackerFactionId] ?? 0) + 14, -100, 100);
    title = `Victory on ${target.planetName}! World Liberated / Annexed`;
    body = `Your decisive spearhead shattered orbital defenses on ${target.planetName}, flipping control on the Galactic Map (+${payout.toLocaleString()} cr, +14 Rep, +12 Merit)!`;
    if (state.sandboxRules?.history === 'fixed') {
      title = 'Armistice on ' + target.planetName;
      body = 'The offensive secured a ceasefire without annexation. +' + payout.toLocaleString() + ' cr, +14 Rep, +12 Merit.';
    }
  } else if (resolvedDefense) {
    nextSieges = sieges.filter((s) => s.id !== target.id);
    nextRep[target.defenderFactionId] = clamp((nextRep[target.defenderFactionId] ?? 0) + 14, -100, 100);
    title = `Siege Lifted at ${target.planetName}!`;
    body = `Rallied planetary garrisons to drive the invaders out of ${target.planetName} orbit (+${payout.toLocaleString()} cr, +14 Rep, +12 Merit)!`;
  } else {
    nextSieges = sieges.map((s) => (s.id === target.id ? { ...s, warfrontProgress: nextProgress } : s));
    const sideFac = action === 'spearhead_assault' ? target.attackerFactionId : target.defenderFactionId;
    nextRep[sideFac] = clamp((nextRep[sideFac] ?? 0) + 6, -100, 100);
    title = `Warfront Shift: ${target.planetName} (${nextProgress}%)`;
    body = `Pressed the ${action === 'spearhead_assault' ? 'assault' : 'defense'} on ${target.planetName}, shifting warfront balance to ${nextProgress}% (+${payout.toLocaleString()} cr, +6 Merit).`;
  }

  const scaled = applyScaledStatMods(apPrecheck.state, { combat: 4, morale: 7 });
  const entry: ChronicleEntry = {
    id: makeSandboxLogId('siege_act', state.currentYear, state.age, state.chronicle.length + 1),
    year: state.currentYear,
    age: state.age,
    type: 'faction',
    title,
    body,
  };

  return {
    success: true,
    message: title,
    state: {
      ...apPrecheck.state,
      credits: state.credits + scaleRewardByMultiplier(payout, apPrecheck.multiplier),
      peakCredits: Math.max(state.peakCredits, state.credits + scaleRewardByMultiplier(payout, apPrecheck.multiplier)),
      promotionMerit: clamp((state.promotionMerit ?? 0) + scaleRewardByMultiplier(resolvedAttack || resolvedDefense ? 12 : 6, apPrecheck.multiplier), 0, 100),
      factionRep: nextRep,
      stats: scaled.stats,
      statProgress: scaled.statProgress,
      activeSieges: nextSieges,
      galacticState: state.galacticState
        ? {
            ...state.galacticState,
            planetControlOverrides: overrides,
          }
        : {
            timelineMode: 'canonical',
            divergenceCount: 0,
            galacticStability: 72,
            activeAlternateEra: null,
            planetControlOverrides: overrides,
            factionPowerBalance: {},
            activeGalacticDecrees: [],
            proceduralLoreLog: [],
          },
      chronicle: [entry, ...state.chronicle].slice(0, 120),
    },
  };
}
