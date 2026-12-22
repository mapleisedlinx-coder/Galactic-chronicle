import React, { useState } from 'react';
import { History, Sparkles, UserCheck, X } from 'lucide-react';
import type { CharacterState, GameCatalog } from '../engine/types';
import {
  resolveEraPrologueChoice,
  type ActiveEraPrologueView,
} from '../engine/eraPrologues';
import { capture, recordAnswer } from '../engine/butterfly';
import { getActiveSaveSlotId } from '../engine/saveSlots';
import { formatGalacticYear } from '../engine/enginePrimitives';
import { triggerDatapadHaptic } from '../engine/haptics';
import { playDatapadTone } from '../engine/sound';
import { UnifiedSheetModal } from './UnifiedSheetModal';

interface EraPrologueModalProps {
  open: boolean;
  state: CharacterState;
  catalog: GameCatalog;
  activePrologue: ActiveEraPrologueView;
  onCommitState: (
    nextState: CharacterState,
    toastMsg: string,
    tone?: 'confirm' | 'hazard' | 'nav' | 'alert'
  ) => void;
  onClose: () => void;
}

export const EraPrologueModal: React.FC<EraPrologueModalProps> = ({
  open,
  state,
  catalog,
  activePrologue,
  onCommitState,
  onClose,
}) => {
  const [feedback, setFeedback] = useState<string | null>(null);
  const hasActions = state.actionsRemaining > 0 || Boolean(state.sandboxRules?.unlimitedActions);
  const carryoverYearLabel = formatGalacticYear(state.currentYear + 1);

  const handleChoose = (choiceId: string) => {
    const chosenOpt = activePrologue.choices.find((o) => o.id === choiceId);
    const decision = {
      kind: 'Era' as const,
      key: activePrologue.prologue.id,
      title: activePrologue.prologue.title,
      choice: chosenOpt?.displayLabel ?? choiceId,
    };
    const res = resolveEraPrologueChoice(state, activePrologue.prologue.id, choiceId, catalog);
    if (res.success) {
      capture(getActiveSaveSlotId(), state, decision, () => {});
      const committed = recordAnswer(res.state, decision);
      playDatapadTone('holonet');
      triggerDatapadHaptic('promote');
      onCommitState(committed, res.message, 'confirm');
      onClose();
    } else {
      setFeedback(res.message);
      triggerDatapadHaptic('alert');
    }
  };

  return (
    <UnifiedSheetModal
      open={open}
      onClose={onClose}
      ariaLabel={activePrologue.prologue.title}
      testId="era-prologue-modal"
      maxWidthClass="max-w-2xl"
      handleBgClass="bg-[#120F0A]"
      cardClassName="border border-[#8A6525]/65 bg-[#0B0E14] text-white"
    >
      <div className="px-4 sm:px-5 py-3.5 border-b border-white/[0.1] bg-[#120F0A] flex items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono-tabular text-[11px] uppercase tracking-[0.1em] text-[#E0A43E]">
            <span className="inline-flex items-center gap-1.5">
              <History className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{activePrologue.prologue.kicker}</span>
            </span>
            <span aria-hidden="true" className="text-[#64748B]">·</span>
            <span className="text-[#93C5FD]">{activePrologue.careerLensLabel}</span>
          </div>
          <h2 className="font-display text-xl sm:text-2xl font-bold text-white leading-tight">
            {activePrologue.prologue.title}
          </h2>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close turning-point briefing"
          className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg border border-white/[0.12] bg-[#0B0E14] text-[#94A3B8] hover:text-white shrink-0"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      <div className="p-4 sm:p-5 overflow-y-auto max-h-[76vh] space-y-4">
        <p className="text-sm text-[#D6E0EC] leading-relaxed">
          {activePrologue.tailoredBriefing}
        </p>

        <div className="rounded-lg border border-white/[0.08] bg-[#101620] px-3 py-2 flex flex-wrap items-center justify-between gap-2 font-mono-tabular text-[11px] text-[#9FB0C3]">
          <span>
            Immediate cost:{' '}
            <strong className="text-white">
              {state.sandboxRules?.unlimitedActions ? 'Unlimited AP' : '1 Annual Action'}
            </strong>
          </span>
          <span className="text-[#7DD3FC]">
            Carryover resolves in {carryoverYearLabel} ({activePrologue.prologue.nextEraLabel})
          </span>
        </div>

        {!hasActions && (
          <div className="rounded-lg border border-[#7F1D1D] bg-[#1F1215] px-3 py-2 text-xs text-[#FCA5A5]">
            No actions left this year. Free an action or claim an Arcade Focus Surge before
            advancing to {carryoverYearLabel}.
          </div>
        )}

        {feedback && (
          <div className="rounded-lg border border-[#3B4C66] bg-[#0F1724] px-3 py-2 text-xs text-[#E2E8F0]">
            {feedback}
          </div>
        )}

        <div className="space-y-2.5">
          {activePrologue.choices.map((ch) => {
            const cost = ch.costCredits ?? 0;
            const disabled = !hasActions || !ch.canAfford;

            const immParts: string[] = [];
            if (cost > 0) immParts.push(`−${cost.toLocaleString()} cr`);
            if (ch.immediate.credits) immParts.push(`+${ch.immediate.credits.toLocaleString()} cr`);
            if (ch.immediate.morale) {
              immParts.push(`${ch.immediate.morale > 0 ? '+' : ''}${ch.immediate.morale} Morale`);
            }
            if (ch.immediate.factionRep) {
              immParts.push(
                `${ch.immediate.factionRep > 0 ? '+' : ''}${ch.immediate.factionRep} Rep`
              );
            }
            if (ch.immediate.heat) {
              immParts.push(`${ch.immediate.heat > 0 ? '+' : ''}${ch.immediate.heat} Heat`);
            }
            if (ch.immediate.intellect) immParts.push(`+${ch.immediate.intellect} Intellect`);
            if (ch.immediate.charisma) immParts.push(`+${ch.immediate.charisma} Charisma`);
            if (ch.immediate.combat) immParts.push(`+${ch.immediate.combat} Combat`);

            const carryParts: string[] = [];
            if (ch.carryover.credits) {
              carryParts.push(
                `${ch.carryover.credits > 0 ? '+' : '−'}${Math.abs(ch.carryover.credits).toLocaleString()} cr`
              );
            }
            if (ch.carryover.factionRep) {
              carryParts.push(
                `${ch.carryover.factionRep > 0 ? '+' : ''}${ch.carryover.factionRep} Rep`
              );
            }
            if (ch.carryover.morale) {
              carryParts.push(
                `${ch.carryover.morale > 0 ? '+' : ''}${ch.carryover.morale} Morale`
              );
            }
            if (ch.carryover.promotionMerit) {
              carryParts.push(`+${ch.carryover.promotionMerit} Merit`);
            }

            return (
              <button
                key={ch.id}
                type="button"
                data-testid={`era-prologue-modal-choice-${ch.id}`}
                disabled={disabled}
                onClick={() => handleChoose(ch.id)}
                className="w-full rounded-xl border border-[#26364D] bg-[#101722] hover:border-[#E0A43E] p-3.5 text-left space-y-2 transition-colors disabled:opacity-45 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-[#E0A43E]"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className="text-sm font-bold text-white">{ch.displayLabel}</span>
                  {!ch.canAfford && cost > 0 && (
                    <span className="font-mono-tabular text-[11px] text-[#FCA5A5]">
                      Need {cost.toLocaleString()} cr
                    </span>
                  )}
                </div>

                <p className="text-xs text-[#A8B8CA] leading-relaxed">{ch.detail}</p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1.5 border-t border-white/[0.06] font-mono-tabular text-[11px]">
                  <div className="space-y-0.5">
                    <div className="text-[10px] uppercase tracking-wider text-[#94A3B8]">
                      Immediate
                    </div>
                    <div className="text-[#F4D18C]">
                      {immParts.length > 0 ? immParts.join(' · ') : 'Records stance'}
                    </div>
                  </div>
                  <div className="space-y-0.5">
                    <div className="text-[10px] uppercase tracking-wider text-[#94A3B8] inline-flex items-center gap-1">
                      <Sparkles className="w-3 h-3 text-[#7DD3FC]" aria-hidden="true" />
                      <span>Carryover ({carryoverYearLabel})</span>
                    </div>
                    <div className="text-[#7DD3FC]">
                      {ch.carryover.headline.replace(/^.*?:\s*/, '')}
                      {carryParts.length > 0 ? ` (${carryParts.join(', ')})` : ''}
                    </div>
                  </div>
                </div>

                {ch.carryover.npcMemory && (
                  <div className="flex items-center gap-1.5 text-[11px] text-[#CBD5E1] pt-1">
                    <UserCheck className="w-3.5 h-3.5 text-[#4EBA87] shrink-0" aria-hidden="true" />
                    <span>
                      Witnessed by{' '}
                      <strong className="text-white">{ch.carryover.npcMemory.npcName}</strong> (
                      {ch.carryover.npcMemory.role})
                    </span>
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </UnifiedSheetModal>
  );
};
