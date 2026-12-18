import { CharacterAvatar } from './CharacterAvatar';
import { playerPortrait } from '../engine/starlight';
import type { CharacterState } from '../engine/types';
import React, { useMemo, useState } from 'react';
import { Crown, Flame, GitBranch, Sparkles, ZoomIn, ZoomOut } from 'lucide-react';
import type { CanonDivergenceRecord, DynastyTreeNode, ShadowRivalDossier } from '../engine/types';

interface DynastyFamilyTreeSvgProps {
  state: CharacterState;
  onVisit?: (id: string) => void;
  dynastyName: string;
  nodes: DynastyTreeNode[];
  canonDivergences?: CanonDivergenceRecord[];
  bloodFeudRivals?: ShadowRivalDossier[];
  onCommuneEcho?: (ancestorName: string) => void;
}

export const DynastyFamilyTreeSvg: React.FC<DynastyFamilyTreeSvgProps> = ({
  state, onVisit, dynastyName,
  nodes,
  canonDivergences = [],
  bloodFeudRivals = [],
  onCommuneEcho,
}) => {
  const [selectedId, setSelectedId] = useState<string | null>('node_char_'+state.id);
  const [zoom, setZoom] = useState<number>(1);

  const layout = useMemo(() => {
    const byGen = new Map<number, DynastyTreeNode[]>();
    for (const n of nodes) {
      const list = byGen.get(n.generation) ?? [];
      list.push(n);
      byGen.set(n.generation, list);
    }
    const gens = Array.from(byGen.keys()).sort((a, b) => a - b);
    const cardW = 210;
    const cardH = 66;
    const gapX = 28;
    const gapY = 46;

    const maxCols = Math.max(1, ...Array.from(byGen.values()).map((l) => l.length));
    const width = maxCols * (cardW + gapX) - gapX + 22;
    const height = gens.length * (cardH + gapY) - gapY + 36;

    const coords = new Map<string, { x: number; y: number; node: DynastyTreeNode }>();
    gens.forEach((g, rowIdx) => {
      const row = byGen.get(g) ?? [];
      const rowWidth = row.length * cardW + Math.max(0, row.length - 1) * gapX;
      const startX = (width - rowWidth) / 2;
      const y = 18 + rowIdx * (cardH + gapY);
      row.forEach((node, colIdx) => {
        coords.set(node.id, {
          x: startX + colIdx * (cardW + gapX),
          y,
          node,
        });
      });
    });

    const edges: Array<{ x1: number; y1: number; x2: number; y2: number; isSpouse: boolean }> = [];
    for (const entry of coords.values()) {
      if (!entry.node.parentId) continue;
      const parent = coords.get(entry.node.parentId);
      if (!parent) continue;
      const isSpouse = entry.node.role === 'spouse';
      edges.push({
        x1: parent.x + cardW / 2,
        y1: isSpouse ? parent.y + cardH / 2 : parent.y + cardH,
        x2: entry.x + cardW / 2,
        y2: isSpouse ? entry.y + cardH / 2 : entry.y,
        isSpouse,
      });
    }

    return { width, height, cardW, cardH, coords, edges };
  }, [nodes]);

  const selectedNode =
    nodes.find((n) => n.id === selectedId) ?? nodes[nodes.length - 1] ?? null;

  const relative = (id:string) => state.relationships.find(r => 'node_rel_'+r.id === id);
  const selectedRelative = selectedNode && relative(selectedNode.id);
  return (
    <div data-testid="dynasty-family-tree" className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-white">
          <Crown className="w-4 h-4 text-[#E0A43E]" aria-hidden="true" />
          <span>House {dynastyName} · {nodes.length} {nodes.length===1?"portrait":"portraits"}</span>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            aria-label="Zoom out family tree"
            onClick={() => setZoom((z) => Math.max(0.75, +(z - 0.15).toFixed(2)))}
            className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-lg border border-[#243449] bg-[#101824] text-[#CBD5E1]"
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
            className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-lg border border-[#243449] bg-[#101824] text-[#CBD5E1]"
          >
            <ZoomIn className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="rounded-xl border border-[#1E2C3E] bg-[#060A11] overflow-auto max-h-[340px]">
        <svg
          width={Math.round(layout.width * zoom)}
          height={Math.round(layout.height * zoom)}
          viewBox={`0 0 ${layout.width} ${layout.height}`}
          className="block mx-auto max-w-none"
          role="group"
          aria-label={`House ${dynastyName} Family Tree`}
        >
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
              stroke={e.isSpouse ? '#F472B6' : '#38BDF8'}
              strokeWidth={e.isSpouse ? 1.5 : 2}
              strokeDasharray={e.isSpouse ? '4 4' : undefined}
              opacity={0.75}
            />
          ))}

          {/* Bloodline Member Nodes */}
          {Array.from(layout.coords.values()).map(({ x, y, node }) => {
            const rel = relative(node.id);
            const portrait = node.id === 'node_char_'+state.id ? playerPortrait(state) :
              rel ? {name:rel.name, speciesId:rel.speciesId || rel.species, gender:rel.gender,
                age:rel.age ?? (node.role === 'child' ? 0 : 25), factionId:'',alive:rel.alive} : null;
            const isSelected = selectedNode?.id === node.id;
            const stroke = node.forceGhost
              ? '#7DD3FC'
              : isSelected
                ? '#E0A43E'
                : node.role === 'spouse'
                  ? '#F472B6'
                  : node.alive
                    ? '#4EBA87'
                    : '#475569';
            return (
              <g
                key={node.id}
                transform={`translate(${x}, ${y})`}
                role="button" aria-pressed={isSelected} tabIndex={0}
                aria-label={'Inspect ' + node.name + ', ' + node.role}
                onKeyDown={e=>{ if (e.key==='Enter'||e.key===' ') { e.preventDefault(); setSelectedId(node.id); } }}
                onClick={() => setSelectedId(node.id)}
                className="cursor-pointer"
              >
                <rect
                  width={layout.cardW}
                  height={layout.cardH}
                  rx={12}
                  fill={node.forceGhost ? '#0B2033' : '#0F1724'}
                  stroke={stroke}
                  strokeWidth={isSelected ? 2.4 : 1.4}
                />
                {portrait ?
                  <foreignObject x="9" y="15" width="39" height="40">
                    <CharacterAvatar {...portrait} size="sm" />
                  </foreignObject> :
                  <g transform="translate(28 32)" fill={stroke}>
                    <title>Archived likeness unavailable</title>
                    <circle r="18" fill="#12233b" stroke={stroke}/>
                    <circle r="6" cy="-5"/><path d="M-12 11Q0 -8 12 11Q0 20 -12 11"/>
                  </g>}
                <text
                  x={55}
                  y={18}
                  fill={node.forceGhost ? '#7DD3FC' : '#E0A43E'}
                  fontSize={9}
                  fontFamily="monospace"
                  fontWeight={700}
                >
                  GEN {node.generation} · {node.forceGhost ? 'FORCE GHOST' : node.role.toUpperCase()}
                </text>
                <text
                  x={55}
                  y={36}
                  fill="#FFFFFF"
                  fontSize={12}
                  fontWeight={700}
                >
                  {node.name.length > 18 ? `${node.name.slice(0, 17)}…` : node.name}
                </text>
                <text
                  x={55}
                  y={52}
                  fill="#94A3B8"
                  fontSize={9.5}
                  fontFamily="monospace"
                >
                  {node.careerTitle.length > 22
                    ? `${node.careerTitle.slice(0, 21)}…`
                    : node.careerTitle}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Selected Ancestor / Bloodline Dossier */}
      {selectedNode && (
        <div className="rounded-xl border border-[#243449] bg-[#0F1724] p-3.5 space-y-1.5 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="font-bold text-white inline-flex items-center gap-1.5">
              {selectedNode.forceGhost && (
                <Sparkles className="w-3.5 h-3.5 text-[#7DD3FC]" aria-hidden="true" />
              )}
              <span>{selectedNode.name}</span>
            </div>
            <span className="font-mono-tabular text-[11px] text-[#E0A43E]">
              Gen {selectedNode.generation} · {selectedNode.eraName} · {selectedNode.alive ? 'Living' : selectedNode.forceGhost ? 'Force Spirit' : 'Deceased'}
            </span>
          </div>
          <div className="font-mono-tabular text-[11px] text-[#94A3B8]">
            {selectedRelative && onVisit && <button className="sl-equip mb-2" onClick={()=>onVisit(selectedRelative.id)}>View relationship</button>}
            {selectedNode.careerTitle} · {selectedNode.alignmentLabel}
            {selectedNode.creditsPeak > 0 ? ` · Peak ${selectedNode.creditsPeak.toLocaleString()} cr` : ''}
          </div>
          <p className="text-[#CBD5E1]">{selectedNode.notableDeed}</p>
          {onCommuneEcho && (
            <div className="pt-1">
              <button
                type="button"
                onClick={() => onCommuneEcho(selectedNode.name)}
                className="min-h-[38px] inline-flex items-center gap-1.5 rounded-lg border border-[#38BDF8]/45 bg-[#0A1D2E] px-3 text-xs font-bold text-[#7DD3FC] hover:bg-[#102940]"
              >
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Commune with Ancestral Force Echoes</span>
              </button>
            </div>
          )}
        </div>
      )}

      {(canonDivergences.length > 0 || bloodFeudRivals.length > 0) && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
          {canonDivergences.length > 0 && (
            <div className="rounded-xl border border-[#38BDF8]/35 bg-[#0A1826] p-3 space-y-1">
              <div className="inline-flex items-center gap-1.5 font-mono-tabular text-[11px] font-bold text-[#7DD3FC]">
                <GitBranch className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Dynasty Canon Divergences ({canonDivergences.length})</span>
              </div>
              <div className="text-[#CBD5E1] leading-snug">
                {canonDivergences.map((d) => `${d.shortLabel} (Gen ${d.enactedByGeneration})`).join(' · ')}
              </div>
            </div>
          )}

          {bloodFeudRivals.length > 0 && (
            <div className="rounded-xl border border-[#F87171]/35 bg-[#231015] p-3 space-y-1">
              <div className="inline-flex items-center gap-1.5 font-mono-tabular text-[11px] font-bold text-[#FCA5A5]">
                <Flame className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Inherited Blood Feuds ({bloodFeudRivals.length})</span>
              </div>
              <div className="text-[#FECACA] leading-snug">
                {bloodFeudRivals.map((r) => `${r.name} (Gen ${r.bloodFeudGeneration})`).join(' · ')}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
