import React, { useMemo, useState } from 'react';
import {
  Building2,
  Crown,
  Flame,
  GitBranch,
  Globe2,
  Handshake,
  Landmark,
  MapPin,
  RotateCcw,
  Shield,
  Sparkles,
  Swords,
  Users,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { CharacterAvatar } from './CharacterAvatar';
import { getJobById } from '../engine/catalogIndex';
import { playerPortrait } from '../engine/starlight';
import { readMilestoneArchive } from '../engine/chronicle/milestoneArchive';
import { formatGalacticYear } from '../engine/enginePrimitives';
import {
  actOnInheritedTie,
  getPlanetAncestorLegacy,
  getSuccessionLegacyPreview,
  visitAncestralLandmark,
  type AncestorWorldMark,
  type DynastyInheritedTie,
  type InheritedTieAction,
} from '../engine/dynastyLegacy';
import type {
  CanonDivergenceRecord,
  CharacterGender,
  CharacterState,
  DynastyTreeNode,
  GameCatalog,
  ShadowRivalDossier,
} from '../engine/types';

type DynastySubTab = 'tree' | 'ties' | 'worlds';

interface DynastyFamilyTreeSvgProps {
  state: CharacterState;
  catalog?: GameCatalog;
  onVisit?: (id: string) => void;
  onTravel?: (planetId: string) => void;
  onCommitState?: (next: CharacterState, notice?: string) => void;
  dynastyName: string;
  nodes: DynastyTreeNode[];
  canonDivergences?: CanonDivergenceRecord[];
  bloodFeudRivals?: ShadowRivalDossier[];
  onCommuneEcho?: (ancestorName: string) => void;
  initialSubTab?: DynastySubTab;
}

const VALID_GENDERS = new Set<CharacterGender>(['male', 'female', 'non-binary']);
function asGender(raw?: string): CharacterGender | undefined {
  const lower = raw?.toLowerCase();
  return lower && VALID_GENDERS.has(lower as CharacterGender)
    ? (lower as CharacterGender)
    : undefined;
}

export const DynastyFamilyTreeSvg: React.FC<DynastyFamilyTreeSvgProps> = ({
  state,
  catalog,
  onVisit,
  onTravel,
  onCommitState,
  dynastyName,
  nodes,
  canonDivergences = [],
  bloodFeudRivals = [],
  onCommuneEcho,
  initialSubTab = 'tree',
}) => {
  const [subTab, setSubTab] = useState<DynastySubTab>(initialSubTab);
  const [selectedId, setSelectedId] = useState<string | null>(`node_char_${state.id}`);
  const [genFilter, setGenFilter] = useState<number | 'all'>('all');
  const [zoom, setZoom] = useState<number>(1);
  const [feedback, setFeedback] = useState<string | null>(null);

  const generationsList = useMemo(() => {
    const set = new Set<number>();
    for (const n of nodes) set.add(n.generation);
    return Array.from(set).sort((a, b) => a - b);
  }, [nodes]);

  const filteredNodes = useMemo(
    () => (genFilter === 'all' ? nodes : nodes.filter((n) => n.generation === genFilter)),
    [nodes, genFilter],
  );

  const layout = useMemo(() => {
    const byGen = new Map<number, DynastyTreeNode[]>();
    for (const n of filteredNodes) {
      const list = byGen.get(n.generation) ?? [];
      list.push(n);
      byGen.set(n.generation, list);
    }
    const gens = Array.from(byGen.keys()).sort((a, b) => a - b);
    const cardW = 228;
    const cardH = 74;
    const gapX = 28;
    const gapY = 50;
    const leftGutter = 58;

    const maxCols = Math.max(1, ...Array.from(byGen.values()).map((l) => l.length));
    const contentW = maxCols * (cardW + gapX) - gapX;
    const width = leftGutter + contentW + 24;
    const height = Math.max(110, gens.length * (cardH + gapY) - gapY + 40);

    const coords = new Map<string, { x: number; y: number; node: DynastyTreeNode }>();
    const genRows: Array<{ gen: number; y: number }> = [];

    gens.forEach((g, rowIdx) => {
      const row = byGen.get(g) ?? [];
      // Put founder/heir first, spouse adjacent, children ordered cleanly
      const ordered = [...row].sort((a, b) => {
        const rank = (r: DynastyTreeNode['role']) =>
          r === 'founder' ? 0 : r === 'heir' ? 1 : r === 'spouse' ? 2 : 3;
        return rank(a.role) - rank(b.role);
      });
      const rowWidth = ordered.length * cardW + Math.max(0, ordered.length - 1) * gapX;
      const startX = leftGutter + (contentW - rowWidth) / 2;
      const y = 20 + rowIdx * (cardH + gapY);
      genRows.push({ gen: g, y });
      ordered.forEach((node, colIdx) => {
        coords.set(node.id, {
          x: startX + colIdx * (cardW + gapX),
          y,
          node,
        });
      });
    });

    const edges: Array<{
      x1: number;
      y1: number;
      x2: number;
      y2: number;
      isSpouse: boolean;
      isDirectLine: boolean;
    }> = [];
    for (const entry of coords.values()) {
      if (!entry.node.parentId) continue;
      const parent = coords.get(entry.node.parentId);
      if (!parent) continue;
      const isSpouse = entry.node.role === 'spouse';
      const isDirectLine =
        (parent.node.role === 'founder' || parent.node.role === 'heir') &&
        (entry.node.role === 'heir' || entry.node.id === `node_char_${state.id}`);
      edges.push({
        x1: isSpouse ? parent.x + cardW : parent.x + cardW / 2,
        y1: isSpouse ? parent.y + cardH / 2 : parent.y + cardH,
        x2: isSpouse ? entry.x : entry.x + cardW / 2,
        y2: isSpouse ? entry.y + cardH / 2 : entry.y,
        isSpouse,
        isDirectLine,
      });
    }

    return { width, height, cardW, cardH, coords, edges, genRows };
  }, [filteredNodes, state.id]);

  const selectedNode =
    filteredNodes.find((n) => n.id === selectedId) ??
    nodes.find((n) => n.id === selectedId) ??
    filteredNodes[filteredNodes.length - 1] ??
    nodes[nodes.length - 1] ??
    null;

  const relative = (id: string) => state.relationships.find((r) => `node_rel_${r.id}` === id);
  const selectedRelative = selectedNode ? relative(selectedNode.id) : undefined;

  const resolveNodePortrait = (node: DynastyTreeNode) => {
    if (node.id === `node_char_${state.id}`) {
      return playerPortrait(state,state.age,catalog?getJobById(catalog,state.currentJobId):undefined);
    }
    const rel = relative(node.id);
    if (rel) {
      return {
        name: rel.name,
        speciesId: rel.speciesId || rel.species,
        gender: rel.gender,
        age: rel.age ?? (node.role === 'child' ? 0 : 25),
        factionId: '',
        alive: rel.alive !== false,
      };
    }
    if (node.speciesId) {
      return {
        name: node.name,
        speciesId: node.speciesId,
        gender: asGender(node.gender),
        age: node.age ?? Math.max(22, (node.deathYear ?? state.currentYear) - node.birthYear),
        factionId: node.factionId ?? '',
        alive: node.alive,
      };
    }
    const genRec = state.dynastyLegacy?.generations.find((g) => `node_char_${g.id}` === node.id);
    if (genRec) {
      return {
        name: genRec.name,
        speciesId: genRec.speciesId,
        gender: genRec.gender,
        age: genRec.age,
        factionId: genRec.factionId,
        alive: genRec.alive,
      };
    }
    return null;
  };

  const legacyPreview = useMemo(
    () => (catalog ? getSuccessionLegacyPreview(state, catalog) : null),
    [state, catalog],
  );

  const inheritedTies: DynastyInheritedTie[] = state.dynastyLegacy?.inheritedTies ?? [];
  const activeInheritedTies = inheritedTies.filter(
    (t) => t.status === 'active' || t.status === 'escalated',
  );
  const isMultiGen = (state.generation ?? 1) > 1 || (state.dynastyLegacy?.generations.length ?? 0) > 0;
  const displayAllies: DynastyInheritedTie[] = isMultiGen
    ? inheritedTies.filter((t) => t.kind === 'political_ally')
    : (legacyPreview?.politicalAllies ?? []);
  const displayRivals: DynastyInheritedTie[] = isMultiGen
    ? inheritedTies.filter((t) => t.kind === 'family_rival')
    : (legacyPreview?.familyRivals ?? []);

  const inheritedWorldMarks: AncestorWorldMark[] = Object.values(
    state.dynastyLegacy?.worldMarks ?? {},
  ).sort(
    (a, b) =>
      b.landmarks.length - a.landmarks.length ||
      Math.abs(b.reputationDelta) - Math.abs(a.reputationDelta),
  );
  const displayWorldMarks: AncestorWorldMark[] =
    inheritedWorldMarks.length > 0 ? inheritedWorldMarks : (legacyPreview?.shapedWorlds ?? []);

  const handleTieAction = (tieId: string, action: InheritedTieAction) => {
    if (!catalog || !onCommitState) return;
    const res = actOnInheritedTie(state, catalog, tieId, action);
    setFeedback(res.message);
    if (res.success && res.state !== state) {
      onCommitState(res.state, res.message);
    }
  };

  const handleVisitWorld = (planetId: string) => {
    if (!catalog || !onCommitState) return;
    const res = visitAncestralLandmark(state, catalog, planetId);
    setFeedback(res.message);
    if (res.success && res.state !== state) {
      onCommitState(res.state, res.message);
    }
  };

  const selectedPortrait = selectedNode ? resolveNodePortrait(selectedNode) : null;
  const selectedGenRec = selectedNode
    ? state.dynastyLegacy?.generations.find((g) => `node_char_${g.id}` === selectedNode.id)
    : undefined;
  const currentNodeId='node_char_'+state.id;
  const selectedMoments=selectedNode?.id===currentNodeId?(readMilestoneArchive(state.milestoneArchive,state.id,state.currentYear,state.age)?.entries??[]).slice(0,3):selectedGenRec?.recordedMoments??[];
  const playedNodes=nodes.filter(n=>n.id===currentNodeId||state.dynastyLegacy?.generations.some(g=>'node_char_'+g.id===n.id)).sort((a,b)=>a.generation-b.generation);
  const selectedPlanets = selectedNode?.planetsShaped ?? selectedGenRec?.planetsShaped ?? [];
  const selectedBusinesses = selectedNode?.businessesFounded ?? selectedGenRec?.businessesFounded ?? [];
  const selectedHomeworld = selectedNode?.homeworld ?? selectedGenRec?.homeworld;

  const tabs: Array<{ id: DynastySubTab; label: string; count?: number }> = [
    { id: 'tree', label: 'Lineage Tree', count: nodes.length },
    {
      id: 'ties',
      label: 'Allies & Rivalries',
      count: isMultiGen ? activeInheritedTies.length : displayAllies.length + displayRivals.length,
    },
    { id: 'worlds', label: 'Ancestor Worlds', count: displayWorldMarks.length },
  ];

  return (
    <div data-testid="dynasty-family-tree" className="space-y-3">
      {/* Header Summary Strip — Clean unboxed metadata */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="inline-flex items-center gap-1.5 text-sm font-bold text-white">
            <Crown className="w-4 h-4 text-[#E0A43E] shrink-0" aria-hidden="true" />
            <span>House {dynastyName}</span>
          </div>
          <div className="text-[11px] font-mono-tabular text-[#94A3B8]">
            <span>
              {generationsList.length} {generationsList.length === 1 ? 'generation' : 'generations'}
            </span>
            <span aria-hidden="true"> · </span>
            <span>
              {nodes.length} {nodes.length === 1 ? 'portrait' : 'portraits'}
            </span>
            <span aria-hidden="true"> · </span>
            <span>
              {displayWorldMarks.length}{' '}
              {displayWorldMarks.length === 1 ? 'shaped world' : 'shaped worlds'}
            </span>
          </div>
        </div>

        {/* 3-Tab Segmented Switcher */}
        <div
          role="tablist"
          aria-label="Dynasty chronicle views"
          className="w-full sm:w-auto grid grid-cols-3 sm:inline-flex items-center gap-1 rounded-lg border border-[#243449] bg-[#090F18] p-1"
        >
          {tabs.map((t, idx) => {
            const active = subTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={active}
                data-testid={`dynasty-tab-${t.id}`}
                onClick={() => {
                  setSubTab(t.id);
                  setFeedback(null);
                }}
                onKeyDown={(e) => {
                  if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
                  e.preventDefault();
                  const next = tabs[(idx + (e.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length];
                  setSubTab(next.id);
                }}
                className={`min-h-[38px] px-1.5 sm:px-2.5 rounded-md text-[11px] sm:text-xs font-semibold whitespace-nowrap shrink-0 transition-colors inline-flex items-center justify-center gap-1 ${
                  active
                    ? 'bg-[#D98A2B] text-[#090B0E]'
                    : 'text-[#B4C3D4] hover:text-white hover:bg-white/[0.06]'
                }`}
              >
                <span className="truncate">{t.label}</span>
                {typeof t.count === 'number' && t.count > 0 && (
                  <span
                    className={`font-mono-tabular text-[10px] sm:text-[11px] font-bold shrink-0 ${
                      active ? 'text-[#090B0E]/80' : 'text-[#8FA0B5]'
                    }`}
                  >
                    {t.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {feedback && (
        <div
          role="status"
          data-testid="dynasty-action-feedback"
          className="rounded-lg border border-[#E0A43E]/45 bg-[#1B160C] px-3 py-2 text-xs text-[#FDE68A]"
        >
          {feedback}
        </div>
      )}

      {/* ── TAB 1: INTERACTIVE LINEAGE TREE ── */}
      {subTab === 'tree' && (
        <div className="space-y-3" role="tabpanel" aria-label="Lineage Tree">
          <div className="flex flex-wrap items-center justify-between gap-2">
            {/* Generation Filter */}
            <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Filter by generation">
              <button
                type="button"
                data-testid="dynasty-gen-all"
                aria-pressed={genFilter === 'all'}
                onClick={() => setGenFilter('all')}
                className={`min-h-[36px] px-2.5 rounded-md text-[11px] font-semibold whitespace-nowrap border transition-colors ${
                  genFilter === 'all'
                    ? 'border-[#E0A43E] bg-[#241B0F] text-[#FDE68A]'
                    : 'border-[#243449] bg-[#101824] text-[#94A3B8] hover:text-white'
                }`}
              >
                All Gens
              </button>
              {generationsList.length > 1 &&
                generationsList.map((g) => (
                  <button
                    key={g}
                    type="button"
                    data-testid={`dynasty-gen-${g}`}
                    aria-pressed={genFilter === g}
                    onClick={() => setGenFilter(g)}
                    className={`min-h-[36px] px-2.5 rounded-md text-[11px] font-semibold whitespace-nowrap border transition-colors ${
                      genFilter === g
                        ? 'border-[#E0A43E] bg-[#241B0F] text-[#FDE68A]'
                        : 'border-[#243449] bg-[#101824] text-[#94A3B8] hover:text-white'
                    }`}
                  >
                    Gen {g}
                  </button>
                ))}
            </div>

            {/* Zoom Controls */}
            <div className="flex items-center gap-1">
              <button
                type="button"
                aria-label="Zoom out family tree"
                onClick={() => setZoom((z) => Math.max(0.7, +(z - 0.15).toFixed(2)))}
                className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-md border border-[#243449] bg-[#101824] text-[#CBD5E1] hover:text-white"
              >
                <ZoomOut className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
              <span className="font-mono-tabular text-[11px] text-[#94A3B8] w-11 text-center">
                {Math.round(zoom * 100)}%
              </span>
              <button
                type="button"
                aria-label="Zoom in family tree"
                onClick={() => setZoom((z) => Math.min(1.45, +(z + 0.15).toFixed(2)))}
                className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-md border border-[#243449] bg-[#101824] text-[#CBD5E1] hover:text-white"
              >
                <ZoomIn className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
              {zoom !== 1 && (
                <button
                  type="button"
                  aria-label="Reset zoom"
                  onClick={() => setZoom(1)}
                  className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-md border border-[#243449] bg-[#101824] text-[#CBD5E1] hover:text-white"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>

          {/* Interactive SVG Tree Canvas */}
          <div className="rounded-xl border border-[#1E2C3E] bg-[#060A11] overflow-auto max-h-[420px]">
            <svg
              width={zoom === 1 ? undefined : Math.round(layout.width * zoom)}
              height={zoom === 1 ? undefined : Math.round(layout.height * zoom)}
              viewBox={`0 0 ${layout.width} ${layout.height}`}
              style={
                zoom === 1
                  ? { width: '100%', maxWidth: `${layout.width}px`, height: 'auto' }
                  : undefined
              }
              className="block mx-auto max-w-none"
              role="group"
              aria-label={`House ${dynastyName} Interactive Dynasty Tree`}
            >
              {/* Generation Guide Rows */}
              {layout.genRows.map(({ gen, y }) => (
                <g key={`row_${gen}`}>
                  <line
                    x1={10}
                    y1={y + layout.cardH / 2}
                    x2={layout.width - 10}
                    y2={y + layout.cardH / 2}
                    stroke="#1E2C3E"
                    strokeWidth={1}
                    strokeDasharray="3 5"
                    opacity={0.45}
                  />
                  <text
                    x={12}
                    y={y + layout.cardH / 2 - 6}
                    fill="#64748B"
                    fontSize={9}
                    fontFamily="monospace"
                    fontWeight={700}
                  >
                    GEN {gen}
                  </text>
                </g>
              ))}

              {/* Lineage Connectors */}
              {layout.edges.map((e, i) => (
                <path
                  key={i}
                  d={
                    e.isSpouse
                      ? `M ${e.x1} ${e.y1} L ${e.x2} ${e.y2}`
                      : `M ${e.x1} ${e.y1} C ${e.x1} ${(e.y1 + e.y2) / 2}, ${e.x2} ${(e.y1 + e.y2) / 2}, ${e.x2} ${e.y2}`
                  }
                  fill="none"
                  stroke={e.isSpouse ? '#F472B6' : e.isDirectLine ? '#E0A43E' : '#38BDF8'}
                  strokeWidth={e.isSpouse ? 1.5 : e.isDirectLine ? 2.5 : 1.8}
                  strokeDasharray={e.isSpouse ? '4 4' : undefined}
                  opacity={e.isDirectLine ? 0.92 : 0.72}
                />
              ))}

              {/* Bloodline Member Nodes */}
              {Array.from(layout.coords.values()).map(({ x, y, node }) => {
                const portrait = resolveNodePortrait(node);
                const isSelected = selectedNode?.id === node.id;
                const isCurrentPlayer = node.id === `node_char_${state.id}`;
                const stroke = node.forceGhost
                  ? '#7DD3FC'
                  : isSelected
                    ? '#E0A43E'
                    : isCurrentPlayer
                      ? '#38BDF8'
                      : node.role === 'spouse'
                        ? '#F472B6'
                        : node.alive
                          ? '#4EBA87'
                          : '#475569';
                const roleTag = isCurrentPlayer
                  ? 'ACTIVE HEIR'
                  : node.forceGhost
                    ? 'FORCE SPIRIT'
                    : node.role.toUpperCase();
                return (
                  <g
                    key={node.id}
                    transform={`translate(${x}, ${y})`}
                    role="button"
                    aria-pressed={isSelected}
                    tabIndex={0}
                    data-testid={`dynasty-node-${node.id}`}
                    aria-label={`Inspect ${node.name}, Generation ${node.generation}, ${node.role}`}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setSelectedId(node.id);
                      }
                    }}
                    onClick={() => setSelectedId(node.id)}
                    className="cursor-pointer"
                  >
                    <rect
                      width={layout.cardW}
                      height={layout.cardH}
                      rx={12}
                      fill={
                        node.forceGhost
                          ? '#0B2033'
                          : isSelected
                            ? '#162132'
                            : '#0F1724'
                      }
                      stroke={stroke}
                      strokeWidth={isSelected ? 2.4 : 1.4}
                    />
                    {portrait ? (
                      <foreignObject x="10" y="16" width="42" height="42">
                        <CharacterAvatar {...portrait} size="sm" />
                      </foreignObject>
                    ) : (
                      <g transform="translate(31 37)" fill={stroke}>
                        <title>Archived likeness</title>
                        <circle r="19" fill="#12233b" stroke={stroke} />
                        <circle r="6" cy="-5" />
                        <path d="M-12 11Q0 -8 12 11Q0 20 -12 11" />
                      </g>
                    )}
                    <text
                      x={60}
                      y={20}
                      fill={node.forceGhost ? '#7DD3FC' : isCurrentPlayer ? '#38BDF8' : '#E0A43E'}
                      fontSize={9}
                      fontFamily="monospace"
                      fontWeight={700}
                    >
                      GEN {node.generation} · {roleTag}
                    </text>
                    <text x={60} y={39} fill="#FFFFFF" fontSize={12.5} fontWeight={700}>
                      {node.name.length > 19 ? `${node.name.slice(0, 18)}…` : node.name}
                    </text>
                    <text x={60} y={56} fill="#94A3B8" fontSize={9.5} fontFamily="monospace">
                      {node.careerTitle.length > 23
                        ? `${node.careerTitle.slice(0, 22)}…`
                        : node.careerTitle}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          <section data-testid="legacy-era-comparison" className="rounded-xl border border-[#243449] bg-[#0F1724] p-3 space-y-2 text-xs">
            <h4 className="text-sm font-bold">Lives in this family</h4>
            <p className="text-[#94A3B8]">Played generations only. Choose a life to inspect its record.</p>
            <div className="grid gap-2 sm:grid-cols-2">{playedNodes.map(n=><button type="button" key={n.id} aria-pressed={selectedNode?.id===n.id} onClick={()=>{setGenFilter('all');setSelectedId(n.id)}} className="min-h-[44px] break-words rounded-lg border border-[#344359] p-2 text-left">
              <b>Gen {n.generation} · {n.name}</b><br/><span className="text-[#CBD5E1]">{n.careerTitle} · {n.id===currentNodeId?'Current life':'Recorded predecessor'}</span>
            </button>)}</div>
          </section>
          {state.handoffReceipt&&<details data-testid="legacy-handoff-receipt" className="rounded-xl border border-[#243449] bg-[#0F1724] p-3 space-y-2 text-xs">
            <summary className="min-h-[44px] flex items-center font-semibold cursor-pointer">Last completed estate handoff</summary>
            <p>{formatGalacticYear(state.handoffReceipt.year)} · {state.handoffReceipt.mode==='early'?'Living retirement':'After death'} · {state.handoffReceipt.willDirectiveId.replaceAll('_',' ')}</p>
            <div className="grid grid-cols-2 gap-2">
              <p>Gross parent credits<br/><b>{state.handoffReceipt.grossCredits.toLocaleString()} cr</b></p>
              <p>Outstanding estate liabilities<br/><b>{state.handoffReceipt.inheritance.debt.toLocaleString()} cr</b></p>
              <p>Calculated share<br/><b>{state.handoffReceipt.inheritance.creditsShare.toLocaleString()} cr</b></p>
              <p>Heir starting credits<br/><b>{state.handoffReceipt.transferredCredits.toLocaleString()} cr</b></p>
            </div>
            {state.handoffReceipt.parentBalance?<div className="space-y-1" data-testid="legacy-handoff-parent-balance">
              <p>Signed parent household balance: <b data-testid="legacy-handoff-signed-credits">{state.handoffReceipt.parentBalance.signedCredits.toLocaleString()} cr</b></p>
              <p>Overdraft already included in that balance: <b data-testid="legacy-handoff-overdraft">{state.handoffReceipt.parentBalance.overdraftLiability.toLocaleString()} cr</b></p>
              <p className="text-[#94A3B8]">Historical predecessor liability only; no debt was inherited from this balance.</p>
            </div>:<p className="text-[#94A3B8]" data-testid="legacy-handoff-balance-unknown">An older receipt: the signed parent balance and any overdraft were not separately recorded.</p>}
            <p>Company: {state.handoffReceipt.company.receives?state.handoffReceipt.company.name:'Not received'} · Consortium: {state.handoffReceipt.consortium.receives?state.handoffReceipt.consortium.name:'Not received'}</p>
            {([['Ships',state.handoffReceipt.transferredStarshipIds],['Assets',state.handoffReceipt.transferredAssetIds],['Properties',state.handoffReceipt.transferredPropertyIds],['Venues',state.handoffReceipt.transferredVenueIds]] as const).map(([label,ids])=><div key={label} className="break-all"><b>{label} ({ids.length})</b><p>{ids.join(', ')||'None'}</p></div>)}
            <p className="text-[#94A3B8]">Historical settlement only. Assets and balances may have changed since this handoff.</p>
          </details>}
          {/* Selected Ancestor / Bloodline Dossier */}
          {selectedNode && (
            <div
              data-testid="dynasty-selected-dossier"
              className="rounded-xl border border-[#243449] bg-[#0F1724] p-4 space-y-3 text-xs"
            >
              <div className="flex items-start gap-3">
                {selectedPortrait && (
                  <div className="shrink-0 pt-0.5">
                    <CharacterAvatar {...selectedPortrait} size="md" />
                  </div>
                )}
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h4 className="text-sm font-bold text-white inline-flex items-center gap-1.5">
                      {selectedNode.forceGhost && (
                        <Sparkles className="w-3.5 h-3.5 text-[#7DD3FC]" aria-hidden="true" />
                      )}
                      <span>{selectedNode.name}</span>
                    </h4>
                    <span className="font-mono-tabular text-[11px] text-[#E0A43E]">
                      Gen {selectedNode.generation} · {selectedNode.eraName} ·{' '}
                      {selectedNode.id===currentNodeId&&selectedNode.alive
                        ? 'Living'
                        : selectedNode.forceGhost
                          ? 'Force Spirit'
                          : selectedNode.deathYear!=null&&!selectedNode.id.startsWith('node_anc_')?'Deceased':'Last known'}
                    </span>
                  </div>

                  <div className="font-mono-tabular text-[11px] text-[#94A3B8]">
                    <span>{selectedNode.careerTitle}</span>
                    <span aria-hidden="true"> · </span>
                    <span>{selectedNode.alignmentLabel}</span>
                    {selectedHomeworld && (
                      <>
                        <span aria-hidden="true"> · </span>
                        <span>{selectedHomeworld}</span>
                      </>
                    )}
                    <span aria-hidden="true"> · </span>
                    <span>
                      {selectedNode.id.startsWith('node_anc_')?'Dates not verified':formatGalacticYear(selectedNode.birthYear)}
                      {selectedNode.id.startsWith('node_anc_')?'':selectedNode.deathYear != null? ` – ${formatGalacticYear(selectedNode.deathYear)}`:selectedNode.id===currentNodeId?' – Present':selectedGenRec?` · last played ${formatGalacticYear(selectedGenRec.endYear)}`:' · last known'}
                    </span>
                    {selectedNode.creditsPeak > 0 && (
                      <>
                        <span aria-hidden="true"> · </span>
                        <span>Peak {selectedNode.creditsPeak.toLocaleString()} cr</span>
                      </>
                    )}
                  </div>

                  <p className="text-[#CBD5E1] leading-relaxed">{selectedNode.notableDeed}</p>
                  {selectedNode.age!=null&&<p>Recorded age: {selectedNode.age}</p>}
                  {selectedGenRec?.alive&&<p className="text-[#86EFAC]">Retired alive at handoff; later status not assumed.</p>}
                </div>
              </div>

              <section data-testid="legacy-recorded-moments" className="border-t border-white/10 pt-2 space-y-2">
                <h5 className="font-semibold">Recorded decisions and milestones</h5>
                {selectedMoments.length?selectedMoments.map(m=><article key={m.id+'/'+m.year} className="break-words rounded-lg border border-[#243449] p-2"><b>{m.title}</b><p className="text-[#94A3B8]">{formatGalacticYear(m.year)} · Age {m.age}</p><p>{m.body}</p></article>):<p className="text-[#94A3B8]">No preserved moments are available for this person.</p>}
              </section>
              {(selectedPlanets.length > 0 || selectedBusinesses.length > 0) && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 border-t border-white/[0.08] pt-2.5 text-[11px]">
                  {selectedPlanets.length > 0 && (
                    <div className="text-[#CBD5E1]">
                      <span className="font-semibold text-[#7DD3FC]">Worlds associated: </span>
                      {selectedPlanets.join(', ')}
                    </div>
                  )}
                  {selectedBusinesses.length > 0 && (
                    <div className="text-[#CBD5E1]">
                      <span className="font-semibold text-[#FDE68A]">Recorded enterprises (ownership or association): </span>
                      {selectedBusinesses.join(', ')}
                    </div>
                  )}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2 pt-1">
                {selectedRelative && onVisit && (
                  <button
                    type="button"
                    onClick={() => onVisit(selectedRelative.id)}
                    className="min-h-[38px] inline-flex items-center gap-1.5 rounded-lg border border-[#38BDF8]/45 bg-[#0A1D2E] px-3 text-xs font-semibold text-[#9ED8FF] hover:bg-[#102940] whitespace-nowrap"
                  >
                    <Users className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>View relationship</span>
                  </button>
                )}
                {displayWorldMarks.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setSubTab('worlds')}
                    className="min-h-[38px] inline-flex items-center gap-1.5 rounded-lg border border-[#243449] bg-[#131F2E] px-3 text-xs font-semibold text-[#CBD5E1] hover:text-white whitespace-nowrap"
                  >
                    <Globe2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Inspect ancestor worlds ({displayWorldMarks.length})</span>
                  </button>
                )}
                {onCommuneEcho && (
                  <button
                    type="button"
                    onClick={() => onCommuneEcho(selectedNode.name)}
                    className="min-h-[38px] inline-flex items-center gap-1.5 rounded-lg border border-[#38BDF8]/45 bg-[#0A1D2E] px-3 text-xs font-semibold text-[#7DD3FC] hover:bg-[#102940] whitespace-nowrap"
                  >
                    <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Commune with Echoes</span>
                  </button>
                )}
              </div>
            </div>
          )}

          {(canonDivergences.length > 0 || bloodFeudRivals.length > 0) && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
              {canonDivergences.length > 0 && (
                <div className="rounded-xl border border-[#38BDF8]/30 bg-[#0A1826] p-3 space-y-1">
                  <div className="inline-flex items-center gap-1.5 font-mono-tabular text-[11px] font-bold text-[#7DD3FC]">
                    <GitBranch className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Canon Divergences ({canonDivergences.length})</span>
                  </div>
                  <div className="text-[#CBD5E1] leading-snug">
                    {canonDivergences
                      .map((d) => `${d.shortLabel} (Gen ${d.enactedByGeneration})`)
                      .join(' · ')}
                  </div>
                </div>
              )}

              {bloodFeudRivals.length > 0 && (
                <div className="rounded-xl border border-[#F87171]/30 bg-[#231015] p-3 space-y-1">
                  <div className="inline-flex items-center gap-1.5 font-mono-tabular text-[11px] font-bold text-[#FCA5A5]">
                    <Flame className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Shadow Blood Feuds ({bloodFeudRivals.length})</span>
                  </div>
                  <div className="text-[#FECACA] leading-snug">
                    {bloodFeudRivals
                      .map((r) => `${r.name} (Gen ${r.bloodFeudGeneration})`)
                      .join(' · ')}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ── TAB 2: INHERITED POLITICAL ALLIES & FAMILY RIVALRIES ── */}
      {subTab === 'ties' && (
        <div
          data-testid="dynasty-ties-panel"
          role="tabpanel"
          aria-label="Inherited Political Allies and Family Rivalries"
          className="space-y-3 text-xs"
        >
          {!isMultiGen && (
            <p className="text-[#94A3B8]">
              Generation 1 Preview — Strong faction alliances (+45), close friends (+72), and sworn
              rivals (−35 or lower) will carry forward to Generation 2 when you pass on the
              chronicle.
            </p>
          )}
          {isMultiGen && (
            <p className="text-[#94A3B8]">
              Reputations forged by earlier generations remain alive. You may resolve one inherited
              alliance or blood feud each year from Age 16.
            </p>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {/* Political Allies Column */}
            <div className="rounded-xl border border-[#243449] bg-[#0F1724] p-3.5 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 font-bold text-[#7DD3FC]">
                  <Handshake className="w-4 h-4" aria-hidden="true" />
                  <span>Political Allies ({displayAllies.length})</span>
                </span>
              </div>
              {displayAllies.length === 0 ? (
                <p className="text-[#8FA0B5]">
                  No enduring family alliances yet. Build +45 faction standing or +72 personal
                  bonds to earn patrons for your heirs.
                </p>
              ) : (
                <div className="space-y-2.5 divide-y divide-white/[0.06]">
                  {displayAllies.map((tie) => {
                    const canAct =
                      isMultiGen &&
                      Boolean(catalog && onCommitState) &&
                      tie.status === 'active' &&
                      state.age >= 16 &&
                      !state.prison &&
                      state.dynastyLegacy?.lastDiplomacyYear !== state.currentYear;
                    return (
                      <div key={tie.id} className="pt-2 first:pt-0 space-y-1.5">
                        <div className="flex flex-wrap items-baseline justify-between gap-1">
                          <strong className="text-white">{tie.name}</strong>
                          <span className="font-mono-tabular text-[11px] text-[#7DD3FC]">
                            Gen {tie.originGeneration} · {tie.status === 'honored' ? 'Honored' : `Strength ${tie.intensity}`}
                          </span>
                        </div>
                        <div className="text-[11px] text-[#94A3B8]">{tie.subtitle}</div>
                        <p className="text-[#CBD5E1] leading-snug">{tie.reason}</p>
                        {tie.resolvedNote && (
                          <div className="text-[11px] text-[#86EFAC]">{tie.resolvedNote}</div>
                        )}
                        {isMultiGen && tie.status === 'active' && onCommitState && catalog && (
                          <button
                            type="button"
                            data-testid={`tie-invoke-${tie.id}`}
                            disabled={!canAct}
                            onClick={() => handleTieAction(tie.id, 'invoke_ally')}
                            className="min-h-[38px] px-3 rounded-lg border border-[#38BDF8]/50 bg-[#0A1D2E] text-xs font-semibold text-[#9ED8FF] hover:bg-[#102940] disabled:opacity-45 whitespace-nowrap"
                          >
                            Invoke Alliance · 1 AP
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Family Rivalries Column */}
            <div className="rounded-xl border border-[#243449] bg-[#0F1724] p-3.5 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 font-bold text-[#FCA5A5]">
                  <Swords className="w-4 h-4" aria-hidden="true" />
                  <span>Family Rivalries ({displayRivals.length})</span>
                </span>
              </div>
              {displayRivals.length === 0 ? (
                <p className="text-[#8FA0B5]">
                  No generational blood feuds active. Bitter rivalries and hostile factions from
                  earlier generations will surface here.
                </p>
              ) : (
                <div className="space-y-2.5 divide-y divide-white/[0.06]">
                  {displayRivals.map((tie) => {
                    const settleCost = Math.min(1800, Math.max(400, Math.round(tie.intensity * 18)));
                    const canAct =
                      isMultiGen &&
                      Boolean(catalog && onCommitState) &&
                      (tie.status === 'active' || tie.status === 'escalated') &&
                      state.age >= 16 &&
                      !state.prison &&
                      state.dynastyLegacy?.lastDiplomacyYear !== state.currentYear;
                    return (
                      <div key={tie.id} className="pt-2 first:pt-0 space-y-1.5">
                        <div className="flex flex-wrap items-baseline justify-between gap-1">
                          <strong className="text-white">{tie.name}</strong>
                          <span className="font-mono-tabular text-[11px] text-[#FCA5A5]">
                            Gen {tie.originGeneration} ·{' '}
                            {tie.status === 'settled'
                              ? 'Settled'
                              : tie.status === 'escalated'
                                ? `Escalated (${tie.intensity})`
                                : `Grudge ${tie.intensity}`}
                          </span>
                        </div>
                        <div className="text-[11px] text-[#94A3B8]">{tie.subtitle}</div>
                        <p className="text-[#CBD5E1] leading-snug">{tie.reason}</p>
                        {tie.resolvedNote && (
                          <div className="text-[11px] text-[#FDE68A]">{tie.resolvedNote}</div>
                        )}
                        {isMultiGen &&
                          (tie.status === 'active' || tie.status === 'escalated') &&
                          onCommitState &&
                          catalog && (
                            <div className="flex flex-wrap items-center gap-2 pt-0.5">
                              <button
                                type="button"
                                data-testid={`tie-settle-${tie.id}`}
                                disabled={!canAct || state.credits < settleCost}
                                onClick={() => handleTieAction(tie.id, 'settle_feud')}
                                className="min-h-[38px] px-3 rounded-lg border border-[#4EBA87]/50 bg-[#0D2118] text-xs font-semibold text-[#A7F3D0] hover:bg-[#122D21] disabled:opacity-45 whitespace-nowrap"
                              >
                                Settle Feud · {settleCost.toLocaleString()} cr
                              </button>
                              <button
                                type="button"
                                data-testid={`tie-press-${tie.id}`}
                                disabled={!canAct}
                                onClick={() => handleTieAction(tie.id, 'press_feud')}
                                className="min-h-[38px] px-3 rounded-lg border border-[#F87171]/50 bg-[#261116] text-xs font-semibold text-[#FECACA] hover:bg-[#33161D] disabled:opacity-45 whitespace-nowrap"
                              >
                                Press Feud · 1 AP
                              </button>
                            </div>
                          )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ── TAB 3: ANCESTOR-SHAPED WORLDS ── */}
      {subTab === 'worlds' && (
        <div
          data-testid="dynasty-worlds-panel"
          role="tabpanel"
          aria-label="Worlds Shaped by Your Bloodline"
          className="space-y-3 text-xs"
        >
          <p className="text-[#94A3B8]">
            {inheritedWorldMarks.length > 0
              ? 'Planets visibly shaped by earlier generations — community clinics, schools, businesses, venues, monuments, and local reputations left behind.'
              : 'Complete local community projects, found businesses, or raise a House monument to leave visible marks on worlds for Generation 2 and 3.'}
          </p>

          {displayWorldMarks.length === 0 ? (
            <div className="rounded-xl border border-[#243449] bg-[#0F1724] p-4 text-[#8FA0B5]">
              No planets carry a lasting House {dynastyName} landmark yet. Support a Local World
              community project or open a company headquarters to begin shaping the galaxy.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {displayWorldMarks.map((mark) => {
                const isHere = state.currentPlanetId === mark.planetId;
                const visitInfo = catalog
                  ? getPlanetAncestorLegacy(state, catalog, mark.planetId)
                  : null;
                const signedDelta = `${mark.reputationDelta >= 0 ? '+' : ''}${mark.reputationDelta}`;
                return (
                  <article
                    key={mark.planetId}
                    data-testid={`ancestor-world-${mark.planetId}`}
                    className="rounded-xl border border-[#243449] bg-[#0F1724] p-3.5 space-y-2"
                  >
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <h4 className="text-sm font-bold text-white inline-flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-[#E0A43E]" aria-hidden="true" />
                        <span>{mark.planetName}</span>
                      </h4>
                      <span
                        className={`font-mono-tabular text-[11px] font-semibold ${
                          mark.reputationDelta >= 0 ? 'text-[#86EFAC]' : 'text-[#FCA5A5]'
                        }`}
                      >
                        {mark.reputationLabel} ({signedDelta})
                      </span>
                    </div>

                    <ul className="space-y-1.5 text-[#CBD5E1]">
                      {mark.landmarks.map((lm) => (
                        <li key={lm.id} className="flex items-start gap-2">
                          {lm.kind === 'business' || lm.kind === 'venue' ? (
                            <Building2 className="w-3.5 h-3.5 text-[#FDE68A] shrink-0 mt-0.5" aria-hidden="true" />
                          ) : lm.kind === 'conquest' || lm.kind === 'stronghold' ? (
                            <Shield className="w-3.5 h-3.5 text-[#FCA5A5] shrink-0 mt-0.5" aria-hidden="true" />
                          ) : (
                            <Landmark className="w-3.5 h-3.5 text-[#7DD3FC] shrink-0 mt-0.5" aria-hidden="true" />
                          )}
                          <div className="min-w-0">
                            <div className="text-white font-medium">{lm.label}</div>
                            <div className="font-mono-tabular text-[11px] text-[#94A3B8]">
                              {lm.ancestorName} · Gen {lm.generation} · {formatGalacticYear(lm.year)}
                            </div>
                          </div>
                        </li>
                      ))}
                    </ul>

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      {visitInfo?.canVisitLandmark && onCommitState && catalog && (
                        <button
                          type="button"
                          data-testid={`dynasty-visit-world-${mark.planetId}`}
                          onClick={() => handleVisitWorld(mark.planetId)}
                          className="min-h-[38px] px-3 rounded-lg bg-[#D98A2B] text-[#090B0E] text-xs font-bold hover:bg-[#EBBA61] whitespace-nowrap"
                        >
                          Visit Ancestral Landmark · Free
                        </button>
                      )}
                      {visitInfo?.inheritedMark &&
                        !visitInfo.canVisitLandmark &&
                        visitInfo.visitLockReason && (
                          <span className="font-mono-tabular text-[11px] text-[#8FA0B5]">
                            {visitInfo.visitLockReason}
                          </span>
                        )}
                      {!isHere && onTravel && (
                        <button
                          type="button"
                          onClick={() => onTravel(mark.planetId)}
                          className="min-h-[38px] px-3 rounded-lg border border-[#38BDF8]/45 bg-[#0A1D2E] text-xs font-semibold text-[#9ED8FF] hover:bg-[#102940] whitespace-nowrap"
                        >
                          Travel to {mark.planetName}
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
