import { prependChronicle } from '../chronicle/entries';
import { clampInteger as clamp } from '../limits';
import { scaleRewardByMultiplier, spendActionPoint } from '../actionPoints';
import { applyScaledStatMods } from '../statGrowth';
import type {
  ActiveMasterRecord,
  ApprenticeRecord,
  CharacterState,
  ChronicleEntry,
  MasterCandidateDef,
  MentorshipState,
  RivalRecord,
  TrainableStatKey,
} from '../types';
import { makeSandboxLogId } from './shared';
import type { RngFn } from './shared';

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
      chronicle: prependChronicle(entry, state.chronicle),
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
      chronicle: prependChronicle(entry, state.chronicle),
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
      chronicle: prependChronicle(entry, state.chronicle),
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
      chronicle: prependChronicle(entry, state.chronicle),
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
