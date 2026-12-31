import type { CharacterState, GameCatalog, StoryEngineState } from '../types';
import { readMilestoneArchive } from '../chronicle/milestoneArchive';
import { formatGalacticYear } from '../enginePrimitives';
import type { HoloBiographyReport } from '../expansion/state';
import { ensureStoryEngineState, loadHallOfLegends } from '../storyEngine';
import { ARCHIVAL_CLOSING_NOTE, countWords, formatNameList, getPronouns, sanitizeThirdPerson } from './prose';
import type { AuthoredChapter, PronounSet } from './prose';
import {
  describeEraSensoryTension,
  describeWorldSensoryBackdrop,
  resolveCharacterMaxim,
} from './scenes';
import { buildChapterSupplements, createSupplementTracker } from './supplements';

export function buildFallbackMainChapter(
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
    state.age < 3 && !state.currentJobId && state.careerHistory.length === 0
      ? `Beneath the skies of ${planet}, amid ${sensory}, ${state.name}'s world was still the shelter and care of home. Beyond it, ${eraTension}.`
      : state.age < 16 && !state.currentJobId && state.careerHistory.length === 0
        ? `Beneath ${sensory}, the world felt small only to those who had never heard a starship jump. While ${eraTension}, ${state.name} grew up beneath the sky of ${planet}.`
        : `Beneath ${sensory}, the world felt small only to those who had never heard a starship jump. While ${eraTension}, ${state.name} lived on ${planet} as ${report.currentCareerTitle} in the orbit of the ${faction}.`;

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
    spanLabel: formatGalacticYear(state.currentYear),
    eraLabel: report.eraName,
    epigraph: `"${primaryMaxim}" — Opening Marginalia`,
    locationCue: `${planet} · ${report.eraName}`,
    sceneKey: 'frontier_homestead',
    paragraphs: paras,
    wordCount: countWords(fullText),
  };
}

export function buildEpilogue(
  state: CharacterState,
  catalog: GameCatalog,
  report: HoloBiographyReport
): { epilogue: string; dramatisPersonae: string[] } {
  const paragraphs: string[] = [];
  const dramatis: string[] = [];
  const moments=readMilestoneArchive(state.milestoneArchive,state.id,state.currentYear,state.age)?.entries.filter(e=>e.type!=='death').slice(0,3)??[];
  const p=getPronouns(state.gender);
  paragraphs.push(state.name+"'s record spans "+formatGalacticYear(state.currentYear-state.age)+" to "+formatGalacticYear(state.currentYear)+", age "+state.age+". "+(state.alive?'The life remains open.':sanitizeThirdPerson(state.causeOfDeath??'The life has ended.',p,state.name)));
  for(const m of moments) paragraphs.push('Recorded at age '+m.age+', '+formatGalacticYear(m.year)+': '+sanitizeThirdPerson(m.title,p,state.name)+'. '+sanitizeThirdPerson(m.body,p,state.name));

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
      `The record of ${state.name}'s possessions also held physical reminders of the life behind them: ${formatNameList(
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
      `The history of House ${report.dynastyName} links ${state.name}'s record with ${formatNameList(
        ancestorNotes
      )}—distinct lives joined by family choices and memories.`
    );
  } else {
    paragraphs.push(
      `Standing as Generation ${report.generation} of House ${report.dynastyName}, ${state.name} left records across ${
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
        ? `Deceased${rel.deceasedYear !== undefined && rel.deceasedYear !== null ? `, ${formatGalacticYear(rel.deceasedYear)}` : ''}`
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
      `The honours recorded under ${state.name}'s name included: ${formatNameList(
        ribbons
      )}.`
    );
  }

  const peakTier = Math.max(
    state.highestRankTier ?? 1,
    ...(state.careerHistory ?? []).map((h) => h.rankTier ?? 1)
  );
  const epitaphLine =
    state.alive
      ? (peakTier>=20 ? `${state.name} has reached Tier XX Eternal Cosmic Sovereignty, but the record remains open: what follows remains a matter of choices, responsibilities and loss.` : `The record of ${state.name} remains open; achievements and losses stand as part of a life still unfolding.`)
      : peakTier >= 20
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
