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

  chapters.push({
    episodeRoman: ROMAN[0],
    episodeNumber: 1,
    title: `Origins on ${state.homeworld}`,
    eraTag: era?.name ?? 'Galactic Era',
    ageRange: `Age 0–${Math.min(18, state.age)}`,
    highlights: [
      `Allegiance: ${faction?.name ?? 'Independent'}`,
      state.forceSensitive ? `Force-Sensitive (${state.forceAlignment >= 0 ? 'Light' : 'Dark'} leaning)` : 'Self-Made Non-Force Path',
    ],
    prose: `${state.name} came of age on ${state.homeworld} under the shadow of the ${era?.name ?? 'galactic conflict'}, carving a first foothold among ${faction?.name ?? 'the Outer Rim'}.`,
  });

  if (state.age >= 18 || currentJob) {
    chapters.push({
      episodeRoman: ROMAN[1],
      episodeNumber: 2,
      title: currentJob ? `Ascent of the ${currentJob.title}` : 'The Crucible of Ambition',
      eraTag: planet?.name ?? state.homeworld,
      ageRange: `Age 18–${Math.min(40, Math.max(18, state.age))}`,
      highlights: [
        `Peak Rank Tier: ${rankTier} / 20`,
        `Peak Fortune: ${state.peakCredits.toLocaleString()} cr`,
        routesControlled > 0 ? `Syndicate Control: ${routesControlled} Smuggling Corridors` : `Exchange Trades: ${market.tradesCompleted}`,
      ],
      prose: `Rising to Tier ${rankTier}${currentJob ? ` as ${currentJob.title}` : ''}, ${state.name} navigated sector politics, personal rivalries, and ${routesControlled > 0 ? `${routesControlled} contested smuggling hyperlanes` : `the frontier markets of ${planet?.name ?? state.homeworld}`}.`,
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
            ? `Sovereign of the ${era?.name ?? 'Galaxy'}`
            : `Forged in Starfire`,
      eraTag: formatGalacticYear(state.currentYear),
      ageRange: `Age ${Math.min(state.age, 28)}–${state.age}`,
      highlights: ep3Highlights,
      prose:
        divergences.length > 0
          ? `Refusing to accept destiny as written, ${state.name} altered galactic history forever (${divergences[0].shortLabel}), sending permanent shockwaves across the HoloNet.`
          : `Backed by forged gear, hardened allies, and tactical mastery, ${state.name} forged a legend whispered from Coruscant spires to Outer Rim cantinas.`,
    });
  }

  const latestChapter = chapters[chapters.length - 1];
  const currentEpisodeTitle = `Episode ${latestChapter.episodeRoman}: ${latestChapter.title}`;

  // Dynamic Star Wars Opening Crawl
  const openingCrawlTitle = `EPISODE ${latestChapter.episodeRoman}`;
  const openingCrawlSubtitle = latestChapter.title.toUpperCase();
  const openingCrawlParagraphs = [
    `It is ${formatGalacticYear(state.currentYear)} in the ${era?.name ?? 'Galactic Era'}. Across the hyperlanes from ${state.homeworld} to ${planet?.name ?? 'the Core'}, the fate of trillions hangs in a delicate balance between ${faction?.name ?? 'competing powers'} and the shadows beyond.`,
    `${state.name}${currentJob ? `, bearing the title of ${currentJob.title} (Tier ${rankTier}),` : ''} has carved an unmistakable path through the stars${state.beskarArmorForge ? ` clad in ${state.beskarArmorForge.customName}` : ''}${companions.roster.length > 0 ? ` alongside ${companions.roster.length} devoted shipboard companion${companions.roster.length === 1 ? '' : 's'}` : ''}.`,
    divergences.length > 0
      ? `Having already shattered canonical history with "${divergences[0].shortLabel}", the dynasty of House ${state.dynastyName ?? state.name} now stands at the precipice of a new galactic order...`
      : routesControlled > 0
        ? `Controlling ${routesControlled} major smuggling corridor${routesControlled === 1 ? '' : 's'} and commanding a peak treasury of ${state.peakCredits.toLocaleString()} credits, House ${state.dynastyName ?? state.name} prepares its next decisive strike...`
        : `With ${state.credits.toLocaleString()} credits in the vault and ambition burning brighter than twin suns, ${state.name} plots the next bold chapter of a generational saga...`,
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
