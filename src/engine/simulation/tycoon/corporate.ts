import { checkCompanyManagementAccess } from '../../ageAndRoleGates';
import { clampInteger as clamp } from '../../limits';
import { makeLogId } from '../../enginePrimitives';
import type { CharacterState, GameCatalog, TycoonEmpireState } from '../../types';
import { SUBSIDIARY_TARGETS } from './catalog';
import { ensureTycoonEmpireState, getConsortiumValuation } from './valuation';

export function launchSubsidiaryAcquisition(
  state: CharacterState,
  targetId: string,
  mode: 'friendly' | 'hostile'
): { state: CharacterState; success: boolean; message: string } {
  const gate = checkCompanyManagementAccess(state, true);
  if (!gate.allowed) return { state, success: false, message: gate.reason! };
  const target = SUBSIDIARY_TARGETS.find((t) => t.id === targetId);
  if (!target) return { state, success: false, message: 'Target company not found.' };
  const emp = ensureTycoonEmpireState(state);
  if (emp.acquiredSubsidiaryIds.includes(targetId)) {
    return { state, success: false, message: `${target.name} is already part of your Consortium.` };
  }

  const cost = mode === 'hostile' ? target.hostileCost : target.buyoutCost;
  if (state.credits < cost) {
    return {
      state,
      success: false,
      message: `Need ${cost.toLocaleString()} cr to acquire ${target.name}.`,
    };
  }

  const heatDelta = mode === 'hostile' ? 8 : 0;
  const cloutGain = mode === 'hostile' ? target.cloutPerYear + 4 : target.cloutPerYear + 2;
  const moraleGain = mode === 'hostile' ? 6 : 8;
  const nextEmp: TycoonEmpireState = {
    ...emp,
    acquiredSubsidiaryIds: [...emp.acquiredSubsidiaryIds, target.id],
    houseClout: emp.houseClout + cloutGain,
    totalAcquisitions: emp.totalAcquisitions + 1,
  };

  const title =
    mode === 'hostile'
      ? `Hostile Takeover: ${target.name}`
      : `Consortium Merger: ${target.name}`;
  const body =
    mode === 'hostile'
      ? `You outmaneuvered rival shareholders to seize ${target.name} for ${cost.toLocaleString()} cr (+${target.annualDividend.toLocaleString()} cr/yr, +${cloutGain} House Clout).`
      : `Board directors approved a friendly merger bringing ${target.name} under ${emp.consortiumName} for ${cost.toLocaleString()} cr (+${target.annualDividend.toLocaleString()} cr/yr).`;

  const entry = {
    id: makeLogId('tycoon_acq', state.currentYear, state.age, state.chronicle.length + 1),
    year: state.currentYear,
    age: state.age,
    type: 'milestone' as const,
    title,
    body,
  };

  return {
    state: {
      ...state,
      credits: state.credits - cost,
      galactic_heat: clamp(state.galactic_heat + heatDelta, 0, 100),
      stats: {
        ...state.stats,
        morale: clamp(state.stats.morale + moraleGain, 0, 100),
        intellect: clamp(state.stats.intellect + 1, 0, 100),
      },
      tycoonEmpire: nextEmp,
      chronicle: [entry, ...state.chronicle].slice(0, 140),
    },
    success: true,
    message: `${target.name} acquired! +${target.annualDividend.toLocaleString()} cr/yr & +${cloutGain} Clout.`,
  };
}

export function launchConsortiumIpo(
  state: CharacterState,
  catalog?: GameCatalog
): { state: CharacterState; success: boolean; message: string; payout: number } {
  const gate = checkCompanyManagementAccess(state, true);
  if (!gate.allowed) return { state, success: false, message: gate.reason!, payout: 0 };
  const emp = ensureTycoonEmpireState(state);
  if (emp.ipoPublic) {
    return { state, success: false, message: 'Your Consortium is already publicly traded.', payout: 0 };
  }
  const val = getConsortiumValuation(state, catalog);
  if (!val.ipoEligible) {
    return {
      state,
      success: false,
      message: 'Acquire at least 2 subsidiaries (or build 90,000 cr in corporate equity) to launch an IPO.',
      payout: 0,
    };
  }

  const payout = val.ipoPayoutPreview;
  const nextCredits = state.credits + payout;
  const nextEmp: TycoonEmpireState = {
    ...emp,
    ipoPublic: true,
    ipoYear: state.currentYear,
    ipoValuation: val.totalValuation + payout,
    houseClout: emp.houseClout + 18,
  };

  const entry = {
    id: makeLogId('tycoon_ipo', state.currentYear, state.age, state.chronicle.length + 1),
    year: state.currentYear,
    age: state.age,
    type: 'milestone' as const,
    title: `Galactic IPO: ${emp.consortiumName}`,
    body: `Trading bells ring across the Core Exchange! Oversubscribed shares raise +${payout.toLocaleString()} cr, permanently lifting subsidiary dividends by +24% and awarding +18 House Clout.`,
  };

  return {
    state: {
      ...state,
      credits: nextCredits,
      peakCredits: Math.max(state.peakCredits, nextCredits),
      stats: {
        ...state.stats,
        morale: clamp(state.stats.morale + 16, 0, 100),
        charisma: clamp(state.stats.charisma + 3, 0, 100),
      },
      tycoonEmpire: nextEmp,
      chronicle: [entry, ...state.chronicle].slice(0, 140),
    },
    success: true,
    message: `IPO oversubscribed! Raised +${payout.toLocaleString()} cr (+24% subsidiary dividends, +18 Clout).`,
    payout,
  };
}
