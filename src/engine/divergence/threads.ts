import {historicalAppointment,historicalApexGate} from '../governance/historicalAuthority';
import {isScenarioCurrentJob} from '../sovereignScenario/model';
import { clampRange as clamp } from '../limits';
import {apexMandate,rippleMandate,mandateIsEnforced,mandateYearEffects} from './apex';
import {findJobInStateOrCatalog} from '../governance/registry';
import {getElectionCatalog} from '../elections/rules';
import {isElectedOfficeJobId} from '../elections/office';
import historicalThreadsJson from '../../data/historical_threads.json';
import { AGE_GATES,isJobAgeEligible } from '../ageAndRoleGates';
import {
  GALACTIC_CANON_IMPACT_MIN_TIER,
  GALACTIC_SECTOR_IMPACT_MIN_TIER,
  getDecisionImpactScope,
} from '../livingHistory';
import type {
  ActiveDivergenceWorldEffects,
  CharacterState,
  DecisionRippleScope,
  DivergenceCausalThread,
  DivergenceForkChoice,
  DivergenceThreadCategory,
  DivergenceThreadId,
  GameCatalog,
  ReactiveDivergenceState,
} from '../types';

export const PERSONAL_THREAD_PRESSURE_CAP = 35;
export const REGIONAL_INFLUENCE_MIN_TIER = 6;
export const REGIONAL_THREAD_PRESSURE_CAP = 75;

export interface ReactiveDivergenceGateSummary {
  alive: boolean;
  inPrison: boolean;
  age: number;
  rankTier: number;
  scope: DecisionRippleScope;
  scopeLabel: string;
  authorityTierLabel: 'Personal' | 'Regional' | 'Sector Command' | 'Apex Sovereign';
  canConsultOracle: boolean;
  canSteerRegionalThreads: boolean;
  canEnactRegionalCompact: boolean;
  canSteerSectorThreads: boolean;
  canStabilizeFork: boolean;
  canEnactCanonFork: boolean;
  eraDivergenceReady: boolean;
  eraReadinessSummary: string;
  authorityNotice: string;
}

export interface DivergenceThreadCategoryMeta {
  id: DivergenceThreadCategory;
  label: string;
  fullLabel: string;
  description: string;
}

export interface DivergenceThreadMeta {
  id: DivergenceThreadId;
  category: DivergenceThreadCategory;
  label: string;
  domainSummary: string;
  fractureTitle: string;
  fractureSummary: string;
  stabilizeTitle: string;
  stabilizeSummary: string;
  compromiseTitle: string;
  compromiseSummary: string;
  branchName: string;
  accentHex: string;
  counterThreadId: DivergenceThreadId;
  counterWarning: string;
  quickPrompt: string;
  keywords: string[];
}

interface HistoricalThreadsCatalog {
  categories: DivergenceThreadCategoryMeta[];
  threads: DivergenceThreadMeta[];
}

const HISTORICAL_THREADS_CATALOG = historicalThreadsJson as unknown as HistoricalThreadsCatalog;

export const DIVERGENCE_THREAD_CATEGORIES: DivergenceThreadCategoryMeta[] =
  HISTORICAL_THREADS_CATALOG.categories;

export const DIVERGENCE_THREAD_META: DivergenceThreadMeta[] =
  HISTORICAL_THREADS_CATALOG.threads;

export function getThreadCategoryForId(id: DivergenceThreadId): DivergenceThreadCategory {
  return (
    DIVERGENCE_THREAD_META.find((t) => t.id === id)?.category ?? 'state'
  );
}

export function filterThreadsByCategory(
  threads: DivergenceCausalThread[],
  category: DivergenceThreadCategory | 'all'
): DivergenceCausalThread[] {
  if (category === 'all') return threads;
  return threads.filter((t) => getThreadCategoryForId(t.id) === category);
}

export function getThreadCategoryCounts(
  threads: DivergenceCausalThread[]
): Record<DivergenceThreadCategory | 'all', number> {
  const counts: Record<DivergenceThreadCategory | 'all', number> = {
    all: threads.length,
    force: 0,
    state: 0,
    commerce: 0,
    frontier: 0,
  };
  for (const t of threads) {
    const cat = getThreadCategoryForId(t.id);
    counts[cat] = (counts[cat] ?? 0) + 1;
  }
  return counts;
}

/**
 * Selects up to `limit` top active historical threads for pinning on mobile:
 * 1) Fork-ready (progress >= 65% and not yet forked) first
 * 2) Highest resonance progress descending
 * 3) Stable tie-break preserving catalog order
 */
export function getPinnedActiveThreads(
  threads: DivergenceCausalThread[],
  limit = 3
): DivergenceCausalThread[] {
  return [...threads]
    .sort((a, b) => {
      const aReady = a.progress >= 65 && a.forkChoice === null ? 1 : 0;
      const bReady = b.progress >= 65 && b.forkChoice === null ? 1 : 0;
      if (aReady !== bReady) return bReady - aReady;
      if (b.progress !== a.progress) return b.progress - a.progress;
      const aForked = a.forkChoice ? 1 : 0;
      const bForked = b.forkChoice ? 1 : 0;
      return bForked - aForked;
    })
    .slice(0, Math.max(1, limit));
}

export function getThreadMeta(id: DivergenceThreadId): DivergenceThreadMeta {
  return DIVERGENCE_THREAD_META.find((t) => t.id === id) ?? DIVERGENCE_THREAD_META[0];
}

export function deriveThreadStage(
  progress: number,
  forkChoice: DivergenceForkChoice | null
): DivergenceCausalThread['stage'] {
  if (forkChoice === 'fracture_open' || forkChoice === 'shadow_compromise') return 'fractured';
  if (progress >= 65) return 'critical';
  if (progress >= 25) return 'simmering';
  return 'latent';
}

export function deriveBranchTitle(
  threads: DivergenceCausalThread[],
  divergenceIndex: number,
  state: CharacterState
): string {
  const fractured = threads.find((t) => t.stage === 'fractured');
  if (fractured) {
    return getThreadMeta(fractured.id).branchName;
  }
  const strongest = [...threads].sort((a, b) => b.progress - a.progress)[0];
  if (divergenceIndex >= 40 && strongest && strongest.progress >= 30) {
    return `${getThreadMeta(strongest.id).branchName} (Forming)`;
  }
  if ((state.canonDivergences?.length ?? 0) > 0) {
    return `Divergent Nexus: ${state.canonDivergences![0].shortLabel}`;
  }
  return 'Prime Canon Trajectory';
}

export function getEffectiveDivergenceRankTier(
  state: CharacterState,
  catalog?: GameCatalog | null
): number {
  if(state.age<18||state.prison||!state.alive||isScenarioCurrentJob(state))return 0;
  const office=state.electionState?.heldOffice;
  const officeIsCurrent=!!office&&office.eraId===state.eraId&&office.factionId===state.factionId&&office.termYearsLeft>0;
  const oldOfficeRank=officeIsCurrent?office?.unlockedPoliticalRankTier??0:0;
  // Legacy lower-band office values are retained, but apex authority requires
  // an actual term whose rank is supported by the election definition.
  const officeDef=officeIsCurrent?getElectionCatalog(catalog??undefined).tiers.find(t=>t.id===office!.tierId&&t.tierNumber===office!.tierNumber):undefined;
  const provenOfficeRank=officeDef&&office!.electedYear<=state.currentYear&&office!.termYearsLeft<=office!.termYears?Math.min(oldOfficeRank,officeDef.unlockedPoliticalRankTier):0;
  // Ordinary civic appointments in the catalog never confer a sovereign apex from cached rank.
  const officeRank=Math.min(oldOfficeRank,GALACTIC_SECTOR_IMPACT_MIN_TIER-1);

  const activeJob=state.currentJobId&&catalog?findJobInStateOrCatalog(state,catalog,state.currentJobId):undefined;
  if(activeJob){
    const eraValid=activeJob.era.includes(state.eraId);
    // Employment intentionally preserves personal allegiance for independent
    // civilian and business appointments. A valid independent job is not a
    // stale sovereign post merely because its holder belongs to a faction.
    const factionValid=activeJob.faction===state.factionId||activeJob.faction==='independent_civilian'||Boolean(activeJob.civilianInstitution&&state.factionId==='independent_civilian');
    const elected=isElectedOfficeJobId(activeJob.id);
    const rank=activeJob.rankTier;
    const actualAppointment=state.careerHistory.some(h=>h.source!=='sovereign-scenario'&&h.jobId===activeJob.id&&h.factionId===activeJob.faction&&h.rankTier===rank&&h.endYear===null&&Number.isSafeInteger(h.startYear)&&h.startYear<=state.currentYear);
    const apexJobValid=!!catalog&&historicalAppointment(state,catalog)?.job.id===activeJob.id&&!state.retirement&&eraValid&&factionValid&&isJobAgeEligible(state.age,activeJob)&&(elected?officeIsCurrent&&provenOfficeRank>=GALACTIC_SECTOR_IMPACT_MIN_TIER:actualAppointment);
    const activeRank=rank>=GALACTIC_SECTOR_IMPACT_MIN_TIER?(apexJobValid?(elected?Math.min(rank,provenOfficeRank):rank):GALACTIC_SECTOR_IMPACT_MIN_TIER-1):rank;
    return clamp(Math.max(activeRank,officeRank),0,20);
  }
  if(state.retirement)return clamp(Math.max(Math.min(state.retirement.formerRankTier,REGIONAL_INFLUENCE_MIN_TIER),officeRank),0,20);
  // A known former post grants respect, not the powers of a vacant office.
  if(!state.currentJobId&&state.careerHistory.length)return clamp(Math.max(Math.min(state.highestRankTier??1,REGIONAL_INFLUENCE_MIN_TIER),officeRank),0,20);
  // Older fixture/save histories can contain a rank without a corresponding
  // appointment. Keep their historical rank intact, but never authorize apex
  // mandates or Tier 15+ forks solely from that cached record.
  return clamp(Math.max(Math.min(state.highestRankTier??1,GALACTIC_SECTOR_IMPACT_MIN_TIER-1),officeRank),0,20);
}

export function getReactiveDivergenceGateSummary(
  state: CharacterState,
  catalog?: GameCatalog | null
): ReactiveDivergenceGateSummary {
  const rankTier = getEffectiveDivergenceRankTier(state, catalog);
  const apexLock=rankTier>=GALACTIC_CANON_IMPACT_MIN_TIER&&catalog?historicalApexGate(state,catalog).lock:undefined;
  const scopeInfo = getDecisionImpactScope(rankTier);
  const alive = state.alive;
  const inPrison = Boolean(state.prison);
  const ageOk = state.age >= AGE_GATES.SENATE_FLOOR_POLITICS;
  const maxStat = Math.max(
    state.stats.intellect,
    state.stats.combat,
    state.stats.charisma,
    state.forceSensitive ? state.forceLevel : 0
  );
  const rep = state.factionRep?.[state.factionId] ?? 0;
  const eraDivergenceReady =
    alive &&
    !inPrison &&
    ageOk &&
    rankTier >= GALACTIC_SECTOR_IMPACT_MIN_TIER && !apexLock &&
    maxStat >= 65 &&
    rep >= 35;

  const authorityTierLabel: ReactiveDivergenceGateSummary['authorityTierLabel'] =
    rankTier >= GALACTIC_CANON_IMPACT_MIN_TIER
      ? 'Apex Sovereign'
      : rankTier >= GALACTIC_SECTOR_IMPACT_MIN_TIER
        ? 'Sector Command'
        : rankTier >= REGIONAL_INFLUENCE_MIN_TIER
          ? 'Regional'
          : 'Personal';

  let authorityNotice = scopeInfo.hint;
  if (!alive) {
    authorityNotice = 'Character is deceased. Timeline records remain archived for heirs.';
  } else if (inPrison) {
    authorityNotice = `Detained at ${state.prison?.facilityName || 'a detention facility'}. Timeline interventions locked until release.`;
  } else if (!ageOk) {
    authorityNotice = `Age ${state.age}/${AGE_GATES.SENATE_FLOOR_POLITICS}: Minors can browse archival threads, while active Chrono Oracle & Fork maneuvers unlock at Age ${AGE_GATES.SENATE_FLOOR_POLITICS}+.`;
  } else if (rankTier < REGIONAL_INFLUENCE_MIN_TIER) {
    authorityNotice = `Personal Scope (Tier ${rankTier}): Local simulations capped at ${PERSONAL_THREAD_PRESSURE_CAP}%. Reach Tier ${REGIONAL_INFLUENCE_MIN_TIER}+ for Regional Maneuvers & Compacts, Tier ${GALACTIC_SECTOR_IMPACT_MIN_TIER}+ for Sector Steering, and Tier ${GALACTIC_CANON_IMPACT_MIN_TIER}+ for Canon Forks.`;
  } else if (rankTier < GALACTIC_SECTOR_IMPACT_MIN_TIER) {
    authorityNotice = `Regional Influence (Tier ${rankTier}): Can steer threads up to ${REGIONAL_THREAD_PRESSURE_CAP}% and sign Regional Compacts (50%+). Reach Tier ${GALACTIC_SECTOR_IMPACT_MIN_TIER}+ to stabilize sector threads and Tier ${GALACTIC_CANON_IMPACT_MIN_TIER}+ to fracture Galactic Canon.`;
  } else if (rankTier < GALACTIC_CANON_IMPACT_MIN_TIER) {
    authorityNotice = `Sector High Command (Tier ${rankTier}): Can steer threads to 100% and enact Stabilize Canon. Reach Apex Tier ${GALACTIC_CANON_IMPACT_MIN_TIER}+ to permanently fracture Galactic Canon.`;
  } else {
    const mandate=apexMandate(rankTier);
    if(mandate)authorityNotice=`Tier ${rankTier} · ${mandate.label}: up to ${mandate.worlds} worlds, ${mandate.years} years of bounded economic and political consequences; one mandate per year. Implementation consumes credits and actions; settlement reversal cools off for ${mandate.cooldown} years.`;
  }

  if(apexLock)authorityNotice=apexLock;
  return {
    alive,
    inPrison,
    age: state.age,
    rankTier,
    scope: scopeInfo.scope,
    scopeLabel: scopeInfo.label,
    authorityTierLabel,
    canConsultOracle: alive && !inPrison && ageOk,
    canSteerRegionalThreads: alive && !inPrison && ageOk && rankTier >= REGIONAL_INFLUENCE_MIN_TIER&&!apexLock,
    canEnactRegionalCompact:
      alive &&
      !inPrison &&
      ageOk &&
      rankTier >= REGIONAL_INFLUENCE_MIN_TIER &&
      state.sandboxRules?.history !== 'fixed',
    canSteerSectorThreads: alive && !inPrison && ageOk && rankTier >= GALACTIC_SECTOR_IMPACT_MIN_TIER&&!apexLock,
    canStabilizeFork: alive && !inPrison && ageOk && rankTier >= GALACTIC_SECTOR_IMPACT_MIN_TIER&&!apexLock,
    canEnactCanonFork:
      alive &&
      !inPrison &&
      ageOk &&
      rankTier >= GALACTIC_CANON_IMPACT_MIN_TIER && !apexLock &&
      state.sandboxRules?.history !== 'fixed',
    eraDivergenceReady,
    eraReadinessSummary: `Tier ${rankTier}/${GALACTIC_SECTOR_IMPACT_MIN_TIER} · Peak Stat ${maxStat}/65 · Standing ${rep}/35`,
    authorityNotice,
  };
}

export function ensureReactiveDivergenceState(state: CharacterState): ReactiveDivergenceState {
  const existing = state.divergenceEngine;
  const existingById = new Map((existing?.threads ?? []).map((t) => [t.id, t]));

  const threads: DivergenceCausalThread[] = DIVERGENCE_THREAD_META.map((meta) => {
    const prev = existingById.get(meta.id);
    const progress = clamp(Math.round(prev?.progress ?? 0), 0, 100);
    const forkChoice = prev?.forkChoice ?? null;
    return {
      id: meta.id,
      label: meta.label,
      domainSummary: meta.domainSummary,
      progress,
      stage: deriveThreadStage(progress, forkChoice),
      forkChoice,
      forkYear: prev?.forkYear ?? null,
      keynoteShift: prev?.keynoteShift ?? meta.domainSummary,
      counterPressure: clamp(Math.round(prev?.counterPressure ?? 0), 0, 100),
      regionalCompactYear: prev?.regionalCompactYear ?? null,
    };
  });

  const divergenceIndex = clamp(
    Math.round(
      existing?.divergenceIndex ??
        Math.min(100, (state.canonDivergences?.length ?? 0) * 18)
    ),
    0,
    100
  );

  const splinters = Array.isArray(existing?.splinters)
    ? existing.splinters
        .filter((s) => s && typeof s.id === 'string' && typeof s.linkedThreadId === 'string')
        .slice(0, 8)
    : [];

  const regionalCompacts = Array.isArray(existing?.regionalCompacts)
    ? existing.regionalCompacts
        .filter((c) => c && typeof c.id === 'string' && typeof c.threadId === 'string')
        .slice(0, 12)
    : [];

  return {
    divergenceIndex,
    timelineBranchTitle:
      existing?.timelineBranchTitle && existing.timelineBranchTitle.trim()
        ? existing.timelineBranchTitle
        : deriveBranchTitle(threads, divergenceIndex, state),
    threads,
    ripples: Array.isArray(existing?.ripples) ? existing.ripples : [],
    inputLog: Array.isArray(existing?.inputLog) ? existing.inputLog : [],
    inputSequence: existing?.inputSequence??0,
    lastAftermathYear: existing?.lastAftermathYear ?? null,
    aftermathCount: existing?.aftermathCount ?? 0,
    promptedTurningPointYears:
      existing?.promptedTurningPointYears && typeof existing.promptedTurningPointYears === 'object'
        ? { ...existing.promptedTurningPointYears }
        : {},
    autoResolvedCount: existing?.autoResolvedCount ?? 0,
    splinters,
    regionalCompacts,
    lastManeuverYear: existing?.lastManeuverYear ?? null,
  };
}

export function computeActiveDivergenceWorldEffects(
  state: CharacterState
): ActiveDivergenceWorldEffects {
  const current = ensureReactiveDivergenceState(state);
  const activeRipples = current.ripples.filter((r) => r.active !== false);
  const openFractures = activeRipples.filter((r) => r.forkChoice === 'fracture_open');
  const compromises = activeRipples.filter((r) => r.forkChoice === 'shadow_compromise');
  const stabilized = activeRipples.filter((r) => r.forkChoice === 'stabilize_canon');
  const activeCompacts = (current.regionalCompacts ?? []).filter((c) => c.active !== false);
  const activeSplinters = current.splinters ?? [];
  const counterTensionCount = current.threads.filter((t) => (t.counterPressure ?? 0) >= 35).length;

  const fundedRipples=activeRipples.filter(r=>!rippleMandate(r)&&!r.automated&&!r.id.startsWith('canon/')&&(!r.actorId||r.actorId===state.id)&&state.age>=18);
  const relevantCompacts=state.age>=18?activeCompacts.filter(c=>!c.ownerId||c.ownerId===state.id):[];
  const compactDividend = Math.min(
    1500,
    relevantCompacts.reduce((sum, c) => sum + (c.annualDividend || 350), 0)
  );
  const alliedSplinters = activeSplinters.filter((s) => s.posture === 'allied');
  const hostileSplinters = activeSplinters.filter((s) => s.posture === 'hostile');
  const splinterDividend = state.age>=18?Math.min(1600,alliedSplinters.filter(sp=>sp.lastInteractedYear!=null).length*400):0;

  const annualRippleDividend = Math.min(
    7500,
    fundedRipples.filter(r=>r.forkChoice==='fracture_open').length * 900 + fundedRipples.filter(r=>r.forkChoice==='shadow_compromise').length * 550 + compactDividend + splinterDividend
  );

  let annualHeatDrift = 0;
  let stabilityAnnualDrift = 0;
  let repSwayBonus = 0;

  const enforcingMandates=activeRipples.filter(r=>mandateIsEnforced(state,r));
  for (const r of activeRipples) {
    const relevant=state.age>=18&&(r.actorId===state.id||!!r.actorFactionId&&r.actorFactionId===state.factionId||!r.actorFactionId&&!r.automated);
    const exposed=r.planetId===state.currentPlanetId||r.affectedPlanetIds?.includes(state.currentPlanetId)||relevant;
    const mandate=rippleMandate(r);
    if(mandate){
      if(!mandateIsEnforced(state,r))continue;
      const fx=mandateYearEffects(mandate.tier,r.forkChoice,r.threadId);
      stabilityAnnualDrift+=fx.stability;
      annualHeatDrift+=exposed?fx.heat:0;
      repSwayBonus+=relevant?fx.standing:0;
      continue;
    }
    if (r.forkChoice === 'stabilize_canon') {
      stabilityAnnualDrift += 2;
      annualHeatDrift -= exposed?1:0;
      repSwayBonus += relevant?1:0;
    } else if (r.forkChoice === 'shadow_compromise') {
      repSwayBonus += relevant?1:0;
    } else if (r.forkChoice === 'fracture_open') {
      if (
        r.threadId === 'diplomatic_reform' ||
        r.threadId === 'order_survival' ||
        r.threadId === 'clone_emancipation'
      ) {
        stabilityAnnualDrift += 1;
        annualHeatDrift -= exposed?1:0;
        repSwayBonus += relevant?2:0;
      } else if (
        r.threadId === 'syndicate_dominance' ||
        r.threadId === 'fringe_corsair_armadas' ||
        r.threadId === 'warlord_splinter_factions'
      ) {
        annualHeatDrift += exposed?1:0;
        stabilityAnnualDrift -= 1;
        repSwayBonus += relevant?1:0;
      } else {
        repSwayBonus += relevant?1:0;
      }
    }
  }

  if (relevantCompacts.length > 0) {
    repSwayBonus += Math.min(2, relevantCompacts.length);
  }
  if (alliedSplinters.length > 0) {
    repSwayBonus += state.age>=18?Math.min(2,alliedSplinters.filter(sp=>sp.lastInteractedYear!=null).length):0;
  }
  if (hostileSplinters.length > 0) {
    annualHeatDrift += Math.min(2,hostileSplinters.filter(sp=>sp.homeworldId===state.currentPlanetId).length);
    stabilityAnnualDrift -= Math.min(2, hostileSplinters.length);
  }

  annualHeatDrift = clamp(annualHeatDrift, enforcingMandates.length?-8:-4, enforcingMandates.length?8:4);
  stabilityAnnualDrift = clamp(stabilityAnnualDrift, enforcingMandates.length?-8:-4, enforcingMandates.length?8:4);
  repSwayBonus = clamp(repSwayBonus, enforcingMandates.length?-6:0, enforcingMandates.length?8:6);

  const activeModifiers: string[] = [];
  for(const ripple of enforcingMandates){
    const mandate=rippleMandate(ripple)!;
    activeModifiers.push(`Tier ${mandate.tier} ${mandate.label} · ${ripple.affectedPlanetIds?.length??0} worlds · ${mandate.years-(state.currentYear-ripple.enactedYear)} years remaining`);
  }
  if (annualRippleDividend > 0) {
    activeModifiers.push(`+${annualRippleDividend.toLocaleString()} cr/yr Timeline Network Dividend`);
  }
  if (annualHeatDrift < 0) {
    activeModifiers.push(`${annualHeatDrift} Galactic Heat/yr (Institutional Stabilization)`);
  } else if (annualHeatDrift > 0) {
    activeModifiers.push(`+${annualHeatDrift} Galactic Heat/yr (Frontier Turbulence)`);
  }
  if (stabilityAnnualDrift > 0) {
    activeModifiers.push(`+${stabilityAnnualDrift} Galactic Stability/yr`);
  } else if (stabilityAnnualDrift < 0) {
    activeModifiers.push(`${stabilityAnnualDrift} Galactic Stability/yr (Era Upheaval)`);
  }
  if (repSwayBonus !== 0) {
    activeModifiers.push(`${repSwayBonus>0?'+':''}${repSwayBonus} Annual Faction Standing Sway`);
  }
  if (activeCompacts.length > 0) {
    activeModifiers.push(
      `${activeCompacts.length} Regional Compact${activeCompacts.length > 1 ? 's' : ''} active`
    );
  }
  if (activeSplinters.length > 0) {
    activeModifiers.push(
      `${activeSplinters.length} Splinter Movement${activeSplinters.length > 1 ? 's' : ''} active (${alliedSplinters.length} allied · ${hostileSplinters.length} hostile)`
    );
  }
  if (counterTensionCount > 0) {
    activeModifiers.push(
      `${counterTensionCount} Counter-Thread${counterTensionCount > 1 ? 's' : ''} pushing back`
    );
  }

  return {
    annualRippleDividend,
    annualHeatDrift,
    stabilityAnnualDrift,
    repSwayBonus,
    activeFractureCount: openFractures.length,
    activeCompromiseCount: compromises.length,
    activeStabilizedCount: stabilized.length,
    activeSplinterCount: activeSplinters.length,
    regionalCompactCount: activeCompacts.length,
    counterTensionCount,
    dominantBranchSummary: current.timelineBranchTitle,
    activeModifiers,
  };
}
