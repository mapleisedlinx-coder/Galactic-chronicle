import { syncYearlyApCapacity } from '../actionPoints';
import type {
  CharacterState,
  ChronicleEntry,
  EligibilityResult,
  GameCatalog,
  JobData,
  PromotionBranchOption,
  UnlockedMilestoneItem,
} from '../types';
import { getUnderworldPromotionBonuses, isUnderworldFaction } from '../underworldSmuggling';
import { isEventPromotionFastTrackActive } from '../../engine.js';
import { ensureGalacticTimelineState } from '../governance/timeline';
import { getTierAuthorityProfile, getTierImpactPercentage } from '../governance/authority';
import { applyScaledStatMods } from '../statGrowth';
import { syncJediOrderTitleForJob } from '../institutions/forcePath';
import { clamp, closeCurrentCareerEntry, makeLogId } from '../enginePrimitives';
import {
  evaluateStatCheck,
  findTriggeredCareerMilestone,
  getCharacterCareerTier,
  getJobArchetype,
  getJobById,
  getPlanetById,
} from '../catalogIndex';
import { getRequiredPlanetsForJob } from './employment';
import { isPoliticalJob } from './politicalActions';

export function getBranchTargetIds(job: JobData): string[] {
  const list =
    job.promotionPath.branchJobIds && job.promotionPath.branchJobIds.length > 0
      ? job.promotionPath.branchJobIds
      : job.promotion_paths && job.promotion_paths.length > 0
        ? job.promotion_paths
        : job.promotionPath.nextJobId
          ? [job.promotionPath.nextJobId]
          : [];
  return Array.from(new Set(list));
}

const INVESTITURE_COMMENDATION_NAMES: Record<number, { title: string; stipend: number; bonus: number }> = {
  3: { title: 'Planetary Officer’s Signet & Garrison Warrant', stipend: 600, bonus: 3 },
  5: { title: 'Sector Command Baton & Diplomatic Immunity Seal', stipend: 1400, bonus: 5 },
  7: { title: 'High Command Oversector Medallion & War-Chest Charter', stipend: 2800, bonus: 7 },
  9: { title: 'Grand Council Sovereign Scepter & Fleet Endowment', stipend: 4500, bonus: 9 },
  10: { title: 'Apex Galactic Sovereign Regalia & Eternal Treasury Seal', stipend: 6500, bonus: 12 },
  11: { title: 'Supreme High Command Seal & Armada Charter', stipend: 7500, bonus: 13 },
  12: { title: 'Mythic Galactic Sovereign Mantle & Deep-Core Star Charter', stipend: 8500, bonus: 14 },
  13: { title: 'Sovereign Conclave Holocron & Grand Dynasty Charter', stipend: 9600, bonus: 15 },
  14: { title: 'Grand Armada Baton & Oversector Regency Mandate', stipend: 10800, bonus: 16 },
  15: { title: 'Eternal Apex Crown & Transcendent Galactic Mandate', stipend: 12000, bonus: 18 },
  16: { title: 'Over-Sector Suzerain Scepter & Tributary Warrant', stipend: 13500, bonus: 19 },
  17: { title: 'Superweapon Deterrence Key & Dreadnought Crest', stipend: 15000, bonus: 20 },
  18: { title: 'Dynastic Regent Seal & Five-Doctrine Covenant', stipend: 16800, bonus: 21 },
  19: { title: 'Pan-Galactic Conclave Primarch Reliquary', stipend: 18500, bonus: 22 },
  20: { title: 'Tier XX Eternal Cosmic Sovereign Regalia', stipend: 21000, bonus: 24 },
};

function computePromotionSigningBonus(nextJob: JobData): number {
  const tierFactor = 0.35 + clamp(nextJob.rankTier, 1, 20) * 0.08;
  return Math.max(500, Math.round((nextJob.salary * tierFactor) / 50) * 50);
}

function evaluateSinglePromotionTarget(
  state: CharacterState,
  currentJob: JobData,
  targetJob: JobData,
  catalog?: GameCatalog
): PromotionBranchOption {
  const reasons: string[] = [];
  if (!state.alive) reasons.push('Character is no longer living');
  if (state.prison) reasons.push('Unavailable while incarcerated');
  if (!targetJob.era.includes(state.eraId)) reasons.push('Rank unavailable in current era');

  const nextMinAge = targetJob.requirements.minAge ?? targetJob.requirements.min_age ?? 0;
  if (state.age < nextMinAge) reasons.push(`Requires Age ${nextMinAge}+`);

  if (
    Array.isArray(targetJob.requirements.species) &&
    targetJob.requirements.species.length > 0 &&
    !targetJob.requirements.species.includes(state.speciesId)
  ) {
    reasons.push(`Restricted to ${targetJob.requirements.species.join('/')} species`);
  }

  const isJediYounglingToPadawanEarly =
    currentJob.faction === 'jedi_order' &&
    currentJob.rankTier === 1 &&
    targetJob.rankTier === 2 &&
    /padawan|journeyer/i.test(targetJob.title);

  if (catalog && !isJediYounglingToPadawanEarly) {
    const requiredPlanets = getRequiredPlanetsForJob(targetJob, catalog);
    if (
      requiredPlanets.length > 0 &&
      !requiredPlanets.some((p) => p.id === state.currentPlanetId)
    ) {
      const currentPlanet = getPlanetById(catalog, state.currentPlanetId);
      const requiredLabel = requiredPlanets.map((p) => p.name).join(' or ');
      reasons.push(
        `Requires traveling to ${requiredLabel} (currently on ${currentPlanet?.name ?? state.currentPlanetId})`
      );
    }
  }

  const targetTier = clamp(targetJob.rankTier, 1, 20);
  const isJediYounglingToPadawan =
    currentJob.faction === 'jedi_order' &&
    currentJob.rankTier === 1 &&
    targetTier === 2 &&
    /padawan|journeyer/i.test(targetJob.title);
  // Tier-scaled base tenure: climbing high galactic hierarchies demands years of sustained service
  const tierTenureFloor = isJediYounglingToPadawan
    ? 1
    : targetTier >= 13
      ? 12
      : targetTier >= 11
        ? 10
        : targetTier >= 9
          ? 9
          : targetTier >= 7
            ? 7
            : targetTier >= 5
              ? 6
              : targetTier >= 3
                ? 4
                : 3;
  const baseYearsRequired = isJediYounglingToPadawan
    ? 1
    : Math.max(currentJob.promotionPath.yearsRequired, tierTenureFloor);

  const promoBoost = isPoliticalJob(currentJob)
    ? clamp(state.politicalPromotionBoost ?? 0, 0, 60)
    : 0;
  const meritPoints = clamp(state.promotionMerit ?? 0, 0, 100);
  const rawRep = state.factionRep[currentJob.faction] ?? 0;
  const maxPrimaryStat = Math.max(
    state.stats.intellect,
    state.stats.combat,
    state.stats.charisma,
    state.forceSensitive ? state.forceLevel : 0
  );
  // Exceptional Mastery (80+ primary stat & 80+ rep) or high Duty Merit (40/80+) trims tenure without trivializing the climb
  const eventFastTrack = isEventPromotionFastTrackActive(state);
  const hasHeroicMastery = maxPrimaryStat >= 80 && rawRep >= 80;
  const meritDiscount = Math.min(2, Math.floor(meritPoints / 40));
  const politicalDiscount =
    promoBoost >= 40 ? baseYearsRequired : Math.min(2, Math.floor(promoBoost / 20));
  const masteryDiscount = hasHeroicMastery ? 1 : 0;
  const eventFastTrackDiscount = eventFastTrack ? 1 : 0;
  const underworldBonus = isUnderworldFaction(targetJob.faction)
    ? getUnderworldPromotionBonuses(state)
    : null;
  const underworldTenureDiscount = underworldBonus?.tenureDiscount ?? 0;

  const totalDiscount =
    meritDiscount +
    politicalDiscount +
    masteryDiscount +
    eventFastTrackDiscount +
    underworldTenureDiscount;
  const minFloorYears =
    promoBoost >= 40
      ? 0
      : isJediYounglingToPadawan
        ? 1
        : eventFastTrack || underworldTenureDiscount > 0
          ? Math.max(1, currentJob.promotionPath.yearsRequired - 1, Math.ceil(baseYearsRequired * 0.5) - 1)
          : Math.max(2, currentJob.promotionPath.yearsRequired, Math.ceil(baseYearsRequired * 0.5));
  const effectiveYearsRequired = Math.max(
    minFloorYears,
    baseYearsRequired - totalDiscount
  );
  const fastTrackActive =
    effectiveYearsRequired < baseYearsRequired || eventFastTrack || underworldTenureDiscount > 0;

  if (state.yearsInCurrentJob < effectiveYearsRequired) {
    const left = effectiveYearsRequired - state.yearsInCurrentJob;
    reasons.push(
      `Need ${left} more year${left === 1 ? '' : 's'} in current role (${state.yearsInCurrentJob}/${effectiveYearsRequired} yrs — earn Duty Merit to fast-track)`
    );
  }

  // Proven on-the-job excellence (Duty Merit) required from Tier 3 onward unless bypassed by political coup
  const baseRequiredMerit =
    promoBoost >= 40
      ? 0
      : targetTier >= 13
        ? 95
        : targetTier >= 11
          ? 85
          : targetTier >= 9
            ? 70
            : targetTier >= 7
              ? 55
              : targetTier >= 5
                ? 40
                : targetTier >= 3
                  ? 20
                  : 0;
  const underworldMeritDiscount = underworldBonus?.promotionMeritBonus ?? 0;
  const requiredMerit = Math.max(
    0,
    baseRequiredMerit - (eventFastTrack ? 5 : 0) - underworldMeritDiscount
  );
  if (requiredMerit > 0 && meritPoints < requiredMerit) {
    reasons.push(
      `Requires ${requiredMerit}+ Duty Merit (${meritPoints}/${requiredMerit} — run Duty Minigames or Active Operations)`
    );
  }

  // Tier-scaled faction standing floor so mid/high/mythic ranks require genuine loyalty
  const tierRepFloor =
    targetTier >= 11
      ? 65
      : targetTier >= 9
        ? 55
        : targetTier >= 7
          ? 42
          : targetTier >= 5
            ? 28
            : targetTier >= 3
              ? 15
              : -100;
  const reqRep = Math.max(
    currentJob.promotionPath.minFactionRep ?? -100,
    targetJob.requirements.minFactionRep ?? targetJob.requirements.reputation ?? -100,
    tierRepFloor
  );
  const effectiveFactionRep =
    rawRep + Math.floor(promoBoost / 4) + Math.floor(meritPoints / 15) + (eventFastTrack ? 5 : 0);
  if (reqRep > -100 && effectiveFactionRep < reqRep) {
    reasons.push(`Requires ${reqRep}+ faction standing (Current: ${effectiveFactionRep})`);
  }

  const reqForce = Math.max(
    currentJob.promotionPath.minForceLevel ?? 0,
    targetJob.requirements.force.requiredSensitive
      ? (targetJob.requirements.force.minForceLevel ?? 1)
      : 0
  );
  const effForceForPromo = evaluateStatCheck(
    state,
    { stat: 'forceLevel', threshold: reqForce },
    catalog
  ).current;
  if (targetJob.requirements.force.requiredSensitive && !state.forceSensitive) {
    reasons.push('Requires Force Sensitivity');
  } else if (reqForce > 0 && effForceForPromo < reqForce) {
    reasons.push(`Requires Force Attunement ${reqForce}+`);
  }

  const perfStats: Record<string, number> = {
    ...(currentJob.promotionPath.minPerformanceStats ?? {}),
  };
  for (const [k, v] of Object.entries(targetJob.requirements.minStats ?? {})) {
    if (typeof v === 'number') {
      perfStats[k] = Math.max(perfStats[k] ?? 0, v);
    }
  }
  const tierStatFloor =
    targetTier >= 13
      ? 86
      : targetTier >= 11
        ? 78
        : targetTier >= 9
          ? 70
          : targetTier >= 7
            ? 58
            : targetTier >= 5
              ? 46
              : targetTier >= 3
                ? 34
                : 0;
  const targetArch = getJobArchetype(targetJob);
  const primaryArchetypeStat =
    targetArch === 'politics_intel' || targetArch === 'artisan_merchant'
      ? 'charisma'
      : targetArch === 'civilian_tech'
        ? 'intellect'
        : 'combat';
  if (tierStatFloor > 0 && !targetJob.requirements.force.requiredSensitive) {
    perfStats[primaryArchetypeStat] = Math.max(
      perfStats[primaryArchetypeStat] ?? 0,
      tierStatFloor
    );
  }
  const charismaBoost = Math.floor(promoBoost / 5);
  for (const [key, reqVal] of Object.entries(perfStats)) {
    if (typeof reqVal === 'number' && reqVal > 0) {
      const effStat =
        key === 'intellect' || key === 'combat' || key === 'charisma'
          ? evaluateStatCheck(state, { stat: key, threshold: reqVal }, catalog).current
          : (state.stats[key as keyof typeof state.stats] ?? 0);
      const val = effStat + (key === 'charisma' ? charismaBoost : 0);
      if (val < reqVal) {
        reasons.push(`Requires ${key[0].toUpperCase() + key.slice(1)} ${reqVal}+`);
      }
    }
  }

  // Compute rich Promotion Reward Preview so every promotion clearly shows its impact
  const currentImpactPct = catalog
    ? getTierAuthorityProfile(state, catalog).impactPct
    : getTierImpactPercentage(currentJob.rankTier);
  const targetIsApex = targetTier >= 12;
  const newImpactPct = getTierImpactPercentage(targetJob.rankTier, targetIsApex);
  const signingBonusCredits = computePromotionSigningBonus(targetJob);
  const factionRepGain = clamp(3 + Math.round(targetTier * 1.3), 4, 18);
  const statBump = targetTier >= 16 ? 6 : targetTier >= 8 ? 5 : targetTier >= 5 ? 4 : 3;
  const commendation = INVESTITURE_COMMENDATION_NAMES[targetTier]?.title ?? null;

  // Count how many new strategic objectives unlock across Tiers 1-20 at targetJob's tier
  const curEffTier = catalog
    ? getTierAuthorityProfile(state, catalog).effectiveAuthorityTier
    : clamp(currentJob.rankTier, 1, 20);
  const nextEffTier = clamp(targetJob.rankTier, 1, 20);
  const directiveUnlockTiers = [1, 2, 3, 4, 5, 5, 6, 6, 7, 7, 7, 8, 12, 13, 14, 15, 16, 17, 18, 19, 20];
  const newlyUnlockedDirectivesCount = directiveUnlockTiers.filter(
    (t) => t > curEffTier && t <= nextEffTier
  ).length;

  return {
    targetJob,
    eligible: reasons.length === 0,
    reasons,
    baseYearsRequired,
    effectiveYearsRequired,
    yearsServed: state.yearsInCurrentJob,
    reqRep: reqRep > -100 ? reqRep : 0,
    currentRep: effectiveFactionRep,
    meritPoints,
    requiredMerit,
    fastTrackActive,
    rewardPreview: {
      signingBonusCredits,
      currentImpactPct,
      newImpactPct,
      factionRepGain,
      statGainSummary: `+${statBump} Command Stats, +${10 + targetTier} Morale`,
      newlyUnlockedDirectivesCount,
      investitureCommendationName: commendation,
    },
  };
}

/**
 * Returns ALL branching promotion options from the character's current job
 * (e.g., Trooper -> Squad Sergeant OR Special Ops Commando).
 */
export function getPromotionOptions(
  state: CharacterState,
  catalog: GameCatalog
): PromotionBranchOption[] {
  const currentJob = getJobById(catalog, state.currentJobId);
  if (!currentJob) return [];
  const targetIds = getBranchTargetIds(currentJob);
  const options: PromotionBranchOption[] = [];
  for (const tid of targetIds) {
    const targetJob = getJobById(catalog, tid);
    if (targetJob) {
      options.push(evaluateSinglePromotionTarget(state, currentJob, targetJob, catalog));
    }
  }
  return options;
}

export function checkPromotionEligibility(
  state: CharacterState,
  catalog: GameCatalog,
  targetJobId?: string
): EligibilityResult & { nextJob: JobData | null; options: PromotionBranchOption[] } {
  const options = getPromotionOptions(state, catalog);
  if (options.length === 0) {
    return {
      eligible: false,
      reasons: ['At highest rank in this career track'],
      nextJob: null,
      options: [],
    };
  }

  const chosen = targetJobId
    ? options.find((o) => o.targetJob.id === targetJobId)
    : options.find((o) => o.eligible) ?? options[0];

  if (!chosen) {
    return {
      eligible: false,
      reasons: ['Selected promotion branch is not linked to your current role'],
      nextJob: null,
      options,
    };
  }

  return {
    eligible: chosen.eligible,
    reasons: chosen.reasons,
    nextJob: chosen.targetJob,
    options,
  };
}

export function promoteCharacter(
  state: CharacterState,
  catalog: GameCatalog,
  targetJobId?: string
): { state: CharacterState; success: boolean; message: string } {
  const check = checkPromotionEligibility(state, catalog, targetJobId);
  if (!check.eligible || !check.nextJob) {
    return { state, success: false, message: check.reasons[0] ?? 'Not eligible for promotion.' };
  }

  const nextJob = check.nextJob;
  const chosenOption =
    check.options.find((o) => o.targetJob.id === nextJob.id) ?? check.options[0];
  const preview = chosenOption?.rewardPreview;

  const signingBonus = preview?.signingBonusCredits ?? computePromotionSigningBonus(nextJob);
  const nextCredits = state.credits + signingBonus;
  const targetTier = clamp(nextJob.rankTier, 1, 20);
  const statBump = targetTier >= 16 ? 6 : targetTier >= 8 ? 5 : targetTier >= 5 ? 4 : 3;
  const moraleBump = 10 + targetTier;
  const repBump = preview?.factionRepGain ?? clamp(3 + Math.round(targetTier * 1.3), 4, 18);
  const hegemonyBump =
    targetTier >= 16
      ? 14
      : targetTier >= 12
        ? 12
        : targetTier >= 9
          ? 10
          : targetTier >= 7
            ? 7
            : targetTier >= 5
              ? 4
              : targetTier >= 3
                ? 2
                : 1;

  const nextRep = { ...state.factionRep };
  nextRep[nextJob.faction] = clamp((nextRep[nextJob.faction] ?? 0) + repBump, -100, 100);

  const gState = ensureGalacticTimelineState(state, catalog);
  const nextPower = { ...gState.factionPowerBalance };
  nextPower[nextJob.faction] = clamp((nextPower[nextJob.faction] ?? 45) + hegemonyBump, 5, 100);

  // Grant a Procedural Investiture Commendation item at major tier thresholds (Tier 3, 5, 7, 9, 10)
  // if not already owned, so every major milestone rank grants permanent passive power & stipend!
  let nextOwnedGear = [...(state.ownedUniqueGear ?? [])];
  const commDef = INVESTITURE_COMMENDATION_NAMES[targetTier];
  const commItemId = `investiture_tier_${targetTier}_${nextJob.faction}`;
  let commendationGrantedLabel = '';
  if (commDef && !nextOwnedGear.some((g) => g.itemId === commItemId)) {
    const newCommItem: UnlockedMilestoneItem = {
      milestoneId: `ms_${commItemId}`,
      path: isPoliticalJob(nextJob) ? 'political' : 'military',
      rewardType: 'unique_gear',
      itemId: commItemId,
      itemName: commDef.title,
      itemDescription: `Investiture regalia conferred upon elevation to Tier ${targetTier} (${nextJob.title}).`,
      annualStipend: commDef.stipend,
      passiveBonus: {
        type: 'all_checks',
        value: commDef.bonus,
        summary: `+${commDef.bonus} to all Stat & Command Checks from Tier ${targetTier} Investiture`,
      },
      unlockedYear: state.currentYear,
      unlockedJobTitle: nextJob.title,
    };
    nextOwnedGear = [newCommItem, ...nextOwnedGear];
    commendationGrantedLabel = ` Conferred "${commDef.title}" (+${commDef.stipend.toLocaleString()} cr/yr stipend, +${commDef.bonus} All Checks).`;
  }

  const updatedHistory = closeCurrentCareerEntry(state.careerHistory, state.currentYear);
  updatedHistory.push({
    promoted: true,
    jobId: nextJob.id,
    title: nextJob.title,
    factionId: nextJob.faction,
    rankTier: nextJob.rankTier,
    startYear: state.currentYear,
    endYear: null,
    yearsServed: 0,
  });

  const oldImpact = preview?.currentImpactPct ?? 5;
  const newImpact = preview?.newImpactPct ?? getTierImpactPercentage(nextJob.rankTier);
  const unlockedDirs = preview?.newlyUnlockedDirectivesCount ?? 0;

  const promoVitals = applyScaledStatMods(state, {
    intellect: statBump,
    combat: statBump,
    charisma: statBump,
    morale: moraleBump,
    forceLevel: state.forceSensitive ? Math.ceil(statBump * 0.8) : 0,
  });
  const promoGainParts: string[] = [];
  if (promoVitals.applied.intellect > 0) promoGainParts.push(`+${promoVitals.applied.intellect} INT`);
  if (promoVitals.applied.combat > 0) promoGainParts.push(`+${promoVitals.applied.combat} CBM`);
  if (promoVitals.applied.charisma > 0) promoGainParts.push(`+${promoVitals.applied.charisma} CHR`);
  if (promoVitals.applied.forceLevel > 0) promoGainParts.push(`+${promoVitals.applied.forceLevel} FRC`);
  const promoStatNote = promoGainParts.length > 0 ? promoGainParts.join(', ') : 'Command experience logged';

  const entry: ChronicleEntry = {
    id: makeLogId('promo', state.currentYear, state.age, state.chronicle.length + 1),
    year: state.currentYear,
    age: state.age,
    type: targetTier >= 5 ? 'milestone' : 'career',
    title: `Rank Investiture: Promoted to ${nextJob.title} (Tier ${nextJob.rankTier})`,
    body: `Command recognized your service record with elevation to ${nextJob.rankLabel} (${nextJob.salary.toLocaleString()} cr/yr). Received +${signingBonus.toLocaleString()} cr Signing Bonus, ${promoStatNote}, +${repBump} Standing, and +${hegemonyBump}% Faction Hegemony. Galactic Impact rose from ${oldImpact}% → ${newImpact}%${unlockedDirs > 0 ? ` (${unlockedDirs} new Galactic Command Directive${unlockedDirs === 1 ? '' : 's'} unlocked!)` : ''}.${commendationGrantedLabel}`,
  };

  const syncedPromoForcePath = syncJediOrderTitleForJob(
    { ...state, currentJobId: nextJob.id, forceLevel: promoVitals.forceLevel },
    nextJob
  );

  const nextState: CharacterState = {
    ...state,
    currentJobId: nextJob.id,
    yearsInCurrentJob: 0,
    highestRankTier: Math.max(
      state.highestRankTier ?? 1,
      getCharacterCareerTier(state, catalog),
      nextJob.rankTier
    ),
    retirement: null,
    pendingPromotionOffer: null,
    politicalPromotionBoost: 0,
    promotionMerit: 0,
    credits: nextCredits,
    peakCredits: Math.max(state.peakCredits, nextCredits),
    factionRep: nextRep,
    ownedUniqueGear: nextOwnedGear,
    forceLevel: promoVitals.forceLevel,
    forcePathState: syncedPromoForcePath ?? state.forcePathState,
    stats: promoVitals.stats,
    statProgress: promoVitals.statProgress,
    galacticState: {
      ...gState,
      factionPowerBalance: nextPower,
    },
    careerHistory: updatedHistory,
    chronicle: [entry, ...state.chronicle].slice(0, 120),
  };

  const syncedPromoState = syncYearlyApCapacity(nextState, catalog, { refillOnIncrease: true });
  const triggeredMilestone = findTriggeredCareerMilestone(syncedPromoState, nextJob, catalog);
  if (triggeredMilestone && !syncedPromoState.pendingCareerMilestoneId) {
    syncedPromoState.pendingCareerMilestoneId = triggeredMilestone.id;
  }

  return {
    success: true,
    message: triggeredMilestone
      ? `Promoted to ${nextJob.title} (+${signingBonus.toLocaleString()} cr Signing Bonus, Impact ${oldImpact}% → ${newImpact}%) — Career Milestone unlocked: ${triggeredMilestone.title}!`
      : `Promoted to ${nextJob.title}! +${signingBonus.toLocaleString()} cr Signing Bonus · Galactic Impact ${oldImpact}% → ${newImpact}% · ${promoStatNote}.`,
    state: syncedPromoState,
  };
}
