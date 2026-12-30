import { isRemoteContact } from './personal/relationships';
import { prependChronicle } from './chronicle/entries';
import { hasActionPoints, spendActionPoint } from './actionPoints';
import { makeUniqueChronicleId } from './chronicleIds';
import { canVisit, memory, socialLock } from './closeTies';
import { applyScaledStatMods } from './statGrowth';
import { tieStories } from './tieStories';
import type { CharacterState as Life, GameCatalog, RelationshipRecord as Person } from './types';

export const sites = {
  clinic: {
    name: 'Night clinic',
    pitch: 'The last medic goes home before the night shift clocks out.',
    build: 'Fit the first treatment bay',
    first: 'You wire the ward lights to a spare battery. A dockhand comes by to ask if the lights will stay on.',
    question: 'The dockhands found a spare generator. Bolt it to the ward or put it on a shuttle?',
    local: 'Open a round-the-clock ward', mobile: 'Fly a relief shuttle',
    localEnd: 'The first patient walks home at dawn. For once, the ward stays lit.',
    mobileEnd: 'A blue lamp blinks through the dust. The clinic has its first landing clearance.',
    visit: 'Get a checkup', heir: 'The ward kept a medical kit for your family.',
    returns: ['Someone saved you a clean bunk.', 'A former patient takes your pulse.', 'The night crew signs your discharge slip.'],
  },
  school: {
    name: 'Flight school',
    pitch: 'The cadets have a hangar and no ship to learn in.',
    build: 'Rebuild a trainer cockpit',
    first: 'Your first simulator shakes apart on landing. Three cadets stay late to put it back together.',
    question: 'The cadets want to fly for real. Put the cockpit inside a racing hull or link it to distant classrooms?',
    local: 'Launch a training squadron', mobile: 'Link the simulators',
    localEnd: 'A pair of trainers banks over the hangar. Each pilot lands on the first try.',
    mobileEnd: 'Twenty voices count down across the relay. Every cockpit lifts off together.',
    visit: 'Train with the cadets', heir: 'The first cadets saved a flight lesson in the family log.',
    returns: ['A rookie beats your lap time.', 'You navigate by the gaps between stars.', 'The student in the front seat is teaching you now.'],
  },
  freight: {
    name: 'Freight co-op',
    pitch: 'Small haulers fly home empty while parcels pile up on the quay.',
    build: 'Chart the empty cargo runs',
    first: 'You match six empty holds to six waiting loads. The last crate is a box of fresh fruit.',
    question: 'A pilot offers the crew an old freighter. Keep it at the quay or charter it across the sector?',
    local: 'Run the harbor exchange', mobile: 'Start a parcel route',
    localEnd: 'The queue at the quay is gone. The crew splits the first day’s receipts evenly.',
    mobileEnd: 'The first delivery is a birthday cake. It arrives with every candle intact.',
    visit: 'Collect a dividend', heir: 'The old pilots set aside a share for the founders’ family.',
    returns: ['A pilot hands you a sealed pay packet.', 'The crew votes to share a bumper haul.', 'Your old freight tag is tucked inside the envelope.'],
  },
} as const;

export type Site = keyof typeof sites;
export type Route = 'local' | 'mobile';
export const siteKeys = Object.keys(sites) as Site[];
export const routes: Route[] = ['local', 'mobile'];
export const MAX_VISITS = 3;

type Founders = { name: string; partner: string; place: string; kind: Site };
export type LegacyPass = Founders & { route: Route };
export type Project = Founders & {
  owner: string; partnerId: string; planet: string; started: number;
  first?: number; route?: Route; opened?: number; visits: number; lastVisit?: number;
};

const label = (v: unknown) => typeof v === 'string' && v.length > 0 && v.length <= 256;
const age = (v: number) => Number.isSafeInteger(v) && v >= 0;
function validFounders(p: Founders) {
  return p && siteKeys.includes(p.kind) && [p.name,p.partner,p.place].every(label);
}
export function readPass(p?: LegacyPass): LegacyPass | undefined {
  if (!p || !validFounders(p) || !routes.includes(p.route)) return;
  const { name, partner, place, kind, route } = p;
  return { name, partner, place, kind, route };
}
export function readProject(p?: Project): Project | undefined {
  if (!p || !validFounders(p) || ![p.owner,p.partnerId,p.planet].every(label) ||
      !age(p.started) || p.started < 12 || !age(p.visits) || p.visits > MAX_VISITS) return;
  if (p.first !== undefined && (!age(p.first) || p.first < p.started)) return;
  if (p.route !== undefined && (!routes.includes(p.route) || p.first === undefined)) return;
  if (p.opened !== undefined && (!p.route || p.first === undefined || !age(p.opened) || p.opened <= p.first)) return;
  if (p.visits ? p.opened === undefined || p.lastVisit === undefined || !age(p.lastVisit) ||
      p.lastVisit < p.opened + p.visits - 1 : p.lastVisit !== undefined) return;
  const { owner, partnerId, name, partner, planet, place, kind, started, first, route, opened, visits, lastVisit } = p;
  return { owner, partnerId, name, partner, planet, place, kind, started, first, route, opened, visits, lastVisit };
}

export function inheritProject(parent: Life) {
  const p = readProject(parent.lifeLine?.project);
  if (!p || p.owner !== parent.id || p.opened === undefined || p.opened > parent.age || !p.route) return;
  return readPass({ ...p, route: p.route });
}

export function projectStage(s: Life, p: Project) {
  if (p.opened !== undefined) return p.visits >= MAX_VISITS ? 'plaque' : 'open';
  if (p.first === undefined) return 'start';
  if (p.first >= s.age) return 'waiting';
  return p.route ? 'finish' : 'decision';
}

export function canPlan(s: Life, r: Person) {
  return !s.lifeLine?.project && s.sandboxRules?.challenge == null && s.age >= 12 &&
    canVisit(r) && !isRemoteContact(s,r) && (r.age ?? 0) >= 12 && (r.affinity >= 70 || memory(s,r)?.finished != null);
}

function note(s: Life, title: string, body: string, project?: Project): Life {
  const entry = {
    id: makeUniqueChronicleId('ground', s.currentYear, s.chronicle, s.age),
    type:'life' as const, year:s.currentYear, age:s.age, title, body,
  };
  return { ...s, lifeLine: { ...s.lifeLine, project }, chronicle:prependChronicle(entry, s.chronicle) };
}
const locked = (s: Life) => !!socialLock(s) || s.sandboxRules?.challenge != null;

export function planProject(s: Life, c: GameCatalog, id: string, kind: Site): Life {
  const r = s.relationships.find(p => p.id === id);
  const place = c.planets.find(p => p.id === s.currentPlanetId);
  if (!r || !place || locked(s) || !canPlan(s,r) || !siteKeys.includes(kind)) return s;
  const p: Project = {
    owner:s.id, name:s.name, partnerId:id, partner:r.name, planet:place.id, place:place.name,
    kind, started:s.age, visits:0,
  };
  const t = memory(s,r);
  const link = t?.finished != null ? 'You still talk about “' + tieStories[t.kind].title + '”. ' : '';
  return note(s, sites[kind].name + ' · ' + p.place, link + 'You and ' + p.partner +
    ' drew up the plans. Two shifts in different years will open the doors.', p);
}

export function shiftTitle(s: Life): string | undefined {
  const p = s.lifeLine?.project;
  if (!p || p.owner !== s.id || s.age < 12 || p.started > s.age || p.planet !== s.currentPlanetId || locked(s) || !hasActionPoints(s)) return;
  switch (projectStage(s,p)) {
    case 'start': return sites[p.kind].build;
    case 'finish': return 'Open the ' + sites[p.kind].name.toLowerCase();
  }
}

export function projectShift(s: Life): Life {
  const p = s.lifeLine?.project;
  if (!p || !shiftTitle(s)) return s;
  const spend = spendActionPoint(s, 'ground:shift');
  if (!spend.allowed) return s;
  const r = s.relationships.find(v => v.id === p.partnerId);
  const works = r && canVisit(r) && !isRemoteContact(s,r);
  const state = spend.state;
  const next = works ? { ...state, relationships:state.relationships.map(v =>
    v.id === p.partnerId ? { ...v, affinity:Math.min(100,v.affinity + 5) } : v) } : state;
  const site = sites[p.kind];
  const who = works ? p.partner + ' joins the shift. ' : 'The crew follows the plans you made with ' + p.partner + '. ';
  if (!p.route) return note(next,site.name + ' · First shift',who + site.first,{...p,first:s.age});
  return note(next,site.name + ' · Opening day',who + (p.route === 'local' ? site.localEnd : site.mobileEnd),
    {...p,opened:s.age});
}

export function directProject(s: Life, action: Route | 'cancel'): Life {
  const p = s.lifeLine?.project;
  if (!p || p.owner !== s.id || s.age < 12 || p.started > s.age || locked(s)) return s;
  const stage = projectStage(s,p);
  if (action === 'cancel' && stage === 'start') {
    return note(s,'Plans returned','You put the drawings away before work began.');
  }
  if (action === 'cancel' || !routes.includes(action) || stage !== 'decision') return s;
  const site = sites[p.kind];
  return note(s,site.name + ' · ' + p.place,site[action] + '. One more shift will open the doors.',
    {...p,route:action});
}

export function benefit(kind: Site, route: Route) {
  const local = route === 'local';
  if (kind === 'clinic') return 'Up to +' + (local ? 20 : 10) + ' health';
  if (kind === 'freight') return '+' + (local ? 800 : 400) + ' cr';
  return (local ? 'Intensive' : 'Standard') + ' combat and intellect training';
}

export function visitLock(s: Life, pass: boolean): string | undefined {
  const block = socialLock(s);
  if (block) return block;
  const p = s.lifeLine?.project;
  const ticket = pass ? s.lifeLine?.legacyPass : p;
  if (!ticket || s.sandboxRules?.challenge != null) return 'Unavailable.';
  if (!pass) {
    if (!p || p.owner !== s.id || s.age < 12 || p.started > s.age || p.opened === undefined || p.opened > s.age || projectStage(s,p) !== 'open') return 'Closed.';
    if (p.lastVisit != null && p.lastVisit >= s.age) return 'Come back next year.';
    if (p.route === 'local' && p.planet !== s.currentPlanetId) return 'Return to ' + p.place + ' to visit.';
  }
  if (ticket.kind === 'clinic' && s.stats.health >= 100) return 'Health is full. Save this checkup for later.';
}

export function visitProject(s: Life, pass = false): Life {
  if (visitLock(s,pass)) return s;
  const p = s.lifeLine?.project;
  const ticket = pass ? s.lifeLine?.legacyPass : p;
  if (!ticket?.route) return s;
  const { kind, route } = ticket;
  const site = sites[kind];
  const local = route === 'local';
  let next = s;
  let gain: string;
  if (kind === 'freight') {
    const amount = local ? 800 : 400;
    const credits = s.credits + amount;
    next = { ...s, credits, peakCredits:Math.max(s.peakCredits ?? 0,credits) };
    gain = '+' + amount + ' cr.';
  } else {
    const strength = local ? 6 : 3;
    const g = applyScaledStatMods(s,kind === 'clinic' ? {health:local ? 20 : 10} :
      {combat:strength,intellect:strength,morale:local ? 8 : 4});
    next = { ...s, stats:g.stats, statProgress:g.statProgress, annualStatGains:g.annualStatGains };
    gain = kind === 'clinic' ? '+' + g.applied.health + ' health.' :
      'Flight training · +' + g.applied.combat + ' combat, +' + g.applied.intellect +
      ' intellect, +' + g.applied.morale + ' morale.';
  }
  if (pass) {
    return note({...next,lifeLine:{...next.lifeLine,legacyPass:undefined}},'From ' + ticket.name + ' and ' + ticket.partner,
      site.heir + ' ' + gain,p);
  }
  if (!p) return s;
  return note(next,site.name + ' · ' + p.place,site.returns[p.visits] + ' ' + gain,
    {...p,visits:p.visits+1,lastVisit:s.age});
}
