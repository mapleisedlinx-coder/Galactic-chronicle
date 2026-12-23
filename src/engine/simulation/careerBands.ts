export type CareerBandId = 'local' | 'preserve' | 'threshold' | 'supremacy';

export interface CareerBandDescriptor {
  id: CareerBandId;
  label: string;
  shortLabel: string;
  tierRange: string;
  minTier: number;
  maxTier: number;
  summary: string;
  authorityNote: string;
  perkSummary: string;
  nextBandLabel: string | null;
  thresholdTier: 6 | 14 | 15 | null;
  textClass: string;
  borderClass: string;
  bgClass: string;
}

export const CAREER_BANDS: readonly CareerBandDescriptor[] = [
  {
    id: 'local',
    label: 'Local Service',
    shortLabel: 'Local',
    tierRange: 'Tiers 1–5',
    minTier: 1,
    maxTier: 5,
    summary: 'Front-line roles, planetary billets, and early specialist commissions.',
    authorityNote: '0% Galactic Impact · Shapes local pay, skills, and standing',
    perkSummary: '1–2 yr step pacing · Duty minigames · Planetary charters at Tier 3',
    nextBandLabel: 'Faction Preservation (Tier 6)',
    thresholdTier: null,
    textClass: 'text-[#CBD5E1]',
    borderClass: 'border-[#334155]',
    bgClass: 'bg-[#111824]',
  },
  {
    id: 'preserve',
    label: 'Faction Preservation',
    shortLabel: 'Preserve',
    tierRange: 'Tiers 6–13',
    minTier: 6,
    maxTier: 13,
    summary: 'Sector command, senior ministries, and high-command leadership.',
    authorityNote: '0% Galactic Impact · Prevents faction collapse & unlocks cabinet slots',
    perkSummary: '2–3 yr step pacing · Preserve Faction Order · Council seats & High Command',
    nextBandLabel: 'Threshold of Supremacy (Tier 14)',
    thresholdTier: 6,
    textClass: 'text-[#7DD3FC]',
    borderClass: 'border-[#255270]',
    bgClass: 'bg-[#0E1B28]',
  },
  {
    id: 'threshold',
    label: 'Threshold of Supremacy',
    shortLabel: 'Threshold',
    tierRange: 'Tier 14',
    minTier: 14,
    maxTier: 14,
    summary: 'The final step before true sovereignty — regional decisions bend sector warfronts.',
    authorityNote: '25% Galactic Impact · First galactic-scale influence',
    perkSummary: '3 yr mandate · +3%/yr aligned sway · One promotion from Sovereign Seat',
    nextBandLabel: 'True Supremacy (Tier 15)',
    thresholdTier: 14,
    textClass: 'text-[#F4D18C]',
    borderClass: 'border-[#6E5425]',
    bgClass: 'bg-[#1A150D]',
  },
  {
    id: 'supremacy',
    label: 'True Supremacy',
    shortLabel: 'Supremacy',
    tierRange: 'Tiers 15–20',
    minTier: 15,
    maxTier: 20,
    summary: 'Sovereign rule over factions, treaties, canon divergence, and dynasty legacy.',
    authorityNote: '45–100% Galactic Impact · Full canon override & live Galaxy Reactions',
    perkSummary: 'Throne stipends · +1 to +2 bonus AP/yr · Heir titles & Tier 5–12 starting floor',
    nextBandLabel: null,
    thresholdTier: 15,
    textClass: 'text-[#FDE68A]',
    borderClass: 'border-[#E0A43E]/60',
    bgClass: 'bg-[#211A0E]',
  },
] as const;

export function getCareerBandForTier(tier: number): CareerBandDescriptor {
  const safeTier = Number.isFinite(tier) ? Math.max(0, Math.min(20, Math.floor(tier))) : 0;
  if (safeTier >= 15) return CAREER_BANDS[3];
  if (safeTier === 14) return CAREER_BANDS[2];
  if (safeTier >= 6) return CAREER_BANDS[1];
  return CAREER_BANDS[0];
}

export function getBandThresholdCrossed(fromTier: number, toTier: number): 6 | 14 | 15 | null {
  if (toTier >= 15 && fromTier < 15) return 15;
  if (toTier >= 14 && fromTier < 14) return 14;
  if (toTier >= 6 && fromTier < 6) return 6;
  return null;
}

export function getTierBandBadgeText(tier: number): string {
  const band = getCareerBandForTier(tier);
  return `T${Math.max(1, Math.min(20, Math.floor(tier || 1)))} · ${band.shortLabel}`;
}
