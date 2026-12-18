import { hasActionPoints, spendActionPoint } from './actionPoints';
import { getCurrentPlanet, getEraById } from './catalogIndex';
import { makeUniqueChronicleId } from './chronicleIds';
import { isChildRelationship } from './enginePrimitives';
import { applyScaledStatMods } from './statGrowth';
import type { CharacterState, ChronicleEntry, GameCatalog, StatModifiers } from './types';

export type LifeChapterId =
  | 'cradle'
  | 'youngling'
  | 'apprentice'
  | 'prime'
  | 'midlife'
  | 'elder';

export type ChapterRitualId = 'reflect' | 'share_meal' | 'mentor_kin' | 'record_memoir';

export interface LifeChapterDef {
  id: LifeChapterId;
  title: string;
  subtitle: string;
  minAge: number;
  maxAge: number | null;
  dailyTexture: string;
  legacyPrompt: string;
}

export interface ChapterRitualOption {
  id: ChapterRitualId;
  title: string;
  summary: string;
  apCost: number;
  creditCost: number;
  effectHint: string;
  available: boolean;
  reason?: string;
}

export interface DynastyLegacySnapshot {
  generation: number;
  dynastyName: string;
  livingFamilyCount: number;
  strongBondCount: number;
  childrenCount: number;
  heirloomCount: number;
  propertyCount: number;
  shipCount: number;
  standingScore: number;
  tierLabel: string;
}

export interface LifeChapterOverview {
  chapter: LifeChapterDef;
  nextChapter: LifeChapterDef | null;
  yearsToNextChapter: number | null;
  progressPct: number;
  eraContextLine: string;
  homeContextLine: string;
  ritualDoneThisYear: boolean;
  rituals: ChapterRitualOption[];
  legacy: DynastyLegacySnapshot;
}

export const LIFE_CHAPTERS: readonly LifeChapterDef[] = [
  {
    id: 'cradle',
    title: 'Cradle & Homestead',
    subtitle: 'Early memories, lullabies, and quiet shelter',
    minAge: 0,
    maxAge: 5,
    dailyTexture: 'Every shadow feels wide when you are small. Familiar voices, glowing lamps, and household droids shape how safe the galaxy feels.',
    legacyPrompt: 'Bonds formed in early childhood echo through your family archive for decades.',
  },
  {
    id: 'youngling',
    title: 'Youngling & Street Years',
    subtitle: 'Schoolyards, local errands, and first horizons',
    minAge: 6,
    maxAge: 12,
    dailyTexture: 'Market alleys, classroom holotables, and rumor-trading friends turn your homeworld into a map of small adventures.',
    legacyPrompt: 'Habits and curiosity picked up now shape the aptitudes you carry into youth.',
  },
  {
    id: 'apprentice',
    title: 'Apprentice & Youth',
    subtitle: 'First tools, local festivals, and choosing a path',
    minAge: 13,
    maxAge: 17,
    dailyTexture: 'Long evenings repairing gear, watching transports lift off, and testing your nerve set the compass for adulthood.',
    legacyPrompt: 'Mentors and rivals met before eighteen often resurface at decisive turning points.',
  },
  {
    id: 'prime',
    title: 'Prime & Hearth',
    subtitle: 'Building a home, earning a living, and forging bonds',
    minAge: 18,
    maxAge: 39,
    dailyTexture: 'Rent, shifts, shared meals, and quiet pride in what you build fill the spaces between galactic headlines.',
    legacyPrompt: 'The household, savings, and relationships anchored now become your estate foundation.',
  },
  {
    id: 'midlife',
    title: 'Midlife & Stewardship',
    subtitle: 'Mentoring kin, tending heirlooms, and weighing tradeoffs',
    minAge: 40,
    maxAge: 59,
    dailyTexture: 'Experience trades raw speed for steady judgment. Younger faces look to your table for reassurance when eras shift.',
    legacyPrompt: 'Guidance given to heirs strengthens their starting traits and household standing.',
  },
  {
    id: 'elder',
    title: 'Elder & Living Legacy',
    subtitle: 'Passing down wisdom, keeping memory, and closing circles',
    minAge: 60,
    maxAge: null,
    dailyTexture: 'The roar of starports softens into stories worth keeping. Every honest meal and written memoir outlasts a passing regime.',
    legacyPrompt: 'Recorded memoirs elevate family standing and leave enduring context for future generations.',
  },
] as const;

const RITUAL_TAG_PREFIX = 'life_chapter_ritual:';

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Math.round(value)));
}

export function resolveLifeChapter(age: number): LifeChapterDef {
  const safeAge = Math.max(0, Math.floor(age));
  for (const chapter of LIFE_CHAPTERS) {
    if (chapter.maxAge === null || safeAge <= chapter.maxAge) {
      return chapter;
    }
  }
  return LIFE_CHAPTERS[LIFE_CHAPTERS.length - 1];
}

export function hasPerformedChapterRitualThisYear(state: CharacterState): boolean {
  return (state.chronicle ?? []).some(
    (entry) =>
      entry.year === state.currentYear &&
      typeof entry.id === 'string' &&
      entry.id.startsWith(RITUAL_TAG_PREFIX)
  );
}

export function computeDynastyLegacySnapshot(state: CharacterState): DynastyLegacySnapshot {
  const rels = state.relationships ?? [];
  const livingFamily = rels.filter((r) => r.alive !== false && !r.detained);
  const strongBondCount = livingFamily.filter((r) => r.affinity >= 65).length;
  const childrenCount = livingFamily.filter((r) => isChildRelationship(r)).length;
  const heirloomCount = state.heirloomId ? 1 : 0;
  const propertyCount = state.realEstate?.properties?.length ?? 0;
  const shipCount = state.ownedStarshipIds?.length ?? 0;
  const generation = Math.max(1, state.generation ?? 1);
  const dynastyName =
    state.dynastyName?.trim() || state.name.trim().split(/\s+/).at(-1) || 'Unnamed';

  const rawScore =
    (generation - 1) * 14 +
    Math.min(20, strongBondCount * 4) +
    Math.min(18, childrenCount * 6) +
    Math.min(18, heirloomCount * 6) +
    Math.min(16, propertyCount * 8) +
    Math.min(10, shipCount * 5) +
    Math.round((state.homecoming?.standing ?? 0) * 0.25);

  const standingScore = clamp(rawScore, 0, 100);
  const tierLabel =
    standingScore >= 80
      ? 'Enduring House'
      : standingScore >= 55
        ? 'Respected Lineage'
        : standingScore >= 30
          ? 'Rooted Family'
          : 'New Homestead';

  return {
    generation,
    dynastyName,
    livingFamilyCount: livingFamily.length,
    strongBondCount,
    childrenCount,
    heirloomCount,
    propertyCount,
    shipCount,
    standingScore,
    tierLabel,
  };
}

export function getLifeChapterOverview(
  state: CharacterState,
  catalog: GameCatalog
): LifeChapterOverview {
  const chapter = resolveLifeChapter(state.age);
  const idx = LIFE_CHAPTERS.findIndex((c) => c.id === chapter.id);
  const nextChapter = idx >= 0 && idx < LIFE_CHAPTERS.length - 1 ? LIFE_CHAPTERS[idx + 1] : null;

  let progressPct = 100;
  let yearsToNextChapter: number | null = null;
  if (chapter.maxAge !== null && nextChapter) {
    const span = Math.max(1, chapter.maxAge - chapter.minAge + 1);
    const elapsed = clamp(state.age - chapter.minAge + 1, 1, span);
    progressPct = Math.round((elapsed / span) * 100);
    yearsToNextChapter = Math.max(1, nextChapter.minAge - state.age);
  }

  const era = getEraById(catalog, state.eraId);
  const planet = getCurrentPlanet(state, catalog);
  const eraName = era?.shortName ?? era?.name ?? state.eraId;
  const planetName = planet?.name ?? state.currentPlanetId;
  const speciesLabel = state.speciesName || state.speciesId;

  const ritualDoneThisYear = hasPerformedChapterRitualThisYear(state);
  const canSpendOneAp = hasActionPoints(state, 1);
  const legacy = computeDynastyLegacySnapshot(state);
  const livingKin = legacy.livingFamilyCount;
  const hasChildren = legacy.childrenCount > 0;
  const baseLockedReason = !state.alive
    ? 'Character is deceased'
    : state.prison
      ? 'Unavailable while detained'
      : ritualDoneThisYear
        ? 'Already practiced this year'
        : undefined;

  const mealCost = state.age < 16 ? 0 : 35;

  const rituals: ChapterRitualOption[] = [
    {
      id: 'reflect',
      title: chapter.id === 'cradle' ? 'Quiet Evening Rest' : 'Pause & Reflect',
      summary:
        chapter.id === 'cradle'
          ? 'Listen to the household hum and settle in for calm, restorative sleep.'
          : 'Step away from noise, take stock of your year, and steady your nerves.',
      apCost: 0,
      creditCost: 0,
      effectHint: 'Free · +6 Morale · +2 Health · −6 Stress',
      available: !baseLockedReason,
      reason: baseLockedReason,
    },
    {
      id: 'share_meal',
      title: state.age < 16 ? 'Help With Dinner' : 'Share a Warm Table',
      summary:
        livingKin > 0
          ? `Gather around a local dish on ${planetName} with the people closest to you.`
          : `Sit down for a warm local meal on ${planetName} and meet someone at the counter.`,
      apCost: 1,
      creditCost: mealCost,
      effectHint: `${mealCost > 0 ? `${mealCost} cr · ` : ''}1 AP · +9 Morale · +6 Kin Bond`,
      available:
        !baseLockedReason &&
        canSpendOneAp &&
        state.credits >= mealCost,
      reason:
        baseLockedReason ??
        (!canSpendOneAp
          ? 'Needs 1 Action'
          : state.credits < mealCost
            ? `Needs ${mealCost} cr`
            : undefined),
    },
    {
      id: 'mentor_kin',
      title: hasChildren ? 'Pass Down a Lesson' : 'Practice Your Craft',
      summary: hasChildren
        ? 'Spend an unhurried afternoon teaching one of your children what the galaxy taught you.'
        : 'Work with your hands and steady focus to build skills that endure across eras.',
      apCost: 1,
      creditCost: 0,
      effectHint: hasChildren
        ? '1 AP · +2 Intellect · +8 Child Bond · +4 Standing'
        : '1 AP · +2 Intellect · +1 Charisma · +3 Standing',
      available: !baseLockedReason && state.age >= 6 && canSpendOneAp,
      reason:
        baseLockedReason ??
        (state.age < 6
          ? 'Opens at Age 6'
          : !canSpendOneAp
            ? 'Needs 1 Action'
            : undefined),
    },
    {
      id: 'record_memoir',
      title: chapter.id === 'elder' ? 'Seal Dynasty Memoir' : 'Log a Memory Entry',
      summary:
        chapter.id === 'elder'
          ? `Dictate the hard-won story of House ${legacy.dynastyName} for generations yet to come.`
          : `Save a candid snapshot of life on ${planetName} during the ${eraName} era.`,
      apCost: 1,
      creditCost: 0,
      effectHint: '1 AP · +2 Charisma · +6 Morale · +6 Standing',
      available: !baseLockedReason && state.age >= 13 && canSpendOneAp,
      reason:
        baseLockedReason ??
        (state.age < 13
          ? 'Opens at Age 13'
          : !canSpendOneAp
            ? 'Needs 1 Action'
            : undefined),
    },
  ];

  return {
    chapter,
    nextChapter,
    yearsToNextChapter,
    progressPct,
    eraContextLine: `${eraName} · ${speciesLabel}`,
    homeContextLine: `Life on ${planetName}`,
    ritualDoneThisYear,
    rituals,
    legacy,
  };
}

export function performChapterRitual(
  state: CharacterState,
  ritualId: ChapterRitualId,
  catalog: GameCatalog
): { state: CharacterState; success: boolean; message: string } {
  if (!state.alive) return { state, success: false, message: 'Character is deceased.' };
  if (state.prison) return { state, success: false, message: 'Unavailable while detained.' };
  if (hasPerformedChapterRitualThisYear(state)) {
    return {
      state,
      success: false,
      message: 'You have already taken this year’s life-chapter moment.',
    };
  }

  const overview = getLifeChapterOverview(state, catalog);
  const option = overview.rituals.find((r) => r.id === ritualId);
  if (!option || !option.available) {
    return {
      state,
      success: false,
      message: option?.reason ?? 'That moment is not available right now.',
    };
  }

  let workingState = state;
  if (option.apCost > 0) {
    const spend = spendActionPoint(state, `life_chapter:${ritualId}`, option.apCost);
    if (!spend.allowed) {
      return { state, success: false, message: spend.message };
    }
    workingState = spend.state;
  }

  if (option.creditCost > 0 && workingState.credits < option.creditCost) {
    return {
      state,
      success: false,
      message: `Needs ${option.creditCost} credits.`,
    };
  }

  const planetName = getCurrentPlanet(state, catalog)?.name ?? state.currentPlanetId;
  const statMods: StatModifiers = {};
  let bondDelta = 0;
  let onlyChildren = false;
  let standingDelta = 0;
  let stressDelta = 0;
  let title = option.title;
  let body = '';

  switch (ritualId) {
    case 'reflect':
      statMods.morale = 6;
      statMods.health = 2;
      stressDelta = -6;
      body = `Took a quiet pause on ${planetName} during ${overview.chapter.title} (+6 Morale, +2 Health, −6 Stress).`;
      break;
    case 'share_meal':
      statMods.morale = 9;
      statMods.health = 2;
      stressDelta = -4;
      bondDelta = 6;
      standingDelta = 2;
      body =
        overview.legacy.livingFamilyCount > 0
          ? `Shared a warm local meal on ${planetName} with loved ones (+9 Morale, +6 Kin Bond, +2 Standing).`
          : `Sat for a comforting meal on ${planetName} and traded stories with locals (+9 Morale, +2 Standing).`;
      break;
    case 'mentor_kin':
      statMods.intellect = 2;
      statMods.charisma = overview.legacy.childrenCount > 0 ? 0 : 1;
      statMods.morale = 5;
      bondDelta = overview.legacy.childrenCount > 0 ? 8 : 0;
      onlyChildren = overview.legacy.childrenCount > 0;
      standingDelta = overview.legacy.childrenCount > 0 ? 4 : 3;
      body =
        overview.legacy.childrenCount > 0
          ? `Passed along hard-earned lessons to your children on ${planetName} (+2 Intellect, +8 Child Bond, +4 Standing).`
          : `Practiced your craft with patient focus on ${planetName} (+2 Intellect, +1 Charisma, +3 Standing).`;
      break;
    case 'record_memoir':
      statMods.charisma = 2;
      statMods.morale = 6;
      standingDelta = overview.chapter.id === 'elder' ? 8 : 6;
      title =
        overview.chapter.id === 'elder'
          ? `Sealed House ${overview.legacy.dynastyName} Memoir`
          : `Saved Memory from ${planetName}`;
      body = `Recorded your perspective on life during ${overview.chapter.title} (${overview.eraContextLine}) into the family archive (+2 Charisma, +6 Morale, +${standingDelta} Standing).`;
      break;
  }

  const vitals = applyScaledStatMods(workingState, statMods);
  const nextCredits = Math.max(0, workingState.credits - option.creditCost);

  const nextRelationships =
    bondDelta > 0 && workingState.relationships.length > 0
      ? workingState.relationships.map((rel) => {
          if (rel.alive === false || rel.detained) return rel;
          if (onlyChildren && !isChildRelationship(rel)) return rel;
          return {
            ...rel,
            affinity: clamp(rel.affinity + bondDelta, 0, 100),
          };
        })
      : workingState.relationships;

  const nextDeepLife = workingState.deepLife
    ? {
        ...workingState.deepLife,
        stress: clamp((workingState.deepLife.stress ?? 0) + stressDelta, 0, 100),
      }
    : workingState.deepLife;

  const nextHomecoming =
    standingDelta > 0 && workingState.homecoming
      ? {
          ...workingState.homecoming,
          standing: clamp((workingState.homecoming.standing ?? 0) + standingDelta, 0, 100),
        }
      : workingState.homecoming;

  const entry: ChronicleEntry = {
    id: makeUniqueChronicleId(
      `${RITUAL_TAG_PREFIX}${ritualId}`,
      workingState.currentYear,
      workingState.chronicle,
      workingState.age
    ),
    year: workingState.currentYear,
    age: workingState.age,
    type: 'life',
    title,
    body,
  };

  return {
    success: true,
    message: `${title} completed.`,
    state: {
      ...workingState,
      credits: nextCredits,
      stats: vitals.stats,
      statProgress: vitals.statProgress,
      relationships: nextRelationships,
      deepLife: nextDeepLife,
      homecoming: nextHomecoming,
      chronicle: [entry, ...workingState.chronicle].slice(0, 120),
    },
  };
}
