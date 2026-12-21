import {
  ADULT_AGE,
  YOUTH_TRACKS,
  executeCreditSinkAction,
  getCreditSinkActionsForCharacter,
  selectYouthTrack,
} from '../../engine/engine';
import { CollapsibleSection } from '../CollapsibleSection';
import type { useLifePanel } from './useLifePanel';

type Props = Pick<ReturnType<typeof useLifePanel>,
  | 'state'
  | 'onCommitExpansionState'
  | 'activeTile'
  | 'runExpansion'
>;

export function ChildhoodView({ panel }: { panel: Props }) {
  const { state, onCommitExpansionState, activeTile, runExpansion } = panel;

  return (
    <>
      {activeTile === 'living' && state.age < ADULT_AGE && (
        <CollapsibleSection id="life-youth-study" title="Study focus & allowance" defaultOpen={false}>
          <div className="p-3 space-y-3">
              {/* Youth Study & Academy Focus (Ages 6-17) */}
              {state.age < 18 && (
                <div className="rounded-xl border border-[#243449] bg-[#0D131B] p-3.5 space-y-2.5">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="text-xs font-bold text-white">Youth & Academy Path (Ages 6–17)</span>
                    <span className="font-mono-tabular text-[11px] text-[#38BDF8]">
                      Active: {YOUTH_TRACKS.find((t) => t.id === state.youthTrackId)?.name ?? 'None Selected'}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {YOUTH_TRACKS.map((track) => {
                      const active = state.youthTrackId === track.id;
                      const locked = Boolean(track.requiresForceSensitive && !state.forceSensitive);
                      return (
                        <button
                          key={track.id}
                          type="button"
                          disabled={locked || active}
                          onClick={() => runExpansion(selectYouthTrack(state, track.id), 'promote')}
                          className={`min-h-[44px] rounded-lg border p-2.5 text-left transition-colors ${
                            active
                              ? 'border-[#38BDF8] bg-[#102436] text-white'
                              : 'border-[#253142] bg-[#111720] text-[#CBD5E1] hover:border-[#E0A43E] disabled:opacity-40'
                          }`}
                        >
                          <div className="text-xs font-semibold">{track.name}</div>
                          <div className="text-[11px] text-[#94A3B8]">{track.subtitle}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Youth Allowance & Pocket-Money Spending (Ages 5-17) */}
              {state.age >= 5 && state.age < ADULT_AGE && onCommitExpansionState && (
                <div
                  data-testid="youth-credit-sinks-panel"
                  className="rounded-xl border border-[#2A394D] bg-[#0D131B] p-3.5 space-y-2.5"
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="text-xs font-bold text-white">
                      Youth Allowance &amp; Pocket-Money Spending (Ages 5–17)
                    </span>
                    <span className="font-mono-tabular text-[11px] text-[#E0A43E]">
                      Cash: {state.credits.toLocaleString()} cr
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {getCreditSinkActionsForCharacter(state).map(
                      ({ action, eligible, reasons, usedThisYear }) => (
                        <button
                          key={action.id}
                          type="button"
                          data-testid={`credit-sink-btn-${action.id}`}
                          disabled={!eligible}
                          onClick={() =>
                            runExpansion(executeCreditSinkAction(state, action.id), 'credits')
                          }
                          className="min-h-[44px] rounded-lg border border-[#253142] bg-[#111720] p-2.5 text-left hover:border-[#E0A43E] disabled:opacity-40 transition-colors space-y-1"
                        >
                          <div className="flex items-baseline justify-between gap-1.5">
                            <span className="text-xs font-semibold text-white">{action.title}</span>
                            <span className="font-mono-tabular text-[11px] text-[#F07171] shrink-0">
                              -{action.cost} cr
                            </span>
                          </div>
                          <p className="text-[11px] text-[#94A3B8] leading-snug">{action.description}</p>
                          <div className="font-mono-tabular text-[10px] text-[#E0A43E]">
                            {usedThisYear
                              ? 'Done this year'
                              : eligible
                                ? `${action.riskChance}% risk of extra -${action.extraLossMin}–${action.extraLossMax} cr`
                                : reasons[0] ?? 'Unavailable'}
                          </div>
                        </button>
                      )
                    )}
                  </div>
                </div>
              )}

          </div>
        </CollapsibleSection>
      )}
    </>
  );
}
