import type {
  CausalGraphEdge,
  CausalGraphNode,
  CausalGraphSnapshot,
  CharacterState,
  DivergenceThreadId,
  GameCatalog,
} from '../types';
import {
  ensureReactiveDivergenceState,
  getPinnedActiveThreads,
  getThreadMeta,
} from './threads';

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
  regional_maneuver: 'Regional Maneuver',
  splinter_diplomacy: 'Splinter Diplomacy',
};

export function buildCausalGraphSnapshot(
  state: CharacterState,
  catalog?: GameCatalog | null,
  selectedThreadId?: DivergenceThreadId | null
): CausalGraphSnapshot {
  const divState = ensureReactiveDivergenceState(state);
  const pinned = getPinnedActiveThreads(divState.threads, 3);
  const chosenId: DivergenceThreadId =
    selectedThreadId && divState.threads.some((t) => t.id === selectedThreadId)
      ? selectedThreadId
      : pinned[0]?.id ?? divState.threads[0].id;

  const chosenMeta = getThreadMeta(chosenId);
  const counterId = chosenMeta.counterThreadId;

  // Center column: selected thread + its opposing counter-thread + top remaining active threads (max 4)
  const centerIds: DivergenceThreadId[] = [chosenId];
  if (!centerIds.includes(counterId)) centerIds.push(counterId);
  for (const t of pinned) {
    if (centerIds.length >= 4) break;
    if (!centerIds.includes(t.id)) centerIds.push(t.id);
  }

  const threads: CausalGraphNode[] = centerIds.map((id) => {
    const t = divState.threads.find((th) => th.id === id)!;
    const meta = getThreadMeta(id);
    const isCounter = id === counterId && id !== chosenId;
    return {
      id: `th_${id}`,
      column: 'thread',
      label: meta.label,
      sublabel: isCounter
        ? `${t.progress}% · Counter-tension ${t.counterPressure ?? 0}%`
        : `${t.progress}% · ${t.stage}`,
      accentHex: isCounter ? '#F43F5E' : meta.accentHex,
      threadId: id,
      progress: t.progress,
      stage: t.stage,
      isCounter,
    };
  });

  // Left column: recent non-drift catalysts matching visible threads (or general recent deeds)
  const meaningfulLog = divState.inputLog.filter((item) => item.source !== 'age_pulse');
  const matchingLog = meaningfulLog.filter(
    (item) => centerIds.includes(item.threadId) || (item.secondaryThreadId && centerIds.includes(item.secondaryThreadId))
  );
  const chosenInputs = (matchingLog.length > 0 ? matchingLog : meaningfulLog).slice(0, 4);

  const catalysts: CausalGraphNode[] =
    chosenInputs.length > 0
      ? chosenInputs.map((entry, idx) => {
          const meta = getThreadMeta(entry.threadId);
          return {
            id: `cat_${entry.id}_${idx}`,
            column: 'catalyst',
            label: SOURCE_LABELS[entry.source] ?? 'Choice',
            sublabel: entry.summary.slice(0, 46),
            accentHex: meta.accentHex,
            threadId: entry.threadId,
          };
        })
      : [
          {
            id: 'cat_baseline',
            column: 'catalyst',
            label: 'Faction Currents',
            sublabel: `${catalog?.factions.find((f) => f.id === state.factionId)?.shortName ?? 'Independent'} baseline drift`,
            accentHex: chosenMeta.accentHex,
            threadId: chosenId,
          },
        ];

  // Right column: active splinters, enacted flashpoints, ripples, and regional compacts (max 4)
  const outcomes: CausalGraphNode[] = [];
  for (const sp of (divState.splinters ?? []).slice(0, 2)) {
    outcomes.push({
      id: `out_spl_${sp.id}`,
      column: 'outcome',
      label: sp.name,
      sublabel: `${sp.homeworldName} · ${sp.posture} (${sp.strength})`,
      accentHex: sp.posture === 'hostile' ? '#F43F5E' : sp.posture === 'allied' ? '#4EBA87' : '#E0A43E',
      threadId: sp.linkedThreadId,
      splinterId: sp.id,
    });
  }
  for (const fp of (state.canonDivergences ?? []).slice(0, 2)) {
    if (outcomes.length >= 4) break;
    outcomes.push({
      id: `out_fp_${fp.flashpointId}`,
      column: 'outcome',
      label: fp.shortLabel,
      sublabel: `Canon Rewritten · +${fp.annualCreditDividend.toLocaleString()} cr/yr`,
      accentHex: '#E0A43E',
      threadId: chosenId,
    });
  }
  for (const rip of divState.ripples.filter((r) => r.active !== false)) {
    if (outcomes.length >= 4) break;
    outcomes.push({
      id: `out_rip_${rip.id}`,
      column: 'outcome',
      label: rip.title,
      sublabel: rip.forkChoice.replace('_', ' '),
      accentHex: rip.forkChoice === 'stabilize_canon' ? '#4EBA87' : '#38BDF8',
      threadId: rip.threadId,
    });
  }
  for (const cmp of (divState.regionalCompacts ?? []).filter((c) => c.active !== false)) {
    if (outcomes.length >= 4) break;
    outcomes.push({
      id: `out_cmp_${cmp.id}`,
      column: 'outcome',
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
      label: chosenMeta.branchName,
      sublabel: 'Projected branch at 65%+',
      accentHex: '#94A3B8',
      threadId: chosenId,
    });
  }

  // Edges connecting catalysts -> threads, thread <-> counter-thread, and threads -> outcomes
  const edges: CausalGraphEdge[] = [];
  for (const cat of catalysts) {
    if (!cat.threadId) continue;
    const targetId = centerIds.includes(cat.threadId) ? `th_${cat.threadId}` : `th_${chosenId}`;
    edges.push({
      id: `e_${cat.id}_${targetId}`,
      fromId: cat.id,
      toId: targetId,
      kind: 'catalyst',
      accentHex: cat.accentHex,
    });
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
      kind: 'outcome',
      accentHex: out.accentHex,
    });
  }

  return {
    selectedThreadId: chosenId,
    catalysts,
    threads,
    outcomes,
    edges,
  };
}
