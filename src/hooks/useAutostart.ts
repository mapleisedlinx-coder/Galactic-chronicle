import { createCharacter, getJobById, loadGameState, saveGameStateDurable } from '../engine/engine';
import { useEffect, useRef } from 'react';
import { useGameState } from '../context/GameStateContext';
import {getActiveSaveSlotId,getDurableSlotRevision} from '../engine/saveSlots';
import { migrateLegacyTabId } from '../engine/navigation';
import type { PrimaryTabId } from '../engine/navigation';

export function useAutostart(resume: boolean, setActiveTab: (tab: PrimaryTabId) => void) {
  const { phase, ensureEraDataLoaded, setState, setSavedState, setPhase,saveInventoryStatus,updateReloadLocked,showFeedback } = useGameState();
  const attempted = useRef(false);
  // Support ?autostart=1 query param for instant launch & automated verification
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (!resume && params.get('autostart') === '1' && phase === 'title' && saveInventoryStatus==='ready'&&!updateReloadLocked&&!attempted.current) {
      attempted.current = true;
      const requestedAge = params.get('age') ? Number(params.get('age')) : undefined;
      const requestedFaction = params.get('faction') || undefined;
      const requestedJob = params.get('job') || undefined;
      const requestedCredits = params.get('credits') ? Number(params.get('credits')) : undefined;
      const requestedYear = params.get('year') ? Number(params.get('year')) : undefined;
      const requestedTabParam = params.get('tab');
      const requestedTab = requestedTabParam ? migrateLegacyTabId(requestedTabParam) : null;
      const slot=getActiveSaveSlotId(),revision=getDurableSlotRevision(slot),existing = loadGameState();
      if (
        existing &&
        existing.alive &&
        !requestedAge &&
        !requestedFaction &&
        !requestedJob &&
        requestedCredits===undefined &&
        !requestedYear
      ) {
        void ensureEraDataLoaded(existing.eraId).then((hydrated) => {
          if (!hydrated) return;
          if(getActiveSaveSlotId()!==slot||!setState(existing,revision))return;
          if (requestedTab) setActiveTab(requestedTab);
          setPhase('playing');
        });
      } else if(revision!==null||existing){
        showFeedback('The active save slot is occupied. Continue that life or choose an empty slot from the title.');
      } else {
        const eraId = params.get('era') || 'clone_wars';
        void ensureEraDataLoaded(eraId).then(async (hydrated) => {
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
          if(getActiveSaveSlotId()!==slot||getDurableSlotRevision(slot)!==revision)return;
          const committed=await saveGameStateDurable(fresh,slot,true,revision);
          if(!committed.success||!setState(fresh,committed.revision)){showFeedback(committed.error??'Automatic start could not be safely saved. No existing life was replaced.');return;}
          setSavedState(fresh);
          if (requestedTab) setActiveTab(requestedTab);
          setPhase('playing');
        });
      }
    }
  }, [phase,ensureEraDataLoaded,saveInventoryStatus,updateReloadLocked,resume,setState,setSavedState,setPhase,showFeedback,setActiveTab]);
}
