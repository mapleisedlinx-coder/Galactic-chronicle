import originsData from '../data/origins.json';
import type {
  CharacterOriginId,
  FactionData,
  OriginCategoryDef,
  OriginCategoryId,
  OriginTraitDef,
} from './types';

interface RawOriginsCatalog {
  categories: OriginCategoryDef[];
  origins: OriginTraitDef[];
}

const catalogData = originsData as unknown as RawOriginsCatalog;

export const ORIGIN_CATEGORIES: readonly OriginCategoryDef[] = catalogData.categories;

export const ORIGIN_TRAITS: readonly OriginTraitDef[] = catalogData.origins;

export const ALL_ORIGIN_IDS: readonly CharacterOriginId[] = ORIGIN_TRAITS.map((o) => o.id);

export function getOriginCategories(): OriginCategoryDef[] {
  return [...ORIGIN_CATEGORIES];
}

export function getOriginTraits(category?: OriginCategoryId | 'all'): OriginTraitDef[] {
  if (!category || category === 'all') {
    return [...ORIGIN_TRAITS];
  }
  return ORIGIN_TRAITS.filter((o) => o.category === category);
}

export function getOriginTraitById(originId?: CharacterOriginId | string | null): OriginTraitDef {
  return ORIGIN_TRAITS.find((o) => o.id === originId) ?? ORIGIN_TRAITS[0];
}

export function resolveOriginEraFlavor(origin: OriginTraitDef, eraId?: string | null): string {
  if (eraId && origin.eraFlavor && origin.eraFlavor[eraId]) {
    return origin.eraFlavor[eraId] as string;
  }
  return origin.defaultEraFlavor || origin.tagline;
}

export interface OriginActiveRepBonus {
  factionId: string;
  factionName: string;
  factionShortName: string;
  delta: number;
}

export function resolveOriginActiveRepDeltas(
  origin: OriginTraitDef,
  activeFactions: readonly FactionData[]
): OriginActiveRepBonus[] {
  const deltas = origin.startingRepDeltas ?? {};
  const results: OriginActiveRepBonus[] = [];
  for (const fac of activeFactions) {
    const delta = deltas[fac.id];
    if (typeof delta === 'number' && delta !== 0) {
      results.push({
        factionId: fac.id,
        factionName: fac.name,
        factionShortName: fac.shortName || fac.name,
        delta,
      });
    }
  }
  return results.sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta));
}
