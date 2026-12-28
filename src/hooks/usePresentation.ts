import { conditions } from '../engine/immersion';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { GamePhase } from '../context/GameStateContext';
import {
  installGlobalActionSounds,
  isSoundMuted,
  playDatapadTone,
  setSoundMuted,
  subscribeSoundMute,
} from '../engine/sound';
import { installMusicAutoStart, setMusicContext } from '../engine/music';
import type { CharacterState } from '../engine/types';
import {
  isReduceMotionEnabled,
  setReduceMotionEnabled,
  subscribeReduceMotion,
  syncDocumentReduceMotion,
  refreshReduceMotion,
} from '../engine/motionPreferences';

/** Keep the document, user preferences and scene in sync across screen changes. */
export function usePresentation(
  phase: GamePhase, state: CharacterState | null, activeMinigame: { id: string } | null,
  restoreScrollForPosition: (position: number) => void,
) {
  const [muted, setMuted] = useState(() => isSoundMuted());
  const [reduceMotion, setReduceMotion] = useState(() => isReduceMotionEnabled());
  const prevPhaseRef = useRef<GamePhase | null>(null);
  useEffect(() => {
    document.body.dataset.state = phase;
    const prev = prevPhaseRef.current;
    prevPhaseRef.current = phase;
    if (prev === null || (phase !== 'paused' && prev !== 'paused' && prev !== phase)) {
      restoreScrollForPosition(0);
    }
  }, [phase, restoreScrollForPosition]);

  // Ensure every interactive button, toggle, filter, select, and slider produces audio
  // and keep Reduce Motion state synchronized with document root & canvas minigames
  useEffect(() => {
    setReduceMotion(syncDocumentReduceMotion());
    const cleanupSounds = installGlobalActionSounds();
    const cleanupMusic = installMusicAutoStart();
    const unsubscribeMute = subscribeSoundMute(setMuted);
    const unsubscribeMotion = subscribeReduceMotion(setReduceMotion);
    const motionQuery=window.matchMedia?.('(prefers-reduced-motion: reduce)');
    const onDeviceMotion=()=>refreshReduceMotion();
    motionQuery?.addEventListener('change',onDeviceMotion);
    return () => {
      cleanupSounds();
      cleanupMusic();
      unsubscribeMute();
      unsubscribeMotion();
      motionQuery?.removeEventListener('change',onDeviceMotion);
    };
  }, []);

  // Dynamically adapt Star Wars musical score to current game screen, era, faction, Force alignment, and crisis state
  useEffect(() => {
    if (phase === 'title' || !state) {
      setMusicContext({
        phase: 'title',
        eraId: undefined,
        factionId: undefined,
        forceSensitive: false,
        forceAlignment: 0,
        inCombatOrCrisis: false,
        inUnderworldOrCantina: false,
        criminalRecord: 0,
      });
      return;
    }
    const activeCrisis = Boolean(
      state.galacticState?.activeAlternateEra?.crisisCampaign &&
        state.galacticState.activeAlternateEra.crisisCampaign.status === 'active'
    );
    const inCombatMinigame = Boolean(
      activeMinigame &&
        (activeMinigame.id.includes('duel') ||
          activeMinigame.id.includes('trench') ||
          activeMinigame.id.includes('bounty'))
    );
    const inCantinaMinigame = Boolean(
      activeMinigame &&
        (activeMinigame.id.includes('sabacc') ||
          activeMinigame.id.includes('smuggl') ||
          activeMinigame.id.includes('slicing'))
    );
    const {sky,light}=conditions(state.currentPlanetId,state.currentYear);
    setMusicContext({
      phase,
      scene:{stage:'Surface',sky,light},
      eraId: state.eraId,
      factionId: state.factionId,
      planetId: state.currentPlanetId,
      forceSensitive: state.forceSensitive,
      forceAlignment: state.forceAlignment,
      inCombatOrCrisis: activeCrisis || inCombatMinigame,
      inUnderworldOrCantina: inCantinaMinigame,
      criminalRecord: state.criminalRecord,
      inquisitorScrutiny: state.forcePathState?.inquisitorScrutiny ?? 0,
      forceOrderTitle: state.forcePathState?.jediOrderTitle ?? null,
    });
  }, [
    phase,
    state?.eraId,
    state?.factionId,
    state?.currentPlanetId,
    state?.currentYear,
    state?.forceSensitive,
    state?.forceAlignment,
    state?.criminalRecord,
    state?.forcePathState?.inquisitorScrutiny,
    state?.forcePathState?.jediOrderTitle,
    state?.galacticState?.activeAlternateEra?.crisisCampaign?.status,
    activeMinigame,
  ]);
  const handleToggleMute = useCallback(() => {
    const next = !isSoundMuted();
    setSoundMuted(next);
    setMuted(next);
    if (!next) {
      playDatapadTone('nav');
    }
  }, []);

  const handleToggleReduceMotion = useCallback(() => {
    playDatapadTone('nav');
    const next = setReduceMotionEnabled(!isReduceMotionEnabled());
    setReduceMotion(next);
  }, []);

  return { muted, reduceMotion, handleToggleMute, handleToggleReduceMotion };
}
