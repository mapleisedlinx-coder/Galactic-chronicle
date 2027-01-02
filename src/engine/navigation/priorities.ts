import {getAvailableJobOperations} from '../simulation/jobOperations';
import type { CharacterState, GameCatalog } from '../types';
import { hasActionPoints } from '../actionPoints';
import { MEDBAY_PATCH_COST } from '../simulation/medicalCare';
import { getLivingCompanionDef } from '../livingCompanions';
import { getYouthStageForAge } from '../youthEngine';
import { youthActivityLabel } from './youth';
import { evaluateCareerGoalProgress } from '../careerGoalPlanner';
import { isActiveJediYoungling } from '../jediYounglingRecruitment';
import {readNavigationAttention,type NavigationAttention,type AttentionStatus} from './attention';
import type { PrimaryTabId } from './tabs';

export interface TurnDirective {
  id: string;
  status?: AttentionStatus;
  routeKey?: string;
  attentionKey?: string;
  kicker: string;
  title: string;
  detail: string;
  ctaLabel: string;
  tone: 'amber' | 'red' | 'sage' | 'ice';
  actionKind: 'switch_tab' | 'age_up' | 'open_command' | 'medbay' | 'promote';
  targetTab?: PrimaryTabId;
  targetSubTab?: string;
  scrollTargetId?: string;
}

export function computeNextTurnDirective(
  state: CharacterState,
  catalog: GameCatalog,
  attention: NavigationAttention = readNavigationAttention(state,catalog)
): TurnDirective {
  if (!state.alive) {
    return {
      id: 'life_concluded',status:'review',routeKey:'legacy',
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

  if (attention.decision) {
    const d=attention.decision;
    return {id:d.id,status:d.status,kicker:'DECISION WAITING',title:d.title,detail:d.detail,
      ctaLabel:'Review current decision',tone:'red',actionKind:'switch_tab',routeKey:'year',targetTab:'self',targetSubTab:'overview',scrollTargetId:'current-year'};
  }

  if (state.prison) {
    return {
      id: 'detention_lockdown',status:'review',routeKey:'cell',scrollTargetId:'life-prison',
      kicker: 'DETENTION ALERT',
      title: `Incarcerated at ${state.prison.facilityName}`,
      detail: `${state.prison.yearsRemaining} yr remaining · Review your sentence and available choices.`,
      ctaLabel: 'Open Cell',
      tone: 'red',
      actionKind: 'switch_tab',
      targetTab: 'self',
      targetSubTab: 'cell',
    };
  }

  if (state.activeInjury || state.stats.health <= 28) {
    const quote=attention.medbay,canPatch=attention.optional&&!quote.lock;
    return {
      id: 'medical_alert',status:canPatch?'actionable':'review',routeKey:'bacta',scrollTargetId:'medbay-recovery-panel',
      kicker: 'VITALS CRITICAL',
      title: state.activeInjury ? `Injury: ${state.activeInjury.name}` : 'Health Critically Low',
      detail: canPatch
        ? `${state.stats.health}/100 HP · ${state.activeInjury ? 'Clear injury' : 'Restore health'} for 1 AP and ${MEDBAY_PATCH_COST} cr.`
        : `${quote.lock ?? "Review your current decision first."} Open Health to see available care.`,
      ctaLabel: canPatch ? 'Medbay Patch' : 'Open Health',
      tone: 'red',
      actionKind: canPatch ? 'medbay' : 'switch_tab',
      targetTab: 'self',
      targetSubTab: 'health',
    };
  }

  if (attention.promotionReady && (!attention.promotionReminder || attention.validOffer)) {
    return {
      id: 'promotion_ready',status:attention.promotionReminder?'deferrable':'actionable',routeKey:'role',scrollTargetId:'career-assignment-section',
      kicker: 'CAREER ADVANCEMENT',
      title: 'Promotion Available',
      detail: 'You meet the requirements for a next rank. Review the promotion terms or continue your life.',
      ctaLabel: 'Claim Rank',
      tone: 'sage',
      actionKind: 'switch_tab',
      targetTab: 'path',
      targetSubTab: 'active',
    };
  }

  if (attention.promotionReminder) return {id:'promotion_reminder',status:'deferrable',routeKey:'role',kicker:'CAREER REMINDER',title:'Review promotion reminder',detail:'The current offer may have changed. Review or dismiss it; it does not stop annual progression.',ctaLabel:'Review offer',tone:'amber',actionKind:'switch_tab',targetTab:'path',targetSubTab:'duty',scrollTargetId:'career-assignment-section'};
  if (!attention.optional) return {id:'current_review',status:'review',kicker:'DECISION WAITING',title:'Review your current activity',detail:'Finish or dismiss the current activity before starting another.',ctaLabel:'Review your year',tone:'amber',actionKind:'switch_tab',targetTab:'self',targetSubTab:'overview'};
  if (attention.agenda?.actionable&&attention.agenda.agenda) return sovereignDirective(attention.agenda);
  if (state.pinnedCareerGoal) {
    const pinnedEval = evaluateCareerGoalProgress(state, catalog);
    if (pinnedEval?.canApplyNow) {
      return {
        id: 'pinned_goal_ready',status:'actionable',routeKey:'jobs',scrollTargetId:'pinned-career-goal-card',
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
    const { next, badges } = attention.youth;
    if (next) {
      const { key, ...destination } = next;
      if (key === 'club') {
        return {
          ...destination, id: 'youth_club',status:'actionable',routeKey:'youth', kicker: 'YOUTH PROGRESSION', title: 'Join a Youth Crew',
          detail: 'Pick an after-hours crew for annual stat bonuses and pocket credits.',
          ctaLabel: 'Pick Crew', tone: 'ice', actionKind: 'switch_tab',
        };
      }
      return {
        ...destination,
        id: 'youth_milestone',status:'actionable',routeKey:'youth',
        kicker: `${getYouthStageForAge(state.age).title.toUpperCase()} · AGE ${state.age}`,
        title: `${badges.length} Childhood ${badges.length === 1 ? 'Activity' : 'Activities'} Ready`,
        detail: youthActivityLabel(state, key),
        ctaLabel: 'Open Youth Hub',
        tone: 'amber',
        actionKind: 'switch_tab',
      };
    }

    return {
      id: 'youth_advance',status:'actionable',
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
      id: 'select_career',status:'review',routeKey:'jobs',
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
      id: 'actions_ready',status:'review',
      kicker: 'TURN OPERATIONS',
      title: state.sandboxRules?.unlimitedActions ? 'Unlimited actions' : `${state.actionsRemaining} Action${state.actionsRemaining === 1 ? '' : 's'} Remaining`,
      detail: 'Train skills, run operations, build bonds, or launch a quick action.',
      ctaLabel: 'Quick Actions',
      tone: 'ice',
      actionKind: 'open_command',
    };
  }

  return {
    id: 'turn_complete',status:'actionable',
    kicker: 'CYCLE COMPLETE',
    title: 'All Annual Actions Used',
    detail: 'Advance the galactic calendar to collect income and trigger new events.',
    ctaLabel: 'Advance +1 Year',
    tone: 'sage',
    actionKind: 'age_up',
  };
}

function sovereignDirective(agenda:NonNullable<NavigationAttention['agenda']>):TurnDirective {
 const actual=agenda.agenda!;
 return {id:'yearly_sovereign_agenda',status:'actionable',routeKey:'command',scrollTargetId:'yearly-sovereign-agenda-card',
  kicker:actual.kicker,title:actual.title,detail:`Review the available ruling decision · Stability ${agenda.stabilityScore}% (${agenda.stabilityBand.label}).`,
  ctaLabel:'Open Command Room',tone:actual.isEmergency||agenda.stabilityScore<55?'red':'amber',actionKind:'switch_tab',targetTab:'path',targetSubTab:'supremacy'};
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
  primaryDirectiveId?: string,
  attention: NavigationAttention = readNavigationAttention(state,catalog)
): PriorityActionSuggestion[] {
  if (!attention.optional) return [];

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
        id: 'temple_youngling_drills',status:'actionable',routeKey:'role',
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

  // The same canonical directive is the highest optional governing priority.
  const agenda=attention.agenda;
  if (agenda?.actionable&&agenda.agenda) {
    const directive=sovereignDirective(agenda);
    push({id:directive.id,label:agenda.agenda.isEmergency?'Stability Crisis Agenda':'Yearly Sovereign Agenda',meta:`${agenda.stabilityScore}% ${agenda.stabilityBand.label}`,tone:directive.tone,directive});
  }

  // 2. Living Companion personal quest ready
  const readyCompanion=attention.companions[0];
  if (readyCompanion) {
    const companionName = getLivingCompanionDef(readyCompanion.companionId)?.name ?? 'Companion';
    push({
      id: 'companion_quest_ready',
      label: `${companionName} Quest`,
      meta: 'Loyalty arc',
      tone: 'sage',
      directive: {
        id: 'companion_quest_ready',status:'actionable',routeKey:'living_companions',scrollTargetId:'life-living-companions',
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
      label: `Review bond: ${strainedFamily.name}`,
      meta: `${strainedFamily.affinity}% bond`,
      tone: 'amber',
      directive: {
        id: 'strained_family_bond',status:'review',routeKey:'people',scrollTargetId:'life-social',
        kicker: 'HOUSEHOLD',
        title: `${strainedFamily.name} Needs Attention`,
        detail: 'Review this relationship and available ways to reconnect.',
        ctaLabel: 'Review Family',
        tone: 'amber',
        actionKind: 'switch_tab',
        targetTab: 'self',
        targetSubTab: 'family',
      },
    });
  }

  // 6. Active Galactic Siege or Planetary Conquest (Age 16+)
  if (attention.sieges.length > 0 || attention.conquest) {
    push({
      id: 'active_galactic_siege',
      label: attention.conquest ? 'Planetary Conquest' : 'Active Sector Siege',
      meta: 'Warfront',
      tone: 'red',
      directive: {
        id: 'active_galactic_siege',status:'review',routeKey:'wars',scrollTargetId:'factions-sieges',
        kicker: 'WARFRONT',
        title: 'Sector Warfront Active',
        detail: 'Review the active conflict and lawful local options.',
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
    const openFlashpoint = attention.flashpoints[0];
    if (openFlashpoint) {
      push({
        id: 'canon_flashpoint_ready',
        label: 'Canon Flashpoint Ready',
        meta: 'Rewrite history',
        tone: 'ice',
        directive: {
          id: 'canon_flashpoint_ready',status:'actionable',routeKey:'timeline',scrollTargetId:'galaxy-canon-divergence',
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
