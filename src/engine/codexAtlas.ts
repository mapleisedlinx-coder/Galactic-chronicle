import { getAllLoreEntries } from './loreQueries';
import { getFactionById } from './catalogIndex';
import { getQuickTravelSummary } from './simulation/travel';
import {
  buildCurvedHyperlaneArc,
  CORE_CENTER_X,
  CORE_CENTER_Y,
} from './galaxyMapViewport';
import {
  computeGalacticCartographySnapshot,
  GALACTIC_CARTOGRAPHY,
  type GalacticCartographySnapshot,
} from './galaxyTerritories';
import type {
  CharacterState,
  GameCatalog,
  LoreEntry,
  PlanetData,
  QuickTravelPlanetEntry,
  TravelLogRecord,
} from './types';

export type CodexAtlasMode = 'combined' | 'travel_history' | 'planetary_control';

export type CodexAtlasFilter =
  | 'all'
  | 'visited'
  | 'your_faction'
  | 'contested'
  | 'flipped'
  | 'core'
  | 'mid'
  | 'outer'
  | 'unknown';

export type PlanetControlStatusKind =
  | 'besieged'
  | 'player_annexed'
  | 'flipped_rival'
  | 'front_line'
  | 'player_faction'
  | 'canon_rule';

export interface CodexTravelWaypoint {
  stepIndex: number;
  planetId: string;
  planetName: string;
  region: string;
  gridCoord: string;
  mapX: number;
  mapY: number;
  year: number;
  age: number;
  eraId: string;
  mode: TravelLogRecord['mode'];
  controllerId: string;
  controllerName: string;
  isCurrent: boolean;
  isBirthworld: boolean;
}

export interface CodexTravelLeg {
  id: string;
  stepIndex: number;
  fromPlanetId: string;
  toPlanetId: string;
  fromName: string;
  toName: string;
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  pathD: string;
  year: number;
  age: number;
  mode: TravelLogRecord['mode'];
}

export interface CodexPlanetRecord {
  planet: PlanetData;
  loreEntry: LoreEntry | null;
  mapX: number;
  mapY: number;
  isHomeBase: boolean;
  isBirthworld: boolean;
  visited: boolean;
  visitCount: number;
  firstVisitedYear: number | null;
  lastVisitedYear: number | null;
  visitStepIndices: number[];
  controllerId: string;
  controllerName: string;
  controllerShortName: string;
  controllerColor: string;
  eraDefaultControllerId: string;
  eraDefaultControllerName: string;
  isPlayerFactionControlled: boolean;
  isConqueredByPlayer: boolean;
  isFlippedFromCanon: boolean;
  isActiveSiege: boolean;
  siegeProgressPct: number | null;
  siegeAttackerName: string | null;
  siegeDefenderName: string | null;
  isFrontLine: boolean;
  hasSpyMole: boolean;
  controlStatusKind: PlanetControlStatusKind;
  controlStatusLabel: string;
  quickTravelEntry: QuickTravelPlanetEntry;
}

export interface CodexFactionControlTally {
  factionId: string;
  name: string;
  shortName: string;
  color: string;
  controlledCount: number;
  canonCount: number;
  deltaFromCanon: number;
  pctOfGalaxy: number;
  isPlayerFaction: boolean;
}

export interface CodexAtlasSnapshot {
  records: CodexPlanetRecord[];
  recordByPlanetId: Map<string, CodexPlanetRecord>;
  travelWaypoints: CodexTravelWaypoint[];
  travelLegs: CodexTravelLeg[];
  cartography: GalacticCartographySnapshot;
  factionTallies: CodexFactionControlTally[];
  totalPlanets: number;
  visitedCount: number;
  visitedPct: number;
  regionsVisitedCount: number;
  playerFactionWorldCount: number;
  conqueredCount: number;
  flippedCount: number;
  contestedCount: number;
  activeSiegesCount: number;
  molesCount: number;
}

export function resolvePlanetControlColor(
  factionId: string,
  catalog: GameCatalog
): string {
  const govStyle = GALACTIC_CARTOGRAPHY.governmentStyles[factionId];
  if (govStyle?.strokeColor) return govStyle.strokeColor;
  const enclave = GALACTIC_CARTOGRAPHY.autonomousEnclaves.find(
    (e) => e.factionId === factionId
  );
  if (enclave?.strokeColor) return enclave.strokeColor;
  const fac = getFactionById(catalog, factionId);
  return fac?.accentColor ?? '#64748B';
}

function findPrimaryWorldLore(
  planetId: string,
  worldLoreEntries: LoreEntry[]
): LoreEntry | null {
  const exact = worldLoreEntries.find(
    (entry) =>
      entry.category === 'worlds' &&
      (entry.planetIds?.length ?? 0) === 1 &&
      entry.planetIds?.[0] === planetId
  );
  if (exact) return exact;
  return (
    worldLoreEntries.find(
      (entry) =>
        entry.category === 'worlds' && (entry.planetIds ?? []).includes(planetId)
    ) ??
    worldLoreEntries.find((entry) => (entry.planetIds ?? []).includes(planetId)) ??
    null
  );
}

/**
 * Builds the unified 178-world Codex Atlas snapshot uniting live character travel history,
 * faction territorial control, canon flips, sieges, spy moles, and Lore Codex dossiers.
 */
export function buildCodexAtlasSnapshot(
  state: CharacterState,
  catalog: GameCatalog
): CodexAtlasSnapshot {
  const summary = getQuickTravelSummary(state, catalog);
  const cartography = computeGalacticCartographySnapshot(
    state,
    catalog,
    summary.entries
  );
  const activeSieges = state.activeSieges ?? [];
  const siegeByPlanetId = new Map(activeSieges.map((s) => [s.planetId, s]));
  const conqueredSet = new Set(state.sagaExpansion?.conqueredPlanetIds ?? []);
  const plantedMolesSet = new Set(
    state.expansionState?.proxyEspionage?.plantedMoles ?? []
  );
  const allLore = getAllLoreEntries(catalog);
  const worldLoreEntries = allLore.filter(
    (entry) => entry.category === 'worlds' || (entry.planetIds?.length ?? 0) > 0
  );

  // Build chronological travel trail combining travelHistory + visitedPlanetIds fallback
  const planetById = new Map(catalog.planets.map((p) => [p.id, p]));
  const rawTrail: TravelLogRecord[] = [
    ...(state.expansionState?.travelHistory ?? []),
  ];

  const seenInTrail = new Set(rawTrail.map((t) => t.planetId));
  const birthId = state.birthPlanetId || state.currentPlanetId;
  if (birthId && !seenInTrail.has(birthId)) {
    rawTrail.unshift({
      planetId: birthId,
      fromPlanetId: null,
      year: state.currentYear - state.age,
      age: 0,
      eraId: state.eraId,
      mode: 'birth',
      controllerId:
        planetById.get(birthId)?.controlling_faction_by_era?.[state.eraId] ?? state.galacticState?.activeAlternateEra?.rulingFactionId ??
        state.factionId,
    });
    seenInTrail.add(birthId);
  }

  for (const pid of state.expansionState?.visitedPlanetIds ?? []) {
    if (!seenInTrail.has(pid) && planetById.has(pid)) {
      rawTrail.push({
        planetId: pid,
        fromPlanetId: rawTrail[rawTrail.length - 1]?.planetId ?? null,
        year: state.currentYear,
        age: state.age,
        eraId: state.eraId,
        mode: pid === state.currentPlanetId ? 'stationed' : 'ship',
        controllerId:
          state.galacticState?.planetControlOverrides?.[pid] ??
          planetById.get(pid)?.controlling_faction_by_era?.[state.eraId] ?? state.galacticState?.activeAlternateEra?.rulingFactionId ??
          'independent_civilian',
      });
      seenInTrail.add(pid);
    }
  }

  if (
    state.currentPlanetId &&
    !seenInTrail.has(state.currentPlanetId) &&
    planetById.has(state.currentPlanetId)
  ) {
    rawTrail.push({
      planetId: state.currentPlanetId,
      fromPlanetId: rawTrail[rawTrail.length - 1]?.planetId ?? null,
      year: state.currentYear,
      age: state.age,
      eraId: state.eraId,
      mode: 'stationed',
      controllerId:
        state.galacticState?.planetControlOverrides?.[state.currentPlanetId] ??
        planetById.get(state.currentPlanetId)?.controlling_faction_by_era?.[state.eraId] ?? state.galacticState?.activeAlternateEra?.rulingFactionId ??
        state.factionId,
    });
  }

  // Collapse identical back-to-back stops while keeping distinct legs
  const dedupedTrail: TravelLogRecord[] = [];
  for (const stop of rawTrail) {
    if (!planetById.has(stop.planetId)) continue;
    const prev = dedupedTrail[dedupedTrail.length - 1];
    if (prev && prev.planetId === stop.planetId && prev.mode === stop.mode) {
      continue;
    }
    if (prev && prev.planetId === stop.planetId) {
      continue;
    }
    dedupedTrail.push(stop);
  }

  const visitStatsByPlanet = new Map<
    string,
    {
      count: number;
      firstYear: number;
      lastYear: number;
      steps: number[];
    }
  >();

  const travelWaypoints: CodexTravelWaypoint[] = dedupedTrail.map((stop, idx) => {
    const stepIndex = idx + 1;
    const planet = planetById.get(stop.planetId)!;
    const prevStats = visitStatsByPlanet.get(stop.planetId);
    if (!prevStats) {
      visitStatsByPlanet.set(stop.planetId, {
        count: 1,
        firstYear: stop.year,
        lastYear: stop.year,
        steps: [stepIndex],
      });
    } else {
      prevStats.count += 1;
      prevStats.lastYear = stop.year;
      prevStats.steps.push(stepIndex);
    }
    const ctrlName =
      getFactionById(catalog, stop.controllerId)?.shortName ?? stop.controllerId;
    return {
      stepIndex,
      planetId: planet.id,
      planetName: planet.name,
      region: planet.region,
      gridCoord: planet.gridCoord ?? 'L-9',
      mapX: planet.mapX ?? CORE_CENTER_X,
      mapY: planet.mapY ?? CORE_CENTER_Y,
      year: stop.year,
      age: stop.age,
      eraId: stop.eraId,
      mode: stop.mode,
      controllerId: stop.controllerId,
      controllerName: ctrlName,
      isCurrent:
        idx === dedupedTrail.length - 1 && planet.id === state.currentPlanetId,
      isBirthworld: planet.id === state.birthPlanetId,
    };
  });

  const travelLegs: CodexTravelLeg[] = [];
  for (let i = 1; i < travelWaypoints.length; i++) {
    const from = travelWaypoints[i - 1];
    const to = travelWaypoints[i];
    if (from.planetId === to.planetId) continue;
    travelLegs.push({
      id: `codex_leg_${i}_${from.planetId}_${to.planetId}`,
      stepIndex: to.stepIndex,
      fromPlanetId: from.planetId,
      toPlanetId: to.planetId,
      fromName: from.planetName,
      toName: to.planetName,
      fromX: from.mapX,
      fromY: from.mapY,
      toX: to.mapX,
      toY: to.mapY,
      pathD: buildCurvedHyperlaneArc(from.mapX, from.mapY, to.mapX, to.mapY),
      year: to.year,
      age: to.age,
      mode: to.mode,
    });
  }

  const controlledCounts = new Map<string, number>();
  const canonCounts = new Map<string, number>();
  const visitedRegions = new Set<string>();

  let visitedCount = 0;
  let playerFactionWorldCount = 0;
  let conqueredCount = 0;
  let flippedCount = 0;
  let contestedCount = 0;
  let molesCount = 0;

  const recordByPlanetId = new Map<string, CodexPlanetRecord>();
  const records: CodexPlanetRecord[] = summary.entries.map((entry) => {
    const planet = entry.planet;
    const mapX = planet.mapX ?? CORE_CENTER_X;
    const mapY = planet.mapY ?? CORE_CENTER_Y;
    const visitInfo = visitStatsByPlanet.get(planet.id);
    const isVisited = Boolean(
      visitInfo ||
        entry.isHomeBase ||
        planet.id === state.birthPlanetId ||
        state.expansionState?.visitedPlanetIds?.includes(planet.id)
    );
    if (isVisited) {
      visitedCount += 1;
      visitedRegions.add(planet.region);
    }

    const controllerId = entry.controllerId;
    const controllerFac = getFactionById(catalog, controllerId);
    const controllerName = controllerFac?.name ?? entry.controllerName;
    const controllerShortName = controllerFac?.shortName ?? entry.controllerName;
    const controllerColor = resolvePlanetControlColor(controllerId, catalog);

    const eraDefaultControllerId =
      planet.controlling_faction_by_era?.[state.eraId] ??
      state.galacticState?.activeAlternateEra?.rulingFactionId ??
      'independent_civilian';
    const eraDefaultFac = getFactionById(catalog, eraDefaultControllerId);
    const eraDefaultControllerName =
      eraDefaultFac?.shortName ?? eraDefaultControllerId;

    controlledCounts.set(
      controllerId,
      (controlledCounts.get(controllerId) ?? 0) + 1
    );
    canonCounts.set(
      eraDefaultControllerId,
      (canonCounts.get(eraDefaultControllerId) ?? 0) + 1
    );

    const isPlayerFactionControlled = controllerId === state.factionId;
    const isConqueredByPlayer = conqueredSet.has(planet.id);
    const isFlippedFromCanon = controllerId !== eraDefaultControllerId;
    const siege = siegeByPlanetId.get(planet.id);
    const isActiveSiege = Boolean(siege);
    const isFrontLine = cartography.frontLinePlanetIds.has(planet.id);
    const hasSpyMole = plantedMolesSet.has(planet.id);

    if (isPlayerFactionControlled) playerFactionWorldCount += 1;
    if (isConqueredByPlayer) conqueredCount += 1;
    if (isFlippedFromCanon) flippedCount += 1;
    if (isActiveSiege || isFrontLine) contestedCount += 1;
    if (hasSpyMole) molesCount += 1;

    let controlStatusKind: PlanetControlStatusKind = 'canon_rule';
    let controlStatusLabel = `${controllerShortName} Control`;

    if (siege) {
      controlStatusKind = 'besieged';
      controlStatusLabel = `Under Siege (${siege.warfrontProgress}%)`;
    } else if (isConqueredByPlayer) {
      controlStatusKind = 'player_annexed';
      controlStatusLabel = `Annexed (${controllerShortName})`;
    } else if (isFlippedFromCanon) {
      controlStatusKind = 'flipped_rival';
      controlStatusLabel = `Flipped to ${controllerShortName}`;
    } else if (isFrontLine) {
      controlStatusKind = 'front_line';
      controlStatusLabel = `Front Line · ${controllerShortName}`;
    } else if (isPlayerFactionControlled) {
      controlStatusKind = 'player_faction';
      controlStatusLabel = `Allied · ${controllerShortName}`;
    }

    const rec: CodexPlanetRecord = {
      planet,
      loreEntry: findPrimaryWorldLore(planet.id, worldLoreEntries),
      mapX,
      mapY,
      isHomeBase: entry.isHomeBase,
      isBirthworld: planet.id === state.birthPlanetId,
      visited: isVisited,
      visitCount: visitInfo?.count ?? (isVisited ? 1 : 0),
      firstVisitedYear: visitInfo?.firstYear ?? null,
      lastVisitedYear: visitInfo?.lastYear ?? null,
      visitStepIndices: visitInfo?.steps ?? [],
      controllerId,
      controllerName,
      controllerShortName,
      controllerColor,
      eraDefaultControllerId,
      eraDefaultControllerName,
      isPlayerFactionControlled,
      isConqueredByPlayer,
      isFlippedFromCanon,
      isActiveSiege,
      siegeProgressPct: siege?.warfrontProgress ?? null,
      siegeAttackerName: siege
        ? getFactionById(catalog, siege.attackerFactionId)?.shortName ??
          siege.attackerFactionId
        : null,
      siegeDefenderName: siege
        ? getFactionById(catalog, siege.defenderFactionId)?.shortName ??
          siege.defenderFactionId
        : null,
      isFrontLine,
      hasSpyMole,
      controlStatusKind,
      controlStatusLabel,
      quickTravelEntry: entry,
    };
    recordByPlanetId.set(planet.id, rec);
    return rec;
  });

  const allFactionIds = new Set<string>([
    ...controlledCounts.keys(),
    ...canonCounts.keys(),
  ]);
  const totalPlanets = Math.max(1, records.length);

  const factionTallies: CodexFactionControlTally[] = Array.from(allFactionIds)
    .map((factionId) => {
      const controlledCount = controlledCounts.get(factionId) ?? 0;
      const canonCount = canonCounts.get(factionId) ?? 0;
      const fac = getFactionById(catalog, factionId);
      const govStyle = GALACTIC_CARTOGRAPHY.governmentStyles[factionId];
      return {
        factionId,
        name: govStyle?.name ?? fac?.name ?? factionId,
        shortName: fac?.shortName ?? govStyle?.shortName ?? factionId,
        color: resolvePlanetControlColor(factionId, catalog),
        controlledCount,
        canonCount,
        deltaFromCanon: controlledCount - canonCount,
        pctOfGalaxy: Math.round((controlledCount / totalPlanets) * 100),
        isPlayerFaction: factionId === state.factionId,
      };
    })
    .filter((t) => t.controlledCount > 0 || t.canonCount > 0)
    .sort((a, b) => b.controlledCount - a.controlledCount);

  return {
    records,
    recordByPlanetId,
    travelWaypoints,
    travelLegs,
    cartography,
    factionTallies,
    totalPlanets: records.length,
    visitedCount,
    visitedPct: Math.round((visitedCount / totalPlanets) * 100),
    regionsVisitedCount: visitedRegions.size,
    playerFactionWorldCount,
    conqueredCount,
    flippedCount,
    contestedCount,
    activeSiegesCount: activeSieges.length,
    molesCount,
  };
}

export function matchesCodexAtlasFilter(
  record: CodexPlanetRecord,
  filter: CodexAtlasFilter
): boolean {
  if (filter === 'all') return true;
  if (filter === 'visited') return record.visited;
  if (filter === 'your_faction') return record.isPlayerFactionControlled;
  if (filter === 'contested') {
    return record.isActiveSiege || record.isFrontLine;
  }
  if (filter === 'flipped') {
    return record.isFlippedFromCanon || record.isConqueredByPlayer;
  }
  const region = record.planet.region.toLowerCase();
  if (filter === 'core') {
    return (
      region.includes('deep core') ||
      region.includes('core') ||
      region.includes('colonies') ||
      region.includes('inner rim')
    );
  }
  if (filter === 'mid') {
    return region.includes('mid rim') || region.includes('expansion');
  }
  if (filter === 'outer') {
    return region.includes('outer rim') || region.includes('wild space');
  }
  if (filter === 'unknown') {
    return region.includes('unknown');
  }
  return true;
}

export function searchCodexAtlasRecords(
  records: CodexPlanetRecord[],
  query: string
): CodexPlanetRecord[] {
  const norm = query.trim().toLowerCase();
  if (!norm) return [];
  return records
    .filter(
      (r) =>
        r.planet.name.toLowerCase().includes(norm) ||
        r.planet.region.toLowerCase().includes(norm) ||
        (r.planet.gridCoord ?? '').toLowerCase().includes(norm) ||
        r.controllerName.toLowerCase().includes(norm) ||
        r.controllerShortName.toLowerCase().includes(norm) ||
        r.controlStatusLabel.toLowerCase().includes(norm) ||
        (r.loreEntry?.title.toLowerCase().includes(norm) ?? false)
    )
    .sort((a, b) => {
      const aStarts = a.planet.name.toLowerCase().startsWith(norm) ? 0 : 1;
      const bStarts = b.planet.name.toLowerCase().startsWith(norm) ? 0 : 1;
      if (aStarts !== bStarts) return aStarts - bStarts;
      return a.planet.name.localeCompare(b.planet.name);
    });
}
