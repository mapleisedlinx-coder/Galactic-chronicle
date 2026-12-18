import React, { useMemo, useState } from 'react';
import { Compass, History } from 'lucide-react';
import type { CharacterState, GameCatalog } from '../engine/types';
import {
  getActiveEraPrologue,
  getPendingEraPrologueCarryovers,
  resolveEraPrologueChoice,
} from '../engine/eraPrologues';
import { formatGalacticYear } from '../engine/enginePrimitives';
import { triggerDatapadHaptic } from '../engine/haptics';
import { playDatapadTone } from '../engine/sound';
import { CollapsibleSection } from './CollapsibleSection';

interface EraPrologueCardProps {
  state: CharacterState;
  catalog: GameCatalog;
  onCommitState: (
    nextState: CharacterState,
    toastMsg: string,
    tone?: 'confirm' | 'hazard' | 'nav'
  ) => void;
}

export const EraPrologueCard: React.FC<EraPrologueCardProps> = ({
  state,
  catalog,
  onCommitState,
}) => {
  const [feedback, setFeedback] = useState<string | null>(null);

  const activePrologue = useMemo(() => getActiveEraPrologue(state, catalog), [state, catalog]);
  const pendingCarryovers = useMemo(() => getPendingEraPrologueCarryovers(state), [state]);

  if (!activePrologue && pendingCarryovers.length === 0) return null;

  const hasActions = state.actionsRemaining > 0 || Boolean(state.sandboxRules?.unlimitedActions);

  const handleChoose = (prologueId: string, choiceId: string) => {
    const res = resolveEraPrologueChoice(state, prologueId, choiceId, catalog);
    setFeedback(res.message);
    if (res.success) {
      playDatapadTone('holonet');
      triggerDatapadHaptic('promote');
      onCommitState(res.state, res.message, 'confirm');
    } else {
      triggerDatapadHaptic('alert');
    }
  };

  const title = activePrologue
    ? activePrologue.prologue.title
    : `${pendingCarryovers[0]?.title ?? 'Era Prologue'} · Decision Recorded`;
  const subtitle = activePrologue
    ? `${activePrologue.prologue.kicker} · ${activePrologue.careerLensLabel}`
    : `Resolves in ${formatGalacticYear(pendingCarryovers[0]?.carryoverYear ?? state.currentYear + 1)}`;
  const meta = activePrologue
    ? hasActions
      ? '1 Action'
      : '0 Actions Left'
    : `${pendingCarryovers.length} Pending`;

  return (
    <CollapsibleSection
      id="era-prologue-card"
      sectionKey="story_era_prologue"
      defaultOpen={true}
      testId="era-prologue-section"
      title={title}
      subtitle={subtitle}
      meta={meta}
      metaAccentClass="text-[#F4D18C]"
      icon={
        activePrologue ? (
          <History className="w-4 h-4 shrink-0 text-[#E0A43E]" aria-hidden="true" />
        ) : (
          <Compass className="w-4 h-4 shrink-0 text-[#E0A43E]" aria-hidden="true" />
        )
      }
      borderClass="border-[#8A6525]/60"
      bgClass="bg-[#14110B]"
      compact
    >
      <div className="p-3.5 sm:p-4 space-y-3.5">
        {activePrologue ? (
          <>
            <p className="text-xs text-[#CBD5E1] leading-relaxed">
              {activePrologue.tailoredBriefing}
            </p>

            {feedback && (
              <div className="rounded-lg border border-[#3B4C66] bg-[#0F1724] px-3 py-2 text-xs text-[#E2E8F0]">
                {feedback}
              </div>
            )}

            <div className="grid grid-cols-1 gap-2.5">
              {activePrologue.choices.map((ch) => {
                const cost = ch.costCredits ?? 0;
                const disabled = !hasActions || !ch.canAfford;
                const immSummary: string[] = [];
                if (cost > 0) immSummary.push(`-${cost.toLocaleString()} cr`);
                if (ch.immediate.credits) {
                  immSummary.push(`+${ch.immediate.credits.toLocaleString()} cr`);
                }
                if (ch.immediate.morale) {
                  immSummary.push(`${ch.immediate.morale > 0 ? '+' : ''}${ch.immediate.morale} Morale`);
                }
                if (ch.immediate.factionRep) {
                  immSummary.push(
                    `${ch.immediate.factionRep > 0 ? '+' : ''}${ch.immediate.factionRep} Rep`
                  );
                }
                if (ch.immediate.heat) {
                  immSummary.push(`${ch.immediate.heat > 0 ? '+' : ''}${ch.immediate.heat} Heat`);
                }
                if (ch.immediate.intellect) immSummary.push(`+${ch.immediate.intellect} Intellect`);
                if (ch.immediate.charisma) immSummary.push(`+${ch.immediate.charisma} Charisma`);
                if (ch.immediate.combat) immSummary.push(`+${ch.immediate.combat} Combat`);

                return (
                  <button
                    key={ch.id}
                    type="button"
                    data-testid={`era-prologue-choice-${activePrologue.prologue.id}-${ch.id}`}
                    disabled={disabled}
                    onClick={() => handleChoose(activePrologue.prologue.id, ch.id)}
                    className="w-full min-h-[56px] rounded-lg border border-[#2C3F59] bg-[#0D1520] hover:border-[#E0A43E] p-3 text-left space-y-1 transition-colors disabled:opacity-45 focus-visible:outline-2 focus-visible:outline-[#E0A43E]"
                  >
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <span className="text-sm font-semibold text-white">{ch.displayLabel}</span>
                      {immSummary.length > 0 && (
                        <span className="font-mono-tabular text-[11px] text-[#F4D18C]">
                          {immSummary.join(' · ')}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#9FB0C3] leading-snug">{ch.detail}</p>
                    <div className="font-mono-tabular text-[11px] text-[#7DD3FC]">
                      Carries into {formatGalacticYear(state.currentYear + 1)}:{' '}
                      {ch.carryover.headline.replace(/^.*?:\s*/, '')}
                    </div>
                  </button>
                );
              })}
            </div>
          </>
        ) : (
          <div data-testid="era-prologue-carryover-banner" className="space-y-2">
            {pendingCarryovers.map((rec) => (
              <div key={rec.prologueId} className="space-y-0.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#F4D18C]">
                  <span className="font-semibold">{rec.title} · Decision Recorded</span>
                  <span className="font-mono-tabular text-[11px] text-[#7DD3FC]">
                    Resolves in {formatGalacticYear(rec.carryoverYear)}
                  </span>
                </div>
                <p className="text-xs text-[#CBD5E1]">
                  You chose <strong className="text-white">{rec.choiceLabel}</strong>. Advance to{' '}
                  {formatGalacticYear(rec.carryoverYear)} to witness how your decision shapes the
                  opening year ahead.
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    </CollapsibleSection>
  );
};
