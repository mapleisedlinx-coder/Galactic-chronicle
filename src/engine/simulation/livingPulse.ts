import { remember } from '../sharedLife';
import { canInvite, canVisit, eligibleAdult, memory, socialLock, startTie } from '../closeTies';
import { tieStories } from '../tieStories';
import { clampInteger as clamp } from '../limits';
import {
  ADULT_AGE,
  MIN_MARRIAGE_AGE,
  closeCurrentCareerEntry,
  extractDynastySurname,
  makeLogId,
} from '../enginePrimitives';
import type { RngFn } from '../enginePrimitives';
import { getEraById, getJobById } from '../catalogIndex';
import { spendActionPoint } from '../actionPoints';
import type {
  CharacterState,
  ChronicleEntry,
  EventChoice,
  EventData,
  GameCatalog,
  JobData,
  RelationshipRecord,
  StatCheck,
} from '../types';
import { getMomentumState, getStreakTierInfo } from './addictiveLoops';

const FIRST_NAMES = [
  'Kaelen', 'Sera', 'Tavin', 'Lyra', 'Orin', 'Nadia', 'Dax', 'Veyra',
  'Milo', 'Talia', 'Ronan', 'Elara', 'Joren', 'Zara', 'Corin', 'Nyra',
  'Bram', 'Kira', 'Cade', 'Mira', 'Soren', 'Eira', 'Garrick', 'Tessa',
  'Landon', 'Sabine', 'Hollis', 'Vesper', 'Kellan', 'Yara', 'Torin', 'Cora',
];

const LAST_NAMES = [
  'Voss', 'Solis', 'Korr', 'Dren', 'Tark', 'Valen', 'Renn', 'Marek',
  'Sato', 'Kael', 'Ordo', 'Vane', 'Brenn', 'Calder', 'Zane', 'Harrow',
  'Lorne', 'Kestrel', 'Draven', 'Thorne', 'Ryloth', 'Serrano', 'Vex', 'Arden',
];

function pick<T>(arr: readonly T[], rng: RngFn): T {
  return arr[Math.floor(rng() * arr.length) % arr.length];
}

function makeUniqueNpcName(existing: RelationshipRecord[], rng: RngFn, forcedSurname?: string): string {
  const taken = new Set(existing.map((r) => r.name.toLowerCase()));
  for (let i = 0; i < 16; i++) {
    const first = pick(FIRST_NAMES, rng);
    const last = forcedSurname ?? pick(LAST_NAMES, rng);
    const full = `${first} ${last}`;
    if (!taken.has(full.toLowerCase())) return full;
  }
  return `${pick(FIRST_NAMES, rng)} ${forcedSurname ?? pick(LAST_NAMES, rng)}-${Math.floor(rng() * 90 + 10)}`;
}

function getSeenTitles(state: CharacterState): Set<string> {
  return new Set((state.chronicle ?? []).map((c) => c.title));
}

function getSeenIds(state: CharacterState): Set<string> {
  return new Set(state.triggeredUniqueEvents ?? []);
}

function makePulseChoice(
  id: string,
  label: string,
  text: string,
  opts: {
    credits_delta?: number;
    stat_changes?: Partial<{ health: number; morale: number; intellect: number; combat: number; charisma: number }>;
    reputation_delta?: Record<string, number>;
    heat_delta?: number;
    risk_hint?: string;
    stat_check?: StatCheck;
    failure_text?: string;
    failure_credits_delta?: number;
    failure_stat_changes?: Partial<{ health: number; morale: number; intellect: number; combat: number; charisma: number }>;
  } = {}
): EventChoice {
  return {
    id,
    label,
    risk_hint: opts.risk_hint,
    stat_check: opts.stat_check,
    success_outcome: {
      text,
      credits_delta: opts.credits_delta ?? 0,
      stat_changes: opts.stat_changes ?? {},
      reputation_delta: opts.reputation_delta ?? {},
      heat_delta: opts.heat_delta,
      death_chance: 0,
    },
    ...(opts.stat_check
      ? {
          failure_outcome: {
            text: opts.failure_text ?? 'It did not go as planned, costing you momentum and pride.',
            credits_delta: opts.failure_credits_delta ?? 0,
            stat_changes: opts.failure_stat_changes ?? { morale: -5 },
            reputation_delta: {},
            death_chance: 0,
          },
        }
      : {}),
  };
}

/**
 * 1. LIVING CAST AUTO-POPULATION
 * Organically introduces Classmates (ages 6-15), Boss & Coworkers (when employed),
 * and Admirers/Rivals (as adulthood & prestige unfold) so every character enjoys a rich 8-14 person circle.
 */
export function tickLivingCastYear(
  state: CharacterState,
  catalog: GameCatalog,
  rng: RngFn
): CharacterState {
  if (!state.alive || state.prison) return state;
  const rels = state.relationships ?? [];
  const living = rels.filter((r) => r.alive !== false);
  if (living.length >= 15) return state;

  const era = getEraById(catalog, state.eraId) ?? catalog.eras[0];
  const world = state.homeworld || 'Coruscant';
  const pickSpecies = () => pick(era?.speciesPool ?? [{ name: 'Human', id: 'human' }], rng);

  // A. Childhood Classmates & Neighborhood Friends (ages 6-16)
  if (state.age >= 6 && state.age <= 16) {
    const youthFriends = living.filter((r) => r.role === 'Classmate' || r.role === 'Friend');
    if (youthFriends.length < 3 && rng() < 0.42) {
      const sp = pickSpecies();
      const name = makeUniqueNpcName(rels, rng);
      const role = state.age <= 15 ? 'Classmate' : 'Friend';
      const newRec: RelationshipRecord = {
        id: `rel_cast_${state.currentYear}_${rels.length}`,
        name,
        role,
        species: sp.name,
        speciesId: sp.id,
        age: Math.max(5, state.age + (rng() < 0.5 ? 0 : rng() < 0.5 ? 1 : -1)),
        affinity: 60 + Math.floor(rng() * 18),
        alive: true,
        loreBio: `Met during academy drills on ${world}.`,
      };
      return {
        ...state,
        relationships: [...rels, newRec],
        chronicle: [
          {
            id: makeLogId('cast_school', state.currentYear, state.age, state.chronicle.length + 1),
            year: state.currentYear,
            age: state.age,
            type: 'life' as const,
            title: `New ${role}: ${name}`,
            body: `You hit it off with ${name} (${sp.name}) after trading notes on ${world}.`,
          },
          ...state.chronicle,
        ].slice(0, 120),
      };
    }
  }

  // B. Workplace Boss & Coworkers (ages 18+, employed)
  if (state.age >= ADULT_AGE && state.currentJobId) {
    const job = getJobById(catalog, state.currentJobId);
    const hasBoss = living.some((r) => r.role === 'Boss');
    if (job && !hasBoss && rng() < 0.65) {
      const sp = pickSpecies();
      const name = makeUniqueNpcName(rels, rng);
      const newBoss: RelationshipRecord = {
        id: `rel_boss_${state.currentYear}_${rels.length}`,
        name,
        role: 'Boss',
        species: sp.name,
        speciesId: sp.id,
        age: Math.max(state.age + 7, 31 + Math.floor(rng() * 14)),
        affinity: 52 + Math.floor(rng() * 16),
        alive: true,
        occupation: `Senior Director · ${job.title}`,
        loreBio: `Your supervising director during your ${job.title} posting.`,
      };
      return {
        ...state,
        relationships: [...rels, newBoss],
        chronicle: [
          {
            id: makeLogId('cast_boss', state.currentYear, state.age, state.chronicle.length + 1),
            year: state.currentYear,
            age: state.age,
            type: 'career' as const,
            title: `Assigned Supervisor: ${name}`,
            body: `${name} (${sp.name}) now oversees your performance evaluations as ${job.title}.`,
          },
          ...state.chronicle,
        ].slice(0, 120),
      };
    }

    const coworkers = living.filter((r) => r.role === 'Coworker');
    if (job && coworkers.length < 2 && rng() < 0.44) {
      const sp = pickSpecies();
      const name = makeUniqueNpcName(rels, rng);
      const newCoworker: RelationshipRecord = {
        id: `rel_coworker_${state.currentYear}_${rels.length}`,
        name,
        role: 'Coworker',
        species: sp.name,
        speciesId: sp.id,
        age: Math.max(18, state.age + Math.floor(rng() * 9) - 3),
        affinity: 55 + Math.floor(rng() * 20),
        alive: true,
        occupation: `${job.title} Desk`,
        loreBio: `Worked alongside you on the ${job.title} roster.`,
      };
      return {
        ...state,
        relationships: [...rels, newCoworker],
        chronicle: [
          {
            id: makeLogId('cast_coworker', state.currentYear, state.age, state.chronicle.length + 1),
            year: state.currentYear,
            age: state.age,
            type: 'life' as const,
            title: `New Colleague: ${name}`,
            body: `${name} joined your ${job.title} team—already swapping sector gossip over caf.`,
          },
          ...state.chronicle,
        ].slice(0, 120),
      };
    }
  }

  // C. Adult Admirers, Friends & Sector Rivals (ages 20+, keeps social web vibrant)
  if (state.age >= 20 && living.length < 13 && rng() < 0.22) {
    const sp = pickSpecies();
    const name = makeUniqueNpcName(rels, rng);
    const hasRival = living.some((r) => r.role === 'Rival');
    const spawnRival = !hasRival && (state.credits >= 14000 || (state.highestRankTier ?? 1) >= 2) && rng() < 0.42;
    const role = spawnRival ? 'Rival' : rng() < 0.55 ? 'Admirer' : 'Friend';
    const newContact: RelationshipRecord = {
      id: `rel_social_${state.currentYear}_${rels.length}`,
      name,
      role,
      species: sp.name,
      speciesId: sp.id,
      age: Math.max(19, state.age + Math.floor(rng() * 9) - 4),
      affinity: spawnRival ? 24 + Math.floor(rng() * 14) : 64 + Math.floor(rng() * 18),
      alive: true,
      loreBio: spawnRival
        ? `An ambitious rival competing for the same sector limelight on ${world}.`
        : `Crossed paths with you at a lively ${world} cantina gala.`,
    };
    return {
      ...state,
      relationships: [...rels, newContact],
      chronicle: [
        {
          id: makeLogId('cast_social', state.currentYear, state.age, state.chronicle.length + 1),
          year: state.currentYear,
          age: state.age,
          type: 'life' as const,
          title: spawnRival ? `Sector Rival Emerges: ${name}` : `New ${role}: ${name}`,
          body: spawnRival
            ? `${name} openly challenged your standing on ${world}—a rivalry is born.`
            : `${name} (${sp.name}) struck up a warm conversation and asked to stay in touch.`,
        },
        ...state.chronicle,
      ].slice(0, 120),
    };
  }

  return state;
}

/**
 * 2. ZERO DEAD CHILDHOOD YEARS (Ages 5-17)
 * 18 distinct Star Wars childhood & teen dilemmas filtered against seen chronicle titles.
 */
export function evaluateChildhoodPulseEvent(
  state: CharacterState,
  _catalog: GameCatalog,
  rng: RngFn
): EventData | null {
  if (!state.alive || state.prison || state.age < 5 || state.age > 17) return null;
  const world = state.homeworld || 'Coruscant';
  const seen = getSeenTitles(state);
  const friend = (state.relationships ?? []).find(
    (r) => r.alive !== false && (r.role === 'Classmate' || r.role === 'Friend' || r.role === 'Sibling')
  );
  const buddy = friend?.name ?? 'a neighborhood kid';
  const yr = state.currentYear;

  const catalogBeats: Array<{ minAge: number; maxAge: number; build: () => EventData }> = [
    {
      minAge: 5,
      maxAge: 13,
      build: () => ({
        id: `lp_child_bully_${yr}`,
        title: 'Docking Courtyard Bully',
        category: 'personal',
        min_age: 5,
        max_age: 13,
        force_sensitive_only: false,
        weight: 10,
        prompt: `An older bully corners ${buddy} behind the ${world} transit courtyard and demands their holo-lunch tokens.`,
        choices: [
          makePulseChoice('lp_ch_standup', 'Stand Your Ground & Shove Back', 'You step in without flinching. The bully backs off and everyone cheers!', {
            stat_check: { stat: 'combat', threshold: 16 },
            stat_changes: { combat: 3, morale: 8, charisma: 2 },
            failure_text: 'You trade a bruised lip for respect—the bully still leaves empty-handed.',
            failure_stat_changes: { health: -4, combat: 2, morale: 2 },
            risk_hint: 'Combat check',
          }),
          makePulseChoice('lp_ch_outwit', 'Roast Them in Front of the Crowd', 'Your deadpan comeback leaves the courtyard laughing until the bully bolts.', {
            stat_check: { stat: 'charisma', threshold: 18 },
            stat_changes: { charisma: 4, morale: 7 },
            failure_text: 'Your joke lands half-awkward, though a passing droid breaks up the standoff.',
            failure_stat_changes: { morale: -2 },
            risk_hint: 'Charisma check',
          }),
          makePulseChoice('lp_ch_teacher', 'Alert the Courtyard Prefect', 'The prefect confiscates the bully’s swoop-pass and praises your cool head.', {
            stat_changes: { intellect: 2, morale: 3 },
          }),
        ],
      }),
    },
    {
      minAge: 6,
      maxAge: 15,
      build: () => ({
        id: `lp_child_droid_${yr}`,
        title: 'Scrapyard Astromech Dare',
        category: 'personal',
        min_age: 6,
        max_age: 15,
        force_sensitive_only: false,
        weight: 10,
        prompt: `You and ${buddy} find a half-buried R-series astromech humming faintly in a ${world} salvage alley.`,
        choices: [
          makePulseChoice('lp_ch_rewire', 'Rewire Its Power Coupling', 'Its dome spins to life and beeps out an antique star-chart worth quick credits!', {
            stat_check: { stat: 'intellect', threshold: 20 },
            credits_delta: 280,
            stat_changes: { intellect: 4, morale: 8 },
            failure_text: 'A tiny spark singes your eyebrows, though you still learn plenty about circuits.',
            failure_stat_changes: { health: -3, intellect: 2 },
            risk_hint: 'Intellect check · +280 cr',
          }),
          makePulseChoice('lp_ch_sellparts', 'Sell Salvaged Servo Chips (+140 cr)', 'The local junk dealer grins and slips crisp credit chits into your palm.', {
            credits_delta: 140,
            stat_changes: { morale: 4 },
          }),
        ],
      }),
    },
    {
      minAge: 6,
      maxAge: 14,
      build: () => ({
        id: `lp_child_lothcat_${yr}`,
        title: 'Stray Loth-Cat Behind the Cantina',
        category: 'personal',
        min_age: 6,
        max_age: 14,
        force_sensitive_only: false,
        weight: 10,
        prompt: `A scruffy stray loth-cat with bright amber eyes curls up near your doorstep during an evening rainstorm.`,
        choices: [
          makePulseChoice('lp_ch_feed', 'Share Your Ration Pack & Build a Shelter', 'The loth-cat purrs loudly and follows you all week like a miniature bodyguard.', {
            stat_changes: { morale: 9, charisma: 2 },
          }),
          makePulseChoice('lp_ch_owner', 'Track Down Its Owner (+180 cr reward)', 'A grateful merchant rewards your honesty with shiny pocket credits.', {
            credits_delta: 180,
            stat_changes: { intellect: 2, morale: 6 },
          }),
        ],
      }),
    },
    {
      minAge: 7,
      maxAge: 16,
      build: () => ({
        id: `lp_child_snacktrade_${yr}`,
        title: 'Cafeteria Ration-Credit Hustle',
        category: 'personal',
        min_age: 7,
        max_age: 16,
        force_sensitive_only: false,
        weight: 10,
        prompt: `Rare spiced blue-milk pops are sold out everywhere on campus—except you bought six this morning.`,
        choices: [
          makePulseChoice('lp_ch_auction', 'Run a Recess Bidding War (+320 cr)', 'Demand skyrockets and you walk away the richest kid in the hall!', {
            stat_check: { stat: 'charisma', threshold: 22 },
            credits_delta: 320,
            stat_changes: { charisma: 3, intellect: 2, morale: 7 },
            failure_text: 'An instructor shuts down the auction, leaving you sticky-fingered but grinning.',
            failure_stat_changes: { morale: -2 },
            risk_hint: 'Charisma check · +320 cr',
          }),
          makePulseChoice('lp_ch_share', 'Share Them Free with Your Circle', 'Word spreads fast—your popularity skyrockets across the whole academy.', {
            stat_changes: { charisma: 4, morale: 9 },
          }),
        ],
      }),
    },
    {
      minAge: 8,
      maxAge: 17,
      build: () => ({
        id: `lp_child_sciencefair_${yr}`,
        title: 'Academy Science Fair Trial',
        category: 'personal',
        min_age: 8,
        max_age: 17,
        force_sensitive_only: false,
        weight: 10,
        prompt: `Judges are walking down the aisle toward your miniature repulsor-lift prototype—and the stabilizer is wobbling.`,
        choices: [
          makePulseChoice('lp_ch_overclock', 'Overclock the Coil Live on Stage', 'Your repulsor hovers rock-steady two meters high! First prize and a scholarship stipend!', {
            stat_check: { stat: 'intellect', threshold: 25 },
            credits_delta: 420,
            stat_changes: { intellect: 5, morale: 10 },
            failure_text: 'The coil pops in a shower of blue sparks—memorable, if smoky.',
            failure_stat_changes: { intellect: 2, morale: -4 },
            risk_hint: 'Intellect check · First Prize',
          }),
          makePulseChoice('lp_ch_pitch', 'Charm the Judges with a Visionary Pitch', 'They applaud your storytelling and award you Best Presentation.', {
            stat_changes: { charisma: 3, intellect: 2, morale: 6 },
          }),
        ],
      }),
    },
    {
      minAge: 9,
      maxAge: 17,
      build: () => ({
        id: `lp_child_prank_${yr}`,
        title: 'The Great Holo-Projector Prank',
        category: 'personal',
        min_age: 9,
        max_age: 17,
        force_sensitive_only: false,
        weight: 10,
        prompt: `${buddy} dares you to swap the morning assembly holo-feed with a dancing Hutt chorus right before the Headmaster speaks.`,
        choices: [
          makePulseChoice('lp_ch_pullprank', 'Execute the Swap Cleanly', 'The hall erupts in legendary laughter—and nobody can prove it was you!', {
            stat_check: { stat: 'intellect', threshold: 24 },
            stat_changes: { charisma: 4, morale: 11, intellect: 2 },
            failure_text: 'Your datapad ID flashes on the screen. Two hours scrubbing speeder bays!',
            failure_stat_changes: { morale: -5, combat: 1 },
            risk_hint: 'Intellect check · Legendary status',
          }),
          makePulseChoice('lp_ch_passprank', 'Tip Off Your Friend When Prefects Approach', 'You both slip away unscathed and laugh about it all afternoon.', {
            stat_changes: { morale: 5, charisma: 1 },
          }),
        ],
      }),
    },
    {
      minAge: 10,
      maxAge: 17,
      build: () => ({
        id: `lp_child_swoop_${yr}`,
        title: 'Midnight Swoop-Canyon Watch',
        category: 'personal',
        min_age: 10,
        max_age: 17,
        force_sensitive_only: false,
        weight: 10,
        prompt: `Older racers are running unauthorized swoop trials through the neon canyon below ${world}. Someone offers you a friendly side bet.`,
        choices: [
          makePulseChoice('lp_ch_bet', 'Back the Underdog Mechanic (+350 cr)', 'The tuned-up rustbucket rockets past the Core racers by half a nose!', {
            stat_check: { stat: 'intellect', threshold: 22 },
            credits_delta: 350,
            stat_changes: { morale: 9, intellect: 2 },
            failure_text: 'The underdog’s thruster sputters on the last turn. Lesson learned!',
            failure_credits_delta: -60,
            failure_stat_changes: { morale: -3 },
            risk_hint: 'Intellect check · +350 cr',
          }),
          makePulseChoice('lp_ch_watch', 'Study Their Cornering Angles', 'Watching the pros sharpens your reflexes and piloting instincts.', {
            stat_changes: { combat: 3, morale: 5 },
          }),
        ],
      }),
    },
    {
      minAge: 11,
      maxAge: 17,
      build: () => ({
        id: `lp_child_crush_${yr}`,
        title: 'Encoded Note in Your Locker',
        category: 'personal',
        min_age: 11,
        max_age: 17,
        force_sensitive_only: false,
        weight: 10,
        prompt: `You crack open your academy locker to find a folded flimsi note inviting you to the upper skyway lookout after dusk.`,
        choices: [
          makePulseChoice('lp_ch_meet', 'Show Up with Warm Spiced Caf', 'You spend two golden hours watching starliners lift off—a memory you will keep forever.', {
            stat_changes: { charisma: 4, morale: 11 },
          }),
          makePulseChoice('lp_ch_reply', 'Leave a Clever Coded Reply', 'Your witty cipher sparks a week-long game of secret notes across campus.', {
            stat_changes: { intellect: 3, charisma: 2, morale: 7 },
          }),
        ],
      }),
    },
    {
      minAge: 12,
      maxAge: 17,
      build: () => ({
        id: `lp_child_viral_${yr}`,
        title: 'HoloNet Trick-Shot Clip',
        category: 'personal',
        min_age: 12,
        max_age: 17,
        force_sensitive_only: false,
        weight: 10,
        prompt: `A street holo-caster challenges teens in the plaza to land an impossible vibro-disc bank shot for live sector viewers.`,
        choices: [
          makePulseChoice('lp_ch_trick', 'Take the Shot Live on Feed', 'Clean ricochet off two banners straight into the hoop! The feed explodes with tips!', {
            stat_check: { stat: 'combat', threshold: 24 },
            credits_delta: 450,
            stat_changes: { combat: 3, charisma: 4, morale: 10 },
            failure_text: 'It clips a caf cart—embarrassing for five minutes, funny forever.',
            failure_stat_changes: { morale: -3, charisma: 1 },
            risk_hint: 'Combat check · +450 cr',
          }),
          makePulseChoice('lp_ch_host', 'Grab the Mic & Hype the Crowd', 'The holo-caster loves your stage energy and tips you for co-hosting.', {
            credits_delta: 160,
            stat_changes: { charisma: 4, morale: 6 },
          }),
        ],
      }),
    },
    {
      minAge: 13,
      maxAge: 17,
      build: () => ({
        id: `lp_child_exam_${yr}`,
        title: 'Leaked Holo-Exam Datachip',
        category: 'personal',
        min_age: 13,
        max_age: 17,
        force_sensitive_only: false,
        weight: 10,
        prompt: `Before sector placement exams, a classmate whispers that they sliced tomorrow’s test questions onto a blank datachip.`,
        choices: [
          makePulseChoice('lp_ch_studyhonest', 'Refuse & Cram Through the Night', 'You ace the exam on pure preparation—earning a glowing commendation from faculty.', {
            stat_changes: { intellect: 5, morale: 7 },
          }),
          makePulseChoice('lp_ch_peek', 'Glance at the Essay Prompts Only', 'You breeze through the toughest section without triggering a single proctor alert.', {
            stat_check: { stat: 'intellect', threshold: 26 },
            stat_changes: { intellect: 3, morale: 5 },
            failure_text: 'Proctors swapped the questions overnight—you scramble to salvage a passing grade.',
            failure_stat_changes: { morale: -6 },
            risk_hint: 'Intellect check',
          }),
        ],
      }),
    },
    {
      minAge: 14,
      maxAge: 17,
      build: () => ({
        id: `lp_child_busker_${yr}`,
        title: 'Starport Busker’s Jam Session',
        category: 'personal',
        min_age: 14,
        max_age: 17,
        force_sensitive_only: false,
        weight: 10,
        prompt: `A traveling Bith synth-player at the starport concourse breaks a reed and asks if anyone in the crowd can hold a rhythm while they retune.`,
        choices: [
          makePulseChoice('lp_ch_jam', 'Jump In & Steal the Show (+380 cr)', 'Travelers toss credit chits into the open case as the concourse claps along!', {
            stat_check: { stat: 'charisma', threshold: 26 },
            credits_delta: 380,
            stat_changes: { charisma: 5, morale: 10 },
            failure_text: 'Your tempo wobbles twice, yet the crowd laughs warmly and buys you a fizzy fizz-pop.',
            failure_stat_changes: { morale: 2, charisma: 1 },
            risk_hint: 'Charisma check · +380 cr',
          }),
          makePulseChoice('lp_ch_tip', 'Pass the Hat for the Musician', 'They split the haul with you and teach you a classic Core Worlds tune.', {
            credits_delta: 140,
            stat_changes: { charisma: 2, morale: 6 },
          }),
        ],
      }),
    },
    {
      minAge: 12,
      maxAge: 17,
      build: () => ({
        id: `lp_child_pickpocket_${yr}`,
        title: 'Starport Pickpocket Spotted',
        category: 'personal',
        min_age: 12,
        max_age: 17,
        force_sensitive_only: false,
        weight: 10,
        prompt: `While browsing holo-comics in the market arcade, you spot a nimble pickpocket lift a merchant’s credit cylinder.`,
        choices: [
          makePulseChoice('lp_ch_intercept', 'Trip the Thief & Return the Cylinder', 'The merchant cheers and rewards your reflexes with a crisp finder’s fee!', {
            stat_check: { stat: 'combat', threshold: 22 },
            credits_delta: 340,
            stat_changes: { combat: 3, morale: 8 },
            failure_text: 'The thief slips past your grab, though they drop the cylinder in the dash.',
            failure_stat_changes: { combat: 1, morale: 3 },
            risk_hint: 'Combat check · +340 cr',
          }),
          makePulseChoice('lp_ch_shout', 'Shout a Loud Warning Across the Arcade', 'The startled thief bolts empty-handed and the merchant thanks you profusely.', {
            stat_changes: { charisma: 2, morale: 5 },
          }),
        ],
      }),
    },
    {
      minAge: 7,
      maxAge: 16,
      build: () => ({
        id: `lp_child_duel_${yr}`,
        title: 'Back-Alley Training-Stick Duel',
        category: 'personal',
        min_age: 7,
        max_age: 16,
        force_sensitive_only: false,
        weight: 10,
        prompt: `Kids from the next sector over challenge your block to a best-of-three wooden spar behind the moisture vaporators.`,
        choices: [
          makePulseChoice('lp_ch_spar', 'Step Up as Champion', 'Your footwork dazzles the onlookers—undefeated champion of the terrace!', {
            stat_check: { stat: 'combat', threshold: 18 },
            stat_changes: { combat: 4, morale: 9, health: 2 },
            failure_text: 'You take a solid whack on the shin, vowing to train twice as hard.',
            failure_stat_changes: { health: -3, combat: 2 },
            risk_hint: 'Combat check',
          }),
          makePulseChoice('lp_ch_coach', 'Coach Your Friend’s Footwork', 'Your tactical callouts turn a close match into a narrow win.', {
            stat_changes: { intellect: 3, morale: 6 },
          }),
        ],
      }),
    },
    {
      minAge: 14,
      maxAge: 17,
      build: () => ({
        id: `lp_child_scholarship_${yr}`,
        title: 'Sector Honors Essay Contest',
        category: 'personal',
        min_age: 14,
        max_age: 17,
        force_sensitive_only: false,
        weight: 10,
        prompt: `The ${world} Civic Institute announced a paid essay prize on the future of galactic trade and peace.`,
        choices: [
          makePulseChoice('lp_ch_essay', 'Submit a Bold Original Thesis (+550 cr)', 'Your essay gets quoted on local HoloNet feeds along with a generous stipend!', {
            stat_check: { stat: 'intellect', threshold: 28 },
            credits_delta: 550,
            stat_changes: { intellect: 5, charisma: 3, morale: 9 },
            failure_text: 'You earn an Honorable Mention—sharp feedback that improves your craft.',
            failure_stat_changes: { intellect: 3, morale: 2 },
            risk_hint: 'Intellect check · +550 cr',
          }),
          makePulseChoice('lp_ch_collab', 'Co-Write with Your Classmate', 'Working together splits the prize cleanly and deepens your bond.', {
            credits_delta: 200,
            stat_changes: { intellect: 2, charisma: 2, morale: 6 },
          }),
        ],
      }),
    },
  ];

  const eligible = catalogBeats.filter((b) => state.age >= b.minAge && state.age <= b.maxAge);
  if (eligible.length === 0) return null;
  const seenIds = getSeenIds(state);
  const built = eligible.map((b) => {
    const ev = b.build();
    const baseId = ev.id.replace(/_\d+$/, '');
    return { ...ev, id: baseId, unique: true };
  });
  const unseen = built.filter((e) => !seenIds.has(e.id) && !seenIds.has(`seen:${e.id}`) && !seen.has(e.title));
  if (unseen.length === 0) return null;
  return pick(unseen, rng);
}

function findNextPromotionJob(currentJob: JobData, catalog: GameCatalog): JobData | null {
  const directId = currentJob.promotionPath?.nextJobId ?? currentJob.promotion_path ?? null;
  if (directId) {
    const j = getJobById(catalog, directId);
    if (j) return j;
  }
  const branchId = currentJob.promotionPath?.branchJobIds?.[0] ?? currentJob.promotion_paths?.[0] ?? null;
  if (branchId) {
    const j = getJobById(catalog, branchId);
    if (j) return j;
  }
  // Fallback: next higher tier job in the same faction
  const sameFaction = catalog.jobs
    .filter((j) => j.faction === currentJob.faction && j.rankTier === currentJob.rankTier + 1)
    .sort((a, b) => a.salary - b.salary);
  return sameFaction[0] ?? null;
}

/**
 * 3. ORGANIC CAREER PROMOTIONS & WORKPLACE DRAMA
 * Proactively delivers Boss Performance Reviews, Promotion Offers, Headhunter Poaches,
 * and Coworker Drama right on Advance 1 Year — and offers unemployed young adults a clean career entry!
 */
export function evaluateOrganicCareerEvent(
  state: CharacterState,
  catalog: GameCatalog,
  rng: RngFn
): EventData | null {
  if (!state.alive || state.prison || state.age < ADULT_AGE || state.retirement) return null;
  const yr = state.currentYear;

  // A. Unemployed young adult entry-level recruiter offer
  if (!state.currentJobId) {
    if (state.age > 38) return null;
    if (rng() > 0.36) return null;
    const entryPool = catalog.jobs.filter(
      (j) =>
        j.rankTier <= 2 &&
        j.faction === state.factionId &&
        (!j.requirements.force.requiredSensitive || state.forceSensitive) &&
        (!j.era.length || j.era.includes(state.eraId))
    );
    const fallbackPool =
      entryPool.length > 0
        ? entryPool
        : catalog.jobs.filter(
            (j) =>
              j.rankTier <= 2 &&
              (!j.requirements.force.requiredSensitive || state.forceSensitive) &&
              (!j.era.length || j.era.includes(state.eraId))
          );
    if (fallbackPool.length === 0) return null;
    const offered = pick(fallbackPool, rng);
    return {
      id: `living_career_entry__${encodeURIComponent(offered.id)}__${yr}`,
      title: `Recruiter Offer: ${offered.title}`,
      category: 'career',
      min_age: ADULT_AGE,
      max_age: 65,
      force_sensitive_only: false,
      weight: 10,
      prompt: `A sector talent scout impressed by your profile reaches out with an immediate opening as ${offered.title} (${offered.salary.toLocaleString()} cr/yr).`,
      choices: [
        makePulseChoice(
          'lp_entry_accept',
          `Accept Post as ${offered.title} (+${Math.round(offered.salary * 0.2).toLocaleString()} cr bonus)`,
          `You sign the appointment slate on the spot and step into your new desk as ${offered.title}!`,
          {
            credits_delta: Math.round(offered.salary * 0.2),
            stat_changes: { morale: 8, charisma: 2 },
            risk_hint: 'Starts career ladder',
          }
        ),
        makePulseChoice(
          'lp_entry_decline',
          'Decline & Stay Independent',
          'You thank the scout politely and keep your schedule open for now.',
          { stat_changes: { morale: 2 } }
        ),
      ],
    };
  }

  // B. Employed adult: Promotion Review / Headhunter Poach / Coworker Drama
  const currentJob = getJobById(catalog, state.currentJobId);
  if (!currentJob) return null;

  const boss = (state.relationships ?? []).find((r) => r.alive !== false && r.role === 'Boss');
  const coworker = (state.relationships ?? []).find((r) => r.alive !== false && r.role === 'Coworker');
  const bossName = boss?.name ?? 'Your Division Director';
  const nextJob = findNextPromotionJob(currentJob, catalog);

  const merit = state.promotionMerit ?? 0;
  const tenure = state.yearsInCurrentJob ?? 0;
  const promoReadinessChance =
    nextJob && (tenure >= 2 || merit >= 30)
      ? tenure >= 4 || merit >= 55
        ? 0.42
        : 0.24
      : 0;

  // 1) Interactive Boss Review & Promotion Offer
  if (nextJob && promoReadinessChance > 0 && rng() < promoReadinessChance) {
    const signingBonus = Math.max(800, Math.round(nextJob.salary * 0.25));
    const negotiateBonus = Math.round(signingBonus * 1.7);
    const checkThreshold = Math.min(72, Math.max(24, 18 + nextJob.rankTier * 4));
    const isStrongCandidate = merit >= 50 || tenure >= 4;

    return {
      id: `living_career_promo__${encodeURIComponent(nextJob.id)}__${yr}`,
      title: `Promotion Review: ${nextJob.title}`,
      category: 'career',
      min_age: ADULT_AGE,
      max_age: 140,
      force_sensitive_only: false,
      weight: 10,
      prompt: `${bossName} calls you into the corner office. Impressed with your ${tenure} yr${tenure === 1 ? '' : 's'} as ${currentJob.title}, leadership is weighing you for ${nextJob.title} (${nextJob.salary.toLocaleString()} cr/yr).`,
      choices: [
        makePulseChoice(
          'lp_promo_accept',
          `Accept Promotion to ${nextJob.title} (+${signingBonus.toLocaleString()} cr)`,
          `Congratulations! You step up to ${nextJob.title} (Tier ${nextJob.rankTier}) with a crisp signing bonus!`,
          isStrongCandidate
            ? {
                credits_delta: signingBonus,
                stat_changes: { morale: 12, charisma: 2, intellect: 2 },
                risk_hint: `Promotes to Tier ${nextJob.rankTier}`,
              }
            : {
                stat_check: { stat: 'intellect', threshold: checkThreshold },
                credits_delta: signingBonus,
                stat_changes: { morale: 12, intellect: 3 },
                failure_text: 'The review board asks for one more strong cycle—but grants you a +15 merit fast-track note.',
                failure_credits_delta: Math.round(signingBonus * 0.25),
                failure_stat_changes: { morale: -2, intellect: 2 },
                risk_hint: `Intellect ${checkThreshold}+ · Tier ${nextJob.rankTier}`,
              }
        ),
        makePulseChoice(
          'lp_promo_negotiate',
          `Counter-Offer for Executive Package (+${negotiateBonus.toLocaleString()} cr)`,
          `Your sharp negotiation wins both the ${nextJob.title} rank AND an executive signing package!`,
          {
            stat_check: { stat: 'charisma', threshold: checkThreshold + 4 },
            credits_delta: negotiateBonus,
            stat_changes: { morale: 15, charisma: 4 },
            failure_text: `${bossName} balks at the extra stipend, keeping you at ${currentJob.title} with a modest merit bump.`,
            failure_credits_delta: 400,
            failure_stat_changes: { morale: -4 },
            risk_hint: `Charisma ${checkThreshold + 4}+ · Big bonus`,
          }
        ),
        makePulseChoice(
          'lp_promo_bonus_stay',
          `Take Annual Bonus & Stay (+${Math.round(currentJob.salary * 0.35).toLocaleString()} cr)`,
          `You decline extra stress this year and pocket a generous loyalty bonus instead.`,
          {
            credits_delta: Math.round(currentJob.salary * 0.35),
            stat_changes: { morale: 6, health: 2 },
          }
        ),
      ],
    };
  }

  // 2) Workplace Drama / Coworker Sabotage (creates juicy BitLife office tension!)
  if (coworker && rng() < 0.14) {
    const raiseBonus = Math.max(900, Math.round(currentJob.salary * 0.28));
    return {
      id: `living_career_drama__${encodeURIComponent(coworker.id)}__${yr}`,
      title: `Office Sabotage: ${coworker.name}`,
      category: 'career',
      min_age: ADULT_AGE,
      max_age: 140,
      force_sensitive_only: false,
      weight: 9,
      prompt: `Moments before the quarterly briefing, you catch ${coworker.name} quietly pasting their name onto your sector forecast for ${bossName}.`,
      choices: [
        makePulseChoice(
          'lp_drama_expose',
          'Present Timestamped Holo-Logs Live',
          `${bossName} halts the meeting, commends your precision, and awards you an immediate merit bonus!`,
          {
            stat_check: { stat: 'intellect', threshold: 34 },
            credits_delta: raiseBonus,
            stat_changes: { intellect: 3, morale: 10 },
            failure_text: 'The logs glitch mid-meeting—turning the room awkward before things move on.',
            failure_stat_changes: { morale: -6 },
            risk_hint: 'Intellect check · Turns coworker into Rival',
          }
        ),
        makePulseChoice(
          'lp_drama_confront',
          'Pull Them Aside & Demand Joint Credit',
          `${coworker.name} flushes red, restores your credit line, and owes you a real favor going forward.`,
          {
            stat_check: { stat: 'charisma', threshold: 32 },
            credits_delta: Math.round(raiseBonus * 0.55),
            stat_changes: { charisma: 3, morale: 6 },
            failure_text: 'They shrug off your warning, straining your workplace truce.',
            failure_stat_changes: { morale: -4 },
            risk_hint: 'Charisma check · Keeps peace',
          }
        ),
        makePulseChoice(
          'lp_drama_letgo',
          'Let It Slide & Outperform Next Quarter',
          'You stay above office pettiness and quietly log extra credentials for your own review.',
          {
            stat_changes: { morale: 2, intellect: 2 },
          }
        ),
      ],
    };
  }

  return null;
}

/**
 * 4. ORGANIC ROMANCE & GROWING FAMILY BEATS
 * Helps relationships naturally blossom into Partners, Spouses, Children, and Grandchildren!
 */
export function evaluateRomanticFamilyPulseEvent(
  state: CharacterState,
  _catalog: GameCatalog,
  rng: RngFn
): EventData | null {
  if (!state.alive || state.prison || state.age < MIN_MARRIAGE_AGE || state.age > 48) return null;
  const rels = state.relationships ?? [];
  const yr = state.currentYear;

  const spouse = rels.find((r) => r.alive !== false && (r.role === 'Spouse' || r.married));
  const partner = rels.find((r) => r.alive !== false && r.role === 'Partner');
  const livingKids = rels.filter((r) => r.alive !== false && r.isChild);

  // A. Married couple welcoming a child (ages 22-44, < 2 kids)
  if (spouse && livingKids.length < 2 && state.age >= 22 && state.age <= 44 && rng() < 0.24) {
    const ordinal = livingKids.length === 0 ? 'First Heir' : 'Second Heir';
    return {
      id: `living_family_child__${yr}`,
      title: `${ordinal} for House ${state.dynastyName || extractDynastySurname(state.name)}`,
      category: 'personal',
      min_age: 22,
      max_age: 44,
      force_sensitive_only: false,
      weight: 9,
      prompt: `Over quiet evening tea overlooking ${state.homeworld || 'the skyline'}, ${spouse.name} squeezes your hand and asks if this is the year to welcome a new child into your bloodline.`,
      choices: [
        makePulseChoice(
          'lp_child_welcome',
          'Welcome a New Heir to the Family',
          `Joy fills your home as you and ${spouse.name} welcome a healthy new child into your lineage!`,
          {
            credits_delta: -600,
            stat_changes: { morale: 16, charisma: 2 },
            risk_hint: 'Adds newborn child heir',
          }
        ),
        makePulseChoice(
          'lp_child_wait',
          'Focus on Our Careers a Little Longer',
          `${spouse.name} nods warmly—plenty of bright years remain ahead.`,
          { stat_changes: { morale: 3 } }
        ),
      ],
    };
  }

  // B. Partner proposes marriage (ages 21-46)
  if (!spouse && partner && eligibleAdult(partner) && partner.affinity >= 70 && rng() < 0.28) {
    return {
      id: `living_romance_marry__${encodeURIComponent(partner.id)}__${yr}`,
      title: `Proposal Under the Starlight: ${partner.name}`,
      category: 'personal',
      min_age: MIN_MARRIAGE_AGE,
      max_age: 55,
      force_sensitive_only: false,
      weight: 9,
      prompt: `On an observatory balcony above ${state.homeworld || 'Coruscant'}, ${partner.name} produces a hand-forged aurodium ring and asks you to bind your lives together.`,
      choices: [
        makePulseChoice(
          'lp_marry_yes',
          `Say Yes & Celebrate Together (-1,200 cr)`,
          `Friends and family toast late into the night as you and ${partner.name} wed!`,
          {
            credits_delta: -1200,
            stat_changes: { morale: 18, charisma: 3 },
            risk_hint: 'Marries partner',
          }
        ),
        makePulseChoice(
          'lp_marry_elopement',
          'Elope Quietly on a Luxury Shuttle',
          `Just the two of you, starlight, and vows spoken in peace—no banquet bill required.`,
          {
            stat_changes: { morale: 14 },
            risk_hint: 'Marries partner · Free',
          }
        ),
        makePulseChoice(
          'lp_marry_notyet',
          'Ask for More Time',
          `${partner.name} smiles bravely, though the evening feels noticeably quieter.`,
          { stat_changes: { morale: -4 } }
        ),
      ],
    };
  }

  // C. Single adult sparks romance with a close Friend, Admirer, or Coworker
  if (!spouse && !partner && state.age >= 20 && state.age <= 45) {
    const sparkTarget = rels.find(r => r.friendsOnlyWith !== state.id && canInvite(state, r));
    if (sparkTarget && rng() < 0.26) {
      return {
        id: `living_romance_spark__${encodeURIComponent(sparkTarget.id)}__${yr}`,
        title: `Unexpected Spark: ${sparkTarget.name}`,
        category: 'personal',
        min_age: MIN_MARRIAGE_AGE,
        max_age: 50,
        force_sensitive_only: false,
        weight: 9,
        prompt: `After sharing late-night Corellian noodles in the rain, ${sparkTarget.name} admits they have been hoping for something much deeper than friendship.`,
        choices: [
          makePulseChoice(
            'lp_spark_yes',
            `Begin a Romance with ${sparkTarget.name}`,
            `Electricity jumps between you—you leave the cafe hand in hand as partners!`,
            {
              stat_changes: { morale: 14, charisma: 2 },
              risk_hint: 'Becomes romantic Partner',
            }
          ),
          makePulseChoice(
            'lp_spark_friends',
            'Keep Things Warm & Friendly',
            `You smile gently and keep the friendship intact without awkwardness.`,
            { stat_changes: { morale: 3 } }
          ),
        ],
      };
    }
  }

  return null;
}

/**
 * 5. OUTRAGEOUS WILDCARD STAR WARS LIFE BEATS
 * 10 punchy, funny, unforgettable BitLife-energy Star Wars dilemmas filtered against seen chronicle titles.
 */
export function evaluateWildcardLifeEvent(
  state: CharacterState,
  _catalog: GameCatalog,
  rng: RngFn
): EventData | null {
  if (!state.alive || state.prison || state.age < ADULT_AGE) return null;
  const seen = getSeenTitles(state);
  const seenIds = getSeenIds(state);
  const world = state.homeworld || 'Coruscant';
  const scale = Math.max(1, Math.min(5, Math.round(Math.max(3000, state.credits) / 18000)));
  const checkBase = Math.min(62, 46 + Math.floor((state.age - 18) * 0.25));

  const beats: EventData[] = [
    {
      id: 'lp_wild_hutt',
      unique: true,
      title: 'Eccentric Hutt Baron’s Dinner Dare',
      category: 'personal',
      min_age: 18,
      max_age: 140,
      force_sensitive_only: false,
      weight: 9,
      prompt: `At a velvet sky-lounge on ${world}, a jovial Hutt art collector bets ${(4200 * scale).toLocaleString()} cr that you cannot eat an entire bowl of flaming Mustafar pepper-noodles without blinking.`,
      choices: [
        makePulseChoice('lp_wild_hutt_eat', `Take the Dare (+${(4200 * scale).toLocaleString()} cr)`, 'Your eyes water behind an iron poker face—the Hutt roars with delight and tosses you a heavy credit satchel!', {
          stat_check: { stat: 'combat', threshold: checkBase },
          credits_delta: 4200 * scale,
          stat_changes: { morale: 12, charisma: 3, health: -2 },
          failure_text: 'You cough fire halfway through—the table laughs and sends over soothing blue milk.',
          failure_stat_changes: { health: -4, morale: -5 },
          risk_hint: `Combat ${checkBase}+ · Big payout`,
        }),
        makePulseChoice('lp_wild_hutt_toast', 'Charm the Baron Into Buying Your Art Opinion', 'He loves your wit and tips you handsomely as his honorary guest.', {
          credits_delta: 1100 * scale,
          stat_changes: { charisma: 3, morale: 6 },
        }),
      ],
    },
    {
      id: 'lp_wild_auction',
      unique: true,
      title: 'Shady Core Antiques Blind Auction',
      category: 'personal',
      min_age: 18,
      max_age: 140,
      force_sensitive_only: false,
      weight: 9,
      prompt: `An auctioneer unveils a dusty Alderaanian cedar trunk confiscated from a bankrupt smuggler. Bidding stands at ${(1500 * scale).toLocaleString()} cr.`,
      choices: [
        makePulseChoice('lp_wild_auc_bid', `Outbid the Room (-${(1500 * scale).toLocaleString()} cr)`, `Inside lies a genuine pre-war holo-painting! Collectors wire you +${(6400 * scale).toLocaleString()} cr before midnight!`, {
          stat_check: { stat: 'intellect', threshold: checkBase + 4 },
          credits_delta: 4900 * scale,
          stat_changes: { intellect: 3, morale: 12 },
          failure_text: 'It is packed with expired ration cubes and three mismatched boots.',
          failure_credits_delta: -Math.min(Math.max(0, state.credits), 1500 * scale),
          failure_stat_changes: { morale: -6 },
          risk_hint: `Intellect ${checkBase + 4}+ · High upside`,
        }),
        makePulseChoice('lp_wild_auc_watch', 'Sip Free Champagne & Network', 'You walk out with two promising leads and zero lighter pockets.', {
          stat_changes: { charisma: 3, morale: 5 },
        }),
      ],
    },
    {
      id: 'lp_wild_wolf',
      unique: true,
      title: 'Neighbor’s Escaped Loth-Wolf',
      category: 'personal',
      min_age: 18,
      max_age: 140,
      force_sensitive_only: false,
      weight: 9,
      prompt: `You step onto your landing balcony to find a colossal silver-furred loth-wolf casually napping on your speeder hood.`,
      choices: [
        makePulseChoice('lp_wild_wolf_calm', 'Offer Smoked Bantha Strips & Calm It', 'The beast licks your hand and trots peacefully back to its relieved noble owner (+2,600 cr)!', {
          stat_check: { stat: 'charisma', threshold: checkBase },
          credits_delta: 2600 * scale,
          stat_changes: { charisma: 3, morale: 10 },
          failure_text: 'It yawns loudly, dents your speeder hood, and leaps gracefully onto the next roof.',
          failure_credits_delta: -Math.min(Math.max(0, state.credits), 450),
          failure_stat_changes: { morale: -4 },
          risk_hint: `Charisma ${checkBase}+ · Noble reward`,
        }),
        makePulseChoice('lp_wild_wolf_holo', 'Snap a Viral Holo-Selfie from Indoors', 'Half the sector shares your photo before lunch—instant local celebrity!', {
          credits_delta: 850,
          stat_changes: { charisma: 4, morale: 7 },
        }),
      ],
    },
    {
      id: 'lp_wild_probate',
      unique: true,
      title: 'Mystery Probate Droid from Chandrila',
      category: 'personal',
      min_age: 18,
      max_age: 140,
      force_sensitive_only: false,
      weight: 9,
      prompt: `A polished silver protocol droid bows at your door claiming an eccentric distant cousin left you an unclaimed vault—after a small verification test.`,
      choices: [
        makePulseChoice('lp_wild_prob_verify', 'Verify the Legal Cipher Properly', '100% genuine! The Chandrilan trust releases a crisp inheritance straight into your account!', {
          stat_check: { stat: 'intellect', threshold: checkBase + 2 },
          credits_delta: 5200 * scale,
          stat_changes: { intellect: 2, morale: 13 },
          failure_text: 'A clever phisher! You spot the fake seal just after paying a minor courier fee.',
          failure_credits_delta: -Math.min(Math.max(0, state.credits), 600),
          failure_stat_changes: { morale: -5 },
          risk_hint: `Intellect ${checkBase + 2}+ · Inheritance or scam`,
        }),
        makePulseChoice('lp_wild_prob_pass', 'Shut the Door Politely', 'Safe, peaceful, and zero legal headaches.', {
          stat_changes: { morale: 2 },
        }),
      ],
    },
    {
      id: 'lp_wild_tabloid',
      unique: true,
      title: 'Core Worlds Tabloid Rumor',
      category: 'personal',
      min_age: 18,
      max_age: 140,
      force_sensitive_only: false,
      weight: 9,
      prompt: `A gossip holo-rag runs a blurry photo claiming you were spotted dining secretly with a shadowy sector powerbroker!`,
      choices: [
        makePulseChoice('lp_wild_tab_spin', 'Lean Into the Mystery on Live HoloNet', 'Your deadpan smirk sends your mystique—and consulting offers—through the roof!', {
          stat_check: { stat: 'charisma', threshold: checkBase + 4 },
          credits_delta: 3400 * scale,
          stat_changes: { charisma: 5, morale: 10 },
          failure_text: 'The anchor trips you up with a sharp follow-up question, stinging your pride.',
          failure_stat_changes: { morale: -6, charisma: -1 },
          risk_hint: `Charisma ${checkBase + 4}+ · Fame boost`,
        }),
        makePulseChoice('lp_wild_tab_sue', 'File a Clean Retraction Demand (+1,400 cr)', 'The publisher settles quickly before morning edition.', {
          credits_delta: 1400 * scale,
          stat_changes: { morale: 5, intellect: 2 },
        }),
      ],
    },
    {
      id: 'lp_wild_gala',
      unique: true,
      title: 'Mistaken Identity at the Senatorial Gala',
      category: 'personal',
      min_age: 18,
      max_age: 140,
      force_sensitive_only: false,
      weight: 9,
      prompt: `Valets mistake you for a renowned Corellian shipping heir and usher you straight into the gold-robed VIP terrace.`,
      choices: [
        makePulseChoice('lp_wild_gala_bluff', 'Play the Part & Close a Deal', 'You mingle effortlessly with three magnates and leave with a real brokerage retainer!', {
          stat_check: { stat: 'charisma', threshold: checkBase + 6 },
          credits_delta: 4600 * scale,
          stat_changes: { charisma: 5, morale: 11 },
          failure_text: 'The real heir arrives mid-toast—security escorts you out with a grin and a story to tell.',
          failure_stat_changes: { morale: -4 },
          risk_hint: `Charisma ${checkBase + 6}+ · VIP windfall`,
        }),
        makePulseChoice('lp_wild_gala_honest', 'Correct the Valet with Graceful Humor', 'The gala host admires your honesty and invites you to stay anyway!', {
          stat_changes: { charisma: 3, morale: 7 },
          reputation_delta: { [state.factionId]: 4 },
        }),
      ],
    },
    {
      id: 'lp_wild_pod',
      unique: true,
      title: 'Crashed Smuggler Pod in Your Courtyard',
      category: 'underworld',
      min_age: 18,
      max_age: 140,
      force_sensitive_only: false,
      weight: 9,
      prompt: `At 3 a.m., a charred cargo jettison pod smashes through your patio pergola—humming with sealed coaxium vials inside.`,
      choices: [
        makePulseChoice('lp_wild_pod_fence', 'Fence the Unmarked Vials Quietly', 'A discreet broker pays top credit in unmarked ingots before sunrise!', {
          stat_check: { stat: 'intellect', threshold: checkBase + 4 },
          credits_delta: 5600 * scale,
          heat_delta: 6,
          stat_changes: { morale: 10, intellect: 2 },
          failure_text: 'A patrol scanner pings the coaxium—you dump the pod and pay a cleanup fine.',
          failure_credits_delta: -Math.min(Math.max(0, state.credits), 900),
          failure_stat_changes: { morale: -6 },
          risk_hint: `Intellect ${checkBase + 4}+ · +Heat · High cash`,
        }),
        makePulseChoice('lp_wild_pod_report', 'Turn It Over to Sector Patrol (+1,600 cr)', 'Officials award a clean civic bounty and boost your faction standing.', {
          credits_delta: 1600 * scale,
          stat_changes: { morale: 6 },
          reputation_delta: { [state.factionId]: 8 },
        }),
      ],
    },
    {
      id: 'lp_wild_droidtax',
      unique: true,
      title: 'Rogue Protocol Droid’s Tax Loophole',
      category: 'career',
      min_age: 18,
      max_age: 140,
      force_sensitive_only: false,
      weight: 9,
      prompt: `A jittery ex-Banking Clan accounting droid claims it spotted an untouched statutory rebate in your last five years of sector filings.`,
      choices: [
        makePulseChoice('lp_wild_tax_audit', 'Audit the Clause Yourself & File', 'Spot-on! The treasury wires a hefty statutory refund straight into your balance!', {
          stat_check: { stat: 'intellect', threshold: checkBase + 4 },
          credits_delta: 4400 * scale,
          stat_changes: { intellect: 4, morale: 10 },
          failure_text: 'The clause expired last decade—costing you a small filing penalty.',
          failure_credits_delta: -Math.min(Math.max(0, state.credits), 650),
          failure_stat_changes: { morale: -4 },
          risk_hint: `Intellect ${checkBase + 4}+ · Tax windfall`,
        }),
        makePulseChoice('lp_wild_tax_tip', 'Hire a Standard Licensed Clerk (+900 cr)', 'Modest refund, completely audit-proof.', {
          credits_delta: 900 * scale,
          stat_changes: { morale: 4 },
        }),
      ],
    },
  ];

  const unseen = beats.filter((b) => !seenIds.has(b.id) && !seenIds.has(`seen:${b.id}`) && !seen.has(b.title));
  if (unseen.length === 0) return null;
  return pick(unseen, rng);
}

/**
 * 6. POST-CHOICE RESOLVER FOR LIVING PULSE EVENTS
 * Executes actual career promotions, workplace rivalries, romantic sparks, weddings, and newborn heirs!
 */
export function applyLivingPulsePostChoice(
  state: CharacterState,
  eventId: string,
  choiceId: string,
  checkPassed: boolean,
  catalog: GameCatalog,
  rng: RngFn = Math.random
): CharacterState {
  if (!state.alive) return state;

  // A. Organic Career Entry or Promotion Acceptance
  if (
    (eventId.startsWith('living_career_promo__') &&
      (choiceId === 'lp_promo_accept' || choiceId === 'lp_promo_negotiate')) ||
    (eventId.startsWith('living_career_entry__') && choiceId === 'lp_entry_accept')
  ) {
    const parts = eventId.split('__');
    const targetJobId = decodeURIComponent(parts[1] ?? '');
    const targetJob = getJobById(catalog, targetJobId);
    if (!targetJob) return state;

    if (!checkPassed) {
      // Failed stat check on promotion review still awards +15 merit encouragement
      return {
        ...state,
        promotionMerit: clamp((state.promotionMerit ?? 0) + 15, 0, 100),
      };
    }

    const closedHistory = closeCurrentCareerEntry(state.careerHistory, state.currentYear);
    const nextHistory = [
      ...closedHistory,
      {
        jobId: targetJob.id,
        title: targetJob.title,
        factionId: targetJob.faction,
        rankTier: targetJob.rankTier,
        startYear: state.currentYear,
        endYear: null,
        yearsServed: 0,
        promoted: eventId.startsWith('living_career_promo__'),
      },
    ];

    const updatedRels = state.relationships.map((r) =>
      r.alive !== false && r.role === 'Boss'
        ? { ...r, affinity: clamp(r.affinity + 8, 0, 100) }
        : r
    );

    return {
      ...state,
      currentJobId: targetJob.id,
      yearsInCurrentJob: 0,
      promotionMerit: 10,
      highestRankTier: Math.max(state.highestRankTier ?? 1, targetJob.rankTier),
      careerHistory: nextHistory,
      relationships: updatedRels,
      chronicle: [
        {
          id: makeLogId('lp_promoted', state.currentYear, state.age, state.chronicle.length + 1),
          year: state.currentYear,
          age: state.age,
          type: 'career' as const,
          title: eventId.startsWith('living_career_promo__')
            ? `Promoted to ${targetJob.title} (Tier ${targetJob.rankTier})`
            : `Hired as ${targetJob.title}`,
          body: `Your career climbs to ${targetJob.title} at ${targetJob.salary.toLocaleString()} cr/yr.`,
        },
        ...state.chronicle,
      ].slice(0, 120),
    };
  }

  // B. Workplace Drama Resolution
  if (eventId.startsWith('living_career_drama__')) {
    const targetId = decodeURIComponent(eventId.split('__')[1] ?? '');
    if (choiceId === 'lp_drama_expose' && checkPassed) {
      return {
        ...state,
        promotionMerit: clamp((state.promotionMerit ?? 0) + 22, 0, 100),
        relationships: state.relationships.map((r) =>
          r.id === targetId ? { ...r, role: 'Rival', affinity: 18 } : r
        ),
      };
    }
    if (choiceId === 'lp_drama_confront' && checkPassed) {
      return {
        ...state,
        promotionMerit: clamp((state.promotionMerit ?? 0) + 12, 0, 100),
        relationships: state.relationships.map((r) =>
          r.id === targetId ? { ...r, affinity: clamp(r.affinity + 8, 0, 100) } : r
        ),
      };
    }
    return {
      ...state,
      promotionMerit: clamp((state.promotionMerit ?? 0) + 6, 0, 100),
    };
  }

  // Match the original full ID. Underscores survive encodeURIComponent,
  // so splitting on "__" can select the wrong person in imported saves.
  if (eventId.startsWith('living_romance_')) {
    const spark = eventId.startsWith('living_romance_spark__');
    const prefix = spark ? 'living_romance_spark__' : 'living_romance_marry__';
    const person = state.relationships.find(r =>
      eventId === prefix + encodeURIComponent(r.id) + '__' + state.currentYear);
    if (!person || !checkPassed || state.prison || state.age < MIN_MARRIAGE_AGE || !eligibleAdult(person)) return state;
    let changed: RelationshipRecord;
    if (spark) {
      if (!canInvite(state, person) || person.friendsOnlyWith === state.id) return state;
      if (choiceId === 'lp_spark_friends') changed = { ...person, friendsOnlyWith: state.id };
      else if (choiceId === 'lp_spark_yes') changed = { ...person, role: 'Partner', affinity: clamp(person.affinity + 18, 0, 100) };
      else return state;
    } else {
      if (person.role !== 'Partner' || !['lp_marry_yes', 'lp_marry_elopement'].includes(choiceId) ||
          state.relationships.some(r => r.alive !== false && (r.married || r.role === 'Spouse'))) return state;
      changed = { ...person, role: 'Spouse', married: true, affinity: clamp(person.affinity + 15, 0, 100) };
    }
    return { ...state, relationships: state.relationships.map(r => r === person ? changed : r) };
  }

  // E. Welcome Newborn Child
  if (eventId.startsWith('living_family_child__') && choiceId === 'lp_child_welcome') {
    const surname = state.dynastyName || extractDynastySurname(state.name);
    const childName = makeUniqueNpcName(state.relationships, rng, surname);
    const childRec: RelationshipRecord = {
      id: `rel_child_${state.currentYear}_${state.relationships.length}`,
      name: childName,
      role: 'Child',
      species: state.speciesName,
      speciesId: state.speciesId,
      affinity: 88,
      age: 0,
      birthYear: state.currentYear,
      isChild: true,
      alive: true,
      forceSensitive: Boolean(state.forceSensitive && rng() < 0.65),
      birthPlanetId: state.currentPlanetId,
      birthHomeworld: state.homeworld,
      currentPlanetId: state.currentPlanetId,
      currentHomeworld: state.homeworld,
      loreBio: `Born on ${state.homeworld} in Generation ${(state.generation ?? 1) + 1}.`,
    };
    return {
      ...state,
      relationships: [...state.relationships, childRec],
      chronicle: [
        {
          id: makeLogId('lp_birth', state.currentYear, state.age, state.chronicle.length + 1),
          year: state.currentYear,
          age: state.age,
          type: 'milestone' as const,
          title: `Heir Born: ${childName}`,
          body: `${childName} entered the galaxy on ${state.homeworld}—carrying House ${surname} forward!`,
        },
        ...state.chronicle,
      ].slice(0, 120),
    };
  }

  return state;
}

export interface QuickLifeActionResult {
  state: CharacterState;
  success: boolean;
  tone: 'confirm' | 'credits' | 'heal' | 'streak_up' | 'alert';
  message: string;
}

/**
 * 7. BITLIFE-SPEED ONE-TAP QUICK-LIFE ACTIONS (for QuickLifeStrip on LifeOverview)
 */
export function runQuickWorkOrStudy(
  state: CharacterState,
  catalog: GameCatalog,
  rng: RngFn = Math.random
): QuickLifeActionResult {
  if (!state.alive || state.prison) {
    return { state, success: false, tone: 'alert', message: 'Unavailable while detained.' };
  }
  const ap = spendActionPoint(state, 'quick:work_study');
  if (!ap.allowed) {
    return { state, success: false, tone: 'alert', message: 'Out of actions this year — tap Advance 1 Year!' };
  }
  const s = ap.state;

  if (s.age < ADULT_AGE) {
    const focusCombat = rng() < 0.35;
    const stipend = 90 + Math.floor(rng() * 110);
    const nextStats = {
      ...s.stats,
      intellect: clamp(s.stats.intellect + (focusCombat ? 1 : 3), 0, 100),
      combat: clamp(s.stats.combat + (focusCombat ? 3 : 0), 0, 100),
      morale: clamp(s.stats.morale + 3, 0, 100),
    };
    const msg = focusCombat
      ? `Sparring drill complete! +3 Combat, +1 Intellect, +${stipend} cr allowance.`
      : `Honor study sprint complete! +3 Intellect, +3 Morale, +${stipend} cr stipend.`;
    return {
      success: true,
      tone: 'confirm',
      message: msg,
      state: {
        ...s,
        credits: s.credits + stipend,
        peakCredits: Math.max(s.peakCredits, s.credits + stipend),
        stats: nextStats,
        chronicle: [
          {
            id: makeLogId('q_study', s.currentYear, s.age, s.chronicle.length + 1),
            year: s.currentYear,
            age: s.age,
            type: 'life' as const,
            title: focusCombat ? 'Quick Drill Sprint' : 'Focused Study Sprint',
            body: msg,
          },
          ...s.chronicle,
        ].slice(0, 120),
      },
    };
  }

  const job = getJobById(catalog, s.currentJobId);
  if (job) {
    const meritGain = 11 + Math.floor(rng() * 5);
    const overtimePay = Math.max(350, Math.round(job.salary * 0.09));
    const nextCredits = s.credits + overtimePay;
    const nextRels = s.relationships.map((r) =>
      r.alive !== false && r.role === 'Boss'
        ? { ...r, affinity: clamp(r.affinity + 5, 0, 100) }
        : r
    );
    const msg = `Worked overtime as ${job.title}: +${meritGain} Merit, +${overtimePay.toLocaleString()} cr, Boss impressed!`;
    return {
      success: true,
      tone: 'credits',
      message: msg,
      state: {
        ...s,
        credits: nextCredits,
        peakCredits: Math.max(s.peakCredits, nextCredits),
        promotionMerit: clamp((s.promotionMerit ?? 0) + meritGain, 0, 100),
        stats: {
          ...s.stats,
          intellect: clamp(s.stats.intellect + 1, 0, 100),
          morale: clamp(s.stats.morale - 2, 0, 100),
        },
        relationships: nextRels,
        chronicle: [
          {
            id: makeLogId('q_work', s.currentYear, s.age, s.chronicle.length + 1),
            year: s.currentYear,
            age: s.age,
            type: 'career' as const,
            title: `Extra Shift — ${job.title}`,
            body: msg,
          },
          ...s.chronicle,
        ].slice(0, 120),
      },
    };
  }

  const gigPay = 480 + Math.floor(rng() * 520);
  const nextCredits = s.credits + gigPay;
  const msg = `Completed a fast sector contract: +${gigPay.toLocaleString()} cr & +2 Intellect.`;
  return {
    success: true,
    tone: 'credits',
    message: msg,
    state: {
      ...s,
      credits: nextCredits,
      peakCredits: Math.max(s.peakCredits, nextCredits),
      stats: {
        ...s.stats,
        intellect: clamp(s.stats.intellect + 2, 0, 100),
        charisma: clamp(s.stats.charisma + 1, 0, 100),
      },
      chronicle: [
        {
          id: makeLogId('q_gig', s.currentYear, s.age, s.chronicle.length + 1),
          year: s.currentYear,
          age: s.age,
          type: 'career' as const,
          title: 'Freelance Sector Gig',
          body: msg,
        },
        ...s.chronicle,
      ].slice(0, 120),
    },
  };
}

export function runQuickSocialSpark(
  state: CharacterState,
  catalog: GameCatalog,
  rng: RngFn = Math.random,
  contactId?: string
): QuickLifeActionResult {
  const lock = socialLock(state);
  if (lock) return { state, success: false, tone: 'alert', message: lock };
  const living = state.relationships.filter(canVisit);
  const chosen = living.find(r => r.id === contactId);
  if (contactId !== undefined && !chosen) {
    return { state, success: false, tone: 'alert', message: 'This person is unavailable.' };
  }
  const ap = spendActionPoint(state, 'quick:social_spark');
  if (!ap.allowed) return { state, success: false, tone: 'alert', message: ap.message };
  const s = ap.state;

  // The original one-tap action can still introduce someone new.
  if (!chosen && (living.length < 4 || (living.length < 12 && rng() < 0.3))) {
    const era = getEraById(catalog, s.eraId) ?? catalog.eras[0];
    const sp = pick(era?.speciesPool ?? [{ name: 'Human', id: 'human' }], rng);
    const name = makeUniqueNpcName(s.relationships, rng);
    const role = s.age < ADULT_AGE ? 'Classmate' : rng() < 0.55 ? 'Admirer' : 'Friend';
    const rec: RelationshipRecord = {
      id: `rel_quick_${s.currentYear}_${s.relationships.length}`,
      name,
      role,
      species: sp.name,
      speciesId: sp.id,
      age: Math.max(s.age < ADULT_AGE ? 6 : 19, s.age + Math.floor(rng() * 5) - 2),
      affinity: 68,
      alive: true,
      loreBio: `Met during a spontaneous outing on ${s.homeworld}.`,
    };
    const newContact = startTie(s, rec);
    const start = newContact.closeTie;
    const msg = 'Met ' + name + ' (' + role + '). ' + (start ? tieStories[start.kind].opening : 'You spent the afternoon together.');
    return {
      success: true,
      tone: 'confirm',
      message: msg,
      state: {
        ...s,
        relationships: [...s.relationships, remember(s, newContact, msg)],
        stats: {
          ...s.stats,
          morale: clamp(s.stats.morale + 5, 0, 100),
          charisma: clamp(s.stats.charisma + 2, 0, 100),
        },
        chronicle: [
          {
            id: makeLogId('q_meet', s.currentYear, s.age, s.chronicle.length + 1),
            year: s.currentYear,
            age: s.age,
            type: 'life' as const,
            title: `Social Spark: ${name}`,
            body: msg,
          },
          ...s.chronicle,
        ].slice(0, 120),
      },
    };
  }

  // Friendship never silently commits either character to a romance.
  const target = chosen ?? pick(living, rng);
  const affinity = clamp(target.affinity + 11 + Math.floor(rng() * 6), 0, 100);
  const updated = startTie(s, { ...target, affinity });
  const opening = !memory(s, target) && updated.closeTie ? tieStories[updated.closeTie.kind].opening : '';
  const msg = [opening || 'You spent time with ' + target.name + '.', '+' + (affinity - target.affinity) + ' bond.'].join(' ');
  return {
    success: true, tone: 'confirm', message: msg,
    state: {
      ...s,
      relationships: s.relationships.map(r => r === target ? remember(s, updated, msg) : r),
      stats: {
        ...s.stats,
        morale: clamp(s.stats.morale + 6, 0, 100),
        charisma: clamp(s.stats.charisma + 1, 0, 100),
      },
      chronicle: [
        {
          id: makeLogId('q_social', s.currentYear, s.age, s.chronicle.length + 1),
          year: s.currentYear, age: s.age, type: 'life' as const,
          title: 'Quality time with ' + target.name, body: msg,
        },
        ...s.chronicle,
      ].slice(0, 120),
    },
  };
}

export function runQuickHustleOrPrank(
  state: CharacterState,
  rng: RngFn = Math.random
): QuickLifeActionResult {
  if (!state.alive || state.prison) {
    return { state, success: false, tone: 'alert', message: 'Unavailable while detained.' };
  }
  const ap = spendActionPoint(state, 'quick:hustle_prank');
  if (!ap.allowed) {
    return { state, success: false, tone: 'alert', message: 'Out of actions this year — tap Advance 1 Year!' };
  }
  const s = ap.state;

  if (s.age < ADULT_AGE) {
    const won = rng() < 0.72;
    const loot = 140 + Math.floor(rng() * 140);
    const msg = won
      ? `Pulled off a legendary academy prank! +8 Morale, +2 Charisma, +${loot} cr dare payout.`
      : `Caught mid-prank by a hover-prefect! −4 Morale, funny story for the table.`;
    return {
      success: true,
      tone: won ? 'streak_up' : 'alert',
      message: msg,
      state: {
        ...s,
        credits: won ? s.credits + loot : s.credits,
        peakCredits: Math.max(s.peakCredits, won ? s.credits + loot : s.credits),
        stats: {
          ...s.stats,
          morale: clamp(s.stats.morale + (won ? 8 : -4), 0, 100),
          charisma: clamp(s.stats.charisma + (won ? 2 : 0), 0, 100),
        },
        chronicle: [
          {
            id: makeLogId('q_prank', s.currentYear, s.age, s.chronicle.length + 1),
            year: s.currentYear,
            age: s.age,
            type: 'life' as const,
            title: won ? 'Academy Prank Legend' : 'Prank Busted!',
            body: msg,
          },
          ...s.chronicle,
        ].slice(0, 120),
      },
    };
  }

  const m = getMomentumState(s);
  const mult = getStreakTierInfo(m.streak).multiplier;
  const won = rng() < 0.68;

  if (won) {
    const base = 650 + Math.floor(rng() * 1850);
    const payout = Math.round(base * mult);
    const nextCredits = s.credits + payout;
    const nextStreak = m.streak + 1;
    const msg = `Quick Side Hustle paid off! +${payout.toLocaleString()} cr (${mult.toFixed(2)}x) · Streak x${nextStreak}!`;
    return {
      success: true,
      tone: 'streak_up',
      message: msg,
      state: {
        ...s,
        credits: nextCredits,
        peakCredits: Math.max(s.peakCredits, nextCredits),
        stats: {
          ...s.stats,
          morale: clamp(s.stats.morale + 5, 0, 100),
        },
        momentum: {
          ...m,
          streak: nextStreak,
          bestStreak: Math.max(m.bestStreak, nextStreak),
        },
        chronicle: [
          {
            id: makeLogId('q_hustle_w', s.currentYear, s.age, s.chronicle.length + 1),
            year: s.currentYear,
            age: s.age,
            type: 'life' as const,
            title: 'Side Hustle Score',
            body: msg,
          },
          ...s.chronicle,
        ].slice(0, 120),
      },
    };
  }

  const fine = Math.min(Math.max(0, s.credits), 320);
  const nextHeat = clamp((s.galactic_heat ?? 0) + 4, 0, 100);
  const msg = `Side hustle hit customs static (−${fine.toLocaleString()} cr, +4 Heat). Better luck next pull!`;
  return {
    success: true,
    tone: 'alert',
    message: msg,
    state: {
      ...s,
      credits: s.credits - fine,
      galactic_heat: nextHeat,
      stats: {
        ...s.stats,
        morale: clamp(s.stats.morale - 3, 0, 100),
      },
      chronicle: [
        {
          id: makeLogId('q_hustle_l', s.currentYear, s.age, s.chronicle.length + 1),
          year: s.currentYear,
          age: s.age,
          type: 'warning' as const,
          title: 'Hustle Snag',
          body: msg,
        },
        ...s.chronicle,
      ].slice(0, 120),
    },
  };
}

export function runQuickMedBayCheckup(state: CharacterState): QuickLifeActionResult {
  if (!state.alive || state.prison) {
    return { state, success: false, tone: 'alert', message: 'Unavailable while detained.' };
  }
  const ap = spendActionPoint(state, 'quick:medbay');
  if (!ap.allowed) {
    return { state, success: false, tone: 'alert', message: 'Out of actions this year — tap Advance 1 Year!' };
  }
  const s = ap.state;
  const cost = s.age < ADULT_AGE || s.credits < 200 ? 0 : Math.min(450, Math.round(s.credits * 0.06));
  const nextHealth = clamp(s.stats.health + 16, 0, 100);
  const nextMorale = clamp(s.stats.morale + 5, 0, 100);
  const existingIllnesses = s.deepLife?.activeIllnesses ?? [];
  const curedOne = existingIllnesses.length > 0 ? existingIllnesses[0].name : null;
  const nextDeepLife =
    curedOne && s.deepLife
      ? {
          ...s.deepLife,
          activeIllnesses: existingIllnesses.slice(1),
        }
      : s.deepLife;

  const msg = curedOne
    ? `Med-Bay flush cured ${curedOne}! Health → ${nextHealth}, Morale → ${nextMorale}${cost > 0 ? ` (−${cost} cr)` : ' (Free)'}.`
    : `Quick Med-Bay tune-up complete! Health → ${nextHealth}, Morale → ${nextMorale}${cost > 0 ? ` (−${cost} cr)` : ' (Free)'}.`;

  return {
    success: true,
    tone: 'heal',
    message: msg,
    state: {
      ...s,
      credits: s.credits - cost,
      stats: {
        ...s.stats,
        health: nextHealth,
        morale: nextMorale,
      },
      ...(nextDeepLife ? { deepLife: nextDeepLife } : {}),
      chronicle: [
        {
          id: makeLogId('q_med', s.currentYear, s.age, s.chronicle.length + 1),
          year: s.currentYear,
          age: s.age,
          type: 'life' as const,
          title: curedOne ? `Cured: ${curedOne}` : 'Quick Med-Bay Checkup',
          body: msg,
        },
        ...s.chronicle,
      ].slice(0, 120),
    },
  };
}
