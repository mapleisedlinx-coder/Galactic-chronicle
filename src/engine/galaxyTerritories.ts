import galacticTerritoriesJson from '../data/galactic_territories.json';
import { ensureGalacticTimelineState } from './proceduralLoreEngine';
import type {
  CharacterState,
  GameCatalog,
  QuickTravelPlanetEntry,
} from './types';

export interface GalacticGridConfig {
  columns: string[];
  rows: number;
  left: number;
  right: number;
  top: number;
  bottom: number;
  coreCenterX: number;
  coreCenterY: number;
}

export interface GalacticRingDef {
  id: string;
  label: string;
  rx: number;
  ry: number;
  stroke: string;
  labelOffsetY: number;
}

export interface NamedHyperlaneDef {
  id: string;
  name: string;
  shortName: string;
  color: string;
  planets: string[];
}

export interface AutonomousEnclaveDef {
  id: string;
  factionId: string;
  name: string;
  shortName: string;
  fillColor: string;
  strokeColor: string;
  labelColor: string;
  anchorGrid: string;
  seedPlanetIds: string[];
  activeEras: string[];
  minRadius: number;
}

interface GovernmentStyleDef {
  name: string;
  shortName: string;
  fillColor: string;
  strokeColor: string;
  labelColor: string;
}

interface GalacticTerritoriesCatalog {
  grid: GalacticGridConfig;
  galacticRings: GalacticRingDef[];
  unknownRegionsBarrier: string;
  namedHyperlanes: NamedHyperlaneDef[];
  regionalSpurs: Array<[string, string]>;
  autonomousEnclaves: AutonomousEnclaveDef[];
  governmentStyles: Record<string, GovernmentStyleDef>;
  hostilePairs: Array<[string, string]>;
}

export const GALACTIC_CARTOGRAPHY =
  galacticTerritoriesJson as unknown as GalacticTerritoriesCatalog;

export interface Point2D {
  x: number;
  y: number;
}

export interface GalacticTerritoryPolygon {
  id: string;
  factionId: string;
  name: string;
  shortName: string;
  kind: 'government' | 'enclave';
  fillColor: string;
  strokeColor: string;
  labelColor: string;
  pathD: string;
  labelX: number;
  labelY: number;
  planetIds: string[];
  worldCount: number;
  isExpandedByOverride: boolean;
  isPrimaryLabel: boolean;
}

export interface GalacticFrontLineSegment {
  id: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  midX: number;
  midY: number;
  factionAId: string;
  factionBId: string;
  factionAName: string;
  factionBName: string;
  planetAId: string;
  planetBId: string;
  intensity: 'skirmish' | 'warfront' | 'siege';
  label: string;
}

export interface GalacticCartographySnapshot {
  territories: GalacticTerritoryPolygon[];
  frontLines: GalacticFrontLineSegment[];
  frontLinePlanetIds: Set<string>;
  enclaveNameByPlanetId: Map<string, string>;
  activeEnclaveNames: string[];
  contestedBordersCount: number;
  activeSiegesCount: number;
  flippedWorldsCount: number;
  activeDecreesCount: number;
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function getFactionById(catalog: GameCatalog, factionId: string) {
  return catalog.factions.find((f) => f.id === factionId);
}

/**
 * Converts a canonical Star Wars galaxy grid coordinate (e.g. "L-9", "S-12", "R-16")
 * into its SVG canvas center coordinate within [48..952] x [36..524].
 */
export function gridCoordToSvgPoint(gridCoord: string): Point2D {
  const { columns, rows, left, right, top, bottom, coreCenterX, coreCenterY } =
    GALACTIC_CARTOGRAPHY.grid;
  const match = /^([A-U])-(\d{1,2})$/i.exec(gridCoord.trim());
  if (!match) return { x: coreCenterX, y: coreCenterY };

  const colLetter = match[1].toUpperCase();
  const rowNum = Number(match[2]);
  const colIdx = columns.indexOf(colLetter);
  if (colIdx < 0 || rowNum < 1 || rowNum > rows) {
    return { x: coreCenterX, y: coreCenterY };
  }

  const colW = (right - left) / columns.length;
  const rowH = (bottom - top) / rows;
  return {
    x: Number((left + (colIdx + 0.5) * colW).toFixed(1)),
    y: Number((top + (rowNum - 0.5) * rowH).toFixed(1)),
  };
}

/**
 * Converts any SVG coordinate (x, y) back into its canonical Star Wars grid square ("L-9").
 */
export function svgPointToGridCoord(x: number, y: number): string {
  const { columns, rows, left, right, top, bottom } = GALACTIC_CARTOGRAPHY.grid;
  const colW = (right - left) / columns.length;
  const rowH = (bottom - top) / rows;
  const colIdx = clamp(Math.floor((x - left) / colW), 0, columns.length - 1);
  const rowNum = clamp(Math.floor((y - top) / rowH) + 1, 1, rows);
  return `${columns[colIdx]}-${rowNum}`;
}

/**
 * Computes the convex hull of a 2D point set via Andrew's monotone chain algorithm.
 */
export function computeConvexHull(points: Point2D[]): Point2D[] {
  if (points.length <= 2) return [...points];
  const sorted = [...points].sort((a, b) => (a.x === b.x ? a.y - b.y : a.x - b.x));

  const cross = (o: Point2D, a: Point2D, b: Point2D) =>
    (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);

  const lower: Point2D[] = [];
  for (const p of sorted) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) {
      lower.pop();
    }
    lower.push(p);
  }

  const upper: Point2D[] = [];
  for (let i = sorted.length - 1; i >= 0; i--) {
    const p = sorted[i];
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) {
      upper.pop();
    }
    upper.push(p);
  }

  upper.pop();
  lower.pop();
  return [...lower, ...upper];
}

function buildClosedSmoothPath(vertices: Point2D[]): string {
  const n = vertices.length;
  if (n < 3) return '';
  const mid = (a: Point2D, b: Point2D): Point2D => ({
    x: Number(((a.x + b.x) / 2).toFixed(1)),
    y: Number(((a.y + b.y) / 2).toFixed(1)),
  });

  const start = mid(vertices[n - 1], vertices[0]);
  const parts: string[] = [`M ${start.x} ${start.y}`];
  for (let i = 0; i < n; i++) {
    const curr = vertices[i];
    const next = vertices[(i + 1) % n];
    const m = mid(curr, next);
    parts.push(`Q ${curr.x.toFixed(1)} ${curr.y.toFixed(1)} ${m.x} ${m.y}`);
  }
  parts.push('Z');
  return parts.join(' ');
}

/**
 * Generates an organic, buffered territory polygon around 1, 2, or N worlds.
 */
export function buildBufferedTerritoryPath(
  points: Point2D[],
  padRadius: number
): { pathD: string; centroid: Point2D } {
  if (points.length === 0) {
    return { pathD: '', centroid: { x: 521, y: 274 } };
  }

  const clampPt = (p: Point2D): Point2D => ({
    x: Number(clamp(p.x, 22, 978).toFixed(1)),
    y: Number(clamp(p.y, 20, 540).toFixed(1)),
  });

  if (points.length === 1) {
    const c = points[0];
    const ring: Point2D[] = [];
    const sides = 8;
    for (let i = 0; i < sides; i++) {
      const angle = (i / sides) * Math.PI * 2;
      const rx = padRadius * 1.12;
      const ry = padRadius * 0.88;
      ring.push(
        clampPt({
          x: c.x + Math.cos(angle) * rx,
          y: c.y + Math.sin(angle) * ry,
        })
      );
    }
    return { pathD: buildClosedSmoothPath(ring), centroid: c };
  }

  if (points.length === 2) {
    const [a, b] = points;
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.max(1, Math.hypot(dx, dy));
    const ux = dx / len;
    const uy = dy / len;
    const nx = -uy;
    const ny = ux;
    const r = padRadius;
    const ring: Point2D[] = [
      clampPt({ x: a.x - ux * r, y: a.y - uy * r }),
      clampPt({ x: a.x + nx * r, y: a.y + ny * r }),
      clampPt({ x: b.x + nx * r, y: b.y + ny * r }),
      clampPt({ x: b.x + ux * r, y: b.y + uy * r }),
      clampPt({ x: b.x - nx * r, y: b.y - ny * r }),
      clampPt({ x: a.x - nx * r, y: a.y - ny * r }),
    ];
    return {
      pathD: buildClosedSmoothPath(ring),
      centroid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 },
    };
  }

  const hull = computeConvexHull(points);
  const cx = hull.reduce((sum, p) => sum + p.x, 0) / hull.length;
  const cy = hull.reduce((sum, p) => sum + p.y, 0) / hull.length;

  const expanded: Point2D[] = [];
  for (let i = 0; i < hull.length; i++) {
    const p = hull[i];
    const next = hull[(i + 1) % hull.length];
    const vx = p.x - cx;
    const vy = p.y - cy;
    const vLen = Math.max(1, Math.hypot(vx, vy));
    expanded.push(
      clampPt({
        x: p.x + (vx / vLen) * padRadius,
        y: p.y + (vy / vLen) * padRadius,
      })
    );

    // Add gentle outward mid-edge control point for longer borders so hulls look organic
    const edgeLen = Math.hypot(next.x - p.x, next.y - p.y);
    if (edgeLen > 120) {
      const mx = (p.x + next.x) / 2;
      const my = (p.y + next.y) / 2;
      const mvx = mx - cx;
      const mvy = my - cy;
      const mLen = Math.max(1, Math.hypot(mvx, mvy));
      expanded.push(
        clampPt({
          x: mx + (mvx / mLen) * (padRadius * 0.72),
          y: my + (mvy / mLen) * (padRadius * 0.72),
        })
      );
    }
  }

  return {
    pathD: buildClosedSmoothPath(expanded),
    centroid: { x: Number(cx.toFixed(1)), y: Number(cy.toFixed(1)) },
  };
}

/**
 * Groups a faction's planets into coherent spatial pockets so distant Rebel cells or
 * Rim enclaves don't stretch a single hull across hostile Core sectors.
 */
function clusterFactionWorlds<T extends { x: number; y: number }>(
  items: T[],
  maxLinkDist: number
): T[][] {
  const visited = new Set<number>();
  const clusters: T[][] = [];

  for (let i = 0; i < items.length; i++) {
    if (visited.has(i)) continue;
    const queue = [i];
    visited.add(i);
    const group: T[] = [];

    while (queue.length > 0) {
      const idx = queue.shift()!;
      group.push(items[idx]);
      for (let j = 0; j < items.length; j++) {
        if (visited.has(j)) continue;
        const dist = Math.hypot(items[idx].x - items[j].x, items[idx].y - items[j].y);
        if (dist <= maxLinkDist) {
          visited.add(j);
          queue.push(j);
        }
      }
    }
    clusters.push(group);
  }

  return clusters.sort((a, b) => b.length - a.length);
}

function areFactionsHostile(
  factionA: string,
  factionB: string,
  catalog: GameCatalog,
  diplomaticPacts?: Record<string, string>
): boolean {
  if (factionA === factionB) return false;
  if (factionA === 'independent_civilian' || factionB === 'independent_civilian') return false;

  if (diplomaticPacts?.[factionA] === 'war' || diplomaticPacts?.[factionB] === 'war') {
    return true;
  }

  for (const [a, b] of GALACTIC_CARTOGRAPHY.hostilePairs) {
    if ((a === factionA && b === factionB) || (a === factionB && b === factionA)) {
      return true;
    }
  }

  const facA = getFactionById(catalog, factionA);
  const facB = getFactionById(catalog, factionB);
  if (facA?.rivals?.includes(factionB) || facB?.rivals?.includes(factionA)) {
    return true;
  }
  return false;
}

/**
 * Builds the complete live territory polygon and animated front-line snapshot
 * from current era, planet control overrides, active sieges, faction power balance,
 * and enacted sovereignty decrees.
 */
export function computeGalacticCartographySnapshot(
  state: CharacterState,
  catalog: GameCatalog,
  entries: QuickTravelPlanetEntry[]
): GalacticCartographySnapshot {
  const galacticState = ensureGalacticTimelineState(state, catalog);
  const overrides = galacticState.planetControlOverrides ?? {};
  const powerBalance = galacticState.factionPowerBalance ?? {};
  const activeSieges = state.activeSieges ?? [];
  const activeDecrees = galacticState.activeGalacticDecrees ?? [];

  const entryById = new Map<string, QuickTravelPlanetEntry>();
  for (const e of entries) {
    entryById.set(e.planet.id, e);
  }

  // Build hyperlane adjacency lookup for front-line corridor detection
  const hyperlaneNeighbors = new Set<string>();
  const addLink = (a: string, b: string) => {
    const key = a < b ? `${a}|${b}` : `${b}|${a}`;
    hyperlaneNeighbors.add(key);
  };
  for (const lane of GALACTIC_CARTOGRAPHY.namedHyperlanes) {
    for (let i = 0; i < lane.planets.length - 1; i++) {
      addLink(lane.planets[i], lane.planets[i + 1]);
    }
  }
  for (const [a, b] of GALACTIC_CARTOGRAPHY.regionalSpurs) {
    addLink(a, b);
  }

  const territories: GalacticTerritoryPolygon[] = [];
  const enclaveNameByPlanetId = new Map<string, string>();
  const activeEnclaveNames: string[] = [];
  const enclaveFactionIds = new Set<string>();

  // 1. Canonical Autonomous Enclaves (Hutt Space, Corporate Sector, Chiss Ascendancy, Mandalorian Space)
  for (const enclave of GALACTIC_CARTOGRAPHY.autonomousEnclaves) {
    const controlledEntries = entries.filter((e) => e.controllerId === enclave.factionId);
    const eraActive = enclave.activeEras.includes(state.eraId);
    if (!eraActive && controlledEntries.length === 0) continue;

    enclaveFactionIds.add(enclave.factionId);
    const pointMap = new Map<string, { id: string; x: number; y: number }>();

    // Always include live worlds owned by this enclave faction
    for (const e of controlledEntries) {
      pointMap.set(e.planet.id, {
        id: e.planet.id,
        x: e.planet.mapX ?? GALACTIC_CARTOGRAPHY.grid.coreCenterX,
        y: e.planet.mapY ?? GALACTIC_CARTOGRAPHY.grid.coreCenterY,
      });
    }

    // Include canonical enclave seed worlds when enclave is active in the era
    // (so Hutt Space & Corporate Sector always display their authentic geographic footprint)
    if (eraActive) {
      for (const seedId of enclave.seedPlanetIds) {
        const seedEntry = entryById.get(seedId);
        if (seedEntry && !pointMap.has(seedId)) {
          // Only include seed world if it hasn't been explicitly annexed by another player override
          if (!overrides[seedId] || overrides[seedId] === enclave.factionId) {
            pointMap.set(seedId, {
              id: seedId,
              x: seedEntry.planet.mapX ?? GALACTIC_CARTOGRAPHY.grid.coreCenterX,
              y: seedEntry.planet.mapY ?? GALACTIC_CARTOGRAPHY.grid.coreCenterY,
            });
          }
        }
      }
    }

    const pts = Array.from(pointMap.values());
    if (pts.length === 0) {
      const anchor = gridCoordToSvgPoint(enclave.anchorGrid);
      pts.push({ id: enclave.id, x: anchor.x, y: anchor.y });
    }

    const clusters = clusterFactionWorlds(pts, 210);
    activeEnclaveNames.push(enclave.name);

    clusters.forEach((cluster, idx) => {
      const { pathD, centroid } = buildBufferedTerritoryPath(
        cluster,
        cluster.length === 1 ? enclave.minRadius : Math.max(24, enclave.minRadius - 4)
      );
      const planetIds = cluster.map((p) => p.id);
      for (const pid of planetIds) {
        if (!enclaveNameByPlanetId.has(pid)) {
          enclaveNameByPlanetId.set(pid, enclave.name);
        }
      }

      territories.push({
        id: `${enclave.id}_${idx}`,
        factionId: enclave.factionId,
        name: enclave.name,
        shortName: enclave.shortName,
        kind: 'enclave',
        fillColor: enclave.fillColor,
        strokeColor: enclave.strokeColor,
        labelColor: enclave.labelColor,
        pathD,
        labelX: centroid.x,
        labelY: clamp(centroid.y - (cluster.length === 1 ? enclave.minRadius + 4 : 6), 44, 514),
        planetIds,
        worldCount: Math.max(controlledEntries.length, planetIds.length),
        isExpandedByOverride: planetIds.some((pid) => overrides[pid] === enclave.factionId),
        isPrimaryLabel: idx === 0,
      });
    });
  }

  // 2. Dynamic Galactic Government Territories (grouped from live effective planet controllers)
  const worldsByGov = new Map<string, Array<{ id: string; x: number; y: number }>>();
  for (const e of entries) {
    const fid = e.controllerId;
    if (fid === 'independent_civilian' || fid === 'bounty_hunters_guild') continue;
    if (enclaveFactionIds.has(fid)) continue;
    const list = worldsByGov.get(fid) ?? [];
    list.push({
      id: e.planet.id,
      x: e.planet.mapX ?? GALACTIC_CARTOGRAPHY.grid.coreCenterX,
      y: e.planet.mapY ?? GALACTIC_CARTOGRAPHY.grid.coreCenterY,
    });
    worldsByGov.set(fid, list);
  }

  for (const [factionId, worlds] of worldsByGov.entries()) {
    if (worlds.length === 0) continue;
    const style = GALACTIC_CARTOGRAPHY.governmentStyles[factionId];
    const fac = getFactionById(catalog, factionId);
    const fillColor = style?.fillColor ?? fac?.accentColor ?? '#64748B';
    const strokeColor = style?.strokeColor ?? fac?.accentColor ?? '#94A3B8';
    const labelColor = style?.labelColor ?? '#E2E8F0';
    const name = style?.name ?? fac?.name ?? factionId;
    const shortName = style?.shortName ?? (fac?.shortName ?? factionId).toUpperCase();

    // Dominant governments (>= 12 worlds) use wider linkage; rebel cells / smaller polities stay crisp local pockets
    const clusterThreshold = worlds.length >= 12 ? 225 : 175;
    const clusters = clusterFactionWorlds(worlds, clusterThreshold);

    // Slight radius swell based on faction hegemony + active decrees (live geopolitical pressure)
    const hegemony = powerBalance[factionId] ?? 50;
    const decreeBoost = activeDecrees.filter((d) => d.factionId === factionId).length * 2.5;
    const padRadius = clamp(24 + (hegemony - 50) * 0.14 + decreeBoost, 20, 34);

    clusters.forEach((cluster, idx) => {
      // Skip tiny 1-world scattered outposts unless this faction only holds 1 world or it's an annexed override
      const hasOverride = cluster.some((w) => overrides[w.id] === factionId);
      if (cluster.length === 1 && worlds.length > 3 && !hasOverride) return;

      const { pathD, centroid } = buildBufferedTerritoryPath(cluster, padRadius);
      territories.push({
        id: `gov_${factionId}_${idx}`,
        factionId,
        name,
        shortName,
        kind: 'government',
        fillColor,
        strokeColor,
        labelColor,
        pathD,
        labelX: centroid.x,
        labelY: clamp(centroid.y, 48, 512),
        planetIds: cluster.map((w) => w.id),
        worldCount: worlds.length,
        isExpandedByOverride: hasOverride,
        isPrimaryLabel: idx === 0,
      });
    });
  }

  // Sort territories so large galactic governments sit underneath smaller autonomous enclaves (Hutt Space, Corporate Sector)
  territories.sort((a, b) => {
    if (a.kind !== b.kind) return a.kind === 'government' ? -1 : 1;
    return b.planetIds.length - a.planetIds.length;
  });

  // 3. Dynamic Animated Contested Front-Line Borders
  const frontLines: GalacticFrontLineSegment[] = [];
  const frontLinePlanetIds = new Set<string>();
  const seenFrontPairs = new Set<string>();

  // 3a. Active Planetary Sieges always produce high-intensity siege front lines
  for (const siege of activeSieges) {
    const planetEntry = entryById.get(siege.planetId);
    if (!planetEntry || planetEntry.planet.mapX == null || planetEntry.planet.mapY == null) {
      continue;
    }
    const px = planetEntry.planet.mapX;
    const py = planetEntry.planet.mapY;
    const attackerName =
      getFactionById(catalog, siege.attackerFactionId)?.shortName ?? siege.attackerFactionId;
    const defenderName =
      getFactionById(catalog, siege.defenderFactionId)?.shortName ?? siege.defenderFactionId;

    // Oriented siege clash line spanning the contested orbital corridor
    frontLines.push({
      id: `front_siege_${siege.id}`,
      x1: Number((px - 22).toFixed(1)),
      y1: Number((py - 16).toFixed(1)),
      x2: Number((px + 22).toFixed(1)),
      y2: Number((py + 16).toFixed(1)),
      midX: px,
      midY: py,
      factionAId: siege.attackerFactionId,
      factionBId: siege.defenderFactionId,
      factionAName: attackerName,
      factionBName: defenderName,
      planetAId: siege.planetId,
      planetBId: siege.planetId,
      intensity: 'siege',
      label: `Siege of ${siege.planetName}: ${attackerName} (${siege.warfrontProgress}%) vs ${defenderName}`,
    });
    frontLinePlanetIds.add(siege.planetId);
  }

  // 3b. Opposing Faction Border Front Lines (bisector vectors between adjacent hostile worlds)
  const sortedEntries = [...entries].filter(
    (e) => e.planet.mapX != null && e.planet.mapY != null
  );

  for (let i = 0; i < sortedEntries.length; i++) {
    const a = sortedEntries[i];
    for (let j = i + 1; j < sortedEntries.length; j++) {
      const b = sortedEntries[j];
      if (
        !areFactionsHostile(
          a.controllerId,
          b.controllerId,
          catalog,
          galacticState.diplomaticPacts
        )
      ) {
        continue;
      }

      const ax = a.planet.mapX!;
      const ay = a.planet.mapY!;
      const bx = b.planet.mapX!;
      const by = b.planet.mapY!;
      const dist = Math.hypot(bx - ax, by - ay);
      const linkKey =
        a.planet.id < b.planet.id
          ? `${a.planet.id}|${b.planet.id}`
          : `${b.planet.id}|${a.planet.id}`;
      const isDirectLane = hyperlaneNeighbors.has(linkKey);

      const maxFrontDist = isDirectLane ? 215 : 138;
      if (dist > maxFrontDist || dist < 14) continue;

      // Deduplicate closely overlapping segments between the same planet pair
      if (seenFrontPairs.has(linkKey)) continue;
      seenFrontPairs.add(linkKey);

      // Shift front-line midpoint slightly based on live factionPowerBalance so warfront pushes move the line!
      const powA = powerBalance[a.controllerId] ?? 50;
      const powB = powerBalance[b.controllerId] ?? 50;
      const pushFactor = clamp(0.5 + (powA - powB) * 0.0025, 0.34, 0.66);

      const midX = ax + (bx - ax) * pushFactor;
      const midY = ay + (by - ay) * pushFactor;

      // Perpendicular border segment spanning between the two worlds
      const ux = (bx - ax) / dist;
      const uy = (by - ay) / dist;
      const nx = -uy;
      const ny = ux;
      const halfSpan = clamp(dist * 0.28, 18, 42);

      const involvesOverride = Boolean(overrides[a.planet.id] || overrides[b.planet.id]);
      const intensity: GalacticFrontLineSegment['intensity'] =
        involvesOverride || isDirectLane ? 'warfront' : 'skirmish';

      frontLines.push({
        id: `front_${a.planet.id}_${b.planet.id}`,
        x1: Number(clamp(midX - nx * halfSpan, 24, 976).toFixed(1)),
        y1: Number(clamp(midY - ny * halfSpan, 24, 536).toFixed(1)),
        x2: Number(clamp(midX + nx * halfSpan, 24, 976).toFixed(1)),
        y2: Number(clamp(midY + ny * halfSpan, 24, 536).toFixed(1)),
        midX: Number(midX.toFixed(1)),
        midY: Number(midY.toFixed(1)),
        factionAId: a.controllerId,
        factionBId: b.controllerId,
        factionAName: a.controllerName,
        factionBName: b.controllerName,
        planetAId: a.planet.id,
        planetBId: b.planet.id,
        intensity,
        label: `${a.controllerName} / ${b.controllerName} Front (${a.planet.name} – ${b.planet.name})`,
      });

      frontLinePlanetIds.add(a.planet.id);
      frontLinePlanetIds.add(b.planet.id);
    }
  }

  // Cap non-siege front lines to the 28 strongest/closest contested borders so map stays sharp and readable
  const siegeFronts = frontLines.filter((f) => f.intensity === 'siege');
  const borderFronts = frontLines
    .filter((f) => f.intensity !== 'siege')
    .sort((a, b) => {
      if (a.intensity !== b.intensity) return a.intensity === 'warfront' ? -1 : 1;
      return Math.hypot(b.x2 - b.x1, b.y2 - b.y1) - Math.hypot(a.x2 - a.x1, a.y2 - a.y1);
    })
    .slice(0, 28);

  const finalFrontLines = [...siegeFronts, ...borderFronts];

  return {
    territories,
    frontLines: finalFrontLines,
    frontLinePlanetIds,
    enclaveNameByPlanetId,
    activeEnclaveNames,
    contestedBordersCount: finalFrontLines.length,
    activeSiegesCount: activeSieges.length,
    flippedWorldsCount: Object.keys(overrides).length,
    activeDecreesCount: activeDecrees.length,
  };
}
