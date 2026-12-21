import type { CharacterState, EraData, EraTransition, GameCatalog, StarshipData } from './types';
import { formatGalacticYear } from './enginePrimitives';
import { getFactionById, getJobById } from './catalogIndex';
import { JEDI_YOUNGLING_CONFIG, getJediYounglingEraConfig } from './jediYounglingRecruitment';
import { resolveFactionCrestSpec, type FactionCrestKey } from './visualCatalog';
import type { DatapadToneKind } from './sound';

export type CinematicTransitionKind =
  | 'jedi_temple'
  | 'planet_travel'
  | 'era_shift'
  | 'faction_defection'
  | 'starship_commission'
  | 'dynasty_succession';

export type CinematicTransitionPhase = 'departure' | 'hyperspace' | 'arrival';

export type CinematicThemeId =
  | 'kyber'
  | 'gold'
  | 'crimson'
  | 'emerald'
  | 'imperial'
  | 'legacy';

export type CinematicBackdropKey =
  | 'planet_origin'
  | 'planet_destination'
  | 'jedi_temple'
  | 'sith_citadel'
  | 'coruscant_spires'
  | 'biome_core'
  | 'frontier_homestead'
  | 'unknown_nebula'
  | 'era_dawn'
  | 'war_fleet'
  | 'fleet_bridge'
  | 'orbital_shipyards'
  | 'life_hangar'
  | 'senate_chamber'
  | 'cantina_bazaar'
  | 'underworld';

export interface CinematicStatCard {
  label: string;
  value: string;
  accent?: 'primary' | 'secondary' | 'neutral';
}

export interface GalacticCinematicTransition {
  id: number;
  kind: CinematicTransitionKind;
  theme: CinematicThemeId;
  transitStyle: 'hyperspace' | 'skylanes';
  /** Optional legacy testid override (e.g., jedi-temple-transition) */
  testId?: string;
  /** Route endpoints displayed on the transit rail */
  routeFrom: string;
  routeTo: string;
  /** Stage labels shown in the top bar */
  stageLabels: {
    departure: string;
    hyperspace: string;
    arrival: string;
  };
  /** Bottom 3-step indicator labels */
  stepLabels: {
    departure: string;
    hyperspace: string;
    arrival: string;
  };
  /** Act 1 copy */
  departureTitle: string;
  departureSubtitle: string;
  /** Act 2 copy */
  transitTitle: string;
  transitSubtitle: string;
  /** Act 3 arrival showcase */
  arrivalKicker: string;
  arrivalTitle: string;
  arrivalSubtitle: string;
  footerMeta: string;
  stats: CinematicStatCard[];
  /** Primary thumb-zone CTA button label */
  confirmLabel: string;
  advanceLabel: string;
  /** Visual assets (resolved by UI component from local bundled assets) */
  departureBackdrop: CinematicBackdropKey;
  arrivalBackdrop: CinematicBackdropKey;
  originPlanetId?: string;
  originPlanetName?: string;
  destinationPlanetId?: string;
  destinationPlanetName?: string;
  customArrivalImageUrl?: string;
  crestKey?: FactionCrestKey;
  /** Optional vessel silhouette style */
  vesselVariant: 'shuttle' | 'starship' | 'capital' | 'starbird';
  /** Auto-advance timing (ms) */
  departureMs: number;
  transitMs: number;
  /** Web Audio cues per beat */
  tones: {
    departure: DatapadToneKind;
    hyperspace: DatapadToneKind;
    arrival: DatapadToneKind;
  };
  /** Optional target navigation after completing transition */
  onCompleteTargetTab?: {
    tab: 'chronicle' | 'self' | 'path' | 'galaxy';
    subTab?: string;
  };
}

/**
 * Always start transitions on Act 1 (`departure`) so all three narrative stages
 * (Departure -> Hyperspace -> Arrival) are visible instead of jumping straight to Act 3.
 */
export function resolveInitialCinematicPhase(): CinematicTransitionPhase {
  return 'departure';
}

export function resolveNextCinematicPhase(
  phase: CinematicTransitionPhase
): CinematicTransitionPhase | null {
  if (phase === 'departure') return 'hyperspace';
  if (phase === 'hyperspace') return 'arrival';
  return null;
}

export function resolveCinematicPhaseDurationMs(
  transition: Pick<GalacticCinematicTransition, 'departureMs' | 'transitMs'>,
  phase: CinematicTransitionPhase,
  reduceMotion = false
): number | null {
  if (phase === 'arrival') return null;
  const raw = phase === 'departure' ? transition.departureMs : transition.transitMs;
  const base = Math.max(1000, raw);
  if (reduceMotion) {
    // Under Reduce Motion, still progress calmly through Acts 1 -> 2 -> 3 with crisp pacing
    return Math.max(950, Math.min(1250, base));
  }
  return base;
}

export function resolveFactionCinematicTheme(
  factionId?: string | null,
  factionName?: string | null
): CinematicThemeId {
  const key = `${factionId ?? ''} ${factionName ?? ''}`.toLowerCase();
  if (key.includes('sith') || key.includes('first_order') || key.includes('first order') || key.includes('crimson')) {
    return 'crimson';
  }
  if (key.includes('empire') || key.includes('imperial')) {
    return 'imperial';
  }
  if (key.includes('jedi') || key.includes('chiss') || key.includes('new_republic') || key.includes('new republic')) {
    return 'kyber';
  }
  if (key.includes('hutt') || key.includes('pyke') || key.includes('bounty') || key.includes('black_sun') || key.includes('syndicate')) {
    return 'emerald';
  }
  if (key.includes('mandalor') || key.includes('rebel') || key.includes('republic') || key.includes('resistance')) {
    return 'gold';
  }
  return 'kyber';
}

export function resolveFactionArrivalBackdrop(
  factionId?: string | null,
  factionName?: string | null
): CinematicBackdropKey {
  const key = `${factionId ?? ''} ${factionName ?? ''}`.toLowerCase();
  if (key.includes('sith') || key.includes('final_order')) {
    return 'sith_citadel';
  }
  if (key.includes('jedi') || key.includes('eternal')) {
    return 'jedi_temple';
  }
  if (key.includes('bounty') || key.includes('crimson') || key.includes('black_sun') || key.includes('pyke')) {
    return 'underworld';
  }
  if (key.includes('hutt')) {
    return 'cantina_bazaar';
  }
  if (key.includes('chiss')) {
    return 'unknown_nebula';
  }
  if (key.includes('empire') || key.includes('imperial') || key.includes('first_order') || key.includes('separatist') || key.includes('cis')) {
    return 'fleet_bridge';
  }
  if (key.includes('republic')) {
    return 'senate_chamber';
  }
  if (key.includes('independent')) {
    return 'frontier_homestead';
  }
  return 'war_fleet';
}

export function buildJediTempleInductionTransition(params: {
  prevState: CharacterState;
  nextState: CharacterState;
  catalog: GameCatalog;
  eraData?: EraData;
}): GalacticCinematicTransition {
  const { prevState, nextState, catalog, eraData } = params;
  const eraCfg = getJediYounglingEraConfig(nextState.eraId);
  const originPlanet = catalog.planets.find((p) => p.id === prevState.currentPlanetId);
  const originPlanetName = originPlanet?.name ?? prevState.homeworld ?? 'Your Homeworld';
  const assignedJob = getJobById(catalog, nextState.currentJobId);
  const alreadyOnCoruscant = prevState.currentPlanetId === JEDI_YOUNGLING_CONFIG.templePlanetId;
  const templeName = eraCfg?.templeName ?? 'Coruscant Jedi Temple';
  const clanName = eraCfg?.clanName ?? 'Bear Clan';
  const seekerTitle = eraCfg?.seekerTitle ?? 'Jedi Seeker';
  const jobTitle = assignedJob?.title ?? 'Jedi Temple Youngling';
  const templeFullName = templeName.toLowerCase().includes('coruscant')
    ? templeName
    : `${templeName} on Coruscant`;
  const yearLabel = formatGalacticYear(nextState.currentYear);
  const eraName = eraData?.name ?? 'Galactic Era';

  return {
    id: Date.now(),
    kind: 'jedi_temple',
    theme: 'kyber',
    transitStyle: alreadyOnCoruscant ? 'skylanes' : 'hyperspace',
    testId: 'jedi-temple-transition',
    routeFrom: alreadyOnCoruscant ? 'Home Precinct' : originPlanetName,
    routeTo: 'Coruscant',
    stageLabels: {
      departure: alreadyOnCoruscant
        ? 'Coruscant Precinct · Boarding Temple Shuttle'
        : `Departure · ${originPlanetName}`,
      hyperspace: alreadyOnCoruscant
        ? 'Federal District · Coruscant Sky-Lanes'
        : 'Hyperspace Corridor · Bound for the Core',
      arrival: `${eraName} · ${yearLabel} · Age ${nextState.age}`,
    },
    stepLabels: {
      departure: 'Departure',
      hyperspace: alreadyOnCoruscant ? 'Sky-Lanes' : 'Hyperspace',
      arrival: 'Jedi Temple',
    },
    departureTitle: alreadyOnCoruscant
      ? 'Ascending the Temple Spires'
      : `Departing ${originPlanetName}`,
    departureSubtitle: `${nextState.name} boards the ${seekerTitle}’s courier as the Force calls toward the Core Worlds.`,
    transitTitle: alreadyOnCoruscant
      ? 'Crossing Coruscant’s Sky-Lanes'
      : 'Entering Hyperspace to Coruscant',
    transitSubtitle: alreadyOnCoruscant
      ? `Towering spires part beneath the speeder shuttle as the five gilded peaks of the ${templeName} come into view.`
      : 'Starlight stretches into ribbons of blue fire across the Corellian Run toward the ancient spires of Coruscant.',
    arrivalKicker: 'Coruscant · Jedi Order Induction',
    arrivalTitle: templeName,
    arrivalSubtitle: `${nextState.name} steps beneath the towering bronze doors of the ${templeFullName}, inducted into ${clanName} to begin life as a ${jobTitle}.`,
    footerMeta: 'Coruscant · Temple Duty & Force Unlocked · Youngling Drills Ready',
    stats: [
      { label: 'Assignment', value: jobTitle, accent: 'neutral' },
      { label: 'Initiate Clan', value: clanName, accent: 'secondary' },
      { label: 'Force Resonance', value: `Level ${nextState.forceLevel}`, accent: 'primary' },
    ],
    confirmLabel: 'Enter the Temple',
    advanceLabel: 'Arrive at the Jedi Temple',
    departureBackdrop: 'planet_origin',
    arrivalBackdrop: 'jedi_temple',
    originPlanetId: prevState.currentPlanetId,
    originPlanetName,
    destinationPlanetId: JEDI_YOUNGLING_CONFIG.templePlanetId,
    destinationPlanetName: 'Coruscant',
    crestKey: 'jedi_order',
    vesselVariant: 'shuttle',
    departureMs: 1750,
    transitMs: 2050,
    tones: {
      departure: 'force',
      hyperspace: 'hyperspace',
      arrival: 'victory',
    },
    onCompleteTargetTab: {
      tab: 'path',
      subTab: 'duty',
    },
  };
}

export function buildPlanetTravelTransition(params: {
  prevState: CharacterState;
  nextState: CharacterState;
  destinationPlanetId: string;
  farePaid: number;
  catalog: GameCatalog;
  eraData?: EraData;
}): GalacticCinematicTransition {
  const { prevState, nextState, destinationPlanetId, farePaid, catalog, eraData } = params;
  const originPlanet = catalog.planets.find((p) => p.id === prevState.currentPlanetId);
  const destPlanet = catalog.planets.find((p) => p.id === destinationPlanetId);
  const originName = originPlanet?.name ?? prevState.homeworld ?? 'Departure World';
  const destName = destPlanet?.name ?? destinationPlanetId;
  const destRegion = destPlanet?.region ?? 'Galactic Sector';
  const ownedShipId = nextState.ownedStarshipIds[nextState.ownedStarshipIds.length - 1];
  const ship = ownedShipId
    ? catalog.starships.find((s) => s.id === ownedShipId)
    : undefined;
  const vesselName = ship?.name ?? 'Starliner Transport';
  const faction = getFactionById(catalog, nextState.factionId);
  const crestSpec = resolveFactionCrestSpec(nextState.factionId, faction?.name);
  const yearLabel = formatGalacticYear(nextState.currentYear);

  return {
    id: Date.now(),
    kind: 'planet_travel',
    theme: resolveFactionCinematicTheme(nextState.factionId, faction?.name),
    transitStyle: 'hyperspace',
    routeFrom: originName,
    routeTo: destName,
    stageLabels: {
      departure: `Orbital Departure · ${originName}`,
      hyperspace: `Hyperspace Vector · ${vesselName}`,
      arrival: `${destRegion} · ${yearLabel}`,
    },
    stepLabels: {
      departure: 'Liftoff',
      hyperspace: 'Hyperspace',
      arrival: destName,
    },
    departureTitle: `Clearing ${originName} Orbit`,
    departureSubtitle: `Navicomputer coordinates locked aboard ${vesselName}. Sublight thrusters clear planetary gravity well.`,
    transitTitle: `Jumping to ${destName}`,
    transitSubtitle: `Stars elongate into hyperspace corridors as you cross the hyperlanes toward ${destRegion}.`,
    arrivalKicker: `${destRegion} · Planetary Arrival`,
    arrivalTitle: destName,
    arrivalSubtitle:
      destPlanet?.description ||
      `Reverting to realspace above ${destName}, landing beacons guide ${vesselName} toward the primary spaceport.`,
    footerMeta: `${eraData?.name ?? 'Galactic Era'} · ${vesselName} · ${farePaid > 0 ? `${farePaid.toLocaleString()} cr fare` : 'Private Fleet Transit'}`,
    stats: [
      { label: 'Sector Region', value: destRegion, accent: 'primary' },
      { label: 'Vessel', value: vesselName, accent: 'neutral' },
      {
        label: 'Transit Cost',
        value: farePaid > 0 ? `${farePaid.toLocaleString()} cr` : 'Own Ship',
        accent: 'secondary',
      },
    ],
    confirmLabel: `Land on ${destName}`,
    advanceLabel: `Drop Out at ${destName}`,
    departureBackdrop: 'planet_origin',
    arrivalBackdrop: 'planet_destination',
    originPlanetId: prevState.currentPlanetId,
    originPlanetName: originName,
    destinationPlanetId,
    destinationPlanetName: destName,
    crestKey: crestSpec.crestKey,
    vesselVariant: ship ? 'starship' : 'shuttle',
    departureMs: 1550,
    transitMs: 1750,
    tones: {
      departure: 'confirm',
      hyperspace: 'hyperspace',
      arrival: 'holonet',
    },
  };
}

export function buildEraShiftTransition(params: {
  prevState: CharacterState;
  nextState: CharacterState;
  transitionDef: EraTransition;
  prevEra?: EraData;
  nextEra?: EraData;
  catalog: GameCatalog;
  summaryMessage: string;
}): GalacticCinematicTransition {
  const { prevState, nextState, transitionDef, prevEra, nextEra, catalog, summaryMessage } = params;
  const faction = getFactionById(catalog, nextState.factionId);
  const job = getJobById(catalog, nextState.currentJobId);
  const crestSpec = resolveFactionCrestSpec(nextState.factionId, faction?.name);
  const yearLabel = formatGalacticYear(nextState.currentYear);
  const fromEraName = prevEra?.name ?? transitionDef.from_era;
  const toEraName = nextEra?.name ?? transitionDef.to_era;
  const isDarkShift =
    /empire|sith|purge|order 66|first order|dark|fall/i.test(`${transitionDef.title} ${toEraName}`);

  return {
    id: Date.now(),
    kind: 'era_shift',
    theme: isDarkShift ? 'crimson' : 'gold',
    transitStyle: 'hyperspace',
    routeFrom: fromEraName,
    routeTo: toEraName,
    stageLabels: {
      departure: `Era Closing · ${fromEraName}`,
      hyperspace: `Galactic Turning Point · ${yearLabel}`,
      arrival: `New Galactic Era · ${yearLabel}`,
    },
    stepLabels: {
      departure: 'Old Era',
      hyperspace: 'Turning Point',
      arrival: 'New Era',
    },
    departureTitle: transitionDef.title,
    departureSubtitle: `The age of ${fromEraName} gives way as fleets, borders, and allegiances reshape the galaxy.`,
    transitTitle: `Entering ${toEraName}`,
    transitSubtitle: `Across the Core and Outer Rim, a new galactic order dawns in ${yearLabel}.`,
    arrivalKicker: `${yearLabel} · Galactic Era Shift`,
    arrivalTitle: toEraName,
    arrivalSubtitle:
      summaryMessage ||
      nextEra?.summary ||
      `${nextState.name} steps into ${toEraName} at age ${nextState.age}.`,
    footerMeta: `${toEraName} · ${faction?.name ?? 'Independent'} · Age ${nextState.age}`,
    stats: [
      { label: 'Galactic Year', value: yearLabel, accent: 'secondary' },
      { label: 'Allegiance', value: faction?.name ?? 'Independent', accent: 'primary' },
      { label: 'Current Role', value: job?.title ?? 'Unassigned', accent: 'neutral' },
    ],
    confirmLabel: `Enter ${toEraName}`,
    advanceLabel: `Reveal ${toEraName}`,
    departureBackdrop: isDarkShift ? 'war_fleet' : 'era_dawn',
    arrivalBackdrop: 'era_dawn',
    customArrivalImageUrl: nextEra?.bannerImage,
    crestKey: crestSpec.crestKey,
    vesselVariant: 'capital',
    departureMs: 1650,
    transitMs: 1850,
    tones: {
      departure: 'holonet',
      hyperspace: 'hyperspace',
      arrival: 'victory',
    },
  };
}

export function buildFactionDefectionTransition(params: {
  prevState: CharacterState;
  nextState: CharacterState;
  targetFactionId: string;
  catalog: GameCatalog;
  summaryMessage: string;
}): GalacticCinematicTransition {
  const { prevState, nextState, targetFactionId, catalog, summaryMessage } = params;
  const oldFaction = getFactionById(catalog, prevState.factionId);
  const newFaction = getFactionById(catalog, targetFactionId);
  const oldName = oldFaction?.name ?? 'Former Banner';
  const newName = newFaction?.name ?? targetFactionId;
  const crestSpec = resolveFactionCrestSpec(targetFactionId, newName);
  const theme = resolveFactionCinematicTheme(targetFactionId, newName);
  const yearLabel = formatGalacticYear(nextState.currentYear);
  const rep = nextState.factionRep[targetFactionId] ?? 0;

  return {
    id: Date.now(),
    kind: 'faction_defection',
    theme,
    transitStyle: 'hyperspace',
    routeFrom: oldName,
    routeTo: newName,
    stageLabels: {
      departure: `Severing Ties · ${oldName}`,
      hyperspace: `Covert Corridor · Crossing Lines`,
      arrival: `${yearLabel} · New Allegiance`,
    },
    stepLabels: {
      departure: 'Break Ties',
      hyperspace: 'Crossing',
      arrival: 'New Oath',
    },
    departureTitle: `Leaving ${oldName}`,
    departureSubtitle: `${nextState.name} casts off old transponders and slips beyond ${oldName} jurisdiction.`,
    transitTitle: `Bound for ${newName}`,
    transitSubtitle: `Encrypted recognition codes flash across the hyperlanes as your shuttle approaches ${newName} space.`,
    arrivalKicker: `Allegiance Sworn · ${yearLabel}`,
    arrivalTitle: newName,
    arrivalSubtitle:
      summaryMessage ||
      `${nextState.name} stands beneath the crest of ${newName}, forging a new path in the galaxy.`,
    footerMeta: `${newName} · Career & Faction Contracts Updated`,
    stats: [
      { label: 'New Allegiance', value: newName, accent: 'primary' },
      { label: 'Faction Standing', value: `${rep >= 0 ? '+' : ''}${rep}`, accent: 'secondary' },
      { label: 'Former Banner', value: oldName, accent: 'neutral' },
    ],
    confirmLabel: 'Take Your Oath',
    advanceLabel: `Arrive Under ${newName}`,
    departureBackdrop: 'underworld',
    arrivalBackdrop: resolveFactionArrivalBackdrop(targetFactionId, newName),
    crestKey: crestSpec.crestKey,
    vesselVariant: 'shuttle',
    departureMs: 1550,
    transitMs: 1750,
    tones: {
      departure: 'defect',
      hyperspace: 'hyperspace',
      arrival: 'promote',
    },
  };
}

export function buildStarshipCommissionTransition(params: {
  state: CharacterState;
  ship: StarshipData;
  catalog: GameCatalog;
}): GalacticCinematicTransition {
  const { state, ship, catalog } = params;
  const planet = catalog.planets.find((p) => p.id === state.currentPlanetId);
  const planetName = planet?.name ?? state.homeworld ?? 'Orbital Drydock';
  const faction = getFactionById(catalog, state.factionId);
  const crestSpec = resolveFactionCrestSpec(state.factionId, faction?.name);
  const yearLabel = formatGalacticYear(state.currentYear);

  const hyperdriveLabel =
    ship.hyperdrive_rating !== null ? `Class ${ship.hyperdrive_rating}` : 'Sublight';

  return {
    id: Date.now(),
    kind: 'starship_commission',
    theme: resolveFactionCinematicTheme(state.factionId, faction?.name),
    transitStyle: 'hyperspace',
    routeFrom: `${planetName} Drydock`,
    routeTo: ship.name,
    stageLabels: {
      departure: `Orbital Shipyards · ${planetName}`,
      hyperspace: `Maiden Shakedown · ${hyperdriveLabel}`,
      arrival: `Vessel Commissioned · ${yearLabel}`,
    },
    stepLabels: {
      departure: 'Drydock',
      hyperspace: 'Shakedown',
      arrival: 'Hangar',
    },
    departureTitle: `Launching ${ship.name}`,
    departureSubtitle: `Magnetic clamps disengage across the orbital gantry as reactor cores spool to full output.`,
    transitTitle:
      ship.hyperdrive_rating !== null ? 'Maiden Hyperdrive Jump' : 'Orbital Shakedown Flight',
    transitSubtitle: `Navigational telemetry stabilizes at ${hyperdriveLabel} output across the local star cluster.`,
    arrivalKicker: `${ship.class} · Active Flagship`,
    arrivalTitle: ship.name,
    arrivalSubtitle:
      ship.description ||
      `${ship.name} touches down in your private bay, outfitted for deep-space voyages and tactical engagements.`,
    footerMeta: `${ship.class} · ${hyperdriveLabel} · Ready for Launch`,
    stats: [
      { label: 'Hull Class', value: ship.class, accent: 'neutral' },
      { label: 'Hyperdrive', value: hyperdriveLabel, accent: 'primary' },
      { label: 'Combat Rating', value: `${ship.combat_rating} Rating`, accent: 'secondary' },
    ],
    confirmLabel: 'Take the Helm',
    advanceLabel: 'Enter Private Hangar',
    departureBackdrop: 'orbital_shipyards',
    arrivalBackdrop: 'life_hangar',
    crestKey: crestSpec.crestKey,
    vesselVariant: 'starship',
    departureMs: 1550,
    transitMs: 1750,
    tones: {
      departure: 'forge',
      hyperspace: 'hyperspace',
      arrival: 'victory',
    },
  };
}

export function buildDynastySuccessionTransition(params: {
  prevState: CharacterState;
  heirState: CharacterState;
  catalog: GameCatalog;
  eraData?: EraData;
}): GalacticCinematicTransition {
  const { prevState, heirState, catalog, eraData } = params;
  const generation = heirState.generation ?? (prevState.generation ?? 1) + 1;
  const homePlanet = catalog.planets.find((p) => p.id === heirState.currentPlanetId);
  const homeName = homePlanet?.name ?? heirState.homeworld ?? 'Homeworld';
  const faction = getFactionById(catalog, heirState.factionId);
  const crestSpec = resolveFactionCrestSpec(heirState.factionId, faction?.name);
  const yearLabel = formatGalacticYear(heirState.currentYear);

  return {
    id: Date.now(),
    kind: 'dynasty_succession',
    theme: 'legacy',
    transitStyle: 'hyperspace',
    routeFrom: prevState.name,
    routeTo: heirState.name,
    stageLabels: {
      departure: `Legacy Remembered · Generation ${Math.max(1, generation - 1)}`,
      hyperspace: `Passing the Torch · ${yearLabel}`,
      arrival: `Generation ${generation} · ${eraData?.name ?? 'Galactic Chronicle'}`,
    },
    stepLabels: {
      departure: 'Legacy',
      hyperspace: 'Succession',
      arrival: `Gen ${generation}`,
    },
    departureTitle: `The Saga of ${prevState.name}`,
    departureSubtitle: `Every triumph, alliance, and lesson echoes forward into the next chapter of your bloodline.`,
    transitTitle: `Generation ${generation} Awakens`,
    transitSubtitle: `Across the stars of ${yearLabel}, the dynasty torch passes to ${heirState.name} on ${homeName}.`,
    arrivalKicker: `Generation ${generation} · New Protagonist`,
    arrivalTitle: heirState.name,
    arrivalSubtitle: `${heirState.name} begins their own journey on ${homeName} at age ${heirState.age}, carrying forward the family name and inheritance.`,
    footerMeta: `${homeName} · ${eraData?.name ?? 'Galactic Era'} · ${heirState.forceSensitive ? 'Force-Sensitive Heir' : 'Dynasty Heir'}`,
    stats: [
      { label: 'Generation', value: `Gen ${generation}`, accent: 'secondary' },
      { label: 'Homeworld', value: homeName, accent: 'neutral' },
      {
        label: 'Inheritance',
        value: `${heirState.credits.toLocaleString()} cr`,
        accent: 'primary',
      },
    ],
    confirmLabel: `Begin Generation ${generation}`,
    advanceLabel: `Meet ${heirState.name}`,
    departureBackdrop: 'era_dawn',
    arrivalBackdrop: 'frontier_homestead',
    destinationPlanetId: heirState.currentPlanetId,
    destinationPlanetName: homeName,
    crestKey: crestSpec.crestKey,
    vesselVariant: 'starbird',
    departureMs: 1600,
    transitMs: 1800,
    tones: {
      departure: 'force',
      hyperspace: 'holonet',
      arrival: 'victory',
    },
    onCompleteTargetTab: {
      tab: 'chronicle',
    },
  };
}
