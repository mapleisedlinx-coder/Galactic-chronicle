import type { CharacterOriginId, GameCatalog } from './types';
import { getActiveFactionsForEra } from './engine';

export type ForceSensitivityMode = 'random' | 'yes' | 'no';

export interface CharacterCreatorSetup {
  eraId: string;
  startingYear: number;
  name: string;
  speciesId: string;
  factionId: string;
  forceMode: ForceSensitivityMode;
  originId: CharacterOriginId;
}

export const RANDOM_FIRST_NAMES = [
  'Kaelen', 'Talia', 'Renn', 'Jaro', 'Sora', 'Varek', 'Nadia', 'Corran', 'Lyra', 'Dax',
  'Maren', 'Bram', 'Cal', 'Ahsoka', 'Cassian', 'Sabine', 'Ezra', 'Orson', 'Merrin', 'Zayne',
  'Bastila', 'Canderous', 'Kira', 'Torian', 'Avar', 'Elzar', 'Iden', 'Wedge',
] as const;

export const RANDOM_LAST_NAMES = [
  'Vey', 'Ordo', 'Sol', 'Dorn', 'Vos', 'Kestrel', 'Nall', 'Tal', 'Rendar', 'Lind',
  'Kryze', 'Halcyon', 'Carrick', 'Shan', 'Wren', 'Bridger', 'Andor', 'Versio', 'Antilles',
  'Kriss', 'Mann', 'Kestis', 'Syndulla', 'Fett', 'Valorum', 'Tarkin',
] as const;

const FORCE_MODES: readonly ForceSensitivityMode[] = ['random', 'yes', 'no'];

const ORIGIN_IDS: readonly CharacterOriginId[] = [
  'core_aristocrat',
  'outer_rim_scrapper',
  'academy_prodigy',
  'syndicate_urchin',
  'mandalorian_foundling',
  'temple_pilgrim',
];

function pickIndex(length: number, rng: () => number): number {
  if (length <= 1) return 0;
  const r = Math.min(0.9999999, Math.max(0, rng()));
  return Math.floor(r * length);
}

export function generateRandomCitizenName(
  previousName?: string,
  rng: () => number = Math.random
): string {
  let candidate = '';
  for (let attempt = 0; attempt < 6; attempt++) {
    const first = RANDOM_FIRST_NAMES[pickIndex(RANDOM_FIRST_NAMES.length, rng)];
    const last = RANDOM_LAST_NAMES[pickIndex(RANDOM_LAST_NAMES.length, rng)];
    candidate = `${first} ${last}`;
    if (!previousName || candidate !== previousName) {
      return candidate;
    }
  }
  return candidate;
}

/**
 * Generates a lore-consistent random character setup for the Character Creator,
 * ensuring the chosen species, starting year, origin, and starting allegiance belong to the chosen era.
 */
export function generateRandomCharacterSetup(
  catalog: GameCatalog,
  current?: Partial<CharacterCreatorSetup>,
  rng: () => number = Math.random
): CharacterCreatorSetup {
  const eras = catalog.eras;
  const eraPool =
    eras.length > 1 && current?.eraId
      ? eras.filter((e) => e.id !== current.eraId)
      : eras;
  const chosenEra = eraPool[pickIndex(eraPool.length, rng)] ?? eras[0];

  const minYear = Math.min(chosenEra.startYear, chosenEra.endYear);
  const maxYear = Math.max(chosenEra.startYear, chosenEra.endYear);
  const span = Math.max(1, maxYear - minYear + 1);
  const chosenYear = minYear + pickIndex(span, rng);

  const activeFactions = getActiveFactionsForEra(catalog, chosenEra.id);
  const chosenSpecies =
    chosenEra.speciesPool[pickIndex(chosenEra.speciesPool.length, rng)]?.id ?? 'human';
  const chosenFaction =
    activeFactions[pickIndex(activeFactions.length, rng)]?.id ?? chosenEra.defaultFactionId;
  const chosenForceMode = FORCE_MODES[pickIndex(FORCE_MODES.length, rng)];
  const chosenOrigin = ORIGIN_IDS[pickIndex(ORIGIN_IDS.length, rng)];
  const chosenName = generateRandomCitizenName(current?.name, rng);

  return {
    eraId: chosenEra.id,
    startingYear: chosenYear,
    name: chosenName,
    speciesId: chosenSpecies,
    factionId: chosenFaction,
    forceMode: chosenForceMode,
    originId: chosenOrigin,
  };
}
