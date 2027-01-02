import React, { useState } from 'react';
import {createPortal} from 'react-dom';
import { History, X } from 'lucide-react';
import type { CharacterState, GameCatalog } from '../engine/types';
import {
  resolveEraPrologueChoice,
  type ActiveEraPrologueView,type EraPrologueQuote,
} from '../engine/eraPrologues';
import { capture, recordAnswer } from '../engine/butterfly';
import { getActiveSaveSlotId } from '../engine/saveSlots';
import { triggerDatapadHaptic } from '../engine/haptics';
import { playDatapadTone } from '../engine/sound';
import {useGameState} from '../context/GameStateContext';
import {EraPrologueChoices} from './EraPrologueChoices';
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
  catalog,
  activePrologue,
  onCommitState,
  onClose,
}) => {
  const [feedback, setFeedback] = useState<string | null>(null);
  const {latestStateRef}=useGameState();
  const handleChoose=(q:EraPrologueQuote)=>{
    const latest=latestStateRef.current;
    if(!latest){setFeedback('The life changed. Review the current year.');return;}
    const decision={kind:'Era' as const,key:activePrologue.prologue.id,title:activePrologue.prologue.title,choice:q.displayLabel};
    const res=resolveEraPrologueChoice(latest,activePrologue.prologue.id,q.id,catalog,q.ticket);
    if(res.success){capture(getActiveSaveSlotId(),latest,decision,()=>{});onCommitState(recordAnswer(res.state,decision),res.message,'confirm');playDatapadTone('holonet');triggerDatapadHaptic('promote');onClose();}
    else {setFeedback(res.message);triggerDatapadHaptic('alert');}
  };

  const sheet=(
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

        {feedback&&<p role="status" className="rounded-lg border border-[#3B4C66] p-3 text-xs text-[#E2E8F0]">{feedback}</p>}
        <EraPrologueChoices active={activePrologue} modal onChoose={handleChoose}/>
      </div>
    </UnifiedSheetModal>
  );
  // Story Focus has its own stacking context. A real modal must be above the
  // fixed mobile dock so its final free choice remains reachable.
  return typeof document==='undefined'?sheet:createPortal(sheet,document.body);
};
