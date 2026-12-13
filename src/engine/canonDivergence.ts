import canonDivergenceJson from '../data/canon_divergence.json';
import { AGE_GATES } from './ageAndRoleGates';
import { makeMonotonicChronicleId } from './chronicleIds';
import { recordDivergenceInput } from './divergenceEngine';
import { GALACTIC_CANON_IMPACT_MIN_TIER } from './livingHistory';
import type {
  CanonDivergenceFlashpointDef,
  CanonDivergenceRecord,
  CharacterState,
  DivergenceThreadId,
  GameCatalog,
  HoloNetNewsItem,
} from './types';

function mapFlashpointToThread(def: CanonDivergenceFlashpointDef): DivergenceThreadId {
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

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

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
    chronicle: [
      {
        id: makeMonotonicChronicleId('diverge', state.currentYear, state.age, state.chronicle.length + 1),
        year: state.currentYear,
        age: state.age,
        type: 'milestone' as const,
        title: `Canon Rewritten: ${def.shortLabel}`,
        body: `${filledSummary} Permanent ripple: ${def.butterflyEffects[0]}. (+${def.annualCreditDividend.toLocaleString()} cr/yr timeline dividend, +${def.meritBonus} Duty Merit)`,
      },
      ...state.chronicle,
    ].slice(0, 120),
  };

  nextState = recordDivergenceInput(nextState, {
    source: 'canon_flashpoint',
    threadId: mapFlashpointToThread(def),
    pressureDelta: 18,
    divergenceDelta: 12,
    summary: filledHeadline,
  });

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
