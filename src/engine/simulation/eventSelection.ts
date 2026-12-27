import { AGE_GATES, checkEventAgeAccess, getJobMinimumAge, isJobAgeEligible } from '../ageAndRoleGates';
import { freshPool } from '../infiniteLives';
import { computeLoreMasterySummary, getCharacterRankTier } from '../livingHistory';
import { getUniversalCreditRiskEvents } from '../creditSinks';
import type { CharacterState, EligibilityResult, EventChoice, EventData, GameCatalog } from '../types';
import { generateHighTierGovernanceEvents } from '../governance/events';
import { registerProceduralStateContent } from '../governance/registry';
import { ADULT_AGE, MIN_MARRIAGE_AGE } from '../enginePrimitives';
import type { RngFn } from '../enginePrimitives';
import { evaluateStatCheck, getJobById } from '../catalogIndex';

export const RANDOM_EVENT_CHANCE = 0.78;

export function selectWeightedEvent(
  state: CharacterState,
  catalog: GameCatalog,
  rng: RngFn = Math.random
): EventData | null {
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
      !ev.choices.some((c) => checkEventChoiceAvailable(state, c, catalog).eligible)
    ) {
      return false;
    }
    return true;
  });

  const poolAfterRecent = freshPool(candidates, state.lifeLine?.recent);
  if (poolAfterRecent.length === 0) return null;
  const seenIds = new Set(state.triggeredUniqueEvents ?? []);
  const seenTitles = new Set(
    (state.chronicle ?? [])
      .filter((c) => c.type === 'event' || c.type === 'milestone')
      .map((c) => c.title)
  );
  const unseenThisLife = poolAfterRecent.filter(
    (ev) => !seenIds.has(`seen:${ev.id}`) && !seenTitles.has(ev.title)
  );
  const eligible = unseenThisLife.length > 0 ? unseenThisLife : poolAfterRecent;

  const getEffectiveWeight = (ev: EventData): number => {
    const base = Math.max(1, ev.weight);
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
  catalog?: GameCatalog
): EligibilityResult {
  const reasons: string[] = [];

  if (choice.id === 'hr_sabacc_play' && state.age < AGE_GATES.SABACC_GAMBLING) reasons.push(`Requires Age ${AGE_GATES.SABACC_GAMBLING}+`);
  if (choice.requirements) {
    if (
      typeof choice.requirements.minAge === 'number' &&
      state.age < choice.requirements.minAge
    ) {
      reasons.push(`Requires Age ${choice.requirements.minAge}+`);
    }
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

  if (catalog) {
    for (const outcome of [choice.success_outcome, choice.fail_outcome]) {
      const job = outcome?.assign_job_id ? getJobById(catalog,outcome.assign_job_id) : undefined;
      if (job && !isJobAgeEligible(state.age,job)) reasons.push(`Requires Age ${getJobMinimumAge(job)}+ for this assignment`);
    }
  }

  // Prevent minors from choosing adult romantic partner outcomes in special events
  const relRole = choice.effects?.addRelationship?.role?.toLowerCase();
  if (
    (relRole === 'partner' || relRole === 'spouse') &&
    state.age < MIN_MARRIAGE_AGE &&
    !reasons.some((r) => r.includes('Requires Age'))
  ) {
    reasons.push(`Requires Age ${MIN_MARRIAGE_AGE}+`);
  }

  return { eligible: reasons.length === 0, reasons };
}
