import React, { useMemo, useState } from 'react';
import { Compass, History } from 'lucide-react';
import type { CharacterState, GameCatalog } from '../engine/types';
import {
  getActiveEraPrologue,
  getPendingEraPrologueCarryovers,
  resolveEraPrologueChoice,type EraPrologueQuote,
} from '../engine/eraPrologues';
import { formatGalacticYear } from '../engine/enginePrimitives';
import { triggerDatapadHaptic } from '../engine/haptics';
import { playDatapadTone } from '../engine/sound';
import {capture,recordAnswer} from '../engine/butterfly';
import {getActiveSaveSlotId} from '../engine/saveSlots';
import {useGameState} from '../context/GameStateContext';
import {EraPrologueChoices} from './EraPrologueChoices';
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
  const {latestStateRef}=useGameState();
  const [feedback, setFeedback] = useState<string | null>(null);

  const activePrologue = useMemo(() => getActiveEraPrologue(state, catalog), [state, catalog]);
  const pendingCarryovers = useMemo(() => getPendingEraPrologueCarryovers(state), [state]);

  if (!activePrologue && pendingCarryovers.length === 0) return null;

  const handleChoose=(q:EraPrologueQuote)=>{
    const latest=latestStateRef.current;if(!latest||!activePrologue)return;
    const decision={kind:'Era' as const,key:activePrologue.prologue.id,title:activePrologue.prologue.title,choice:q.displayLabel};
    const res=resolveEraPrologueChoice(latest,activePrologue.prologue.id,q.id,catalog,q.ticket);setFeedback(res.message);
    if(res.success){capture(getActiveSaveSlotId(),latest,decision,()=>{});onCommitState(recordAnswer(res.state,decision),res.message,'confirm');playDatapadTone('holonet');triggerDatapadHaptic('promote');}else triggerDatapadHaptic('alert');
  };
  const title = activePrologue
    ? activePrologue.prologue.title
    : `${pendingCarryovers[0]?.title ?? 'Era Prologue'} · Decision Recorded`;
  const subtitle = activePrologue
    ? `${activePrologue.prologue.kicker} · ${activePrologue.careerLensLabel}`
    : `Resolves in ${formatGalacticYear(pendingCarryovers[0]?.carryoverYear ?? state.currentYear + 1)}`;
  const meta = activePrologue
    ? 'Optional personal choice'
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

            <EraPrologueChoices active={activePrologue} onChoose={handleChoose}/>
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
                  {formatGalacticYear(rec.carryoverYear)} for a personal reflection. No public authority or economic windfall is promised.
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    </CollapsibleSection>
  );
};
