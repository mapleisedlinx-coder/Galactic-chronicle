import React from 'react';
import { deckTheme, stationFor } from '../engine/flightDeck';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useGameState } from '../context/GameStateContext';
import { getJobById, getLegacyScore, resolveJobThemeProfile, studyLoreEntry } from '../engine/engine';
import { playDatapadTone, setPlanetaryAmbience, stopPlanetaryAmbience } from '../engine/sound';
import type { PlanetaryAmbienceBiome } from '../engine/sound';
import { getDatapadVisualMode } from '../engine/eventSignals';
import type { DatapadVisualMode } from '../engine/eventSignals';
import { resolveGalacticAtmosphere } from '../engine/visualAtmosphere';
import {
  applyGraphicsPrefsToDocument,
  buildEffectiveAtmosphere,
  loadGraphicsPrefs,
  resetGraphicsPrefs,
  saveGraphicsPrefs,
} from '../engine/graphicsPreferences';
import type { GraphicsPreferences } from '../engine/graphicsPreferences';

export function useGameTheme() {
  const { state, catalog, phase, activeEventSignal, showFeedback, commitState } = useGameState();

  const [graphicsPrefs, setGraphicsPrefs] = useState<GraphicsPreferences>(() => loadGraphicsPrefs());

  const currentJob = useMemo(
    () => (state ? getJobById(catalog, state.currentJobId) : undefined),
    [catalog, state]
  );

  const datapadMode: DatapadVisualMode = useMemo(
    () => (state ? getDatapadVisualMode(state, activeEventSignal, catalog) : 'normal'),
    [state, activeEventSignal, catalog]
  );

  const atmosphere = useMemo(
    () => (state ? resolveGalacticAtmosphere(state, catalog) : null),
    [state, catalog]
  );

  useEffect(() => {
    if (phase !== 'playing' || !atmosphere) {
      stopPlanetaryAmbience();
      return;
    }
    const label = (atmosphere.biomeName || '').toLowerCase();
    let biome: PlanetaryAmbienceBiome = 'bridge';
    if (label.includes('desert') || label.includes('dune') || label.includes('arid') || label.includes('tatooine')) {
      biome = 'desert';
    } else if (label.includes('ice') || label.includes('glacial') || label.includes('frost') || label.includes('hoth')) {
      biome = 'ice';
    } else if (label.includes('forest') || label.includes('jungle') || label.includes('swamp') || label.includes('meadow')) {
      biome = 'forest';
    } else if (label.includes('volcan') || label.includes('lava') || label.includes('forge') || label.includes('mustafar')) {
      biome = 'volcanic';
    } else if (label.includes('unknown') || label.includes('deep space') || label.includes('void') || label.includes('nebula')) {
      biome = 'unknown';
    } else if (label.includes('cantina') || label.includes('underworld') || label.includes('smuggl') || label.includes('shadow')) {
      biome = 'cantina';
    } else if (label.includes('core') || label.includes('ecumenopolis') || label.includes('city') || label.includes('metropolis')) {
      biome = 'core';
    }
    setPlanetaryAmbience(biome);
    return () => {
      stopPlanetaryAmbience();
    };
  }, [phase, atmosphere?.biomeName]);

  const station = state ? stationFor(state, currentJob) : 'free';
  const activeJobTheme = useMemo(() => {
    const base = resolveJobThemeProfile(state, catalog);
    return state ? deckTheme(base, station, state.factionId) : base;
  }, [state, catalog, station]);

  const effectiveJobTheme = graphicsPrefs.jobThemeEnabled ? activeJobTheme : null;

  const effectiveAtmosphere = useMemo(
    () =>
      atmosphere
        ? buildEffectiveAtmosphere(atmosphere, graphicsPrefs, effectiveJobTheme)
        : null,
    [atmosphere, graphicsPrefs, effectiveJobTheme]
  );

  useEffect(() => {
    applyGraphicsPrefsToDocument(graphicsPrefs, atmosphere, effectiveJobTheme);
  }, [graphicsPrefs, atmosphere, effectiveJobTheme]);

  const handleStudyLore = useCallback(
    (loreId: string) => {
      if (!state) return;
      const res = studyLoreEntry(state, loreId, catalog);
      playDatapadTone(res.success ? (res.newlyUnlockedPerks.length > 0 ? 'promote' : 'confirm') : 'alert');
      if (res.success) {
        commitState(res.state);
      }
      showFeedback(res.message);
    },
    [state, catalog, commitState, showFeedback]
  );

  const handleChangeGraphicsPrefs = useCallback(
    (patch: Partial<GraphicsPreferences>) => {
      setGraphicsPrefs((prev) => saveGraphicsPrefs({ ...prev, ...patch }));
    },
    []
  );

  const handleResetGraphicsPrefs = useCallback(() => {
    setGraphicsPrefs(resetGraphicsPrefs());
  }, []);

  const themeStyle = useMemo(
    () =>
      effectiveAtmosphere
        ? ({
            '--theme-accent': effectiveAtmosphere.accentHex,
            '--theme-accent-rgb': effectiveAtmosphere.accentRgb,
            '--theme-secondary': effectiveAtmosphere.secondaryHex,
            '--theme-secondary-rgb': effectiveAtmosphere.secondaryRgb,
          } as React.CSSProperties)
        : undefined,
    [effectiveAtmosphere]
  );

  const legacyScore = useMemo(
    () => (state ? getLegacyScore(state, catalog) : 0),
    [state, catalog]
  );

  return {
    graphicsPrefs,
    currentJob,
    station,
    datapadMode,
    atmosphere,
    activeJobTheme,
    effectiveJobTheme,
    effectiveAtmosphere,
    handleStudyLore,
    handleChangeGraphicsPrefs,
    handleResetGraphicsPrefs,
    themeStyle,
    legacyScore,
  };
}
