import {useGameState} from '../../context/GameStateContext';
import {splinterInteractionQuote} from '../../engine/divergence/splinters';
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
  const {latestStateRef}=useGameState();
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
    action: DivergenceSplinterAction,signature:string
  ) => {
    const latest=latestStateRef.current;if(!latest||latest!==state){onFeedback('The movement changed. Review current terms.');return;}
    const res=interactWithDivergenceSplinter(latest,catalog,splinterId,action,signature);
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
    const latest=latestStateRef.current;if(!latest||latest!==state){onFeedback('The current flashpoint terms changed. Review again.');return;}
    const res = triggerCanonDivergence(latest,catalog,flashpointId);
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
        deltaText: ((ensureReactiveDivergenceState(res.state).threads.find(t=>t.id===threadId)?.progress??0)-(divState.threads.find(t=>t.id===threadId)?.progress??0)).toLocaleString(undefined,{signDisplay:'exceptZero'})+' pressure',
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
            No recorded splinter movements yet. Lawful local compacts or verified apex settlements may establish a recorded movement at an actual affected world.
          </div>
        ) : (
          <div
            className={compact ? 'space-y-2.5' : 'grid grid-cols-1 lg:grid-cols-2 gap-3'}
            data-testid="divergence-splinter-list"
          >
            {splinters.map((sp) => {
              const interactionQuotes=(['back','parley','contain'] as const).map(action=>({action,q:splinterInteractionQuote(state,catalog,sp.id,action)}));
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

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
                    {interactionQuotes.map(({action,q})=><div key={action} className="min-w-0 space-y-1">
                      <button type="button" data-testid={`splinter-${action}-${sp.linkedThreadId}`} disabled={!q.eligible} onClick={()=>handleSplinterAction(sp.id,sp.name,sp.linkedThreadId,action,q.signature)} className="min-h-[44px] w-full px-2 rounded border border-white/15 bg-[#122032] disabled:opacity-45 text-xs font-semibold text-[#E2EAF4] break-words">
                        {action==='back'?'Back':action==='contain'?'Contain':q.institutional?'Institutional parley':'Personal dialogue'} · {q.cost.toLocaleString()} cr · {q.ap} AP
                      </button>{!q.eligible&&<p className="text-[11px] text-[#F4D18C]">{q.reason}</p>}
                    </div>)}
                  </div>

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
                      Tier {Math.max(15,fp.def.minRankTier)}+ · {fp.def.costCredits.toLocaleString()} cr · {unlimitedAp?0:1} AP · No private dividend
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
                    Traces → {linkedThreadMeta.label}
                  </button>
                </div>

                <p className="text-xs text-[#CBD5E1] leading-relaxed">{fp.def.summary}</p>

                {fp.def.butterflyEffects.length > 0 && (
                  <div className="text-[11px] text-[#94A3B8]">
                    Thematic context: <span className="text-[#CBD5E1]">{fp.def.butterflyEffects[0]}</span> · Actual scoped settlement recorded only after a lawful action.
                  </div>
                )}

                {fp.enacted && fp.enactedRecord ? (
                  <div className="text-[11px] text-[#6EE7B7]">
                    Rewritten in {formatGalacticYear(fp.enactedRecord.enactedYear)} by{' '}
                    {fp.enactedRecord.enactedByName} · Historical record, not inherited authority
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
                    Enact scoped alternate flashpoint · {fp.def.costCredits.toLocaleString()} cr
                  </button>
                ) : (
                  <div className="flex items-start gap-1.5 text-[11px] text-[#8FA0B5]">
                    <Shield className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[#7B8BA0]" aria-hidden="true" />
                    <span>{fp.unmetReasons.join(' · ')}</span>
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
