import { makeUniqueChronicleId } from './chronicleIds';
import { applyScaledStatMods, enforceAttributeHardCaps } from './statGrowth';
import type {
  CharacterState,
  EverydayExpandedState,
  HigherEducationId,
  NeighborhoodDistrictId,
} from './types';

export interface NeighborhoodDistrictMeta {
  id: NeighborhoodDistrictId;
  name: string;
  annualRent: number;
  moraleDelta: number;
  charismaDelta: number;
  streetwiseNote: string;
}

export interface HigherEducationMeta {
  id: HigherEducationId;
  name: string;
  tuition: number;
  yearsRequired: number;
  annualIntellect: number;
  annualCombat: number;
  annualCharisma: number;
  graduationBonusText: string;
}

export const NEIGHBORHOOD_DISTRICTS: NeighborhoodDistrictMeta[] = [
  {
    id: 'level_1313_underworld',
    name: 'Level 1313 Lower Docks',
    annualRent: 350,
    moraleDelta: -1,
    charismaDelta: 0,
    streetwiseNote: 'Cheap neon flats, fixer chatter, occasional pickpocket risk.',
  },
  {
    id: 'outer_rim_homestead',
    name: 'Outer Rim Moisture Homestead',
    annualRent: 600,
    moraleDelta: 2,
    charismaDelta: 0,
    streetwiseNote: 'Quiet twin-sun evenings, self-reliant grit, zero core taxes.',
  },
  {
    id: 'mid_level_spacer_quarter',
    name: 'Mid-Level Spacer Quarter',
    annualRent: 1600,
    moraleDelta: 3,
    charismaDelta: 1,
    streetwiseNote: 'Busy cantinas, freighter pilots, lively neighborhood festivals.',
  },
  {
    id: 'cloud_spire_promenade',
    name: 'Cloud-Spire Promenade',
    annualRent: 4800,
    moraleDelta: 5,
    charismaDelta: 3,
    streetwiseNote: 'Sky-balconies, diplomat neighbors, opera box invitations.',
  },
  {
    id: 'republica_500_heights',
    name: '500 Republica Heights',
    annualRent: 12000,
    moraleDelta: 8,
    charismaDelta: 5,
    streetwiseNote: 'Senatorial penthouse prestige; opens elite civic circles.',
  },
];

export const HIGHER_EDUCATION_ACADEMIES: HigherEducationMeta[] = [
  {
    id: 'coruscant_university',
    name: 'University of Coruscant',
    tuition: 3200,
    yearsRequired: 3,
    annualIntellect: 5,
    annualCombat: 0,
    annualCharisma: 3,
    graduationBonusText: 'Degree in Galactic Law & Diplomacy (+10 Intellect, +6 Charisma).',
  },
  {
    id: 'imperial_academy_carida',
    name: 'Carida Naval & Officer Academy',
    tuition: 2400,
    yearsRequired: 3,
    annualIntellect: 3,
    annualCombat: 5,
    annualCharisma: 1,
    graduationBonusText: 'Officer Commission Honors (+10 Combat, +6 Intellect).',
  },
  {
    id: 'mandalorian_verdgoten',
    name: 'Verd\'goten Crucible Guild',
    tuition: 1800,
    yearsRequired: 2,
    annualIntellect: 1,
    annualCombat: 6,
    annualCharisma: 2,
    graduationBonusText: 'Warrior Rite Mastery (+12 Combat, +4 Charisma).',
  },
  {
    id: 'corellian_droidsmith_guild',
    name: 'Corellian Engineering & Droidsmith College',
    tuition: 2600,
    yearsRequired: 2,
    annualIntellect: 6,
    annualCombat: 1,
    annualCharisma: 1,
    graduationBonusText: 'Master Starship & Droid Certification (+12 Intellect, +4,000 cr grant).',
  },
];

const ROOMMATE_POOL = [
  'Bex Valen (Corellian swoop tuner)',
  'Tala Senn (Alderaanian debate captain)',
  'Rikkor Dax (Rodian slicer & sabacc shark)',
  'Nira Ordo (Mandalorian exchange cadet)',
  'Sullustan Astromech Lab Partner',
];

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function ensureEverydayExpandedState(state: CharacterState): EverydayExpandedState {
  const existing = state.everydayExpanded;
  if (existing) return existing;
  return {
    neighborhoodId: state.credits >= 25000 ? 'cloud_spire_promenade' : 'mid_level_spacer_quarter',
    activeAcademyId: null,
    academyYearsCompleted: 0,
    completedAcademyIds: [],
    academyRoommateName: null,
    podracingPoints: 0,
    podracingTitles: 0,
    artsFameScore: 0,
    lastSportOrArtYear: null,
    estateWillPlan: 'balanced_family',
    legalCasePending: null,
    lastLegalYear: null,
  };
}

export function moveNeighborhoodDistrict(
  state: CharacterState,
  districtId: NeighborhoodDistrictId
): { state: CharacterState; success: boolean; message: string } {
  if (!state.alive) return { state, success: false, message: 'Character is deceased.' };
  const district = NEIGHBORHOOD_DISTRICTS.find((d) => d.id === districtId);
  if (!district) return { state, success: false, message: 'Unknown neighborhood district.' };
  if (state.credits < district.annualRent) {
    return {
      state,
      success: false,
      message: `Need ${district.annualRent.toLocaleString()} cr to move into ${district.name}.`,
    };
  }
  const planetLabel = state.currentPlanetId
    .split(/[_-]/)
    .map((w) => (w ? w[0].toUpperCase() + w.slice(1) : ''))
    .join(' ');
  const cur = ensureEverydayExpandedState(state);
  const scaled = applyScaledStatMods(state, {
    morale: Math.max(0, district.moraleDelta),
    charisma: district.charismaDelta,
  });
  const nextState: CharacterState = enforceAttributeHardCaps({
    ...state,
    credits: state.credits - district.annualRent,
    stats: scaled.stats,
    statProgress: scaled.statProgress,
    annualStatGains: scaled.annualStatGains,
    everydayExpanded: {
      ...cur,
      neighborhoodId: districtId,
    },
    chronicle: [
      {
        id: makeUniqueChronicleId('chron_hood', state.currentYear, state.chronicle),
        year: state.currentYear,
        age: state.age,
        type: 'life' as const,
        title: `Moved to ${district.name}`,
        body: `Relocated your residence on ${planetLabel} to ${district.name} (${district.annualRent.toLocaleString()} cr/yr). ${district.streetwiseNote}`,
      },
      ...state.chronicle,
    ].slice(0, 150),
  });
  return { state: nextState, success: true, message: `Relocated to ${district.name} on ${planetLabel}.` };
}

export function enrollHigherEducation(
  state: CharacterState,
  academyId: HigherEducationId,
  rng: () => number = Math.random
): { state: CharacterState; success: boolean; message: string } {
  if (!state.alive) return { state, success: false, message: 'Character is deceased.' };
  if (state.age < 15) return { state, success: false, message: 'Must be at least 15 to enroll in higher academies.' };
  const academy = HIGHER_EDUCATION_ACADEMIES.find((a) => a.id === academyId);
  if (!academy) return { state, success: false, message: 'Unknown academy.' };
  const cur = ensureEverydayExpandedState(state);
  if (cur.activeAcademyId) {
    return { state, success: false, message: 'Already enrolled in an active academy program.' };
  }
  if (cur.completedAcademyIds.includes(academyId)) {
    return { state, success: false, message: `You already graduated from ${academy.name}.` };
  }
  if (state.credits < academy.tuition) {
    return { state, success: false, message: `Tuition requires ${academy.tuition.toLocaleString()} cr.` };
  }

  const roommate = ROOMMATE_POOL[Math.floor(rng() * ROOMMATE_POOL.length) % ROOMMATE_POOL.length];
  const nextState: CharacterState = {
    ...state,
    credits: state.credits - academy.tuition,
    everydayExpanded: {
      ...cur,
      activeAcademyId: academyId,
      academyYearsCompleted: 0,
      academyRoommateName: roommate,
    },
    chronicle: [
      {
        id: makeUniqueChronicleId('chron_acad', state.currentYear, state.chronicle),
        year: state.currentYear,
        age: state.age,
        type: 'life' as const,
        title: `Enrolled at ${academy.name}`,
        body: `Matriculated at ${academy.name} (${academy.yearsRequired}-year track). Assigned dorm roommate: ${roommate}.`,
      },
      ...state.chronicle,
    ].slice(0, 150),
  };
  return {
    state: nextState,
    success: true,
    message: `Enrolled at ${academy.name}! Your roommate is ${roommate}.`,
  };
}

export const OPERA_ARTS_ENTRY_COST = 250;

export function competePodracingOrArts(
  state: CharacterState,
  mode: 'podracing' | 'opera_arts',
  rng: () => number = Math.random
): { state: CharacterState; success: boolean; message: string } {
  if (!state.alive) return { state, success: false, message: 'Character is deceased.' };
  if (state.age < 12) return { state, success: false, message: 'Too young for professional circuits or gala stages.' };
  const cur = ensureEverydayExpandedState(state);
  if (cur.lastSportOrArtYear === state.currentYear) {
    return { state, success: false, message: 'Already competed or performed this year. Return next year.' };
  }

  const planetLabel = state.currentPlanetId
    .split(/[_-]/)
    .map((w) => (w ? w[0].toUpperCase() + w.slice(1) : ''))
    .join(' ');

  if (mode === 'podracing') {
    const entryFee = 850;
    if (state.credits < entryFee) {
      return { state, success: false, message: `Podracing entry requires ${entryFee} cr.` };
    }
    const skillScore = state.stats.combat * 0.45 + state.stats.intellect * 0.35 + (state.forceSensitive ? 15 : 0);
    const wonPodium = rng() * 100 < clamp(skillScore + 18, 25, 88);
    const prize = wonPodium ? 4200 : 600;
    const nextPoints = cur.podracingPoints + (wonPodium ? 25 : 8);
    const earnedTitle = nextPoints >= 60 && Math.floor(nextPoints / 60) > cur.podracingTitles;
    const summary = earnedTitle
      ? `BOONTA EVE CHAMPION! You blazed across the canyon circuit and claimed the Sector Podracing Cup (+${prize.toLocaleString()} cr, +8 Morale, +5 Notoriety)!`
      : wonPodium
        ? `Podium finish on the ${planetLabel} Podracing Circuit! Collected +${prize.toLocaleString()} cr and +25 circuit points.`
        : `Survived a harrowing lap through canyon turbines—finished mid-pack (+600 cr sponsor stipend, +8 points).`;

    const nextState: CharacterState = {
      ...state,
      credits: state.credits - entryFee + prize,
      stats: {
        ...state.stats,
        morale: clamp(state.stats.morale + (wonPodium ? 7 : 3), 0, 100),
        health: clamp(state.stats.health - (wonPodium ? 1 : 4), 5, 100),
      },
      everydayExpanded: {
        ...cur,
        podracingPoints: nextPoints,
        podracingTitles: earnedTitle ? cur.podracingTitles + 1 : cur.podracingTitles,
        lastSportOrArtYear: state.currentYear,
      },
      chronicle: [
        {
          id: makeUniqueChronicleId('chron_pod', state.currentYear, state.chronicle),
          year: state.currentYear,
          age: state.age,
          type: 'life' as const,
          title: earnedTitle ? 'Sector Podracing Champion!' : 'Podracing Circuit Heat',
          body: summary,
        },
        ...state.chronicle,
      ].slice(0, 150),
    };
    return { state: nextState, success: true, message: summary };
  }

  // Coruscant Opera / Cantina Arts Performance
  const entryFee = OPERA_ARTS_ENTRY_COST;
  if (state.credits < entryFee) {
    return {
      state,
      success: false,
      message: `Opera & Cantina Arts stage booking requires ${entryFee} cr.`,
    };
  }
  const ovation = rng() * 100 < clamp(state.stats.charisma * 0.75 + state.stats.intellect * 0.25 + 15, 30, 92);
  const payout = ovation ? 3400 : 950;
  const fameGain = ovation ? 14 : 5;
  const summary = ovation
    ? `Standing ovation at the ${planetLabel} Opera & Cantina Gala! Holo-critics raved about your performance (-${entryFee} cr stage fee, +${payout.toLocaleString()} cr box office, +4 Charisma, +${fameGain} Arts Fame).`
    : `Performed an intimate acoustic set at a local ${planetLabel} lounge (-${entryFee} cr stage fee, +${payout.toLocaleString()} cr payout, +2 Charisma, +${fameGain} Arts Fame).`;

  const artScaled = applyScaledStatMods(state, {
    charisma: ovation ? 4 : 2,
    morale: 6,
  });
  const nextState: CharacterState = enforceAttributeHardCaps({
    ...state,
    credits: state.credits - entryFee + payout,
    stats: artScaled.stats,
    statProgress: artScaled.statProgress,
    annualStatGains: artScaled.annualStatGains,
    everydayExpanded: {
      ...cur,
      artsFameScore: cur.artsFameScore + fameGain,
      lastSportOrArtYear: state.currentYear,
    },
    chronicle: [
      {
        id: makeUniqueChronicleId('chron_art', state.currentYear, state.chronicle),
        year: state.currentYear,
        age: state.age,
        type: 'life' as const,
        title: ovation ? 'Gala Opera Standing Ovation' : 'Cantina Stage Performance',
        body: summary,
      },
      ...state.chronicle,
    ].slice(0, 150),
  });
  return { state: nextState, success: true, message: summary };
}

export function setEstateWillPlan(
  state: CharacterState,
  plan: EverydayExpandedState['estateWillPlan']
): { state: CharacterState; success: boolean; message: string } {
  const cur = ensureEverydayExpandedState(state);
  const labels: Record<EverydayExpandedState['estateWillPlan'], string> = {
    balanced_family: 'Balanced Family Split (Equitable heir & spouse protection)',
    eldest_heir_vault: 'Dynastic Primogeniture Vault (Maximizes primary heir inheritance)',
    institution_endowment: 'Order / Guild Endowment (Directs vault share to your founded institution)',
    charitable_relief: 'Outer Rim Refugee Relief Trust (+Light legacy & public honor)',
  };
  const mappedDirective =
    plan === 'eldest_heir_vault'
      ? 'primary_heir'
      : plan === 'charitable_relief'
        ? 'galactic_charity'
        : state.deepLife?.willDirective === 'spouse_and_heirs' && plan === 'balanced_family'
          ? 'spouse_and_heirs'
          : 'equal_children';
  return {
    state: {
      ...state,
      everydayExpanded: {
        ...cur,
        estateWillPlan: plan,
      },
      deepLife: state.deepLife
        ? {
            ...state.deepLife,
            willDirective: mappedDirective,
            willFiled: true,
          }
        : undefined,
    },
    success: true,
    message: `Updated Holo-Notarized Estate Will: ${labels[plan]}.`,
  };
}

export function resolveLegalOrCourtroomCase(
  state: CharacterState,
  approach: 'hire_advocate' | 'represent_self' | 'settle_quietly'
): { state: CharacterState; success: boolean; message: string } {
  const cur = ensureEverydayExpandedState(state);
  const legal = cur.legalCasePending;
  if (!legal) return { state, success: false, message: 'No active courtroom or legal dispute pending.' };

  let cost = 0;
  let won = false;
  let summary = '';
  if (approach === 'hire_advocate') {
    cost = Math.min(state.credits, Math.round(legal.fineRisk * 0.45));
    won = true;
    summary = `Your Coruscanti legal advocate dismantled the ${legal.chargeTitle} filing on procedural grounds (legal fee ${cost.toLocaleString()} cr, record protected).`;
  } else if (approach === 'represent_self') {
    won = state.stats.intellect + state.stats.charisma >= 95;
    cost = won ? 0 : Math.min(state.credits, legal.fineRisk);
    summary = won
      ? `Representing yourself before the magistrate, your sharp testimony defeated ${legal.chargeTitle} with zero fine (+4 Charisma)!`
      : `The magistrate ruled against your self-defense in ${legal.chargeTitle}, levying a ${cost.toLocaleString()} cr judgment.`;
  } else {
    cost = Math.min(state.credits, Math.round(legal.fineRisk * 0.65));
    won = true;
    summary = `Negotiated a sealed out-of-court settlement for ${legal.chargeTitle} (${cost.toLocaleString()} cr, kept off HoloNet tabloids).`;
  }

  const lawScaled = applyScaledStatMods(state, {
    charisma: won ? 3 : -1,
    morale: won ? 4 : -5,
  });
  const nextState: CharacterState = enforceAttributeHardCaps({
    ...state,
    credits: Math.max(0, state.credits - cost),
    stats: lawScaled.stats,
    statProgress: lawScaled.statProgress,
    annualStatGains: lawScaled.annualStatGains,
    everydayExpanded: {
      ...cur,
      legalCasePending: null,
      lastLegalYear: state.currentYear,
    },
    chronicle: [
      {
        id: makeUniqueChronicleId('chron_law', state.currentYear, state.chronicle),
        year: state.currentYear,
        age: state.age,
        type: 'life' as const,
        title: `Courtroom Ruling: ${legal.chargeTitle}`,
        body: summary,
      },
      ...state.chronicle,
    ].slice(0, 150),
  });

  return { state: nextState, success: true, message: summary };
}

export function districtBill(state:CharacterState) {
  if(state.age<18) return 0;
  const hood=NEIGHBORHOOD_DISTRICTS.find(d=>d.id===ensureEverydayExpandedState(state).neighborhoodId);
  return hood && state.credits>=hood.annualRent ? Math.round(hood.annualRent*0.5) : 0;
}

export function advanceEverydayExpandedOnAgeUp(
  state: CharacterState,
  rng: () => number = Math.random
): CharacterState {
  if (!state.alive) return state;
  const cur = ensureEverydayExpandedState(state);
  let nextState = state;
  let nextCur: EverydayExpandedState = { ...cur };

  // 1. Apply neighborhood rent & ambiance gently for adults
  if (state.age >= 18) {
    const hood = NEIGHBORHOOD_DISTRICTS.find((d) => d.id === cur.neighborhoodId);
    if (hood && state.credits >= hood.annualRent) {
      nextState = {
        ...nextState,
        credits: nextState.credits - districtBill(state),
        stats: {
          ...nextState.stats,
          morale: clamp(nextState.stats.morale + hood.moraleDelta, 0, 100),
        },
      };
    }
  }

  // 2. Advance active Higher Education Academy enrollment
  if (nextCur.activeAcademyId) {
    const acad = HIGHER_EDUCATION_ACADEMIES.find((a) => a.id === nextCur.activeAcademyId);
    if (acad) {
      const yearsDone = nextCur.academyYearsCompleted + 1;
      const graduated = yearsDone >= acad.yearsRequired;
      const acadScaled = applyScaledStatMods(nextState, {
        intellect: acad.annualIntellect + (graduated ? 6 : 0),
        combat: acad.annualCombat + (graduated ? 5 : 0),
        charisma: acad.annualCharisma + (graduated ? 4 : 0),
      });
      nextState = enforceAttributeHardCaps({
        ...nextState,
        credits: nextState.credits + (graduated && acad.id === 'corellian_droidsmith_guild' ? 4000 : 0),
        stats: acadScaled.stats,
        statProgress: acadScaled.statProgress,
        annualStatGains: acadScaled.annualStatGains,
      });
      if (graduated) {
        nextCur = {
          ...nextCur,
          activeAcademyId: null,
          academyYearsCompleted: 0,
          completedAcademyIds: [...nextCur.completedAcademyIds, acad.id],
        };
        nextState = {
          ...nextState,
          chronicle: [
            {
              id: makeUniqueChronicleId('chron_grad', nextState.currentYear, nextState.chronicle),
              year: nextState.currentYear,
              age: nextState.age,
              type: 'life' as const,
              title: `Graduated with Honors: ${acad.name}`,
              body: `Completed your ${acad.yearsRequired}-year program at ${acad.name} alongside ${cur.academyRoommateName ?? 'your cohort'}. ${acad.graduationBonusText}`,
            },
            ...nextState.chronicle,
          ].slice(0, 150),
        };
      } else {
        nextCur = { ...nextCur, academyYearsCompleted: yearsDone };
      }
    }
  }

  // 3. Occasional organic civic/legal case (tax audit, customs dispute, estate challenge)
  if (
    !nextCur.legalCasePending &&
    nextState.age >= 22 &&
    (nextCur.lastLegalYear == null || nextState.currentYear - nextCur.lastLegalYear >= 6) &&
    rng() < 0.08
  ) {
    const isUnderworld = nextState.galactic_heat >= 25 || nextState.criminalRecord >= 1;
    nextCur = {
      ...nextCur,
      legalCasePending: {
        id: `law_${nextState.currentYear}`,
        chargeTitle: isUnderworld
          ? 'Port Authority Customs & Contraband Indictment'
          : 'Planetary Guild Tax & Licensing Dispute',
        fineRisk: Math.min(14000, Math.max(1800, Math.round(nextState.credits * 0.12))),
        kind: 'courtroom_trial',
      },
    };
  }

  return {
    ...nextState,
    everydayExpanded: nextCur,
  };
}
