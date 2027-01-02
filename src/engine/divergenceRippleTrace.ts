import {currentRippleScope,rippleScopeWorldIds} from './divergence/rippleScope';
import { threadExistsInEra } from './divergence/context';
import type {
  CharacterState,
  DivergenceThreadId,
  GameCatalog,
  LoreMasterHearingMode,
} from './types';
import {
  DIVERGENCE_THREAD_META,
  PERSONAL_THREAD_PRESSURE_CAP,
  REGIONAL_THREAD_PRESSURE_CAP,
  computeActiveDivergenceWorldEffects,
  ensureReactiveDivergenceState,
  getPinnedActiveThreads,
  getReactiveDivergenceGateSummary,
  getThreadMeta,
  inferDivergenceThreadForText,
} from './divergenceEngine';
import {
  getCanonFlashpointsForCharacter,
  resolveFlashpointThreadId,
  type CanonFlashpointStatus,
} from './canonDivergence';
import {
  classifyLoreMasterIntent,
  detectDivergenceThreadsFromSpeech,
  ensureLocalLoreMasterState,
  getCounterThreadFor,
} from './localLoreMaster';
import { deriveCrossSystemRipples } from './crossSystemRipples';

export type DivergencePreviewAction =
  | 'steer'
  | 'compact'
  | 'stabilize'
  | 'compromise'
  | 'fracture';

export interface LiveRipplePulse {
  id: string;
  kind: 'oracle' | 'steer' | 'compact' | 'fork' | 'flashpoint' | 'splinter';
  label: string;
  summary: string;
  threadId: DivergenceThreadId;
  secondaryThreadId?: DivergenceThreadId | null;
  deltaText?: string;
}

export interface LiveRippleNode {
  id: string;
  column: 'catalyst' | 'thread' | 'outcome';
  kind:
    | 'catalyst'
    | 'oracle_draft'
    | 'decision_ripple'
    | 'thread'
    | 'counter_thread'
    | 'butterfly_thread'
    | 'splinter'
    | 'flashpoint'
    | 'ripple'
    | 'compact'
    | 'echo'
    | 'projected';
  label: string;
  sublabel: string;
  accentHex: string;
  threadId?: DivergenceThreadId;
  secondaryThreadId?: DivergenceThreadId | null;
  splinterId?: string;
  flashpointId?: string;
  progress?: number;
  projectedProgress?: number;
  projectedDelta?: number;
  stage?: 'latent' | 'simmering' | 'critical' | 'fractured';
  isCounter?: boolean;
  isDraft?: boolean;
  isEligibleFlashpoint?: boolean;
  isEnactedFlashpoint?: boolean;
}

export interface LiveRippleEdge {
  id: string;
  fromId: string;
  toId: string;
  kind: 'catalyst' | 'counter' | 'butterfly' | 'outcome' | 'preview';
  accentHex: string;
  isPreview?: boolean;
}

export interface LiveRippleTraceStep {
  stage: 'Catalyst' | 'Thread' | 'Counter-Current' | 'World Ripple';
  title: string;
  detail: string;
  accentHex: string;
  threadId?: DivergenceThreadId;
  isPreview?: boolean;
}

export interface LiveRippleLedgerEntry {
  id: string;
  kind: 'catalyst' | 'oracle' | 'flashpoint' | 'ripple' | 'compact' | 'decision_ripple' | 'echo';
  year: number | null;
  sourceLabel: string;
  title: string;
  detail: string;
  threadId: DivergenceThreadId;
  accentHex: string;
  deltaLabel?: string;
}

export interface LiveOracleRipplePreview {
  prompt: string;
  intentLabel: string;
  primaryThreadId: DivergenceThreadId;
  primaryThreadLabel: string;
  secondaryThreadId: DivergenceThreadId | null;
  secondaryThreadLabel: string | null;
  counterThreadId: DivergenceThreadId;
  counterThreadLabel: string;
  projectedPrimaryDelta: number;
  projectedSecondaryDelta: number;
  projectedPrimaryProgress: number;
  advisoryOnly: boolean;
  summary: string;
}

export interface LiveRippleTraceSnapshot {
  selectedThreadId: DivergenceThreadId;
  focusedNodeId: string;
  catalysts: LiveRippleNode[];
  threads: LiveRippleNode[];
  outcomes: LiveRippleNode[];
  edges: LiveRippleEdge[];
  highlightedNodeIds: string[];
  highlightedEdgeIds: string[];
  traceSteps: LiveRippleTraceStep[];
  oraclePreview: LiveOracleRipplePreview | null;
  actionPreviewText: string | null;
  linkedFlashpoints: CanonFlashpointStatus[];
  ledger: LiveRippleLedgerEntry[];
}

export interface LiveRippleTraceOptions {
  selectedThreadId?: DivergenceThreadId | null;
  focusedNodeId?: string | null;
  draftOraclePrompt?: string;
  draftOracleMode?: LoreMasterHearingMode;
  draftOracleThreadOverride?: DivergenceThreadId | 'auto';
  previewAction?: DivergencePreviewAction | null;
  previewFlashpointId?: string | null;
  recentPulse?: LiveRipplePulse | null;
}

const SOURCE_LABELS: Record<string, string> = {
  election: 'Election',
  legislation: 'Senate Law',
  conquest: 'Conquest',
  heist: 'Heist',
  force_trial: 'Force Rite',
  career: 'Career',
  diplomatic_summit: 'Summit',
  canon_flashpoint: 'Flashpoint',
  event: 'Story Choice',
  skill_encounter: 'Showdown',
  decree: 'Decree',
  lore_master: 'Lore Oracle',
  age_pulse: 'Galactic Drift',
  world_current: 'Independent world current',
  personal_story: 'Personal testimony',
  auto_tipping: 'Tipping Point',
  regional_maneuver: 'Regional Steer',
  splinter_diplomacy: 'Splinter Diplomacy',
};

export function previewOracleDirectiveRipple(
  state: CharacterState,
  catalog: GameCatalog | null | undefined,
  prompt: string,
  mode: LoreMasterHearingMode = 'divergence_oracle',
  threadOverride: DivergenceThreadId | 'auto' = 'auto'
): LiveOracleRipplePreview | null {
  const clean = prompt.trim();
  if (!clean) return null;

  const divState = ensureReactiveDivergenceState(state);
  const gate = getReactiveDivergenceGateSummary(state, catalog);
  const advisoryOnly = !gate.canSteerSectorThreads;

  const detected = detectDivergenceThreadsFromSpeech(clean);
  const primaryThreadId: DivergenceThreadId =
    mode === 'divergence_oracle' && threadOverride !== 'auto'
      ? threadOverride
      : detected[0] ?? 'diplomatic_reform';
  const secondaryThreadId: DivergenceThreadId | null =
    detected.find((t) => t !== primaryThreadId) ?? null;

  const intentInfo = classifyLoreMasterIntent(clean);
  const isPureWhatIf = intentInfo.intent === 'what_if_inquiry';

  let rawDelta = 10;
  if (mode === 'divergence_oracle') {
    rawDelta = advisoryOnly ? (isPureWhatIf ? 5 : 8) : isPureWhatIf ? 9 : 14;
  } else {
    rawDelta = advisoryOnly ? 6 : mode === 'senate_floor' || mode === 'jedi_council' ? 12 : 10;
  }

  const regionalHearing=gate.canSteerRegionalThreads&&mode!=='divergence_oracle'&&mode!=='cantina_rumor';
  const blocked=isPureWhatIf||(!regionalHearing&&advisoryOnly)||state.sandboxRules?.history==='fixed'||state.localLoreMaster?.transcripts?.some(t=>t.year===state.currentYear&&t.pressureApplied>0);
  const cap=gate.canSteerSectorThreads?100:regionalHearing?REGIONAL_THREAD_PRESSURE_CAP:PERSONAL_THREAD_PRESSURE_CAP;
  const currentPrimary=divState.threads.find(t=>t.id===primaryThreadId);
  const currentProgress=currentPrimary?.progress??0;
  const projectedPrimaryDelta=blocked||!threadExistsInEra(primaryThreadId,state.eraId)?0:Math.max(0,Math.min(rawDelta,cap-currentProgress));
  const projectedPrimaryProgress=currentProgress+projectedPrimaryDelta;
  const secondaryProgress=divState.threads.find(t=>t.id===secondaryThreadId)?.progress??0;
  const projectedSecondaryDelta=blocked||projectedPrimaryDelta===0||!secondaryThreadId||!threadExistsInEra(secondaryThreadId,state.eraId)?0:Math.max(0,Math.min(cap-secondaryProgress,Math.max(2,Math.round(rawDelta*.45))));

  const primaryMeta = getThreadMeta(primaryThreadId);
  const secondaryMeta = secondaryThreadId ? getThreadMeta(secondaryThreadId) : null;
  const counterInfo = getCounterThreadFor(primaryThreadId);

  const summary = blocked
    ? `${intentInfo.intentLabel}: Advisory projection only; no historical pressure will be applied.`
    : secondaryMeta
      ? `${intentInfo.intentLabel}: ${primaryMeta.label} (+${projectedPrimaryDelta}%) with butterfly ripple to ${secondaryMeta.label} (+${projectedSecondaryDelta}%) and backlash on ${counterInfo.label}.`
      : `${intentInfo.intentLabel}: ${primaryMeta.label} (+${projectedPrimaryDelta}%) with counter-pressure on ${counterInfo.label}.`;

  return {
    prompt: clean,
    intentLabel: intentInfo.intentLabel,
    primaryThreadId,
    primaryThreadLabel: primaryMeta.label,
    secondaryThreadId,
    secondaryThreadLabel: secondaryMeta?.label ?? null,
    counterThreadId: counterInfo.id,
    counterThreadLabel: counterInfo.label,
    projectedPrimaryDelta,
    projectedSecondaryDelta,
    projectedPrimaryProgress,
    advisoryOnly:projectedPrimaryDelta===0,
    summary,
  };
}

export function buildLiveRippleTrace(
  state: CharacterState,
  catalog?: GameCatalog | null,
  options: LiveRippleTraceOptions = {}
): LiveRippleTraceSnapshot {
  const divState = ensureReactiveDivergenceState(state);
  const gate = getReactiveDivergenceGateSummary(state, catalog);
  const pinned = getPinnedActiveThreads(divState.threads, 3);
  const allFlashpoints = getCanonFlashpointsForCharacter(state, catalog);
  const lmState = ensureLocalLoreMasterState(state);

  const oraclePreview = options.draftOraclePrompt
    ? previewOracleDirectiveRipple(
        state,
        catalog,
        options.draftOraclePrompt,
        options.draftOracleMode ?? 'divergence_oracle',
        options.draftOracleThreadOverride ?? 'auto'
      )
    : null;

  const previewFlashpoint = options.previewFlashpointId
    ? allFlashpoints.find((fp) => fp.def.id === options.previewFlashpointId) ?? null
    : null;
  const previewFlashpointThreadId = previewFlashpoint
    ? resolveFlashpointThreadId(previewFlashpoint.def)
    : null;

  const chosenId: DivergenceThreadId =
    previewFlashpointThreadId ??
    oraclePreview?.primaryThreadId ??
    (options.selectedThreadId && divState.threads.some((t) => t.id === options.selectedThreadId)
      ? options.selectedThreadId
      : pinned[0]?.id ?? divState.threads[0].id);

  const chosenMeta = getThreadMeta(chosenId);
  const counterId = chosenMeta.counterThreadId;
  const butterflyId =
    oraclePreview?.secondaryThreadId ??
    options.recentPulse?.secondaryThreadId ??
    null;

  // Center column: selected thread + opposing counter-thread + butterfly thread (if active) + top remaining active threads (max 4)
  const centerIds: DivergenceThreadId[] = [chosenId];
  if (!centerIds.includes(counterId)) centerIds.push(counterId);
  if (butterflyId && !centerIds.includes(butterflyId)) centerIds.push(butterflyId);
  for (const t of pinned) {
    if (centerIds.length >= 4) break;
    if (!centerIds.includes(t.id)) centerIds.push(t.id);
  }

  // Compute action preview deltas on center threads
  let actionPreviewText: string | null = null;
  const threadDeltaMap = new Map<DivergenceThreadId, number>();

  if (oraclePreview) {
    threadDeltaMap.set(oraclePreview.primaryThreadId, oraclePreview.projectedPrimaryDelta);
    if (oraclePreview.secondaryThreadId) {
      threadDeltaMap.set(oraclePreview.secondaryThreadId, oraclePreview.projectedSecondaryDelta);
    }
  } else if (previewFlashpoint) {
    const fpThreadId = resolveFlashpointThreadId(previewFlashpoint.def);
    threadDeltaMap.set(fpThreadId, 28);
    actionPreviewText = `Flashpoint preview: "${previewFlashpoint.def.shortLabel}" surges ${getThreadMeta(fpThreadId).label} (+28%), records a scoped historical change and linked splinter movement; no household treasury dividend is promised.`;
  } else if (options.previewAction) {
    const targetThread = divState.threads.find((t) => t.id === chosenId);
    const curProg = targetThread?.progress ?? 0;
    const cap = gate.canEnactCanonFork
      ? 100
      : gate.canSteerRegionalThreads
        ? REGIONAL_THREAD_PRESSURE_CAP
        : PERSONAL_THREAD_PRESSURE_CAP;

    if (options.previewAction === 'steer') {
      const d = Math.max(0, Math.min(cap, curProg + 12) - curProg);
      threadDeltaMap.set(chosenId, d);
      actionPreviewText = `Steer preview: ${chosenMeta.label} +${d}% (to ${Math.min(cap, curProg + 12)}%) and dampens opposing counter-tension.`;
    } else if (options.previewAction === 'compact') {
      threadDeltaMap.set(chosenId, 8);
      actionPreviewText = `Regional Compact preview: anchors a local coalition on a recorded world; no private household dividend.`;
    } else if (options.previewAction === 'stabilize') {
      actionPreviewText = `Stabilize Canon preview: seals ${chosenMeta.label} into "${chosenMeta.stabilizeTitle}", easing galactic heat and counter-backlash.`;
    } else if (options.previewAction === 'compromise') {
      actionPreviewText = `Shadow Compromise preview: locks "${chosenMeta.compromiseTitle}" with stealth trade leverage and moderate divergence.`;
    } else if (options.previewAction === 'fracture') {
      actionPreviewText = `Fracture Canon preview: breaks canon into "${chosenMeta.fractureTitle}", surging divergence and spawning a permanent splinter faction.`;
    }
  }

  const threads: LiveRippleNode[] = centerIds.map((id) => {
    const t = divState.threads.find((th) => th.id === id)!;
    const meta = getThreadMeta(id);
    const isCounter = id === counterId && id !== chosenId;
    const isButterfly = Boolean(butterflyId && id === butterflyId && id !== chosenId && !isCounter);
    const delta = threadDeltaMap.get(id);
    const projectedProgress = delta !== undefined ? Math.min(100, t.progress + delta) : undefined;
    return {
      id: `th_${id}`,
      column: 'thread',
      kind: isCounter ? 'counter_thread' : isButterfly ? 'butterfly_thread' : 'thread',
      label: meta.label,
      sublabel: isCounter
        ? `${t.progress}% · Counter-tension ${t.counterPressure ?? 0}%`
        : isButterfly
          ? `${t.progress}% · Butterfly current`
          : `${t.progress}% · ${t.stage}`,
      accentHex: isCounter ? '#F43F5E' : isButterfly ? '#A78BFA' : meta.accentHex,
      threadId: id,
      progress: t.progress,
      projectedProgress,
      projectedDelta: delta,
      stage: t.stage,
      isCounter,
    };
  });

  // Left column: Draft Oracle Preview (if typing) + Recent Catalysts + Active Decision Ripples (max 4)
  const catalysts: LiveRippleNode[] = [];

  if (oraclePreview) {
    catalysts.push({
      id: 'cat_oracle_draft',
      column: 'catalyst',
      kind: 'oracle_draft',
      label: `Oracle Preview · +${oraclePreview.projectedPrimaryDelta}%`,
      sublabel: oraclePreview.prompt.slice(0, 44),
      accentHex: '#38BDF8',
      threadId: oraclePreview.primaryThreadId,
      secondaryThreadId: oraclePreview.secondaryThreadId,
      isDraft: true,
    });
  }

  const meaningfulLog = divState.inputLog.filter((item) => item.source !== 'age_pulse');
  const matchingLog = meaningfulLog.filter(
    (item) =>
      centerIds.includes(item.threadId) ||
      (item.secondaryThreadId && centerIds.includes(item.secondaryThreadId))
  );
  const chosenInputs = (matchingLog.length > 0 ? matchingLog : meaningfulLog).slice(
    0,
    oraclePreview ? 3 : 4
  );

  for (let idx = 0; idx < chosenInputs.length; idx++) {
    const entry = chosenInputs[idx];
    const meta = getThreadMeta(entry.threadId);
    catalysts.push({
      id: `cat_${entry.id}_${idx}`,
      column: 'catalyst',
      kind: 'catalyst',
      label: `${SOURCE_LABELS[entry.source] ?? 'Choice'} (+${entry.pressureDelta}%)`,
      sublabel: entry.summary.slice(0, 46),
      accentHex: meta.accentHex,
      threadId: entry.threadId,
      secondaryThreadId: entry.secondaryThreadId ?? null,
    });
  }

  // Pull scheduled/recent personal Decision Ripples if room remains
  const decisionRipples = state.decisionRipples ?? [];
  for (const dr of decisionRipples) {
    if (catalysts.length >= 4) break;
    const inferredThread = inferDivergenceThreadForText(
      `${dr.title} ${dr.sourceEventTitle} ${dr.summary}`,
      state
    );
    catalysts.push({
      id: `cat_dr_${dr.id}`,
      column: 'catalyst',
      kind: 'decision_ripple',
      label: dr.status === 'resolved' ? 'Resolved Choice Ripple' : `Pending Ripple (Yr ${dr.triggerYear})`,
      sublabel: dr.title.slice(0, 46),
      accentHex: dr.tone === 'boon' || dr.tone === 'alliance' ? '#4EBA87' : '#E0A43E',
      threadId: centerIds.includes(inferredThread) ? inferredThread : chosenId,
    });
  }

  if (catalysts.length === 0) {
    catalysts.push({
      id: 'cat_baseline',
      column: 'catalyst',
      kind: 'catalyst',
      label: 'Faction Currents',
      sublabel: `${catalog?.factions.find((f) => f.id === state.factionId)?.shortName ?? 'Independent'} baseline drift`,
      accentHex: chosenMeta.accentHex,
      threadId: chosenId,
    });
  }

  // Linked Flashpoints for the chosen thread (enacted, eligible, or era-matching)
  const linkedFlashpoints = allFlashpoints
    .filter((fp) => resolveFlashpointThreadId(fp.def) === chosenId)
    .sort((a, b) => {
      if (a.eligible !== b.eligible) return a.eligible ? -1 : 1;
      if (a.enacted !== b.enacted) return a.enacted ? -1 : 1;
      if (a.eraMatches !== b.eraMatches) return a.eraMatches ? -1 : 1;
      return a.def.minRankTier - b.def.minRankTier;
    });

  // Right column: Splinters, Flashpoints (enacted OR eligible/linked), Ripples, Compacts, Cross-System Echoes (max 4)
  const outcomes: LiveRippleNode[] = [];

  if (previewFlashpoint) {
    const fpThreadId = resolveFlashpointThreadId(previewFlashpoint.def);
    outcomes.push({
      id: `out_fp_${previewFlashpoint.def.id}`,
      column: 'outcome',
      kind: 'flashpoint',
      label: previewFlashpoint.def.shortLabel,
      sublabel: previewFlashpoint.enacted
        ? `Canon Rewritten · +${previewFlashpoint.def.annualCreditDividend.toLocaleString()} cr/yr`
        : previewFlashpoint.eligible
          ? `Ready to Enact · +${previewFlashpoint.def.annualCreditDividend.toLocaleString()} cr/yr`
          : `Flashpoint · Tier ${previewFlashpoint.def.minRankTier}+`,
      accentHex: previewFlashpoint.enacted ? '#4EBA87' : '#E0A43E',
      threadId: fpThreadId,
      flashpointId: previewFlashpoint.def.id,
      isEligibleFlashpoint: previewFlashpoint.eligible,
      isEnactedFlashpoint: previewFlashpoint.enacted,
      isDraft: !previewFlashpoint.enacted,
    });
  }

  // Prioritize splinters connected to visible threads
  const sortedSplinters = [...(divState.splinters ?? [])].sort((a, b) => {
    const aMatch = a.linkedThreadId === chosenId ? 2 : centerIds.includes(a.linkedThreadId) ? 1 : 0;
    const bMatch = b.linkedThreadId === chosenId ? 2 : centerIds.includes(b.linkedThreadId) ? 1 : 0;
    return bMatch - aMatch || b.strength - a.strength;
  });

  for (const sp of sortedSplinters.slice(0, 2)) {
    if (outcomes.length >= 4) break;
    outcomes.push({
      id: `out_spl_${sp.id}`,
      column: 'outcome',
      kind: 'splinter',
      label: sp.name,
      sublabel: `${sp.homeworldName} · ${sp.posture} (${sp.strength})`,
      accentHex:
        sp.posture === 'hostile' ? '#F43F5E' : sp.posture === 'allied' ? '#4EBA87' : '#E0A43E',
      threadId: sp.linkedThreadId,
      splinterId: sp.id,
    });
  }

  // Enacted or Era-Eligible Flashpoints linked to visible threads
  const flashpointCandidates = [
    ...linkedFlashpoints.filter((f) => f.enacted || f.eligible || f.eraMatches),
    ...allFlashpoints.filter((f) => f.enacted || (f.eligible && f.eraMatches)),
  ];
  const seenFp = new Set<string>(previewFlashpoint ? [previewFlashpoint.def.id] : []);
  for (const fp of flashpointCandidates) {
    if (outcomes.length >= 4) break;
    if (seenFp.has(fp.def.id)) continue;
    seenFp.add(fp.def.id);
    const fpThreadId = resolveFlashpointThreadId(fp.def);
    outcomes.push({
      id: `out_fp_${fp.def.id}`,
      column: 'outcome',
      kind: 'flashpoint',
      label: fp.def.shortLabel,
      sublabel: fp.enacted
        ? `Canon Rewritten · +${fp.def.annualCreditDividend.toLocaleString()} cr/yr`
        : fp.eligible
          ? `Flashpoint Ready · +${fp.def.annualCreditDividend.toLocaleString()} cr/yr`
          : `Era Flashpoint · Tier ${fp.def.minRankTier}+`,
      accentHex: fp.enacted ? '#4EBA87' : fp.eligible ? '#F59E0B' : '#94A3B8',
      threadId: fpThreadId,
      flashpointId: fp.def.id,
      isEligibleFlashpoint: fp.eligible,
      isEnactedFlashpoint: fp.enacted,
    });
  }

  for (const rip of divState.ripples.filter((r) => r.active !== false)) {
    if (outcomes.length >= 4) break;
    outcomes.push({
      id: `out_rip_${rip.id}`,
      column: 'outcome',
      kind: 'ripple',
      label: rip.title,
      sublabel: `${rip.forkChoice.replace('_', ' ')} · ${currentRippleScope(state,rip).length?currentRippleScope(state,rip).length+' affected worlds':'archived or unverified scope'}`,
      accentHex: rip.forkChoice === 'stabilize_canon' ? '#4EBA87' : '#38BDF8',
      threadId: rip.threadId,
    });
  }

  for (const cmp of (divState.regionalCompacts ?? []).filter((c) => c.active !== false)) {
    if (outcomes.length >= 4) break;
    outcomes.push({
      id: `out_cmp_${cmp.id}`,
      column: 'outcome',
      kind: 'compact',
      label: cmp.title,
      sublabel: `Regional Compact · ${cmp.homeworldName}`,
      accentHex: '#38BDF8',
      threadId: cmp.threadId,
    });
  }

  if (outcomes.length === 0) {
    outcomes.push({
      id: 'out_projected',
      column: 'outcome',
      kind: 'projected',
      label: chosenMeta.branchName,
      sublabel: 'Projected branch at 65%+',
      accentHex: '#94A3B8',
      threadId: chosenId,
    });
  }

  // Edges connecting catalysts -> threads, thread <-> counter-thread, butterfly cascades, and threads -> outcomes
  const edges: LiveRippleEdge[] = [];
  for (const cat of catalysts) {
    if (!cat.threadId) continue;
    const targetId = centerIds.includes(cat.threadId) ? `th_${cat.threadId}` : `th_${chosenId}`;
    edges.push({
      id: `e_${cat.id}_${targetId}`,
      fromId: cat.id,
      toId: targetId,
      kind: cat.isDraft ? 'preview' : 'catalyst',
      accentHex: cat.accentHex,
      isPreview: Boolean(cat.isDraft),
    });
    if (cat.secondaryThreadId && centerIds.includes(cat.secondaryThreadId) && cat.secondaryThreadId !== cat.threadId) {
      edges.push({
        id: `e_${cat.id}_bf_th_${cat.secondaryThreadId}`,
        fromId: cat.id,
        toId: `th_${cat.secondaryThreadId}`,
        kind: 'butterfly',
        accentHex: '#A78BFA',
        isPreview: Boolean(cat.isDraft),
      });
    }
  }

  if (counterId !== chosenId && centerIds.includes(counterId)) {
    edges.push({
      id: `e_counter_${chosenId}_${counterId}`,
      fromId: `th_${chosenId}`,
      toId: `th_${counterId}`,
      kind: 'counter',
      accentHex: '#F43F5E',
    });
  }

  for (const out of outcomes) {
    const sourceId =
      out.threadId && centerIds.includes(out.threadId) ? `th_${out.threadId}` : `th_${chosenId}`;
    edges.push({
      id: `e_${sourceId}_${out.id}`,
      fromId: sourceId,
      toId: out.id,
      kind: out.isDraft ? 'preview' : 'outcome',
      accentHex: out.accentHex,
      isPreview: Boolean(out.isDraft),
    });
  }

  // Determine focused node & compute exact upstream + downstream highlighted trace path
  const allNodes = [...catalysts, ...threads, ...outcomes];
  const defaultFocusId = oraclePreview
    ? 'cat_oracle_draft'
    : previewFlashpoint
      ? `out_fp_${previewFlashpoint.def.id}`
      : `th_${chosenId}`;
  const focusedNodeId =
    options.focusedNodeId && allNodes.some((n) => n.id === options.focusedNodeId)
      ? options.focusedNodeId
      : defaultFocusId;

  const highlightedNodes = new Set<string>([focusedNodeId]);
  const highlightedEdges = new Set<string>();

  const focusedNode = allNodes.find((n) => n.id === focusedNodeId);
  if (focusedNode) {
    if (focusedNode.column === 'catalyst') {
      // Trace forward: catalyst -> threads -> counter/outcomes
      const directThreads = new Set<string>();
      for (const e of edges) {
        if (e.fromId === focusedNode.id) {
          highlightedEdges.add(e.id);
          highlightedNodes.add(e.toId);
          directThreads.add(e.toId);
        }
      }
      for (const e of edges) {
        if (directThreads.has(e.fromId)) {
          highlightedEdges.add(e.id);
          highlightedNodes.add(e.toId);
        }
      }
    } else if (focusedNode.column === 'thread') {
      // Trace upstream catalysts -> this thread -> counter-thread & downstream outcomes
      for (const e of edges) {
        if (e.toId === focusedNode.id || e.fromId === focusedNode.id) {
          highlightedEdges.add(e.id);
          highlightedNodes.add(e.fromId);
          highlightedNodes.add(e.toId);
        }
      }
    } else {
      // Outcome node: trace upstream thread(s) and their catalysts
      const upstreamThreads = new Set<string>();
      for (const e of edges) {
        if (e.toId === focusedNode.id) {
          highlightedEdges.add(e.id);
          highlightedNodes.add(e.fromId);
          upstreamThreads.add(e.fromId);
        }
      }
      for (const e of edges) {
        if (upstreamThreads.has(e.toId)) {
          highlightedEdges.add(e.id);
          highlightedNodes.add(e.fromId);
        }
      }
    }
  }

  // Build readable 4-stage live trace strip
  const chosenThread = divState.threads.find((t) => t.id === chosenId)!;
  const counterThreadState = divState.threads.find((t) => t.id === counterId);
  const worldEffects = computeActiveDivergenceWorldEffects(state);
  const topCatalyst =
    catalysts.find((c) => highlightedNodes.has(c.id)) ?? catalysts[0];
  const topOutcome =
    outcomes.find((o) => highlightedNodes.has(o.id)) ?? outcomes[0];

  const traceSteps: LiveRippleTraceStep[] = [
    {
      stage: 'Catalyst',
      title: oraclePreview
        ? `Draft Oracle: ${oraclePreview.intentLabel}`
        : options.recentPulse && options.recentPulse.threadId === chosenId
          ? `Live Pulse: ${options.recentPulse.label}`
          : topCatalyst?.label ?? 'Faction Currents',
      detail: oraclePreview
        ? `“${oraclePreview.prompt.slice(0, 56)}”`
        : options.recentPulse && options.recentPulse.threadId === chosenId
          ? options.recentPulse.summary.slice(0, 64)
          : topCatalyst?.sublabel ?? 'Waiting for actions, decrees, or hearings.',
      accentHex: oraclePreview ? '#38BDF8' : topCatalyst?.accentHex ?? chosenMeta.accentHex,
      threadId: chosenId,
      isPreview: Boolean(oraclePreview),
    },
    {
      stage: 'Thread',
      title: `${chosenMeta.label} (${chosenThread.progress}%${
        threadDeltaMap.has(chosenId) ? ` → ${Math.min(100, chosenThread.progress + (threadDeltaMap.get(chosenId) ?? 0))}%` : ''
      })`,
      detail: oraclePreview?.secondaryThreadLabel
        ? `Butterfly cascade → ${oraclePreview.secondaryThreadLabel} (+${oraclePreview.projectedSecondaryDelta}%)`
        : `${chosenThread.stage} · Target: ${chosenMeta.branchName}`,
      accentHex: chosenMeta.accentHex,
      threadId: chosenId,
      isPreview: threadDeltaMap.has(chosenId),
    },
    {
      stage: 'Counter-Current',
      title: counterThreadState
        ? `${counterThreadState.label} (${counterThreadState.counterPressure ?? 0}% tension)`
        : 'Balanced Currents',
      detail: chosenMeta.counterWarning,
      accentHex: '#F43F5E',
      threadId: counterId,
    },
    {
      stage: 'World Ripple',
      title: topOutcome?.label ?? chosenMeta.branchName,
      detail:
        worldEffects.activeModifiers[0] ??
        topOutcome?.sublabel ??
        'Build to 50% for Regional Compact or 65% for Canon Fork.',
      accentHex: topOutcome?.accentHex ?? '#E0A43E',
      threadId: chosenId,
      isPreview: Boolean(previewFlashpoint && !previewFlashpoint.enacted),
    },
  ];

  // Unified Live Ripple Ledger merging Catalysts, Oracle Testimony, Flashpoints, Ripples, Decision Ripples & Cross-System Echoes
  const ledger: LiveRippleLedgerEntry[] = [];

  for (const fp of state.canonDivergences ?? []) {
    const def = allFlashpoints.find((item) => item.def.id === fp.flashpointId)?.def;
    const tId = def ? resolveFlashpointThreadId(def) : chosenId;
    ledger.push({
      id: `led_fp_${fp.flashpointId}`,
      kind: 'flashpoint',
      year: fp.enactedYear,
      sourceLabel: 'Canon Flashpoint',
      title: fp.shortLabel,
      detail: fp.butterflyEffects[0] ?? fp.holoNetHeadline,
      threadId: tId,
      accentHex: '#E0A43E',
      deltaLabel: 'Historical record; no new household dividend',
    });
  }

  for (const rip of divState.ripples.filter((r) => r.active !== false)) {
    ledger.push({
      id: `led_rip_${rip.id}`,
      kind: 'ripple',
      year: rip.enactedYear,
      sourceLabel: rip.forkChoice.replace('_', ' '),
      title: rip.title,
      detail: `${rip.summary} ${currentRippleScope(state,rip).length?'Currently recorded markets: '+currentRippleScope(state,rip).map(id=>catalog?.planets.find(p=>p.id===id)?.name??id).join(', ')+'.':rippleScopeWorldIds(rip).length?'Historical scope retained; no current local market effect.':'No verified market jurisdiction.'}`,
      threadId: rip.threadId,
      accentHex: rip.forkChoice === 'stabilize_canon' ? '#4EBA87' : '#38BDF8',
    });
  }

  for (const cmp of (divState.regionalCompacts ?? []).filter((c) => c.active !== false)) {
    ledger.push({
      id: `led_cmp_${cmp.id}`,
      kind: 'compact',
      year: cmp.enactedYear,
      sourceLabel: 'Regional Compact',
      title: cmp.title,
      detail: `${cmp.homeworldName} · ${cmp.summary}`,
      threadId: cmp.threadId,
      accentHex: '#38BDF8',
      deltaLabel: 'Local public compact; no household dividend',
    });
  }

  for (const tr of lmState.transcripts.slice(0, 6)) {
    ledger.push({
      id: `led_lm_${tr.id}`,
      kind: 'oracle',
      year: tr.year,
      sourceLabel: 'Lore Oracle',
      title: tr.divergenceSummary,
      detail: `“${tr.prompt}”`,
      threadId: tr.linkedThreadId,
      accentHex: '#38BDF8',
      deltaLabel: `+${tr.pressureApplied}%`,
    });
  }

  for (const inp of meaningfulLog.slice(0, 8)) {
    if (inp.source === 'lore_master') continue; // Already represented with full transcript above
    ledger.push({
      id: `led_in_${inp.id}`,
      kind: 'catalyst',
      year: inp.year,
      sourceLabel: inp.actor==='world'?'World · '+(SOURCE_LABELS[inp.source]??inp.source):inp.actorName?inp.actorName+' · '+(SOURCE_LABELS[inp.source]??inp.source):SOURCE_LABELS[inp.source]??inp.source,
      title: getThreadMeta(inp.threadId).label,
      detail: inp.summary,
      threadId: inp.threadId,
      accentHex: getThreadMeta(inp.threadId).accentHex,
      deltaLabel: `+${inp.pressureDelta}%`,
    });
  }

  for (const dr of decisionRipples.slice(0, 5)) {
    const inferred = inferDivergenceThreadForText(
      `${dr.title} ${dr.sourceEventTitle} ${dr.summary}`,
      state
    );
    ledger.push({
      id: `led_dr_${dr.id}`,
      kind: 'decision_ripple',
      year: dr.status === 'resolved' ? dr.triggerYear : dr.createdYear,
      sourceLabel: dr.status === 'resolved' ? 'Resolved Choice' : `Pending Yr ${dr.triggerYear}`,
      title: dr.title,
      detail: dr.summary,
      threadId: inferred,
      accentHex: dr.tone === 'boon' || dr.tone === 'alliance' ? '#4EBA87' : '#F59E0B',
    });
  }

  const crossSystem = deriveCrossSystemRipples(state);
  for (const echo of crossSystem.ripples.filter((r) => r.status !== 'redeemed').slice(0, 3)) {
    const inferred = inferDivergenceThreadForText(
      `${echo.title} ${echo.originDetail} ${echo.payoffSummary}`,
      state
    );
    ledger.push({
      id: `led_cs_${echo.id}`,
      kind: 'echo',
      year: state.currentYear,
      sourceLabel: `${echo.sourceSystem} → ${echo.targetSystem}`,
      title: echo.title,
      detail: echo.payoffSummary,
      threadId: inferred,
      accentHex: '#A78BFA',
    });
  }

  // Sort ledger with most recent first (while keeping non-dated items cleanly ordered)
  ledger.sort((a, b) => (b.year ?? -99999) - (a.year ?? -99999));

  return {
    selectedThreadId: chosenId,
    focusedNodeId,
    catalysts,
    threads,
    outcomes,
    edges,
    highlightedNodeIds: Array.from(highlightedNodes),
    highlightedEdgeIds: Array.from(highlightedEdges),
    traceSteps,
    oraclePreview,
    actionPreviewText,
    linkedFlashpoints,
    ledger: ledger.slice(0, 14),
  };
}

export function getThreadMetaLabel(threadId: DivergenceThreadId): string {
  return DIVERGENCE_THREAD_META.find((m) => m.id === threadId)?.label ?? threadId;
}
