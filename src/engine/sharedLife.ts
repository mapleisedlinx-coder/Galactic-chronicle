import { recordPersonInteraction } from './people/personality';
import { scholarshipDiscount } from './schoolBenefits';
import { isLivingSpouseRelationship, isKinIneligibleForRomance } from './personal/relationships';
import type { CharacterState as Life, RelationshipRecord as Person } from './types';

export const topics = [
  'argue', 'compliment', 'deep_talk', 'gift', 'checkIn', 'invitation', 'confidence',
  'reference', 'evacuation', 'job', 'home', 'birthday', 'anniversary', 'circle', 'former',
] as const;
export type Topic = typeof topics[number];
export type Message = { age: number; due: number; detail?: string; answered?: number; argumentChoice?: 0|1|2 };
export type SharedLife = {
  owner: string;
  moments: { age: number; text: string }[];
  mail: Partial<Record<Topic, Message>>;
  partnerSince?: number;
  separated?: number;
  estranged?: boolean;
  trusted?: boolean;
  tuition?: boolean;
  friendId?: string;
  friendship?: 'close' | 'strained';
};

export function temperament(r: Person) {
  let hash = 0;
  for (const c of r.id) hash = (Math.imul(hash, 31) + c.charCodeAt(0)) >>> 0;
  return (['Outgoing', 'Practical', 'Reserved'] as const)[hash % 3];
}

export const isParent = (r: Person) => ['Parent','Guardian','Mother','Father'].includes(r.role);
export const isPartner = (r: Person) => isLivingSpouseRelationship(r) || (r.alive!==false&&!isKinIneligibleForRomance(r)&&r.role==='Partner');
export const isFormer = (r: Person) => !r.married && ['Former Spouse','Former Partner','Ex-Spouse'].includes(r.role);
export const isPeer = (r: Person) => ['Classmate','Friend'].includes(r.role);
export const enabled = (s: Life) => s.alive && s.sandboxRules?.challenge == null;

// Contact IDs can survive succession. The new player never inherits someone else's inbox.
export function historyFor(s: Life, r: Person): SharedLife {
  return r.sharedLife && r.sharedLife.owner === s.id ? r.sharedLife : { owner: s.id, moments: [], mail: {} };
}
export function remember(s: Life, r: Person, text: string): Person {
  if (!enabled(s)) return r;
  const h = historyFor(s,r);
  return { ...r, sharedLife: { ...h, moments: [{ age: s.age, text }, ...h.moments].slice(0, 12) } };
}
export function queue(h: SharedLife, topic: Topic, age: number, due: number, detail?: string): SharedLife {
  if (h.mail[topic]) return h;
  return { ...h, mail: { ...h.mail, [topic]: { age, due, detail } } };
}
export function afterInteraction(s: Life, r: Person, action: string, text: string): Person {
  if (!enabled(s)) return r;
  const next = remember(s, r, text);
  let h = historyFor(s,next);
  if (action === 'deep_talk' && h.estranged) h = { ...h, estranged: false };
  if (action === 'breakup') {
    h = { ...h, separated: s.age, partnerSince: undefined, mail: {} };
  } else if (isPartner(r) && h.partnerSince == null) {
    h = { ...h, partnerSince: s.age, separated: undefined };
  }
  if (action === 'argue' || (action === 'gift' && isPeer(r)) ||
      (isParent(r) && (action === 'compliment' || action === 'deep_talk')) || action === 'checkIn') {
    // A fresh argument after a resolution is a new decision. Repeated taps never defer a pending one.
    if (action === 'argue' && h.mail.argue?.answered != null) {
      h = { ...h, mail: { ...h.mail, argue: undefined } };
    }
    h = queue(h, action, s.age, s.age + 1);
  }
  return recordPersonInteraction(s,{ ...next, sharedLife: h },action,text);
}

export function readSharedLife(raw: SharedLife | undefined, owner: string, age: number): SharedLife | undefined {
  if (!raw || !owner || raw.owner !== owner) return;
  const validAge = (v: number | undefined): v is number => Number.isInteger(v) && v! >= 0 && v! <= age;
  const mail: SharedLife['mail'] = {};
  for (const topic of topics) {
    const m = raw.mail?.[topic];
    if (!m || !validAge(m.age) || !Number.isInteger(m.due) || m.due < m.age || m.due > m.age + 12) continue;
    if (m.answered != null && (!validAge(m.answered) || m.answered < m.due)) continue;
    mail[topic] = { age: m.age, due: m.due, answered: m.answered,
      ...(topic==='argue'&&m.answered!==undefined&&[0,1,2].includes(m.argumentChoice as number)?{argumentChoice:m.argumentChoice}:{}),
      detail: typeof m.detail === 'string' ? m.detail.slice(0, 180) : undefined };
  }
  return {
    owner, mail,
    moments: Array.isArray(raw.moments) ? raw.moments.filter(m => m && validAge(m.age) && typeof m.text === 'string')
      .slice(0, 12).map(m => ({ age: m.age, text: m.text.slice(0, 500) })) : [],
    partnerSince: validAge(raw.partnerSince) ? raw.partnerSince : undefined,
    separated: validAge(raw.separated) ? raw.separated : undefined,
    estranged: raw.estranged === true,
    trusted: typeof raw.trusted === 'boolean' ? raw.trusted : undefined,
    tuition: raw.tuition === true && mail.reference?.answered != null && raw.trusted === true,
    friendId: typeof raw.friendId === 'string' ? raw.friendId : undefined,
    friendship: ['close','strained'].includes(raw.friendship ?? '') ? raw.friendship : undefined,
  };
}

export function tuitionQuote(s: Life, cost: number) {
  const sponsor = cost > 0 && enabled(s) && s.relationships.find(r => {
    const history = historyFor(s,r);
    return r.alive !== false && !r.detained && !history.estranged && history.tuition === true &&
      history.trusted === true && Number.isSafeInteger(history.mail.reference?.answered) && history.mail.reference!.answered! <= s.age &&
      history.mail.reference!.answered! >= history.mail.reference!.due &&
      s.relationships.filter(contact => contact.id === r.id).length === 1;
  });
  const afterSponsor=sponsor ? Math.max(0,cost-500):cost;
  const scholarship=scholarshipDiscount(s,afterSponsor);
  return { sponsor: sponsor || undefined, cost: afterSponsor-scholarship, scholarship };
}
