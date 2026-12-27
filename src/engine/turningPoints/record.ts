import type { CharacterState as Life } from '../types';
import { makeChronicle, prependChronicle } from '../chronicle/entries';

// One story per source per life. Ages survive era changes, even across year zero.
export const paths = {
  club:     { name: 'The last piece', first: 2, later: 5, heirloom: 'a hand-painted strategy piece' },
  gift:     { name: 'The hidden frequency', first: 1, later: 6, heirloom: 'a receiver with a single preset' },
  argument: { name: 'A door left open', first: 1, later: 4, heirloom: 'an unsent letter' },
  trust:    { name: 'Off the record', first: 5, later: 9, heirloom: 'a paper glider' },
  home:     { name: 'The spare key', first: 1, later: 5, heirloom: 'a brass key stamped with a door number' },
  career:   { name: 'The other signature', first: 3, later: 6, heirloom: 'a work badge signed on the back' },
  command:  { name: 'Channel nine', first: 2, later: 8, heirloom: 'a cracked flight recorder' },
  dispatch: { name: 'The sealed manifest', first: 2, later: 5, heirloom: 'a customs seal' },
  era:      { name: 'Two versions of home', first: 4, later: 10, heirloom: 'a map with two sets of borders' },
  event:    { name: 'The unnamed witness', first: 5, later: 7, heirloom: 'a deposition with a missing page' },
} as const;
export type Source = keyof typeof paths;
export type Route = 'share' | 'keep';
export type Chapter = { age: number; route: Route; label: string; outcome: string };
export type Thread = {
  source: Source;
  age: number;
  cause: string;
  subject?: string;
  ref?: string;
  // A fact about the original choice, independent of today's stats.
  variant?: boolean;
  first?: Chapter;
  last?: Chapter;
};
export type Inheritance = {
  source: Source; parent: string; cause: string; ending: Chapter; answer?: Chapter;
};
export type RecordBook = {
  owner: string;
  stories: Thread[];
  bequest?: Source;
  inherited?: Inheritance;
  hired?: { age: number; job: string };
};

export function dueAt(t: Thread) {
  if (t.last) return;
  const path = paths[t.source];
  return t.first ? Math.max(t.first.age + path.later, t.source === 'club' ? 18 : 0) : t.age + path.first;
}

export function book(s: Life): RecordBook {
  return s.turningPoints?.owner === s.id ? s.turningPoints : { owner: s.id, stories: [] };
}

export function beginThread(s: Life, source: Source, cause: string,
  facts: Pick<Thread,'subject'|'ref'|'variant'> = {}): Life {
  const b = book(s);
  if (!s.alive || s.sandboxRules?.challenge != null || b.stories.some(t => t.source === source)) return s;
  const t = { source, age: s.age, cause: cause.slice(0, 320), subject: facts.subject?.slice(0, 120),
    ref: facts.ref, variant: facts.variant };
  return { ...s, turningPoints: { ...b, stories: [t, ...b.stories] } };
}

export function familyStory(b: RecordBook) {
  return b.stories.find(t => t.last && t.source === b.bequest) ?? b.stories.find(t => t.last);
}

export function chooseBequest(s: Life, source: Source): Life {
  const b = book(s);
  if (!s.alive || s.sandboxRules?.challenge != null || !b.stories.some(t => t.source === source && t.last)) return s;
  return { ...s, turningPoints: { ...b, bequest: source } };
}

export function inheritThread(parent: Life, child: Life): Life {
  const t = familyStory(book(parent));
  if (!t?.last || parent.sandboxRules?.challenge != null || child.sandboxRules?.challenge != null) return { ...child, turningPoints: undefined };
  const inherited = { source: t.source, parent: parent.name.slice(0,120), cause: t.cause, ending: { ...t.last } };
  return { ...child, turningPoints: { owner: child.id, stories: [], inherited } };
}

export function hasClubReference(b: RecordBook) {
  return !b.hired && b.stories.some(t => t.source === 'club' && t.first?.route === 'share' && t.last?.route === 'share');
}

// Only the successful application path can spend a club reference.
export function useClubReference(s: Life, job: string): Life {
  const b = book(s);
  if (!hasClubReference(b) || s.sandboxRules?.challenge != null) return s;
  const gain = Math.min(12, 100 - (s.promotionMerit ?? 0));
  if (gain <= 0) return s;
  const entry = makeChronicle(s, 'clubHire', 'career', 'The last piece · ' + job,
    'The interview panel recognised the strategy club’s rescue drill. +' + gain + ' promotion merit.');
  return { ...s, promotionMerit: (s.promotionMerit ?? 0) + gain,
    turningPoints: { ...b, hired: { age: s.age, job: job.slice(0,160) } },
    chronicle: prependChronicle(entry, s.chronicle) };
}

const validSource = (v: unknown): v is Source => typeof v === 'string' && Object.hasOwn(paths,v);
const text = (v: unknown, max = 320): v is string => typeof v === 'string' && v.length > 0 && v.length <= max;
const validAge = (v: number, max: number) => Number.isSafeInteger(v) && v >= 0 && v <= max;
function chapter(v: Chapter | undefined, min: number, max: number): Chapter | undefined {
  if (!v || !validAge(v.age,max) || v.age < min || !text(v.label) || !text(v.outcome,800) ||
      (v.route !== 'share' && v.route !== 'keep')) return;
  return { age: v.age, route: v.route, label: v.label, outcome: v.outcome };
}

// Never rewind a malformed completed chapter into a payable decision.
export function readBook(raw: RecordBook | undefined, id: string, age: number): RecordBook | undefined {
  if (!raw || raw.owner !== id || !Array.isArray(raw.stories)) return;
  const b: RecordBook = { owner: id, stories: [] };
  const seen = new Set<Source>();
  for (const v of raw.stories.slice(0,Object.keys(paths).length)) {
    if (!v || !validSource(v.source) || seen.has(v.source)) continue;
    seen.add(v.source);
    if (!validAge(v.age,age) || !text(v.cause)) continue;
    const t: Thread = { source: v.source, age: v.age, cause: v.cause,
      ref: text(v.ref,512) ? v.ref : undefined, subject: text(v.subject,120) ? v.subject : undefined,
      variant: typeof v.variant === 'boolean' ? v.variant : undefined };
    if (v.first != null && !(t.first = chapter(v.first,dueAt(t)!,age))) continue;
    if (v.last != null && (!t.first || !(t.last = chapter(v.last,dueAt(t)!,age)))) continue;
    if (v.source === raw.bequest && t.last) b.bequest = v.source;
    b.stories.push(t);
  }
  const h = raw.inherited;
  const ending = chapter(h?.ending,0,Number.MAX_SAFE_INTEGER);
  const answer = chapter(h?.answer,12,age);
  if (h && ending && validSource(h.source) && text(h.parent,120) && text(h.cause) && (h.answer == null || answer)) {
    b.inherited = { source: h.source, parent: h.parent, cause: h.cause, ending, answer };
  }
  if (raw.hired && hasClubReference(b)) {
    if (validAge(raw.hired.age,age) && text(raw.hired.job,160)) b.hired = { age: raw.hired.age, job: raw.hired.job };
    else b.stories = b.stories.filter(t => t.source !== 'club');
  }
  return b;
}
