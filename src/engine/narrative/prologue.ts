import type { CharacterState, GameCatalog } from '../types';
import { formatGalacticYear } from '../enginePrimitives';
import type { HoloBiographyReport } from '../expansion/state';
import {
  getHomeworldRootTrait,
  resolvePlanetFromCatalog,
  resolveWorldProfile,
} from '../worldStoryEngine';
import {
  ensureDeepLifeState,
  getDeepLifeCatalog,
  getEpithetById,
  getSpeciesHeritageProfile,
} from '../deepLifeEngine';
import {
  ARCHIVAL_FRAMING_NOTE,
  capFirst,
  ensureSentenceEnding,
  sanitizeThirdPerson,
  stripNovelTelemetry,
} from './prose';
import type { PronounSet } from './prose';
import {
  describeEraSensoryTension,
  describeForceResonance,
  describeRankAsLiteraryStation,
  describeWorldSensoryBackdrop,
} from './scenes';

export function buildPrologue(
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
