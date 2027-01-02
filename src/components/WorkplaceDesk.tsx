import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  Briefcase,
  CheckCircle2,
  Circle,
  Handshake,
  Sparkles,
  TrendingUp,
  Users,
} from 'lucide-react';
import { careerAttendance } from '../engine/careerNetwork';
import { CareerProjectCard } from './career/CareerProjectCard';
import { useGameState } from '../context/GameStateContext';
import { lifeDecisionBusy } from '../engine/lifeAvailability';
import { actionCostLabel } from '../engine/actionCostLabel';
import { CareerWorkCard } from './career/CareerWorkCard';
import { getAnnualEconomyBreakdown } from '../engine/simulation/annualEconomy';
import { playDatapadTone } from '../engine/sound';
import {
  WORKPLACE_ARCS,
  claimWorkplaceConsequence,
  conductPromotionReview,
  ensureWorkplaceState,
  getNextAvailableWorkplaceArcId,
  getPromotionReviewSummary,
  raiseForecast,
  getLocalWorkplaceRoster,
  meetWorkplaceTeamLock,
  workplaceActionLock,
  workplaceArcMatches,
  isWorkplaceConsequenceReady,
  meetWorkplaceTeam,
  performWorkplaceAction,
  resolveWorkplaceArcChoice,
  startWorkplaceArc,
  type WorkplaceChoiceId,
} from '../engine/workplaceStories';
import type { CharacterState, GameCatalog } from '../engine/types';
import type { ExpansionCommitFn } from './ExpansionPanels';

interface WorkplaceDeskProps {
  state: CharacterState;
  catalog: GameCatalog;
  commit?: ExpansionCommitFn;
  onOpenJobsBoard: () => void;
}

export const WorkplaceDesk: React.FC<WorkplaceDeskProps> = ({
  state,
  catalog,
  commit,
  onOpenJobsBoard,
}) => {
  const {latestStateRef}=useGameState();
  const [feedback, setFeedback] = useState<{ text: string; tone: 'confirm' | 'alert' } | null>(null);
  useEffect(()=>setFeedback(null),[state.id,state.currentYear,state.timeline?.id]);

  const wp = useMemo(() => ensureWorkplaceState(state), [state]);
  const roster = useMemo(() => getLocalWorkplaceRoster(state,catalog), [state,catalog]);
  const review = useMemo(() => getPromotionReviewSummary(state, catalog), [state, catalog]);
  const nextArcId = useMemo(() => getNextAvailableWorkplaceArcId(state), [state]);
  const consequenceReady = isWorkplaceConsequenceReady(state);
  const projectedSalary = useMemo(() => review.currentJob && state.alive ? getAnnualEconomyBreakdown(state,catalog,true).salary : 0,[state,catalog,review.currentJob]);

  if (!state.alive || state.prison || !commit) return null;

  const locked=lifeDecisionBusy(state)||!!state.pendingProceduralEvent||!!state.retirement;
  const attendance=careerAttendance(state,catalog);
  const backTeamLock=workplaceActionLock(state,catalog,'back_team');
  const raiseLock=workplaceActionLock(state,catalog,'negotiate_raise');
  const meetLock=meetWorkplaceTeamLock(state,catalog);
  const unlimited = Boolean(state.sandboxRules?.unlimitedActions);
  const apCostLabel = unlimited ? '0 AP' : '1 AP';

  const runCommit = (
    res: { success: boolean; state: CharacterState; message: string },
    soundTone: 'confirm' | 'promote' | 'alert' = 'confirm'
  ) => {
    if (!res.success) {
      playDatapadTone('alert');
      setFeedback({ text: res.message, tone: 'alert' });
      return;
    }
    playDatapadTone(soundTone);
    setFeedback({ text: res.message, tone: 'confirm' });
    commit(res.state, res.message, 'confirm');
  };

  const runCurrent=(run:(live:CharacterState)=>{success:boolean;state:CharacterState;message:string},tone:'confirm'|'promote'|'alert'='confirm')=>{
    const latest=latestStateRef.current;
    if(latest!==state){setFeedback({text:'Your appointment or work terms changed. Review the current options.',tone:'alert'});return;}
    runCommit(run(latest),tone);
  };

  if (!review.currentJob) {
    return (
      <>
      <CareerProjectCard state={state} catalog={catalog} commit={commit} />
      <CareerWorkCard state={state} catalog={catalog} commit={commit} />
      <section
        data-testid="workplace-desk"
        aria-label="Workplace desk"
        className="rounded-xl border border-white/[0.1] bg-[#0D1420] p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
      >
        <div className="min-w-0 space-y-0.5">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#9FB0C3]">
            <Briefcase className="w-3.5 h-3.5 text-[#E0A43E]" aria-hidden="true" />
            <span>Workplace Desk</span>
          </div>
          <h3 className="text-sm font-bold text-white">
            {state.retirement ? `Retired · ${state.retirement.formerJobTitle}` : 'No Active Role Yet'}
          </h3>
          <p className="text-xs text-[#96A6BA]">
            Take a position on the Jobs board to meet your team, unlock recurring workplace stories, and run promotion reviews.
          </p>
        </div>
        <button
          type="button"
          data-testid="workplace-open-jobs"
          onClick={onOpenJobsBoard}
          className="min-h-[44px] px-4 rounded-xl border border-[#E0A43E]/65 bg-[#231908] text-xs font-bold text-[#FDE68A] hover:border-[#FCD34D] shrink-0 whitespace-nowrap"
        >
          Browse Open Jobs
        </button>
      </section>
      </>
    );
  }

  const activeArc = wp.activeArc;
  const formerArc=activeArc&&!workplaceArcMatches(state,catalog,activeArc);
  const activeArcDef = activeArc ? WORKPLACE_ARCS[activeArc.id] : null;
  const nextArcDef = !activeArc && nextArcId ? WORKPLACE_ARCS[nextArcId] : null;
  const teamRaisedThisYear = wp.lastSupportYear === state.currentYear;
  const raiseAskedThisYear = wp.lastRaiseYear === state.currentYear;

  const forecast = raiseForecast(state,wp,catalog);

  const reviewApproaches=review.approaches;

  return (
    <section
      data-testid="workplace-desk"
      aria-label="Workplace desk and promotion review"
      className="rounded-xl border border-white/[0.12] bg-[#0D1420] p-3.5 sm:p-4 space-y-3.5"
    >
      {/* Header: Current Role, Effective Pay, Style */}
      <div className="flex flex-wrap items-start justify-between gap-2 pb-2.5 border-b border-white/[0.08]">
        <div className="min-w-0 space-y-0.5">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono-tabular text-[11px] uppercase tracking-wider text-[#E0A43E]">
            <span className="inline-flex items-center gap-1 font-bold">
              <Briefcase className="w-3.5 h-3.5" aria-hidden="true" />
              Workplace Desk
            </span>
            <span aria-hidden="true" className="text-[#475569]">·</span>
            <span className="text-[#9FB0C3]">Tier {review.currentJob.rankTier}</span>
            {wp.reputationStyle && (
              <>
                <span aria-hidden="true" className="text-[#475569]">·</span>
                <span className="text-[#7DD3FC]">{wp.reputationStyle}</span>
              </>
            )}
          </div>
          <h3 className="text-base font-bold text-white break-words">{review.currentJob.title}</h3>
          {attendance.dutyLock&&<p data-testid="workplace-away-lock" className="text-xs text-[#F4D18C]">{attendance.dutyLock}</p>}
          {review.employerName&&<p data-testid="workplace-employer" className="text-xs leading-snug text-[#CBD5E1] break-words">{review.employerName}{review.postingPlanetId?' · '+(catalog.planets.find(p=>p.id===review.postingPlanetId)?.name??'Recorded station'):''}</p>}
        </div>

        <div className="text-right font-mono-tabular">
          <div className="text-xs font-bold text-[#4EBA87]" data-testid="workplace-effective-salary">
            {projectedSalary.toLocaleString()} cr/yr forecast
          </div>
          <div className="text-[11px] text-[#8FA0B5]">
            {wp.salaryBonusPct > 0
              ? `Includes +${wp.salaryBonusPct}% negotiated raise`
              : `${state.yearsInCurrentJob} yr served · Merit ${state.promotionMerit ?? 0}/100`}
          </div>
        </div>
      </div>

      <CareerProjectCard state={state} catalog={catalog} commit={commit} />
      {/* Transparent Promotion Checklist & Interactive Promotion Review */}
      <div
        data-testid="workplace-promotion-review"
        className={`rounded-xl border p-3 space-y-2.5 ${
          review.eligible
            ? 'border-[#E0A43E]/55 bg-[#17120A]'
            : 'border-white/[0.09] bg-[#0A1019]'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex items-center gap-1.5 text-xs font-bold text-white">
            <Award
              className={`w-4 h-4 ${review.eligible ? 'text-[#E0A43E]' : 'text-[#8FA0B5]'}`}
              aria-hidden="true"
            />
            <span>
              {review.nextJob
                ? `Next Rank: ${review.nextJob.title} (Tier ${review.nextJob.rankTier})`
                : 'No current promotion branch'}
            </span>
          </div>
          {review.nextJob && (
            <span className="font-mono-tabular text-[11px] font-semibold text-[#4EBA87]">
              {review.projectedNextSalary.toLocaleString()} cr/yr estimate
            </span>
          )}
        </div>

        {review.checks.length > 0 && (
          <div className="space-y-1.5" data-testid="workplace-review-checklist">
            <p className="text-xs text-[#CBD5E1]">Requirements for this exact next appointment; unmet items first.</p>
            {[...review.checks].sort((a,b)=>Number(a.met)-Number(b.met)).map((chk) => (
              <span
                key={chk.id}
                data-testid={'workplace-review-check-'+chk.id}
                data-met={String(chk.met)}
                className={`flex items-start gap-1 text-[11px] font-mono-tabular px-2 py-1 rounded-md border ${
                  chk.met
                    ? 'border-[#4EBA87]/40 bg-[#0D211A] text-[#A7F3D0]'
                    : 'border-white/10 bg-[#111927] text-[#CBD5E1]'
                }`}
              >
                {chk.met ? (
                  <CheckCircle2 className="w-3 h-3 text-[#4EBA87]" aria-hidden="true" />
                ) : (
                  <Circle className="w-3 h-3 text-[#64748B]" aria-hidden="true" />
                )}
                <span className="break-words min-w-0">{chk.met?'Met':'Missing'} · {chk.label}: {chk.detail}</span>
              </span>
            ))}
          </div>
        )}

        {!review.eligible&&review.reasons.length>0&&<ul data-testid="workplace-review-blockers" className="text-xs text-[#F4D18C] space-y-1">{review.reasons.map((reason,i)=><li key={i} className="break-words">• {reason}</li>)}</ul>}
        {review.eligible && review.nextJob ? (
          <div className="space-y-2 pt-1">
            <p className="text-xs text-[#F5E6C8]">
              The actual appointment requirements are met. Review the available approaches; no promotion is automatic.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {reviewApproaches.map((app) => (
                <button
                  key={app.id}
                  type="button"
                  data-testid={`promo-review-${app.id}`}
                  data-review-actor={app.actorId} data-ap={app.ap}
                  disabled={!!app.lock||locked}
                  onClick={()=>runCurrent(live=>conductPromotionReview(live,catalog,app.id,review.nextJob?.id,undefined,undefined,app.ticket),'promote')}
                  className="min-h-[44px] rounded-lg border border-[#E0A43E]/55 bg-[#241B0D] hover:border-[#FCD34D] px-3 py-2 text-left transition-colors disabled:opacity-45"
                >
                  <div className="text-xs font-bold text-[#FDE68A]">{app.label}</div>
                  <div className="text-[11px] text-[#D8C5A0] mt-0.5 leading-snug">{app.detail}</div><p className="text-[11px] text-[#CBD5E1]">{actionCostLabel(state,app.ap,0)}</p>{app.lock&&<p data-testid={'promo-review-lock-'+app.id} className="text-[#F4D18C] text-xs mt-1">{app.lock}</p>}
                </button>
              ))}
            </div>
          </div>
        ) : (
          review.nextJob && (
            <p className="text-[11px] text-[#8FA0B5]">
              Earn actual appointment-specific work outcomes and satisfy the requirements before a Promotion Review. Ageing alone is not enough.
            </p>
          )
        )}
      </div>

      <CareerWorkCard state={state} catalog={catalog} commit={commit} />

      {/* Team Roster & Daily Workplace Actions */}
      <div className="space-y-2" data-testid="workplace-roster">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#CBD5E1]">
            <Users className="w-3.5 h-3.5 text-[#7DD3FC]" aria-hidden="true" />
            <span>Your Floor Team</span>
          </span>
          {roster.teamCount < 3 && (
            <button
              type="button"
              data-testid="workplace-meet-team"
              disabled={!!meetLock}
              onClick={() => runCurrent(live=>meetWorkplaceTeam(live,catalog))}
              className="min-h-[44px] px-3 rounded-lg border border-[#38BDF8]/45 bg-[#0F2133] text-xs font-semibold text-[#BAE6FD] hover:border-[#38BDF8] disabled:opacity-45"
            >
              Meet the Team · Free (0 AP, 0 cr){meetLock&&<small className="block text-[#F4D18C] break-words">{meetLock}</small>}
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          {(
            [
              ['Boss', roster.boss],
              ['Coworker', roster.coworker],
              ['Rival', roster.rival],
            ] as const
          ).map(([label, person]) => (
            <div
              key={label}
              className="rounded-lg border border-white/[0.08] bg-[#0A101A] px-3 py-2 min-w-0"
            >
              <div className="text-[10px] font-mono-tabular uppercase tracking-wider text-[#8FA0B5]">
                {label}
              </div>
              {person ? (
                <div className="flex items-center justify-between gap-2 mt-0.5">
                  <span className="text-xs font-semibold text-[#EDF3FA] truncate">{person.name}</span>
                  <span className="font-mono-tabular text-[11px] text-[#7DD3FC] shrink-0">
                    {person.affinity} bond
                  </span>
                </div>
              ) : (
                <div className="text-xs text-[#64748B] mt-0.5">Not yet met</div>
              )}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <button
            type="button"
            data-testid="workplace-back-team"
            disabled={!!backTeamLock}
            onClick={() => runCurrent(live=>performWorkplaceAction(live,catalog,'back_team'))}
            className="min-h-[44px] rounded-xl border border-white/[0.12] bg-[#101B2B] hover:border-[#38BDF8]/60 px-3 py-2 text-left transition-colors disabled:opacity-45 disabled:cursor-not-allowed"
          >
            <div className="flex items-center gap-1.5 text-xs font-bold text-white">
              <Handshake className="w-3.5 h-3.5 text-[#7DD3FC] shrink-0" aria-hidden="true" />
              <span>{teamRaisedThisYear ? 'Team Backed This Year' : `Back Your Team · ${apCostLabel}`}</span>
            </div>
            <div className="text-[11px] text-[#96A6BA] mt-0.5">
              {backTeamLock?<span data-testid="workplace-back-team-lock" className="text-[#F4D18C]">{backTeamLock}</span>:<>+10 promotion merit · +8 available local team bond · +5 morale. Team support is not a completed field assignment.</>}
            </div>
          </button>

          <button
            type="button"
            data-testid="workplace-negotiate-raise"
            disabled={!!raiseLock}
            onClick={() => runCurrent(live=>performWorkplaceAction(live,catalog,'negotiate_raise'))}
            className="min-h-[44px] rounded-xl border border-white/[0.12] bg-[#101B2B] hover:border-[#E0A43E]/60 px-3 py-2 text-left transition-colors disabled:opacity-45 disabled:cursor-not-allowed"
          >
            <div className="flex items-center gap-1.5 text-xs font-bold text-white">
              <TrendingUp className="w-3.5 h-3.5 text-[#E0A43E] shrink-0" aria-hidden="true" />
              <span>
                {wp.salaryBonusPct >= 30
                  ? 'Max Raise (+30%) Reached'
                  : raiseAskedThisYear
                    ? 'Raise Reviewed This Year'
                    : `Negotiate Raise · ${apCostLabel}`}
              </span>
            </div>
            <div className="text-[11px] text-[#96A6BA] mt-0.5">
              {raiseLock ? <span data-testid="workplace-raise-lock" className="text-[#F4D18C]">{raiseLock}</span> :
                <span data-testid="raise-forecast">
                  {forecast.chance}% chance · +{forecast.step}% permanent pay on success
                  {forecast.count > 0 && <span className="block text-[#95E3CF] mt-1">
                    {forecast.count} {forecast.count === 1 ? 'reference' : 'references'} · {forecast.reference
                      ? forecast.base + '% → ' + forecast.chance + '% with one letter'
                      : 'Saved while odds are at 92%'}
                  </span>}
                </span>}
            </div>
          </button>
        </div>
      </div>

      {/* Multi-Beat Workplace Story Arc */}
      <div
        data-testid="workplace-arc-card"
        className="rounded-xl border border-[#314661] bg-[#0A1320] p-3 space-y-2.5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#9ADEEE]">
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            <span>
              {activeArcDef
                ? `Workplace Story · ${activeArcDef.title}`
                : 'Workplace Stories'}
            </span>
          </div>
          <span className="font-mono-tabular text-[11px] text-[#8FA0B5]">
            {wp.completedArcIds.length}/6 arcs completed
          </span>
        </div>

        {activeArc && activeArcDef ? (
          activeArc.stage === 'decide' ? (
            <div className="space-y-2">
              <p className="text-xs text-[#DCE7F5] leading-relaxed">
                <strong className="text-white">
                  {activeArc.counterpartName} ({activeArc.counterpartRole}):
                </strong>{' '}
                {activeArcDef.setup}
              </p>
              <div className="grid grid-cols-1 gap-2">
                {(['bold', 'collaborate', 'cautious'] as WorkplaceChoiceId[]).map((cid) => {
                  const spec = activeArcDef.choices[cid];
                  return (
                    <button
                      key={cid}
                      type="button"
                      data-testid={`workplace-choice-${cid}`}
                      disabled={locked||!!attendance.dutyLock&&!formerArc}
                      onClick={() => runCurrent(live=>resolveWorkplaceArcChoice(live,catalog,cid))}
                      className="min-h-[44px] rounded-lg border border-[#37516F] bg-[#132236] hover:border-[#9ADEEE] px-3 py-2 text-left transition-colors disabled:opacity-45"
                    >
                      <div className="text-xs font-bold text-white">{spec.label}</div>
                      <div className="text-[11px] text-[#A8C2DA] mt-0.5">{formerArc?'Former workplace · personal consequence only; no current-role merit or raise.':spec.detail}</div>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : consequenceReady ? (
            <div className="space-y-2">
              <p className="text-xs text-[#F5E6C8] leading-relaxed">
                {activeArcDef.followUpLead}{formerArc?' It concerns your former employer: any settlement is retained, but no raise or merit affects your current role.':''}
              </p>
              <button
                type="button"
                data-testid="workplace-claim-consequence"
                disabled={locked}
                onClick={() => runCurrent(live=>claimWorkplaceConsequence(live,catalog),'promote')}
                className="w-full min-h-[44px] rounded-lg border border-[#E0A43E]/70 bg-[#261D0D] hover:border-[#FCD34D] px-3 py-2 text-xs font-bold text-[#FDE68A] transition-colors disabled:opacity-45"
              >
                Resolve Workplace Fallout · 0 AP · {activeArc.choice && activeArcDef.choices[activeArc.choice].creditsFollowUp < 0 ? 'Ledger loss ' + Math.abs(activeArcDef.choices[activeArc.choice].creditsFollowUp).toLocaleString() + ' cr' : activeArc.choice && activeArcDef.choices[activeArc.choice].creditsFollowUp > 0 ? '+' + activeArcDef.choices[activeArc.choice].creditsFollowUp.toLocaleString() + ' cr outcome' : '0 cr change'}
              </button>
            </div>
          ) : (
            <p className="text-xs text-[#9FB0C3]" data-testid="workplace-arc-waiting">
              Decision logged with {activeArc.counterpartName}. Advance a year to see how leadership and your team respond.
            </p>
          )
        ) : nextArcDef ? (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <p className="text-xs text-[#A8B8CB]">
              Next story on deck: <strong className="text-white">{nextArcDef.title}</strong>
            </p>
            <button
              type="button"
              data-testid="workplace-start-arc"
              disabled={locked||!!attendance.dutyLock}
              onClick={() => runCurrent(live=>startWorkplaceArc(live,catalog))}
              className="min-h-[44px] px-3.5 rounded-lg border border-[#3A6881] bg-[#19354B] hover:border-[#9ADEEE] text-xs font-bold text-[#EDF8FF] shrink-0 disabled:opacity-45"
            >
              Open Story · Free (0 AP, 0 cr)
            </button>
          </div>
        ) : (
          <p className="text-xs text-[#8FA0B5]">
            You have played through all six workplace storylines this lifetime.
          </p>
        )}

        {wp.memories.length > 0 && (
          <details className="pt-1 border-t border-white/[0.07]" data-testid="workplace-memories">
            <summary className="cursor-pointer text-xs font-semibold text-[#9ADEEE] min-h-[32px] flex items-center">
              Workplace Record ({wp.memories.length})
            </summary>
            <div className="mt-2 space-y-1.5">
              {wp.memories.map((m, idx) => (
                <div
                  key={`${m.id}_${idx}`}
                  className="rounded-lg border border-white/[0.06] bg-[#0D1624] px-2.5 py-2 text-xs"
                >
                  <div className="font-semibold text-white">
                    {m.title} · <span className="text-[#7DD3FC]">{m.reputationTag}</span>
                  </div>
                  <p className="text-[11px] text-[#9FB0C3] mt-0.5">{m.outcome}</p>
                  {m.reply ? <p className="text-xs text-[#B3DBD3] mt-1" data-testid={'record-'+m.id}>
                    Age {m.reply.age} · {m.reply.ending}
                    {m.reply.action === 'crew' && !m.reply.used && ' · Reference available'}
                  </p> : <p className="text-xs text-[#D7C28B] mt-1">
                    {m.age < state.age ? 'Work mail waiting on My Life' : 'Check Work mail next year'}
                  </p>}
                </div>
              ))}
            </div>
          </details>
        )}
      </div>


      {feedback && (
        <div
          role="status"
          data-testid="workplace-feedback"
          className={`text-xs px-3 py-2 rounded-lg border ${
            feedback.tone === 'alert'
              ? 'border-[#F87171]/35 bg-[#261116]/80 text-[#FCA5A5]'
              : 'border-[#4EBA87]/35 bg-[#0D211A]/80 text-[#A7F3D0]'
          }`}
        >
          {feedback.text}
        </div>
      )}
    </section>
  );
};
