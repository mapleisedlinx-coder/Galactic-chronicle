import { makeMonotonicChronicleId } from './chronicleIds';
import type {
  CareerHistoryEntry,
  CharacterGender,
  CharacterState,
  EraData,
  ForceAlignmentTag,
  MinigameStatsRecord,
  RelationshipRecord,
} from './types';

export const SAVE_STORAGE_KEY = 'galactic_chronicle_save_v2';
export const SAVE_SCHEMA_VERSION = 3;
export const ADULT_AGE = 16;
export const MIN_DEFECTION_AGE = 14;
export const MIN_MARRIAGE_AGE = 18;
export const MIN_RETIREMENT_AGE = 60;
export const MIN_RETIREMENT_SERVICE_YEARS = 25;
export const UNKNOWN_REGIONS_MAX_HYPERDRIVE = 1.8;

export type RngFn = () => number;

export function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Math.round(val)));
}

export function formatGalacticYear(year: number): string {
  if (year < 0) return `${Math.abs(year)} BBY`;
  if (year === 0) return '0 BBY';
  return `${year} ABY`;
}

export function clampStartYearForEra(era: EraData, requestedYear?: number): number {
  const minYear = Math.min(era.startYear, era.endYear);
  const maxYear = Math.max(era.startYear, era.endYear);
  if (typeof requestedYear !== 'number' || !Number.isFinite(requestedYear)) {
    return era.startYear;
  }
  return clamp(Math.round(requestedYear), minYear, maxYear);
}

export function getForceAlignmentTag(alignment: number): ForceAlignmentTag {
  if (alignment >= 20) return 'light';
  if (alignment <= -20) return 'dark';
  return 'neutral';
}

export function getForceAlignmentLabel(alignment: number): string {
  if (alignment >= 55) return 'Radiant Light';
  if (alignment >= 20) return 'Light Aligned';
  if (alignment <= -55) return 'Deep Dark';
  if (alignment <= -20) return 'Dark Aligned';
  return 'Balanced';
}

export function getReputationStanding(rep: number): string {
  if (rep >= 70) return 'Exalted';
  if (rep >= 40) return 'Allied';
  if (rep >= 15) return 'Favored';
  if (rep > -15) return 'Neutral';
  if (rep > -45) return 'Distrusted';
  return 'Hostile';
}

export function makeLogId(prefix: string, year: number, age: number, seq: number): string {
  return makeMonotonicChronicleId(prefix, year, age, seq);
}

export const CHARACTER_GENDERS: readonly CharacterGender[] = [
  'male',
  'female',
  'non-binary',
] as const;

export function normalizeCharacterGender(raw?: CharacterGender | string | null): CharacterGender {
  if (raw === 'male' || raw === 'female' || raw === 'non-binary') {
    return raw;
  }
  return 'non-binary';
}

export function getGenderLabel(gender?: CharacterGender | string | null): string {
  const g = normalizeCharacterGender(gender);
  if (g === 'male') return 'Male';
  if (g === 'female') return 'Female';
  return 'Non-Binary';
}

export function getGenderPronouns(gender?: CharacterGender | string | null): {
  subject: string;
  object: string;
  possessive: string;
  reflexive: string;
  childNoun: string;
  parentNoun: string;
  spouseNoun: string;
} {
  const g = normalizeCharacterGender(gender);
  if (g === 'male') {
    return {
      subject: 'he',
      object: 'him',
      possessive: 'his',
      reflexive: 'himself',
      childNoun: 'son',
      parentNoun: 'Father',
      spouseNoun: 'Husband',
    };
  }
  if (g === 'female') {
    return {
      subject: 'she',
      object: 'her',
      possessive: 'her',
      reflexive: 'herself',
      childNoun: 'daughter',
      parentNoun: 'Mother',
      spouseNoun: 'Wife',
    };
  }
  return {
    subject: 'they',
    object: 'them',
    possessive: 'their',
    reflexive: 'themselves',
    childNoun: 'child',
    parentNoun: 'Parent',
    spouseNoun: 'Spouse',
  };
}

export function emptyMinigameStats(): MinigameStatsRecord {
  return { played: 0, won: 0, masteries: 0, bestScoreByType: {} };
}

export function extractDynastySurname(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return parts[parts.length - 1];
  return parts[0] || 'Vey';
}

export function isChildRelationship(rel: RelationshipRecord): boolean {
  return Boolean(rel.isChild || rel.role === 'Child' || rel.role === 'Adopted Child');
}

export function getPlayableChildren(state: CharacterState): RelationshipRecord[] {
  return (state.relationships ?? []).filter((r) => isChildRelationship(r) && r.alive !== false);
}

export function closeCurrentCareerEntry(
  history: CareerHistoryEntry[],
  endYear: number
): CareerHistoryEntry[] {
  if (history.length === 0) return history;
  const copy = [...history];
  const last = copy[copy.length - 1];
  if (last && last.endYear === null) {
    copy[copy.length - 1] = { ...last, endYear };
  }
  return copy;
}
