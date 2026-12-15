import type {
  CharacterGender,
  CharacterState,
  ChronicleEntry,
  EraData,
  GameCatalog,
  LivingMemoryRecord,
  RivalRecord,
  StoryEngineState,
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
  loadHallOfLegends,
} from './storyEngine';
import type { AnimatedSceneKey } from './animatedEventScenes';
import {
  formatWorldLandmarkProse,
  getHomeworldRootTrait,
  getWorldFootprintsSummary,
  resolvePlanetFromCatalog,
  resolveWorldProfile,
} from './worldStoryEngine';
import {
  ensureDeepLifeState,
  getDeepLifeCatalog,
  getEpithetById,
  getSpeciesHeritageProfile,
} from './deepLifeEngine';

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
 * Strips parenthetical RPG telemetry (e.g., "(Tier 12)", "(88/100)", "(Mark 3)", "(Rank 3)")
 * from literary chapter prose while leaving exact numbers intact in Dramatis Personae & Appendix.
 */
function stripNovelTelemetry(text: string): string {
  return text
    .replace(/\s*\((?:Tier\s+[IVX0-9]+|Rank\s+\d+|\d+\/100|Weight\s+\d+\/10)\)/gi, '')
    .replace(/\s*\(Mark\s+(\d+)\)/gi, (_m, mk: string) => (Number(mk) > 1 ? `, Refit ${toRoman(Number(mk))}` : ''))
    .replace(/\s{2,}/g, ' ')
    .trim();
}

/**
 * Detects terse chronicle log fragments that begin with an implicit past-tense verb
 * (e.g., "Survived orbital bombardment", "Graduated near the top", "Hoisted Alliance banners")
 * and restores a smooth literary subject ("she survived...", "Sora graduated...").
 */
const BARE_PAST_VERB_RE =
  /^(Survived|Graduated|Hoisted|Rebuilt|Held|Escorted|Claimed|Defeated|Won|Lost|Forged|Joined|Entered|Fled|Saved|Secured|Led|Commanded|Completed|Discovered|Uncovered|Shattered|Rallied|Negotiated|Brokered|Captured|Sabotaged|Outmaneuvered|Trained|Mastered|Broke|Swore|Defected|Stepped|Fought|Built|Earned|Paid|Signed|Accepted|Refused|Chose|Tracked|Hunted|Rescued|Escaped|Traveled|Journeyed|Arrived|Departed|Left|Returned|Invested|Purchased|Acquired|Adopted|Married|Passed|Failed|Weathered|Endured|Confronted|Exposed|Foiled|Defused|Took|Gave|Found|Made|Sent|Kept|Ran|Flew|Struck|Drew|Wore|Bore|Stood|Met|Crossed|Navigated|Charted|Repaired|Upgraded|Promoted|Retired|Resigned|Unlocked|Reshaped|Repelled|Began|Started|Witnessed|Opened|Learned|Grew|Faced|Tasted|Heard|Watched|Walked)\b/;

function weaveLogBodyIntoClause(body: string, subjectNameOrPronoun: string): string {
  const trimmed = body.trim();
  if (!trimmed) return '';
  if (BARE_PAST_VERB_RE.test(trimmed)) {
    return `${subjectNameOrPronoun} ${lowerFirst(trimmed)}`;
  }
  return trimmed;
}

const ARCHIVAL_FRAMING_NOTE =
  'Compiled for the Galactic Holocron Archives, preserving every campaign, alliance, scar, and turning point across the stars.';
const ARCHIVAL_CLOSING_NOTE =
  'Sealed in the Holocron Archives as an enduring testament of deeds, bonds, and legacy across the galaxy.';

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

function resolveCharacterMaxim(state: CharacterState): string {
  if (state.forceSensitive && state.forceAlignment <= -25) {
    return 'A throne only stays standing when its builder refuses to blink first.';
  }
  if (state.forceSensitive && state.forceAlignment >= 25) {
    return 'A promise kept in the dark outlasts every monument raised in daylight.';
  }
  if ((state.underworldNetwork?.routesControlledCount ?? 0) > 0) {
    return 'Empires write the laws; spacers decide which cargo actually arrives.';
  }
  return 'Every jump into the black begins with one hand willing to pull the hyperdrive lever.';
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
    return 'steel-ribbed canyons, copper-bright sky-lanes, and a kilometer-deep haze where sunlight never quite reached the lower levels';
  }
  if (w.includes('corellia') || w.includes('kuat') || w.includes('fondor')) {
    return 'the sharp ozone tang of orbital drydocks, arc-welder flashes across dry-dock scaffolding, and sublight hulls shuddering on test-beds at dusk';
  }
  if (w.includes('tatooine') || w.includes('jakku') || w.includes('geonosis') || w.includes('jedha')) {
    return 'alkali wind whistling across blistered limestone canyons, twin-sun glare, and moisture vaporators ticking through the dry twilight';
  }
  if (w.includes('naboo') || w.includes('alderaan') || w.includes('chandrila') || w.includes('lothal')) {
    return 'copper-roofed terraces veiled in morning lake mist, wind-combed meadowland, and quiet skies scored by diplomatic courier contrails';
  }
  if (w.includes('kamino') || w.includes('mon cala') || w.includes('hoth') || w.includes('ilum')) {
    return 'salt-stung gale spray, black-glass swells hammering stilt pilings, and horizons bruised blue by endless storm fronts';
  }
  if (w.includes('korriban') || w.includes('mustafar') || w.includes('dathomir') || w.includes('exegol')) {
    return 'basalt ridges stained with furnace ash, static-heavy storm clouds, and tombs that hummed against the soles of a boot';
  }
  if (w.includes('mandalore') || w.includes('concord')) {
    return 'soot-darkened domes, the ring of hammers against white-hot beskar, and banners stiffened by high-altitude grit';
  }
  if (w.includes('nar shaddaa') || w.includes('nal hutta') || w.includes('cantonica')) {
    return 'rain-slicked landing aprons swimming in neon reflection, spice-stale vents, and whispered bargains cut behind bolted shutters';
  }
  return 'weathered ferrocrete pads, sodium beacon towers blinking through evening fog, and freighters climbing out toward the hyperlanes';
}

function describeEraSensoryTension(era: EraData | undefined): string {
  if (!era) return 'every hyperspace buoy carried rumors of mobilization';
  const id = era.id.toLowerCase();
  if (id.includes('clone_wars') || id.includes('fall_of_the_jedi')) {
    return 'white-armored legions marched through marble concourses while encrypted Separatist recon probes tested the outer buoys';
  }
  if (id.includes('reign_of') || id.includes('dark_times')) {
    return 'Imperial patrol wedges hung like grey knives above civilian traffic and comm-relays scrubbed every dissent';
  }
  if (id.includes('rebellion') || id.includes('galactic_civil_war')) {
    return 'borrowed transponders, burnt fuel lines, and midnight sector jumps separated survival from an Imperial prison barge';
  }
  if (id.includes('new_republic') || id.includes('new_jedi')) {
    return 'scarred worlds tried to stitch shattered trade lanes back together beneath the shadow of lingering warlords';
  }
  if (id.includes('old_republic') || id.includes('mandalorian') || id.includes('sith')) {
    return 'ancient star-empires measured diplomacy in orbital bombardments and broken armistices';
  }
  if (id.includes('high_republic')) {
    return 'pioneer beacon-ships pushed into unmapped dark space while frontier raiders waited along the fringes';
  }
  return 'border garrisons doubled their watches and old treaties began to fray at the seams';
}

function describeRankAsLiteraryStation(tier: number, title: string): string {
  if (tier >= 20) return `${title}, sovereign architect of an entire galactic age`;
  if (tier >= 18) return `${title}, whose dynastic seal bent fleets and cabinets alike`;
  if (tier >= 16) return `${title}, commanding whole tributary sectors from the high war rooms`;
  if (tier >= 12) return `${title}, seated at the inner table where strategy became law`;
  if (tier >= 8) return `${title}, entrusted with lives, starships, and bitter compromises`;
  if (tier >= 5) return `${title}, seasoned in the quiet friction between orders and survival`;
  return `${title}`;
}

function describeForceResonance(state: CharacterState): string {
  const alignLabel = getForceAlignmentLabel(state.forceAlignment);
  if (state.forceLevel >= 80) {
    return `commanded an incandescent mastery of the ${alignLabel}`;
  }
  if (state.forceLevel >= 50) {
    return `walked in disciplined communion with the ${alignLabel}`;
  }
  return `carried an awakening, untamed current of the ${alignLabel}`;
}

function generateBestsellerNovelTitle(
  state: CharacterState,
  report: HoloBiographyReport
): { novelTitle: string; novelSubtitle: string } {
  const home = (state.homeworld || 'Coruscant').trim();
  const dynasty = report.dynastyName || state.name.split(/\s+/).slice(-1)[0] || 'Voss';
  const seed = `${state.id}:${state.eraId}:${home}:${report.canonDivergenceCount}`;

  let novelTitle: string;
  if (report.canonDivergenceCount > 0) {
    novelTitle = pickDeterministic(seed, [
      `THE SHATTERED CHART OF ${home.toUpperCase()}`,
      `ASHES OF THE CANON`,
      `STARFIRE BEYOND ${home.toUpperCase()}`,
    ]);
  } else if ((state.highestRankTier ?? 1) >= 16) {
    novelTitle = pickDeterministic(seed, [
      `SOVEREIGN OF THE HYPERLANES`,
      `CROWN OF HOUSE ${dynasty.toUpperCase()}`,
      `THE IRON CONSTELLATION`,
    ]);
  } else if (state.forceSensitive && state.forceAlignment <= -25) {
    novelTitle = pickDeterministic(seed, [
      `WHERE THE KYBER BLEEDS`,
      `SHADOW OF ${home.toUpperCase()}`,
      `THE CRIMSON MERIDIAN`,
    ]);
  } else if (state.forceSensitive && state.forceAlignment >= 25) {
    novelTitle = pickDeterministic(seed, [
      `BEACON IN THE OUTER DARK`,
      `THE KYBER PROMISE`,
      `DAWN OVER ${home.toUpperCase()}`,
    ]);
  } else if ((state.underworldNetwork?.routesControlledCount ?? 0) > 0) {
    novelTitle = pickDeterministic(seed, [
      `CONTRABAND & STARLIGHT`,
      `GHOSTS OF THE RIMWARD RUN`,
      `THE SMUGGLER'S MERIDIAN`,
    ]);
  } else {
    novelTitle = pickDeterministic(seed, [
      `THE STARS REMEMBER ${dynasty.toUpperCase()}`,
      `FIRE ON THE HYPERLANES`,
      `TWILIGHT OVER ${home.toUpperCase()}`,
    ]);
  }

  const novelSubtitle = `A Star Wars Saga of ${report.characterName} · Book ${toRoman(
    Math.max(1, report.generation)
  )} of House ${dynasty}`;

  return { novelTitle, novelSubtitle };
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
  primaryMaxim: string
): string {
  const seed = `${state.id}:${bucket.id}:${bucket.title}`;
  if (bucket.id === 'youth') {
    return pickDeterministic(seed, [
      '"Every star-chart begins at the threshold of a childhood doorway—never the edge of space." — Corellian Navigators Almanac',
      '"Before a name is cut into durasteel, it is whispered first beneath a familiar sky." — Jedi Archival Marginalia',
      '"Children notice the engines warming long before their elders admit the peace is over." — Rimward Letters',
    ]);
  }
  if (bucket.id.startsWith('early_')) {
    return pickDeterministic(seed, [
      '"Gravity lets go in a single heartbeat; everything a cadet swore to be stays on the tarmac to watch the ship burn upward." — Anaxes Flight Cadets Ledger',
      `"${primaryMaxim}" — Scribbled inside ${state.name}'s flight-case`,
      '"First commissions teach two lessons: how thin bulkheads are, and how far a bad order carries." — Fleet Primer',
    ]);
  }
  if (bucket.id === 'twilight') {
    return pickDeterministic(seed, [
      '"No star outlives its fuel, yet its light crosses black parsecs long after the furnace goes cold." — Temple Epitaphs',
      '"In the end, empires do not remember who stood tallest—only who refused to yield when the hull gave way." — Sector Chronicle',
      `"When the ledger closes at last, let the ${factionName} answer for what it asked of its best." — Old Warrant Officer's Notebook`,
    ]);
  }
  if (state.forceSensitive && state.forceAlignment <= -25) {
    return pickDeterministic(seed, [
      '"Mercy is only a pause between knives. Will is the only armor that does not crack." — Korriban Shard',
      '"The storm does not negotiate with the ship; become the storm." — Dark Holocron Fragment',
    ]);
  }
  if (state.forceSensitive && state.forceAlignment >= 25) {
    return pickDeterministic(seed, [
      '"Even along the darkest vector, one steady lantern keeps the squadron together." — High Republic Wayseeker Maxims',
      '"Hold fast to mercy when blades are drawn; victory without it is merely louder defeat." — Temple Reflections',
    ]);
  }
  return pickDeterministic(seed, [
    '"Wars redraw star-charts overnight, yet it is quiet nerve in a dark cockpit that decides who lives to read them." — Rimward War Dispatches',
    `"${primaryMaxim}" — Margin note from ${state.name}'s encrypted datapad`,
    '"History rarely knocks at the airlock; it cycles the hatch and steps inside uninvited." — Coruscant Diplomatic Annals',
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
  const eraTension = describeEraSensoryTension(era);

  const homeRoot = getHomeworldRootTrait(state, catalog);
  const currentPlanet = resolvePlanetFromCatalog(state.currentPlanetId, catalog);
  const currentProfile = resolveWorldProfile(currentPlanet, factionName);
  const currentLandmark = currentProfile.landmarks[0] ?? `${currentPlanet?.name ?? homeworld} Plaza`;

  if (bucket.id === 'youth') {
    return pickDeterministic(seed, [
      `Long before callsigns, warrants, or orbital fire entered the reckoning, ${state.name}'s horizon was drawn in ${sensory}. In ${minYearLabel}, while ${eraTension}, ${p.subject} spent long evenings near ${currentLandmark} listening to freighters climb out past the clouds—carrying the quiet mark of ${homeRoot.trait.name} before the wider galaxy came calling.`,
      `Childhood during ${bucket.eraLabel} smelled of ${sensory}. By ${minYearLabel}, even as ${eraTension}, ${state.name} watched the evening sky above ${currentLandmark} with restless, sharp-eyed patience, storing away every half-heard dispatch before ${homeworld} gave way to the stars.`,
    ]);
  }

  if (bucket.id.startsWith('early_')) {
    return pickDeterministic(seed, [
      `At age ${firstAge} in ${minYearLabel}, the shelter of ${homeworld} fell away behind ${p.object} in a wash of blue ion exhaust. While ${eraTension}, ${state.name} stepped onto steel docking aprons and duty rosters where hesitation cost blood—determined to prove ${p.possessive} worth beneath the colors of the ${factionName}.`,
      `Adulthood arrived not with ceremony, but with the hum of deck plates and cold caf in a briefing alcove. Entering ${bucket.eraLabel} in ${minYearLabel}, ${state.name} traded familiar horizons for encrypted orders, scarred boots, and the unforgiving tempo of the ${factionName}.`,
    ]);
  }

  if (bucket.id === 'twilight') {
    return pickDeterministic(seed, [
      `By ${minYearLabel}, decades of campaigning had etched themselves into ${state.name}'s posture and into the hush that followed ${p.object} down any corridor. Across ${bucket.eraLabel}, while ${eraTension}, younger officers watched ${p.possessive} hands for a tremor they never saw—and old rivals began calculating what it would cost to cross ${p.object} one last time.`,
      `Every long war narrows toward a final reckoning. Stepping into the late years of ${bucket.eraLabel} around ${minYearLabel}, ${state.name} carried a lifetime of vows, scars, and vanished comrades into the closing storm—knowing the bills of half a century were coming due.`,
    ]);
  }

  const eraCue = era?.name ?? bucket.eraLabel;
  return pickDeterministic(seed, [
    `Across the star lanes of ${eraCue}, rumor gave way to open mobilization. By ${minYearLabel}, while ${eraTension}, the calm between crises had burned down to bare wire, pulling ${state.name} squarely into the furnace that forged ${p.possessive} generation.`,
    `No corner of Known Space escaped the gravitational pull of ${eraCue}. In ${minYearLabel}, as borders fractured and emergency beacons lit up the dark, ${state.name} stood squarely at the hinge where private choices turned into public history.`,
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
  p: PronounSet
): string {
  const era = catalog.eras.find((e) => e.id === state.eraId);
  const currentFaction = catalog.factions.find((f) => f.id === state.factionId);
  const currentPlanet = catalog.planets.find((pl) => pl.id === state.currentPlanetId);
  const homeworld = state.homeworld || 'Coruscant';
  const birthYear = state.currentYear - state.age;
  const birthYearStr = formatGalacticYear(birthYear);
  const sensoryBackdrop = describeWorldSensoryBackdrop(homeworld);
  const eraTension = describeEraSensoryTension(era);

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
    const polishedFamily = stripNovelTelemetry(sanitizeThirdPerson(state.familyPrologue, p, state.name))
      .replace(/\bsteps onto the stage\b/gi, 'stepped into the wider galaxy')
      .replace(/\bgrows up\b/gi, 'grew up');
    familySentence = ` ${ensureSentenceEnding(polishedFamily)}`;
  } else if (parents.length > 0) {
    const parentDesc = parents
      .map((par) => `${par.name}${par.occupation ? `, ${par.occupation.toLowerCase()}` : ''}`)
      .join(' and ');
    familySentence = ` Beneath the roof of ${parentDesc}, ${report.characterName} learned before ten seasons had passed how thin the veneer of peace truly was along the skylines.`;
  }

  const originClause = state.originName ? `Whispered of early as a ${state.originName}, ` : '';

  let dynastySentence = '';
  if (report.generation > 1 && report.ancestors.length > 0) {
    const founder = report.ancestors[0]!;
    const latest = report.ancestors[report.ancestors.length - 1]!;
    dynastySentence = ` As Generation ${report.generation} of House ${report.dynastyName}, ${report.characterName} inherited a name already tempered by ${founder.name}${
      latest.name !== founder.name ? ` and ${latest.name}` : ''
    }, whose triumphs and compromises still slept inside sealed family vaults.`;
  } else if (state.parentSummary) {
    dynastySentence = ` Carrying the shadow of ${state.parentSummary.name}—remembered as ${state.parentSummary.highestTitle}—${report.characterName} stepped onto a board where every faction already remembered the family surname.`;
  }

  const forceSparkSentence = state.forceSensitive
    ? ` Even before language came cleanly, a quiet pressure lived behind ${p.possessive} ribs—a current in the Force that would deepen across the years until ${p.subject} ${describeForceResonance(
        state
      )}.`
    : '';

  const homeRoot = getHomeworldRootTrait(state, catalog);
  const homePlanetDef = resolvePlanetFromCatalog(homeRoot.homeworldPlanetId, catalog);
  const homeProfile = resolveWorldProfile(homePlanetDef, currentFaction?.name ?? 'Local Authority');
  const homeLandmark = homeProfile.landmarks[0] ?? `${homeworld} Plaza`;
  const worldClause =
    currentPlanet && currentPlanet.name !== homeworld
      ? `first drew breath near ${homeLandmark} on ${homeworld} amid ${homeProfile.sensoryFlavor}—shaped early by ${homeRoot.trait.name}—before carrying ${p.possessive} name outward to worlds like ${currentPlanet.name}`
      : `first drew breath near ${homeLandmark} beneath the sky of ${homeworld}, amid ${homeProfile.sensoryFlavor}, shaped early by ${homeRoot.trait.name}`;

  const introParagraph =
    `It began in ${birthYearStr}, in the crucible of ${report.eraName}, when ${eraTension}. Into that uneasy world came ${report.characterName} of House ${report.dynastyName}, a ${report.speciesName} ${p.kinTerm} of the rim and core alike, who ${worldClause}.${familySentence}`;

  const hasEstablishedStation =
    Boolean(state.currentJobId) || (state.careerHistory ?? []).length > 0 || state.age >= 16;
  const stationDesc = describeRankAsLiteraryStation(
    Math.max(state.highestRankTier ?? 1, ...(state.careerHistory ?? []).map((h) => h.rankTier ?? 1)),
    report.currentCareerTitle
  );
  const deepLife = ensureDeepLifeState(state);
  const equippedEpithet = state.age >= 18 ? getEpithetById(deepLife.equippedEpithetId) : null;
  const heritage = getSpeciesHeritageProfile(state.speciesId);
  const langCatalog = getDeepLifeCatalog().languages;
  const nonBasicLangs = deepLife.knownLanguages
    .filter((id) => id !== 'basic')
    .map((id) => langCatalog.find((l) => l.id === id)?.name)
    .filter((n): n is string => Boolean(n));
  const epithetClause = equippedEpithet
    ? ` Along the trade lanes and garrison briefings, ${p.subject} came to be spoken of as "${equippedEpithet.title}."`
    : '';
  const languageClause =
    nonBasicLangs.length > 0
      ? ` Comfortable switching from Basic into ${nonBasicLangs.slice(0, 3).join(', ')}, ${p.subject} carried the unmistakable stamp of ${heritage.title}.`
      : '';

  const destinyParagraph = hasEstablishedStation
    ? `${originClause}${originClause ? p.subject : capFirst(p.subject)} grew into a name woven through the fortunes of the ${
        currentFaction?.name ?? state.factionId
      }, rising at last to walk as ${stationDesc}.${epithetClause}${languageClause}${dynastySentence}${forceSparkSentence}`
    : `${originClause}${originClause ? p.subject : capFirst(p.subject)} stood only at the edge of the ${
        currentFaction?.name ?? state.factionId
      }, with every vow still unwritten and the whole sky waiting ahead.${epithetClause}${languageClause}${dynastySentence}${forceSparkSentence}`;

  return [introParagraph.trim(), destinyParagraph.trim(), ARCHIVAL_FRAMING_NOTE]
    .filter(Boolean)
    .join('\n\n');
}

interface SupplementTracker {
  usedCareerKeys: Set<string>;
  usedScarIds: Set<string>;
  usedMemoryIds: Set<string>;
  usedRivalIds: Set<string>;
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
  let addedDramaticBreak = false;
  const ensureSceneBreak = () => {
    if (!addedDramaticBreak && bucket.entries.length > 0) {
      extraParagraphs.push('* * *');
      addedDramaticBreak = true;
    }
  };

  // 1. Career progression in this timeframe — literary station & command weight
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
      const station = describeRankAsLiteraryStation(j.rankTier, j.title);
      extraParagraphs.push(
        `Duty anchored those seasons: ${span}, ${state.name} served the ${fac} as ${station}, learning how much silence and steady nerve it took to make subordinates follow without flinching.`
      );
    } else {
      const jobSegments = matchingJobs.map((j) => {
        const fac = catalog.factions.find((f) => f.id === j.factionId)?.shortName ?? j.factionId;
        const span =
          j.endYear !== null
            ? `${formatGalacticYear(j.startYear)} to ${formatGalacticYear(j.endYear)}`
            : `beginning in ${formatGalacticYear(j.startYear)}`;
        return `${j.title} for the ${fac} (${span})`;
      });
      extraParagraphs.push(
        `Merit was written in ink and scar tissue alike. Advancement carried ${state.name} from billet to billet, serving as ${formatNameList(
          jobSegments
        )}—each new rank tightening the circle of trust and the margin for error.`
      );
    }
  }

  // 2. Scars & reputation marks — felt cost rather than catalog dump
  const matchingScars = (storyEngine.scars ?? []).filter((scar) => {
    if (tracker.usedScarIds.has(scar.id)) return false;
    return scar.acquiredYear <= maxY + 1 || isLastChapter;
  });

  if (matchingScars.length > 0) {
    ensureSceneBreak();
    for (const s of matchingScars) tracker.usedScarIds.add(s.id);
    const scarSentences = matchingScars.map((s) => {
      const origin = s.originNote
        ? `—caught the day ${lowerFirst(
            weaveLogBodyIntoClause(stripNovelTelemetry(sanitizeThirdPerson(s.originNote, p, state.name)), p.subject)
          )}`
        : '';
      return `the ${s.name} won on ${s.planetName} in ${formatGalacticYear(s.acquiredYear)}${origin}`;
    });
    extraParagraphs.push(
      `The war wrote its receipts where no uniform could hide them. From that campaign forward, ${state.name} carried ${formatNameList(
        scarSentences
      )}—proof that survival never came without an invoice.`
    );
  }

  // 3. Living memories from this timeframe — intimate sensory vignettes
  const matchingMemories = (storyEngine.memories ?? [])
    .filter((m: LivingMemoryRecord) => {
      if (tracker.usedMemoryIds.has(m.id)) return false;
      if (m.kind === 'origin' && bucket.id !== 'youth' && !isLastChapter) return false;
      return m.year <= maxY + 1 || isLastChapter;
    })
    .sort((a, b) => (b.emotionalWeight ?? 5) - (a.emotionalWeight ?? 5));

  if (matchingMemories.length > 0) {
    ensureSceneBreak();
    const picked = matchingMemories.slice(0, 4);
    for (const m of matchingMemories) tracker.usedMemoryIds.add(m.id);
    const vignetteClauses = picked.map((m, idx) => {
      const npcClause = m.npcName ? ` beside ${m.npcName}` : '';
      const cleanSummary = stripNovelTelemetry(
        sanitizeThirdPerson(m.summary, p, state.name).replace(/\.+$/, '')
      );
      const woven = weaveLogBodyIntoClause(cleanSummary, p.subject);
      const cleanTitle = stripMarkdownAndNoise(m.title);
      if (m.kind === 'origin' || /^born on /i.test(cleanTitle)) {
        return `In those earliest seasons on ${m.planetName}${npcClause}, the shape of the years ahead was already quietly taking hold as ${lowerFirst(
          woven
        )}.`;
      }
      if (idx === 0) {
        return `In quiet hours after engines powered down, one scene returned sharpest of all: ${cleanTitle} on ${m.planetName}${npcClause}, when ${lowerFirst(
          woven
        )}.`;
      }
      return `Equally indelible was ${cleanTitle} on ${m.planetName}${npcClause}, where ${lowerFirst(woven)}.`;
    });
    extraParagraphs.push(vignetteClauses.join(' '));
  }

  // 4. Love, blood, and companions in the black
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
    const crewNames = (state.shipCrew ?? []).map((c) => `${c.name}, ${c.role.toLowerCase()}`);
    const squadNames = (state.sagaExpansion?.veteranSquad ?? []).map(
      (t) => `${t.callsign}, ${t.rankLabel.toLowerCase()}`
    );
    const livingCompanionNames = (state.livingCompanions?.roster ?? []).map(
      (c) =>
        `${c.companionId
          .split('_')
          .map((part) => capFirst(part))
          .join(' ')}${c.bloodOathActive ? ', bound by blood oath' : ''}`
    );

    const heartSentences: string[] = [];
    if (spouse) {
      const spouseJob = state.spouseCareer?.occupation
        ? `, who held the line as ${state.spouseCareer.occupation}`
        : '';
      heartSentences.push(
        `Even while entire sectors burned, ${state.name} found home inside the quiet vow shared with ${spouse.name}, a ${spouse.species}${spouseJob}.`
      );
    }
    if (children.length > 0) {
      heartSentences.push(
        `Through ${formatNameList(
          children.map((c) => c.name)
        )}, tomorrow gained actual names and faces—raising the stakes of every jump into contested space.`
      );
    }
    if (
      allies.length > 0 ||
      crewNames.length > 0 ||
      squadNames.length > 0 ||
      livingCompanionNames.length > 0
    ) {
      const roster = [
        ...allies.slice(0, 3).map((a) => `${a.name}`),
        ...livingCompanionNames.slice(0, 2),
        ...crewNames.slice(0, 2),
        ...squadNames.slice(0, 2),
      ];
      heartSentences.push(
        `When docking clamps parted in the dark, ${p.subject} never flew entirely alone; ${formatNameList(
          roster
        )} stood watch along the corridor and wing.`
      );
    }

    if (heartSentences.length > 0) {
      ensureSceneBreak();
      tracker.mentionedCompanionBlock = true;
      extraParagraphs.push(heartSentences.join(' '));
    }
  }

  // 4b. Rivals & antagonists
  const activeRivals = (state.rivals ?? []).filter((riv: RivalRecord) => {
    if (tracker.usedRivalIds.has(riv.id)) return false;
    return riv.spawnYear <= maxY + 2 || isLastChapter;
  });
  if (activeRivals.length > 0) {
    ensureSceneBreak();
    for (const r of activeRivals) tracker.usedRivalIds.add(r.id);
    const leadRival = activeRivals[0]!;
    const rivalDescriptions = activeRivals.slice(0, 3).map((r) => {
      const cause = r.reason ? ` over the ${r.reason.toLowerCase()}` : '';
      if (r.status === 'defeated') {
        return `${r.name}${cause}, whom ${p.subject} outlasted and broke`;
      }
      if (r.status === 'allied') {
        return `${r.name}${cause}, forged at last into a wary ally`;
      }
      return `${r.name}${cause}, still circling just beyond sensor range`;
    });
    const coda =
      leadRival.status === 'defeated'
        ? ` Even surviving enemy briefs conceded that crossing ${state.name} carried a fatal price.`
        : ` On encrypted HoloNet frequencies, ${leadRival.name}'s callsign remained a cold reminder not to blink first.`;
    extraParagraphs.push(
      `Every ascent bred shadows sharp enough to bleed: ${state.name} traded moves with ${formatNameList(
        rivalDescriptions
      )}.${coda}`
    );
  }

  // 5. Force mastery, lightsaber duels & battlefield commendations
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
          ? `, mastering disciplines such as ${formatNameList(learnedPowers)}`
          : '';
      const duelClause =
        report.duelsFought > 0
          ? ` When blades ignited at arm's length, ${p.subject} walked away victorious from ${report.duelsWon} of ${report.duelsFought} lightsaber encounters.`
          : '.';
      forceParts.push(
        `Beneath the noise of thrusters and war rooms, ${state.name} ${describeForceResonance(
          state
        )}${powerClause}${duelClause}`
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
          ? `carried ${report.militaryWins} of ${report.militaryBattles} hard-fought engagements`
          : '';
      const honorsList = [...ribbonNames.slice(0, 4), ...medalNames.slice(0, 4)];
      const honorStr =
        honorsList.length > 0
          ? `wore hard-won citations including ${formatNameList(honorsList)}`
          : '';
      const joined = [combatStr, honorStr].filter(Boolean).join(' and ');
      if (joined) {
        forceParts.push(
          `From smoke-blackened landing zones to quiet parade decks, ${state.name} ${joined}.`
        );
      }
    }

    if (forceParts.length > 0) {
      ensureSceneBreak();
      tracker.mentionedForceBlock = true;
      extraParagraphs.push(forceParts.join(' '));
    }
  }

  // 5a. Naval Fleet Command, Armada Escorts & Bridge Staff
  if ((bucket.id.startsWith('war_') || isLastChapter) && !tracker.mentionedFleetBlock && state.fleetCommand) {
    ensureSceneBreak();
    tracker.mentionedFleetBlock = true;
    const fc = state.fleetCommand;
    const escorts = fc.escortShips ?? [];
    const officers = fc.officers ?? [];
    const stats = fc.battleStats;
    const capturedEscorts = escorts.filter((s) => s.acquiredVia === 'captured');

    const fleetSentences: string[] = [];
    const refitNote = fc.upgradeLevel > 1 ? `, Refit ${toRoman(fc.upgradeLevel)}` : '';
    const escortTail =
      escorts.length > 0
        ? `, screened through black space by ${escorts.length} escort${
            escorts.length === 1 ? '' : 's'
          }—foremost the ${formatNameList(
            escorts.slice(0, 3).map((e) => `${e.hullName} ${e.name}`)
          )}${
            capturedEscorts.length > 0
              ? `, including ${capturedEscorts.length === 1 ? 'a vessel' : `${capturedEscorts.length} hulls`} wrested from enemy fire as a Captured Prize`
              : ''
          }`
        : '';
    fleetSentences.push(
      `High above contested gravity wells, ${state.name} kept watch from the forward viewport of the ${fc.hullName} "${fc.callsign}"${refitNote}${escortTail}.`
    );

    if (officers.length > 0) {
      fleetSentences.push(
        `Along the tactical pit stood trusted bridge officers—${formatNameList(
          officers.slice(0, 3).map((o) => `${o.name}, ${o.roleLabel.toLowerCase()}`)
        )}—whose calm voices cut cleanly through battle-deck static.`
      );
    }

    const fleetRecordBits: string[] = [];
    if (fc.missionsCompleted > 0) fleetRecordBits.push(`${fc.missionsCompleted} combat sorties`);
    if (stats?.majorBattlesWon) fleetRecordBits.push(`${stats.majorBattlesWon} major fleet engagements`);
    if (stats?.shipsCaptured) fleetRecordBits.push(`${stats.shipsCaptured} enemy warships taken`);
    if (fc.patrol?.sectorName && fc.patrol.directiveId !== 'standby_reserve') {
      fleetRecordBits.push(`relentless pickets across the ${fc.patrol.sectorName}`);
    }
    if (fleetRecordBits.length > 0) {
      fleetSentences.push(
        `The flagship's navigation logs bore quiet witness to ${formatNameList(fleetRecordBits)}.`
      );
    }

    extraParagraphs.push(fleetSentences.join(' '));
  }

  // 5b. Leadership Council, Doctrines & Apex Supremacy
  if ((bucket.id.startsWith('war_') || isLastChapter) && !tracker.mentionedSupremacyBlock) {
    const apexProse = composeApexAscensionSummary(state, catalog);
    if (apexProse) {
      ensureSceneBreak();
      tracker.mentionedSupremacyBlock = true;
      extraParagraphs.push(stripNovelTelemetry(sanitizeThirdPerson(apexProse, p, state.name)));
    }
  }

  // 6. Ripples, Defections, Canon Divergence & Final Horizon
  if (isLastChapter && !tracker.mentionedCanonBlock) {
    tracker.mentionedCanonBlock = true;

    const pendingRipples = storyEngine.pendingRipples ?? [];
    if (pendingRipples.length > 0) {
      const rippleList = pendingRipples.slice(0, 3).map((rp) => {
        const origin = stripMarkdownAndNoise(rp.originTitle);
        return `"${stripMarkdownAndNoise(rp.title)}"—a storm set loose at ${origin}, still hurtling toward ${formatGalacticYear(
          rp.triggerYear
        )}`;
      });
      extraParagraphs.push(
        `Even then, the past refused to stay buried; along distant lanes, older choices still gathered momentum as ${formatNameList(
          rippleList
        )}.`
      );
    }

    if (report.factionsBetrayed.length > 0) {
      extraParagraphs.push(
        `Oaths meant nothing once conscience turned. Having broken cleanly with ${formatNameList(
          report.factionsBetrayed
        )}, ${p.subject} answered only to ${p.possessive} own compass across shifting regimes.`
      );
    }

    if (report.flippedWorldSummaries.length > 0) {
      const worldList = report.flippedWorldSummaries.map(
        (w) => `${w.planetName} (brought under ${w.newController} banners)`
      );
      extraParagraphs.push(
        `Entire star-charts tore along the seams in ${p.possessive} wake. Worlds once thought settled by fate—${formatNameList(
          worldList
        )}—stood remade, bending galactic history ${report.canonDivergencePct}% off its charted course.`
      );
    }

    if (!state.alive) {
      const deathText = state.causeOfDeath
        ? stripNovelTelemetry(sanitizeThirdPerson(state.causeOfDeath, p, state.name))
        : 'the quiet accumulation of years';
      extraParagraphs.push(
        `In ${formatGalacticYear(state.currentYear)}, at age ${state.age}, ${
          state.name
        }'s final watch ended through ${deathText}. A fortune of ${state.credits.toLocaleString()} credits lingered behind in the vaults, along with a circle forever altered—and a silence no broadcast could quite fill.`
      );
    } else if (state.age < 16 && !state.currentJobId && state.careerHistory.length === 0) {
      extraParagraphs.push(
        `By ${formatGalacticYear(state.currentYear)}, at age ${state.age}, the ink remained barely dry upon ${
          state.name
        }'s chronicle—a young witness looking out toward whatever storm waited beyond the rim.`
      );
    } else {
      extraParagraphs.push(
        `By ${formatGalacticYear(state.currentYear)}, at age ${state.age}, the ink remained wet upon ${
          state.name
        }'s chronicle. Still moving through the galaxy as ${report.currentCareerTitle}, with ${state.credits.toLocaleString()} credits backing the next jump, ${p.subject} looked out toward whatever waited beyond the rim.`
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
  const sensory = describeWorldSensoryBackdrop(planet || state.homeworld || 'Coruscant');
  const era = catalog.eras.find((e) => e.id === state.eraId);
  const eraTension = describeEraSensoryTension(era);
  const primaryMaxim = resolveCharacterMaxim(state);

  const openingLead =
    state.age < 16 && !state.currentJobId && state.careerHistory.length === 0
      ? `Beneath ${sensory}, the world felt small only to those who had never heard a starship jump. At age ${state.age} in ${formatGalacticYear(
          state.currentYear
        )}, while ${eraTension}, ${state.name} watched the sky above ${planet} as rumors of the ${faction} crossed every spaceport lane.`
      : `Beneath ${sensory}, the world felt small only to those who had never heard a starship jump. At age ${state.age} in ${formatGalacticYear(
          state.currentYear
        )}, while ${eraTension}, ${state.name} crossed the docking aprons of ${planet} as ${report.currentCareerTitle} in the orbit of the ${faction}.`;

  const paras: string[] = [
    openingLead,
    `Nothing had yet set ${p.possessive} course in durasteel, yet every signal crackling over the spaceport relays carried the quiet premonition of a life that would not stay ordinary for long.`,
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
  const fullText = paras.filter((line) => line !== '* * *').join(' ');
  return {
    id: 'chapter_1',
    romanNumeral: 'I',
    title: 'The Opening Horizon',
    spanLabel: `${formatGalacticYear(state.currentYear)} · Age ${state.age}`,
    eraLabel: report.eraName,
    epigraph: `"${primaryMaxim}" — Opening Marginalia`,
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
      `${item.customName}${item.vaultedAsHeirloom ? ', sealed inside the family vault' : ''}`
  );
  const livingHeirloomNames = (state.sagaExpansion?.livingHeirlooms ?? []).map(
    (h) => `${h.customName}`
  );
  const relicNames = (state.archaeology?.ownedRelics ?? []).map((r) => r.name);
  const combinedRelics = [...forgedNames, ...livingHeirloomNames, ...relicNames];

  if (combinedRelics.length > 0) {
    paragraphs.push(
      `Long after the last engines cooled and the briefing tables went dark, physical relics kept ${state.name}'s handprint alive in metal and kyber: ${formatNameList(
        combinedRelics
      )}.`
    );
  }

  // Multi-generation Dynasty Bloodline & Ancestors
  if (report.ancestors.length > 0) {
    const ancestorNotes = report.ancestors.map(
      (anc) => `${anc.name} of the ${anc.eraName}, who walked as ${anc.careerTitle}`
    );
    paragraphs.push(
      `Down in the quiet stone of House ${report.dynastyName}'s vault, ${state.name}'s holocron now rests beside ${formatNameList(
        ancestorNotes
      )}—different centuries, one unbroken starfaring bloodline.`
    );
  } else {
    paragraphs.push(
      `Standing as Generation ${report.generation} of House ${report.dynastyName}, ${state.name} laid the first stone of a lineage stretching across ${
        report.visitedPlanets.length
      } world${report.visitedPlanets.length === 1 ? '' : 's'}—from ${formatNameList(
        report.visitedPlanets.slice(0, 6).map((w) => w.name)
      )}.`
    );
  }

  // Dramatis Personae (factual cast list preserved for reader & exports)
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
    paragraphs.push(
      `Years afterward, historians still cited the honors etched beneath ${state.name}'s seal: ${formatNameList(
        ribbons
      )}.`
    );
  }

  const peakTier = Math.max(
    state.highestRankTier ?? 1,
    ...(state.careerHistory ?? []).map((h) => h.rankTier ?? 1)
  );
  const epitaphLine =
    peakTier >= 20
      ? `Archivists across the Core and Unknown Regions closed the record with a single verdict: ${state.name} reached Tier XX Eternal Cosmic Sovereignty, leaving an age forever measured by their name.`
      : peakTier >= 18
        ? `In the quiet marble halls of the high capitals, chroniclers closed the final page with reverence: ${state.name} stood among the rare sovereign regents whose word altered the course of galactic succession.`
        : peakTier >= 16
          ? `Historians recorded ${state.name} among the few sector hegemons whose fleets, treaties, and resolve redrew whole expanses of the star-map.`
          : peakTier >= 12
            ? `Across the Outer Rim and Core alike, ${state.name} was remembered as one of the supreme stewards who steadied—or shattered—the balance of the age.`
            : `Not every legend is carved into marble; some live wherever two pilots share a quiet watch along the hyperlanes and whisper a familiar name.`;
  if (epitaphLine) {
    paragraphs.push(epitaphLine);
  }

  // Fleet Officers in Dramatis Personae
  for (const off of state.fleetCommand?.officers ?? []) {
    dramatis.push(`${off.name} — ${off.roleLabel} (${off.species}, Rank ${off.rank}, ${off.traitName})`);
  }

  // Hall of Legends echoes & archival closing note
  const storyEngine = ensureStoryEngineState(state);
  const hallLegends = loadHallOfLegends();
  if (storyEngine.lastLegendCameoId) {
    const matchedLegend = hallLegends.find((l) => l.id === storyEngine.lastLegendCameoId);
    if (matchedLegend) {
      paragraphs.push(
        `Somewhere in the wider echo of the Hall of Legends, ${state.name}'s footsteps crossed the long shadow left behind by ${matchedLegend.name}—${matchedLegend.finalTitle} of the ${matchedLegend.eraLabel}.`
      );
    }
  }
  paragraphs.push(ARCHIVAL_CLOSING_NOTE);

  return {
    epilogue: paragraphs.join('\n\n'),
    dramatisPersonae: dramatis,
  };
}

function buildChronicleAppendix(
  state: CharacterState,
  catalog: GameCatalog,
  report: HoloBiographyReport,
  p: PronounSet,
  storyEngine: StoryEngineState,
  chronologicalEntries: ChronicleEntry[]
): AuthoredAppendixSection[] {
  const sections: AuthoredAppendixSection[] = [];
  const factionName = catalog.factions.find((f) => f.id === state.factionId)?.name ?? state.factionId;
  const currentPlanet = catalog.planets.find((pl) => pl.id === state.currentPlanetId)?.name ?? state.homeworld;

  // 1. Character Dossier
  const dossierLines: string[] = [
    `Subject: ${report.characterName} (House ${report.dynastyName}, Generation ${report.generation})`,
    `Species & Origin: ${report.speciesName} from ${state.homeworld || 'Coruscant'}${state.originName ? ` · ${state.originName}` : ''}`,
    `Era & Current Standing: ${report.eraName} · ${formatGalacticYear(state.currentYear)} (Age ${state.age}, ${state.alive ? 'Active' : 'Deceased'})`,
    `Allegiance & Title: ${factionName} — ${report.currentCareerTitle} · Stationed on ${currentPlanet}`,
    `Force Profile: ${state.forceSensitive ? `${getForceAlignmentLabel(state.forceAlignment)} (Level ${state.forceLevel}/100)` : 'Non-Force Sensitive'}`,
    `Treasury: ${state.credits.toLocaleString()} credits (Peak: ${(state.peakCredits ?? state.credits).toLocaleString()} credits)`,
  ];
  sections.push({
    id: 'appendix_dossier',
    title: 'Character Dossier',
    lines: dossierLines,
  });

  // 2. Battle Scars & Marks
  const scarLines: string[] = [];
  for (const scar of storyEngine.scars ?? []) {
    const kindLabel = scar.kind === 'physical_scar' ? 'Battle Scar' : 'Reputation Mark';
    const note = scar.originNote ? ` — ${sanitizeThirdPerson(scar.originNote, p, state.name)}` : '';
    scarLines.push(
      `${kindLabel} — ${scar.name} (${formatGalacticYear(scar.acquiredYear)}, Age ${scar.acquiredAge}, ${scar.planetName})${note}`
    );
  }
  if (scarLines.length > 0) {
    sections.push({
      id: 'appendix_scars',
      title: 'Battle Scars & Reputation Marks',
      lines: scarLines,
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

  // 4. Delayed Consequences & Pending Ripples
  const rippleLines: string[] = [];
  for (const ripple of storyEngine.pendingRipples ?? []) {
    rippleLines.push(
      `Pending Ripple [Due ~${formatGalacticYear(ripple.triggerYear)}] ${stripMarkdownAndNoise(ripple.title)} (from ${stripMarkdownAndNoise(ripple.originTitle)}) — ${sanitizeThirdPerson(ripple.narrative, p, state.name)}`
    );
  }
  if (rippleLines.length > 0) {
    sections.push({
      id: 'appendix_ripples',
      title: 'Delayed Consequences & Ripples',
      lines: rippleLines,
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
  const primaryMaxim = resolveCharacterMaxim(state);
  const factionName = catalog.factions.find((f) => f.id === state.factionId)?.name ?? state.factionId;
  const homeworld = state.homeworld || 'Coruscant';
  const chronologicalEntries = normalizeChronologicalEntries(state);
  const buckets = segmentEntriesIntoChapters(state, catalog, chronologicalEntries);
  const { novelTitle, novelSubtitle } = generateBestsellerNovelTitle(state, report);

  const openingCrawl = buildOpeningCrawl(state, catalog, report, p);
  const prologue = buildPrologue(state, catalog, report, p);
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

      // Group every 2-3 chronicle beats into cohesive narrative scenes with smooth temporal flow
      const chunkSize = 3;
      let prevBeat: ChronicleEntry | null = null;
      for (let i = 0; i < bucket.entries.length; i += chunkSize) {
        if (i > 0 && bucket.entries.length >= 6 && i % 6 === 0) {
          paragraphs.push('* * *');
        }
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

      if (isLastChapter) {
        const footprints = getWorldFootprintsSummary(state, catalog);
        const storiedWorlds = footprints.filter(
          (fp) => fp.notableMemories.length > 0 || fp.yearsLived >= 2 || fp.storyStepsDone > 0
        );
        if (storiedWorlds.length > 0) {
          const highlights = storiedWorlds
            .slice(0, 3)
            .map((fp) => {
              const mem = fp.notableMemories[fp.notableMemories.length - 1];
              return mem
                ? `${fp.planetName} (${fp.tierLabel}, where ${p.subject} ${mem.charAt(0).toLowerCase() + mem.slice(1)})`
                : `${fp.planetName} (${fp.tierLabel})`;
            })
            .join('; ');
          paragraphs.push(
            `${formatWorldLandmarkProse(state, catalog, 'novel')} Across the star lanes, the worlds that remembered ${state.name} best were ${highlights}.`
          );
        }
      }

      const minYStr = formatGalacticYear(bucket.minYear);
      const maxYStr = formatGalacticYear(bucket.maxYear);
      const spanLabel = minYStr === maxYStr ? minYStr : `${minYStr} – ${maxYStr}`;
      const epigraph = buildChapterEpigraph(bucket, state, factionName, primaryMaxim);
      const sceneKey = resolveChapterSceneKey(bucket, state);
      const bodyText = paragraphs.filter((line) => line !== '* * *').join('\n\n');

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
  const appendixSections = buildChronicleAppendix(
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
  const chronicleStyleLabel = 'Galactic Holocron Edition · Novelization';

  const rulerLine = '==================================';
  const sectionLine = '----------------------------------';
  const title = `GALACTIC CHRONICLE — THE LIFE STORY OF ${report.characterName.toUpperCase()}`;
  const subtitle = `House ${report.dynastyName} · Generation ${report.generation} · ${report.speciesName} · ${report.eraName}`;

  const lines: string[] = [
    rulerLine,
    title,
    novelTitle,
    novelSubtitle,
    subtitle,
    chronicleStyleLabel,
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
    lines.push('', rulerLine, 'CHRONICLE & ARCHIVE APPENDIX', rulerLine);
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
    `# ${novelTitle}`,
    '',
    `**${novelSubtitle}**  `,
    `*${subtitle}*  `,
    `*${chronicleStyleLabel}*`,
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
    mdLines.push('---', '', '## Chronicle & Archive Appendix', '');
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
    novelTitle,
    novelSubtitle,
    chronicleStyleLabel,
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
