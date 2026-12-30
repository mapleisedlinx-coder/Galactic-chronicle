import type { CharacterState, ChronicleEntry, GameCatalog } from '../types';
import { archiveAndRecentChronicle } from '../chronicle/milestoneArchive';
import {
  capFirst,
  convertSecondPersonToThirdPerson,
  ensureSentenceEnding,
  lowerFirst,
  stripRedundantNovelDate,
  pickDeterministic,
  stripMarkdownAndNoise,
  stripNovelTelemetry,
  weaveLogBodyIntoClause,
} from './prose';
import type { PronounSet } from './prose';
import { detectWarTitleForEra, getEraForYear } from './scenes';

export function normalizeChronologicalEntries(state: CharacterState): ChronicleEntry[] {
  return archiveAndRecentChronicle(state)
    .reverse()
    .map((entry, idx) => ({ entry, idx }))
    .sort((a, b) => {
      if (a.entry.year !== b.entry.year) return a.entry.year - b.entry.year;
      if (a.entry.age !== b.entry.age) return a.entry.age - b.entry.age;
      return a.idx - b.idx;
    })
    .map((x) => x.entry);
}

export function isBirthOrPrologueEntry(entry: ChronicleEntry): boolean {
  const titleLower = entry.title.toLowerCase();
  return (
    titleLower.startsWith('born on ') ||
    titleLower.startsWith('chronicle opened') ||
    /^generation \d+ — .+ takes up the chronicle/.test(titleLower) ||
    titleLower.includes('a new chronicle begins') ||
    titleLower.includes('dynasty continues')
  );
}

/**
 * A chapter's span is the calendar anchor. Between scenes, signal only
 * meaningful elapsed time; never invent an exact month or season.
 */
function buildTemporalLeadIn(
  entry: ChronicleEntry,
  prevEntry: ChronicleEntry | null,
  seed: string,
  isFirstInParagraph: boolean
): string {
  if (!prevEntry) return '';
  const gap = entry.year - prevEntry.year;
  if (gap <= 0) return '';
  if (gap === 1) {
    return isFirstInParagraph
      ? pickDeterministic(seed, ['Before long', 'The following year', 'In time'])
      : '';
  }
  if (gap === 2) return 'Two years later';
  if (gap < 5) return pickDeterministic(seed, ['A few years later', 'As the years passed']);
  if (gap < 10) return 'Several years later';
  if (gap === 10) return 'A decade later';
  if (gap < 20) return 'More than a decade later';
  return 'Decades later';
}

function formatTitleClause(title: string): string {
  const clean = title.trim();
  if (!clean) return 'an unexpected turn';
  return clean;
}

export function formatChronicleBeatAsProse(
  entry: ChronicleEntry,
  prevEntry: ChronicleEntry | null,
  state: CharacterState,
  p: PronounSet,
  seedIdx: number,
  isFirstInParagraph: boolean
): string {
  const title = stripRedundantNovelDate(
    stripMarkdownAndNoise(entry.title).replace(/^(?:Era Shift|Faction Dispatch|Era Event):\s*/i, ''),
    entry.year
  );
  const rawBody = stripMarkdownAndNoise(entry.body);
  const body = stripRedundantNovelDate(
    stripNovelTelemetry(convertSecondPersonToThirdPerson(rawBody, p, state.name)),
    entry.year,
    entry.age
  );
  const seed = `${state.id}:${entry.id}:${seedIdx}`;
  const lead = buildTemporalLeadIn(entry, prevEntry, seed, isFirstInParagraph);
  const actor = isFirstInParagraph || seedIdx === 0 ? state.name : p.subject;
  const woven = body ? ensureSentenceEnding(weaveLogBodyIntoClause(body, actor)) : '';
  const titleClause = formatTitleClause(title);
  const withLead = (sentence: string) => {
    const afterComma = new RegExp(`^(?:${p.subject}|the|that|another|among|there|during)\\b`, 'i').test(sentence)
      ? lowerFirst(sentence)
      : sentence;
    return lead ? `${lead}, ${afterComma}` : capFirst(sentence);
  };

  // The record remains the source of the action. Avoid adding a second
  // imagined event (a battle, ceremony, injury, etc.) merely because a title
  // sounds dramatic. When a title is already expressed in the body, use the
  // full body rather than restating or discarding it.
  if (body && (body.toLowerCase() === title.toLowerCase() ||
      body.toLowerCase().startsWith(title.toLowerCase() + ' ') ||
      body.toLowerCase().startsWith(title.toLowerCase() + ':') ||
      body.toLowerCase().startsWith(title.toLowerCase() + '.'))) {
    return withLead(woven);
  }

  if (!woven) {
    return withLead(ensureSentenceEnding(weaveLogBodyIntoClause(titleClause, actor)));
  }

  if (entry.type === 'death') {
    // The source describes the death; don't turn a UI headline into an
    // additional event or repeat a death already expressed by the body.
    return withLead(woven);
  }

  // Let the lived scene lead. Most log headings are descriptions of what
  // the body already says, and reading both is like reading a list of
  // reports. Keep names/places that carry real narrative information.
  if (entry.type === 'career') {
    // Some career headings carry an appointment or institution omitted from
    // the short body. Turn those into an action, not a heading in disguise.
    const appointment = /^(Commissioned|Promoted|Appointed|Assigned)\s+((?:at|to|as|with)\s+.+)$/i.exec(titleClause);
    if (appointment && !body.toLowerCase().includes(appointment[2].toLowerCase())) {
      return `${withLead(woven)} ${capFirst(p.subject)} ${p.isPlural ? 'were' : 'was'} ${appointment[1].toLowerCase()} ${appointment[2]}.`;
    }
    const promotion = /^Promotion:\s*(.+)$/i.exec(titleClause);
    if (promotion && !body.toLowerCase().includes(promotion[1].toLowerCase())) {
      return `${withLead(woven)} ${capFirst(p.subject)} ${p.isPlural ? 'were' : 'was'} promoted to ${promotion[1]}.`;
    }
  }
  if (!/^(?:Era Shift|Faction Dispatch|Era Event):/i.test(entry.title) &&
      (entry.type === 'event' || entry.type === 'faction' || entry.type === 'milestone')) {
    const namedIncident = /^(?:the )?(?:Battle|Siege|Defense|Liberation|Invasion|Fall|Treaty|Campaign|Raid|Assault|Blockade|Election|Revolt|Attack) (?:of|at|over|for|on|against|in) /i.test(titleClause);
    if (namedIncident && !body.toLowerCase().includes(titleClause.toLowerCase())) {
      const named = /^the /i.test(titleClause) ? titleClause : `the ${titleClause}`;
      const following = new RegExp(`^(?:${p.subject}|the|that|there)\\b`, 'i').test(woven)
        ? lowerFirst(woven)
        : woven;
      return withLead(`during ${named}, ${following}`);
    }
    // A completed action in a faction heading may name its target (e.g.
    // "Liberated Corellian Shipyards") while the report explains how.
    if (entry.type === 'faction' && /^(Liberated|Secured|Joined|Defected|Negotiated|Captured|Returned|Departed)\b/i.test(titleClause)) {
      return `${withLead(ensureSentenceEnding(weaveLogBodyIntoClause(titleClause, actor)))} ${capFirst(woven)}`;
    }
  }
  return withLead(woven);
}

export interface PhaseBucket {
  id: string;
  title: string;
  eraLabel: string;
  minYear: number;
  maxYear: number;
  entries: ChronicleEntry[];
}

export function segmentEntriesIntoChapters(
  state: CharacterState,
  catalog: GameCatalog,
  entries: ChronicleEntry[]
): PhaseBucket[] {
  const seenAmbientTitles = new Set<string>();
  const meaningful = entries.filter((e) => {
    if (isBirthOrPrologueEntry(e)) return false;
    const titleTrim = e.title.trim();
    if (/^(?:Era Shift|Faction Dispatch|Era Event):/i.test(titleTrim)) {
      // Identical dispatches are routine; a changed report with the same
      // title may carry a different historical outcome and must stay.
      const key = titleTrim.toLowerCase() + ':' + stripMarkdownAndNoise(e.body).toLowerCase();
      if (seenAmbientTitles.has(key)) return false;
      seenAmbientTitles.add(key);
    }
    return true;
  });
  if (meaningful.length === 0) return [];

  const buckets: PhaseBucket[] = [];
  const phaseVisits = new Map<string, number>();
  let activePhase: string | undefined;
  const pushToBucket = (id: string, title: string, eraLabel: string, entry: ChronicleEntry) => {
    // Only append to the current contiguous phase. A return to an earlier
    // phase after an era transition must not reorder the novel.
    let bucket = activePhase === id ? buckets[buckets.length - 1] : undefined;
    if (!bucket) {
      const visit = (phaseVisits.get(id) ?? 0) + 1;
      phaseVisits.set(id, visit);
      activePhase = id;
      bucket = {
        id: visit === 1 ? id : `${id}_return${visit}`,
        title,
        eraLabel,
        minYear: entry.year,
        maxYear: entry.year,
        entries: [],
      };
      buckets.push(bucket);
    }
    bucket.entries.push(entry);
    bucket.minYear = Math.min(bucket.minYear, entry.year);
    bucket.maxYear = Math.max(bucket.maxYear, entry.year);
  };

  for (const entry of meaningful) {
    const era = getEraForYear(entry.year, catalog, state.eraId);
    const eraName = era?.name ?? state.eraId;

    if (entry.age < 18) {
      pushToBucket('youth', state.age===0?'The Opening Horizon':'Shadows of Youth', eraName, entry);
      continue;
    }

    if (entry.age < 28 && !entry.title.toLowerCase().includes('era transition')) {
      pushToBucket(`early_${era?.id ?? state.eraId}`, 'Setting Out Into the Stars', eraName, entry);
      continue;
    }

    if (entry.age >= 58 || entry.type === 'death') {
      pushToBucket('twilight', 'Reckoning & Twilight', eraName, entry);
      continue;
    }

    const eraKey = era?.id ?? state.eraId;
    pushToBucket(`war_${eraKey}`, detectWarTitleForEra(era), eraName, entry);
  }

  const expanded: PhaseBucket[] = [];
  for (const bucket of buckets) {
    if (bucket.id.startsWith('war_') && bucket.entries.length >= 12) {
      const mid = Math.ceil(bucket.entries.length / 2);
      const firstHalf = bucket.entries.slice(0, mid);
      const secondHalf = bucket.entries.slice(mid);
      expanded.push({
        ...bucket,
        id: `${bucket.id}_part1`,
        title: `${bucket.title} — Rising Storm`,
        minYear: firstHalf[0]!.year,
        maxYear: firstHalf[firstHalf.length - 1]!.year,
        entries: firstHalf,
      });
      expanded.push({
        ...bucket,
        id: `${bucket.id}_part2`,
        title: `${bucket.title} — High Tide`,
        minYear: secondHalf[0]!.year,
        maxYear: secondHalf[secondHalf.length - 1]!.year,
        entries: secondHalf,
      });
    } else {
      expanded.push(bucket);
    }
  }

  return expanded;
}
