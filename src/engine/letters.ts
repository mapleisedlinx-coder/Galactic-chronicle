import type { CharacterState as Life } from './types';
import { makeUniqueChronicleId } from './chronicleIds';
import { staff, leads, type Lead } from './serviceRecord';
import { bound, hash } from './livingWorld';

const stories = [
  [
    'The old kitchen',
    'I found the recipe written on the back of a bill. Can we try it together next year?',
    'Cook together',
    'We burned the first batch and ate the second one standing up.',
    'A stained recipe card',
    'I still make too much. I always set a place for you.',
  ],
  [
    'Two tickets',
    'I have two seats on the last night train before it closes. Will you take the window next year?',
    'Ride the night train',
    'We counted the lights until the sea went dark.',
    'A punched ticket',
    'They took the tracks up. I saved both tickets.',
  ],
  [
    'Opening night',
    'I get one line in the school play next year. Could you sit where I can see you?',
    'Take the front row',
    'When I forgot my line, you mouthed the words.',
    'A folded program',
    'I can speak in front of a crowd now. I still look for you first.',
  ],
  [
    'The little garden',
    'I want to plant a garden in those empty cargo bins next year. Can you help?',
    'Plant the garden',
    'We wrote our names on two seed packets.',
    'A pressed flower',
    'A vine reached the next balcony. The neighbors are growing their own now.',
  ],
  [
    'Our first address',
    'The building where we first lived together is coming down next year. One more walk?',
    'Walk home together',
    'We traced our old rooms on the pavement in chalk.',
    'A brass door number',
    'I hung it above our door. Every house we share gets the same number now.',
  ],
  [
    'Just us',
    'Next year can we keep one night free? No errands. No work calls. Just us.',
    'Make time for two',
    'We danced in the kitchen to a radio that kept losing the signal.',
    'A saved song',
    'That station went silent. I found the song again.',
  ],
  [
    'A fresh start',
    'I am tired of arguing over who came first. Meet at the old track next year?',
    'Meet at the track',
    'We crossed the line together. Neither of us looked at the clock.',
    'A faded race bib',
    'For once I was glad to have company at the finish.',
  ],
  [
    'The other side',
    'You know the story people tell about us. Could we write our own version next year?',
    'Write it together',
    'We agreed on the first sentence. It took us all afternoon.',
    'A page in two hands',
    'I read our account at the reunion. Nobody interrupted.',
  ],
  [
    'Roll call',
    'Will you come to the unit reunion next year? There are people I want to thank in person.',
    'Join the reunion',
    'We passed around an old photograph and filled in every missing name.',
    'A signed unit photo',
    'I sent a copy to every address we found. They all wrote back.',
  ],
  [
    'The empty chair',
    'Next year is the first intake since we left the academy. Would you welcome them with me?',
    'Welcome the new class',
    'One cadet asked whether we ever felt homesick. We both said yes.',
    'An academy pin',
    'That cadet is looking after the new arrivals now.',
  ],
  [
    'Before sunrise',
    'The harbor lanterns come out next year. Save me a place on the roof?',
    'Watch the lanterns',
    'We stayed long enough to watch the cleaners catch the last light.',
    'A paper lantern',
    'The lantern still lights up if you twist the base just right.',
  ],
  [
    'One small song',
    'I have half a melody and no ending. Can we finish it next year?',
    'Finish the song',
    'We recorded it in the stairwell because the echoes sounded like a choir.',
    'A pocket recording',
    'Someone was humming our song on the ferry this morning.',
  ],
  [
    'The long table',
    'I want to host a meal for everyone who feels alone next year. Will you help?',
    'Set the table',
    'We borrowed every chair in the building.',
    'A hand-painted bowl',
    'We need a second table this year.',
  ],
  [
    'A map of home',
    'Can we draw a map next year of the places we never want to forget?',
    'Draw the map',
    'We left the streets out and marked every good hiding place.',
    'A map with no roads',
    'I went back. The little blue bench is still there.',
  ],
  [
    'The first snow',
    'Next year, meet me at the weather dome when they turn on the snow?',
    'Meet at the dome',
    'We made a tiny snow village on the rail.',
    'A glass snowflake',
    'The dome is closed for repairs. I kept a piece of winter for you.',
  ],
  [
    'Time capsule',
    'Meet me at the docks next year? I found a tin big enough for two letters to our future selves.',
    'Seal the capsule',
    'We tucked the tin into a hollow stair and made a secret mark.',
    'A dented tin',
    'We were right about almost nothing. We were right about staying friends.',
  ],
] as const;
export type Contact = {
  id: string;
  name: string;
  role: string;
  bond: number;
  group: number;
  officer?: Lead;
};
type Kind =
  'pledge' | 'note' | 'kept' | 'cancel' | 'missed' | 'repair' | 'return' | 'farewell' | 'support';
type Memory = {
  id: string;
  name: string;
  role: string;
  age: number;
  story: number;
  kind: Kind;
  text: string;
};
type Tie = { id: string; kept: number; hurt: boolean; visits: number };
export interface Mail {
  lastAge: number;
  lastHelp?: number;
  promise?: Memory;
  ties: Tie[];
  history: Memory[];
  returns: Memory[];
  album: { owner: string; name: string; item: string; text: string }[];
}
const blank = (): Mail => ({ lastAge: -1, ties: [], history: [], returns: [], album: [] });
export const keepsake = (index: number) => stories[index][4];
export function loadMail(mail?: Mail) {
  if (!mail) return;
  const str = (x: unknown) => typeof x === 'string';
  const num = (x: unknown) => Number.isSafeInteger(x);
  const memory = (m: Memory) =>
    m &&
    str(m.id) &&
    str(m.name) &&
    str(m.role) &&
    num(m.age) &&
    num(m.story) &&
    stories[m.story] &&
    str(m.text) &&
    str(m.kind);
  if (
    num(mail.lastAge) &&
    (mail.lastHelp == null || num(mail.lastHelp)) &&
    (!mail.promise || memory(mail.promise)) &&
    Array.isArray(mail.ties) &&
    mail.ties.every(
      (t) =>
        t &&
        str(t.id) &&
        num(t.kept) &&
        t.kept >= 0 &&
        num(t.visits) &&
        t.visits >= 0 &&
        typeof t.hurt === 'boolean',
    ) &&
    Array.isArray(mail.history) &&
    mail.history.every(memory) &&
    Array.isArray(mail.returns) &&
    mail.returns.every(memory) &&
    Array.isArray(mail.album) &&
    mail.album.every((a) => a && str(a.item) && str(a.text) && str(a.name) && str(a.owner))
  )
    return mail;
}
export function inheritMail(parent: Life): Mail | undefined {
  const m = parent.mail;
  if (!m) return;
  const album = [
    ...m.history
      .filter((h) => h.kind === 'kept')
      .map((h) => ({ owner: parent.name, name: h.name, item: keepsake(h.story), text: h.text })),
    ...m.album,
  ].slice(0, 20);
  return album.length ? { ...blank(), album } : undefined;
}
export function contacts(s: Life): Contact[] {
  const list = new Map<string, Contact>();
  const dead = new Set(s.relationships.filter((r) => r.alive === false).map((r) => r.id));
  for (const p of s.world?.people ?? []) {
    if (!p.alive) {
      dead.add(p.id);
      continue;
    }
    list.set(p.id, {
      id: p.id,
      name: p.name,
      role: p.grudge > 0 ? 'Rival' : p.career,
      bond: p.bond,
      group: p.grudge > 0 ? 3 : 5,
    });
  }
  for (const r of s.relationships) {
    if (dead.has(r.id) || r.detained || (r.age ?? 10) < 5) {
      list.delete(r.id);
      continue;
    }
    const group =
      list.get(r.id)?.group ??
      (r.isChild
        ? 1
        : r.married || r.role === 'Partner'
          ? 2
          : /parent|guardian/i.test(r.role)
            ? 0
            : /rival/i.test(r.role)
              ? 3
              : 5);
    list.set(r.id, {
      id: r.id,
      name: r.name,
      role: r.relationTitle || r.role,
      bond: r.affinity,
      group,
    });
  }
  for (const id of dead) list.delete(id);
  if (s.serviceRecord)
    for (const i of leads) {
      const member = staff[i];
      if (s.serviceRecord.trust[i] > 0 || s.mail?.ties.some((t) => t.id === 'unit:' + i))
        list.set('unit:' + i, {
          id: 'unit:' + i,
          name: member.name,
          role: member.role,
          bond: s.serviceRecord.trust[i],
          officer: i,
          group: 4,
        });
    }
  return [...list.values()];
}
export function tie(s: Life, id: string) {
  return s.mail?.ties.find((t) => t.id === id) ?? { id, visits: 0, kept: 0, hurt: false };
}
export function due(s: Life) {
  return s.mail?.promise &&
    s.age > s.mail.promise.age &&
    !s.prison &&
    contacts(s).some((p) => p.id === s.mail?.promise?.id)
    ? s.mail.promise
    : undefined;
}
export function letter(s: Life, p: Contact) {
  const m = s.mail ?? blank(),
    t = tie(s, p.id);
  const seed = hash(s.id + p.id);
  const topic =
    p.group !== 5 && t.visits < 2
      ? p.group * 2 + ((seed + t.visits) % 2)
      : 10 + ((seed + t.visits - 2) % 6);
  const index = m.promise?.id === p.id ? m.promise.story : topic;
  const [title, request, action] = stories[index];
  const last = m.history.find((h) => h.id === p.id);
  const voice = [
    'I hope you still remember.',
    'I almost forgot to ask.',
    'I have an idea.',
    'I’ve rewritten this three times.',
  ][seed % 4];
  const opening = t.hurt
    ? 'You said you would be there. I waited. I need to know I can count on you.'
    : t.kept >= 2
      ? 'You are the first person I wanted to ask.'
      : voice;
  return { title, request, action, opening, index, last, t };
}
export function recommended(s: Life, people: Contact[]) {
  if (!people.length) return undefined;
  const pending = s.mail?.promise?.id;
  const latest = s.mail?.history[0];
  const id = pending ?? (latest?.age === s.age ? latest.id : undefined);
  return (
    people.find((p) => p.id === id) ??
    people.find((p) => tie(s, p.id).hurt) ??
    people[(hash(s.id) + s.age) % people.length]
  );
}
export function mailLocked(s: Life) {
  return (
    !s.alive ||
    s.age < 6 ||
    !!(
      s.prison ||
      s.pendingEventId ||
      s.pendingTransitionId ||
      s.pendingCareerMilestoneId ||
      s.pendingPromotionOffer ||
      s.electionState?.pendingResolution ||
      s.worldStory?.pendingArrival
    )
  );
}
function record(s: Life, m: Mail, h: Memory) {
  const entry = {
    id: makeUniqueChronicleId('mail', s.currentYear, s.chronicle, s.age),
    type: 'life' as const,
    year: s.currentYear,
    age: s.age,
    title: h.name + ' · ' + (h.kind === 'support' ? 'A helping hand' : stories[h.story][0]),
    body: h.text,
  };
  return {
    ...s,
    mail: { ...m, history: [h, ...m.history].slice(0, 60) },
    chronicle: [entry, ...s.chronicle].slice(0, 120),
  };
}
function adjust(s: Life, p: Contact, delta: number, morale: number) {
  const officer = p.officer;
  const out = {
    ...s,
    stats: { ...s.stats, morale: bound(s.stats.morale + morale) },
    relationships: s.relationships.map((r) =>
      r.id === p.id ? { ...r, affinity: bound(r.affinity + delta) } : r,
    ),
  };
  if (s.world?.people.some((v) => v.id === p.id)) {
    out.world = {
      ...s.world,
      people: s.world.people.map((v) =>
        v.id !== p.id ? v : { ...v, bond: bound(p.bond + delta), grudge: bound(v.grudge - delta) },
      ),
    };
  }
  if (officer !== undefined && s.serviceRecord && Math.abs(delta) >= 5) {
    const trust: [number, number, number] = [...s.serviceRecord.trust];
    trust[officer] = Math.min(3, Math.max(0, trust[officer] + Math.sign(delta)));
    out.serviceRecord = { ...s.serviceRecord, trust };
  }
  return out;
}
function updateTie(m: Mail, t: Tie) {
  return { ...m, ties: [t, ...m.ties.filter((v) => v.id !== t.id)] };
}
export type Reply = 'pledge' | 'note' | 'kept' | 'cancel' | 'repair';
export function answer(s: Life, id: string, kind: Reply): Life {
  const p = contacts(s).find((v) => v.id === id);
  let m = s.mail ?? blank();
  if (!p || mailLocked(s) || m.lastAge >= s.age) return s;
  const { index, action, t } = letter(s, p);
  const cost = kind === 'kept' || kind === 'repair' ? 1 : 0;
  if (cost > s.actionsRemaining) return s;
  const pending = due(s);
  if (
    m.promise
      ? pending?.id !== id || !(kind === 'kept' || kind === 'cancel')
      : t.hurt
        ? kind !== 'repair'
        : !(kind === 'pledge' || kind === 'note')
  )
    return s;
  const responses: Record<Reply, [number, number, string]> = {
    pledge: [0, 0, `You promised to meet next year. ${action} · 1 AP at age ${s.age + 1}.`],
    note: [
      2,
      2,
      'You wrote an honest note instead of making a promise. “Thanks for telling me. I’ll make other plans.”',
    ],
    kept: [12, 7, stories[index][3]],
    cancel: [-3, 0, '“I wish you could come. Thank you for letting me know.”'],
    repair: [5, 3, '“I’m glad you came back. Let’s start with something small.”'],
  };
  const [delta, morale, text] = responses[kind];
  const h = { id, name: p.name, role: p.role, story: index, age: s.age, kind, text };
  m = updateTie(m, {
    ...t,
    visits: t.visits + Number(kind === 'pledge' || kind === 'note'),
    kept: t.kept + Number(kind === 'kept'),
    hurt: false,
  });
  m.lastAge = s.age;
  if (kind === 'pledge') m.promise = h;
  else delete m.promise;
  if (kind === 'kept') m.returns = [...m.returns, h];
  const out = adjust(s, p, delta, morale);
  if (!s.sandboxRules?.unlimitedActions) out.actionsRemaining -= cost;
  return record(out, m, h);
}
export function helpAvailable(s: Life, id: string) {
  const t = tie(s, id);
  return (
    t.kept >= 2 &&
    !t.hurt &&
    !mailLocked(s) &&
    !s.sandboxRules?.unlimitedActions &&
    s.actionsRemaining === 0 &&
    s.maxActionsPerYear > 0 &&
    s.age - (s.mail?.lastHelp ?? -5) >= 5
  );
}
export function askForHelp(s: Life, id: string): Life {
  const p = contacts(s).find((c) => c.id === id);
  if (!p || !s.mail || !helpAvailable(s, id)) return s;
  const memory = s.mail.history.find((h) => h.id === id && h.kind === 'kept');
  const text = memory
    ? `“I still have it. ${keepsake(memory.story)}. Let me handle your errands today.” +1 AP.`
    : '“Leave the errands to me today.” +1 AP.';
  return record(
    { ...s, actionsRemaining: 1 },
    { ...s.mail, lastHelp: s.age },
    { id, name: p.name, role: p.role, story: memory?.story ?? 0, kind: 'support', age: s.age, text },
  );
}
export function advanceMail(s: Life): Life {
  const old = s.mail;
  if (!old || !s.alive || (!old.promise && !old.returns.length)) return s;
  const people = contacts(s);
  let m = { ...old },
    out = s;
  const promise = m.promise;
  if (promise && s.age > promise.age) {
    const p = people.find((v) => v.id === promise.id);
    if (!p || s.prison || s.age > promise.age + 1) {
      delete m.promise;
      if (p && !s.prison) {
        m = updateTie(m, { ...tie(s, p.id), hurt: true });
        out = record(adjust(out, p, -12, -4), m, {
          ...promise,
          age: s.age,
          kind: 'missed',
          text: 'You never arrived. A message waits. “I thought we had a plan.”',
        });
      } else
        out = record(out, m, {
          ...promise,
          age: s.age,
          kind: 'farewell',
          text: 'You could no longer meet. The letter stays in your album.',
        });
      m = out.mail!;
    }
  }
  const ready = m.returns.filter((r) => s.age >= r.age + 3);
  if (!ready.length) return out;
  m = { ...m, returns: m.returns.filter((r) => s.age < r.age + 3) };
  for (const r of ready) {
    const p = people.find((v) => v.id === r.id);
    const present = p && !tie(out, r.id).hurt;
    const merit =
      present && s.currentJobId && p.officer !== undefined
        ? Math.min(5, 100 - (out.promotionMerit ?? 0))
        : 0;
    const text = present
      ? `“${stories[r.story][5]}” +6 morale${merit ? ' · +' + merit + ' merit' : ''}.`
      : `You rediscover a keepsake from age ${r.age}. ${keepsake(r.story)}.`;
    if (present) out = { ...adjust(out, p, 3, 6), promotionMerit: (out.promotionMerit ?? 0) + merit };
    out = record(out, m, { ...r, age: s.age, kind: 'return', text });
    m = out.mail!;
  }
  return out;
}
