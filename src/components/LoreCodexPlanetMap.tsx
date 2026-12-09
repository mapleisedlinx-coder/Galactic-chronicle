import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Compass,
  Crosshair,
  Eye,
  Footprints,
  Home,
  Layers,
  Lock,
  MapPin,
  Maximize2,
  Minimize2,
  Navigation,
  RotateCcw,
  Route,
  Search,
  Shield,
  Sparkles,
  Swords,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { CharacterState, GameCatalog } from '../engine/types';
import { formatGalacticYear } from '../engine/engine';
import {
  buildCodexAtlasSnapshot,
  matchesCodexAtlasFilter,
  searchCodexAtlasRecords,
  type CodexAtlasFilter,
  type CodexAtlasMode,
  type CodexPlanetRecord,
} from '../engine/codexAtlas';
import {
  applyPinchGesture,
  buildViewBoxString,
  clampMapViewport,
  CORE_CENTER_X,
  CORE_CENTER_Y,
  DEFAULT_MAP_VIEWPORT,
  focusViewportOnPoint,
  HYPERLANE_LINKS,
  MAP_HEIGHT,
  MAP_WIDTH,
  MAX_MAP_ZOOM,
  MIN_MAP_ZOOM,
  panViewportByClientDelta,
  zoomViewportAtClientPoint,
  type MapViewportState,
} from '../engine/galaxyMapViewport';
import { GALACTIC_CARTOGRAPHY } from '../engine/galaxyTerritories';
import { playDatapadTone } from '../engine/sound';

export interface LoreCodexPlanetMapProps {
  state: CharacterState;
  catalog: GameCatalog;
  selectedPlanetId?: string | null;
  onSelectPlanet?: (planetId: string) => void;
  onOpenLoreEntry?: (loreId: string) => void;
  onTravelPlanet?: (planetId: string) => void;
}

const MAJOR_ATLAS_LABEL_IDS = new Set([
  'coruscant', 'corellia', 'alderaan', 'kuat', 'tython', 'byss',
  'cato_neimoidia', 'fondor', 'carida', 'onderon', 'bilbringi', 'hapes',
  'ord_mantell', 'naboo', 'kashyyyk', 'utapau', 'jedha', 'bothawui', 'takodana',
  'tatooine', 'nar_shaddaa', 'nal_hutta', 'mandalore', 'korriban', 'lothal', 'mon_cala',
  'dantooine', 'bespin', 'hoth', 'endor', 'mustafar', 'dagobah', 'scarif',
  'geonosis', 'kessel', 'crait', 'raxus', 'serenno', 'dathomir', 'yavin_4', 'felucia',
  'kamino', 'mortis', 'zakuul', 'peridea', 'csilla', 'ilum', 'exegol',
  'ahch_to', 'rakata_prime', 'odessen', 'at_attin', 'canto_bight',
]);

function getAtlasLabelPlacement(
  planetId: string,
  px: number,
  py: number
): { dx: number; dy: number; textAnchor: 'start' | 'middle' | 'end' } {
  let dy = py > CORE_CENTER_Y ? 13 : -9;
  let dx = 0;
  let textAnchor: 'start' | 'middle' | 'end' = 'middle';
  const offsetX = px - CORE_CENTER_X;
  if (offsetX > 140) {
    textAnchor = 'start';
    dx = 9;
    dy = py > CORE_CENTER_Y ? 10 : -6;
  } else if (offsetX < -140) {
    textAnchor = 'end';
    dx = -10;
    dy = py > CORE_CENTER_Y ? 10 : -6;
  }
  if (planetId === 'coruscant') return { dx: -10, dy: -8, textAnchor: 'end' };
  if (planetId === 'tython') return { dx: -10, dy: 13, textAnchor: 'end' };
  if (planetId === 'alderaan') return { dx: 10, dy: -8, textAnchor: 'start' };
  if (planetId === 'kuat') return { dx: 10, dy: 11, textAnchor: 'start' };
  if (planetId === 'tatooine') return { dx: -9, dy: 4, textAnchor: 'end' };
  return { dx, dy, textAnchor };
}

function getTransitModeLabel(mode: string): string {
  switch (mode) {
    case 'birth':
      return 'Birthworld Origin';
    case 'ship':
      return 'Personal Hyperdrive';
    case 'commercial':
      return 'Commercial Liner';
    case 'convoy':
      return 'Hyperlane Convoy';
    case 'blockade':
      return 'Blockade Run';
    default:
      return 'Stationed';
  }
}

export const LoreCodexPlanetMap: React.FC<LoreCodexPlanetMapProps> = ({
  state,
  catalog,
  selectedPlanetId: externalSelectedId = null,
  onSelectPlanet,
  onOpenLoreEntry,
  onTravelPlanet,
}) => {
  const atlas = useMemo(
    () => buildCodexAtlasSnapshot(state, catalog),
    [state, catalog]
  );

  const [mode, setMode] = useState<CodexAtlasMode>('combined');
  const [activeFilter, setActiveFilter] = useState<CodexAtlasFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [internalSelectedId, setInternalSelectedId] = useState<string>(
    () => state.currentPlanetId || atlas.records[0]?.planet.id || 'coruscant'
  );
  const [highlightedFactionId, setHighlightedFactionId] = useState<string | null>(null);
  const [showTerritories, setShowTerritories] = useState(true);
  const [showHyperlanes, setShowHyperlanes] = useState(true);
  const [showTravelLog, setShowTravelLog] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const [viewport, setViewport] = useState<MapViewportState>(DEFAULT_MAP_VIEWPORT);
  const [isDragging, setIsDragging] = useState(false);
  const inlineSvgRef = useRef<SVGSVGElement | null>(null);
  const fullSvgRef = useRef<SVGSVGElement | null>(null);
  const activeSvgRef = isFullscreen ? fullSvgRef : inlineSvgRef;

  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchPrevPtsRef = useRef<[{ x: number; y: number }, { x: number; y: number }] | null>(null);
  const dragStartRef = useRef<{
    clientX: number;
    clientY: number;
    viewport: MapViewportState;
    moved: boolean;
  } | null>(null);
  const suppressNextClickRef = useRef(false);

  const resolvedSelectedId = externalSelectedId ?? internalSelectedId;

  const selectPlanet = useCallback(
    (planetId: string) => {
      setInternalSelectedId(planetId);
      onSelectPlanet?.(planetId);
    },
    [onSelectPlanet]
  );

  const selectedRecord: CodexPlanetRecord | undefined = useMemo(
    () =>
      atlas.recordByPlanetId.get(resolvedSelectedId) ??
      atlas.recordByPlanetId.get(state.currentPlanetId) ??
      atlas.records[0],
    [atlas, resolvedSelectedId, state.currentPlanetId]
  );

  const centerOnRecord = useCallback((rec: CodexPlanetRecord | undefined, targetScale = 2.15) => {
    if (!rec) return;
    setViewport((prev) =>
      focusViewportOnPoint(
        rec.mapX,
        rec.mapY,
        Math.max(prev.scale, targetScale)
      )
    );
  }, []);

  // When an external world is selected (e.g. "View on Atlas" in Lore Codex), focus it automatically
  useEffect(() => {
    if (!externalSelectedId) return;
    const rec = atlas.recordByPlanetId.get(externalSelectedId);
    if (rec) {
      setViewport((prev) =>
        focusViewportOnPoint(rec.mapX, rec.mapY, Math.max(prev.scale, 1.9))
      );
    }
  }, [externalSelectedId, atlas.recordByPlanetId]);

  useEffect(() => {
    if (!isFullscreen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsFullscreen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isFullscreen]);

  const searchNorm = searchQuery.trim().toLowerCase();
  const searchMatches = useMemo(
    () => (searchNorm ? searchCodexAtlasRecords(atlas.records, searchQuery) : []),
    [atlas.records, searchNorm, searchQuery]
  );
  const searchMatchedIds = useMemo(
    () => new Set(searchMatches.map((m) => m.planet.id)),
    [searchMatches]
  );

  const hyperlaneLines = useMemo(() => {
    const out: Array<{ id: string; d: string; highlight: boolean }> = [];
    for (const [fromId, toId] of HYPERLANE_LINKS) {
      const a = atlas.recordByPlanetId.get(fromId);
      const b = atlas.recordByPlanetId.get(toId);
      if (!a || !b) continue;
      const highlight =
        selectedRecord?.planet.id === fromId ||
        selectedRecord?.planet.id === toId;
      out.push({
        id: `${fromId}_${toId}`,
        d: `M ${a.mapX} ${a.mapY} L ${b.mapX} ${b.mapY}`,
        highlight,
      });
    }
    return out;
  }, [atlas.recordByPlanetId, selectedRecord]);

  const filteredIds = useMemo(() => {
    const set = new Set<string>();
    for (const r of atlas.records) {
      const passesFilter = matchesCodexAtlasFilter(r, activeFilter);
      const passesFaction =
        !highlightedFactionId || r.controllerId === highlightedFactionId;
      const passesSearch = !searchNorm || searchMatchedIds.has(r.planet.id);
      if (passesFilter && passesFaction && passesSearch) {
        set.add(r.planet.id);
      }
    }
    return set;
  }, [atlas.records, activeFilter, highlightedFactionId, searchNorm, searchMatchedIds]);

  const clampedScale = clampMapViewport(viewport).scale;
  const viewBox = buildViewBoxString(viewport);

  const handleZoomStep = (dir: 'in' | 'out') => {
    playDatapadTone('nav');
    const factor = dir === 'in' ? 1.45 : 1 / 1.45;
    setViewport((prev) => zoomViewportAtClientPoint(prev, prev.scale * factor));
  };

  const handleWheel = useCallback(
    (e: React.WheelEvent<SVGSVGElement>) => {
      e.preventDefault();
      const svgEl = activeSvgRef.current;
      if (!svgEl) return;
      const rect = svgEl.getBoundingClientRect();
      const zoomFactor = e.deltaY < 0 ? 1.18 : 1 / 1.18;
      setViewport((prev) =>
        zoomViewportAtClientPoint(
          prev,
          prev.scale * zoomFactor,
          e.clientX,
          e.clientY,
          rect
        )
      );
    },
    [activeSvgRef]
  );

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointersRef.current.size === 1) {
      dragStartRef.current = {
        clientX: e.clientX,
        clientY: e.clientY,
        viewport,
        moved: false,
      };
    } else if (pointersRef.current.size === 2) {
      const pts = Array.from(pointersRef.current.values());
      pinchPrevPtsRef.current = [pts[0], pts[1]];
      dragStartRef.current = null;
      setIsDragging(true);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!pointersRef.current.has(e.pointerId)) return;
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const svgEl = activeSvgRef.current;
    if (!svgEl) return;
    const rect = svgEl.getBoundingClientRect();

    if (pointersRef.current.size === 2) {
      const pts = Array.from(pointersRef.current.values());
      const prevPts = pinchPrevPtsRef.current;
      if (prevPts) {
        setViewport((prev) =>
          applyPinchGesture(prev, prevPts[0], prevPts[1], pts[0], pts[1], rect)
        );
      }
      pinchPrevPtsRef.current = [pts[0], pts[1]];
      suppressNextClickRef.current = true;
      return;
    }

    const drag = dragStartRef.current;
    if (!drag) return;
    const dx = e.clientX - drag.clientX;
    const dy = e.clientY - drag.clientY;
    if (Math.hypot(dx, dy) > 6) {
      drag.moved = true;
      setIsDragging(true);
      suppressNextClickRef.current = true;
      if (!svgEl.hasPointerCapture(e.pointerId)) {
        try {
          svgEl.setPointerCapture(e.pointerId);
        } catch {
          // ignore pointer capture issues
        }
      }
    }
    if (drag.moved && drag.viewport.scale > 1.01) {
      setViewport(panViewportByClientDelta(drag.viewport, dx, dy, rect));
    }
  };

  const handlePointerEnd = (e: React.PointerEvent<SVGSVGElement>) => {
    pointersRef.current.delete(e.pointerId);
    const svgEl = activeSvgRef.current;
    if (svgEl?.hasPointerCapture(e.pointerId)) {
      try {
        svgEl.releasePointerCapture(e.pointerId);
      } catch {
        // ignore
      }
    }
    if (pointersRef.current.size < 2) {
      pinchPrevPtsRef.current = null;
    }
    if (pointersRef.current.size === 0) {
      dragStartRef.current = null;
      setIsDragging(false);
      window.setTimeout(() => {
        suppressNextClickRef.current = false;
      }, 40);
    }
  };

  const handlePlanetClick = (rec: CodexPlanetRecord) => {
    if (suppressNextClickRef.current) return;
    playDatapadTone('nav');
    selectPlanet(rec.planet.id);
  };

  const showTravelLayer = mode === 'combined' || mode === 'travel_history';
  const showControlLayer = mode === 'combined' || mode === 'planetary_control';

  const filterButtons: Array<{ id: CodexAtlasFilter; label: string }> = [
    { id: 'all', label: `All (${atlas.totalPlanets})` },
    { id: 'visited', label: `Visited (${atlas.visitedCount})` },
    { id: 'your_faction', label: `Allied (${atlas.playerFactionWorldCount})` },
    { id: 'contested', label: `Contested (${atlas.contestedCount})` },
    ...(atlas.flippedCount > 0 || atlas.conqueredCount > 0
      ? [{ id: 'flipped' as const, label: `Flipped (${atlas.flippedCount})` }]
      : []),
    { id: 'core', label: 'Core & Col' },
    { id: 'mid', label: 'Mid & Exp' },
    { id: 'outer', label: 'Outer & Wild' },
    { id: 'unknown', label: 'Unknown' },
  ];

  const renderSvgCanvas = (inFullscreen: boolean) => {
    const showAllLabels =
      clampedScale >= 1.35 ||
      activeFilter === 'visited' ||
      activeFilter === 'contested' ||
      activeFilter === 'flipped' ||
      Boolean(highlightedFactionId) ||
      searchNorm.length > 0;

    return (
      <div
        className={`relative rounded-xl border border-[#1E2937] bg-[#070B11] overflow-hidden select-none ${
          inFullscreen ? 'flex-1 min-h-[320px]' : 'aspect-[1000/560] w-full'
        }`}
      >
        <svg
          ref={inFullscreen ? fullSvgRef : inlineSvgRef}
          viewBox={viewBox}
          preserveAspectRatio="xMidYMid meet"
          data-testid={
            inFullscreen ? 'codex-atlas-fullscreen-svg' : 'codex-atlas-svg'
          }
          onWheel={handleWheel}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerEnd}
          onPointerCancel={handlePointerEnd}
          className={`w-full h-full touch-none ${
            isDragging ? 'cursor-grabbing' : clampedScale > 1.02 ? 'cursor-grab' : 'cursor-crosshair'
          }`}
          role="img"
          aria-label={`Interactive Lore Codex Atlas displaying ${atlas.totalPlanets} Star Wars planets, ${atlas.visitedCount} visited stops, and live faction control`}
        >
          <defs>
            <radialGradient id="codexAtlasNebula" cx="52%" cy="48%" r="60%">
              <stop offset="0%" stopColor="#162941" stopOpacity="0.6" />
              <stop offset="55%" stopColor="#0C1524" stopOpacity="0.32" />
              <stop offset="100%" stopColor="#070B11" stopOpacity="0" />
            </radialGradient>
            <marker
              id="codexTravelArrow"
              viewBox="0 0 10 10"
              refX="7"
              refY="5"
              markerWidth="5"
              markerHeight="5"
              orient="auto-start-reverse"
            >
              <path d="M 1 1 L 9 5 L 1 9 z" fill="#F4D18C" fillOpacity="0.92" />
            </marker>
          </defs>

          <rect x="0" y="0" width={MAP_WIDTH} height={MAP_HEIGHT} fill="#070B11" />
          <ellipse
            cx={CORE_CENTER_X}
            cy={CORE_CENTER_Y}
            rx="475"
            ry="258"
            fill="url(#codexAtlasNebula)"
          />

          {/* Galactic Grid Frame */}
          <g opacity="0.55">
            {GALACTIC_CARTOGRAPHY.galacticRings.map((ring) => (
              <ellipse
                key={ring.id}
                cx={CORE_CENTER_X}
                cy={CORE_CENTER_Y}
                rx={ring.rx}
                ry={ring.ry}
                fill="none"
                stroke="#1E2F44"
                strokeWidth="0.9"
                strokeDasharray="4 5"
              />
            ))}
            <path
              d={GALACTIC_CARTOGRAPHY.unknownRegionsBarrier}
              fill="none"
              stroke="#7C3AED"
              strokeOpacity="0.35"
              strokeWidth="1.2"
              strokeDasharray="6 6"
            />
          </g>

          {/* Dynamic Faction Territories */}
          {showControlLayer && showTerritories && (
            <g data-testid="codex-atlas-territories-layer">
              {atlas.cartography.territories.map((t) => {
                const isH = highlightedFactionId === t.factionId;
                const dimmed =
                  Boolean(highlightedFactionId) &&
                  highlightedFactionId !== t.factionId;
                return (
                  <g key={t.id} opacity={dimmed ? 0.16 : 1}>
                    <path
                      d={t.pathD}
                      fill={t.fillColor}
                      fillOpacity={isH ? 0.28 : t.kind === 'enclave' ? 0.17 : 0.11}
                      stroke={t.strokeColor}
                      strokeOpacity={isH ? 0.85 : 0.4}
                      strokeWidth={isH ? 1.8 : 1.05}
                      strokeDasharray={t.kind === 'enclave' ? '4 3' : undefined}
                    />
                    {t.isPrimaryLabel && (
                      <text
                        x={t.labelX}
                        y={t.labelY}
                        textAnchor="middle"
                        fill={t.labelColor}
                        fillOpacity={isH ? 0.95 : 0.62}
                        fontSize={8.5 / Math.sqrt(clampedScale)}
                        fontWeight="700"
                        letterSpacing="0.8"
                        className="pointer-events-none select-none font-mono-tabular"
                      >
                        {t.shortName}
                      </text>
                    )}
                  </g>
                );
              })}
            </g>
          )}

          {/* Galactic Hyperlanes */}
          {showHyperlanes && (
            <g data-testid="codex-atlas-hyperlanes-layer">
              {hyperlaneLines.map((line) => (
                <path
                  key={line.id}
                  d={line.d}
                  fill="none"
                  stroke={line.highlight ? '#4EA8DE' : '#1E3148'}
                  strokeOpacity={line.highlight ? 0.68 : 0.42}
                  strokeWidth={line.highlight ? 1.5 / Math.sqrt(clampedScale) : 0.85}
                />
              ))}
            </g>
          )}

          {/* Contested Front Lines */}
          {showControlLayer && (
            <g data-testid="codex-atlas-frontlines-layer">
              {atlas.cartography.frontLines.map((front) => (
                <line
                  key={front.id}
                  x1={front.x1}
                  y1={front.y1}
                  x2={front.x2}
                  y2={front.y2}
                  stroke={
                    front.intensity === 'siege'
                      ? '#EF4444'
                      : front.intensity === 'warfront'
                        ? '#F97316'
                        : '#FBBF24'
                  }
                  strokeWidth={front.intensity === 'siege' ? 2.4 : 1.5}
                  strokeDasharray="4 3"
                  strokeOpacity="0.82"
                />
              ))}
            </g>
          )}

          {/* Character Chronological Travel Trail */}
          {showTravelLayer && atlas.travelLegs.length > 0 && (
            <g data-testid="codex-atlas-travel-legs">
              {atlas.travelLegs.map((leg) => (
                <g key={leg.id}>
                  <path
                    d={leg.pathD}
                    fill="none"
                    stroke="#0B0F14"
                    strokeWidth={4.2 / Math.sqrt(clampedScale)}
                    strokeOpacity="0.7"
                  />
                  <path
                    d={leg.pathD}
                    fill="none"
                    stroke="#E0A43E"
                    strokeWidth={2.2 / Math.sqrt(clampedScale)}
                    strokeDasharray="5 3"
                    strokeOpacity="0.95"
                    markerEnd="url(#codexTravelArrow)"
                  />
                </g>
              ))}
            </g>
          )}

          {/* All 178 Planet Nodes */}
          <g data-testid="codex-atlas-planets-layer">
            {atlas.records.map((rec) => {
              const inFilter = filteredIds.has(rec.planet.id);
              const isSelected = selectedRecord?.planet.id === rec.planet.id;

              let nodeColor = rec.controllerColor;
              let nodeStroke = '#E2E8F0';
              if (mode === 'travel_history') {
                if (rec.isHomeBase) {
                  nodeColor = '#E0A43E';
                  nodeStroke = '#FFF3D6';
                } else if (rec.isBirthworld) {
                  nodeColor = '#38BDF8';
                  nodeStroke = '#E0F2FE';
                } else if (rec.visited) {
                  nodeColor = '#4EBA87';
                  nodeStroke = '#D1FAE5';
                } else {
                  nodeColor = '#334155';
                  nodeStroke = '#64748B';
                }
              } else {
                nodeStroke = rec.isActiveSiege
                  ? '#FCA5A5'
                  : rec.isFlippedFromCanon || rec.isConqueredByPlayer
                    ? '#FDE68A'
                    : rec.visited
                      ? '#FFFFFF'
                      : '#94A3B8';
              }

              const baseR = rec.isHomeBase
                ? 5.6
                : rec.isBirthworld || rec.visited
                  ? 4.7
                  : MAJOR_ATLAS_LABEL_IDS.has(rec.planet.id)
                    ? 3.8
                    : 3.1;
              const nodeR = baseR / Math.sqrt(clampedScale * 0.85 + 0.15);

              const showLabel =
                isSelected ||
                rec.isHomeBase ||
                rec.isBirthworld ||
                rec.visited ||
                rec.isActiveSiege ||
                rec.isConqueredByPlayer ||
                showAllLabels ||
                MAJOR_ATLAS_LABEL_IDS.has(rec.planet.id);

              const labelPos = getAtlasLabelPlacement(
                rec.planet.id,
                rec.mapX,
                rec.mapY
              );

              return (
                <g
                  key={rec.planet.id}
                  data-testid={`codex-planet-node-${rec.planet.id}`}
                  role="button"
                  tabIndex={0}
                  aria-label={`${rec.planet.name}, ${rec.planet.region}, ${rec.controlStatusLabel}, ${rec.visited ? 'Visited' : 'Unvisited'}`}
                  opacity={inFilter || isSelected ? 1 : 0.16}
                  onClick={() => handlePlanetClick(rec)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handlePlanetClick(rec);
                    }
                  }}
                  className="cursor-pointer focus:outline-none"
                >
                  {/* Larger invisible touch target */}
                  <circle
                    cx={rec.mapX}
                    cy={rec.mapY}
                    r={Math.max(10, 12 / clampedScale)}
                    fill="transparent"
                  />

                  {/* Siege Tactical Ring */}
                  {showControlLayer && rec.isActiveSiege && (
                    <circle
                      cx={rec.mapX}
                      cy={rec.mapY}
                      r={nodeR + 4.2}
                      fill="none"
                      stroke="#EF4444"
                      strokeWidth="1.6"
                      strokeDasharray="2.5 2"
                    />
                  )}

                  {/* Canon Flipped / Annexed Diamond Halo */}
                  {showControlLayer &&
                    (rec.isFlippedFromCanon || rec.isConqueredByPlayer) && (
                      <polygon
                        points={`${rec.mapX},${rec.mapY - (nodeR + 4.4)} ${
                          rec.mapX + (nodeR + 4.4)
                        },${rec.mapY} ${rec.mapX},${
                          rec.mapY + (nodeR + 4.4)
                        } ${rec.mapX - (nodeR + 4.4)},${rec.mapY}`}
                        fill="none"
                        stroke={rec.isConqueredByPlayer ? '#E0A43E' : '#F472B6'}
                        strokeWidth="1.35"
                      />
                    )}

                  {/* Visited Journey Halo */}
                  {showTravelLayer && rec.visited && (
                    <circle
                      cx={rec.mapX}
                      cy={rec.mapY}
                      r={nodeR + 3}
                      fill="none"
                      stroke={rec.isHomeBase ? '#FDE68A' : '#38BDF8'}
                      strokeOpacity={0.88}
                      strokeWidth="1.4"
                    />
                  )}

                  {/* Selected Target Crosshair */}
                  {isSelected && (
                    <circle
                      cx={rec.mapX}
                      cy={rec.mapY}
                      r={nodeR + 6.5}
                      fill="none"
                      stroke="#FFFFFF"
                      strokeWidth="1.6"
                    />
                  )}

                  {/* Primary Planet Marker */}
                  <circle
                    cx={rec.mapX}
                    cy={rec.mapY}
                    r={nodeR}
                    fill={nodeColor}
                    stroke={nodeStroke}
                    strokeWidth={rec.isHomeBase || isSelected ? 1.5 : 0.9}
                  />

                  {/* Travel Order Number Badge */}
                  {showTravelLayer && rec.visitStepIndices.length > 0 && (
                    <text
                      x={rec.mapX}
                      y={rec.mapY - (nodeR + 5.2)}
                      textAnchor="middle"
                      fill="#F4D18C"
                      fontSize={7.8 / Math.sqrt(clampedScale * 0.75 + 0.25)}
                      fontWeight="800"
                      className="pointer-events-none select-none font-mono-tabular"
                    >
                      #{rec.visitStepIndices[rec.visitStepIndices.length - 1]}
                    </text>
                  )}

                  {/* Spy Mole Covert Marker */}
                  {showControlLayer && rec.hasSpyMole && (
                    <circle
                      cx={rec.mapX + nodeR + 2.5}
                      cy={rec.mapY - nodeR - 2.5}
                      r={2.4}
                      fill="#F59E0B"
                      stroke="#070B11"
                      strokeWidth="0.8"
                    />
                  )}

                  {showLabel && (
                    <text
                      x={rec.mapX + labelPos.dx}
                      y={rec.mapY + labelPos.dy}
                      textAnchor={labelPos.textAnchor}
                      fill={
                        isSelected
                          ? '#FFFFFF'
                          : rec.visited
                            ? '#F4D18C'
                            : '#CBD5E1'
                      }
                      fillOpacity={inFilter || isSelected ? 0.96 : 0.35}
                      fontSize={
                        (isSelected ? 10.5 : rec.visited ? 9.4 : 8.2) /
                        Math.sqrt(clampedScale * 0.72 + 0.28)
                      }
                      fontWeight={isSelected || rec.visited ? '700' : '500'}
                      stroke="#070B11"
                      strokeWidth="2.4"
                      paintOrder="stroke"
                      className="pointer-events-none select-none"
                    >
                      {rec.planet.name}
                    </text>
                  )}
                </g>
              );
            })}
          </g>
        </svg>
      </div>
    );
  };

  const renderControlsAndMap = (inFullscreen: boolean) => (
    <div className="space-y-3">
      {/* Top Mode & Layer Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div
          data-testid="codex-atlas-mode-toggle"
          role="group"
          aria-label="Codex Atlas visualization mode"
          className="inline-flex flex-wrap items-center rounded-lg border border-[#233246] bg-[#0B111A] p-0.5 gap-0.5"
        >
          {(
            [
              { id: 'combined', label: 'Travel & Control' },
              { id: 'travel_history', label: 'Travel History' },
              { id: 'planetary_control', label: 'Planetary Control' },
            ] as const
          ).map((m) => {
            const active = mode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                data-testid={`codex-atlas-mode-${m.id}`}
                aria-pressed={active}
                onClick={() => {
                  playDatapadTone('nav');
                  setMode(m.id);
                }}
                className={`min-h-[38px] px-3 rounded-md text-xs font-semibold whitespace-nowrap transition-colors ${
                  active
                    ? 'bg-[#213247] text-white'
                    : 'text-[#9FB0C3] hover:text-white'
                }`}
              >
                {m.label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {showControlLayer && (
            <button
              type="button"
              data-testid="codex-atlas-toggle-territories"
              aria-pressed={showTerritories}
              onClick={() => {
                playDatapadTone('nav');
                setShowTerritories((v) => !v);
              }}
              className={`min-h-[38px] px-2.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap ${
                showTerritories
                  ? 'border-[#2DD4BF]/55 bg-[#0D2527] text-[#99F6E4]'
                  : 'border-[#233246] bg-[#0D141F] text-[#94A3B8]'
              }`}
            >
              <Layers className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Territories</span>
            </button>
          )}
          <button
            type="button"
            data-testid="codex-atlas-toggle-hyperlanes"
            aria-pressed={showHyperlanes}
            onClick={() => {
              playDatapadTone('nav');
              setShowHyperlanes((v) => !v);
            }}
            className={`min-h-[38px] px-2.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap ${
              showHyperlanes
                ? 'border-[#4EA8DE]/55 bg-[#12263A] text-[#9ED8FF]'
                : 'border-[#233246] bg-[#0D141F] text-[#94A3B8]'
            }`}
          >
            <Route className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Hyperlanes</span>
          </button>
          <button
            type="button"
            data-testid="codex-atlas-fullscreen-btn"
            onClick={() => {
              playDatapadTone('nav');
              setIsFullscreen((v) => !v);
            }}
            className="min-h-[38px] px-2.5 rounded-lg border border-[#233246] bg-[#121A26] text-xs font-medium text-[#CBD5E1] hover:text-white inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            {inFullscreen ? (
              <>
                <Minimize2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Exit Map</span>
              </>
            ) : (
              <>
                <Maximize2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Expand Map</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Search & Filter Row */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[200px]">
            <Search
              className="w-3.5 h-3.5 text-[#7F92A8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && searchMatches.length > 0) {
                  const first = searchMatches[0];
                  selectPlanet(first.planet.id);
                  centerOnRecord(first, 2.2);
                }
              }}
              data-testid="codex-atlas-search-input"
              aria-label="Search 178 planets in Codex Atlas"
              placeholder={`Search all ${atlas.totalPlanets} worlds, grid (L-9), or ruling faction...`}
              className="w-full min-h-[42px] rounded-xl border border-[#233246] bg-[#0B111A] pl-9 pr-8 text-xs sm:text-sm text-white placeholder-[#64748B] focus:border-[#4EA8DE] focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear atlas planet search"
                className="absolute right-1.5 top-1/2 -translate-y-1/2 min-h-[32px] min-w-[32px] inline-flex items-center justify-center text-[#94A3B8] hover:text-white"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
          {searchNorm && (
            <span className="font-mono-tabular text-xs text-[#9ED8FF] shrink-0">
              {searchMatches.length} match{searchMatches.length === 1 ? '' : 'es'}
            </span>
          )}
        </div>

        {searchNorm && searchMatches.length > 0 && (
          <div
            data-testid="codex-atlas-search-results"
            className="flex flex-wrap items-center gap-1.5"
          >
            {searchMatches.slice(0, 8).map((match) => (
              <button
                key={match.planet.id}
                type="button"
                data-testid={`codex-atlas-search-pick-${match.planet.id}`}
                onClick={() => {
                  playDatapadTone('nav');
                  selectPlanet(match.planet.id);
                  centerOnRecord(match, 2.2);
                }}
                className="min-h-[38px] rounded-lg border border-[#38BDF8]/45 bg-[#0E1E2E] px-2.5 text-xs font-semibold text-[#E2E8F0] hover:border-[#E0A43E] whitespace-nowrap"
              >
                {match.planet.name}{' '}
                <span className="font-mono-tabular text-[#E0A43E]">
                  [{match.planet.gridCoord ?? 'L-9'}]
                </span>
              </button>
            ))}
          </div>
        )}

        <div
          className="flex flex-wrap items-center gap-1 rounded-lg bg-[#0B111A] p-1 border border-[#1E2937]"
          role="tablist"
          aria-label="Filter planets on Codex Atlas"
        >
          {filterButtons.map((btn) => {
            const active = activeFilter === btn.id;
            return (
              <button
                key={btn.id}
                type="button"
                role="tab"
                aria-selected={active}
                data-testid={`codex-atlas-filter-${btn.id}`}
                onClick={() => {
                  playDatapadTone('nav');
                  setActiveFilter(btn.id);
                }}
                className={`min-h-[36px] px-2.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#E0A43E] text-[#0B0F14] font-semibold'
                    : 'text-[#9FB0C3] hover:text-white'
                }`}
              >
                {btn.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* SVG Map Frame */}
      {renderSvgCanvas(inFullscreen)}

      {/* Non-occluding Map Legend Strip */}
      <div
        data-testid="codex-atlas-legend"
        className="rounded-lg border border-[#1E2937] bg-[#0B111A] px-3 py-1.5 text-[11px] font-mono-tabular text-[#CBD5E1] flex flex-wrap items-center gap-x-3.5 gap-y-1"
      >
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-[#E0A43E] border border-white inline-block" />
          Station / Origin
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full border border-[#38BDF8] inline-block" />
          Visited (#)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2 h-2 rotate-45 border border-[#F472B6] inline-block" />
          Canon Flipped
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full border border-dashed border-[#EF4444] inline-block" />
          Active Siege
        </span>
      </div>

      {/* Zoom & Focus Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            data-testid="codex-atlas-zoom-out"
            disabled={clampedScale <= MIN_MAP_ZOOM + 0.01}
            onClick={() => handleZoomStep('out')}
            aria-label="Zoom out atlas"
            className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-lg border border-[#233246] bg-[#101824] text-[#CBD5E1] disabled:opacity-40 hover:text-white"
          >
            <ZoomOut className="w-4 h-4" aria-hidden="true" />
          </button>
          <span className="font-mono-tabular text-xs text-[#9FB0C3] px-1">
            {clampedScale.toFixed(1)}×
          </span>
          <button
            type="button"
            data-testid="codex-atlas-zoom-in"
            disabled={clampedScale >= MAX_MAP_ZOOM - 0.01}
            onClick={() => handleZoomStep('in')}
            aria-label="Zoom in atlas"
            className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-lg border border-[#233246] bg-[#101824] text-[#CBD5E1] disabled:opacity-40 hover:text-white"
          >
            <ZoomIn className="w-4 h-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => {
              const homeRec = atlas.recordByPlanetId.get(state.currentPlanetId);
              if (homeRec) {
                selectPlanet(homeRec.planet.id);
                centerOnRecord(homeRec, 2.0);
              }
            }}
            className="min-h-[38px] px-2.5 rounded-lg border border-[#233246] bg-[#101824] text-xs font-medium text-[#E0A43E] hover:border-[#E0A43E] inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Home className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Station</span>
          </button>
          <button
            type="button"
            onClick={() => centerOnRecord(selectedRecord, 2.2)}
            className="min-h-[38px] px-2.5 rounded-lg border border-[#233246] bg-[#101824] text-xs font-medium text-[#4EA8DE] hover:border-[#4EA8DE] inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Crosshair className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Focus World</span>
          </button>
          <button
            type="button"
            onClick={() => {
              playDatapadTone('nav');
              setViewport(DEFAULT_MAP_VIEWPORT);
              setHighlightedFactionId(null);
            }}
            className="min-h-[38px] px-2.5 rounded-lg border border-[#233246] bg-[#101824] text-xs font-medium text-[#CBD5E1] hover:text-white inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Reset</span>
          </button>
        </div>

        <div className="font-mono-tabular text-[11px] text-[#8FA0B5]">
          {atlas.visitedCount}/{atlas.totalPlanets} Visited ({atlas.visitedPct}%) ·{' '}
          {atlas.regionsVisitedCount}{' '}
          {atlas.regionsVisitedCount === 1 ? 'Region' : 'Regions'} ·{' '}
          {atlas.flippedCount} Flipped
        </div>
      </div>
    </div>
  );

  return (
    <section
      data-testid="lore-codex-atlas"
      aria-label="Galactic Codex Travel and Planetary Control Atlas"
      className="rounded-2xl border border-[#24364B] bg-[#101722] p-4 sm:p-5 space-y-4"
    >
      {/* Header & Live Summary Stats */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-[#1E2937] pb-3.5">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Compass className="w-5 h-5 text-[#4EA8DE] shrink-0" aria-hidden="true" />
            <h3 className="text-base sm:text-lg font-bold text-white">
              Galactic Codex Atlas
            </h3>
            <span className="font-mono-tabular text-xs text-[#E0A43E]">
              {atlas.totalPlanets} Worlds · {atlas.travelWaypoints.length} Journey Stops
            </span>
          </div>
          <p className="text-xs text-[#94A3B8]">
            Inspect every Star Wars world, trace your character&apos;s hyperspace travel history, and monitor live faction territorial control.
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 shrink-0">
          <div className="rounded-xl border border-[#1E2937] bg-[#0B111A] px-3 py-2">
            <div className="text-[11px] text-[#7B8BA0]">Worlds Visited</div>
            <div className="font-mono-tabular text-sm font-bold text-[#E0A43E]">
              {atlas.visitedCount}/{atlas.totalPlanets}
            </div>
          </div>
          <div className="rounded-xl border border-[#1E2937] bg-[#0B111A] px-3 py-2">
            <div className="text-[11px] text-[#7B8BA0]">Allied Worlds</div>
            <div className="font-mono-tabular text-sm font-bold text-[#4EA8DE]">
              {atlas.playerFactionWorldCount}
            </div>
          </div>
          <div className="rounded-xl border border-[#1E2937] bg-[#0B111A] px-3 py-2">
            <div className="text-[11px] text-[#7B8BA0]">Canon Flips</div>
            <div className="font-mono-tabular text-sm font-bold text-[#F472B6]">
              {atlas.flippedCount}
            </div>
          </div>
          <div className="rounded-xl border border-[#1E2937] bg-[#0B111A] px-3 py-2">
            <div className="text-[11px] text-[#7B8BA0]">Active Sieges</div>
            <div className="font-mono-tabular text-sm font-bold text-[#FCA5A5]">
              {atlas.activeSiegesCount}
            </div>
          </div>
        </div>
      </div>

      {/* Interactive Map */}
      {renderControlsAndMap(false)}

      {/* Selected Planet Dossier + Control + Travel Telemetry */}
      {selectedRecord && (
        <div
          data-testid="codex-atlas-selected-dossier"
          className="rounded-xl border border-[#24364B] bg-[#0B111A] p-4 space-y-3"
        >
          <div className="space-y-2.5">
            <div className="space-y-1 min-w-0">
              <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                <h4 className="text-base font-bold text-white">
                  {selectedRecord.planet.name}
                </h4>
                <span className="font-mono-tabular text-xs text-[#4EA8DE]">
                  {selectedRecord.planet.region} · Sector {selectedRecord.planet.gridCoord ?? 'L-9'}
                </span>
                {selectedRecord.planet.force_nexus && (
                  <span className="inline-flex items-center gap-1 font-mono-tabular text-xs text-[#C4B5FD]">
                    <Sparkles className="w-3 h-3 shrink-0" aria-hidden="true" />
                    Force Nexus
                  </span>
                )}
              </div>
              <div className="font-mono-tabular text-xs text-[#94A3B8]">
                Living {selectedRecord.planet.cost_of_living.toLocaleString()} cr/yr · Crime{' '}
                {selectedRecord.planet.crime_rate}% · Hyperlane Status{' '}
                {selectedRecord.quickTravelEntry.travelModeLabel}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {selectedRecord.loreEntry && onOpenLoreEntry && (
                <button
                  type="button"
                  data-testid="codex-atlas-open-lore-btn"
                  onClick={() => {
                    playDatapadTone('holonet');
                    onOpenLoreEntry(selectedRecord.loreEntry!.id);
                  }}
                  className="min-h-[40px] px-3 rounded-lg border border-[#4EA8DE]/55 bg-[#112236] text-xs font-semibold text-[#9ED8FF] hover:text-white inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <BookOpen className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Read Lore Entry</span>
                </button>
              )}
              {onTravelPlanet &&
                !selectedRecord.isHomeBase &&
                selectedRecord.quickTravelEntry.canJumpNow && (
                  <button
                    type="button"
                    data-testid="codex-atlas-travel-btn"
                    onClick={() => {
                      playDatapadTone('holonet');
                      onTravelPlanet(selectedRecord.planet.id);
                    }}
                    className="min-h-[40px] px-3 rounded-lg bg-[#E0A43E] text-[#0B0F14] text-xs font-bold hover:bg-[#F0C468] inline-flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <Navigation className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>
                      Jump ({selectedRecord.quickTravelEntry.fare.toLocaleString()} cr)
                    </span>
                  </button>
                )}
              {onTravelPlanet &&
                !selectedRecord.isHomeBase &&
                !selectedRecord.quickTravelEntry.canJumpNow && (
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-mono-tabular text-[#8FA0B5]">
                    <Lock className="w-3 h-3 shrink-0" aria-hidden="true" />
                    <span>{selectedRecord.quickTravelEntry.lockReason ?? 'Transit Locked'}</span>
                  </span>
                )}
            </div>
          </div>

          {/* 2-Column Travel History & Planetary Control Breakdown */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-[#1E2937]">
            {/* Travel History Status */}
            <div
              data-testid="codex-atlas-travel-status"
              className="space-y-1"
            >
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[#E0A43E]">
                <Footprints className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Character Travel History</span>
              </div>
              <div className="text-xs text-[#E2E8F0]">
                {selectedRecord.isHomeBase ? (
                  <span>
                    Currently stationed here ({selectedRecord.isBirthworld ? 'also your birthworld' : 'active home base'}).
                  </span>
                ) : selectedRecord.isBirthworld ? (
                  <span>Your character&apos;s birthworld origin.</span>
                ) : selectedRecord.visited ? (
                  <span>
                    Visited in step{selectedRecord.visitStepIndices.length > 1 ? 's' : ''}{' '}
                    <span className="font-mono-tabular text-[#F4D18C]">
                      #{selectedRecord.visitStepIndices.join(', #')}
                    </span>
                    {selectedRecord.firstVisitedYear != null && (
                      <>
                        {' '}
                        ({formatGalacticYear(selectedRecord.firstVisitedYear)})
                      </>
                    )}
                    .
                  </span>
                ) : (
                  <span className="text-[#94A3B8]">
                    Unvisited by {state.name} in this lifetime.
                  </span>
                )}
              </div>
            </div>

            {/* Planetary Control Status */}
            <div
              data-testid="codex-atlas-control-status"
              className="space-y-1 md:border-l md:border-[#1E2937] md:pl-4"
            >
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[#4EA8DE]">
                <Shield className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Planetary Control Status</span>
              </div>
              <div className="text-xs text-[#E2E8F0] space-y-0.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: selectedRecord.controllerColor }}
                    aria-hidden="true"
                  />
                  <span className="font-semibold text-white">
                    {selectedRecord.controllerName}
                  </span>
                  <span className="font-mono-tabular text-[11px] text-[#94A3B8]">
                    · {selectedRecord.controlStatusLabel}
                  </span>
                </div>
                {selectedRecord.isFlippedFromCanon && (
                  <div className="font-mono-tabular text-[11px] text-[#F472B6]">
                    Canon Divergence: Flipped from {selectedRecord.eraDefaultControllerName}
                  </div>
                )}
                {selectedRecord.isActiveSiege && (
                  <div className="font-mono-tabular text-[11px] text-[#FCA5A5]">
                    Siege Front: {selectedRecord.siegeAttackerName} vs{' '}
                    {selectedRecord.siegeDefenderName} ({selectedRecord.siegeProgressPct}%)
                  </div>
                )}
                {selectedRecord.hasSpyMole && (
                  <div className="font-mono-tabular text-[11px] text-[#FBBF24]">
                    Covert Intelligence: Embedded spy mole active on-world
                  </div>
                )}
              </div>
            </div>
          </div>

          <p className="text-xs text-[#CBD5E1] leading-relaxed">
            {selectedRecord.loreEntry?.summary ?? selectedRecord.planet.description}
          </p>
        </div>
      )}

      {/* Chronological Journey Trail + Live Faction Territory Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        {/* Chronological Character Travel Trail */}
        <div
          data-testid="codex-atlas-journey-trail"
          className="rounded-xl border border-[#1E2937] bg-[#0B111A] p-3.5 space-y-2.5"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-white">
              <MapPin className="w-3.5 h-3.5 text-[#E0A43E] shrink-0" aria-hidden="true" />
              <span>Your Galactic Journey Trail ({atlas.travelWaypoints.length})</span>
            </div>
            <button
              type="button"
              onClick={() => setShowTravelLog((v) => !v)}
              className="text-[11px] font-mono-tabular text-[#4EA8DE] hover:text-white"
            >
              {showTravelLog ? 'Collapse' : 'Expand'}
            </button>
          </div>
          {showTravelLog && (
            <ol className="space-y-1.5 max-h-[210px] overflow-y-auto pr-1">
              {atlas.travelWaypoints.map((wp) => {
                const isSel = selectedRecord?.planet.id === wp.planetId;
                return (
                  <li key={`${wp.stepIndex}_${wp.planetId}_${wp.year}`}>
                    <button
                      type="button"
                      data-testid={`codex-trail-stop-${wp.planetId}`}
                      onClick={() => {
                        playDatapadTone('nav');
                        selectPlanet(wp.planetId);
                        centerOnRecord(
                          atlas.recordByPlanetId.get(wp.planetId),
                          2.15
                        );
                      }}
                      className={`w-full min-h-[42px] rounded-lg border px-2.5 py-2 text-left flex items-center justify-between gap-2 transition-colors ${
                        isSel
                          ? 'border-[#E0A43E] bg-[#181B22]'
                          : 'border-[#1E2937] bg-[#101722] hover:border-[#33465E]'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-white truncate">
                          <span className="font-mono-tabular text-[#E0A43E] mr-1.5">
                            #{wp.stepIndex}
                          </span>
                          {wp.planetName}{' '}
                          <span className="font-mono-tabular text-[11px] text-[#7B8BA0]">
                            [{wp.gridCoord}]
                          </span>
                        </div>
                        <div className="font-mono-tabular text-[11px] text-[#94A3B8] truncate">
                          {formatGalacticYear(wp.year)} · Age {wp.age} ·{' '}
                          {getTransitModeLabel(wp.mode)}
                        </div>
                      </div>
                      <span className="font-mono-tabular text-[11px] text-[#4EA8DE] shrink-0">
                        {wp.isCurrent
                          ? 'Station'
                          : wp.isBirthworld
                            ? 'Origin'
                            : wp.controllerName}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ol>
          )}
        </div>

        {/* Galactic Planetary Control Balance Breakdown */}
        <div
          data-testid="codex-atlas-faction-balance"
          className="rounded-xl border border-[#1E2937] bg-[#0B111A] p-3.5 space-y-2.5"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-white">
              <Eye className="w-3.5 h-3.5 text-[#4EA8DE] shrink-0" aria-hidden="true" />
              <span>Planetary Control Balance ({atlas.totalPlanets} Worlds)</span>
            </div>
            {highlightedFactionId && (
              <button
                type="button"
                onClick={() => setHighlightedFactionId(null)}
                className="text-[11px] font-mono-tabular text-[#E0A43E] hover:text-white"
              >
                Show All
              </button>
            )}
          </div>

          {/* Proportional Territory Bar */}
          <div
            className="h-2.5 w-full rounded-md overflow-hidden bg-[#161F2D] flex"
            role="img"
            aria-label="Proportional planetary control bar by faction"
          >
            {atlas.factionTallies
              .filter((t) => t.controlledCount > 0)
              .map((t) => (
                <div
                  key={t.factionId}
                  style={{
                    width: `${(t.controlledCount / Math.max(1, atlas.totalPlanets)) * 100}%`,
                    backgroundColor: t.color,
                  }}
                  title={`${t.name}: ${t.controlledCount} worlds (${t.pctOfGalaxy}%)`}
                />
              ))}
          </div>

          {/* Faction Territory Rows */}
          <div className="space-y-1.5 max-h-[185px] overflow-y-auto pr-1">
            {atlas.factionTallies.map((t) => {
              const isH = highlightedFactionId === t.factionId;
              return (
                <button
                  key={t.factionId}
                  type="button"
                  data-testid={`codex-faction-tally-${t.factionId}`}
                  onClick={() => {
                    playDatapadTone('nav');
                    setHighlightedFactionId((prev) =>
                      prev === t.factionId ? null : t.factionId
                    );
                  }}
                  className={`w-full min-h-[38px] rounded-lg border px-2.5 py-1.5 flex items-center justify-between gap-2 text-left transition-colors ${
                    isH
                      ? 'border-[#4EA8DE] bg-[#132234]'
                      : 'border-[#1E2937] bg-[#101722] hover:border-[#33465E]'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: t.color }}
                      aria-hidden="true"
                    />
                    <span className="text-xs font-medium text-white truncate">
                      {t.name}
                      {t.isPlayerFaction ? ' (You)' : ''}
                    </span>
                  </div>
                  <div className="font-mono-tabular text-xs text-[#CBD5E1] shrink-0 flex items-center gap-2">
                    <span>
                      {t.controlledCount} ({t.pctOfGalaxy}%)
                    </span>
                    {t.deltaFromCanon !== 0 && (
                      <span
                        className={
                          t.deltaFromCanon > 0 ? 'text-[#4EBA87]' : 'text-[#FCA5A5]'
                        }
                      >
                        {t.deltaFromCanon > 0
                          ? `+${t.deltaFromCanon}`
                          : t.deltaFromCanon}
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Fullscreen Atlas Overlay */}
      {isFullscreen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Expanded Galactic Codex Atlas"
          data-testid="codex-atlas-fullscreen-modal"
          className="fixed inset-0 z-50 bg-[#070B11]/95 backdrop-blur-md p-3 sm:p-5 pt-safe-page flex flex-col gap-3 overflow-y-auto"
        >
          <div className="flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              <Compass className="w-5 h-5 text-[#E0A43E] shrink-0" aria-hidden="true" />
              <span className="text-sm sm:text-base font-bold text-white truncate">
                Galactic Codex Atlas · {atlas.totalPlanets} Worlds
              </span>
            </div>
            <button
              type="button"
              onClick={() => setIsFullscreen(false)}
              className="min-h-[44px] px-3.5 rounded-xl border border-[#2A3B52] bg-[#121A26] text-xs font-semibold text-white hover:border-[#E0A43E] inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <X className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Close Atlas</span>
            </button>
          </div>
          {renderControlsAndMap(true)}
          {selectedRecord && (
            <div className="rounded-xl border border-[#24364B] bg-[#0B111A] px-4 py-3 flex flex-wrap items-center justify-between gap-3 shrink-0">
              <div className="space-y-0.5 min-w-0">
                <div className="text-sm font-bold text-white">
                  {selectedRecord.planet.name}{' '}
                  <span className="font-mono-tabular text-xs text-[#4EA8DE]">
                    [{selectedRecord.planet.gridCoord ?? 'L-9'}]
                  </span>
                </div>
                <div className="text-xs text-[#CBD5E1]">
                  {selectedRecord.controlStatusLabel} ·{' '}
                  {selectedRecord.visited ? 'Visited by You' : 'Unvisited'}
                </div>
              </div>
              {selectedRecord.loreEntry && onOpenLoreEntry && (
                <button
                  type="button"
                  onClick={() => {
                    setIsFullscreen(false);
                    onOpenLoreEntry(selectedRecord.loreEntry!.id);
                  }}
                  className="min-h-[42px] px-3.5 rounded-lg bg-[#4EA8DE] text-[#071019] text-xs font-bold whitespace-nowrap"
                >
                  Open Lore Dossier
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
};
