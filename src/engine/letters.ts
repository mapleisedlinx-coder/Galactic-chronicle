import {simulationIdentityKey} from './replay/model';
import { isLivingSpouseRelationship } from './personal/relationships';
import { prependChronicle } from './chronicle/entries';
import { earned, emptyLegends, markObjective } from './legendStories';
import { teams } from './farshoreStories';
import { directors } from './companies';
import type { CharacterState as Life } from './types';
import { getDestinyBonuses } from './destinies';
import { makeUniqueChronicleId } from './chronicleIds';
import { getBonusApStatus, grantBonusActionPoints } from './actionPoints';
import { staff, leads, type Lead } from './serviceRecord';
import { bound, hash } from './livingWorld';
import modulesLore from '../data/galactic_modules_lore.json';

const stories = modulesLore.letters.stories as unknown as readonly (readonly [
  string,
  string,
  string,
  string,
  string,
  string,
])[];
const voices: string[] = modulesLore.letters.voices;
export type Contact = {
  id: string;
  name: string;
  role: string;
  bond: number;
  group: number;
  officer?: Lead;
  associate?: boolean;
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
  if (s.serviceRecord || s.militaryCombat?.squadmates)
    for (const i of leads) {
      const member = staff[i];
      const slot = ['sol','orin','renn'][i];
      const mate = s.militaryCombat?.squadmates?.find(m=>m.id===slot);
      if(mate && !['ready','wounded'].includes(mate.status)) continue;
      // New recruits never inherit a letter or a promise from their predecessor.
      const id = 'unit:' + i + (mate?.replacementNumber
        ? ':r' + mate.replacementNumber : mate && mate.name !== member.name ? ':' + mate.name : '');
      if (
        (s.serviceRecord?.trust[i] ?? 0) > 0 || (mate && (mate.tours>0 || mate.trust>=55)) ||
        s.mail?.ties.some((t) => t.id === id) ||
        s.legends?.active?.id === id ||
        s.legends?.history.some((c) => c.id === id)
      )
        list.set(id, {
          id,
          name: mate?.name ?? member.name,
          role: mate?.role ?? member.role,
          bond: mate?.trust ?? (s.serviceRecord?.trust[i] ?? 0),
          officer: i,
          group: 4,
        });
    }
  teams.forEach((p, i) => {
    const missions = s.farshore?.sites.filter((v) => v?.crew === i).length ?? 0;
    if (!missions) return;
    const id = 'crew:' + i;
    list.set(id, {
      id,
      name: p.name,
      role: p.role + ' · Farshore',
      group: 5,
      associate: true,
      bond: bound((s.legends?.rapport[id] ?? 45) + missions * 8),
    });
  });
  for (const f of s.world?.firms ?? []) {
    const i = f.board?.chief;
    if (i == null || !directors[i]) continue;
    const id = 'chief:' + i,
      d = directors[i];
    list.set(id, {
      id,
      name: d.name,
      role: d.job + ' · ' + f.board!.name,
      group: 5,
      associate: true,
      bond: s.legends?.rapport[id] ?? 55,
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
  const seed = hash(simulationIdentityKey(s) + p.id);
  const topic =
    p.group !== 5 && t.visits < 2
      ? p.group * 2 + ((seed + t.visits) % 2)
      : 10 + ((seed + t.visits - 2) % 6);
  const index = m.promise?.id === p.id ? m.promise.story : topic;
  const [title, request, action] = stories[index];
  const last = m.history.find((h) => h.id === p.id);
  const voice = voices[seed % voices.length];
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
    people[(hash(simulationIdentityKey(s)) + s.age) % people.length]
  );
}
export function mailLocked(s: Life, minAge = 6) {
  return (
    !s.alive ||
    s.age < minAge ||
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
    chronicle: prependChronicle(entry, s.chronicle),
  };
}
export function adjustContact(s: Life, p: Contact, delta: number, morale: number) {
  const officer = p.officer;
  const out = {
    ...s,
    stats: { ...s.stats, morale: bound(s.stats.morale + morale) },
    relationships: s.relationships.map((r) =>
      r.id === p.id ? { ...r, affinity: bound(r.affinity + delta) } : r,
    ),
  };
  if (p.associate) {
    const l = s.legends ?? emptyLegends();
    // A crew member's mission bonus is already included in the displayed bond.
    const bonus = p.id.startsWith('crew:')
      ? 8 * (s.farshore?.sites.filter((v) => v?.crew === Number(p.id.at(-1))).length ?? 0)
      : 0;
    out.legends = { ...l, rapport: { ...l.rapport, [p.id]: bound(p.bond + delta) - bonus } };
  }
  if (s.world?.people.some((v) => v.id === p.id)) {
    out.world = {
      ...s.world,
      people: s.world.people.map((v) =>
        v.id !== p.id ? v : { ...v, bond: bound(p.bond + delta), grudge: bound(v.grudge - delta) },
      ),
    };
  }
  if (officer !== undefined && s.militaryCombat?.squadmates) {
    out.militaryCombat = {...s.militaryCombat, squadmates:s.militaryCombat.squadmates.map(m=>
      m.id===['sol','orin','renn'][officer] && m.status!=='kia' && m.name===p.name ?
        {...m,trust:bound(m.trust+delta)} : m)};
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
  if (cost > s.actionsRemaining && !s.sandboxRules?.unlimitedActions) return s;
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
      2 + (earned(s, 'voice') ? 3 : 0),
      'You wrote an honest note instead of making a promise. “Thanks for telling me. I’ll make other plans.”',
    ],
    kept: [12, 7 + (earned(s, 'table') ? 4 : 0), stories[index][3]],
    cancel: [-3, 0, '“I wish you could come. Thank you for letting me know.”'],
    repair: [5, 3, '“I’m glad you came back. Let’s start with something small.”'],
  };
  const [baseDelta, baseMorale, text] = responses[kind];
  const destinyMorale =
    kind === 'note' || kind === 'kept' || kind === 'repair'
      ? getDestinyBonuses(s).lettersMoraleBonus
      : 0;
  const morale = baseMorale + destinyMorale;
  const isMarriedSpouse = s.relationships.some((r) => r.id === id && isLivingSpouseRelationship(r));
  const delta = kind === 'kept' && isMarriedSpouse ? baseDelta + 3 : baseDelta;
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
  const out = adjustContact(s, p, delta, morale);
  if (!s.sandboxRules?.unlimitedActions) out.actionsRemaining -= cost;
  const replied = record(out, m, h);
  return kind === 'kept'
    ? markObjective(replied, 'table')
    : kind === 'note'
      ? markObjective(replied, 'voice')
      : replied;
}
export function helpAvailable(s: Life, id: string) {
  const t = tie(s, id);
  return (
    t.kept >= 2 &&
    !t.hurt &&
    !mailLocked(s) &&
    !s.sandboxRules?.unlimitedActions &&
    !getBonusApStatus(s).capped &&
    s.actionsRemaining === 0 &&
    s.maxActionsPerYear > 0 &&
    s.age - (s.mail?.lastHelp ?? -5) >= 5
  );
}
export function askForHelp(s: Life, id: string): Life {
  const p = contacts(s).find((c) => c.id === id);
  if (!p || !s.mail || !helpAvailable(s, id)) return s;
  const grant = grantBonusActionPoints(s, 1, p.name);
  if (grant.granted <= 0) return s;
  const memory = s.mail.history.find((h) => h.id === id && h.kind === 'kept');
  const text = memory
    ? `“I still have it. ${keepsake(memory.story)}. Let me handle your errands today.” +${grant.granted} AP.`
    : `“Leave the errands to me today.” +${grant.granted} AP.`;
  return record(
    grant.state,
    { ...s.mail, lastHelp: s.age },
    {
      id,
      name: p.name,
      role: p.role,
      story: memory?.story ?? 0,
      kind: 'support',
      age: s.age,
      text,
    },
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
        out = record(adjustContact(out, p, -12, -4), m, {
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
    if (present)
      out = { ...adjustContact(out, p, 3, 6), promotionMerit: (out.promotionMerit ?? 0) + merit };
    out = record(out, m, { ...r, age: s.age, kind: 'return', text });
    m = out.mail!;
  }
  return out;
}
