import { prependChronicle } from './chronicle/entries';
import type { CharacterState as Life } from './types';
import { contacts, tie, adjustContact, mailLocked, type Contact } from './letters';
import { hash, bound } from './livingWorld';
import { makeUniqueChronicleId } from './chronicleIds';
import {
  getBonusApStatus,
  grantBonusActionPoints,
  spendActionPoint,
} from './actionPoints';
import {
  stories,
  callbackText,
  unusedFavors,
  dreams,
  emptyLegends,
  earned,
  success,
  epilogue,
  endings,
  type Chapter,
  type Dream,
  type Lead,
  type Opening,
  type Legends,
} from './legendStories';

const isDream = (d: Dream) => dreams.includes(d);
const validText = (v: unknown) => typeof v === 'string' && v.length > 0 && v.length <= 256;
function validLead(a: Lead) {
  return (
    a &&
    [a.id, a.name, a.role].every(validText) &&
    isDream(a.dream) &&
    Number.isInteger(a.temper) &&
    a.temper >= 0 &&
    a.temper < 3 &&
    Number.isSafeInteger(a.started) &&
    a.started >= 6 &&
    (a.goalAge == null || (Number.isSafeInteger(a.goalAge) && a.goalAge >= a.started)) &&
    ['work', 'sponsor', 'listen'].includes(a.opening)
  );
}
function validChapter(c: Chapter) {
  return (
    validLead(c) &&
    validText(c.owner) &&
    Number.isSafeInteger(c.ended) &&
    c.ended >= c.started &&
    typeof c.ending === 'string' &&
    Object.hasOwn(endings, c.ending) &&
    (c.ending !== 'community' || (c.goalAge != null && c.goalAge <= c.ended)) &&
    (c.favorUsed === undefined || typeof c.favorUsed === 'boolean') &&
    (c.allyId === undefined || validText(c.allyId)) &&
    (c.allyRole === undefined || validText(c.allyRole)) &&
    (c.ally === undefined || validText(c.ally)) &&
    (c.echoed === undefined || typeof c.echoed === 'boolean') &&
    (c.delegated === undefined || typeof c.delegated === 'boolean')
  );
}
export function restoreLegends(raw?: Legends, age = Infinity): Legends | undefined {
  if (!raw || !Array.isArray(raw.history) || !Array.isArray(raw.inherited)) return;
  const l = emptyLegends();
  for (const key of ['history', 'inherited'] as const) {
    for (const c of raw[key].slice(0, dreams.length)) {
      if (
        validChapter(c) &&
        (key === 'inherited' || c.ended <= age) &&
        !l[key].some((v) => v.dream === c.dream)
      )
        l[key].push({ ...c });
    }
  }
  if (
    raw.active &&
    validLead(raw.active) &&
    raw.active.started <= age &&
    (raw.active.goalAge == null || raw.active.goalAge <= age) &&
    !l.history.some((v) => v.dream === raw.active!.dream)
  )
    l.active = { ...raw.active };
  for (const [id, n] of Object.entries(raw.rapport ?? {})) {
    if (/^(crew|chief):[0-2]$/.test(id) && Number.isSafeInteger(n))
      l.rapport[id] = id.startsWith('crew:') ? Math.max(-56, Math.min(100, n)) : bound(n);
  }
  return l;
}
export function inheritLegends(s: Life) {
  const old = restoreLegends(s.legends);
  if (!old) return;
  const next = emptyLegends();
  // Keep one account per dream. A new failure cannot erase a family achievement.
  for (const c of [...old.history, ...old.inherited]) {
    const i = next.inherited.findIndex((v) => v.dream === c.dream);
    if (i === -1) next.inherited.push(c);
    else if (success(c) && !success(next.inherited[i])) next.inherited[i] = c;
  }
  return next.inherited.length ? next : undefined;
}
const grudge = (s: Life, p: Contact) =>
  s.legends?.history.some((v) => v.id === p.id && v.ending === 'sold');
const trusted = (s: Life, p: Contact) =>
  !tie(s, p.id).hurt &&
  !grudge(s, p) &&
  (tie(s, p.id).kept > 0 ||
    (p.officer != null ? p.bond >= 2 : p.bond >= 75) ||
    s.legends?.history.some((c) => c.id === p.id && success(c)));
export function outlook(s: Life, p: Contact) {
  const t = tie(s, p.id),
    npc = s.world?.people.find((n) => n.id === p.id);
  const previous = s.legends?.history.find((v) => v.id === p.id || v.allyId === p.id);
  const trait = hash((s.world?.seed ?? s.id) + ':temper:' + p.id) % 3;
  const memory = grudge(s, p)
    ? 'You took the money. I still remember what it cost us.'
    : t.hurt
      ? 'You left me waiting. I need you to show up this time.'
      : previous?.allyId === p.id
        ? 'I came through for you on ' + stories[previous.dream].title + '. Now I could use a hand.'
        : previous && success(previous)
          ? 'After ' + stories[previous.dream].title + ', I know what we can do together.'
          : t.kept
            ? 'You kept your word. That matters to me.'
            : npc?.grudge
              ? 'We have been on opposite sides for a long time.'
              : p.officer != null
                ? 'I remember whose plan you backed on duty.'
                : p.id.startsWith('crew:')
                  ? 'I still have the logs from our first salvage run.'
                  : p.id.startsWith('chief:')
                    ? 'I can see more from the factory floor than the boardroom.'
                    : '';
  return { trait, memory, trust: !!trusted(s, p), ambition: npc?.ambition };
}

export const availableDreams = (s: Life) =>
  dreams.filter((key) => !s.legends?.history.some((v) => v.dream === key));
// Prefer new family perks and match the suggested project to the contact's work.
export function pitch(s: Life, p: Contact) {
  const pool = availableDreams(s);
  const fresh = pool.filter((key) => !earned(s, key));
  const list = fresh.length ? fresh : pool;
  const who = s.world?.people.find((v) => v.id === p.id);
  const preferred: Dream[] =
    p.officer != null
      ? ['rescue', 'route', 'press']
      : p.id.startsWith('crew:')
        ? ((
            [
              ['map', 'garden'],
              ['forge', 'garden'],
              ['garden', 'route'],
            ] as Dream[][]
          )[Number(p.id.at(-1))] ?? [])
        : p.id.startsWith('chief:')
          ? ['press', 'forge', 'route']
          : who?.career === 'Trade'
            ? ['route']
            : who?.career === 'Politics'
              ? ['press']
              : who?.career === 'Science'
                ? ['map']
                : p.group === 0
                  ? ['table', 'voice']
                  : p.group === 1
                    ? ['voice', 'garden']
                    : p.group === 2
                      ? ['garden', 'table']
                      : p.group === 3
                        ? ['press']
                        : [];
  const pick = (keys: Dream[]) => keys.sort((a, b) => hash(p.id + a) - hash(p.id + b))[0];
  return pick(preferred.filter((d) => list.includes(d))) ?? pick(list);
}
export function legendAlert(s: Life) {
  const a = s.legends?.active;
  if (!a || s.age <= a.started || !s.alive || s.prison || !contacts(s).some((p) => p.id === a.id))
    return;
  return a.name + ' needs an answer in Living Legends.';
}
export function legendGuide(s: Life, a: Lead, p: Contact) {
  const reliable = trusted(s, p),
    hurt = tie(s, p.id).hurt || grudge(s, p);
  const allies = contacts(s).filter((v) => v.id !== p.id && trusted(s, v) && v.bond > 0);
  // Trust, hands-on work and the lead's temperament influence their own vote.
  const short = a.opening === 'sponsor';
  const vote =
    !hurt &&
    !short &&
    (a.temper === 0
      ? reliable
      : a.temper === 1
        ? a.opening === 'work'
        : reliable && a.opening === 'work');
  const reason = hurt
    ? 'They still feel let down.'
    : short
      ? 'The sponsor would control the result.'
      : [
          'Loyal partners need someone they trust.',
          'Independent partners value hands-on work.',
          'Ambitious partners want both trust and hands-on work.',
        ][a.temper];
  return { allies, vote, reason, cost: short ? 600 : 0, ap: short || a.opening === 'work' ? 0 : 1 };
}
function record(s: Life, l: Legends, title: string, body: string, credits = 0, ap = 0): Life {
  const spent = ap > 0 ? spendActionPoint(s, 'legend_story', ap).state : s;
  const amount = spent.credits + credits;
  return {
    ...spent,
    credits: amount,
    peakCredits: Math.max(spent.peakCredits, amount),
    legends: l,
    chronicle: prependChronicle({
        id: makeUniqueChronicleId('legends', spent.currentYear, spent.chronicle, spent.age),
        year: spent.currentYear,
        age: spent.age,
        type: 'life' as const,
        title,
        body,
      }, spent.chronicle),
  };
}
const enough = (s: Life, ap: number) =>
  s.sandboxRules?.unlimitedActions || s.actionsRemaining >= ap;
type Decision = 'community' | 'protect' | 'sell' | 'ally' | 'delegate';
export type LegendAction =
  | { kind: 'start'; id: string; dream: Dream; opening: Opening }
  | { kind: 'resolve'; decision: Decision; allyId?: string }
  | { kind: 'favor'; dream: Dream }
  | { kind: 'repair'; dream: Dream };
export function liveLegend(s: Life, action: LegendAction): Life {
  if (mailLocked(s)) return s;
  const l = s.legends ?? emptyLegends();
  if (action.kind === 'start') {
    const p = contacts(s).find((v) => v.id === action.id);
    if (
      !p ||
      l.active ||
      l.history[0]?.ended >= s.age ||
      !isDream(action.dream) ||
      !availableDreams(s).includes(action.dream)
    )
      return s;
    const opening = action.opening;
    if (!['work', 'listen', 'sponsor'].includes(opening) || (opening === 'sponsor' && s.age < 16))
      return s;
    const ap = Number(opening === 'work');
    if (!enough(s, ap)) return s;
    const active: Lead = {
      id: p.id,
      name: p.name,
      role: p.role,
      dream: action.dream,
      started: s.age,
      temper: outlook(s, p).trait,
      opening,
    };
    const title = stories[active.dream].title;
    const out = ap ? adjustContact(s, p, 4, 2) : s;
    return record(
      out,
      { ...(out.legends ?? l), active },
      p.name + ' · ' + title,
      opening === 'work'
        ? 'You spent the day working together. Your share of the work is done.'
        : opening === 'sponsor'
          ? 'You took a 300 cr advance. Buying back the rights next year will cost 600 cr.'
          : 'You agreed to hear the plan next year.',
      opening === 'sponsor' ? 300 : 0,
      ap,
    );
  }
  if (action.kind === 'favor') {
    const c = unusedFavors(s).find((v) => v.dream === action.dream);
    if (
      !c ||
      s.sandboxRules?.unlimitedActions ||
      getBonusApStatus(s).capped ||
      s.maxActionsPerYear < 1 ||
      s.actionsRemaining !== 0
    )
      return s;
    const grant = grantBonusActionPoints(s, 1, 'Community favor');
    if (grant.granted <= 0) return s;
    const history = l.history.map((v) => (v === c ? { ...v, favorUsed: true } : v));
    return record(
      grant.state,
      { ...l, history },
      stories[c.dream].title + ' · A favor returned',
      `The community covered your shift. ${grant.message}`,
    );
  }
  if (action.kind === 'repair') {
    const old = l.history.find((v) => v.dream === action.dream && v.ending === 'sold');
    const p = contacts(s).find((v) => v.id === old?.id);
    if (!old || !p || old.ended >= s.age || s.credits < 1200 || !enough(s, 1)) return s;
    const c: Chapter = { ...old, ending: 'repaired', echoed: true };
    const out = adjustContact(s, p, 10, 5);
    return record(
      out,
      { ...(out.legends ?? l), history: l.history.map((v) => (v === old ? c : v)) },
      old.name + ' · Made amends',
      epilogue(c),
      -1200,
      1,
    );
  }
  if (
    action.kind !== 'resolve' ||
    !['community', 'protect', 'sell', 'ally', 'delegate'].includes(action.decision)
  )
    return s;
  const a = l.active,
    p = contacts(s).find((v) => v.id === a?.id);
  if (!a || !p || a.started >= s.age) return s;
  const { allies, cost, ap, vote } = legendGuide(s, a, p);
  const ally = allies.find((v) => v.id === action.allyId);
  const community = action.decision === 'community',
    sell = action.decision === 'sell',
    protect = action.decision === 'protect',
    help = action.decision === 'ally',
    delegated = action.decision === 'delegate';
  if (
    (community && (a.goalAge == null || a.goalAge > s.age)) ||
    (sell && s.age < 16) ||
    (help && (!ally || (!cost && !ap))) ||
    (protect && ((cost > 0 && s.credits < cost) || !enough(s, ap)))
  )
    return s;
  const good = community || protect || help || (delegated && vote);
  const c: Chapter = {
    ...a,
    owner: s.name,
    ended: s.age,
    delegated,
    ending: community ? 'community' : sell ? 'sold' : good ? 'partners' : 'independent',
    ...(help && ally ? { ally: ally.name, allyId: ally.id, allyRole: ally.role } : {}),
  };
  let out = adjustContact(
    s,
    p,
    sell ? -18 : community ? 4 : good ? 10 : 2,
    sell ? -3 : good ? 6 : 1,
  );
  if (help) out = adjustContact(out, ally!, -5, 0);
  const next = { ...(out.legends ?? l), history: [c, ...l.history] };
  delete next.active;
  const body =
    (help
      ? ally!.name + ' (' + ally!.role + ') stepped in for you. '
      : delegated
        ? p.name + ' decided. '
        : '') +
    epilogue(c) +
    (good ? ' ' + stories[c.dream].perk + '.' : sell ? ' You received 1,200 cr.' : '') +
    (community ? ' You can call in one favor when you run out of actions.' : '');
  return record(
    out,
    next,
    p.name + ' · ' + endings[c.ending],
    body,
    sell ? 1200 : protect ? -cost : 0,
    protect ? ap : 0,
  );
}

export function advanceLegends(s: Life): Life {
  if (!s.legends || !s.alive || s.prison) return s;
  let out = s;
  // Echoes pay once even if the player never opens the journal.
  for (const c of s.legends.history) {
    if (c.echoed || s.age <= c.ended || (!success(c) && c.ending !== 'sold')) continue;
    const sold = c.ending === 'sold';
    const text = callbackText(c);
    const change = bound(out.stats.morale + (sold ? -6 : 4)) - out.stats.morale;
    const l = out.legends!;
    out = record(
      { ...out, stats: { ...out.stats, morale: bound(out.stats.morale + change) } },
      { ...l, history: l.history.map((v) => (v.dream === c.dream ? { ...v, echoed: true } : v)) },
      stories[c.dream].title + ' · ' + (sold ? 'Public backlash' : 'A year later'),
      text +
        (change ? ' ' + (change > 0 ? '+' : '') + change + ' morale.' : '') +
        (sold && contacts(out).some((v) => v.id === c.id)
          ? ' You can make amends in Living Legends.'
          : ''),
    );
  }
  const l = out.legends!,
    a = l.active;
  if (!a || s.age <= a.started) return out;
  if (!contacts(out).some((v) => v.id === a.id)) {
    const c: Chapter = { ...a, ended: s.age, owner: s.name, ending: 'lost' };
    const next = { ...l, history: [c, ...l.history] };
    delete next.active;
    return record(out, next, c.name + ' · ' + endings.lost, epilogue(c));
  }
  if (s.age === a.started + 1)
    return record(
      out,
      l,
      a.name + ' · Your call',
      stories[a.dream].setback + ' Open Living Legends in Story.',
    );
  // Never spend the player's money or actions when they skip a decision.
  return liveLegend(out, { kind: 'resolve', decision: 'delegate' });
}
