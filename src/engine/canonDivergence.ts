import {historicalApexGate} from './governance/historicalAuthority';
import {historicalWorldIsInScope} from './divergence/apex';
import {hasActionPoints,spendActionPoint} from './actionPoints';
import {previewReactiveApexFork} from './divergence/forks';
import { latestCatalyst,threadExistsInEra,factionCurrent } from './divergence/context';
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

// Primary affected worlds of the game's alternate-history scenarios. Only use
// an ID present in the current catalog; the place of the actor is separate.
const FLASHPOINT_WORLDS:Record<string,string[]> = {
  stop_order_66:['coruscant','kamino'],shadow_syndicate_supremacy:['nar_shaddaa','corellia'],
  save_alderaan_fracture_tarkin:['alderaan'],unite_mandalore_beskar_pact:['mandalore'],
  collapse_empire_early:['coruscant'],reform_old_republic_charter:['coruscant'],
  shatter_exegol_cult_early:['exegol'],hutt_rim_trade_federation:['nal_hutta','tatooine','nar_shaddaa'],
  forge_sith_triumvirate_edict:['korriban','dromund_kaas'],awaken_dathomir_mortis_covenant:['dathomir','jedha'],
  ratify_clone_emancipation_act:['kamino','coruscant'],ignite_droid_sentience_charter:['corellia','coruscant'],
  establish_megacorp_directorate:['muunilinst','kuat'],forge_chiss_unknown_regions_accord:['csilla'],
  preserve_taris_prevent_malak_bombardment:['taris'],end_ruusan_reformation_early:['ruusan'],
  unseal_ossus_tython_vaults:['ossus','tython'],reclaim_malachor_trayus_codex:['malachor'],
  open_hapes_transitory_mists:['hapes','corellia'],unite_pentastar_shadow_warlords:['bastion'],
  crown_fringe_corsair_armada:['nar_shaddaa','florrum'],reactivate_gree_rakata_hypergates:['lehon','tython'],
};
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
  const rankTier = getEffectiveDivergenceRankTier(state,catalog);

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
    if(catalog&&rankTier>=requiredTier){const gate=historicalApexGate(state,catalog);if(gate.lock)unmetReasons.push(gate.lock);
      if(!(FLASHPOINT_WORLDS[def.id]??[]).some(id=>historicalWorldIsInScope(state,catalog,id)))unmetReasons.push('No actual polity-controlled or contested affected world supports this flashpoint.');
    }
    if(!hasActionPoints(state))unmetReasons.push('Requires 1 Action Point to commit the historical mandate.');
    const statVal = state.stats[def.minStat.stat] ?? 0;
    if (statVal < def.minStat.threshold) {
      const label = def.minStat.stat[0].toUpperCase() + def.minStat.stat.slice(1);
      unmetReasons.push(`Requires ${label} ${def.minStat.threshold}+ (Current: ${statVal})`);
    }
    if (!Number.isFinite(state.credits)||!Number.isFinite(def.costCredits)||state.credits < def.costCredits) {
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
  const paid=spendActionPoint(state,'history:flashpoint:'+def.id);if(!paid.allowed)return {state,success:false,message:paid.message};
  const affected=(FLASHPOINT_WORLDS[def.id]??[]).filter(id=>historicalWorldIsInScope(state,catalog,id));
  const affectedPlanet=catalog.planets.find(p=>p.id===affected[0])??catalog.planets.find(p=>p.id===state.currentPlanetId);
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
    annualCreditDividend: 0,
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
    planetId: affectedPlanet?.id??state.currentPlanetId,
    planetName: affectedPlanet?.name??state.homeworld,
    relatedLoreId: def.id,
  };

  const nextCredits = state.credits - def.costCredits;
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
    ...paid.state,
    credits: nextCredits,
    factionRep: nextRep,
    promotionMerit: state.promotionMerit,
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
        body: `${filledSummary} Permanent ripple: ${def.butterflyEffects[0]}. (${def.costCredits.toLocaleString()} cr personal implementation; no private dividend or new career merit)`,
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
      timelineBranchTitle:'Divergent Nexus: '+def.shortLabel,
      threads:postDiv.threads.map(t=>t.id===linkedThreadId?{...t,progress:100,stage:'fractured',forkChoice:'fracture_open',forkYear:state.currentYear,keynoteShift:filledHeadline}:t),
      ripples:[{id:'canon/'+def.id+'/'+state.currentYear,threadId:linkedThreadId,forkChoice:'fracture_open' as const,title:def.shortLabel,summary:def.butterflyEffects[0]??def.summary,enactedYear:state.currentYear,enactedByGeneration:state.generation??1,active:true,planetId:affectedPlanet?.id??state.currentPlanetId,affectedPlanetIds:affected,actorPlanetId:state.currentPlanetId,eraId:state.eraId,actorId:state.id,actorName:state.name,actorFactionId:state.factionId,catalystSummary:filledHeadline},
        ...postDiv.ripples.map(r=>r.threadId===linkedThreadId?{...r,active:false}:r)].slice(0,36),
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
  const annualDividend = 0; // Institutional history cannot create recurring household transfers.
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
  const readyFlashpoint = statuses.filter(s=>{
    if(!s.eligible||!s.eraMatches||!canPromptKey(`fp:${s.def.id}`))return false;
    const tid=resolveFlashpointThreadId(s.def);
    return (s.def.repBonuses[state.factionId]??0)>0||tid===factionCurrent(state.factionId,state.eraId)||
       divState.inputLog.some(l=>l.threadId===tid&&l.actor==='player'&&l.pressureDelta>0&&state.currentYear-l.year<=10);
  })
    .sort((a,b)=>{
      const score=(p:CanonFlashpointStatus)=>{
        const id=resolveFlashpointThreadId(p.def),t=divState.threads.find(t=>t.id===id);
        return (t?.progress??0)+divState.inputLog.filter(l=>l.threadId===id&&l.actor!=='world'&&l.pressureDelta>0&&state.currentYear-l.year<=8).length*6+(p.def.repBonuses[state.factionId]??0);
      };
      return score(b)-score(a);
    })[0];

  if (readyFlashpoint) {
    const def = readyFlashpoint.def;
    const threadId = resolveFlashpointThreadId(def);
    const linkedThread = divState.threads.find((t) => t.id === threadId);
    const era = catalog.eras.find((e) => e.id === state.eraId);
    const event: EventData = {
      id: `proc_div_flashpoint_${def.id}_${state.currentYear}`,
      title: `Canon Turning Point: ${def.shortLabel}`,
      prompt: `As ${catalog.jobs.find(j=>j.id===state.currentJobId)?.title??"an established figure"} in ${catalog.planets.find(p=>p.id===state.currentPlanetId)?.name??state.homeworld}, you receive a proposal during ${era?.name??state.eraId}. ${latestCatalyst(divState.inputLog,threadId)?.summary??"The opportunity exists, but the outcome is not yet settled."} ${def.summary} Will you commit ${def.costCredits.toLocaleString()} cr to permanently rewrite canon, broker a shadow compromise, or hold the canonical line?`,
      category: 'galactic',
      eras: [state.eraId],
      minAge: AGE_GATES.SENATE_FLOOR_POLITICS,
      maxAge: 120,
      weight: 10,
      unique: false,
      choices: [
        {
          id: `div_fp_enact::${def.id}`,
          label: `Rewrite Galactic Canon: ${def.title} (-${def.costCredits.toLocaleString()} cr, 1 AP; no private dividend)`,
          outcomeText: `You seized the turning point and enacted "${def.title}", permanently branching galactic history!`,
          effects: {},
        },
        {
          id: `div_fp_shadow::${def.id}`,
          label: `Broker a Shadow Compromise (1 AP · Push ${linkedThread?.label ?? 'Timeline'} Momentum)`,
          outcomeText: `You worked behind closed doors to reshape ${def.shortLabel} without open upheaval (up to +18% timeline pressure).`,
          effects: {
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
        threadExistsInEra(t.id,state.eraId) && t.progress >= 65 &&
        t.forkChoice === null &&
        canPromptKey(`th:${t.id}`)
    )
    .sort((a, b) => b.progress - a.progress)[0];

  if (!criticalThread) return null;

  const meta = DIVERGENCE_THREAD_META.find((m) => m.id === criticalThread.id);
  if (!meta) return null;

  const canFracture = rankTier >= GALACTIC_CANON_IMPACT_MIN_TIER && state.sandboxRules?.history!=='fixed';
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

  // Apex story decisions use the same quote as the manual hub. A player who
  // cannot fund a settlement can still play through the year by deferring it.
  const signed=(n:number)=>n>0?'+'+n:String(n);
  const apexChoices:EventChoice[]=rankTier>=GALACTIC_CANON_IMPACT_MIN_TIER
    ? choices.flatMap(choice=>{
        if(choice.id.startsWith('div_fork_defer::'))return [];
        const kind:DivergenceForkChoice=choice.id.startsWith('div_fork_fracture::')?'fracture_open':choice.id.startsWith('div_fork_compromise::')?'shadow_compromise':'stabilize_canon';
        const quote=previewReactiveApexFork(state,catalog,criticalThread.id,kind);
        if(!quote||quote.blocked)return [];
        return [{...choice,label:`${choice.label} · ${quote.fee.toLocaleString()} cr · ${quote.actionCost} AP · ${quote.worldIds.length} worlds · ${quote.years} years`,
          outcomeText:`${choice.outcomeText} Immediate: stability ${signed(quote.immediate.stability)}, heat ${signed(quote.immediate.heat)}, faction power ${signed(quote.immediate.power)}, standing ${signed(quote.immediate.standing)}. No personal network dividend.`}];
      }).concat([{id:`div_fork_defer::${criticalThread.id}`,label:'Defer settlement; let momentum build',outcomeText:'You kept the budget and action capacity available for a later decision. Institutions continue shaping the thread independently.',effects:{}}])
    : state.sandboxRules?.history==='fixed'?choices.filter(c=>c.id.startsWith('div_fork_stabilize::')):choices;

  const event: EventData = {
    id: `proc_div_fork_${criticalThread.id}_${state.currentYear}`,
    title: `Timeline Turning Point: ${meta.label}`,
    prompt: `Accumulated events have pushed "${meta.label}" to ${criticalThread.progress}% causal pressure ("${criticalThread.keynoteShift}"). Your standing provides a seat in the discussion; other institutions still have their own interests.`,
    category: 'galactic',
    eras: [state.eraId],
    minAge: AGE_GATES.SENATE_FLOOR_POLITICS,
    maxAge: 120,
    weight: 10,
    unique: false,
    choices:apexChoices,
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
    if (def&&event.id===`proc_div_flashpoint_${def.id}_${state.currentYear}`&&getCanonFlashpointsForCharacter(state,catalog).some(x=>x.def.id===def.id&&x.eligible)&&!(state.annualApLedger?.actionUsage?.['history:flashpoint:shadow']??0)) {
      const paid=spendActionPoint(state,'history:flashpoint:shadow');if(!paid.allowed)return {state,overrideMessage:paid.message};
      const next = recordDivergenceInput(
        paid.state,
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
