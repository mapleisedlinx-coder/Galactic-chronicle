import creditRisksJson from '../data/credit_risks.json';
import { makeUniqueChronicleId } from './chronicleIds';
import type {
  ActiveLoanRecord,
  CharacterState,
  ChronicleEntry,
  CreditSinkActionDef,
  CreditSinkActionId,
  DebtAndCreditSinkState,
  EventData,
  LoanOfferDef,
  LoanOfferId,
} from './types';

interface CreditRisksDataFile {
  loanOffers: LoanOfferDef[];
  sinkActions: CreditSinkActionDef[];
  universalEvents: EventData[];
}

const CREDIT_RISKS_DATA = creditRisksJson as CreditRisksDataFile;

export const MAX_ACTIVE_LOANS = 3;
export const OVERDRAFT_RATE = 0.15;
export const OVERDRAFT_MIN_FEE = 120;
export const WEALTH_TITHE_THRESHOLD = 150000;
export const WEALTH_TITHE_RATE = 0.015;
export const WEALTH_TITHE_CAP = 25000;

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Math.round(val)));
}

export function ensureDebtState(state: Pick<CharacterState, 'debtState'>): DebtAndCreditSinkState {
  const existing = state.debtState;
  return {
    activeLoans: Array.isArray(existing?.activeLoans)
      ? existing.activeLoans
          .filter((l) => l && l.principalRemaining > 0)
          .map((l) => ({ ...l }))
      : [],
    totalSectorTaxPaid:
      typeof existing?.totalSectorTaxPaid === 'number' ? existing.totalSectorTaxPaid : 0,
    totalDebtInterestPaid:
      typeof existing?.totalDebtInterestPaid === 'number' ? existing.totalDebtInterestPaid : 0,
    totalCreditsLostToSinks:
      typeof existing?.totalCreditsLostToSinks === 'number' ? existing.totalCreditsLostToSinks : 0,
    lastSinkActionYear:
      existing?.lastSinkActionYear &&
      typeof existing.lastSinkActionYear === 'object' &&
      !Array.isArray(existing.lastSinkActionYear)
        ? { ...existing.lastSinkActionYear }
        : {},
  };
}

export function getLoanCatalog(): LoanOfferDef[] {
  return CREDIT_RISKS_DATA.loanOffers ?? [];
}

export function getCreditSinkActionsCatalog(): CreditSinkActionDef[] {
  return CREDIT_RISKS_DATA.sinkActions ?? [];
}

export function getUniversalCreditRiskEvents(): EventData[] {
  return CREDIT_RISKS_DATA.universalEvents ?? [];
}

export function getUniversalCreditRiskEventById(eventId: string | null): EventData | undefined {
  if (!eventId) return undefined;
  return getUniversalCreditRiskEvents().find((ev) => ev.id === eventId);
}

export interface AnnualTaxAndInterestResult {
  incomeTax: number;
  wealthTithe: number;
  sectorTax: number;
  overdraftFee: number;
  loanInterest: number;
  debtInterest: number;
}

/**
 * Computes annual Galactic Sector Income Tax, Liquid Wealth Tithe, Overdraft Fee, and Loan Interest.
 * Strictly returns 0 across all fields for minors (age < 18) or incarcerated characters.
 */
export function calculateAnnualTaxAndInterest(
  state: Pick<CharacterState, 'age' | 'credits' | 'debtState'>,
  salary: number,
  isPrison: boolean
): AnnualTaxAndInterestResult {
  if (state.age < 18 || isPrison) {
    return {
      incomeTax: 0,
      wealthTithe: 0,
      sectorTax: 0,
      overdraftFee: 0,
      loanInterest: 0,
      debtInterest: 0,
    };
  }

  let incomeTax = 0;
  if (salary > 8000) {
    const b1 = Math.min(salary, 25000) - 8000;
    const b2 = Math.max(0, Math.min(salary, 65000) - 25000);
    const b3 = Math.max(0, Math.min(salary, 150000) - 65000);
    const b4 = Math.max(0, salary - 150000);
    incomeTax = Math.round(b1 * 0.08 + b2 * 0.14 + b3 * 0.2 + b4 * 0.25);
  }

  const wealthTithe =
    state.credits > WEALTH_TITHE_THRESHOLD
      ? Math.min(
          WEALTH_TITHE_CAP,
          Math.round((state.credits - WEALTH_TITHE_THRESHOLD) * WEALTH_TITHE_RATE)
        )
      : 0;

  const overdraftFee =
    state.credits < 0
      ? Math.max(OVERDRAFT_MIN_FEE, Math.round(Math.abs(state.credits) * OVERDRAFT_RATE))
      : 0;

  const debt = ensureDebtState(state);
  let loanInterest = 0;
  for (const loan of debt.activeLoans) {
    if (loan.principalRemaining > 0) {
      loanInterest += Math.max(1, Math.round(loan.principalRemaining * loan.annualInterestRate));
    }
  }

  return {
    incomeTax,
    wealthTithe,
    sectorTax: incomeTax + wealthTithe,
    overdraftFee,
    loanInterest,
    debtInterest: overdraftFee + loanInterest,
  };
}

export interface AnnualDebtTickResult {
  debtState: DebtAndCreditSinkState;
  creditsDelta: number;
  healthDelta: number;
  moraleDelta: number;
  heatDelta: number;
  logs: ChronicleEntry[];
}

/**
 * Advances active loans by 1 year and triggers delinquent garnishment, Hutt Cartel enforcer shakedowns,
 * or severe overdraft collection penalties for adult non-incarcerated citizens.
 */
export function processAnnualDebtAndCollectors(
  state: CharacterState,
  nextYear: number,
  nextAge: number,
  isPrison: boolean,
  taxAndInterest: AnnualTaxAndInterestResult,
  rng: () => number = Math.random
): AnnualDebtTickResult {
  const prevDebt = ensureDebtState(state);
  const logs: ChronicleEntry[] = [];
  let creditsDelta = 0;
  let healthDelta = 0;
  let moraleDelta = 0;
  let heatDelta = 0;

  const nextLoans: ActiveLoanRecord[] = [];
  for (const loan of prevDebt.activeLoans) {
    const agedLoan: ActiveLoanRecord = {
      ...loan,
      yearsElapsed: loan.yearsElapsed + 1,
    };

    if (nextAge >= 18 && !isPrison && agedLoan.yearsElapsed >= 3 && agedLoan.principalRemaining > 0) {
      if (agedLoan.isSyndicate) {
        const shakedownChance = agedLoan.yearsElapsed >= 4 ? 1 : 0.6;
        if (rng() < shakedownChance) {
          const penalty = Math.max(1200, Math.round(agedLoan.principalRemaining * 0.22));
          creditsDelta -= penalty;
          healthDelta -= 10;
          moraleDelta -= 8;
          heatDelta += 8;
          // Cartel vigorish penalty does NOT reduce principal—it's pure shakedown loss
          logs.push({
            id: makeUniqueChronicleId('chron_debt_cartel', nextYear, [
              ...state.chronicle,
              ...logs,
            ]),
            year: nextYear,
            age: nextAge,
            type: 'warning',
            title: 'Hutt Syndicate Debt Enforcers',
            body: `Late on your ${agedLoan.title} (${agedLoan.yearsElapsed} yrs unpaid). Cartel bruisers roughed you up and seized ${penalty.toLocaleString()} credits in vigorish (-10 Health, -8 Morale, +8 Heat).`,
          });
        }
      } else {
        const garnish = Math.min(
          agedLoan.principalRemaining,
          Math.max(800, Math.round(agedLoan.principalRemaining * 0.25))
        );
        creditsDelta -= garnish;
        moraleDelta -= 5;
        agedLoan.principalRemaining = Math.max(0, agedLoan.principalRemaining - garnish);
        agedLoan.totalPaid += garnish;
        logs.push({
          id: makeUniqueChronicleId('chron_debt_igbc', nextYear, [
            ...state.chronicle,
            ...logs,
          ]),
          year: nextYear,
          age: nextAge,
          type: 'warning',
          title: `Delinquent Debt Garnishment: ${agedLoan.lenderName}`,
          body: `${agedLoan.lenderName} garnished ${garnish.toLocaleString()} credits toward your overdue ${agedLoan.title} (${agedLoan.principalRemaining.toLocaleString()} cr principal remaining).`,
        });
      }
    }

    if (agedLoan.principalRemaining > 0) {
      nextLoans.push(agedLoan);
    }
  }

  if (nextAge >= 18 && !isPrison && state.credits <= -2500 && rng() < 0.45) {
    const surcharge = 450;
    creditsDelta -= surcharge;
    moraleDelta -= 6;
    logs.push({
      id: makeUniqueChronicleId('chron_overdraft', nextYear, [...state.chronicle, ...logs]),
      year: nextYear,
      age: nextAge,
      type: 'warning',
      title: 'Severe Banking Clan Overdraft Collection',
      body: `IGBC clearinghouse droids assessed a ${surcharge.toLocaleString()}-credit delinquent overdraft collection surcharge (-6 Morale).`,
    });
  }

  return {
    debtState: {
      ...prevDebt,
      activeLoans: nextLoans,
      totalSectorTaxPaid: prevDebt.totalSectorTaxPaid + taxAndInterest.sectorTax,
      totalDebtInterestPaid: prevDebt.totalDebtInterestPaid + taxAndInterest.debtInterest,
      totalCreditsLostToSinks:
        prevDebt.totalCreditsLostToSinks +
        taxAndInterest.sectorTax +
        taxAndInterest.debtInterest +
        Math.abs(creditsDelta),
    },
    creditsDelta,
    healthDelta,
    moraleDelta,
    heatDelta,
    logs,
  };
}

export interface LoanOfferStatus {
  offer: LoanOfferDef;
  eligible: boolean;
  reasons: string[];
  alreadyActive: boolean;
}

export function getLoanOffersForCharacter(state: CharacterState): LoanOfferStatus[] {
  const debt = ensureDebtState(state);
  const currentRep = state.factionRep[state.factionId] ?? 0;
  return getLoanCatalog().map((offer) => {
    const reasons: string[] = [];
    const alreadyActive = debt.activeLoans.some((l) => l.offerId === offer.id);
    if (!state.alive) reasons.push('Character is deceased');
    if (state.prison) reasons.push('Unavailable while incarcerated');
    if (state.age < offer.minAge) reasons.push(`Requires Age ${offer.minAge}+`);
    if (currentRep < offer.minReputation) {
      reasons.push(`Requires ${offer.minReputation}+ Faction Standing`);
    }
    if (alreadyActive) reasons.push('Active balance already open');
    if (!alreadyActive && debt.activeLoans.length >= MAX_ACTIVE_LOANS) {
      reasons.push(`Max ${MAX_ACTIVE_LOANS} active loans reached`);
    }
    return {
      offer,
      eligible: reasons.length === 0,
      reasons,
      alreadyActive,
    };
  });
}

export function takeLoan(
  state: CharacterState,
  offerId: LoanOfferId
): { state: CharacterState; success: boolean; message: string } {
  const status = getLoanOffersForCharacter(state).find((s) => s.offer.id === offerId);
  if (!status) {
    return { state, success: false, message: 'Loan offer not found.' };
  }
  if (!status.eligible) {
    return { state, success: false, message: status.reasons[0] ?? 'Loan unavailable.' };
  }

  const offer = status.offer;
  const debt = ensureDebtState(state);
  const newLoan: ActiveLoanRecord = {
    loanId: `loan_${offer.id}_${state.currentYear}_${debt.activeLoans.length + 1}`,
    offerId: offer.id,
    lenderName: offer.lenderName,
    title: offer.title,
    principalRemaining: offer.principal,
    annualInterestRate: offer.annualInterestRate,
    takenYear: state.currentYear,
    yearsElapsed: 0,
    isSyndicate: offer.isSyndicate,
    totalPaid: 0,
  };

  const nextCredits = state.credits + offer.principal;
  const msg = `Borrowed ${offer.principal.toLocaleString()} credits via ${offer.title} (${Math.round(
    offer.annualInterestRate * 100
  )}% APR).`;
  const entry: ChronicleEntry = {
    id: makeUniqueChronicleId('chron_loan_take', state.currentYear, state.chronicle),
    year: state.currentYear,
    age: state.age,
    type: offer.isSyndicate ? 'warning' : 'life',
    title: `Credit Note Signed: ${offer.title}`,
    body: `${msg} ${offer.isSyndicate ? 'Hutt enforcers will collect aggressively if left unpaid past 3 years.' : 'Interest compounds annually on Age Up.'}`,
  };

  return {
    success: true,
    message: msg,
    state: {
      ...state,
      credits: nextCredits,
      peakCredits: Math.max(state.peakCredits, nextCredits),
      debtState: {
        ...debt,
        activeLoans: [...debt.activeLoans, newLoan],
      },
      chronicle: [entry, ...state.chronicle].slice(0, 120),
    },
  };
}

export function repayLoan(
  state: CharacterState,
  loanId: string,
  mode: 'quarter' | 'full'
): { state: CharacterState; success: boolean; message: string } {
  if (!state.alive || state.prison) {
    return { state, success: false, message: 'Cannot service loans right now.' };
  }
  const debt = ensureDebtState(state);
  const target = debt.activeLoans.find((l) => l.loanId === loanId);
  if (!target) {
    return { state, success: false, message: 'Active loan not found.' };
  }

  const payment =
    mode === 'full'
      ? target.principalRemaining
      : Math.min(target.principalRemaining, Math.max(250, Math.ceil(target.principalRemaining * 0.25)));

  if (state.credits < payment) {
    return {
      state,
      success: false,
      message: `Need ${payment.toLocaleString()} credits to make this payment.`,
    };
  }

  const remaining = Math.max(0, target.principalRemaining - payment);
  const nextLoans =
    remaining > 0
      ? debt.activeLoans.map((l) =>
          l.loanId === loanId
            ? { ...l, principalRemaining: remaining, totalPaid: l.totalPaid + payment }
            : l
        )
      : debt.activeLoans.filter((l) => l.loanId !== loanId);

  const msg =
    remaining === 0
      ? `Paid off ${target.title} in full (-${payment.toLocaleString()} cr)!`
      : `Paid ${payment.toLocaleString()} cr toward ${target.title} (${remaining.toLocaleString()} cr remaining).`;

  const entry: ChronicleEntry = {
    id: makeUniqueChronicleId('chron_loan_pay', state.currentYear, state.chronicle),
    year: state.currentYear,
    age: state.age,
    type: 'life',
    title: remaining === 0 ? `Debt Cleared: ${target.title}` : `Loan Payment: ${target.title}`,
    body: msg,
  };

  return {
    success: true,
    message: msg,
    state: {
      ...state,
      credits: state.credits - payment,
      debtState: {
        ...debt,
        activeLoans: nextLoans,
      },
      chronicle: [entry, ...state.chronicle].slice(0, 120),
    },
  };
}

export interface CreditSinkActionStatus {
  action: CreditSinkActionDef;
  eligible: boolean;
  reasons: string[];
  usedThisYear: boolean;
}

export function getCreditSinkActionsForCharacter(
  state: CharacterState
): CreditSinkActionStatus[] {
  const debt = ensureDebtState(state);
  const stage: 'childhood' | 'adulthood' = state.age < 18 ? 'childhood' : 'adulthood';
  return getCreditSinkActionsCatalog()
    .filter((a) => a.stage === stage)
    .map((action) => {
      const reasons: string[] = [];
      const usedThisYear =
        (debt.lastSinkActionYear ?? {})[action.id] === state.currentYear;
      if (!state.alive) reasons.push('Character is deceased');
      if (state.prison) reasons.push('Unavailable while incarcerated');
      if (state.age < action.minAge) reasons.push(`Requires Age ${action.minAge}+`);
      if (state.age > action.maxAge) reasons.push(`Youth-only (Ages ${action.minAge}–${action.maxAge})`);
      if (usedThisYear) reasons.push('Done this year');
      if (state.credits < action.cost) {
        reasons.push(`Need ${action.cost.toLocaleString()} cr`);
      }
      return {
        action,
        eligible: reasons.length === 0,
        reasons,
        usedThisYear,
      };
    });
}

export function executeCreditSinkAction(
  state: CharacterState,
  actionId: CreditSinkActionId,
  rng: () => number = Math.random
): { state: CharacterState; success: boolean; outcome: 'win' | 'loss' | 'spent' | 'blocked'; message: string; creditsDelta: number } {
  const status = getCreditSinkActionsForCharacter(state).find((s) => s.action.id === actionId);
  if (!status) {
    return {
      state,
      success: false,
      outcome: 'blocked',
      message: 'Spending option unavailable at your current life stage.',
      creditsDelta: 0,
    };
  }
  if (!status.eligible) {
    return {
      state,
      success: false,
      outcome: 'blocked',
      message: status.reasons[0] ?? 'Unavailable right now.',
      creditsDelta: 0,
    };
  }

  const action = status.action;
  const debt = ensureDebtState(state);
  const riskTriggered = rng() * 100 < action.riskChance;
  const extraSpan = Math.max(0, action.extraLossMax - action.extraLossMin);
  const extraLoss = riskTriggered
    ? action.extraLossMin + Math.floor(rng() * (extraSpan + 1))
    : 0;

  let payout = 0;
  let outcome: 'win' | 'loss' | 'spent' = riskTriggered ? 'loss' : 'spent';
  if (!riskTriggered && action.winPayoutMin && action.winPayoutMax) {
    const winSpan = Math.max(0, action.winPayoutMax - action.winPayoutMin);
    payout = action.winPayoutMin + Math.floor(rng() * (winSpan + 1));
    outcome = 'win';
  }

  const creditsDelta = payout - action.cost - extraLoss;
  const nextCredits = state.credits + creditsDelta;
  const nextMorale = clamp(
    state.stats.morale + (riskTriggered ? -Math.max(3, Math.ceil((action.moraleDelta ?? 4) / 2)) : (action.moraleDelta ?? 0)),
    0,
    100
  );
  const nextIntellect = clamp(
    state.stats.intellect + (!riskTriggered ? (action.statBonus?.intellect ?? 0) : 0),
    0,
    100
  );
  const nextCombat = clamp(
    state.stats.combat + (!riskTriggered ? (action.statBonus?.combat ?? 0) : 0),
    0,
    100
  );
  const nextCharisma = clamp(
    state.stats.charisma + (!riskTriggered ? (action.statBonus?.charisma ?? 0) : 0),
    0,
    100
  );

  const nextRep = { ...state.factionRep };
  if (!riskTriggered && action.factionRepDelta) {
    nextRep[state.factionId] = clamp((nextRep[state.factionId] ?? 0) + action.factionRepDelta, -100, 100);
  }

  const netLost = creditsDelta < 0 ? Math.abs(creditsDelta) : 0;
  let message = '';
  if (outcome === 'win') {
    message = `${action.title} paid off! Collected ${payout.toLocaleString()} cr (+${creditsDelta.toLocaleString()} cr net profit).`;
  } else if (outcome === 'loss') {
    message = `${action.title} backfired! Spent ${action.cost.toLocaleString()} cr plus ${extraLoss.toLocaleString()} cr in surprise losses (${creditsDelta.toLocaleString()} cr net).`;
  } else {
    message = `${action.title}: Spent ${action.cost.toLocaleString()} cr (+${action.moraleDelta ?? 0} Morale).`;
  }

  const entry: ChronicleEntry = {
    id: makeUniqueChronicleId(`chron_sink_${action.id}`, state.currentYear, state.chronicle),
    year: state.currentYear,
    age: state.age,
    type: outcome === 'loss' ? 'warning' : 'life',
    title: action.title,
    body: message,
  };

  return {
    success: true,
    outcome,
    message,
    creditsDelta,
    state: {
      ...state,
      credits: nextCredits,
      peakCredits: Math.max(state.peakCredits, nextCredits),
      factionRep: nextRep,
      stats: {
        ...state.stats,
        morale: nextMorale,
        intellect: nextIntellect,
        combat: nextCombat,
        charisma: nextCharisma,
      },
      debtState: {
        ...debt,
        totalCreditsLostToSinks: debt.totalCreditsLostToSinks + netLost,
        lastSinkActionYear: {
          ...(debt.lastSinkActionYear ?? {}),
          [action.id]: state.currentYear,
        },
      },
      chronicle: [entry, ...state.chronicle].slice(0, 120),
    },
  };
}
