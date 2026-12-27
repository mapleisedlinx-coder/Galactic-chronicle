import { prependChronicle } from './chronicle/entries';
import { spendActionPoint } from './actionPoints';
import { makeUniqueChronicleId } from './chronicleIds';
import { adjustContact, contacts, mailLocked } from './letters';
import { home } from './homecoming';
import { bound, hash } from './livingWorld';
import type { CharacterState as Life } from './types';

export const wings = [
  {
    name: 'Lantern garden', cost: 400, pay: 80,
    wish: 'Save a patch of the old courtyard. Plant a lantern tree for everyone who helped us.',
    kept: 'The first leaves light up at dusk. Neighbors arrive carrying handwritten names.',
    sold: 'The grounds are rented for private ceremonies. The old neighbors wait outside.',
    secret: 'Beneath the roots is the register of families evicted to make room for the garden.',
    published: 'You read the register aloud. The evicted families return to plant a row of lantern trees, each one bearing a name.',
    concealed: 'A developer pays for your silence. A gardener finds a second register and files a claim for the families.',
  },
  {
    name: 'Freight hall', cost: 950, pay: 190,
    wish: 'Give the pilots who kept our family fed a share of the loading bays.',
    kept: 'Every pilot has a key. Even the night shift votes on the next contract.',
    sold: 'A freight syndicate buys exclusive docking rights. The pilots surrender their keys.',
    secret: 'The oldest cargo ledger shows the pilots paid for half the foundations themselves.',
    published: 'You credit the pilots for their investment. On the first payday, their grandchildren collect a share of the freight fees.',
    concealed: 'The syndicate pays to bury the ledger. A retired pilot brings the matching receipts to court.',
  },
  {
    name: 'Sky archive', cost: 1600, pay: 320,
    wish: 'Keep the old flight recordings open. Nobody should have to pay to hear a lost voice.',
    kept: 'A child hears their grandmother laugh for the first time. They play the clip twice.',
    sold: 'A private collector locks the tapes in a vault. Only paying guests hear them now.',
    secret: 'A recovered tape records the founding families promising never to sell a single voice.',
    published: 'You open every recording to the public. By dawn, the corridor is full of people waiting to hear one voice.',
    concealed: 'A collector pays to keep the tapes private. A technician broadcasts the original pledge, and the families sue.',
  },
] as const;
export const crests = ['Sun', 'Moon', 'Star'] as const;
type Crest = typeof crests[number];
type Phase = 'promised' | 'shared' | 'estranged' | 'reconciled' | 'contested';
type Tie = 'friend' | 'family' | 'partner' | 'rival';
export interface HouseContact { id: string; name: string; label: string; bond: number; tie: Tie }
interface Grant {
  wing: number;
  phase: Phase;
  founder: string;
  patron: string;
  contact: string;
  tie: Tie;
  year: number;
  generation: number;
  gatheringYear?: number;
  evidence?: 'published' | 'concealed';
}
interface Memory { year: number; author: string; title: string; body: string }
export interface Bloodlines {
  name: string;
  crest: Crest;
  founder: string;
  founded: number;
  grants: Grant[];
  history: Memory[];
  lastYear?: number;
  secret?: number;
  ancestors: string[];
  monument?: { inscription: string; author: string; year: number };
}
export type HouseAction =
  | { kind: 'promise'; wing: number; contact: string; crest: Crest; name: string }
  | { kind: 'keep' | 'sell' | 'repair' | 'defend' | 'reveal' | 'seal' | 'gather'; wing: number };

const friendPrefix = 'lg5:';
export function houseContacts(s: Life): HouseContact[] {
  const people: HouseContact[] = [];
  const friend = s.livingGalaxy5?.npcs.find(n => n.role === 'childhood_friend' && n.alive);
  if (friend) people.push({
    id: friendPrefix + friend.id, name: friend.name, label: friend.roleLabel,
    bond: friend.trust, tie: friend.trust < 0 ? 'rival' : 'friend',
  });
  for (const p of contacts(s)) {
    const r = s.relationships.find(x => x.id === p.id);
    if (!r && !s.world?.people.some(x => x.id === p.id)) continue;
    const partner = r && (r.married || r.role === 'Partner' || r.role === 'Spouse');
    if (partner && (s.age < 18 || (r.age ?? 0) < 18)) continue;
    const tie = partner ? 'partner' : r?.isChild || /parent|sibling|guardian/i.test(r?.role ?? '')
      ? 'family' : p.group === 3 || r?.role === 'Rival' ? 'rival' : 'friend';
    people.push({ id: p.id, name: p.name, label: p.role, bond: p.bond, tie });
  }
  return people;
}

export const familyName = (s: Life) => (s.dynastyName || s.name.trim().split(/\s+/).at(-1) || 'Dawn').slice(0, 28);
export const grantPay = (g: Pick<Grant, 'wing' | 'phase'>) => {
  const rate = { promised: 0, shared: 1, estranged: 0, reconciled: 1, contested: 0.5 };
  return wings[g.wing].pay * rate[g.phase];
};
export const estatePay = (s: Life) =>
  (s.bloodlines?.grants.reduce((sum, g) => sum + grantPay(g), 0) ?? 0) +
  (s.bloodlines?.monument ? 100 : 0);

export function housePriority(s: Life) {
  const h = s.bloodlines;
  if (!h || !s.alive || s.prison || s.age < 16 || h.lastYear === s.currentYear) return;
  const open = h.grants.find(g => g.phase === 'promised');
  if (open && open.year < s.currentYear)
    return { wing: open.wing, title: 'A promise to ' + open.patron, detail: wings[open.wing].name + ' · Settle the deed', urgent: true };
  if (h.secret != null)
    return { wing: h.secret, title: 'Sealed family records', detail: wings[h.secret].name + ' · Read the original deed', urgent: true };
  const feud = h.grants.find(g => g.phase === 'estranged');
  if (feud) return { wing: feud.wing, title: 'A family dispute', detail: wings[feud.wing].name + ' · Income frozen', urgent: false };
}

export const requests: Record<Tie, string> = {
  partner: 'We have made plans in rented rooms for years. Let’s leave something here that belongs to us both.',
  family: 'There were years when this house was all we had. Let the next generation know who kept it standing.',
  friend: 'Remember when we used to draw our future on the back of cargo tickets? I kept one.',
  rival: 'Our families used to share this land. Give me a reason to trust your name again.',
};

type Terms = { title: string; body: string; credits: number; bond: number; standing: number; phase: Phase };
const gatherings: Record<Tie, [string, string]> = {
  partner: ['Plan an anniversary', 'You dance under the landing lights. For once, neither of you looks at the departure board.'],
  family: ['Host a family supper', 'Everyone brings a dish and one memory. The recipes go into the archive, stains and all.'],
  friend: ['Invite an old friend', 'You spread out the first sketches and laugh about the parts you got wrong.'],
  rival: ['Host a truce dinner', 'The chairs stay on opposite sides of the table, but this time the meal ends with a handshake.'],
};

function terms(action: HouseAction, g: Grant | undefined, person?: HouseContact): Terms | undefined {
  const w = wings[action.wing];
  if (!w) return;
  switch (action.kind) {
    case 'gather': {
      if (!g || !person || (g.phase !== 'shared' && g.phase !== 'reconciled')) return;
      const [title, body] = gatherings[person.tie];
      return { title, body, credits: -60, bond: 8, standing: 0, phase: g.phase };
    }
    case 'promise':
      if (g) return;
      return { title: 'Sign the promise', body: w.wish, credits: 0, bond: 3, standing: 1, phase: 'promised' };
    case 'keep':
      if (g?.phase !== 'promised') return;
      return { title: 'Keep the promise', body: w.kept, credits: -w.cost, bond: 15, standing: 10, phase: 'shared' };
    case 'sell':
      if (g?.phase !== 'promised') return;
      return { title: 'Take the exclusive offer', body: w.sold + ' A claim freezes the income.', credits: w.cost, bond: -30, standing: -8, phase: 'estranged' };
    case 'repair':
      if (!g || !['estranged','contested'].includes(g.phase)) return;
      return { title: 'Buy back their share', body: 'Both signatures return to the deed. The dispute ends. ' + w.kept,
        credits: -2 * w.cost, bond: 22, standing: 12, phase: 'reconciled' };
    case 'defend':
      if (g?.phase !== 'estranged') return;
      return { title: 'Defend sole ownership', body: 'The court grants you half the proceeds. The other family appeals. The feud will outlive you.',
        credits: 0, bond: -10, standing: -4, phase: 'contested' };
    case 'reveal':
      if (!g) return;
      return { title: 'Publish the original deed', body: w.published,
        credits: -w.cost, bond: 18, standing: 15, phase: 'reconciled' };
    case 'seal':
      if (!g) return;
      return { title: 'Protect the family name', body: w.concealed,
        credits: Math.floor(w.cost / 2), bond: -16, standing: -5, phase: 'contested' };
  }
}

// Preview and commit use the same terms. The UI never provides prices or relationship deltas.
export function reviewHouse(s: Life, action: HouseAction) {
  const h = s.bloodlines;
  if (!Number.isInteger(action.wing)) return;
  const g = h?.grants.find(v => v.wing === action.wing);
  const secret = action.kind === 'reveal' || action.kind === 'seal';
  if (secret !== (h?.secret === action.wing)) return;
  const id = action.kind === 'promise' ? action.contact : g?.contact;
  const contact = houseContacts(s).find(p => p.id === id);
  const deal = terms(action, g, contact);
  if (!deal) return;
  if (action.kind === 'promise' && (!contact || !crests.includes(action.crest) ||
      typeof action.name !== 'string' || !action.name.trim() || action.name.trim().length > 28)) return;
  const waiting = h?.grants.some(v => v.phase === 'promised' && v.wing !== action.wing);
  const lock = mailLocked(s, 16) || s.frontier?.pendingTransit ? 'Age 16+ · Resolve pending events or leave detention first.'
    : h?.lastYear === s.currentYear ? 'Age up before the next house decision.'
    : action.kind === 'gather' && g?.gatheringYear != null && s.currentYear - g.gatheringYear < 3
      ? 'Gatherings here are three years apart.'
    : waiting ? 'Settle your outstanding promise first.'
    : h?.secret != null && !secret && g?.phase !== 'promised' ? 'Read the inherited records first.'
    : !s.sandboxRules?.unlimitedActions && s.actionsRemaining < 1 ? 'One action required.'
    : deal.credits < 0 && s.credits < -deal.credits ? 'Need ' + (-deal.credits - s.credits).toLocaleString() + ' more credits.'
    : undefined;
  const bond = contact ? Math.max(contact.id.startsWith(friendPrefix) ? -100 : 0,
    Math.min(100, contact.bond + deal.bond)) - contact.bond : 0;
  const standing = bound(home(s).standing + deal.standing) - home(s).standing;
  const income = estatePay(s) - (g ? grantPay(g) : 0) + grantPay({ wing: action.wing, phase: deal.phase });
  const morale = action.kind === 'gather' ? bound(s.stats.morale + 6) - s.stats.morale : 0;
  return { ...deal, bond, standing, income, contact, lock, morale };
}

function record(s: Life, h: Bloodlines, title: string, body: string): Life {
  const memory = { year: s.currentYear, author: s.name, title, body };
  return { ...s, bloodlines: { ...h, history: [memory, ...h.history].slice(0, 32) },
    chronicle: prependChronicle({ ...memory, age: s.age, type: 'life' as const,
      id: makeUniqueChronicleId('bloodlines', s.currentYear, s.chronicle, s.age) }, s.chronicle) };
}

export function decideHouse(s: Life, action: HouseAction): Life {
  const t = reviewHouse(s, action);
  if (!t || t.lock) return s;
  const ap = spendActionPoint(s, 'bloodlines');
  if (!ap.allowed) return s;
  let next = ap.state;
  const h = s.bloodlines;
  const g = h?.grants.find(v => v.wing === action.wing);
  let estate: Bloodlines;
  if (action.kind === 'promise' && t.contact) {
    const base: Bloodlines = h ?? { founder: s.name, name: action.name.trim(), founded: s.currentYear,
      crest: action.crest, grants: [], history: [], ancestors: [] };
    estate = { ...base, grants: [...base.grants, { wing: action.wing, phase: 'promised', year: s.currentYear,
      generation: s.generation ?? 1, founder: s.name, contact: t.contact.id, patron: t.contact.name, tie: t.contact.tie }] };
  } else if (g && h) {
    const updated: Grant = { ...g, phase: t.phase };
    if (action.kind === 'gather') updated.gatheringYear = s.currentYear;
    if (action.kind === 'reveal') updated.evidence = 'published';
    if (action.kind === 'seal') updated.evidence = 'concealed';
    estate = { ...h, grants: h.grants.map(v => v === g ? updated : v) };
    if (action.kind === 'reveal' || action.kind === 'seal') delete estate.secret;
  } else return s;
  if (t.contact?.id.startsWith(friendPrefix) && next.livingGalaxy5) {
    next = { ...next, livingGalaxy5: { ...next.livingGalaxy5, npcs: next.livingGalaxy5.npcs.map(n =>
      friendPrefix + n.id === t.contact?.id ? { ...n, trust: n.trust + t.bond } : n) } };
  } else if (t.contact) {
    const p = contacts(next).find(x => x.id === t.contact?.id);
    if (p) next = adjustContact(next, p, t.bond, 0);
  }
  const credits = s.credits + t.credits;
  const old = home(next);
  next = { ...next, credits, stats: { ...next.stats, morale: next.stats.morale + t.morale }, peakCredits: Math.max(s.peakCredits ?? 0, credits),
    homecoming: { ...old, standing: old.standing + t.standing } };
  if (t.contact?.id.startsWith('deed_') && ['repair','reveal','defend','seal'].includes(action.kind)) {
    const friendly = t.phase === 'reconciled';
    next = { ...next, relationships: next.relationships.map(r => r.id === t.contact?.id ?
      { ...r, role: friendly ? 'Friend' : 'Rival', relationTitle: friendly ? 'Estate trustee' : 'Estate claimant' } : r) };
  }
  const name = t.contact?.name ?? g?.patron ?? '';
  return record(next, { ...estate, lastYear: s.currentYear }, wings[action.wing].name + ' · ' + t.title,
    name + ' · ' + t.body);
}

// A named claimant survives a handoff as a new relationship, never as a revived NPC.
// Existing siblings retain their own identity. The deed retains its original signatories.
export function inheritHouse(parent: Life, heir: Life): Life {
  const h = parent.bloodlines;
  if (!h) return heir;
  const relationships = [...heir.relationships];
  const generation = heir.generation ?? 2;
  const grants = h.grants.map(g => {
    const sibling = relationships.find(r => r.id === 'sibling_' + g.contact && r.alive !== false);
    if (sibling) return { ...g, contact: sibling.id };
    const id = 'deed_' + generation + '_' + g.wing;
    const names = ['Eli','Neris','Asha','Kian','Lio','Tavi','Isha','Remi','Oren','Maris','Aven','Ria'];
    const first = names[hash(g.patron + id) % names.length];
    const surname = g.patron.split(/\s+/).at(-1);
    const hostile = g.phase === 'contested' || g.phase === 'estranged';
    const otherHouse = g.tie === 'friend' || g.tie === 'rival';
    const role = hostile ? 'Rival' : 'Friend';
    relationships.push({
      id, name: first + ' ' + surname, role, relationTitle: hostile ? 'Estate claimant' : 'Estate trustee',
      affinity: hostile ? 15 : 68, species: 'Human', speciesId: 'human',
      age: 22 + hash(id + g.patron) % 28, alive: true,
      loreBio: (otherHouse ? 'Descendant of ' : 'Trustee for ') + g.patron + ' · ' + wings[g.wing].name,
    });
    return { ...g, contact: id };
  });
  // Original evidence can surface once per project. A deferred decision follows the deed.
  const secret = h.secret ?? grants.find(g => g.phase !== 'promised' && !g.evidence)?.wing;
  const inherited = { ...h, grants, secret, ancestors: [parent.name, ...h.ancestors].slice(0, 16) };
  return record({ ...heir, relationships }, inherited, 'House ' + h.name + ' · The keys change hands',
    parent.name + ' passed on the estate.' + (secret != null ? ' A sealed deed waits in ' + wings[secret].name + '.' : '') +
    (grants.some(g => g.phase === 'promised') ? ' An unfinished promise now bears your name.' : ''));
}

export function readHouse(raw?: Bloodlines): Bloodlines | undefined {
  if (!raw || !Array.isArray(raw.grants) || raw.grants.length < 1 || raw.grants.length > wings.length) return;
  const name = (v: unknown): v is string => typeof v === 'string' && v.length > 0 && v.length <= 160;
  const year = (n: unknown) => Number.isSafeInteger(n);
  if (!name(raw.name) || raw.name.length > 28 || !name(raw.founder) || !crests.includes(raw.crest) ||
      !year(raw.founded) || (raw.lastYear != null && !year(raw.lastYear)) ||
      !Array.isArray(raw.ancestors) || !raw.ancestors.every(name) || !Array.isArray(raw.history)) return;
  if (raw.monument != null && (raw.grants.length !== wings.length || !name(raw.monument.inscription) ||
      raw.monument.inscription.length > 90 || !name(raw.monument.author) || !year(raw.monument.year))) return;
  if (!raw.grants.every(g => g && Number.isInteger(g.wing) && wings[g.wing] &&
    ['promised','shared','estranged','reconciled','contested'].includes(g.phase) &&
    ['friend','family','partner','rival'].includes(g.tie) && name(g.founder) && name(g.patron) &&
    (g.evidence === undefined || (g.phase !== 'promised' && ['published','concealed'].includes(g.evidence))) &&
    name(g.contact) && year(g.year) && year(g.generation) && (g.gatheringYear == null || year(g.gatheringYear)))) return;
  if (new Set(raw.grants.map(g => g.wing)).size !== raw.grants.length ||
    raw.grants.filter(g => g.phase === 'promised').length > 1 ||
    (raw.secret != null && !raw.grants.some(g => g.wing === raw.secret && g.phase !== 'promised' && !g.evidence))) return;
  return { ...raw, ancestors: raw.ancestors.slice(0, 16), history: raw.history.filter(m =>
    m && name(m.author) && year(m.year) && name(m.title) && typeof m.body === 'string' && m.body.length < 1000
  ).slice(0, 32) };
}

export function canDedicate(h?: Bloodlines) {
  return !!h && !h.monument && h.secret == null && h.grants.length === wings.length &&
    h.grants.every(g => g.phase === 'shared' || g.phase === 'reconciled');
}

export function dedicate(s: Life, text: string): Life {
  const h = s.bloodlines;
  if (!h || !canDedicate(h) || mailLocked(s, 16) || s.frontier?.pendingTransit ||
    h.lastYear === s.currentYear || typeof text !== 'string' || !text.trim() || text.trim().length > 90) return s;
  const ap = spendActionPoint(s, 'bloodlines');
  if (!ap.allowed) return s;
  const monument = { inscription: text.trim(), author: s.name, year: s.currentYear };
  return record(ap.state, { ...h, lastYear: s.currentYear, monument },
    'The monument of House ' + h.name, monument.inscription);
}
