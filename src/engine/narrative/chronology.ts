import type { CharacterState, ChronicleEntry, GameCatalog } from '../types';
import { formatGalacticYear } from '../enginePrimitives';
import {
  capFirst,
  convertSecondPersonToThirdPerson,
  ensureSentenceEnding,
  lowerFirst,
  pickDeterministic,
  stripMarkdownAndNoise,
  stripNovelTelemetry,
  weaveLogBodyIntoClause,
} from './prose';
import type { PronounSet } from './prose';
import { detectWarTitleForEra, getEraForYear } from './scenes';

export function normalizeChronologicalEntries(state: CharacterState): ChronicleEntry[] {
  return [...state.chronicle]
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
    entry.age <= 0 ||
    titleLower.includes('born on') ||
    titleLower.includes('a new chronicle begins') ||
    titleLower.includes('dynasty continues')
  );
}

function ordinal(n: number): string {
  const abs = Math.abs(Math.round(n));
  const mod100 = abs % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${abs}th`;
  switch (abs % 10) {
    case 1:
      return `${abs}st`;
    case 2:
      return `${abs}nd`;
    case 3:
      return `${abs}rd`;
    default:
      return `${abs}th`;
  }
}

function buildTemporalLeadIn(
  entry: ChronicleEntry,
  prevEntry: ChronicleEntry | null,
  p: PronounSet,
  seed: string,
  isFirstInParagraph: boolean
): string {
  const yearLabel = formatGalacticYear(entry.year);
  const yearGap = prevEntry ? entry.year - prevEntry.year : null;

  if (!isFirstInParagraph && yearGap !== null) {
    if (yearGap === 0) {
      return pickDeterministic(seed, [
        'That same season',
        'Before the year had even burned out',
        `Months later in ${yearLabel}`,
      ]);
    }
    if (yearGap === 1) {
      return pickDeterministic(seed, [
        `The following rotation, in ${yearLabel}`,
        `A single year later in ${yearLabel}`,
        `When ${yearLabel} broke across the sector`,
      ]);
    }
    if (yearGap > 1 && yearGap <= 4) {
      return pickDeterministic(seed, [
        `${yearGap} years later, in ${yearLabel}`,
        `By ${yearLabel}`,
        `Not long after, in ${yearLabel}`,
      ]);
    }
  }

  if (isFirstInParagraph) {
    return pickDeterministic(seed, [
      `In ${yearLabel}, at age ${entry.age}`,
      `By ${yearLabel}, in ${p.possessive} ${ordinal(entry.age)} year`,
      `When ${yearLabel} arrived`,
      `As ${yearLabel} unfolded`,
    ]);
  }

  return pickDeterministic(seed, [
    `In ${yearLabel}`,
    `By ${yearLabel}`,
    `As the hyperlanes shifted in ${yearLabel}`,
    `History closed in during ${yearLabel}`,
  ]);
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
  const title = stripMarkdownAndNoise(entry.title).replace(
    /^(?:Era Shift|Faction Dispatch|Era Event):\s*/i,
    ''
  );
  const rawBody = stripMarkdownAndNoise(entry.body);
  const body = stripNovelTelemetry(convertSecondPersonToThirdPerson(rawBody, p, state.name));

  const hasDistinctBody =
    body.length > 0 &&
    body.toLowerCase() !== title.toLowerCase() &&
    !body.toLowerCase().startsWith(title.toLowerCase());

  const seed = `${state.id}:${entry.id}:${seedIdx}`;
  const leadIn = buildTemporalLeadIn(entry, prevEntry, p, seed, isFirstInParagraph);
  const actorRef = seedIdx % 2 === 0 ? state.name : p.subject;
  const wovenBody = hasDistinctBody ? ensureSentenceEnding(weaveLogBodyIntoClause(body, actorRef)) : '';
  const titleClause = formatTitleClause(title);

  if (entry.type === 'death') {
    const bodySentence = wovenBody ? ` ${capFirst(wovenBody)}` : '';
    return `${leadIn}, at the edge of everything ${p.subject} had fought to preserve, came the ${titleClause}.${bodySentence} When the static cleared, only silence answered on the open channel.`;
  }

  const combinedLower = `${title} ${body}`.toLowerCase();

  if (hasDistinctBody) {
    if (
      entry.type === 'career' ||
      /(commission|promot|graduat|academy|rank|appoint|assigned|youngling|padawan|knight|master)/i.test(
        combinedLower
      )
    ) {
      return pickDeterministic(`${seed}:career`, [
        `${leadIn}, ${titleClause} raised the ceiling of ${p.possessive} world. ${capFirst(wovenBody)}`,
        `${leadIn}, orders came down—${titleClause}. ${capFirst(wovenBody)} The insignia felt heavier on the collar than anyone back home would have guessed.`,
        `${leadIn}, ${state.name} crossed a new threshold with ${titleClause}. ${capFirst(wovenBody)}`,
      ]);
    }

    if (
      entry.type === 'faction' ||
      /(liberat|siege|battle|skirmish|ambush|blockade|assault|campaign|front|invasion|war)/i.test(
        combinedLower
      )
    ) {
      return pickDeterministic(`${seed}:war`, [
        `${leadIn}, fire broke across the void at ${titleClause}. ${capFirst(wovenBody)} Afterward, the air aboard ship never quite lost the smell of ozone.`,
        `${leadIn}, the war sharpened to a single blade: ${titleClause}. ${capFirst(wovenBody)}`,
        `${leadIn}, the lines converged on ${titleClause}. ${capFirst(wovenBody)} Nobody walked away the same person who had stepped into the hatch.`,
      ]);
    }

    if (/(jedi|sith|force|kyber|holocron|vision|temple|saber|duel)/i.test(combinedLower)) {
      return pickDeterministic(`${seed}:force`, [
        `${leadIn}, the Force drew taut like a struck string around ${titleClause}. ${capFirst(wovenBody)}`,
        `${leadIn}, ${titleClause} peeled back the surface of things: ${lowerFirst(wovenBody)}`,
      ]);
    }

    if (/(senate|chancellor|election|treaty|summit|decree|law|diplom|council)/i.test(combinedLower)) {
      return pickDeterministic(`${seed}:politics`, [
        `${leadIn}, the marble halls tested ${p.possessive} nerve just as fiercely as any cockpit during ${titleClause}. ${capFirst(wovenBody)}`,
        `${leadIn}, power shifted hands beneath polite applause at ${titleClause}—${lowerFirst(wovenBody)}`,
      ]);
    }

    if (/(smuggl|bounty|heist|syndicate|espionage|sabotage|undercover|bribe|cantina)/i.test(combinedLower)) {
      return pickDeterministic(`${seed}:shadow`, [
        `${leadIn}, in the blind spots of official star-charts, ${titleClause} demanded steady hands and quiet nerves. ${capFirst(wovenBody)}`,
        `${leadIn}, shadows lengthened around ${titleClause}. ${capFirst(wovenBody)}`,
      ]);
    }

    if (/(marriage|wedding|child|born|family|spouse|friend|love|romance|mentor|festival)/i.test(combinedLower)) {
      return pickDeterministic(`${seed}:bond`, [
        `${leadIn}, away from the war-rooms, ${titleClause} anchored ${p.object} to something worth surviving for. ${capFirst(wovenBody)}`,
        `${leadIn}, ${titleClause} drew ${p.possessive} circle closer against the cold dark: ${lowerFirst(wovenBody)}`,
      ]);
    }

    return pickDeterministic(`${seed}:gen`, [
      `${leadIn}, routine broke cleanly in two with ${titleClause}. ${capFirst(wovenBody)}`,
      `${leadIn}, trouble wore a deceptively ordinary name—${titleClause}. ${capFirst(wovenBody)}`,
      `${leadIn}, ${titleClause} carved its mark deep into the season. ${capFirst(wovenBody)}`,
      `${leadIn}, fate caught up under the quiet guise of ${titleClause}—${lowerFirst(wovenBody)}`,
    ]);
  }

  return `${leadIn}, ${ensureSentenceEnding(weaveLogBodyIntoClause(titleClause, actorRef))}`;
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
      if (seenAmbientTitles.has(titleTrim.toLowerCase())) return false;
      seenAmbientTitles.add(titleTrim.toLowerCase());
    }
    return true;
  });
  if (meaningful.length === 0) return [];

  const buckets: PhaseBucket[] = [];
  const pushToBucket = (id: string, title: string, eraLabel: string, entry: ChronicleEntry) => {
    let bucket = buckets.find((b) => b.id === id);
    if (!bucket) {
      bucket = {
        id,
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
      pushToBucket('youth', 'Shadows of Youth', eraName, entry);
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
