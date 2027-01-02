import {lifeDecisionBusy} from '../lifeAvailability';
import {historicalApexGate} from '../governance/historicalAuthority';
import {actualCareerStation} from '../careerNetwork';
import {lifeDecisionBusy} from '../lifeAvailability';
import {getTierAuthorityProfile} from '../governance/authority';
import {spendActionPoint} from '../actionPoints';
import {apexMandate} from './apex';
import { clampRange as clamp } from '../limits';
import { AGE_GATES } from '../ageAndRoleGates';
import { makeMonotonicChronicleId } from '../chronicleIds';
import { GALACTIC_SECTOR_IMPACT_MIN_TIER } from '../livingHistory';
import type {
  CharacterState,
  DivergenceCausalThread,
  DivergenceInputSource,
  DivergenceRegionalCompact,
  DivergenceThreadId,
  GameCatalog,
  HoloNetNewsItem,
  ReactiveDivergenceState,
} from '../types';
import {
  PERSONAL_THREAD_PRESSURE_CAP,
  REGIONAL_INFLUENCE_MIN_TIER,
  REGIONAL_THREAD_PRESSURE_CAP,
  DIVERGENCE_THREAD_META,
  getThreadMeta,
  deriveThreadStage,
  deriveBranchTitle,
  getEffectiveDivergenceRankTier,
  ensureReactiveDivergenceState,
} from './threads';
import { threadExistsInEra } from './context';
import { resolveValidSplinterHomeworld, spawnDivergenceSplinter } from './splinters';

export type GameplayDivergenceSignal =
  | {
      kind: 'election_win';
      officeTitle: string;
      tierNumber: number;
      regimeMode: string;
    }
  | {
      kind: 'legislation_enacted';
      lawTitle: string;
      lawKey?: string;
    }
  | {
      kind: 'conquest_victory';
      planetName: string;
      attackerFactionId: string;
    }
  | {
      kind: 'heist_complete';
      heistTitle: string;
      targetSyndicate: string;
      payout: number;
    }
  | {
      kind: 'darksaber_claimed';
    }
  | {
      kind: 'mandalorian_clan_rallied';
      clanName: string;
    }
  | {
      kind: 'force_milestone';
      actionLabel: string;
      alignmentTilt?: 'light' | 'dark' | 'neutral';
    }
  | {
      kind: 'career_milestone';
      title: string;
      rankTier: number;
      isPromotion?: boolean;
    }
  | {
      kind: 'story_event_choice';
      eventTitle: string;
      choiceLabel: string;
      category: string;
    };

export function inferDivergenceThreadForText(
  text: string,
  state: CharacterState
): DivergenceThreadId {
  const lower = text.toLowerCase();
  let bestId: DivergenceThreadId | null = null;
  let bestScore = 0;

  for (const meta of DIVERGENCE_THREAD_META) {
    let score = 0;
    for (const kw of meta.keywords) {
      if (lower.includes(kw.toLowerCase())) {
        score += kw.length >= 6 ? 2 : 1;
      }
    }
    if (score > bestScore) {
      bestScore = score;
      bestId = meta.id;
    }
  }
  if (bestId && bestScore >= 2) return bestId;

  // Fallback to current faction/alignment current
  if (state.factionId === 'jedi_order') return 'order_survival';
  if (state.factionId === 'sith_empire') return 'sith_ascendancy';
  if (state.factionId === 'mandalorians') return 'beskar_ascendancy';
  if (state.factionId === 'chiss_ascendancy') return 'unknown_regions';
  if (state.factionId === 'corporate_sector_authority') return 'corporate_hegemony';
  if (state.factionId === 'cis_separatists') return 'droid_liberation';
  if (state.factionId === 'galactic_empire' || state.factionId === 'first_order') {
    return state.eraId === 'new_republic' || state.eraId === 'rise_of_first_order' || state.eraId === 'legacy_era'
      ? 'warlord_splinter_factions'
      : 'imperial_doctrine';
  }
  if (
    state.factionId === 'hutt_cartel' ||
    state.factionId === 'crimson_dawn' ||
    state.factionId === 'pyke_syndicate' ||
    state.factionId === 'black_sun'
  ) {
    return 'syndicate_dominance';
  }
  if (state.factionId === 'bounty_hunters_guild') return 'fringe_corsair_armadas';
  if (state.factionId === 'galactic_republic' || state.factionId === 'new_republic') {
    return 'diplomatic_reform';
  }
  if (state.factionId === 'rebel_alliance' || state.factionId === 'resistance') {
    return 'rim_independence';
  }
  return state.forceSensitive ? 'force_mysticism' : 'rim_independence';
}

export function recordGameplayDivergenceSignal(
  state: CharacterState,
  signal: GameplayDivergenceSignal,
  catalog?: GameCatalog | null
): CharacterState {
  if (!state.alive || state.prison) return state;

  switch (signal.kind) {
    case 'election_win': {
      let threadId: DivergenceThreadId = 'diplomatic_reform';
      let secondaryThreadId: DivergenceThreadId | null = 'rim_independence';
      if (signal.regimeMode === 'authoritarian_lobbying') {
        threadId = 'imperial_doctrine';
        secondaryThreadId = 'warlord_splinter_factions';
      } else if (signal.regimeMode === 'syndicate_patronage') {
        threadId = 'syndicate_dominance';
        secondaryThreadId = 'corporate_hegemony';
      } else if (signal.regimeMode === 'council_convocation') {
        threadId =
          state.factionId === 'sith_empire'
            ? 'sith_ascendancy'
            : state.factionId === 'mandalorians'
              ? 'beskar_ascendancy'
              : 'order_survival';
        secondaryThreadId = 'force_mysticism';
      }
      const pressureDelta = clamp(8 + signal.tierNumber * 3, 10, 26);
      const divergenceDelta = clamp(2 + signal.tierNumber, 3, 9);
      return recordDivergenceInput(
        state,
        {
          source: 'election',
          threadId,
          secondaryThreadId,
          pressureDelta,
          divergenceDelta,
          summary: `Won Tier ${signal.tierNumber} election as ${signal.officeTitle}.`,
        },
        catalog
      );
    }

    case 'legislation_enacted': {
      const lower = `${signal.lawTitle} ${signal.lawKey ?? ''}`.toLowerCase();
      let threadId: DivergenceThreadId = 'diplomatic_reform';
      let secondaryThreadId: DivergenceThreadId | null = null;
      if (lower.includes('clone') || lower.includes('veteran') || lower.includes('emancipat')) {
        threadId = 'clone_emancipation';
        secondaryThreadId = 'diplomatic_reform';
      } else if (lower.includes('droid') || lower.includes('automaton')) {
        threadId = 'droid_liberation';
        secondaryThreadId = 'corporate_hegemony';
      } else if (
        lower.includes('security') ||
        lower.includes('emergency') ||
        lower.includes('defense') ||
        lower.includes('military') ||
        lower.includes('naval') ||
        lower.includes('central')
      ) {
        threadId = 'imperial_doctrine';
        secondaryThreadId = 'diplomatic_reform';
      } else if (
        lower.includes('trade') ||
        lower.includes('tariff') ||
        lower.includes('bank') ||
        lower.includes('guild') ||
        lower.includes('commerce') ||
        lower.includes('tax')
      ) {
        threadId = 'corporate_hegemony';
        secondaryThreadId = 'diplomatic_reform';
      } else if (lower.includes('rim') || lower.includes('frontier') || lower.includes('autonom')) {
        threadId = 'rim_independence';
        secondaryThreadId = 'diplomatic_reform';
      } else if (lower.includes('jedi') || lower.includes('temple') || lower.includes('force')) {
        threadId = 'order_survival';
        secondaryThreadId = 'diplomatic_reform';
      }
      return recordDivergenceInput(
        state,
        {
          source: 'legislation',
          threadId,
          secondaryThreadId,
          pressureDelta: 12,
          divergenceDelta: 5,
          summary: `Enacted galactic statute: ${signal.lawTitle}.`,
        },
        catalog
      );
    }

    case 'conquest_victory': {
      let threadId: DivergenceThreadId = 'warlord_splinter_factions';
      let secondaryThreadId: DivergenceThreadId | null = 'rim_independence';
      if (signal.attackerFactionId === 'mandalorians') {
        threadId = 'beskar_ascendancy';
      } else if (
        signal.attackerFactionId === 'galactic_empire' ||
        signal.attackerFactionId === 'first_order'
      ) {
        threadId = 'imperial_doctrine';
      } else if (
        signal.attackerFactionId === 'rebel_alliance' ||
        signal.attackerFactionId === 'new_republic' ||
        signal.attackerFactionId === 'resistance'
      ) {
        threadId = 'rim_independence';
        secondaryThreadId = 'diplomatic_reform';
      } else if (
        signal.attackerFactionId === 'hutt_cartel' ||
        signal.attackerFactionId === 'black_sun' ||
        signal.attackerFactionId === 'crimson_dawn' ||
        signal.attackerFactionId === 'pyke_syndicate'
      ) {
        threadId = 'syndicate_dominance';
      } else if (signal.attackerFactionId === 'sith_empire') {
        threadId = 'sith_ascendancy';
      }
      return recordDivergenceInput(
        state,
        {
          source: 'conquest',
          threadId,
          secondaryThreadId,
          pressureDelta: 16,
          divergenceDelta: 7,
          summary: `Conquered ${signal.planetName}, shifting planetary control.`,
        },
        catalog
      );
    }

    case 'heist_complete':
      return recordDivergenceInput(
        state,
        {
          source: 'heist',
          threadId: 'syndicate_dominance',
          secondaryThreadId: 'fringe_corsair_armadas',
          pressureDelta: 12,
          divergenceDelta: 4,
          summary: `Executed "${signal.heistTitle}" against ${signal.targetSyndicate} (${signal.payout.toLocaleString()} cr).`,
        },
        catalog
      );

    case 'darksaber_claimed':
      return recordDivergenceInput(
        state,
        {
          source: 'career',
          threadId: 'beskar_ascendancy',
          secondaryThreadId: 'rim_independence',
          pressureDelta: 22,
          divergenceDelta: 9,
          summary: "Claimed the Darksaber in Trial by Combat as Mand'alor.",
        },
        catalog
      );

    case 'mandalorian_clan_rallied':
      return recordDivergenceInput(
        state,
        {
          source: 'career',
          threadId: 'beskar_ascendancy',
          secondaryThreadId: null,
          pressureDelta: 10,
          divergenceDelta: 4,
          summary: `Rallied ${signal.clanName} under the Mandalorian banner.`,
        },
        catalog
      );

    case 'force_milestone': {
      const tilt =
        signal.alignmentTilt ??
        (state.forceAlignment >= 20
          ? 'light'
          : state.forceAlignment <= -20
            ? 'dark'
            : 'neutral');
      const threadId: DivergenceThreadId =
        tilt === 'light'
          ? 'order_survival'
          : tilt === 'dark'
            ? 'sith_ascendancy'
            : 'force_mysticism';
      const secondaryThreadId: DivergenceThreadId =
        tilt === 'light'
          ? 'lost_jedi_archives'
          : tilt === 'dark'
            ? 'forbidden_sith_archives'
            : 'ancient_fringe_enclaves';
      return recordDivergenceInput(
        state,
        {
          source: 'force_trial',
          threadId,
          secondaryThreadId,
          pressureDelta: 11,
          divergenceDelta: 4,
          summary: `Force milestone achieved: ${signal.actionLabel}.`,
        },
        catalog
      );
    }

    case 'career_milestone': {
      if (signal.rankTier < 4 && !signal.isPromotion) return state;
      const threadId = inferDivergenceThreadForText(signal.title, state);
      const pressureDelta = signal.isPromotion
        ? clamp(5 + Math.floor(signal.rankTier / 2), 6, 14)
        : clamp(4 + Math.floor(signal.rankTier / 3), 5, 10);
      return recordDivergenceInput(
        state,
        {
          source: 'career',
          threadId,
          pressureDelta,
          divergenceDelta: signal.rankTier >= 8 ? 3 : 1,
          summary: signal.isPromotion
            ? `Promoted to Tier ${signal.rankTier}: ${signal.title}.`
            : `Completed high-stakes operation as ${signal.title}.`,
        },
        catalog
      );
    }

    case 'story_event_choice': {
      if (signal.category !== 'galactic' && signal.category !== 'faction') {
        return state;
      }
      if(/^(decline|refuse|ignore|walk away|stay neutral|leave|do nothing|pass|observe)\b/i.test(signal.choiceLabel))return state;
      const threadId = inferDivergenceThreadForText(
        `${signal.eventTitle} ${signal.choiceLabel}`,
        state
      );
      return recordDivergenceInput(
        state,
        {
          source: 'event',
          threadId,
          pressureDelta: 6,
          divergenceDelta: 2,
          summary: `Decision in "${signal.eventTitle}": ${signal.choiceLabel.slice(0, 90)}.`,
        },
        catalog
      );
    }
  }
}

export function recordDivergenceInput(
  state: CharacterState,
  input: {
    source: DivergenceInputSource;
    threadId: DivergenceThreadId;
    secondaryThreadId?: DivergenceThreadId | null;
    pressureDelta?: number;
    divergenceDelta?: number;
    summary: string;
    planetId?: string;
    factionId?: string;
  },
  catalog?: GameCatalog | null
): CharacterState {
  if (!state.alive) return state;
  if (input.source === 'lore_master' && (state.prison || state.age < AGE_GATES.CANTINA_RUMOR)) {
    return state;
  }

  const current = ensureReactiveDivergenceState(state);
  const rankTier = state.age < 18 ? 0 : getEffectiveDivergenceRankTier(state, catalog);
  const world = input.source === 'world_current' || input.source === 'age_pulse';
  const personal = rankTier < REGIONAL_INFLUENCE_MIN_TIER;
  const regional = rankTier < GALACTIC_SECTOR_IMPACT_MIN_TIER;
  if (!threadExistsInEra(input.threadId,state.eraId)) return state;
  if (!world && state.prison) return state;
  const rawPressure = clamp(Math.round(input.pressureDelta ?? 8), 1, 80);
  const pressure = world ? rawPressure : input.source === 'lore_master'
    ? Math.min(rawPressure,personal?8:regional?12:rawPressure) : rawPressure;
  const fixed=state.sandboxRules?.history==='fixed';
  const threadMaxCap = fixed ? REGIONAL_THREAD_PRESSURE_CAP : world?100:personal?PERSONAL_THREAD_PRESSURE_CAP:regional?REGIONAL_THREAD_PRESSURE_CAP:100;
  const secondaryId = input.secondaryThreadId && input.secondaryThreadId!==input.threadId && threadExistsInEra(input.secondaryThreadId,state.eraId)?input.secondaryThreadId:null;
  const actual = (id:DivergenceThreadId, delta:number) => {
    const prev=current.threads.find(t=>t.id===id)?.progress??0;
    return Math.max(0,Math.min(threadMaxCap-prev,delta));
  };
  const mainDelta=actual(input.threadId,pressure);
  const secondaryPressure=secondaryId&&(input.source!=='lore_master'||mainDelta>0)?actual(secondaryId,Math.max(2,Math.round(pressure*.45))):0;
  const rawDivDelta=clamp(Math.round(input.divergenceDelta??Math.max(1,Math.round(pressure*.4))),0,30);
  const divDelta = fixed||world||personal||mainDelta===0?0:regional?Math.min(2,rawDivDelta):rawDivDelta;
  const primaryMeta = getThreadMeta(input.threadId);
  const counterId = primaryMeta.counterThreadId;
  const shouldTriggerBacklash =
    !world &&
    input.source !== 'regional_maneuver' &&
    mainDelta >= 8 &&
    counterId !== input.threadId;
  const counterBacklash = shouldTriggerBacklash ? clamp(Math.round(pressure * 0.35), 2, 16) : 0;

  const nextThreads: DivergenceCausalThread[] = current.threads.map((t) => {
    if (t.id === input.threadId) {
      const nextProgress =
        threadMaxCap < 100
          ? Math.max(t.progress, Math.min(threadMaxCap, t.progress + mainDelta))
          : clamp(t.progress + mainDelta, 0, 100);
      return {
        ...t,
        progress: nextProgress,
        stage: deriveThreadStage(nextProgress, t.forkChoice),
        keynoteShift: mainDelta ? input.summary.slice(0, 180) : t.keynoteShift,
      };
    }
    if (secondaryId && t.id === secondaryId) {
      const nextProgress =
        threadMaxCap < 100
          ? Math.max(t.progress, Math.min(threadMaxCap, t.progress + secondaryPressure))
          : clamp(t.progress + secondaryPressure, 0, 100);
      return {
        ...t,
        progress: nextProgress,
        stage: deriveThreadStage(nextProgress, t.forkChoice),
        keynoteShift: secondaryPressure ? `Butterfly ripple from ${primaryMeta.label}: ${input.summary.slice(0, 130)}` : t.keynoteShift,
      };
    }
    if (counterBacklash > 0 && t.id === counterId) {
      return {
        ...t,
        counterPressure: clamp((t.counterPressure ?? 0) + counterBacklash, 0, 100),
      };
    }
    return t;
  });

  let baseSeq = (current.inputSequence??0)+1;
  const existingIds = new Set(current.inputLog.map(x=>x.id));
  while(existingIds.has(`divin_${state.currentYear}_${baseSeq}`)) baseSeq++;
  const provenance = {actor:world?'world' as const:'player' as const, actorName:world?undefined:state.name,actorId:world?undefined:state.id,
    planetId:input.planetId??(world?undefined:state.currentPlanetId), factionId:input.factionId??(world?undefined:state.factionId), eraId:state.eraId,generation:state.generation??1};
  const newEntries = [
    {
      id: `divin_${state.currentYear}_${baseSeq}`,
      year: state.currentYear,
      source: input.source,
      threadId: input.threadId,
      secondaryThreadId: secondaryId,
      pressureDelta: mainDelta,
      divergenceDelta: divDelta,
      ...provenance,
      summary: input.summary.slice(0, 220),
    },
  ];

  if (secondaryId && secondaryPressure) {
    newEntries.unshift({
      id: `divin_${state.currentYear}_${baseSeq}_sec`,
      year: state.currentYear,
      source: input.source,
      threadId: secondaryId,
      secondaryThreadId: input.threadId,
      pressureDelta: secondaryPressure,
      divergenceDelta: 0,
      ...provenance,
      summary: `Butterfly cascade: ${input.summary.slice(0, 180)}`,
    });
  }

  if(world && mainDelta===0 && secondaryPressure===0)return state;
  const nextDiv = clamp(current.divergenceIndex + divDelta, 0, 100);
  const nextBranch = deriveBranchTitle(nextThreads, nextDiv, state);

  const nextStateEngine: ReactiveDivergenceState = {
    ...current,
    divergenceIndex: nextDiv,
    timelineBranchTitle: nextBranch,
    threads: nextThreads,
    inputLog: [...newEntries, ...current.inputLog].slice(0, 96),
    inputSequence:baseSeq,
  };

  // Strict guard: only Tier 14+ (or an already-fractured canon/fork) may flip galacticState.timelineMode = 'divergent'
  const shouldBeDivergent = !fixed && (
    current.ripples.some((r) => r.forkChoice === 'fracture_open') ||
    (state.canonDivergences?.length ?? 0) > 0);

  const nextGalacticState =
    shouldBeDivergent && state.galacticState && state.galacticState.timelineMode !== 'divergent'
      ? {
          ...state.galacticState,
          timelineMode: 'divergent' as const,
          divergenceCount: Math.max(1, state.galacticState.divergenceCount ?? 0),
        }
      : state.galacticState;

  return {
    ...state,
    ...(nextGalacticState ? { galacticState: nextGalacticState } : {}),
    divergenceEngine: nextStateEngine,
  };
}

/** Exact read-only controls for the selected thread, shared with settlement. */
export function steerDivergenceLock(state:CharacterState,catalog:GameCatalog,threadId:DivergenceThreadId):string|undefined{
 if(!state.alive)return 'Character is deceased.';
 if(state.prison)return 'Cannot steer timeline currents while imprisoned.';
 if(state.age<AGE_GATES.SENATE_FLOOR_POLITICS)return 'Requires adult political age.';
 if(lifeDecisionBusy(state)||state.pendingProceduralEvent)return 'Resolve the current decision before steering.';
 const rank=getEffectiveDivergenceRankTier(state,catalog),apex=apexMandate(rank);
 if(rank<REGIONAL_INFLUENCE_MIN_TIER)return 'Requires Regional Influence (Tier '+REGIONAL_INFLUENCE_MIN_TIER+'+).';
 if(apex){const lock=historicalApexGate(state,catalog).lock;if(lock)return lock;}
 const current=ensureReactiveDivergenceState(state),unlimited=!!state.sandboxRules?.unlimitedActions;
 if((!unlimited||apex)&&current.lastManeuverYear===state.currentYear)return 'Already executed a timeline steering maneuver this year.';
 if(!unlimited&&state.actionsRemaining<1)return 'Requires 1 Action Point to steer a thread.';
 const target=current.threads.find(t=>t.id===threadId&&threadExistsInEra(t.id,state.eraId));
 if(!target)return 'Unknown causal thread.';
 const cap=rank>=GALACTIC_SECTOR_IMPACT_MIN_TIER?100:REGIONAL_THREAD_PRESSURE_CAP;
 if(target.progress>=cap&&(target.counterPressure??0)<=0)return target.label+' is already at your influence ceiling.';
}

export function steerDivergenceThread(
  state: CharacterState,
  catalog: GameCatalog,
  threadId: DivergenceThreadId
): { state: CharacterState; success: boolean; message: string } {
  const lock=steerDivergenceLock(state,catalog,threadId);if(lock)return {state,success:false,message:lock};
  if (state.age < AGE_GATES.SENATE_FLOOR_POLITICS) {
    return {
      state,
      success: false,
      message: `Requires Age ${AGE_GATES.SENATE_FLOOR_POLITICS}+ to steer timeline threads.`,
    };
  }
  const rankTier = getEffectiveDivergenceRankTier(state, catalog);
  if (rankTier < REGIONAL_INFLUENCE_MIN_TIER) {
    return {
      state,
      success: false,
      message: `Requires Regional Influence (Tier ${REGIONAL_INFLUENCE_MIN_TIER}+) to steer sector threads directly (Current: Tier ${rankTier}).`,
    };
  }

  const current = ensureReactiveDivergenceState(state);
  const unlimited = Boolean(state.sandboxRules?.unlimitedActions);
  const apex=apexMandate(rankTier);
  const apexLock=apex?historicalApexGate(state,catalog).lock:undefined;
  if(apexLock)return {state,success:false,message:apexLock};
  if ((!unlimited||apex) && current.lastManeuverYear === state.currentYear) {
    return {
      state,
      success: false,
      message: 'Already executed a timeline steering maneuver this year.',
    };
  }
  if (!unlimited && state.actionsRemaining < 1) {
    return { state, success: false, message: 'Requires 1 Action Point to steer a thread.' };
  }

  const meta = getThreadMeta(threadId);
  const cap = rankTier >= GALACTIC_SECTOR_IMPACT_MIN_TIER ? 100 : REGIONAL_THREAD_PRESSURE_CAP;
  const boost = apex?.steer??(rankTier >= GALACTIC_SECTOR_IMPACT_MIN_TIER ? 14 : 11);
  const divBoost = apex?.index??(rankTier >= GALACTIC_SECTOR_IMPACT_MIN_TIER ? 3 : 1);
  const secondary=apex&&rankTier>=17?DIVERGENCE_THREAD_META.find(m=>m.id!==threadId&&m.id!==meta.counterThreadId&&m.category===meta.category&&threadExistsInEra(m.id,state.eraId))?.id:null;

  const target = current.threads.find((t) => t.id === threadId && threadExistsInEra(t.id,state.eraId));
  if (!target) {
    return { state, success: false, message: 'Unknown causal thread.' };
  }
  if (target.progress >= cap && (target.counterPressure ?? 0) <= 0) {
    return {
      state,
      success: false,
      message: `${meta.label} is already at your ${rankTier >= GALACTIC_SECTOR_IMPACT_MIN_TIER ? 'maximum' : `Regional (${REGIONAL_THREAD_PRESSURE_CAP}%)`} ceiling.`,
    };
  }

  let next = recordDivergenceInput(
    state,
    {
      source: 'regional_maneuver',
      threadId,
      ...(secondary?{secondaryThreadId:secondary}:{}),
      pressureDelta: boost,
      divergenceDelta: divBoost,
      summary: apex?`Directed Tier ${rankTier} ${apex.label} leverage onto ${meta.label}.`:`Directed ${rankTier >= GALACTIC_SECTOR_IMPACT_MIN_TIER ? 'sector' : 'regional'} leverage onto ${meta.label}.`,
    },
    catalog
  );

  if(apex){
    const paid=spendActionPoint(next,'apex:divergence:steer',unlimited?0:1);
    if(!paid.allowed)return {state,success:false,message:paid.message};
    next=paid.state;
  }
  const nextDiv = ensureReactiveDivergenceState(next);
  const dampenedThreads = nextDiv.threads.map((t) =>
    t.id === threadId || t.id === meta.counterThreadId
      ? { ...t, counterPressure: clamp((t.counterPressure ?? 0) - (apex?.counter??10), 0, 100) }
      : t
  );

  next = {
    ...next,
    actionsRemaining: apex||unlimited ? next.actionsRemaining : Math.max(0, next.actionsRemaining - 1),
    divergenceEngine: {
      ...nextDiv,
      threads: dampenedThreads,
      lastManeuverYear: state.currentYear,
    },
  };

  const updatedThread = dampenedThreads.find((t) => t.id === threadId);
  return {
    state: next,
    success: true,
    message: `Steered ${meta.label} to ${updatedThread?.progress ?? target.progress}% and eased opposing counter-pressure.${apex?` Tier ${rankTier} mandate${secondary?' also influenced '+getThreadMeta(secondary).label:''}.`:''}`,
  };
}

/** One canonical lock shared by the actual action and visible control. */
export function regionalCompactLock(state:CharacterState,catalog:GameCatalog,threadId:DivergenceThreadId):string|null{
 if(lifeDecisionBusy(state)||state.pendingProceduralEvent||state.retirement||state.sandboxRules?.challenge!=null||state.sandboxRules?.history==='fixed')return 'Resolve current decisions; no active regional authority in this mode.';
 if(state.age<AGE_GATES.SENATE_FLOOR_POLITICS)return 'Requires an adult regional appointment.';
 const station=actualCareerStation(state,catalog),authority=getTierAuthorityProfile(state,catalog);
 if(!station||station.employer.planetId!==state.currentPlanetId||station.job.faction!==state.factionId||state.factionId==='independent_civilian'||station.job.civilianInstitution||authority.effectiveAuthorityTier<REGIONAL_INFLUENCE_MIN_TIER||getEffectiveDivergenceRankTier(state,catalog)<REGIONAL_INFLUENCE_MIN_TIER)return 'Requires an actual local faction appointment with regional authority (Tier 6+).';
 if(!catalog.planets.some(p=>p.id===state.currentPlanetId))return 'A documented local jurisdiction is required.';
 const current=ensureReactiveDivergenceState(state),target=current.threads.find(t=>t.id===threadId&&threadExistsInEra(t.id,state.eraId));
 if(!target)return 'Unknown causal thread in this era.';
 if(target.progress<50)return `${target.label} needs at least 50% pressure (currently ${target.progress}%).`;
 if(target.regionalCompactYear!=null||(current.regionalCompacts??[]).some(c=>c.threadId===threadId))return `A Regional Compact is already recorded on ${target.label}.`;
 if(!state.sandboxRules?.unlimitedActions&&state.actionsRemaining<1)return 'Requires 1 Action Point.';
 return null;
}
export function enactRegionalCompact(state:CharacterState,catalog:GameCatalog,threadId:DivergenceThreadId):{state:CharacterState;success:boolean;message:string}{
 const lock=regionalCompactLock(state,catalog,threadId);if(lock)return {state,success:false,message:lock};
 const paid=spendActionPoint(state,'divergence:regional-compact',1);if(!paid.allowed)return {state,success:false,message:paid.message};
 const current=ensureReactiveDivergenceState(state);
  const meta = getThreadMeta(threadId);
  const hw = resolveValidSplinterHomeworld([state.currentPlanetId], state, catalog);
  const compact: DivergenceRegionalCompact = {
    id: `cmp_${threadId}_${state.currentYear}`,
    threadId,
    title: `${hw.name} ${meta.label} Compact`,
    summary: `Regional coalition backing ${meta.label} on ${hw.name} (local standing sway; no private household dividend).`,
    enactedYear: state.currentYear,
    homeworldName: hw.name,
    annualDividend: 0,
    eraId:state.eraId,planetId:hw.id,
    active: true,
    ownerId:state.id,
  };

  const nextThreads = current.threads.map((t) =>
    t.id === threadId
      ? {
          ...t,
          regionalCompactYear: state.currentYear,
          keynoteShift: `Regional Compact signed on ${hw.name}: ${meta.compromiseTitle}`,
        }
      : t
  );

  const nextSplinters = spawnDivergenceSplinter(state, catalog, {
    threadId,
    foundingCause: `Regional Compact signed on ${hw.name} for ${meta.label}`,
    homeworldId:hw.id,
    posture: 'allied',
    initialStrength: 45,
  });

  const nextFactionRep =
    state.factionId !== 'independent_civilian'
      ? {
          ...state.factionRep,
          [state.factionId]: clamp((state.factionRep[state.factionId] ?? 0) + 4, -100, 100),
        }
      : state.factionRep;

  const newsItem: HoloNetNewsItem = {
    id: `hn_cmp_${threadId}_${state.currentYear}`,
    year: state.currentYear,
    eraId: state.eraId,
    category: 'politics',
    headline: `REGIONAL COMPACT: ${compact.title}`,
    summary: compact.summary,
    bureau: `${hw.name} Sector Wire`,
    planetId: hw.id,
    planetName: hw.name,
    relatedLoreId: threadId,
  };

  const nextState: CharacterState = {
    ...paid.state,
    factionRep: nextFactionRep,
    stats: {
      ...state.stats,
      morale: clamp(state.stats.morale + 4, 0, 100),
      charisma: clamp(state.stats.charisma + 1, 0, 100),
    },
    divergenceEngine: {
      ...current,
      divergenceIndex: clamp(current.divergenceIndex + 4, 0, 100),
      threads: nextThreads,
      regionalCompacts: [compact, ...(current.regionalCompacts ?? [])].slice(0, 12),
      splinters: nextSplinters,
      inputLog: [
        {
          id: `divin_cmp_${state.currentYear}_${current.inputLog.length + 1}`,
          year: state.currentYear,
          source: 'regional_maneuver' as const,
          threadId,
          pressureDelta: 6,
          divergenceDelta: 4,
          summary: compact.summary,planetId:hw.id,factionId:state.factionId,
        },
        ...current.inputLog,
      ].slice(0, 60),
    },
    holoNetNews: [newsItem, ...(state.holoNetNews ?? [])].slice(0, 28),
    chronicle: [
      {
        id: makeMonotonicChronicleId('div_cmp', state.currentYear, state.age, state.chronicle.length + 1),
        year: state.currentYear,
        age: state.age,
        type: 'milestone' as const,
        title: `Regional Compact Signed: ${compact.title}`,
        body: compact.summary,
      },
      ...state.chronicle,
    ].slice(0, 150),
  };

  return {
    state: nextState,
    success: true,
    message: `Signed ${compact.title}! (local allied network; no household dividend).`,
  };
}
