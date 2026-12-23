import { getJobArchetype } from '../catalogIndex';
import { clamp } from '../enginePrimitives';
import type {
  CharacterState,
  JobData,
  PromotionDilemma,
  PromotionDilemmaChoice,
  PromotionTrackId,
} from '../types';
import { isUnderworldFaction } from '../underworldSmuggling';
import { isPoliticalJob } from './politicalActions';

export interface PromotionTrackProfile {
  id: PromotionTrackId;
  label: string;
  shortLabel: string;
  accentTextClass: string;
  accentButtonClass: string;
  primaryStatLabel: string;
  summary: string;
  signingBonusMult: number;
  meritCarryCapPct: number;
  standingLabels: readonly [string, string, string, string, string];
}

export interface TrackCommendationDef {
  title: string;
  stipend: number;
  bonus: number;
  bonusType: 'all_checks' | 'combat_check' | 'diplomacy_check' | 'intellect_check';
  summary: string;
}

export const PROMOTION_TRACK_PROFILES: Record<PromotionTrackId, PromotionTrackProfile> = {
  military: {
    id: 'military',
    label: 'Military Command Track',
    shortLabel: 'Military',
    accentTextClass: 'text-[#E0A43E]',
    accentButtonClass: 'bg-[#E0A43E] text-[#090D12] hover:bg-[#EBBA61]',
    primaryStatLabel: 'Combat & Command Merit',
    summary: 'Campaign readiness, combat prowess, and sustained operational merit drive command billets.',
    signingBonusMult: 1.0,
    meritCarryCapPct: 0.2,
    standingLabels: ['Recruit', 'Dependable', 'Decorated', 'Line Commander', 'War Exemplar'],
  },
  senate: {
    id: 'senate',
    label: 'Senate Coalition Track',
    shortLabel: 'Senate',
    accentTextClass: 'text-[#38BDF8]',
    accentButtonClass: 'bg-[#38BDF8] text-[#090D12] hover:bg-[#7DD3FC]',
    primaryStatLabel: 'Charisma & Coalition Standing',
    summary: 'Coalition trust, political backing, and floor leverage move bills and shorten wait times.',
    signingBonusMult: 1.15,
    meritCarryCapPct: 0.2,
    standingLabels: ['Aide', 'Coalition Voice', 'Floor Broker', 'Whip Contender', 'Chancellor Pillar'],
  },
  force: {
    id: 'force',
    label: 'Force Order Track',
    shortLabel: 'Force Order',
    accentTextClass: 'text-[#7DD3FC]',
    accentButtonClass: 'bg-[#38BDF8] text-[#090D12] hover:bg-[#7DD3FC]',
    primaryStatLabel: 'Force Attunement & Trials',
    summary: 'Attunement depth, discipline, and completed trials matter far more than calendar years.',
    signingBonusMult: 0.95,
    meritCarryCapPct: 0.25,
    standingLabels: ['Initiate', 'Attuned', 'Disciplined', 'Trial-Tested', 'Order Luminary'],
  },
  syndicate: {
    id: 'syndicate',
    label: 'Syndicate Leverage Track',
    shortLabel: 'Syndicate',
    accentTextClass: 'text-[#4EBA87]',
    accentButtonClass: 'bg-[#4EBA87] text-[#090D12] hover:bg-[#6EE7B7]',
    primaryStatLabel: 'Smuggling Lanes & Leverage',
    summary: 'Controlled smuggling corridors and high-stakes tribute replace bureaucratic waiting.',
    signingBonusMult: 1.3,
    meritCarryCapPct: 0.2,
    standingLabels: ['Runner', 'Street-Proven', 'Made Operator', 'Underboss', 'Kingpin Legend'],
  },
  civilian: {
    id: 'civilian',
    label: 'Civilian Craft Track',
    shortLabel: 'Civilian',
    accentTextClass: 'text-[#CBD5E1]',
    accentButtonClass: 'bg-[#E0A43E] text-[#090D12] hover:bg-[#EBBA61]',
    primaryStatLabel: 'Intellect & Guild Standing',
    summary: 'Consistent craft excellence, guild standing, and steady years unlock senior charters.',
    signingBonusMult: 1.0,
    meritCarryCapPct: 0.15,
    standingLabels: ['Apprentice', 'Reliable', 'Senior Specialist', 'Guild Fellow', 'Sector Laureate'],
  },
};

export function resolvePromotionTrack(job: JobData): PromotionTrackId {
  const arch = getJobArchetype(job);
  if (isUnderworldFaction(job.faction) || arch === 'underworld_bounty') {
    return 'syndicate';
  }
  if (job.requirements.force.requiredSensitive || arch === 'force_order') {
    return 'force';
  }
  if (isPoliticalJob(job) || arch === 'politics_intel') {
    return 'senate';
  }
  if (arch === 'pilot_navy' || arch === 'military_combat' || arch === 'military_trooper' || arch === 'droid_combat') {
    return 'military';
  }
  return 'civilian';
}

export function getPromotionTrackProfile(trackId: PromotionTrackId): PromotionTrackProfile {
  return PROMOTION_TRACK_PROFILES[trackId] ?? PROMOTION_TRACK_PROFILES.civilian;
}

export function getTrackStandingLabel(
  merit: number,
  yearsInJob: number,
  trackId: PromotionTrackId = 'civilian'
): { label: string; colorClass: string } {
  const score = merit + yearsInJob * 4;
  // Preserve legacy civilian standing labels verbatim for backwards compatibility
  if (trackId === 'civilian') {
    if (score >= 100) return { label: 'Corps Exemplar', colorClass: 'text-[#4EBA87]' };
    if (score >= 70) return { label: 'Distinguished', colorClass: 'text-[#7DD3FC]' };
    if (score >= 40) return { label: 'Commended', colorClass: 'text-[#E0A43E]' };
    if (score >= 15) return { label: 'Reliable', colorClass: 'text-[#CBD5E1]' };
    return { label: 'Probationary', colorClass: 'text-[#94A3B8]' };
  }
  const labels = getPromotionTrackProfile(trackId).standingLabels;
  if (score >= 100) return { label: labels[4], colorClass: 'text-[#4EBA87]' };
  if (score >= 70) return { label: labels[3], colorClass: 'text-[#7DD3FC]' };
  if (score >= 40) return { label: labels[2], colorClass: 'text-[#E0A43E]' };
  if (score >= 15) return { label: labels[1], colorClass: 'text-[#CBD5E1]' };
  return { label: labels[0], colorClass: 'text-[#94A3B8]' };
}

function tierPick(targetTier: number, table: [number, number, number, number, number, number, number]): number {
  if (targetTier >= 13) return table[6];
  if (targetTier >= 11) return table[5];
  if (targetTier >= 9) return table[4];
  if (targetTier >= 7) return table[3];
  if (targetTier >= 5) return table[2];
  if (targetTier >= 3) return table[1];
  return table[0];
}

export function getTrackTenureAndMeritTargets(
  trackId: PromotionTrackId,
  targetTier: number,
  currentJob: JobData,
  targetJob: JobData,
  state: CharacterState
): {
  tierTenureFloor: number;
  baseRequiredMerit: number;
  tierRepFloor: number;
  primaryStat: 'intellect' | 'combat' | 'charisma';
  extraTenureDiscount: number;
  trackNote: string;
} {
  const isJediYounglingToPadawan =
    currentJob.faction === 'jedi_order' &&
    currentJob.rankTier === 1 &&
    targetTier === 2 &&
    /padawan|journeyer/i.test(targetJob.title);

  if (isJediYounglingToPadawan) {
    return {
      tierTenureFloor: 1,
      baseRequiredMerit: 0,
      tierRepFloor: -100,
      primaryStat: 'intellect',
      extraTenureDiscount: 0,
      trackNote: 'Initiate Trials ready for Padawan pairing after 1 year.',
    };
  }

  switch (trackId) {
    case 'military': {
      const combatEdge = state.stats.combat >= 75 && (state.factionRep[currentJob.faction] ?? 0) >= 40 ? 1 : 0;
      return {
        tierTenureFloor: tierPick(targetTier, [3, 3, 4, 5, 7, 9, 11]),
        baseRequiredMerit: tierPick(targetTier, [0, 20, 40, 55, 70, 85, 95]),
        tierRepFloor: tierPick(targetTier, [-100, 15, 28, 42, 55, 65, 65]),
        primaryStat: 'combat',
        extraTenureDiscount: combatEdge,
        trackNote: combatEdge
          ? 'Combat Mastery trimmed 1 year off your command billet wait.'
          : 'Run combat & field ops to build Duty Merit and shorten tenure.',
      };
    }
    case 'senate': {
      const charismaEdge = state.stats.charisma >= 75 ? 1 : 0;
      return {
        tierTenureFloor: tierPick(targetTier, [3, 4, 4, 5, 6, 8, 10]),
        baseRequiredMerit: tierPick(targetTier, [0, 20, 35, 50, 65, 80, 90]),
        tierRepFloor: tierPick(targetTier, [-100, 18, 32, 46, 60, 70, 70]),
        primaryStat: 'charisma',
        extraTenureDiscount: charismaEdge,
        trackNote: charismaEdge
          ? 'High Charisma (75+) trimmed 1 year off Senate review.'
          : 'Coalition standing & Charisma (75+) carry more weight than raw wait time.',
      };
    }
    case 'force': {
      const completedTrials = state.forcePathState?.completedJediTrialIds?.length ?? 0;
      const trialEdge = completedTrials >= 1 || state.forceLevel >= 65 ? 1 : 0;
      return {
        tierTenureFloor: tierPick(targetTier, [1, 2, 3, 5, 6, 8, 10]),
        baseRequiredMerit: tierPick(targetTier, [0, 15, 30, 45, 60, 75, 85]),
        tierRepFloor: tierPick(targetTier, [-100, 12, 24, 36, 48, 58, 58]),
        primaryStat: 'intellect',
        extraTenureDiscount: trialEdge,
        trackNote: trialEdge
          ? 'Force Trials & deep attunement accelerated your Order elevation (-1 yr).'
          : 'Deepen Force attunement or pass trials to advance with minimal waiting.',
      };
    }
    case 'syndicate': {
      const heatSafeEdge = (state.galactic_heat ?? 0) <= 25 && (state.underworldNetwork?.routesControlledCount ?? 0) >= 1 ? 1 : 0;
      return {
        tierTenureFloor: tierPick(targetTier, [2, 2, 3, 4, 6, 8, 10]),
        baseRequiredMerit: tierPick(targetTier, [0, 18, 36, 50, 65, 80, 90]),
        tierRepFloor: tierPick(targetTier, [-100, 12, 22, 34, 48, 58, 58]),
        primaryStat: 'combat',
        extraTenureDiscount: heatSafeEdge,
        trackNote: heatSafeEdge
          ? 'Clean routes and low heat gave you a fast-track Syndicate vouch (-1 yr).'
          : 'Control smuggling lanes to slash both Merit and wait requirements.',
      };
    }
    case 'civilian':
    default: {
      const arch = getJobArchetype(targetJob);
      return {
        tierTenureFloor: tierPick(targetTier, [3, 3, 4, 6, 7, 9, 12]),
        baseRequiredMerit: tierPick(targetTier, [0, 20, 40, 55, 70, 85, 95]),
        tierRepFloor: tierPick(targetTier, [-100, 15, 28, 42, 55, 65, 65]),
        primaryStat: arch === 'artisan_merchant' ? 'charisma' : 'intellect',
        extraTenureDiscount: 0,
        trackNote: 'Sustained service record and guild standing earn steady advancement.',
      };
    }
  }
}

export function getTrackSigningBonus(trackId: PromotionTrackId, nextJob: JobData): number {
  const tierFactor = 0.35 + clamp(nextJob.rankTier, 1, 20) * 0.08;
  const mult = getPromotionTrackProfile(trackId).signingBonusMult;
  return Math.max(500, Math.round((nextJob.salary * tierFactor * mult) / 50) * 50);
}

const COMMENDATION_TABLE: Record<
  PromotionTrackId,
  Record<number, { title: string; stipend: number; bonus: number; bonusType: TrackCommendationDef['bonusType'] }>
> = {
  military: {
    3: { title: 'Officer’s Tactical Warrant', stipend: 700, bonus: 3, bonusType: 'combat_check' },
    5: { title: 'Sector Command Baton', stipend: 1600, bonus: 5, bonusType: 'combat_check' },
    7: { title: 'Oversector War-Chest Charter', stipend: 3000, bonus: 7, bonusType: 'all_checks' },
    9: { title: 'Grand Armada Marshal Scepter', stipend: 4800, bonus: 9, bonusType: 'all_checks' },
    10: { title: 'Supreme Fleet Sovereign Crest', stipend: 6800, bonus: 12, bonusType: 'all_checks' },
    11: { title: 'High Command Armada Seal', stipend: 7800, bonus: 13, bonusType: 'all_checks' },
    12: { title: 'Mythic War-Fleet Mantle', stipend: 8800, bonus: 14, bonusType: 'all_checks' },
    15: { title: 'Eternal Armada Mandate', stipend: 12500, bonus: 18, bonusType: 'all_checks' },
    20: { title: 'Cosmic Fleet Sovereign Regalia', stipend: 21500, bonus: 24, bonusType: 'all_checks' },
  },
  senate: {
    3: { title: 'Subcommittee Charter Seal', stipend: 750, bonus: 3, bonusType: 'diplomacy_check' },
    5: { title: 'Senatorial Immunity Signet', stipend: 1750, bonus: 5, bonusType: 'diplomacy_check' },
    7: { title: 'Coalition Whip Mandate', stipend: 3200, bonus: 7, bonusType: 'all_checks' },
    9: { title: 'Chancellor’s Laurel & Treasury Key', stipend: 5000, bonus: 9, bonusType: 'all_checks' },
    10: { title: 'Grand Republic Sovereign Charter', stipend: 7000, bonus: 12, bonusType: 'all_checks' },
    11: { title: 'Supreme Legislative Seal', stipend: 8000, bonus: 13, bonusType: 'all_checks' },
    12: { title: 'Core-World Regency Charter', stipend: 9000, bonus: 14, bonusType: 'all_checks' },
    15: { title: 'Eternal Concordat Regalia', stipend: 12800, bonus: 18, bonusType: 'all_checks' },
    20: { title: 'Galactic Assembly Sovereign Seal', stipend: 22000, bonus: 24, bonusType: 'all_checks' },
  },
  force: {
    3: { title: 'Kyber Discipline Token', stipend: 500, bonus: 4, bonusType: 'all_checks' },
    5: { title: 'Trial-Master’s Focus Signet', stipend: 1250, bonus: 6, bonusType: 'all_checks' },
    7: { title: 'Holocron Keeper’s Seal', stipend: 2500, bonus: 8, bonusType: 'all_checks' },
    9: { title: 'High Council Seat Medallion', stipend: 4200, bonus: 10, bonusType: 'all_checks' },
    10: { title: 'Living Force Sovereign Mantle', stipend: 6200, bonus: 13, bonusType: 'all_checks' },
    11: { title: 'Ancient Order Sanctum Key', stipend: 7200, bonus: 14, bonusType: 'all_checks' },
    12: { title: 'Apex Force Conclave Holocron', stipend: 8400, bonus: 15, bonusType: 'all_checks' },
    15: { title: 'Transcendent Order Crown', stipend: 12000, bonus: 19, bonusType: 'all_checks' },
    20: { title: 'Eternal Force Sovereign Reliquary', stipend: 21000, bonus: 25, bonusType: 'all_checks' },
  },
  syndicate: {
    3: { title: 'Crew Boss Signet Ring', stipend: 900, bonus: 3, bonusType: 'combat_check' },
    5: { title: 'Smuggler’s Ledger Seal', stipend: 2100, bonus: 5, bonusType: 'diplomacy_check' },
    7: { title: 'Sector Cartel Tribute Charter', stipend: 3600, bonus: 7, bonusType: 'all_checks' },
    9: { title: 'Shadow Vigo Vault Key', stipend: 5400, bonus: 9, bonusType: 'all_checks' },
    10: { title: 'Syndicate Kingpin Crown', stipend: 7600, bonus: 12, bonusType: 'all_checks' },
    11: { title: 'Rim-Wide Black-Market Seal', stipend: 8600, bonus: 13, bonusType: 'all_checks' },
    12: { title: 'Underlord Sovereign Ledger', stipend: 9800, bonus: 14, bonusType: 'all_checks' },
    15: { title: 'Eternal Cartel Hegemony Ring', stipend: 13600, bonus: 18, bonusType: 'all_checks' },
    20: { title: 'Galactic Shadow Sovereign Crest', stipend: 23000, bonus: 24, bonusType: 'all_checks' },
  },
  civilian: {
    3: { title: 'Senior Guild License', stipend: 600, bonus: 3, bonusType: 'intellect_check' },
    5: { title: 'Director’s Charter Seal', stipend: 1400, bonus: 5, bonusType: 'intellect_check' },
    7: { title: 'Core-World Fellowship Medallion', stipend: 2800, bonus: 7, bonusType: 'all_checks' },
    9: { title: 'Grand Consortium Scepter', stipend: 4500, bonus: 9, bonusType: 'all_checks' },
    10: { title: 'Apex Sector Laureate Regalia', stipend: 6500, bonus: 12, bonusType: 'all_checks' },
    11: { title: 'Supreme Industry Charter', stipend: 7500, bonus: 13, bonusType: 'all_checks' },
    12: { title: 'Galactic Guild Sovereign Mantle', stipend: 8500, bonus: 14, bonusType: 'all_checks' },
    15: { title: 'Eternal Civic Laureate Crown', stipend: 12000, bonus: 18, bonusType: 'all_checks' },
    20: { title: 'Tier XX Cosmic Charter Regalia', stipend: 21000, bonus: 24, bonusType: 'all_checks' },
  },
};

export function getTrackCommendation(
  trackId: PromotionTrackId,
  targetTier: number
): TrackCommendationDef | null {
  const def = COMMENDATION_TABLE[trackId]?.[targetTier];
  if (!def) return null;
  const checkLabel =
    def.bonusType === 'combat_check'
      ? 'Combat Checks'
      : def.bonusType === 'diplomacy_check'
        ? 'Diplomacy & Charisma Checks'
        : def.bonusType === 'intellect_check'
          ? 'Intellect Checks'
          : 'All Stat & Command Checks';
  return {
    ...def,
    summary: `+${def.stipend.toLocaleString()} cr/yr stipend · +${def.bonus} ${checkLabel}`,
  };
}

export function getTrackBaseStatGains(
  trackId: PromotionTrackId,
  targetTier: number,
  forceSensitive: boolean
): { intellect: number; combat: number; charisma: number; forceLevel: number; morale: number } {
  const core = targetTier >= 16 ? 6 : targetTier >= 8 ? 5 : targetTier >= 5 ? 4 : 3;
  const morale = 10 + targetTier;
  switch (trackId) {
    case 'military':
      return {
        intellect: Math.max(1, core - 1),
        combat: core + 2,
        charisma: Math.max(1, core - 1),
        forceLevel: forceSensitive ? Math.ceil(core * 0.5) : 0,
        morale,
      };
    case 'senate':
      return {
        intellect: core,
        combat: Math.max(0, core - 2),
        charisma: core + 2,
        forceLevel: forceSensitive ? Math.ceil(core * 0.5) : 0,
        morale,
      };
    case 'force':
      return {
        intellect: core + 1,
        combat: core,
        charisma: Math.max(1, core - 1),
        forceLevel: forceSensitive ? core + 3 : 0,
        morale: morale + 2,
      };
    case 'syndicate':
      return {
        intellect: core,
        combat: core + 1,
        charisma: core + 1,
        forceLevel: forceSensitive ? Math.ceil(core * 0.4) : 0,
        morale,
      };
    case 'civilian':
    default:
      return {
        intellect: core + 1,
        combat: Math.max(1, core - 1),
        charisma: core,
        forceLevel: forceSensitive ? Math.ceil(core * 0.6) : 0,
        morale,
      };
  }
}

export function getTrackUnlockedDutySummary(trackId: PromotionTrackId, targetTier: number): string {
  if (trackId === 'military') {
    if (targetTier >= 15) return 'True Supremacy armada command, live Galaxy Reactions & +AP capacity';
    if (targetTier === 14) return 'Threshold of Supremacy — 25% Galactic Impact & strategic warfront orders';
    if (targetTier >= 6) return 'Faction Preservation war-room, sector fleets & collapse resistance';
    if (targetTier >= 3) return 'Squad-level combat operations & garrison warrants';
    return 'Front-line patrol assignments & combat commendations';
  }
  if (trackId === 'senate') {
    if (targetTier >= 15) return 'True Supremacy executive decrees, Treasury Grant & +AP capacity';
    if (targetTier === 14) return 'Threshold of Supremacy — 25% Galactic Impact & constitutional mandate';
    if (targetTier >= 6) return 'Faction Preservation voting blocs, cabinet seats & immunity';
    if (targetTier >= 3) return 'Subcommittee drafting, patronage & lobbying power';
    return 'Legislative aide briefs & coalition outreach';
  }
  if (trackId === 'force') {
    if (targetTier >= 15) return 'True Supremacy Order sovereignty, Sanctum tithes & +AP capacity';
    if (targetTier === 14) return 'Threshold of Supremacy — 25% Galactic Impact & Order-wide sway';
    if (targetTier >= 6) return 'Faction Preservation mastery, apprentice training & high trials';
    if (targetTier >= 3) return 'Solo Order missions & deeper Force technique study';
    return 'Attunement mentorship & temple/sanctum studies';
  }
  if (trackId === 'syndicate') {
    if (targetTier >= 15) return 'True Supremacy cartel hegemony, Vault tribute & +AP capacity';
    if (targetTier === 14) return 'Threshold of Supremacy — 25% Galactic Impact & Rim-wide leverage';
    if (targetTier >= 6) return 'Faction Preservation smuggling corridors & shadow front control';
    if (targetTier >= 3) return 'Protected routes & crew intimidation cuts';
    return 'Underworld runs, spice contracts & fence access';
  }
  if (targetTier >= 15) return 'True Supremacy consortium sovereignty, dividends & +AP capacity';
  if (targetTier === 14) return 'Threshold of Supremacy — 25% Galactic Impact & sector charters';
  if (targetTier >= 6) return 'Faction Preservation director budgets & executive protection';
  if (targetTier >= 3) return 'Licensed specialist contracts & guild voting weight';
  return 'Expanded guild commissions & steady stipends';
}

export function formatStatGainSummary(gains: {
  intellect: number;
  combat: number;
  charisma: number;
  forceLevel: number;
  morale: number;
}): string {
  const parts: string[] = [];
  if (gains.combat > 0) parts.push(`+${gains.combat} CMB`);
  if (gains.intellect > 0) parts.push(`+${gains.intellect} INT`);
  if (gains.charisma > 0) parts.push(`+${gains.charisma} CHR`);
  if (gains.forceLevel > 0) parts.push(`+${gains.forceLevel} FRC`);
  parts.push(`+${gains.morale} Morale`);
  return parts.join(', ');
}

export function buildTrackPerks(
  trackId: PromotionTrackId,
  targetTier: number,
  salaryRaise: number,
  commendation: TrackCommendationDef | null,
  unlockedDutySummary: string,
  newlyUnlockedDirectivesCount: number
): string[] {
  const perks: string[] = [];
  if (salaryRaise > 0) {
    perks.push(`+${salaryRaise.toLocaleString()} cr/yr pay jump`);
  }
  perks.push(unlockedDutySummary);
  if (newlyUnlockedDirectivesCount > 0) {
    perks.push(
      `+${newlyUnlockedDirectivesCount} new galactic command directive${newlyUnlockedDirectivesCount === 1 ? '' : 's'}`
    );
  }
  if (commendation) {
    perks.push(`${commendation.title} (${commendation.summary})`);
  } else if (trackId === 'syndicate' && targetTier >= 2) {
    perks.push('Higher syndicate signing cut on promotion');
  } else if (trackId === 'force' && targetTier >= 2) {
    perks.push('Accelerated Force attunement growth each year');
  }
  return perks;
}

function buildBandThresholdDilemma(
  thresholdTier: 6 | 14 | 15,
  trackId: PromotionTrackId,
  targetJob: JobData,
  darkLeaning: boolean
): PromotionDilemma {
  const trackWords: Record<PromotionTrackId, { seat: string; base: string }> = {
    military: { seat: 'Fleet & Theater Command', base: 'warfront' },
    senate: { seat: 'Chancellery & Senate Floor', base: 'chamber' },
    force: { seat: 'High Sanctum & Order Council', base: 'order' },
    syndicate: { seat: 'Outer Rim Cartel Table', base: 'syndicate' },
    civilian: { seat: 'Consortium Directorate', base: 'guild' },
  };
  const tw = trackWords[trackId];

  if (thresholdTier === 6) {
    return {
      id: `dilemma_band6_${trackId}_${targetJob.id}`,
      trackId,
      bandThresholdTier: 6,
      bandLabel: 'Band Transition · Faction Preservation (Tier VI)',
      title: `Preservation Charter — ${tw.seat}`,
      prompt: `Entering Tier VI promotes you into Faction Preservation as ${targetJob.title}. You can now shield your faction from collapse. How do you anchor your new authority?`,
      choices: [
        {
          id: `b6_${trackId}_fortify`,
          label: 'Fortify Institutional Continuity',
          tagline: 'Build loyal reserves that outlast crises',
          upsideSummary: '+8 Standing · +6 Morale · +15% merit seed',
          tradeoffSummary: 'Standard signing stipend',
          isDefault: true,
          signingBonusMult: 1.0,
          statDeltas: { intellect: 2, charisma: 2, morale: 6 },
          repDelta: 8,
          meritSeedPct: 0.15,
          chronicleNote: `Entered Faction Preservation (${targetJob.title}) by anchoring durable reserves and loyal command staff.`,
        },
        {
          id: `b6_${trackId}_warchest`,
          label: 'Levy an Emergency War Chest',
          tagline: 'Fund preservation orders with early credits',
          upsideSummary: '+35% Signing Bonus · +10% merit seed',
          tradeoffSummary: '+6 Scrutiny/Heat from aggressive levies',
          signingBonusMult: 1.35,
          statDeltas: { charisma: 2, morale: 3 },
          repDelta: 2,
          heatDelta: 6,
          meritSeedPct: 0.1,
          chronicleNote: `Entered Faction Preservation by raising a rapid-response reserve fund.`,
        },
        {
          id: `b6_${trackId}_purge`,
          label: 'Centralize Command Loyalty',
          tagline: 'Sweep aside hesitant rivals inside the ranks',
          upsideSummary: '+3 Combat · +20% merit seed · +15% stipend',
          tradeoffSummary: 'Rival factions note the crackdown (-2 Rep)',
          signingBonusMult: 1.15,
          statDeltas: { combat: 3, intellect: 1, forceLevel: trackId === 'force' ? 2 : 0 },
          repDelta: -2,
          heatDelta: trackId === 'syndicate' ? 8 : 4,
          alignmentDelta: trackId === 'force' ? (darkLeaning ? -6 : -3) : undefined,
          meritSeedPct: 0.2,
          rivalTensionNote: 'Ousted mid-tier officers quietly resent the consolidation.',
          chronicleNote: `Entered Faction Preservation with a hardline consolidation of the ${tw.base}.`,
        },
      ],
    };
  }

  if (thresholdTier === 14) {
    return {
      id: `dilemma_band14_${trackId}_${targetJob.id}`,
      trackId,
      bandThresholdTier: 14,
      bandLabel: 'Band Transition · Threshold of Supremacy (Tier XIV)',
      title: `Threshold Mandate — ${tw.seat}`,
      prompt: `${targetJob.title} stands on the Threshold of Supremacy (25% Galactic Impact). One promotion remains before True Supremacy. How do you prepare the final ascent?`,
      choices: [
        {
          id: `b14_${trackId}_coalition`,
          label: 'Bind a Multi-Sector Coalition',
          tagline: 'Secure broad legitimacy before claiming Sovereignty',
          upsideSummary: '+10 Standing · +3 Charisma · +18% merit seed',
          tradeoffSummary: 'Standard Threshold stipend',
          isDefault: true,
          signingBonusMult: 1.0,
          statDeltas: { charisma: 3, intellect: 2, morale: 7 },
          repDelta: 10,
          meritSeedPct: 0.18,
          chronicleNote: `Crossed the Threshold of Supremacy (${targetJob.title}) backed by a broad sector coalition.`,
        },
        {
          id: `b14_${trackId}_treasury`,
          label: 'Consolidate Sovereign Reserves',
          tagline: 'Stockpile capital for the coming reign',
          upsideSummary: '+45% Signing Bonus · +2 Intellect',
          tradeoffSummary: 'Tighter scrutiny (+8 Heat)',
          signingBonusMult: 1.45,
          statDeltas: { intellect: 2, morale: 4 },
          repDelta: 3,
          heatDelta: 8,
          meritSeedPct: 0.12,
          chronicleNote: `Secured massive Threshold reserves ahead of claiming the Sovereign Seat.`,
        },
        {
          id: `b14_${trackId}_mandate`,
          label: 'Seize Emergency Threshold Powers',
          tagline: 'Accelerate straight toward Tier XV Supremacy',
          upsideSummary: '+25% merit seed · +3 Combat · +20% stipend',
          tradeoffSummary: 'Elevated pushback (-3 Rep · +10 Heat)',
          signingBonusMult: 1.2,
          statDeltas: { combat: 3, charisma: 2, forceLevel: trackId === 'force' ? 3 : 0 },
          repDelta: -3,
          heatDelta: 10,
          alignmentDelta: trackId === 'force' ? -8 : undefined,
          meritSeedPct: 0.25,
          rivalTensionNote: 'Rival sectors brace against your impending Supremacy.',
          chronicleNote: `Invoked emergency Threshold powers to clear the final gate to True Supremacy.`,
        },
      ],
    };
  }

  return {
    id: `dilemma_band15_${trackId}_${targetJob.id}`,
    trackId,
    bandThresholdTier: 15,
    bandLabel: 'Band Transition · True Supremacy (Tier XV)',
    title: `Inaugural Edict — True Supremacy`,
    prompt: `You are ascending to ${targetJob.title} (45% Galactic Impact · +1 AP/yr · Throne Stipend · Heir Title). Which edict defines the first year of your Sovereign reign?`,
    choices: [
      {
        id: `b15_${trackId}_pax`,
        label: 'Proclaim an Accord of Stability',
        tagline: 'Greet the galaxy with legitimacy and calm',
        upsideSummary: '+12 Standing · +10 Morale · +20% merit seed',
        tradeoffSummary: 'Standard Sovereign accession grant',
        isDefault: true,
        signingBonusMult: 1.0,
        statDeltas: { charisma: 4, intellect: 3, morale: 10, forceLevel: trackId === 'force' ? 3 : 0 },
        repDelta: 12,
        heatDelta: -8,
        meritSeedPct: 0.2,
        chronicleNote: `Inaugurated True Supremacy as ${targetJob.title} with a galaxy-wide accord of stability.`,
      },
      {
        id: `b15_${trackId}_tribute`,
        label: 'Exact Sovereign Tribute',
        tagline: 'Open the reign with overwhelming treasury influx',
        upsideSummary: '+50% Sovereign Bonus · +3 Charisma',
        tradeoffSummary: 'Rivals grow wary (+12 Heat)',
        signingBonusMult: 1.5,
        statDeltas: { charisma: 3, intellect: 2, morale: 6 },
        repDelta: 4,
        heatDelta: 12,
        meritSeedPct: 0.14,
        chronicleNote: `Opened True Supremacy by exacting formal sovereign tribute across aligned sectors.`,
      },
      {
        id: `b15_${trackId}_dominion`,
        label: 'Declare Iron Dominion',
        tagline: 'Project absolute resolve over rival coalitions',
        upsideSummary: '+5 Combat · +25% stipend · +25% merit seed',
        tradeoffSummary: 'Heightened rivalry (-2 Rep · +14 Heat)',
        signingBonusMult: 1.25,
        statDeltas: { combat: 5, intellect: 2, forceLevel: trackId === 'force' ? 4 : 0 },
        repDelta: -2,
        heatDelta: 14,
        alignmentDelta: trackId === 'force' ? -10 : undefined,
        meritSeedPct: 0.25,
        rivalTensionNote: 'Opposing factions mobilize against your iron dominion.',
        chronicleNote: `Claimed True Supremacy under a banner of iron dominion.`,
      },
    ],
  };
}

export function buildPromotionDilemma(
  trackId: PromotionTrackId,
  targetJob: JobData,
  state: CharacterState
): PromotionDilemma {
  const tier = clamp(targetJob.rankTier, 1, 20);
  const darkLeaning = state.forceAlignment <= -20;

  if (tier === 6 || tier === 14 || tier === 15) {
    return buildBandThresholdDilemma(tier, trackId, targetJob, darkLeaning);
  }

  switch (trackId) {
    case 'military':
      return {
        id: `dilemma_mil_${targetJob.id}`,
        trackId,
        title: 'Command Posting Review',
        prompt: `High Command approved your elevation to ${targetJob.title}. How do you claim the billet?`,
        choices: [
          {
            id: 'mil_by_the_book',
            label: 'Lead by the Book',
            tagline: 'Standard investiture & steady officer standing',
            upsideSummary: '+4 Faction Rep · +4 Morale · 10% merit head start',
            tradeoffSummary: 'No bonus war-chest risk',
            isDefault: true,
            signingBonusMult: 1.0,
            statDeltas: { intellect: 1, morale: 4 },
            repDelta: 4,
            meritSeedPct: 0.1,
            chronicleNote: 'Accepted command by regulation, earning steady trust across the corps.',
          },
          {
            id: 'mil_vanguard_billet',
            label: 'Claim the Vanguard Billet',
            tagline: 'Volunteer for the hottest sector front',
            upsideSummary: '+25% Signing Bonus · +3 Combat · +20% merit seed',
            tradeoffSummary: '+8 Galactic Heat from aggressive theater operations',
            signingBonusMult: 1.25,
            statDeltas: { combat: 3, morale: 2 },
            repDelta: 2,
            heatDelta: 8,
            meritSeedPct: 0.2,
            chronicleNote: 'Seized the frontline vanguard assignment for hazard pay and swift glory.',
          },
          {
            id: 'mil_credit_staff',
            label: 'Credit Your Command Staff',
            tagline: 'Share commendation across your squad',
            upsideSummary: '+6 Faction Rep · +2 Charisma · +8 Morale',
            tradeoffSummary: '15% smaller personal signing bonus',
            signingBonusMult: 0.85,
            statDeltas: { charisma: 2, morale: 8 },
            repDelta: 6,
            meritSeedPct: 0.12,
            chronicleNote: 'Shared credit with loyal subordinates, cementing a fiercely devoted unit.',
          },
        ],
      };

    case 'senate':
      return {
        id: `dilemma_sen_${targetJob.id}`,
        trackId,
        title: 'Coalition Confirmation Vote',
        prompt: `The floor is ready to confirm you as ${targetJob.title}. Which pact seals your seat?`,
        choices: [
          {
            id: 'sen_bipartisan_pact',
            label: 'Forge a Bipartisan Pact',
            tagline: 'Build broad chamber legitimacy',
            upsideSummary: '+6 Standing · +2 Charisma · -5 Corruption',
            tradeoffSummary: 'Standard campaign stipend',
            isDefault: true,
            signingBonusMult: 1.0,
            statDeltas: { charisma: 2, intellect: 1, morale: 4 },
            repDelta: 6,
            corruptionDelta: -5,
            meritSeedPct: 0.12,
            chronicleNote: 'Won confirmation through cross-bloc compromise and clean oversight.',
          },
          {
            id: 'sen_backroom_deal',
            label: 'Cut a Backroom Deal',
            tagline: 'Trade committee favors for a war-chest',
            upsideSummary: '+35% Signing Bonus · +20% coalition merit seed',
            tradeoffSummary: '+12 Political Corruption',
            signingBonusMult: 1.35,
            statDeltas: { charisma: 1 },
            repDelta: 0,
            corruptionDelta: 12,
            meritSeedPct: 0.2,
            chronicleNote: 'Secured rapid confirmation through quiet syndicate-banker donations.',
          },
          {
            id: 'sen_expose_rival',
            label: 'Expose a Rival Bloc',
            tagline: 'Dominate the holo-feed ahead of the vote',
            upsideSummary: '+8 Standing · +2 Intellect · +15% merit seed',
            tradeoffSummary: '+6 Heat from bitter opposition backlash',
            signingBonusMult: 1.05,
            statDeltas: { intellect: 2, charisma: 1, morale: 3 },
            repDelta: 8,
            heatDelta: 6,
            meritSeedPct: 0.15,
            rivalTensionNote: 'Opposition blocs vow retaliation at your next review.',
            chronicleNote: 'Unseated a rival coalition publicly to lock down the chamber.',
          },
        ],
      };

    case 'force':
      return {
        id: `dilemma_frc_${targetJob.id}`,
        trackId,
        title: darkLeaning ? 'Crucible of Ascent' : 'Order Elevation Rite',
        prompt: `You are ready to ascend to ${targetJob.title} (Tier ${tier}). How will you answer the Force?`,
        choices: [
          {
            id: 'frc_humility',
            label: darkLeaning ? 'Master the Shadow Calm' : 'Accept in Humility',
            tagline: 'Tempered discipline over raw ambition',
            upsideSummary: '+5 Standing · +6 Morale · +10% merit seed',
            tradeoffSummary: darkLeaning ? 'Slight Light shift (+3)' : 'Moderate Light shift (+6)',
            isDefault: true,
            signingBonusMult: 1.0,
            statDeltas: { intellect: 1, forceLevel: 2, morale: 6 },
            repDelta: 5,
            alignmentDelta: darkLeaning ? 3 : 6,
            meritSeedPct: 0.1,
            chronicleNote: 'Stepped forward with measured discipline and steadied spirit.',
          },
          {
            id: 'frc_trial_seat',
            label: 'Claim a Trial Seat',
            tagline: 'Demand immediate stewardship of doctrine',
            upsideSummary: '+4 Force · +20% Order merit seed · +15% stipend',
            tradeoffSummary: 'Lower initial council approval (-1 Rep delta)',
            signingBonusMult: 1.15,
            statDeltas: { forceLevel: 4, intellect: 1 },
            repDelta: -1,
            meritSeedPct: 0.2,
            chronicleNote: 'Claimed active stewardship over Order trials, accelerating mastery.',
          },
          {
            id: 'frc_forbidden_doctrine',
            label: 'Push the Forbidden Doctrine',
            tagline: 'Seize hidden power from sealed holocrons',
            upsideSummary: '+5 Force · +2 Combat · +25% stipend',
            tradeoffSummary: '-12 Dark Side alignment · +8 Scrutiny/Heat',
            signingBonusMult: 1.25,
            statDeltas: { forceLevel: 5, combat: 2 },
            repDelta: 0,
            alignmentDelta: -12,
            heatDelta: 8,
            meritSeedPct: 0.18,
            chronicleNote: 'Bound forbidden teachings to the new mantle, inviting scrutiny.',
          },
        ],
      };

    case 'syndicate':
      return {
        id: `dilemma_syn_${targetJob.id}`,
        trackId,
        title: 'Syndicate Cut & Turf Claim',
        prompt: `The cartel cleared your move up to ${targetJob.title}. How do you stake your claim?`,
        choices: [
          {
            id: 'syn_share_cut',
            label: 'Share the Cut',
            tagline: 'Keep your crew loyal and sensors quiet',
            upsideSummary: '+6 Underworld Rep · -10 Heat · +6 Morale',
            tradeoffSummary: '15% smaller personal cut',
            isDefault: true,
            signingBonusMult: 0.85,
            statDeltas: { charisma: 2, morale: 6 },
            repDelta: 6,
            heatDelta: -10,
            meritSeedPct: 0.12,
            chronicleNote: 'Distributed generous cuts to the crew, buying fierce loyalty and silence.',
          },
          {
            id: 'syn_demand_tribute',
            label: 'Demand Tribute',
            tagline: 'Collect every credit owed to your new crest',
            upsideSummary: '+40% Signing Bonus · +15% leverage seed',
            tradeoffSummary: '+12 Galactic Heat from loud extortion',
            signingBonusMult: 1.4,
            statDeltas: { charisma: 1 },
            repDelta: 1,
            heatDelta: 12,
            meritSeedPct: 0.15,
            chronicleNote: 'Collected heavy tribute on day one, drawing sector patrol attention.',
          },
          {
            id: 'syn_seize_turf',
            label: 'Seize a Rival’s Turf',
            tagline: 'Walk into the new rank over a beaten boss',
            upsideSummary: '+3 Combat · +5 Rep · +22% leverage seed',
            tradeoffSummary: '+10 Heat · Rival vendetta risk',
            signingBonusMult: 1.15,
            statDeltas: { combat: 3, charisma: 1 },
            repDelta: 5,
            heatDelta: 10,
            meritSeedPct: 0.22,
            rivalTensionNote: 'Ousted rival lieutenants are plotting a counter-move.',
            chronicleNote: 'Took a rival boss’s corridor outright to inaugurate the new seat.',
          },
        ],
      };

    case 'civilian':
    default:
      return {
        id: `dilemma_civ_${targetJob.id}`,
        trackId,
        title: 'Charter Negotiation',
        prompt: `The guild board offered you ${targetJob.title}. How will you frame your new charter?`,
        choices: [
          {
            id: 'civ_standard_charter',
            label: 'Sign the Standard Charter',
            tagline: 'Balanced terms and clean reputation',
            upsideSummary: '+4 Standing · +1 Intellect · +10% merit seed',
            tradeoffSummary: 'Standard signing stipend',
            isDefault: true,
            signingBonusMult: 1.0,
            statDeltas: { intellect: 1, morale: 4 },
            repDelta: 4,
            meritSeedPct: 0.1,
            chronicleNote: 'Signed a balanced guild charter backed by peers.',
          },
          {
            id: 'civ_negotiate_retainer',
            label: 'Negotiate a Higher Retainer',
            tagline: 'Push hard for executive signing pay',
            upsideSummary: '+25% Signing Bonus · +2 Charisma',
            tradeoffSummary: 'Tighter guild scrutiny (-1 Rep delta)',
            signingBonusMult: 1.25,
            statDeltas: { charisma: 2 },
            repDelta: -1,
            meritSeedPct: 0.08,
            chronicleNote: 'Bargained for an elevated retainer before assuming the role.',
          },
          {
            id: 'civ_mentor_team',
            label: 'Fund Team Training',
            tagline: 'Reinvest bonus prestige into your department',
            upsideSummary: '+6 Standing · +2 Intellect · +18% merit seed',
            tradeoffSummary: '20% smaller personal signing bonus',
            signingBonusMult: 0.8,
            statDeltas: { intellect: 2, morale: 6 },
            repDelta: 6,
            meritSeedPct: 0.18,
            chronicleNote: 'Channelled prestige into staff training for long-term momentum.',
          },
        ],
      };
  }
}

export function resolveDilemmaChoice(
  dilemma: PromotionDilemma,
  choiceId?: string
): PromotionDilemmaChoice {
  if (choiceId) {
    const exact = dilemma.choices.find((c) => c.id === choiceId);
    if (exact) return exact;
  }
  return dilemma.choices.find((c) => c.isDefault) ?? dilemma.choices[0];
}

export function computeMomentumMeritSeed(
  currentMerit: number,
  requiredMeritForCurrent: number,
  trackId: PromotionTrackId,
  nextTier: number,
  choice: PromotionDilemmaChoice
): number {
  const profile = getPromotionTrackProfile(trackId);
  const nextReqMerit = tierPick(nextTier, [0, 20, 40, 55, 70, 85, 95]);
  if (nextReqMerit <= 0) {
    return clamp(Math.round((choice.meritSeedPct ?? 0) * 40), 0, 15);
  }
  const excessMerit = Math.max(0, currentMerit - requiredMeritForCurrent);
  const carryFromExcess = Math.round(excessMerit * 0.25);
  const fromChoice = Math.round(nextReqMerit * (choice.meritSeedPct ?? 0));
  const cap = Math.round(nextReqMerit * Math.max(profile.meritCarryCapPct, choice.meritSeedPct ?? 0));
  return clamp(Math.min(cap, carryFromExcess + fromChoice), 0, 25);
}
