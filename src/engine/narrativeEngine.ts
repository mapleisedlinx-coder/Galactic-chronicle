import type {
  AutonomousNpcSchemeRecord,
  CharacterGender,
  CharacterState,
  ChronicleEntry,
  CountdownClockRecord,
  EraData,
  GameCatalog,
  LeverageHookRecord,
  LivingMemoryRecord,
  PersonalityTraitId,
  RivalRecord,
  StoryEngineState,
  StorytellerDirectorId,
  StorytellerPacingPhase,
} from './types';
import {
  composeApexAscensionSummary,
  formatGalacticYear,
  getFactionSagaEpigraph,
  getForceAlignmentLabel,
} from './engine';
import type { HoloBiographyReport } from './galacticExpansion';
import {
  ensureStoryEngineState,
  getStorytellerDirector,
  getStressStatusInfo,
  loadHallOfLegends,
  PERSONALITY_TRAITS,
} from './storyEngine';

export interface AuthoredChapter {
  id: string;
  romanNumeral: string;
  title: string;
  spanLabel: string;
  eraLabel: string;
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
  directorLabel: string;
  epigraph: string;
  prologue: string;
  chapters: AuthoredChapter[];
  epilogue: string;
  dramatisPersonae: string[];
  appendixSections: AuthoredAppendixSection[];
  wordCount: number;
  readingMinutes: number;
  chapterCount: number;
  text: string;
}

interface PronounSet {
  subject: string;
  object: string;
  possessive: string;
  possessivePronoun: string;
  reflexive: string;
  kinTerm: string;
  isPlural: boolean;
}

function getPronouns(gender?: CharacterGender): PronounSet {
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

function capFirst(text: string): string {
  if (!text) return '';
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function verb(p: PronounSet, singular: string, plural: string): string {
  return p.isPlural ? plural : singular;
}

export function stripMarkdownAndNoise(text: string): string {
  return text
    .replace(/\*\*(.*?)\*\*/g, '$1')
    .replace(/__(.*?)__/g, '$1')
    .replace(/`(.*?)`/g, '$1')
    .replace(/\[(?:[^\]]*?(?:\+|\-|Failed|Passed|Morale|Intellect|Combat|Charisma|Force|Salary|temp|credits?)[^\]]*)\]/gi, '')
    .replace(/^#+\s*/gm, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function convertSecondPersonToThirdPerson(text: string, p: PronounSet, name: string): string {
  if (!text) return '';
  let out = text;
  // Convert possessives and reflexives first
  out = out.replace(/\bYourself\b/g, capFirst(p.reflexive)).replace(/\byourself\b/g, p.reflexive);
  out = out.replace(/\bYour\b/g, capFirst(p.possessive)).replace(/\byour\b/g, p.possessive);
  out = out.replace(/\bYours\b/g, capFirst(p.possessivePronoun)).replace(/\byours\b/g, p.possessivePronoun);
  // Common verb-preceded "you" patterns ("You're", "You've", "You'll", "You'd", "You are", "You were", etc.)
  out = out.replace(/\bYou're\b/g, `${name} ${verb(p, 'is', 'are')}`).replace(/\byou're\b/g, `${p.subject} ${verb(p, 'is', 'are')}`);
  out = out.replace(/\bYou've\b/g, `${name} ${verb(p, 'has', 'have')}`).replace(/\byou've\b/g, `${p.subject} ${verb(p, 'has', 'have')}`);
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
  // Object positions after prepositions or transitive verbs ("knocks you down", "costs you", "to you", etc.)
  out = out.replace(
    /\b(to|for|on|with|around|at|from|of|before|against|off|behind|past|toward|towards|beside|upon|about|knocks?|costs?|hits?|pushes?|pulls?|calls?|leaves?|offers?|hands?|tells?|asks?|gives?|shows?|warns?|catches?|pins?|strikes?|watches?|follows?|traps?|alerts?|helps?|saves?|pays?)\s+you\b/gi,
    (_m, lead: string) => `${lead} ${p.object}`
  );
  // Remaining subject "You" / "you" -> convert pronoun
  out = out.replace(/\bYou\s+([a-z]+)\b/g, (_m, v: string) => {
    return `${capFirst(p.subject)} ${v}`;
  });
  out = out.replace(/\byou\b/gi, (m) => (m[0] === 'Y' ? capFirst(p.subject) : p.subject));
  // Fix singular third-person common verbs after he/she (e.g. "she reaches", "he bluffs", "he rides")
  if (!p.isPlural) {
    out = out.replace(
      new RegExp(`\\b(${p.subject}|${capFirst(p.subject)})\\s+(reach|patch|hold|step|carve|choose|keep|find|lose|earn|stand|face|pay|walk|fly|fight|lead|guard|seek|take|make|see|feel|win|survive|escape|carry|watch|try|bluff|ride|treat|eat|slip|pivot|spend|grab|duck|dodge|strike|trust|turn|push|pull|talk|play|work|study|train|accept|refuse|sign)\\b`, 'g'),
      (_m, subj: string, baseVerb: string) => {
        if (baseVerb === 'carry' || baseVerb === 'try' || baseVerb === 'study') return `${subj} ${baseVerb.slice(0, -1)}ies`;
        if (/(ch|sh|s|x|z)$/.test(baseVerb)) return `${subj} ${baseVerb}es`;
        return `${subj} ${baseVerb}s`;
      }
    );
  }
  return out;
}

function ensureSentenceEnding(text: string): string {
  const cleaned = stripMarkdownAndNoise(text);
  if (!cleaned) return '';
  return /[.!?]$/.test(cleaned) ? cleaned : `${cleaned}.`;
}

function sanitizeThirdPerson(text: string, p: PronounSet, name: string): string {
  if (!text) return '';
  return convertSecondPersonToThirdPerson(stripMarkdownAndNoise(text), p, name);
}

const DIRECTOR_VOICE_PROFILES: Record<
  StorytellerDirectorId,
  { chronicleStyle: string; framingNote: string; closingNote: string }
> = {
  archivist_classic: {
    chronicleStyle: 'Classical Three-Act Holocron',
    framingNote:
      'Recorded in the Classical Three-Act Tradition, where quiet seasons gather toward decisive turning points that echo across generations.',
    closingNote:
      'Sealed in the Holocron Archives as a balanced testament of rise, crucible, and legacy.',
  },
  outer_rim_chaos: {
    chronicleStyle: 'Fringe Sector Wildcard Chronicle',
    framingNote:
      'Compiled from Fringe Sector Transmissions — an unforgiving saga of sudden windfalls, rival conspiracies, and razor-edge survival.',
    closingNote:
      'Logged in the Rimward Cantina Annals as proof that fortune favors only those who endure the storm.',
  },
  core_relaxed: {
    chronicleStyle: 'Core Worlds Salon Memoir',
    framingNote:
      'Inscribed in the Measured Salon Style, lingering upon enduring bonds, hard-won craft, and the quieter currents of galactic life.',
    closingNote:
      'Preserved in Core Worlds libraries as an intimate portrait of a life richly lived among the stars.',
  },
};

function formatPacingPhaseLabel(phase: StorytellerPacingPhase): string {
  switch (phase) {
    case 'calm':
      return 'Quiet Prelude';
    case 'rising':
      return 'Rising Tension';
    case 'climax':
      return 'Crucible Climax';
    case 'recovery':
      return 'Aftermath & Recovery';
  }
}

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function pickDeterministic<T>(seedKey: string, items: readonly T[]): T {
  const idx = hashSeed(seedKey) % items.length;
  return items[idx] ?? items[0]!;
}

function toRoman(num: number): string {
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

function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

function formatNameList(names: string[]): string {
  const filtered = names.map((n) => n.trim()).filter(Boolean);
  if (filtered.length === 0) return '';
  if (filtered.length === 1) return filtered[0]!;
  if (filtered.length === 2) return `${filtered[0]} and ${filtered[1]}`;
  return `${filtered.slice(0, -1).join(', ')}, and ${filtered[filtered.length - 1]}`;
}

const TRAIT_PROSE_MAP: Record<PersonalityTraitId, { adjective: string; clause: string }> = {
  honorable: {
    adjective: 'unbendingly honorable',
    clause: 'refused to break an oath even when treachery offered the easier road',
  },
  ruthless: {
    adjective: 'calculatingly ruthless',
    clause: 'measured every alliance in leverage and never hesitated when rivals showed weakness',
  },
  compassionate: {
    adjective: 'deeply compassionate',
    clause: 'carried the suffering of ordinary spacers and civilians alike as a personal duty',
  },
  ambitious: {
    adjective: 'relentlessly ambitious',
    clause: 'looked past modest stations toward seats of real galactic authority',
  },
  stoic: {
    adjective: 'iron-willed',
    clause: 'met disaster and betrayal with a calm, unyielding stillness',
  },
  paranoid: {
    adjective: 'ever-vigilant',
    clause: 'scanned every shadow and encrypted channel for knives waiting in the dark',
  },
  reckless: {
    adjective: 'daringly reckless',
    clause: 'thrived in long-odds gambits where safer minds turned back',
  },
  scholarly: {
    adjective: 'quietly scholarly',
    clause: 'studied ancient records, tactical treatises, and forgotten archives before acting',
  },
  charismatic: {
    adjective: 'silver-tongued',
    clause: 'could sway crowded council chambers and suspicious cantina booths alike',
  },
  defiant: {
    adjective: 'fiercely defiant',
    clause: 'bristled at imposed chains and answered tyranny with stubborn resistance',
  },
};

function resolveTraitTone(traits: PersonalityTraitId[] | undefined): {
  summaryClause: string;
  adjectives: string[];
} {
  if (!traits || traits.length === 0) {
    return {
      summaryClause: '',
      adjectives: [],
    };
  }
  const defs = traits
    .map((id) => ({
      id,
      def: PERSONALITY_TRAITS.find((t) => t.id === id),
      prose: TRAIT_PROSE_MAP[id],
    }))
    .filter((x) => Boolean(x.prose));

  if (defs.length === 0) {
    return { summaryClause: '', adjectives: [] };
  }

  const adjectives = defs.map((d) => d.prose.adjective);
  const firstClause = defs[0]!.prose.clause;
  const secondClause = defs[1] ? ` and ${defs[1].prose.clause}` : '';
  return {
    summaryClause: `${firstClause}${secondClause}`,
    adjectives,
  };
}

function getEraForYear(year: number, catalog: GameCatalog, fallbackEraId: string): EraData | undefined {
  const byRange = catalog.eras.find((e) => year >= e.startYear && year <= e.endYear);
  if (byRange) return byRange;
  return catalog.eras.find((e) => e.id === fallbackEraId) ?? catalog.eras[0];
}

function detectWarTitleForEra(era: EraData | undefined): string {
  if (!era) return 'Galactic Crucible';
  const id = era.id.toLowerCase();
  if (id.includes('dawn_of_jedi')) return "Dawn of the Je'daii";
  if (id.includes('great_hyperspace_war')) return 'The Great Hyperspace War';
  if (id.includes('mandalorian_wars')) return 'Crucible of the Mandalorian Wars';
  if (id.includes('jedi_civil_war')) return 'Storm of the Jedi Civil War';
  if (id.includes('old_republic')) return 'The Great Galactic Wars';
  if (id.includes('new_sith_wars')) return 'Shadows of the New Sith Wars';
  if (id.includes('high_republic')) return 'Frontiers of the High Republic';
  if (id.includes('late_republic')) return 'Twilight of the Late Republic';
  if (id.includes('clone_wars') || id.includes('fall_of_the_jedi')) return 'Crucible of the Clone Wars';
  if (id.includes('reign_of_empire') || id.includes('reign_of_the_empire') || id.includes('dark_times'))
    return 'Under the Shadow of the Empire';
  if (id.includes('rebellion') || id.includes('galactic_civil_war')) return 'Flames of the Galactic Civil War';
  if (id.includes('new_republic')) return 'Rebuilding in the New Republic';
  if (id.includes('first_order') || id.includes('resistance')) return 'The First Order-Resistance War';
  if (id.includes('new_jedi_order')) return 'Trials of the New Jedi Order';
  if (id.includes('legacy_era')) return 'The Legacy of the Force';
  return era.name;
}

function normalizeChronologicalEntries(state: CharacterState): ChronicleEntry[] {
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

function isBirthOrPrologueEntry(entry: ChronicleEntry): boolean {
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

function formatChronicleBeatAsProse(
  entry: ChronicleEntry,
  state: CharacterState,
  p: PronounSet,
  seedIdx: number,
  isFirstInParagraph: boolean
): string {
  const yearLabel = formatGalacticYear(entry.year);
  const title = stripMarkdownAndNoise(entry.title).replace(/^(?:Era Shift|Faction Dispatch|Era Event):\s*/i, '');
  const rawBody = stripMarkdownAndNoise(entry.body);
  const body = convertSecondPersonToThirdPerson(rawBody, p, state.name);

  const hasDistinctBody =
    body.length > 0 &&
    body.toLowerCase() !== title.toLowerCase() &&
    !body.toLowerCase().startsWith(title.toLowerCase());

  const connectorPool = isFirstInParagraph
    ? [
        `In ${yearLabel}, at age ${entry.age}`,
        `By ${yearLabel} (age ${entry.age})`,
        `When ${yearLabel} arrived in ${p.possessive} ${ordinal(entry.age)} year`,
        `Across the hyperlanes in ${yearLabel} at age ${entry.age}`,
      ]
    : [
        `That season in ${yearLabel} (age ${entry.age})`,
        `Soon after, in ${yearLabel} at age ${entry.age}`,
        `Before long, in ${yearLabel} (age ${entry.age})`,
        `History pressed closer in ${yearLabel} at age ${entry.age}`,
        `Yet calm rarely endured: in ${yearLabel} at age ${entry.age}`,
      ];

  const leadIn = pickDeterministic(`${state.id}:${entry.id}:${seedIdx}`, connectorPool);

  if (entry.type === 'death') {
    const bodySentence = hasDistinctBody ? ` ${ensureSentenceEnding(body)}` : '';
    return `${leadIn}, the final chapter closed with "${title}."${bodySentence}`;
  }

  if (hasDistinctBody) {
    // Check if body already mentions the title or reads smoothly after a colon/em-dash.
    return `${leadIn}, ${title} marked a turning point: ${ensureSentenceEnding(body)}`;
  }

  return `${leadIn}, ${ensureSentenceEnding(title)}`;
}

interface PhaseBucket {
  id: string;
  title: string;
  eraLabel: string;
  minYear: number;
  maxYear: number;
  entries: ChronicleEntry[];
}

function segmentEntriesIntoChapters(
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

    // Group mature life by galactic era/war, and split summit/late twilight (58+ or final death) if there is rich spread
    if (entry.age >= 58 || entry.type === 'death') {
      pushToBucket('twilight', 'Reckoning & Twilight', eraName, entry);
      continue;
    }

    const eraKey = era?.id ?? state.eraId;
    pushToBucket(`war_${eraKey}`, detectWarTitleForEra(era), eraName, entry);
  }

  // If a character stayed in one era and accumulated many entries (> 9) in that war bucket without youth/twilight variety,
  // keep it clean or split into Early & Peak if huge (> 12).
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

function buildPrologue(
  state: CharacterState,
  catalog: GameCatalog,
  report: HoloBiographyReport,
  p: PronounSet,
  storyEngine: StoryEngineState
): string {
  const era = catalog.eras.find((e) => e.id === state.eraId);
  const currentFaction = catalog.factions.find((f) => f.id === state.factionId);
  const currentPlanet = catalog.planets.find((pl) => pl.id === state.currentPlanetId);
  const homeworld = state.homeworld || 'Coruscant';
  const birthYear = state.currentYear - state.age;
  const birthYearStr = formatGalacticYear(birthYear);
  const director = getStorytellerDirector(storyEngine.directorId);
  const directorVoice =
    DIRECTOR_VOICE_PROFILES[director.id] ?? DIRECTOR_VOICE_PROFILES.archivist_classic;

  const eraSummary = era?.summary ? ` ${ensureSentenceEnding(sanitizeThirdPerson(era.summary, p, state.name))}` : '';

  const parents = state.relationships.filter(
    (r) =>
      r.role === 'Parent' ||
      r.role === 'Guardian' ||
      r.relationTitle === 'Mother' ||
      r.relationTitle === 'Father' ||
      r.relationTitle === 'Adoptive Parent' ||
      r.relationTitle === 'Guardian'
  );

  let familySentence = '';
  if (state.familyPrologue) {
    familySentence = ` ${ensureSentenceEnding(sanitizeThirdPerson(state.familyPrologue, p, state.name))}`;
  } else if (parents.length > 0) {
    const parentDesc = parents
      .map((par) => `${par.name}${par.occupation ? ` (${par.occupation})` : ''}`)
      .join(' and ');
    familySentence = ` Raised under the roof of ${parentDesc}, ${report.characterName} learned early how fragile peace could be beneath hyperlane skylines.`;
  }

  const originClause = state.originName
    ? ` Known among peers as a ${state.originName},`
    : '';

  const traitTone = resolveTraitTone(storyEngine.traits);
  const traitSentence =
    traitTone.adjectives.length > 0
      ? ` Those who crossed paths with ${p.object} quickly recognized a soul ${formatNameList(
          traitTone.adjectives
        )}—someone who ${traitTone.summaryClause}.`
      : '';

  const stressBreaksSentence =
    storyEngine.stressBreaksCount > 0
      ? ` Across years of galactic pressure, ${p.subject} weathered ${storyEngine.stressBreaksCount} harrowing stress break${
          storyEngine.stressBreaksCount === 1 ? '' : 's'
        } yet refused to vanish into obscurity.`
      : '';

  let dynastySentence = '';
  if (report.generation > 1 && report.ancestors.length > 0) {
    const founder = report.ancestors[0]!;
    const latest = report.ancestors[report.ancestors.length - 1]!;
    dynastySentence = ` As Generation ${report.generation} of House ${report.dynastyName}, ${report.characterName} carried a name forged by ancestors like ${founder.name}${
      latest.name !== founder.name ? ` and ${latest.name}` : ''
    }, whose deeds still echoed in family vaults.`;
  } else if (state.parentSummary) {
    dynastySentence = ` Bearing the legacy of ${state.parentSummary.name} (${state.parentSummary.highestTitle}), ${report.characterName} stepped onto a stage already scarred by family history.`;
  }

  const forceSparkSentence = state.forceSensitive
    ? ` Even in infancy, an unmistakable resonance in the Force stirred within ${p.object}—a current that would grow toward ${getForceAlignmentLabel(
        state.forceAlignment
      )} (${state.forceLevel}/100).`
    : '';

  const worldClause =
    currentPlanet && currentPlanet.name !== homeworld
      ? `born on ${homeworld} before making ${p.possessive} mark across worlds like ${currentPlanet.name}`
      : `born beneath the skies of ${homeworld}`;

  const introParagraph =
    `It was the era of ${report.eraName} when ${report.characterName} of House ${report.dynastyName}, a ${report.speciesName} ${p.kinTerm} of the galaxy, was ${worldClause} in ${birthYearStr}.${eraSummary}` +
    `${familySentence}`;

  const destinyParagraph =
    `${originClause ? `${originClause.trim()} ${p.subject}` : capFirst(p.subject)} grew into a figure bound to the ${
      currentFaction?.name ?? state.factionId
    }, eventually holding the standing of ${report.currentCareerTitle}.` +
    `${traitSentence}${stressBreaksSentence}${dynastySentence}${forceSparkSentence} ${directorVoice.framingNote}`;

  return [introParagraph.trim(), destinyParagraph.trim()].filter(Boolean).join('\n\n');
}

interface SupplementTracker {
  usedCareerKeys: Set<string>;
  usedScarIds: Set<string>;
  usedMemoryIds: Set<string>;
  usedRivalIds: Set<string>;
  usedClockIds: Set<string>;
  usedSchemeIds: Set<string>;
  usedHookIds: Set<string>;
  mentionedCompanionBlock: boolean;
  mentionedForceBlock: boolean;
  mentionedFleetBlock: boolean;
  mentionedCanonBlock: boolean;
  mentionedSupremacyBlock: boolean;
}

function createSupplementTracker(): SupplementTracker {
  return {
    usedCareerKeys: new Set<string>(),
    usedScarIds: new Set<string>(),
    usedMemoryIds: new Set<string>(),
    usedRivalIds: new Set<string>(),
    usedClockIds: new Set<string>(),
    usedSchemeIds: new Set<string>(),
    usedHookIds: new Set<string>(),
    mentionedCompanionBlock: false,
    mentionedForceBlock: false,
    mentionedFleetBlock: false,
    mentionedCanonBlock: false,
    mentionedSupremacyBlock: false,
  };
}

function buildChapterSupplements(
  bucket: PhaseBucket,
  isFirstAdultChapter: boolean,
  isLastChapter: boolean,
  state: CharacterState,
  catalog: GameCatalog,
  report: HoloBiographyReport,
  p: PronounSet,
  storyEngine: StoryEngineState,
  tracker: SupplementTracker
): string[] {
  const extraParagraphs: string[] = [];
  const maxY = bucket.maxYear;

  // 1. Career progression in this timeframe
  const matchingJobs = [...state.careerHistory]
    .sort((a, b) => a.startYear - b.startYear)
    .filter((job) => {
      const key = `${job.jobId}:${job.startYear}`;
      if (tracker.usedCareerKeys.has(key)) return false;
      return job.startYear <= maxY + 1 || isLastChapter;
    });

  if (matchingJobs.length > 0) {
    for (const j of matchingJobs) tracker.usedCareerKeys.add(`${j.jobId}:${j.startYear}`);
    const jobSegments = matchingJobs.map((j) => {
      const fac = catalog.factions.find((f) => f.id === j.factionId)?.shortName ?? j.factionId;
      const span =
        j.endYear !== null
          ? `${formatGalacticYear(j.startYear)} to ${formatGalacticYear(j.endYear)}`
          : `beginning in ${formatGalacticYear(j.startYear)}`;
      return `${j.title} (Tier ${j.rankTier}, ${fac}, ${span})`;
    });
    extraParagraphs.push(
      `Across this chapter of service, ${state.name} ascended through the ranks as ${formatNameList(
        jobSegments
      )}.`
    );
  }

  // 2. Scars & reputation marks acquired in this timeframe
  const matchingScars = (storyEngine.scars ?? []).filter((scar) => {
    if (tracker.usedScarIds.has(scar.id)) return false;
    return scar.acquiredYear <= maxY + 1 || isLastChapter;
  });

  if (matchingScars.length > 0) {
    for (const s of matchingScars) tracker.usedScarIds.add(s.id);
    const scarTexts = matchingScars.map(
      (s) =>
        `${s.name} on ${s.planetName} in ${formatGalacticYear(s.acquiredYear)}${
          s.originNote ? ` (${sanitizeThirdPerson(s.originNote, p, state.name)})` : ''
        }`
    );
    extraParagraphs.push(
      `The cost of survival was etched onto ${p.possessive} body and legend alike, leaving ${p.object} marked by ${formatNameList(
        scarTexts
      )}.`
    );
  }

  // 3. Living memories from this timeframe (prioritize highest emotional weight)
  const matchingMemories = (storyEngine.memories ?? [])
    .filter((m: LivingMemoryRecord) => {
      if (tracker.usedMemoryIds.has(m.id)) return false;
      if (m.kind === 'origin' && bucket.id !== 'youth' && !isLastChapter) return false;
      return m.year <= maxY + 1 || isLastChapter;
    })
    .sort((a, b) => (b.emotionalWeight ?? 5) - (a.emotionalWeight ?? 5));

  if (matchingMemories.length > 0) {
    const picked = matchingMemories.slice(0, 5);
    for (const m of matchingMemories) tracker.usedMemoryIds.add(m.id);
    const memoryPhrases = picked.map((m) => {
      const npcClause = m.npcName ? ` alongside ${m.npcName}` : '';
      const cleanSummary = sanitizeThirdPerson(m.summary, p, state.name).replace(/\.+$/, '');
      return `"${stripMarkdownAndNoise(m.title)}" on ${m.planetName}${npcClause} (${cleanSummary})`;
    });
    extraParagraphs.push(
      `Beneath the noise of galactic headlines, private memories lingered longest: ${memoryPhrases.join(
        '; '
      )}.`
    );
  }

  // 3b. Story Engine Countdown Clocks in this timeframe
  const matchingClocks = (storyEngine.clocks ?? []).filter((c: CountdownClockRecord) => {
    if (tracker.usedClockIds.has(c.id)) return false;
    const anchorYear = c.resolvedYear ?? c.startedYear;
    if (c.status === 'active') return isLastChapter;
    return anchorYear <= maxY + 1 || isLastChapter;
  });

  if (matchingClocks.length > 0) {
    for (const c of matchingClocks) tracker.usedClockIds.add(c.id);
    const clockClauses = matchingClocks.slice(0, 4).map((c) => {
      const title = stripMarkdownAndNoise(c.title);
      if (c.status === 'defused') {
        const note = sanitizeThirdPerson(c.defuseSummary || c.summary, p, state.name).replace(/\.+$/, '');
        return `the ticking ${c.kind} "${title}" was defused before catastrophe struck (${note})`;
      }
      if (c.status === 'completed') {
        const note = sanitizeThirdPerson(c.completionSummary || c.summary, p, state.name).replace(/\.+$/, '');
        return `the countdown of "${title}" reached its climax (${note})`;
      }
      const note = sanitizeThirdPerson(c.summary, p, state.name).replace(/\.+$/, '');
      return `"${title}" remained an active ${c.kind} at ${c.segments}/${c.maxSegments} segments (${note})`;
    });
    extraParagraphs.push(
      `Behind closed doors, shifting galactic clocks measured the stakes: ${clockClauses.join('; ')}.`
    );
  }

  // 3c. Autonomous NPC Schemes & Leverage Hooks
  const matchingSchemes = (storyEngine.npcSchemes ?? []).filter((sc: AutonomousNpcSchemeRecord) => {
    if (tracker.usedSchemeIds.has(sc.id)) return false;
    return sc.startedYear <= maxY + 2 || isLastChapter;
  });
  const matchingHooks = (storyEngine.hooks ?? []).filter((hk: LeverageHookRecord) => {
    if (tracker.usedHookIds.has(hk.id)) return false;
    return hk.acquiredYear <= maxY + 2 || isLastChapter;
  });

  if (matchingSchemes.length > 0 || matchingHooks.length > 0) {
    for (const sc of matchingSchemes) tracker.usedSchemeIds.add(sc.id);
    for (const hk of matchingHooks) tracker.usedHookIds.add(hk.id);
    const intrigueParts: string[] = [];

    if (matchingSchemes.length > 0) {
      const schemeDescriptions = matchingSchemes.slice(0, 3).map((sc) => {
        const outcome =
          sc.status === 'foiled'
            ? 'outmaneuvered and foiled'
            : sc.status === 'completed'
              ? 'carried to completion'
              : `still unfolding (${sc.progress}/${sc.maxProgress})`;
        return `${sc.actorName} (${sc.actorRole}) pursued "${stripMarkdownAndNoise(sc.agendaTitle)}" on ${sc.planetName} — ${outcome}`;
      });
      intrigueParts.push(
        `In the shadows of sector politics, ${formatNameList(schemeDescriptions)}`
      );
    }

    if (matchingHooks.length > 0) {
      const hookDescriptions = matchingHooks.slice(0, 3).map((hk) => {
        const reason = sanitizeThirdPerson(hk.reason, p, state.name).replace(/\.+$/, '');
        const stateTag = hk.used ? 'cashed in' : 'held in reserve';
        return `${hk.strength} leverage over ${hk.targetName} (${reason}, ${stateTag})`;
      });
      intrigueParts.push(
        `${state.name} also navigated the currency of secrets through ${formatNameList(hookDescriptions)}`
      );
    }

    if (intrigueParts.length > 0) {
      extraParagraphs.push(`${intrigueParts.join('. ')}.`);
    }
  }

  // 4. Companions, romance, children & rivals
  if ((isFirstAdultChapter || isLastChapter) && !tracker.mentionedCompanionBlock) {
    const spouse = state.relationships.find((r) => r.married || r.role === 'Spouse');
    const children = state.relationships.filter((r) => r.isChild);
    const allies = state.relationships.filter(
      (r) =>
        !r.married &&
        !r.isChild &&
        r.role !== 'Parent' &&
        r.role !== 'Guardian' &&
        r.affinity >= 45
    );
    const crewNames = (state.shipCrew ?? []).map((c) => `${c.name} (${c.role})`);
    const squadNames = (state.sagaExpansion?.veteranSquad ?? []).map((t) => `${t.callsign} (${t.rankLabel})`);
    const livingCompanionNames = (state.livingCompanions?.roster ?? []).map(
      (c) =>
        `${c.companionId
          .split('_')
          .map((part) => capFirst(part))
          .join(' ')} (${c.bloodOathActive ? 'Blood-Oath Companion' : 'Companion'})`
    );

    const clauses: string[] = [];
    if (spouse) {
      const spouseJob = state.spouseCareer?.occupation ? `, serving as ${state.spouseCareer.occupation}` : '';
      clauses.push(`${state.name} shared a lifelong bond in marriage with ${spouse.name} (${spouse.species}${spouseJob})`);
    }
    if (children.length > 0) {
      clauses.push(
        `together welcoming the next generation through ${formatNameList(
          children.map((c) => c.name)
        )}`
      );
    }
    if (allies.length > 0 || crewNames.length > 0 || squadNames.length > 0 || livingCompanionNames.length > 0) {
      const roster = [
        ...allies.slice(0, 3).map((a) => `${a.name} (${a.relationTitle || a.role})`),
        ...livingCompanionNames.slice(0, 2),
        ...crewNames.slice(0, 2),
        ...squadNames.slice(0, 2),
      ];
      if (clauses.length > 0) {
        clauses.push(`and ${verb(p, 'was', 'were')} rarely without trusted allies such as ${formatNameList(roster)}`);
      } else {
        clauses.push(`${state.name} ${verb(p, 'was', 'were')} rarely without trusted allies such as ${formatNameList(roster)}`);
      }
    }

    if (clauses.length > 0) {
      tracker.mentionedCompanionBlock = true;
      extraParagraphs.push(`${clauses.join(', ')}.`);
    }
  }

  // Rivals in this window
  const activeRivals = (state.rivals ?? []).filter((riv: RivalRecord) => {
    if (tracker.usedRivalIds.has(riv.id)) return false;
    return riv.spawnYear <= maxY + 2 || isLastChapter;
  });
  if (activeRivals.length > 0) {
    for (const r of activeRivals) tracker.usedRivalIds.add(r.id);
    const rivalLines = activeRivals.slice(0, 3).map((r) => {
      const outcome =
        r.status === 'defeated'
          ? 'ultimately defeated'
          : r.status === 'allied'
            ? 'eventually won over as an uneasy ally'
            : 'still stalking from the shadows';
      return `${r.name} (${r.reason || r.kind.replace('_', ' ')}, ${outcome})`;
    });
    extraParagraphs.push(
      `Danger wore familiar faces too: ${state.name} crossed blades and wits with rivals including ${formatNameList(
        rivalLines
      )}.`
    );
  }

  // 5. Force powers, lightsaber duels & medals
  if ((bucket.id.startsWith('war_') || isLastChapter) && !tracker.mentionedForceBlock) {
    const learnedPowers = (state.learnedForcePowerIds ?? [])
      .map((pid) => catalog.forcePowers.find((fp) => fp.id === pid)?.name ?? pid)
      .filter(Boolean);
    const ribbonNames = (state.unlockedRibbonIds ?? [])
      .map((rid) => catalog.life?.ribbons?.find((r) => r.id === rid)?.name ?? rid)
      .filter(Boolean);

    const forceParts: string[] = [];
    if (state.forceSensitive && (learnedPowers.length > 0 || report.duelsFought > 0)) {
      const powerClause =
        learnedPowers.length > 0 ? `${p.subject} mastered ${formatNameList(learnedPowers)}` : '';
      const duelClause =
        report.duelsFought > 0
          ? `${powerClause ? ' and ' : `${p.subject} `}emerged victorious in ${report.duelsWon} of ${report.duelsFought} lightsaber and Force duels`
          : '';
      forceParts.push(
        `Guided by the ${getForceAlignmentLabel(state.forceAlignment)} (${state.forceLevel}/100), ${powerClause}${duelClause}`
      );
    }

    if (report.militaryBattles > 0 || ribbonNames.length > 0 || (state.militaryCombat?.medals?.length ?? 0) > 0) {
      const medalNames = (state.militaryCombat?.medals ?? []).map((m) => m.name);
      const combatStr =
        report.militaryBattles > 0
          ? `won ${report.militaryWins} of ${report.militaryBattles} military campaigns`
          : '';
      const honorsList = [...ribbonNames.slice(0, 4), ...medalNames.slice(0, 4)];
      const honorStr = honorsList.length > 0 ? `was decorated with ${formatNameList(honorsList)}` : '';
      const joined = [combatStr, honorStr].filter(Boolean).join(' and ');
      if (joined) {
        forceParts.push(`${state.name} ${joined}`);
      }
    }

    if (forceParts.length > 0) {
      tracker.mentionedForceBlock = true;
      extraParagraphs.push(`${forceParts.join('. ')}.`);
    }
  }

  // 5a. Naval Fleet Command, Armada Escorts, Bridge Officers & Captures
  if ((bucket.id.startsWith('war_') || isLastChapter) && !tracker.mentionedFleetBlock && state.fleetCommand) {
    tracker.mentionedFleetBlock = true;
    const fc = state.fleetCommand;
    const escorts = fc.escortShips ?? [];
    const officers = fc.officers ?? [];
    const stats = fc.battleStats;
    const capturedEscorts = escorts.filter((s) => s.acquiredVia === 'captured');

    const armadaParts: string[] = [
      `In deep space, ${state.name} commanded the ${fc.hullName} "${fc.callsign}" (Mark ${fc.upgradeLevel})`,
    ];
    if (escorts.length > 0) {
      const escortList = escorts.slice(0, 3).map((e) => `${e.name} (${e.hullName})`);
      armadaParts.push(
        `flanked by ${escorts.length} escort vessel${escorts.length === 1 ? '' : 's'} including ${formatNameList(
          escortList
        )}${capturedEscorts.length > 0 ? ` — ${capturedEscorts.length} claimed as combat prizes` : ''}`
      );
    }
    if (officers.length > 0) {
      armadaParts.push(
        `supported on the bridge by ${formatNameList(
          officers.slice(0, 3).map((o) => `${o.name} (${o.roleLabel})`)
        )}`
      );
    }
    const fleetRecordBits: string[] = [];
    if (fc.missionsCompleted > 0) fleetRecordBits.push(`${fc.missionsCompleted} naval sorties`);
    if (stats?.majorBattlesWon) fleetRecordBits.push(`${stats.majorBattlesWon} major fleet battles won`);
    if (stats?.shipsCaptured) fleetRecordBits.push(`${stats.shipsCaptured} enemy hulls captured`);
    if (fc.patrol?.sectorName && fc.patrol.directiveId !== 'standby_reserve') {
      fleetRecordBits.push(`patrolling the ${fc.patrol.sectorName}`);
    }
    const fleetTail =
      fleetRecordBits.length > 0 ? `, logging ${formatNameList(fleetRecordBits)}` : '';

    extraParagraphs.push(`${armadaParts.join(', ')}${fleetTail}.`);
  }

  // 5b. Leadership Council, Doctrines & Tier 16–20 Cosmic Supremacy Ascendancy
  if ((bucket.id.startsWith('war_') || isLastChapter) && !tracker.mentionedSupremacyBlock) {
    const apexProse = composeApexAscensionSummary(state, catalog);
    if (apexProse) {
      tracker.mentionedSupremacyBlock = true;
      extraParagraphs.push(sanitizeThirdPerson(apexProse, p, state.name));
    }
  }

  // 6. Secrets, Pending Ripples, Defections & Canon Divergence in late/last chapters
  if (isLastChapter && !tracker.mentionedCanonBlock) {
    tracker.mentionedCanonBlock = true;

    const secrets = storyEngine.secrets ?? [];
    if (secrets.length > 0) {
      const exposed = secrets.filter((s) => s.exposed);
      const buried = secrets.filter((s) => !s.exposed);
      if (exposed.length > 0) {
        extraParagraphs.push(
          `Not every shadow stayed concealed: the revelation of ${formatNameList(
            exposed.map((s) => `"${stripMarkdownAndNoise(s.title)}"`)
          )} shook ${p.possessive} standing across the sector.`
        );
      } else if (buried.length > 0) {
        extraParagraphs.push(
          `Even at the end, ${state.name} carried unspoken secrets to ${p.possessive} quiet keeping, chief among them ${formatNameList(
            buried.slice(0, 2).map((s) => `"${stripMarkdownAndNoise(s.title)}"`)
          )}.`
        );
      }
    }

    const pendingRipples = storyEngine.pendingRipples ?? [];
    if (pendingRipples.length > 0) {
      const rippleList = pendingRipples.slice(0, 3).map((rp) => {
        const origin = stripMarkdownAndNoise(rp.originTitle);
        return `"${stripMarkdownAndNoise(rp.title)}" (seeded by ${origin}, bound to surface near ${formatGalacticYear(
          rp.triggerYear
        )})`;
      });
      extraParagraphs.push(
        `Farther down the hyperlanes, delayed ripples of earlier deeds were still gathering momentum: ${formatNameList(
          rippleList
        )}.`
      );
    }

    if (report.factionsBetrayed.length > 0) {
      extraParagraphs.push(
        `Allegiance was never static: having severed ties with ${formatNameList(
          report.factionsBetrayed
        )}, ${p.subject} carved an independent path through shifting galactic regimes.`
      );
    }

    if (report.flippedWorldSummaries.length > 0) {
      const worldList = report.flippedWorldSummaries.map(
        (w) => `${w.planetName} (brought under ${w.newController} banners)`
      );
      extraParagraphs.push(
        `History itself bent around ${p.possessive} campaigns. Rather than following established canon borders, ${formatNameList(
          worldList
        )} stood reshaped—a ${report.canonDivergencePct}% divergence in galactic balance.`
      );
    }

    if (!state.alive) {
      const deathText = state.causeOfDeath
        ? sanitizeThirdPerson(state.causeOfDeath, p, state.name)
        : 'the natural turning of years';
      extraParagraphs.push(
        `In ${formatGalacticYear(state.currentYear)}, at age ${state.age}, ${
          state.name
        }'s mortal journey reached its end through ${deathText}, leaving behind a fortune of ${state.credits.toLocaleString()} credits and an echo the galaxy would not soon forget.`
      );
    } else {
      extraParagraphs.push(
        `As of ${formatGalacticYear(state.currentYear)} at age ${state.age}, ${
          state.name
        }'s chronicle remains unfinished—still active as ${report.currentCareerTitle} with ${state.credits.toLocaleString()} credits in liquid reserve.`
      );
    }
  }

  return extraParagraphs;
}

function buildFallbackMainChapter(
  state: CharacterState,
  catalog: GameCatalog,
  report: HoloBiographyReport,
  p: PronounSet,
  storyEngine: StoryEngineState
): AuthoredChapter {
  const faction = catalog.factions.find((f) => f.id === state.factionId)?.name ?? state.factionId;
  const planet = catalog.planets.find((pl) => pl.id === state.currentPlanetId)?.name ?? state.homeworld;
  const paras: string[] = [
    `At age ${state.age} in ${formatGalacticYear(state.currentYear)}, ${state.name} stood upon ${planet} as ${report.currentCareerTitle} aligned with the ${faction}. Though the major campaigns of this life have only just begun to unfold, ${p.possessive} early steps across the Core and Rim already marked ${p.object} as a name to watch.`,
  ];
  const supplements = buildChapterSupplements(
    {
      id: 'present',
      title: 'The Opening Horizon',
      eraLabel: report.eraName,
      minYear: state.currentYear - state.age,
      maxYear: state.currentYear,
      entries: [],
    },
    true,
    true,
    state,
    catalog,
    report,
    p,
    storyEngine,
    createSupplementTracker()
  );
  paras.push(...supplements);
  const fullText = paras.join(' ');
  return {
    id: 'chapter_1',
    romanNumeral: 'I',
    title: 'The Opening Horizon',
    spanLabel: `${formatGalacticYear(state.currentYear)} · Age ${state.age}`,
    eraLabel: report.eraName,
    paragraphs: paras,
    wordCount: countWords(fullText),
  };
}

function buildEpilogue(
  state: CharacterState,
  catalog: GameCatalog,
  report: HoloBiographyReport
): { epilogue: string; dramatisPersonae: string[] } {
  const paragraphs: string[] = [];
  const dramatis: string[] = [];

  // Living & Forged Heirlooms
  const forgedNames = report.forgedHeirlooms.map(
    (item) =>
      `${item.customName} (${item.category.replace('_', ' ')}${
        item.vaultedAsHeirloom ? ', vaulted Dynasty Heirloom' : ''
      })`
  );
  const livingHeirloomNames = (state.sagaExpansion?.livingHeirlooms ?? []).map(
    (h) => `${h.customName} (${h.renownXp} Renown)`
  );
  const relicNames = (state.archaeology?.ownedRelics ?? []).map((r) => r.name);
  const combinedRelics = [...forgedNames, ...livingHeirloomNames, ...relicNames];

  if (combinedRelics.length > 0) {
    paragraphs.push(
      `Among the tangible relics tied to ${state.name}'s name were ${formatNameList(combinedRelics)}.`
    );
  }

  // Multi-generation Dynasty Bloodline & Ancestors
  if (report.ancestors.length > 0) {
    const ancestorNotes = report.ancestors.map((anc) => {
      const bWord = anc.battlesWon === 1 ? 'battle' : 'battles';
      const dWord = anc.duelsWon === 1 ? 'duel' : 'duels';
      const hWord = anc.bountiesCompleted === 1 ? 'bounty' : 'bounties';
      return `Gen ${anc.generation} ${anc.name} (${anc.eraName}, ${anc.careerTitle} — ${anc.battlesWon} ${bWord}, ${anc.duelsWon} ${dWord}, ${anc.bountiesCompleted} ${hWord})`;
    });
    paragraphs.push(
      `Within the vaults of House ${report.dynastyName}, ${state.name}'s chapter stands alongside forebears ${formatNameList(
        ancestorNotes
      )}, binding multiple generations into one unbroken starfaring bloodline.`
    );
  } else {
    paragraphs.push(
      `Standing as Generation ${report.generation} of House ${report.dynastyName}, ${state.name} laid the cornerstone of a lineage spanning ${
        report.visitedPlanets.length
      } visited world${report.visitedPlanets.length === 1 ? '' : 's'}—including ${formatNameList(
        report.visitedPlanets.slice(0, 6).map((w) => w.name)
      )}.`
    );
  }

  // Operations tally closing note
  const opsFragments: string[] = [];
  if (report.militaryBattles > 0) opsFragments.push(`${report.militaryWins}/${report.militaryBattles} battles won`);
  if (report.duelsFought > 0) opsFragments.push(`${report.duelsWon}/${report.duelsFought} lightsaber duels won`);
  if (report.bountiesCompleted > 0)
    opsFragments.push(`${report.bountiesCompleted} bounties claimed (${report.bountiesAlive} captured alive)`);
  if (report.convoysCompleted > 0) opsFragments.push(`${report.convoysCompleted} hyperlane convoys`);
  if (report.sabaccWins > 0) opsFragments.push(`${report.sabaccWins} sabacc victories`);
  if (report.coupsExecuted > 0) opsFragments.push(`${report.coupsExecuted} proxy coups`);

  if (opsFragments.length > 0) {
    paragraphs.push(`Archived service totals record ${formatNameList(opsFragments)}.`);
  }

  // Dramatis Personae
  for (const rel of state.relationships) {
    const role = rel.relationTitle || rel.role;
    const status =
      rel.alive === false
        ? `Deceased${rel.deceasedYear ? `, ${formatGalacticYear(rel.deceasedYear)}` : ''}`
        : rel.age !== undefined
          ? `Age ${rel.age}`
          : 'Living';
    dramatis.push(`${rel.name} — ${role} (${rel.species}, ${status})`);
  }
  for (const riv of state.rivals ?? []) {
    dramatis.push(`${riv.name} — Rival (${riv.status})`);
  }
  if (state.holocronLegacy?.ancestorGhost) {
    dramatis.push(
      `${state.holocronLegacy.ancestorGhost.ancestorName} — Force Ghost Guide (Gen ${state.holocronLegacy.ancestorGhost.ancestorGeneration})`
    );
  }
  const ribbons = (state.unlockedRibbonIds ?? [])
    .map((id) => catalog.life?.ribbons?.find((r) => r.id === id)?.name)
    .filter((x): x is string => Boolean(x));
  if (ribbons.length > 0) {
    paragraphs.push(`Honors inscribed in the family ledger: ${formatNameList(ribbons)}.`);
  }

  const peakTier = Math.max(
    state.highestRankTier ?? 1,
    ...(state.careerHistory ?? []).map((h) => h.rankTier ?? 1)
  );
  const epitaphLine =
    peakTier >= 20
      ? `Archivists across the Core and Unknown Regions closed the record with a single verdict: ${state.name} reached Tier XX Eternal Cosmic Sovereignty, leaving an age forever measured by their name.`
      : peakTier >= 18
        ? `In the dynastic ledgers of the high capitals, ${state.name} is remembered as a Tier ${peakTier} Sovereign Regent whose house shaped galactic succession.`
        : peakTier >= 16
          ? `Historians recorded ${state.name} among the rare Tier ${peakTier} Hegemons whose fleets and decrees redrew entire sectors.`
          : peakTier >= 12
            ? `Chroniclers remembered ${state.name} as a Tier ${peakTier} Supreme Officeholder whose hand steadied—or shattered—the balance of the era.`
            : '';
  if (epitaphLine) {
    paragraphs.push(epitaphLine);
  }

  // Fleet Officers in Dramatis Personae
  for (const off of state.fleetCommand?.officers ?? []) {
    dramatis.push(`${off.name} — ${off.roleLabel} (${off.species}, Rank ${off.rank}, ${off.traitName})`);
  }

  // Storyteller closing note & Hall of Legends echoes
  const storyEngine = ensureStoryEngineState(state);
  const director = getStorytellerDirector(storyEngine.directorId);
  const directorVoice =
    DIRECTOR_VOICE_PROFILES[director.id] ?? DIRECTOR_VOICE_PROFILES.archivist_classic;
  const hallLegends = loadHallOfLegends();
  if (storyEngine.lastLegendCameoId) {
    const matchedLegend = hallLegends.find((l) => l.id === storyEngine.lastLegendCameoId);
    if (matchedLegend) {
      paragraphs.push(
        `In the wider tapestry of the Hall of Legends, ${state.name}'s story crossed echoes left behind by ${matchedLegend.name} (${matchedLegend.finalTitle}, ${matchedLegend.eraLabel}).`
      );
    }
  }
  paragraphs.push(directorVoice.closingNote);

  return {
    epilogue: paragraphs.join('\n\n'),
    dramatisPersonae: dramatis,
  };
}

function buildStoryEngineAppendix(
  state: CharacterState,
  catalog: GameCatalog,
  report: HoloBiographyReport,
  p: PronounSet,
  storyEngine: StoryEngineState,
  chronologicalEntries: ChronicleEntry[]
): AuthoredAppendixSection[] {
  const sections: AuthoredAppendixSection[] = [];
  const director = getStorytellerDirector(storyEngine.directorId);
  const directorVoice =
    DIRECTOR_VOICE_PROFILES[director.id] ?? DIRECTOR_VOICE_PROFILES.archivist_classic;
  const stressInfo = getStressStatusInfo(storyEngine.stress);
  const factionName = catalog.factions.find((f) => f.id === state.factionId)?.name ?? state.factionId;
  const currentPlanet = catalog.planets.find((pl) => pl.id === state.currentPlanetId)?.name ?? state.homeworld;

  // 1. Character Dossier & Storyteller Profile
  const dossierLines: string[] = [
    `Subject: ${report.characterName} (House ${report.dynastyName}, Generation ${report.generation})`,
    `Species & Origin: ${report.speciesName} from ${state.homeworld || 'Coruscant'}${state.originName ? ` · ${state.originName}` : ''}`,
    `Era & Current Standing: ${report.eraName} · ${formatGalacticYear(state.currentYear)} (Age ${state.age}, ${state.alive ? 'Active' : 'Deceased'})`,
    `Allegiance & Title: ${factionName} — ${report.currentCareerTitle} · Stationed on ${currentPlanet}`,
    `Force Profile: ${state.forceSensitive ? `${getForceAlignmentLabel(state.forceAlignment)} (Level ${state.forceLevel}/100)` : 'Non-Force Sensitive'}`,
    `Treasury: ${state.credits.toLocaleString()} credits (Peak: ${(state.peakCredits ?? state.credits).toLocaleString()} credits)`,
    `Storyteller Director: ${director.name} (${directorVoice.chronicleStyle}) · Pacing: ${formatPacingPhaseLabel(storyEngine.pacingPhase)} (Tension ${storyEngine.dramaticTension}/100)`,
    `Psychological Profile: ${stressInfo.label} (Stress ${storyEngine.stress}/100 · Stress Breaks Endured: ${storyEngine.stressBreaksCount})`,
  ];
  sections.push({
    id: 'appendix_dossier',
    title: 'Character Dossier & Storyteller Profile',
    lines: dossierLines,
  });

  // 2. Personality Traits & Battle Scars
  const traitScarLines: string[] = [];
  for (const tid of storyEngine.traits ?? []) {
    const def = PERSONALITY_TRAITS.find((t) => t.id === tid);
    if (def) {
      traitScarLines.push(
        `Trait — ${def.name}: ${sanitizeThirdPerson(def.summary, p, state.name)}`
      );
    }
  }
  for (const scar of storyEngine.scars ?? []) {
    const kindLabel = scar.kind === 'physical_scar' ? 'Battle Scar' : 'Reputation Mark';
    const note = scar.originNote ? ` — ${sanitizeThirdPerson(scar.originNote, p, state.name)}` : '';
    traitScarLines.push(
      `${kindLabel} — ${scar.name} (${formatGalacticYear(scar.acquiredYear)}, Age ${scar.acquiredAge}, ${scar.planetName})${note}`
    );
  }
  if (traitScarLines.length > 0) {
    sections.push({
      id: 'appendix_traits_scars',
      title: 'Personality Traits & Battle Scars',
      lines: traitScarLines,
    });
  }

  // 3. Living Memories Ledger
  const sortedMemories = [...(storyEngine.memories ?? [])].sort((a, b) => a.year - b.year);
  if (sortedMemories.length > 0) {
    const memoryLines = sortedMemories.map((m) => {
      const npcTag = m.npcName ? ` · With ${m.npcName}` : '';
      const cleanSummary = sanitizeThirdPerson(m.summary, p, state.name);
      return `[${formatGalacticYear(m.year)} · Age ${m.age} · ${m.planetName}${npcTag} · Weight ${m.emotionalWeight}/10] ${stripMarkdownAndNoise(m.title)} — ${cleanSummary}`;
    });
    sections.push({
      id: 'appendix_memories',
      title: 'Living Memories Ledger',
      lines: memoryLines,
    });
  }

  // 4. Countdown Clocks, Autonomous Schemes, Hooks, Secrets & Ripples
  const intrigueLines: string[] = [];
  for (const clock of storyEngine.clocks ?? []) {
    const statusLabel = clock.status.toUpperCase();
    const detail =
      clock.status === 'defused'
        ? clock.defuseSummary || clock.summary
        : clock.status === 'completed'
          ? clock.completionSummary || clock.summary
          : clock.summary;
    intrigueLines.push(
      `Clock [${statusLabel} · ${clock.segments}/${clock.maxSegments}] ${stripMarkdownAndNoise(clock.title)} (${clock.kind}, started ${formatGalacticYear(clock.startedYear)}) — ${sanitizeThirdPerson(detail, p, state.name)}`
    );
  }
  for (const scheme of storyEngine.npcSchemes ?? []) {
    intrigueLines.push(
      `NPC Scheme [${scheme.status.toUpperCase()} · ${scheme.progress}/${scheme.maxProgress}] ${scheme.actorName} (${scheme.actorRole}, ${scheme.stance}): ${stripMarkdownAndNoise(scheme.agendaTitle)} on ${scheme.planetName}`
    );
  }
  for (const hook of storyEngine.hooks ?? []) {
    intrigueLines.push(
      `Leverage Hook [${hook.strength.toUpperCase()} · ${hook.used ? 'USED' : 'HELD'}] Over ${hook.targetName} (${formatGalacticYear(hook.acquiredYear)}) — ${sanitizeThirdPerson(hook.reason, p, state.name)}`
    );
  }
  for (const secret of storyEngine.secrets ?? []) {
    intrigueLines.push(
      `Secret [${secret.exposed ? 'EXPOSED' : 'CONCEALED'} · ${secret.severity.toUpperCase()}] ${stripMarkdownAndNoise(secret.title)} (${formatGalacticYear(secret.discoveredYear)}) — ${sanitizeThirdPerson(secret.summary, p, state.name)}`
    );
  }
  for (const ripple of storyEngine.pendingRipples ?? []) {
    intrigueLines.push(
      `Pending Ripple [Due ~${formatGalacticYear(ripple.triggerYear)}] ${stripMarkdownAndNoise(ripple.title)} (from ${stripMarkdownAndNoise(ripple.originTitle)}) — ${sanitizeThirdPerson(ripple.narrative, p, state.name)}`
    );
  }
  if (intrigueLines.length > 0) {
    sections.push({
      id: 'appendix_clocks_schemes',
      title: 'Countdown Clocks, Schemes, Hooks & Secrets',
      lines: intrigueLines,
    });
  }

  // 5. Naval Armada, Bridge Officers & Relics
  const armadaLines: string[] = [];
  if (state.fleetCommand) {
    const fc = state.fleetCommand;
    armadaLines.push(
      `Flagship: ${fc.callsign} — ${fc.hullName} (Mark ${fc.upgradeLevel} · Readiness ${fc.readiness}% · ${fc.missionsCompleted} Sorties)`
    );
    if (fc.battleStats) {
      armadaLines.push(
        `Naval Record: ${fc.battleStats.sortiesWon} Sorties Won · ${fc.battleStats.majorBattlesWon} Major Fleet Victories · ${fc.battleStats.shipsCaptured} Prize Vessels Captured`
      );
    }
    if (fc.patrol?.sectorName) {
      armadaLines.push(
        `Active Patrol: ${fc.patrol.directiveId.replace(/_/g, ' ')} in ${fc.patrol.sectorName}`
      );
    }
    for (const esc of fc.escortShips ?? []) {
      const originLabel =
        esc.acquiredVia === 'captured'
          ? 'Captured Prize'
          : esc.acquiredVia === 'requisitioned'
            ? 'Requisitioned'
            : 'Purchased';
      armadaLines.push(
        `Escort Vessel: ${esc.name} — ${esc.hullName} (${esc.shipClass}, Power ${esc.power}, Integrity ${esc.integrity}%, ${originLabel})`
      );
    }
    for (const off of fc.officers ?? []) {
      armadaLines.push(
        `Bridge Officer: ${off.name} (${off.species}) — ${off.roleLabel} · Rank ${off.rank} · ${off.traitName} (${off.battlesFought} battles)`
      );
    }
  }
  for (const item of report.forgedHeirlooms) {
    armadaLines.push(
      `Forged Relic: ${item.customName} (${item.category.replace(/_/g, ' ')}${item.vaultedAsHeirloom ? ', Vaulted Dynasty Heirloom' : ''})`
    );
  }
  for (const lh of state.sagaExpansion?.livingHeirlooms ?? []) {
    armadaLines.push(`Living Heirloom: ${lh.customName} (Tier ${lh.tier} · ${lh.renownXp} Renown)`);
  }
  for (const relic of state.archaeology?.ownedRelics ?? []) {
    armadaLines.push(`Archaeological Relic: ${relic.name}`);
  }
  if (armadaLines.length > 0) {
    sections.push({
      id: 'appendix_armada_relics',
      title: 'Naval Armada, Bridge Officers & Relics',
      lines: armadaLines,
    });
  }

  // 6. Chronological Milestone Index (major non-ambient beats, deduplicated)
  const seenMilestoneTitles = new Set<string>();
  const milestoneLines: string[] = [];
  for (const entry of chronologicalEntries) {
    const rawTitle = stripMarkdownAndNoise(entry.title);
    if (/^(?:Era Shift|Faction Dispatch|Era Event):/i.test(rawTitle)) continue;
    if (entry.type === 'life' && !isBirthOrPrologueEntry(entry)) continue;
    const normKey = `${entry.year}:${rawTitle.toLowerCase()}`;
    if (seenMilestoneTitles.has(normKey)) continue;
    seenMilestoneTitles.add(normKey);
    milestoneLines.push(`[${formatGalacticYear(entry.year)} · Age ${entry.age}] ${rawTitle}`);
  }
  if (milestoneLines.length > 0) {
    sections.push({
      id: 'appendix_milestones',
      title: 'Chronological Milestone Index',
      lines: milestoneLines.slice(0, 25),
    });
  }

  return sections;
}

function buildFallbackReport(
  state: CharacterState,
  catalog: GameCatalog
): HoloBiographyReport {
  const exp = state.expansionState;
  const era = catalog.eras.find((e) => e.id === state.eraId);
  const overrides = state.galacticState?.planetControlOverrides ?? {};
  const visitedIds = exp?.visitedPlanetIds?.length
    ? exp.visitedPlanetIds
    : [state.currentPlanetId || 'coruscant'];

  const visitedPlanets = visitedIds.slice(0, 24).map((pid) => {
    const pl = catalog.planets.find((item) => item.id === pid);
    return pl
      ? { id: pl.id, name: pl.name, gridCoord: pl.gridCoord ?? 'L-9' }
      : { id: pid, name: pid, gridCoord: '—' };
  });

  const flippedWorldSummaries = Object.entries(overrides).map(([pid, fid]) => {
    const pl = catalog.planets.find((item) => item.id === pid);
    const fa = catalog.factions.find((item) => item.id === fid);
    return {
      planetName: pl?.name ?? capFirst(pid.replace(/_/g, ' ')),
      gridCoord: pl?.gridCoord ?? '—',
      newController: fa?.shortName ?? fid,
    };
  });

  const totalPlanets = Math.max(1, catalog.planets.length);
  const canonDivergenceCount = flippedWorldSummaries.length;
  const canonDivergencePct = Math.min(100, Math.round((canonDivergenceCount / totalPlanets) * 100));

  const currentJobTitle = state.currentJobId
    ? catalog.jobs.find((j) => j.id === state.currentJobId)?.title ??
      (state.careerHistory.length > 0
        ? state.careerHistory[state.careerHistory.length - 1]!.title
        : 'Galactic Citizen')
    : state.careerHistory.length > 0
      ? state.careerHistory[state.careerHistory.length - 1]!.title
      : state.retirement
        ? `Retired (${state.retirement.formerJobTitle})`
        : 'Galactic Citizen';

  const mc = state.militaryCombat;
  const militaryBattles = mc ? mc.battlesWon + mc.battlesLost + mc.battlesRetreated : 0;
  const nameParts = state.name.trim().split(/\s+/);
  const fallbackDynasty = state.dynastyName || nameParts[nameParts.length - 1] || 'Voss';

  return {
    characterName: state.name,
    dynastyName: exp?.dynastyVault?.dynastyName ?? fallbackDynasty,
    generation: state.generation ?? exp?.dynastyVault?.generationNumber ?? 1,
    speciesName: state.speciesName || state.speciesId,
    eraName: era?.name ?? state.eraId,
    age: state.age,
    alive: state.alive,
    currentYear: state.currentYear,
    credits: state.credits,
    currentCareerTitle: currentJobTitle,
    visitedPlanets,
    factionsServed: (exp?.factionsServed ?? []).map(
      (fid) => catalog.factions.find((f) => f.id === fid)?.name ?? fid
    ),
    factionsBetrayed: (exp?.factionsBetrayed ?? []).map(
      (fid) => catalog.factions.find((f) => f.id === fid)?.name ?? fid
    ),
    forgedHeirlooms: exp?.forgedArsenal ?? [],
    militaryWins: mc?.battlesWon ?? 0,
    militaryBattles,
    duelsWon: exp?.duelStats?.duelsWon ?? 0,
    duelsFought: exp?.duelStats?.duelsFought ?? 0,
    bountiesCompleted: exp?.bountyStats?.huntsCompleted ?? 0,
    bountiesAlive: exp?.bountyStats?.capturedAliveCount ?? 0,
    sabaccWins: exp?.sabaccHandsWon ?? 0,
    convoysCompleted: exp?.convoyHistory?.length ?? 0,
    coupsExecuted: exp?.proxyEspionage?.coupsExecuted ?? 0,
    canonDivergenceCount,
    canonDivergencePct,
    flippedWorldSummaries,
    ancestors: exp?.dynastyVault?.ancestors ?? [],
  };
}

export function composeLifeStory(
  state: CharacterState,
  catalog: GameCatalog,
  reportArg?: HoloBiographyReport
): AuthoredLifeStory {
  const report = reportArg ?? buildFallbackReport(state, catalog);
  const p = getPronouns(state.gender);
  const storyEngine = ensureStoryEngineState(state);
  const director = getStorytellerDirector(storyEngine.directorId);
  const chronologicalEntries = normalizeChronologicalEntries(state);
  const buckets = segmentEntriesIntoChapters(state, catalog, chronologicalEntries);

  const prologue = buildPrologue(state, catalog, report, p, storyEngine);
  const tracker = createSupplementTracker();

  let chapters: AuthoredChapter[];

  if (buckets.length === 0) {
    chapters = [buildFallbackMainChapter(state, catalog, report, p, storyEngine)];
  } else {
    chapters = buckets.map((bucket, bIdx) => {
      const roman = toRoman(bIdx + 1);
      const paragraphs: string[] = [];

      // Group every 2-3 chronicle beats into cohesive narrative paragraphs
      const chunkSize = 3;
      for (let i = 0; i < bucket.entries.length; i += chunkSize) {
        const chunk = bucket.entries.slice(i, i + chunkSize);
        const sentences = chunk.map((entry, idxInChunk) =>
          formatChronicleBeatAsProse(entry, state, p, i + idxInChunk, idxInChunk === 0)
        );
        paragraphs.push(sentences.join(' '));
      }

      const isFirstAdultChapter =
        bucket.id !== 'youth' &&
        (bIdx === 0 || buckets.slice(0, bIdx).every((prev) => prev.id === 'youth'));
      const isLastChapter = bIdx === buckets.length - 1;

      const supplements = buildChapterSupplements(
        bucket,
        isFirstAdultChapter,
        isLastChapter,
        state,
        catalog,
        report,
        p,
        storyEngine,
        tracker
      );
      paragraphs.push(...supplements);

      const minYStr = formatGalacticYear(bucket.minYear);
      const maxYStr = formatGalacticYear(bucket.maxYear);
      const spanLabel = minYStr === maxYStr ? minYStr : `${minYStr} – ${maxYStr}`;
      const bodyText = paragraphs.join('\n\n');

      return {
        id: bucket.id,
        romanNumeral: roman,
        title: bucket.title,
        spanLabel,
        eraLabel: bucket.eraLabel,
        paragraphs,
        wordCount: countWords(bodyText),
      };
    });
  }

  const { epilogue, dramatisPersonae } = buildEpilogue(state, catalog, report);
  const appendixSections = buildStoryEngineAppendix(
    state,
    catalog,
    report,
    p,
    storyEngine,
    chronologicalEntries
  );
  const sagaEpigraph = sanitizeThirdPerson(
    getFactionSagaEpigraph(state.factionId, state.forceAlignment),
    p,
    state.name
  );
  const directorLabel = `${director.name} (${director.shortLabel})`;

  const rulerLine = '==================================';
  const sectionLine = '----------------------------------';
  const title = `GALACTIC CHRONICLE — THE LIFE STORY OF ${report.characterName.toUpperCase()}`;
  const subtitle = `House ${report.dynastyName} · Generation ${report.generation} · ${report.speciesName} · ${report.eraName}`;

  const lines: string[] = [
    rulerLine,
    title,
    subtitle,
    `Story Engine Director: ${directorLabel}`,
    rulerLine,
    '',
    sagaEpigraph,
    '',
    'PROLOGUE',
    sectionLine,
    prologue,
    '',
  ];

  for (const ch of chapters) {
    lines.push(`CHAPTER ${ch.romanNumeral} — ${ch.title.toUpperCase()} (${ch.spanLabel})`);
    lines.push(sectionLine);
    lines.push(ch.paragraphs.join('\n\n'));
    lines.push('');
  }

  lines.push('EPILOGUE — BLOODLINE, RELICS & GALACTIC ECHO');
  lines.push(sectionLine);
  lines.push(epilogue);

  if (dramatisPersonae.length > 0) {
    lines.push('', 'DRAMATIS PERSONAE', sectionLine);
    for (const line of dramatisPersonae) {
      lines.push(`  * ${line}`);
    }
  }

  if (appendixSections.length > 0) {
    lines.push('', rulerLine, 'STORY ENGINE & ARCHIVE APPENDIX', rulerLine);
    for (const section of appendixSections) {
      lines.push('', section.title.toUpperCase(), sectionLine);
      for (const line of section.lines) {
        lines.push(`  - ${line}`);
      }
    }
  }

  lines.push(
    '',
    rulerLine,
    `END OF SAGA — ${report.characterName} · ${formatGalacticYear(state.currentYear)}`,
    rulerLine
  );

  const fullText = lines.join('\n');
  const wordCount = countWords(fullText);
  const readingMinutes = Math.max(1, Math.round(wordCount / 200));

  return {
    title,
    subtitle,
    directorLabel,
    epigraph: sagaEpigraph,
    prologue,
    chapters,
    epilogue,
    dramatisPersonae,
    appendixSections,
    wordCount,
    readingMinutes,
    chapterCount: chapters.length,
    text: fullText,
  };
}
