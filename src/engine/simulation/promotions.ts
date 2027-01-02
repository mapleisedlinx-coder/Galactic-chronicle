import { settlePromotionGoal } from '../promotionGoal';
import { hasPendingRoutineDecision } from '../lifeAvailability';
import { actualCareerStation,recordCareerPromotion } from '../careerNetwork';
import { isScenarioCurrentJob } from '../sovereignScenario/model';
import { difficultyPolicy } from '../difficulty';
import { getApexPromotionGate, getEarnedCareerPromotionGate } from '../governance/apexProof';
import { catalogForCharacter } from '../governance/registry';
import { authorityReappointmentLock,regionalReappointmentLock } from '../reappointment';
import { settleBusinessCareerExit } from '../businessExit';
import { getJobMinimumAge, isJobAgeEligible } from '../ageAndRoleGates';
import { prependChronicle } from '../chronicle/entries';
import { syncYearlyApCapacity } from '../actionPoints';
import type {
  CharacterState,
  ChronicleEntry,
  EligibilityResult,
  GameCatalog,
  JobData,
  PromotionBranchOption,
  PromotionChecklistItem,
  UnlockedMilestoneItem,
} from '../types';
import { getUnderworldPromotionBonuses, isUnderworldFaction } from '../underworldSmuggling';
import { isEventPromotionFastTrackActive } from './eraCycle.js';
import { ensureGalacticTimelineState } from '../governance/timeline';
import { getTierAuthorityProfile, getTierImpactPercentage } from '../governance/authority';
import { applyScaledStatMods } from '../statGrowth';
import { careerTrainingCeilingNote } from '../careerTrainingCeiling';
import { syncJediOrderTitleForJob } from '../institutions/forcePath';
import { syncBusinessEmpireOnJobChange } from '../businessEmpire';
import { clamp, closeCurrentCareerEntry, makeLogId,getForceAlignmentTag } from '../enginePrimitives';
import {
  evaluateStatCheck,
  findTriggeredCareerMilestone,
  getCharacterCareerTier,
  getJobById,
  getPlanetById,
} from '../catalogIndex';
import {
  buildSwornBandCharterRecord,
  computeBandCharterAnnualEffects,
  recordSwornBandCharter,
} from '../bandThresholdDilemmas';
import { applyRegimeStabilityBoost } from '../sovereignAgenda';
import { getRequiredPlanetsForJob } from './employment';
import { isPoliticalJob } from './politicalActions';
import {
  buildPromotionDilemma,
  buildTrackPerks,
  computeMomentumMeritSeed,
  formatStatGainSummary,
  getPromotionTrackProfile,
  getTrackBaseStatGains,
  getTrackCommendation,
  getTrackSigningBonus,
  getTrackStandingLabel,
  getTrackTenureAndMeritTargets,
  getTrackUnlockedDutySummary,
  resolveDilemmaChoice,
  resolvePromotionTrack,
} from './promotionTracks';

export function getBranchTargetIds(job: JobData, catalog: GameCatalog): string[] {
  const declared = job.promotionPath.branchJobIds ?? [];
  const legacy = job.promotion_paths ?? [];
  const next = job.promotionPath.nextJobId;
  const preferred = declared.length ? declared : legacy.length ? legacy : next ? [next] : [];
  const adjacent = [...declared, ...legacy, ...(next ? [next] : [])]
    .filter(id => getJobById(catalog, id)?.rankTier === job.rankTier + 1);
  // Keep established lower-tier branches; add only valid adjacent alternatives from stale metadata.
  return Array.from(new Set([...preferred, ...adjacent])).filter(id => {
    const target = getJobById(catalog, id);
    // Legacy branch metadata must never jump over a higher appointment.
    return !!target && (target.rankTier < 15 ? target.rankTier >= job.rankTier && target.rankTier <= job.rankTier + 1 : target.rankTier === job.rankTier + 1);
  });
}

function evaluateSinglePromotionTarget(
  state: CharacterState,
  currentJob: JobData,
  targetJob: JobData,
  catalog?: GameCatalog
): PromotionBranchOption {
  const reasons: string[] = [];
  const checklist: PromotionChecklistItem[] = [];
  const trackId = resolvePromotionTrack(targetJob);
  const trackProfile = getPromotionTrackProfile(trackId);

  if (!state.alive) reasons.push('Character is no longer living');
  if (state.prison) reasons.push('Unavailable while incarcerated');
  // The promotion reminder itself is a valid route to accept an earned offer.
  if(hasPendingRoutineDecision(state)||state.pendingProceduralEvent||(state.fleetCommand?.activeBattle&&state.fleetCommand.activeBattle.phase<=3)) reasons.push('Resolve the current decision before changing appointments');
  if (catalog) { const lock=authorityReappointmentLock(state,catalog,targetJob,true); if(lock)reasons.push(lock);
    const regional=regionalReappointmentLock(state,catalog,targetJob,true);if(regional)reasons.push(regional); }
  if (!targetJob.era.includes(state.eraId)) {
    reasons.push('Rank unavailable in current era');
    checklist.push({
      kind: 'era',
      label: 'Galactic Era',
      currentText: state.eraId,
      requiredText: targetJob.era.join(', '),
      met: false,
      shortcut: 'none',
      shortcutLabel: '',
    });
  }

  const nextMinAge = getJobMinimumAge(targetJob);
  if (nextMinAge > 0) {
    const ageMet = state.age >= nextMinAge;
    if (!ageMet) reasons.push(`Requires Age ${nextMinAge}+`);
    checklist.push({
      kind: 'age',
      label: 'Minimum Age',
      currentText: `${state.age}`,
      requiredText: `${nextMinAge}+`,
      met: ageMet,
      shortcut: 'age_up',
      shortcutLabel: ageMet ? '' : `Advance +${nextMinAge - state.age} yr`,
    });
  }

  if (
    Array.isArray(targetJob.requirements.species) &&
    targetJob.requirements.species.length > 0
  ) {
    const spMet = targetJob.requirements.species.includes(state.speciesId);
    if (!spMet) {
      reasons.push(`Restricted to ${targetJob.requirements.species.join('/')} species`);
    }
    checklist.push({
      kind: 'species',
      label: 'Species Eligibility',
      currentText: state.speciesId,
      requiredText: targetJob.requirements.species.join(' / '),
      met: spMet,
      shortcut: 'none',
      shortcutLabel: '',
    });
  }

  if(targetJob.requirements.originId && targetJob.requirements.originId!==state.originId) reasons.push('Requires the designated service upbringing');
  const isJediYounglingToPadawanEarly =
    currentJob.faction === 'jedi_order' &&
    currentJob.rankTier === 1 &&
    targetJob.rankTier === 2 &&
    /padawan|journeyer/i.test(targetJob.title);

  if (catalog && !isJediYounglingToPadawanEarly) {
    const requiredPlanets = getRequiredPlanetsForJob(targetJob, catalog);
    if (requiredPlanets.length > 0) {
      const planetMet = requiredPlanets.some((p) => p.id === state.currentPlanetId);
      const currentPlanet = getPlanetById(catalog, state.currentPlanetId);
      const requiredLabel = requiredPlanets.map((p) => p.name).join(' or ');
      if (!planetMet) {
        reasons.push(
          `Requires traveling to ${requiredLabel} (currently on ${currentPlanet?.name ?? state.currentPlanetId})`
        );
      }
      const primaryDest = requiredPlanets[0];
      checklist.push({
        kind: 'planet',
        label: 'Posting World',
        currentText: currentPlanet?.name ?? state.homeworld,
        requiredText: requiredLabel,
        met: planetMet,
        shortcut: planetMet ? 'none' : 'travel_planet',
        shortcutLabel: planetMet ? '' : `Travel to ${primaryDest.name}`,
        planetId: primaryDest.id,
        planetName: primaryDest.name,
      });
    }
  }

  const targetTier = clamp(targetJob.rankTier, 1, 20);
  const trackTargets = getTrackTenureAndMeritTargets(
    trackId,
    targetTier,
    currentJob,
    targetJob,
    state
  );
  const baseYearsRequired = isJediYounglingToPadawanEarly
    ? 1
    : Math.max(currentJob.promotionPath.yearsRequired, trackTargets.tierTenureFloor);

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
  const eventFastTrack = isEventPromotionFastTrackActive(state);
  const hasHeroicMastery = maxPrimaryStat >= 80 && rawRep >= 80;
  const meritDiscount = Math.min(2, Math.floor(meritPoints / 40));
  const politicalDiscount =
    promoBoost >= 40 ? baseYearsRequired : Math.min(2, Math.floor(promoBoost / 20));
  const masteryDiscount = hasHeroicMastery ? 1 : 0;
  const eventFastTrackDiscount = eventFastTrack ? 1 : 0;
  const underworldBonus = !targetJob.civilianInstitution && isUnderworldFaction(targetJob.faction)
    ? getUnderworldPromotionBonuses(state)
    : null;
  const underworldTenureDiscount = underworldBonus?.tenureDiscount ?? 0;

  const totalDiscount =
    meritDiscount +
    politicalDiscount +
    masteryDiscount +
    eventFastTrackDiscount +
    underworldTenureDiscount +
    trackTargets.extraTenureDiscount;
  const minFloorYears =
    promoBoost >= 40
      ? 0
      : isJediYounglingToPadawanEarly
        ? 1
        : eventFastTrack || underworldTenureDiscount > 0 || trackTargets.extraTenureDiscount > 0
          ? Math.max(1, Math.min(currentJob.promotionPath.yearsRequired, baseYearsRequired) - 1)
          : Math.max(1, Math.min(currentJob.promotionPath.yearsRequired, Math.ceil(baseYearsRequired * 0.5)));
  const ordinaryYearsRequired = Math.max(minFloorYears, baseYearsRequired - totalDiscount);
  const difficulty=difficultyPolicy(state);
  const harderAdvancement=difficulty.demanding&&targetTier>currentJob.rankTier;
  // More earned receipts also generate merit; without a non-waivable service
  // floor, a harder-mode character farming proof can accidentally advance
  // faster than Standard. Fast-track discounts still count before this floor.
  // Youngling/Padawan is a formative appointment rather than adult command.
  const difficultyYears=harderAdvancement?(isJediYounglingToPadawanEarly
    ? (difficulty.severe?2:1)
    : difficulty.severe?(targetTier>=6?4:3):(targetTier>=6?3:2)):0;
  const effectiveYearsRequired=harderAdvancement
    ? Math.max(ordinaryYearsRequired+difficultyYears,baseYearsRequired+(difficulty.severe?2:1))
    : ordinaryYearsRequired;
  const fastTrackActive =
    effectiveYearsRequired < baseYearsRequired ||
    eventFastTrack ||
    underworldTenureDiscount > 0 ||
    trackTargets.extraTenureDiscount > 0;

  const tenureMet = state.yearsInCurrentJob >= effectiveYearsRequired;
  if (!tenureMet) {
    const left = effectiveYearsRequired - state.yearsInCurrentJob;
    reasons.push(
      `Need ${left} more year${left === 1 ? '' : 's'} in current role (${state.yearsInCurrentJob}/${effectiveYearsRequired} yrs — earn Duty Merit to fast-track)`
    );
  }
  checklist.push({
    kind: 'tenure',
    label: 'Tenure',
    currentText: `${state.yearsInCurrentJob} yrs`,
    requiredText: `${effectiveYearsRequired} yrs`,
    met: tenureMet,
    note: harderAdvancement ? `${difficulty.severe?'Survival':'Hard'} service floor · ${effectiveYearsRequired-ordinaryYearsRequired} additional yrs after discounts`
      : fastTrackActive && baseYearsRequired > effectiveYearsRequired ? `Fast-tracked from ${baseYearsRequired} yrs` : undefined,
    shortcut: tenureMet ? 'none' : 'age_up',
    shortcutLabel: tenureMet
      ? ''
      : `Advance +${effectiveYearsRequired - state.yearsInCurrentJob} yr${effectiveYearsRequired - state.yearsInCurrentJob === 1 ? '' : 's'}`,
  });

  // Track-scaled Duty Merit requirement (Syndicate discounts via controlled routes; Senate bypasses via coup)
  const baseRequiredMerit = promoBoost >= 40 ? 0 : trackTargets.baseRequiredMerit;
  const underworldMeritDiscount = underworldBonus?.promotionMeritBonus ?? 0;
  const ordinaryMerit=Math.max(0,baseRequiredMerit-(eventFastTrack?5:0)-underworldMeritDiscount);
  const difficultyMerit=harderAdvancement&&!isJediYounglingToPadawanEarly?(difficulty.severe?18:10):0;
  const requiredMerit=Math.min(100,ordinaryMerit+difficultyMerit);
  if (requiredMerit > 0) {
    const meritMet = meritPoints >= requiredMerit;
    if (!meritMet) {
      reasons.push(
        `Requires ${requiredMerit}+ Duty Merit (${meritPoints}/${requiredMerit} — run Duty Minigames or Active Operations)`
      );
    }
    checklist.push({
      kind: 'merit',
      label: trackId === 'syndicate' ? 'Street Leverage Merit' : trackId === 'force' ? 'Order Merit' : 'Duty Merit',
      currentText: `${meritPoints}`,
      requiredText: `${requiredMerit}`,
      met: meritMet,
      note:
        difficultyMerit>0 ? `${difficulty.severe?'Survival':'Hard'} merit floor · +${requiredMerit-ordinaryMerit} after discounts`
          : underworldMeritDiscount > 0 ? `-${underworldMeritDiscount} from smuggling lanes` : undefined,
      shortcut: meritMet ? 'none' : 'duty_op',
      shortcutLabel: meritMet ? '' : 'Run Field Op (+Merit)',
    });
  }

  if (targetTier > currentJob.rankTier) {
    if(targetTier>=15){
      const proof=getApexPromotionGate(state,targetTier,catalog,currentJob);
      if (!proof.met) reasons.push(`Earn sovereign advancement: ${proof.count}/${proof.required} distinct successful outcomes in this appointment, including one substantial operation, exemplary duty, or strategic directive${proof.requiredYears>1?` across ${proof.requiredYears} work years`:''}.`);
      checklist.push({kind:'merit',label:'Earned Sovereign Outcomes',currentText:`${proof.count} · ${proof.substantive?'substantial outcome recorded':'substantial outcome needed'}`,requiredText:`${proof.required} distinct successful outcomes incl. substantial${proof.requiredYears>1?` · ${proof.years}/${proof.requiredYears} work years`:''}`,met:proof.met,shortcut:proof.met?'none':'duty_op',shortcutLabel:proof.met?'':'Complete an operation or duty'});
    }else{
      const proof=getEarnedCareerPromotionGate(state,targetTier,catalog,currentJob);
      const workMet=proof.count>=proof.required&&(!proof.requiresSubstantial||proof.substantive);
      const yearsMet=proof.years>=proof.requiredYears&&proof.completedYear;
      if(!proof.met)reasons.push(`Earn career advancement: ${proof.count}/${proof.required} distinct successful outcomes, ${proof.years}/${proof.requiredYears} service years${proof.requiresSubstantial?', including one tactical operation or exemplary duty':''}. Complete at least one year in this appointment.`);
      checklist.push({kind:'merit',label:'Earned Career Outcomes',currentText:`${proof.count}/${proof.required} distinct · ${proof.years}/${proof.requiredYears} work years${proof.requiresSubstantial?(proof.substantive?' · substantial earned':' · substantial needed'):''}`,
        requiredText:`${proof.required} distinct successful outcomes${proof.requiresSubstantial?' incl. substantial':''} across ${proof.requiredYears} work year${proof.requiredYears===1?'':'s'}`,met:proof.met,shortcut:proof.met?'none':!workMet?'duty_op':!yearsMet?'age_up':'duty_op',
        shortcutLabel:proof.met?'':!workMet?'Complete a career operation or duty':!yearsMet?'Continue service into another year':'Complete qualifying duty'});
    }
  }

  // Track-scaled faction standing floor
  const reqRep = Math.max(
    currentJob.promotionPath.minFactionRep ?? -100,
    targetJob.requirements.minFactionRep ?? targetJob.requirements.reputation ?? -100,
    trackTargets.tierRepFloor
  );
  const effectiveFactionRep =
    rawRep + Math.floor(promoBoost / 4) + Math.floor(meritPoints / 15) + (eventFastTrack ? 5 : 0);
  if (reqRep > -100) {
    const repMet = effectiveFactionRep >= reqRep;
    if (!repMet) {
      reasons.push(`Requires ${reqRep}+ faction standing (Current: ${effectiveFactionRep})`);
    }
    checklist.push({
      kind: 'rep',
      label: trackId === 'senate' ? 'Coalition Standing' : trackId === 'syndicate' ? 'Cartel Standing' : 'Faction Standing',
      currentText: `${effectiveFactionRep}`,
      requiredText: `${reqRep}`,
      met: repMet,
      shortcut: repMet ? 'none' : 'duty_op',
      shortcutLabel: repMet ? '' : 'Run Duty Op (+Rep)',
    });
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
    checklist.push({
      kind: 'force',
      label: 'Force Sensitivity',
      currentText: 'Latent',
      requiredText: 'Sensitive',
      met: false,
      shortcut: 'force_train',
      shortcutLabel: 'Seek Force Awakening',
    });
  } else if (reqForce > 0) {
    const forceMet = effForceForPromo >= reqForce;
    const capNote = !forceMet
      ? careerTrainingCeilingNote(state,'forceLevel',reqForce,snapshot=>evaluateStatCheck(snapshot,{stat:'forceLevel',threshold:reqForce},catalog).current)
      : undefined;
    if (!forceMet) {
      reasons.push(`Requires Force Attunement ${reqForce}+`);
    }
    checklist.push({
      kind: 'force',
      label: 'Force Attunement',
      currentText: `${effForceForPromo}`,
      requiredText: `${reqForce}+`,
      met: forceMet,
      ...(capNote?{note:capNote}:{}),
      shortcut: forceMet || capNote ? 'none' : 'force_train',
      shortcutLabel: forceMet || capNote ? '' : 'Train Force Power',
    });
  }

  const allowedAlignment=targetJob.requirements.force.allowedAlignment;
  if(targetJob.requirements.force.requiredSensitive&&allowedAlignment?.length){
    const alignment=getForceAlignmentTag(state.forceAlignment),met=allowedAlignment.includes(alignment);
    if(!met)reasons.push(`Requires ${allowedAlignment.join(' or ')} Force alignment`);
    checklist.push({kind:'force',label:'Force alignment',currentText:alignment,requiredText:allowedAlignment.join(' or '),met,shortcut:'none',shortcutLabel:''});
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
  if (tierStatFloor > 0 && !targetJob.requirements.force.requiredSensitive) {
    perfStats[trackTargets.primaryStat] = Math.max(
      perfStats[trackTargets.primaryStat] ?? 0,
      tierStatFloor
    );
  }
  const charismaBoost = Math.floor(promoBoost / 5);
  for (const [key, reqVal] of Object.entries(perfStats)) {
    if (typeof reqVal === 'number' && reqVal > 0) {
      const trainable = key === 'intellect' || key === 'combat' || key === 'charisma' ? key : undefined;
      const trackBonus = key === 'charisma' ? charismaBoost : 0;
      const effStat = trainable
        ? evaluateStatCheck(state, { stat: trainable, threshold: reqVal }, catalog).current
        : (state.stats[key as keyof typeof state.stats] ?? 0);
      const val = effStat + trackBonus;
      const statLabel = key[0].toUpperCase() + key.slice(1);
      const statMet = val >= reqVal;
      const capNote = !statMet && trainable
        ? careerTrainingCeilingNote(state,trainable,reqVal,snapshot=>evaluateStatCheck(snapshot,{stat:trainable,threshold:reqVal},catalog).current+trackBonus)
        : undefined;
      if (!statMet) {
        reasons.push(`Requires ${statLabel} ${reqVal}+`);
      }
      checklist.push({
        kind: 'stat',
        label: statLabel,
        currentText: `${val}`,
        requiredText: `${reqVal}+`,
        met: statMet,
        ...(capNote?{note:capNote}:{}),
        shortcut: statMet || capNote ? 'none' : 'train_stat',
        shortcutLabel: statMet || capNote ? '' : `Boost ${statLabel}`,
      });
    }
  }

  // Compute tailored Promotion Reward Preview & Pivotal Dilemma
  const currentImpactPct = catalog
    ? getTierAuthorityProfile(state, catalog).impactPct
    : getTierImpactPercentage(currentJob.rankTier);
  const targetIsApex = targetTier >= 12;
  const newImpactPct = targetJob.civilianInstitution ? 0 : getTierImpactPercentage(targetJob.rankTier, targetIsApex);
  const signingBonusCredits = getTrackSigningBonus(trackId, targetJob);
  const salaryRaise = Math.max(0, targetJob.salary - currentJob.salary);
  const factionRepGain = clamp(3 + Math.round(targetTier * 1.3), 4, 18);
  const baseStatGains = getTrackBaseStatGains(trackId, targetTier, state.forceSensitive);
  const commendationDef = getTrackCommendation(trackId, targetTier);
  const standing = getTrackStandingLabel(meritPoints, state.yearsInCurrentJob, trackId);
  const unlockedDutySummary = getTrackUnlockedDutySummary(trackId, targetTier);

  const curEffTier = catalog
    ? getTierAuthorityProfile(state, catalog).effectiveAuthorityTier
    : clamp(currentJob.rankTier, 1, 20);
  const nextEffTier = targetJob.civilianInstitution ? 0 : clamp(targetJob.rankTier, 1, 20);
  const directiveUnlockTiers = [1, 2, 3, 4, 5, 5, 6, 6, 7, 7, 7, 8, 12, 13, 14, 15, 16, 17, 18, 19, 20];
  const newlyUnlockedDirectivesCount = directiveUnlockTiers.filter(
    (t) => t > curEffTier && t <= nextEffTier
  ).length;
  const perks = buildTrackPerks(
    trackId,
    targetTier,
    salaryRaise,
    commendationDef,
    unlockedDutySummary,
    newlyUnlockedDirectivesCount
  );
  const dilemma = buildPromotionDilemma(trackId, targetJob, state, currentJob.rankTier, catalog);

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
    trackId,
    trackLabel: trackProfile.label,
    trackNote: trackTargets.trackNote,
    checklist,
    rewardPreview: {
      signingBonusCredits,
      currentImpactPct,
      newImpactPct,
      factionRepGain,
      statGainSummary: formatStatGainSummary(baseStatGains),
      newlyUnlockedDirectivesCount,
      investitureCommendationName: commendationDef?.title ?? null,
      trackId,
      trackLabel: trackProfile.label,
      standingLabel: standing.label,
      salaryRaise,
      unlockedDutySummary,
      commendationSummary: commendationDef?.summary,
      perks,
      dilemma,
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
  catalog = catalogForCharacter(catalog,state);
  const currentJob = getJobById(catalog, state.currentJobId);
  if (!currentJob||isScenarioCurrentJob(state)) return [];
  const targetIds = getBranchTargetIds(currentJob, catalog);
  const options: PromotionBranchOption[] = [];
  for (const tid of targetIds) {
    const targetJob = getJobById(catalog, tid);
    if (targetJob) {
      options.push(evaluateSinglePromotionTarget(state, currentJob, targetJob, catalog));
    }
  }
  return options;
}

export type PromotionPathEnd = 'ceiling' | 'unlinked' | 'scenario' | 'unassigned' | 'unverified';

// An absent promotion option does not by itself establish an earned career ceiling.
function noPromotionPath(state:CharacterState,raw:GameCatalog):{kind:PromotionPathEnd;reason:string}{
  const catalog=catalogForCharacter(raw,state);
  const job=getJobById(catalog,state.currentJobId);
  if(!job||!state.alive||state.retirement)return {kind:'unassigned',reason:'No active appointment with a promotion path.'};
  if(isScenarioCurrentJob(state))return {kind:'scenario',reason:'This scenario appointment has no ordinary promotion path.'};
  const open=state.careerHistory.filter(h=>h.endYear===null);
  const youth=state.age<18&&isJobAgeEligible(state.age,job)&&job.era.includes(state.eraId)&&open.length===1&&
    open[0].jobId===job.id&&open[0].rankTier===job.rankTier&&open[0].title===job.title&&open[0].factionId===job.faction&&
    Number.isSafeInteger(open[0].startYear)&&open[0].startYear<=state.currentYear&&
    (!job.requirements.species?.length||job.requirements.species.includes(state.speciesId))&&
    (!job.requirements.originId||job.requirements.originId===state.originId)&&
    (!(job.requirements.force.requiredSensitive||job.requirements.force_sensitivity)||state.forceSensitive);
  if(!youth&&!actualCareerStation(state,catalog))return {kind:'unverified',reason:'No verified appointment with a linked promotion path.'};
  const declared=[job.promotionPath.nextJobId,...(job.promotionPath.branchJobIds??[]),...(job.promotion_paths??[])].filter(Boolean);
  if(declared.length)return {kind:'unlinked',reason:'No currently valid promotion link from this appointment.'};
  return {kind:'ceiling',reason:'Career ceiling · Tier '+job.rankTier+' has no further linked rank.'};
}

export function checkPromotionEligibility(
  state: CharacterState,
  catalog: GameCatalog,
  targetJobId?: string
): EligibilityResult & { nextJob: JobData | null; options: PromotionBranchOption[]; pathEnd?:PromotionPathEnd } {
  const options = getPromotionOptions(state, catalog);
  if (options.length === 0) {
    const end=noPromotionPath(state,catalog);
    return {
      eligible: false,
      reasons: [end.reason],
      nextJob: null,
      options: [],
      pathEnd:end.kind,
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
  targetJobId?: string,
  dilemmaChoiceId?: string
): { state: CharacterState; success: boolean; message: string } {
  catalog = catalogForCharacter(catalog,state);
  const check = checkPromotionEligibility(state, catalog, targetJobId);
  if (!check.eligible || !check.nextJob) {
    return { state, success: false, message: check.reasons[0] ?? 'Not eligible for promotion.' };
  }

  const nextJob = check.nextJob;
  const chosenOption =
    check.options.find((o) => o.targetJob.id === nextJob.id) ?? check.options[0];
  const preview = chosenOption?.rewardPreview;
  const trackId = chosenOption?.trackId ?? resolvePromotionTrack(nextJob);
  const trackProfile = getPromotionTrackProfile(trackId);
  const currentJob = getJobById(catalog, state.currentJobId);
  const dilemma =
    preview?.dilemma ?? buildPromotionDilemma(trackId, nextJob, state, currentJob?.rankTier ?? 0, catalog);
  const chosenStance = resolveDilemmaChoice(dilemma, dilemmaChoiceId);

  const baseSigningBonus = preview?.signingBonusCredits ?? getTrackSigningBonus(trackId, nextJob);
  const signingBonus = Math.max(
    250,
    Math.round((baseSigningBonus * chosenStance.signingBonusMult) / 50) * 50
  );
  const nextCredits = state.credits + signingBonus;
  const targetTier = clamp(nextJob.rankTier, 1, 20);
  const baseRepBump = preview?.factionRepGain ?? clamp(3 + Math.round(targetTier * 1.3), 4, 18);
  const repBump = Math.max(0, baseRepBump + chosenStance.repDelta);
  const baseHegemonyBump =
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
  const hegemonyBump = nextJob.civilianInstitution ? 0 : Math.max(0, baseHegemonyBump + (chosenStance.hegemonyDelta ?? 0));

  const nextRep = { ...state.factionRep };
  nextRep[nextJob.faction] = clamp((nextRep[nextJob.faction] ?? 0) + repBump, -100, 100);

  const gState = ensureGalacticTimelineState(state, catalog);
  const nextPower = { ...gState.factionPowerBalance };
  if(!nextJob.civilianInstitution) nextPower[nextJob.faction] = clamp((nextPower[nextJob.faction] ?? 45) + hegemonyBump, 5, 100);

  // Branch-authentic Investiture Commendation item at milestone tiers
  let nextOwnedGear = [...(state.ownedUniqueGear ?? [])];
  const commDef = getTrackCommendation(trackId, targetTier);
  const commItemId = `investiture_tier_${targetTier}_${nextJob.faction}`;
  let commendationGrantedLabel = '';
  if (commDef && !nextOwnedGear.some((g) => g.itemId === commItemId)) {
    const newCommItem: UnlockedMilestoneItem = {
      milestoneId: `ms_${commItemId}`,
      path: trackId === 'civilian' ? 'civilian' : trackId === 'senate' ? 'political' : 'military',
      rewardType: 'unique_gear',
      itemId: commItemId,
      itemName: commDef.title,
      itemDescription: `${trackProfile.label} regalia conferred upon elevation to Tier ${targetTier} (${nextJob.title}).`,
      annualStipend: commDef.stipend,
      passiveBonus: {
        type: commDef.bonusType,
        value: commDef.bonus,
        summary: commDef.summary,
      },
      unlockedYear: state.currentYear,
      unlockedJobTitle: nextJob.title,
    };
    nextOwnedGear = [newCommItem, ...nextOwnedGear];
    commendationGrantedLabel = ` Conferred "${commDef.title}" (${commDef.summary}).`;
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

  const baseGains = getTrackBaseStatGains(trackId, targetTier, state.forceSensitive);
  const totalStatMods = {
    intellect: baseGains.intellect + (chosenStance.statDeltas.intellect ?? 0),
    combat: baseGains.combat + (chosenStance.statDeltas.combat ?? 0),
    charisma: baseGains.charisma + (chosenStance.statDeltas.charisma ?? 0),
    morale: baseGains.morale + (chosenStance.statDeltas.morale ?? 0),
    forceLevel: state.forceSensitive
      ? baseGains.forceLevel + (chosenStance.statDeltas.forceLevel ?? 0)
      : 0,
  };
  const promoVitals = applyScaledStatMods(state, totalStatMods);
  const promoGainParts: string[] = [];
  if (promoVitals.applied.combat > 0) promoGainParts.push(`+${promoVitals.applied.combat} CMB`);
  if (promoVitals.applied.intellect > 0) promoGainParts.push(`+${promoVitals.applied.intellect} INT`);
  if (promoVitals.applied.charisma > 0) promoGainParts.push(`+${promoVitals.applied.charisma} CHR`);
  if (promoVitals.applied.forceLevel > 0) promoGainParts.push(`+${promoVitals.applied.forceLevel} FRC`);
  const promoStatNote = promoGainParts.length > 0 ? promoGainParts.join(', ') : 'Command experience logged';

  const nextHeat = clamp((state.galactic_heat ?? 0) + (chosenStance.heatDelta ?? 0), 0, 100);
  const nextCorruption = clamp(
    (state.politicalCorruption ?? 0) + (chosenStance.corruptionDelta ?? 0),
    0,
    100
  );
  const nextAlignment = clamp(
    (state.forceAlignment ?? 0) + (chosenStance.alignmentDelta ?? 0),
    -100,
    100
  );
  const rawMomentumMerit = computeMomentumMeritSeed(
    state.promotionMerit ?? 0,
    chosenOption?.requiredMerit ?? 0,
    trackId,
    targetTier + 1,
    chosenStance
  );
  const existingCharterFx = computeBandCharterAnnualEffects(state);
  const momentumMerit =
    existingCharterFx.meritGainBonusPct > 0
      ? Math.round(rawMomentumMerit * (1 + existingCharterFx.meritGainBonusPct / 100))
      : rawMomentumMerit;

  const swornCharterRecord = dilemma.bandThresholdTier
    ? buildSwornBandCharterRecord(
        dilemma.bandThresholdTier,
        trackId,
        chosenStance,
        nextJob.title,
        nextJob.faction,
        state.currentYear
      )
    : null;
  const nextSwornBandCharters = swornCharterRecord
    ? recordSwornBandCharter(state.swornBandCharters, swornCharterRecord)
    : state.swornBandCharters;

  const tradeoffNotes: string[] = [];
  if (chosenStance.stabilityDelta) {
    tradeoffNotes.push(
      `${chosenStance.stabilityDelta > 0 ? '+' : ''}${chosenStance.stabilityDelta} Stability`
    );
  }
  if (chosenStance.hegemonyDelta && !nextJob.civilianInstitution) {
    tradeoffNotes.push(
      `${chosenStance.hegemonyDelta > 0 ? '+' : ''}${chosenStance.hegemonyDelta}% Hegemony`
    );
  }
  if (chosenStance.heatDelta) {
    tradeoffNotes.push(`${chosenStance.heatDelta > 0 ? '+' : ''}${chosenStance.heatDelta} Heat`);
  }
  if (chosenStance.corruptionDelta) {
    tradeoffNotes.push(
      `${chosenStance.corruptionDelta > 0 ? '+' : ''}${chosenStance.corruptionDelta} Corruption`
    );
  }
  if (chosenStance.alignmentDelta) {
    tradeoffNotes.push(
      `${chosenStance.alignmentDelta > 0 ? '+' : ''}${chosenStance.alignmentDelta} Alignment`
    );
  }
  if (momentumMerit > 0) {
    tradeoffNotes.push(`${momentumMerit} Merit Momentum`);
  }
  const tradeoffClause = tradeoffNotes.length > 0 ? ` (${tradeoffNotes.join(', ')})` : '';
  const charterClause = swornCharterRecord
    ? ` Sworn Band Charter: "${swornCharterRecord.title}" (${swornCharterRecord.passiveSummary}).`
    : '';

  const entry: ChronicleEntry = {
    id: makeLogId('promo', state.currentYear, state.age, state.chronicle.length + 1),
    year: state.currentYear,
    age: state.age,
    type: targetTier >= 5 ? 'milestone' : 'career',
    title: swornCharterRecord
      ? `${dilemma.bandLabel ?? `${trackProfile.shortLabel} Ascension`}: ${nextJob.title} (Tier ${nextJob.rankTier})`
      : `${trackProfile.shortLabel} Investiture: ${nextJob.title} (Tier ${nextJob.rankTier})`,
    body: `${chosenStance.chronicleNote} Elevated to ${nextJob.rankLabel} (${nextJob.salary.toLocaleString()} cr/yr). Stance: "${chosenStance.label}"${tradeoffClause}. Received +${signingBonus.toLocaleString()} cr Signing Bonus, ${promoStatNote}, +${repBump} Standing, and +${hegemonyBump}% Faction Hegemony. Galactic Impact rose from ${oldImpact}% → ${newImpact}%${unlockedDirs > 0 ? ` (${unlockedDirs} new Galactic Command Directive${unlockedDirs === 1 ? '' : 's'} unlocked!)` : ''}.${charterClause}${commendationGrantedLabel}${chosenStance.rivalTensionNote ? ` ${chosenStance.rivalTensionNote}` : ''}`,
  };

  const syncedPromoForcePath = syncJediOrderTitleForJob(
    { ...state, currentJobId: nextJob.id, forceLevel: promoVitals.forceLevel },
    nextJob
  );

  let nextState: CharacterState = {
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
    promotionMerit: momentumMerit,
    apexPromotionProof: undefined,
    credits: nextCredits,
    peakCredits: Math.max(state.peakCredits, nextCredits),
    factionRep: nextRep,
    galactic_heat: nextHeat,
    politicalCorruption: nextCorruption,
    forceAlignment: nextAlignment,
    ownedUniqueGear: nextOwnedGear,
    forceLevel: promoVitals.forceLevel,
    forcePathState: syncedPromoForcePath ?? state.forcePathState,
    stats: promoVitals.stats,
    statProgress: promoVitals.statProgress,
    swornBandCharters: nextSwornBandCharters,
    galacticState: {
      ...gState,
      factionPowerBalance: nextPower,
    },
    careerHistory: updatedHistory,
    chronicle: prependChronicle(entry, state.chronicle),
  };

  if (typeof chosenStance.stabilityDelta === 'number' && chosenStance.stabilityDelta !== 0) {
    nextState = {
      ...nextState,
      sovereignAgenda: applyRegimeStabilityBoost(nextState, catalog, chosenStance.stabilityDelta),
    };
  }

  let syncedPromoState = syncBusinessEmpireOnJobChange(
    syncYearlyApCapacity(settleBusinessCareerExit(state,nextState,catalog), catalog, { refillOnIncrease: true }),
    catalog
  );
  syncedPromoState=recordCareerPromotion(state,syncedPromoState,catalog,nextJob);
  if(state.pinnedTodayGoalId==='earn_promotion'&&(state.age<18||actualCareerStation(state,catalog)))syncedPromoState.promotionGoal=settlePromotionGoal(state,syncedPromoState);
  const triggeredMilestone = findTriggeredCareerMilestone(syncedPromoState, nextJob, catalog);
  if (triggeredMilestone && !syncedPromoState.pendingCareerMilestoneId) {
    syncedPromoState.pendingCareerMilestoneId = triggeredMilestone.id;
  }

  return {
    success: true,
    message: triggeredMilestone
      ? `Promoted to ${nextJob.title} (${chosenStance.label}, +${signingBonus.toLocaleString()} cr) — Career Milestone: ${triggeredMilestone.title}!`
      : swornCharterRecord
        ? `Ascended to ${nextJob.title} — Sworn "${swornCharterRecord.title}" (+${signingBonus.toLocaleString()} cr · Impact ${oldImpact}% → ${newImpact}%).`
        : `Promoted to ${nextJob.title} via "${chosenStance.label}"! +${signingBonus.toLocaleString()} cr · Impact ${oldImpact}% → ${newImpact}% · ${promoStatNote}.`,
    state: syncedPromoState,
  };
}
