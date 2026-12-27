import type { CharacterState, ChronicleEntry, GameCatalog } from '../types';
import { formatGalacticYear } from '../enginePrimitives';
import { getFactionSagaEpigraph } from '../narrative/sagaProse.js';
import type { HoloBiographyReport } from '../expansion/state';
import { ensureStoryEngineState } from '../storyEngine';
import { formatWorldLandmarkProse, getWorldFootprintsSummary } from '../worldStoryEngine';
import { countWords, getPronouns, sanitizeThirdPerson, toRoman } from './prose';
import type { AuthoredChapter, AuthoredLifeStory } from './prose';
import {
  buildChapterEpigraph,
  buildChapterOpeningScene,
  buildOpeningCrawl,
  generateBestsellerNovelTitle,
  resolveChapterSceneKey,
  resolveCharacterMaxim,
} from './scenes';
import {
  formatChronicleBeatAsProse,
  normalizeChronologicalEntries,
  segmentEntriesIntoChapters,
} from './chronology';
import { buildPrologue } from './prologue';
import { buildChapterSupplements, createSupplementTracker } from './supplements';
import { buildEpilogue, buildFallbackMainChapter } from './chapters';
import { buildChronicleAppendix, buildFallbackReport } from './appendix';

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
