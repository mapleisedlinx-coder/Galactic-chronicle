import { ensureLivingCompanionState, getLivingCompanionDef } from './livingCompanions';
import { ensureGalacticMarketPortfolio } from './galacticMarket';
import type { CharacterState, GameCatalog } from './types';

function formatGalacticYear(year: number): string {
  return year < 0 ? `${Math.abs(year)} BBY` : `${year} ABY`;
}

export interface SagaChapterSummary {
  episodeRoman: string;
  episodeNumber: number;
  title: string;
  eraTag: string;
  ageRange: string;
  highlights: string[];
  prose: string;
}

export interface LifeTimelineNode {
  id: string;
  year: number;
  yearLabel: string;
  age: number;
  category: 'origin' | 'career' | 'divergence' | 'forge' | 'showdown' | 'companion' | 'milestone';
  title: string;
  detail: string;
}

export interface CompiledSagaHolocron {
  sagaHeader: string;
  currentEpisodeTitle: string;
  openingCrawlTitle: string;
  openingCrawlSubtitle: string;
  openingCrawlParagraphs: string[];
  chapters: SagaChapterSummary[];
  timelineNodes: LifeTimelineNode[];
  shareableMarkdown: string;
}

const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX'];

export function compileSagaHolocron(
  state: CharacterState,
  catalog: GameCatalog
): CompiledSagaHolocron {
  const era = catalog.eras.find((e) => e.id === state.eraId);
  const faction = catalog.factions.find((f) => f.id === state.factionId);
  const currentJob = catalog.jobs.find((j) => j.id === state.currentJobId);
  const planet = catalog.planets.find((p) => p.id === state.currentPlanetId);
  const divergences = state.canonDivergences ?? [];
  const companions = ensureLivingCompanionState(state);
  const market = ensureGalacticMarketPortfolio(state);
  const showdowns = state.tacticalShowdownStats;
  const routesControlled = state.underworldNetwork?.routesControlledCount ?? 0;
  const rankTier = Math.max(state.highestRankTier ?? 1, currentJob?.rankTier ?? 1);
  const gen = state.generation ?? 1;
  const birthYear = state.currentYear - state.age;

  // Build ordered timeline nodes from major career, canon, forge, and chronicle milestones
  const timelineNodes: LifeTimelineNode[] = [];

  timelineNodes.push({
    id: 'node_origin',
    year: birthYear,
    yearLabel: formatGalacticYear(birthYear),
    age: 0,
    category: 'origin',
    title: `Born on ${state.homeworld}`,
    detail: `Generation ${gen} of House ${state.dynastyName ?? state.name} entered the galaxy during the ${era?.name ?? 'Galactic Era'}.`,
  });

  for (const div of divergences) {
    timelineNodes.push({
      id: `node_div_${div.flashpointId}`,
      year: div.enactedYear,
      yearLabel: formatGalacticYear(div.enactedYear),
      age: Math.max(1, div.enactedYear - birthYear),
      category: 'divergence',
      title: `Canon Rewritten: ${div.shortLabel}`,
      detail: div.holoNetHeadline,
    });
  }

  if (state.beskarArmorForge) {
    timelineNodes.push({
      id: `node_beskar_${state.beskarArmorForge.id}`,
      year: state.beskarArmorForge.forgedYear,
      yearLabel: formatGalacticYear(state.beskarArmorForge.forgedYear),
      age: Math.max(1, state.beskarArmorForge.forgedYear - birthYear),
      category: 'forge',
      title: `Forged ${state.beskarArmorForge.customName}`,
      detail: `${state.beskarArmorForge.alloyName} · ${state.beskarArmorForge.signetName} · ${state.beskarArmorForge.moduleName}`,
    });
  }

  for (const comp of companions.roster) {
    const def = getLivingCompanionDef(comp.companionId);
    if (!def) continue;
    timelineNodes.push({
      id: `node_comp_${comp.companionId}`,
      year: comp.recruitedYear,
      yearLabel: formatGalacticYear(comp.recruitedYear),
      age: Math.max(1, comp.recruitedYear - birthYear),
      category: 'companion',
      title: comp.bloodOathActive ? `Blood-Oath: ${def.name}` : `Recruited ${def.name}`,
      detail: `${def.archetype} · Loyalty ${comp.loyalty}`,
    });
  }

  const milestoneChronicle = state.chronicle
    .filter((c) => c.type === 'milestone' || c.type === 'career')
    .slice(0, 12);
  for (const entry of milestoneChronicle) {
    if (timelineNodes.some((n) => n.title === entry.title)) continue;
    timelineNodes.push({
      id: `node_chr_${entry.id}`,
      year: entry.year,
      yearLabel: formatGalacticYear(entry.year),
      age: entry.age,
      category: entry.type === 'career' ? 'career' : 'milestone',
      title: entry.title,
      detail: entry.body,
    });
  }

  timelineNodes.sort((a, b) => a.year - b.year || a.age - b.age);

  // Compile numbered Star Wars Saga Chapters
  const chapters: SagaChapterSummary[] = [];
  const eraTitle = era?.name ?? 'Galactic Era';
  const factionTitle = faction?.name ?? 'competing powers across the hyperlanes';
  const worldTitle = planet?.name ?? state.homeworld;
  const stationTone =
    rankTier >= 16
      ? 'Commanding authority that shook entire sectors'
      : rankTier >= 10
        ? 'Stepping into the inner ring of high command'
        : rankTier >= 5
          ? 'Hardened by years along contested star lanes'
          : 'Cutting a first, unmistakable edge out of raw ambition';

  chapters.push({
    episodeRoman: ROMAN[0],
    episodeNumber: 1,
    title: `Origins on ${state.homeworld}`,
    eraTag: eraTitle,
    ageRange: `Age 0–${Math.min(18, state.age)}`,
    highlights: [
      `Allegiance: ${faction?.name ?? 'Independent'}`,
      state.forceSensitive ? `Force-Sensitive (${state.forceAlignment >= 0 ? 'Light' : 'Dark'} leaning)` : 'Self-Made Non-Force Path',
    ],
    prose: state.forceSensitive
      ? `Long before war beacons crossed the zenith, ${state.name} grew up listening to the restless pulse of ${state.homeworld} under the lengthening shadow of the ${eraTitle}—carrying a quiet, unmistakable current in the Force that drew ${faction?.name ?? 'the wider galaxy'} closer with every passing season.`
      : `Beneath the open skies of ${state.homeworld}, while the ${eraTitle} tightened its grip on the hyperlanes, ${state.name} learned the cold arithmetic of survival early—staking a first claim among ${faction?.name ?? 'the hard-eyed travelers of the Outer Rim'}.`,
  });

  if (state.age >= 18 || currentJob) {
    const careerClause = currentJob
      ? ` as ${currentJob.title}`
      : ' through corridors where every hand hovered near a holster';
    const domainClause =
      routesControlled > 0
        ? `${routesControlled} contested smuggling hyperlane${routesControlled === 1 ? '' : 's'} pulsing beneath encrypted manifests`
        : `the unforgiving trade floors and garrison decks of ${worldTitle}`;

    chapters.push({
      episodeRoman: ROMAN[1],
      episodeNumber: 2,
      title: currentJob ? `Ascent of the ${currentJob.title}` : 'The Crucible of Ambition',
      eraTag: worldTitle,
      ageRange: `Age 18–${Math.min(40, Math.max(18, state.age))}`,
      highlights: [
        `Peak Rank Tier: ${rankTier} / 20`,
        `Peak Fortune: ${state.peakCredits.toLocaleString()} cr`,
        routesControlled > 0 ? `Syndicate Control: ${routesControlled} Smuggling Corridors` : `Exchange Trades: ${market.tradesCompleted}`,
      ],
      prose: `${stationTone}${careerClause}, ${state.name} outlasted whispered intrigues, blood feuds, and broken truces across ${domainClause}.`,
    });
  }

  if (divergences.length > 0 || (showdowns?.totalWins ?? 0) > 0 || state.beskarArmorForge || companions.roster.length > 0) {
    const ep3Highlights: string[] = [];
    if (divergences.length > 0) ep3Highlights.push(`Canon Fractures: ${divergences.map((d) => d.shortLabel).join(', ')}`);
    if (state.beskarArmorForge) ep3Highlights.push(`Forged: ${state.beskarArmorForge.customName}`);
    if ((showdowns?.totalWins ?? 0) > 0) ep3Highlights.push(`Showdowns Won: ${showdowns?.totalWins}`);
    if (companions.roster.length > 0) {
      ep3Highlights.push(
        `Sworn Crew: ${companions.roster.map((r) => getLivingCompanionDef(r.companionId)?.name ?? 'Ally').join(', ')}`
      );
    }

    chapters.push({
      episodeRoman: ROMAN[2],
      episodeNumber: 3,
      title:
        divergences.length > 0
          ? `Shatterer of Canon`
          : rankTier >= 16
            ? `Sovereign of the ${eraTitle}`
            : `Forged in Starfire`,
      eraTag: formatGalacticYear(state.currentYear),
      ageRange: `Age ${Math.min(state.age, 28)}–${state.age}`,
      highlights: ep3Highlights,
      prose:
        divergences.length > 0
          ? `Refusing to kneel before an already-written timeline, ${state.name} drove a blade straight through the hinge of history—triggering ${divergences[0].shortLabel} and sending shockwaves across every relay from the Core to the Rim.`
          : `Flanked by forged steel, sworn crewmates, and nerve tested under heavy orbital fire, ${state.name} turned survival into legend—a name spoken low in Core war rooms and carved into cantina tables alike.`,
    });
  }

  const latestChapter = chapters[chapters.length - 1];
  const currentEpisodeTitle = `Episode ${latestChapter.episodeRoman}: ${latestChapter.title}`;

  // Dynamic Star Wars Opening Crawl
  const openingCrawlTitle = `EPISODE ${latestChapter.episodeRoman}`;
  const openingCrawlSubtitle = latestChapter.title.toUpperCase();
  const openingCrawlParagraphs = [
    `It is ${formatGalacticYear(state.currentYear)}, and the ${eraTitle} burns across the hyperlanes. From the sky-lanes of ${state.homeworld} to ${planet?.name ?? 'the Core'}, the fate of whole sectors rests on a razor edge between ${factionTitle} and the encroaching dark.`,
    `${state.name}${currentJob ? `, standing tall as ${currentJob.title},` : ''} has cut an unforgettable wake through the stars${state.beskarArmorForge ? ` clad in the gleaming plates of ${state.beskarArmorForge.customName}` : ''}${companions.roster.length > 0 ? ` with ${companions.roster.length} sworn companion${companions.roster.length === 1 ? '' : 's'} holding the line beside them` : ''}.`,
    divergences.length > 0
      ? `Having already fractured destiny itself through ${divergences[0].shortLabel}, House ${state.dynastyName ?? state.name} now faces a galaxy knocked off its axis—where every jump may rewrite what tomorrow becomes....`
      : routesControlled > 0
        ? `Commanding ${routesControlled} shadowed smuggling corridor${routesControlled === 1 ? '' : 's'} and an armada war-chest unmatched along the Rim, House ${state.dynastyName ?? state.name} prepares to strike before its enemies realize the board has moved....`
        : `With seasoned grit, old scars, and ambition burning brighter than twin suns, ${state.name} enters the decisive storm of a generational saga....`,
  ];

  const shareableMarkdown = [
    `# GALACTIC HOLOCRON SAGA — ${state.name}`,
    `${currentEpisodeTitle} · ${era?.name ?? state.eraId} · ${formatGalacticYear(state.currentYear)} · Gen ${gen}`,
    `Role: ${currentJob?.title ?? 'Unassigned'} (Tier ${rankTier}) | Faction: ${faction?.name ?? state.factionId} | Peak Credits: ${state.peakCredits.toLocaleString()} cr`,
    '',
    ...openingCrawlParagraphs,
    '',
    'Key Milestones:',
    ...timelineNodes.slice(-8).map((n) => `- [${n.yearLabel}, Age ${n.age}] ${n.title}`),
  ].join('\n');

  return {
    sagaHeader: `House ${state.dynastyName ?? state.name} · Gen ${gen}`,
    currentEpisodeTitle,
    openingCrawlTitle,
    openingCrawlSubtitle,
    openingCrawlParagraphs,
    chapters,
    timelineNodes,
    shareableMarkdown,
  };
}
