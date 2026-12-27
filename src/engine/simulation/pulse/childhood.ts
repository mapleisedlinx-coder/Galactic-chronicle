import type { RngFn } from '../../enginePrimitives';
import type { CharacterState, EventData, GameCatalog } from '../../types';
import { pick, getSeenTitles, getSeenIds, makePulseChoice } from './choices';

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
