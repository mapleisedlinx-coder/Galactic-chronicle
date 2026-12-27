import { ADULT_AGE } from '../../enginePrimitives';
import type { RngFn } from '../../enginePrimitives';
import type { CharacterState, EventData, GameCatalog } from '../../types';
import { pick, getSeenTitles, getSeenIds, makePulseChoice } from './choices';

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
