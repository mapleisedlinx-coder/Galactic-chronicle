import React, { useMemo, useState } from 'react';
import { CheckCircle2, GitBranch, Lock, Radio, Sparkles, X } from 'lucide-react';
import type { CharacterState, GameCatalog } from '../engine/types';
import {
  formatGalacticYear,
  getCanonDivergenceBonusSummary,
  getCanonFlashpointsForCharacter,
  triggerCanonDivergence,
} from '../engine/engine';
import { playDatapadTone } from '../engine/sound';

interface CanonDivergenceViewProps {
  state: CharacterState;
  catalog: GameCatalog;
  inline?: boolean;
  onCommitState: (nextState: CharacterState, toastMsg?: string) => void;
  onClose?: () => void;
  breadcrumbBar?: React.ReactNode;
}

export const CanonDivergenceView: React.FC<CanonDivergenceViewProps> = ({
  state,
  catalog,
  inline = false,
  onCommitState,
  onClose,
  breadcrumbBar,
}) => {
  const [notice, setNotice] = useState<string | null>(null);

  const flashpoints = useMemo(
    () => getCanonFlashpointsForCharacter(state, catalog),
    [state, catalog]
  );
  const bonusSummary = useMemo(() => getCanonDivergenceBonusSummary(state), [state]);

  const handleEnact = (flashpointId: string) => {
    const res = triggerCanonDivergence(state, catalog, flashpointId);
    setNotice(res.message);
    if (res.success) {
      playDatapadTone('holonet');
      onCommitState(res.state, res.message);
    } else {
      playDatapadTone('alert');
    }
  };

  return (
    <div
      data-testid={inline ? 'canon-divergence-inline' : undefined}
      className={
        inline
          ? 'w-full flex flex-col rounded-2xl border border-[#2A3B52] bg-[#0B111A] text-white overflow-hidden'
          : 'w-full max-w-2xl max-h-[92dvh] flex flex-col rounded-t-3xl sm:rounded-2xl border border-[#2A3B52] bg-[#0B111A] text-white overflow-hidden'
      }
    >
      {breadcrumbBar}
      <header className="shrink-0 border-b border-[#1C2736] bg-[#0F1622] px-4 py-3.5 sm:px-5 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="font-mono-tabular text-[11px] text-[#7DD3FC]">
            Butterfly-Effect Timeline Nexus · {bonusSummary.count} Active Divergences · +
            {bonusSummary.annualDividend.toLocaleString()} cr/yr
          </div>
          <h2 className="font-display text-lg font-bold tracking-wide text-white truncate">
            Canon Divergence Flashpoints
          </h2>
        </div>
        {!inline && onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Canon Divergence Nexus"
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg border border-[#243449] bg-[#101824] text-[#94A3B8] hover:text-white"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        )}
      </header>

      <div className={inline ? 'p-4 sm:p-5 space-y-4' : 'flex-1 min-h-0 overflow-y-auto overscroll-y-contain touch-pan-y p-4 sm:p-5 space-y-4'}>
          <div className="rounded-xl border border-[#23354C] bg-gradient-to-br from-[#101A2B] to-[#0B1018] p-3.5 text-xs text-[#CBD5E1] leading-relaxed">
            Shatter canon Star Wars history during pivotal eras. Enacted flashpoints permanently alter HoloNet dispatches, faction authority, smuggling dividends, and tactical showdown clout across every future generation of your bloodline.
          </div>

          {notice && (
            <div
              data-testid="canon-divergence-notice"
              className="rounded-xl border border-[#38BDF8]/45 bg-[#0C1D2E] px-3.5 py-2.5 text-xs text-[#BAE6FD]"
            >
              {notice}
            </div>
          )}

          <div className="space-y-3">
            {flashpoints.map((fp) => {
              const { def, enacted, enactedRecord, eligible, unmetReasons, eraMatches } = fp;
              return (
                <div
                  key={def.id}
                  data-testid={`canon-flashpoint-${def.id}`}
                  className={`rounded-xl border p-4 space-y-2.5 ${
                    enacted
                      ? 'border-[#4EBA87]/60 bg-[#0D1E19]'
                      : eligible
                        ? 'border-[#E0A43E]/60 bg-[#151822]'
                        : 'border-[#1E2B3B] bg-[#0D131D]'
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-x-2 font-mono-tabular text-[10px] uppercase">
                        <span
                          className={
                            enacted
                              ? 'text-[#6EE7B7] font-bold'
                              : eligible
                                ? 'text-[#E0A43E] font-bold'
                                : 'text-[#8C9BAE]'
                          }
                        >
                          {enacted
                            ? `Enacted ${formatGalacticYear(enactedRecord!.enactedYear)} · Gen ${enactedRecord!.enactedByGeneration}`
                            : eraMatches
                              ? 'Era Flashpoint Open'
                              : 'Different Era Window'}
                        </span>
                        <span className="text-[#475569]">·</span>
                        <span className="text-[#94A3B8]">Tier {def.minRankTier}+</span>
                      </div>
                      <h3 className="font-display text-base font-bold text-white">{def.title}</h3>
                    </div>

                    <div className="text-right font-mono-tabular shrink-0">
                      <div className="text-xs font-bold text-[#6EE7B7]">
                        +{def.annualCreditDividend.toLocaleString()} cr/yr
                      </div>
                      <div className="text-[10px] text-[#E0A43E]">
                        Cost: {def.costCredits.toLocaleString()} cr
                      </div>
                    </div>
                  </div>

                  <p className="text-xs text-[#CBD5E1] leading-relaxed">{def.summary}</p>

                  <ul className="space-y-1 text-[11px] text-[#94A3B8]">
                    {def.butterflyEffects.map((eff, i) => (
                      <li key={i} className="flex items-start gap-1.5">
                        <Sparkles className="w-3 h-3 text-[#7DD3FC] shrink-0 mt-0.5" aria-hidden="true" />
                        <span>{eff}</span>
                      </li>
                    ))}
                  </ul>

                  {enacted && enactedRecord ? (
                    <div className="rounded-lg border border-[#4EBA87]/35 bg-[#081411] p-2.5 text-[11px] text-[#A7F3D0] flex items-start gap-2">
                      <Radio className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[#6EE7B7]" aria-hidden="true" />
                      <div>
                        <div className="font-bold">{enactedRecord.holoNetHeadline}</div>
                        <div className="text-[#94A3B8] mt-0.5">{enactedRecord.holoNetBureau}</div>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-white/[0.06]">
                      <div className="text-[11px] font-mono-tabular text-[#9FB0C3]">
                        {unmetReasons.length > 0 ? (
                          <span className="inline-flex items-center gap-1 text-[#FCA5A5]">
                            <Lock className="w-3 h-3 shrink-0" aria-hidden="true" />
                            <span>{unmetReasons[0]}</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[#6EE7B7]">
                            <CheckCircle2 className="w-3 h-3 shrink-0" aria-hidden="true" />
                            <span>All timeline triggers satisfied</span>
                          </span>
                        )}
                      </div>

                      <button
                        type="button"
                        disabled={!eligible}
                        data-testid={`trigger-canon-${def.id}`}
                        onClick={() => handleEnact(def.id)}
                        className="min-h-[44px] inline-flex items-center gap-1.5 rounded-lg bg-[#E0A43E] px-4 text-xs font-bold text-[#090D12] hover:bg-[#EEB854] disabled:opacity-40 disabled:cursor-not-allowed"
                      >
                        <GitBranch className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Rewrite History</span>
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
  );
};

interface CanonDivergenceModalProps {
  open: boolean;
  state: CharacterState;
  catalog: GameCatalog;
  onCommitState: (nextState: CharacterState, toastMsg?: string) => void;
  onClose: () => void;
  breadcrumbBar?: React.ReactNode;
}

export const CanonDivergenceModal: React.FC<CanonDivergenceModalProps> = ({
  open,
  state,
  catalog,
  onCommitState,
  onClose,
  breadcrumbBar,
}) => {
  if (!open) return null;
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Butterfly-Effect Canon Divergence War Table"
      data-testid="canon-divergence-modal"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#04070C]/90 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <CanonDivergenceView
        state={state}
        catalog={catalog}
        onCommitState={onCommitState}
        onClose={onClose}
        breadcrumbBar={breadcrumbBar}
      />
    </div>
  );
};
