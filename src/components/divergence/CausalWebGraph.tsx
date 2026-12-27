import React, { useMemo } from 'react';
import type {
  CharacterState,
  DivergenceThreadId,
  GameCatalog,
} from '../../engine/types';
import { buildCausalGraphSnapshot } from '../../engine/divergenceEngine';

interface CausalWebGraphProps {
  state: CharacterState;
  catalog: GameCatalog;
  selectedThreadId: DivergenceThreadId;
  onSelectThread: (threadId: DivergenceThreadId) => void;
  onJumpToSplinters?: () => void;
}

const COL_X = { catalyst: 14, thread: 238, outcome: 468 } as const;
const NODE_W = 198;
const NODE_H = 54;
const ROW_GAP = 14;
const TOP_PAD = 34;

function nodeY(index: number, count: number, totalHeight: number): number {
  const stackH = count * NODE_H + Math.max(0, count - 1) * ROW_GAP;
  const start = Math.max(TOP_PAD, Math.round((totalHeight - stackH) / 2) + 8);
  return start + index * (NODE_H + ROW_GAP);
}

export const CausalWebGraph: React.FC<CausalWebGraphProps> = ({
  state,
  catalog,
  selectedThreadId,
  onSelectThread,
  onJumpToSplinters,
}) => {
  const snapshot = useMemo(
    () => buildCausalGraphSnapshot(state, catalog, selectedThreadId),
    [state, catalog, selectedThreadId]
  );

  const maxRows = Math.max(
    snapshot.catalysts.length,
    snapshot.threads.length,
    snapshot.outcomes.length,
    2
  );
  const svgHeight = TOP_PAD + maxRows * NODE_H + Math.max(0, maxRows - 1) * ROW_GAP + 20;
  const svgWidth = 680;

  const positions = useMemo(() => {
    const map = new Map<string, { x: number; y: number }>();
    snapshot.catalysts.forEach((n, i) =>
      map.set(n.id, { x: COL_X.catalyst, y: nodeY(i, snapshot.catalysts.length, svgHeight) })
    );
    snapshot.threads.forEach((n, i) =>
      map.set(n.id, { x: COL_X.thread, y: nodeY(i, snapshot.threads.length, svgHeight) })
    );
    snapshot.outcomes.forEach((n, i) =>
      map.set(n.id, { x: COL_X.outcome, y: nodeY(i, snapshot.outcomes.length, svgHeight) })
    );
    return map;
  }, [snapshot, svgHeight]);

  return (
    <div
      data-testid="divergence-causal-web"
      className="rounded-xl border border-white/10 bg-[#070B12] p-3 space-y-2.5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="font-semibold text-[#E2EAF4]">
          Causal Web · Decisions to Historical Currents to World Outcomes
        </div>
        <div className="text-[11px] text-[#8FA0B5]">
          Select any thread node to inspect and steer
        </div>
      </div>

      {/* Desktop / Tablet Interactive SVG Causal Graph */}
      <div className="hidden sm:block w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${svgWidth} ${svgHeight}`}
          className="w-full h-auto block select-none"
          role="img"
          aria-label="Interactive divergence causal web linking recent choices, historical threads, counter-pressures, and world outcomes"
        >
          {/* Column headers */}
          <text x={COL_X.catalyst} y={18} fill="#7B8BA0" fontSize="10" fontWeight="600">
            RECENT CATALYSTS
          </text>
          <text x={COL_X.thread} y={18} fill="#7B8BA0" fontSize="10" fontWeight="600">
            HISTORICAL THREADS
          </text>
          <text x={COL_X.outcome} y={18} fill="#7B8BA0" fontSize="10" fontWeight="600">
            RIPPLES &amp; SPLINTERS
          </text>

          {/* Causal edges */}
          {snapshot.edges.map((edge) => {
            const from = positions.get(edge.fromId);
            const to = positions.get(edge.toId);
            if (!from || !to) return null;

            if (edge.kind === 'counter') {
              const x1 = from.x + NODE_W / 2;
              const y1 = from.y + NODE_H;
              const x2 = to.x + NODE_W / 2;
              const y2 = to.y;
              return (
                <g key={edge.id}>
                  <path
                    d={`M ${x1} ${y1} C ${x1} ${y1 + 10}, ${x2} ${y2 - 10}, ${x2} ${y2}`}
                    fill="none"
                    stroke="#F43F5E"
                    strokeWidth="1.5"
                    strokeDasharray="4 3"
                    opacity="0.85"
                  />
                </g>
              );
            }

            const x1 = from.x + NODE_W;
            const y1 = from.y + NODE_H / 2;
            const x2 = to.x;
            const y2 = to.y + NODE_H / 2;
            const mid = (x1 + x2) / 2;
            return (
              <path
                key={edge.id}
                d={`M ${x1} ${y1} C ${mid} ${y1}, ${mid} ${y2}, ${x2} ${y2}`}
                fill="none"
                stroke={edge.accentHex}
                strokeWidth="1.6"
                opacity="0.65"
              />
            );
          })}

          {/* Catalyst nodes */}
          {snapshot.catalysts.map((node) => {
            const pos = positions.get(node.id);
            if (!pos) return null;
            return (
              <g
                key={node.id}
                transform={`translate(${pos.x}, ${pos.y})`}
                className={node.threadId ? 'cursor-pointer' : undefined}
                onClick={() => {
                  if (node.threadId) onSelectThread(node.threadId);
                }}
              >
                <rect
                  width={NODE_W}
                  height={NODE_H}
                  rx="8"
                  fill="#0D1522"
                  stroke="rgba(255,255,255,0.12)"
                  strokeWidth="1"
                />
                <text x="10" y="20" fill="#CBD5E1" fontSize="11" fontWeight="600">
                  {node.label.slice(0, 26)}
                </text>
                <text x="10" y="38" fill="#8FA0B5" fontSize="10">
                  {node.sublabel.length > 30 ? `${node.sublabel.slice(0, 29)}…` : node.sublabel}
                </text>
              </g>
            );
          })}

          {/* Thread nodes */}
          {snapshot.threads.map((node) => {
            const pos = positions.get(node.id);
            if (!pos || !node.threadId) return null;
            const isSelected = node.threadId === snapshot.selectedThreadId;
            return (
              <g
                key={node.id}
                data-testid={`causal-node-${node.threadId}`}
                transform={`translate(${pos.x}, ${pos.y})`}
                className="cursor-pointer"
                onClick={() => onSelectThread(node.threadId!)}
              >
                <rect
                  width={NODE_W}
                  height={NODE_H}
                  rx="8"
                  fill={isSelected ? '#122136' : '#0D1522'}
                  stroke={isSelected ? '#38BDF8' : node.isCounter ? '#F43F5E' : 'rgba(255,255,255,0.16)'}
                  strokeWidth={isSelected ? '1.8' : '1'}
                />
                <text x="10" y="19" fill="#F8FAFC" fontSize="11" fontWeight="700">
                  {node.label.length > 24 ? `${node.label.slice(0, 23)}…` : node.label}
                </text>
                <text
                  x="10"
                  y="35"
                  fill={node.isCounter ? '#FDA4AF' : '#94A3B8'}
                  fontSize="10"
                  fontFamily="monospace"
                >
                  {node.sublabel.slice(0, 29)}
                </text>
                <rect x="10" y="43" width={NODE_W - 20} height="4" rx="2" fill="rgba(255,255,255,0.08)" />
                <rect
                  x="10"
                  y="43"
                  width={Math.max(4, Math.round(((NODE_W - 20) * (node.progress ?? 0)) / 100))}
                  height="4"
                  rx="2"
                  fill={node.accentHex}
                />
              </g>
            );
          })}

          {/* Outcome nodes */}
          {snapshot.outcomes.map((node) => {
            const pos = positions.get(node.id);
            if (!pos) return null;
            return (
              <g
                key={node.id}
                transform={`translate(${pos.x}, ${pos.y})`}
                className="cursor-pointer"
                onClick={() => {
                  if (node.splinterId && onJumpToSplinters) {
                    onJumpToSplinters();
                  } else if (node.threadId) {
                    onSelectThread(node.threadId);
                  }
                }}
              >
                <rect
                  width={NODE_W}
                  height={NODE_H}
                  rx="8"
                  fill="#0D1522"
                  stroke={node.accentHex}
                  strokeOpacity="0.45"
                  strokeWidth="1"
                />
                <text x="10" y="20" fill="#F8FAFC" fontSize="11" fontWeight="600">
                  {node.label.length > 24 ? `${node.label.slice(0, 23)}…` : node.label}
                </text>
                <text x="10" y="38" fill="#94A3B8" fontSize="10">
                  {node.sublabel.length > 29 ? `${node.sublabel.slice(0, 28)}…` : node.sublabel}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Mobile Compact Tappable Causal Chain (zero horizontal overflow at 320px/390px) */}
      <div className="sm:hidden space-y-2">
        <div className="grid grid-cols-1 gap-1.5">
          {snapshot.threads.map((node) => {
            if (!node.threadId) return null;
            const isSelected = node.threadId === snapshot.selectedThreadId;
            return (
              <button
                key={node.id}
                type="button"
                data-testid={`causal-mobile-node-${node.threadId}`}
                onClick={() => onSelectThread(node.threadId!)}
                className={`w-full min-h-[44px] rounded-lg border px-3 py-2 text-left transition-colors ${
                  isSelected
                    ? 'border-[#38BDF8] bg-[#102033]'
                    : node.isCounter
                      ? 'border-[#F43F5E]/40 bg-[#140E16]'
                      : 'border-white/10 bg-[#0D1522]'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-[#F8FAFC] truncate">{node.label}</span>
                  <span className="font-mono tabular-nums text-[11px] text-[#CBD5E1] shrink-0">
                    {node.progress ?? 0}%
                  </span>
                </div>
                <div className="text-[11px] text-[#8FA0B5] truncate">
                  {node.isCounter ? 'Opposing current · ' : ''}
                  {node.sublabel}
                </div>
              </button>
            );
          })}
        </div>
        {snapshot.outcomes.length > 0 && (
          <div className="pt-1 border-t border-white/[0.08] text-[11px] text-[#94A3B8]">
            Active outcomes:{' '}
            <span className="text-[#E2EAF4]">
              {snapshot.outcomes.map((o) => o.label).join(' · ')}
            </span>
          </div>
        )}
      </div>
    </div>
  );
};
