import { createCharacter, getJobById, loadGameState, saveGameState } from '../engine/engine';
import { useEffect, useRef } from 'react';
import { useGameState } from '../context/GameStateContext';
import { migrateLegacyTabId } from '../engine/navigation';
import type { PrimaryTabId } from '../engine/navigation';

export function useAutostart(resume: boolean, setActiveTab: (tab: PrimaryTabId) => void) {
  const { phase, ensureEraDataLoaded, setState, setSavedState, setPhase } = useGameState();
  const attempted = useRef(false);
  // Support ?autostart=1 query param for instant launch & automated verification
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (!resume && params.get('autostart') === '1' && phase === 'title' && !attempted.current) {
      attempted.current = true;
      const requestedAge = params.get('age') ? Number(params.get('age')) : undefined;
      const requestedFaction = params.get('faction') || undefined;
      const requestedJob = params.get('job') || undefined;
      const requestedCredits = params.get('credits') ? Number(params.get('credits')) : undefined;
      const requestedYear = params.get('year') ? Number(params.get('year')) : undefined;
      const requestedTabParam = params.get('tab');
      const requestedTab = requestedTabParam ? migrateLegacyTabId(requestedTabParam) : null;
      const existing = loadGameState();
      if (
        existing &&
        existing.alive &&
        !requestedAge &&
        !requestedFaction &&
        !requestedJob &&
        !requestedYear
      ) {
        void ensureEraDataLoaded(existing.eraId).then((hydrated) => {
          if (!hydrated) return;
          setState(existing);
          if (requestedTab) setActiveTab(requestedTab);
          setPhase('playing');
        });
      } else {
        const eraId = params.get('era') || 'clone_wars';
        void ensureEraDataLoaded(eraId).then((hydrated) => {
          if (!hydrated) return;
          let fresh = createCharacter(hydrated, {
            name: 'Kaelen Vey',
            eraId,
            factionId: requestedFaction,
            startingAge: requestedAge,
            forceSensitive: true,
          });
          if (requestedJob) {
            const jobDef = getJobById(hydrated, requestedJob);
            if (jobDef) {
              fresh = {
                ...fresh,
                currentJobId: jobDef.id,
                factionId: jobDef.faction,
                yearsInCurrentJob: 5,
                highestRankTier: Math.max(fresh.highestRankTier ?? 1, jobDef.rankTier),
                credits: requestedCredits ?? Math.max(fresh.credits, 150000),
                stats: {
                  health: 95,
                  morale: 95,
                  intellect: 92,
                  combat: 92,
                  charisma: 94,
                },
                forceLevel: 90,
                factionRep: {
                  ...fresh.factionRep,
                  [jobDef.faction]: 90,
                },
                careerHistory: [
                  {
                    jobId: jobDef.id,
                    title: jobDef.title,
                    factionId: jobDef.faction,
                    rankTier: jobDef.rankTier,
                    startYear: fresh.currentYear,
                    endYear: null,
                    yearsServed: 5,
                  },
                ],
              };
            }
          } else if (typeof requestedCredits === 'number') {
            fresh = { ...fresh, credits: requestedCredits };
          }
          if (typeof requestedYear === 'number') {
            fresh = { ...fresh, currentYear: requestedYear };
          }
          saveGameState(fresh);
          setSavedState(fresh);
          setState(fresh);
          if (requestedTab) setActiveTab(requestedTab);
          setPhase('playing');
        });
      }
    }
  }, [phase, ensureEraDataLoaded]);
}
