import { Coins } from 'lucide-react';
import {
  ADULT_AGE,
  ensureDebtState,
  executeCreditSinkAction,
  getCreditSinkActionsForCharacter,
  getLoanOffersForCharacter,
  repayLoan,
  takeLoan,
} from '../../engine/engine';
import { CollapsibleSection } from '../CollapsibleSection';
import type { useLifePanel } from './useLifePanel';

type Props = Pick<ReturnType<typeof useLifePanel>,
  | 'state'
  | 'onCommitExpansionState'
  | 'isSectionVisible'
  | 'runExpansion'
>;

export function CreditView({ panel }: { panel: Props }) {
  const { state, onCommitExpansionState, isSectionVisible, runExpansion } = panel;

  return (
    <>
      {isSectionVisible('exchange') && state.age >= ADULT_AGE && onCommitExpansionState && (() => {
        const debtState = ensureDebtState(state);
        const activeLoans = debtState.activeLoans;
        const loanOffers = getLoanOffersForCharacter(state);
        const adultSinks = getCreditSinkActionsForCharacter(state);
        return (
          <CollapsibleSection
            id="life-credit-sinks"
            sectionKey="self_igbc_credit_sinks"
            defaultOpen={activeLoans.length > 0}
            testId="adult-credit-sinks-panel"
            title="Credit, debt & spending"
            subtitle="Borrow capital from Banking Clan or Hutt syndicates, service existing notes, or risk liquid credits on volatile ventures."
            meta={`Loans: ${activeLoans.length}/3`}
            metaAccentClass="text-[#D98A2B]"
            icon={<Coins className="w-4 h-4 text-[#D98A2B]" aria-hidden="true" />}
            borderClass="border-[#2A394D]"
            bgClass="bg-[#0B111A]"
          >
            <div className="p-4 sm:p-5 space-y-4">
              {debtState.totalCreditsLostToSinks > 0 && (
                <div className="font-mono-tabular text-[11px] text-[#F07171]">
                  Lifetime Tax &amp; Sinks: -{debtState.totalCreditsLostToSinks.toLocaleString()} cr
                </div>
              )}

              {activeLoans.length > 0 && (
                  <div className="space-y-2" data-testid="active-loans-list">
                    <div className="text-xs font-semibold text-[#FCA5A5]">Active Credit Notes</div>
                    <div className="grid grid-cols-1 gap-2.5">
                      {activeLoans.map((loan) => {
                        const quarterAmt = Math.min(
                          loan.principalRemaining,
                          Math.max(250, Math.ceil(loan.principalRemaining * 0.25))
                        );
                        const disabled = !state.alive || Boolean(state.prison);
                        return (
                          <div
                            key={loan.loanId}
                            data-testid={`active-loan-${loan.offerId}`}
                            className={`rounded-xl border p-3 space-y-2 ${
                              loan.isSyndicate
                                ? 'border-[#6E2D35] bg-[#1A1014]'
                                : 'border-[#33445B] bg-[#0F1622]'
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <div className="text-xs font-bold text-white truncate">{loan.title}</div>
                                <div className="text-[11px] text-[#94A3B8]">
                                  {loan.lenderName} · {Math.round(loan.annualInterestRate * 100)}% APR
                                </div>
                              </div>
                              <div className="text-right font-mono-tabular shrink-0">
                                <div className="text-xs font-bold text-[#F07171]">
                                  {loan.principalRemaining.toLocaleString()} cr left
                                </div>
                                <div className="text-[10px] text-[#E0A43E]">
                                  {loan.yearsElapsed}/3 yrs before collection
                                </div>
                              </div>
                            </div>
                            <div className="grid grid-cols-2 gap-2">
                              <button
                                type="button"
                                data-testid={`repay-quarter-${loan.offerId}`}
                                disabled={disabled || state.credits < quarterAmt}
                                onClick={() => runExpansion(repayLoan(state, loan.loanId, 'quarter'), 'credits')}
                                className="min-h-[44px] rounded-lg border border-[#38BDF8]/40 bg-[#0F2233] px-2 text-[11px] font-semibold text-[#93D5FF] disabled:opacity-35"
                              >
                                Pay {quarterAmt.toLocaleString()} cr
                              </button>
                              <button
                                type="button"
                                data-testid={`repay-full-${loan.offerId}`}
                                disabled={disabled || state.credits < loan.principalRemaining}
                                onClick={() => runExpansion(repayLoan(state, loan.loanId, 'full'), 'credits')}
                                className="min-h-[44px] rounded-lg border border-[#4EBA87]/50 bg-[#122B22] px-2 text-[11px] font-semibold text-[#7BE3B5] disabled:opacity-35"
                              >
                                Clear Full ({loan.principalRemaining.toLocaleString()} cr)
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="space-y-2">
                  <div className="text-xs font-semibold text-[#CBD5E1]">Borrow Galactic Capital</div>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                    {loanOffers.map(({ offer, eligible, reasons, alreadyActive }) => (
                      <div
                        key={offer.id}
                        className="rounded-xl border border-[#223042] bg-[#0D131B] p-3 flex flex-col justify-between gap-2.5"
                      >
                        <div className="space-y-1">
                          <div className="flex items-start justify-between gap-2">
                            <span className="text-xs font-bold text-white">{offer.title}</span>
                            <span className="font-mono-tabular text-[11px] text-[#E0A43E] shrink-0">
                              {Math.round(offer.annualInterestRate * 100)}% APR
                            </span>
                          </div>
                          <div className="font-mono-tabular text-xs font-semibold text-[#4EBA87]">
                            +{offer.principal.toLocaleString()} cr principal
                          </div>
                          <p className="text-[11px] text-[#94A3B8] leading-snug">{offer.description}</p>
                        </div>
                        <button
                          type="button"
                          data-testid={`take-loan-${offer.id}`}
                          disabled={!eligible}
                          onClick={() => runExpansion(takeLoan(state, offer.id), offer.isSyndicate ? 'crime' : 'credits')}
                          className={`min-h-[44px] w-full rounded-lg px-3 text-xs font-bold transition-colors ${
                            eligible
                              ? offer.isSyndicate
                                ? 'bg-[#3A1920] border border-[#8A3642] text-[#FCA5A5] hover:bg-[#4D2029]'
                                : 'bg-[#E0A43E] text-[#0B0F14] hover:bg-[#EBBA61]'
                              : 'bg-[#151D27] text-[#64748B] cursor-not-allowed'
                          }`}
                        >
                          {alreadyActive
                            ? 'Note Active'
                            : eligible
                              ? `Borrow ${offer.principal.toLocaleString()} cr`
                              : reasons[0] ?? 'Unavailable'}
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="text-xs font-semibold text-[#CBD5E1]">High-Stakes Speculation &amp; Splurges</div>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                    {adultSinks.map(({ action, eligible, reasons, usedThisYear }) => (
                      <div
                        key={action.id}
                        className="rounded-xl border border-[#223042] bg-[#0D131B] p-3 flex flex-col justify-between gap-2.5"
                      >
                        <div className="space-y-1">
                          <div className="flex items-start justify-between gap-2">
                            <span className="text-xs font-bold text-white">{action.title}</span>
                            <span className="font-mono-tabular text-[11px] text-[#F07171] shrink-0">
                              -{action.cost.toLocaleString()} cr
                            </span>
                          </div>
                          <p className="text-[11px] text-[#94A3B8] leading-snug">{action.description}</p>
                          <div className="font-mono-tabular text-[10px] text-[#E0A43E]">
                            {action.riskChance > 0
                              ? `${action.riskChance}% Risk of extra -${action.extraLossMin.toLocaleString()}–${action.extraLossMax.toLocaleString()} cr`
                              : `+${action.moraleDelta ?? 0} Morale · +${action.factionRepDelta ?? 0} Rep`}
                          </div>
                        </div>
                        <button
                          type="button"
                          data-testid={`credit-sink-btn-${action.id}`}
                          disabled={!eligible}
                          onClick={() => runExpansion(executeCreditSinkAction(state, action.id), 'credits')}
                          className="min-h-[44px] w-full rounded-lg border border-[#3B4B61] bg-[#121A24] px-3 text-xs font-semibold text-white hover:border-[#E0A43E] disabled:opacity-40"
                        >
                          {usedThisYear
                            ? 'Done This Year'
                            : eligible
                              ? `Spend ${action.cost.toLocaleString()} cr`
                              : reasons[0] ?? 'Unavailable'}
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
            </div>
          </CollapsibleSection>
        );
      })()}
    </>
  );
}
