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
import type { AnimatedSceneKey } from './animatedEventScenes';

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
  directorLabel: string;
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

function lowerFirst(text: string): string {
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

function convertSecondPersonToThirdPerson(text: string, p: PronounSet, name: string): string {
  if (!text) return '';
  let out = text;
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
    /\b(to|for|on|with|around|at|from|of|before|against|off|behind|past|toward|towards|beside|upon|about|knocks?|costs?|hits?|pushes?|pulls?|calls?|leaves?|offers?|hands?|tells?|asks?|gives?|shows?|warns?|catches?|pins?|strikes?|watches?|follows?|traps?|alerts?|helps?|saves?|pays?|hunts?|targets?|tracks?|fines?|rewards?|promotes?|assigns?|invites?|challenges?)\s+you\b/gi,
    (_m, lead: string) => `${lead} ${p.object}`
  );
  // Remaining subject "You" / "you" -> convert pronoun
  out = out.replace(/\bYou\s+([a-z]+)\b/g, (_m, v: string) => `${capFirst(p.subject)} ${v}`);
  out = out.replace(/\byou\b/gi, (m) => (m[0] === 'Y' ? capFirst(p.subject) : p.subject));
  // Fix singular third-person common verbs after he/she
  if (!p.isPlural) {
    out = out.replace(
      new RegExp(
        `\\b(${p.subject}|${capFirst(p.subject)})\\s+(reach|patch|hold|step|carve|choose|keep|find|lose|earn|stand|face|pay|walk|fly|fight|lead|guard|seek|take|make|see|feel|win|survive|escape|carry|watch|try|bluff|ride|treat|eat|slip|pivot|spend|grab|duck|dodge|strike|trust|turn|push|pull|talk|play|work|study|train|accept|refuse|sign)\\b`,
        'g'
      ),
      (_m, subj: string, baseVerb: string) => {
        if (baseVerb === 'carry' || baseVerb === 'try' || baseVerb === 'study') {
          return `${subj} ${baseVerb.slice(0, -1)}ies`;
        }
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
  return /[.!?"]$/.test(cleaned) ? cleaned : `${cleaned}.`;
}

function sanitizeThirdPerson(text: string, p: PronounSet, name: string): string {
  if (!text) return '';
  return convertSecondPersonToThirdPerson(stripMarkdownAndNoise(text), p, name);
}

/**
 * Detects terse chronicle log fragments that begin with an implicit past-tense verb
 * (e.g., "Survived orbital bombardment", "Graduated near the top", "Hoisted Alliance banners")
 * and restores a smooth literary subject ("she survived...", "Sora graduated...").
 */
const BARE_PAST_VERB_RE =
  /^(Survived|Graduated|Hoisted|Rebuilt|Held|Escorted|Claimed|Defeated|Won|Lost|Forged|Joined|Entered|Fled|Saved|Secured|Led|Commanded|Completed|Discovered|Uncovered|Shattered|Rallied|Negotiated|Brokered|Survived|Captured|Sabotaged|Outmaneuvered|Trained|Mastered|Broke|Swore|Defected|Stepped|Fought|Built|Earned|Paid|Signed|Accepted|Refused|Chose|Tracked|Hunted|Rescued|Escaped|Traveled|Journeyed|Arrived|Departed|Left|Returned|Invested|Purchased|Acquired|Adopted|Married|Passed|Failed|Weathered|Endured|Confronted|Exposed|Foiled|Defused|Took|Gave|Found|Made|Built|Sent|Kept|Ran|Flew|Struck|Drew|Wore|Bore|Stood|Met|Crossed|Navigated|Charted|Repaired|Upgraded|Promoted|Retired|Resigned|Unlocked)\b/;

function weaveLogBodyIntoClause(body: string, subjectNameOrPronoun: string): string {
  const trimmed = body.trim();
  if (!trimmed) return '';
  if (BARE_PAST_VERB_RE.test(trimmed)) {
    return `${subjectNameOrPronoun} ${lowerFirst(trimmed)}`;
  }
  return trimmed;
}

const DIRECTOR_VOICE_PROFILES: Record<
  StorytellerDirectorId,
  { chronicleStyle: string; framingNote: string; closingNote: string; toneAdj: string }
> = {
  archivist_classic: {
    chronicleStyle: 'Classical Three-Act Holocron',
    framingNote:
      'Recorded in the Classical Three-Act Tradition, where quiet seasons gather toward decisive turning points that echo across generations.',
    closingNote:
      'Sealed in the Holocron Archives as a balanced testament of rise, crucible, and legacy.',
    toneAdj: 'measured',
  },
  outer_rim_chaos: {
    chronicleStyle: 'Fringe Sector Wildcard Chronicle',
    framingNote:
      'Compiled from Fringe Sector Transmissions — an unforgiving saga of sudden windfalls, rival conspiracies, and razor-edge survival.',
    closingNote:
      'Logged in the Rimward Cantina Annals as proof that fortune favors only those who endure the storm.',
    toneAdj: 'unsparing',
  },
  core_relaxed: {
    chronicleStyle: 'Core Worlds Salon Memoir',
    framingNote:
      'Inscribed in the Measured Salon Style, lingering upon enduring bonds, hard-won craft, and the quieter currents of galactic life.',
    closingNote:
      'Preserved in Core Worlds libraries as an intimate portrait of a life richly lived among the stars.',
    toneAdj: 'reflective',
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

const TRAIT_PROSE_MAP: Record<PersonalityTraitId, { adjective: string; clause: string; maxim: string }> = {
  honorable: {
    adjective: 'unbendingly honorable',
    clause: 'refused to break an oath even when treachery offered the easier road',
    maxim: 'A vow kept in the dark outlasts every empire built in daylight.',
  },
  ruthless: {
    adjective: 'calculatingly ruthless',
    clause: 'measured every alliance in leverage and never hesitated when rivals showed weakness',
    maxim: 'Mercy is a luxury reserved for those who already command the high ground.',
  },
  compassionate: {
    adjective: 'deeply compassionate',
    clause: 'carried the suffering of ordinary spacers and civilians alike as a personal duty',
    maxim: 'No fleet victory is worth the ruin of the people standing beneath its shadow.',
  },
  ambitious: {
    adjective: 'relentlessly ambitious',
    clause: 'looked past modest stations toward seats of real galactic authority',
    maxim: 'The stars belong to those willing to reach beyond the horizon assigned to them.',
  },
  stoic: {
    adjective: 'iron-willed',
    clause: 'met disaster and betrayal with a calm, unyielding stillness',
    maxim: 'When the hull groans and alarms shriek, stillness is the sharpest weapon aboard.',
  },
  paranoid: {
    adjective: 'ever-vigilant',
    clause: 'scanned every shadow and encrypted channel for knives waiting in the dark',
    maxim: 'Trust is a docking clamp—always inspect the bolts before cutting thrusters.',
  },
  reckless: {
    adjective: 'daringly reckless',
    clause: 'thrived in long-odds gambits where safer minds turned back',
    maxim: 'Never quote the odds to someone already lining up the jump vector.',
  },
  scholarly: {
    adjective: 'quietly scholarly',
    clause: 'studied ancient records, tactical treatises, and forgotten archives before acting',
    maxim: 'Every crisis in the present was rehearsed a thousand years ago in some dusty holocron.',
  },
  charismatic: {
    adjective: 'silver-tongued',
    clause: 'could sway crowded council chambers and suspicious cantina booths alike',
    maxim: 'A well-chosen sentence can disarm a battalion before a single blaster clears leather.',
  },
  defiant: {
    adjective: 'fiercely defiant',
    clause: 'bristled at imposed chains and answered tyranny with stubborn resistance',
    maxim: 'Empires mistake silence for surrender until the first beacon lights across the Rim.',
  },
};

function resolveTraitTone(traits: PersonalityTraitId[] | undefined): {
  summaryClause: string;
  adjectives: string[];
  primaryMaxim: string;
} {
  if (!traits || traits.length === 0) {
    return {
      summaryClause: '',
      adjectives: [],
      primaryMaxim: 'Every hyperspace jump begins with a single step beyond the familiar sky.',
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
    return {
      summaryClause: '',
      adjectives: [],
      primaryMaxim: 'Every hyperspace jump begins with a single step beyond the familiar sky.',
    };
  }

  const adjectives = defs.map((d) => d.prose.adjective);
  const firstClause = defs[0]!.prose.clause;
  const secondClause = defs[1] ? ` and ${defs[1].prose.clause}` : '';
  return {
    summaryClause: `${firstClause}${secondClause}`,
    adjectives,
    primaryMaxim: defs[0]!.prose.maxim,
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

function describeWorldSensoryBackdrop(homeworld: string): string {
  const w = homeworld.toLowerCase();
  if (w.includes('coruscant') || w.includes('hosnian') || w.includes('taris')) {
    return 'endless rivers of speeder light and towering durasteel spires that pierced the upper cloud-deck';
  }
  if (w.includes('corellia') || w.includes('kuat') || w.includes('fondor')) {
    return 'the ozone tang of orbital drydocks, humming hyperdrive test-beds, and shipwright yards glowing through dusk';
  }
  if (w.includes('tatooine') || w.includes('jakku') || w.includes('geonosis') || w.includes('jedha')) {
    return 'sun-bleached canyon walls, dry desert winds, and moisture vaporators trembling under relentless heat';
  }
  if (w.includes('naboo') || w.includes('alderaan') || w.includes('chandrila') || w.includes('lothal')) {
    return 'mist-veiled valley lakes, sunlit stone terraces, and wide skies crossed by silver courier contrails';
  }
  if (w.includes('kamino') || w.includes('mon cala') || w.includes('hoth') || w.includes('ilum')) {
    return 'salt-laced squalls, crystalline horizons, and the relentless rhythm of storm-tossed worlds';
  }
  if (w.includes('korriban') || w.includes('mustafar') || w.includes('dathomir') || w.includes('exegol')) {
    return 'cinder-choked skies, obsidian ridges, and ancient echoes humming beneath storm-lit stone';
  }
  if (w.includes('mandalore') || w.includes('concord')) {
    return 'forged beskar hearths, iron-grey domes, and banners tempered by centuries of martial pride';
  }
  if (w.includes('nar shaddaa') || w.includes('nal hutta') || w.includes('cantonica')) {
    return 'neon-drenched landing pads, rain-slicked trade alleys, and whispered deals struck behind cantina smoke';
  }
  return 'bustling starport beacons, weathered landing aprons, and distant hyperspace lanes shimmering across the night';
}

function resolveChapterSceneKey(
  bucket: PhaseBucket,
  state: CharacterState
): AnimatedSceneKey {
  const text = `${bucket.id} ${bucket.title} ${bucket.eraLabel} ${bucket.entries.map((e) => e.title).join(' ')}`.toLowerCase();
  if (bucket.id === 'youth') {
    if (/(jedi|youngling|temple|coruscant)/i.test(text)) return 'career_force_sanctum';
    return 'frontier_homestead';
  }
  if (bucket.id.startsWith('early_')) {
    if (/(sith|dark side|korriban)/i.test(text)) return 'sith_citadel';
    if (/(shipyard|academy|anaxes|pilot|hyperdrive|corellia)/i.test(text)) return 'orbital_shipyards';
    if (/(senate|diplomat|chancellor)/i.test(text)) return 'senate_rotunda';
    return 'biome_core';
  }
  if (bucket.id === 'twilight') {
    if (/(scarif|fleet|battle|war|siege|stand)/i.test(text)) return 'war_fleet_clash';
    return 'era_transition_dawn';
  }
  if (/(sith|dark side|empire.*shadow|exegol)/i.test(text) || (state.forceSensitive && state.forceAlignment <= -30)) {
    return 'sith_citadel';
  }
  if (/(jedi|force|kyber|holocron)/i.test(text)) {
    return 'career_force_sanctum';
  }
  if (/(senate|republic|treaty|chancellor)/i.test(text) && !/(war|siege|battle)/i.test(text)) {
    return 'senate_rotunda';
  }
  if (/(unknown|legacy|chiss|vong|nebula)/i.test(text)) {
    return 'unknown_nebula';
  }
  if (/(bounty|cantina|smuggl|cartel|syndicate)/i.test(text)) {
    return 'cantina_bazaar';
  }
  return 'war_fleet_clash';
}

function buildChapterEpigraph(
  bucket: PhaseBucket,
  state: CharacterState,
  factionName: string,
  traitTone: { primaryMaxim: string }
): string {
  const seed = `${state.id}:${bucket.id}:${bucket.title}`;
  if (bucket.id === 'youth') {
    return pickDeterministic(seed, [
      '"Every star-chart begins at the threshold of a childhood doorway." — Corellian Navigators Almanac',
      '"Before a name is carved into history, it is first spoken softly beneath a homeworld sky." — Holocron Keeper\'s Preface',
      '"The Force—and fate alike—listens closest to those who have not yet learned to fear the dark." — Jedi Archival Marginalia',
    ]);
  }
  if (bucket.id.startsWith('early_')) {
    return pickDeterministic(seed, [
      '"To leave one\'s birthworld is to discover how vast the night truly is—and how small a single oath can feel against it." — Spacer\'s Compendium',
      `"${traitTone.primaryMaxim}" — Attributed to ${state.name}`,
      '"Ambition takes wing the moment the landing clamps release." — Anaxes Naval Cadets Ledger',
    ]);
  }
  if (bucket.id === 'twilight') {
    return pickDeterministic(seed, [
      '"No star burns forever, yet its light crosses the void long after the furnace falls silent." — Jedi Temple Epitaphs',
      '"What endures is not the crown or the ship, but the shadow a life casts across the eras to come." — Galactic Historical Registry',
      `"When the final ledger closes, only deeds remain to answer for the ${factionName}." — Sector Chronicler's Note`,
    ]);
  }
  if (state.forceSensitive && state.forceAlignment <= -25) {
    return pickDeterministic(seed, [
      '"Peace is a fragile truce; only will forged in fire bends the galaxy to order." — Korriban Tablet Fragment',
      '"Power answers those who refuse to kneel when the storm breaks." — Dark Holocron Inscription',
    ]);
  }
  if (state.forceSensitive && state.forceAlignment >= 25) {
    return pickDeterministic(seed, [
      '"Even in the darkest hyperlane, a single steady beacon can guide a fleet home." — High Republic Wayseeker Maxims',
      '"Luminous beings are we—measured not by the weight of armor, but by the courage to stand." — Temple Reflections',
    ]);
  }
  return pickDeterministic(seed, [
    '"Wars redraw star-charts overnight, yet it is ordinary resolve that decides who survives the dawn." — Rimward War Dispatches',
    `"${traitTone.primaryMaxim}" — Margin note from ${state.name}'s personal datapad`,
    '"History rarely asks permission before knocking at the airlock." — Coruscant Diplomatic Annals',
  ]);
}

function buildChapterOpeningScene(
  bucket: PhaseBucket,
  state: CharacterState,
  catalog: GameCatalog,
  p: PronounSet,
  homeworld: string,
  factionName: string
): string {
  const minYearLabel = formatGalacticYear(bucket.minYear);
  const sensory = describeWorldSensoryBackdrop(homeworld);
  const firstAge = bucket.entries[0]?.age ?? state.age;
  const seed = `${state.id}:open:${bucket.id}`;
  const era = getEraForYear(bucket.minYear, catalog, state.eraId);

  if (bucket.id === 'youth') {
    return pickDeterministic(seed, [
      `Long before fleets, titles, or bounties entered the reckoning, ${state.name}'s world was bounded by ${sensory}. Through those formative years around ${minYearLabel}, every overheard broadcast and departing freighter hinted at a wider galaxy waiting just beyond the atmosphere.`,
      `Childhood in the age of ${bucket.eraLabel} passed beneath ${sensory}. Even as early as ${minYearLabel}, ${state.name} watched the sky with restless curiosity, absorbing the unspoken lessons of ${homeworld} long before adulthood demanded a side.`,
    ]);
  }

  if (bucket.id.startsWith('early_')) {
    return pickDeterministic(seed, [
      `By ${minYearLabel}, the shelter of youth lay behind ${p.object}. Stepping into the wider currents of ${bucket.eraLabel} at age ${firstAge}, ${state.name} traded familiar streets for docking bays, duty rosters, and the unforgiving tempo of galactic affairs.`,
      `Adulthood arrived with the hum of ion engines and the weight of real consequence. In ${minYearLabel}, ${state.name} stepped out from the quiet margins of ${homeworld} to test ${p.possessive} mettle beneath the banners of the ${factionName}.`,
    ]);
  }

  if (bucket.id === 'twilight') {
    return pickDeterministic(seed, [
      `Years of campaigning and hard choices had silvered the edges of ${state.name}'s legend by ${minYearLabel}. Across the hyperlanes of ${bucket.eraLabel}, old rivals had grown wary and younger officers watched ${p.possessive} every move, sensing that the decisive reckoning was drawing near.`,
      `Every long saga bends at last toward its closing movement. Entering the twilight of ${p.possessive} career in ${minYearLabel}, ${state.name} carried decades of victories, scars, and unspoken vows into the final crucible of ${bucket.eraLabel}.`,
    ]);
  }

  const eraCue = era?.name ?? bucket.eraLabel;
  return pickDeterministic(seed, [
    `Across the star lanes of ${eraCue}, rumor gave way to open mobilization. By ${minYearLabel}, the calm between crises had worn paper-thin, pulling ${state.name} squarely into the storm that defined ${p.possessive} generation.`,
    `No corner of the galaxy escaped the pull of ${eraCue}. In ${minYearLabel}, with borders shifting and transmissions crackling across every comm-array, ${state.name} found ${p.reflexive} standing at the hinge of events larger than any single world.`,
  ]);
}

function buildOpeningCrawl(
  state: CharacterState,
  catalog: GameCatalog,
  report: HoloBiographyReport,
  p: PronounSet
): string {
  const era = catalog.eras.find((e) => e.id === state.eraId);
  const faction = catalog.factions.find((f) => f.id === state.factionId);
  const factionName = faction?.name ?? state.factionId;
  const homeworld = state.homeworld || 'Coruscant';
  const birthYearStr = formatGalacticYear(state.currentYear - state.age);

  const eraHook = era?.summary
    ? ensureSentenceEnding(sanitizeThirdPerson(era.summary, p, state.name))
    : `Across the star systems of ${report.eraName}, rival powers test the fragile balance of the hyperlanes.`;

  const conflictLine = state.forceSensitive
    ? `Amid shifting alliances and ancient mysteries, a Force-sensitive ${report.speciesName} named ${report.characterName} rises from ${homeworld}—destined to walk the path of the ${getForceAlignmentLabel(
        state.forceAlignment
      )} and test the fate of the ${factionName}.`
    : `Amid shifting alliances and galactic upheaval, a ${report.speciesName} of House ${report.dynastyName} named ${report.characterName} steps forth from ${homeworld}—bound for service, peril, and legacy under the banner of the ${factionName}.`;

  const closingLine =
    report.generation > 1
      ? `Now, as Generation ${report.generation} of House ${report.dynastyName} takes center stage from ${birthYearStr} onward, the chronicle of a single life begins to echo across the stars....`
      : `From humble beginnings in ${birthYearStr} to the defining trials of ${report.eraName}, the holocron now opens upon a saga forged among the stars....`;

  return [
    'A long time ago in a galaxy far, far away....',
    '',
    eraHook,
    '',
    conflictLine,
    '',
    closingLine,
  ].join('\n');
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
        'That same year',
        'Before that year had run its course',
        `Later in ${yearLabel}`,
      ]);
    }
    if (yearGap === 1) {
      return pickDeterministic(seed, [
        `The following year, in ${yearLabel}`,
        `A single rotation later in ${yearLabel}`,
        `When ${yearLabel} dawned`,
      ]);
    }
    if (yearGap > 1 && yearGap <= 4) {
      return pickDeterministic(seed, [
        `${yearGap} years later, in ${yearLabel}`,
        `By ${yearLabel}`,
        `Not long afterward, in ${yearLabel}`,
      ]);
    }
  }

  if (isFirstInParagraph) {
    return pickDeterministic(seed, [
      `In ${yearLabel}, at age ${entry.age}`,
      `By ${yearLabel}, in ${p.possessive} ${ordinal(entry.age)} year`,
      `When ${yearLabel} arrived`,
      `As ${yearLabel} unfolded across the sector`,
    ]);
  }

  return pickDeterministic(seed, [
    `In ${yearLabel}`,
    `By ${yearLabel} (age ${entry.age})`,
    `As the seasons turned to ${yearLabel}`,
    `History pressed closer in ${yearLabel}`,
  ]);
}

function formatChronicleBeatAsProse(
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
  const body = convertSecondPersonToThirdPerson(rawBody, p, state.name);

  const hasDistinctBody =
    body.length > 0 &&
    body.toLowerCase() !== title.toLowerCase() &&
    !body.toLowerCase().startsWith(title.toLowerCase());

  const seed = `${state.id}:${entry.id}:${seedIdx}`;
  const leadIn = buildTemporalLeadIn(entry, prevEntry, p, seed, isFirstInParagraph);
  const actorRef = seedIdx % 2 === 0 ? state.name : p.subject;
  const wovenBody = hasDistinctBody ? ensureSentenceEnding(weaveLogBodyIntoClause(body, actorRef)) : '';

  if (entry.type === 'death') {
    const bodySentence = wovenBody ? ` ${capFirst(wovenBody)}` : '';
    return `${leadIn}, the final curtain fell upon ${state.name} in "${title}."${bodySentence}`;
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
        `${leadIn}, ${title} reshaped ${p.possessive} station—${lowerFirst(wovenBody)}`,
        `${leadIn}, the path forward opened with ${title}: ${capFirst(wovenBody)}`,
        `${leadIn}, ${state.name} stepped into a new chapter through ${title}. ${capFirst(wovenBody)}`,
      ]);
    }

    if (
      entry.type === 'faction' ||
      /(liberat|siege|battle|skirmish|ambush|blockade|assault|campaign|front|invasion|war)/i.test(
        combinedLower
      )
    ) {
      return pickDeterministic(`${seed}:war`, [
        `${leadIn}, amid the storm of ${title}, ${lowerFirst(wovenBody)}`,
        `${leadIn}, conflict converged upon ${title}. ${capFirst(wovenBody)}`,
        `${leadIn}, the banners flew over ${title}—${lowerFirst(wovenBody)}`,
      ]);
    }

    if (/(jedi|sith|force|kyber|holocron|vision|temple|saber|duel)/i.test(combinedLower)) {
      return pickDeterministic(`${seed}:force`, [
        `${leadIn}, the Force stirred around ${title}. ${capFirst(wovenBody)}`,
        `${leadIn}, ${title} tested ${p.possessive} spirit: ${capFirst(wovenBody)}`,
      ]);
    }

    if (/(marriage|wedding|child|born|family|spouse|friend|love|romance|mentor)/i.test(combinedLower)) {
      return pickDeterministic(`${seed}:bond`, [
        `${leadIn}, a quieter memory took root in ${title}. ${capFirst(wovenBody)}`,
        `${leadIn}, ${title} drew ${p.possessive} circle closer: ${capFirst(wovenBody)}`,
      ]);
    }

    return pickDeterministic(`${seed}:gen`, [
      `${leadIn}, ${title} interrupted the routine of the season. ${capFirst(wovenBody)}`,
      `${leadIn}, fate arrived under the banner of ${title}—${lowerFirst(wovenBody)}`,
      `${leadIn}, ${title} left an indelible imprint: ${capFirst(wovenBody)}`,
      `${leadIn}, the moment centered on ${title}. ${capFirst(wovenBody)}`,
    ]);
  }

  return `${leadIn}, ${ensureSentenceEnding(weaveLogBodyIntoClause(title, actorRef))}`;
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
  const sensoryBackdrop = describeWorldSensoryBackdrop(homeworld);

  const eraSummary = era?.summary
    ? ` ${ensureSentenceEnding(sanitizeThirdPerson(era.summary, p, state.name))}`
    : '';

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
      .map((par) => `${par.name}${par.occupation ? `, ${par.occupation.toLowerCase()}` : ''}`)
      .join(' and ');
    familySentence = ` Raised beneath the watchful roof of ${parentDesc}, ${report.characterName} learned early how fragile peace could be beneath hyperlane skylines.`;
  }

  const originClause = state.originName ? `Known among peers as a ${state.originName}, ` : '';

  const traitTone = resolveTraitTone(storyEngine.traits);
  const traitSentence =
    traitTone.adjectives.length > 0
      ? ` Those who crossed paths with ${p.object} quickly recognized a soul ${formatNameList(
          traitTone.adjectives
        )}—someone who ${traitTone.summaryClause}.`
      : '';

  const stressBreaksSentence =
    storyEngine.stressBreaksCount > 0
      ? ` Across years of relentless galactic pressure, ${p.subject} weathered ${storyEngine.stressBreaksCount} harrowing stress break${
          storyEngine.stressBreaksCount === 1 ? '' : 's'
        } yet refused to vanish into obscurity.`
      : '';

  let dynastySentence = '';
  if (report.generation > 1 && report.ancestors.length > 0) {
    const founder = report.ancestors[0]!;
    const latest = report.ancestors[report.ancestors.length - 1]!;
    dynastySentence = ` As Generation ${report.generation} of House ${report.dynastyName}, ${report.characterName} carried a surname forged by ancestors like ${founder.name}${
      latest.name !== founder.name ? ` and ${latest.name}` : ''
    }, whose deeds still echoed through family vaults.`;
  } else if (state.parentSummary) {
    dynastySentence = ` Bearing the legacy of ${state.parentSummary.name} (${state.parentSummary.highestTitle}), ${report.characterName} stepped onto a stage already scarred by family history.`;
  }

  const forceSparkSentence = state.forceSensitive
    ? ` Even in infancy, a quiet tremor in the Force stirred within ${p.object}—an unseen tide that would eventually deepen into ${getForceAlignmentLabel(
        state.forceAlignment
      )} (${state.forceLevel}/100).`
    : '';

  const worldClause =
    currentPlanet && currentPlanet.name !== homeworld
      ? `born on ${homeworld} amid ${sensoryBackdrop}, before carrying ${p.possessive} name across worlds like ${currentPlanet.name}`
      : `born beneath the skies of ${homeworld}, amid ${sensoryBackdrop}`;

  const introParagraph =
    `It was the era of ${report.eraName} when ${report.characterName} of House ${report.dynastyName}, a ${report.speciesName} ${p.kinTerm} of the galaxy, was ${worldClause} in ${birthYearStr}.${eraSummary}${familySentence}`;

  const destinyParagraph =
    `${originClause}${originClause ? p.subject : capFirst(p.subject)} grew into a figure bound to the ${
      currentFaction?.name ?? state.factionId
    }, eventually rising to the standing of ${report.currentCareerTitle}.${traitSentence}${stressBreaksSentence}${dynastySentence}${forceSparkSentence}`;

  const archivalNote = `${directorVoice.framingNote}`;

  return [introParagraph.trim(), destinyParagraph.trim(), archivalNote.trim()]
    .filter(Boolean)
    .join('\n\n');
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

  // 1. Career progression in this timeframe — woven into narrative prose
  const matchingJobs = [...state.careerHistory]
    .sort((a, b) => a.startYear - b.startYear)
    .filter((job) => {
      const key = `${job.jobId}:${job.startYear}`;
      if (tracker.usedCareerKeys.has(key)) return false;
      return job.startYear <= maxY + 1 || isLastChapter;
    });

  if (matchingJobs.length > 0) {
    for (const j of matchingJobs) tracker.usedCareerKeys.add(`${j.jobId}:${j.startYear}`);
    if (matchingJobs.length === 1) {
      const j = matchingJobs[0]!;
      const fac = catalog.factions.find((f) => f.id === j.factionId)?.name ?? j.factionId;
      const span =
        j.endYear !== null
          ? `from ${formatGalacticYear(j.startYear)} through ${formatGalacticYear(j.endYear)}`
          : `from ${formatGalacticYear(j.startYear)} onward`;
      extraParagraphs.push(
        `Duty anchored these years: ${span}, ${state.name} wore the credentials of ${j.title} (Tier ${j.rankTier}) in service of the ${fac}, earning the quiet respect of subordinates and superiors alike.`
      );
    } else {
      const jobSegments = matchingJobs.map((j) => {
        const fac = catalog.factions.find((f) => f.id === j.factionId)?.shortName ?? j.factionId;
        const span =
          j.endYear !== null
            ? `${formatGalacticYear(j.startYear)} to ${formatGalacticYear(j.endYear)}`
            : `beginning in ${formatGalacticYear(j.startYear)}`;
        return `${j.title} (Tier ${j.rankTier}, ${fac}, ${span})`;
      });
      extraParagraphs.push(
        `Promotion followed hard-won results across this chapter of service, carrying ${state.name} from one station to the next as ${formatNameList(
          jobSegments
        )}.`
      );
    }
  }

  // 2. Scars & reputation marks acquired in this timeframe
  const matchingScars = (storyEngine.scars ?? []).filter((scar) => {
    if (tracker.usedScarIds.has(scar.id)) return false;
    return scar.acquiredYear <= maxY + 1 || isLastChapter;
  });

  if (matchingScars.length > 0) {
    for (const s of matchingScars) tracker.usedScarIds.add(s.id);
    const scarSentences = matchingScars.map((s) => {
      const origin = s.originNote
        ? `—born when ${lowerFirst(weaveLogBodyIntoClause(sanitizeThirdPerson(s.originNote, p, state.name), p.subject))}`
        : '';
      return `${s.name}, earned on ${s.planetName} in ${formatGalacticYear(s.acquiredYear)}${origin}`;
    });
    extraParagraphs.push(
      `Survival exacted its price in flesh and reputation alike. From that season forward, ${state.name} bore ${formatNameList(
        scarSentences
      )}, a reminder that legends are rarely forged without cost.`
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
    const memorySentences = picked.map((m) => {
      const npcClause = m.npcName ? ` alongside ${m.npcName}` : '';
      const cleanSummary = sanitizeThirdPerson(m.summary, p, state.name).replace(/\.+$/, '');
      const woven = weaveLogBodyIntoClause(cleanSummary, p.subject);
      return `"${stripMarkdownAndNoise(m.title)}" on ${m.planetName}${npcClause}, where ${lowerFirst(woven)}`;
    });
    extraParagraphs.push(
      `Long after the HoloNet broadcasts faded, quieter memories stayed vivid in ${p.possessive} mind: ${memorySentences.join(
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
        return `the ticking ${c.kind} known as "${title}" was defused before disaster could strike—${lowerFirst(
          weaveLogBodyIntoClause(note, state.name)
        )}`;
      }
      if (c.status === 'completed') {
        const note = sanitizeThirdPerson(c.completionSummary || c.summary, p, state.name).replace(/\.+$/, '');
        return `the slow countdown of "${title}" finally broke open—${lowerFirst(
          weaveLogBodyIntoClause(note, state.name)
        )}`;
      }
      const note = sanitizeThirdPerson(c.summary, p, state.name).replace(/\.+$/, '');
      return `"${title}" hung over the sector as an unresolved ${c.kind} (${c.segments}/${c.maxSegments} segments: ${cleanTrim(
        note
      )})`;
    });
    extraParagraphs.push(
      `Beneath the surface of daily operations, urgent clocks ticked toward zero: ${clockClauses.join('; ')}.`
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
            ? 'until careful counter-moves foiled the plot'
            : sc.status === 'completed'
              ? 'carrying the scheme all the way to completion'
              : `pressing the plot forward (${sc.progress}/${sc.maxProgress})`;
        return `${sc.actorName}, ${sc.actorRole}, advanced "${stripMarkdownAndNoise(
          sc.agendaTitle
        )}" on ${sc.planetName}, ${outcome}`;
      });
      intrigueParts.push(
        `In the dimmer corridors of sector politics, unseen hands were at work: ${formatNameList(
          schemeDescriptions
        )}`
      );
    }

    if (matchingHooks.length > 0) {
      const hookDescriptions = matchingHooks.slice(0, 3).map((hk) => {
        const reason = sanitizeThirdPerson(hk.reason, p, state.name).replace(/\.+$/, '');
        const stateTag = hk.used ? 'eventually spent at a decisive hour' : 'kept quietly in reserve';
        return `${hk.strength} leverage over ${hk.targetName} (${lowerFirst(
          weaveLogBodyIntoClause(reason, state.name)
        )}, ${stateTag})`;
      });
      intrigueParts.push(
        `${state.name} answered intrigue in kind, trading in secrets through ${formatNameList(
          hookDescriptions
        )}`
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
    const crewNames = (state.shipCrew ?? []).map((c) => `${c.name}, ${c.role}`);
    const squadNames = (state.sagaExpansion?.veteranSquad ?? []).map(
      (t) => `${t.callsign} (${t.rankLabel})`
    );
    const livingCompanionNames = (state.livingCompanions?.roster ?? []).map(
      (c) =>
        `${c.companionId
          .split('_')
          .map((part) => capFirst(part))
          .join(' ')} (${c.bloodOathActive ? 'Blood-Oath Companion' : 'Companion'})`
    );

    const heartSentences: string[] = [];
    if (spouse) {
      const spouseJob = state.spouseCareer?.occupation
        ? `, who served with distinction as ${state.spouseCareer.occupation}`
        : '';
      heartSentences.push(
        `Even amidst shifting battlefronts, ${state.name} found an anchor in marriage to ${spouse.name} (${spouse.species}${spouseJob}).`
      );
    }
    if (children.length > 0) {
      heartSentences.push(
        `Together they raised the next generation through ${formatNameList(
          children.map((c) => c.name)
        )}, giving every sacrifice a living future.`
      );
    }
    if (
      allies.length > 0 ||
      crewNames.length > 0 ||
      squadNames.length > 0 ||
      livingCompanionNames.length > 0
    ) {
      const roster = [
        ...allies.slice(0, 3).map((a) => `${a.name} (${a.relationTitle || a.role})`),
        ...livingCompanionNames.slice(0, 2),
        ...crewNames.slice(0, 2),
        ...squadNames.slice(0, 2),
      ];
      heartSentences.push(
        `Out along the lanes, ${p.subject} ${verb(p, 'was', 'were')} backed by steadfast companions including ${formatNameList(
          roster
        )}.`
      );
    }

    if (heartSentences.length > 0) {
      tracker.mentionedCompanionBlock = true;
      extraParagraphs.push(heartSentences.join(' '));
    }
  }

  // Rivals in this window (with dramatic archival dossier feel)
  const activeRivals = (state.rivals ?? []).filter((riv: RivalRecord) => {
    if (tracker.usedRivalIds.has(riv.id)) return false;
    return riv.spawnYear <= maxY + 2 || isLastChapter;
  });
  if (activeRivals.length > 0) {
    for (const r of activeRivals) tracker.usedRivalIds.add(r.id);
    const leadRival = activeRivals[0]!;
    const rivalLines = activeRivals.slice(0, 3).map((r) => {
      const outcome =
        r.status === 'defeated'
          ? 'ultimately brought down'
          : r.status === 'allied'
            ? 'eventually won over as an uneasy ally'
            : 'still watching from the shadows';
      return `${r.name} (${r.reason || r.kind.replace('_', ' ')}, ${outcome})`;
    });
    const dossierNote =
      leadRival.status === 'defeated'
        ? ` As one surviving intelligence brief noted after ${leadRival.name}'s fall, crossing ${state.name} rarely ended well for the ambitious.`
        : ` Across encrypted channels, ${leadRival.name}'s name remained a constant warning whenever new orders arrived.`;
    extraParagraphs.push(
      `Danger wore unmistakable faces: ${state.name} matched blades and strategy against rivals including ${formatNameList(
        rivalLines
      )}.${dossierNote}`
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
        learnedPowers.length > 0
          ? `${p.subject} honed rare disciplines including ${formatNameList(learnedPowers)}`
          : '';
      const duelClause =
        report.duelsFought > 0
          ? `${powerClause ? ', and ' : `${p.subject} `}prevailed in ${report.duelsWon} of ${report.duelsFought} lightsaber and Force duels`
          : '';
      forceParts.push(
        `Attuned to the ${getForceAlignmentLabel(state.forceAlignment)} (${state.forceLevel}/100), ${powerClause}${duelClause}.`
      );
    }

    if (
      report.militaryBattles > 0 ||
      ribbonNames.length > 0 ||
      (state.militaryCombat?.medals?.length ?? 0) > 0
    ) {
      const medalNames = (state.militaryCombat?.medals ?? []).map((m) => m.name);
      const combatStr =
        report.militaryBattles > 0
          ? `claimed victory in ${report.militaryWins} of ${report.militaryBattles} military campaigns`
          : '';
      const honorsList = [...ribbonNames.slice(0, 4), ...medalNames.slice(0, 4)];
      const honorStr = honorsList.length > 0 ? `earned decorations including ${formatNameList(honorsList)}` : '';
      const joined = [combatStr, honorStr].filter(Boolean).join(' and ');
      if (joined) {
        forceParts.push(`On the battlefield and in ceremonial halls alike, ${state.name} ${joined}.`);
      }
    }

    if (forceParts.length > 0) {
      tracker.mentionedForceBlock = true;
      extraParagraphs.push(forceParts.join(' '));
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

    const fleetSentences: string[] = [];
    const escortTail =
      escorts.length > 0
        ? `, flanked by ${escorts.length} escort vessel${escorts.length === 1 ? '' : 's'} including ${formatNameList(
            escorts.slice(0, 3).map((e) => `${e.name} (${e.hullName})`)
          )}${
            capturedEscorts.length > 0
              ? `—${capturedEscorts.length} seized in battle as a Captured Prize`
              : ''
          }`
        : '';
    fleetSentences.push(
      `Above contested worlds, ${state.name} stood upon the command bridge of the ${fc.hullName} "${fc.callsign}" (Mark ${fc.upgradeLevel})${escortTail}.`
    );

    if (officers.length > 0) {
      fleetSentences.push(
        `On the deck beside ${p.object} served a veteran bridge staff—${formatNameList(
          officers.slice(0, 3).map((o) => `${o.name} (${o.roleLabel})`)
        )}.`
      );
    }

    const fleetRecordBits: string[] = [];
    if (fc.missionsCompleted > 0) fleetRecordBits.push(`${fc.missionsCompleted} naval sorties`);
    if (stats?.majorBattlesWon) fleetRecordBits.push(`${stats.majorBattlesWon} major fleet battles won`);
    if (stats?.shipsCaptured) fleetRecordBits.push(`${stats.shipsCaptured} enemy hulls captured`);
    if (fc.patrol?.sectorName && fc.patrol.directiveId !== 'standby_reserve') {
      fleetRecordBits.push(`active patrols across the ${fc.patrol.sectorName}`);
    }
    if (fleetRecordBits.length > 0) {
      fleetSentences.push(
        `Shipboard logs preserved an austere tally: ${formatNameList(fleetRecordBits)}.`
      );
    }

    extraParagraphs.push(fleetSentences.join(' '));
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
          `Not every shadow stayed buried beneath encrypted seals: the exposure of ${formatNameList(
            exposed.map((s) => `"${stripMarkdownAndNoise(s.title)}"`)
          )} sent shockwaves through ${p.possessive} standing across the sector.`
        );
      } else if (buried.length > 0) {
        extraParagraphs.push(
          `Even at the close of the record, ${state.name} kept certain truths locked behind private ciphers, chief among them ${formatNameList(
            buried.slice(0, 2).map((s) => `"${stripMarkdownAndNoise(s.title)}"`)
          )}.`
        );
      }
    }

    const pendingRipples = storyEngine.pendingRipples ?? [];
    if (pendingRipples.length > 0) {
      const rippleList = pendingRipples.slice(0, 3).map((rp) => {
        const origin = stripMarkdownAndNoise(rp.originTitle);
        return `"${stripMarkdownAndNoise(rp.title)}" (set in motion by ${origin}, bound to surface near ${formatGalacticYear(
          rp.triggerYear
        )})`;
      });
      extraParagraphs.push(
        `Farther down the hyperlanes, the delayed consequences of earlier choices were still gathering speed: ${formatNameList(
          rippleList
        )}.`
      );
    }

    if (report.factionsBetrayed.length > 0) {
      extraParagraphs.push(
        `Loyalty was never blind obedience. Having broken cleanly with ${formatNameList(
          report.factionsBetrayed
        )}, ${p.subject} carved an unmistakable independent course through shifting galactic regimes.`
      );
    }

    if (report.flippedWorldSummaries.length > 0) {
      const worldList = report.flippedWorldSummaries.map(
        (w) => `${w.planetName} (brought under ${w.newController} banners)`
      );
      extraParagraphs.push(
        `Star-charts themselves had to be redrawn in ${p.possessive} wake. Rather than yielding to established canon borders, ${formatNameList(
          worldList
        )} stood transformed—a ${report.canonDivergencePct}% divergence in galactic balance.`
      );
    }

    if (!state.alive) {
      const deathText = state.causeOfDeath
        ? sanitizeThirdPerson(state.causeOfDeath, p, state.name)
        : 'the natural turning of years';
      extraParagraphs.push(
        `In ${formatGalacticYear(state.currentYear)}, at age ${state.age}, ${
          state.name
        }'s mortal journey came to rest through ${deathText}. Behind ${p.object} remained a fortune of ${state.credits.toLocaleString()} credits, a circle forever changed, and an echo the galaxy would not soon silence.`
      );
    } else {
      extraParagraphs.push(
        `As of ${formatGalacticYear(state.currentYear)} at age ${state.age}, ${
          state.name
        }'s story remains an open page—still active as ${report.currentCareerTitle}, holding ${state.credits.toLocaleString()} credits in liquid reserve while new horizons gather ahead.`
      );
    }
  }

  return extraParagraphs;
}

function cleanTrim(text: string): string {
  return text.replace(/\.+$/, '').trim();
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
  const sensory = describeWorldSensoryBackdrop(planet || state.homeworld || 'Coruscant');
  const traitTone = resolveTraitTone(storyEngine.traits);

  const paras: string[] = [
    `Beneath ${sensory}, the chronicle of ${state.name} stood at its threshold. At age ${state.age} in ${formatGalacticYear(
      state.currentYear
    )}, ${p.subject} walked the landing decks of ${planet} as ${report.currentCareerTitle} aligned with the ${faction}.`,
    `Though the defining campaigns of this life have only just begun to stir along the Rim and Core, every glance toward the hyperlanes already marked ${p.object} as a name the galaxy would soon learn to recognize.`,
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
    epigraph: `"${traitTone.primaryMaxim}" — Opening Marginalia`,
    locationCue: `${planet} · ${report.eraName}`,
    sceneKey: 'frontier_homestead',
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
      `Long after the engines cooled, tangible relics preserved ${state.name}'s signature across the vaults: ${formatNameList(
        combinedRelics
      )}.`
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
      `Within the quiet vaults of House ${report.dynastyName}, ${state.name}'s holocron now rests beside forebears ${formatNameList(
        ancestorNotes
      )}, binding multiple generations into one unbroken starfaring bloodline.`
    );
  } else {
    paragraphs.push(
      `Standing as Generation ${report.generation} of House ${report.dynastyName}, ${state.name} laid the cornerstone of a lineage spanning ${
        report.visitedPlanets.length
      } visited world${report.visitedPlanets.length === 1 ? '' : 's'}—among them ${formatNameList(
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
    paragraphs.push(`Archived service totals across the sector record ${formatNameList(opsFragments)}.`);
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
    paragraphs.push(`Honors inscribed in the family ledger include ${formatNameList(ribbons)}.`);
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
  const traitTone = resolveTraitTone(storyEngine.traits);
  const factionName = catalog.factions.find((f) => f.id === state.factionId)?.name ?? state.factionId;
  const homeworld = state.homeworld || 'Coruscant';
  const chronologicalEntries = normalizeChronologicalEntries(state);
  const buckets = segmentEntriesIntoChapters(state, catalog, chronologicalEntries);

  const openingCrawl = buildOpeningCrawl(state, catalog, report, p);
  const prologue = buildPrologue(state, catalog, report, p, storyEngine);
  const tracker = createSupplementTracker();

  let chapters: AuthoredChapter[];

  if (buckets.length === 0) {
    chapters = [buildFallbackMainChapter(state, catalog, report, p, storyEngine)];
  } else {
    chapters = buckets.map((bucket, bIdx) => {
      const roman = toRoman(bIdx + 1);
      const paragraphs: string[] = [];

      // Atmospheric opening scene-setter for every chapter
      paragraphs.push(buildChapterOpeningScene(bucket, state, catalog, p, homeworld, factionName));

      // Group every 2-3 chronicle beats into cohesive narrative paragraphs with smooth temporal flow
      const chunkSize = 3;
      let prevBeat: ChronicleEntry | null = null;
      for (let i = 0; i < bucket.entries.length; i += chunkSize) {
        const chunk = bucket.entries.slice(i, i + chunkSize);
        const sentences = chunk.map((entry, idxInChunk) => {
          const prose = formatChronicleBeatAsProse(
            entry,
            prevBeat,
            state,
            p,
            i + idxInChunk,
            idxInChunk === 0
          );
          prevBeat = entry;
          return prose;
        });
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
      const epigraph = buildChapterEpigraph(bucket, state, factionName, traitTone);
      const sceneKey = resolveChapterSceneKey(bucket, state);
      const bodyText = paragraphs.join('\n\n');

      return {
        id: bucket.id,
        romanNumeral: roman,
        title: bucket.title,
        spanLabel,
        eraLabel: bucket.eraLabel,
        epigraph,
        locationCue: `${bucket.eraLabel} · ${spanLabel}`,
        sceneKey,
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
    'OPENING CRAWL',
    sectionLine,
    openingCrawl,
    '',
    'PROLOGUE',
    sectionLine,
    prologue,
    '',
  ];

  for (const ch of chapters) {
    lines.push(`CHAPTER ${ch.romanNumeral} — ${ch.title.toUpperCase()} (${ch.spanLabel})`);
    lines.push(sectionLine);
    if (ch.epigraph) {
      lines.push(ch.epigraph);
      lines.push('');
    }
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

  // Rich Markdown edition for book readers / Notion / Obsidian / e-book compilers
  const mdLines: string[] = [
    `# ${report.characterName} — Galactic Chronicle`,
    '',
    `*${subtitle}*  `,
    `*Story Engine Director: ${directorLabel}*`,
    '',
    `> ${sagaEpigraph}`,
    '',
    '---',
    '',
    '## Opening Crawl',
    '',
    ...openingCrawl.split('\n').map((l) => (l ? `> *${l}*` : '>')),
    '',
    '---',
    '',
    '## Prologue',
    '',
    prologue,
    '',
  ];

  for (const ch of chapters) {
    mdLines.push('---', '', `## Chapter ${ch.romanNumeral}: ${ch.title}`, `*${ch.spanLabel} · ${ch.eraLabel}*`, '');
    if (ch.epigraph) {
      mdLines.push(`> ${ch.epigraph}`, '');
    }
    mdLines.push(ch.paragraphs.join('\n\n'), '');
  }

  mdLines.push('---', '', '## Epilogue: Bloodline, Relics & Galactic Echo', '', epilogue, '');

  if (dramatisPersonae.length > 0) {
    mdLines.push('---', '', '## Dramatis Personae', '');
    for (const line of dramatisPersonae) {
      mdLines.push(`- ${line}`);
    }
    mdLines.push('');
  }

  if (appendixSections.length > 0) {
    mdLines.push('---', '', '## Story Engine & Archive Appendix', '');
    for (const section of appendixSections) {
      mdLines.push(`### ${section.title}`, '');
      for (const line of section.lines) {
        mdLines.push(`- ${line}`);
      }
      mdLines.push('');
    }
  }

  mdLines.push('---', '', `*End of Saga — ${report.characterName} · ${formatGalacticYear(state.currentYear)}*`);

  const markdownText = mdLines.join('\n');
  const wordCount = countWords(fullText);
  const readingMinutes = Math.max(1, Math.round(wordCount / 200));

  return {
    title,
    subtitle,
    directorLabel,
    epigraph: sagaEpigraph,
    openingCrawl,
    prologue,
    chapters,
    epilogue,
    dramatisPersonae,
    appendixSections,
    wordCount,
    readingMinutes,
    chapterCount: chapters.length,
    text: fullText,
    markdownText,
  };
}
