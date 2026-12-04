import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Compass,
  Crosshair,
  Home,
  Lock,
  Maximize2,
  Minimize2,
  Navigation,
  RotateCcw,
  Route,
  Sparkles,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type {
  CharacterState,
  GameCatalog,
  QuickTravelPlanetEntry,
  QuickTravelReachStatus,
} from '../engine/types';
import {
  computeAllPlanetsMarketDemand,
  ensureGalacticTimelineState,
  formatMarketMultiplierPct,
  getFactionById,
  UNKNOWN_REGIONS_MAX_HYPERDRIVE,
} from '../engine/engine';
import {
  applyPinchGesture,
  buildCurvedHyperlaneArc,
  buildViewBoxString,
  clampMapViewport,
  CORE_CENTER_X,
  CORE_CENTER_Y,
  DEFAULT_MAP_VIEWPORT,
  focusViewportOnPoint,
  HYPERLANE_LINKS,
  MAP_HEIGHT,
  MAP_WIDTH,
  matchesGalaxyMapFilter,
  MAX_MAP_ZOOM,
  MIN_MAP_ZOOM,
  panViewportByClientDelta,
  zoomViewportAtClientPoint,
  type GalaxyMapColorMode,
  type GalaxyMapFilter,
  type MapViewportState,
} from '../engine/galaxyMapViewport';
import { playDatapadTone } from '../engine/sound';

export interface InteractiveGalaxyHolomapProps {
  state: CharacterState;
  catalog: GameCatalog;
  entries: QuickTravelPlanetEntry[];
  selectedPlanetId: string | null;
  onSelectPlanet: (planetId: string) => void;
  onTravelPlanet?: (planetId: string) => void;
  onScrollToShipyard?: () => void;
  defaultColorMode?: GalaxyMapColorMode;
  filter?: GalaxyMapFilter;
  onFilterChange?: (filter: GalaxyMapFilter) => void;
  svgTestId?: string;
  nodeTestIdPrefix?: string;
  filterTestIdPrefix?: string;
  showRegionFilterBar?: boolean;
  showFactionLegend?: boolean;
}

export function getReachabilityColors(status: QuickTravelReachStatus): {
  dotFill: string;
  dotStroke: string;
  arcStroke: string;
  statusText: string;
} {
  switch (status) {
    case 'home_base':
      return {
        dotFill: '#E0A43E',
        dotStroke: '#FFF3D6',
        arcStroke: '#E0A43E',
        statusText: 'Home Base',
      };
    case 'ship_direct':
      return {
        dotFill: '#4EA8DE',
        dotStroke: '#B8E4FF',
        arcStroke: '#4EA8DE',
        statusText: 'Ship Jump',
      };
    case 'commercial':
      return {
        dotFill: '#4EBA87',
        dotStroke: '#B7F0D3',
        arcStroke: '#4EBA87',
        statusText: 'Commercial',
      };
    case 'insufficient_credits':
      return {
        dotFill: '#7B8BA0',
        dotStroke: '#CBD5E1',
        arcStroke: '#64748B',
        statusText: 'Low Credits',
      };
    case 'locked_ship':
    default:
      return {
        dotFill: '#A84252',
        dotStroke: '#F09AA7',
        arcStroke: '#6E2A35',
        statusText: 'Ship-Locked',
      };
  }
}

function getLabelPlacement(
  planetId: string,
  px: number,
  py: number
): { dx: number; dy: number; textAnchor: 'start' | 'middle' | 'end' } {
  let dy = py > CORE_CENTER_Y ? 16 : -10;
  let dx = 0;
  let textAnchor: 'start' | 'middle' | 'end' = 'middle';

  const offsetFromCoreX = px - CORE_CENTER_X;
  if (offsetFromCoreX > 120) {
    textAnchor = 'start';
    dx = 8;
    dy = py > CORE_CENTER_Y ? 11 : -7;
  } else if (offsetFromCoreX < -120) {
    textAnchor = 'end';
    dx = -8;
    dy = py > CORE_CENTER_Y ? 11 : -7;
  }

  switch (planetId) {
    case 'coruscant':
      dx = -9;
      dy = -11;
      textAnchor = 'end';
      break;
    case 'alderaan':
      dx = 9;
      dy = -10;
      textAnchor = 'start';
      break;
    case 'kuat':
      dx = 10;
      dy = 13;
      textAnchor = 'start';
      break;
    case 'tython':
      dx = -10;
      dy = 14;
      textAnchor = 'end';
      break;
    case 'corellia':
      dx = 0;
      dy = 18;
      textAnchor = 'middle';
      break;
    case 'onderon':
      dx = 9;
      dy = -5;
      textAnchor = 'start';
      break;
    case 'dathomir':
      dx = 0;
      dy = -11;
      textAnchor = 'middle';
      break;
    case 'kashyyyk':
      dx = 10;
      dy = 4;
      textAnchor = 'start';
      break;
    case 'christophsis':
      dx = -9;
      dy = 4;
      textAnchor = 'end';
      break;
    case 'naboo':
      dx = -9;
      dy = -6;
      textAnchor = 'end';
      break;
    case 'cantonica':
    case 'canto_bight':
      dx = 9;
      dy = -7;
      textAnchor = 'start';
      break;
    default:
      break;
  }

  return { dx, dy, textAnchor };
}

export const InteractiveGalaxyHolomap: React.FC<InteractiveGalaxyHolomapProps> = ({
  state,
  catalog,
  entries,
  selectedPlanetId,
  onSelectPlanet,
  onTravelPlanet,
  onScrollToShipyard,
  defaultColorMode = 'reachability',
  filter: controlledFilter,
  onFilterChange,
  svgTestId = 'quick-travel-holomap',
  nodeTestIdPrefix = 'holomap-node-',
  filterTestIdPrefix = 'holomap-filter-',
  showRegionFilterBar = true,
  showFactionLegend = false,
}) => {
  const [internalFilter, setInternalFilter] = useState<GalaxyMapFilter>('all');
  const activeFilter = controlledFilter ?? internalFilter;
  const setActiveFilter = useCallback(
    (next: GalaxyMapFilter) => {
      if (onFilterChange) onFilterChange(next);
      else setInternalFilter(next);
    },
    [onFilterChange]
  );

  const [colorMode, setColorMode] = useState<GalaxyMapColorMode>(defaultColorMode);
  const [showHyperlanes, setShowHyperlanes] = useState<boolean>(true);
  const [viewport, setViewport] = useState<MapViewportState>(DEFAULT_MAP_VIEWPORT);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [isDragging, setIsDragging] = useState<boolean>(false);

  const viewportContainerRef = useRef<HTMLDivElement | null>(null);
  const activePointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const dragStartRef = useRef<{ x: number; y: number } | null>(null);
  const didDragRef = useRef<boolean>(false);

  const galacticState = ensureGalacticTimelineState(state, catalog);
  const flippedMap = galacticState.planetControlOverrides ?? {};
  const activeSieges = state.activeSieges ?? [];

  const entryById = useMemo(() => {
    const map = new Map<string, QuickTravelPlanetEntry>();
    for (const entry of entries) {
      map.set(entry.planet.id, entry);
    }
    return map;
  }, [entries]);

  const homeEntry = useMemo(
    () => entries.find((e) => e.isHomeBase) ?? null,
    [entries]
  );

  const activeEntry = useMemo(() => {
    if (selectedPlanetId && entryById.has(selectedPlanetId)) {
      return entryById.get(selectedPlanetId)!;
    }
    return (
      entries.find((e) => e.canJumpNow) ??
      entries.find((e) => !e.isHomeBase) ??
      entries[0] ??
      null
    );
  }, [selectedPlanetId, entryById, entries]);

  const siegeByPlanetId = useMemo(() => {
    const map = new Map<string, (typeof activeSieges)[number]>();
    for (const s of activeSieges) {
      map.set(s.planetId, s);
    }
    return map;
  }, [activeSieges]);

  const besiegedIdSet = useMemo(
    () => new Set(activeSieges.map((s) => s.planetId)),
    [activeSieges]
  );

  const flippedCount = Object.keys(flippedMap).length;
  const nexusCount = useMemo(
    () => entries.filter((e) => e.planet.force_nexus).length,
    [entries]
  );

  const marketDemandByPlanet = useMemo(
    () => computeAllPlanetsMarketDemand(state, catalog),
    [state, catalog]
  );

  const boomingMarketCount = useMemo(() => {
    let count = 0;
    for (const entry of entries) {
      if (marketDemandByPlanet.get(entry.planet.id)?.tier === 'booming') {
        count += 1;
      }
    }
    return count;
  }, [entries, marketDemandByPlanet]);

  const factionTerritories = useMemo(() => {
    const counts = new Map<string, { id: string; name: string; color: string; count: number }>();
    for (const entry of entries) {
      const fid = entry.controllerId;
      const fac = getFactionById(catalog, fid);
      const existing = counts.get(fid);
      if (existing) {
        existing.count += 1;
      } else {
        counts.set(fid, {
          id: fid,
          name: fac?.shortName ?? entry.controllerName,
          color: fac?.accentColor ?? '#7B8BA0',
          count: 1,
        });
      }
    }
    return Array.from(counts.values()).sort((a, b) => b.count - a.count);
  }, [entries, catalog]);

  // Close fullscreen on Escape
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

  // Attach non-passive wheel listener for smooth cursor-anchored zoom
  useEffect(() => {
    const el = viewportContainerRef.current;
    if (!el) return;
    const handleWheel = (e: WheelEvent) => {
      e.preventDefault();
      const rect = el.getBoundingClientRect();
      const factor = e.deltaY < 0 ? 1.18 : 1 / 1.18;
      setViewport((prev) =>
        zoomViewportAtClientPoint(
          prev,
          prev.scale * factor,
          e.clientX,
          e.clientY,
          rect
        )
      );
    };
    el.addEventListener('wheel', handleWheel, { passive: false });
    return () => el.removeEventListener('wheel', handleWheel);
  }, [isFullscreen]);

  const handleZoomStep = useCallback((direction: 'in' | 'out') => {
    playDatapadTone('nav');
    setViewport((prev) => {
      const factor = direction === 'in' ? 1.45 : 1 / 1.45;
      const rect = viewportContainerRef.current?.getBoundingClientRect();
      return zoomViewportAtClientPoint(
        prev,
        prev.scale * factor,
        rect ? rect.left + rect.width / 2 : undefined,
        rect ? rect.top + rect.height / 2 : undefined,
        rect
      );
    });
  }, []);

  const handleResetView = useCallback(() => {
    playDatapadTone('nav');
    setViewport(DEFAULT_MAP_VIEWPORT);
  }, []);

  const handleCenterOnPlanet = useCallback(
    (entry: QuickTravelPlanetEntry | null, minScale = 2.2) => {
      if (!entry) return;
      playDatapadTone('nav');
      const px = entry.planet.mapX ?? CORE_CENTER_X;
      const py = entry.planet.mapY ?? CORE_CENTER_Y;
      setViewport((prev) =>
        focusViewportOnPoint(px, py, Math.max(prev.scale, minScale))
      );
    },
    []
  );

  const handlePointerDown = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    // Allow zoom/overlay buttons inside container to work without stealing pointer capture
    if ((e.target as HTMLElement).closest('button')) return;
    activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (activePointersRef.current.size === 1) {
      dragStartRef.current = { x: e.clientX, y: e.clientY };
      didDragRef.current = false;
      setIsDragging(true);
    } else {
      didDragRef.current = true;
    }
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic test environments without pointer capture
    }
  }, []);

  const handlePointerMove = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    const pointers = activePointersRef.current;
    if (!pointers.has(e.pointerId)) return;

    const prevPoint = pointers.get(e.pointerId)!;
    const nextPoint = { x: e.clientX, y: e.clientY };

    const el = viewportContainerRef.current;
    if (!el) {
      pointers.set(e.pointerId, nextPoint);
      return;
    }
    const rect = el.getBoundingClientRect();

    if (pointers.size === 2) {
      const entriesArr = Array.from(pointers.entries());
      const otherEntry = entriesArr.find(([id]) => id !== e.pointerId);
      if (otherEntry) {
        const otherPt = otherEntry[1];
        pointers.set(e.pointerId, nextPoint);
        didDragRef.current = true;
        setViewport((prev) =>
          applyPinchGesture(prev, prevPoint, otherPt, nextPoint, otherPt, rect)
        );
        return;
      }
    }

    if (pointers.size === 1) {
      const dx = nextPoint.x - prevPoint.x;
      const dy = nextPoint.y - prevPoint.y;
      if (dragStartRef.current) {
        const totalDist = Math.hypot(
          nextPoint.x - dragStartRef.current.x,
          nextPoint.y - dragStartRef.current.y
        );
        if (totalDist > 6) {
          didDragRef.current = true;
        }
      }
      pointers.set(e.pointerId, nextPoint);
      setViewport((prev) => panViewportByClientDelta(prev, dx, dy, rect));
    }
  }, []);

  const handlePointerUpOrCancel = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    activePointersRef.current.delete(e.pointerId);
    if (activePointersRef.current.size === 0) {
      setIsDragging(false);
      dragStartRef.current = null;
    }
    try {
      if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore synthetic environments
    }
  }, []);

  const handleCanvasDoubleClick = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      if ((e.target as HTMLElement).closest('button')) return;
      const el = viewportContainerRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      setViewport((prev) => {
        if (prev.scale >= 2.8) return DEFAULT_MAP_VIEWPORT;
        return zoomViewportAtClientPoint(
          prev,
          Math.min(MAX_MAP_ZOOM, prev.scale * 1.8),
          e.clientX,
          e.clientY,
          rect
        );
      });
    },
    []
  );

  const handleSelectNode = useCallback(
    (planetId: string) => {
      if (didDragRef.current) {
        didDragRef.current = false;
        return;
      }
      playDatapadTone('nav');
      onSelectPlanet(planetId);
    },
    [onSelectPlanet]
  );

  if (entries.length === 0) return null;

  const viewBoxStr = buildViewBoxString(viewport);
  const clampedScale = clampMapViewport(viewport).scale;
  // Scale radii and fonts gently inverse to zoom so clustered Core labels clear cleanly at 2x-4x
  const invScale = 1 / Math.pow(clampedScale, 0.56);

  const filterButtons: Array<{ id: GalaxyMapFilter; label: string }> = [
    { id: 'all', label: `All (${entries.length})` },
    { id: 'core', label: 'Core & Inner' },
    { id: 'mid', label: 'Mid Rim' },
    { id: 'outer', label: 'Outer & Wild' },
    { id: 'unknown', label: 'Unknown' },
    { id: 'force_nexus', label: `Force Nexus (${nexusCount})` },
    ...(activeSieges.length > 0
      ? [{ id: 'besieged' as const, label: `Sieges (${activeSieges.length})` }]
      : []),
    ...(flippedCount > 0
      ? [{ id: 'flipped' as const, label: `Flipped (${flippedCount})` }]
      : []),
  ];

  const renderModeAndLayerControls = () => (
    <div className="flex flex-wrap items-center justify-between gap-2">
      {/* Color Mode Segmented Switcher: Travel Reachability vs Faction Control */}
      <div
        data-testid="holomap-color-mode-toggle"
        role="group"
        aria-label="Map color mode"
        className="inline-flex items-center rounded-lg border border-[#233246] bg-[#0B111A] p-0.5"
      >
        <button
          type="button"
          data-testid="holomap-mode-reachability"
          aria-pressed={colorMode === 'reachability'}
          onClick={() => {
            playDatapadTone('nav');
            setColorMode('reachability');
          }}
          className={`min-h-[36px] px-2.5 rounded-md text-[11px] font-semibold whitespace-nowrap transition-colors ${
            colorMode === 'reachability'
              ? 'bg-[#E0A43E] text-[#0B0F14]'
              : 'text-[#9FB0C3] hover:text-white'
          }`}
        >
          Reachability
        </button>
        <button
          type="button"
          data-testid="holomap-mode-faction"
          aria-pressed={colorMode === 'faction'}
          onClick={() => {
            playDatapadTone('nav');
            setColorMode('faction');
          }}
          className={`min-h-[36px] px-2.5 rounded-md text-[11px] font-semibold whitespace-nowrap transition-colors ${
            colorMode === 'faction'
              ? 'bg-[#4EA8DE] text-[#081018]'
              : 'text-[#9FB0C3] hover:text-white'
          }`}
        >
          Faction Control
        </button>
        <button
          type="button"
          data-testid="holomap-mode-market"
          aria-pressed={colorMode === 'market'}
          onClick={() => {
            playDatapadTone('nav');
            setColorMode('market');
          }}
          className={`min-h-[36px] px-2.5 rounded-md text-[11px] font-semibold whitespace-nowrap transition-colors ${
            colorMode === 'market'
              ? 'bg-[#4EBA87] text-[#08130E]'
              : 'text-[#9FB0C3] hover:text-white'
          }`}
        >
          Market Demand
        </button>
      </div>

      {/* Hyperlane Toggle + Zoom & Fullscreen Controls */}
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          data-testid="holomap-toggle-hyperlanes"
          aria-pressed={showHyperlanes}
          onClick={() => {
            playDatapadTone('nav');
            setShowHyperlanes((v) => !v);
          }}
          className={`min-h-[36px] px-2.5 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
            showHyperlanes
              ? 'border-[#4EA8DE]/60 bg-[#12263A] text-[#9ED8FF]'
              : 'border-[#233246] bg-[#0D141F] text-[#7F92A8] hover:text-white'
          }`}
        >
          <Route className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          Hyperlanes
        </button>

        <button
          type="button"
          data-testid="holomap-fullscreen-btn"
          onClick={() => {
            playDatapadTone('nav');
            setIsFullscreen((v) => !v);
          }}
          className="min-h-[36px] px-2.5 rounded-lg border border-[#233246] bg-[#121A26] text-[11px] font-semibold text-[#CBD5E1] hover:text-white hover:border-[#4EA8DE]/60 inline-flex items-center gap-1.5 whitespace-nowrap"
          aria-label={isFullscreen ? 'Exit Fullscreen Map' : 'Expand Map Fullscreen'}
        >
          {isFullscreen ? (
            <>
              <Minimize2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              Exit Fullscreen
            </>
          ) : (
            <>
              <Maximize2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              Fullscreen
            </>
          )}
        </button>
      </div>
    </div>
  );

  const renderFilterStrip = () =>
    showRegionFilterBar ? (
      <div
        className="flex flex-wrap items-center gap-1.5"
        role="tablist"
        aria-label="Filter charted galaxy worlds"
      >
        {filterButtons.map((btn) => {
          const active = activeFilter === btn.id;
          return (
            <button
              key={btn.id}
              type="button"
              role="tab"
              aria-selected={active}
              data-testid={`${filterTestIdPrefix}${btn.id}`}
              onClick={() => {
                playDatapadTone('nav');
                setActiveFilter(btn.id);
              }}
              className={`min-h-[34px] rounded-md px-2.5 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                active
                  ? 'bg-[#E0A43E] text-[#0B0F14] font-semibold'
                  : 'bg-[#121A26] border border-[#233246] text-[#9FB0C3] hover:text-white'
              }`}
            >
              {btn.label}
            </button>
          );
        })}
      </div>
    ) : null;

  const renderZoomToolbar = () => (
    <div
      data-testid="holomap-zoom-toolbar"
      className="flex flex-wrap items-center justify-between gap-2 pt-2"
    >
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          data-testid="holomap-zoom-out"
          disabled={clampedScale <= MIN_MAP_ZOOM + 0.01}
          onClick={() => handleZoomStep('out')}
          aria-label="Zoom out galaxy map"
          className="min-h-[44px] min-w-[44px] px-2.5 rounded-lg border border-[#233246] bg-[#101824] text-white hover:border-[#4EA8DE] disabled:opacity-40 disabled:cursor-not-allowed inline-flex items-center justify-center"
        >
          <ZoomOut className="w-4 h-4" aria-hidden="true" />
        </button>

        <span
          data-testid="holomap-zoom-readout"
          className="font-mono-tabular text-xs font-semibold text-[#CBD5E1] min-w-[46px] text-center"
        >
          {clampedScale.toFixed(1)}×
        </span>

        <button
          type="button"
          data-testid="holomap-zoom-in"
          disabled={clampedScale >= MAX_MAP_ZOOM - 0.01}
          onClick={() => handleZoomStep('in')}
          aria-label="Zoom in galaxy map"
          className="min-h-[44px] min-w-[44px] px-2.5 rounded-lg border border-[#233246] bg-[#101824] text-white hover:border-[#4EA8DE] disabled:opacity-40 disabled:cursor-not-allowed inline-flex items-center justify-center"
        >
          <ZoomIn className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        {homeEntry && (
          <button
            type="button"
            data-testid="holomap-center-home"
            onClick={() => {
              onSelectPlanet(homeEntry.planet.id);
              handleCenterOnPlanet(homeEntry, 2.2);
            }}
            className="min-h-[44px] px-3 rounded-lg border border-[#E0A43E]/45 bg-[#1E170D] text-[11px] font-semibold text-[#F6D07C] hover:border-[#E0A43E] inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Home className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            Center Home
          </button>
        )}

        {activeEntry && (
          <button
            type="button"
            data-testid="holomap-center-selected"
            onClick={() => handleCenterOnPlanet(activeEntry, 2.4)}
            className="min-h-[44px] px-3 rounded-lg border border-[#284863] bg-[#0E1B28] text-[11px] font-semibold text-[#9ED8FF] hover:border-[#4EA8DE] inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Crosshair className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            Focus {activeEntry.planet.name}
          </button>
        )}

        <button
          type="button"
          data-testid="holomap-reset"
          disabled={clampedScale <= MIN_MAP_ZOOM + 0.01 && viewport.panX === 0 && viewport.panY === 0}
          onClick={handleResetView}
          className="min-h-[44px] px-3 rounded-lg border border-[#233246] bg-[#101824] text-[11px] font-semibold text-[#B2C0D0] hover:text-white disabled:opacity-40 disabled:cursor-not-allowed inline-flex items-center gap-1.5 whitespace-nowrap"
        >
          <RotateCcw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          Reset
        </button>
      </div>
    </div>
  );

  const renderSvgCanvas = (fullscreenLayout: boolean) => (
    <div
      ref={viewportContainerRef}
      data-testid="holomap-viewport"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUpOrCancel}
      onPointerCancel={handlePointerUpOrCancel}
      onDoubleClick={handleCanvasDoubleClick}
      style={{ touchAction: 'none' }}
      className={`relative rounded-xl border border-[#172436] bg-[#060A11] overflow-hidden select-none ${
        clampedScale > 1
          ? isDragging
            ? 'cursor-grabbing'
            : 'cursor-grab'
          : 'cursor-crosshair'
      } ${fullscreenLayout ? 'w-full h-full flex-1' : 'w-full aspect-[1000/560]'}`}
    >
      <svg
        data-testid={svgTestId}
        viewBox={viewBoxStr}
        preserveAspectRatio="xMidYMid meet"
        className="w-full h-full block select-none"
        role="img"
        aria-label="Zoomable Interactive Galactic Astrogation Star Map"
      >
        <defs>
          <radialGradient id="holomap-core-bg" cx="52%" cy="49%" r="54%">
            <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.16" />
            <stop offset="45%" stopColor="#1E3A5F" stopOpacity="0.06" />
            <stop offset="100%" stopColor="#060A11" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="holomap-home-halo" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#E0A43E" stopOpacity="0.48" />
            <stop offset="100%" stopColor="#E0A43E" stopOpacity="0" />
          </radialGradient>
        </defs>

        <rect x="-100" y="-80" width={MAP_WIDTH + 200} height={MAP_HEIGHT + 160} fill="#060A11" />
        <ellipse
          cx={CORE_CENTER_X}
          cy={CORE_CENTER_Y}
          rx="460"
          ry="255"
          fill="url(#holomap-core-bg)"
        />

        {/* Galactic Sector Grid & Region Rings */}
        <line
          x1={CORE_CENTER_X}
          y1="16"
          x2={CORE_CENTER_X}
          y2={MAP_HEIGHT - 16}
          stroke="#111E2E"
          strokeWidth={1 * invScale}
          strokeDasharray="4 6"
        />
        <line
          x1="20"
          y1={CORE_CENTER_Y}
          x2={MAP_WIDTH - 20}
          y2={CORE_CENTER_Y}
          stroke="#111E2E"
          strokeWidth={1 * invScale}
          strokeDasharray="4 6"
        />
        <ellipse
          cx={CORE_CENTER_X}
          cy={CORE_CENTER_Y}
          rx="92"
          ry="68"
          fill="none"
          stroke="#182B42"
          strokeWidth={1 * invScale}
          strokeDasharray="3 4"
        />
        <ellipse
          cx={CORE_CENTER_X}
          cy={CORE_CENTER_Y}
          rx="210"
          ry="152"
          fill="none"
          stroke="#16273C"
          strokeWidth={1 * invScale}
          strokeDasharray="3 5"
        />
        <ellipse
          cx={CORE_CENTER_X}
          cy={CORE_CENTER_Y}
          rx="372"
          ry="240"
          fill="none"
          stroke="#142336"
          strokeWidth={1 * invScale}
          strokeDasharray="4 6"
        />
        <path
          d="M 275 24 Q 230 278 282 536"
          fill="none"
          stroke="#3B232B"
          strokeWidth={1.2 * invScale}
          strokeDasharray="6 6"
        />

        {/* Sector Cartography Captions */}
        <text
          x="64"
          y="34"
          fill="#8C515D"
          fontSize={11 * invScale}
          fontFamily="monospace"
          letterSpacing="1.6"
        >
          UNKNOWN REGIONS
        </text>
        <text
          x={CORE_CENTER_X}
          y="214"
          textAnchor="middle"
          fill="#3B5B7D"
          fontSize={10 * invScale}
          fontFamily="monospace"
          letterSpacing="1.4"
        >
          CORE WORLDS
        </text>
        <text
          x={CORE_CENTER_X}
          y="130"
          textAnchor="middle"
          fill="#324F6D"
          fontSize={10 * invScale}
          fontFamily="monospace"
          letterSpacing="1.4"
        >
          MID RIM
        </text>
        <text
          x="860"
          y="34"
          textAnchor="middle"
          fill="#2F4964"
          fontSize={10 * invScale}
          fontFamily="monospace"
          letterSpacing="1.4"
        >
          OUTER RIM
        </text>

        {/* Hyperlane Corridor Network */}
        {showHyperlanes &&
          HYPERLANE_LINKS.map(([aId, bId]) => {
            const a = entryById.get(aId);
            const b = entryById.get(bId);
            if (
              !a ||
              !b ||
              a.planet.mapX == null ||
              a.planet.mapY == null ||
              b.planet.mapX == null ||
              b.planet.mapY == null
            ) {
              return null;
            }
            const connectedToSelected =
              activeEntry && (activeEntry.planet.id === aId || activeEntry.planet.id === bId);
            const connectedToHome =
              homeEntry && (homeEntry.planet.id === aId || homeEntry.planet.id === bId);
            return (
              <line
                key={`${aId}-${bId}`}
                x1={a.planet.mapX}
                y1={a.planet.mapY}
                x2={b.planet.mapX}
                y2={b.planet.mapY}
                stroke={
                  connectedToSelected
                    ? '#4EA8DE'
                    : connectedToHome
                      ? '#8B6F35'
                      : '#1E344D'
                }
                strokeWidth={(connectedToSelected ? 2.1 : connectedToHome ? 1.4 : 1) * invScale}
                strokeOpacity={connectedToSelected ? 0.92 : connectedToHome ? 0.58 : 0.45}
              />
            );
          })}

        {/* Active Astrogation Jump Vector (Home Base -> Selected Target in Reachability Mode) */}
        {colorMode === 'reachability' &&
          homeEntry &&
          activeEntry &&
          activeEntry.planet.id !== homeEntry.planet.id &&
          homeEntry.planet.mapX != null &&
          homeEntry.planet.mapY != null &&
          activeEntry.planet.mapX != null &&
          activeEntry.planet.mapY != null && (
            <path
              data-testid="holomap-jump-vector"
              d={buildCurvedHyperlaneArc(
                homeEntry.planet.mapX,
                homeEntry.planet.mapY,
                activeEntry.planet.mapX,
                activeEntry.planet.mapY
              )}
              fill="none"
              stroke={getReachabilityColors(activeEntry.status).arcStroke}
              strokeWidth={2.2 * invScale}
              strokeOpacity="0.9"
              strokeDasharray={
                activeEntry.status === 'locked_ship'
                  ? '4 4'
                  : activeEntry.status === 'commercial'
                    ? '6 3'
                    : undefined
              }
            />
          )}

        {/* Planet Star Nodes */}
        {entries.map((entry) => {
          const px = entry.planet.mapX ?? 500;
          const py = entry.planet.mapY ?? 280;
          const isSelected = activeEntry?.planet.id === entry.planet.id;
          const isFlipped = Boolean(flippedMap[entry.planet.id]);
          const isBesieged = besiegedIdSet.has(entry.planet.id);
          const matches = matchesGalaxyMapFilter(entry, activeFilter, flippedMap, besiegedIdSet);
          const opacity = matches || isSelected || entry.isHomeBase ? 1 : 0.22;

          const reachColors = getReachabilityColors(entry.status);
          const faction = getFactionById(catalog, entry.controllerId);
          const marketDemand = marketDemandByPlanet.get(entry.planet.id);
          const dotFill =
            colorMode === 'reachability'
              ? reachColors.dotFill
              : colorMode === 'market'
                ? marketDemand?.colorHex ?? '#E0A43E'
                : faction?.accentColor ?? '#94A3B8';
          const dotStroke =
            colorMode === 'reachability'
              ? reachColors.dotStroke
              : colorMode === 'market'
                ? isSelected || entry.isHomeBase
                  ? '#FFFFFF'
                  : marketDemand?.strokeHex ?? '#FDE68A'
                : isSelected || entry.isHomeBase
                  ? '#FFFFFF'
                  : '#0B111A';

          const placement = getLabelPlacement(entry.planet.id, px, py);
          const baseRadius = entry.isHomeBase ? 7.2 : isSelected ? 6.6 : 5.2;
          const baseFontSize =
            entry.isHomeBase || isSelected ? 12.2 : clampedScale >= 1.5 ? 11.2 : 10.2;

          return (
            <g
              key={entry.planet.id}
              data-testid={`${nodeTestIdPrefix}${entry.planet.id}`}
              role="button"
              tabIndex={0}
              aria-label={`${entry.planet.name} (${entry.planet.region}) · ${entry.controllerName} · ${reachColors.statusText}${
                marketDemand
                  ? ` · Market ${marketDemand.tierLabel} (${formatMarketMultiplierPct(marketDemand.overallMultiplier)})`
                  : ''
              }`}
              onClick={() => handleSelectNode(entry.planet.id)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  handleSelectNode(entry.planet.id);
                }
              }}
              style={{ cursor: 'pointer', opacity }}
              className="focus:outline-none"
            >
              {/* Generous invisible hit circle for mobile thumb taps */}
              <circle cx={px} cy={py} r={Math.max(12, 20 * invScale)} fill="transparent" />

              {/* Home Base warm beacon halo */}
              {entry.isHomeBase && (
                <>
                  <circle cx={px} cy={py} r={22 * invScale} fill="url(#holomap-home-halo)" />
                  <circle
                    cx={px}
                    cy={py}
                    r={12.5 * invScale}
                    fill="none"
                    stroke="#E0A43E"
                    strokeWidth={1.6 * invScale}
                    strokeDasharray="3 2.5"
                  />
                </>
              )}

              {/* Active Orbital Siege targeting reticle */}
              {isBesieged && (
                <>
                  <circle
                    cx={px}
                    cy={py}
                    r={16.5 * invScale}
                    fill="none"
                    stroke="#F87171"
                    strokeWidth={1.6 * invScale}
                    strokeDasharray="4 3"
                  />
                  <line
                    x1={px - 20 * invScale}
                    y1={py}
                    x2={px - 12 * invScale}
                    y2={py}
                    stroke="#F87171"
                    strokeWidth={1.4 * invScale}
                  />
                  <line
                    x1={px + 12 * invScale}
                    y1={py}
                    x2={px + 20 * invScale}
                    y2={py}
                    stroke="#F87171"
                    strokeWidth={1.4 * invScale}
                  />
                  <line
                    x1={px}
                    y1={py - 20 * invScale}
                    x2={px}
                    y2={py - 12 * invScale}
                    stroke="#F87171"
                    strokeWidth={1.4 * invScale}
                  />
                  <line
                    x1={px}
                    y1={py + 12 * invScale}
                    x2={px}
                    y2={py + 20 * invScale}
                    stroke="#F87171"
                    strokeWidth={1.4 * invScale}
                  />
                </>
              )}

              {/* Flipped / Annexed border */}
              {isFlipped && (
                <circle
                  cx={px}
                  cy={py}
                  r={11.2 * invScale}
                  fill="none"
                  stroke="#38BDF8"
                  strokeWidth={1.5 * invScale}
                />
              )}

              {/* Force Nexus diamond marker */}
              {entry.planet.force_nexus && (
                <polygon
                  points={`${px},${py - 10 * invScale} ${px + 10 * invScale},${py} ${px},${py + 10 * invScale} ${px - 10 * invScale},${py}`}
                  fill="none"
                  stroke="#7DD3FC"
                  strokeWidth={1.15 * invScale}
                  strokeOpacity="0.85"
                />
              )}

              {/* Booming Local Market Demand beacon ring */}
              {colorMode === 'market' && marketDemand?.tier === 'booming' && (
                <circle
                  cx={px}
                  cy={py}
                  r={11.8 * invScale}
                  fill="none"
                  stroke="#4EBA87"
                  strokeWidth={1.5 * invScale}
                  strokeOpacity="0.88"
                  strokeDasharray="3 2"
                />
              )}

              {/* Selected planet white targeting reticle */}
              {isSelected && (
                <circle
                  cx={px}
                  cy={py}
                  r={14.5 * invScale}
                  fill="none"
                  stroke="#FFFFFF"
                  strokeWidth={1.7 * invScale}
                />
              )}

              <circle
                cx={px}
                cy={py}
                r={baseRadius * invScale}
                fill={dotFill}
                stroke={dotStroke}
                strokeWidth={(isSelected || entry.isHomeBase ? 1.8 : 1.2) * invScale}
              />

              <text
                x={px + placement.dx * invScale}
                y={py + placement.dy * invScale}
                textAnchor={placement.textAnchor}
                fill={
                  entry.isHomeBase
                    ? '#F8D481'
                    : isSelected
                      ? '#FFFFFF'
                      : colorMode === 'reachability' && entry.status === 'locked_ship'
                        ? '#D98E99'
                        : '#C7D3E3'
                }
                fontSize={baseFontSize * invScale}
                fontWeight={isSelected || entry.isHomeBase ? '700' : '500'}
                fontFamily="ui-sans-serif, system-ui, sans-serif"
              >
                {entry.planet.name}
              </text>

              {colorMode === 'market' &&
                marketDemand &&
                (isSelected || marketDemand.tier === 'booming' || clampedScale >= 1.35) && (
                  <text
                    x={px + placement.dx * invScale}
                    y={py + (placement.dy + (placement.dy >= 0 ? 10.5 : -9.5)) * invScale}
                    textAnchor={placement.textAnchor}
                    fill={marketDemand.colorHex}
                    fontSize={8.8 * invScale}
                    fontWeight="700"
                    fontFamily="ui-monospace, SFMono-Regular, monospace"
                  >
                    {formatMarketMultiplierPct(marketDemand.overallMultiplier)}
                  </text>
                )}
            </g>
          );
        })}
      </svg>

      {/* Subtle corner hint when at 1x overview */}
      {clampedScale <= 1.05 && (
        <div className="pointer-events-none absolute bottom-2 right-2 rounded-md bg-[#0B111A]/85 border border-[#1E2937] px-2 py-0.5 text-[10px] font-mono-tabular text-[#8FA0B5]">
          Pinch, scroll, or tap + to zoom · Drag to pan
        </div>
      )}
    </div>
  );

  const renderLegend = () => (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 pt-2.5 text-[11px] font-mono-tabular text-[#A5B4C6]">
      {colorMode === 'reachability' ? (
        <>
          <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
            <span className="w-2.5 h-2.5 rounded-full bg-[#E0A43E] ring-2 ring-[#E0A43E]/35 shrink-0" />
            Home Base
          </span>
          <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
            <span className="w-2.5 h-2.5 rounded-full bg-[#4EA8DE] shrink-0" />
            Ship Jump (150 cr)
          </span>
          <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
            <span className="w-2.5 h-2.5 rounded-full bg-[#4EBA87] shrink-0" />
            Commercial (650 cr)
          </span>
          <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
            <span className="w-2.5 h-2.5 rounded-full bg-[#A84252] shrink-0" />
            Ship-Locked
          </span>
        </>
      ) : colorMode === 'market' ? (
        <>
          <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-[#7BE3B5]">
            <span className="w-2.5 h-2.5 rounded-full bg-[#4EBA87] ring-2 ring-[#4EBA87]/35 shrink-0" />
            Booming (≥+24% · {boomingMarketCount})
          </span>
          <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-[#7DD3FC]">
            <span className="w-2.5 h-2.5 rounded-full bg-[#38BDF8] shrink-0" />
            High Demand (+10–23%)
          </span>
          <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-[#F4D18C]">
            <span className="w-2.5 h-2.5 rounded-full bg-[#E0A43E] shrink-0" />
            Steady
          </span>
          <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-[#F4B38A]">
            <span className="w-2.5 h-2.5 rounded-full bg-[#E07A3E] shrink-0" />
            Strained
          </span>
          <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-[#FCA5A5]">
            <span className="w-2.5 h-2.5 rounded-full bg-[#D65A5A] shrink-0" />
            Depressed
          </span>
        </>
      ) : (
        (showFactionLegend ? factionTerritories : factionTerritories.slice(0, 6)).map((item) => (
          <span key={item.id} className="inline-flex items-center gap-1.5 whitespace-nowrap">
            <span
              className="w-2.5 h-2.5 rounded-full shrink-0"
              style={{ backgroundColor: item.color }}
              aria-hidden="true"
            />
            <span>
              {item.name} ({item.count})
            </span>
          </span>
        ))
      )}

      <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-[#7DD3FC]">
        <Sparkles className="w-3 h-3 shrink-0" aria-hidden="true" />
        Force Nexus ({nexusCount})
      </span>
      {activeSieges.length > 0 && (
        <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-[#F87171]">
          <span
            className="w-2.5 h-2.5 rounded-full border border-dashed border-[#F87171] shrink-0"
            aria-hidden="true"
          />
          Active Siege ({activeSieges.length})
        </span>
      )}
      {flippedCount > 0 && (
        <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-[#38BDF8]">
          <span
            className="w-2.5 h-2.5 rounded-full border border-[#38BDF8] shrink-0"
            aria-hidden="true"
          />
          Annexed ({flippedCount})
        </span>
      )}
    </div>
  );

  if (isFullscreen) {
    const activeSiege = activeEntry ? siegeByPlanetId.get(activeEntry.planet.id) : undefined;
    const activeMarketDemand = activeEntry
      ? marketDemandByPlanet.get(activeEntry.planet.id)
      : undefined;
    return (
      <div
        data-testid="holomap-fullscreen-modal"
        role="dialog"
        aria-modal="true"
        aria-label="Fullscreen Galactic Astrogation Map"
        className="fixed inset-0 z-50 bg-[#060A11] flex flex-col p-3 sm:p-4 gap-2.5"
      >
        {/* Top Fullscreen Controls */}
        <div className="shrink-0 space-y-2 border-b border-[#1A2534] pb-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex items-center gap-2 text-sm font-bold text-white">
              <Compass className="w-4 h-4 text-[#E0A43E] shrink-0" aria-hidden="true" />
              <span>Galactic Astrogation Chart</span>
            </div>
            <span className="font-mono-tabular text-[11px] text-[#94A3B8]">
              {entries.length} Worlds · Zoom {clampedScale.toFixed(1)}×
            </span>
          </div>
          {renderModeAndLayerControls()}
          {renderFilterStrip()}
        </div>

        {/* Expanded Interactive Map Canvas */}
        <div className="flex-1 min-h-0 flex flex-col">
          {renderSvgCanvas(true)}
          {renderZoomToolbar()}
        </div>

        {/* Bottom Thumb-Zone Selected World Action Bar */}
        {activeEntry && (
          <div
            data-testid="holomap-fullscreen-selected-bar"
            className="shrink-0 rounded-xl border border-[#233246] bg-[#0E1521] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5"
          >
            <div className="min-w-0">
              <div className="flex flex-wrap items-baseline gap-x-2">
                <span className="font-display text-lg font-bold text-white">
                  {activeEntry.planet.name}
                </span>
                <span className="font-mono-tabular text-[11px] text-[#94A3B8]">
                  {activeEntry.planet.region} · {activeEntry.controllerName}
                </span>
              </div>
              <div className="font-mono-tabular text-[11px] text-[#8FA0B5]">
                Living {activeEntry.planet.cost_of_living.toLocaleString()} cr · Crime{' '}
                {activeEntry.planet.crime_rate}%
                {activeMarketDemand && (
                  <>
                    {' · '}
                    <span style={{ color: activeMarketDemand.colorHex }}>
                      Market {activeMarketDemand.tierLabel} (
                      {formatMarketMultiplierPct(activeMarketDemand.overallMultiplier)}) · Top:{' '}
                      {activeMarketDemand.bestVenueLabel}
                    </span>
                  </>
                )}
                {activeEntry.planet.force_nexus ? ' · Force Nexus' : ''}
                {activeSiege ? ' · Orbital Siege Active' : ''}
              </div>
            </div>

            {onTravelPlanet && (
              activeEntry.isHomeBase ? (
                <span className="min-h-[44px] px-3.5 rounded-lg border border-[#E0A43E]/50 bg-[#231B0E] text-xs font-semibold text-[#F5C96B] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0">
                  <Home className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  Current Home Base
                </span>
              ) : activeEntry.status === 'locked_ship' ? (
                <button
                  type="button"
                  onClick={() => {
                    setIsFullscreen(false);
                    onScrollToShipyard?.();
                  }}
                  className="min-h-[44px] px-4 rounded-lg border border-[#A84252] bg-[#2A1419] text-xs font-semibold text-[#F6B3BD] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                >
                  <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  Needs Class ≤ {UNKNOWN_REGIONS_MAX_HYPERDRIVE} Ship
                </button>
              ) : (
                <button
                  type="button"
                  data-testid="holomap-fullscreen-travel-btn"
                  disabled={!activeEntry.canJumpNow}
                  onClick={() => {
                    onTravelPlanet(activeEntry.planet.id);
                    setIsFullscreen(false);
                  }}
                  className={`min-h-[44px] px-4 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                    activeEntry.canJumpNow
                      ? 'bg-[#E0A43E] text-[#0B0F14] hover:bg-[#EBBA61]'
                      : 'bg-[#192330] text-[#64748B] cursor-not-allowed'
                  }`}
                >
                  <Navigation className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  {activeEntry.canJumpNow
                    ? `Jump Here (${activeEntry.fare} cr)`
                    : activeEntry.lockReason ?? `Need ${activeEntry.fare} cr`}
                </button>
              )
            )}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-2.5">
      {renderModeAndLayerControls()}
      {renderFilterStrip()}
      {renderSvgCanvas(false)}
      {renderZoomToolbar()}
      {renderLegend()}
    </div>
  );
};
