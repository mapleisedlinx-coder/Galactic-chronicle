import {historicalAppointment,historicalApexGate,historicalThroneCost} from '../governance/historicalAuthority';
import {spendActionPoint} from '../actionPoints';
import {childHazardAt,queueGuardianRescue,readGuardianRescue} from '../childMortality';
import {isScenarioCurrentJob} from '../sovereignScenario/model';
import {reconcileSovereignAppointment} from '../sovereignScenario/exit';
import {reconcileElectionEraTransition} from '../elections/transition';
import {replayActionRng} from '../replay/model';
import { foundingImpact } from '../governance/divergenceImpact';
import { catalogForCharacter } from '../governance/registry';
import { servicePostingId } from '../serviceJobCatalog';
import { syncServicePosting } from '../serviceObligations';
import { settleBusinessCareerExit } from '../businessExit';
import { AGE_GATES, getJobMinimumAge, isAgeInRange } from '../ageAndRoleGates';
import { getRequiredPlanetsForJob } from '../jobLocation';
import { getMeritSpecialty } from './jobMeritProfiles';
import { recordCareerTransition,recordCareerPromotion } from '../careerNetwork';
import { transitionCareerReceipt } from '../transitionTerms';
import { beginThread } from '../turningPoints/record';
import { prependChronicle } from '../chronicle/entries';
import type {
  CharacterState,
  ChronicleEntry,
  GameCatalog,
  JobData,
  LoreEntry,
  TransitionContinuationResolution,
  TransitionJobEligibility,
} from '../types';
import { tryConsumeBloodOathShield } from '../livingCompanions';
import { classifyCareerAuthorityTrack, getTierAuthorityProfile } from '../governance/authority';
import { ensureGalacticTimelineState,getEffectivePlanetController } from '../governance/timeline';
import { findJobInStateOrCatalog, registerProceduralJobsAndEvents } from '../governance/registry';
import {
  generatePreservedRegimeAlternateEra,
  generateProceduralAlternateEra,
} from '../governance/alternateEras';
import { buildAge4JediSeekerEvent, shouldTriggerAge4JediSeekerEvent } from '../jediYounglingRecruitment';
import { carrySplintersAcrossEra, ensureReactiveDivergenceState } from '../divergenceEngine';
import { applyScaledStatMods } from '../statGrowth';
import {
  ADULT_AGE,
  clamp,
  closeCurrentCareerEntry,
  formatGalacticYear,
  makeLogId,
} from '../enginePrimitives';
import type { RngFn } from '../enginePrimitives';
import {
  findTriggeredCareerMilestone,
  getEraById,
  getFactionById,
  getJobArchetype,
  getJobById,
  getTransitionById,
  getTransitionOutcomeForCharacter,
} from '../catalogIndex';
import { cachedEraJobs, findCachedJob } from './catalogLoader';

/**
 * Evaluates whether a character is eligible to immediately assume a Galactic Era Transition's
 * assigned `new_job_id` (checking age, Force, species, origin and actual local posting).
 * Children below the job's minimum age are safely deferred to Youth Dependent status instead
 * of starting an age-inappropriate adult career during special galactic events.
 */
export function evaluateTransitionJobEligibility(
  state: CharacterState,
  jobId: string | null,
  catalog: GameCatalog,
  targetEraJobs?: JobData[]
): TransitionJobEligibility {
  if (!jobId) {
    return { eligible: false, job: null, minAge: ADULT_AGE, reason: null };
  }

  const targetJob =
    (targetEraJobs && targetEraJobs.find((j) => j.id === jobId)) ??
    getJobById(catalog, jobId) ??
    null;

  const minAge = targetJob ? getJobMinimumAge(targetJob) : ADULT_AGE;

  if (state.age < minAge) {
    return {
      eligible: false,
      job: targetJob,
      minAge,
      reason: `Requires Age ${minAge}+`,
    };
  }

  if (
    targetJob &&
    (targetJob.requirements.force?.requiredSensitive || targetJob.requirements.force_sensitivity) &&
    !state.forceSensitive
  ) {
    return {
      eligible: false,
      job: targetJob,
      minAge,
      reason: 'Requires Force Sensitivity',
    };
  }

  if (
    targetJob &&
    Array.isArray(targetJob.requirements.species) &&
    targetJob.requirements.species.length > 0 &&
    !targetJob.requirements.species.includes(state.speciesId)
  ) {
    const allowedLabel = targetJob.requirements.species
      .map((s) => s[0].toUpperCase() + s.slice(1))
      .join(' / ');
    return {
      eligible: false,
      job: targetJob,
      minAge,
      reason: `Restricted to ${allowedLabel} species`,
    };
  }

  if (!targetJob) return { eligible: false, job: null, minAge, reason: 'Posting unavailable in the destination era' };
  if (targetJob.requirements.originId && targetJob.requirements.originId !== state.originId) {
    return { eligible: false, job: targetJob, minAge, reason: 'Requires the designated service upbringing' };
  }
  const required = getRequiredPlanetsForJob(targetJob, catalog);
  const declared = targetJob.requirements.planetIds;
  if (!catalog.planets.some(p => p.id === state.currentPlanetId) ||
      (declared?.length && !declared.includes(state.currentPlanetId)) ||
      (required.length && !required.some(p => p.id === state.currentPlanetId))) {
    return { eligible: false, job: targetJob, minAge, reason: required.length
      ? 'Requires a local posting on ' + required.map(p => p.name).join(' or ')
      : 'No verified local posting is available' };
  }
  return {
    eligible: true,
    job: targetJob,
    minAge,
    reason: null,
  };
}

/**
 * Resolves the career-continuity job when a Galactic Era Transition occurs.
 * If the character held an active career posting prior to the transition, matches
 * their previous rank tier and specialty track in the destination era and faction
 * (falling back to the nearest available rank tier in the same track and faction),
 * while preserving their accumulated tenure (`yearsInCurrentJob`) and `promotionMerit`.
 */
export function resolveTransitionContinuationJob(
  state: CharacterState,
  choiceJobId: string | null,
  targetFactionId: string,
  catalog: GameCatalog,
  targetEraJobs?: JobData[],
  targetEraId?: string
): TransitionContinuationResolution {
  const destJobs: JobData[] = (() => {
    if (targetEraJobs && targetEraJobs.length > 0) {
      return targetEraId ? targetEraJobs.filter(j => j.era.includes(targetEraId)) : targetEraJobs;
    }
    if (targetEraId) {
      const fromCatalog = (catalog.jobs ?? []).filter((j) => j.era.includes(targetEraId));
      if (fromCatalog.length > 0) return fromCatalog;
      const fromCache = cachedEraJobs(targetEraId);
      if (fromCache && fromCache.length > 0) return fromCache.filter(j => j.era.includes(targetEraId));
      return [];
    }
    return catalog.jobs ?? [];
  })();

  const lookupPreviousJob = (): JobData | undefined => {
    if (!state.currentJobId) return undefined;
    const fromCurrentEraCache = cachedEraJobs(state.eraId)
      ?.find((j) => j.id === state.currentJobId);
    if (fromCurrentEraCache) return fromCurrentEraCache;

    const fromCatalog = getJobById(catalog, state.currentJobId);
    if (fromCatalog) return fromCatalog;

    const fromOtherEra = findCachedJob(state.currentJobId);
    if (fromOtherEra) return fromOtherEra;

    const activeHistory = state.careerHistory.find((e) => e.endYear === null && e.jobId === state.currentJobId);

    if (activeHistory) {
      return {
        id: activeHistory.jobId,
        title: activeHistory.title,
        faction: activeHistory.factionId,
        rankTier: activeHistory.rankTier,
        rankLabel: `Tier ${activeHistory.rankTier}`,
        salary: 0,
        era: [state.eraId],
        description: activeHistory.title,
        requirements: {
          minAge: ADULT_AGE,
          min_age: ADULT_AGE,
          force: { requiredSensitive: false },
          minStats: {},
        },
        promotionPath: {
          nextJobId: null,
          yearsRequired: 2,
        },
        riskLevel: {
          level: 'low',
          annualInjuryChance: 2,
          annualFatalityChance: 0,
          notes: '',
        },
        annualStatGrowth: {},
      };
    }
    return undefined;
  };

  const prevJob = lookupPreviousJob();
  const hadActiveJob = Boolean(state.currentJobId && prevJob);
  const previousRankTier = prevJob?.rankTier ?? null;
  const previousJobTitle = prevJob?.title ?? null;
  const previousTrack = prevJob ? classifyCareerAuthorityTrack(prevJob).trackCategory : null;
  const previousArchetype = prevJob ? getJobArchetype(prevJob) : null;
  const previousSpecialty = prevJob && previousArchetype ? getMeritSpecialty(prevJob, previousArchetype) : null;
  const transferable = (job: JobData) => !!previousSpecialty && !!previousArchetype &&
    getJobArchetype(job) === previousArchetype && getMeritSpecialty(job,getJobArchetype(job)) === previousSpecialty;
  const preservedTenureYears = hadActiveJob ? Math.max(0, state.yearsInCurrentJob ?? 0) : 0;
  const preservedPromotionMerit = hadActiveJob ? Math.max(0, state.promotionMerit ?? 0) : (state.promotionMerit ?? 0);

  if (!choiceJobId) {
    return {
      eligible: false,
      job: null,
      minAge: ADULT_AGE,
      reason: null,
      matchedFromCareer: false,
      previousJobTitle,
      previousRankTier,
      previousTrack,
      preservedTenureYears: 0,
      preservedPromotionMerit,
    };
  }

  const checkDestination=(jobId:string) => {
    const result=evaluateTransitionJobEligibility(state,jobId,catalog,destJobs);
    return result.job && (!destJobs.some(j=>j.id===result.job!.id) || result.job.faction!==targetFactionId)
      ? {...result,eligible:false,reason:'Posting unavailable in the destination faction or era'} : result;
  };
  let seedCheck = checkDestination(choiceJobId);
  const continuityCap=seedCheck.job&&transferable(seedCheck.job)?previousRankTier??1:1;
  if(seedCheck.eligible&&seedCheck.job&&seedCheck.job.rankTier>continuityCap){
    const desired=seedCheck.job;
    // Prefer the actual entry/predecessor of the advertised career ladder over
    // an arbitrary role in the destination faction.
    const ancestors=new Set<string>([desired.id]);let frontier=[desired.id];
    while(frontier.length){
      const predecessors=destJobs.filter(j=>j.faction===targetFactionId&&!ancestors.has(j.id)&&
        [j.promotionPath.nextJobId,...(j.promotionPath.branchJobIds??[])].some(id=>id&&frontier.includes(id)));
      frontier=predecessors.map(j=>j.id);for(const id of frontier)ancestors.add(id);
    }
    const entry=destJobs.filter(j=>j.faction===targetFactionId&&j.rankTier<=(transferable(j)?previousRankTier??1:1)&&checkDestination(j.id).eligible)
      .sort((a,b)=>Number(ancestors.has(b.id))-Number(ancestors.has(a.id))||
        Number(classifyCareerAuthorityTrack(b).trackCategory===classifyCareerAuthorityTrack(desired).trackCategory)-Number(classifyCareerAuthorityTrack(a).trackCategory===classifyCareerAuthorityTrack(desired).trackCategory)||
        Number(getJobArchetype(b)===getJobArchetype(desired))-Number(getJobArchetype(a)===getJobArchetype(desired))||b.rankTier-a.rankTier||a.id.localeCompare(b.id))[0];
    seedCheck=entry?checkDestination(entry.id):{...seedCheck,eligible:false,reason:'Cannot gain an unearned rank through an era transition.'};
  }
  if(state.speciesId==='clone'&&state.serviceObligation?.group==='clone'&&state.serviceObligation.status==='active'&&targetEraId&&targetFactionId!=='independent_civilian'&&state.age>=10){
    const root=servicePostingId(targetEraId,'clone',targetFactionId);
    const available=destJobs.filter(j=>j.id===root||j.id.startsWith(root+'_t')).filter(j=>checkDestination(j.id).eligible).sort((a,b)=>b.rankTier-a.rankTier);
    const candidate=available.find(j=>j.rankTier<=(previousRankTier??1));
    if(candidate)return {eligible:true,job:candidate,minAge:getJobMinimumAge(candidate),reason:null,matchedFromCareer:true,previousJobTitle,previousRankTier,previousTrack,preservedTenureYears,preservedPromotionMerit};
  }

  // If the character had no active job (or is a youth below the seed job's minimum age),
  // use standard transition job eligibility on the seed choiceJobId.
  if (!hadActiveJob || !prevJob || previousRankTier === null) {
    return {
      ...seedCheck,
      matchedFromCareer: false,
      previousJobTitle: null,
      previousRankTier: null,
      previousTrack: null,
      preservedTenureYears: 0,
      preservedPromotionMerit: 0,
    };
  }

  if (!seedCheck.eligible && state.age < seedCheck.minAge) {
    return {
      ...seedCheck,
      matchedFromCareer: false,
      previousJobTitle,
      previousRankTier,
      previousTrack,
      preservedTenureYears: 0,
      preservedPromotionMerit: 0,
    };
  }

  // If the seed job already matches the target faction, track, and rank tier and is eligible, keep it directly.
  if (
    seedCheck.eligible &&
    seedCheck.job &&
    seedCheck.job.faction === targetFactionId &&
    seedCheck.job.rankTier === previousRankTier &&
    transferable(seedCheck.job)
  ) {
    return {
      ...seedCheck,
      matchedFromCareer: previousRankTier > 1 || preservedTenureYears > 0,
      previousJobTitle,
      previousRankTier,
      previousTrack,
      preservedTenureYears,
      preservedPromotionMerit,
    };
  }

  // Gather all eligible destination jobs in targetFactionId
  const eligibleFactionJobs = destJobs.filter((candidate) => {
    if (candidate.faction !== targetFactionId || candidate.rankTier>previousRankTier || !transferable(candidate)) return false;
    return checkDestination(candidate.id).eligible;
  });

  if (eligibleFactionJobs.length === 0) {
    return {
      ...seedCheck,
      matchedFromCareer: false,
      previousJobTitle,
      previousRankTier,
      previousTrack,
      preservedTenureYears: 0,
      preservedPromotionMerit: 0,
    };
  }

  // Only actual transferable work keeps prior rank and tenure; prefer the same authority track within that specialty.
  const sameTrackCandidates = previousTrack
    ? eligibleFactionJobs.filter(
        (candidate) => classifyCareerAuthorityTrack(candidate).trackCategory === previousTrack
      )
    : [];

  const candidatePool =
    sameTrackCandidates.length > 0 ? sameTrackCandidates : eligibleFactionJobs;

  const sortedCandidates = [...candidatePool].sort((a, b) => {
    const distA = Math.abs(a.rankTier - previousRankTier);
    const distB = Math.abs(b.rankTier - previousRankTier);
    if (distA !== distB) return distA - distB;

    if (previousArchetype) {
      const archMatchA = getJobArchetype(a) === previousArchetype ? 0 : 1;
      const archMatchB = getJobArchetype(b) === previousArchetype ? 0 : 1;
      if (archMatchA !== archMatchB) return archMatchA - archMatchB;
    }

    // Prefer not demoting on equal tier distance
    const noDemoteA = a.rankTier >= previousRankTier ? 0 : 1;
    const noDemoteB = b.rankTier >= previousRankTier ? 0 : 1;
    if (noDemoteA !== noDemoteB) return noDemoteA - noDemoteB;

    // Prefer explicit choice seed job on tie
    const seedA = a.id === choiceJobId ? 0 : 1;
    const seedB = b.id === choiceJobId ? 0 : 1;
    if (seedA !== seedB) return seedA - seedB;

    return b.salary - a.salary;
  });

  const matchedJob = sortedCandidates[0]!;
  const matchedEligibility = checkDestination(matchedJob.id);

  return {
    ...matchedEligibility,
    job: matchedJob,
    matchedFromCareer:
      matchedJob.id !== choiceJobId ||
      matchedJob.rankTier > 1 ||
      preservedTenureYears > 0,
    previousJobTitle,
    previousRankTier,
    previousTrack,
    preservedTenureYears,
    preservedPromotionMerit,
  };
}

/**
 * Resolves the player's faction-specific choice during a major Galactic Era Transition
 * (e.g., 22 BBY Geonosis, 19 BBY Order 66, 0 BBY Yavin, 4 ABY Endor, 34 ABY Hosnian).
 */
export function resolveEraTransition(
  state: CharacterState,
  choiceId: string,
  catalog: GameCatalog,
  rng: RngFn = replayActionRng(state,"era-transition:"+choiceId)
): { state: CharacterState; success: boolean; message: string; nextEraId: string } {
  if(readGuardianRescue(state.guardianRescue,state))return {state,success:false,message:'Resolve the childhood emergency before crossing eras.',nextEraId:state.eraId};
  const priorState=state;
  catalog = catalogForCharacter(catalog,state);
  const transition = getTransitionById(catalog, state.pendingTransitionId);
  if (!transition) {
    return {
      state,
      success: false,
      message: 'No active galactic era transition.',
      nextEraId: state.eraId,
    };
  }

  const factionOutcome = getTransitionOutcomeForCharacter(transition, state, catalog);
  const choice = factionOutcome.choices.find((c) => c.id === choiceId);
  if (!choice) {
    return {
      state,
      success: false,
      message: 'Invalid transition choice.',
      nextEraId: state.eraId,
    };
  }

  // A historical transition cannot carry a replay-granted office into a new regime.
  if(isScenarioCurrentJob(state)&&!choice.isFactionPreservation&&!choice.isTimelineDivergence)state=reconcileSovereignAppointment(state,catalog,true);
  const updatedVitals = applyScaledStatMods(
    state,
    choice.stat_changes,
    choice.force_alignment_delta ?? 0
  );

  const factionRep = { ...state.factionRep };
  for (const [fid, delta] of Object.entries(choice.reputation_changes ?? {})) {
    factionRep[fid] = clamp((factionRep[fid] ?? 0) + delta, -100, 100);
  }

  // Handle Tier 6+ Faction Preservation Choice inside Era Transition (keeps current rank & tenure without crowning Emperor)
  if (choice.isFactionPreservation) {
    const profile = getTierAuthorityProfile(state, catalog),appointment=historicalAppointment(state,catalog);
    if (profile.rankTier < 6||!appointment) {
      return {
        state,
        success: false,
        message: `Faction Preservation requires Rank Tier 6+ (Current: Tier ${profile.rankTier}).`,
        nextEraId: state.eraId,
      };
    }

    const preservedEra = generatePreservedRegimeAlternateEra(
      state,
      catalog,
      choice.divergenceScenarioId
    );
    const gState = ensureGalacticTimelineState(state, catalog);
    const nextOverrides = { ...gState.planetControlOverrides };
    const nextPower = { ...gState.factionPowerBalance };
    nextPower[state.factionId] = clamp((nextPower[state.factionId] ?? 50) + 18, 10, 100);
    const actualSite=appointment.station.employer.planetId;
    if(getEffectivePlanetController(state,actualSite,catalog)===state.factionId)nextOverrides[actualSite]=state.factionId;

    const currentJob = findJobInStateOrCatalog(state, catalog, state.currentJobId);
    const preservedTenure = state.currentJobId ? Math.max(0, state.yearsInCurrentJob ?? 0) : 0;
    const triggeredTransitions = Array.from(
      new Set([...state.triggeredTransitions, transition.id])
    );

    const newLore: LoreEntry = {
      id: `lore_pres_${preservedEra.id}`,
      title: `${preservedEra.shortName} — Defying ${transition.title}`,
      category: 'eras',
      subtitle: preservedEra.loreTradition,
      eraIds: [state.eraId],
      factionIds: [state.factionId],
      summary: choice.outcome_text,
      body: `${choice.outcome_text} ${preservedEra.summary}`,
      keyFigures: [state.name],
    };

    const entry: ChronicleEntry = {
      id: makeLogId('trans_pres', state.currentYear, state.age, state.chronicle.length + 1),
      year: state.currentYear,
      age: state.age,
      type: 'milestone',
      title: `FACTION PRESERVED: ${preservedEra.name}`,
      body: `${choice.outcome_text} You remain ${currentJob?.title ?? `Tier ${profile.rankTier} Officer`} (Tier ${profile.rankTier}) with full promotion access toward Tier 15+ True Supremacy.`,
    };

    const preservedState: CharacterState = {
      ...state,
      factionId: choice.new_faction_id,
      factionRep,
      currentJobId: state.currentJobId,
      highestRankTier: Math.max(state.highestRankTier ?? 1, profile.rankTier),
      yearsInCurrentJob: preservedTenure,
      promotionMerit: state.promotionMerit,
      careerHistory: state.careerHistory,
      stats: updatedVitals.stats,
      statProgress: updatedVitals.statProgress,
      forceLevel: updatedVitals.forceLevel,
      forceAlignment: updatedVitals.forceAlignment,
      triggeredTransitions,
      pendingTransitionId: null,
      galacticState: {
        ...gState,
        timelineMode: 'divergent',
        divergenceCount: Math.max(1, gState.divergenceCount + 1),
        galacticStability: clamp(gState.galacticStability + 10, 0, 100),
        activeAlternateEra: preservedEra,
        planetControlOverrides: nextOverrides,
        factionPowerBalance: nextPower,
        proceduralLoreLog: [newLore, ...gState.proceduralLoreLog].slice(0, 20),
      },
      chronicle: prependChronicle(entry, state.chronicle),
    };

    return {
      success: true,
      message: `${choice.outcome_text}`,
      nextEraId: state.eraId,
      state: preservedState,
    };
  }

  // Handle Tier 15+ True Supremacy Timeline Divergence Choice inside Era Transition
  if (choice.isTimelineDivergence) {
    if (!isAgeInRange(state.age, AGE_GATES.SOVEREIGN_DIVERGENCE)) {
      return {
        state,
        success: false,
        message: `The sovereign appointment requires Age ${AGE_GATES.SOVEREIGN_DIVERGENCE}+; you may preserve your current posting.`,
        nextEraId: state.eraId,
      };
    }
    const profile = getTierAuthorityProfile(state, catalog);
    if (profile.rankTier < 15) {
      return {
        state,
        success: false,
        message: `Requires Rank Tier 15+ to claim True Supremacy & the Sovereign Throne (Current: Tier ${profile.rankTier}). Choose Faction Preservation while promoting past the Tier 14 Threshold.`,
        nextEraId: state.eraId,
      };
    }

    const gate=historicalApexGate(state,catalog),appointment=historicalAppointment(state,catalog),cost=historicalThroneCost(appointment?.job);
    if(gate.lock||!appointment||!Number.isFinite(state.credits)||state.credits<cost)return {state,success:false,message:gate.lock??'Insufficient personal implementation budget.',nextEraId:state.eraId};
    const paid=spendActionPoint(state,'directive:diverge_timeline');if(!paid.allowed)return {state,success:false,message:paid.message,nextEraId:state.eraId};
    const generatedEra = generateProceduralAlternateEra(
      state,
      catalog,
      choice.divergenceScenarioId,
      rng
    );
    const gState = ensureGalacticTimelineState(state, catalog);
    const nextOverrides = { ...gState.planetControlOverrides };
    const nextPower = { ...gState.factionPowerBalance };
    const founding=foundingImpact(state,catalog,generatedEra,profile.rankTier);
    const altEra=founding.alt,scope=(altEra as typeof altEra&{foundingScope?:{worldIds:string[]}}).foundingScope;
    if(!scope?.worldIds.length)return {state,success:false,message:'No verified controlled or contested founding site.',nextEraId:state.eraId};
    nextPower[state.factionId]=clamp((nextPower[state.factionId]??55)+founding.power,10,100);
    for(const id of scope.worldIds) nextOverrides[id]=state.factionId;

    const sovereignJob = altEra.proceduralJobs[0];
    const sovereignTier = sovereignJob?.rankTier ?? 15;
    const nextJobId = sovereignJob ? sovereignJob.id : state.currentJobId;
    const preservedSovereignTenure = 0;
    let careerHistory = [...state.careerHistory];
    if (sovereignJob && nextJobId !== state.currentJobId) {
      careerHistory = closeCurrentCareerEntry(careerHistory, state.currentYear);
      careerHistory.push({
        jobId: sovereignJob.id,
        title: sovereignJob.title,
        factionId: state.factionId,
        rankTier: sovereignJob.rankTier,
        startYear: state.currentYear,
        endYear: null,
        yearsServed: preservedSovereignTenure,
      });
    }

    const newLore: LoreEntry = {
      id: `lore_trans_${altEra.id}`,
      title: `${altEra.name} — Defying ${transition.title}`,
      category: 'eras',
      subtitle: altEra.loreTradition,
      eraIds: [state.eraId],
      factionIds: [state.factionId],
      summary: choice.outcome_text,
      body: `${choice.outcome_text} ${altEra.summary}`,
      keyFigures: [state.name],
    };

    const triggeredTransitions = Array.from(
      new Set([...state.triggeredTransitions, transition.id])
    );

    const entry: ChronicleEntry = {
      id: makeLogId('trans_div', state.currentYear, state.age, state.chronicle.length + 1),
      year: state.currentYear,
      age: state.age,
      type: 'milestone',
      title: `TIMELINE DIVERGENCE: ${altEra.name}`,
      body: `${choice.outcome_text} ${altEra.summary}`,
    };

    const divergedState: CharacterState = {
      ...paid.state,
      credits:state.credits-cost,
      apexPromotionProof:undefined,
      factionId: choice.new_faction_id,
      factionRep,
      currentJobId: nextJobId,
      apexPromotionProof: undefined,
      highestRankTier: Math.max(state.highestRankTier ?? 0, sovereignTier),
      yearsInCurrentJob: preservedSovereignTenure,
      promotionMerit: 0,
      workplace:state.workplace?{...state.workplace,salaryBonusPct:0}:undefined,
      careerHistory,
      stats: updatedVitals.stats,
      statProgress: updatedVitals.statProgress,
      forceLevel: updatedVitals.forceLevel,
      forceAlignment: updatedVitals.forceAlignment,
      triggeredTransitions,
      pendingTransitionId: null,
      galacticState: {
        timelineMode: 'divergent',
        divergenceCount: gState.divergenceCount + 1,
        galacticStability: clamp(gState.galacticStability + founding.stability, 0, 100),
        activeAlternateEra: altEra,
        planetControlOverrides: nextOverrides,
        factionPowerBalance: nextPower,
        activeGalacticDecrees: [
          {
            id: `dec_trans_${state.currentYear}`,
            title: `Sovereign Charter of ${altEra.name}`,
            kind: 'institution' as const,
            loreReference: altEra.loreTradition,
            enactedYear: state.currentYear,
            enactedByTitle: sovereignJob?.title ?? 'Supreme Sovereign',
            factionId: state.factionId,
            rankTier: sovereignTier,
            impactPct: founding.impactPct,
            summary: founding.summary,
            annualCreditModifier: 0,
            statBonus: { charisma: 5, intellect: 5, combat: 4, morale: 12 },
          },
          ...gState.activeGalacticDecrees.filter(d=>!d.id.startsWith('decree_div_')&&!d.id.startsWith('dec_trans_')),
        ].slice(0, 12),
        proceduralLoreLog: [newLore, ...gState.proceduralLoreLog].slice(0, 20),
      },
      chronicle: prependChronicle(entry, state.chronicle),
    };

    return {
      success: true,
      message: `${choice.outcome_text} Welcome to ${altEra.name}!`,
      nextEraId: state.eraId,
      state: syncServicePosting(settleBusinessCareerExit(state,sovereignJob?recordCareerPromotion(state,divergedState,catalogForCharacter(catalog,divergedState),sovereignJob):divergedState,catalog,'forced exit'),catalog),
    };
  }

  let careerHistory = closeCurrentCareerEntry(state.careerHistory, state.currentYear);
  const continuation = resolveTransitionContinuationJob(
    state,
    choice.new_job_id,
    choice.new_faction_id,
    catalog,
    undefined,
    transition.to_era
  );
  const nextJobId = continuation.eligible && continuation.job ? continuation.job.id : null;
  const nextEra = getEraById(catalog, transition.to_era);
  let resolvedNarrative = choice.outcome_text;
  const retainedTenureYears = nextJobId ? continuation.preservedTenureYears : 0;
  const retainedPromotionMerit = nextJobId
    ? continuation.preservedPromotionMerit
    : 0;

  if (nextJobId) {
    const targetJob = continuation.job ?? getJobById(catalog, nextJobId);
    careerHistory = [
      ...careerHistory,
      {
        jobId: nextJobId,
        title: targetJob?.title ?? nextJobId.replace(/_/g, ' '),
        factionId: targetJob?.faction ?? choice.new_faction_id,
        rankTier: targetJob?.rankTier ?? 1,
        startYear: state.currentYear,
        endYear: null,
        yearsServed: retainedTenureYears,
      },
    ];
    if (
      continuation.matchedFromCareer &&
      targetJob &&
      (targetJob.id !== choice.new_job_id || retainedTenureYears > 0)
    ) {
      const tenureClause =
        retainedTenureYears > 0
          ? `, retaining ${retainedTenureYears} yr${retainedTenureYears === 1 ? '' : 's'} of service tenure`
          : '';
      resolvedNarrative = `${choice.outcome_text} Continuing in your profession as ${targetJob.title} (Tier ${targetJob.rankTier}${tenureClause}).`;
    } else if(targetJob&&(targetJob.id!==choice.new_job_id||continuation.previousJobTitle)){
      resolvedNarrative=`The transition opens a new path under ${getFactionById(catalog,choice.new_faction_id)?.name??choice.new_faction_id}. Your actual posting is ${targetJob.title} (Tier ${targetJob.rankTier}); prior tenure and promotion merit do not transfer to this new appointment. Higher ranks must be earned through your career.`;
    }
  } else if (choice.new_job_id && continuation.reason) {
    const targetFactionName =
      getFactionById(catalog, choice.new_faction_id)?.name ?? choice.new_faction_id;
    const roleLabel = continuation.job?.title ?? 'an adult posting';
    if (state.age < continuation.minAge) {
      resolvedNarrative = `As ${transition.title} reshapes the galaxy, your family aligns with ${targetFactionName} entering ${nextEra?.name ?? transition.to_era}. At age ${state.age}, you are too young to begin ${roleLabel} (requires Age ${continuation.minAge}+), so you grow up as a youth dependent.`;
    } else {
      resolvedNarrative = `${choice.outcome_text} Unable to assume ${roleLabel} (${continuation.reason}); you enter the new era unassigned under ${targetFactionName}.`;
    }
  }

  const isYouthDependentTransition =
    state.age < 16 || Boolean(choice.new_job_id && state.age < continuation.minAge);

  let alive = state.alive;
  let causeOfDeath = state.causeOfDeath;
  let health = updatedVitals.stats.health;
  let minorDanger=false;

  if (isYouthDependentTransition) {
    // Young children / youth dependents transition safely with their families rather than
    // rolling adult frontline combat fatality or lethal wound penalties.
    const rawHealthDelta = choice.stat_changes?.health ?? 0;
    if (rawHealthDelta < -4) {
      health = clamp(state.stats.health - 4, 25, 100);
    } else if (health < 25) {
      health = 25;
    }
  } else if (choice.death_chance > 0 && rng() * 100 < choice.death_chance) {
    if(childHazardAt(state.age)){minorDanger=true;health=1;}
    else {alive = false;
    health = 0;
    causeOfDeath = `Perished during ${transition.title} (${formatGalacticYear(state.currentYear)}).`;}
  } else if (health <= 0) {
    if(childHazardAt(state.age)){minorDanger=true;health=1;}
    else {alive = false;
    causeOfDeath = `Died from wounds suffered during ${transition.title} (${formatGalacticYear(state.currentYear)}).`;}
  }

  const triggeredTransitions = Array.from(
    new Set([...state.triggeredTransitions, transition.id])
  );

  const entry: ChronicleEntry = {
    id: makeLogId('trans', state.currentYear, state.age, state.chronicle.length + 1),
    year: state.currentYear,
    age: state.age,
    type: alive ? 'milestone' : 'death',
    title: `${transition.title} → ${nextEra?.name ?? transition.to_era}`,
    body: alive ? resolvedNarrative : `${resolvedNarrative} ${causeOfDeath}`,
  };

  const transitionedRankTier = continuation.job?.rankTier ?? 1;

  const prevDivState = state.divergenceEngine ? ensureReactiveDivergenceState(state) : null;
  const carriedDivState =
    prevDivState && (prevDivState.splinters?.length ?? 0) > 0
      ? {
          ...prevDivState,
          splinters: carrySplintersAcrossEra(
            prevDivState.splinters,
            transition.to_era,
            nextEra?.name ?? transition.to_era,
            catalog
          ),
        }
      : state.divergenceEngine;

  const continuedClonePosting=nextJobId&&continuation.job?.serviceGroup==='clone'&&state.serviceObligation?.group==='clone'&&state.serviceObligation.status==='active';
  const transitionedState: CharacterState = {
    ...state,
    ...(continuedClonePosting?{serviceObligation:{...state.serviceObligation!,entryJobId:servicePostingId(transition.to_era,'clone',choice.new_faction_id),factionId:choice.new_faction_id}}:{}),
    eraId: transition.to_era,
    factionId: choice.new_faction_id,
    factionRep,
    currentJobId: nextJobId,
    apexPromotionProof: nextJobId===state.currentJobId?state.apexPromotionProof:undefined,
    highestRankTier: Math.max(
      state.highestRankTier ?? 1,
      nextJobId ? transitionedRankTier : 1,
      continuation.previousRankTier ?? 1
    ),
    yearsInCurrentJob: retainedTenureYears,
    promotionMerit: retainedPromotionMerit,
    careerHistory,
    alive,
    causeOfDeath,
    stats: { ...updatedVitals.stats, health },
    statProgress: updatedVitals.statProgress,
    forceLevel: updatedVitals.forceLevel,
    forceAlignment: updatedVitals.forceAlignment,
    triggeredTransitions,
    pendingTransitionId: null,
    ...(carriedDivState ? { divergenceEngine: carriedDivState } : {}),
    chronicle: prependChronicle(entry, state.chronicle),
  };

  const guardedTransitionState = !transitionedState.alive
    ? tryConsumeBloodOathShield(transitionedState)
    : minorDanger?queueGuardianRescue(transitionedState,{kind:'era-transition',sourceId:transition.id,label:'Serious danger during '+transition.title,hazardAge:state.age},catalog):transitionedState;
  const survivedTransition = guardedTransitionState.alive;

  if (survivedTransition && nextJobId) {
    const nextJob = continuation.job ?? getJobById(catalog, nextJobId);
    const ms = findTriggeredCareerMilestone(guardedTransitionState, nextJob, catalog);
    if (ms && !guardedTransitionState.pendingCareerMilestoneId) {
      guardedTransitionState.pendingCareerMilestoneId = ms.id;
    }
  }

  // If a Force-sensitive child turned 4 on the exact year of an era transition,
  // queue the Age 4 Jedi Seeker recruitment pop-up right after the transition resolves.
  if (
    survivedTransition &&
    !guardedTransitionState.pendingEventId &&
    shouldTriggerAge4JediSeekerEvent(guardedTransitionState, catalog)
  ) {
    const seekerEvent = buildAge4JediSeekerEvent(guardedTransitionState, catalog);
    if (seekerEvent) {
      registerProceduralJobsAndEvents([], [seekerEvent]);
      guardedTransitionState.pendingEventId = seekerEvent.id;
      guardedTransitionState.pendingProceduralEvent = seekerEvent;
    }
  }

  const settled=reconcileElectionEraTransition(state,syncServicePosting(settleBusinessCareerExit(state,guardedTransitionState,catalog,'forced exit'),catalog),catalog);
  const destinationJob=settled.currentJobId===nextJobId?continuation.job:getJobById(catalog,settled.currentJobId);
  const appointed=recordCareerTransition(state,settled,catalog,destinationJob??undefined);
  const detail=transitionCareerReceipt(priorState,appointed,catalog,continuation);
  const recorded={...appointed,chronicle:appointed.chronicle.map(e=>e.id===entry.id?{...e,body:e.body+' '+detail}:e)};
  return {
    success: true,
    message: (survivedTransition ? resolvedNarrative : causeOfDeath ?? resolvedNarrative)+' '+detail,
    nextEraId: transition.to_era,
    state: beginThread(recorded, 'era', transition.title + ' · ' + choice.label,
      { subject: nextEra?.name ?? transition.to_era, variant: state.factionId !== choice.new_faction_id }),
  };
}
