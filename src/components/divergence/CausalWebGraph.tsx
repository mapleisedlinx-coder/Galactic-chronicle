import React, { useMemo } from 'react';
import { ArrowRight, Activity } from 'lucide-react';
import type {
  CharacterState,
  DivergenceThreadId,
  GameCatalog,
} from '../../engine/types';
import {
  buildLiveRippleTrace,
  type LiveRippleNode,
  type LiveRipplePulse,
  type LiveRippleTraceSnapshot,
} from '../../engine/divergenceRippleTrace';

interface CausalWebGraphProps {
  state: CharacterState;
  catalog: GameCatalog;
  selectedThreadId: DivergenceThreadId;
  trace?: LiveRippleTraceSnapshot;
  recentPulse?: LiveRipplePulse | null;
  onSelectThread: (threadId: DivergenceThreadId) => void;
  onFocusNode?: (nodeId: string | null) => void;
  onSelectFlashpoint?: (flashpointId: string) => void;
  onJumpToSplinters?: () => void;
}

const COL_X = { catalyst: 14, thread: 242, outcome: 472 } as const;
const NODE_W = 196;
const NODE_H = 56;
const ROW_GAP = 14;
const TOP_PAD = 34;

function nodeY(index: number, count: number, totalHeight: number): number {
  const stackH = count * NODE_H + Math.max(0, count - 1) * ROW_GAP;
  const start = Math.max(TOP_PAD, Math.round((totalHeight - stackH) / 2) + 8);
  return start + index * (NODE_H + ROW_GAP);
}

function truncateText(text: string, max: number): string {
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

export const CausalWebGraph: React.FC<CausalWebGraphProps> = ({
  state,
  catalog,
  selectedThreadId,
  trace: providedTrace,
  recentPulse,
  onSelectThread,
  onFocusNode,
  onSelectFlashpoint,
  onJumpToSplinters,
}) => {
  const snapshot = useMemo(
    () =>
      providedTrace ??
      buildLiveRippleTrace(state, catalog, {
        selectedThreadId,
        recentPulse,
      }),
    [providedTrace, state, catalog, selectedThreadId, recentPulse]
  );

  const highlightedNodes = useMemo(
    () => new Set(snapshot.highlightedNodeIds),
    [snapshot.highlightedNodeIds]
  );
  const highlightedEdges = useMemo(
    () => new Set(snapshot.highlightedEdgeIds),
    [snapshot.highlightedEdgeIds]
  );

  const maxRows = Math.max(
    snapshot.catalysts.length,
    snapshot.threads.length,
    snapshot.outcomes.length,
    2
  );
  const svgHeight = TOP_PAD + maxRows * NODE_H + Math.max(0, maxRows - 1) * ROW_GAP + 20;
  const svgWidth = 682;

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

  const handleNodeClick = (node: LiveRippleNode) => {
    onFocusNode?.(node.id);
    if (node.threadId) {
      onSelectThread(node.threadId);
    }
    if (node.flashpointId && onSelectFlashpoint) {
      onSelectFlashpoint(node.flashpointId);
    } else if (node.splinterId && onJumpToSplinters) {
      onJumpToSplinters();
    }
  };

  const liveBannerText =
    snapshot.oraclePreview?.summary ??
    snapshot.actionPreviewText ??
    (recentPulse ? `${recentPulse.label}: ${recentPulse.summary}` : null);
  const isLivePreview = Boolean(snapshot.oraclePreview || snapshot.actionPreviewText);

  return (
    <div
      data-testid="divergence-causal-web"
      className="rounded-xl border border-white/10 bg-[#070B12] p-3.5 space-y-3"
    >
      {/* Tracer Header */}
      <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs">
        <div className="flex items-center gap-1.5 font-semibold text-[#F8FAFC]">
          <Activity className="w-3.5 h-3.5 text-[#38BDF8] shrink-0" aria-hidden="true" />
          <span>Live Ripple Tracer</span>
          <span className="text-[#64748B]" aria-hidden="true">·</span>
          <span className="font-normal text-[#94A3B8]">
            Catalysts &amp; Oracle → Threads → Flashpoints &amp; Outcomes
          </span>
        </div>
        <div className="text-[11px] text-[#8FA0B5]">
          Hover or tap any node to trace its full ripple path
        </div>
      </div>

      {/* Live Preview or Recent Pulse Line */}
      {liveBannerText && (
        <div
          data-testid="live-ripple-preview-banner"
          className={`rounded-lg border px-3 py-2 text-xs leading-relaxed ${
            isLivePreview
              ? 'border-[#38BDF8]/45 bg-[#0B1C2E] text-[#E0F2FE]'
              : 'border-[#4EBA87]/40 bg-[#0B1E18] text-[#D1FAE5]'
          }`}
        >
          <span className="font-mono tabular-nums font-semibold mr-1">
            {isLivePreview ? 'LIVE TRACE PREVIEW · ' : 'RIPPLE FIRED · '}
          </span>
          {liveBannerText}
        </div>
      )}

      {/* Desktop / Tablet Interactive SVG Ripple Web */}
      <div className="hidden sm:block w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${svgWidth} ${svgHeight}`}
          className="w-full h-auto block select-none"
          role="img"
          aria-label="Interactive live ripple tracer linking catalysts and Oracle directives to historical threads, counter-currents, flashpoints, and splinters"
          onMouseLeave={() => onFocusNode?.(null)}
        >
          {/* Column headers */}
          <text x={COL_X.catalyst} y={18} fill="#7B8BA0" fontSize="10" fontWeight="600">
            CATALYSTS &amp; ORACLE
          </text>
          <text x={COL_X.thread} y={18} fill="#7B8BA0" fontSize="10" fontWeight="600">
            HISTORICAL THREADS
          </text>
          <text x={COL_X.outcome} y={18} fill="#7B8BA0" fontSize="10" fontWeight="600">
            FLASHPOINTS &amp; RIPPLES
          </text>

          {/* Causal edges */}
          {snapshot.edges.map((edge) => {
            const from = positions.get(edge.fromId);
            const to = positions.get(edge.toId);
            if (!from || !to) return null;

            const isActive = highlightedEdges.has(edge.id);
            const baseOpacity = isActive ? 0.92 : 0.2;

            if (edge.kind === 'counter') {
              const x1 = from.x + NODE_W / 2;
              const y1 = from.y + NODE_H;
              const x2 = to.x + NODE_W / 2;
              const y2 = to.y;
              const d = `M ${x1} ${y1} C ${x1} ${y1 + 10}, ${x2} ${y2 - 10}, ${x2} ${y2}`;
              return (
                <g key={edge.id} data-edge-active={isActive ? 'true' : 'false'}>
                  <path
                    d={d}
                    fill="none"
                    stroke="#F43F5E"
                    strokeWidth={isActive ? '2' : '1.3'}
                    strokeDasharray="4 3"
                    opacity={baseOpacity}
                    className={isActive ? 'ripple-trace-flow' : undefined}
                  />
                </g>
              );
            }

            const x1 = from.x + NODE_W;
            const y1 = from.y + NODE_H / 2;
            const x2 = to.x;
            const y2 = to.y + NODE_H / 2;
            const mid = (x1 + x2) / 2;
            const d = `M ${x1} ${y1} C ${mid} ${y1}, ${mid} ${y2}, ${x2} ${y2}`;
            return (
              <g key={edge.id} data-edge-active={isActive ? 'true' : 'false'}>
                <path
                  d={d}
                  fill="none"
                  stroke={edge.accentHex}
                  strokeWidth={isActive ? '2.1' : '1.3'}
                  opacity={isActive ? 0.35 : 0.18}
                />
                {isActive && (
                  <path
                    d={d}
                    fill="none"
                    stroke={edge.accentHex}
                    strokeWidth={edge.isPreview ? '2.2' : '1.9'}
                    strokeDasharray={edge.kind === 'butterfly' ? '6 4' : '8 5'}
                    opacity="0.95"
                    className="ripple-trace-flow"
                  />
                )}
                {isActive && (
                  <circle cx={x2 - 2} cy={y2} r="2.8" fill={edge.accentHex} />
                )}
              </g>
            );
          })}

          {/* Catalyst nodes */}
          {snapshot.catalysts.map((node) => {
            const pos = positions.get(node.id);
            if (!pos) return null;
            const isHighlighted = highlightedNodes.has(node.id);
            const isFocused = snapshot.focusedNodeId === node.id;
            return (
              <g
                key={node.id}
                data-testid={`causal-catalyst-${node.id}`}
                data-traced={isHighlighted ? 'true' : 'false'}
                transform={`translate(${pos.x}, ${pos.y})`}
                className="cursor-pointer"
                opacity={isHighlighted ? 1 : 0.42}
                onMouseEnter={() => onFocusNode?.(node.id)}
                onClick={() => handleNodeClick(node)}
              >
                <rect
                  width={NODE_W}
                  height={NODE_H}
                  rx="8"
                  fill={node.isDraft ? '#0E2439' : isFocused ? '#122136' : '#0D1522'}
                  stroke={
                    node.isDraft || isFocused
                      ? '#38BDF8'
                      : isHighlighted
                        ? node.accentHex
                        : 'rgba(255,255,255,0.12)'
                  }
                  strokeDasharray={node.isDraft ? '5 3' : undefined}
                  strokeWidth={isFocused || node.isDraft ? '1.7' : '1'}
                />
                <text x="10" y="21" fill={node.isDraft ? '#7DD3FC' : '#E2EAF4'} fontSize="11" fontWeight="600">
                  {truncateText(node.label, 27)}
                </text>
                <text x="10" y="39" fill="#8FA0B5" fontSize="10">
                  {truncateText(node.sublabel, 30)}
                </text>
              </g>
            );
          })}

          {/* Thread nodes */}
          {snapshot.threads.map((node) => {
            const pos = positions.get(node.id);
            if (!pos || !node.threadId) return null;
            const isSelected = node.threadId === snapshot.selectedThreadId;
            const isHighlighted = highlightedNodes.has(node.id);
            const barWidth = NODE_W - 20;
            const curBar = Math.max(4, Math.round((barWidth * (node.progress ?? 0)) / 100));
            const projBar =
              node.projectedProgress != null
                ? Math.max(curBar, Math.round((barWidth * node.projectedProgress) / 100))
                : curBar;

            return (
              <g
                key={node.id}
                data-testid={`causal-node-${node.threadId}`}
                data-traced={isHighlighted ? 'true' : 'false'}
                transform={`translate(${pos.x}, ${pos.y})`}
                className="cursor-pointer"
                opacity={isHighlighted ? 1 : 0.45}
                onMouseEnter={() => onFocusNode?.(node.id)}
                onClick={() => handleNodeClick(node)}
              >
                <rect
                  width={NODE_W}
                  height={NODE_H}
                  rx="8"
                  fill={isSelected ? '#122136' : '#0D1522'}
                  stroke={
                    isSelected
                      ? '#38BDF8'
                      : node.kind === 'butterfly_thread'
                        ? '#A78BFA'
                        : node.isCounter
                          ? '#F43F5E'
                          : 'rgba(255,255,255,0.16)'
                  }
                  strokeWidth={isSelected ? '1.8' : '1.1'}
                />
                <text x="10" y="19" fill="#F8FAFC" fontSize="11" fontWeight="700">
                  {truncateText(node.label, node.projectedDelta ? 19 : 24)}
                </text>
                {node.projectedDelta != null && node.projectedDelta > 0 && (
                  <text
                    x={NODE_W - 10}
                    y="19"
                    textAnchor="end"
                    fill="#7DD3FC"
                    fontSize="10"
                    fontWeight="700"
                    fontFamily="monospace"
                  >
                    +{node.projectedDelta}%
                  </text>
                )}
                <text
                  x="10"
                  y="35"
                  fill={
                    node.isCounter
                      ? '#FDA4AF'
                      : node.kind === 'butterfly_thread'
                        ? '#DDD6FE'
                        : '#94A3B8'
                  }
                  fontSize="10"
                  fontFamily="monospace"
                >
                  {truncateText(node.sublabel, 29)}
                </text>
                <rect x="10" y="44" width={barWidth} height="4" rx="2" fill="rgba(255,255,255,0.08)" />
                {projBar > curBar && (
                  <rect
                    x="10"
                    y="44"
                    width={projBar}
                    height="4"
                    rx="2"
                    fill="#38BDF8"
                    opacity="0.45"
                  />
                )}
                <rect
                  x="10"
                  y="44"
                  width={curBar}
                  height="4"
                  rx="2"
                  fill={node.accentHex}
                />
              </g>
            );
          })}

          {/* Outcome / Flashpoint / Splinter nodes */}
          {snapshot.outcomes.map((node) => {
            const pos = positions.get(node.id);
            if (!pos) return null;
            const isHighlighted = highlightedNodes.has(node.id);
            const isFocused = snapshot.focusedNodeId === node.id;
            return (
              <g
                key={node.id}
                data-testid={`causal-outcome-${node.id}`}
                data-traced={isHighlighted ? 'true' : 'false'}
                transform={`translate(${pos.x}, ${pos.y})`}
                className="cursor-pointer"
                opacity={isHighlighted ? 1 : 0.42}
                onMouseEnter={() => onFocusNode?.(node.id)}
                onClick={() => handleNodeClick(node)}
              >
                <rect
                  width={NODE_W}
                  height={NODE_H}
                  rx="8"
                  fill={isFocused ? '#132234' : '#0D1522'}
                  stroke={isFocused ? '#FCD34D' : node.accentHex}
                  strokeDasharray={node.isDraft ? '5 3' : undefined}
                  strokeOpacity={isHighlighted ? '0.78' : '0.35'}
                  strokeWidth={isFocused ? '1.7' : '1.1'}
                />
                <text x="10" y="21" fill="#F8FAFC" fontSize="11" fontWeight="600">
                  {truncateText(node.label, 25)}
                </text>
                <text x="10" y="39" fill="#94A3B8" fontSize="10">
                  {truncateText(node.sublabel, 29)}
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
                onClick={() => handleNodeClick(node)}
                className={`w-full min-h-[44px] rounded-lg border px-3 py-2 text-left transition-colors ${
                  isSelected
                    ? 'border-[#38BDF8] bg-[#102033]'
                    : node.isCounter
                      ? 'border-[#F43F5E]/40 bg-[#140E16]'
                      : node.kind === 'butterfly_thread'
                        ? 'border-[#A78BFA]/45 bg-[#131024]'
                        : 'border-white/10 bg-[#0D1522]'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-[#F8FAFC] truncate">{node.label}</span>
                  <span className="font-mono tabular-nums text-[11px] text-[#CBD5E1] shrink-0">
                    {node.progress ?? 0}%
                    {node.projectedDelta ? ` (+${node.projectedDelta}%)` : ''}
                  </span>
                </div>
                <div className="text-[11px] text-[#8FA0B5] truncate">
                  {node.isCounter
                    ? 'Opposing current · '
                    : node.kind === 'butterfly_thread'
                      ? 'Butterfly current · '
                      : ''}
                  {node.sublabel}
                </div>
              </button>
            );
          })}
        </div>
        {snapshot.outcomes.length > 0 && (
          <div className="pt-1 border-t border-white/[0.08] text-[11px] text-[#94A3B8]">
            Linked outcomes:{' '}
            <span className="text-[#E2EAF4]">
              {snapshot.outcomes.map((o) => o.label).join(' · ')}
            </span>
          </div>
        )}
      </div>

      {/* Live 4-Stage Trace Path Readout */}
      <div
        data-testid="live-ripple-trace-strip"
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 pt-2 border-t border-white/[0.08]"
      >
        {snapshot.traceSteps.map((step, index) => (
          <button
            key={step.stage}
            type="button"
            onClick={() => {
              if (step.threadId) onSelectThread(step.threadId);
            }}
            className={`min-h-[44px] rounded-lg border px-2.5 py-2 text-left transition-colors ${
              step.isPreview
                ? 'border-[#38BDF8]/45 bg-[#0C1D2F]'
                : 'border-white/[0.08] bg-[#0B121D] hover:border-white/20'
            }`}
          >
            <div className="flex items-center justify-between gap-1 text-[10px] font-semibold uppercase tracking-wide text-[#8FA0B5]">
              <span>
                {index + 1}. {step.stage}
              </span>
              {index < snapshot.traceSteps.length - 1 && (
                <ArrowRight className="w-3 h-3 text-[#64748B] shrink-0" aria-hidden="true" />
              )}
            </div>
            <div className="text-xs font-semibold text-[#F8FAFC] truncate mt-0.5">
              {step.title}
            </div>
            <div className="text-[11px] text-[#94A3B8] truncate">{step.detail}</div>
          </button>
        ))}
      </div>
    </div>
  );
};
