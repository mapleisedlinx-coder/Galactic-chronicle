import {getAvailableJobOperations} from '../simulation/jobOperations';
import type { CharacterState, GameCatalog } from '../types';
import { hasActionPoints, isOutOfActions } from '../actionPoints';
import { checkPromotionEligibility } from '../simulation/promotions';
import { ADULT_AGE } from '../enginePrimitives';
import { MEDBAY_PATCH_COST } from '../simulation/medicalCare';
import { ensureSagaExpansionState } from '../saga/state';
import { ensureLivingCompanionState, getLivingCompanionDef, quoteLivingCompanionQuest } from '../livingCompanions';
import { getCanonFlashpointsForCharacter } from '../canonDivergence';
import { youthActivityReadiness, getYouthStageForAge, getYearlyYouthDrill, getYouthCaregiver } from '../youthEngine';
import { lifeDecisionBusy } from '../lifeAvailability';
import { evaluateCareerGoalProgress } from '../careerGoalPlanner';
import { isActiveJediYoungling } from '../jediYounglingRecruitment';
import { getYearlySovereignAgenda } from '../sovereignAgenda';
import type { PrimaryTabId } from './tabs';

export interface TurnDirective {
  id: string;
  kicker: string;
  title: string;
  detail: string;
  ctaLabel: string;
  tone: 'amber' | 'red' | 'sage' | 'ice';
  actionKind: 'switch_tab' | 'age_up' | 'open_command' | 'medbay' | 'promote';
  targetTab?: PrimaryTabId;
  targetSubTab?: string;
}

export function computeNextTurnDirective(
  state: CharacterState,
  catalog: GameCatalog
): TurnDirective {
  if (!state.alive) {
    return {
      id: 'life_concluded',
      kicker: 'RECORD CLOSED',
      title: 'Chronicle Complete',
      detail: 'Review your legacy dossier or continue your bloodline through a living heir.',
      ctaLabel: 'Open Legacy',
      tone: 'amber',
      actionKind: 'switch_tab',
      targetTab: 'self',
      targetSubTab: 'fame_legacy',
    };
  }

  if (state.prison) {
    return {
      id: 'detention_lockdown',
      kicker: 'DETENTION ALERT',
      title: `Incarcerated at ${state.prison.facilityName}`,
      detail: `${state.prison.yearsRemaining} yr remaining · Serve labor, bribe guards, or attempt a breakout.`,
      ctaLabel: 'Open Cell',
      tone: 'red',
      actionKind: 'switch_tab',
      targetTab: 'self',
      targetSubTab: 'cell',
    };
  }

  if (state.activeInjury || state.stats.health <= 28) {
    const canPatch = hasActionPoints(state) && state.credits >= MEDBAY_PATCH_COST;
    return {
      id: 'medical_alert',
      kicker: 'VITALS CRITICAL',
      title: state.activeInjury ? `Injury: ${state.activeInjury.name}` : 'Health Critically Low',
      detail: canPatch
        ? `${state.stats.health}/100 HP · ${state.activeInjury ? 'Clear injury' : 'Restore health'} for 1 AP and ${MEDBAY_PATCH_COST} cr.`
        : isOutOfActions(state)
          ? 'No actions left. Check Med-Bay Care in Life for treatment without AP.'
          : `Health at ${state.stats.health}/100. A patch costs ${MEDBAY_PATCH_COST} cr and 1 AP.`,
      ctaLabel: canPatch ? 'Medbay Patch' : 'Open Health',
      tone: 'red',
      actionKind: canPatch ? 'medbay' : 'switch_tab',
      targetTab: 'self',
      targetSubTab: 'health',
    };
  }

  if (state.currentJobId && checkPromotionEligibility(state, catalog).eligible) {
    return {
      id: 'promotion_ready',
      kicker: 'CAREER ADVANCEMENT',
      title: 'Promotion Available',
      detail: 'You meet all requirements for the next rank tier and higher annual pay.',
      ctaLabel: 'Claim Rank',
      tone: 'sage',
      actionKind: 'switch_tab',
      targetTab: 'path',
      targetSubTab: 'active',
    };
  }

  if (state.pinnedCareerGoal) {
    const pinnedEval = evaluateCareerGoalProgress(state, catalog);
    if (pinnedEval?.canApplyNow) {
      return {
        id: 'pinned_goal_ready',
        kicker: 'PINNED GOAL UNLOCKED',
        title: `Ready to Apply: ${pinnedEval.goal.title}`,
        detail: `You meet 100% of requirements for ${pinnedEval.goal.title} (${pinnedEval.goal.salary.toLocaleString()} cr/yr).`,
        ctaLabel: 'Claim Commission',
        tone: 'sage',
        actionKind: 'switch_tab',
        targetTab: 'path',
        targetSubTab: 'jobs',
      };
    }
  }

  // Childhood & Youth loop priority (Ages 0–16)
  if (state.age <= 16) {
    const ready=youthActivityReadiness(state);
    const stage = getYouthStageForAge(state.age);
    if(lifeDecisionBusy(state))return {id:'youth_decision_waiting',kicker:'DECISION WAITING',title:'Resolve your current decision',detail:'Optional childhood activities are not available until the current decision is resolved.',ctaLabel:'Review your year',tone:'amber',actionKind:'switch_tab',targetTab:'self',targetSubTab:'overview'};
    const needsKeepsake=ready.keepsake,needsDrill=ready.drill,needsCaper=ready.caper,needsRite=ready.rite;
    const youthPending =
      (needsKeepsake ? 1 : 0) +
      (needsDrill ? 1 : 0) +
      (needsCaper ? 1 : 0) +
      (needsRite ? 1 : 0);

    if (youthPending > 0) {
      const nextTask = needsKeepsake
        ? 'Choose your first childhood keepsake'
        : needsRite
          ? 'Complete your Coming-of-Age Rite of Passage'
          : needsDrill
            ? `Run the ${getYearlyYouthDrill(state.age).id==='reflex_pulse'?stage.drillTitle:getYearlyYouthDrill(state.age).name} drill`
            : state.age<=5&&!getYouthCaregiver(state)?'Choose quiet play':`Play an Age ${state.age} childhood adventure`;
      return {
        id: 'youth_milestone',
        kicker: `${stage.title.toUpperCase()} · AGE ${state.age}`,
        title: `${youthPending} Childhood ${youthPending === 1 ? 'Activity' : 'Activities'} Ready`,
        detail: nextTask,
        ctaLabel: 'Open Youth Hub',
        tone: 'amber',
        actionKind: 'switch_tab',
        targetTab: 'path',
        targetSubTab: 'planet',
      };
    }

    if (ready.club) {
      return {
        id: 'youth_club',
        kicker: 'YOUTH PROGRESSION',
        title: 'Join a Youth Crew',
        detail: 'Pick an after-hours crew for annual stat bonuses and pocket credits.',
        ctaLabel: 'Pick Crew',
        tone: 'ice',
        actionKind: 'switch_tab',
        targetTab: 'path',
        targetSubTab: 'planet',
      };
    }

    return {
      id: 'youth_advance',
      kicker: `AGE ${state.age} · OPTIONAL ACTIVITIES`,
      title: 'Ready for the Next Year',
      detail:
        state.age === 16
          ? 'The youth journey ends at 17; adulthood begins at 18.'
          : 'No additional optional childhood activity is ready right now. Advance when you are ready.',
      ctaLabel: 'Advance +1 Year',
      tone: 'sage',
      actionKind: 'age_up',
    };
  }

  // Adult flow (Ages 17+)
  if (!state.currentJobId && !state.retirement && state.age < 65) {
    return {
      id: 'select_career',
      kicker: 'CAREER UNASSIGNED',
      title: 'Choose Your Galactic Path',
      detail: 'Enlist in a faction career, freelance in the Rim, or build a business.',
      ctaLabel: 'Browse careers',
      tone: 'amber',
      actionKind: 'switch_tab',
      targetTab: 'path',
      targetSubTab: 'market',
    };
  }

  if (hasActionPoints(state)) {
    return {
      id: 'actions_ready',
      kicker: 'TURN OPERATIONS',
      title: state.sandboxRules?.unlimitedActions ? 'Unlimited actions' : `${state.actionsRemaining} Action${state.actionsRemaining === 1 ? '' : 's'} Remaining`,
      detail: 'Train skills, run operations, build bonds, or launch a quick action.',
      ctaLabel: 'Quick Actions',
      tone: 'ice',
      actionKind: 'open_command',
    };
  }

  return {
    id: 'turn_complete',
    kicker: 'CYCLE COMPLETE',
    title: 'All Annual Actions Used',
    detail: 'Advance the galactic calendar to collect income and trigger new events.',
    ctaLabel: 'Advance +1 Year',
    tone: 'sage',
    actionKind: 'age_up',
  };
}

export interface PriorityActionSuggestion {
  id: string;
  label: string;
  meta: string;
  tone: TurnDirective['tone'];
  directive: TurnDirective;
}

/**
 * Surfaces up to 3 high-relevance secondary actions across deep game systems
 * (companion quests, strained family bonds, canon flashpoints, Temple training,
 * active sieges) so mobile players never miss key arcs.
 */
export function computePrioritySuggestions(
  state: CharacterState,
  catalog: GameCatalog,
  primaryDirectiveId?: string
): PriorityActionSuggestion[] {
  if (!state.alive || state.prison) return [];

  const out: PriorityActionSuggestion[] = [];
  const push = (item: PriorityActionSuggestion) => {
    if (out.length >= 3) return;
    if (primaryDirectiveId && item.id === primaryDirectiveId) return;
    if (out.some((existing) => existing.id === item.id)) return;
    out.push(item);
  };

  // 1. Active Jedi Youngling Temple drills
  if (isActiveJediYoungling(state) && hasActionPoints(state) && getAvailableJobOperations(state,catalog).length>0) {
    push({
      id: 'temple_youngling_drills',
      label: 'Temple Youngling Drills',
      meta: catalog.planets.find(p=>p.id===state.currentPlanetId)?.name??'Current world',
      tone: 'ice',
      directive: {
        id: 'temple_youngling_drills',
        kicker: 'JEDI TEMPLE',
        title: 'Temple Youngling Training',
        detail: 'Practice saber shii-cho, Force balance, and archive study.',
        ctaLabel: 'Open Temple',
        tone: 'ice',
        actionKind: 'switch_tab',
        targetTab: 'path',
        targetSubTab: 'duty',
      },
    });
  }

  // 1b. Yearly Sovereign Agenda awaiting ruling decision (Tier 10+)
  const sovereignAgendaSnap = getYearlySovereignAgenda(state, catalog);
  if (sovereignAgendaSnap.unlocked && !sovereignAgendaSnap.resolvedThisYear && sovereignAgendaSnap.agenda) {
    const isCrisis = sovereignAgendaSnap.agenda.isEmergency || sovereignAgendaSnap.stabilityScore < 55;
    push({
      id: 'yearly_sovereign_agenda',
      label: sovereignAgendaSnap.agenda.isEmergency ? 'Stability Crisis Agenda' : 'Yearly Sovereign Agenda',
      meta: `${sovereignAgendaSnap.stabilityScore}% ${sovereignAgendaSnap.stabilityBand.label}`,
      tone: isCrisis ? 'red' : 'amber',
      directive: {
        id: 'yearly_sovereign_agenda',
        kicker: sovereignAgendaSnap.agenda.kicker,
        title: sovereignAgendaSnap.agenda.title,
        detail: `Set your yearly ruling decree · Stability ${sovereignAgendaSnap.stabilityScore}% (${sovereignAgendaSnap.stabilityBand.label}).`,
        ctaLabel: 'Open Command Room',
        tone: isCrisis ? 'red' : 'amber',
        actionKind: 'switch_tab',
        targetTab: 'path',
        targetSubTab: 'supremacy',
      },
    });
  }

  // 2. Living Companion personal quest ready
  const companions = ensureLivingCompanionState(state);
  const readyCompanion=companions.roster.find(m=>quoteLivingCompanionQuest(state,m.companionId,m.stageOneCompleted?2:1).ready);
  if (readyCompanion) {
    const companionName = getLivingCompanionDef(readyCompanion.companionId)?.name ?? 'Companion';
    push({
      id: 'companion_quest_ready',
      label: `${companionName} Quest`,
      meta: 'Loyalty arc',
      tone: 'sage',
      directive: {
        id: 'companion_quest_ready',
        kicker: 'COMPANION ARC',
        title: `${companionName} Has a Personal Mission`,
        detail: 'Advance their loyalty chapter for unique crew bonuses.',
        ctaLabel: 'Open Crew',
        tone: 'sage',
        actionKind: 'switch_tab',
        targetTab: 'self',
        targetSubTab: 'family',
      },
    });
  }

  // 5. Strained spouse or child relationship
  const strainedFamily = (state.relationships ?? []).find(
    (r) => r.alive !== false && (r.married || r.isChild) && r.affinity < 45
  );
  if (strainedFamily) {
    push({
      id: 'strained_family_bond',
      label: `Reconnect: ${strainedFamily.name}`,
      meta: `${strainedFamily.affinity}% bond`,
      tone: 'amber',
      directive: {
        id: 'strained_family_bond',
        kicker: 'HOUSEHOLD',
        title: `${strainedFamily.name} Needs Attention`,
        detail: 'Spend quality time before distance cools the relationship.',
        ctaLabel: 'Visit Family',
        tone: 'amber',
        actionKind: 'switch_tab',
        targetTab: 'self',
        targetSubTab: 'family',
      },
    });
  }

  // 6. Active Galactic Siege or Planetary Conquest (Age 16+)
  const saga = ensureSagaExpansionState(state, catalog);
  if (state.age >= ADULT_AGE && ((state.activeSieges ?? []).length > 0 || saga.activeConquest)) {
    push({
      id: 'active_galactic_siege',
      label: saga.activeConquest ? 'Planetary Conquest' : 'Active Sector Siege',
      meta: 'Warfront',
      tone: 'red',
      directive: {
        id: 'active_galactic_siege',
        kicker: 'WARFRONT',
        title: 'Sector Warfront Active',
        detail: 'Deploy fleets or strike teams to tip galactic control.',
        ctaLabel: 'Open Galaxy',
        tone: 'red',
        actionKind: 'switch_tab',
        targetTab: 'galaxy',
        targetSubTab: 'wars',
      },
    });
  }

  // 7. Canon Flashpoint ready to enact (Age 13+)
  if (state.age >= 13) {
    const openFlashpoint = getCanonFlashpointsForCharacter(state, catalog).find(
      (fp) => fp.eligible && !fp.enacted
    );
    if (openFlashpoint) {
      push({
        id: 'canon_flashpoint_ready',
        label: 'Canon Flashpoint Ready',
        meta: 'Rewrite history',
        tone: 'ice',
        directive: {
          id: 'canon_flashpoint_ready',
          kicker: 'CANON DIVERGENCE',
          title: openFlashpoint.def.title,
          detail: 'Intervene in a pivotal turning point of the galaxy.',
          ctaLabel: 'View Flashpoint',
          tone: 'ice',
          actionKind: 'switch_tab',
          targetTab: 'galaxy',
          targetSubTab: 'timeline',
        },
      });
    }
  }

  return out;
}
