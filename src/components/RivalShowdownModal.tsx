import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import {
  STANCE_META,
  createRivalShowdownSession,
  offerRivalTruce,
  resolveRivalShowdownRound,
  unleashRivalOverdrive,
  type RivalShowdownSession,
  type TacticalStance,
} from '../engine/tacticalStance';
import { commitRivalShowdownResult, type YearlyDispatch } from '../engine/livingDrama';
import type { CharacterState } from '../engine/types';
import type { ExpansionCommitFn } from './ExpansionPanels';
import { TacticalStanceHud } from './TacticalStanceHud';
import { SheetGrabHandle, useSheetSwipeDismiss } from './UnifiedSheetModal';
import './unifiedHorizon.css';

interface Props {
  state: CharacterState;
  dispatch: YearlyDispatch;
  commit: ExpansionCommitFn;
  onClose: () => void;
}

const STANCES: TacticalStance[] = ['press', 'guard', 'counter'];

export const RivalShowdownModal: React.FC<Props> = ({ state, dispatch, commit, onClose }) => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const shellRef = useRef<HTMLDivElement>(null);
  const committedRef = useRef(false);
  const [resultMessage, setResultMessage] = useState<string | null>(null);
  const [session, setSession] = useState<RivalShowdownSession>(() =>
    createRivalShowdownSession({
      dispatchId: dispatch.id,
      rivalId: dispatch.rivalId ?? dispatch.id,
      rivalName: dispatch.senderName,
      rivalTitle: dispatch.senderRole,
      location: state.homeworld,
      playerCombat: state.stats.combat,
      playerHealth: state.stats.health,
      rivalThreat: dispatch.rivalThreat ?? 48,
      seed: Math.abs(state.currentYear * 11 + state.age * 7 + dispatch.senderName.length * 13),
    }),
  );

  const canSwipeDismiss = session.outcome !== 'ongoing';
  useSheetSwipeDismiss({
    cardRef: shellRef,
    enabled: canSwipeDismiss,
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

  const finalizeIfComplete = (next: RivalShowdownSession) => {
    if (next.outcome === 'ongoing' || committedRef.current) return;
    committedRef.current = true;
    const res = commitRivalShowdownResult(state, {
      dispatchId: next.dispatchId,
      rivalId: next.rivalId,
      rivalName: next.rivalName,
      outcome: next.outcome,
      countersLanded: next.countersLanded,
      overdriveUsed: next.overdriveUsed,
    });
    setResultMessage(res.message);
    commit(res.state, res.message, next.outcome === 'defeat' ? 'alert' : 'confirm');
  };

  const handlePickStance = (stance: TacticalStance) => {
    const next = resolveRivalShowdownRound(session, stance);
    setSession(next);
    finalizeIfComplete(next);
  };

  const handleOverdrive = () => {
    const next = unleashRivalOverdrive(session);
    setSession(next);
    finalizeIfComplete(next);
  };

  const handleTruce = () => {
    const next = offerRivalTruce(session);
    setSession(next);
    finalizeIfComplete(next);
  };

  const playerPct = Math.round((session.playerHp / Math.max(1, session.playerMaxHp)) * 100);
  const enemyPct = Math.round((session.enemyHp / Math.max(1, session.enemyMaxHp)) * 100);

  const content = (
    <dialog
      ref={dialogRef}
      className="uh-dialog"
      data-testid="rival-showdown-modal"
      aria-label={`Rival Showdown with ${session.rivalName}`}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === dialogRef.current) onClose();
      }}
    >
      <div ref={shellRef} className="uh-dialog-shell datapad-sheet-card">
        <SheetGrabHandle
          className="bg-[#0B0F16]"
          onDismiss={canSwipeDismiss ? onClose : undefined}
        />
        <header className="uh-dialog-head">
          <div>
            <div className="uh-kicker">
              <span>Rival Showdown</span>
              <span aria-hidden="true">·</span>
              <span>{session.location}</span>
              <span aria-hidden="true">·</span>
              <span className="uh-num">
                Round {session.round}/{session.maxRounds}
              </span>
            </div>
            <h2 className="uh-brief-title">
              {state.name} vs {session.rivalName}
            </h2>
          </div>
          <button
            type="button"
            className="uh-action-btn"
            aria-label="Close Rival Showdown"
            data-testid="close-rival-showdown"
            onClick={onClose}
          >
            <X size={16} aria-hidden="true" />
          </button>
        </header>

        <div className="uh-dialog-body">
          {/* Dual Combatant Telemetry */}
          <div className="uh-ledger-cols">
            <div className="uh-combat-card">
              <div className="uh-combat-head">
                <strong>{state.name}</strong>
                <span className="uh-num" data-testid="showdown-player-hp">
                  {session.playerHp}/{session.playerMaxHp} HP
                </span>
              </div>
              <div className="uh-bar-track">
                <div className="uh-bar-fill uh-bar-player" style={{ width: `${playerPct}%` }} />
              </div>
              <div className="uh-combat-sub uh-num">
                Momentum {session.momentum}/100 · Counters {session.countersLanded}
              </div>
            </div>

            <div className="uh-combat-card">
              <div className="uh-combat-head">
                <strong>{session.rivalName}</strong>
                <span className="uh-num uh-neg" data-testid="showdown-enemy-hp">
                  {session.enemyHp}/{session.enemyMaxHp} HP
                </span>
              </div>
              <div className="uh-bar-track">
                <div className="uh-bar-fill uh-bar-enemy" style={{ width: `${enemyPct}%` }} />
              </div>
              <div className="uh-combat-sub">{session.rivalTitle}</div>
            </div>
          </div>

          {session.outcome === 'ongoing' ? (
            <>
              <TacticalStanceHud tell={session.enemyTell} momentum={session.momentum} />

              <div className="uh-stance-grid" role="group" aria-label="Choose tactical stance">
                {STANCES.map((id) => {
                  const meta = STANCE_META[id];
                  const isCounter = session.enemyTell.counterStance === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      className={`uh-stance-btn ${isCounter ? 'uh-stance-btn-rec' : ''}`}
                      data-testid={`showdown-stance-${id}`}
                      onClick={() => handlePickStance(id)}
                    >
                      <div className="uh-stance-btn-top">
                        <strong>
                          {meta.symbol} {meta.label}
                        </strong>
                        {isCounter && <span className="uh-stance-cue">Counters Tell</span>}
                      </div>
                      <small>{meta.summary}</small>
                    </button>
                  );
                })}
              </div>

              <div className="uh-showdown-extras">
                <button
                  type="button"
                  className={`uh-action-btn ${session.momentum >= 100 ? 'uh-primary' : ''}`}
                  data-testid="showdown-overdrive-btn"
                  disabled={session.momentum < 100}
                  onClick={handleOverdrive}
                >
                  {session.momentum >= 100
                    ? '★ Unleash Overdrive Finisher'
                    : `Overdrive (${session.momentum}/100 Momentum)`}
                </button>
                <button
                  type="button"
                  className="uh-action-btn"
                  data-testid="showdown-truce-btn"
                  onClick={handleTruce}
                >
                  Offer Stand-Down Truce
                </button>
              </div>
            </>
          ) : (
            <section className="uh-showdown-result" data-testid="showdown-outcome-banner">
              <div className="uh-kicker">
                {session.outcome === 'victory'
                  ? 'Showdown Won'
                  : session.outcome === 'truce'
                    ? 'Truce Brokered'
                    : 'Forced Back'}
              </div>
              <p className="uh-row-desc">{resultMessage}</p>
            </section>
          )}

          {session.log.length > 0 && (
            <section aria-label="Showdown exchange log">
              <h3 className="uh-section-heading">Exchange Log</h3>
              <div className="uh-list">
                {session.log.slice(0, 5).map((entry) => (
                  <div className="uh-row" key={`${entry.round}-${entry.playerStance}`}>
                    <div className="uh-row-main">
                      <span className="uh-row-meta uh-num">Round {entry.round}</span>
                      <p className="uh-row-desc">{entry.summary}</p>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>

        <footer className="uh-dialog-foot">
          <button
            type="button"
            className={`uh-action-btn ${session.outcome !== 'ongoing' ? 'uh-primary' : ''}`}
            data-testid="showdown-done-btn"
            onClick={onClose}
          >
            {session.outcome === 'ongoing' ? 'Disengage' : 'Return to Year Brief'}
          </button>
        </footer>
      </div>
    </dialog>
  );

  return createPortal(content, document.body);
};
