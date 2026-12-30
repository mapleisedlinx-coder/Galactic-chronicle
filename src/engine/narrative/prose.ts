import type { CharacterGender } from '../types';
import type { AnimatedSceneKey } from '../animatedEventScenes';
import { formatGalacticYear } from '../enginePrimitives';

export interface AuthoredChapter {
  id: string;
  romanNumeral: string;
  title: string;
  spanLabel: string;
  eraLabel: string;
  epigraph?: string;
  locationCue?: string;
  sceneKey?: AnimatedSceneKey;
  paragraphs: string[];
  wordCount: number;
}

export interface AuthoredAppendixSection {
  id: string;
  title: string;
  lines: string[];
}

export interface AuthoredLifeStory {
  title: string;
  subtitle: string;
  novelTitle?: string;
  novelSubtitle?: string;
  chronicleStyleLabel: string;
  epigraph: string;
  openingCrawl: string;
  prologue: string;
  chapters: AuthoredChapter[];
  epilogue: string;
  dramatisPersonae: string[];
  appendixSections: AuthoredAppendixSection[];
  wordCount: number;
  readingMinutes: number;
  chapterCount: number;
  text: string;
  markdownText: string;
}

export interface PronounSet {
  subject: string;
  object: string;
  possessive: string;
  possessivePronoun: string;
  reflexive: string;
  kinTerm: string;
  isPlural: boolean;
}

export function getPronouns(gender?: CharacterGender): PronounSet {
  if (gender === 'male') {
    return {
      subject: 'he',
      object: 'him',
      possessive: 'his',
      possessivePronoun: 'his',
      reflexive: 'himself',
      kinTerm: 'son',
      isPlural: false,
    };
  }
  if (gender === 'female') {
    return {
      subject: 'she',
      object: 'her',
      possessive: 'her',
      possessivePronoun: 'hers',
      reflexive: 'herself',
      kinTerm: 'daughter',
      isPlural: false,
    };
  }
  return {
    subject: 'they',
    object: 'them',
    possessive: 'their',
    possessivePronoun: 'theirs',
    reflexive: 'themself',
    kinTerm: 'heir',
    isPlural: true,
  };
}

export function capFirst(text: string): string {
  if (!text) return '';
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export function lowerFirst(text: string): string {
  if (!text) return '';
  // Preserve acronyms / proper nouns like "ISB", "MC80", "Alliance", "Corellia" if ALL CAPS or second letter uppercase
  if (text.length >= 2 && text[0] === text[0]?.toUpperCase() && text[1] === text[1]?.toUpperCase()) {
    return text;
  }
  return text.charAt(0).toLowerCase() + text.slice(1);
}

function verb(p: PronounSet, singular: string, plural: string): string {
  return p.isPlural ? plural : singular;
}

export function stripMarkdownAndNoise(text: string): string {
  return text
    .replace(/\*\*(.*?)\*\*/g, '$1')
    .replace(/__(.*?)__/g, '$1')
    .replace(/`(.*?)`/g, '$1')
    .replace(
      /\[(?:[^\]]*?(?:\+|\-|Failed|Passed|Morale|Intellect|Combat|Charisma|Force|Salary|temp|credits?)[^\]]*)\]/gi,
      ''
    )
    .replace(/^#+\s*/gm, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function convertSecondPersonToThirdPerson(text: string, p: PronounSet, name: string): string {
  if (!text) return '';
  // Catalog prose mixes straight and curly apostrophes. Normalise only
  // second-person contractions so names and quotations stay intact.
  let out = text.replace(/\byou[’](re|ve|ll|d)\b/gi, (_m, suffix) => _m.slice(0,3) + "'" + suffix);
  // Convert possessives and reflexives first
  out = out.replace(/\bYourself\b/g, capFirst(p.reflexive)).replace(/\byourself\b/g, p.reflexive);
  out = out.replace(/\bYour\b/g, capFirst(p.possessive)).replace(/\byour\b/g, p.possessive);
  out = out.replace(/\bYours\b/g, capFirst(p.possessivePronoun)).replace(/\byours\b/g, p.possessivePronoun);
  // Common verb-preceded "you" patterns ("You're", "You've", "You'll", "You'd", "You are", "You were", etc.)
  out = out
    .replace(/\bYou're\b/g, `${name} ${verb(p, 'is', 'are')}`)
    .replace(/\byou're\b/g, `${p.subject} ${verb(p, 'is', 'are')}`);
  out = out
    .replace(/\bYou've\b/g, `${name} ${verb(p, 'has', 'have')}`)
    .replace(/\byou've\b/g, `${p.subject} ${verb(p, 'has', 'have')}`);
  out = out.replace(/\bYou'll\b/g, `${name} will`).replace(/\byou'll\b/g, `${p.subject} will`);
  out = out.replace(/\bYou'd\b/g, `${name} would`).replace(/\byou'd\b/g, `${p.subject} would`);
  if (p.isPlural) {
    out = out.replace(/\bYou are\b/g, 'They are').replace(/\byou are\b/g, 'they are');
    out = out.replace(/\bYou were\b/g, 'They were').replace(/\byou were\b/g, 'they were');
    out = out.replace(/\bYou have\b/g, 'They have').replace(/\byou have\b/g, 'they have');
  } else {
    out = out.replace(/\bYou are\b/g, `${capFirst(p.subject)} is`).replace(/\byou are\b/g, `${p.subject} is`);
    out = out.replace(/\bYou were\b/g, `${capFirst(p.subject)} was`).replace(/\byou were\b/g, `${p.subject} was`);
    out = out.replace(/\bYou have\b/g, `${capFirst(p.subject)} has`).replace(/\byou have\b/g, `${p.subject} has`);
  }
  // Object positions after prepositions or transitive verbs
  out = out.replace(
    /\b(to|for|on|with|around|at|from|of|before|against|off|behind|past|toward|towards|beside|upon|about|knocks?|costs?|hits?|pushes?|pulls?|calls?|leaves?|offers?|hands?|tells?|asks?|gives?|shows?|warns?|catches?|pins?|strikes?|watches?|follows?|traps?|alerts?|helps?|saves?|pays?|hunts?|targets?|tracks?|fines?|rewards?|promotes?|assigns?|invites?|challenges?|(?:spoke|talked|met|saw|gave|told|offered|helped|contacted))\s+you\b/gi,
    (_m, lead: string) => `${lead} ${p.object}`
  );
  // Remaining subject "You" / "you" -> convert pronoun
  out = out.replace(/\bYou\s+([a-z]+)\b/g, (_m, v: string) => `${capFirst(p.subject)} ${v}`);
  out = out.replace(/\byou\b/gi, (m) => (m[0] === 'Y' ? capFirst(p.subject) : p.subject));
  // Fix singular third-person common verbs after he/she
  if (!p.isPlural) {
    out = out.replace(
      new RegExp(
        `\\b(${p.subject}|${capFirst(p.subject)})\\s+(reach|patch|hold|step|carve|choose|keep|find|lose|earn|stand|face|pay|walk|fly|fight|lead|guard|seek|take|make|see|feel|win|survive|escape|carry|watch|try|bluff|ride|treat|eat|slip|pivot|spend|grab|duck|dodge|strike|trust|turn|push|pull|talk|play|work|study|train|accept|refuse|sign|go|do|fly|leave|live|remember|learn|travel|hope|miss)\\b`,
        'g'
      ),
      (_m, subj: string, baseVerb: string) => {
        if (baseVerb === 'carry' || baseVerb === 'try' || baseVerb === 'study' || baseVerb === 'fly') {
          return `${subj} ${baseVerb.slice(0, -1)}ies`;
        }
        if (baseVerb === 'go' || baseVerb === 'do') return `${subj} ${baseVerb}es`;
        if (/(ch|sh|s|x|z)$/.test(baseVerb)) return `${subj} ${baseVerb}es`;
        return `${subj} ${baseVerb}s`;
      }
    );
  }
  return out;
}

export function ensureSentenceEnding(text: string): string {
  const cleaned = stripMarkdownAndNoise(text);
  if (!cleaned) return '';
  return /[.!?"]$/.test(cleaned) ? cleaned : `${cleaned}.`;
}

export function sanitizeThirdPerson(text: string, p: PronounSet, name: string): string {
  if (!text) return '';
  return convertSecondPersonToThirdPerson(stripMarkdownAndNoise(text), p, name);
}

/**
 * Strips parenthetical RPG telemetry (e.g., "(Tier 12)", "(88/100)", "(Mark 3)", "(Rank 3)")
 * from literary chapter prose while leaving exact numbers intact in Dramatis Personae & Appendix.
 */
export function stripNovelTelemetry(text: string): string {
  return text
    .replace(/\s*\((?:Tier\s+[IVX0-9]+|Rank\s+\d+|\d+\/100|Weight\s+\d+\/10)\)/gi, '')
    .replace(/\s*\(Mark\s+(\d+)\)/gi, (_m, mk: string) => (Number(mk) > 1 ? `, Refit ${toRoman(Number(mk))}` : ''))
    .replace(/\s{2,}/g, ' ')
    .trim();
}

/**
 * Remove calendar/age labels that merely restate the chronicle entry's own
 * date. A different year mentioned in the account (an earlier choice or
 * a promise due in the future) is evidence, and must remain intact.
 * The dated source and appendix are never passed through this function.
 */
export function stripRedundantNovelDate(text: string, year: number, age?: number): string {
  const date = formatGalacticYear(year);
  const agePart = age == null ? '' : `(?:at age ${age}|at ${age})`;
  let out = text;
  if (agePart) {
    out = out.replace(new RegExp(`\\b${agePart}\\b[ ,]+(?:in|during) ${date}\\b`, 'gi'), '')
      .replace(new RegExp(`^(?:in|during) ${date}\\b,?\\s+${agePart}\\b[,]?\\s*`, 'i'), '');
  }
  out = out
    .replace(new RegExp(`\\s*\\(\\s*${date}\\s*\\)`, 'gi'), '')
    .replace(new RegExp(`^(?:in|during) ${date}\\b[,]?\\s+`, 'i'), '')
    .replace(new RegExp(`\\b(?:in|during) ${date}\\b(?=[.,;:!?)]|$)`, 'gi'), '');
  return out.replace(/^\s*[,;:]\s*/, '').replace(/\s+([.,;:!?])/g, '$1').replace(/\s{2,}/g, ' ').trim();
}

/**
 * Detects terse chronicle log fragments that begin with an implicit past-tense verb
 * (e.g., "Survived orbital bombardment", "Graduated near the top", "Hoisted Alliance banners")
 * and restores a smooth literary subject ("she survived...", "Sora graduated...").
 */
const BARE_PAST_VERB_RE =
  /^(Survived|Graduated|Hoisted|Rebuilt|Held|Escorted|Claimed|Defeated|Won|Lost|Forged|Joined|Entered|Fled|Saved|Secured|Led|Commanded|Completed|Discovered|Uncovered|Shattered|Rallied|Negotiated|Brokered|Captured|Sabotaged|Outmaneuvered|Trained|Mastered|Broke|Swore|Defected|Stepped|Fought|Built|Earned|Paid|Signed|Accepted|Refused|Chose|Tracked|Hunted|Rescued|Escaped|Traveled|Journeyed|Arrived|Departed|Left|Returned|Invested|Purchased|Acquired|Adopted|Married|Passed|Failed|Weathered|Endured|Confronted|Exposed|Foiled|Defused|Took|Gave|Found|Made|Sent|Kept|Ran|Flew|Struck|Drew|Wore|Bore|Stood|Met|Crossed|Navigated|Charted|Repaired|Upgraded|Promoted|Retired|Resigned|Unlocked|Reshaped|Repelled|Began|Started|Witnessed|Opened|Learned|Grew|Faced|Tasted|Heard|Watched|Walked)\b/;

export function weaveLogBodyIntoClause(body: string, subjectNameOrPronoun: string): string {
  const trimmed = body.trim();
  if (!trimmed) return '';
  if (BARE_PAST_VERB_RE.test(trimmed)) {
    return `${subjectNameOrPronoun} ${lowerFirst(trimmed)}`;
  }
  return trimmed;
}

export const ARCHIVAL_FRAMING_NOTE =
  'Compiled for the Galactic Holocron Archives, preserving every campaign, alliance, scar, and turning point across the stars.';

export const ARCHIVAL_CLOSING_NOTE =
  'Sealed in the Holocron Archives as an enduring testament of deeds, bonds, and legacy across the galaxy.';

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function pickDeterministic<T>(seedKey: string, items: readonly T[]): T {
  const idx = hashSeed(seedKey) % items.length;
  return items[idx] ?? items[0]!;
}

export function toRoman(num: number): string {
  const map: Array<[number, string]> = [
    [10, 'X'],
    [9, 'IX'],
    [5, 'V'],
    [4, 'IV'],
    [1, 'I'],
  ];
  let n = Math.max(1, num);
  let out = '';
  for (const [val, sym] of map) {
    while (n >= val) {
      out += sym;
      n -= val;
    }
  }
  return out;
}

export function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

export function formatNameList(names: string[]): string {
  const filtered = names.map((n) => n.trim()).filter(Boolean);
  if (filtered.length === 0) return '';
  if (filtered.length === 1) return filtered[0]!;
  if (filtered.length === 2) return `${filtered[0]} and ${filtered[1]}`;
  return `${filtered.slice(0, -1).join(', ')}, and ${filtered[filtered.length - 1]}`;
}
