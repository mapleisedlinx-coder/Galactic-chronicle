import type { RngFn } from '../enginePrimitives';
import { clampRange as clamp } from '../limits';
import sagaCatalog from '../../data/saga_expansion.json';
import { applyAttributeModPatch } from '../statGrowth';
import type { CharacterState, CompanionLoyaltyProgress } from '../types';
import { ensureSagaExpansionState, getExpansionSlice, pushSagaChronicle } from './state';
import type { SagaActionResult } from './state';
import { awardHeirloomRenown } from './heirlooms';

// ============================================================================
// PILLAR 2: COMPANION LOYALTY MISSIONS & EVERYDAY LIFE MILESTONES
// ============================================================================
export function getLoyaltyArcForCompanion(companionId: string) {
  return (
    sagaCatalog.companionLoyaltyArcs.find((a) => a.companionId === companionId) ??
    sagaCatalog.defaultLoyaltyArcTemplate
  );
}

export function advanceCompanionLoyaltyMission(
  state: CharacterState,
  companionId: string,
  rng: RngFn = Math.random
): SagaActionResult {
  if (!state.alive) return { state, success: false, message: 'Character is deceased.' };
  if (state.prison) return { state, success: false, message: 'Cannot run companion missions while imprisoned.' };
  if (state.age < 16) {
    return { state, success: false, message: 'Companion loyalty missions unlock at Age 16+.' };
  }
  const exp = getExpansionSlice(state);
  const comp = exp.crew.find((c) => c.id === companionId);
  if (!comp) return { state, success: false, message: 'Companion is not currently in your crew.' };

  const saga = ensureSagaExpansionState(state);
  const prog: CompanionLoyaltyProgress = saga.loyaltyProgress[companionId] ?? {
    companionId,
    stageCompleted: 0,
    swornAlly: false,
    swornPerkId: null,
    swornPerkLabel: null,
    lastMissionYear: null,
  };
  if (prog.swornAlly || prog.stageCompleted >= 3) {
    return { state, success: false, message: `${comp.name} is already your Sworn Ally.` };
  }
  if (prog.lastMissionYear === state.currentYear) {
    return { state, success: false, message: `Already ran a loyalty mission with ${comp.name} this year.` };
  }

  const arc = getLoyaltyArcForCompanion(companionId);
  const stageDef = arc.stages[prog.stageCompleted];
  if (!stageDef) return { state, success: false, message: 'Loyalty arc complete.' };
  if (state.credits < stageDef.costCredits) {
    return { state, success: false, message: `Need ${stageDef.costCredits.toLocaleString()} cr to fund this mission.` };
  }

  const statKey = stageDef.stat as 'combat' | 'intellect' | 'charisma';
  const statVal = state.stats[statKey];
  const roll = statVal + Math.round((rng() - 0.35) * 26);
  const passed = roll >= stageDef.threshold;
  const nextStage = prog.stageCompleted + 1;
  const becameSworn = nextStage >= 3;
  const payout = passed ? stageDef.rewardCredits : Math.round(stageDef.rewardCredits * 0.45);
  const loyaltyGain = passed ? stageDef.loyaltyGain : Math.round(stageDef.loyaltyGain * 0.65);

  const nextProg: CompanionLoyaltyProgress = {
    companionId,
    stageCompleted: nextStage,
    swornAlly: becameSworn,
    swornPerkId: becameSworn ? arc.swornPerkId : null,
    swornPerkLabel: becameSworn ? arc.swornPerkLabel : null,
    lastMissionYear: state.currentYear,
  };

  let next: CharacterState = {
    ...state,
    credits: state.credits - stageDef.costCredits + payout,
    peakCredits: Math.max(state.peakCredits, state.credits - stageDef.costCredits + payout),
    stats: {
      ...state.stats,
      morale: clamp(state.stats.morale + (becameSworn ? 10 : 5), 0, 100),
      health: passed ? state.stats.health : clamp(state.stats.health - 5, 5, 100),
    },
    expansionState: {
      ...exp,
      crew: exp.crew.map((c) =>
        c.id === companionId
          ? {
              ...c,
              loyalty: clamp(c.loyalty + loyaltyGain, 0, 100),
              lastReaction: becameSworn
                ? `Sworn Ally unlocked: ${arc.swornPerkLabel}`
                : passed
                  ? stageDef.successText
                  : stageDef.failText,
            }
          : c
      ),
    },
    sagaExpansion: {
      ...saga,
      loyaltyProgress: {
        ...saga.loyaltyProgress,
        [companionId]: nextProg,
      },
    },
  };

  if (becameSworn) {
    next = awardHeirloomRenown(next, 35, `Earned the Sworn Oath of ${comp.name}`);
  }
  next = pushSagaChronicle(
    next,
    becameSworn
      ? `Sworn Ally: ${comp.name} (${arc.arcTitle})`
      : `Loyalty Stage ${nextStage}/3: ${stageDef.title}`,
    `${passed ? stageDef.successText : stageDef.failText} (+${payout.toLocaleString()} cr, +${loyaltyGain} Loyalty)${becameSworn ? ` · Synergy Unlocked: ${arc.swornPerkLabel}` : ''}`,
    becameSworn ? 'milestone' : 'life'
  );

  return {
    state: next,
    success: true,
    message: becameSworn
      ? `${comp.name} is now a Sworn Ally! ${arc.swornPerkLabel}`
      : `${stageDef.title}: ${passed ? 'Success!' : 'Scraped through!'} (+${payout.toLocaleString()} cr)`,
  };
}

export function performEverydayLifeMilestone(
  state: CharacterState,
  milestoneId: string
): SagaActionResult {
  if (!state.alive) return { state, success: false, message: 'Character is deceased.' };
  if (state.prison) return { state, success: false, message: 'Unavailable while imprisoned.' };
  const saga = ensureSagaExpansionState(state);
  if (saga.lastLifeMilestoneYear === state.currentYear) {
    return { state, success: false, message: 'Already enjoyed a major personal outing this year.' };
  }
  const def = sagaCatalog.everydayLifeMilestones.find((m) => m.id === milestoneId);
  if (!def) return { state, success: false, message: 'Milestone not found.' };
  const requiredAge =
    milestoneId === 'life_cantina_night' || milestoneId === 'life_mentor_child_trials'
      ? 18
      : milestoneId === 'life_naboo_retreat'
        ? 16
        : 12;
  if (state.age < requiredAge) {
    return {
      state,
      success: false,
      message: `${def.title} unlocks at Age ${requiredAge}+ (currently Age ${state.age}).`,
    };
  }
  if (state.credits < def.costCredits) {
    return { state, success: false, message: `Need ${def.costCredits.toLocaleString()} cr.` };
  }

  const exp = getExpansionSlice(state);
  let next: CharacterState = applyAttributeModPatch(
    {
      ...state,
      credits: state.credits - def.costCredits,
      relationships: state.relationships.map((r) =>
        r.alive !== false ? { ...r, affinity: clamp(r.affinity + (def.relationshipDelta ?? 0), 0, 100) } : r
      ),
      expansionState: {
        ...exp,
        crew: exp.crew.map((c) => ({
          ...c,
          loyalty: clamp(c.loyalty + (def.loyaltyDelta ?? 0), 0, 100),
        })),
      },
      sagaExpansion: {
        ...saga,
        lastLifeMilestoneYear: state.currentYear,
      },
    },
    {
      morale: def.moraleDelta ?? 0,
      health: def.healthDelta ?? 0,
      charisma: def.charismaDelta ?? 0,
      intellect: def.intellectDelta ?? 0,
      combat: def.combatDelta ?? 0,
    }
  );

  next = pushSagaChronicle(next, def.title, def.summary, 'life');
  return { state: next, success: true, message: `${def.title} boosted morale, bonds, and crew spirit!` };
}
