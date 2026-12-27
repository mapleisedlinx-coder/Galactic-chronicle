import type { RngFn } from '../enginePrimitives';
import { clampRange as clamp } from '../limits';
import sagaCatalog from '../../data/saga_expansion.json';
import { recordGameplayDivergenceSignal } from '../divergenceEngine';
import type { ActiveHeistPlan, CharacterState, HeistApproachId, HeistRoleKey } from '../types';
import {
  ensureSagaExpansionState,
  getExpansionSlice,
  pushSagaChronicle,
  updateSagaState,
} from './state';
import type { SagaActionResult } from './state';
import { getSagaCombatBonuses } from './conquest';
import { awardHeirloomRenown } from './heirlooms';

// ============================================================================
// PILLAR 4: UNDERWORLD HEIST PLANNER & SYNDICATE TURF WARS
// ============================================================================
export function startHeistPlan(state: CharacterState, heistId: string): SagaActionResult {
  if (!state.alive) return { state, success: false, message: 'Character is deceased.' };
  if (state.prison) return { state, success: false, message: 'Cannot plan heists while imprisoned.' };
  if (state.age < 16) {
    return { state, success: false, message: 'Underworld Heist planning requires Age 16+.' };
  }
  const saga = ensureSagaExpansionState(state);
  if (saga.underworldEmpire.activeHeist && !saga.underworldEmpire.activeHeist.completed) {
    return { state, success: false, message: 'Already planning or running an active heist.' };
  }
  const def = sagaCatalog.underworldHeists.find((h) => h.id === heistId);
  if (!def) return { state, success: false, message: 'Heist target not found.' };

  const plan: ActiveHeistPlan = {
    heistId: def.id,
    title: def.title,
    planetId: def.planetId,
    planetName: def.planetName,
    targetSyndicate: def.targetSyndicate,
    reconDone: false,
    approach: 'stealth',
    assignedRoles: { mastermind: 'self', slicer: null, muscle: null, pilot: null },
    currentPhase: 0,
    alarmRaised: false,
    requiresXcomEscape: false,
    phaseLog: [`Target locked: ${def.title} (${def.targetSyndicate}) on ${def.planetName}.`],
    potentialPayout: def.basePayout,
    completed: false,
    succeeded: false,
  };

  const next = updateSagaState(state, (s) => ({
    ...s,
    underworldEmpire: { ...s.underworldEmpire, activeHeist: plan },
  }));
  return { state: next, success: true, message: `Opened heist dossier for ${def.title}.` };
}

export function runHeistRecon(state: CharacterState): SagaActionResult {
  const saga = ensureSagaExpansionState(state);
  const plan = saga.underworldEmpire.activeHeist;
  if (!plan || plan.currentPhase > 0) {
    return { state, success: false, message: 'Recon is only available during the planning stage.' };
  }
  if (plan.reconDone) return { state, success: false, message: 'Recon already completed.' };
  const def = sagaCatalog.underworldHeists.find((h) => h.id === plan.heistId);
  const cost = def?.reconCost ?? 1000;
  if (state.credits < cost) {
    return { state, success: false, message: `Need ${cost.toLocaleString()} cr to bribe informants & slice security schedules.` };
  }
  const next = updateSagaState(
    { ...state, credits: state.credits - cost },
    (s) => ({
      ...s,
      underworldEmpire: {
        ...s.underworldEmpire,
        activeHeist: {
          ...plan,
          reconDone: true,
          potentialPayout: Math.round(plan.potentialPayout * 1.15),
          phaseLog: [
            ...plan.phaseLog,
            'Recon complete: patrol blind-spots mapped (+14% Check Odds, +15% Vault Cut).',
          ],
        },
      },
    })
  );
  return { state: next, success: true, message: 'Recon complete! +14% phase odds and +15% potential vault cut.' };
}

export function assignHeistRole(
  state: CharacterState,
  role: HeistRoleKey,
  assigneeId: string | null
): SagaActionResult {
  const saga = ensureSagaExpansionState(state);
  const plan = saga.underworldEmpire.activeHeist;
  if (!plan || plan.currentPhase > 0) {
    return { state, success: false, message: 'Cannot reassign crew after heist launch.' };
  }
  const next = updateSagaState(state, (s) => ({
    ...s,
    underworldEmpire: {
      ...s.underworldEmpire,
      activeHeist: {
        ...plan,
        assignedRoles: { ...plan.assignedRoles, [role]: assigneeId },
      },
    },
  }));
  return { state: next, success: true, message: `Assigned ${role.toUpperCase()} slot.` };
}

export function setHeistApproach(state: CharacterState, approach: HeistApproachId): SagaActionResult {
  const saga = ensureSagaExpansionState(state);
  const plan = saga.underworldEmpire.activeHeist;
  if (!plan || plan.currentPhase > 0) {
    return { state, success: false, message: 'Approach is locked once the heist begins.' };
  }
  const next = updateSagaState(state, (s) => ({
    ...s,
    underworldEmpire: {
      ...s.underworldEmpire,
      activeHeist: { ...plan, approach },
    },
  }));
  return { state: next, success: true, message: `Heist doctrine set to ${approach.toUpperCase()}.` };
}

export function advanceHeistPhase(
  state: CharacterState,
  rng: RngFn = Math.random
): SagaActionResult {
  const saga = ensureSagaExpansionState(state);
  const plan = saga.underworldEmpire.activeHeist;
  if (!plan || plan.completed) return { state, success: false, message: 'No active heist to advance.' };
  const def = sagaCatalog.underworldHeists.find((h) => h.id === plan.heistId);
  if (!def) return { state, success: false, message: 'Heist blueprint missing.' };

  const phaseIdx = plan.currentPhase === 0 ? 0 : plan.currentPhase - 1;
  const phaseDef = def.phases[phaseIdx];
  if (!phaseDef) return { state, success: false, message: 'Heist phases already finished.' };

  const bonuses = getSagaCombatBonuses(state);
  const roleKey = phaseDef.roleKey as HeistRoleKey;
  const assignee = plan.assignedRoles[roleKey];
  const exp = getExpansionSlice(state);
  const assignedComp = assignee && assignee !== 'self' ? exp.crew.find((c) => c.id === assignee) : null;

  const baseStat =
    roleKey === 'slicer'
      ? state.stats.intellect
      : roleKey === 'muscle'
        ? state.stats.combat
        : roleKey === 'mastermind'
          ? state.stats.charisma
          : Math.round((state.stats.intellect + state.stats.combat) * 0.5);

  const crewBonus = assignedComp ? Math.round(assignedComp.loyalty * 0.22) + 8 : assignee === 'self' ? 6 : -10;
  const reconBonus = plan.reconDone ? 14 : 0;
  const approachBonus =
    (plan.approach === 'stealth' && roleKey === 'slicer') ||
    (plan.approach === 'con' && roleKey === 'mastermind') ||
    (plan.approach === 'loud' && roleKey === 'muscle')
      ? 10
      : 0;
  const synergyBonus = bonuses.heistRoleBonuses[roleKey] ?? 0;

  const score = baseStat + crewBonus + reconBonus + approachBonus + synergyBonus + Math.round((rng() - 0.35) * 24);
  const passed = score >= def.difficulty;

  const nextPhaseNum = phaseIdx + 2; // 2, 3, 4(complete)
  const alarmTripped = plan.alarmRaised || !passed || plan.approach === 'loud';
  const phaseNote = passed
    ? `Phase ${phaseDef.phase} (${phaseDef.name}) CLEARED cleanly by ${assignedComp ? assignedComp.name : assignee === 'self' ? state.name : 'improvised team'}!`
    : `Phase ${phaseDef.phase} (${phaseDef.name}) tripped security alarms! Enforcers converging.`;

  // If final phase finished
  if (phaseIdx >= def.phases.length - 1) {
    // If loud or alarm raised and player hasn't escaped via XCOM yet, offer XCOM extraction firefight or finalize!
    if (alarmTripped && !passed) {
      const updatedPlan: ActiveHeistPlan = {
        ...plan,
        currentPhase: 3,
        alarmRaised: true,
        requiresXcomEscape: true,
        phaseLog: [...plan.phaseLog, phaseNote, 'EXTRACTION BLOCKED: Fight your way out in XCOM 2 tactical combat!'],
      };
      const next = updateSagaState(state, (s) => ({
        ...s,
        underworldEmpire: { ...s.underworldEmpire, activeHeist: updatedPlan },
      }));
      return {
        state: next,
        success: true,
        message: 'Alarms tripped at extraction! Launch XCOM 2 Breakout to escape with the vault loot!',
        triggerXcomEscape: true,
      };
    }

    const finalPayout = alarmTripped ? Math.round(plan.potentialPayout * 0.82) : plan.potentialPayout;
    const completedPlan: ActiveHeistPlan = {
      ...plan,
      currentPhase: 4,
      alarmRaised: alarmTripped,
      completed: true,
      succeeded: true,
      phaseLog: [
        ...plan.phaseLog,
        phaseNote,
        `HEIST COMPLETE! Cleared ${finalPayout.toLocaleString()} cr from ${def.targetSyndicate}.`,
      ],
    };

    let next: CharacterState = {
      ...state,
      credits: state.credits + finalPayout,
      peakCredits: Math.max(state.peakCredits, state.credits + finalPayout),
      galactic_heat: clamp(state.galactic_heat + (alarmTripped ? def.heatGain : Math.round(def.heatGain * 0.5)), 0, 100),
      crimeNotoriety: clamp((state.crimeNotoriety ?? 0) + 12, 0, 100),
      sagaExpansion: {
        ...saga,
        underworldEmpire: {
          ...saga.underworldEmpire,
          activeHeist: completedPlan,
          completedHeistIds: Array.from(new Set([...saga.underworldEmpire.completedHeistIds, def.id])),
          totalHeistPayout: saga.underworldEmpire.totalHeistPayout + finalPayout,
          rivalSyndicateHeat: {
            ...saga.underworldEmpire.rivalSyndicateHeat,
            [def.targetSyndicate]: (saga.underworldEmpire.rivalSyndicateHeat[def.targetSyndicate] ?? 0) + 20,
          },
        },
      },
    };
    next = awardHeirloomRenown(next, 45, `Pulled off the ${def.title} heist (+${finalPayout.toLocaleString()} cr)`);
    next = pushSagaChronicle(
      next,
      `Heist Executed: ${def.title}`,
      `Hit ${def.targetSyndicate} on ${def.planetName} for ${finalPayout.toLocaleString()} cr${alarmTripped ? ' amid blazing alarms' : ' like ghosts'}.`,
      'milestone'
    );
    next = recordGameplayDivergenceSignal(next, {
      kind: 'heist_complete',
      heistTitle: def.title,
      targetSyndicate: def.targetSyndicate,
      payout: finalPayout,
    });
    return { state: next, success: true, message: `Heist succeeded! +${finalPayout.toLocaleString()} cr!` };
  }

  const nextPlan: ActiveHeistPlan = {
    ...plan,
    currentPhase: nextPhaseNum,
    alarmRaised: alarmTripped,
    phaseLog: [...plan.phaseLog, phaseNote],
  };
  const next = updateSagaState(state, (s) => ({
    ...s,
    underworldEmpire: { ...s.underworldEmpire, activeHeist: nextPlan },
  }));
  return { state: next, success: true, message: phaseNote };
}

export function resolveHeistXcomEscape(state: CharacterState, won: boolean): SagaActionResult {
  const saga = ensureSagaExpansionState(state);
  const plan = saga.underworldEmpire.activeHeist;
  if (!plan) return { state, success: false, message: 'No active heist.' };
  const def = sagaCatalog.underworldHeists.find((h) => h.id === plan.heistId);
  const payout = won ? Math.round(plan.potentialPayout * 0.9) : 0;

  let next: CharacterState = {
    ...state,
    credits: state.credits + payout,
    peakCredits: Math.max(state.peakCredits, state.credits + payout),
    galactic_heat: clamp(state.galactic_heat + (won ? 18 : 26), 0, 100),
    stats: {
      ...state.stats,
      health: won ? state.stats.health : clamp(state.stats.health - 15, 5, 100),
    },
    sagaExpansion: {
      ...saga,
      underworldEmpire: {
        ...saga.underworldEmpire,
        activeHeist: {
          ...plan,
          currentPhase: 4,
          requiresXcomEscape: false,
          completed: true,
          succeeded: won,
          phaseLog: [
            ...plan.phaseLog,
            won
              ? `XCOM BREAKOUT VICTORY! Escaped with ${payout.toLocaleString()} cr!`
              : 'Pinned down at the landing pad—dropped the vault crates to escape alive.',
          ],
        },
        completedHeistIds: won
          ? Array.from(new Set([...saga.underworldEmpire.completedHeistIds, plan.heistId]))
          : saga.underworldEmpire.completedHeistIds,
        totalHeistPayout: saga.underworldEmpire.totalHeistPayout + payout,
      },
    },
  };
  next = pushSagaChronicle(
    next,
    won ? `Heist Breakout Success: ${plan.title}` : `Heist Blown: ${plan.title}`,
    won
      ? `Blasted through ${def?.targetSyndicate ?? 'syndicate'} enforcers in XCOM combat and escaped with ${payout.toLocaleString()} cr!`
      : 'Forced to ditch the score under heavy fire.',
    won ? 'milestone' : 'warning'
  );
  return {
    state: next,
    success: won,
    message: won ? `Escaped with ${payout.toLocaleString()} cr!` : 'Heist blown—escaped empty-handed.',
  };
}

export function abandonHeistPlan(state: CharacterState): SagaActionResult {
  const next = updateSagaState(state, (s) => ({
    ...s,
    underworldEmpire: { ...s.underworldEmpire, activeHeist: null },
  }));
  return { state: next, success: true, message: 'Cleared heist board.' };
}

export function claimSyndicateTurf(
  state: CharacterState,
  turfId: string,
  rng: RngFn = Math.random
): SagaActionResult {
  if (!state.alive) return { state, success: false, message: 'Character is deceased.' };
  if (state.prison) return { state, success: false, message: 'Cannot seize syndicate turf while imprisoned.' };
  if (state.age < 16) {
    return { state, success: false, message: 'Syndicate Turf Wars unlock at Age 16+.' };
  }
  const saga = ensureSagaExpansionState(state);
  const turf = sagaCatalog.syndicateTurfDistricts.find((t) => t.id === turfId);
  if (!turf) return { state, success: false, message: 'District not found.' };
  if (saga.underworldEmpire.controlledTurfIds.includes(turfId)) {
    return { state, success: false, message: `You already control ${turf.name}.` };
  }
  if (state.credits < turf.claimCost) {
    return { state, success: false, message: `Need ${turf.claimCost.toLocaleString()} cr to muscle into ${turf.name}.` };
  }

  const power = Math.round(state.stats.combat * 0.6 + state.stats.charisma * 0.4) + saga.veteranSquad.length * 3;
  const won = power + Math.round((rng() - 0.35) * 24) >= turf.defenseRating;

  if (!won) {
    let next: CharacterState = {
      ...state,
      credits: state.credits - Math.round(turf.claimCost * 0.5),
      galactic_heat: clamp(state.galactic_heat + 10, 0, 100),
      stats: { ...state.stats, health: clamp(state.stats.health - 8, 5, 100) },
    };
    next = pushSagaChronicle(
      next,
      `Turf Push Repelled: ${turf.name}`,
      `${turf.rivalSyndicate} enforcers defended ${turf.name}. Build more Combat/Charisma or veteran support.`,
      'warning'
    );
    return { state: next, success: false, message: `${turf.rivalSyndicate} held ${turf.name} (-50% staging cost).` };
  }

  let next: CharacterState = {
    ...state,
    credits: state.credits - turf.claimCost,
    galactic_heat: clamp(state.galactic_heat + 12, 0, 100),
    crimeNotoriety: clamp((state.crimeNotoriety ?? 0) + 10, 0, 100),
    sagaExpansion: {
      ...saga,
      underworldEmpire: {
        ...saga.underworldEmpire,
        controlledTurfIds: [...saga.underworldEmpire.controlledTurfIds, turf.id],
        turfWarsWon: saga.underworldEmpire.turfWarsWon + 1,
        lastTurfWarYear: state.currentYear,
      },
    },
  };
  next = pushSagaChronicle(
    next,
    `Syndicate Turf Seized: ${turf.name}`,
    `Ousted ${turf.rivalSyndicate} from ${turf.name}. Passive income: +${turf.annualDividend.toLocaleString()} cr/yr (${turf.commodity}).`,
    'faction'
  );
  return {
    state: next,
    success: true,
    message: `Seized ${turf.name}! Generates +${turf.annualDividend.toLocaleString()} cr/yr.`,
  };
}

export function getAnnualTurfDividends(state: CharacterState): number {
  if (state.age < 16) return 0;
  const saga = ensureSagaExpansionState(state);
  let total = 0;
  for (const id of saga.underworldEmpire.controlledTurfIds) {
    const turf = sagaCatalog.syndicateTurfDistricts.find((t) => t.id === id);
    if (turf) total += turf.annualDividend;
  }
  return total;
}
