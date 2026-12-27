import { prependChronicle } from './chronicle/entries';
import { hasActionPoints, spendActionPoint } from './actionPoints';
import { makeUniqueChronicleId } from './chronicleIds';
import { decisionLock } from './commandAndKin';
import { clamp } from './enginePrimitives';
import type { CharacterState as Life } from './types';

export type Lead = 'voice' | 'relay' | 'books';
export type Filing = 'publish' | 'protect' | 'settle';
type Source = 'clerk' | 'pell' | 'rho' | 'both' | 'recorder' | 'invoice' | 'union';
type Exhibit = { id: Lead; source: Source; year: number };
export type Inquiry = {
  exhibits: Exhibit[];
  filing?: { id: Filing; year: number };
  ruled?: number;
};
export type FamilyFile = {
  parent: string;
  year: number;
  filing: Filing;
  reply?: 'archive' | 'sell';
};

// Freeze the source when interviewed. A later evacuation cannot change old testimony.
const evidence = {
  clerk: { id: 'voice', weight: 1, name: 'Ila Sen · night clerk',
    text: '“My shift started at midnight. The safety inspector had signed me out by eleven.”' },
  pell: { id: 'voice', weight: 2, name: 'Mira Pell · passenger',
    text: '“We were six in that lift. The emergency light stayed dark until you opened the doors.”' },
  rho: { id: 'voice', weight: 2, name: 'Aven Rho · engineer',
    text: '“We stripped the warning relay for parts. The replacement box came back full of sand.”' },
  both: { id: 'voice', weight: 2, name: 'Mira Pell & Aven Rho',
    text: 'Mira remembers the dark lift. Aven puts its relay on the table. The serial number matches her boarding pass.' },
  recorder: { id: 'relay', weight: 2, name: 'Ring recorder · channel 04',
    text: 'A bridge officer orders the alarm muted. Ninety seconds later the same voice certifies a successful drill.' },
  invoice: { id: 'books', weight: 1, name: 'Lantern receiving desk',
    text: 'A contractor billed the station twice for one relay. The receiving signature is missing.' },
  union: { id: 'books', weight: 2, name: 'Hearth Quay dockers',
    text: 'The owners open their freight books. Lantern paid for thirty relays. All thirty were diverted to a private yacht.' },
} as const;
export const exhibits = (file: Inquiry) => file.exhibits.map(e => ({ ...e, ...evidence[e.source] }));
export const proof = (file: Inquiry) => exhibits(file).reduce((n, e) => n + e.weight, 0);

export const findings = {
  publish: {
    label: 'Testify in public', benefit: '15% off travel for this life',
    detail: 'The station will publish every name in your file.',
    outcome: 'The board recalls the relays. At the ticket office the clerk slides a lifetime pass under the glass.',
  },
  protect: {
    label: 'Redact the names', benefit: '+8 morale',
    detail: 'Send the evidence to the repair crews in confidence.',
    outcome: 'A mechanic posts a photograph of thirty green lamps. The space below it, where the names would go, is blank.',
  },
  settle: {
    label: 'Take the settlement', benefit: '+1,600 cr · −8 morale',
    detail: 'The contractor buys your silence. The report will be sealed.',
    outcome: 'The transfer clears. The inspector puts the same seal on a fresh box of relays and waves it through.',
  },
} as const;

function record(s: Life, inquiry: Inquiry, title: string, body: string): Life {
  const { currentYear: year, age, chronicle } = s;
  const id = makeUniqueChronicleId('inquiry', year, chronicle, age);
  return { ...s, dock: { ...s.dock, inquiry },
    chronicle: prependChronicle({ id, year, age, type: 'life' as const, title, body }, chronicle) };
}

function unavailable(s: Life) {
  return decisionLock(s) || (s.sandboxRules?.challenge != null ? 'Unavailable during a challenge.' :
    s.age < 18 ? 'Available at age 18.' : '');
}

export function investigation(s: Life) {
  const file = s.dock?.inquiry ?? { exhibits: [] };
  const route = s.dock?.rescue?.route;
  const speaker = route === 'both' ? 'both' : route === 'crew' ? 'rho' : route === 'families' ? 'pell' : 'clerk';
  const union = s.dock?.port?.ending === 'community';
  const waiver = s.commission === 'logistics' || route === 'crew' || route === 'both';
  const leads = [
    { source: speaker, label: 'Record a witness', cost: 0 },
    { source: 'recorder', label: 'Recover the flight recorder', cost: waiver ? 0 : 250 },
    { source: union ? 'union' : 'invoice', label: 'Follow the freight bill', cost: 0 },
  ] as const;
  const last = file.exhibits.at(-1);
  const lock = unavailable(s) || (file.filing ? 'Already filed.' :
    last && last.year >= s.currentYear ? 'The board reconvenes next year.' :
    !hasActionPoints(s) ? 'Requires 1 action.' : '');
  return {
    file, lock, waiver,
    leads: leads.map(row => {
      const { id, weight, name } = evidence[row.source];
      return { ...row, id, weight, name, lock: lock || (row.cost > 0 && row.cost > s.credits ? 'Requires 250 cr.' : '') };
    }).filter(row => !file.exhibits.some(e => e.id === row.id)),
  };
}

export function collectEvidence(s: Life, id: Lead): Life {
  const { file, leads } = investigation(s);
  const lead = leads.find(v => v.id === id);
  if (!lead || lead.lock || file.exhibits.length >= 2) return s;
  const ap = spendActionPoint(s, 'lantern:' + id);
  if (!ap.allowed) return s;
  const item = { id, source: lead.source, year: s.currentYear };
  const source = evidence[item.source];
  return record({ ...ap.state, credits: s.credits - lead.cost }, { exhibits: [...file.exhibits, item] },
    'Lantern evidence · ' + source.name, source.text);
}

export function fileInquiry(s: Life, id: Filing): Life {
  const { file, lock } = investigation(s);
  if (lock || file.exhibits.length !== 2 || !Object.hasOwn(findings, id) ||
    (id === 'publish' && proof(file) < 3)) return s;
  const ap = spendActionPoint(s, 'lantern:hearing');
  if (!ap.allowed) return s;
  return record(ap.state, { ...file, filing: { id, year: s.currentYear } },
    'The Lantern hearing', findings[id].label + '. The board will rule next year.');
}

export function ruleOnInquiry(s: Life): Life {
  const file = s.dock?.inquiry;
  if (!s.alive || !file?.filing || file.ruled != null || file.filing.year >= s.currentYear) return s;
  const { id } = file.filing;
  const credits = s.credits + (id === 'settle' ? 1600 : 0);
  const morale = clamp(s.stats.morale + (id === 'protect' ? 8 : id === 'settle' ? -8 : 0), 0, 100);
  return record({ ...s, credits, peakCredits: Math.max(s.peakCredits, credits), stats: { ...s.stats, morale } },
    { ...file, ruled: s.currentYear }, 'Lantern ruling · ' + findings[id].label,
    findings[id].outcome + ' ' + findings[id].benefit + '.');
}

export function lanternFare(s: Life) {
  const file = s.dock?.inquiry;
  return file?.ruled != null && file.filing?.id === 'publish' ? 0.85 : 1;
}

export function leaveFile(s: Life): FamilyFile | undefined {
  const file = s.dock?.inquiry;
  if (file?.ruled != null && file.filing) {
    return { parent: s.name, year: file.ruled, filing: file.filing.id };
  }
}

export function answerFile(s: Life, reply: 'archive' | 'sell'): Life {
  const note = s.dock?.familyFile;
  if (!note || note.reply || unavailable(s) || (reply !== 'archive' && reply !== 'sell')) return s;
  const archive = reply === 'archive';
  const credits = s.credits + (archive ? 0 : 500);
  const morale = clamp(s.stats.morale + (archive ? 5 : -3), 0, 100);
  const text = archive ? 'You gave the station a copy with the names removed. +5 morale.' :
    'A collector bought the last family copy. +500 cr, −3 morale.';
  const { currentYear: year, age, chronicle } = s;
  const id = makeUniqueChronicleId('lantern-file', year, chronicle, age);
  return { ...s, credits, peakCredits: Math.max(s.peakCredits, credits), stats: { ...s.stats, morale },
    dock: { ...s.dock, familyFile: { ...note, reply } },
    chronicle: prependChronicle({ id, year, age, type: 'life' as const, title: note.parent + ' · The Lantern file', body: text }, chronicle) };
}

// Reject forged stage jumps and unknown sources, preserving the rest of the save.
export function readInquiry(raw?: Inquiry): Inquiry | undefined {
  if (!raw || !Array.isArray(raw.exhibits) || !raw.exhibits.length || raw.exhibits.length > 2) return;
  const items: Exhibit[] = [];
  for (const item of raw.exhibits) {
    if (!item || typeof item.source !== 'string' || !Object.hasOwn(evidence, item.source) ||
      evidence[item.source].id !== item.id || !Number.isSafeInteger(item.year) ||
      items.some(v => v.id === item.id || v.year >= item.year)) return;
    items.push({ id: item.id, source: item.source, year: item.year });
  }
  const result: Inquiry = { exhibits: items };
  const f = raw.filing;
  if (f) {
    if (items.length !== 2 || !Number.isSafeInteger(f.year) || f.year <= items[1].year ||
      typeof f.id !== 'string' || !Object.hasOwn(findings, f.id) || (f.id === 'publish' && proof(result) < 3)) return;
    result.filing = { id: f.id, year: f.year };
  }
  if (raw.ruled != null) {
    if (!f || !Number.isSafeInteger(raw.ruled) || raw.ruled <= f.year) return;
    result.ruled = raw.ruled;
  }
  return result;
}

export function readFamilyFile(raw?: FamilyFile): FamilyFile | undefined {
  if (!raw || typeof raw.parent !== 'string' || !raw.parent || raw.parent.length > 150 ||
    !Number.isSafeInteger(raw.year) || typeof raw.filing !== 'string' || !Object.hasOwn(findings, raw.filing) ||
    (raw.reply !== undefined && raw.reply !== 'archive' && raw.reply !== 'sell')) return;
  return { parent: raw.parent, year: raw.year, filing: raw.filing, reply: raw.reply };
}
