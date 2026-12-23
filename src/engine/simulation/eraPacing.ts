import type { ChronicleEntry, EraData } from '../types';
import { formatGalacticYear, makeLogId } from '../enginePrimitives';

export interface EraPacingGuidance {
  eraId: string;
  spanYears: number;
  isShortEra: boolean;
  isDeadEndEra: boolean;
  recommendedStartingAge: 0 | 12 | 18;
  badgeText: string | null;
  noteText: string | null;
}

const SHORT_ERA_MAX_SPAN = 10;
const AFTERMATH_INTERVAL_YEARS = 12;
const MAX_AFTERMATH_ENTRIES = 6;

const AFTERMATH_CHAPTERS: ReadonlyArray<{ title: string; body: (eraName: string, spanYears: number) => string }> = [
  {
    title: 'Aftermath: Fractured Treaties',
    body: (eraName, spanYears) =>
      `${spanYears} years past the close of ${eraName}, regional sectors renegotiate borders, tariffs, and garrison pacts as wartime coalitions cool.`,
  },
  {
    title: 'Aftermath: Reconstruction & Memory',
    body: (eraName) =>
      `Shipyards shift from war fleets to relief convoys across former ${eraName} flashpoints. Veterans recount campaigns that already read like archive history.`,
  },
  {
    title: 'Aftermath: Shifting Trade Lanes',
    body: (eraName) =>
      `Outer Rim guilds chart quieter bypasses around old ${eraName} blockades, drawing new fortunes while legacy powers consolidate the Core.`,
  },
  {
    title: 'Aftermath: The Next Generation Rises',
    body: (eraName) =>
      `Younger officers and diplomats who never witnessed the opening years of ${eraName} step into command, reshaping old doctrines for a changing galaxy.`,
  },
  {
    title: 'Aftermath: Echoes in the Archives',
    body: (eraName) =>
      `HoloNet historians publish revised accounts of ${eraName}, debating turning points while frontier communities quietly endure.`,
  },
  {
    title: 'Aftermath: Long Peace or Brewing Storm',
    body: (eraName) =>
      `Decades beyond ${eraName}, old rivalries simmer beneath the surface—reminding every house and fleet that galactic calm never lasts forever.`,
  },
];

export function getEraPacingGuidance(era: Pick<EraData, 'id' | 'name' | 'startYear' | 'endYear' | 'nextEraId'>): EraPacingGuidance {
  const spanYears = Math.max(0, era.endYear - era.startYear);
  const isShortEra = spanYears <= SHORT_ERA_MAX_SPAN;
  const isDeadEndEra = !era.nextEraId;

  if (spanYears <= 4) {
    return {
      eraId: era.id,
      spanYears,
      isShortEra: true,
      isDeadEndEra,
      recommendedStartingAge: 18,
      badgeText: `Short era (${spanYears} yr) · Age 18 recommended`,
      noteText: `This era spans ${spanYears} galactic years. Starting at Age 18 lets you experience its defining events as an adult rather than in early childhood.`,
    };
  }
  if (isShortEra) {
    return {
      eraId: era.id,
      spanYears,
      isShortEra: true,
      isDeadEndEra,
      recommendedStartingAge: 18,
      badgeText: `Compact era (${spanYears} yr) · Age 12–18 recommended`,
      noteText: `This era spans ${spanYears} galactic years. Starting older keeps flagship transitions aligned with your career.`,
    };
  }
  return {
    eraId: era.id,
    spanYears,
    isShortEra: false,
    isDeadEndEra,
    recommendedStartingAge: 0,
    badgeText: isDeadEndEra ? 'Extended aftermath chronicle' : null,
    noteText: null,
  };
}

/**
 * Generates deterministic post-era aftermath chronicle milestones every 12 years
 * after an era's canonical endYear when no explicit outgoing transition exists,
 * so long-lived characters continue experiencing historical momentum.
 */
export function getDeadEndEraAftermathMilestone(
  era: Pick<EraData, 'id' | 'name' | 'endYear' | 'nextEraId'>,
  nextYear: number,
  nextAge: number,
  triggeredMilestones: readonly string[],
  hasOutgoingTransition: boolean
): { key: string; entry: ChronicleEntry } | null {
  if (era.nextEraId || hasOutgoingTransition) return null;
  const yearsPastEnd = nextYear - era.endYear;
  if (yearsPastEnd < AFTERMATH_INTERVAL_YEARS) return null;
  if (yearsPastEnd % AFTERMATH_INTERVAL_YEARS !== 0) return null;

  const chapterIndex = Math.floor(yearsPastEnd / AFTERMATH_INTERVAL_YEARS) - 1;
  if (chapterIndex < 0 || chapterIndex >= MAX_AFTERMATH_ENTRIES) return null;

  const key = `${era.id}:aftermath:${chapterIndex + 1}`;
  if (triggeredMilestones.includes(key)) return null;

  const chapter = AFTERMATH_CHAPTERS[chapterIndex % AFTERMATH_CHAPTERS.length];
  return {
    key,
    entry: {
      id: makeLogId('era_aftermath', nextYear, nextAge, chapterIndex + 1),
      year: nextYear,
      age: nextAge,
      type: 'milestone',
      title: `${chapter.title} (${formatGalacticYear(nextYear)})`,
      body: chapter.body(era.name, yearsPastEnd),
    },
  };
}
