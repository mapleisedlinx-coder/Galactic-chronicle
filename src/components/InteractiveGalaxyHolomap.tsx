import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Compass,
  Crosshair,
  Grid,
  Home,
  Layers,
  Lock,
  Maximize2,
  Minimize2,
  Navigation,
  RotateCcw,
  Route,
  Search,
  Sparkles,
  Swords,
  X,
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
import {
  computeGalacticCartographySnapshot,
  GALACTIC_CARTOGRAPHY,
  svgPointToGridCoord,
} from '../engine/galaxyTerritories';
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
  onLaunchHyperlaneConvoy?: (hyperlaneId: string) => void;
  onLaunchFrontLineOp?: (
    action: 'blockade_run' | 'proxy_coup' | 'combat_clash',
    planetId: string
  ) => void;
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
        statusText: 'Current location',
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

const MAJOR_OVERVIEW_LABEL_IDS = new Set([
  'coruscant', 'corellia', 'alderaan', 'kuat', 'tython', 'byss',
  'cato_neimoidia', 'fondor', 'carida', 'onderon', 'bilbringi', 'hapes',
  'ord_mantell', 'naboo', 'kashyyyk', 'utapau', 'jedha', 'bothawui', 'takodana',
  'tatooine', 'nar_shaddaa', 'nal_hutta', 'mandalore', 'korriban', 'lothal', 'mon_cala',
  'dantooine', 'bespin', 'hoth', 'endor', 'mustafar', 'dagobah', 'scarif',
  'geonosis', 'kessel', 'crait', 'raxus', 'serenno', 'dathomir', 'yavin_4', 'felucia',
  'kamino', 'mortis', 'zakuul', 'peridea', 'csilla', 'ilum', 'exegol',
  'ahch_to', 'rakata_prime', 'odessen', 'at_attin', 'canto_bight',
]);

function getLabelPlacement(
  planetId: string,
  px: number,
  py: number
): { dx: number; dy: number; textAnchor: 'start' | 'middle' | 'end' } {
  let dy = py > CORE_CENTER_Y ? 14 : -9;
  let dx = 0;
  let textAnchor: 'start' | 'middle' | 'end' = 'middle';

  const offsetFromCoreX = px - CORE_CENTER_X;
  if (offsetFromCoreX > 140) {
    textAnchor = 'start';
    dx = 8;
    dy = py > CORE_CENTER_Y ? 10 : -6;
  } else if (offsetFromCoreX < -140) {
    textAnchor = 'end';
    dx = -8;
    dy = py > CORE_CENTER_Y ? 10 : -6;
  }

  switch (planetId) {
    case 'coruscant':
      dx = -9;
      dy = -8;
      textAnchor = 'end';
      break;
    case 'chandrila':
      dx = 8;
      dy = -9;
      textAnchor = 'start';
      break;
    case 'alderaan':
      dx = 9;
      dy = -8;
      textAnchor = 'start';
      break;
    case 'kuat':
      dx = 10;
      dy = 10;
      textAnchor = 'start';
      break;
    case 'tython':
      dx = -9;
      dy = 13;
      textAnchor = 'end';
      break;
    case 'kaleth':
      dx = -9;
      dy = -6;
      textAnchor = 'end';
      break;
    case 'corellia':
      dx = -8;
      dy = 12;
      textAnchor = 'end';
      break;
    case 'hosnian_prime':
      dx = -9;
      dy = 12;
      textAnchor = 'end';
      break;
    case 'onderon':
      dx = 8;
      dy = -7;
      textAnchor = 'start';
      break;
    case 'dxun':
      dx = 9;
      dy = 11;
      textAnchor = 'start';
      break;
    case 'dathomir':
      dx = -8;
      dy = -8;
      textAnchor = 'end';
      break;
    case 'mandalore':
      dx = 9;
      dy = 11;
      textAnchor = 'start';
      break;
    case 'kashyyyk':
      dx = 9;
      dy = -6;
      textAnchor = 'start';
      break;
    case 'umbara':
      dx = 9;
      dy = 6;
      textAnchor = 'start';
      break;
    case 'kiros':
      dx = -8;
      dy = 12;
      textAnchor = 'end';
      break;
    case 'christophsis':
      dx = -8;
      dy = -7;
      textAnchor = 'end';
      break;
    case 'tatooine':
      dx = -8;
      dy = 3;
      textAnchor = 'end';
      break;
    case 'geonosis':
      dx = 8;
      dy = 11;
      textAnchor = 'start';
      break;
    case 'naboo':
      dx = -8;
      dy = 10;
      textAnchor = 'end';
      break;
    case 'canto_bight':
      dx = 8;
      dy = -6;
      textAnchor = 'start';
      break;
    case 'ferrix':
      dx = -8;
      dy = 11;
      textAnchor = 'end';
      break;
    case 'korriban':
      dx = -8;
      dy = -4;
      textAnchor = 'end';
      break;
    case 'dromund_kaas':
      dx = 8;
      dy = -6;
      textAnchor = 'start';
      break;
    case 'ziost':
      dx = 8;
      dy = 10;
      textAnchor = 'start';
      break;
    case 'mon_cala':
    case 'lothal':
    case 'kamino':
      dx = -8;
      dy = 3;
      textAnchor = 'end';
      break;
    case 'bespin':
      dx = 9;
      dy = -6;
      textAnchor = 'start';
      break;
    case 'hoth':
      dx = -9;
      dy = 11;
      textAnchor = 'end';
      break;
    default:
      break;
  }

  return { dx, dy, textAnchor };
}

export const InteractiveGalaxyHolomap: React.FC<InteractiveGalaxyHolomapProps> = React.memo(({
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
  onLaunchHyperlaneConvoy,
  onLaunchFrontLineOp,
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
  const [showTerritories, setShowTerritories] = useState<boolean>(true);
  const [showFrontLines, setShowFrontLines] = useState<boolean>(true);
  const [showGrid, setShowGrid] = useState<boolean>(true);
  const [showHyperlanes, setShowHyperlanes] = useState<boolean>(true);
  const [showSmugglingLanes, setShowSmugglingLanes] = useState<boolean>(true);
  const [viewport, setViewport] = useState<MapViewportState>(DEFAULT_MAP_VIEWPORT);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [focusedFrontLine, setFocusedFrontLine] = useState<{
    id: string;
    label: string;
    planetId: string;
    intensity: string;
  } | null>(null);
  const [focusedLane, setFocusedLane] = useState<{
    id: string;
    name: string;
    color: string;
  } | null>(null);
  const [searchQuery, setSearchQuery] = useState<string>('');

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

  // Live Official Star Wars Territory Polygons & Animated Front Lines
  const cartography = useMemo(
    () => computeGalacticCartographySnapshot(state, catalog, entries),
    [state, catalog, entries]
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

  const gridCfg = GALACTIC_CARTOGRAPHY.grid;
  const gridColW = (gridCfg.right - gridCfg.left) / gridCfg.columns.length;
  const gridRowH = (gridCfg.bottom - gridCfg.top) / gridCfg.rows;

  // Highlighted grid cell for currently selected world
  const activeGridCoord = activeEntry
    ? activeEntry.planet.gridCoord ??
      svgPointToGridCoord(
        activeEntry.planet.mapX ?? gridCfg.coreCenterX,
        activeEntry.planet.mapY ?? gridCfg.coreCenterY
      )
    : null;

  const activeGridCell = useMemo(() => {
    if (!activeGridCoord) return null;
    const match = /^([A-U])-(\d{1,2})$/i.exec(activeGridCoord);
    if (!match) return null;
    const colIdx = gridCfg.columns.indexOf(match[1].toUpperCase());
    const rowIdx = Number(match[2]) - 1;
    if (colIdx < 0 || rowIdx < 0 || rowIdx >= gridCfg.rows) return null;
    return {
      x: gridCfg.left + colIdx * gridColW,
      y: gridCfg.top + rowIdx * gridRowH,
      w: gridColW,
      h: gridRowH,
      coord: activeGridCoord,
    };
  }, [activeGridCoord, gridCfg, gridColW, gridRowH]);

  const searchNorm = searchQuery.trim().toLowerCase();
  const searchMatches = useMemo(() => {
    if (!searchNorm) return [];
    return entries.filter((e) => {
      const p = e.planet;
      return (
        p.name.toLowerCase().includes(searchNorm) ||
        p.region.toLowerCase().includes(searchNorm) ||
        (p.gridCoord ?? '').toLowerCase().includes(searchNorm) ||
        e.controllerName.toLowerCase().includes(searchNorm)
      );
    });
  }, [entries, searchNorm]);
  const searchMatchIdSet = useMemo(
    () => new Set(searchMatches.map((e) => e.planet.id)),
    [searchMatches]
  );

  if (entries.length === 0) return null;

  const viewBoxStr = buildViewBoxString(viewport);
  const clampedScale = clampMapViewport(viewport).scale;
  const invScale = 1 / Math.pow(clampedScale, 0.56);

  const filterButtons: Array<{ id: GalaxyMapFilter; label: string }> = [
    { id: 'all', label: `All (${entries.length})` },
    { id: 'core', label: 'Core & Col' },
    { id: 'mid', label: 'Mid & Exp' },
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
    <details className="wf-filters">
    <summary>Map layers & colors<span>Customize</span></summary>
    <div className="flex flex-wrap items-center justify-between gap-2">
      {/* Color Mode Segmented Switcher: Travel Reachability vs Faction Control vs Market Demand */}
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

      {/* Cartographic Layer Toggles + Fullscreen */}
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          data-testid="holomap-toggle-territories"
          aria-pressed={showTerritories}
          onClick={() => {
            playDatapadTone('nav');
            setShowTerritories((v) => !v);
          }}
          className={`min-h-[36px] px-2.5 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
            showTerritories
              ? 'border-[#2DD4BF]/55 bg-[#0D2527] text-[#99F6E4]'
              : 'border-[#233246] bg-[#0D141F] text-[#7F92A8] hover:text-white'
          }`}
        >
          <Layers className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          Territories
        </button>

        <button
          type="button"
          data-testid="holomap-toggle-frontlines"
          aria-pressed={showFrontLines}
          onClick={() => {
            playDatapadTone('nav');
            setShowFrontLines((v) => !v);
          }}
          className={`min-h-[36px] px-2.5 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
            showFrontLines
              ? 'border-[#F87171]/60 bg-[#291318] text-[#FCA5A5]'
              : 'border-[#233246] bg-[#0D141F] text-[#7F92A8] hover:text-white'
          }`}
        >
          <Swords className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          Front Lines
        </button>

        <button
          type="button"
          data-testid="holomap-toggle-grid"
          aria-pressed={showGrid}
          onClick={() => {
            playDatapadTone('nav');
            setShowGrid((v) => !v);
          }}
          className={`min-h-[36px] px-2.5 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
            showGrid
              ? 'border-[#E0A43E]/50 bg-[#201A0E] text-[#F4D18C]'
              : 'border-[#233246] bg-[#0D141F] text-[#7F92A8] hover:text-white'
          }`}
        >
          <Grid className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          Grid
        </button>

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
          data-testid="holomap-toggle-smuggling"
          aria-pressed={showSmugglingLanes}
          onClick={() => {
            playDatapadTone('nav');
            setShowSmugglingLanes((v) => !v);
          }}
          className={`min-h-[36px] px-2.5 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
            showSmugglingLanes
              ? 'border-[#E07A3E]/60 bg-[#26160D] text-[#FDBA74]'
              : 'border-[#233246] bg-[#0D141F] text-[#7F92A8] hover:text-white'
          }`}
        >
          <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          Smuggling Lanes
        </button>

      </div>
    </div>
    </details>
  );
  const renderSizeControl = () => (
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
  );

  const renderFilterStrip = () => (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        {renderSizeControl()}
        <div className="relative flex-1 min-w-[200px]">
          <Search
            className="w-3.5 h-3.5 text-[#7F92A8] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && searchMatches.length > 0) {
                const top = searchMatches[0];
                onSelectPlanet(top.planet.id);
                handleCenterOnPlanet(top, 2.2);
              }
            }}
            data-testid="holomap-search-input"
            aria-label="Search all Star Wars worlds by name, region, faction, or grid"
            placeholder={`Search ${entries.length} worlds (e.g. Utapau, Byss, L-9, Deep Core)...`}
            className="w-full min-h-[38px] rounded-lg border border-[#233246] bg-[#0B111A] pl-8 pr-8 text-xs text-white placeholder-[#64748B] focus:border-[#E0A43E] focus:outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear holomap search"
              className="absolute right-1.5 top-1/2 -translate-y-1/2 min-h-[28px] min-w-[28px] inline-flex items-center justify-center text-[#94A3B8] hover:text-white"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
        {searchNorm.length > 0 && (
          <span className="font-mono-tabular text-[11px] text-[#9ED8FF] shrink-0">
            {searchMatches.length} match{searchMatches.length === 1 ? '' : 'es'}
          </span>
        )}
      </div>
      {searchNorm.length > 0 && searchMatches.length > 0 && (
        <div
          data-testid="holomap-search-results"
          className="flex flex-wrap items-center gap-1.5"
        >
          {searchMatches.slice(0, 8).map((match) => (
            <button
              key={match.planet.id}
              type="button"
              data-testid={`holomap-search-pick-${match.planet.id}`}
              onClick={() => {
                onSelectPlanet(match.planet.id);
                handleCenterOnPlanet(match, 2.2);
              }}
              className="min-h-[34px] rounded-lg border border-[#38BDF8]/45 bg-[#0E1E2E] px-2.5 text-[11px] font-semibold text-[#E2E8F0] hover:border-[#E0A43E] hover:text-white whitespace-nowrap"
            >
              {match.planet.name}{' '}
              <span className="font-mono-tabular text-[#E0A43E]">[{match.planet.gridCoord}]</span>
            </button>
          ))}
        </div>
      )}
      {showRegionFilterBar && (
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
      )}
    </div>
  );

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
      data-no-swipe="true"
      onTouchStart={(e) => e.stopPropagation()}
      onTouchMove={(e) => e.stopPropagation()}
      onTouchEnd={(e) => e.stopPropagation()}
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
        aria-label="Official Star Wars Interactive Galactic Astrogation Map with Faction Territories and Front Lines"
      >
        <defs>
          <radialGradient id="holomap-core-bg" cx="52%" cy="49%" r="54%">
            <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.18" />
            <stop offset="32%" stopColor="#1E3A5F" stopOpacity="0.08" />
            <stop offset="100%" stopColor="#060A11" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="holomap-home-halo" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#E0A43E" stopOpacity="0.48" />
            <stop offset="100%" stopColor="#E0A43E" stopOpacity="0" />
          </radialGradient>
        </defs>

        <rect x="-100" y="-80" width={MAP_WIDTH + 200} height={MAP_HEIGHT + 160} fill="#060A11" />
        <ellipse
          cx={gridCfg.coreCenterX}
          cy={gridCfg.coreCenterY}
          rx="455"
          ry="250"
          fill="url(#holomap-core-bg)"
        />

        {/* Layer 1: Official Star Wars Galactic Grid Sectors (A–U × 1–20) */}
        {showGrid && (
          <g data-testid="holomap-grid-layer" opacity="0.88">
            {gridCfg.columns.map((col, idx) => {
              const x = Number((gridCfg.left + idx * gridColW).toFixed(1));
              const labelX = Number((x + gridColW / 2).toFixed(1));
              return (
                <g key={`col-${col}`}>
                  <line
                    x1={x}
                    y1={gridCfg.top}
                    x2={x}
                    y2={gridCfg.bottom}
                    stroke="#0F1B2A"
                    strokeWidth={0.8 * invScale}
                  />
                  <text
                    x={labelX}
                    y={gridCfg.top - 7}
                    textAnchor="middle"
                    fill="#3E5A78"
                    fontSize={8.5 * invScale}
                    fontFamily="ui-monospace, SFMono-Regular, monospace"
                    fontWeight="600"
                  >
                    {col}
                  </text>
                </g>
              );
            })}
            <line
              x1={gridCfg.right}
              y1={gridCfg.top}
              x2={gridCfg.right}
              y2={gridCfg.bottom}
              stroke="#0F1B2A"
              strokeWidth={0.8 * invScale}
            />

            {Array.from({ length: gridCfg.rows }).map((_, idx) => {
              const y = Number((gridCfg.top + idx * gridRowH).toFixed(1));
              const labelY = Number((y + gridRowH / 2 + 3 * invScale).toFixed(1));
              const showNum = idx % 2 === 0 || clampedScale >= 1.5;
              return (
                <g key={`row-${idx + 1}`}>
                  <line
                    x1={gridCfg.left}
                    y1={y}
                    x2={gridCfg.right}
                    y2={y}
                    stroke="#0F1B2A"
                    strokeWidth={0.8 * invScale}
                  />
                  {showNum && (
                    <text
                      x={gridCfg.left - 8}
                      y={labelY}
                      textAnchor="end"
                      fill="#3E5A78"
                      fontSize={8 * invScale}
                      fontFamily="ui-monospace, SFMono-Regular, monospace"
                    >
                      {idx + 1}
                    </text>
                  )}
                </g>
              );
            })}
            <line
              x1={gridCfg.left}
              y1={gridCfg.bottom}
              x2={gridCfg.right}
              y2={gridCfg.bottom}
              stroke="#0F1B2A"
              strokeWidth={0.8 * invScale}
            />

            {/* Active Selected World Grid Sector Highlight */}
            {activeGridCell && (
              <rect
                x={activeGridCell.x}
                y={activeGridCell.y}
                width={activeGridCell.w}
                height={activeGridCell.h}
                fill="#E0A43E"
                fillOpacity="0.08"
                stroke="#E0A43E"
                strokeOpacity="0.35"
                strokeWidth={0.9 * invScale}
              />
            )}
          </g>
        )}

        {/* Layer 2: Official Concentric Galactic Region Rings & Unknown Regions Barrier */}
        <g data-testid="holomap-rings-layer">
          {GALACTIC_CARTOGRAPHY.galacticRings.map((ring) => (
            <g key={ring.id}>
              <ellipse
                cx={gridCfg.coreCenterX}
                cy={gridCfg.coreCenterY}
                rx={ring.rx}
                ry={ring.ry}
                fill="none"
                stroke={ring.stroke}
                strokeWidth={1 * invScale}
                strokeDasharray={ring.id === 'deep_core' ? '2 3' : '4 5'}
              />
              {(clampedScale >= 1.35 ||
                ring.id === 'core_worlds' ||
                ring.id === 'inner_rim' ||
                ring.id === 'mid_rim' ||
                ring.id === 'outer_rim') && (
                <text
                  x={gridCfg.coreCenterX}
                  y={gridCfg.coreCenterY + ring.labelOffsetY}
                  textAnchor="middle"
                  fill="#3B5B7D"
                  fillOpacity="0.72"
                  fontSize={(ring.id === 'outer_rim' ? 9.5 : 8.4) * invScale}
                  fontFamily="ui-monospace, SFMono-Regular, monospace"
                  letterSpacing="1.6"
                >
                  {ring.label}
                </text>
              )}
            </g>
          ))}

          {/* Unknown Regions Galactic West Boundary */}
          <path
            d={GALACTIC_CARTOGRAPHY.unknownRegionsBarrier}
            fill="none"
            stroke="#5A303C"
            strokeWidth={1.3 * invScale}
            strokeDasharray="6 6"
          />
          <text
            x="108"
            y="62"
            fill="#9A5B6B"
            fontSize={10 * invScale}
            fontFamily="ui-monospace, SFMono-Regular, monospace"
            letterSpacing="1.8"
          >
            UNKNOWN REGIONS
          </text>
          <text
            x="934"
            y="508"
            textAnchor="end"
            fill="#3B5B7D"
            fontSize={9 * invScale}
            fontFamily="ui-monospace, SFMono-Regular, monospace"
            letterSpacing="1.5"
          >
            WILD SPACE
          </text>
        </g>

        {/* Layer 3: Dynamic Faction Territory Polygons (Governments + Hutt Space, Corporate Sector, Chiss, Mandalorian) */}
        {showTerritories && (
          <g data-testid="holomap-territories-layer">
            {cartography.territories.map((territory) => {
              const isEnclave = territory.kind === 'enclave';
              return (
                <g
                  key={territory.id}
                  data-testid={`holomap-territory-${territory.factionId}`}
                >
                  <path
                    d={territory.pathD}
                    fill={territory.fillColor}
                    fillOpacity={isEnclave ? 0.16 : 0.1}
                    stroke={territory.strokeColor}
                    strokeOpacity={isEnclave ? 0.68 : 0.45}
                    strokeWidth={(isEnclave ? 1.55 : 1.25) * invScale}
                    strokeDasharray={isEnclave ? '5 3' : undefined}
                    strokeLinejoin="round"
                  />
                  {territory.isPrimaryLabel && (
                    <text
                      x={territory.labelX}
                      y={territory.labelY}
                      textAnchor="middle"
                      fill={territory.labelColor}
                      fillOpacity={isEnclave ? 0.92 : 0.72}
                      fontSize={(isEnclave ? 9.4 : 10) * invScale}
                      fontWeight="700"
                      fontFamily="ui-monospace, SFMono-Regular, monospace"
                      letterSpacing="1.3"
                      className="pointer-events-none"
                    >
                      {territory.shortName}
                    </text>
                  )}
                </g>
              );
            })}
          </g>
        )}

        {/* Layer 4B: Dynamic Underworld Smuggling Corridors colored by live Control Tier */}
        {showSmugglingLanes && (
          <g data-testid="holomap-smuggling-lanes-layer">
            {(
              [
                { id: 'route_kessel_run', from: 'kessel', to: 'tatooine', label: 'Kessel Run' },
                { id: 'route_triellus_spice', from: 'nar_shaddaa', to: 'tatooine', label: 'Triellus Spice' },
                { id: 'route_corellian_shadow', from: 'corellia', to: 'coruscant', label: 'Corellian Shadow' },
                { id: 'route_canto_bight_vault', from: 'cantonica', to: 'ord_mantell', label: 'Canto Vault' },
                { id: 'route_mandalore_beskar', from: 'mandalore', to: 'dathomir', label: 'Beskar Conduit' },
                { id: 'route_hutt_bootana', from: 'nar_shaddaa', to: 'ryloth', label: 'Bootana Ring' },
                { id: 'route_unknown_kyber', from: 'ilum', to: 'csilla', label: 'Kyber Drift' },
                { id: 'route_lothal_black_rail', from: 'lothal', to: 'mon_cala', label: 'Lothal Rail' },
              ] as const
            ).map((lane) => {
              const a = entryById.get(lane.from);
              const b = entryById.get(lane.to);
              if (!a?.planet.mapX || !a.planet.mapY || !b?.planet.mapX || !b.planet.mapY) {
                return null;
              }
              const rState = state.underworldNetwork?.routes?.[lane.id];
              const tier = rState?.controlTier ?? 'outsider';
              const strokeColor =
                tier === 'monopoly'
                  ? '#FDE68A'
                  : tier === 'dominant'
                    ? '#4EBA87'
                    : tier === 'contested'
                      ? '#E0A43E'
                      : tier === 'foothold'
                        ? '#38BDF8'
                        : '#E07A3E';
              const strokeWidth = (tier === 'monopoly' ? 2.6 : tier === 'dominant' ? 2.1 : 1.45) * invScale;
              const d = buildCurvedHyperlaneArc(a.planet.mapX, a.planet.mapY, b.planet.mapX, b.planet.mapY);
              return (
                <path
                  key={lane.id}
                  data-testid={`holomap-smuggling-${lane.id}`}
                  d={d}
                  fill="none"
                  stroke={strokeColor}
                  strokeWidth={strokeWidth}
                  strokeDasharray={tier === 'monopoly' || tier === 'dominant' ? undefined : '5 4'}
                  strokeOpacity={tier === 'outsider' ? 0.42 : 0.85}
                />
              );
            })}
          </g>
        )}

        {/* Layer 4: Canon Named Super-Hyperlanes & Regional Spur Corridors */}
        {showHyperlanes && (
          <g data-testid="holomap-hyperlanes-layer">
            {/* Secondary Regional Spur Routes */}
            {GALACTIC_CARTOGRAPHY.regionalSpurs.map(([aId, bId]) => {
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
              return (
                <line
                  key={`spur-${aId}-${bId}`}
                  x1={a.planet.mapX}
                  y1={a.planet.mapY}
                  x2={b.planet.mapX}
                  y2={b.planet.mapY}
                  stroke={connectedToSelected ? '#4EA8DE' : '#1E344D'}
                  strokeWidth={(connectedToSelected ? 1.6 : 0.85) * invScale}
                  strokeOpacity={connectedToSelected ? 0.82 : 0.36}
                />
              );
            })}

            {/* Five Iconic Canon Super-Hyperlanes */}
            {GALACTIC_CARTOGRAPHY.namedHyperlanes.map((lane) => {
              const pts: Array<{ id: string; x: number; y: number }> = [];
              for (const pid of lane.planets) {
                const e = entryById.get(pid);
                if (e && e.planet.mapX != null && e.planet.mapY != null) {
                  pts.push({ id: pid, x: e.planet.mapX, y: e.planet.mapY });
                }
              }
              if (pts.length < 2) return null;

              const involvesSelected =
                activeEntry != null && pts.some((p) => p.id === activeEntry.planet.id);
              const d = pts
                .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x} ${p.y}`)
                .join(' ');

              const midIdx = Math.floor((pts.length - 1) / 2);
              const labelPtA = pts[midIdx];
              const labelPtB = pts[Math.min(pts.length - 1, midIdx + 1)];
              const labelX = (labelPtA.x + labelPtB.x) / 2;
              const labelY = (labelPtA.y + labelPtB.y) / 2 - 5 * invScale;

              return (
                <g
                  key={lane.id}
                  data-testid={`holomap-hyperlane-${lane.id}`}
                  role="button"
                  tabIndex={0}
                  aria-label={`Plan trade convoy along ${lane.name}`}
                  style={{ cursor: 'pointer' }}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (didDragRef.current) return;
                    playDatapadTone('nav');
                    setFocusedFrontLine(null);
                    setFocusedLane({ id: lane.id, name: lane.name, color: lane.color });
                  }}
                >
                  {/* Generous transparent tap target for mobile hyperlane selection */}
                  <path
                    d={d}
                    fill="none"
                    stroke="transparent"
                    strokeWidth={14 * invScale}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <path
                    d={d}
                    fill="none"
                    stroke={lane.color}
                    strokeWidth={(involvesSelected || focusedLane?.id === lane.id ? 2.4 : 1.35) * invScale}
                    strokeOpacity={involvesSelected || focusedLane?.id === lane.id ? 0.92 : 0.48}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  {clampedScale >= 1.25 && (
                    <text
                      x={labelX}
                      y={labelY}
                      textAnchor="middle"
                      fill={lane.color}
                      fillOpacity="0.82"
                      fontSize={7.8 * invScale}
                      fontFamily="ui-monospace, SFMono-Regular, monospace"
                      letterSpacing="1.1"
                      className="pointer-events-none"
                    >
                      {lane.shortName}
                    </text>
                  )}
                </g>
              );
            })}
          </g>
        )}

        {/* Layer 5: Live Animated Contested Front-Line Borders (Directly Clickable) */}
        {showFrontLines && cartography.frontLines.length > 0 && (
          <g data-testid="holomap-frontlines-layer">
            {cartography.frontLines.map((front) => {
              const isSiege = front.intensity === 'siege';
              const isWarfront = front.intensity === 'warfront';
              const strokeColor = isSiege || isWarfront ? '#F87171' : '#FBBF24';
              const pipSize = (isSiege ? 4.4 : 3.2) * invScale;
              const isFocused = focusedFrontLine?.id === front.id;

              return (
                <g
                  key={front.id}
                  data-testid={`holomap-frontline-${front.intensity}`}
                  role="button"
                  tabIndex={0}
                  aria-label={`Launch front-line operation: ${front.label}`}
                  style={{ cursor: 'pointer' }}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (didDragRef.current) return;
                    playDatapadTone('confirm');
                    setFocusedLane(null);
                    setFocusedFrontLine({
                      id: front.id,
                      label: front.label,
                      planetId: front.planetAId,
                      intensity: front.intensity,
                    });
                  }}
                >
                  <title>{front.label} — Tap to launch Front-Line Op</title>
                  {/* Generous mobile touch hitbox */}
                  <line
                    x1={front.x1}
                    y1={front.y1}
                    x2={front.x2}
                    y2={front.y2}
                    stroke="transparent"
                    strokeWidth={16 * invScale}
                    strokeLinecap="round"
                  />
                  {/* Soft high-contrast tactical halo underlay */}
                  <line
                    x1={front.x1}
                    y1={front.y1}
                    x2={front.x2}
                    y2={front.y2}
                    stroke={strokeColor}
                    strokeWidth={(isFocused ? 7.5 : isSiege ? 5.2 : 4) * invScale}
                    strokeOpacity={isFocused ? 0.4 : 0.2}
                    strokeLinecap="round"
                  />
                  {/* Animated marching front-line dash */}
                  <line
                    x1={front.x1}
                    y1={front.y1}
                    x2={front.x2}
                    y2={front.y2}
                    stroke={strokeColor}
                    strokeWidth={(isSiege ? 2.2 : 1.7) * invScale}
                    strokeOpacity={isSiege ? 0.96 : 0.86}
                    strokeDasharray={`${5 * invScale} ${3.5 * invScale}`}
                    strokeLinecap="round"
                    className="holomap-frontline-animated"
                  />
                  {/* Non-hue-only clash diamond indicator at midpoint */}
                  <polygon
                    points={`${front.midX},${front.midY - pipSize} ${front.midX + pipSize},${front.midY} ${front.midX},${front.midY + pipSize} ${front.midX - pipSize},${front.midY}`}
                    fill={strokeColor}
                    stroke="#060A11"
                    strokeWidth={0.9 * invScale}
                  />
                </g>
              );
            })}
          </g>
        )}

        {/* Layer 6: Active Astrogation Jump Vector (Home Base -> Selected Target in Reachability Mode) */}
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

        {/* Layer 7: Planet Star Nodes (All 178 Canon Worlds) */}
        {entries.map((entry) => {
          const px = entry.planet.mapX ?? 521;
          const py = entry.planet.mapY ?? 274;
          const isSelected = activeEntry?.planet.id === entry.planet.id;
          const isFlipped = Boolean(flippedMap[entry.planet.id]);
          const isBesieged = besiegedIdSet.has(entry.planet.id);
          const isFrontLine = cartography.frontLinePlanetIds.has(entry.planet.id);
          const gridSector = entry.planet.gridCoord ?? svgPointToGridCoord(px, py);
          const matchesFilter = matchesGalaxyMapFilter(entry, activeFilter, flippedMap, besiegedIdSet);
          const matchesSearch = searchNorm.length === 0 || searchMatchIdSet.has(entry.planet.id);
          const matches = matchesFilter && matchesSearch;
          const opacity = matches || isSelected || entry.isHomeBase ? 1 : 0.16;
          const showLabel =
            isSelected ||
            entry.isHomeBase ||
            isBesieged ||
            isFlipped ||
            (searchNorm.length > 0 && matchesSearch) ||
            clampedScale >= 1.35 ||
            activeFilter !== 'all' ||
            MAJOR_OVERVIEW_LABEL_IDS.has(entry.planet.id);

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
          const baseRadius = entry.isHomeBase ? 6.8 : isSelected ? 6.2 : 4.7;
          const baseFontSize =
            entry.isHomeBase || isSelected ? 11.6 : clampedScale >= 1.5 ? 10.6 : 9.4;

          return (
            <g
              key={entry.planet.id}
              data-testid={`${nodeTestIdPrefix}${entry.planet.id}`}
              role="button"
              tabIndex={0}
              aria-label={`${entry.planet.name} [${gridSector}] (${entry.planet.region}) · ${entry.controllerName} · ${reachColors.statusText}${
                isFrontLine ? ' · Active Front Line' : ''
              }${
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
              <circle cx={px} cy={py} r={Math.max(12, 18 * invScale)} fill="transparent" />

              {/* Home Base warm beacon halo */}
              {entry.isHomeBase && (
                <>
                  <circle cx={px} cy={py} r={20 * invScale} fill="url(#holomap-home-halo)" />
                  <circle
                    cx={px}
                    cy={py}
                    r={11.5 * invScale}
                    fill="none"
                    stroke="#E0A43E"
                    strokeWidth={1.5 * invScale}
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
                    r={15.5 * invScale}
                    fill="none"
                    stroke="#F87171"
                    strokeWidth={1.6 * invScale}
                    strokeDasharray="4 3"
                  />
                  <line
                    x1={px - 19 * invScale}
                    y1={py}
                    x2={px - 11 * invScale}
                    y2={py}
                    stroke="#F87171"
                    strokeWidth={1.4 * invScale}
                  />
                  <line
                    x1={px + 11 * invScale}
                    y1={py}
                    x2={px + 19 * invScale}
                    y2={py}
                    stroke="#F87171"
                    strokeWidth={1.4 * invScale}
                  />
                  <line
                    x1={px}
                    y1={py - 19 * invScale}
                    x2={px}
                    y2={py - 11 * invScale}
                    stroke="#F87171"
                    strokeWidth={1.4 * invScale}
                  />
                  <line
                    x1={px}
                    y1={py + 11 * invScale}
                    x2={px}
                    y2={py + 19 * invScale}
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
                  r={10.5 * invScale}
                  fill="none"
                  stroke="#38BDF8"
                  strokeWidth={1.5 * invScale}
                />
              )}

              {/* Force Nexus diamond marker */}
              {entry.planet.force_nexus && (
                <polygon
                  points={`${px},${py - 9.5 * invScale} ${px + 9.5 * invScale},${py} ${px},${py + 9.5 * invScale} ${px - 9.5 * invScale},${py}`}
                  fill="none"
                  stroke="#7DD3FC"
                  strokeWidth={1.1 * invScale}
                  strokeOpacity="0.85"
                />
              )}

              {/* Booming Local Market Demand beacon ring */}
              {colorMode === 'market' && marketDemand?.tier === 'booming' && (
                <circle
                  cx={px}
                  cy={py}
                  r={11.2 * invScale}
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
                  r={13.5 * invScale}
                  fill="none"
                  stroke="#FFFFFF"
                  strokeWidth={1.6 * invScale}
                />
              )}

              <circle
                cx={px}
                cy={py}
                r={baseRadius * invScale}
                fill={dotFill}
                stroke={dotStroke}
                strokeWidth={(isSelected || entry.isHomeBase ? 1.8 : 1.15) * invScale}
              />

              {showLabel && (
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
                          : '#CBD5E1'
                  }
                  fontSize={baseFontSize * invScale}
                  fontWeight={isSelected || entry.isHomeBase ? '700' : '500'}
                  fontFamily="ui-sans-serif, system-ui, sans-serif"
                >
                  {entry.planet.name}
                </text>
              )}

              {colorMode === 'market' &&
                marketDemand &&
                (isSelected || marketDemand.tier === 'booming' || clampedScale >= 1.35) && (
                  <text
                    x={px + placement.dx * invScale}
                    y={py + (placement.dy + (placement.dy >= 0 ? 10 : -9)) * invScale}
                    textAnchor={placement.textAnchor}
                    fill={marketDemand.colorHex}
                    fontSize={8.5 * invScale}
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

      {/* Live Selected Sector Readout Pill (top-left inside canvas) */}
      {activeEntry && activeGridCoord && (
        <div
          data-testid="holomap-sector-readout"
          className="pointer-events-none absolute top-2 left-2 rounded-md bg-[#0B111A]/90 border border-[#1E2937] px-2 py-0.5 text-[10px] font-mono-tabular text-[#CBD5E1]"
        >
          Sector <strong className="text-[#E0A43E]">{activeGridCoord}</strong> · {activeEntry.planet.name}
          {cartography.enclaveNameByPlanetId.get(activeEntry.planet.id)
            ? ` · ${cartography.enclaveNameByPlanetId.get(activeEntry.planet.id)}`
            : ''}
          {cartography.frontLinePlanetIds.has(activeEntry.planet.id) ? ' · Front Line' : ''}
        </div>
      )}

      {/* Subtle corner hint when at 1x overview */}
      {clampedScale <= 1.05 && (
        <div className="pointer-events-none absolute bottom-2 right-2 rounded-md bg-[#0B111A]/85 border border-[#1E2937] px-2 py-0.5 text-[10px] font-mono-tabular text-[#8FA0B5]">
          Pinch, scroll, or tap + to zoom · Drag to pan
        </div>
      )}
    </div>
  );

  const renderLegend = () => (
    <div className="space-y-1.5 pt-2.5 text-[11px] font-mono-tabular text-[#A5B4C6]">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
        {colorMode === 'reachability' ? (
          <>
            <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
              <span className="w-2.5 h-2.5 rounded-full bg-[#E0A43E] ring-2 ring-[#E0A43E]/35 shrink-0" />
              Current location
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

      {/* Geopolitical Boundaries & Front-Lines Strip */}
      {(showTerritories || showFrontLines) && (
        <div
          data-testid="holomap-territory-legend"
          className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-[#162130] pt-1.5 text-[10px] text-[#8FA0B5]"
        >
          {showTerritories && (
            <>
              <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-[#D9F99D]">
                <span className="w-3 h-2 rounded-xs border border-dashed border-[#A3E635] bg-[#84CC16]/25 shrink-0" />
                Hutt Space
              </span>
              {cartography.activeEnclaveNames.includes('Corporate Sector') && (
                <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-[#99F6E4]">
                  <span className="w-3 h-2 rounded-xs border border-dashed border-[#2DD4BF] bg-[#14B8A6]/25 shrink-0" />
                  Corporate Sector
                </span>
              )}
              {cartography.activeEnclaveNames.includes('Chiss Ascendancy') && (
                <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-[#BFDBFE]">
                  <span className="w-3 h-2 rounded-xs border border-dashed border-[#60A5FA] bg-[#3B82F6]/25 shrink-0" />
                  Chiss Ascendancy
                </span>
              )}
              <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-[#E0E7FF]">
                <span className="w-3 h-2 rounded-xs border border-dashed border-[#A5B4FC] bg-[#818CF8]/25 shrink-0" />
                Mandalorian Space
              </span>
            </>
          )}

          {showFrontLines && (
            <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-[#FCA5A5]">
              <span className="w-4 border-t-2 border-dashed border-[#F87171] shrink-0" />
              Active Front Lines ({cartography.contestedBordersCount})
            </span>
          )}
        </div>
      )}
    </div>
  );

  const renderContextualTapBar = () => {
    if (focusedFrontLine) {
      return (
        <div
          data-testid="holomap-frontline-action-bar"
          className="rounded-xl border border-[#7F2929] bg-[#1E1015] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5"
        >
          <div className="min-w-0">
            <div className="font-mono-tabular text-[10px] font-bold text-[#FCA5A5]">
              CONTESTED FRONT LINE SELECTED
            </div>
            <div className="text-xs font-semibold text-white truncate">
              {focusedFrontLine.label}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {onLaunchFrontLineOp && (
              <>
                <button
                  type="button"
                  data-testid="frontline-op-blockade"
                  onClick={() => {
                    setIsFullscreen(false);
                    onLaunchFrontLineOp('blockade_run', focusedFrontLine.planetId);
                  }}
                  className="min-h-[44px] px-3 rounded-lg bg-[#E0A43E] text-[#0B0F14] text-[11px] font-bold whitespace-nowrap"
                >
                  Run Blockade
                </button>
                <button
                  type="button"
                  data-testid="frontline-op-coup"
                  onClick={() => {
                    setIsFullscreen(false);
                    onLaunchFrontLineOp('proxy_coup', focusedFrontLine.planetId);
                  }}
                  className="min-h-[44px] px-3 rounded-lg border border-[#F87171]/60 bg-[#2C141A] text-[11px] font-semibold text-[#FCA5A5] whitespace-nowrap"
                >
                  Proxy Coup
                </button>
                <button
                  type="button"
                  data-testid="frontline-op-clash"
                  onClick={() => {
                    setIsFullscreen(false);
                    onLaunchFrontLineOp('combat_clash', focusedFrontLine.planetId);
                  }}
                  className="min-h-[44px] px-3 rounded-lg border border-[#38BDF8]/60 bg-[#102233] text-[11px] font-semibold text-[#9ED8FF] whitespace-nowrap"
                >
                  Engage Forces
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() => setFocusedFrontLine(null)}
              className="min-h-[44px] px-2.5 rounded-lg border border-[#334155] text-[11px] text-[#94A3B8] hover:text-white"
            >
              Dismiss
            </button>
          </div>
        </div>
      );
    }

    if (focusedLane) {
      return (
        <div
          data-testid="holomap-hyperlane-action-bar"
          className="rounded-xl border border-[#284863] bg-[#0D1A28] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5"
        >
          <div className="min-w-0 flex items-center gap-2">
            <span
              className="w-3 h-1.5 rounded-xs shrink-0"
              style={{ backgroundColor: focusedLane.color }}
            />
            <div>
              <div className="font-mono-tabular text-[10px] font-bold text-[#7DD3FC]">
                CANON SUPER-HYPERLANE SELECTED
              </div>
              <div className="text-xs font-semibold text-white">{focusedLane.name}</div>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            {onLaunchHyperlaneConvoy && (
              <button
                type="button"
                data-testid="hyperlane-launch-convoy-btn"
                onClick={() => {
                  setIsFullscreen(false);
                  onLaunchHyperlaneConvoy(focusedLane.id);
                }}
                className="min-h-[44px] px-3.5 rounded-lg bg-[#38BDF8] text-[#06121C] text-[11px] font-bold whitespace-nowrap"
              >
                Launch Trade Convoy
              </button>
            )}
            <button
              type="button"
              onClick={() => setFocusedLane(null)}
              className="min-h-[44px] px-2.5 rounded-lg border border-[#334155] text-[11px] text-[#94A3B8] hover:text-white"
            >
              Dismiss
            </button>
          </div>
        </div>
      );
    }

    return null;
  };

  if (isFullscreen) {
    const activeSiege = activeEntry ? siegeByPlanetId.get(activeEntry.planet.id) : undefined;
    const activeMarketDemand = activeEntry
      ? marketDemandByPlanet.get(activeEntry.planet.id)
      : undefined;
    const activeEnclave = activeEntry
      ? cartography.enclaveNameByPlanetId.get(activeEntry.planet.id)
      : undefined;
    const isActiveOnFrontLine = activeEntry
      ? cartography.frontLinePlanetIds.has(activeEntry.planet.id)
      : false;

    return (
      <div
        data-testid="holomap-fullscreen-modal"
        data-no-swipe="true"
        onTouchStart={(e) => e.stopPropagation()}
        onTouchEnd={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="Fullscreen Galactic Astrogation Map"
        className="fixed inset-0 z-50 h-[100dvh] overflow-y-auto overscroll-y-contain bg-[#060A11] flex flex-col p-3 sm:p-4 pt-safe-page gap-2.5"
      >
        {/* Top Fullscreen Controls */}
        <div className="shrink-0 space-y-2 border-b border-[#1A2534] pb-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex items-center gap-2 text-sm font-bold text-white">
              <Compass className="w-4 h-4 text-[#E0A43E] shrink-0" aria-hidden="true" />
              <span>Official Galactic Astrogation Chart</span>
            </div>
            <span className="font-mono-tabular text-[11px] text-[#94A3B8]">
              {entries.length} Worlds · {cartography.contestedBordersCount} Front Lines · Zoom{' '}
              {clampedScale.toFixed(1)}×
            </span>
          </div>
          {renderModeAndLayerControls()}
          {renderFilterStrip()}
        </div>

        {/* Expanded Interactive Map Canvas */}
        <div className="flex-1 min-h-[240px] flex flex-col">
          {renderSvgCanvas(true)}
          {renderZoomToolbar()}
          {renderContextualTapBar()}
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
                {activeGridCoord && (
                  <span className="font-mono-tabular text-[11px] font-semibold text-[#E0A43E]">
                    [{activeGridCoord}]
                  </span>
                )}
                <span className="font-mono-tabular text-[11px] text-[#94A3B8]">
                  {activeEntry.planet.region} · {activeEntry.controllerName}
                  {activeEnclave ? ` · ${activeEnclave}` : ''}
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
                {isActiveOnFrontLine ? ' · Active Front Line' : ''}
                {activeSiege ? ' · Orbital Siege Active' : ''}
              </div>
            </div>

            {onTravelPlanet && (
              activeEntry.isHomeBase ? (
                <span className="min-h-[44px] px-3.5 rounded-lg border border-[#E0A43E]/50 bg-[#231B0E] text-xs font-semibold text-[#F5C96B] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0">
                  <Home className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  Current location
                </span>
              ) : activeEntry.status === 'locked_ship' ? (
                <button
                  type="button"
                  onClick={() => {
                    setIsFullscreen(false);
                    onScrollToShipyard?.();
                  }}
                  className="min-h-[44px] px-4 rounded-lg border border-[#A84252] bg-[#2A1419] text-xs font-semibold text-[#F6B3BD] inline-flex items-center gap-1.5 whitespace-normal break-words max-w-full"
                >
                  <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  {activeEntry.lockReason ?? `Needs Class ≤ ${UNKNOWN_REGIONS_MAX_HYPERDRIVE} Ship`}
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
                  className={`min-h-[44px] px-4 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 whitespace-normal break-words max-w-full transition-colors ${
                    activeEntry.canJumpNow
                      ? 'bg-[#E0A43E] text-[#0B0F14] hover:bg-[#EBBA61]'
                      : 'bg-[#192330] text-[#64748B] cursor-not-allowed'
                  }`}
                >
                  <Navigation className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  {activeEntry.canJumpNow
                    ? `Jump Here (${activeEntry.fare} cr · ${activeEntry.actionCost ?? 0} AP)`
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
    <div
      data-no-swipe="true"
      onTouchStart={(e) => e.stopPropagation()}
      onTouchEnd={(e) => e.stopPropagation()}
      className="space-y-2.5"
    >
      {renderModeAndLayerControls()}
      {renderFilterStrip()}
      {renderSvgCanvas(false)}
      {renderContextualTapBar()}
      {renderZoomToolbar()}
      {renderLegend()}
    </div>
  );
});
