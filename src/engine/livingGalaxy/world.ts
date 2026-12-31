import {simulationIdentityKey} from '../replay/model';
import type { CharacterState, GameCatalog } from '../types';
import type {
  AutonomousNpc,
  LivingGalaxy5State,
  LivingGalaxyNpcRole,
  LivingGalaxyRoleLens,
  WorldConditionKind,
  WorldConditionRecord,
} from './records';

const FRIEND_NAMES = [
  'Tarin Solis',
  'Kaelen Vane',
  'Maren Ordo',
  'Daxen Merrick',
  'Sora Valen',
  'Corin Halcyon',
];

const WITNESS_NAMES = [
  'Dr. Sela Renn',
  'Councilor Nara Korr',
  'Tovan Dray',
  'Dr. Lyra Tann',
  'Rennik Vos',
  'Brea Kast',
];

const OFFICER_NAMES = [
  'Commander Halric Voss',
  'Captain Oren Krell',
  'Commodore Vexen Tal',
  'Prefect Jorak Nale',
  'Captain Mirra Dant',
];

const BROKER_NAMES = [
  'Jessa Vale',
  'Rollo Fenn',
  'Kira Hesk',
  'Daro Pell',
  'Venni Sorr',
];

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function pickFrom<T>(list: readonly T[], seed: number): T {
  return list[Math.abs(seed) % list.length];
}

export function getPlanetName(catalog: GameCatalog, planetId: string, fallback?: string): string {
  return (
    catalog.planets?.find((p) => p.id === planetId)?.name ??
    fallback ??
    planetId.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
  );
}

export function getFactionName(catalog: GameCatalog, factionId: string): string {
  return (
    catalog.factions?.find((f) => f.id === factionId)?.name ??
    factionId.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
  );
}

export function pickOpposingFaction(state: CharacterState, catalog: GameCatalog): { id: string; name: string } {
  const factions = catalog.factions ?? [];
  const current = factions.find((f) => f.id === state.factionId);
  const eraFactions = factions.filter(
    (f) => f.id !== state.factionId && (!f.eras?.length || f.eras.includes(state.eraId))
  );
  const preferredOpposites: Record<string, string[]> = {
    galactic_republic: ['cis', 'sith_empire', 'hutt_cartel'],
    jedi_order: ['cis', 'sith_empire', 'galactic_empire'],
    cis: ['galactic_republic', 'jedi_order'],
    galactic_empire: ['rebel_alliance', 'new_republic', 'mandalorians'],
    rebel_alliance: ['galactic_empire', 'first_order'],
    new_republic: ['first_order', 'imperial_remnant', 'yuuzhan_vong'],
    first_order: ['resistance', 'new_republic'],
    resistance: ['first_order'],
    old_republic: ['sith_empire', 'mandalorians'],
    sith_empire: ['old_republic', 'galactic_republic'],
  };

  const candidates = preferredOpposites[state.factionId] ?? [];
  for (const id of candidates) {
    const found = factions.find((f) => f.id === id);
    if (found) return { id: found.id, name: found.name };
  }
  const fallback = eraFactions[0] ?? factions.find((f) => f.id !== current?.id);
  if (fallback) return { id: fallback.id, name: fallback.name };
  return { id: 'outer_rim_coalition', name: 'Outer Rim Directorate' };
}

export function detectRoleLens(state: CharacterState, catalog: GameCatalog): LivingGalaxyRoleLens {
  const job = state.currentJobId
    ? catalog.jobs?.find((j) => j.id === state.currentJobId)
    : undefined;
  const text = `${job?.id ?? ''} ${job?.title ?? ''} ${job?.faction ?? ''}`.toLowerCase();

  if (
    /military|navy|fleet|admiral|captain|officer|trooper|pilot|soldier|commander|guard|jedi|sith|knight|mandalorian|bounty|security|inquisitor|ranger/.test(
      text
    ) ||
    Boolean(state.pendingCourtMartial)
  ) {
    return 'military';
  }
  if (
    /merchant|trader|smuggl|freight|cargo|captain|broker|shipping|corporate|guild|pilot|exec|banker|commerce/.test(
      text
    ) ||
    (state.ownedStarshipIds?.length ?? 0) > 0 ||
    Boolean(state.winds?.manifest)
  ) {
    return 'merchant';
  }
  return 'civilian';
}

export function getRoleLensLabel(lens: LivingGalaxyRoleLens): string {
  switch (lens) {
    case 'military':
      return 'Military Officer Lens';
    case 'merchant':
      return 'Merchant & Spacer Lens';
    case 'civilian':
      return 'Civilian Resident Lens';
  }
}

// Conditions describe a finite episode. Keep the historical record in state,
// but do not show a finished famine to someone returning to an old world.
export function activeWorldCondition(state: CharacterState, planetId: string): WorldConditionRecord | undefined {
  const condition = state.livingGalaxy5?.worldConditions[planetId];
  return condition && condition.planetId===planetId&&(!condition.eraId||condition.eraId===state.eraId)&&condition.startedYear <= state.currentYear && state.currentYear < condition.expiresYear
    ? condition : undefined;
}

export function makeWorldCondition(
  planetId: string,
  planetName: string,
  kind: WorldConditionKind,
  startedYear: number,
  durationYears: number,
  rulingFactionId: string,
  rulingFactionName: string,
  causedBy: string,
  eraId?:string
): WorldConditionRecord {
  const expiresYear = startedYear + Math.max(1, durationYears);
  switch (kind) {
    case 'blockade':
      return {
        planetId,
        eraId,
        planetName,
        kind,
        label: 'Orbital Blockade',
        severity: 'high',
        startedYear,
        expiresYear,
        priceMultiplier: 1.24,
        salaryMultiplier: 0.9,
        travelRisk: 78,
        rulingFactionId,
        rulingFactionName,
        headline: `Orbital Blockade Tightens Over ${planetName}; Essential Prices Surge`,
        summary: `Picket cruisers have sealed commercial approaches to ${planetName}. Food and fuel prices are up 24%, local wages are squeezed, and civilians face supply shortages.`,
        causedBy,
      };
    case 'shortage':
      return {
        planetId,
        eraId,
        planetName,
        kind,
        label: 'Supply Shortage',
        severity: 'moderate',
        startedYear,
        expiresYear,
        priceMultiplier: 1.15,
        salaryMultiplier: 0.95,
        travelRisk: 38,
        rulingFactionId,
        rulingFactionName,
        headline: `Rationing Declared Across ${planetName} Amid Freight Disruptions`,
        summary: `Delayed hyperspace convoys have pushed daily living costs up 15% on ${planetName} and tightened hiring at local ports.`,
        causedBy,
      };
    case 'famine':
      return {
        planetId,
        eraId,
        planetName,
        kind,
        label: 'Humanitarian Famine',
        severity: 'high',
        startedYear,
        expiresYear,
        priceMultiplier: 1.22,
        salaryMultiplier: 0.88,
        travelRisk: 52,
        rulingFactionId,
        rulingFactionName,
        headline: `Relief Agencies Warn of Severe Food Shortages on ${planetName}`,
        summary: `Prolonged disruptions have drained civic grain reserves on ${planetName}, driving prices up 22% and sparking outbound refugee flights.`,
        causedBy,
      };
    case 'rebellion':
      return {
        planetId,
        eraId,
        planetName,
        kind,
        label: 'Sector Rebellion',
        severity: 'high',
        startedYear,
        expiresYear,
        priceMultiplier: 1.14,
        salaryMultiplier: 0.94,
        travelRisk: 68,
        rulingFactionId,
        rulingFactionName,
        headline: `Local Uprising Challenges ${rulingFactionName} Rule on ${planetName}`,
        summary: `Underground cells and civic militias are contesting checkpoints on ${planetName}, unsettling trade and putting security forces on high alert.`,
        causedBy,
      };
    case 'migration':
      return {
        planetId,
        eraId,
        planetName,
        kind,
        label: 'Refugee Migration Wave',
        severity: 'moderate',
        startedYear,
        expiresYear,
        priceMultiplier: 1.07,
        salaryMultiplier: 0.96,
        travelRisk: 24,
        rulingFactionId,
        rulingFactionName,
        headline: `Displaced Families Pour Into ${planetName} Starports`,
        summary: `Thousands of newcomers fleeing rim skirmishes have settled on ${planetName}, crowding housing districts while boosting dockyard demand.`,
        causedBy,
      };
    case 'boom':
      return {
        planetId,
        eraId,
        planetName,
        kind,
        label: 'Reconstruction Boom',
        severity: 'low',
        startedYear,
        expiresYear,
        priceMultiplier: 0.92,
        salaryMultiplier: 1.12,
        travelRisk: 12,
        rulingFactionId,
        rulingFactionName,
        headline: `Trade & Reconstruction Boom Lifts ${planetName} Wages`,
        summary: `Reopened hyperlanes and relief investments have lowered daily costs by 8% and lifted wages by 12% across ${planetName}.`,
        causedBy,
      };
    case 'government_shift':
      return {
        planetId,
        eraId,
        planetName,
        kind,
        label: 'Regime Transition',
        severity: 'moderate',
        startedYear,
        expiresYear,
        priceMultiplier: 1.06,
        salaryMultiplier: 1.0,
        travelRisk: 34,
        rulingFactionId,
        rulingFactionName,
        headline: `${rulingFactionName} Assumes Planetary Administration on ${planetName}`,
        summary: `A new planetary council under ${rulingFactionName} has rewritten port charters and customs tariffs on ${planetName}.`,
        causedBy,
      };
    default:
      return {
        planetId,
        eraId,
        planetName,
        kind: 'stable',
        label: 'Steady Trade Lanes',
        severity: 'low',
        startedYear,
        expiresYear,
        priceMultiplier: 1.0,
        salaryMultiplier: 1.0,
        travelRisk: 10,
        rulingFactionId,
        rulingFactionName,
        headline: `${planetName} Maintains Steady Port Traffic`,
        summary: `Commercial lanes above ${planetName} remain open with normal tariffs and predictable food supplies.`,
        causedBy,
      };
  }
}

export function buildInitialNpcs(
  state: CharacterState,
  catalog: GameCatalog,
  contestedPlanetId: string,
  contestedPlanetName: string,
  opposing: { id: string; name: string }
): AutonomousNpc[] {
  const seed = hashSeed(`${simulationIdentityKey(state)}:${state.name}:${contestedPlanetId}:${state.eraId}`);
  const friendName = pickFrom(FRIEND_NAMES, seed);
  const witnessName = pickFrom(WITNESS_NAMES, seed + 1);
  const officerName = pickFrom(OFFICER_NAMES, seed + 2);
  const brokerName = pickFrom(BROKER_NAMES, seed + 3);
  const homeFactionName = getFactionName(catalog, state.factionId);
  const baseAge = Math.max(14, state.age);

  const friendStartsOpposing = state.age >= 22;
  const friendFactionId = friendStartsOpposing ? opposing.id : state.factionId;
  const friendFactionName = friendStartsOpposing ? opposing.name : homeFactionName;
  const friendCareer = friendStartsOpposing
    ? `${opposing.name} Fleet Commander`
    : state.age >= 18
      ? 'Naval Academy Cadet'
      : 'Dockyard Apprentice';

  return [
    {
      id: 'lg5_friend',
      name: friendName,
      role: 'childhood_friend',
      roleLabel: 'Childhood Friend',
      homePlanetId: contestedPlanetId,
      currentPlanetId: contestedPlanetId,
      currentPlanetName: contestedPlanetName,
      factionId: friendFactionId,
      factionName: friendFactionName,
      career: friendCareer,
      rankTier: friendStartsOpposing ? 4 : 1,
      ambition: 'Command a sector fleet and protect home on their own terms',
      fear: 'Watching their homeworld become a pawn in a distant war',
      personality: 'Disciplined, fiercely proud, slow to forgive broken promises',
      loyalty: friendStartsOpposing ? 62 : 44,
      trust: 62,
      income: friendStartsOpposing ? 4800 : 1200,
      savings: friendStartsOpposing ? 9200 : 1600,
      familyStatus: 'Supports younger siblings back on ' + contestedPlanetName,
      secret: `Quietly kept a private comm frequency linking back to ${state.name}`,
      rivalName: officerName,
      alive: true,
      age: baseAge,
      deathYear: null,
      deathCause: null,
      lastAutonomousAction: `Growing up beside you on ${contestedPlanetName}, studying tactical charts at night.`,
      history: [
        {
          year: state.currentYear,
          age: baseAge,
          summary: `Met as childhood friends on ${contestedPlanetName}.`,
        },
      ],
    },
    {
      id: 'lg5_witness',
      name: witnessName,
      role: 'civilian_witness',
      roleLabel: 'Civic Medic & Assembly Advocate',
      homePlanetId: contestedPlanetId,
      currentPlanetId: contestedPlanetId,
      currentPlanetName: contestedPlanetName,
      factionId: state.factionId,
      factionName: homeFactionName,
      career: 'District Clinic Director',
      rankTier: 2,
      ambition: 'Win a seat on the planetary assembly to safeguard civilian relief',
      fear: 'Losing patients when orbital politics cut off medical shipments',
      personality: 'Principled, sharp-eyed, remembers every debt of conscience',
      loyalty: 50,
      trust: 28,
      income: 2600,
      savings: 4100,
      familyStatus: 'Married with two children in the lower starport ward',
      secret: 'Maintains an unredacted casualty ledger hidden from military censors',
      rivalName: officerName,
      alive: true,
      age: Math.max(24, baseAge + 5),
      deathYear: null,
      deathCause: null,
      lastAutonomousAction: `Stockpiling bacta canisters at ${contestedPlanetName}'s civic ward.`,
      history: [
        {
          year: state.currentYear,
          age: Math.max(24, baseAge + 5),
          summary: `Organizing civilian emergency clinics on ${contestedPlanetName}.`,
        },
      ],
    },
    {
      id: 'lg5_officer',
      name: officerName,
      role: 'commanding_officer',
      roleLabel: 'Sector Security Commander',
      homePlanetId: contestedPlanetId,
      currentPlanetId: contestedPlanetId,
      currentPlanetName: contestedPlanetName,
      factionId: state.factionId,
      factionName: homeFactionName,
      career: /independent/i.test(homeFactionName)
        ? 'Planetary Security Officer'
        : `${homeFactionName} Sector Officer`,
      rankTier: 4,
      ambition: 'Earn a seat on High Command through spotless discipline',
      fear: 'A public tribunal scandal ruining thirty years of service',
      personality: 'By-the-book, calculating, respects results over speeches',
      loyalty: 82,
      trust: 18,
      income: 5400,
      savings: 14500,
      familyStatus: 'Widowed veteran from a career naval family',
      secret: 'Signed a sealed contingency order authorizing hard perimeter lockdowns',
      rivalName: friendName,
      alive: true,
      age: Math.max(34, baseAge + 14),
      deathYear: null,
      deathCause: null,
      lastAutonomousAction: `Drafting orbital defense directives for ${contestedPlanetName}.`,
      history: [
        {
          year: state.currentYear,
          age: Math.max(34, baseAge + 14),
          summary: `Assigned to oversee garrison readiness on ${contestedPlanetName}.`,
        },
      ],
    },
    {
      id: 'lg5_broker',
      name: brokerName,
      role: 'local_broker',
      roleLabel: 'Port Broker & Archivist',
      homePlanetId: contestedPlanetId,
      currentPlanetId: contestedPlanetId,
      currentPlanetName: contestedPlanetName,
      factionId: 'independent',
      factionName: 'Independent Guild',
      career: 'Starport Cargo Broker',
      rankTier: 2,
      ambition: 'Keep independent freight lanes open no matter which banner flies overhead',
      fear: 'Bankruptcy or confiscation during martial law',
      personality: 'Pragmatic, gossipy, fiercely protective of old manifests',
      loyalty: 25,
      trust: 34,
      income: 3100,
      savings: 6800,
      familyStatus: 'Runs a family warehouse near Bay 4',
      secret: 'Copies every classified transit manifest onto offline datacards',
      rivalName: officerName,
      alive: true,
      age: Math.max(26, baseAge + 7),
      deathYear: null,
      deathCause: null,
      lastAutonomousAction: `Tracking grain futures and freight tariffs across ${contestedPlanetName}.`,
      history: [
        {
          year: state.currentYear,
          age: Math.max(26, baseAge + 7),
          summary: `Opened independent freight ledgers on ${contestedPlanetName}.`,
        },
      ],
    },
  ];
}

export function getNpc(lg: LivingGalaxy5State, role: LivingGalaxyNpcRole): AutonomousNpc | undefined {
  return lg.npcs.find((n) => n.role === role);
}
