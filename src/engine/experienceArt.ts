import catalog from '../data/experience_art_catalog.json';
import type { MinigameType } from './types';

export const activityArtCatalog = catalog.activities;
const activityArt = new Map(activityArtCatalog.flatMap(entry => [entry.id, ...entry.aliases].map(id => [id, entry] as const)));
export const activityArtFor = (id?: string | null) => id ? activityArt.get(id) : undefined;
export const arcadeArt = (type: MinigameType): string => catalog.arcade[type];
