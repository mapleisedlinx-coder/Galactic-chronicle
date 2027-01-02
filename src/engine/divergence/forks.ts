import {historicalApexGate} from '../governance/historicalAuthority';
import {spendActionPoint} from '../actionPoints';
import { clampRange as clamp } from '../limits';
import { AGE_GATES } from '../ageAndRoleGates';
import { makeMonotonicChronicleId } from '../chronicleIds';
import { GALACTIC_CANON_IMPACT_MIN_TIER, GALACTIC_SECTOR_IMPACT_MIN_TIER } from '../livingHistory';
import type {
  CharacterState,
  DivergenceForkChoice,
  DivergenceThreadId,
  GameCatalog,
  HoloNetNewsItem,
  ReactiveDivergenceRipple,
} from '../types';
import {
  getThreadMeta,
  deriveThreadStage,
  deriveBranchTitle,
  getEffectiveDivergenceRankTier,
  ensureReactiveDivergenceState,
} from './threads';
import { latestCatalyst,threadExistsInEra } from './context';
import {apexMandate,mandateWorlds,mandateImmediate,mandateYearEffects,mandateLocalImpact,rippleMandate} from './apex';
import {ensureGalacticTimelineState} from '../governance/timeline';
import { spawnDivergenceSplinter } from './splinters';

export function previewReactiveApexFork(state:CharacterState,catalog:GameCatalog,threadId:DivergenceThreadId,forkChoice:DivergenceForkChoice){
  const rank=getEffectiveDivergenceRankTier(state,catalog),mandate=apexMandate(rank);
  if(!mandate)return null;
  const current=ensureReactiveDivergenceState(state),target=current.threads.find(t=>t.id===threadId),meta=getThreadMeta(threadId);
  const catalyst=latestCatalyst(current.inputLog,threadId);
  const worldIds=mandateWorlds(state,catalog,catalyst?.planetId??state.currentPlanetId,rank);
  const fee=mandate.fee*(forkChoice==='fracture_open'?2:forkChoice==='shadow_compromise'?1.5:1);
  const actionCost=state.sandboxRules?.unlimitedActions?0:1;
  const active=current.ripples.find(r=>r.threadId===threadId&&r.active!==false&&rippleMandate(r));
  const cooldown=active?rippleMandate(active)!.cooldown:0;
  const again=active?active.enactedYear+cooldown:null;
  let blocked:string|null=null;
  if(!state.alive||state.prison||state.age<AGE_GATES.SENATE_FLOOR_POLITICS)blocked='No active adult authority.';
  else if(historicalApexGate(state,catalog).lock)blocked=historicalApexGate(state,catalog).lock!;
  else if(!worldIds.length)blocked='No actual polity-controlled or contested region supports this mandate.';
  else if(!target||!threadExistsInEra(threadId,state.eraId))blocked='Thread unavailable in this era.';
  else if(target.progress<65)blocked='Requires 65% causal pressure.';
  else if(target.forkChoice===forkChoice)blocked='Already settled in this direction.';
  else if(target.forkYear===state.currentYear||current.ripples.some(r=>r.actorId===state.id&&r.enactedYear===state.currentYear&&rippleMandate(r)))blocked='One apex mandate per year.';
  else if(again!==null&&state.currentYear<again)blocked='Settlement cooling-off: '+(again-state.currentYear)+' years remaining.';
  else if(state.sandboxRules?.history==='fixed'&&forkChoice!=='stabilize_canon')blocked='Fixed history protects canon.';
  else if(state.credits<fee)blocked='Insufficient implementation budget.';
  else if(state.actionsRemaining<actionCost)blocked='Requires 1 Action Point.';
  const immediate=mandateImmediate({...state,galacticState:ensureGalacticTimelineState(state,catalog)},rank,forkChoice,threadId);
  const yearly=mandateYearEffects(rank,forkChoice,threadId);
  const local=mandateLocalImpact(threadId,forkChoice,meta.category,mandate.scale);
  const counterBase=forkChoice==='fracture_open'?22:forkChoice==='shadow_compromise'?12:-15;
  const counter=current.threads.find(t=>t.id===meta.counterThreadId)?.counterPressure??0;
  const counterDelta=clamp(counter+counterBase+Math.sign(counterBase)*(rank-14)*3,0,100)-counter;
  const divBase=forkChoice==='fracture_open'?16:forkChoice==='shadow_compromise'?10:-8;
  const indexDelta=clamp(current.divergenceIndex+divBase+Math.sign(divBase)*(rank-14)*3,0,100)-current.divergenceIndex;
  return {rank,label:mandate.label,years:mandate.years,cooldown:mandate.cooldown,worldIds,fee,actionCost,blocked,immediate,yearly,local,counterDelta,indexDelta,localEnabled:state.sandboxRules?.history!=='fixed'&&state.sandboxRules?.challenge==null};
}

export function enactReactiveDivergenceFork(
  state: CharacterState,
  catalog: GameCatalog,
  threadId: DivergenceThreadId,
  forkChoice: DivergenceForkChoice
): { state: CharacterState; success: boolean; message: string } {
  if (!state.alive) {
    return { state, success: false, message: 'Character is deceased.' };
  }
  if (state.prison) {
    return {
      state,
      success: false,
      message: `Cannot enact historical timeline forks while imprisoned at ${state.prison.facilityName || 'a detention facility'}.`,
    };
  }
  if (state.age < AGE_GATES.SENATE_FLOOR_POLITICS) {
    return {
      state,
      success: false,
      message: `Requires Age ${AGE_GATES.SENATE_FLOOR_POLITICS}+ to enact historical timeline forks (currently Age ${state.age}).`,
    };
  }
  if (
    state.sandboxRules?.history === 'fixed' &&
    (forkChoice === 'fracture_open' || forkChoice === 'shadow_compromise')
  ) {
    return {
      state,
      success: false,
      message: 'Historical timeline mode protects canon from fractures. Switch to Living or Divergent history to branch.',
    };
  }

  const rankTier = getEffectiveDivergenceRankTier(state, catalog);
  if (rankTier < GALACTIC_SECTOR_IMPACT_MIN_TIER) {
    return {
      state,
      success: false,
      message: `Personal Scope (Tier ${rankTier}): Requires Sector High Command Rank Tier ${GALACTIC_SECTOR_IMPACT_MIN_TIER}+ to stabilize sector threads, or Apex Tier ${GALACTIC_CANON_IMPACT_MIN_TIER}+ to fracture Galactic Canon.`,
    };
  }
  if (
    (forkChoice === 'fracture_open' || forkChoice === 'shadow_compromise') &&
    rankTier < GALACTIC_CANON_IMPACT_MIN_TIER
  ) {
    return {
      state,
      success: false,
      message: `Requires Apex Rank Tier ${GALACTIC_CANON_IMPACT_MIN_TIER}+ to permanently fracture Galactic Canon (Current: Tier ${rankTier}; Sector Command can enact Stabilize Canon).`,
    };
  }

  const current = ensureReactiveDivergenceState(state);
  const target = current.threads.find((t) => t.id === threadId && threadExistsInEra(t.id,state.eraId));
  if (!target) {
    return { state, success: false, message: 'Unknown divergence causal thread.' };
  }
  if (target.progress < 65) {
    return {
      state,
      success: false,
      message: `${target.label} needs at least 65% causal pressure before enacting a historical fork (currently ${target.progress}%).`,
    };
  }
  if(target.forkYear===state.currentYear) return {state,success:false,message:"That historical settlement was already made this year."};
  if (target.forkChoice === forkChoice) {
    return {
      state,
      success: false,
      message: `${target.label} is already locked into that historical fork.`,
    };
  }

  const apex=previewReactiveApexFork(state,catalog,threadId,forkChoice);
  if(apex?.blocked)return {state,success:false,message:apex.blocked};
  // The authority of a previously recorded apex settlement lasts even if the
  // player changes jobs; lower ranks cannot evade its cooling-off period.
  const previous=current.ripples.find(r=>r.threadId===threadId&&r.active!==false&&rippleMandate(r));
  if(previous&&state.currentYear-previous.enactedYear<rippleMandate(previous)!.cooldown)return {state,success:false,message:'This apex settlement is still in its cooling-off period.'};
  const paid=apex?spendActionPoint(state,'apex:divergence:fork',apex.actionCost):null;
  if(paid&&!paid.allowed)return {state,success:false,message:paid.message};
  const meta = getThreadMeta(threadId);
  const title =
    forkChoice === 'fracture_open'
      ? meta.fractureTitle
      : forkChoice === 'shadow_compromise'
        ? meta.compromiseTitle
        : meta.stabilizeTitle;
  const summary =
    forkChoice === 'fracture_open'
      ? meta.fractureSummary
      : forkChoice === 'shadow_compromise'
        ? meta.compromiseSummary
        : meta.stabilizeSummary;

  const catalyst=latestCatalyst(current.inputLog,threadId);
  const ripple: ReactiveDivergenceRipple = {
    id: apex?`rip_apex${rankTier}_${threadId}_${state.currentYear}_${current.ripples.length + 1}`:`rip_${threadId}_${state.currentYear}_${current.ripples.length + 1}`,
    threadId,
    forkChoice,
    title,
    summary:apex?`${summary} ${apex.label}: ${apex.worldIds.length} worlds; up to ${apex.years} years of economic and political effects.`:summary,
    ...(apex?{affectedPlanetIds:apex.worldIds}:{}),
    enactedYear: state.currentYear,
    enactedByGeneration: state.generation ?? 1,
    active: true,planetId:apex?(apex.worldIds[0]??undefined):catalyst?.planetId??state.currentPlanetId,actorPlanetId:state.currentPlanetId,eraId:state.eraId,actorId:state.id,actorName:state.name,actorFactionId:state.factionId,
    catalystId:catalyst?.id,catalystSummary:catalyst?.summary,
  };

  const counterBacklash =
    apex?.counterDelta??(forkChoice === 'fracture_open' ? 22 : forkChoice === 'shadow_compromise' ? 12 : -15);

  const nextThreads = current.threads.map((t) => {
    if (t.id === threadId) {
      const nextProg = forkChoice === 'stabilize_canon' ? Math.max(40, t.progress - 15) : 100;
      return {
        ...t,
        progress: nextProg,
        stage: deriveThreadStage(nextProg, forkChoice),
        forkChoice,
        forkYear: state.currentYear,
        keynoteShift: summary,
      };
    }
    if (t.id === meta.counterThreadId) {
      return {
        ...t,
        counterPressure: clamp((t.counterPressure ?? 0) + counterBacklash, 0, 100),
      };
    }
    return t;
  });

  const nextSplinters =
    forkChoice === 'fracture_open' || forkChoice === 'shadow_compromise'
      ? spawnDivergenceSplinter(state, catalog, {
          threadId,
          foundingCause: `${title}: ${summary}`,
          initialStrength: forkChoice === 'fracture_open' ? 68 : 52,
        })
      : (current.splinters ?? []).map(sp=>sp.linkedThreadId===threadId?{...sp,strength:Math.max(10,sp.strength-20),posture:'contested' as const}:sp);

  const divBoost = apex?.indexDelta??(forkChoice === 'fracture_open' ? 16 : forkChoice === 'shadow_compromise' ? 10 : -8);
  const nextDiv = clamp(current.divergenceIndex + divBoost, 0, 100);
  const nextRipples = [ripple, ...current.ripples.map(r=>r.threadId===threadId?{...r,active:false}:r)].slice(0, 36);
  const nextBranch = deriveBranchTitle(nextThreads, nextDiv, state);

  const era = catalog.eras.find((e) => e.id === state.eraId);
  const planet = catalog.planets.find((p) => p.id === ripple.planetId);
  const breakingNews: HoloNetNewsItem = {
    id: `hn_fork_${threadId}_${state.currentYear}`,
    year: state.currentYear,
    eraId: state.eraId,
    category: 'politics',
    headline: `TIMELINE FORK: ${title} (${state.name})`,
    summary: `${ripple.summary} [${era?.name ?? state.eraId}]`,
    bureau: `${planet?.name ?? state.homeworld} Chrono-Dispatch`,
    planetId: ripple.planetId??state.currentPlanetId,
    planetName: planet?.name ?? state.homeworld,
    relatedLoreId: threadId,
  };

  const initialGalacticState=apex?ensureGalacticTimelineState(state,catalog):state.galacticState;
  let nextGalacticState =
    initialGalacticState && (forkChoice === 'fracture_open' || forkChoice === 'shadow_compromise')
      ? {
          ...initialGalacticState,
          timelineMode: 'divergent' as const,
          divergenceCount: (initialGalacticState.divergenceCount ?? 0) + 1,
        }
      : initialGalacticState;
  if(apex&&nextGalacticState){
    nextGalacticState={...nextGalacticState,
      galacticStability:nextGalacticState.galacticStability+apex.immediate.stability,
      factionPowerBalance:apex.immediate.power===0?nextGalacticState.factionPowerBalance:{...nextGalacticState.factionPowerBalance,[state.factionId]:(nextGalacticState.factionPowerBalance[state.factionId]??0)+apex.immediate.power}};
  }
  const existingLoreMaster = state.localLoreMaster ?? {
    transcripts: [],
    chroniclePlateSeeds: [],
    lastConsultedYear: null,
  };

  const nextState: CharacterState = {
    ...(paid?.state??state),
    ...(apex?{credits:state.credits-apex.fee,galactic_heat:(state.galactic_heat??0)+apex.immediate.heat,factionRep:{...state.factionRep,[state.factionId]:(state.factionRep[state.factionId]??0)+apex.immediate.standing}}:{}),
    ...(nextGalacticState ? { galacticState: nextGalacticState } : {}),
    stats: {
      ...state.stats,
      morale: clamp(state.stats.morale + 6, 0, 100),
      charisma: clamp(state.stats.charisma + (forkChoice === 'stabilize_canon' ? 1 : 2), 0, 100),
    },
    divergenceEngine: {
      ...current,
      divergenceIndex: nextDiv,
      timelineBranchTitle: nextBranch,
      threads: nextThreads,
      ripples: nextRipples,
      splinters: nextSplinters,
    },
    localLoreMaster: {
      ...existingLoreMaster,
      chroniclePlateSeeds: [
        `FORK ENACTED: ${title} (${meta.label})`,
        ...existingLoreMaster.chroniclePlateSeeds,
      ].slice(0, 20),
    },
    holoNetNews: [breakingNews, ...(state.holoNetNews ?? [])].slice(0, 28),
    chronicle: [
      {
        id: makeMonotonicChronicleId('div_fork', state.currentYear, state.age, state.chronicle.length + 1),
        year: state.currentYear,
        age: state.age,
        type: 'milestone' as const,
        title: `Divergence Fork Enacted: ${title}`,
        body: `${ripple.summary}${apex?` · Implemented for ${apex.fee.toLocaleString()} cr; Stability ${apex.immediate.stability}, Heat ${apex.immediate.heat}, Faction Power ${apex.immediate.power}, Standing ${apex.immediate.standing}.`:''} (Causal Thread: ${meta.label} · Timeline Index ${nextDiv}%)`,
      },
      ...state.chronicle,
    ].slice(0, 150),
  };

  return {
    state: nextState,
    success: true,
    message: `Enacted "${title}" on ${meta.label}! Timeline Index is now ${nextDiv}%.${apex?` ${apex.label} reaches ${apex.worldIds.length} worlds for ${apex.years} years; implementation cost ${apex.fee.toLocaleString()} cr.`:''}`,
  };
}
