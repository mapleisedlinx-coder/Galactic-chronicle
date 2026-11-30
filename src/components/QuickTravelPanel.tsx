import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Compass,
  Home,
  Lock,
  Navigation,
  Rocket,
  Sparkles,
} from 'lucide-react';
import type {
  CharacterState,
  GameCatalog,
  QuickTravelPlanetEntry,
  QuickTravelReachStatus,
} from '../engine/types';
import {
  getLoreForPlanet,
  getQuickTravelSummary,
  UNKNOWN_REGIONS_MAX_HYPERDRIVE,
} from '../engine/engine';
import { playDatapadTone } from '../engine/sound';

interface QuickTravelPanelProps {
  state: CharacterState;
  catalog: GameCatalog;
  onTravelPlanet: (planetId: string) => void;
  onScrollToShipyard?: () => void;
  embedded?: boolean;
}

type RegionFilter = 'all' | 'core' | 'mid' | 'outer' | 'unknown';

interface PlottedPlanetNode {
  entry: QuickTravelPlanetEntry;
  x: number;
  y: number;
  labelX: number;
  labelY: number;
  textAnchor: 'start' | 'middle' | 'end';
  ringIndex: number;
}

const SVG_WIDTH = 360;
const SVG_HEIGHT = 236;
const CENTER_X = 186;
const CENTER_Y = 112;

const RING_CONFIGS = [
  { key: 'core', label: 'CORE', rx: 38, ry: 26, startDeg: -22 },
  { key: 'mid', label: 'INNER / MID RIM', rx: 78, ry: 52, startDeg: -45 },
  { key: 'outer', label: 'OUTER RIM', rx: 128, ry: 84, startDeg: -84 },
  { key: 'unknown', label: 'UNKNOWN', rx: 152, ry: 96, startDeg: -146 },
] as const;

function getRegionBucket(region: string): Exclude<RegionFilter, 'all'> {
  const normalized = region.trim().toLowerCase();
  if (normalized.includes('core')) return 'core';
  if (normalized.includes('inner') || normalized.includes('mid')) return 'mid';
  if (normalized.includes('unknown')) return 'unknown';
  return 'outer';
}

function getRingIndex(bucket: Exclude<RegionFilter, 'all'>): number {
  if (bucket === 'core') return 0;
  if (bucket === 'mid') return 1;
  if (bucket === 'unknown') return 3;
  return 2;
}

function computeHolomapNodes(entries: QuickTravelPlanetEntry[]): PlottedPlanetNode[] {
  const withCoords = entries.filter(
    (e) => typeof e.planet.mapX === 'number' && typeof e.planet.mapY === 'number'
  );

  // If catalog planets carry explicit 1000x560 galactic coordinates, scale cleanly onto the compact holomap
  if (withCoords.length === entries.length && entries.length > 0) {
    return entries.map((entry) => {
      const mx = entry.planet.mapX ?? 500;
      const my = entry.planet.mapY ?? 280;
      const x = Number((18 + (mx / 1000) * (SVG_WIDTH - 36)).toFixed(1));
      const y = Number((18 + (my / 560) * (SVG_HEIGHT - 36)).toFixed(1));
      const dx = x - CENTER_X;
      const dy = y - CENTER_Y;

      let textAnchor: 'start' | 'middle' | 'end' = 'middle';
      if (dx > 18) textAnchor = 'start';
      else if (dx < -18) textAnchor = 'end';

      let rawLabelX =
        textAnchor === 'start' ? x + 6.5 : textAnchor === 'end' ? x - 6.5 : x;
      let rawLabelY = dy >= 0 ? y + 10.5 : y - 6.5;

      // Explicit clearances for dense Core & Inner/Mid neighbor clusters
      switch (entry.planet.id) {
        case 'coruscant':
          textAnchor = 'end';
          rawLabelX = x - 6;
          rawLabelY = y - 6.5;
          break;
        case 'alderaan':
          textAnchor = 'start';
          rawLabelX = x + 6;
          rawLabelY = y - 5.5;
          break;
        case 'kuat':
          textAnchor = 'start';
          rawLabelX = x + 6;
          rawLabelY = y + 8.5;
          break;
        case 'tython':
          textAnchor = 'end';
          rawLabelX = x - 6;
          rawLabelY = y + 9;
          break;
        case 'corellia':
          textAnchor = 'middle';
          rawLabelX = x;
          rawLabelY = y + 11;
          break;
        case 'onderon':
          textAnchor = 'start';
          rawLabelX = x + 6;
          rawLabelY = y - 3;
          break;
        case 'dathomir':
          textAnchor = 'middle';
          rawLabelX = x;
          rawLabelY = y - 6.5;
          break;
        case 'kashyyyk':
          textAnchor = 'start';
          rawLabelX = x + 6.5;
          rawLabelY = y + 2;
          break;
        case 'christophsis':
          textAnchor = 'end';
          rawLabelX = x - 6.5;
          rawLabelY = y + 2;
          break;
        case 'naboo':
          textAnchor = 'end';
          rawLabelX = x - 6.5;
          rawLabelY = y - 3;
          break;
        case 'cantonica':
        case 'canto_bight':
          textAnchor = 'start';
          rawLabelX = x + 6;
          rawLabelY = y - 4;
          break;
        default:
          break;
      }

      const labelX = Math.max(24, Math.min(SVG_WIDTH - 24, Number(rawLabelX.toFixed(1))));
      const labelY = Math.max(12, Math.min(SVG_HEIGHT - 7, Number(rawLabelY.toFixed(1))));
      if (labelX > SVG_WIDTH - 54 && textAnchor === 'start') textAnchor = 'end';
      if (labelX < 54 && textAnchor === 'end') textAnchor = 'start';

      return {
        entry,
        x,
        y,
        labelX,
        labelY,
        textAnchor,
        ringIndex: getRingIndex(getRegionBucket(entry.planet.region)),
      };
    });
  }

  const grouped: Record<Exclude<RegionFilter, 'all'>, QuickTravelPlanetEntry[]> = {
    core: [],
    mid: [],
    outer: [],
    unknown: [],
  };

  for (const entry of entries) {
    grouped[getRegionBucket(entry.planet.region)].push(entry);
  }

  const nodes: PlottedPlanetNode[] = [];

  RING_CONFIGS.forEach((ring, ringIndex) => {
    const ringEntries = grouped[ring.key];
    const count = ringEntries.length;
    if (count === 0) return;

    ringEntries.forEach((entry, idx) => {
      const spanDeg = ring.key === 'unknown' ? Math.min(80, count * 28) : 360;
      const angleDeg =
        count === 1
          ? ring.startDeg
          : ring.startDeg + (spanDeg / count) * idx;
      const rad = (angleDeg * Math.PI) / 180;

      const x = Number((CENTER_X + ring.rx * Math.cos(rad)).toFixed(1));
      const y = Number((CENTER_Y + ring.ry * Math.sin(rad)).toFixed(1));

      // Place label slightly outward from center and clamp inside SVG bounds
      const cos = Math.cos(rad);
      const sin = Math.sin(rad);
      const rawLabelX = x + cos * 11;
      const rawLabelY = y + (sin >= 0 ? 15 : -10);
      const labelX = Math.max(24, Math.min(SVG_WIDTH - 24, Number(rawLabelX.toFixed(1))));
      const labelY = Math.max(13, Math.min(SVG_HEIGHT - 8, Number(rawLabelY.toFixed(1))));

      let textAnchor: 'start' | 'middle' | 'end' = 'middle';
      if (cos > 0.55) textAnchor = 'start';
      else if (cos < -0.55) textAnchor = 'end';

      // Keep textAnchor inside horizontal safe margins
      if (labelX > SVG_WIDTH - 58 && textAnchor === 'start') textAnchor = 'end';
      if (labelX < 58 && textAnchor === 'end') textAnchor = 'start';

      nodes.push({
        entry,
        x,
        y,
        labelX,
        labelY,
        textAnchor,
        ringIndex,
      });
    });
  });

  return nodes;
}

function getStatusColors(status: QuickTravelReachStatus): {
  dotFill: string;
  dotStroke: string;
  arcStroke: string;
  badgeClass: string;
  cardClass: string;
  statusText: string;
} {
  switch (status) {
    case 'home_base':
      return {
        dotFill: '#E0A43E',
        dotStroke: '#FFF3D6',
        arcStroke: '#E0A43E',
        badgeClass: 'bg-[#2C2210] text-[#F5C96B] border border-[#E0A43E]/60',
        cardClass: 'border-[#E0A43E]/75 bg-gradient-to-br from-[#201A10] to-[#12161E]',
        statusText: 'Home Base',
      };
    case 'ship_direct':
      return {
        dotFill: '#4EA8DE',
        dotStroke: '#B8E4FF',
        arcStroke: '#4EA8DE',
        badgeClass: 'bg-[#102638] text-[#8CD1FF] border border-[#4EA8DE]/50',
        cardClass: 'border-[#25445E] bg-[#101A26]',
        statusText: 'Ship Reachable',
      };
    case 'commercial':
      return {
        dotFill: '#4EBA87',
        dotStroke: '#B7F0D3',
        arcStroke: '#4EBA87',
        badgeClass: 'bg-[#112822] text-[#7BE0B0] border border-[#4EBA87]/45',
        cardClass: 'border-[#223B36] bg-[#101A1B]',
        statusText: 'Commercial',
      };
    case 'insufficient_credits':
      return {
        dotFill: '#7B8BA0',
        dotStroke: '#CBD5E1',
        arcStroke: '#64748B',
        badgeClass: 'bg-[#19212D] text-[#94A3B8] border border-[#334155]',
        cardClass: 'border-[#253142] bg-[#111720]',
        statusText: 'Low Credits',
      };
    case 'locked_ship':
    default:
      return {
        dotFill: '#A84252',
        dotStroke: '#F09AA7',
        arcStroke: '#6E2A35',
        badgeClass: 'bg-[#2A1419] text-[#F29BA7] border border-[#A84252]/60',
        cardClass: 'border-[#47252C] bg-[#171115]',
        statusText: 'Ship-Locked',
      };
  }
}

function buildCurvedArcPath(x1: number, y1: number, x2: number, y2: number): string {
  const mx = (x1 + x2) / 2;
  const my = (y1 + y2) / 2;
  // Pull control point slightly toward the galactic core for natural hyperlane curvature
  const cx = Number((mx * 0.8 + CENTER_X * 0.2).toFixed(1));
  const cy = Number((my * 0.8 + CENTER_Y * 0.2).toFixed(1));
  return `M ${x1} ${y1} Q ${cx} ${cy} ${x2} ${y2}`;
}

export const QuickTravelPanel: React.FC<QuickTravelPanelProps> = ({
  state,
  catalog,
  onTravelPlanet,
  onScrollToShipyard,
  embedded = false,
}) => {
  const summary = useMemo(
    () => getQuickTravelSummary(state, catalog),
    [state, catalog]
  );

  const [regionFilter, setRegionFilter] = useState<RegionFilter>('all');
  const [selectedPlanetId, setSelectedPlanetId] = useState<string | null>(null);
  const [showAllCards, setShowAllCards] = useState(false);
  const [showPlanetLore, setShowPlanetLore] = useState(false);

  const plottedNodes = useMemo(
    () => computeHolomapNodes(summary.entries),
    [summary.entries]
  );

  const homeNode = useMemo(
    () => plottedNodes.find((n) => n.entry.isHomeBase) ?? null,
    [plottedNodes]
  );

  const activeSelectedEntry = useMemo(() => {
    if (selectedPlanetId) {
      const found = summary.entries.find((e) => e.planet.id === selectedPlanetId);
      if (found) return found;
    }
    return (
      summary.entries.find((e) => e.canJumpNow) ??
      summary.entries.find((e) => !e.isHomeBase) ??
      summary.entries[0] ??
      null
    );
  }, [selectedPlanetId, summary.entries]);

  const filteredEntries = useMemo(() => {
    const statusOrder: Record<QuickTravelReachStatus, number> = {
      home_base: 0,
      ship_direct: 1,
      commercial: 2,
      insufficient_credits: 3,
      locked_ship: 4,
    };
    return summary.entries
      .filter((entry) =>
        regionFilter === 'all'
          ? true
          : getRegionBucket(entry.planet.region) === regionFilter
      )
      .sort((a, b) => statusOrder[a.status] - statusOrder[b.status]);
  }, [summary.entries, regionFilter]);

  if (summary.entries.length === 0) return null;

  const visibleCards =
    regionFilter === 'all' && !showAllCards
      ? filteredEntries.slice(0, 6)
      : filteredEntries;

  const selectedColors = activeSelectedEntry
    ? getStatusColors(activeSelectedEntry.status)
    : null;

  const regionTabs: Array<{ id: RegionFilter; label: string }> = [
    { id: 'all', label: `All (${summary.entries.length})` },
    { id: 'core', label: 'Core' },
    { id: 'mid', label: 'Mid Rim' },
    { id: 'outer', label: 'Outer' },
    { id: 'unknown', label: 'Unknown' },
  ];

  const WrapperTag = embedded ? 'div' : 'section';
  const selectedPlanetLore = activeSelectedEntry
    ? getLoreForPlanet(activeSelectedEntry.planet.id, catalog)
    : [];

  return (
    <WrapperTag
      data-testid="quick-travel-panel"
      className={
        embedded
          ? 'bg-[#0F1622] overflow-hidden'
          : 'rounded-2xl border border-[#26384E] bg-[#0F1622] overflow-hidden shadow-lg shadow-black/30'
      }
    >
      {/* Top Datapad Header */}
      <div className="px-4 sm:px-5 py-4 border-b border-[#1E2C3E] space-y-3">
        {!embedded && (
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className="font-display text-2xl font-bold tracking-wide text-white inline-flex items-center gap-2">
                <Compass className="w-5 h-5 text-[#4EA8DE] shrink-0" aria-hidden="true" />
                Quick-Travel Astrogation
              </h2>
              <p className="text-xs text-[#94A3B8] mt-0.5">
                Tap any charted world on the holomap or list below to jump directly from your home base
              </p>
            </div>
            {summary.homeBasePlanet && (
              <div
                data-testid="home-base-pill"
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#E0A43E]/60 bg-[#231B0E] px-2.5 py-1.5"
              >
                <Home className="w-3.5 h-3.5 text-[#E0A43E] shrink-0" aria-hidden="true" />
                <span className="font-mono-tabular text-xs font-semibold text-[#F6D07C]">
                  Home Base: {summary.homeBasePlanet.name}
                </span>
              </div>
            )}
          </div>
        )}

        {/* Visual Summary KPI Strip (Home Base vs. Reachable vs. Fleet Hyperdrive) */}
        <div className="grid grid-cols-3 gap-2">
          <div className="rounded-xl border border-[#E0A43E]/40 bg-[#1B160D] px-2 sm:px-2.5 py-2 min-w-0">
            <div className="font-mono-tabular text-[10px] uppercase tracking-wider text-[#D4A654]">
              Home Base
            </div>
            <div className="text-[11px] sm:text-sm font-bold text-white truncate mt-0.5">
              {summary.homeBasePlanet?.name ?? 'Unknown'}
            </div>
            <div className="font-mono-tabular text-[10px] text-[#C5A467] truncate">
              {summary.homeBasePlanet?.region ?? '—'}
            </div>
          </div>

          <div className="rounded-xl border border-[#284863] bg-[#0E1B28] px-2 sm:px-2.5 py-2 min-w-0">
            <div className="font-mono-tabular text-[10px] uppercase tracking-wider text-[#7DC3EE]">
              Reachable
            </div>
            <div
              data-testid="quick-travel-reachable-count"
              className="font-mono-tabular text-[11px] sm:text-sm font-bold text-white truncate mt-0.5"
            >
              {summary.reachableCount}/{summary.entries.length - 1} Worlds
            </div>
            <div className="font-mono-tabular text-[10px] text-[#88B2CC] truncate">
              {summary.hasHyperdrive ? '150 cr Ship' : '650 cr Liner'}
            </div>
          </div>

          <div className="rounded-xl border border-[#253447] bg-[#111924] px-2 sm:px-2.5 py-2 min-w-0">
            <div className="font-mono-tabular text-[10px] uppercase tracking-wider text-[#94A3B8]">
              Fleet Drive
            </div>
            <div
              data-testid="quick-travel-fleet-status"
              className="text-[11px] sm:text-sm font-bold text-white truncate mt-0.5"
            >
              {summary.bestHyperdriveShip
                ? `Class ${summary.bestHyperdriveShip.hyperdrive_rating}`
                : summary.ownedStarships.length > 0
                  ? 'Sublight'
                  : 'None'}
            </div>
            <div className="font-mono-tabular text-[10px] text-[#8FA0B5] truncate">
              {summary.canReachUnknownRegions
                ? 'All Sectors'
                : summary.lockedCount > 0
                  ? `${summary.lockedCount} Locked`
                  : 'Liner Only'}
            </div>
          </div>
        </div>

        {/* Owned Starship Fleet Banner */}
        <div className="rounded-xl border border-[#1E2C3E] bg-[#0B111B] px-3 py-2.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Rocket
              className={`w-4 h-4 shrink-0 ${
                summary.hasHyperdrive ? 'text-[#4EA8DE]' : 'text-[#94A3B8]'
              }`}
              aria-hidden="true"
            />
            <div className="text-xs text-[#C6D3E3] leading-snug min-w-0">
              {summary.bestHyperdriveShip ? (
                <>
                  Active Jump Vessel:{' '}
                  <span className="font-semibold text-white">
                    {summary.bestHyperdriveShip.name}
                  </span>{' '}
                  <span className="font-mono-tabular text-[#4EA8DE]">
                    (Class {summary.bestHyperdriveShip.hyperdrive_rating})
                  </span>
                  {summary.canReachUnknownRegions
                    ? ' · Full galactic & Unknown Regions access.'
                    : ` · Unknown Regions require Class ≤ ${UNKNOWN_REGIONS_MAX_HYPERDRIVE}.`}
                </>
              ) : summary.ownedStarships.length > 0 ? (
                <>
                  Hangar holds sublight craft only ({summary.ownedStarships.map((s) => s.name).join(', ')}).
                  Commercial passage active; Unknown Regions locked.
                </>
              ) : (
                <>
                  No personal hyperdrive starship owned. Traveling via commercial starliners (650 cr);
                  Unknown Regions require a Class ≤ {UNKNOWN_REGIONS_MAX_HYPERDRIVE} ship.
                </>
              )}
            </div>
          </div>

          {(!summary.canReachUnknownRegions || summary.ownedStarships.length === 0) &&
            onScrollToShipyard && (
              <button
                type="button"
                onClick={onScrollToShipyard}
                className="min-h-[34px] px-2.5 rounded-lg border border-[#E0A43E]/50 bg-[#231A0F] text-[11px] font-semibold text-[#F4D18C] hover:border-[#E0A43E] whitespace-nowrap shrink-0"
              >
                Open Shipyard
              </button>
            )}
        </div>
      </div>

      {/* Interactive Concentric Galactic Holomap SVG */}
      <div className="px-3 sm:px-5 pt-3 pb-2 bg-gradient-to-b from-[#090F18] to-[#0D1522] border-b border-[#1E2C3E]">
        <div className="relative rounded-xl border border-[#1B2B3F] bg-[#070C14] overflow-hidden">
          <svg
            data-testid="quick-travel-holomap"
            viewBox={`0 0 ${SVG_WIDTH} ${SVG_HEIGHT}`}
            className="w-full h-auto block select-none"
            role="img"
            aria-label={`Galactic astrogation map centered on Home Base ${summary.homeBasePlanet?.name ?? ''}`}
          >
            <defs>
              <radialGradient id="qt-core-glow" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#4EA8DE" stopOpacity="0.18" />
                <stop offset="55%" stopColor="#1B324C" stopOpacity="0.07" />
                <stop offset="100%" stopColor="#070C14" stopOpacity="0" />
              </radialGradient>
              <radialGradient id="qt-home-halo" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#E0A43E" stopOpacity="0.45" />
                <stop offset="100%" stopColor="#E0A43E" stopOpacity="0" />
              </radialGradient>
            </defs>

            {/* Subtle galactic core glow & crosshairs */}
            <rect x="0" y="0" width={SVG_WIDTH} height={SVG_HEIGHT} fill="#070C14" />
            <ellipse cx={CENTER_X} cy={CENTER_Y} rx="158" ry="102" fill="url(#qt-core-glow)" />
            <line
              x1={CENTER_X}
              y1="10"
              x2={CENTER_X}
              y2={SVG_HEIGHT - 10}
              stroke="#142334"
              strokeWidth="0.75"
              strokeDasharray="2 4"
            />
            <line
              x1="14"
              y1={CENTER_Y}
              x2={SVG_WIDTH - 14}
              y2={CENTER_Y}
              stroke="#142334"
              strokeWidth="0.75"
              strokeDasharray="2 4"
            />

            {/* Concentric Galactic Region Rings */}
            {RING_CONFIGS.map((ring) => (
              <g key={ring.key}>
                <ellipse
                  cx={CENTER_X}
                  cy={CENTER_Y}
                  rx={ring.rx}
                  ry={ring.ry}
                  fill="none"
                  stroke={ring.key === 'unknown' ? '#3B232A' : '#1A2D42'}
                  strokeWidth={ring.key === 'unknown' ? '0.9' : '0.8'}
                  strokeDasharray={ring.key === 'unknown' ? '4 4' : '2 3'}
                />
              </g>
            ))}

            {/* Subtle Region Watermarks */}
            <text
              x={CENTER_X}
              y={CENTER_Y - 25}
              textAnchor="middle"
              fill="#3A5573"
              fontSize="6.5"
              fontFamily="monospace"
              letterSpacing="1.2"
            >
              CORE
            </text>
            <text
              x={CENTER_X}
              y={CENTER_Y - 51}
              textAnchor="middle"
              fill="#35506B"
              fontSize="6.5"
              fontFamily="monospace"
              letterSpacing="1.2"
            >
              MID RIM
            </text>
            <text
              x={CENTER_X}
              y={CENTER_Y - 81}
              textAnchor="middle"
              fill="#324B64"
              fontSize="6.5"
              fontFamily="monospace"
              letterSpacing="1.2"
            >
              OUTER RIM
            </text>
            <text
              x="16"
              y="18"
              textAnchor="start"
              fill="#8D4D5A"
              fontSize="6.5"
              fontFamily="monospace"
              letterSpacing="1"
            >
              UNKNOWN REGIONS
            </text>

            {/* Hyperlane Vectors Radiating From Home Base */}
            {homeNode &&
              plottedNodes.map((node) => {
                if (node.entry.isHomeBase) return null;
                if (node.entry.status === 'locked_ship') return null;

                const isSelected = activeSelectedEntry?.planet.id === node.entry.planet.id;
                const colors = getStatusColors(node.entry.status);
                const pathD = buildCurvedArcPath(homeNode.x, homeNode.y, node.x, node.y);

                return (
                  <path
                    key={`lane-${node.entry.planet.id}`}
                    d={pathD}
                    fill="none"
                    stroke={colors.arcStroke}
                    strokeWidth={isSelected ? '2' : '0.95'}
                    strokeOpacity={
                      isSelected
                        ? 0.95
                        : node.entry.status === 'insufficient_credits'
                          ? 0.22
                          : 0.36
                    }
                    strokeDasharray={
                      node.entry.status === 'insufficient_credits'
                        ? '3 3'
                        : node.entry.status === 'commercial' && !isSelected
                          ? '4 2.5'
                          : undefined
                    }
                  />
                );
              })}

            {/* Planet Nodes */}
            {plottedNodes.map((node) => {
              const { entry, x, y, labelX, labelY, textAnchor } = node;
              const colors = getStatusColors(entry.status);
              const isSelected = activeSelectedEntry?.planet.id === entry.planet.id;
              const isDimmedByFilter =
                regionFilter !== 'all' &&
                getRegionBucket(entry.planet.region) !== regionFilter &&
                !entry.isHomeBase &&
                !isSelected;

              return (
                <g
                  key={entry.planet.id}
                  data-testid={`holomap-node-${entry.planet.id}`}
                  role="button"
                  tabIndex={0}
                  aria-label={`${entry.planet.name} (${entry.planet.region}) - ${colors.statusText}`}
                  onClick={() => {
                    playDatapadTone('nav');
                    setSelectedPlanetId(entry.planet.id);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      playDatapadTone('nav');
                      setSelectedPlanetId(entry.planet.id);
                    }
                  }}
                  className="focus:outline-none"
                  style={{ cursor: 'pointer', opacity: isDimmedByFilter ? 0.28 : 1 }}
                >
                  {/* Generous invisible hit circle for mobile thumb taps */}
                  <circle cx={x} cy={y} r="15" fill="transparent" />

                  {/* Home Base warm beacon halo */}
                  {entry.isHomeBase && (
                    <>
                      <circle cx={x} cy={y} r="16" fill="url(#qt-home-halo)" />
                      <circle
                        cx={x}
                        cy={y}
                        r="9.5"
                        fill="none"
                        stroke="#E0A43E"
                        strokeWidth="1.2"
                        strokeDasharray="2.5 2"
                      />
                    </>
                  )}

                  {/* Selected destination targeting reticle */}
                  {isSelected && !entry.isHomeBase && (
                    <circle
                      cx={x}
                      cy={y}
                      r="9.5"
                      fill="none"
                      stroke="#FFFFFF"
                      strokeWidth="1.3"
                      strokeOpacity="0.9"
                    />
                  )}

                  {/* Force Nexus diamond glint */}
                  {entry.planet.force_nexus && (
                    <polygon
                      points={`${x},${y - 7.5} ${x + 7.5},${y} ${x},${y + 7.5} ${x - 7.5},${y}`}
                      fill="none"
                      stroke="#6EC6FF"
                      strokeWidth="0.7"
                      strokeOpacity="0.6"
                    />
                  )}

                  {/* Core planet marker */}
                  <circle
                    cx={x}
                    cy={y}
                    r={entry.isHomeBase ? 5.2 : isSelected ? 4.8 : 3.4}
                    fill={colors.dotFill}
                    stroke={colors.dotStroke}
                    strokeWidth={entry.isHomeBase || isSelected ? '1.4' : '0.85'}
                  />

                  {/* Planet Label */}
                  <text
                    x={labelX}
                    y={labelY}
                    textAnchor={textAnchor}
                    fill={
                      entry.isHomeBase
                        ? '#F8D481'
                        : isSelected
                          ? '#FFFFFF'
                          : entry.status === 'locked_ship'
                            ? '#D98E99'
                            : '#B8C7D9'
                    }
                    fontSize={entry.isHomeBase || isSelected ? '8.2' : '6.1'}
                    fontWeight={entry.isHomeBase || isSelected ? '700' : '500'}
                    fontFamily="ui-sans-serif, system-ui, sans-serif"
                  >
                    {entry.planet.name}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        {/* Compact 2x2 Color Legend */}
        <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 pt-2.5 pb-1 text-[11px] font-mono-tabular text-[#9BB0C7]">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#E0A43E] ring-2 ring-[#E0A43E]/35 shrink-0" />
            Home Base
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#4EA8DE] shrink-0" />
            Ship Jump (150 cr)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#4EBA87] shrink-0" />
            Commercial (650 cr)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#A84252] shrink-0" />
            Ship-Locked
          </span>
        </div>
      </div>

      {/* Selected Planet Quick-Jump Card */}
      {activeSelectedEntry && selectedColors && (
        <div
          data-testid="quick-travel-selected-card"
          className="px-4 sm:px-5 py-3.5 border-b border-[#1E2C3E] bg-[#111A27] space-y-2.5"
        >
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-display text-xl font-bold tracking-wide text-white">
                  {activeSelectedEntry.planet.name}
                </h3>
                <span
                  className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-mono-tabular text-[10px] font-bold uppercase tracking-wider ${selectedColors.badgeClass}`}
                >
                  {activeSelectedEntry.isHomeBase && (
                    <Home className="w-3 h-3 shrink-0" aria-hidden="true" />
                  )}
                  {activeSelectedEntry.status === 'locked_ship' && (
                    <Lock className="w-3 h-3 shrink-0" aria-hidden="true" />
                  )}
                  {selectedColors.statusText}
                </span>
                {activeSelectedEntry.planet.force_nexus && (
                  <span className="inline-flex items-center gap-1 font-mono-tabular text-[11px] text-[#6EC6FF]">
                    <Sparkles className="w-3 h-3 shrink-0" aria-hidden="true" />
                    Force Nexus
                  </span>
                )}
              </div>
              <div className="font-mono-tabular text-[11px] text-[#94A3B8]">
                {activeSelectedEntry.planet.region} · {activeSelectedEntry.controllerName} · Living{' '}
                {activeSelectedEntry.planet.cost_of_living.toLocaleString()} cr/yr · Crime{' '}
                {activeSelectedEntry.planet.crime_rate}%
              </div>
            </div>

            {activeSelectedEntry.isHomeBase ? (
              <span className="min-h-[44px] px-3.5 rounded-lg bg-[#241D11] border border-[#E0A43E]/50 text-xs font-semibold text-[#F5C96B] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0">
                <Home className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                Current Home Base
              </span>
            ) : activeSelectedEntry.status === 'locked_ship' ? (
              <button
                type="button"
                onClick={onScrollToShipyard}
                className="min-h-[44px] px-4 rounded-lg border border-[#A84252] bg-[#2A1419] text-xs font-semibold text-[#F6B3BD] hover:bg-[#3A1A21] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                Needs Class ≤ {UNKNOWN_REGIONS_MAX_HYPERDRIVE} Ship
              </button>
            ) : (
              <button
                type="button"
                data-testid="quick-travel-jump-btn"
                disabled={!activeSelectedEntry.canJumpNow}
                onClick={() => onTravelPlanet(activeSelectedEntry.planet.id)}
                className={`min-h-[44px] px-4 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                  activeSelectedEntry.canJumpNow
                    ? activeSelectedEntry.status === 'ship_direct'
                      ? 'bg-[#4EA8DE] text-[#081018] hover:bg-[#70BEF0]'
                      : 'bg-[#4EBA87] text-[#08130E] hover:bg-[#6AD0A0]'
                    : 'bg-[#192330] text-[#64748B] cursor-not-allowed'
                }`}
              >
                <Navigation className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                {activeSelectedEntry.canJumpNow
                  ? `Quick-Jump (${activeSelectedEntry.fare} cr)`
                  : activeSelectedEntry.lockReason ?? `Need ${activeSelectedEntry.fare} cr`}
              </button>
            )}
          </div>

          <p className="text-xs text-[#A8B8CA] leading-relaxed">
            {activeSelectedEntry.planet.description}
          </p>
          <div className="font-mono-tabular text-[11px] text-[#7D91A8]">
            Route: {activeSelectedEntry.travelModeLabel} · Services:{' '}
            {activeSelectedEntry.planet.available_services
              .map((s) => s.replace(/_/g, ' '))
              .join(', ')}
          </div>
          {selectedPlanetLore.length > 0 && (
            <div className="pt-1">
              <button
                type="button"
                onClick={() => setShowPlanetLore((v) => !v)}
                aria-expanded={showPlanetLore}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#4EA8DE] hover:text-[#7CC4EE]"
              >
                <BookOpen className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>
                  {showPlanetLore
                    ? `Hide ${activeSelectedEntry.planet.name} Lore Dossier`
                    : `Read ${activeSelectedEntry.planet.name} Planetary Lore (${selectedPlanetLore.length})`}
                </span>
              </button>
              {showPlanetLore && (
                <div className="mt-2 space-y-2 border-t border-[#1E2C3E] pt-2">
                  {selectedPlanetLore.map((lore) => (
                    <div key={lore.id} className="space-y-1 text-xs">
                      <div className="font-semibold text-[#E6EDF5]">{lore.title}</div>
                      <p className="text-[#9FB0C3] leading-relaxed">{lore.body}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Region Filter Bar + Visual Quick-Travel Planet Tiles */}
      <div className="px-4 sm:px-5 py-3.5 space-y-3">
        <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Filter planets by galactic region">
          {regionTabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={regionFilter === tab.id}
              onClick={() => setRegionFilter(tab.id)}
              className={`min-h-[36px] px-2.5 rounded-lg text-[11px] font-semibold transition-colors whitespace-nowrap ${
                regionFilter === tab.id
                  ? 'bg-[#21364E] text-white border border-[#4EA8DE]/60'
                  : 'bg-[#0C121B] text-[#8FA0B5] border border-[#1E2B3B] hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {visibleCards.map((entry) => {
            const colors = getStatusColors(entry.status);
            const isSelected = activeSelectedEntry?.planet.id === entry.planet.id;

            return (
              <div
                key={entry.planet.id}
                data-testid={`quick-travel-card-${entry.planet.id}`}
                onClick={() => setSelectedPlanetId(entry.planet.id)}
                className={`rounded-xl border p-3 flex items-center justify-between gap-2.5 cursor-pointer transition-colors ${
                  colors.cardClass
                } ${isSelected ? 'ring-1 ring-white/45' : ''}`}
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: colors.dotFill }}
                      aria-hidden="true"
                    />
                    <span className="text-sm font-semibold text-white truncate">
                      {entry.planet.name}
                    </span>
                    {entry.isHomeBase && (
                      <span className="font-mono-tabular text-[10px] font-bold uppercase text-[#F5C96B]">
                        Home Base
                      </span>
                    )}
                    {entry.planet.force_nexus && (
                      <Sparkles
                        className="w-3 h-3 text-[#6EC6FF] shrink-0"
                        aria-label="Force Nexus"
                      />
                    )}
                  </div>
                  <div className="font-mono-tabular text-[11px] text-[#94A3B8] truncate">
                    {entry.planet.region} · {entry.controllerName}
                  </div>
                  <div className="font-mono-tabular text-[10px] text-[#7B8BA0] truncate">
                    Living {entry.planet.cost_of_living.toLocaleString()} cr · Crime{' '}
                    {entry.planet.crime_rate}%
                  </div>
                </div>

                {entry.isHomeBase ? (
                  <span className="min-h-[40px] px-3 rounded-lg bg-[#2A2111] text-[11px] font-semibold text-[#F5C96B] inline-flex items-center whitespace-nowrap shrink-0">
                    Stationed
                  </span>
                ) : entry.status === 'locked_ship' ? (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onScrollToShipyard?.();
                    }}
                    className="min-h-[40px] px-2.5 rounded-lg border border-[#A84252]/60 bg-[#271318] text-[11px] font-semibold text-[#F29BA7] inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                  >
                    <Lock className="w-3 h-3 shrink-0" aria-hidden="true" />
                    Shipyard
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={!entry.canJumpNow}
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedPlanetId(entry.planet.id);
                      onTravelPlanet(entry.planet.id);
                    }}
                    className={`min-h-[40px] px-3 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 ${
                      entry.canJumpNow
                        ? entry.status === 'ship_direct'
                          ? 'bg-[#173047] border border-[#4EA8DE]/60 text-[#B8E4FF] hover:bg-[#1F415F]'
                          : 'bg-[#152E28] border border-[#4EBA87]/55 text-[#9FF0C7] hover:bg-[#1D3E36]'
                        : 'bg-[#17202C] text-[#64748B] cursor-not-allowed'
                    }`}
                  >
                    {entry.canJumpNow ? `Jump ${entry.fare}cr` : `${entry.fare}cr`}
                  </button>
                )}
              </div>
            );
          })}
        </div>

        {regionFilter === 'all' && filteredEntries.length > 6 && (
          <div className="pt-1">
            <button
              type="button"
              onClick={() => setShowAllCards((v) => !v)}
              className="min-h-[40px] text-xs font-semibold text-[#4EA8DE] hover:underline"
            >
              {showAllCards
                ? 'Show Compact Sector List'
                : `Show All ${filteredEntries.length} Charted Planets`}
            </button>
          </div>
        )}
      </div>
    </WrapperTag>
  );
};
