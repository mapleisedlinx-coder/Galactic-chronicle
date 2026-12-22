import { useCallback, useState } from 'react';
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
  const { state, catalog, showFeedback, commitState } = useGameState();

  const [activeMinigame, setActiveMinigame] = useState<ActiveMinigameConfig | null>(null);

  const handleLaunchFunMinigame = useCallback(
    (mg: FunMinigameDef) => {
      if ((mg.requiresForceSensitive || mg.type === 'lightsaber_duel') && state && !state.forceSensitive) {
        playDatapadTone('alert');
        showFeedback('Requires Force sensitivity to fight a lightsaber duel.');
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
      if (mg.type === 'lightsaber_duel' && state && !state.forceSensitive) {
        playDatapadTone('alert');
        showFeedback('Requires Force sensitivity to fight a lightsaber duel.');
        return;
      }
      playDatapadTone('confirm');
      setActiveMinigame({
        mode: 'job',
        id: mg.id,
        type: mg.type,
        title: mg.title,
        subtitle: mg.subtitle,
      });
    },
    [state, showFeedback]
  );

  const handleLaunchCrimeMinigame = useCallback((crime: CrimeSidegig) => {
    playDatapadTone('crime');
    setActiveMinigame({
      mode: 'crime',
      id: crime.id,
      type: crime.minigameType,
      title: crime.name,
      subtitle: 'Win this minigame for a +24 heist skill bonus!',
    });
  }, []);

  const handleLaunchEscapeSlice = useCallback(() => {
    if (!state?.prison) return;
    playDatapadTone('crime');
    setActiveMinigame({
      mode: 'escape',
      id: 'escape_slice',
      type: 'slicer_override',
      title: `Breakout: ${state.prison.facilityName}`,
      subtitle: 'Repeat the 4-node security cipher to drop the ray shields!',
    });
  }, [state?.prison]);

  const handleCompleteMinigame = useCallback(
    (result: { won: boolean; score: number }) => {
      if (!state || !activeMinigame) {
        setActiveMinigame(null);
        return;
      }
      const res = applyMinigameOutcome(
        state,
        {
          mode: activeMinigame.mode,
          id: activeMinigame.id,
          title: activeMinigame.title,
          won: result.won,
          score: result.score,
        },
        catalog
      );
      playDatapadTone(result.won ? 'victory' : !res.state.alive ? 'hazard' : 'alert');
      setActiveMinigame(null);
      commitState(res.state);
      showFeedback(res.message);
    },
    [state, activeMinigame, catalog, commitState, showFeedback]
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
