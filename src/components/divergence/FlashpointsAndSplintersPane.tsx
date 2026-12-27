import React, { useMemo, useState } from 'react';
import { CheckCircle2, Globe2, Shield, Sparkles } from 'lucide-react';
import type {
  CharacterState,
  DivergenceSplinterAction,
  DivergenceThreadId,
  GameCatalog,
} from '../../engine/types';
import {
  formatGalacticYear,
  getCanonFlashpointsForCharacter,
  triggerCanonDivergence,
} from '../../engine/engine';
import { resolveFlashpointThreadId } from '../../engine/canonDivergence';
import {
  ensureReactiveDivergenceState,
  getThreadMeta,
  interactWithDivergenceSplinter,
} from '../../engine/divergenceEngine';
import type { LiveRipplePulse } from '../../engine/divergenceRippleTrace';
import { playDatapadTone } from '../../engine/sound';

interface FlashpointsAndSplintersPaneProps {
  state: CharacterState;
  catalog: GameCatalog;
  compact?: boolean;
  selectedThreadId?: DivergenceThreadId;
  highlightedFlashpointId?: string | null;
  onSelectThread?: (threadId: DivergenceThreadId) => void;
  onHoverFlashpoint?: (flashpointId: string | null) => void;
  onPulse?: (pulse: LiveRipplePulse) => void;
  onCommit: (nextState: CharacterState, message: string) => void;
  onFeedback: (message: string) => void;
}

export const FlashpointsAndSplintersPane: React.FC<FlashpointsAndSplintersPaneProps> = ({
  state,
  catalog,
  compact = false,
  selectedThreadId,
  highlightedFlashpointId,
  onSelectThread,
  onHoverFlashpoint,
  onPulse,
  onCommit,
  onFeedback,
}) => {
  const [flashpointScope, setFlashpointScope] = useState<'era' | 'all'>('era');

  const divState = useMemo(() => ensureReactiveDivergenceState(state), [state]);
  const splinters = useMemo(() => {
    const list = [...(divState.splinters ?? [])];
    if (!selectedThreadId) return list;
    return list.sort((a, b) => {
      const aMatch = a.linkedThreadId === selectedThreadId ? 1 : 0;
      const bMatch = b.linkedThreadId === selectedThreadId ? 1 : 0;
      return bMatch - aMatch || b.strength - a.strength;
    });
  }, [divState.splinters, selectedThreadId]);

  const flashpoints = useMemo(
    () => getCanonFlashpointsForCharacter(state, catalog),
    [state, catalog]
  );

  const eraFlashpoints = useMemo(
    () =>
      flashpoints.filter(
        (fp) =>
          fp.eraMatches ||
          fp.enacted ||
          (selectedThreadId != null && resolveFlashpointThreadId(fp.def) === selectedThreadId)
      ),
    [flashpoints, selectedThreadId]
  );

  const visibleFlashpoints = useMemo(() => {
    const base =
      flashpointScope === 'all' || eraFlashpoints.length === 0 ? flashpoints : eraFlashpoints;
    if (!selectedThreadId) return base;
    return [...base].sort((a, b) => {
      const aLinked = resolveFlashpointThreadId(a.def) === selectedThreadId ? 1 : 0;
      const bLinked = resolveFlashpointThreadId(b.def) === selectedThreadId ? 1 : 0;
      if (aLinked !== bLinked) return bLinked - aLinked;
      if (a.eligible !== b.eligible) return a.eligible ? -1 : 1;
      if (a.enacted !== b.enacted) return a.enacted ? -1 : 1;
      return a.def.minRankTier - b.def.minRankTier;
    });
  }, [flashpointScope, eraFlashpoints, flashpoints, selectedThreadId]);

  const displayedFlashpoints = compact ? visibleFlashpoints.slice(0, 6) : visibleFlashpoints;

  const handleSplinterAction = (
    splinterId: string,
    splinterName: string,
    linkedThreadId: DivergenceThreadId,
    action: DivergenceSplinterAction
  ) => {
    const res = interactWithDivergenceSplinter(state, catalog, splinterId, action);
    if (res.success) {
      playDatapadTone('confirm');
      onSelectThread?.(linkedThreadId);
      onPulse?.({
        id: `pulse_sp_${splinterId}_${Date.now()}`,
        kind: 'splinter',
        label: `Splinter ${action.charAt(0).toUpperCase() + action.slice(1)} · ${splinterName}`,
        summary: res.message,
        threadId: linkedThreadId,
      });
      onCommit(res.state, res.message);
    } else {
      playDatapadTone('alert');
      onFeedback(res.message);
    }
  };

  const handleEnactFlashpoint = (flashpointId: string, shortLabel: string, threadId: DivergenceThreadId) => {
    const res = triggerCanonDivergence(state, catalog, flashpointId);
    if (res.success) {
      playDatapadTone('holonet');
      onSelectThread?.(threadId);
      onHoverFlashpoint?.(null);
      onPulse?.({
        id: `pulse_fp_${flashpointId}_${Date.now()}`,
        kind: 'flashpoint',
        label: `Canon Flashpoint · ${shortLabel}`,
        summary: res.message,
        threadId,
        deltaText: '+28%',
      });
      onCommit(res.state, res.message);
    } else {
      playDatapadTone('alert');
      onFeedback(res.message);
    }
  };

  const unlimitedAp = Boolean(state.sandboxRules?.unlimitedActions);

  return (
    <div className={compact ? 'space-y-4' : 'space-y-5'} data-testid="divergence-flashpoints-pane">
      {/* Section 1: Emergent Splinter Movements */}
      <section className="space-y-2.5" aria-label="Divergent Splinter Movements">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="text-sm font-semibold text-[#F8FAFC] flex items-center gap-1.5">
            <Globe2 className="w-4 h-4 text-[#38BDF8]" aria-hidden="true" />
            <span>Splinter Movements</span>
          </h3>
          <span className="font-mono tabular-nums text-xs text-[#8FA0B5]">
            {splinters.length} active · {unlimitedAp ? 'Unlimited AP' : `${state.actionsRemaining} AP left`}
          </span>
        </div>

        {splinters.length === 0 ? (
          <div className="rounded-xl border border-white/10 bg-[#0D1420] p-3 text-xs text-[#94A3B8] leading-relaxed">
            No splinter movements yet. Sign a Regional Compact (Tier 6+), fracture a Critical thread (Tier 15+), or enact an Era Flashpoint to spawn persistent factions anchored to real worlds.
          </div>
        ) : (
          <div
            className={compact ? 'space-y-2.5' : 'grid grid-cols-1 lg:grid-cols-2 gap-3'}
            data-testid="divergence-splinter-list"
          >
            {splinters.map((sp) => {
              const interactedThisYear = sp.lastInteractedYear === state.currentYear;
              const isLinked = selectedThreadId === sp.linkedThreadId;
              const threadLabel = getThreadMeta(sp.linkedThreadId).label;
              const postureText =
                sp.posture === 'allied'
                  ? 'Allied'
                  : sp.posture === 'hostile'
                    ? 'Hostile'
                    : 'Contested';
              const postureClass =
                sp.posture === 'allied'
                  ? 'text-[#4EBA87]'
                  : sp.posture === 'hostile'
                    ? 'text-[#FDA4AF]'
                    : 'text-[#FCD34D]';

              return (
                <div
                  key={sp.id}
                  data-testid={`splinter-card-${sp.linkedThreadId}`}
                  onMouseEnter={() => onSelectThread?.(sp.linkedThreadId)}
                  className={`rounded-xl border p-3.5 space-y-2 transition-colors ${
                    isLinked
                      ? 'border-[#38BDF8]/55 bg-[#102033]'
                      : 'border-white/10 bg-[#0D1420]'
                  }`}
                >
                  <div className="space-y-0.5">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-sm font-semibold text-[#F8FAFC]">{sp.name}</span>
                      <span className={`font-mono tabular-nums text-xs font-semibold ${postureClass}`}>
                        {postureText} · {sp.strength}/100
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-[#8FA0B5]">
                      <span>
                        Homeworld: <strong className="text-[#CBD5E1]">{sp.homeworldName}</strong>
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>Founded {formatGalacticYear(sp.foundedYear)}</span>
                      <span aria-hidden="true">·</span>
                      <button
                        type="button"
                        onClick={() => onSelectThread?.(sp.linkedThreadId)}
                        className="text-[#7DD3FC] hover:underline font-medium"
                      >
                        Trace: {threadLabel}
                      </button>
                    </div>
                  </div>

                  <p className="text-xs text-[#CBD5E1] leading-relaxed">{sp.foundingCause}</p>
                  {sp.eraNotes && <p className="text-[11px] text-[#7DD3FC]">{sp.eraNotes}</p>}

                  <div className="h-1.5 w-full rounded-full bg-white/[0.08] overflow-hidden">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${sp.strength}%`,
                        backgroundColor:
                          sp.posture === 'allied'
                            ? '#4EBA87'
                            : sp.posture === 'hostile'
                              ? '#F43F5E'
                              : '#E0A43E',
                      }}
                    />
                  </div>

                  <div className="grid grid-cols-3 gap-2 pt-1">
                    <button
                      type="button"
                      data-testid={`splinter-back-${sp.linkedThreadId}`}
                      disabled={interactedThisYear || (!unlimitedAp && state.actionsRemaining < 1)}
                      onClick={() => handleSplinterAction(sp.id, sp.name, sp.linkedThreadId, 'back')}
                      className="min-h-[44px] px-2 rounded-lg border border-white/15 bg-[#122032] hover:border-[#4EBA87]/70 disabled:opacity-45 text-xs font-semibold text-[#E2EAF4] whitespace-nowrap"
                    >
                      Back (-800 cr)
                    </button>
                    <button
                      type="button"
                      data-testid={`splinter-parley-${sp.linkedThreadId}`}
                      disabled={interactedThisYear || (!unlimitedAp && state.actionsRemaining < 1)}
                      onClick={() => handleSplinterAction(sp.id, sp.name, sp.linkedThreadId, 'parley')}
                      className="min-h-[44px] px-2 rounded-lg border border-white/15 bg-[#122032] hover:border-[#38BDF8]/70 disabled:opacity-45 text-xs font-semibold text-[#E2EAF4] whitespace-nowrap"
                    >
                      Parley
                    </button>
                    <button
                      type="button"
                      data-testid={`splinter-contain-${sp.linkedThreadId}`}
                      disabled={interactedThisYear || (!unlimitedAp && state.actionsRemaining < 1)}
                      onClick={() => handleSplinterAction(sp.id, sp.name, sp.linkedThreadId, 'contain')}
                      className="min-h-[44px] px-2 rounded-lg border border-white/15 bg-[#191420] hover:border-[#F43F5E]/70 disabled:opacity-45 text-xs font-semibold text-[#E2EAF4] whitespace-nowrap"
                    >
                      Contain
                    </button>
                  </div>
                  {interactedThisYear && (
                    <div className="text-[11px] text-[#8FA0B5]">
                      Engaged this year · Next diplomatic window opens next year.
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Section 2: Era Canon Flashpoints */}
      <section className="space-y-2.5 pt-3 border-t border-white/[0.08]" aria-label="Canon Flashpoints">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-[#F8FAFC] flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-[#E0A43E]" aria-hidden="true" />
              <span>Canon Flashpoints</span>
            </h3>
            <p className="text-xs text-[#8FA0B5]">
              Hover or tap to trace ripple impact; enact directly or through Turning-Point events.
            </p>
          </div>
          <div className="flex items-center gap-1 p-1 rounded-lg bg-[#0D1420] border border-white/10">
            <button
              type="button"
              onClick={() => setFlashpointScope('era')}
              className={`min-h-[36px] px-2.5 rounded-md text-xs font-semibold whitespace-nowrap transition-colors ${
                flashpointScope === 'era'
                  ? 'bg-[#1A2940] text-[#F8FAFC]'
                  : 'text-[#8FA0B5] hover:text-[#E2EAF4]'
              }`}
            >
              Linked &amp; Era ({eraFlashpoints.length})
            </button>
            <button
              type="button"
              onClick={() => setFlashpointScope('all')}
              className={`min-h-[36px] px-2.5 rounded-md text-xs font-semibold whitespace-nowrap transition-colors ${
                flashpointScope === 'all'
                  ? 'bg-[#1A2940] text-[#F8FAFC]'
                  : 'text-[#8FA0B5] hover:text-[#E2EAF4]'
              }`}
            >
              All ({flashpoints.length})
            </button>
          </div>
        </div>

        <div
          className={compact ? 'space-y-2.5' : 'grid grid-cols-1 lg:grid-cols-2 gap-3'}
          data-testid="divergence-flashpoint-list"
        >
          {displayedFlashpoints.map((fp) => {
            const linkedThreadId = resolveFlashpointThreadId(fp.def);
            const linkedThreadMeta = getThreadMeta(linkedThreadId);
            const isHighlighted =
              highlightedFlashpointId === fp.def.id || selectedThreadId === linkedThreadId;

            return (
              <div
                key={fp.def.id}
                data-testid={`flashpoint-card-${fp.def.id}`}
                onMouseEnter={() => onHoverFlashpoint?.(fp.def.id)}
                onMouseLeave={() => onHoverFlashpoint?.(null)}
                className={`rounded-xl border p-3.5 space-y-2 transition-colors ${
                  fp.enacted
                    ? 'border-[#4EBA87]/45 bg-[#0C1814]'
                    : fp.eligible
                      ? 'border-[#E0A43E]/55 bg-[#15120B]'
                      : isHighlighted
                        ? 'border-[#38BDF8]/45 bg-[#0F1B2B]'
                        : 'border-white/10 bg-[#0D1420]'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-[#F8FAFC]">{fp.def.title}</div>
                    <div className="font-mono tabular-nums text-[11px] text-[#8FA0B5]">
                      Tier {fp.def.minRankTier}+ · {fp.def.costCredits.toLocaleString()} cr · +
                      {fp.def.annualCreditDividend.toLocaleString()} cr/yr
                    </div>
                  </div>
                  {fp.enacted && (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#4EBA87] shrink-0">
                      <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Enacted</span>
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px]">
                  <button
                    type="button"
                    data-testid={`trace-flashpoint-${fp.def.id}`}
                    onClick={() => {
                      onSelectThread?.(linkedThreadId);
                      onHoverFlashpoint?.(fp.def.id);
                    }}
                    className="font-semibold text-[#7DD3FC] hover:underline text-left"
                  >
                    Traces → {linkedThreadMeta.label} (+28%)
                  </button>
                </div>

                <p className="text-xs text-[#CBD5E1] leading-relaxed">{fp.def.summary}</p>

                {fp.def.butterflyEffects.length > 0 && (
                  <div className="text-[11px] text-[#94A3B8]">
                    Ripple: <span className="text-[#CBD5E1]">{fp.def.butterflyEffects[0]}</span>
                  </div>
                )}

                {fp.enacted && fp.enactedRecord ? (
                  <div className="text-[11px] text-[#6EE7B7]">
                    Rewritten in {formatGalacticYear(fp.enactedRecord.enactedYear)} by{' '}
                    {fp.enactedRecord.enactedByName} · Permanent across heirs &amp; eras
                  </div>
                ) : fp.eligible ? (
                  <button
                    type="button"
                    data-testid={`enact-flashpoint-${fp.def.id}`}
                    onClick={() =>
                      handleEnactFlashpoint(fp.def.id, fp.def.shortLabel, linkedThreadId)
                    }
                    className="w-full min-h-[44px] px-3.5 rounded-lg border border-[#E0A43E]/70 bg-[#241B0B] hover:border-[#FCD34D] text-xs font-bold text-[#FDE68A] transition-colors"
                  >
                    Enact Canon Flashpoint (-{fp.def.costCredits.toLocaleString()} cr)
                  </button>
                ) : (
                  <div className="flex items-start gap-1.5 text-[11px] text-[#8FA0B5]">
                    <Shield className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[#7B8BA0]" aria-hidden="true" />
                    <span>{fp.unmetReasons.slice(0, 2).join(' · ')}</span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
