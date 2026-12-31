import { quoteServiceExit } from '../engine/serviceObligations';
import { deferPromotionReminder } from '../engine/simulation/promotionOffer';
import { useCallback, useEffect, useRef, useState } from 'react';
import { businessExitMessage, quoteBusinessExit, type BusinessExitQuote, type BusinessExitReason } from '../engine/businessExit';
import { useGameState } from '../context/GameStateContext';
import {
  applyForJob,
  buildHallOfFameEntry,
  declareCandidacy,
  dismissPendingElectionResolution,
  endRetirement,
  executeGalacticDirective,
  executeJobOperation,
  getFactionById,
  getJobById,
  getLegacyScore,
  getRallyApplausePhrases,
  performPoliticalAction,
  promoteCharacter,
  resignFromJob,
  resolveElectionDay,
  retireFromCareer,
  runCampaignAction,
  saveHallOfFameEntry,
  withdrawFromCampaign,
} from '../engine/engine';
import { playDatapadTone } from '../engine/sound';
import type { DatapadToneKind } from '../engine/sound';
import type {
  CharacterState,
  ElectionCampaignActionId,
  ElectionTierId,
  GalacticDirectiveExecutionOptions,
  GalacticDirectiveId,
  PoliticalActionId,
} from '../engine/types';
import { buildFactionDefectionTransition } from '../engine/cinematicTransitions';
import {resolveAllegianceReview,type AllegianceTicket} from '../engine/simulation/careerChanges';
import type {AllegianceReviewChoice} from '../engine/allegianceReview';

export function useCareerActions() {
  const {
    state,
    catalog,
    rallyCelebration,
    latestStateRef,
    setRallyCelebration,
    setPendingPromotionShowcase,
    setActiveCinematicTransition,
    setHallOfFameEntries,
    showFeedback,
    triggerBurstFromDiff,
    commitState,
  } = useGameState();

  const rallyBurstSeqRef = useRef(0);

  const [pendingBusinessExit,setPendingBusinessExit]=useState<{
    quote: BusinessExitQuote; destination: string; confirm:()=>void;
  }|null>(null);
  const [pendingServiceExit,setPendingServiceExit]=useState<{quote:NonNullable<ReturnType<typeof quoteServiceExit>>; destination:string; confirm:()=>void}|null>(null);
  const dismissServiceExit=useCallback(()=>setPendingServiceExit(null),[]);
  const confirmServiceExit=useCallback(()=>{const action=pendingServiceExit;setPendingServiceExit(null);action?.confirm();},[pendingServiceExit]);
  const reviewServiceExit=useCallback((before:CharacterState,destination:string,perform:()=>void)=>{
    const quote=quoteServiceExit(before,catalog);
    if(!quote){perform();return;}
    setPendingServiceExit({quote,destination,confirm:()=>{
      if(latestStateRef.current!==before){showFeedback('Your situation changed. Review the updated service release.');return;}
      perform();
    }});
  },[catalog,latestStateRef,showFeedback]);
  const dismissBusinessExit=useCallback(()=>setPendingBusinessExit(null),[]);
  const confirmBusinessExit=useCallback(()=>{
    const action=pendingBusinessExit;
    setPendingBusinessExit(null);
    action?.confirm();
  },[pendingBusinessExit]);
  // Prepare a real settlement only after eligibility succeeds, then commit
  // exactly the reviewed transition. Any intervening action invalidates it.
  const withBusinessExitReview=useCallback((before:CharacterState,after:CharacterState,reason:BusinessExitReason,destination:string,perform:()=>void)=>{
    const quote=before.businessEmpire&&!after.businessEmpire?quoteBusinessExit(before,catalog,reason):null;
    if (!quote) {
      const release=before.serviceObligation?.status!=='released'&&after.serviceObligation?.status==='released'&&reason!=='retirement'?quoteServiceExit(before,catalog):null;
      if(release){reviewServiceExit(before,destination,perform);return;}
      perform();return;
    }
    setPendingBusinessExit({quote,destination,confirm:()=>{
      if(latestStateRef.current!==before){showFeedback('Your situation changed. Review the updated company sale before continuing.');return;}
      perform();
    }});
  },[catalog,latestStateRef,showFeedback,reviewServiceExit]);

  const handleApplyJob = useCallback(
    (jobId: string, dilemmaChoiceId?: string) => {
      if (!state) return;
      const res = applyForJob(state, jobId, catalog, dilemmaChoiceId);
      const finish=()=>{
      const crossedBand =
        res.success &&
        Boolean(dilemmaChoiceId || res.state.swornBandCharters !== state.swornBandCharters);
      playDatapadTone(res.success ? (crossedBand ? 'promote' : 'confirm') : 'alert');
      if (res.success) {
        if (crossedBand) {
          const appliedJob = getJobById(catalog, res.state.currentJobId);
          triggerBurstFromDiff(state, res.state, {
            source: 'promotion',
            labelOverride: appliedJob
              ? `Tier ${appliedJob.rankTier} · ${appliedJob.title}`
              : undefined,
          });
        }
        commitState(res.state);
      }
      showFeedback(res.message);
      };
      if(res.success) withBusinessExitReview(state,res.state,'career change',getJobById(catalog,jobId)?.title??'New career',finish);
      else finish();
    },
    [state, catalog, commitState, showFeedback, triggerBurstFromDiff,withBusinessExitReview]
  );

  const handlePromote = useCallback(
    (targetJobId?: string, dilemmaChoiceId?: string) => {
      if (!state) return;
      const prevJob = getJobById(catalog, state.currentJobId);
      const res = promoteCharacter(state, catalog, targetJobId, dilemmaChoiceId);
      playDatapadTone(res.success ? 'promote' : 'alert');
      if (res.success) {
        const promotedJob = getJobById(catalog, res.state.currentJobId);
        triggerBurstFromDiff(state, res.state, {
          source: 'promotion',
          labelOverride: promotedJob
            ? `Tier ${promotedJob.rankTier} · ${promotedJob.title}`
            : undefined,
        });
        if (promotedJob && !res.state.pendingCareerMilestoneId) {
          const faction = getFactionById(catalog, res.state.factionId);
          setPendingPromotionShowcase({
            id: Date.now(),
            previousTitle: prevJob?.title ?? null,
            previousTier: prevJob?.rankTier ?? 0,
            newTitle: promotedJob.title,
            newTier: promotedJob.rankTier,
            salary: promotedJob.salary,
            salaryDelta: Math.max(0, promotedJob.salary - (prevJob?.salary ?? 0)),
            factionName: faction?.name ?? res.state.factionId,
            factionId: res.state.factionId,
            year: res.state.currentYear,
            category: promotedJob.rankLabel,
            forceRequired: Boolean(promotedJob.requirements?.force_sensitivity),
          });
        }
        commitState(res.state);
      }
      showFeedback(res.message);
    },
    [state, catalog, commitState, showFeedback, triggerBurstFromDiff]
  );

  const handleDismissPromotionOffer = useCallback(() => {
    if (!state || !state.pendingPromotionOffer) return;
    playDatapadTone('nav');
    commitState(deferPromotionReminder(state));
    showFeedback('Promotion reminder snoozed for three years. You can still promote in Current Role.');
  }, [state, commitState, showFeedback]);

  const handleResign = useCallback(() => {
    if (!state) return;
    const next = resignFromJob(state, catalog);
    if(next===state){showFeedback('Cannot resign right now.');return;}
    withBusinessExitReview(state,next,'resignation','Leave active employment',()=>{
      playDatapadTone('nav');
      commitState(next);
      const sale=state.businessEmpire&&!next.businessEmpire?quoteBusinessExit(state,catalog,'resignation'):null;
      showFeedback(sale ? businessExitMessage(sale) : 'Resigned from your current assignment.');
    });
  }, [state, catalog, commitState, showFeedback,withBusinessExitReview]);

  const handleRetire = useCallback(() => {
    if (!state) return;
    const res = retireFromCareer(state, catalog);
    const finish=()=>{
    if (res.success) {
      playDatapadTone('credits');
      const hof = saveHallOfFameEntry(
        buildHallOfFameEntry(res.state, catalog, getLegacyScore(res.state, catalog), 'retired')
      );
      setHallOfFameEntries(hof);
      commitState(res.state);
    } else {
      playDatapadTone('alert');
    }
    showFeedback(res.message);
    };
    if(res.success) withBusinessExitReview(state,res.state,'retirement','Retire from active employment',finish);else finish();
  }, [state, catalog, commitState, showFeedback,withBusinessExitReview,setHallOfFameEntries]);

  const handleCommitExpansionState = useCallback(
    (next: CharacterState, message: string, tone: DatapadToneKind = 'tap') => {
      const before = latestStateRef.current?.legends?.active;
      const achieved = next.legends?.active?.goalAge != null && before?.goalAge == null;
      playDatapadTone(achieved ? 'victory' : tone);
      commitState(next);
      if (message) showFeedback(achieved ? message + ' · Living Legends goal complete' : message);
    },
    [commitState, showFeedback]
  );

  const handleEndRetirement = useCallback(() => {
    if (!state) return;
    playDatapadTone('confirm');
    const next = endRetirement(state);
    commitState(next);
    showFeedback('Returned to active duty — retirement pension suspended.');
  }, [state, commitState, showFeedback]);

  useEffect(() => {
    if (!rallyCelebration) return;
    const timer = window.setTimeout(() => {
      setRallyCelebration((prev) =>
        prev && prev.burstId === rallyCelebration.burstId ? null : prev
      );
    }, 3200);
    return () => window.clearTimeout(timer);
  }, [rallyCelebration]);

  const handlePoliticalAction = useCallback(
    (actionId: PoliticalActionId, billId?: string) => {
      if (!state) return;
      const res = performPoliticalAction(state, actionId, catalog, Math.random, billId);
      if (res.outcome === 'blocked') {
        playDatapadTone('alert');
        showFeedback(res.message);
        return;
      }
      playDatapadTone(
        actionId === 'vote_no_confidence'
          ? res.outcome === 'success'
            ? 'victory'
            : 'hazard'
          : actionId === 'draft_legislation'
            ? res.outcome === 'success'
              ? 'victory'
              : 'alert'
            : res.outcome === 'success'
              ? 'promote'
              : 'alert'
      );
      commitState(res.state);
      showFeedback(res.message);
    },
    [state, catalog, commitState, showFeedback]
  );

  const handleDeclareCandidacy = useCallback(
    (tierId: ElectionTierId, plankIds: string[]) => {
      if (!state) return;
      const res = declareCandidacy(state, tierId, plankIds, catalog);
      if (!res.success) {
        playDatapadTone('alert');
        showFeedback(res.message);
        return;
      }
      playDatapadTone('confirm');
      commitState(res.state);
      showFeedback(res.message);
    },
    [state, catalog, commitState, showFeedback]
  );

  const handleCampaignAction = useCallback(
    (actionId: ElectionCampaignActionId) => {
      if (!state) return;
      const res = runCampaignAction(state, actionId, catalog);
      if (!res.success) {
        playDatapadTone('alert');
        showFeedback(res.message);
        return;
      }
      if (actionId === 'rally') {
        playDatapadTone('victory');
        const campaignFactionId =
          state.electionState?.activeCampaign?.factionId ?? state.factionId;
        const factionAccent =
          getFactionById(catalog, campaignFactionId)?.accentColor ?? '#4EA8DE';
        rallyBurstSeqRef.current += 1;
        setRallyCelebration({
          burstId: rallyBurstSeqRef.current,
          pollGain: res.pollGain ?? 6,
          actionLabel: res.actionLabel ?? 'Planetary Rally',
          factionColor: factionAccent,
          applausePhrases: getRallyApplausePhrases(campaignFactionId, catalog),
        });
      } else {
        playDatapadTone('confirm');
      }
      commitState(res.state);
      showFeedback(res.message);
    },
    [state, catalog, commitState, showFeedback]
  );

  const handleWithdrawCampaign = useCallback(() => {
    if (!state) return;
    const res = withdrawFromCampaign(state, catalog);
    if (!res.success) {
      playDatapadTone('alert');
      showFeedback(res.message);
      return;
    }
    playDatapadTone('nav');
    commitState(res.state);
    showFeedback(res.message);
  }, [state, catalog, commitState, showFeedback]);

  const handleCallElectionVote = useCallback(() => {
    if (!state) return;
    const res = resolveElectionDay(state, catalog);
    if (!res.resolution) return;
    playDatapadTone(res.won ? 'victory' : 'alert');
    commitState(res.state);
  }, [state, catalog, commitState]);

  const handleDismissElectionResolution = useCallback(() => {
    if (!state) return;
    playDatapadTone('nav');
    const next = dismissPendingElectionResolution(state);
    commitState(next);
  }, [state, commitState]);

  const handleExecuteDirective = useCallback(
    (directiveId: GalacticDirectiveId, options?: GalacticDirectiveExecutionOptions) => {
      if (!state) return;
      const res = executeGalacticDirective(state, directiveId, catalog, Math.random, options);
      if (res.outcome === 'blocked') {
        playDatapadTone('alert');
        showFeedback(res.message);
        return;
      }
      playDatapadTone(
        directiveId === 'diverge_timeline'
          ? 'hyperspace'
          : res.outcome === 'success'
            ? directiveId === 'supreme_decree' ||
              directiveId === 'theater_offensive' ||
              directiveId === 'commission_superproject'
              ? 'victory'
              : 'promote'
            : 'hazard'
      );
      triggerBurstFromDiff(state, res.state, {
        source: directiveId === 'diverge_timeline' ? 'transition' : 'directive',
        passed: res.outcome === 'success',
      });
      commitState(res.state);
      showFeedback(res.message);
    },
    [state, catalog, commitState, showFeedback, triggerBurstFromDiff]
  );

  const handleExecuteJobOperation = useCallback(
    (operationId: string) => {
      if (!state) return;
      const res = executeJobOperation(state, operationId, catalog);
      if (!res.success) {
        playDatapadTone('alert');
        showFeedback(res.message);
        return;
      }
      playDatapadTone(res.passed ? 'promote' : 'hazard');
      triggerBurstFromDiff(state, res.state, {
        source: 'operation',
        passed: res.passed,
      });
      commitState(res.state);
      showFeedback(res.message);
    },
    [state, catalog, commitState, showFeedback, triggerBurstFromDiff]
  );

  const handleDefect = useCallback(
    (ticket:AllegianceTicket,choice:AllegianceReviewChoice) => {
      const before=latestStateRef.current;
      if(!before)return;
      const res=resolveAllegianceReview(before,catalog,ticket,choice);
      if(res.success){
        if(res.state.factionId!==before.factionId)setActiveCinematicTransition(buildFactionDefectionTransition({prevState:before,nextState:res.state,targetFactionId:res.state.factionId,catalog,summaryMessage:res.message}));
        commitState(res.state);showFeedback(res.message);
      }else{playDatapadTone('alert');showFeedback(res.message);}
    },[catalog,latestStateRef,commitState,showFeedback,setActiveCinematicTransition]
  );

  return {
    pendingServiceExit,confirmServiceExit,dismissServiceExit,
    pendingBusinessExit,confirmBusinessExit,dismissBusinessExit,
    handleApplyJob,
    handlePromote,
    handleDismissPromotionOffer,
    handleResign,
    handleRetire,
    handleCommitExpansionState,
    handleEndRetirement,
    handlePoliticalAction,
    handleDeclareCandidacy,
    handleCampaignAction,
    handleWithdrawCampaign,
    handleCallElectionVote,
    handleDismissElectionResolution,
    handleExecuteDirective,
    handleExecuteJobOperation,
    handleDefect,
  };
}
