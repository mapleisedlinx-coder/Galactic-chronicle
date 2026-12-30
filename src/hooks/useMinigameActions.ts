import { arcade } from '../engine/arcade';
import { checkCrimeEligibility, checkFunMinigameEligibility, checkJobMinigameEligibility, getMinigamesForJob, getJobById } from '../engine/catalogIndex';
import { useCallback, useRef, useState } from 'react';
import { useGameState } from '../context/GameStateContext';
import {
  applyMinigameOutcome,
  attemptPrisonEscape,
  commitCrimeSidegig,
  servePrisonLabor,
} from '../engine/engine';
import { playDatapadTone } from '../engine/sound';
import type { CrimeSidegig, FunMinigameDef, JobMinigameDef } from '../engine/types';
import type { ActiveMinigameConfig } from '../components/MinigameModal';

export function useMinigameActions() {
  const { state, catalog, showFeedback, commitState, latestStateRef } = useGameState();

  const nonce=useRef(0);
  const completedNonce=useRef(0);
  const [activeMinigame, setActiveMinigame] = useState<ActiveMinigameConfig | null>(null);

  const handleLaunchFunMinigame = useCallback(
    (mg: FunMinigameDef) => {
      if (!state) return;
      const gate = checkFunMinigameEligibility(state, mg);
      if (!gate.eligible) {
        playDatapadTone('alert');
        showFeedback(gate.reasons[0] ?? 'Activity unavailable.');
        return;
      }
      playDatapadTone(
        mg.type === 'force_telekinesis'
          ? 'force'
          : mg.type === 'sabacc' || mg.type === 'cantina_pazaak'
            ? 'sabacc'
            : 'confirm'
      );
      setActiveMinigame({
        launch:{owner:state.id,year:state.currentYear,nonce:++nonce.current},
        mode: 'fun',
        id: mg.id,
        type: mg.type,
        title: mg.name,
        subtitle: mg.description,
      });
    },
    [state, showFeedback]
  );

  const handleLaunchJobMinigame = useCallback(
    (mg: JobMinigameDef) => {
      if (!state) return;
      const gate = checkJobMinigameEligibility(state, mg, catalog);
      if (!gate.eligible) {
        playDatapadTone('alert');
        showFeedback(gate.reasons[0] ?? 'Duty unavailable.');
        return;
      }
      const currentJob = getJobById(catalog, state.currentJobId);
      const canonical = currentJob && getMinigamesForJob(currentJob, catalog).find(item => item.id === mg.id && item.type === mg.type);
      if (!canonical) return;
      playDatapadTone('confirm');
      setActiveMinigame({
        launch:{owner:state.id,year:state.currentYear,jobId:state.currentJobId,nonce:++nonce.current},
        mode: 'job',
        id: canonical.id,
        type: canonical.type,
        title: canonical.title,
        subtitle: canonical.subtitle,
        scenario: canonical.scenario,
      });
    },
    [state, catalog, showFeedback]
  );

  const handleLaunchCrimeMinigame = useCallback((crime: CrimeSidegig) => {
    if (!state) return;
    const gate = checkCrimeEligibility(state, crime);
    if (!gate.eligible) {
      playDatapadTone('alert');
      showFeedback(gate.reasons[0] ?? 'Crime unavailable.');
      return;
    }
    playDatapadTone('crime');
    setActiveMinigame({
      launch:{owner:state.id,year:state.currentYear,nonce:++nonce.current},
      mode: 'crime',
      id: crime.id,
      type: crime.minigameType,
      title: crime.name + ' — ' + arcade[crime.minigameType].title,
      subtitle: 'Win for +24 heist skill (+30 on mastery); losing incurs a −10 skill adjustment.',
    });
  }, [state, showFeedback]);

  const handleLaunchEscapeSlice = useCallback(() => {
    if (!state?.prison) return;
    playDatapadTone('crime');
    setActiveMinigame({
      launch:{owner:state.id,year:state.currentYear,nonce:++nonce.current},
      mode: 'escape',
      id: 'escape_slice',
      type: 'slicer_override',
      title: `Breakout: ${state.prison.facilityName}`,
      subtitle: 'Repeat the two security light sequences in the correct order to drop the ray shields.',
    });
  }, [state]);

  const handleCompleteMinigame = useCallback(
    (result: { won: boolean; score: number }) => {
      const live=latestStateRef.current;
      if (!live || !activeMinigame) {
        setActiveMinigame(null);
        return;
      }
      const token=activeMinigame.launch;
      if(!token || token.owner!==live.id || token.year!==live.currentYear || (activeMinigame.mode==='job'&&token.jobId!==live.currentJobId) || (token.nonce??0)<=completedNonce.current){
        setActiveMinigame(null);showFeedback('This minigame no longer belongs to your current assignment or year.');return;
      }
      completedNonce.current=token.nonce??0;
      const res = applyMinigameOutcome(
        live,
        {
          launch:token,
          mode: activeMinigame.mode,
          id: activeMinigame.id,
          title: activeMinigame.title,
          won: result.won,
          score: result.score,
        },
        catalog
      );
      playDatapadTone(result.won && res.success ? 'victory' : !res.state.alive ? 'hazard' : 'alert');
      setActiveMinigame(null);
      commitState(res.state);
      showFeedback(res.message);
    },
    [latestStateRef, activeMinigame, catalog, commitState, showFeedback]
  );

  // Crime & Prison Direct Handlers
  const handleCommitCrimeQuick = useCallback(
    (crimeId: string) => {
      if (!state) return;
      const res = commitCrimeSidegig(state, crimeId, catalog, 0);
      playDatapadTone(res.success ? 'credits' : res.state.alive ? 'crime' : 'hazard');
      commitState(res.state);
      showFeedback(res.message);
    },
    [state, catalog, commitState, showFeedback]
  );

  const handleServePrisonLabor = useCallback(() => {
    if (!state) return;
    const res = servePrisonLabor(state, catalog);
    playDatapadTone(res.success ? 'train' : 'alert');
    if (res.success) {
      commitState(res.state);
    }
    showFeedback(res.message);
  }, [state, catalog, commitState, showFeedback]);

  const handleAttemptEscape = useCallback(
    (method: 'bribe' | 'riot') => {
      if (!state) return;
      const res = attemptPrisonEscape(state, method, catalog);
      playDatapadTone(res.success ? 'hyperspace' : res.state.alive ? 'hazard' : 'alert');
      commitState(res.state);
      showFeedback(res.message);
    },
    [state, catalog, commitState, showFeedback]
  );

  return {
    activeMinigame,
    setActiveMinigame,
    handleLaunchFunMinigame,
    handleLaunchJobMinigame,
    handleLaunchCrimeMinigame,
    handleLaunchEscapeSlice,
    handleCompleteMinigame,
    handleCommitCrimeQuick,
    handleServePrisonLabor,
    handleAttemptEscape,
  };
}
