import type { CharacterState, EraData, GameCatalog } from '../types';
import { formatGalacticYear, getForceAlignmentLabel } from '../enginePrimitives';
import type { HoloBiographyReport } from '../expansion/state';
import type { AnimatedSceneKey } from '../animatedEventScenes';
import {
  getHomeworldRootTrait,
  resolvePlanetFromCatalog,
  resolveWorldProfile,
} from '../worldStoryEngine';
import { ensureSentenceEnding, pickDeterministic, sanitizeThirdPerson, toRoman } from './prose';
import type { PronounSet } from './prose';
import type { PhaseBucket } from './chronology';

export function resolveCharacterMaxim(state: CharacterState): string {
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

export function getEraForYear(year: number, catalog: GameCatalog, fallbackEraId: string): EraData | undefined {
  const byRange = catalog.eras.find((e) => year >= e.startYear && year <= e.endYear);
  if (byRange) return byRange;
  return catalog.eras.find((e) => e.id === fallbackEraId) ?? catalog.eras[0];
}

export function detectWarTitleForEra(era: EraData | undefined): string {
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

export function describeWorldSensoryBackdrop(homeworld: string): string {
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

export function describeEraSensoryTension(era: EraData | undefined): string {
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

export function describeRankAsLiteraryStation(tier: number, title: string): string {
  if (tier >= 20) return `${title}, sovereign architect of an entire galactic age`;
  if (tier >= 18) return `${title}, whose dynastic seal bent fleets and cabinets alike`;
  if (tier >= 16) return `${title}, commanding whole tributary sectors from the high war rooms`;
  if (tier >= 12) return `${title}, seated at the inner table where strategy became law`;
  if (tier >= 8) return `${title}, entrusted with lives, starships, and bitter compromises`;
  if (tier >= 5) return `${title}, seasoned in the quiet friction between orders and survival`;
  return `${title}`;
}

export function describeForceResonance(state: CharacterState): string {
  const alignLabel = getForceAlignmentLabel(state.forceAlignment);
  if (state.forceLevel >= 80) {
    return `commanded an incandescent mastery of the ${alignLabel}`;
  }
  if (state.forceLevel >= 50) {
    return `walked in disciplined communion with the ${alignLabel}`;
  }
  return `carried an awakening, untamed current of the ${alignLabel}`;
}

export function generateBestsellerNovelTitle(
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

export function resolveChapterSceneKey(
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

export function buildChapterEpigraph(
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

export function buildChapterOpeningScene(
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

export function buildOpeningCrawl(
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
