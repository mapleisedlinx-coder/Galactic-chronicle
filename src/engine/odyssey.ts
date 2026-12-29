import { checkSoloTravelAccess } from './ageAndRoleGates';
import { prependChronicle } from './chronicle/entries';
import type { CharacterState as Life, GameCatalog } from './types';
import { spendActionPoint } from './actionPoints';
import { adventureBlocked } from './adventureAvailability';
import { makeUniqueChronicleId } from './chronicleIds';

type Pair<T> = readonly [T, T];
type Stop = {
  id: string;
  title: string;
  scene: string;
  lead?: Pair<string>;
  choices: Pair<string>;
  replies: Pair<string>;
};
type Story = {
  title: string;
  stat: 'charisma' | 'intellect' | 'morale';
  ends: Pair<string>;
  stops: readonly [Stop, Stop, Stop];
};
export const journeys: readonly Story[] = [
  {
    title: 'Night Radio',
    stat: 'charisma',
    ends: [
      'Open frequency · Every rooftop has a voice.',
      'Prime time · Your little show goes into syndication.',
    ],
    stops: [
      {
        id: 'coruscant',
        title: 'The midnight slot',
        scene:
          'The last commuter train leaves at midnight. In the empty station, a tiny radio booth has one hour of power left. Who goes on air?',
        choices: ['Hand the mic to the night shift', 'Take a sponsor’s jingle'],
        replies: [
          'A cleaner sings a verse about a field of gold. A farmer calls in from Lothal with the missing chorus.',
          'A grain merchant buys the whole hour. In the hiss behind his advert, you hear someone singing.',
        ],
      },
      {
        id: 'lothal',
        title: 'The lost chorus',
        lead: [
          'The farmer knows the cleaner by her singing voice.',
          'The merchant’s backing singer is a farmer who never got paid.',
        ],
        scene: 'You record her chorus among the grain towers. A producer wants the only master.',
        choices: ['Give her the recording', 'License the master'],
        replies: [
          'She sends copies to a hundred cousins. One plays it over a cloud port loudspeaker.',
          'The new single plays in every lift on Bespin. You get a backstage pass.',
        ],
      },
      {
        id: 'bespin',
        title: 'Above the clouds',
        lead: [
          'A hundred voices are waiting on the public band.',
          'A producer has booked the highest stage in the city.',
        ],
        scene: 'The farmer steps up to sing. The storm below is about to swallow the relay.',
        choices: ['Link the crowd’s receivers', 'Rent the studio uplink'],
        replies: [
          'The chorus leaps from balcony to balcony. In a station far away, a cleaner takes the last verse.',
          'A perfect take, pressed onto a thousand gold discs. The first goes to the midnight booth.',
        ],
      },
    ],
  },
  {
    title: 'Seed Vault',
    stat: 'intellect',
    ends: [
      'Common garden · The vault belongs to the growers.',
      'Glass empire · Your nursery opens in twelve ports.',
    ],
    stops: [
      {
        id: 'naboo',
        title: 'A flower under glass',
        scene:
          'A lakeside greenhouse is closing. Its last blue lilies only bloom in salt rain. Their keeper asks where the seeds will sleep.',
        choices: ['Build a public seed library', 'Sign a nursery contract'],
        replies: [
          'A young reader draws a map to a garden built over the waves.',
          'The nursery ships a prototype floating planter to Kamino.',
        ],
      },
      {
        id: 'kamino',
        title: 'Rain test',
        lead: [
          'The hand-drawn map leads to a raft of school desks.',
          'Your prototype has drifted under a research platform.',
        ],
        scene: 'Too much salt is burning the shoots. The next squall is six minutes away.',
        choices: ['Teach the crew to filter rain', 'Test a patented shield'],
        replies: [
          'The crew makes a sieve of old nets. A tiny spiral of roots curls around the mesh.',
          'The shield holds. The first bud opens under a company seal.',
        ],
      },
      {
        id: 'mon_cala',
        title: 'The floating orchard',
        lead: [
          'Fishers are already weaving new nets for the lilies.',
          'The shield maker sends a fleet of glass barges.',
        ],
        scene: 'The tide turns blue with pollen. Only one sheltered cove can hold the new garden.',
        choices: ['Plant beside the school', 'Open a floating conservatory'],
        replies: [
          'Children count the petals each morning. No two flowers have the same number.',
          'Visitors book a year ahead to see the cove turn blue at dusk.',
        ],
      },
    ],
  },
  {
    title: 'Last Delivery',
    stat: 'morale',
    ends: [
      'Homebound · A missing crew finds its way back.',
      'Salvage rights · A scrapyard becomes a museum.',
    ],
    stops: [
      {
        id: 'tatooine',
        title: 'Postage due',
        scene:
          'A courier bike lies buried under the dunes. Inside its pannier is a bundle of letters addressed to a ship scrapped thirty years ago.',
        choices: ['Trace the return addresses', 'Sell the bike to a collector'],
        replies: [
          'A mechanic on Corellia recognizes the handwriting. She still has a key.',
          'A collector finds a yard number under the rust and points you toward the docks.',
        ],
      },
      {
        id: 'corellia',
        title: 'Dry dock seven',
        lead: [
          'The key opens a locker full of crew photos.',
          'The yard number matches a sealed crate of cabin doors.',
        ],
        scene:
          'Every door bears the same scratched coordinates. One tug is leaving for the ice fields.',
        choices: ['Ask the old crew aboard', 'Charter the tug for salvage'],
        replies: [
          'The retired pilot spots a familiar ridge before the scanners do.',
          'Your crane pulls a whole mail room out of the ice.',
        ],
      },
      {
        id: 'hoth',
        title: 'Forwarding address',
        lead: [
          'The pilot remembers the code for the frozen hatch.',
          'The thawing mail sorter rattles back to life.',
        ],
        scene:
          'You find the undelivered replies. Each envelope has a tiny window cut to the shape of a star.',
        choices: ['Finish the mail run', 'Curate the ship’s last voyage'],
        replies: [
          'At the last house, someone has left the porch light on for thirty years.',
          'Visitors hold the envelopes up to the light. Together the stars make a map home.',
        ],
      },
    ],
  },
];

export interface Postcard {
  id: string;
  choice: 0 | 1;
  year: number;
  author: string;
}
export type Odyssey = Postcard[];
export function cardsFor(cards: Odyssey = [], story: Story) {
  return story.stops.flatMap((stop) => cards.filter((card) => card.id === stop.id));
}
export function restoreOdyssey(raw: unknown): Odyssey | undefined {
  if (!Array.isArray(raw)) return;
  const cards: Odyssey = [];
  for (const c of raw) {
    if (
      !c ||
      (c.choice !== 0 && c.choice !== 1) ||
      !Number.isSafeInteger(c.year) ||
      typeof c.author !== 'string'
    )
      continue;
    if (
      journeys.some(
        (j) => j.stops[cardsFor(cards, j).length]?.id === c.id && typeof c.id === 'string',
      )
    )
      cards.push({ id: c.id, choice: c.choice, year: c.year, author: c.author.slice(0, 100) });
  }
  return cards.length ? cards : undefined;
}
export function ending(story: Story, cards: Odyssey) {
  return cards.length === 3
    ? story.ends[cards.filter((c) => c.choice === 1).length >= 2 ? 1 : 0]
    : undefined;
}
export function fareDiscount(cards?: Odyssey) {
  return cards ? 5 * journeys.filter((j) => cardsFor(cards, j).length === 3).length : 0;
}
export function passport(s: Life, c: GameCatalog) {
  const seen = new Set([
    s.currentPlanetId,
    s.birthPlanetId,
    ...(s.expansionState?.visitedPlanetIds ?? []),
    ...(s.expansionState?.travelHistory ?? []).map((x) => x.planetId),
    ...Object.values(s.worldStory?.worldRecords ?? {})
      .filter((x) => x.visits > 0)
      .map((x) => x.planetId),
  ]);
  return c.planets.filter((p) => seen.has(p.id));
}
export function nextJourney(s: Life) {
  const cards = s.odyssey ?? [];
  const available = journeys.filter((j) => cardsFor(cards, j).length < 3);
  return (
    available.find((j) => j.stops[cardsFor(cards, j).length].id === s.currentPlanetId) ??
    available.find((j) => j.stops.some((stop) => stop.id === cards.at(-1)?.id)) ??
    available.find((j) => cardsFor(cards, j).length > 0) ??
    available[0]
  );
}
export function voyageLock(s: Life) {
  const age=checkSoloTravelAccess(s.age);
  if(!age.allowed)return age.reason??'Solo travel is not available yet.'
  if (adventureBlocked(s) || s.frontier?.pendingTransit)
    return 'Finish pending decisions or leave detention first.';
}
export function postcardLock(s: Life) {
  return (
    voyageLock(s) ??
    (!s.sandboxRules?.unlimitedActions && s.actionsRemaining < 1
      ? 'One action needed. Age up to continue.'
      : undefined)
  );
}
export function writePostcard(s: Life, id: string, choice: 0 | 1): Life {
  if (postcardLock(s) || id !== s.currentPlanetId || (choice !== 0 && choice !== 1)) return s;
  const story = journeys.find((j) => j.stops[cardsFor(s.odyssey, j).length]?.id === id);
  if (!story) return s;
  const previous = cardsFor(s.odyssey, story);
  const stop = story.stops[previous.length];
  const ap = spendActionPoint(s, 'odyssey');
  if (!ap.allowed) return s;
  const card = { id, choice, year: s.currentYear, author: s.name };
  const finale = ending(story, [...previous, card]);
  const credits = s.credits + (choice ? 1100 : 450);
  const stats = { ...s.stats };
  if (!choice) stats[story.stat] = Math.min(100, stats[story.stat] + 4);
  return {
    ...ap.state,
    stats,
    credits,
    peakCredits: Math.max(s.peakCredits ?? 0, credits),
    odyssey: [...(s.odyssey ?? []), card],
    chronicle: prependChronicle({
        id: makeUniqueChronicleId('odyssey', s.currentYear, s.chronicle, s.age),
        type: 'life' as const,
        year: s.currentYear,
        age: s.age,
        title: story.title + ' · ' + stop.title,
        body:
          stop.choices[choice] +
          '. ' +
          stop.replies[choice] +
          (finale ? ' ' + finale + ' Permanent 5% travel discount earned.' : ''),
      }, s.chronicle),
  };
}
