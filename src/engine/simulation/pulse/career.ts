import { getEarnedCareerPromotionGate } from '../../governance/apexProof';
import { getBusinessTierFromJobId } from '../../businessEmpire';
import { getJobMinimumAge, isJobAgeEligible } from '../../ageAndRoleGates';
import { ADULT_AGE } from '../../enginePrimitives';
import type { RngFn } from '../../enginePrimitives';
import { getJobById } from '../../catalogIndex';
import type { CharacterState, EventChoice, EventData, GameCatalog, JobData } from '../../types';
import { pick, makePulseChoice } from './choices';
import { createJobEligibilityChecker } from '../employment';
import { checkPromotionEligibility } from '../promotions';

export const organicPromotionPrefix='living_career_promo__';
export const organicEntryPrefix='living_career_entry__';
export const promotionDeclineChoice:EventChoice={id:'lp_promo_decline',label:'Decline this review',description:'Keep your existing appointment without signing anything.',effects:{}};
/** Match the exact current-year ID, including IDs whose literal underscores survive encodeURIComponent. */
export function organicOfferTarget(state:CharacterState,eventId:string,catalog:GameCatalog):JobData|undefined{
 const prefix=eventId.startsWith(organicPromotionPrefix)?organicPromotionPrefix:eventId.startsWith(organicEntryPrefix)?organicEntryPrefix:undefined;
 if(!prefix)return;
 const end=eventId.lastIndexOf('__');
 if(end<prefix.length||eventId.slice(end+2)!==String(state.currentYear))return;
 try{
  const job=getJobById(catalog,decodeURIComponent(eventId.slice(prefix.length,end)));
  return job&&eventId===prefix+encodeURIComponent(job.id)+'__'+state.currentYear?job:undefined;
 }catch{return undefined;}
}
function promotionBinding(s:CharacterState,targetId:string):NonNullable<EventData['organicPromotion']>{
 return {owner:s.id,route:s.timeline?.id??s.id,year:s.currentYear,eraId:s.eraId,jobId:s.currentJobId??'',targetId,planetId:s.currentPlanetId,
  appointment:JSON.stringify([s.careerHistory.map(h=>[h.jobId,h.startYear,h.endYear]),s.careerNetwork?.owner===s.id?s.careerNetwork.active?.id:undefined])};
}
export function organicPromotionOfferMatches(s:CharacterState,event:EventData,target:JobData):boolean{
 const binding=event.organicPromotion,expected=promotionBinding(s,target.id);
 return !s.triggeredUniqueEvents?.includes('seen:'+event.id)&&!!binding&&Object.keys(expected).every(k=>expected[k as keyof typeof expected]===binding[k as keyof typeof binding]);
}
/** Ignore only the exact pending review being resolved, not any other mandatory gate. */
export function organicReviewState(s:CharacterState,event:EventData):CharacterState{
 return s.pendingEventId===event.id&&s.pendingProceduralEvent?.id===event.id?{...s,pendingEventId:null,pendingProceduralEvent:null}:s;
}
function declaredPromotionTargets(job: JobData): string[] {
  return [...new Set([
    job.promotionPath?.nextJobId ?? job.promotion_path,
    ...(job.promotionPath?.branchJobIds ?? job.promotion_paths ?? []),
  ].filter((id): id is string => Boolean(id)))];
}

function findNextPromotionJob(currentJob: JobData, catalog: GameCatalog): JobData | null {
  // A role without an explicit promotion path is not a ladder to an unrelated
  // job of the same faction and next tier.
  return declaredPromotionTargets(currentJob).map(id => getJobById(catalog,id))
    .find(job => job && job.rankTier === currentJob.rankTier+1 && job.rankTier < 15 && !getBusinessTierFromJobId(job.id)) ?? null;
}

/** A stale review may never appoint somebody outside the declared current-role path. */
export function isOrganicPromotionTarget(state: CharacterState, targetId: string, catalog: GameCatalog): boolean {
  const current = getJobById(catalog,state.currentJobId);
  const target = getJobById(catalog,targetId);
  return Boolean(current && target && target.rankTier===current.rankTier+1 && target.rankTier < 15 && getEarnedCareerPromotionGate(state,target.rankTier,catalog,current).met && !getBusinessTierFromJobId(current.id) &&
    !getBusinessTierFromJobId(target.id) && isJobAgeEligible(state.age,current) &&
    isJobAgeEligible(state.age,target) && declaredPromotionTargets(current).includes(targetId) && checkPromotionEligibility(state,catalog,targetId).eligible);
}

/**
 * 3. ORGANIC CAREER PROMOTIONS & WORKPLACE DRAMA
 * Proactively delivers Boss Performance Reviews, Promotion Offers, Headhunter Poaches,
 * and Coworker Drama right on Advance 1 Year — and offers unemployed young adults a clean career entry!
 */
export function evaluateOrganicCareerEvent(
  state: CharacterState,
  catalog: GameCatalog,
  rng: RngFn
): EventData | null {
  if (!state.alive || state.prison || state.age < ADULT_AGE || state.retirement) return null;
  const yr = state.currentYear;

  // A. Unemployed young adult entry-level recruiter offer
  if (!state.currentJobId) {
    if (state.age > 38) return null;
    if (rng() > 0.36) return null;
    const checkEligibility=createJobEligibilityChecker(state,catalog);
    const entryPool = catalog.jobs.filter(
      (j) =>
        j.rankTier <= 2 && !getBusinessTierFromJobId(j.id) && checkEligibility(j).eligible &&
        (j.faction === state.factionId || Boolean(j.civilianInstitution)) &&
        (!j.requirements.force.requiredSensitive || state.forceSensitive) &&
        (!j.era.length || j.era.includes(state.eraId))
    );
    const fallbackPool =
      entryPool.length > 0
        ? entryPool
        : catalog.jobs.filter(
            (j) =>
              j.rankTier <= 2 && !getBusinessTierFromJobId(j.id) && checkEligibility(j).eligible &&
              (!j.requirements.force.requiredSensitive || state.forceSensitive) &&
              (!j.era.length || j.era.includes(state.eraId))
          );
    if (fallbackPool.length === 0) return null;
    const offered = pick(fallbackPool, rng);
    return {
      id: `living_career_entry__${encodeURIComponent(offered.id)}__${yr}`,
      title: `Recruiter Offer: ${offered.title}`,
      category: 'career',
      min_age: Math.max(ADULT_AGE,getJobMinimumAge(offered)),
      max_age: 65,
      force_sensitive_only: false,
      weight: 10,
      prompt: `A sector talent scout impressed by your profile reaches out with an immediate opening as ${offered.title} (${offered.salary.toLocaleString()} cr/yr).`,
      choices: [
        makePulseChoice(
          'lp_entry_accept',
          `Accept Post as ${offered.title} (+${Math.round(offered.salary * 0.2).toLocaleString()} cr bonus)`,
          `You sign the appointment slate on the spot and step into your new desk as ${offered.title}!`,
          {
            credits_delta: Math.round(offered.salary * 0.2),
            stat_changes: { morale: 8, charisma: 2 },
            risk_hint: 'Starts career ladder',
          }
        ),
        makePulseChoice(
          'lp_entry_decline',
          'Decline & Stay Independent',
          'You thank the scout politely and keep your schedule open for now.',
          { stat_changes: { morale: 2 } }
        ),
      ],
    };
  }

  // B. Employed adult: Promotion Review / Headhunter Poach / Coworker Drama
  const currentJob = getJobById(catalog, state.currentJobId);
  // Owners progress through their actual company, not a fictional boss review/signing bonus.
  if (!currentJob || !isJobAgeEligible(state.age,currentJob) || getBusinessTierFromJobId(currentJob.id)) return null;

  const boss = (state.relationships ?? []).find((r) => r.alive !== false && r.role === 'Boss');
  const coworker = (state.relationships ?? []).find((r) => r.alive !== false && r.role === 'Coworker');
  const bossName = boss?.name ?? 'Your Division Director';
  const candidate = findNextPromotionJob(currentJob, catalog);
  const nextJob = candidate && isOrganicPromotionTarget(state,candidate.id,catalog) ? candidate : null;

  const merit = state.promotionMerit ?? 0;
  const tenure = state.yearsInCurrentJob ?? 0;
  const promoReadinessChance =
    nextJob && (tenure >= 2 || merit >= 30)
      ? tenure >= 4 || merit >= 55
        ? 0.42
        : 0.24
      : 0;

  // 1) Interactive Boss Review & Promotion Offer
  if (nextJob && promoReadinessChance > 0 && rng() < promoReadinessChance) {
    const signingBonus = Math.max(800, Math.round(nextJob.salary * 0.25));
    const negotiateBonus = Math.round(signingBonus * 1.7);
    const checkThreshold = Math.min(72, Math.max(24, 18 + nextJob.rankTier * 4));
    const isStrongCandidate = merit >= 50 || tenure >= 4;

    return {
      id: `living_career_promo__${encodeURIComponent(nextJob.id)}__${yr}`,
      organicPromotion:promotionBinding(state,nextJob.id),
      title: `Promotion Review: ${nextJob.title}`,
      category: 'career',
      min_age: Math.max(ADULT_AGE,getJobMinimumAge(nextJob)),
      max_age: 140,
      force_sensitive_only: false,
      weight: 10,
      prompt: `${bossName} calls you into the corner office. Impressed with your ${tenure} yr${tenure === 1 ? '' : 's'} as ${currentJob.title}, leadership is weighing you for ${nextJob.title} (${nextJob.salary.toLocaleString()} cr/yr).`,
      choices: [
        makePulseChoice(
          'lp_promo_accept',
          `Accept Promotion to ${nextJob.title} (+${signingBonus.toLocaleString()} cr)`,
          `Congratulations! You step up to ${nextJob.title} (Tier ${nextJob.rankTier}) with a crisp signing bonus!`,
          isStrongCandidate
            ? {
                credits_delta: signingBonus,
                stat_changes: { morale: 12, charisma: 2, intellect: 2 },
                risk_hint: `Promotes to Tier ${nextJob.rankTier}`,
              }
            : {
                stat_check: { stat: 'intellect', threshold: checkThreshold },
                credits_delta: signingBonus,
                stat_changes: { morale: 12, intellect: 3 },
                failure_text: 'The review board asks for one more strong cycle—but grants you a +15 merit fast-track note.',
                failure_credits_delta: Math.round(signingBonus * 0.25),
                failure_stat_changes: { morale: -2, intellect: 2 },
                risk_hint: `Intellect ${checkThreshold}+ · Tier ${nextJob.rankTier}`,
              }
        ),
        makePulseChoice(
          'lp_promo_negotiate',
          `Counter-Offer for Executive Package (+${negotiateBonus.toLocaleString()} cr)`,
          `Your sharp negotiation wins both the ${nextJob.title} rank AND an executive signing package!`,
          {
            stat_check: { stat: 'charisma', threshold: checkThreshold + 4 },
            credits_delta: negotiateBonus,
            stat_changes: { morale: 15, charisma: 4 },
            failure_text: `${bossName} balks at the extra stipend, keeping you at ${currentJob.title} with a modest merit bump.`,
            failure_credits_delta: 400,
            failure_stat_changes: { morale: -4 },
            risk_hint: `Charisma ${checkThreshold + 4}+ · Big bonus`,
          }
        ),
        makePulseChoice(
          'lp_promo_bonus_stay',
          `Take Annual Bonus & Stay (+${Math.round(currentJob.salary * 0.35).toLocaleString()} cr)`,
          `You decline extra stress this year and pocket a generous loyalty bonus instead.`,
          {
            credits_delta: Math.round(currentJob.salary * 0.35),
            stat_changes: { morale: 6, health: 2 },
          }
        ),
        promotionDeclineChoice,
      ],
    };
  }

  // 2) Workplace Drama / Coworker Sabotage (creates juicy BitLife office tension!)
  if (coworker && rng() < 0.14) {
    const raiseBonus = Math.max(900, Math.round(currentJob.salary * 0.28));
    return {
      id: `living_career_drama__${encodeURIComponent(coworker.id)}__${yr}`,
      title: `Office Sabotage: ${coworker.name}`,
      category: 'career',
      min_age: ADULT_AGE,
      max_age: 140,
      force_sensitive_only: false,
      weight: 9,
      prompt: `Moments before the quarterly briefing, you catch ${coworker.name} quietly pasting their name onto your sector forecast for ${bossName}.`,
      choices: [
        makePulseChoice(
          'lp_drama_expose',
          'Present Timestamped Holo-Logs Live',
          `${bossName} halts the meeting, commends your precision, and awards you an immediate merit bonus!`,
          {
            stat_check: { stat: 'intellect', threshold: 34 },
            credits_delta: raiseBonus,
            stat_changes: { intellect: 3, morale: 10 },
            failure_text: 'The logs glitch mid-meeting—turning the room awkward before things move on.',
            failure_stat_changes: { morale: -6 },
            risk_hint: 'Intellect check · Turns coworker into Rival',
          }
        ),
        makePulseChoice(
          'lp_drama_confront',
          'Pull Them Aside & Demand Joint Credit',
          `${coworker.name} flushes red, restores your credit line, and owes you a real favor going forward.`,
          {
            stat_check: { stat: 'charisma', threshold: 32 },
            credits_delta: Math.round(raiseBonus * 0.55),
            stat_changes: { charisma: 3, morale: 6 },
            failure_text: 'They shrug off your warning, straining your workplace truce.',
            failure_stat_changes: { morale: -4 },
            risk_hint: 'Charisma check · Keeps peace',
          }
        ),
        makePulseChoice(
          'lp_drama_letgo',
          'Let It Slide & Outperform Next Quarter',
          'You stay above office pettiness and quietly log extra credentials for your own review.',
          {
            stat_changes: { morale: 2, intellect: 2 },
          }
        ),
      ],
    };
  }

  return null;
}
