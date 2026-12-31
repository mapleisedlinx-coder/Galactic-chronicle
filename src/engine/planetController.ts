import type {PlanetData} from './types';
export function resolvePlanetFactionController(
  planet: PlanetData,
  eraId: string,
  overrides: Record<string, string> | undefined,
  fallback = 'independent_civilian'
): string {
  return (
    overrides?.[planet.id] ??
    planet.controlling_faction_by_era?.[eraId] ??
    fallback
  );
}
