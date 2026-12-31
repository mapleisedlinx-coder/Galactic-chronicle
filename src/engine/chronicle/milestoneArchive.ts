import type { CharacterState, ChronicleEntry } from '../types';

/**
 * A separate, bounded record of actual moments already written to the life.
 * Never reconstruct a lost entry from current stats, a title, or career history.
 */
export interface MilestoneArchive {
  owner: string;
  entries: ChronicleEntry[];
}

export const MILESTONE_ARCHIVE_LIMIT = 360;
const TITLE_LIMIT = 240;
const BODY_LIMIT = 1200;
const ENTRY_TYPES: ReadonlySet<string> = new Set(['milestone','career','event','life','faction','warning','death']);
const ambient = /^(?:Era Shift|Faction Dispatch|Era Event|Life Ribbon Earned):/i;
const origin = /^(?:Born on |Chronicle Opened|Generation \d+\b)|dynasty continues|a new chronicle begins/i;
const family = /\b(?:Romantic Partner|Wedding|Marriage|Married|Divorc(?:ed|e)|Engaged|Betrothed|Parted Ways|Child Born|Twins Born|Heir Born|Grandchild Born|Adopted Foundling|Passed Away|Widowed|Vows|Separated)\b/i;
const career = /^(?:Hired:|Commissioned:|Resigned\b|Retired\b|Returned from Retirement|Dismissed\b|Fired\b|Laid Off\b|Career Milestone|Graduated\b|Graduation\b|Family company transferred|Impeached\b|Expelled From Office)|\b(?:Investiture|Career Promotion|Ascension|Professional Qualification|Earned .+? certification)\b/i;
const historic = /\b(?:Turning Point|Divergence Fork|New Galactic Era|Allegiance Shifted|Became unaligned|Faction Preserved|Sovereign Consolidation|Confidence review|Historical Settlement)\b/i;

function importance(entry: ChronicleEntry): number {
  if (entry.type === 'death' || origin.test(entry.title) || family.test(entry.title) || historic.test(entry.title)) return 3;
  if (ambient.test(entry.title)) return 0;
  if(entry.type==='life'&&/^interest_memento/.test(entry.id)&&/^Interest kept:/.test(entry.title)) return 2;
  // Retain recorded moving and ownership history, not the assets themselves.
  if (entry.type === 'life' && (/^chron_house_/.test(entry.id)&&/^Relocated:/.test(entry.title) ||
      /^re_(?:buy|sell|primary)_/.test(entry.id)&&/^(?:Purchased |Leased |Sold |Ended Lease:|Primary Residence:)/.test(entry.title))) return 2;
  if (entry.type === 'milestone' || (entry.type === 'career' && (career.test(entry.title) ||
      /^(?:job|promo|resign|retire|company_handover|profession_review|clubHire)_/.test(entry.id))) ||
      (entry.type === 'faction' && /^(?:defect|allegiance|transition)_/.test(entry.id))) return 2;
  // Real resolved encounter choices; not every annual ambient dispatch.
  if (entry.type === 'event' && /^ev_/.test(entry.id)) return 1;
  if (entry.type === 'life' && /^local-chapter_/.test(entry.id) && /^Local chapter (?:joined|closed|ended)/.test(entry.title)) return 2;
  if (entry.type === 'life' && /^director_/.test(entry.id)) return 1;
  return 0;
}

/** A compound key guards against ID-counter reuse across old saves/reloads. */
export const archivedMomentKey = (e: ChronicleEntry): string =>
  [e.id,e.year,e.age,e.type,e.title].join('\u0000');

function compactText(text: string, limit: number): string {
  return text.length <= limit ? text : text.slice(0,limit-1) + '…';
}

function readEntry(raw: unknown, maxYear = Infinity, maxAge = Infinity): ChronicleEntry | null {
  if (!raw || typeof raw !== 'object') return null;
  const row = raw as Partial<ChronicleEntry>;
  if (typeof row.id !== 'string' || !row.id || row.id.length > 400 ||
      !Number.isSafeInteger(row.year) || row.year! > maxYear ||
      !Number.isSafeInteger(row.age) || row.age! < 0 || row.age! > maxAge ||
      typeof row.type !== 'string' || !ENTRY_TYPES.has(row.type) ||
      typeof row.title !== 'string' || !row.title.trim() || typeof row.body !== 'string') return null;
  return {id:row.id,year:row.year!,age:row.age!,type:row.type as ChronicleEntry['type'],
    title:compactText(row.title,TITLE_LIMIT),body:compactText(row.body,BODY_LIMIT)};
}

/** Keep the actual earliest opening and final passing even if a long life exceeds the archive cap. */
function chooseBounded(entries: ChronicleEntry[]): ChronicleEntry[] {
  const newest = entries.map((entry,index)=>({entry,index})).sort((a,b)=>
    b.entry.year-a.entry.year || b.entry.age-a.entry.age || a.index-b.index).map(x=>x.entry);
  if (newest.length <= MILESTONE_ARCHIVE_LIMIT) return newest;
  const indexes = newest.map((entry,index)=>({entry,index}));
  const firstOpening = indexes.filter(x=>origin.test(x.entry.title)).at(-1);
  const finalPassing = indexes.find(x=>x.entry.type==='death');
  const keep = new Set<number>();
  if (firstOpening) keep.add(firstOpening.index);
  if (finalPassing) keep.add(finalPassing.index);
  for (const {index} of [...indexes].sort((a,b)=>importance(b.entry)-importance(a.entry)||a.index-b.index)) {
    if (keep.size >= MILESTONE_ARCHIVE_LIMIT) break;
    keep.add(index);
  }
  return newest.filter((_,index)=>keep.has(index));
}

// Array-local, weakly held handoff for real major records discarded inside a
// single engine operation before the resulting state reaches a save boundary.
// It is not a global history store and never survives independently of a life.
const droppedBeforeCommit = new WeakMap<readonly ChronicleEntry[], ChronicleEntry[]>();
export function discardedMilestones(entries: readonly ChronicleEntry[] | undefined): readonly ChronicleEntry[] {
  return entries ? droppedBeforeCommit.get(entries) ?? [] : [];
}
export function rememberTruncatedMilestones(result: ChronicleEntry[], sources: readonly (readonly ChronicleEntry[])[],
    dropped: readonly ChronicleEntry[]): ChronicleEntry[] {
  const inherited = [...new Set(sources.map(source=>droppedBeforeCommit.get(source)).filter((list):list is ChronicleEntry[]=>!!list?.length))];
  const fresh = dropped.filter(row=>row && typeof row.title === 'string' && typeof row.id === 'string' && importance(row)>0);
  if (!fresh.length && inherited.length <= 1) {
    if (inherited.length) droppedBeforeCommit.set(result,inherited[0]);
    return result;
  }
  const byKey = new Map<string,ChronicleEntry>();
  for (const row of [...fresh,...inherited.flat()]) {
    const entry = readEntry(row);
    if (!entry) continue;
    const key = archivedMomentKey(entry);
    if (!byKey.has(key)) byKey.set(key,entry);
  }
  if (byKey.size) droppedBeforeCommit.set(result,chooseBounded([...byKey.values()]));
  return result;
}

export function readMilestoneArchive(raw: unknown, owner: string, maxYear = Infinity, maxAge = Infinity): MilestoneArchive | undefined {
  if (!owner || !raw || typeof raw !== 'object') return undefined;
  const input = raw as Partial<MilestoneArchive>;
  if (input.owner !== owner || !Array.isArray(input.entries)) return undefined;
  const seen = new Set<string>();
  const entries: ChronicleEntry[] = [];
  for (const candidate of input.entries) {
    const entry = readEntry(candidate,maxYear,maxAge);
    if (!entry) continue;
    const key = archivedMomentKey(entry);
    if (!seen.has(key)) {seen.add(key); entries.push(entry);}
  }
  return {owner,entries:chooseBounded(entries)};
}

// A branch may share its character ID with the source timeline; don't mix
// a different branch's previous state into a snapshot being committed.
const sameLife = (a: CharacterState, b: CharacterState) =>
  a.id === b.id && (a.timeline?.id ?? null) === (b.timeline?.id ?? null);

/**
 * The feed's legacy ID repair retains each original row and its position.
 * Carry that exact old→new identity mapping into archived and previous copies
 * before merging them. Matching independently authored titles alone is unsafe.
 */
export function alignArchiveAfterChronicleDedupe(state: CharacterState, chronicle: ChronicleEntry[],
    previous?: CharacterState): { state: CharacterState; previous?: CharacterState; discarded: readonly ChronicleEntry[] } {
  const prior = previous && sameLife(previous,state) ? previous : undefined;
  if (chronicle === state.chronicle) return {state,previous:prior,discarded:discardedMilestones(state.chronicle)};
  const ids = new Map<string,{body:string;id:string}[]>();
  state.chronicle.forEach((row,index)=>{
    const original = readEntry(row);
    const repaired = chronicle[index];
    if (!original || !repaired) return;
    const key = archivedMomentKey(original);
    const matches = ids.get(key) ?? [];
    matches.push({body:original.body,id:repaired.id});
    ids.set(key,matches);
  });
  function remap(rows: readonly ChronicleEntry[]): ChronicleEntry[] {
    return rows.map(row=>{
      const original = readEntry(row);
      if (!original) return row;
      const matches = ids.get(archivedMomentKey(original));
      if (!matches?.length) return row;
      // Most legacy collisions have different dates/titles. If the compound
      // identity itself collides, accept only an unambiguous exact source body.
      const exact = matches.filter(match=>match.body === original.body);
      const match = matches.length === 1 ? matches[0] : exact.length === 1 ? exact[0] : undefined;
      return match && match.id !== row.id ? {...row,id:match.id} : row;
    });
  }
  const remapArchive = (archive?: MilestoneArchive) =>
    archive && Array.isArray(archive.entries) ? {...archive,entries:remap(archive.entries)} : archive;
  return {
    state:{...state,chronicle,milestoneArchive:remapArchive(state.milestoneArchive)},
    previous:prior ? {...prior,chronicle:remap(prior.chronicle),milestoneArchive:remapArchive(prior.milestoneArchive)} : undefined,
    discarded:[...remap(discardedMilestones(state.chronicle)),...remap(discardedMilestones(prior?.chronicle))],
  };
}

/**
 * Snapshot known real records before the short feed drops them. Recent/live
 * copies take precedence over archived copies of the same moment. The feed
 * itself stays unchanged.
 */
export function captureMilestoneArchive(state: CharacterState, previous?: CharacterState, uncutEntries?: readonly ChronicleEntry[]): CharacterState {
  const before = previous && sameLife(previous,state) ? previous : undefined;
  const existing = state.milestoneArchive?.owner === state.id && Array.isArray(state.milestoneArchive.entries)
    ? state.milestoneArchive.entries : undefined;
  const priorArchive = before?.milestoneArchive?.owner === state.id && Array.isArray(before.milestoneArchive.entries)
    ? before.milestoneArchive.entries : undefined;
  const archive = new Map<string, ChronicleEntry>();
  function add(entries: readonly ChronicleEntry[] | undefined, onlyMajor: boolean) {
    for (const row of entries ?? []) {
      if (onlyMajor && (!row || typeof row.title !== 'string' || typeof row.id !== 'string' || !importance(row))) continue;
      const entry = readEntry(row,state.currentYear,state.age);
      if (!entry) continue;
      const key = archivedMomentKey(entry);
      if (!archive.has(key)) archive.set(key,entry);
    }
  }
  // Preserve the full source order where a yearly buffer is available.
  add(state.chronicle,true);
  add(uncutEntries,true);
  add(discardedMilestones(state.chronicle),true);
  add(before?.chronicle,true);
  add(discardedMilestones(before?.chronicle),true);
  add(existing,false);
  if (priorArchive !== existing) add(priorArchive,false);
  const entries = chooseBounded([...archive.values()]);
  if (existing?.length === entries.length && entries.every((entry,index)=>
    archivedMomentKey(entry) === archivedMomentKey(existing[index]) && entry.body === existing[index].body
  )) return state;
  return {...state,milestoneArchive:{owner:state.id,entries}};
}

/** Biography sees all retained moments, preferring the original recent entry
 * and preserving its complete body. The ordinary feed is not enlarged. */
export function archiveAndRecentChronicle(state: CharacterState): ChronicleEntry[] {
  const archive = readMilestoneArchive(state.milestoneArchive,state.id,state.currentYear,state.age);
  const result: ChronicleEntry[] = [];
  const seen = new Set<string>();
  for (const entry of [...state.chronicle,...(archive?.entries??[])]) {
    // Archive titles are bounded; compare the same bounded representation
    // even when the normal feed still has the full title.
    const key = archivedMomentKey({...entry,title:compactText(entry.title,TITLE_LIMIT)});
    if (!seen.has(key)) {seen.add(key); result.push(entry);}
  }
  return result;
}
