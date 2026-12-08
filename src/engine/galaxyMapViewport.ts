import type { QuickTravelPlanetEntry } from './types';

export const MAP_WIDTH = 1000;
export const MAP_HEIGHT = 560;
export const CORE_CENTER_X = 520;
export const CORE_CENTER_Y = 272;

export const MIN_MAP_ZOOM = 1;
export const MAX_MAP_ZOOM = 4;

export interface MapViewportState {
  scale: number;
  panX: number;
  panY: number;
}

export interface MapRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

export type GalaxyMapColorMode = 'reachability' | 'faction' | 'market';

export type GalaxyMapFilter =
  | 'all'
  | 'core'
  | 'mid'
  | 'outer'
  | 'unknown'
  | 'force_nexus'
  | 'besieged'
  | 'flipped';

export const DEFAULT_MAP_VIEWPORT: MapViewportState = {
  scale: 1,
  panX: 0,
  panY: 0,
};

// Major Galactic Hyperlane Corridors connecting iconic charted worlds
export const HYPERLANE_LINKS: ReadonlyArray<readonly [string, string]> = [
  ['coruscant', 'alderaan'],
  ['alderaan', 'kuat'],
  ['kuat', 'corellia'],
  ['coruscant', 'tython'],
  ['coruscant', 'ord_mantell'],
  ['ord_mantell', 'mandalore'],
  ['mandalore', 'taris'],
  ['taris', 'dantooine'],
  ['taris', 'korriban'],
  ['korriban', 'malachor'],
  ['alderaan', 'onderon'],
  ['onderon', 'kashyyyk'],
  ['kashyyyk', 'lothal'],
  ['lothal', 'mon_cala'],
  ['kashyyyk', 'kessel'],
  ['corellia', 'naboo'],
  ['naboo', 'christophsis'],
  ['christophsis', 'tatooine'],
  ['tatooine', 'geonosis'],
  ['christophsis', 'ryloth'],
  ['tatooine', 'nar_shaddaa'],
  ['nar_shaddaa', 'kessel'],
  ['tatooine', 'scarif'],
  ['scarif', 'kamino'],
  ['corellia', 'jakku'],
  ['jakku', 'bespin'],
  ['bespin', 'hoth'],
  ['bespin', 'endor'],
  ['naboo', 'dagobah'],
  ['dagobah', 'mustafar'],
  ['tython', 'ilum'],
  ['ilum', 'csilla'],
  ['ilum', 'odessen'],
  ['odessen', 'csilla'],
  ['csilla', 'exegol'],
  ['exegol', 'endor'],
  ['ord_mantell', 'mygeeto'],
  ['mygeeto', 'dantooine'],
  ['jakku', 'takodana'],
  ['takodana', 'tython'],
  ['bespin', 'jedha'],
  ['jedha', 'thyferra'],
  ['thyferra', 'corellia'],
  ['thyferra', 'sullust'],
  ['sullust', 'dagobah'],
  ['naboo', 'manaan'],
  ['manaan', 'umbara'],
  ['umbara', 'kashyyyk'],
  ['mandalore', 'yavin_4'],
  ['yavin_4', 'felucia'],
  ['felucia', 'mon_cala'],
  ['tatooine', 'nevarro'],
  ['nevarro', 'scarif'],
  ['coruscant', 'brentaal_iv'],
  ['brentaal_iv', 'carida'],
  ['kuat', 'cato_neimoidia'],
  ['corellia', 'fondor'],
  ['fondor', 'sullust'],
  ['naboo', 'utapau'],
  ['utapau', 'malastare'],
  ['nar_shaddaa', 'nal_hutta'],
  ['felucia', 'raxus'],
  ['yavin_4', 'ossus'],
  ['bespin', 'crait'],
  ['bespin', 'koboh'],
  ['koboh', 'tanalorr'],
  ['csilla', 'rakata_prime'],
  ['rakata_prime', 'ahch_to'],
  ['odessen', 'zakuul'],
  ['zakuul', 'peridea'],
  ['lothal', 'atollon'],
  ['atollon', 'mortis'],
];

export function clampNumber(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function getViewportDimensions(scale: number): {
  scale: number;
  width: number;
  height: number;
} {
  const safeScale = clampNumber(
    Number.isFinite(scale) ? scale : MIN_MAP_ZOOM,
    MIN_MAP_ZOOM,
    MAX_MAP_ZOOM
  );
  return {
    scale: Number(safeScale.toFixed(3)),
    width: MAP_WIDTH / safeScale,
    height: MAP_HEIGHT / safeScale,
  };
}

/**
 * Clamps pan offsets cleanly so the galaxy canvas stays framed inside the viewport.
 * Allows a modest overscroll margin when zoomed in so Outer Rim and Unknown Regions
 * worlds near map edges can still be centered smoothly.
 */
export function clampMapViewport(viewport: MapViewportState): MapViewportState {
  const { scale, width, height } = getViewportDimensions(viewport.scale);
  if (scale <= MIN_MAP_ZOOM + 0.001) {
    return { scale: 1, panX: 0, panY: 0 };
  }
  const marginX = 64;
  const marginY = 42;
  const minX = -marginX;
  const maxX = MAP_WIDTH - width + marginX;
  const minY = -marginY;
  const maxY = MAP_HEIGHT - height + marginY;

  return {
    scale,
    panX: Number(clampNumber(viewport.panX, minX, maxX).toFixed(2)),
    panY: Number(clampNumber(viewport.panY, minY, maxY).toFixed(2)),
  };
}

/**
 * Computes the rendered SVG viewport geometry inside a container using
 * SVG preserveAspectRatio="xMidYMid meet".
 */
export function getRenderedSvgMetrics(
  rect: MapRect,
  viewport: MapViewportState
): {
  viewWidth: number;
  viewHeight: number;
  unitsPerPx: number;
  renderLeft: number;
  renderTop: number;
  renderWidth: number;
  renderHeight: number;
} {
  const { width: viewWidth, height: viewHeight } = getViewportDimensions(viewport.scale);
  const safeW = Math.max(1, rect.width);
  const safeH = Math.max(1, rect.height);
  const scaleX = safeW / viewWidth;
  const scaleY = safeH / viewHeight;
  const pxPerUnit = Math.min(scaleX, scaleY);
  const renderWidth = viewWidth * pxPerUnit;
  const renderHeight = viewHeight * pxPerUnit;
  const renderLeft = rect.left + (safeW - renderWidth) / 2;
  const renderTop = rect.top + (safeH - renderHeight) / 2;

  return {
    viewWidth,
    viewHeight,
    unitsPerPx: 1 / Math.max(0.0001, pxPerUnit),
    renderLeft,
    renderTop,
    renderWidth,
    renderHeight,
  };
}

/**
 * Maps a client-space pointer coordinate (px) onto the 1000x560 galactic SVG coordinate system.
 */
export function clientToSvgPoint(
  clientX: number,
  clientY: number,
  rect: MapRect,
  viewport: MapViewportState
): { x: number; y: number } {
  const clamped = clampMapViewport(viewport);
  const metrics = getRenderedSvgMetrics(rect, clamped);
  const relX = (clientX - metrics.renderLeft) / Math.max(1, metrics.renderWidth);
  const relY = (clientY - metrics.renderTop) / Math.max(1, metrics.renderHeight);
  return {
    x: clamped.panX + relX * metrics.viewWidth,
    y: clamped.panY + relY * metrics.viewHeight,
  };
}

/**
 * Zooms the viewport toward `nextScale` while pinning an anchor point (default: current center)
 * at the same relative screen position.
 */
export function zoomViewportAtClientPoint(
  viewport: MapViewportState,
  nextScale: number,
  clientX?: number,
  clientY?: number,
  rect?: MapRect
): MapViewportState {
  const prev = clampMapViewport(viewport);
  const { scale: clampedScale, width: nextW, height: nextH } = getViewportDimensions(nextScale);

  if (clampedScale <= MIN_MAP_ZOOM + 0.001) {
    return { scale: 1, panX: 0, panY: 0 };
  }

  if (clientX != null && clientY != null && rect && rect.width > 0 && rect.height > 0) {
    const prevMetrics = getRenderedSvgMetrics(rect, prev);
    const relX = (clientX - prevMetrics.renderLeft) / Math.max(1, prevMetrics.renderWidth);
    const relY = (clientY - prevMetrics.renderTop) / Math.max(1, prevMetrics.renderHeight);
    const anchorSvgX = prev.panX + relX * prevMetrics.viewWidth;
    const anchorSvgY = prev.panY + relY * prevMetrics.viewHeight;

    return clampMapViewport({
      scale: clampedScale,
      panX: anchorSvgX - relX * nextW,
      panY: anchorSvgY - relY * nextH,
    });
  }

  const prevDims = getViewportDimensions(prev.scale);
  const centerSvgX = prev.panX + prevDims.width / 2;
  const centerSvgY = prev.panY + prevDims.height / 2;
  return clampMapViewport({
    scale: clampedScale,
    panX: centerSvgX - nextW / 2,
    panY: centerSvgY - nextH / 2,
  });
}

/**
 * Translates the viewport by a pointer drag delta measured in client pixels.
 */
export function panViewportByClientDelta(
  viewport: MapViewportState,
  deltaClientX: number,
  deltaClientY: number,
  rect: MapRect
): MapViewportState {
  const prev = clampMapViewport(viewport);
  if (prev.scale <= MIN_MAP_ZOOM + 0.001) {
    return prev;
  }
  const metrics = getRenderedSvgMetrics(rect, prev);
  return clampMapViewport({
    scale: prev.scale,
    panX: prev.panX - deltaClientX * metrics.unitsPerPx,
    panY: prev.panY - deltaClientY * metrics.unitsPerPx,
  });
}

/**
 * Simultaneously applies a two-finger pinch zoom ratio and midpoint pan translation.
 */
export function applyPinchGesture(
  viewport: MapViewportState,
  prevP1: { x: number; y: number },
  prevP2: { x: number; y: number },
  nextP1: { x: number; y: number },
  nextP2: { x: number; y: number },
  rect: MapRect
): MapViewportState {
  const prevDist = Math.hypot(prevP2.x - prevP1.x, prevP2.y - prevP1.y);
  const nextDist = Math.hypot(nextP2.x - nextP1.x, nextP2.y - nextP1.y);
  if (prevDist < 4 || nextDist < 4) return clampMapViewport(viewport);

  const prevMid = { x: (prevP1.x + prevP2.x) / 2, y: (prevP1.y + prevP2.y) / 2 };
  const nextMid = { x: (nextP1.x + nextP2.x) / 2, y: (nextP1.y + nextP2.y) / 2 };

  const prev = clampMapViewport(viewport);
  const ratio = nextDist / prevDist;
  const { scale: nextScale, width: nextW, height: nextH } = getViewportDimensions(
    prev.scale * ratio
  );
  if (nextScale <= MIN_MAP_ZOOM + 0.001) {
    return { scale: 1, panX: 0, panY: 0 };
  }

  // Keep the world coordinate that was under prevMid pinned under nextMid
  const anchorSvg = clientToSvgPoint(prevMid.x, prevMid.y, rect, prev);
  const nextMetrics = getRenderedSvgMetrics(rect, { scale: nextScale, panX: 0, panY: 0 });
  const relNextX = (nextMid.x - nextMetrics.renderLeft) / Math.max(1, nextMetrics.renderWidth);
  const relNextY = (nextMid.y - nextMetrics.renderTop) / Math.max(1, nextMetrics.renderHeight);

  return clampMapViewport({
    scale: nextScale,
    panX: anchorSvg.x - relNextX * nextW,
    panY: anchorSvg.y - relNextY * nextH,
  });
}

/**
 * Centers the viewport on a specific SVG coordinate (such as a planet's mapX/mapY),
 * preserving the current zoom unless `targetScale` is specified.
 */
export function focusViewportOnPoint(
  svgX: number,
  svgY: number,
  targetScale: number
): MapViewportState {
  const { scale, width, height } = getViewportDimensions(targetScale);
  if (scale <= MIN_MAP_ZOOM + 0.001) {
    return { scale: 1, panX: 0, panY: 0 };
  }
  return clampMapViewport({
    scale,
    panX: svgX - width / 2,
    panY: svgY - height / 2,
  });
}

export function buildViewBoxString(viewport: MapViewportState): string {
  const clamped = clampMapViewport(viewport);
  const { width, height } = getViewportDimensions(clamped.scale);
  return `${clamped.panX.toFixed(2)} ${clamped.panY.toFixed(2)} ${width.toFixed(2)} ${height.toFixed(2)}`;
}

export function matchesGalaxyMapFilter(
  entry: QuickTravelPlanetEntry,
  filter: GalaxyMapFilter,
  flippedIds: Record<string, string>,
  besiegedIds: Set<string>
): boolean {
  const reg = entry.planet.region.toLowerCase();
  switch (filter) {
    case 'all':
      return true;
    case 'core':
      return reg.includes('core') || reg.includes('colonies') || reg.includes('inner');
    case 'mid':
      return reg.includes('mid') || reg.includes('expansion');
    case 'outer':
      return reg.includes('outer') || reg.includes('wild') || reg.includes('hutt');
    case 'unknown':
      return reg.includes('unknown');
    case 'force_nexus':
      return entry.planet.force_nexus;
    case 'besieged':
      return besiegedIds.has(entry.planet.id);
    case 'flipped':
      return Boolean(flippedIds[entry.planet.id]);
  }
}

export function buildCurvedHyperlaneArc(
  x1: number,
  y1: number,
  x2: number,
  y2: number
): string {
  const mx = (x1 + x2) / 2;
  const my = (y1 + y2) / 2;
  const cx = Number((mx * 0.82 + CORE_CENTER_X * 0.18).toFixed(1));
  const cy = Number((my * 0.82 + CORE_CENTER_Y * 0.18).toFixed(1));
  return `M ${x1} ${y1} Q ${cx} ${cy} ${x2} ${y2}`;
}
