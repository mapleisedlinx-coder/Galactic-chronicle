import type {
  BandThresholdTier,
  CharacterState,
  CareerHistoryEntry,
  JobData,
  PromotionDilemma,
  PromotionTrackId,
  SwornBandChartersMap,
} from '../types';
import { buildTier6TrackDilemma } from './tier6';
import { buildTier14TrackDilemma } from './tier14';
import { buildTier15TrackDilemma } from './tier15';

export const BAND_THRESHOLD_TIERS: readonly BandThresholdTier[] = [6, 14, 15];

export const BAND_THRESHOLD_META: Record<
  BandThresholdTier,
  {
    roman: 'VI' | 'XIV' | 'XV';
    name: string;
    bandLabel: string;
    unlockHighlights: string[];
  }
> = {
  6: {
    roman: 'VI',
    name: 'Faction Preservation',
    bandLabel: 'Band Transition · Faction Preservation (Tier VI)',
    unlockHighlights: [
      'Faction Preservation against era collapse',
      '2 Command Policy slots',
      'Instigate Galactic Conflicts',
    ],
  },
  14: {
    roman: 'XIV',
    name: 'Threshold of Supremacy',
    bandLabel: 'Band Transition · Threshold of Supremacy (Tier XIV)',
    unlockHighlights: [
      '25% Galactic Impact (first galactic-scale tier)',
      'Automatic Heir Investiture unlocked',
      '5 Subordinate Council seats',
    ],
  },
  15: {
    roman: 'XV',
    name: 'True Supremacy',
    bandLabel: 'Band Transition · True Supremacy (Tier XV)',
    unlockHighlights: [
      '45% Galactic Impact & Canon Divergence',
      'Throne Stipend & +1 Bonus AP/yr',
      '4 Doctrine Slots · Live Galaxy Reactions · Heir Prestige',
    ],
  },
};

/** A band is an organic life achievement, not a new job signing opportunity.
 * Dated prior appointments include zero-service roles: resignation in the same
 * year never erases the fact that a grade was already held. Scenario offices
 * and a cached lifetime rank label are not organic career history. */
export function documentedCareerRowMatches(state: Pick<CharacterState, 'currentYear' | 'currentJobId'>, row: CareerHistoryEntry, job: JobData): boolean {
  return row.source !== 'sovereign-scenario' && row.jobId === job.id &&
    row.rankTier === job.rankTier && row.title === job.title && row.factionId === job.faction &&
    Number.isInteger(row.rankTier) && row.rankTier >= 1 && row.rankTier <= 20 &&
    Number.isSafeInteger(row.startYear) && row.startYear <= state.currentYear &&
    (row.endYear === null ? state.currentJobId === row.jobId :
      Number.isSafeInteger(row.endYear) && row.endYear >= row.startYear && row.endYear <= state.currentYear);
}

export function documentedBandTier(state: Pick<CharacterState, 'careerHistory' | 'currentYear' | 'currentJobId'>, knownJobs: readonly JobData[]): number {
  return (state.careerHistory ?? []).reduce((highest, row) => {
    if (row.rankTier <= highest) return highest;
    const job = knownJobs.find(j => j.id === row.jobId);
    return job && documentedCareerRowMatches(state, row, job) ? Math.max(highest, row.rankTier) : highest;
  }, 0);
}

/**
 * Detects the highest unsworn band threshold crossed when advancing from previousTier
 * to targetTier. Handles skipped-tier promotions, direct high-tier commissions, and offers.
 * Returns null if no unsworn band threshold is crossed.
 */
export function detectCrossedBandThreshold(
  previousTier: number,
  targetTier: number,
  swornBandCharters?: SwornBandChartersMap | null
): BandThresholdTier | null {
  // A genuine higher charter consumes every lower skipped threshold; later
  // demotion/reappointment must not resolve them retroactively (even when an
  // older era's catalog is no longer loaded after save/reload).
  const swornFloor = BAND_THRESHOLD_TIERS.reduce<number>((highest, tier) => {
    const charter = swornBandCharters?.[tier];
    return charter?.bandTier === tier && typeof charter.choiceId === 'string' && charter.choiceId.length > 0 &&
      typeof charter.title === 'string' && charter.title.length > 0 ? Math.max(highest, tier) : highest;
  }, 0);
  const prev = Math.max(0, Math.floor(previousTier), swornFloor);
  const next = Math.max(0, Math.floor(targetTier));
  if (next < 6 || next <= prev) return null;

  if (next >= 15 && prev < 15 && !swornBandCharters?.[15]) {
    return 15;
  }
  if (next >= 14 && prev < 14 && !swornBandCharters?.[14]) {
    return 14;
  }
  if (next >= 6 && prev < 6 && !swornBandCharters?.[6]) {
    return 6;
  }
  return null;
}

/**
 * Builds the track-authentic band-threshold dilemma for any of the 15 combinations of
 * Band Threshold (Tier 6, 14, 15) × Career Track (military, senate, force, syndicate, civilian).
 */
export function buildBandThresholdDilemmaForTrack(
  thresholdTier: BandThresholdTier,
  trackId: PromotionTrackId,
  targetJob: JobData,
  state: Pick<CharacterState, 'forceAlignment' | 'factionId'>
): PromotionDilemma {
  const darkLeaning = (state.forceAlignment ?? 0) <= -20;
  const meta = BAND_THRESHOLD_META[thresholdTier];

  if (thresholdTier === 6) {
    return buildTier6TrackDilemma(trackId, targetJob, darkLeaning, meta);
  }
  if (thresholdTier === 14) {
    return buildTier14TrackDilemma(trackId, targetJob, darkLeaning, meta);
  }
  return buildTier15TrackDilemma(trackId, targetJob, darkLeaning, meta);
}
