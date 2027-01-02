import { makeUniqueChronicleId } from './chronicleIds';
import { getFleetLogisticsReport, toggleFleetMothball } from './chronicleSystems';
import { MAX_ACTIVE_LOANS } from './creditSinks';
import {WAR_BOND,MAX_CREDIT_CASH,creditDebt,creditRoute,creditMoney,creditTotal,newCreditLoan,recordCreditTransaction} from './creditBook';
import {lifeDecisionBusy} from './lifeAvailability';
import { clamp } from './enginePrimitives';
import {
  activeAssetBuybacks,
  evaluateCourtMartialAppealChance,
  redeemAssetBuyback,
  resolveCourtMartialAppeal,
} from './recoveryArcs';
import { getAnnualEconomyBreakdown } from './simulation/annualEconomy';
import { creditPrecision } from './annualReceipt';
import type {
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

export interface WarBondQuote {owner:string;route:string;year:number;serial:number;eligible:boolean;reason?:string;payout:number;principal:number;annualRatePct:number;openingCredits:number;closingCredits:number;openingPrincipal:number;closingPrincipal:number;signature:string}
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
    quote:WarBondQuote;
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

export const EMERGENCY_WAR_BOND_PAYOUT = WAR_BOND.cash;
export const EMERGENCY_WAR_BOND_PRINCIPAL = WAR_BOND.principal;
export const EMERGENCY_WAR_BOND_APR = WAR_BOND.annualRate;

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

  // This modal is another presentation of the same household forecast, not a
  // second budget model. Preserve every canonical source and amount exactly.
  const incomeLines: LedgerLineItem[] = [];
  const expenseLines: LedgerLineItem[] = [];
  for(const line of econ.receipt.lines) {
    const expense=line.amount<0;
    const fleet=line.sourceId==='fleet-upkeep';
    const living=line.sourceId==='living-cost';
    const debt=line.sourceId==='debt-interest';
    const note=line.sourceId==='freight'?'Estimated on arrival':
      fleet ? (fleetReport.mothballed?'85% upkeep reduction active':`Mothballing saves ${mothballSavings.toLocaleString()} cr/yr`) :
      living && econ.policyAdjustment>60 ? `Includes +${econ.policyAdjustment.toLocaleString()} cr regional/war surcharge` :
      living && econ.policyAdjustment < -60 ? `Includes ${econ.policyAdjustment.toLocaleString()} cr local relief`:undefined;
    const item:LedgerLineItem={id:line.sourceId,label:line.reason,amount:Math.abs(line.amount),category:expense?'expense':'income',note,
      spike:expense&&(debt&&-line.amount>=200||living&&econ.policyAdjustment>=250||fleet&&!fleetReport.mothballed&&-line.amount>=1200&&econ.net<0)};
    (expense?expenseLines:incomeLines).push(item);
  }
  const totalIncome=creditPrecision(incomeLines.reduce((sum,item)=>sum+item.amount,0));
  const totalExpenses=creditPrecision(expenseLines.reduce((sum,item)=>sum+item.amount,0));
  const openingCredits=econ.receipt.openingCredits;
  const projectedClosing=econ.receipt.closingCredits;
  const projectedNet=creditPrecision(projectedClosing-openingCredits);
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
      spikeReason = totalExpenses>totalIncome ?
        `Projected expenses (${totalExpenses.toLocaleString()} cr) exceed income (${totalIncome.toLocaleString()} cr) by ${creditPrecision(totalExpenses-totalIncome).toLocaleString()} cr.` :
        `Opening debt remains after the projected ${projectedNet.toLocaleString()} cr net change.`;
    }
  }

  const debt = creditDebt(state);
  const usedThisYear = state.unifiedHorizon?.lastWarBondYear === state.currentYear||debt.creditBook?.lastWarBondYear===state.currentYear||debt.activeLoans.some(l=>l.source==='emergency-war-bond'&&l.takenYear===state.currentYear);
  const needsLiquidity = projectedClosing < 0 || openingCredits < 600;
  let bondReason: string | undefined;
  if(!Number.isFinite(state.credits)||Math.abs(state.credits)>MAX_CREDIT_CASH||state.credits+WAR_BOND.cash>MAX_CREDIT_CASH)bondReason='Invalid household balance.';
  else if (lifeDecisionBusy(state)||state.pendingProceduralEvent) bondReason = 'Resolve the current mandatory decision before taking emergency credit.';
  else if(debt.quarantinedLoans?.length)bondReason='Unverified credit records require review.';
  else if (state.age < 18) bondReason = 'Available from age 18.';
  else if (usedThisYear) bondReason = 'Emergency bond already drawn this year.';
  else if(debt.activeLoans.some(l=>l.source==='emergency-war-bond'))bondReason='An emergency war bond is already outstanding.';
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
      quote:{owner:state.id,route:creditRoute(state),year:state.currentYear,serial:debt.creditBook!.revision,eligible:!bondReason,reason:bondReason,
       payout:WAR_BOND.cash,principal:WAR_BOND.principal,annualRatePct:6,openingCredits:creditMoney(state.credits),closingCredits:creditMoney(state.credits+WAR_BOND.cash),
       openingPrincipal:creditTotal(debt.activeLoans),closingPrincipal:creditMoney(creditTotal(debt.activeLoans)+WAR_BOND.principal),
       signature:JSON.stringify([state.credits,projectedClosing,debt.activeLoans.map(l=>[l.loanId,l.principalRemaining,l.source]),debt.creditBook!.nextIssue,usedThisYear,lifeDecisionBusy(state),!!state.pendingProceduralEvent])},
    },
    courtMartial: {
      pending: state.pendingCourtMartial ?? null,
      personalOddsPct: personalOdds.chancePct,
      counselOddsPct: counselOdds.chancePct,
      counselFee: counselOdds.legalFee,
    },
    buybacks:activeAssetBuybacks(state),
  };
}

export function issueEmergencyWarBond(
  state: CharacterState,
  catalog: GameCatalog,expected?:WarBondQuote
): { state: CharacterState; success: boolean; message: string } {
  const report = buildPreYearLedger(state, catalog);
  if (!report.warBond.eligible||expected&&JSON.stringify(expected)!==JSON.stringify(report.warBond.quote)) {
    return {
      state,
      success: false,
      message: report.warBond.reason ?? 'Emergency Sector War Bond is unavailable.',
    };
  }

  const debt = creditDebt(state);
  const loan=newCreditLoan(state,'emergency-war-bond','coronet_merchant_note',debt);
  if(!loan)return {state,success:false,message:'Emergency credit could not be verified.'};

  const nextCredits = creditMoney(state.credits + EMERGENCY_WAR_BOND_PAYOUT);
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
      debtState:recordCreditTransaction(state,debt,[...debt.activeLoans,loan],{kind:'war-bond',year:state.currentYear,cashIn:WAR_BOND.cash,cashOut:0,issued:WAR_BOND.principal,paid:0,forgiven:0,loanIds:[loan.loanId]}),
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
