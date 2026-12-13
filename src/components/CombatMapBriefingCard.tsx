import React from 'react';
import { Compass, RefreshCw } from 'lucide-react';
import type { GroundCombatMapDef, SpaceCombatMapDef } from '../engine/combatMaps';
import { RTS_WORLD_H, RTS_WORLD_W } from '../engine/spaceRtsEngine';
import { GRID_H, GRID_W } from '../engine/xcomSquadEngine';

interface CombatMapBriefingCardProps {
  theater: 'space' | 'ground';
  spaceMap?: SpaceCombatMapDef;
  groundMap?: GroundCombatMapDef;
  onReroll: () => void;
  compact?: boolean;
  disabledReroll?: boolean;
  testIdPrefix?: string;
}

const GroundSchematicSvg: React.FC<{ map: GroundCombatMapDef }> = ({ map }) => {
  const cellW = 14;
  const cellH = 12;
  const w = GRID_W * cellW;
  const h = GRID_H * cellH;

  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      className="w-28 h-[84px] sm:w-32 sm:h-24 rounded-lg border border-white/10 shrink-0"
      aria-hidden="true"
    >
      <rect x={0} y={0} width={w} height={h} fill={map.palette.bgBottom} />
      {Array.from({ length: GRID_H }, (_, gy) =>
        Array.from({ length: GRID_W }, (_, gx) => (
          <rect
            key={`${gx}_${gy}`}
            x={gx * cellW}
            y={gy * cellH}
            width={cellW}
            height={cellH}
            fill={(gx + gy) % 2 === 0 ? map.palette.tileEven : map.palette.tileOdd}
            stroke={map.palette.gridLine}
            strokeWidth={0.6}
          />
        ))
      )}
      {map.terrainZones.map((z) => {
        const fill =
          z.terrain === 'vantage'
            ? 'rgba(56, 189, 248, 0.42)'
            : z.terrain === 'mist'
              ? 'rgba(192, 132, 252, 0.36)'
              : 'rgba(249, 115, 22, 0.48)';
        return (
          <rect
            key={`tz_${z.x}_${z.y}`}
            x={z.x * cellW + 1}
            y={z.y * cellH + 1}
            width={cellW - 2}
            height={cellH - 2}
            rx={1.5}
            fill={fill}
          />
        );
      })}
      {map.covers.map((c) => (
        <rect
          key={`cov_${c.x}_${c.y}`}
          x={c.x * cellW + 2}
          y={c.y * cellH + (c.level === 'full' ? 1.5 : 3.5)}
          width={cellW - 4}
          height={c.level === 'full' ? cellH - 3 : cellH - 5}
          rx={1.5}
          fill={map.palette.coverFill}
          stroke={map.palette.coverStroke}
          strokeWidth={1}
        />
      ))}
      {/* Allied & Enemy spawn indicators */}
      <circle cx={1.5 * cellW} cy={2.5 * cellH} r={3} fill="#38BDF8" />
      <circle cx={6.5 * cellW} cy={2.5 * cellH} r={3} fill="#F87171" />
    </svg>
  );
};

const SpaceSchematicSvg: React.FC<{ map: SpaceCombatMapDef }> = ({ map }) => {
  const w = 128;
  const h = 72;
  const sx = w / RTS_WORLD_W;
  const sy = h / RTS_WORLD_H;

  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      className="w-28 h-[72px] sm:w-32 sm:h-20 rounded-lg border border-white/10 shrink-0"
      aria-hidden="true"
    >
      <rect x={0} y={0} width={w} height={h} fill={map.palette.bgBottom} />
      <rect x={0} y={0} width={w} height={h} fill={map.palette.nebulaTint} opacity={0.45} />
      {map.zones.map((z) => {
        const cx = z.x * sx;
        const cy = z.y * sy;
        const r = Math.max(4, z.radius * sx);
        if (z.kind === 'nebula') {
          return (
            <circle
              key={z.id}
              cx={cx}
              cy={cy}
              r={r}
              fill="rgba(168, 85, 247, 0.34)"
              stroke="#C084FC"
              strokeWidth={0.8}
              strokeDasharray="2 2"
            />
          );
        }
        if (z.kind === 'relay') {
          return (
            <g key={z.id}>
              <circle
                cx={cx}
                cy={cy}
                r={r}
                fill="rgba(56, 189, 248, 0.16)"
                stroke="#38BDF8"
                strokeWidth={0.9}
              />
              <circle cx={cx} cy={cy} r={2.2} fill="#7DD3FC" />
            </g>
          );
        }
        if (z.kind === 'gravity') {
          return (
            <g key={z.id}>
              <circle
                cx={cx}
                cy={cy}
                r={r}
                fill="rgba(244, 63, 94, 0.2)"
                stroke="#FB7185"
                strokeWidth={0.9}
                strokeDasharray="3 2"
              />
              <circle cx={cx} cy={cy} r={4} fill="#09040D" stroke="#FB7185" strokeWidth={1} />
            </g>
          );
        }
        if (z.kind === 'defense_pylon') {
          return (
            <polygon
              key={z.id}
              points={`${cx},${cy - 5} ${cx + 5},${cy} ${cx},${cy + 5} ${cx - 5},${cy}`}
              fill="#0F766E"
              stroke="#2DD4BF"
              strokeWidth={1}
            />
          );
        }
        return (
          <circle
            key={z.id}
            cx={cx}
            cy={cy}
            r={r * 0.72}
            fill={z.kind === 'debris' ? '#47362A' : '#334155'}
            stroke={z.kind === 'debris' ? '#E0A43E' : '#94A3B8'}
            strokeWidth={1}
          />
        );
      })}
      {/* Allied / Enemy fleet positions */}
      <polygon points="12,36 20,31 20,41" fill="#38BDF8" />
      <polygon points="116,36 108,31 108,41" fill="#F87171" />
    </svg>
  );
};

export const CombatMapBriefingCard: React.FC<CombatMapBriefingCardProps> = ({
  theater,
  spaceMap,
  groundMap,
  onReroll,
  compact = false,
  disabledReroll = false,
  testIdPrefix = 'combat-map',
}) => {
  const active = theater === 'space' ? spaceMap : groundMap;
  if (!active) return null;

  return (
    <div
      data-testid={`${testIdPrefix}-card`}
      data-map-id={active.id}
      className={`rounded-xl border border-[#243449] bg-[#0D1522] ${compact ? 'p-2.5' : 'p-3.5'} flex flex-col sm:flex-row sm:items-center gap-3`}
    >
      <div className="flex items-start sm:items-center gap-3 flex-1 min-w-0">
        {theater === 'ground' && groundMap ? (
          <GroundSchematicSvg map={groundMap} />
        ) : theater === 'space' && spaceMap ? (
          <SpaceSchematicSvg map={spaceMap} />
        ) : null}

        <div className="min-w-0 flex-1 space-y-1">
          <div className="font-mono-tabular text-[11px] text-[#94A3B8] flex flex-wrap items-center gap-x-1.5">
            <span className="inline-flex items-center gap-1 font-semibold" style={{ color: active.palette.accent }}>
              <Compass className="w-3 h-3 shrink-0" aria-hidden="true" />
              <span>{theater === 'space' ? 'Orbital Sector Map' : 'Ground Tactical Map'}</span>
            </span>
            <span aria-hidden="true">·</span>
            <span>{active.biome}</span>
          </div>
          <div
            data-testid={`${testIdPrefix}-name`}
            className="text-sm font-bold text-white leading-tight truncate"
          >
            {active.name}
          </div>
          <p className="text-[11px] text-[#CBD5E1] leading-snug">
            {active.tacticalSummary}
          </p>
        </div>
      </div>

      {!disabledReroll && (
        <button
          type="button"
          data-testid={`${testIdPrefix}-reroll-btn`}
          onClick={onReroll}
          className="min-h-[44px] px-3.5 rounded-lg border border-[#38BDF8]/45 bg-[#102233] text-[#BAE6FD] text-xs font-semibold hover:bg-[#173047] active:scale-[0.98] transition-all inline-flex items-center justify-center gap-1.5 shrink-0 whitespace-nowrap"
        >
          <RefreshCw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>Reroll Map</span>
        </button>
      )}
    </div>
  );
};
