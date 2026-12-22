import { makeUniqueChronicleId } from './chronicleIds';
import { getFleetLogisticsReport, toggleFleetMothball } from './chronicleSystems';
import { ensureDebtState, MAX_ACTIVE_LOANS } from './creditSinks';
import { clamp } from './enginePrimitives';
import {
  evaluateCourtMartialAppealChance,
  redeemAssetBuyback,
  resolveCourtMartialAppeal,
} from './recoveryArcs';
import { getAnnualEconomyBreakdown } from './simulation/annualEconomy';
import type {
  ActiveLoanRecord,
  CharacterState,
  ChronicleEntry,
  GameCatalog,
  PendingAssetBuyback,
  PendingCourtMartialNotice,
} from './types';

export interface LedgerLineItem {
  id: string;
  label: string;
  amount: number;
  category: 'income' | 'expense';
  note?: string;
  spike?: boolean;
}

export interface PreYearLedgerReport {
  openingCredits: number;
  totalIncome: number;
  totalExpenses: number;
  projectedNet: number;
  projectedClosing: number;
  deficitWarning: boolean;
  spikeReason: string | null;
  incomeLines: LedgerLineItem[];
  expenseLines: LedgerLineItem[];
  fleet: {
    hasFleet: boolean;
    mothballed: boolean;
    currentUpkeep: number;
    mothballSavings: number;
    mobilizationCost: number;
    canMobilize: boolean;
  };
  warBond: {
    eligible: boolean;
    usedThisYear: boolean;
    payout: number;
    principalAdded: number;
    annualRatePct: number;
    reason?: string;
  };
  courtMartial: {
    pending: PendingCourtMartialNotice | null;
    personalOddsPct: number;
    counselOddsPct: number;
    counselFee: number;
  };
  buybacks: PendingAssetBuyback[];
}

export const EMERGENCY_WAR_BOND_PAYOUT = 1500;
export const EMERGENCY_WAR_BOND_PRINCIPAL = 1800;
export const EMERGENCY_WAR_BOND_APR = 0.06;

export function buildPreYearLedger(
  state: CharacterState,
  catalog: GameCatalog
): PreYearLedgerReport {
  const econ = getAnnualEconomyBreakdown(state, catalog, true);
  const fleetReport = getFleetLogisticsReport(state);
  const hasFleet = fleetReport.activeWarships + fleetReport.activeSquadrons > 0;
  const mothballSavings = hasFleet && !fleetReport.mothballed
    ? Math.max(0, fleetReport.baseAnnualUpkeep - Math.round(fleetReport.baseAnnualUpkeep * 0.15))
    : 0;

  const incomeLines: LedgerLineItem[] = [];
  if (econ.salary > 0) {
    incomeLines.push({ id: 'salary', label: 'Career salary', amount: econ.salary, category: 'income' });
  }
  if (econ.pension > 0) {
    incomeLines.push({ id: 'pension', label: 'Retirement & service pension', amount: econ.pension, category: 'income' });
  }
  if (econ.milestoneStipend > 0) {
    incomeLines.push({ id: 'stipends', label: 'Stipends, office & decrees', amount: econ.milestoneStipend, category: 'income' });
  }
  const holdingTotal =
    (econ.assetIncome ?? 0) +
    (econ.starshipIncome ?? 0) +
    (econ.endgameIncome ?? 0) +
    (econ.crewIncome ?? 0) +
    (econ.strongholdIncome ?? 0);
  if (holdingTotal > 0) {
    incomeLines.push({
      id: 'holdings',
      label: 'Ventures, properties & fleet patrols',
      amount: holdingTotal,
      category: 'income',
    });
  }
  if (econ.freight > 0) {
    incomeLines.push({
      id: 'freight',
      label: 'Scheduled freight delivery',
      amount: econ.freight,
      category: 'income',
      note: 'Estimated on arrival',
    });
  }

  const expenseLines: LedgerLineItem[] = [];
  if (econ.livingCost > 0) {
    const policyNote =
      econ.policyAdjustment > 60
        ? `Includes +${econ.policyAdjustment.toLocaleString()} cr regional/war surcharge`
        : econ.policyAdjustment < -60
          ? `Includes ${econ.policyAdjustment.toLocaleString()} cr local relief`
          : undefined;
    expenseLines.push({
      id: 'living',
      label: 'Planetary living costs',
      amount: econ.livingCost,
      category: 'expense',
      note: policyNote,
      spike: econ.policyAdjustment >= 250,
    });
  }

  const nonFleetUpkeep = Math.max(0, econ.assetUpkeep - econ.fleetCost);
  if (nonFleetUpkeep > 0) {
    expenseLines.push({
      id: 'upkeep',
      label: 'Housing, assets & crew upkeep',
      amount: nonFleetUpkeep,
      category: 'expense',
      spike: nonFleetUpkeep >= 2500 && econ.net < 0,
    });
  }
  if (econ.fleetCost > 0) {
    expenseLines.push({
      id: 'fleet',
      label: fleetReport.mothballed ? 'Fleet drydock storage (mothballed)' : 'Active capital fleet upkeep',
      amount: econ.fleetCost,
      category: 'expense',
      note: fleetReport.mothballed
        ? '85% upkeep reduction active'
        : `Mothballing saves ${mothballSavings.toLocaleString()} cr/yr`,
      spike: !fleetReport.mothballed && econ.fleetCost >= 1200 && econ.net < 0,
    });
  }
  if ((econ.sectorTax ?? 0) > 0) {
    expenseLines.push({
      id: 'tax',
      label: 'Sector income tax & tithe',
      amount: econ.sectorTax ?? 0,
      category: 'expense',
    });
  }
  if ((econ.debtInterest ?? 0) > 0) {
    expenseLines.push({
      id: 'debt',
      label: 'Debt interest & overdraft fees',
      amount: econ.debtInterest ?? 0,
      category: 'expense',
      spike: (econ.debtInterest ?? 0) >= 200,
    });
  }
  if (econ.district > 0) {
    expenseLines.push({
      id: 'district',
      label: 'District rent & civic dues',
      amount: econ.district,
      category: 'expense',
    });
  }
  if (econ.insurance > 0) {
    expenseLines.push({
      id: 'insurance',
      label: 'Medical & hull insurance',
      amount: econ.insurance,
      category: 'expense',
    });
  }

  const totalIncome = incomeLines.reduce((sum, item) => sum + item.amount, 0);
  const totalExpenses = expenseLines.reduce((sum, item) => sum + item.amount, 0);
  const projectedNet = econ.net;
  const openingCredits = state.credits;
  const projectedClosing = openingCredits + projectedNet;
  const deficitWarning = projectedClosing < 0 || projectedNet <= -1000;

  let spikeReason: string | null = null;
  if (deficitWarning) {
    if (!fleetReport.mothballed && econ.fleetCost >= 800 && econ.fleetCost >= totalExpenses * 0.3) {
      spikeReason = `Active capital fleet upkeep (${econ.fleetCost.toLocaleString()} cr/yr) is driving this deficit. Mothballing saves ${mothballSavings.toLocaleString()} cr/yr immediately.`;
    } else if ((econ.debtInterest ?? 0) >= 200) {
      spikeReason = `Debt interest and overdraft fees (${(econ.debtInterest ?? 0).toLocaleString()} cr/yr) are compounding your annual bill.`;
    } else if (econ.policyAdjustment >= 200) {
      spikeReason = `Regional blockades or wartime taxes added +${econ.policyAdjustment.toLocaleString()} cr to your yearly expenses.`;
    } else {
      spikeReason = `Projected expenses (${totalExpenses.toLocaleString()} cr) exceed income (${totalIncome.toLocaleString()} cr) by ${(totalExpenses - totalIncome).toLocaleString()} cr.`;
    }
  }

  const debt = ensureDebtState(state);
  const usedThisYear = state.unifiedHorizon?.lastWarBondYear === state.currentYear;
  const needsLiquidity = projectedClosing < 0 || openingCredits < 600;
  let bondReason: string | undefined;
  if (!state.alive || state.prison) bondReason = 'Unavailable right now.';
  else if (state.age < 18) bondReason = 'Available from age 18.';
  else if (usedThisYear) bondReason = 'Emergency bond already drawn this year.';
  else if (debt.activeLoans.length >= MAX_ACTIVE_LOANS) bondReason = `At maximum active loans (${MAX_ACTIVE_LOANS}).`;
  else if (!needsLiquidity) bondReason = 'Reserved for tight budgets (under 600 cr or projected deficit).';

  const personalOdds = evaluateCourtMartialAppealChance(state, 'personal_defense');
  const counselOdds = evaluateCourtMartialAppealChance(state, 'legal_counsel');

  return {
    openingCredits,
    totalIncome,
    totalExpenses,
    projectedNet,
    projectedClosing,
    deficitWarning,
    spikeReason,
    incomeLines,
    expenseLines,
    fleet: {
      hasFleet,
      mothballed: fleetReport.mothballed,
      currentUpkeep: econ.fleetCost,
      mothballSavings,
      mobilizationCost: fleetReport.mobilizationCost,
      canMobilize: fleetReport.mothballed && state.credits >= fleetReport.mobilizationCost,
    },
    warBond: {
      eligible: !bondReason,
      usedThisYear,
      payout: EMERGENCY_WAR_BOND_PAYOUT,
      principalAdded: EMERGENCY_WAR_BOND_PRINCIPAL,
      annualRatePct: Math.round(EMERGENCY_WAR_BOND_APR * 100),
      reason: bondReason,
    },
    courtMartial: {
      pending: state.pendingCourtMartial ?? null,
      personalOddsPct: personalOdds.chancePct,
      counselOddsPct: counselOdds.chancePct,
      counselFee: counselOdds.legalFee,
    },
    buybacks: state.pendingAssetBuybacks ?? [],
  };
}

export function issueEmergencyWarBond(
  state: CharacterState,
  catalog: GameCatalog
): { state: CharacterState; success: boolean; message: string } {
  const report = buildPreYearLedger(state, catalog);
  if (!report.warBond.eligible) {
    return {
      state,
      success: false,
      message: report.warBond.reason ?? 'Emergency Sector War Bond is unavailable.',
    };
  }

  const debt = ensureDebtState(state);
  const loan: ActiveLoanRecord = {
    loanId: `warbond_${state.currentYear}_${debt.activeLoans.length + 1}`,
    offerId: 'coronet_merchant_note',
    lenderName: 'Sector Treasury Bond Desk',
    title: 'Emergency Sector War Bond',
    principalRemaining: EMERGENCY_WAR_BOND_PRINCIPAL,
    annualInterestRate: EMERGENCY_WAR_BOND_APR,
    takenYear: state.currentYear,
    yearsElapsed: 0,
    isSyndicate: false,
    totalPaid: 0,
  };

  const nextCredits = state.credits + EMERGENCY_WAR_BOND_PAYOUT;
  const chronicle = Array.isArray(state.chronicle) ? state.chronicle : [];
  const entry: ChronicleEntry = {
    id: makeUniqueChronicleId('warbond', state.currentYear, chronicle, state.age),
    year: state.currentYear,
    age: state.age,
    type: 'life',
    title: 'Emergency Sector War Bond Drawn',
    body: `Received +${EMERGENCY_WAR_BOND_PAYOUT.toLocaleString()} cr liquidity to cover annual bills. Added ${EMERGENCY_WAR_BOND_PRINCIPAL.toLocaleString()} cr bond principal at 6% APR.`,
  };

  return {
    success: true,
    message: `Drew +${EMERGENCY_WAR_BOND_PAYOUT.toLocaleString()} cr Emergency War Bond (${EMERGENCY_WAR_BOND_PRINCIPAL.toLocaleString()} cr principal at 6% APR).`,
    state: {
      ...state,
      credits: nextCredits,
      peakCredits: Math.max(state.peakCredits, nextCredits),
      debtState: {
        ...debt,
        activeLoans: [...debt.activeLoans, loan],
      },
      stats: { ...state.stats, morale: clamp(state.stats.morale - 2, 0, 100) },
      unifiedHorizon: {
        ...state.unifiedHorizon,
        lastWarBondYear: state.currentYear,
      },
      chronicle: [entry, ...chronicle].slice(0, 140),
    },
  };
}

export { toggleFleetMothball, resolveCourtMartialAppeal, redeemAssetBuyback };
