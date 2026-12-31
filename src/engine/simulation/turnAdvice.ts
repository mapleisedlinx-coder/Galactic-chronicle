import { hasActionPoints } from '../actionPoints';
import type { CharacterState, GameCatalog, TurnAdvisorHint } from '../types';
import { getMythicSovereignActions } from '../governance/sovereignActions';
import { getAlternateEraCrisisBlockReason } from '../governance/crisis';
import { ADULT_AGE } from '../enginePrimitives';
import { checkJobEligibility } from './employment';
import { checkPromotionEligibility } from './promotions';

/**
 * Returns a single concise tactical next-move hint for the Chronicle workspace.
 */
export function getTurnAdvisorHint(
  state: CharacterState,
  catalog: GameCatalog
): TurnAdvisorHint | null {
  if (!state.alive) return null;
  if (state.prison) {
    return {
      tone: 'red',
      title: `Detained at ${state.prison.facilityName}`,
      detail: `${state.prison.yearsRemaining} yr left on sentence. Visit the Life tab to work shifts, hire counsel, or slice the security grid.`,
      targetTab: 'life',
    };
  }
  if (state.activeInjury) {
    return {
      tone: 'red',
      title: `Active Injury: ${state.activeInjury.name}`,
      detail: `Untreated trauma (-${state.activeInjury.combatPenalty} Combat, -2 HP/yr). Visit the Life Med-Bay for Bacta Therapy or a Cybernetic Prosthetic.`,
      targetTab: 'life',
    };
  }
  if (state.stats.health <= 40) {
    return {
      tone: 'red',
      title: 'Critical Trauma Warning',
      detail: `Health is down to ${state.stats.health}/100. Use Bacta Recovery in the Vitals sidebar or Life tab before aging up.`,
      targetTab: 'life',
    };
  }
  const heldOfficeForAdvisor = state.electionState?.heldOffice;
  if (
    heldOfficeForAdvisor &&
    heldOfficeForAdvisor.termYearsLeft === 1 &&
    !state.electionState?.activeCampaign
  ) {
    return {
      tone: 'amber',
      title: `Final Year as ${heldOfficeForAdvisor.officeTitle} — Re-Run Now`,
      detail: `Your ${heldOfficeForAdvisor.termYears}-year term expires next year. File a 1-year re-election campaign in Run for Office now, or you will leave office and become unemployed.`,
      targetTab: 'career',
      targetAction: 'run_for_office',
    };
  }
  const eligibleYounglingJob =
    state.forceSensitive &&
    state.age >= 4 &&
    state.age < 12 &&
    !state.currentJobId &&
    state.forceAlignment >= 0
      ? catalog.jobs.find(
          (j) =>
            j.faction === 'jedi_order' &&
            j.rankTier === 1 &&
            j.era.includes(state.eraId) &&
            checkJobEligibility(state, j, catalog).eligible
        )
      : undefined;
  if (eligibleYounglingJob) {
    return {
      tone: 'blue',
      title: `Jedi Temple Induction Open (Age ${state.age})`,
      detail: `Your Force sensitivity qualifies you to join as a ${eligibleYounglingJob.title} now, then advance to Jedi Padawan at Age 12.`,
      targetTab: 'career',
    };
  }
  if (state.age >= 6 && state.age < ADULT_AGE && !state.youthTrackId) {
    return {
      tone: 'blue',
      title: 'Select a Youth Focus Track',
      detail: 'Shape your formative years in the Life tab—pick Preparatory Academy, Cadets, Spaceport Hustle, or Temple Meditations.',
      targetTab: 'life',
    };
  }
  if (state.currentJobId && checkPromotionEligibility(state, catalog).eligible) {
    return {
      tone: 'green',
      title: 'Promotion Ready!',
      detail: 'You meet the tenure, reputation, and stat requirements to advance to the next rank tier.',
      targetTab: 'career',
    };
  }
  const activeCrisis = state.galacticState?.activeAlternateEra?.crisisCampaign;
  if (
    state.galacticState?.timelineMode === 'divergent' &&
    activeCrisis &&
    activeCrisis.status === 'active' &&
    !getAlternateEraCrisisBlockReason(state, catalog) &&
    hasActionPoints(state)
  ) {
    return {
      tone: 'amber',
      title: `Crisis Campaign Stage ${activeCrisis.stage + 1}/${activeCrisis.maxStages}`,
      detail: `Lead a military, diplomatic, or covert strike against ${state.galacticState.activeAlternateEra?.crisisVector ?? 'the galactic crisis'} in Careers.`,
      targetTab: 'career',
    };
  }
  const mythicAvailable = getMythicSovereignActions(state, catalog).some(
    (m) => m.unlocked && !m.usedThisYear && state.credits >= m.costCredits
  );
  if (mythicAvailable && hasActionPoints(state)) {
    return {
      tone: 'amber',
      title: 'Mythic Tier XIII–XV Decree Ready',
      detail: 'Your transcendent sovereign office unlocks exclusive Multi-System Concord, Heir Investiture, or Armada Mobilization powers in Careers.',
      targetTab: 'career',
    };
  }
  if (state.age >= ADULT_AGE && !state.currentJobId && !state.retirement) {
    return {
      tone: 'amber',
      title: 'Unassigned Adult Citizen',
      detail: 'Apply for an entry career in Careers or enroll in a Galactic Academy in Life to grow your income.',
      targetTab: 'career',
    };
  }
  if (state.sagaExpansion?.activeConquest && state.sagaExpansion.activeConquest.stage !== 'completed') {
    const conq = state.sagaExpansion.activeConquest;
    return {
      tone: 'amber',
      title: `Planetary Conquest: ${conq.planetName}`,
      detail: conq.lastUpdateNote,
      targetAction: 'planetary_conquest',
    };
  }
  const activeHeist = state.sagaExpansion?.underworldEmpire?.activeHeist;
  if (activeHeist && !activeHeist.completed) {
    return {
      tone: 'amber',
      title: `Active Heist: ${activeHeist.title}`,
      detail: activeHeist.requiresXcomEscape
        ? 'Extraction alarms triggered! Open Underworld Empire to fight your XCOM 2 breakout.'
        : `Phase ${Math.max(1, activeHeist.currentPhase)}/3 ready in the Underworld Heist Planner.`,
      targetAction: 'underworld_heists',
    };
  }
  const readySaga = state.sagaExpansion?.activeSagas?.find(
    (s) => s.lastPlayedYear !== state.currentYear
  );
  if (readySaga) {
    return {
      tone: 'blue',
      title: `Saga Chapter Ready: ${readySaga.title}`,
      detail: `Chapter ${readySaga.currentChapter}/3 is ready to resolve in Personal & Family Stories.`,
      targetAction: 'personal_stories',
    };
  }
  if (hasActionPoints(state) && (state.minigameStats?.played ?? 0) === 0 && state.age >= 10) {
    return {
      tone: 'blue',
      title: 'Holo-Minigames & Training Ready',
      detail: `You have ${state.actionsRemaining} annual actions left—play Sabacc, Pazaak, or Turret Defense in Life or run a Career Duty shift.`,
      targetTab: 'life',
    };
  }
  return null;
}
