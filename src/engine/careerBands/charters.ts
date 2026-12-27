import { clampInteger as clamp } from '../limits';
import type {
  BandCharterPassiveEffects,
  BandThresholdTier,
  CharacterState,
  PromotionDilemmaChoice,
  PromotionTrackId,
  SwornBandCharter,
  SwornBandChartersMap,
} from '../types';
import { BAND_THRESHOLD_TIERS, BAND_THRESHOLD_META } from './thresholds';

export function buildSwornBandCharterRecord(
  bandTier: BandThresholdTier,
  trackId: PromotionTrackId,
  choice: PromotionDilemmaChoice,
  jobTitle: string,
  factionId: string,
  swornYear: number
): SwornBandCharter {
  const meta = BAND_THRESHOLD_META[bandTier];
  return {
    bandTier,
    trackId,
    choiceId: choice.id,
    title: choice.charterTitle ?? choice.label,
    stanceLabel: choice.label,
    bandLabel: meta.name,
    passiveSummary: choice.charterPassiveSummary ?? choice.upsideSummary,
    stabilityDelta: choice.stabilityDelta ?? 0,
    hegemonyDelta: choice.hegemonyDelta ?? 0,
    swornYear,
    jobTitle,
    factionId,
    effects: { ...(choice.charterEffects ?? {}) },
  };
}

/**
 * Marks any lower skipped bands as resolved implicitly only when appropriate,
 * and persists the newly sworn charter for the crossed band threshold.
 */
export function recordSwornBandCharter(
  existing: SwornBandChartersMap | undefined,
  charter: SwornBandCharter
): SwornBandChartersMap {
  return {
    ...(existing ?? {}),
    [charter.bandTier]: charter,
  };
}

export function readSwornBandCharters(raw: unknown): SwornBandChartersMap | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const obj = raw as Record<string, unknown>;
  const out: SwornBandChartersMap = {};
  let count = 0;

  for (const tier of BAND_THRESHOLD_TIERS) {
    const entry = obj[String(tier)];
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) continue;
    const rec = entry as Record<string, unknown>;
    if (typeof rec.choiceId !== 'string' || typeof rec.title !== 'string') continue;
    const validTrack =
      rec.trackId === 'military' ||
      rec.trackId === 'senate' ||
      rec.trackId === 'force' ||
      rec.trackId === 'syndicate' ||
      rec.trackId === 'civilian'
        ? rec.trackId
        : 'civilian';
    const rawEffects =
      rec.effects && typeof rec.effects === 'object' && !Array.isArray(rec.effects)
        ? (rec.effects as Record<string, unknown>)
        : {};
    const effects: BandCharterPassiveEffects = {
      annualStabilityDelta:
        typeof rawEffects.annualStabilityDelta === 'number'
          ? clamp(rawEffects.annualStabilityDelta, -10, 10)
          : undefined,
      annualRepDelta:
        typeof rawEffects.annualRepDelta === 'number'
          ? clamp(rawEffects.annualRepDelta, -10, 10)
          : undefined,
      annualStipendBonusPct:
        typeof rawEffects.annualStipendBonusPct === 'number'
          ? clamp(rawEffects.annualStipendBonusPct, 0, 50)
          : undefined,
      meritGainBonusPct:
        typeof rawEffects.meritGainBonusPct === 'number'
          ? clamp(rawEffects.meritGainBonusPct, 0, 50)
          : undefined,
      annualHeatDelta:
        typeof rawEffects.annualHeatDelta === 'number'
          ? clamp(rawEffects.annualHeatDelta, -10, 10)
          : undefined,
    };

    out[tier] = {
      bandTier: tier,
      trackId: validTrack,
      choiceId: rec.choiceId,
      title: rec.title,
      stanceLabel: typeof rec.stanceLabel === 'string' ? rec.stanceLabel : rec.title,
      bandLabel:
        typeof rec.bandLabel === 'string' ? rec.bandLabel : BAND_THRESHOLD_META[tier].name,
      passiveSummary: typeof rec.passiveSummary === 'string' ? rec.passiveSummary : '',
      stabilityDelta: typeof rec.stabilityDelta === 'number' ? rec.stabilityDelta : 0,
      hegemonyDelta: typeof rec.hegemonyDelta === 'number' ? rec.hegemonyDelta : 0,
      swornYear: typeof rec.swornYear === 'number' ? rec.swornYear : 0,
      jobTitle: typeof rec.jobTitle === 'string' ? rec.jobTitle : '',
      factionId: typeof rec.factionId === 'string' ? rec.factionId : '',
      effects,
    };
    count += 1;
  }

  return count > 0 ? out : undefined;
}

export function getSwornBandChartersList(
  state: Pick<CharacterState, 'swornBandCharters'>
): SwornBandCharter[] {
  const map = state.swornBandCharters;
  if (!map) return [];
  const ordered: SwornBandCharter[] = [];
  for (const tier of [15, 14, 6] as const) {
    const charter = map[tier];
    if (charter) ordered.push(charter);
  }
  return ordered;
}

export interface AggregatedBandCharterEffects {
  annualStabilityDelta: number;
  annualRepDelta: number;
  annualStipendBonusPct: number;
  meritGainBonusPct: number;
  annualHeatDelta: number;
  activeCount: number;
}

export function computeBandCharterAnnualEffects(
  state: Pick<CharacterState, 'swornBandCharters'>
): AggregatedBandCharterEffects {
  const list = getSwornBandChartersList(state);
  let annualStabilityDelta = 0;
  let annualRepDelta = 0;
  let annualStipendBonusPct = 0;
  let meritGainBonusPct = 0;
  let annualHeatDelta = 0;

  for (const charter of list) {
    annualStabilityDelta += charter.effects.annualStabilityDelta ?? 0;
    annualRepDelta += charter.effects.annualRepDelta ?? 0;
    annualStipendBonusPct += charter.effects.annualStipendBonusPct ?? 0;
    meritGainBonusPct += charter.effects.meritGainBonusPct ?? 0;
    annualHeatDelta += charter.effects.annualHeatDelta ?? 0;
  }

  return {
    annualStabilityDelta: clamp(annualStabilityDelta, -8, 12),
    annualRepDelta: clamp(annualRepDelta, -8, 10),
    annualStipendBonusPct: clamp(annualStipendBonusPct, 0, 45),
    meritGainBonusPct: clamp(meritGainBonusPct, 0, 40),
    annualHeatDelta: clamp(annualHeatDelta, -10, 8),
    activeCount: list.length,
  };
}
