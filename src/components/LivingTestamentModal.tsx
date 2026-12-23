import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { readSovereignHorizon, updateLivingTestament } from '../engine/livingDrama';
import type { CharacterState } from '../engine/types';
import type { ExpansionCommitFn } from './ExpansionPanels';
import { SheetGrabHandle, useSheetSwipeDismiss } from './UnifiedSheetModal';
import './unifiedHorizon.css';

interface Props {
  state: CharacterState;
  commit: ExpansionCommitFn;
  onClose: () => void;
}

export const LivingTestamentModal: React.FC<Props> = ({ state, commit, onClose }) => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const shellRef = useRef<HTMLFormElement>(null);
  const sh = readSovereignHorizon(state.sovereignHorizon);
  const livingHeirs = state.relationships.filter((r) => r.alive && r.role === 'Child');
  const [heirId, setHeirId] = useState<string>(
    sh.testament?.designatedHeirId ?? livingHeirs[0]?.id ?? '',
  );
  const [motto, setMotto] = useState<string>(
    sh.testament?.motto ?? 'Stand steady across every hyperlane.',
  );
  const [addReserve, setAddReserve] = useState<number>(0);

  useSheetSwipeDismiss({
    cardRef: shellRef,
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

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const res = updateLivingTestament(state, {
      designatedHeirId: heirId || null,
      motto,
      addReserveCredits: addReserve,
    });
    commit(res.state, res.message, res.success ? 'confirm' : 'alert');
    if (res.success) onClose();
  };

  const dynasty = state.dynastyName || state.name.split(' ').at(-1) || 'House';

  const content = (
    <dialog
      ref={dialogRef}
      className="uh-dialog"
      data-testid="living-testament-modal"
      aria-label="Living Testament and Succession"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === dialogRef.current) onClose();
      }}
    >
      <form ref={shellRef} className="uh-dialog-shell datapad-sheet-card" onSubmit={handleSave}>
        <SheetGrabHandle className="bg-[#0B0F16]" onDismiss={onClose} />
        <header className="uh-dialog-head">
          <div>
            <div className="uh-kicker">
              <span>House {dynasty}</span>
              <span aria-hidden="true">·</span>
              <span>Generation {state.generation ?? 1}</span>
              <span aria-hidden="true">·</span>
              <span>Age {state.age}</span>
            </div>
            <h2 className="uh-brief-title">Living Testament &amp; Heir Reserve</h2>
          </div>
          <button
            type="button"
            className="uh-action-btn"
            aria-label="Close Living Testament"
            data-testid="close-living-testament"
            onClick={onClose}
          >
            <X size={16} aria-hidden="true" />
          </button>
        </header>

        <div className="uh-dialog-body">
          <div className="uh-kpi-strip">
            <div>
              <small>Liquid credits</small>
              <strong className="uh-num">{state.credits.toLocaleString()} cr</strong>
            </div>
            <div>
              <small>Trust reserve</small>
              <strong className="uh-num uh-pos">
                {(sh.testament?.trustReserveCredits ?? 0).toLocaleString()} cr
              </strong>
            </div>
            <div>
              <small>Living heirs</small>
              <strong className="uh-num">{livingHeirs.length}</strong>
            </div>
          </div>

          {(sh.inheritedMotto || (sh.inheritedTrustCredits ?? 0) > 0) && (
            <div className="uh-row" data-testid="living-testament-inherited-charter">
              <div className="uh-row-main">
                <div className="uh-row-meta">
                  Inherited Dynasty Charter · Gen {state.generation ?? 1}
                </div>
                <h3 className="uh-row-title">
                  {sh.inheritedMotto ? `“${sh.inheritedMotto}”` : 'Ancestral Lineage Active'}
                </h3>
                <p className="uh-row-desc">
                  {(sh.inheritedTrustCredits ?? 0) > 0
                    ? `${sh.inheritedTrustCredits!.toLocaleString()} cr received from your predecessor’s escrowed trust.`
                    : 'Your predecessor’s Living Testament motto anchors your dynasty dispatch.'}
                </p>
              </div>
            </div>
          )}

          <div className="uh-field">
            <label htmlFor="uh-testament-heir">Designated Successor</label>
            {livingHeirs.length > 0 ? (
              <select
                id="uh-testament-heir"
                data-testid="testament-heir-select"
                value={heirId}
                onChange={(e) => setHeirId(e.target.value)}
              >
                <option value="">Equal estate division</option>
                {livingHeirs.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} · Age {c.age ?? 0} · {c.affinity} bond
                  </option>
                ))}
              </select>
            ) : (
              <p className="uh-row-desc">
                No living children yet. Your motto and trust reserve will still anchor your epitaph
                and future dynasty records.
              </p>
            )}
          </div>

          <div className="uh-field">
            <label htmlFor="uh-testament-motto">Dynasty Motto / Epitaph Line</label>
            <input
              id="uh-testament-motto"
              data-testid="testament-motto-input"
              type="text"
              maxLength={96}
              value={motto}
              onChange={(e) => setMotto(e.target.value)}
              placeholder="Write the words your house will remember..."
            />
          </div>

          <div className="uh-field">
            <label>Endow Estate Trust (optional)</label>
            <div className="uh-drawer-filters" style={{ paddingTop: 0 }}>
              {[0, 250, 500, 1000].map((amt) => (
                <button
                  key={amt}
                  type="button"
                  data-testid={`testament-reserve-${amt}`}
                  aria-pressed={addReserve === amt}
                  disabled={amt > state.credits}
                  onClick={() => setAddReserve(amt)}
                >
                  {amt === 0 ? 'No deposit' : `+${amt.toLocaleString()} cr`}
                </button>
              ))}
            </div>
          </div>
        </div>

        <footer className="uh-dialog-foot">
          <button type="button" className="uh-action-btn" onClick={onClose}>
            Cancel
          </button>
          <button
            type="submit"
            className="uh-action-btn uh-primary"
            data-testid="save-living-testament"
          >
            Seal Living Testament
          </button>
        </footer>
      </form>
    </dialog>
  );

  return createPortal(content, document.body);
};
