import { catalogForCharacter } from '../governance/registry';
import { AGE_GATES, checkEventAgeAccess, getJobMinimumAge } from '../ageAndRoleGates';
import { freshPool } from '../infiniteLives';
import { computeLoreMasterySummary, getCharacterRankTier } from '../livingHistory';
import { getUniversalCreditRiskEvents } from '../creditSinks';
import type { CharacterState, EligibilityResult, EventChoice, EventData, GameCatalog } from '../types';
import { generateHighTierGovernanceEvents } from '../governance/events';
import { registerProceduralStateContent } from '../governance/registry';
import { ADULT_AGE, MIN_MARRIAGE_AGE, MIN_DEFECTION_AGE } from '../enginePrimitives';
import type { RngFn } from '../enginePrimitives';
import { EVENT_CHOICE_AGE_FLOORS } from '../eventAgeRules';
import { JEDI_YOUNGLING_CONFIG, getJediYounglingEraConfig } from '../jediYounglingRecruitment';
import { evaluateStatCheck, getJobById } from '../catalogIndex';
import { checkJobEligibility } from './employment';
import { quoteServiceExit } from '../serviceObligations';
import { isGarCloneJob } from '../serviceJobCatalog';
import { isBusinessOwnerJob } from '../venuePortfolio';
import { isOrganicPromotionTarget,organicOfferTarget,organicPromotionOfferMatches,organicReviewState,organicPromotionPrefix,promotionDeclineChoice } from './pulse/career';

export const RANDOM_EVENT_CHANCE = 0.78;

export function selectWeightedEvent(
  state: CharacterState,
  catalog: GameCatalog,
  rng: RngFn = Math.random
): EventData | null {
  catalog = catalogForCharacter(catalog,state);
  registerProceduralStateContent(state);
  const isMinor = state.age < ADULT_AGE;
  const altEvents = state.galacticState?.activeAlternateEra?.proceduralEvents ?? [];
  const highTierEvents = generateHighTierGovernanceEvents(state, catalog);
  const universalCreditRiskEvents =
    catalog.events.length >= 5 ? getUniversalCreditRiskEvents() : [];
  const combinedPool = [
    ...altEvents,
    ...highTierEvents,
    ...universalCreditRiskEvents,
    ...catalog.events,
  ];
  const candidates = combinedPool.filter((ev) => {
    if (!ev.choices.length) return false;
    if (ev.unique && state.triggeredUniqueEvents.includes(ev.id)) return false;
    const maxAge = ev.max_age ?? ev.maxAge ?? 200;
    if (!checkEventAgeAccess(state.age, ev).allowed) return false;
    const reqForce = ev.force_sensitive_only ?? ev.requiresForceSensitive ?? false;
    if (reqForce && !state.forceSensitive) return false;
    const eras = ev.eras ?? [];
    if (eras.length > 0 && !eras.includes(state.eraId)) return false;
    const reqFactions = ev.required_factions ?? ev.factions ?? [];
    if (reqFactions.length > 0 && !reqFactions.includes(state.factionId)) return false;
    const reqJobs = ev.required_jobs ?? ev.jobIds ?? [];
    if (reqJobs.length > 0 && (!state.currentJobId || !reqJobs.includes(state.currentJobId))) {
      return false;
    }
    // Age-appropriateness guard: infants/toddlers (0-4) only roll early-childhood events (maxAge <= 12),
    // and unemployed minors never roll adult career or underworld events.
    if (state.age <= 4 && maxAge > 12) {
      return false;
    }
    if (isMinor) {
      if (ev.category === 'career' && (reqJobs.length === 0 || !state.currentJobId)) {
        return false;
      }
      if (ev.category === 'underworld' && maxAge > ADULT_AGE) {
        return false;
      }
    }
    // Ensure at least one choice in the event is actually available to the character
    if (
      ev.choices.length > 0 &&
      !ev.choices.some((c) => checkEventChoiceAvailable(state, c, catalog, ev).eligible)
    ) {
      return false;
    }
    return true;
  });

  // A catalog can contain equivalent dispatches with separate era IDs. Use
  // normalized titles for recent memory as well as IDs (aliases are not fresh).
  const titleKey = (title: string) => title.trim().toLowerCase().replace(/\s+/g, ' ');
  const recentYears = (state.chronicle ?? []).filter(c => c.type === 'event' || c.type === 'milestone');
  const recentTitles = new Set<string>();
  const titleCounts = new Map<string,number>();
  for (const e of recentYears) {
    const title=titleKey(e.title);
    if(e.year>=state.currentYear-4)recentTitles.add(title);
    titleCounts.set(title,(titleCounts.get(title)??0)+1);
  }
  const freshTitles = candidates.filter(ev => !recentTitles.has(titleKey(ev.title)));
  const poolAfterRecent = freshPool(freshTitles.length ? freshTitles : candidates, state.lifeLine?.recent);
  if (poolAfterRecent.length === 0) return null;
  const seenIds = new Set(state.triggeredUniqueEvents ?? []);
  const seenTitles = titleCounts;
  const unseenThisLife = poolAfterRecent.filter(
    (ev) => !seenIds.has(`seen:${ev.id}`) && !seenTitles.has(titleKey(ev.title))
  );
  const eligible = unseenThisLife.length > 0 ? unseenThisLife : poolAfterRecent;

  const getEffectiveWeight = (ev: EventData): number => {
    // Once a small pool has been exhausted, favour the episodes the player
    // experienced least often, without starving its original weighted risks.
    const repeatCount = titleCounts.get(titleKey(ev.title))??0;
    const base = Math.max(1, ev.weight) / (1 + Math.min(repeatCount, 8) * 0.65);
    if (!ev.id.startsWith('univ_')) return base;
    if (isMinor && state.credits < 250) {
      return Math.max(0.4, base * 0.25);
    }
    return Math.max(1, base * 0.5);
  };

  const totalWeight = eligible.reduce((sum, ev) => sum + getEffectiveWeight(ev), 0);
  let roll = rng() * totalWeight;
  for (const ev of eligible) {
    roll -= getEffectiveWeight(ev);
    if (roll <= 0) return ev;
  }
  return eligible[eligible.length - 1];
}

export function checkEventChoiceAvailable(
  state: CharacterState,
  choice: EventChoice,
  catalog?: GameCatalog,
  event?: EventData
): EligibilityResult {
  if(catalog) catalog = catalogForCharacter(catalog,state);
  const reasons: string[] = [];
  const pending = event ?? (state.pendingProceduralEvent?.id === state.pendingEventId ? state.pendingProceduralEvent : undefined) ??
    catalog?.events.find(e => e.id === state.pendingEventId);
  const age4Induction = pending?.id === JEDI_YOUNGLING_CONFIG.eventId &&
    choice.id === 'join_jedi_temple_coruscant' && state.age === JEDI_YOUNGLING_CONFIG.triggerAge &&
    state.forceSensitive && Boolean(getJediYounglingEraConfig(state.eraId));
  const legacyJediScout = pending?.id === 'cw_ev_27_child_jedi_scout' && choice.id === 'scout_join' &&
    state.age >= AGE_GATES.JEDI_YOUNGLING && state.forceSensitive;
  const guardianJediInduction = age4Induction || legacyJediScout;
  let ageFloor = Math.max(choice.requirements?.minAge ?? 0, EVENT_CHOICE_AGE_FLOORS[choice.id] ?? 0);
  // Organic career offers encode the job in the event ID, not assign_job_id.
  // Check them here too, so the UI and direct resolution agree after an era or age change.
  const entryOffer = pending?.id.startsWith('living_career_entry__') && choice.id === 'lp_entry_accept';
  const promotionOffer = pending?.id.startsWith(organicPromotionPrefix) && ['lp_promo_accept','lp_promo_negotiate','lp_promo_bonus_stay'].includes(choice.id);
  if (pending && (entryOffer || promotionOffer)) {
    const job=catalog?organicOfferTarget(state,pending.id,catalog):undefined;
    if(!job) reasons.push('This career offer is no longer available. You can decline it.');
    else {
      ageFloor=Math.max(ageFloor,getJobMinimumAge(job));
      if (job.rankTier >= 15) {
        reasons.push('Sovereign appointments require earned advancement through your current career.');
      } else if (isBusinessOwnerJob(job.id) || (promotionOffer && isBusinessOwnerJob(state.currentJobId))) {
        reasons.push('Company ownership and progression must be managed through Company HQ.');
      } else if (entryOffer && state.currentJobId) {
        reasons.push('You already have a role; this entry offer is no longer available.');
      } else if (entryOffer && catalog) {
        const eligibility = checkJobEligibility(state,job,catalog);
        if(!eligibility.eligible) reasons.push(...eligibility.reasons);
      } else if (promotionOffer && catalog && (!organicPromotionOfferMatches(state,pending,job)||!isOrganicPromotionTarget(organicReviewState(state,pending),job.id,catalog))) {
        reasons.push('This opening is not a declared promotion from your current role.');
      }
    }
  }
  // Some old era catalogs use the politics category even though older type enums omit it.
  if (String(pending?.category) === 'politics') ageFloor = Math.max(ageFloor, AGE_GATES.SENATE_FLOOR_POLITICS);
  if (pending?.category === 'underworld') ageFloor = Math.max(ageFloor, AGE_GATES.CONTRABAND_SMUGGLING);
  for (const outcome of [choice.success_outcome, choice.fail_outcome]) {
    if (!outcome) continue;
    if (outcome.grant_faction && outcome.grant_faction !== state.factionId && !guardianJediInduction)
      ageFloor = Math.max(ageFloor, catalog&&quoteServiceExit(state,catalog)?18:MIN_DEFECTION_AGE);
    if (outcome.move_to_planet_id && outcome.move_to_planet_id !== state.currentPlanetId && !guardianJediInduction)
      ageFloor = Math.max(ageFloor, AGE_GATES.SOLO_TRAVEL);
    if (outcome.assign_job_id) {
      const job = catalog && getJobById(catalog, outcome.assign_job_id);
      if(job&&job.rankTier>=15&&job.id!==state.currentJobId) reasons.push('Sovereign appointments require earned advancement through your current career.');
      if(job&&((isGarCloneJob(job)&&state.speciesId!=='clone')||(job.requirements.species?.length&&!job.requirements.species.includes(state.speciesId))||(job.requirements.originId&&job.requirements.originId!==state.originId))) reasons.push('This posting requires a different species or service upbringing.');
      if(job&&catalog&&quoteServiceExit(state,catalog,job)&&!guardianJediInduction) ageFloor=Math.max(ageFloor,18);
      ageFloor = Math.max(ageFloor, job ? getJobMinimumAge(job) : ADULT_AGE);
      if (job && job.faction !== state.factionId && job.faction !== 'independent_civilian' && !guardianJediInduction)
        ageFloor = Math.max(ageFloor, MIN_DEFECTION_AGE);
    }
    if (outcome.corruption_delta && outcome.corruption_delta > 0 || outcome.impeach_or_demote || outcome.rival_seize_planets || outcome.repeal_newest_decree)
      ageFloor = Math.max(ageFloor, AGE_GATES.SENATE_FLOOR_POLITICS);
    // A child can witness persecution or evade danger; jail consequences alone
    // are not proof a story choice is an adult crime. Lock authored crime choices.
  }
  if (choice.effects?.defectToFaction && choice.effects.defectToFaction !== state.factionId)
    ageFloor = Math.max(ageFloor, catalog&&quoteServiceExit(state,catalog)?18:MIN_DEFECTION_AGE);
  if (state.age < ageFloor) reasons.push(`Requires Age ${ageFloor}+`);
  if (pending && !checkEventAgeAccess(state.age, pending).allowed)
    reasons.push(checkEventAgeAccess(state.age, pending).reason ?? 'Outside event age range.');
  if (pending?.requiresForceSensitive || pending?.force_sensitive_only) {
    if (!state.forceSensitive) reasons.push('Force Sensitive only');
  }
  if (choice.requirements) {
    if (
      typeof choice.requirements.minCredits === 'number' &&
      state.credits < choice.requirements.minCredits
    ) {
      reasons.push(`Need ${choice.requirements.minCredits.toLocaleString()} cr`);
    }
    if (choice.requirements.requiresForceSensitive && !state.forceSensitive) {
      reasons.push('Force Sensitive only');
    }
    if (choice.requirements.minStats) {
      for (const [k, reqVal] of Object.entries(choice.requirements.minStats)) {
        if (typeof reqVal === 'number') {
          const cur =
            k === 'intellect' || k === 'combat' || k === 'charisma'
              ? evaluateStatCheck(state, { stat: k, threshold: reqVal }, catalog).current
              : (state.stats[k as keyof typeof state.stats] ?? 0);
          if (cur < reqVal) {
            reasons.push(`${k[0].toUpperCase() + k.slice(1)} ${reqVal}+`);
          }
        }
      }
    }
    if (typeof choice.requirements.minRankTier === 'number') {
      const rankTier = getCharacterRankTier(state, catalog);
      if (rankTier < choice.requirements.minRankTier) {
        reasons.push(`Requires Rank Tier ${choice.requirements.minRankTier}+ (Current: Tier ${rankTier})`);
      }
    }
    if (choice.requirements.requiresLoreCategory) {
      const loreSum = computeLoreMasterySummary(state, catalog);
      const count = loreSum.countsByCategory[choice.requirements.requiresLoreCategory] ?? 0;
      if (count < 1) {
        const catNice = choice.requirements.requiresLoreCategory.replace(/_/g, ' ');
        reasons.push(`Requires studying 1 ${catNice} Codex entry`);
      }
    }
    if (typeof choice.requirements.minLoreStudied === 'number') {
      const loreSum = computeLoreMasterySummary(state, catalog);
      if (loreSum.totalMasteryPoints < choice.requirements.minLoreStudied) {
        reasons.push(`Requires Lore Mastery ${choice.requirements.minLoreStudied}+ (Current: ${loreSum.totalMasteryPoints})`);
      }
    }
  }


  // Prevent minors from choosing adult romantic partner outcomes in special events
  const relRole = choice.effects?.addRelationship?.role?.toLowerCase();
  if (
    (relRole === 'partner' || relRole === 'spouse' || relRole === 'lover' || relRole === 'boyfriend' || relRole === 'girlfriend') &&
    state.age < MIN_MARRIAGE_AGE &&
    !reasons.some((r) => r.includes('Requires Age'))
  ) {
    reasons.push(`Requires Age ${MIN_MARRIAGE_AGE}+`);
  }

  return { eligible: reasons.length === 0, reasons };
}

/** Hide age-ineligible branches, but retain ordinary skill and resource locks. */
export function getVisibleEventChoices(state: CharacterState, event: EventData, catalog?: GameCatalog): EventChoice[] {
  const choices=event.id.startsWith(organicPromotionPrefix)&&!event.choices.some(c=>c.id===promotionDeclineChoice.id)?[...event.choices,promotionDeclineChoice]:event.choices;
  return choices.filter(choice => !checkEventChoiceAvailable(state, choice, catalog, event).reasons.some(reason =>
    /^Requires Age |^Event is only available at Ages |^Outside event age range/.test(reason)));
}
