import { Coins, Dumbbell, Scale, ShieldAlert, Skull, Users } from 'lucide-react';
import {
  bribePrisonGuard,
  hirePrisonLawyer,
  joinPrisonGang,
  prisonYardWorkout,
  startPrisonRiot,
} from '../../engine/engine';
import { isOutOfActions } from '../../engine/actionPoints';
import { CollapsibleSection } from '../CollapsibleSection';
import type { useLifePanel } from './useLifePanel';

type Props = Pick<ReturnType<typeof useLifePanel>,
  | 'state'
  | 'onServePrisonLabor'
  | 'onAttemptEscape'
  | 'onLaunchEscapeSlice'
  | 'onCommitExpansionState'
  | 'toggleSection'
  | 'isSectionVisible'
  | 'isSectionOpen'
  | 'runExpansion'
  | 'prisonActionDisabled'
>;

export function DetentionView({ panel }: { panel: Props }) {
  const {
    state,
    onServePrisonLabor,
    onAttemptEscape,
    onLaunchEscapeSlice,
    onCommitExpansionState,
    toggleSection,
    isSectionVisible,
    isSectionOpen,
    runExpansion,
    prisonActionDisabled,
  } = panel;

  return (
    <>
      {state.prison && isSectionVisible('prison') && (
        <CollapsibleSection
          id="life-prison"
          testId="prison-panel"
          title={state.prison.facilityName}
          subtitle={`Incarcerated for ${state.prison.crimeReason} · Security ${state.prison.securityLevel}/100`}
          meta={`${state.prison.yearsRemaining} yr${state.prison.yearsRemaining === 1 ? '' : 's'} left`}
          metaAccentClass="text-[#FF8A8A]"
          icon={<ShieldAlert className="w-5 h-5 text-[#FF6B6B]" aria-hidden="true" />}
          open={isSectionOpen('prison')}
          onToggle={() => toggleSection('prison')}
          borderClass="border-[#A8383B]"
          bgClass="bg-gradient-to-b from-[#241015] to-[#130D12]"
        >
          <div className="p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#D8C5C7]">
              <span>
                Serve shifts, train in the detention yard, bribe guards, hire a Holo-Attorney, or spark a breakout.
              </span>
              {state.prisonGang && (
                <span className="font-mono-tabular font-semibold text-[#E0A43E]">
                  Gang: {state.prisonGang}
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={prisonActionDisabled}
                onClick={onServePrisonLabor}
                className="min-h-[50px] rounded-xl border border-[#3B4B62] bg-[#16202C] px-4 py-2.5 text-left hover:border-[#4EBA87] disabled:opacity-45"
              >
                <div className="text-xs font-bold text-white">Work Prison Shift (-1 Year)</div>
                <div className="font-mono-tabular text-[11px] text-[#94A3B8]">
                  Safe · +2 Combat/Intellect · Earns parole credit
                </div>
              </button>

              <button
                type="button"
                disabled={prisonActionDisabled}
                onClick={onLaunchEscapeSlice}
                className="min-h-[50px] rounded-xl border border-[#4EA8DE]/60 bg-[#122232] px-4 py-2.5 text-left hover:border-[#4EA8DE] disabled:opacity-45"
              >
                <div className="text-xs font-bold text-[#93D5FF]">
                  Escape: Slice Cell Security Grid (Minigame)
                </div>
                <div className="font-mono-tabular text-[11px] text-[#B8D4E8]">
                  Win cipher sequence for 92% breakout odds
                </div>
              </button>

              <button
                type="button"
                disabled={prisonActionDisabled || state.credits < 1500}
                onClick={() => onAttemptEscape('bribe')}
                className="min-h-[50px] rounded-xl border border-[#E0A43E]/50 bg-[#231B11] px-4 py-2.5 text-left hover:border-[#E0A43E] disabled:opacity-45"
              >
                <div className="text-xs font-bold text-[#F4D18C]">
                  Escape: Bribe Detention Officer (1,500 cr)
                </div>
                <div className="font-mono-tabular text-[11px] text-[#C9B38F]">
                  Charisma check · Low fatality risk
                </div>
              </button>

              <button
                type="button"
                disabled={prisonActionDisabled}
                onClick={() => onAttemptEscape('riot')}
                className="min-h-[50px] rounded-xl border border-[#B23B3B] bg-[#2B1215] px-4 py-2.5 text-left hover:border-[#FF6B6B] disabled:opacity-45"
              >
                <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#FF9B9B]">
                  <Skull className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  Escape: Spark Cellblock Riot (&quot;One Way Out!&quot;)
                </div>
                <div className="font-mono-tabular text-[11px] text-[#D8A5A5]">
                  Combat check · High risk of lethal guard fire
                </div>
              </button>
            </div>

            {onCommitExpansionState && (
              <div className="border-t border-[#4D2226] pt-3 grid grid-cols-2 sm:grid-cols-4 gap-2">
                <button
                  type="button"
                  disabled={isOutOfActions(state)}
                  onClick={() => runExpansion(prisonYardWorkout(state), 'train')}
                  className="min-h-[42px] rounded-lg border border-[#2C3A4F] bg-[#15202D] px-2 text-xs font-semibold text-white inline-flex items-center justify-center gap-1.5 disabled:opacity-40"
                >
                  <Dumbbell className="w-3.5 h-3.5 text-[#4EBA87]" aria-hidden="true" />
                  Yard Workout
                </button>
                <button
                  type="button"
                  disabled={isOutOfActions(state) || state.credits < 3500}
                  onClick={() => runExpansion(bribePrisonGuard(state), 'credits')}
                  className="min-h-[42px] rounded-lg border border-[#3C3222] bg-[#241C11] px-2 text-xs font-semibold text-[#F4D18C] inline-flex items-center justify-center gap-1.5 disabled:opacity-40"
                >
                  <Coins className="w-3.5 h-3.5" aria-hidden="true" />
                  Guard (3.5k)
                </button>
                <button
                  type="button"
                  disabled={isOutOfActions(state) || state.credits < 6000}
                  onClick={() => runExpansion(hirePrisonLawyer(state), 'confirm')}
                  className="min-h-[42px] rounded-lg border border-[#233447] bg-[#102030] px-2 text-xs font-semibold text-[#7DD3FC] inline-flex items-center justify-center gap-1.5 disabled:opacity-40"
                >
                  <Scale className="w-3.5 h-3.5" aria-hidden="true" />
                  Lawyer (6k)
                </button>
                <button
                  type="button"
                  disabled={isOutOfActions(state) || Boolean(state.prisonGang)}
                  onClick={() => runExpansion(joinPrisonGang(state, 'Black Sun Cellblock'), 'crime')}
                  className="min-h-[42px] rounded-lg border border-[#4A2535] bg-[#24121B] px-2 text-xs font-semibold text-[#F4A6A6] inline-flex items-center justify-center gap-1.5 disabled:opacity-40"
                >
                  <Users className="w-3.5 h-3.5" aria-hidden="true" />
                  {state.prisonGang ? 'In Gang' : 'Join Gang'}
                </button>
                <button
                  type="button"
                  disabled={isOutOfActions(state)}
                  onClick={() => runExpansion(startPrisonRiot(state), 'victory', 'hazard')}
                  className="col-span-2 sm:col-span-4 min-h-[42px] rounded-lg bg-[#991B1B] text-xs font-bold text-white hover:bg-[#B91C1C] disabled:opacity-40"
                >
                  Lead Coordinated Cellblock Uprising
                </button>
              </div>
            )}
          </div>
        </CollapsibleSection>
      )}
    </>
  );
}
