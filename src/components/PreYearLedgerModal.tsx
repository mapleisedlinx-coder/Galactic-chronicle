import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { formatGalacticYear } from '../engine/enginePrimitives';
import {
  buildPreYearLedger,
  issueEmergencyWarBond,
  redeemAssetBuyback,
  resolveCourtMartialAppeal,
  toggleFleetMothball,
  type WarBondQuote,
} from '../engine/preYearLedger';
import {assetBuybackQuote} from '../engine/recoveryArcs';
import {OverdraftRecoverySummary} from './OverdraftRecoverySummary';
import {getCreditRecovery} from '../engine/creditSinks';
import {useGameState} from '../context/GameStateContext';
import type { CharacterState, GameCatalog } from '../engine/types';
import type { ExpansionCommitFn } from './ExpansionPanels';
import { SheetGrabHandle, useSheetSwipeDismiss } from './UnifiedSheetModal';
import './unifiedHorizon.css';

interface Props {
  state: CharacterState;
  catalog: GameCatalog;
  commit: ExpansionCommitFn;
  onClose: () => void;
  onAdvanceYear?: () => void;
}

const fmtCr = (n: number, signed = false) => {
  const abs = Math.abs(n).toLocaleString();
  if (n < 0) return `−${abs} cr`;
  if (signed && n > 0) return `+${abs} cr`;
  return `${abs} cr`;
};

export const PreYearLedgerModal: React.FC<Props> = ({
  state,
  catalog,
  commit,
  onClose,
  onAdvanceYear,
}) => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const shellRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const report = useMemo(() => buildPreYearLedger(state, catalog), [state, catalog]);
  const {latestStateRef}=useGameState();
  const [bondReview,setBondReview]=useState<WarBondQuote|null>(null);
  const [bondFeedback,setBondFeedback]=useState('');
  const route=state.timeline?.id??state.id;
  useEffect(()=>{setBondReview(null);setBondFeedback('');},[state.id,route,state.currentYear]);
  const debt=getCreditRecovery(state);
  const staleBond=!!bondReview&&JSON.stringify(bondReview)!==JSON.stringify(report.warBond.quote);

  useSheetSwipeDismiss({
    cardRef: shellRef,
    scrollRef: bodyRef,
    enabled: true,
    onDismiss: onClose,
  });

  useEffect(() => {
    const el = dialogRef.current;
    const prevFocus = document.activeElement;
    if (!el) return;
    if (!el.open) el.showModal();
    return () => {
      if (el.open) el.close();
      if (prevFocus instanceof HTMLElement && prevFocus.isConnected) {
        prevFocus.focus({ preventScroll: true });
      }
    };
  }, []);

  const handleMothball = () => {
    const res = toggleFleetMothball(state);
    commit(res.state, res.message, res.success ? 'confirm' : 'alert');
  };

  const handleWarBond = () => {
    if(!bondReview)return;
    const current=latestStateRef.current;
    if(!current){setBondReview(null);setBondFeedback('The life changed. Review the current quote.');return;}
    const res = issueEmergencyWarBond(current, catalog,bondReview);
    setBondReview(null);setBondFeedback(res.message);
    if(res.success)commit(res.state, res.message, 'confirm');
  };

  const handleAppeal = (mode: 'personal_defense' | 'legal_counsel' | 'accept_sentence') => {
    const res = resolveCourtMartialAppeal(state, mode, catalog);
    commit(res.state, res.message, res.overturned ? 'confirm' : 'alert');
  };

  const handleRedeemBuyback = (id: string,signature:string) => {
    const latest=latestStateRef.current;if(!latest)return;
    const res = redeemAssetBuyback(latest,id,signature);
    if(res.success)commit(res.state, res.message, res.success ? 'confirm' : 'alert');
  };

  const content = (
    <dialog
      ref={dialogRef}
      className="uh-dialog"
      data-testid="pre-year-ledger-modal"
      aria-label="Pre-Year Ledger"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === dialogRef.current) onClose();
      }}
    >
      <div ref={shellRef} className="uh-dialog-shell datapad-sheet-card">
        <SheetGrabHandle className="bg-[#0B0F16]" onDismiss={onClose} />
        <header className="uh-dialog-head">
          <div>
            <div className="uh-kicker">
              <span>Pre-Year Ledger</span>
              <span aria-hidden="true">·</span>
              <span>{formatGalacticYear(state.currentYear)}</span>
              <span aria-hidden="true">·</span>
              <span>Age {state.age}</span>
            </div>
            <h2 className="uh-brief-title">Annual Forecast &amp; Cost Controls</h2>
          </div>
          <button
            type="button"
            className="uh-action-btn"
            aria-label="Close Pre-Year Ledger"
            data-testid="close-pre-year-ledger"
            onClick={onClose}
          >
            <X size={16} aria-hidden="true" />
          </button>
        </header>

        <div className="uh-dialog-body">
          <section className="uh-kpi-strip" aria-label="Projected annual balance">
            <div>
              <small>Current balance</small>
              <strong className="uh-num">{fmtCr(report.openingCredits)}</strong>
            </div>
            <div>
              <small>Projected net ({report.projectedNet >= 0 ? 'Surplus' : 'Deficit'})</small>
              <strong
                className={`uh-num ${report.projectedNet >= 0 ? 'uh-pos' : 'uh-neg'}`}
                data-testid="ledger-projected-net"
              >
                {fmtCr(report.projectedNet, true)}
              </strong>
            </div>
            <div>
              <small>Estimated closing</small>
              <strong
                className={`uh-num ${report.projectedClosing >= 0 ? '' : 'uh-neg'}`}
                data-testid="ledger-projected-closing"
              >
                {fmtCr(report.projectedClosing)}
              </strong>
            </div>
          </section>

          {(debt.principal>0||debt.overdraft>0||debt.quarantined>0)&&<div data-testid="ledger-credit-recovery" className="uh-alert-strip"><span>Actual note principal {fmtCr(debt.principal)} · Overdraft {fmtCr(debt.overdraft)} · {debt.delinquent} note(s) due for collection. Protected collection reserve up to {fmtCr(debt.protectedReserve)} from available cash (not a payout). {debt.quarantined?'Disputed records preserved; review via Credit & debt.':'Review existing note repayments and restructuring in Assets → Wealth → Credit & debt. No asset is automatically sold by restructuring.'}</span></div>}

          <OverdraftRecoverySummary recovery={debt} year={state.currentYear} testId="ledger-overdraft-status"/>

          {report.spikeReason && (
            <div className="uh-alert-strip" role="status" data-testid="ledger-spike-warning">
              <span>{report.spikeReason}</span>
            </div>
          )}

          <div className="uh-ledger-cols">
            <section aria-label="Projected income">
              <h3 className="uh-section-heading">
                Income · <span className="uh-num uh-pos">{fmtCr(report.totalIncome, true)}</span>
              </h3>
              {report.incomeLines.length > 0 ? (
                <table className="uh-ledger-table">
                  <thead>
                    <tr>
                      <th>Source</th>
                      <th>Estimate</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.incomeLines.map((line) => (
                      <tr key={line.id}>
                        <td>
                          {line.label}
                          {line.note && <span className="uh-ledger-note">{line.note}</span>}
                        </td>
                        <td className="uh-num uh-pos">{fmtCr(line.amount, true)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <p className="uh-empty">No recurring annual income is scheduled for this year.</p>
              )}
            </section>

            <section aria-label="Projected expenses">
              <h3 className="uh-section-heading">
                Expenses · <span className="uh-num uh-neg">{fmtCr(-report.totalExpenses)}</span>
              </h3>
              {report.expenseLines.length > 0 ? (
                <table className="uh-ledger-table">
                  <thead>
                    <tr>
                      <th>Bill</th>
                      <th>Estimate</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.expenseLines.map((line) => (
                      <tr key={line.id}>
                        <td>
                          {line.label}
                          {line.note && <span className="uh-ledger-note">{line.note}</span>}
                        </td>
                        <td className={`uh-num ${line.spike ? 'uh-neg' : ''}`}>
                          {fmtCr(-line.amount)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <p className="uh-empty">No recurring bills are due this year.</p>
              )}
            </section>
          </div>

          <section aria-label="Cost control and recovery actions">
            <h3 className="uh-section-heading">Controls &amp; Emergency Recovery</h3>
            <div className="uh-list">
              {report.fleet.hasFleet && (
                <div className="uh-row" data-testid="ledger-fleet-lever">
                  <div className="uh-row-main">
                    <div className="uh-row-meta">
                      Fleet Drydock · {report.fleet.mothballed ? 'Mothballed (−85% upkeep)' : 'Active duty'}
                    </div>
                    <div className="uh-row-title">
                      {report.fleet.mothballed ? 'Mobilize Capital Fleet' : 'Mothball Capital Fleet'}
                    </div>
                    <p className="uh-row-desc">
                      {report.fleet.mothballed
                        ? `Pay ${report.fleet.mobilizationCost.toLocaleString()} cr refit to restore 100% Combat Readiness and resume fleet patrols.`
                        : `Cut fleet upkeep by ${report.fleet.mothballSavings.toLocaleString()} cr/yr immediately. Pauses patrol income and naval sorties until mobilized.`}
                    </p>
                  </div>
                  <button
                    type="button"
                    className="uh-action-btn"
                    data-testid="ledger-toggle-mothball"
                    disabled={report.fleet.mothballed && !report.fleet.canMobilize}
                    onClick={handleMothball}
                  >
                    {report.fleet.mothballed ? 'Mobilize' : 'Mothball'}
                  </button>
                </div>
              )}

              <div className="uh-row" data-testid="ledger-warbond-lever">
                <div className="uh-row-main">
                  <div className="uh-row-meta">
                    Liquidity Reserve · {report.warBond.annualRatePct}% APR · Once per year
                  </div>
                  <div className="uh-row-title">Emergency Sector War Bond</div>
                  <p className="uh-row-desc">
                    {report.warBond.eligible
                      ? `Draw +${report.warBond.payout.toLocaleString()} cr from the treasury desk; incurs ${report.warBond.principalAdded.toLocaleString()} cr personal principal. The annual forecast is not a guarantee of avoiding overdraft penalties.`
                      : report.warBond.reason}
                  </p>
                </div>
                <button
                  type="button"
                  className="uh-action-btn"
                  data-testid="ledger-issue-warbond"
                  disabled={!report.warBond.eligible}
                  onClick={()=>{setBondFeedback('');setBondReview(report.warBond.quote);}}
                >
                  Review +{report.warBond.payout.toLocaleString()} cr
                </button>
              </div>

              {bondReview&&<section data-testid="ledger-warbond-review" className="uh-row" aria-label="Review emergency note"><div className="uh-row-main"><strong>Emergency note · {bondReview.annualRatePct}% APR</strong><p className="uh-row-desc">Receive {fmtCr(bondReview.payout)} · Add {fmtCr(bondReview.principal)} principal · 0 AP. Household cash {fmtCr(bondReview.openingCredits)} → {fmtCr(bondReview.closingCredits)} · Note principal {fmtCr(bondReview.openingPrincipal)} → {fmtCr(bondReview.closingPrincipal)}.</p>{staleBond&&<p role="status">Terms changed. Cancel and review the current quote.</p>}<div className="flex flex-wrap gap-2"><button type="button" className="uh-action-btn min-h-[44px]" data-testid="ledger-warbond-cancel" onClick={()=>setBondReview(null)}>Cancel</button><button type="button" className="uh-action-btn min-h-[44px]" data-testid="ledger-warbond-confirm" disabled={staleBond||!report.warBond.eligible} onClick={handleWarBond}>Confirm emergency borrowing</button></div></div></section>}
              {bondFeedback&&<p role="status" data-testid="ledger-warbond-feedback" className="uh-row-desc">{bondFeedback}</p>}

              {report.courtMartial.pending && (
                <div className="uh-row" data-testid="ledger-courtmartial-lever">
                  <div className="uh-row-main">
                    <div className="uh-row-meta uh-neg">
                      Tribunal Summons · Fine {report.courtMartial.pending.penaltyCredits.toLocaleString()} cr
                    </div>
                    <div className="uh-row-title">{report.courtMartial.pending.charge}</div>
                    <p className="uh-row-desc">
                      Proposed sentence: {report.courtMartial.pending.proposedDemotionTitle}. Appeal before the verdict executes. An unsuccessful appeal can still incur a tribunal fine.
                    </p>
                    <div className="uh-drawer-filters">
                      <button
                        type="button"
                        data-testid="ledger-appeal-personal"
                        onClick={() => handleAppeal('personal_defense')}
                      >
                        Personal Defense ({report.courtMartial.personalOddsPct}% odds · 0 AP · No fee)
                      </button>
                      <button
                        type="button"
                        data-testid="ledger-appeal-counsel"
                        disabled={state.credits < report.courtMartial.counselFee}
                        onClick={() => handleAppeal('legal_counsel')}
                      >
                        Retain Counsel ({report.courtMartial.counselOddsPct}% odds · {report.courtMartial.counselFee.toLocaleString()} cr)
                      </button>
                      <button
                        type="button"
                        data-testid="ledger-appeal-accept"
                        onClick={() => handleAppeal('accept_sentence')}
                      >
                        Accept Verdict
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {report.buybacks.map((lien) => {const q=assetBuybackQuote(state,lien.id);return (
                <div className="uh-row" key={lien.id} data-testid={`ledger-buyback-${lien.id}`}>
                  <div className="uh-row-main">
                    <div className="uh-row-meta uh-warn-text">
                      Impound Escrow · Due by {formatGalacticYear(lien.deadlineYear)}
                    </div>
                    <div className="uh-row-title">Redeem {lien.assetName}</div>
                    <p className="uh-row-desc">
                      {lien.lenderName} holds a foreclosure lien. Pay {q.cost.toLocaleString()} cr · 0 AP to recover title before permanent seizure.
                    </p>
                    {q.lock&&<p className="uh-row-desc uh-warn-text">{q.lock}</p>}
                  </div>
                  <button
                    type="button"
                    className="uh-action-btn"
                    disabled={!!q.lock}
                    onClick={() => handleRedeemBuyback(lien.id,q.signature)}
                  >
                    Pay {q.cost.toLocaleString()} cr
                  </button>
                </div>
              );})}
            </div>
          </section>
        </div>

        <footer className="uh-dialog-foot">
          <button type="button" className="uh-action-btn" onClick={onClose}>
            Return to year
          </button>
          {onAdvanceYear && (
            <button
              type="button"
              className="uh-action-btn uh-primary"
              data-testid="ledger-advance-year"
              onClick={() => {
                onClose();
                onAdvanceYear();
              }}
            >
              Advance one year
            </button>
          )}
        </footer>
      </div>
    </dialog>
  );

  return createPortal(content, document.body);
};
