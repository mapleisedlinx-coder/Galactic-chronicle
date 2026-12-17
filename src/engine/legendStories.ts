import type { CharacterState as Life } from './types';

// These keys, rather than positions in the list, are part of the save format.
export const stories = {
  table: {
    title: 'The midnight kitchen',
    goal: 'Feed the night shift',
    field: 'Home',
    color: '#ffad7f',
    pitch:
      'The cook sold her last pan today. I want to reopen the kitchen at midnight, when the port workers get off shift.',
    start: 'Serve the first meal',
    setback:
      'A hotel wants the whole dining room for paying guests. Outside, twelve workers are still waiting for a seat.',
    stand: 'Keep a table for the night shift',
    sell: 'Lease the dining room',
    win: 'The cook comes back with a pan under each arm. There is always a seat for you.',
    loss: 'The door gets a velvet rope. The workers eat on the steps.',
    alone: 'A soup cart opens on the night platform. The line wraps around the station.',
    echo: 'Someone has scratched your usual order into the counter.',
    revenge: 'The kitchen crew put your contract on the menu under “price of a friend”.',
    perk: '+4 morale whenever you keep a promise in Letters',
  },
  voice: {
    title: 'The last frequency',
    goal: 'Give the district a voice',
    field: 'Community',
    color: '#e5b1f9',
    pitch:
      'A little girl called the weather station to ask if anyone heard her singing. I want to give this district its own radio hour.',
    start: 'String an aerial',
    setback:
      'A music label wants the frequency. They will keep the singer, but the neighbors lose their hour.',
    stand: 'Keep the microphone open',
    sell: 'Sign over the frequency',
    win: 'The girl sings first. From three streets away you hear a hundred voices join in.',
    loss: 'A polished recording plays every morning. Nobody can phone in anymore.',
    alone:
      'The neighbors hang loudspeakers between balconies and make a radio station of their own.',
    echo: 'Your old sound check becomes the opening jingle. You still sing a little flat.',
    revenge: 'A live caller reads out the fine print. You can hear the audience go quiet.',
    perk: '+3 morale when you send a kind note in Letters',
  },
  rescue: {
    title: 'A light in the fog',
    goal: 'Bring every patrol home',
    field: 'Service',
    color: '#ffb489',
    pitch:
      'We lost a patrol within sight of the hangar. The storm wiped out the instruments. I want a chain of lamps a pilot can follow home.',
    start: 'Test the landing lights',
    setback:
      'Command will pay for the lamps if only its own pilots get the approach codes. A civilian ferry is already circling.',
    stand: 'Broadcast a public approach',
    sell: 'Give command exclusive rights',
    win: 'The ferry lands first. Its pilot walks the lamp line, shaking every hand.',
    loss: 'Military pilots land on time. The ferry turns back with a cabin full of families.',
    alone: 'A handful of pilots take turns guiding lost ships by voice.',
    echo: 'The academy now makes every cadet land by lamplight.',
    revenge:
      'A pilot plays the ferry recording at a public inquiry. Your signature is on the order.',
    perk: '+2 promotion merit on each military assignment',
  },
  map: {
    title: 'The missing horizon',
    goal: 'Chart the silent stars',
    field: 'Exploration',
    color: '#96e7e0',
    pitch:
      'Our maps end at a strip of blank sky. My receiver picks up a bell out there every dawn. I want to know who rings it.',
    start: 'Take the dawn watch',
    setback:
      'A survey guild offers to buy the coordinates. The signal contains the names of families waiting for a ride home.',
    stand: 'Publish the route',
    sell: 'Auction the coordinates',
    win: 'The bell is a dinner call. The first rescue boat arrives in time to share the meal.',
    loss: 'The guild marks the route private. Every returning family has to pay.',
    alone: 'A handwritten map travels from pilot to pilot in the margins of old flight logs.',
    echo: 'A new star on the public chart carries the name of the first passenger home.',
    revenge: 'The families print your bill of sale on every departure board.',
    perk: '+300 cr when solving a Farshore mystery',
  },
  forge: {
    title: 'The borrowed workshop',
    goal: 'Train the next generation',
    field: 'Salvage',
    color: '#ffba81',
    pitch:
      'Apprentices are taking broken engines home to learn on. I found an empty bay where we could lend them tools.',
    start: 'Rebuild the first engine',
    setback:
      'A scrap dealer claims the equipment. They offer to forget the debt if they can strip the workshop tonight.',
    stand: 'Put the tools in a trust',
    sell: 'Sell the equipment',
    win: 'The first apprentice comes back as an instructor, carrying a pocketful of spare keys.',
    loss: 'By dawn the bay is empty. On the floor, chalk outlines show where the tools used to hang.',
    alone: 'An apprentice bolts a workbench to a cart and takes lessons door to door.',
    echo: 'A crate of precision parts arrives. Each piece bears a different apprentice’s mark.',
    revenge: 'The apprentices project footage of the sale onto the empty workshop wall.',
    perk: '+1 durasteel when solving a Farshore mystery',
  },
  route: {
    title: 'The two shores',
    goal: 'Reopen a cargo route',
    field: 'Trade',
    color: '#8eceff',
    pitch:
      'My first job was carrying parcels across the strait. These days it takes a week to send medicine to the other shore. I found our old ferry.',
    start: 'Patch the hull',
    setback:
      'A freight cartel offers to buy every crossing. The clinic has a box of medicine on the dock and no ticket.',
    stand: 'Reserve a public crossing',
    sell: 'Hand over the timetable',
    win: 'The ferry returns with a deck full of empty medicine boxes and fresh bread.',
    loss: 'The timetable fills up with private charters. The clinic goes back to the long road.',
    alone: 'Fishers agree to take one parcel each. The first box gets across before lunch.',
    echo: 'A child draws the ferry on a postage stamp. It becomes the mark of the new route.',
    revenge: 'Dock workers read the names of every buyer on the pier. Yours comes first.',
    perk: 'Save up to 60 cr on each Trade Winds freight fee',
  },
  press: {
    title: 'The open ledger',
    goal: 'Expose a rigged election',
    field: 'Business',
    color: '#a6d7ff',
    pitch:
      'Every company on the council shortlist shares the same address. I want to print the records before the next vote.',
    start: 'Check the signatures',
    setback:
      'The council offers to fund the paper if the addresses disappear. The printer is asking which edition to run.',
    stand: 'Print the records',
    sell: 'Suppress the evidence',
    win: 'The second ballot is held in the market square. Small firms win their first contracts.',
    loss: 'The paper gets a new office. The same five names win every tender.',
    alone: 'An anonymous stack of receipts turns up on the public noticeboard.',
    echo: 'Every contract is now read aloud before the vote. It takes all afternoon.',
    revenge: 'A second edition surfaces. This one lists what the council paid you.',
    perk: 'Raise the ceiling on company bids by up to 200 cr',
  },
  garden: {
    title: 'A garden under glass',
    goal: 'Grow a frontier orchard',
    field: 'Outposts',
    color: '#9bedd0',
    pitch:
      'Every child in the habitat can draw an apple. None has ever tasted one. There is room for a tiny orchard under the dome.',
    start: 'Plant the first row',
    setback:
      'The water board plans to divert the pumps to a private estate. They offer a settlement for the saplings.',
    stand: 'Give families water rights',
    sell: 'Sign away the pumps',
    win: 'The first apple is cut into sixteen pieces. Each child gets a slice and a seed.',
    loss: 'The estate gets a fountain. Under the dome, children collect the last dry leaves.',
    alone: 'The families collect condensation in jars and raise one stubborn tree.',
    echo: 'A frontier school mails you a seedling wrapped in a hand-drawn map.',
    revenge: 'The children grow up knowing exactly whose name is on the water deed.',
    perk: 'Free Farshore council replies welcome 20 residents instead of 10',
  },
} as const;
export type Dream = keyof typeof stories;
export const dreams = Object.keys(stories) as Dream[];
export const temperaments = ['Loyal', 'Independent', 'Ambitious'] as const;
export type Opening = 'work' | 'sponsor' | 'listen';
export type Ending = 'community' | 'partners' | 'independent' | 'sold' | 'repaired' | 'lost';
export type Lead = {
  id: string;
  name: string;
  role: string;
  dream: Dream;
  temper: number;
  started: number;
  opening: Opening;
  goalAge?: number;
};
export type Chapter = Lead & {
  ended: number;
  ending: Ending;
  owner: string;
  ally?: string;
  allyId?: string;
  allyRole?: string;
  echoed?: boolean;
  delegated?: boolean;
  favorUsed?: boolean;
};
export interface Legends {
  active?: Lead;
  history: Chapter[];
  inherited: Chapter[];
  rapport: Record<string, number>;
}
export const emptyLegends = (): Legends => ({ history: [], inherited: [], rapport: {} });
export const success = (c: Chapter) =>
  c.ending === 'community' || c.ending === 'partners' || c.ending === 'repaired';
export function earned(s: Life | undefined, key: Dream) {
  const l = s?.legends;
  return !!l && [...l.history, ...l.inherited].some((c) => c.dream === key && success(c));
}
export const endings: Record<Ending, string> = {
  community: 'Community project',
  partners: 'Partners',
  independent: 'On their own',
  sold: 'Betrayed',
  repaired: 'Made amends',
  lost: 'Parted ways',
};
export function epilogue(c: Chapter) {
  const d = stories[c.dream];
  switch (c.ending) {
    case 'community':
      return opportunities[c.dream].outcome;
    case 'partners':
      return d.win;
    case 'sold':
      return d.loss;
    case 'independent':
      return d.alone;
    case 'repaired':
      return 'You gave back your fee and rebuilt what was lost. ' + d.win;
    case 'lost':
      return 'You lost contact before the work was finished. The unfinished plans stay with your family.';
  }
}

// Each objective corresponds to a successful action in its own game system.
export const opportunities = {
  table: {
    route: 'letters',
    objective: 'Keep a promise in Letters. You can make it this year and meet next year.',
    choice: 'Let the night shift run the kitchen',
    outcome:
      'Your guest brings twelve friends, each with a pot from home. They start a night kitchen in the freight hall. The first key is yours.',
    echo: 'The kitchen has grown into three halls. Each new cook signs the handle of the first pot.',
  },
  voice: {
    route: 'letters',
    objective: 'Send a kind note in Letters.',
    choice: 'Start a station run by its listeners',
    outcome:
      'Your note gets read on air. A hundred listeners write back offering spare transmitters. The district fills the dial.',
    echo: 'The little girl runs the night show. Her first guest is the person who read your note.',
  },
  rescue: {
    route: 'service',
    objective: 'Complete a military assignment in Service.',
    choice: 'Recruit a volunteer rescue wing',
    outcome:
      'Your crew lands on the beach and strings lamps along the surf. The ferry follows the light to a new public landing strip.',
    echo: 'In the next storm, the ferry captain takes the first watch on the beach.',
  },
  map: {
    route: 'farshore',
    objective: 'Solve a Farshore mystery with all three logs recovered.',
    choice: 'Link the bell to a rescue network',
    outcome:
      'Three logs give you a fix on the signal. Pilots pin bells to every rescue beacon between here and the colony.',
    echo: 'At dawn the whole network rings. This time it marks the last family coming home.',
  },
  forge: {
    route: 'farshore',
    objective: 'Solve a Farshore mystery with the engineer on your crew.',
    choice: 'Build a traveling repair school',
    outcome:
      'The engineer turns a salvage hold into a classroom. The apprentices pay the debt by repairing the very ship sent to collect it.',
    echo: 'The school lands at its tenth port. Someone has painted your first wrench on the hull.',
  },
  route: {
    route: 'winds',
    objective: 'Dispatch a relief convoy in Trade Winds.',
    choice: 'Put the clinic in charge of the ferry',
    outcome:
      'Your convoy brings the first shipment across. Both shores pool their fuel rations and hand the ferry keys to the night nurse.',
    echo: 'The old ferry is a floating clinic now. Its first birth certificate lists both shores.',
  },
  press: {
    route: 'board',
    objective: 'Sign a government order in the Boardroom.',
    choice: 'Give the printers a seat at the hearing',
    outcome:
      'Your order number appears on two different receipts. The printers read both into the record. The vote is voided on the spot.',
    echo: 'A young clerk sends you the first public register. On page one, the same order appears just once.',
  },
  garden: {
    route: 'farshore',
    objective: 'Build or upgrade an outpost in Farshore.',
    choice: 'Grow an orchard at the outpost',
    outcome:
      'The builders run a pipe from the cooling tanks. Every drop waters a tree before it goes back into the system.',
    echo: 'The first class to grow up under the dome sends you a pie. Nobody remembered to pack a fork.',
  },
} as const;

export function markObjective(s: Life, dream: Dream): Life {
  const l = s.legends,
    a = l?.active;
  if (!l || !a || a.dream !== dream || a.goalAge != null || s.age < a.started) return s;
  return { ...s, legends: { ...l, active: { ...a, goalAge: s.age } } };
}

export function unusedFavors(s: Life) {
  return s.legends?.history.filter((c) => c.ending === 'community' && !c.favorUsed) ?? [];
}
export function callbackText(c: Chapter) {
  return c.ending === 'community'
    ? opportunities[c.dream].echo
    : c.ending === 'sold'
      ? stories[c.dream].revenge
      : stories[c.dream].echo;
}
