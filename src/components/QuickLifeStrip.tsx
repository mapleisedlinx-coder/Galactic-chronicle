import { getAvailableJobOperations } from '../engine/simulation/jobOperations';
import { getActionRepeatPreview, scaleRewardByMultiplier } from '../engine/actionPoints';
import { ADULT_AGE } from '../engine/enginePrimitives';
import { AGE_GATES } from '../engine/ageAndRoleGates';
import { hasEverydayChoice } from '../engine/yearChoices';
import { hasActionPoints } from '../engine/actionPoints';
import { CommonGround } from './CommonGround';
import { CloseTies } from './CloseTies';
import { socialLock } from '../engine/closeTies';
import React, { useState } from 'react';
import { Briefcase, GraduationCap, HeartHandshake, HeartPulse, Sparkles } from 'lucide-react';
import type { CharacterState, GameCatalog } from '../engine/types';
import { getJobById } from '../engine/catalogIndex';
import {
  runQuickHustleOrPrank,
  runQuickMedBayCheckup,
  quickMedBayQuote,
  runQuickSocialSpark,
  runQuickWorkOrStudy,
  type QuickLifeActionResult,
} from '../engine/simulation/livingPulse';
import { playDatapadTone } from '../engine/sound';
import type { ExpansionCommitFn } from './ExpansionPanels';

interface QuickLifeStripProps {
  state: CharacterState;
  catalog: GameCatalog;
  commit: ExpansionCommitFn;
  embedded?: boolean;
}

export const QuickLifeStrip: React.FC<QuickLifeStripProps> = ({
  state,
  catalog,
  commit,
  embedded = false,
}) => {
  const [lastBeat, setLastBeat] = useState<{ text: string; tone: QuickLifeActionResult['tone'] } | null>(null);

  if (!state.alive || state.prison) return null;

  const isMinor = state.age < ADULT_AGE;
  const youthHustle = state.age < AGE_GATES.CONTRABAND_SMUGGLING;
  const hustleFine = Math.min(Math.max(0, state.credits), 320);
  const hustleActionCost = state.sandboxRules?.unlimitedActions ? '0 AP' : '1 AP';
  const activeJob = getJobById(catalog, state.currentJobId);
  const apLeft = Math.max(0, state.actionsRemaining ?? 0);
  const apMax = Math.max(apLeft, state.maxActionsPerYear ?? 3);
  const hasAP = hasActionPoints(state);
  const disabled = !hasAP || !!socialLock(state);
  const med = quickMedBayQuote(state);
  const hasIllness = (state.deepLife?.activeIllnesses?.length ?? 0) > 0;

  const dispatchResult = (res: QuickLifeActionResult) => {
    if (!res.success) {
      playDatapadTone('alert');
      setLastBeat({ text: res.message, tone: 'alert' });
      return;
    }
    playDatapadTone(res.tone);
    setLastBeat({ text: res.message, tone: res.tone });
    commit(
      res.state,
      res.message,
      res.tone === 'alert' ? 'alert' : res.tone === 'heal' ? 'heal' : 'confirm'
    );
  };

  const routine=activeJob?getAvailableJobOperations(state,catalog).find(op=>op.riskTier==='routine'):undefined;
  const repeat=routine?getActionRepeatPreview(state,'job_op:'+routine.id):null;
  const workLabel=routine?routine.title.replace(' — '+activeJob?.title,''):isMinor?'Study Hard':activeJob?'Routine duty':'Freelance Gig';
  const workSub=routine?'+'+scaleRewardByMultiplier(routine.meritReward,repeat?.multiplier??1)+' Merit · +'+scaleRewardByMultiplier(routine.creditReward,repeat?.multiplier??1).toLocaleString()+' cr · 1 AP':isMinor?'+Intellect / Combat':activeJob?'No routine available':'+Credits · +Intellect';

  return (
    <section
      data-testid="quick-life-strip"
      aria-label="Quick life actions"
      className={
        embedded
          ? 'space-y-2.5'
          : 'col-span-full rounded-2xl border border-white/10 bg-[#0C1420]/90 p-3 sm:p-3.5 space-y-2.5'
      }
      style={embedded ? undefined : { gridColumn: '1 / -1' }}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#A8B8CB]">
            Quick Actions
          </span>
          <span className="text-[11px] text-[#7B8BA0] hidden sm:inline">
            {state.sandboxRules?.unlimitedActions ? 'Unlimited actions' : 'Most actions · 1 AP'}
          </span>
        </div>
        <span
          data-testid="quick-life-ap"
          className={`font-mono-tabular text-[11px] font-semibold whitespace-nowrap ${
            apLeft > 0 ? 'text-[#E0A43E]' : 'text-[#7B8BA0]'
          }`}
        >
          {state.sandboxRules?.unlimitedActions ? 'Unlimited AP' : apLeft + '/' + apMax + ' AP left'}
        </span>
      </div>

      {!hasAP && state.sandboxRules?.challenge == null && (
        hasEverydayChoice(state) ?
          <button type="button" className="min-h-[44px] w-full rounded-xl bg-[#102827] text-[#A7F3D0] text-sm"
            onClick={() => document.getElementById('everyday')?.scrollIntoView({ block: 'center' })}>
            See free choices in My Life ↑
          </button> :
          <p className="text-xs text-[#ADC3D0]">{socialLock(state) || 'Advance a year to refresh your AP.'}</p>
      )}
      <div className="ct-actions grid grid-cols-2 lg:grid-cols-4 gap-2">
        <button
          type="button"
          data-testid="quick-act-work"
          disabled={disabled || state.age < AGE_GATES.SCHOOL_STUDY || (Boolean(activeJob)&&!routine)}
          title={state.age < AGE_GATES.SCHOOL_STUDY ? `Unlocks at Age ${AGE_GATES.SCHOOL_STUDY}+` : undefined}
          onClick={() => dispatchResult(runQuickWorkOrStudy(state, catalog))}
          className="group min-w-0 min-h-[50px] rounded-xl border border-white/10 bg-[#101B2B]/90 px-3 py-2 text-left transition-all hover:border-[#38BDF8]/55 hover:bg-[#132236] disabled:opacity-45 disabled:cursor-not-allowed flex items-center gap-2.5"
        >
          <span className="h-8 w-8 rounded-lg bg-[#0A1320] border border-white/10 flex items-center justify-center shrink-0 text-[#38BDF8]">
            {isMinor ? <GraduationCap className="w-4 h-4" /> : <Briefcase className="w-4 h-4" />}
          </span>
          <span className="min-w-0">
            <span className="block text-xs font-bold text-[#EDF3FA] whitespace-normal break-words">
              {workLabel}
            </span>
            <span className="block text-[10px] text-[#8FA0B5] whitespace-normal break-words">
              {state.age < AGE_GATES.SCHOOL_STUDY ? `Age ${AGE_GATES.SCHOOL_STUDY}+` : workSub}
            </span>
          </span>
        </button>

        <button
          type="button"
          data-testid="quick-act-social"
          disabled={disabled || state.age < AGE_GATES.MEET_NEIGHBOR}
          title={state.age < AGE_GATES.MEET_NEIGHBOR ? `Unlocks at Age ${AGE_GATES.MEET_NEIGHBOR}+` : undefined}
          onClick={() => dispatchResult(runQuickSocialSpark(state, catalog))}
          className="group min-w-0 min-h-[50px] rounded-xl border border-white/10 bg-[#101B2B]/90 px-3 py-2 text-left transition-all hover:border-[#A78BFA]/55 hover:bg-[#132236] disabled:opacity-45 disabled:cursor-not-allowed flex items-center gap-2.5"
        >
          <span className="h-8 w-8 rounded-lg bg-[#0A1320] border border-white/10 flex items-center justify-center shrink-0 text-[#A78BFA]">
            <HeartHandshake className="w-4 h-4" />
          </span>
          <span className="min-w-0">
            <span className="block text-xs font-bold text-[#EDF3FA] whitespace-normal break-words">
              Social Spark
            </span>
            <span className="block text-[10px] text-[#8FA0B5] whitespace-normal break-words">
              {state.age < AGE_GATES.MEET_NEIGHBOR ? `Age ${AGE_GATES.MEET_NEIGHBOR}+` : `Meet or bond · ${state.sandboxRules?.unlimitedActions ? 'Free' : '1 AP'}`}
            </span>
          </span>
        </button>

        <button
          type="button"
          data-testid="quick-act-hustle"
          disabled={disabled || state.age < AGE_GATES.YOUTH_SIDE_HUSTLE}
          title={state.age < AGE_GATES.YOUTH_SIDE_HUSTLE ? `Unlocks at Age ${AGE_GATES.YOUTH_SIDE_HUSTLE}+` : youthHustle
            ? `${hustleActionCost} · 72% chance of a dare payout and morale gain; a failed prank costs 4 morale.`
            : `${hustleActionCost} · 68% chance of earning credits; failure costs ${hustleFine} cr, +4 Heat and −3 morale.`}
          onClick={() => dispatchResult(runQuickHustleOrPrank(state))}
          className="group min-w-0 min-h-[50px] rounded-xl border border-white/10 bg-[#101B2B]/90 px-3 py-2 text-left transition-all hover:border-[#E0A43E]/60 hover:bg-[#132236] disabled:opacity-45 disabled:cursor-not-allowed flex items-center gap-2.5"
        >
          <span className="h-8 w-8 rounded-lg bg-[#0A1320] border border-white/10 flex items-center justify-center shrink-0 text-[#E0A43E]">
            <Sparkles className="w-4 h-4" />
          </span>
          <span className="min-w-0">
            <span className="block text-xs font-bold text-[#EDF3FA] whitespace-normal break-words">
              {youthHustle ? 'Pull Prank' : 'Side Hustle'}
            </span>
            <span className="block text-[10px] text-[#8FA0B5] whitespace-normal break-words">
              {state.age < AGE_GATES.YOUTH_SIDE_HUSTLE ? `Age ${AGE_GATES.YOUTH_SIDE_HUSTLE}+` : youthHustle
                ? `${hustleActionCost} · 72% win · risk −4 morale`
                : `${hustleActionCost} · 68% win · risk −${hustleFine} cr, +4 Heat, −3 morale`}
            </span>
          </span>
        </button>

        <button
          type="button"
          data-testid="quick-act-medbay"
          disabled={!!med.lock}
          title={med.lock ?? `Once per year · 0 AP · ${med.cost} cr`}
          onClick={() => dispatchResult(runQuickMedBayCheckup(state))}
          className="group min-w-0 min-h-[50px] rounded-xl border border-white/10 bg-[#101B2B]/90 px-3 py-2 text-left transition-all hover:border-[#4EBA87]/60 hover:bg-[#132236] disabled:opacity-45 disabled:cursor-not-allowed flex items-center gap-2.5"
        >
          <span className="h-8 w-8 rounded-lg bg-[#0A1320] border border-white/10 flex items-center justify-center shrink-0 text-[#4EBA87]">
            <HeartPulse className="w-4 h-4" />
          </span>
          <span className="min-w-0">
            <span className="block text-xs font-bold text-[#EDF3FA] whitespace-normal break-words">
              {med.used ? 'Annual check done' : hasIllness ? 'Cure & Heal' : 'Med-Bay Check'}
            </span>
            <span className="block text-[10px] text-[#8FA0B5] whitespace-normal break-words">
              {med.used ? 'Refreshes next year' : `+16 health · 0 AP · ${med.cost === 0 ? 'Free' : `${med.cost} cr`}`}
            </span>
          </span>
        </button>
      </div>

      <CommonGround s={state} dispatch={dispatchResult} />
      <CloseTies key={state.id + '/' + state.age} state={state} catalog={catalog} dispatch={dispatchResult} />
      {lastBeat && (
        <div
          role="status" data-testid="quick-life-feedback"
          className={`text-xs px-2.5 py-1.5 rounded-lg border ${
            lastBeat.tone === 'alert'
              ? 'border-[#F87171]/30 bg-[#261116]/70 text-[#FCA5A5]'
              : lastBeat.tone === 'streak_up' || lastBeat.tone === 'credits'
                ? 'border-[#E0A43E]/35 bg-[#231B0B]/70 text-[#FDE68A]'
                : 'border-[#4EBA87]/30 bg-[#0D211A]/70 text-[#A7F3D0]'
          }`}
        >
          {lastBeat.text}
        </div>
      )}
    </section>
  );
};
