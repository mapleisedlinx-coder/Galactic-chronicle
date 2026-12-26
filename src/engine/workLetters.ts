import type { WorkplaceArcId, WorkplaceReputationStyle } from './workplaceStories';
import type { Site } from './commonGround';

type Option = [answer: string, ending: string];
type Letter = {
  title: string;
  problem: string;
  site: Site;
  fee: number;
  crew: Option;
  deal: Option;
  // Each story has three possible reputations, fixed by its original decision.
  byName: Partial<Record<WorkplaceReputationStyle, Option>>;
};

export const workLetters: Record<WorkplaceArcId, Letter> = {
  credit_theft: {
    title: 'The fourth signature',
    problem: 'Your old dispatch plan is now a rescue drill. Three officers appear in the credits. The cadet who plotted the safe approach is missing.',
    site: 'school', fee: 650,
    crew: ['Rebuild the route with the cadet', 'The cadet lands a trainer in the dark. The academy adds a fourth signature.'],
    deal: ['License the three-name edition', 'You take the licensing fee. The cadet starts handing out a corrected edition at the gate.'],
    byName: {
      Cutthroat: ['Threaten to withdraw the flight clearance', 'The officers surrender their bylines before the morning launch. The cadet gets sole credit.'],
      'Team Player': ['Invite all four to teach the first class', 'Three officers sit in the back row while the cadet draws a safer turn.'],
      Principled: ['Unseal the original flight log', 'One voice on the recorder calls every turn. The cadet’s name goes on the cover.'],
    },
  },
  midnight_audit: {
    title: 'Cargo with no destination',
    problem: 'A pallet from the audited shift has turned up in cold storage. It holds six crates of seedlings and a delivery address buried under a new landing pad.',
    site: 'freight', fee: 540,
    crew: ['Trace the old addresses door to door', 'Six families find a green shoot waiting at their new front doors.'],
    deal: ['Accept the port auction bid', 'A resort buys the lot. The families recognize their orchard in a travel advert.'],
    byName: {
      'High-Flyer': ['Pitch a rooftop orchard to the port', 'The first crop grows right over the gate where the crates went missing.'],
      'Team Player': ['Call in the night shift for a potting day', 'By sunrise the empty crew lounge looks like a forest.'],
      Principled: ['Reopen the relocation register', 'The port issues new deeds with a plot for every crate.'],
    },
  },
  mentor_wing: {
    title: 'A seat by the window',
    problem: 'The training board kept one seat for a walk-in applicant. A mechanic has rebuilt the simulator twice but has no certificate to show the panel.',
    site: 'school', fee: 760,
    crew: ['Coach the mechanic through a live trial', 'The examiner cuts the power. The mechanic lands on the emergency cells they installed.'],
    deal: ['Take a fee to recruit a certified pilot', 'The pilot passes easily. The mechanic packs up a toolbox and walks across the runway to a rival school.'],
    byName: {
      'High-Flyer': ['Stake your own qualification on the trial', 'The two of you pass in a single cockpit with one working display.'],
      'Team Player': ['Give the maintenance crew a vote', 'Every toolbox has a ballot tucked inside. The mechanic wins the seat.'],
      Principled: ['Require a blind practical exam', 'Candidate Seven tops the board. There is grease on the answer sheet.'],
    },
  },
  crew_pact: {
    title: 'The last bunk',
    problem: 'A rescue crew comes off a double watch. Their old shift agreement provides one quiet bunk for eight exhausted workers. A contractor wants the room for storage.',
    site: 'clinic', fee: 600,
    crew: ['Convert a ward into a rest room', 'All eight wake to the smell of fresh bread. A crew member has left you the last warm roll.'],
    deal: ['Take the storage contractor’s offer', 'The bunk disappears behind a wall of spare filters. The crew sleeps in the waiting room.'],
    byName: {
      Principled: ['Invoke the signed rest clause', 'Eight new bunks arrive, each stamped with the number of the old agreement.'],
      'Team Player': ['Arrange a bunk exchange with day crews', 'The two shifts trade keys each morning and start leaving notes on the pillows.'],
      Cutthroat: ['Threaten to ground the contractor’s shuttles', 'The contractor opens a private dormitory before a single shuttle misses its slot.'],
    },
  },
  rival_wager: {
    title: 'Dead heat',
    problem: 'Two pilots tie in the senior trial. The old scoring system ignores a detour one took to tow a stranded tug. A sponsor offers to settle the result.',
    site: 'freight', fee: 850,
    crew: ['Track down the tug and replay the tow', 'Both pilots take the tug crew on their victory lap. The judges split the purse.'],
    deal: ['Let the sponsor name a winner', 'The winner poses beside a brand-new engine. The other pilot quietly returns the medal.'],
    byName: {
      'High-Flyer': ['Fly the trial yourself with a tow cable', 'Your run sets a rescue time that every future pilot has to beat.'],
      'Team Player': ['Enter both pilots as a relief team', 'They take turns flying lead. Neither loses a ship all season.'],
      Cutthroat: ['Challenge the judges on their own rulebook', 'A forgotten rescue clause overturns the scoreboard in front of the entire gallery.'],
    },
  },
  whistleblower_ledger: {
    title: 'A light behind the wall',
    problem: 'A maintenance team has found a second bypass beside a clinic air pump. The last inspection bears the seal from your old safety file.',
    site: 'clinic', fee: 720,
    crew: ['Stand watch through the pump replacement', 'The ward never loses pressure. A child sleeps through the whole repair.'],
    deal: ['Sell the inspection rights to the vendor', 'The vendor replaces the pump quietly. Its public report still says the fault never existed.'],
    byName: {
      Principled: ['Send the serial numbers to every ward', 'Three other clinics catch the same defect before their pumps fail.'],
      'Team Player': ['Put patients and mechanics on the safety board', 'The first change is a warning light that can be seen from every bed.'],
      Cutthroat: ['Use the sealed file to force a fleet recall', 'The vendor recalls every pump. Its lawyers start asking who broke the seal.'],
    },
  },
};
