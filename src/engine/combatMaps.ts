import combatMapsJson from '../data/combat_maps.json';

// ============================================================================
// DATA-DRIVEN SPACE & GROUND COMBAT MAP VARIATIONS
// ============================================================================

export type GroundTerrainKind = 'normal' | 'vantage' | 'mist' | 'hazard';

export interface GroundMapCoverSpec {
  x: number;
  y: number;
  level: 'half' | 'full';
  label: string;
  hp: number;
}

export interface GroundMapTerrainZoneSpec {
  x: number;
  y: number;
  terrain: Exclude<GroundTerrainKind, 'normal'>;
  label: string;
}

export interface GroundMapPalette {
  bgTop: string;
  bgBottom: string;
  tileEven: string;
  tileOdd: string;
  gridLine: string;
  accent: string;
  coverFill: string;
  coverStroke: string;
}

export interface GroundCombatMapDef {
  id: string;
  name: string;
  biome: string;
  tagline: string;
  tacticalSummary: string;
  matchKeywords: string[];
  palette: GroundMapPalette;
  covers: GroundMapCoverSpec[];
  terrainZones: GroundMapTerrainZoneSpec[];
}

export type SpaceZoneKind = 'asteroid' | 'nebula' | 'relay' | 'debris' | 'gravity' | 'defense_pylon';

export interface SpaceMapZoneDef {
  id: string;
  kind: SpaceZoneKind;
  label: string;
  x: number;
  y: number;
  radius: number;
}

export interface SpaceMapPalette {
  bgTop: string;
  bgBottom: string;
  nebulaTint: string;
  accent: string;
}

export interface SpaceCombatMapDef {
  id: string;
  name: string;
  biome: string;
  tagline: string;
  tacticalSummary: string;
  matchKeywords: string[];
  palette: SpaceMapPalette;
  zones: SpaceMapZoneDef[];
}

interface CombatMapsCatalog {
  groundMaps: GroundCombatMapDef[];
  spaceMaps: SpaceCombatMapDef[];
}

const MAPS_CATALOG = combatMapsJson as CombatMapsCatalog;

export const GROUND_COMBAT_MAPS: GroundCombatMapDef[] = MAPS_CATALOG.groundMaps;
export const SPACE_COMBAT_MAPS: SpaceCombatMapDef[] = MAPS_CATALOG.spaceMaps;

function hashContext(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

export function getGroundCombatMapById(mapId?: string | null): GroundCombatMapDef {
  if (mapId) {
    const found = GROUND_COMBAT_MAPS.find((m) => m.id === mapId);
    if (found) return found;
  }
  return GROUND_COMBAT_MAPS[0];
}

export function getSpaceCombatMapById(mapId?: string | null): SpaceCombatMapDef {
  if (mapId) {
    const found = SPACE_COMBAT_MAPS.find((m) => m.id === mapId);
    if (found) return found;
  }
  return SPACE_COMBAT_MAPS[0];
}

/**
 * Automatically selects the best-matching Ground Tactical Map based on planet name,
 * location/theater title, or encounter mode, with deterministic fallback variety.
 */
export function selectAutoGroundCombatMap(context?: {
  planetName?: string | null;
  locationName?: string | null;
  scenarioTitle?: string | null;
  mode?: 'skirmish' | 'bounty' | 'ground_assault';
  seed?: string | number;
}): GroundCombatMapDef {
  const planetLower = (context?.planetName ?? '').toLowerCase();
  const secondaryLower = [
    context?.locationName ?? '',
    context?.scenarioTitle ?? '',
    context?.mode === 'bounty' ? 'bounty' : '',
  ]
    .join(' ')
    .toLowerCase();
  const haystack = `${planetLower} ${secondaryLower}`;

  let bestMap: GroundCombatMapDef | null = null;
  let bestScore = 0;
  for (const map of GROUND_COMBAT_MAPS) {
    let score = 0;
    for (const kw of map.matchKeywords) {
      if (planetLower && planetLower.includes(kw)) {
        score += 5;
      } else if (secondaryLower.includes(kw)) {
        score += kw.length >= 6 ? 3 : 2;
      }
    }
    if (score > bestScore) {
      bestScore = score;
      bestMap = map;
    }
  }
  if (bestMap) return bestMap;

  const seedText = `${haystack}|${context?.seed ?? 'default'}`;
  const idx = hashContext(seedText) % GROUND_COMBAT_MAPS.length;
  return GROUND_COMBAT_MAPS[idx] ?? GROUND_COMBAT_MAPS[0];
}

/**
 * Automatically selects the best-matching Space Fleet RTS Map based on planet name,
 * sector/location title, or scenario keywords.
 */
export function selectAutoSpaceCombatMap(context?: {
  planetName?: string | null;
  locationName?: string | null;
  scenarioTitle?: string | null;
  seed?: string | number;
}): SpaceCombatMapDef {
  const planetLower = (context?.planetName ?? '').toLowerCase();
  const secondaryLower = [
    context?.locationName ?? '',
    context?.scenarioTitle ?? '',
  ]
    .join(' ')
    .toLowerCase();
  const haystack = `${planetLower} ${secondaryLower}`;

  let bestMap: SpaceCombatMapDef | null = null;
  let bestScore = 0;
  for (const map of SPACE_COMBAT_MAPS) {
    let score = 0;
    for (const kw of map.matchKeywords) {
      if (planetLower && planetLower.includes(kw)) {
        score += 5;
      } else if (secondaryLower.includes(kw)) {
        score += kw.length >= 6 ? 3 : 2;
      }
    }
    if (score > bestScore) {
      bestScore = score;
      bestMap = map;
    }
  }
  if (bestMap) return bestMap;

  const seedText = `${haystack}|${context?.seed ?? 'default'}`;
  const idx = hashContext(seedText) % SPACE_COMBAT_MAPS.length;
  return SPACE_COMBAT_MAPS[idx] ?? SPACE_COMBAT_MAPS[0];
}

/**
 * Cycles cleanly to the next Ground Combat Map variation when the player taps Reroll Map.
 */
export function rerollGroundCombatMap(currentMapId: string): GroundCombatMapDef {
  const idx = GROUND_COMBAT_MAPS.findIndex((m) => m.id === currentMapId);
  const nextIdx = idx < 0 ? 0 : (idx + 1) % GROUND_COMBAT_MAPS.length;
  return GROUND_COMBAT_MAPS[nextIdx] ?? GROUND_COMBAT_MAPS[0];
}

/**
 * Cycles cleanly to the next Space Combat Map variation when the player taps Reroll Map.
 */
export function rerollSpaceCombatMap(currentMapId: string): SpaceCombatMapDef {
  const idx = SPACE_COMBAT_MAPS.findIndex((m) => m.id === currentMapId);
  const nextIdx = idx < 0 ? 0 : (idx + 1) % SPACE_COMBAT_MAPS.length;
  return SPACE_COMBAT_MAPS[nextIdx] ?? SPACE_COMBAT_MAPS[0];
}
