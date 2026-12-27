import { prependChronicle } from './chronicle/entries';
import { clampRange as clamp } from './limits';
import canonDivergenceJson from '../data/canon_divergence.json';
import { AGE_GATES } from './ageAndRoleGates';
import { makeMonotonicChronicleId } from './chronicleIds';
import {
  DIVERGENCE_THREAD_META,
  enactReactiveDivergenceFork,
  ensureReactiveDivergenceState,
  getEffectiveDivergenceRankTier,
  recordDivergenceInput,
  recordGameplayDivergenceSignal,
  spawnDivergenceSplinter,
} from './divergenceEngine';
import {
  GALACTIC_CANON_IMPACT_MIN_TIER,
  GALACTIC_SECTOR_IMPACT_MIN_TIER,
} from './livingHistory';
import type {
  CanonDivergenceFlashpointDef,
  CanonDivergenceRecord,
  CharacterState,
  DivergenceForkChoice,
  DivergenceThreadId,
  EventChoice,
  EventData,
  GameCatalog,
  HoloNetNewsItem,
} from './types';

export function resolveFlashpointThreadId(def: CanonDivergenceFlashpointDef): DivergenceThreadId {
  if (def.linkedThreadId) return def.linkedThreadId;
  switch (def.id) {
    case 'stop_order_66':
    case 'shatter_exegol_cult_early':
    case 'end_ruusan_reformation_early':
      return 'order_survival';
    case 'forge_sith_triumvirate_edict':
      return 'sith_ascendancy';
    case 'awaken_dathomir_mortis_covenant':
      return 'force_mysticism';
    case 'ratify_clone_emancipation_act':
      return 'clone_emancipation';
    case 'ignite_droid_sentience_charter':
      return 'droid_liberation';
    case 'establish_megacorp_directorate':
      return 'corporate_hegemony';
    case 'forge_chiss_unknown_regions_accord':
      return 'unknown_regions';
    case 'shadow_syndicate_supremacy':
      return 'syndicate_dominance';
    case 'unite_mandalore_beskar_pact':
      return 'beskar_ascendancy';
    case 'save_alderaan_fracture_tarkin':
    case 'hutt_rim_trade_federation':
    case 'preserve_taris_prevent_malak_bombardment':
      return 'rim_independence';
    case 'unseal_ossus_tython_vaults':
      return 'lost_jedi_archives';
    case 'reclaim_malachor_trayus_codex':
      return 'forbidden_sith_archives';
    case 'open_hapes_transitory_mists':
      return 'hapes_corellian_fringe';
    case 'unite_pentastar_shadow_warlords':
      return 'warlord_splinter_factions';
    case 'crown_fringe_corsair_armada':
      return 'fringe_corsair_armadas';
    case 'reactivate_gree_rakata_hypergates':
      return 'ancient_fringe_enclaves';
    case 'collapse_empire_early':
    case 'reform_old_republic_charter':
    default:
      return 'diplomatic_reform';
  }
}

const FLASHPOINTS: CanonDivergenceFlashpointDef[] = (
  canonDivergenceJson as unknown as { flashpoints: CanonDivergenceFlashpointDef[] }
).flashpoints;

export function getAllCanonFlashpoints(): CanonDivergenceFlashpointDef[] {
  return FLASHPOINTS;
}

export interface CanonFlashpointStatus {
  def: CanonDivergenceFlashpointDef;
  enacted: boolean;
  enactedRecord: CanonDivergenceRecord | null;
  eraMatches: boolean;
  eligible: boolean;
  unmetReasons: string[];
}

export function getCanonFlashpointsForCharacter(
  state: CharacterState,
  catalog?: GameCatalog | null
): CanonFlashpointStatus[] {
  const enactedList = state.canonDivergences ?? [];
  const enactedMap = new Map(enactedList.map((r) => [r.flashpointId, r]));
  const currentJob = catalog?.jobs.find((j) => j.id === state.currentJobId);
  const rankTier = Math.max(state.highestRankTier ?? 1, currentJob?.rankTier ?? 1);

  return FLASHPOINTS.map((def) => {
    const enactedRecord = enactedMap.get(def.id) ?? null;
    const enacted = Boolean(enactedRecord);
    const eraMatches = def.eraIds.includes(state.eraId);
    const unmetReasons: string[] = [];
    const requiredTier = Math.max(GALACTIC_CANON_IMPACT_MIN_TIER, def.minRankTier);

    if (state.sandboxRules?.history === 'fixed') unmetReasons.push('Historical mode protects this timeline.');
    if (!state.alive) unmetReasons.push('Character is deceased');
    if (state.prison) unmetReasons.push('Blocked while imprisoned');
    if (state.age < AGE_GATES.SENATE_FLOOR_POLITICS) {
      unmetReasons.push(`Requires Age ${AGE_GATES.SENATE_FLOOR_POLITICS}+ to alter galactic canon`);
    }
    if (!eraMatches) unmetReasons.push('Only active in its historical era window');
    if (rankTier < requiredTier) {
      unmetReasons.push(`Requires Apex Rank Tier ${requiredTier}+ to alter galactic canon (Current: Tier ${rankTier})`);
    }
    const statVal = state.stats[def.minStat.stat] ?? 0;
    if (statVal < def.minStat.threshold) {
      const label = def.minStat.stat[0].toUpperCase() + def.minStat.stat.slice(1);
      unmetReasons.push(`Requires ${label} ${def.minStat.threshold}+ (Current: ${statVal})`);
    }
    if (state.credits < def.costCredits) {
      unmetReasons.push(`Need ${def.costCredits.toLocaleString()} cr`);
    }

    return {
      def,
      enacted,
      enactedRecord,
      eraMatches,
      eligible: !enacted && unmetReasons.length === 0,
      unmetReasons,
    };
  }).sort((a, b) => {
    if (a.enacted !== b.enacted) return a.enacted ? -1 : 1;
    if (a.eligible !== b.eligible) return a.eligible ? -1 : 1;
    if (a.eraMatches !== b.eraMatches) return a.eraMatches ? -1 : 1;
    return a.def.minRankTier - b.def.minRankTier;
  });
}

export function triggerCanonDivergence(
  state: CharacterState,
  catalog: GameCatalog,
  flashpointId: string
): { state: CharacterState; success: boolean; message: string; record?: CanonDivergenceRecord } {
  const statuses = getCanonFlashpointsForCharacter(state, catalog);
  const target = statuses.find((s) => s.def.id === flashpointId);
  if (!target) {
    return { state, success: false, message: `Unknown canon flashpoint: ${flashpointId}` };
  }
  if (target.enacted) {
    return { state, success: false, message: `"${target.def.title}" has already rewritten galactic history.` };
  }
  if (!target.eligible) {
    return {
      state,
      success: false,
      message: target.unmetReasons[0] ?? 'Requirements not yet met.',
    };
  }

  const def = target.def;
  const currentJob = catalog.jobs.find((j) => j.id === state.currentJobId);
  const titleLabel = currentJob?.title ?? 'Galactic Figure';

  const filledHeadline = def.holoNetHeadline
    .replaceAll('{player}', state.name)
    .replaceAll('{title}', titleLabel);
  const filledSummary = def.holoNetSummary
    .replaceAll('{player}', state.name)
    .replaceAll('{title}', titleLabel);

  const record: CanonDivergenceRecord = {
    flashpointId: def.id,
    title: def.title,
    shortLabel: def.shortLabel,
    enactedYear: state.currentYear,
    enactedEraId: state.eraId,
    enactedByName: state.name,
    enactedByGeneration: state.generation ?? 1,
    annualCreditDividend: def.annualCreditDividend,
    butterflyEffects: [...def.butterflyEffects],
    holoNetBureau: def.holoNetBureau,
    holoNetHeadline: filledHeadline,
    holoNetSummary: filledSummary,
  };

  const nextRep: Record<string, number> = { ...state.factionRep };
  for (const [fid, delta] of Object.entries(def.repBonuses)) {
    nextRep[fid] = clamp((nextRep[fid] ?? 0) + delta, -100, 100);
  }

  const breakingNews: HoloNetNewsItem = {
    id: `hn_div_${def.id}_${state.currentYear}`,
    year: state.currentYear,
    eraId: state.eraId,
    category: 'politics',
    headline: filledHeadline,
    summary: filledSummary,
    bureau: def.holoNetBureau,
    planetId: state.currentPlanetId,
    planetName: state.homeworld,
    relatedLoreId: def.id,
  };

  const nextCredits = Math.max(0, state.credits - def.costCredits);
  const nextCanonDivergences = [record, ...(state.canonDivergences ?? [])];
  const nextGalacticState = state.galacticState
    ? {
        ...state.galacticState,
        timelineMode: 'divergent' as const,
        divergenceCount: Math.max(
          (state.galacticState.divergenceCount ?? 0) + 1,
          nextCanonDivergences.length
        ),
      }
    : undefined;

  let nextState: CharacterState = {
    ...state,
    credits: nextCredits,
    factionRep: nextRep,
    promotionMerit: clamp((state.promotionMerit ?? 0) + def.meritBonus, 0, 100),
    stats: {
      ...state.stats,
      morale: clamp(state.stats.morale + 10, 0, 100),
      charisma: clamp(state.stats.charisma + 2, 0, 100),
    },
    ...(nextGalacticState ? { galacticState: nextGalacticState } : {}),
    canonDivergences: nextCanonDivergences,
    holoNetNews: [breakingNews, ...(state.holoNetNews ?? [])].slice(0, 28),
    chronicle: prependChronicle({
        id: makeMonotonicChronicleId('diverge', state.currentYear, state.age, state.chronicle.length + 1),
        year: state.currentYear,
        age: state.age,
        type: 'milestone' as const,
        title: `Canon Rewritten: ${def.shortLabel}`,
        body: `${filledSummary} Permanent ripple: ${def.butterflyEffects[0]}. (+${def.annualCreditDividend.toLocaleString()} cr/yr timeline dividend, +${def.meritBonus} Duty Merit)`,
      }, state.chronicle),
  };

  const linkedThreadId = resolveFlashpointThreadId(def);
  nextState = recordDivergenceInput(
    nextState,
    {
      source: 'canon_flashpoint',
      threadId: linkedThreadId,
      pressureDelta: 18,
      divergenceDelta: 12,
      summary: filledHeadline,
    },
    catalog
  );

  const postDiv = ensureReactiveDivergenceState(nextState);
  const nextSplinters = spawnDivergenceSplinter(nextState, catalog, {
    threadId: linkedThreadId,
    sourceFlashpointId: def.id,
    foundingCause: `${def.shortLabel}: ${def.butterflyEffects[0] ?? def.summary}`,
    initialStrength: 72,
  });
  nextState = {
    ...nextState,
    divergenceEngine: {
      ...postDiv,
      splinters: nextSplinters,
    },
  };

  return {
    state: nextState,
    success: true,
    record,
    message: `Timeline fractured! "${def.shortLabel}" permanently altered galactic history across future eras.`,
  };
}

export function getCanonDivergenceBonusSummary(state: CharacterState): {
  count: number;
  annualDividend: number;
  smugglingYieldBonusPct: number;
  showdownCloutBonus: number;
  activeLabels: string[];
} {
  const list = state.canonDivergences ?? [];
  const annualDividend = list.reduce((sum, r) => sum + (r.annualCreditDividend ?? 0), 0);
  const hasShadowDirectorate = list.some((r) => r.flashpointId === 'shadow_syndicate_supremacy');
  const hasRimLeague = list.some((r) => r.flashpointId === 'hutt_rim_trade_federation');
  const smugglingYieldBonusPct = (hasShadowDirectorate ? 25 : 0) + (hasRimLeague ? 12 : 0);
  const showdownCloutBonus = Math.min(16, list.length * 4);
  return {
    count: list.length,
    annualDividend,
    smugglingYieldBonusPct,
    showdownCloutBonus,
    activeLabels: list.map((r) => r.shortLabel),
  };
}

export function advanceCanonDivergencesOnAgeUp(state: CharacterState): CharacterState {
  const bonus = getCanonDivergenceBonusSummary(state);
  if (bonus.count === 0 || bonus.annualDividend <= 0) return state;

  const nextCredits = state.credits + bonus.annualDividend;
  return {
    ...state,
    credits: nextCredits,
    peakCredits: Math.max(state.peakCredits, nextCredits),
  };
}

export function inheritCanonDivergencesForHeir(
  parentState: CharacterState
): CanonDivergenceRecord[] {
  return (parentState.canonDivergences ?? []).map((r) => ({ ...r, butterflyEffects: [...r.butterflyEffects] }));
}

const TURNING_POINT_COOLDOWN_YEARS = 4;

/**
 * Automatically checks whether an Era Canon Flashpoint or Critical (65%+) Causal Thread
 * should erupt as an organic Turning-Point Story Event during normal age-up play.
 * Players resolve forks directly inside regular story events—never needing to open
 * the Divergence modal to steer or rewrite history.
 */
export function evaluateAutomatedDivergenceTurningPointEvent(
  state: CharacterState,
  catalog: GameCatalog
): { event: EventData; stateWithCooldown: CharacterState } | null {
  if (!state.alive || state.prison || state.age < AGE_GATES.SENATE_FLOOR_POLITICS) {
    return null;
  }

  const divState = ensureReactiveDivergenceState(state);
  const prompted = divState.promptedTurningPointYears ?? {};
  const canPromptKey = (key: string) => {
    const lastYear = prompted[key];
    return typeof lastYear !== 'number' || state.currentYear - lastYear >= TURNING_POINT_COOLDOWN_YEARS;
  };

  // Priority 1: Eligible Era Canon Flashpoint Turning Point
  const statuses = getCanonFlashpointsForCharacter(state, catalog);
  const readyFlashpoint = statuses.find(
    (s) => s.eligible && s.eraMatches && canPromptKey(`fp:${s.def.id}`)
  );

  if (readyFlashpoint) {
    const def = readyFlashpoint.def;
    const threadId = resolveFlashpointThreadId(def);
    const linkedThread = divState.threads.find((t) => t.id === threadId);
    const era = catalog.eras.find((e) => e.id === state.eraId);
    const event: EventData = {
      id: `proc_div_flashpoint_${def.id}_${state.currentYear}`,
      title: `Canon Turning Point: ${def.shortLabel}`,
      prompt: `Your standing in ${era?.name ?? state.eraId} has placed you at the fulcrum of galactic history (${linkedThread ? `${linkedThread.label} at ${linkedThread.progress}%` : 'critical historical juncture'}). ${def.summary} Will you commit ${def.costCredits.toLocaleString()} cr to permanently rewrite canon, broker a shadow compromise, or hold the canonical line?`,
      category: 'galactic',
      eras: [state.eraId],
      minAge: AGE_GATES.SENATE_FLOOR_POLITICS,
      maxAge: 120,
      weight: 10,
      unique: false,
      choices: [
        {
          id: `div_fp_enact::${def.id}`,
          label: `Rewrite Galactic Canon: ${def.title} (-${def.costCredits.toLocaleString()} cr, +${def.annualCreditDividend.toLocaleString()} cr/yr)`,
          outcomeText: `You seized the turning point and enacted "${def.title}", permanently branching galactic history!`,
          effects: {},
        },
        {
          id: `div_fp_shadow::${def.id}`,
          label: `Broker a Shadow Compromise (+2,500 cr, Push ${linkedThread?.label ?? 'Timeline'} Momentum)`,
          outcomeText: `You worked behind closed doors to reshape ${def.shortLabel} without open upheaval (+2,500 cr, +18% timeline pressure).`,
          effects: {
            credits: 2500,
            intellect: 1,
          },
        },
        {
          id: `div_fp_canon::${def.id}`,
          label: 'Uphold Prime Canon (+3 Galactic Stability, +4 Morale)',
          outcomeText: `You held back from fracturing the established historical course, calming sector markets (+4 Morale, +3 Stability).`,
          effects: {
            morale: 4,
            charisma: 1,
          },
        },
      ],
    };

    return {
      event,
      stateWithCooldown: {
        ...state,
        divergenceEngine: {
          ...divState,
          promptedTurningPointYears: {
            ...prompted,
            [`fp:${def.id}`]: state.currentYear,
          },
        },
      },
    };
  }

  // Priority 2: Critical Causal Thread (65%+) Fork Turning Point for Sector/Apex leaders
  const rankTier = getEffectiveDivergenceRankTier(state, catalog);
  if (rankTier < GALACTIC_SECTOR_IMPACT_MIN_TIER) {
    return null;
  }

  const criticalThread = [...divState.threads]
    .filter(
      (t) =>
        t.progress >= 65 &&
        t.forkChoice === null &&
        canPromptKey(`th:${t.id}`)
    )
    .sort((a, b) => b.progress - a.progress)[0];

  if (!criticalThread) return null;

  const meta = DIVERGENCE_THREAD_META.find((m) => m.id === criticalThread.id);
  if (!meta) return null;

  const canFracture = rankTier >= GALACTIC_CANON_IMPACT_MIN_TIER;
  const choices: EventChoice[] = canFracture
    ? [
        {
          id: `div_fork_fracture::${criticalThread.id}`,
          label: `Fracture Canon: ${meta.fractureTitle}`,
          outcomeText: `${meta.fractureSummary}`,
          effects: {},
        },
        {
          id: `div_fork_compromise::${criticalThread.id}`,
          label: `Shadow Accord: ${meta.compromiseTitle}`,
          outcomeText: `${meta.compromiseSummary}`,
          effects: {},
        },
        {
          id: `div_fork_stabilize::${criticalThread.id}`,
          label: `Stabilize Canon: ${meta.stabilizeTitle}`,
          outcomeText: `${meta.stabilizeSummary}`,
          effects: {},
        },
      ]
    : [
        {
          id: `div_fork_stabilize::${criticalThread.id}`,
          label: `Stabilize Sector Canon: ${meta.stabilizeTitle}`,
          outcomeText: `${meta.stabilizeSummary}`,
          effects: {},
        },
        {
          id: `div_fork_defer::${criticalThread.id}`,
          label: 'Let Galactic Momentum Build Toward Tipping Point (+15% Pressure)',
          outcomeText: `You let ${meta.label} gather unchecked momentum across the sector (+15% causal pressure toward autonomous tipping point).`,
          effects: {
            intellect: 1,
          },
        },
      ];

  const event: EventData = {
    id: `proc_div_fork_${criticalThread.id}_${state.currentYear}`,
    title: `Timeline Turning Point: ${meta.label}`,
    prompt: `Accumulated events have pushed "${meta.label}" to ${criticalThread.progress}% causal pressure ("${criticalThread.keynoteShift}"). Sector leadership now turns to you to decide how this historical current breaks.`,
    category: 'galactic',
    eras: [state.eraId],
    minAge: AGE_GATES.SENATE_FLOOR_POLITICS,
    maxAge: 120,
    weight: 10,
    unique: false,
    choices,
  };

  return {
    event,
    stateWithCooldown: {
      ...state,
      divergenceEngine: {
        ...divState,
        promptedTurningPointYears: {
          ...prompted,
          [`th:${criticalThread.id}`]: state.currentYear,
        },
      },
    },
  };
}

/**
 * Post-choice hook called inside resolveEventChoice so Turning-Point Story Events
 * directly enact Canon Flashpoints, 3-Way Forks, Aftermath shifts, and organic
 * story-choice causal signals without ever needing the Divergence modal.
 */
export function applyAutomatedDivergenceEventChoice(
  state: CharacterState,
  event: EventData,
  choice: EventChoice,
  catalog: GameCatalog
): { state: CharacterState; overrideMessage?: string } {
  // 1. Era Canon Flashpoint Turning-Point choices
  if (choice.id.startsWith('div_fp_enact::')) {
    const flashpointId = choice.id.slice('div_fp_enact::'.length);
    const res = triggerCanonDivergence(state, catalog, flashpointId);
    if (res.success) {
      return { state: res.state, overrideMessage: res.message };
    }
    return { state, overrideMessage: res.message };
  }

  if (choice.id.startsWith('div_fp_shadow::')) {
    const flashpointId = choice.id.slice('div_fp_shadow::'.length);
    const def = FLASHPOINTS.find((f) => f.id === flashpointId);
    if (def) {
      const next = recordDivergenceInput(
        state,
        {
          source: 'event',
          threadId: resolveFlashpointThreadId(def),
          pressureDelta: 18,
          divergenceDelta: 6,
          summary: `Brokered shadow compromise during ${def.shortLabel}.`,
        },
        catalog
      );
      return { state: next };
    }
    return { state };
  }

  if (choice.id.startsWith('div_fp_canon::')) {
    const nextGalacticState = state.galacticState
      ? {
          ...state.galacticState,
          galacticStability: clamp(state.galacticState.galacticStability + 3, 0, 100),
        }
      : state.galacticState;
    return {
      state: {
        ...state,
        ...(nextGalacticState ? { galacticState: nextGalacticState } : {}),
      },
    };
  }

  // 2. Critical Causal Thread Fork Turning-Point choices
  if (
    choice.id.startsWith('div_fork_fracture::') ||
    choice.id.startsWith('div_fork_compromise::') ||
    choice.id.startsWith('div_fork_stabilize::')
  ) {
    const [prefix, threadIdRaw] = choice.id.split('::');
    const threadId = threadIdRaw as DivergenceThreadId;
    const forkChoice: DivergenceForkChoice =
      prefix === 'div_fork_fracture'
        ? 'fracture_open'
        : prefix === 'div_fork_compromise'
          ? 'shadow_compromise'
          : 'stabilize_canon';
    const res = enactReactiveDivergenceFork(state, catalog, threadId, forkChoice);
    if (res.success) {
      return { state: res.state, overrideMessage: res.message };
    }
    return { state, overrideMessage: res.message };
  }

  if (choice.id.startsWith('div_fork_defer::')) {
    const threadId = choice.id.slice('div_fork_defer::'.length) as DivergenceThreadId;
    const next = recordDivergenceInput(
      state,
      {
        source: 'event',
        threadId,
        pressureDelta: 15,
        divergenceDelta: 4,
        summary: `Allowed ${threadId.replaceAll('_', ' ')} momentum to build toward tipping point.`,
      },
      catalog
    );
    return { state: next };
  }

  // 3. Divergence Aftermath event choices also feed back into the engine
  if (event.id.startsWith('proc_div_aftermath_')) {
    const parts = event.id.replace('proc_div_aftermath_', '').split('_');
    parts.pop(); // strip year suffix
    const threadId = parts.join('_') as DivergenceThreadId;
    if (choice.id === 'div_aftermath_accelerate') {
      return {
        state: recordDivergenceInput(
          state,
          {
            source: 'event',
            threadId,
            pressureDelta: 10,
            divergenceDelta: 4,
            summary: `Accelerated divergence aftermath in "${event.title}".`,
          },
          catalog
        ),
      };
    }
    if (choice.id === 'div_aftermath_covert') {
      return {
        state: {
          ...state,
          galactic_heat: clamp((state.galactic_heat ?? 0) - 5, 0, 100),
        },
      };
    }
    if (choice.id === 'div_aftermath_audit' && state.galacticState) {
      return {
        state: {
          ...state,
          galacticState: {
            ...state.galacticState,
            galacticStability: clamp(state.galacticState.galacticStability + 2, 0, 100),
          },
        },
      };
    }
    return { state };
  }

  // 4. Organic gameplay feedback: all galactic & faction story event choices gently steer matching threads
  if (event.category === 'galactic' || event.category === 'faction') {
    return {
      state: recordGameplayDivergenceSignal(
        state,
        {
          kind: 'story_event_choice',
          eventTitle: event.title,
          choiceLabel: choice.label,
          category: event.category,
        },
        catalog
      ),
    };
  }

  return { state };
}
