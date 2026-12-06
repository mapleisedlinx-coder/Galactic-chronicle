import eraCombatLoreJson from '../data/era_combat_lore.json';

export type CapitalShipArchetype = 'venator' | 'isd' | 'mc80' | 'hammerhead' | 'providence' | 'resurgent';

export interface EraSideForceProfile {
  factionName: string;
  capitalShip: string;
  capitalArchetype: CapitalShipArchetype;
  starfighter: string;
  bomber: string;
  corvette: string;
  frigate: string;
  walker: string;
  squadUnit: string;
  squadRoles: [string, string, string];
  boltColor: string;
  armorColor: string;
  visorColor: string;
}

export interface EraCombatLoreEntry {
  eraId: string;
  eraLabel: string;
  republicSide: EraSideForceProfile;
  adversarySide: EraSideForceProfile;
  duelArena: string;
  duelWeaponTerm: string;
  codeAgency: string;
  trenchTarget: string;
  tractorShip: string;
  cantinaVenue: string;
  syndicateRivals: [string, string, string];
  fathierTrack: string;
  companionDroid: string;
  biomeGround: {
    sky: string;
    ground: string;
    grid: string;
    accent: string;
  };
}

export interface ResolvedEraCombatLore {
  eraId: string;
  eraLabel: string;
  allied: EraSideForceProfile;
  enemy: EraSideForceProfile;
  duelArena: string;
  duelWeaponTerm: string;
  codeAgency: string;
  trenchTarget: string;
  tractorShip: string;
  cantinaVenue: string;
  syndicateRivals: [string, string, string];
  fathierTrack: string;
  companionDroid: string;
  biomeGround: EraCombatLoreEntry['biomeGround'];
  playerFactionId: string;
}

const RAW_ERAS = (eraCombatLoreJson as unknown as { eras: Record<string, EraCombatLoreEntry> }).eras;

const ADVERSARY_SIDE_FACTIONS = new Set([
  'sith_empire',
  'cis_separatists',
  'cis',
  'galactic_empire',
  'first_order',
  'mandalorians',
]);

export function getAllEraLoreIds(): string[] {
  return Object.keys(RAW_ERAS);
}

/**
 * Resolves 100% canon era-authentic fleet, army, squad, duel, and cantina lore.
 * Automatically aligns allied vs. hostile fleets/armies with the player's chosen faction.
 */
export function getEraCombatLore(
  eraId?: string | null,
  factionId?: string | null
): ResolvedEraCombatLore {
  const safeEraId = eraId && RAW_ERAS[eraId] ? eraId : 'age_of_rebellion';
  const entry = RAW_ERAS[safeEraId];
  const fId = factionId ?? 'independent_civilian';

  // Only flip sides when the player belongs to the opposing belligerent of that era
  const flipSides =
    (safeEraId === 'mandalorian_wars' && fId === 'mandalorians') ||
    (safeEraId === 'old_republic' && fId === 'sith_empire') ||
    (safeEraId === 'clone_wars' && (fId === 'cis_separatists' || fId === 'cis')) ||
    ((safeEraId === 'reign_of_empire' || safeEraId === 'age_of_rebellion') && fId === 'galactic_empire') ||
    ((safeEraId === 'new_republic' || safeEraId === 'rise_of_first_order') && fId === 'first_order') ||
    (ADVERSARY_SIDE_FACTIONS.has(fId) &&
      fId !== 'mandalorians' &&
      safeEraId !== 'dawn_of_jedi' &&
      safeEraId !== 'high_republic' &&
      safeEraId !== 'late_republic' &&
      safeEraId !== 'new_jedi_order');

  return {
    eraId: entry.eraId,
    eraLabel: entry.eraLabel,
    allied: flipSides ? entry.adversarySide : entry.republicSide,
    enemy: flipSides ? entry.republicSide : entry.adversarySide,
    duelArena: entry.duelArena,
    duelWeaponTerm: entry.duelWeaponTerm,
    codeAgency: entry.codeAgency,
    trenchTarget: entry.trenchTarget,
    tractorShip: flipSides ? entry.republicSide.capitalShip : entry.tractorShip,
    cantinaVenue: entry.cantinaVenue,
    syndicateRivals: entry.syndicateRivals,
    fathierTrack: entry.fathierTrack,
    companionDroid: entry.companionDroid,
    biomeGround: entry.biomeGround,
    playerFactionId: fId,
  };
}
