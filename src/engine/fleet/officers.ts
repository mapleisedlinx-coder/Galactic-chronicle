import { makeChronicle, prependChronicle } from '../chronicle/entries';
import type { RngFn } from '../enginePrimitives';
import { checkFleetCommandAccess } from '../ageAndRoleGates';
import type { CharacterState, FleetOfficerRecord, FleetOfficerRole } from '../types';
import { OFFICER_RANK_LABELS, FLEET_DATA } from './catalog';
import type { FleetActionResult } from './catalog';

// ============================================================================
// NAMED FLEET OFFICERS & SQUADRON ACES
// ============================================================================

export function generateOfficerRecruitPool(
  year: number,
  rng: RngFn = Math.random
): FleetOfficerRecord[] {
  const roles: FleetOfficerRole[] = [
    'tactician',
    'wing_commander',
    'chief_engineer',
    'boarding_captain',
  ];
  return roles.map((role, idx) => {
    const matching = FLEET_DATA.officerTemplates.filter((t) => t.role === role);
    const tpl = matching[Math.floor(rng() * matching.length)] ?? FLEET_DATA.officerTemplates[0];
    const first = tpl.firstNames[Math.floor(rng() * tpl.firstNames.length)] ?? 'Kael';
    const last = tpl.lastNames[Math.floor(rng() * tpl.lastNames.length)] ?? 'Vane';
    return {
      id: `off_${role}_${year}_${idx}_${Math.floor(rng() * 10000)}`,
      templateId: tpl.id,
      name: `${first} ${last}`,
      species: tpl.species,
      role: tpl.role,
      roleLabel: tpl.roleLabel,
      traitName: tpl.traitName,
      rank: 1,
      xp: 0,
      battlesFought: 0,
      hireCost: tpl.hireCost,
      annualSalary: tpl.annualSalary,
      combatPowerBonus: tpl.combatPowerBonus,
      tacticalEdgeBonus: tpl.tacticalEdgeBonus,
      readinessRetentionPct: tpl.readinessRetentionPct,
      repairDiscountPct: tpl.repairDiscountPct,
      captureChanceBonus: tpl.captureChanceBonus,
      patrolIncomePct: tpl.patrolIncomePct,
      upkeepDiscountPct: tpl.upkeepDiscountPct,
    };
  });
}

export function getAvailableOfficerCandidates(state: CharacterState): FleetOfficerRecord[] {
  const fc = state.fleetCommand;
  if (!fc) return [];
  if (fc.officerRecruitPool && fc.officerRecruitPool.length > 0) {
    return fc.officerRecruitPool;
  }
  // Deterministic fallback seed based on year + character id so render is pure
  let seed = Math.abs(state.currentYear * 31 + state.age * 17) || 7;
  const deterministicRng = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 0xffffffff;
  };
  return generateOfficerRecruitPool(state.currentYear, deterministicRng);
}

export function refreshOfficerRecruitPool(
  state: CharacterState,
  rng: RngFn = Math.random
): FleetActionResult {
  const gate = checkFleetCommandAccess(state.age);
  if (!gate.allowed) return { state, success: false, message: gate.reason ?? 'Requires Age 18+.' };
  const fc = state.fleetCommand;
  if (!fc) return { state, success: false, message: 'Commission a flagship first.' };
  if (state.prison) return { state, success: false, message: 'Cannot recruit officers while incarcerated.' };
  if (fc.lastOfficerRefreshYear === state.currentYear) {
    return { state, success: false, message: 'Officer academy roster already refreshed this year.' };
  }
  const cost = 800;
  if (state.credits < cost) {
    return { state, success: false, message: `Academy dossier search costs ${cost.toLocaleString()} cr.` };
  }
  const pool = generateOfficerRecruitPool(state.currentYear, rng);
  return {
    state: {
      ...state,
      credits: state.credits - cost,
      fleetCommand: {
        ...fc,
        officerRecruitPool: pool,
        lastOfficerRefreshYear: state.currentYear,
      },
    },
    success: true,
    message: 'Refreshed Fleet Officer candidate dossiers (-800 cr).',
  };
}

export function recruitFleetOfficer(state: CharacterState, candidateId: string): FleetActionResult {
  if (!state.alive) return { state, success: false, message: 'Character is deceased.' };
  if (state.prison) return { state, success: false, message: 'Cannot recruit officers while incarcerated.' };
  const gate = checkFleetCommandAccess(state.age);
  if (!gate.allowed) return { state, success: false, message: gate.reason ?? 'Requires Age 18+.' };
  const fc = state.fleetCommand;
  if (!fc) return { state, success: false, message: 'Commission a flagship first.' };

  const pool = getAvailableOfficerCandidates(state);
  const candidate = pool.find((c) => c.id === candidateId);
  if (!candidate) return { state, success: false, message: 'Officer candidate is no longer available.' };

  const officers = fc.officers ?? [];
  const existingSameRole = officers.find((o) => o.role === candidate.role);
  if (existingSameRole) {
    return {
      state,
      success: false,
      message: `Your ${candidate.roleLabel} billet is already held by ${existingSameRole.name}. Dismiss them first to reassign.`,
    };
  }
  if (officers.length >= FLEET_DATA.maxOfficers) {
    return { state, success: false, message: `Command staff is full (${FLEET_DATA.maxOfficers} billets).` };
  }
  if (state.credits < candidate.hireCost) {
    return { state, success: false, message: `Signing bonus requires ${candidate.hireCost.toLocaleString()} cr.` };
  }

  const nextPool = pool.filter((c) => c.id !== candidateId);
  const nextState: CharacterState = {
    ...state,
    credits: state.credits - candidate.hireCost,
    fleetCommand: {
      ...fc,
      officers: [...officers, candidate],
      officerRecruitPool: nextPool,
    },
    chronicle: prependChronicle(makeChronicle(
        state,
        'fleet_officer',
        'milestone',
        `Appointed ${candidate.name} (${candidate.roleLabel})`,
        `Recruited ${candidate.name}, a ${candidate.species} ${candidate.traitName}, to ${fc.callsign}'s bridge staff.`
      ), state.chronicle),
  };

  return {
    state: nextState,
    success: true,
    message: `Appointed ${candidate.name} as ${candidate.roleLabel}.`,
  };
}

export function dismissFleetOfficer(state: CharacterState, officerId: string): FleetActionResult {
  const gate = checkFleetCommandAccess(state.age);
  if (!gate.allowed) return { state, success: false, message: gate.reason ?? 'Requires Age 18+.' };
  const fc = state.fleetCommand;
  if (!fc) return { state, success: false, message: 'No active fleet command.' };
  const officers = fc.officers ?? [];
  const target = officers.find((o) => o.id === officerId);
  if (!target) return { state, success: false, message: 'Officer not found.' };
  return {
    state: {
      ...state,
      fleetCommand: {
        ...fc,
        officers: officers.filter((o) => o.id !== officerId),
      },
    },
    success: true,
    message: `Relieved ${target.name} from ${target.roleLabel} duty.`,
  };
}

export function grantFleetOfficersXp(
  officers: FleetOfficerRecord[] | undefined,
  xpGain: number
): { officers: FleetOfficerRecord[]; promotions: string[] } {
  if (!officers || officers.length === 0) return { officers: [], promotions: [] };
  const promotions: string[] = [];
  const updated = officers.map((o) => {
    const nextXp = o.xp + xpGain;
    let nextRank = o.rank;
    if (nextXp >= 180 && nextRank < 4) nextRank = 4;
    else if (nextXp >= 100 && nextRank < 3) nextRank = 3;
    else if (nextXp >= 45 && nextRank < 2) nextRank = 2;
    if (nextRank > o.rank) {
      promotions.push(`${o.name} promoted to ${OFFICER_RANK_LABELS[nextRank]}`);
    }
    return {
      ...o,
      xp: nextXp,
      rank: nextRank,
      battlesFought: o.battlesFought + 1,
    };
  });
  return { officers: updated, promotions };
}
