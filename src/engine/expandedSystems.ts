import type {
  ActiveStoryArcState,
  CharacterState,
  ChronicleEntry,
  CrewPassiveSummary,
  CrewSpecialistDef,
  GameCatalog,
  HallOfFameEntry,
  LegacyHeirloomDef,
  OwnedCrewRecord,
  RivalKind,
  RivalRecord,
  RivalResolutionMethod,
  StatCheck,
  StoryArcDef,
} from './types';
import { scaleRewardByMultiplier, spendActionPoint } from './actionPoints';
import { makeMonotonicChronicleId } from './chronicleIds';
import { getLoadoutCheckBonuses } from './sandboxFeatures';
import { applyScaledStatMods } from './statGrowth';

export type RngFn = () => number;

export const HALL_OF_FAME_STORAGE_KEY = 'sw_life_sim_hall_of_fame_v1';
export const MAX_ACTIVE_STORY_ARCS = 2;
export const MAX_ACTIVE_RIVALS = 3;
export const MAX_TOTAL_CREW = 9;

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function formatYear(year: number): string {
  if (year < 0) return `${Math.abs(year)} BBY`;
  if (year === 0) return '0 BBY';
  return `${year} ABY`;
}

function makeEntryId(prefix: string, year: number, age: number, seq: number): string {
  return makeMonotonicChronicleId(prefix, year, age, seq);
}

// ---------------------------------------------------------------------------
// 1. STARSHIP CREW ROSTER
// ---------------------------------------------------------------------------

export const STARSHIP_CREW_CATALOG: CrewSpecialistDef[] = [
  {
    id: 'crew_astromech',
    name: 'T7-V4 Astromech',
    role: 'Chief Astromech',
    species: 'T7-Series Droid',
    hireCost: 2400,
    annualUpkeep: 180,
    bonusType: 'intellect_check',
    bonusValue: 5,
    secondaryCargoIncome: 650,
    summary: '+5 Intellect Checks · +650 cr/yr nav tuning',
    description: 'Plucky astromech wired directly into hyperdrive telemetry and sensor relays.',
  },
  {
    id: 'crew_copilot',
    name: 'Nien Tallon',
    role: 'Hyperspace Copilot',
    species: 'Sullustan',
    hireCost: 3800,
    annualUpkeep: 320,
    bonusType: 'cargo_income',
    bonusValue: 1800,
    secondaryCargoIncome: 1800,
    summary: '+1,800 cr/yr freight routes · +4 Intellect Checks',
    description: 'Veteran Sullustan navigator who shaves days off Mid Rim and Kessel run vectors.',
  },
  {
    id: 'crew_gunner',
    name: 'Vexa Keld',
    role: 'Turret & Boarding Gunner',
    species: 'Mandalorian Human',
    hireCost: 5400,
    annualUpkeep: 480,
    bonusType: 'combat_check',
    bonusValue: 7,
    summary: '+7 Combat Checks · Boarding defense',
    description: 'Armor-clad Clan Keld sharpshooter stationed on dorsal quad-lasers and airlock defense.',
  },
  {
    id: 'crew_slicer',
    name: 'Zero-Bit',
    role: 'HoloNet Slicer',
    species: 'Chadra-Fan',
    hireCost: 4200,
    annualUpkeep: 360,
    bonusType: 'heat_reduction',
    bonusValue: 8,
    secondaryHeatReduction: 8,
    summary: '-8 Galactic Heat/yr · +6 Intellect Checks',
    description: 'Nocturnal transponder-spoofer who scrubs bounty beacons before port patrols lock on.',
  },
  {
    id: 'crew_med_officer',
    name: '2-1B Surgical Chief',
    role: 'Fleet Med-Bay Officer',
    species: '2-1B Medical Droid',
    hireCost: 4800,
    annualUpkeep: 420,
    bonusType: 'health_regen',
    bonusValue: 4,
    summary: '+4 Health/yr recovery · +3 All Checks',
    description: 'Precision surgical droid maintaining portable bacta micro-vats inside the crew bay.',
  },
  {
    id: 'crew_quartermaster',
    name: 'Hondo Vane',
    role: 'Cargo Quartermaster',
    species: 'Weequay',
    hireCost: 3400,
    annualUpkeep: 260,
    bonusType: 'cargo_income',
    bonusValue: 2200,
    secondaryCargoIncome: 2200,
    summary: '+2,200 cr/yr charter profits',
    description: 'Smooth-talking deck quartermaster who always finds hidden hold space for coaxium crates.',
  },
  {
    id: 'crew_diplomat',
    name: 'Liraelle Vos',
    role: 'Charter Liaison',
    species: 'Alderaanian Human',
    hireCost: 5800,
    annualUpkeep: 500,
    bonusType: 'diplomacy_check',
    bonusValue: 8,
    summary: '+8 Charisma Checks · Envoy access',
    description: 'Former consular aide skilled at clearing customs manifests and negotiating sector deals.',
  },
  {
    id: 'crew_wayseeker',
    name: 'Sora Vahn',
    role: 'Wayseeker Navigator',
    species: 'Togruta',
    hireCost: 8400,
    annualUpkeep: 700,
    bonusType: 'all_checks',
    bonusValue: 6,
    requiresForceSensitive: true,
    summary: '+6 All Checks · Force-guided astrogation',
    description: 'Independent Force mystic attuned to gravity tides in Wild Space and the Unknown Regions.',
  },
  {
    id: 'crew_bodyguard',
    name: 'HK-88 Tactical Unit',
    role: 'Security Enforcer',
    species: 'Hunter-Killer Droid',
    hireCost: 9200,
    annualUpkeep: 780,
    bonusType: 'combat_check',
    bonusValue: 10,
    minRankTier: 3,
    summary: '+10 Combat Checks · Elite rival deterrence',
    description: 'Vintage assassination chassis reprogrammed for high-stakes executive defense and rival sweeps.',
  },
  {
    id: 'crew_ace_pilot',
    name: 'Dax Corrin',
    role: 'Lead Wingman & Broker',
    species: 'Corellian Human',
    hireCost: 6800,
    annualUpkeep: 560,
    bonusType: 'cargo_income',
    bonusValue: 2800,
    secondaryCargoIncome: 2800,
    summary: '+2,800 cr/yr escort runs · +4 Combat Checks',
    description: 'Corellian flight instructor who runs high-margin courier escorts alongside your flagship.',
  },
];

export function getMaxCrewCapacity(state: CharacterState): number {
  const shipsCount = state.ownedStarshipIds?.length ?? 0;
  if (shipsCount <= 0) return 0;
  return Math.min(MAX_TOTAL_CREW, shipsCount * 3);
}

export function getCrewPassiveBonuses(state: CharacterState): CrewPassiveSummary {
  const summary: CrewPassiveSummary = {
    allChecks: 0,
    combatChecks: 0,
    intellectChecks: 0,
    charismaChecks: 0,
    healthRegen: 0,
    annualCargoIncome: 0,
    annualHeatMitigation: 0,
    annualUpkeep: 0,
  };

  for (const member of state.shipCrew ?? []) {
    summary.annualUpkeep += member.annualUpkeep ?? 0;
    if (member.secondaryCargoIncome) {
      summary.annualCargoIncome += member.secondaryCargoIncome;
    }
    if (member.secondaryHeatReduction) {
      summary.annualHeatMitigation += member.secondaryHeatReduction;
    }

    switch (member.bonusType) {
      case 'all_checks':
        summary.allChecks += member.bonusValue;
        break;
      case 'combat_check':
        summary.combatChecks += member.bonusValue;
        break;
      case 'intellect_check':
        summary.intellectChecks += member.bonusValue;
        break;
      case 'diplomacy_check':
        summary.charismaChecks += member.bonusValue;
        break;
      case 'health_regen':
        summary.healthRegen += member.bonusValue;
        summary.allChecks += 3;
        break;
      case 'cargo_income':
        if (!member.secondaryCargoIncome) {
          summary.annualCargoIncome += member.bonusValue;
        }
        if (member.id === 'crew_copilot') summary.intellectChecks += 4;
        if (member.id === 'crew_ace_pilot') summary.combatChecks += 4;
        break;
      case 'heat_reduction':
        if (!member.secondaryHeatReduction) {
          summary.annualHeatMitigation += member.bonusValue;
        }
        summary.intellectChecks += 6;
        break;
    }
  }

  return summary;
}

export function checkCrewRecruitEligibility(
  state: CharacterState,
  crewDef: CrewSpecialistDef
): { eligible: boolean; reasons: string[] } {
  const reasons: string[] = [];
  if (!state.alive) reasons.push('Character is deceased');
  if (state.prison) reasons.push('Unavailable while incarcerated');
  if (state.age < 18) reasons.push('Requires Age 18+');
  const shipsCount = state.ownedStarshipIds?.length ?? 0;
  if (shipsCount <= 0) reasons.push('Buy at least 1 starship first');
  const currentCrew = state.shipCrew ?? [];
  if (currentCrew.some((c) => c.id === crewDef.id)) reasons.push('Already on crew');
  const cap = getMaxCrewCapacity(state);
  if (shipsCount > 0 && currentCrew.length >= cap) {
    reasons.push(`Crew quarters full (${currentCrew.length}/${cap} — buy more ships for extra berths)`);
  }
  if (crewDef.requiresForceSensitive && !state.forceSensitive) {
    reasons.push('Requires Force Sensitivity');
  }
  if (crewDef.minRankTier && (state.highestRankTier ?? 1) < crewDef.minRankTier) {
    reasons.push(`Requires Rank Tier ${crewDef.minRankTier}+`);
  }
  if (state.credits < crewDef.hireCost) {
    reasons.push(`Need ${crewDef.hireCost.toLocaleString()} credits`);
  }
  return { eligible: reasons.length === 0, reasons };
}

export function recruitShipCrew(
  state: CharacterState,
  crewId: string
): { state: CharacterState; success: boolean; message: string } {
  const def = STARSHIP_CREW_CATALOG.find((c) => c.id === crewId);
  if (!def) return { state, success: false, message: 'Crew specialist not found.' };

  const check = checkCrewRecruitEligibility(state, def);
  if (!check.eligible) {
    return { state, success: false, message: check.reasons[0] ?? 'Cannot recruit specialist.' };
  }

  const record: OwnedCrewRecord = {
    id: def.id,
    name: def.name,
    role: def.role,
    species: def.species,
    hiredYear: state.currentYear,
    annualUpkeep: def.annualUpkeep,
    bonusType: def.bonusType,
    bonusValue: def.bonusValue,
    secondaryCargoIncome: def.secondaryCargoIncome,
    secondaryHeatReduction: def.secondaryHeatReduction,
    summary: def.summary,
  };

  const entry: ChronicleEntry = {
    id: makeEntryId('crew_hire', state.currentYear, state.age, state.chronicle.length + 1),
    year: state.currentYear,
    age: state.age,
    type: 'life',
    title: `Recruited ${def.name} (${def.role})`,
    body: `Signed ${def.name} onto your flagship roster for ${def.hireCost.toLocaleString()} cr (${def.summary}).`,
  };

  return {
    success: true,
    message: `Hired ${def.name} as ${def.role} (-${def.hireCost.toLocaleString()} cr).`,
    state: {
      ...state,
      credits: state.credits - def.hireCost,
      shipCrew: [...(state.shipCrew ?? []), record],
      stats: { ...state.stats, morale: clamp(state.stats.morale + 3, 0, 100) },
      chronicle: [entry, ...state.chronicle].slice(0, 120),
    },
  };
}

export function dismissShipCrew(
  state: CharacterState,
  crewId: string
): { state: CharacterState; success: boolean; message: string } {
  const currentCrew = state.shipCrew ?? [];
  const existing = currentCrew.find((c) => c.id === crewId);
  if (!existing) {
    return { state, success: false, message: 'Crew specialist is not on your roster.' };
  }

  const entry: ChronicleEntry = {
    id: makeEntryId('crew_dismiss', state.currentYear, state.age, state.chronicle.length + 1),
    year: state.currentYear,
    age: state.age,
    type: 'life',
    title: `Mustered Out: ${existing.name}`,
    body: `Parted ways amicably with ${existing.name} (${existing.role}), saving ${existing.annualUpkeep.toLocaleString()} cr/yr in crew stipends.`,
  };

  return {
    success: true,
    message: `Released ${existing.name} from shipboard duty.`,
    state: {
      ...state,
      shipCrew: currentCrew.filter((c) => c.id !== crewId),
      chronicle: [entry, ...state.chronicle].slice(0, 120),
    },
  };
}

// ---------------------------------------------------------------------------
// 2. PERSISTENT RIVALS & BOUNTY CONTRACTS
// ---------------------------------------------------------------------------

const RIVAL_TEMPLATES: Array<{
  name: string;
  title: string;
  species: string;
  kind: RivalKind;
  reason: string;
}> = [
  {
    name: 'Vornak Krell',
    title: 'Guild Chain-Code Tracker',
    species: 'Trandoshan',
    kind: 'bounty_hunter',
    reason: 'Picked up an active sector puck issued against your transponder.',
  },
  {
    name: 'Sera Vexx',
    title: 'Crimson Dawn Enforcer',
    species: 'Mirialan',
    kind: 'syndicate_enforcer',
    reason: 'Seeks to collect tribute after your operations cut across syndicate lanes.',
  },
  {
    name: 'Kallus Dran',
    title: 'Ambitious Sector Rival',
    species: 'Human',
    kind: 'career_rival',
    reason: 'Vying for your exact command chair through backroom whispers and sabotage.',
  },
  {
    name: 'Zorik Fett-Bane',
    title: 'Armored Mercenary Hunter',
    species: 'Zabrak',
    kind: 'bounty_hunter',
    reason: 'Hired by off-world brokers to bring you in dead or alive.',
  },
  {
    name: 'Mirella Solis',
    title: 'Vigo Audit Assassin',
    species: 'Falleen',
    kind: 'syndicate_enforcer',
    reason: 'Dispatched after underworld rumors linked your name to missing vault ledgers.',
  },
  {
    name: 'Commodore Torin Vance',
    title: 'Hardline Flag Rival',
    species: 'Human',
    kind: 'career_rival',
    reason: 'Blames your meteoric rise for sidelining his own inner-circle promotions.',
  },
  {
    name: 'IG-74 Interceptor',
    title: 'Autonomous Bounty Droid',
    species: 'Assassin Droid',
    kind: 'bounty_hunter',
    reason: 'Locked onto your bio-signature after heightened Galactic Heat alerts.',
  },
  {
    name: 'Jarek Tann',
    title: 'Pyke Security Captain',
    species: 'Human',
    kind: 'syndicate_enforcer',
    reason: 'Hunting rivals accused of skimming spice tariffs along the Kessel corridor.',
  },
];

export function getEraAccurateRivalTemplates(eraId?: string): Array<{
  name: string;
  title: string;
  species: string;
  kind: RivalKind;
  reason: string;
}> {
  const era = (eraId ?? '').toLowerCase();
  if (era === 'dawn_of_jedi' || era === 'dawn_of_the_jedi') {
    return [
      {
        name: 'Vornak Krell',
        title: 'Tythonian Blood-Tracker',
        species: 'Cathar',
        kind: 'bounty_hunter',
        reason: 'Picked up a temple bailiff writ issued against your caravan.',
      },
      {
        name: 'Sera Vexx',
        title: 'Shikaakwa Clan Enforcer',
        species: 'Mirialan',
        kind: 'syndicate_enforcer',
        reason: 'Seeks to collect tribute after your operations cut across Despot clan lanes.',
      },
      {
        name: 'Kallus Dran',
        title: 'Ambitious Temple Rival',
        species: 'Human',
        kind: 'career_rival',
        reason: 'Vying for your exact council seat through backroom whispers and sabotage.',
      },
      {
        name: 'Zorik Kaleth',
        title: 'Flesh Raider Mercenary Hunter',
        species: 'Zabrak',
        kind: 'bounty_hunter',
        reason: 'Hired by off-world brokers to bring you in dead or alive.',
      },
      {
        name: 'Mirella Solis',
        title: 'Kesh Syndicate Assassin',
        species: 'Sith Pureblood',
        kind: 'syndicate_enforcer',
        reason: 'Dispatched after underworld rumors linked your name to missing vault ledgers.',
      },
      {
        name: 'Master Torin Vance',
        title: 'Hardline Conclave Rival',
        species: 'Human',
        kind: 'career_rival',
        reason: 'Blames your meteoric rise for sidelining his own inner-circle promotions.',
      },
    ];
  }
  if (era === 'old_republic' || era === 'mandalorian_wars') {
    return [
      {
        name: 'Vornak Krell',
        title: 'Bounty Brokers Tracker',
        species: 'Trandoshan',
        kind: 'bounty_hunter',
        reason: 'Picked up an active Exchange bounty puck issued against your transponder.',
      },
      {
        name: 'Sera Vexx',
        title: 'Exchange Syndicate Enforcer',
        species: 'Mirialan',
        kind: 'syndicate_enforcer',
        reason: 'Seeks to collect tribute after your operations cut across Exchange spice lanes.',
      },
      {
        name: 'Kallus Dran',
        title: 'Ambitious Sector Rival',
        species: 'Human',
        kind: 'career_rival',
        reason: 'Vying for your exact command chair through backroom whispers and sabotage.',
      },
      {
        name: 'Zorik Ordo',
        title: 'Mandalorian Mercenary Hunter',
        species: 'Zabrak',
        kind: 'bounty_hunter',
        reason: 'Hired by Czerka & off-world brokers to bring you in dead or alive.',
      },
      {
        name: 'Mirella Solis',
        title: 'GenoHaradan Audit Assassin',
        species: 'Falleen',
        kind: 'syndicate_enforcer',
        reason: 'Dispatched after underworld rumors linked your name to missing vault ledgers.',
      },
      {
        name: 'Commodore Torin Vance',
        title: 'Hardline Flag Rival',
        species: 'Human',
        kind: 'career_rival',
        reason: 'Blames your meteoric rise for sidelining his own inner-circle promotions.',
      },
      {
        name: 'HK-49 Interceptor',
        title: 'Autonomous Hunter-Killer Droid',
        species: 'Assassin Droid',
        kind: 'bounty_hunter',
        reason: 'Locked onto your bio-signature after heightened Galactic Heat alerts.',
      },
    ];
  }
  if (era === 'high_republic') {
    return RIVAL_TEMPLATES.map((t) =>
      t.title === 'Crimson Dawn Enforcer'
        ? { ...t, title: 'Nihil Tempest Enforcer' }
        : t.name === 'Zorik Fett-Bane'
          ? { ...t, name: 'Zorik San-Bane', title: 'Outer Rim Mercenary Hunter' }
          : t
    );
  }
  if (era === 'new_republic' || era === 'rise_of_first_order' || era === 'new_jedi_order') {
    return RIVAL_TEMPLATES.map((t) =>
      t.title === 'Crimson Dawn Enforcer'
        ? { ...t, title: 'Imperial Remnant Warlord Enforcer' }
        : t.title === 'Ambitious Sector Rival'
          ? { ...t, title: 'New Republic Sector Rival' }
          : t
    );
  }
  return RIVAL_TEMPLATES;
}

export function getEffectiveStatForExpanded(
  state: CharacterState,
  check: StatCheck | StatCheck['stat']
): number {
  const statKey = typeof check === 'string' ? check : check.stat;
  const crew = getCrewPassiveBonuses(state);
  const loadout = getLoadoutCheckBonuses(state);
  let base = 0;
  if (statKey === 'forceLevel') base = state.forceLevel;
  else if (statKey === 'intelligence' || statKey === 'intellect') base = state.stats.intellect;
  else base = state.stats[statKey];

  let bonus = crew.allChecks + loadout.all;
  if (statKey === 'combat') bonus += crew.combatChecks + loadout.combat;
  if (statKey === 'charisma') bonus += crew.charismaChecks + loadout.charisma;
  if (statKey === 'intellect' || statKey === 'intelligence') {
    bonus += crew.intellectChecks + loadout.intellect;
  }
  if (statKey === 'forceLevel') {
    bonus += loadout.forceLevel;
  }

  for (const gear of state.ownedUniqueGear ?? []) {
    if (gear.passiveBonus.type === 'all_checks') bonus += gear.passiveBonus.value;
    if (statKey === 'combat' && gear.passiveBonus.type === 'combat_check') {
      bonus += gear.passiveBonus.value;
    }
    if (statKey === 'charisma' && gear.passiveBonus.type === 'diplomacy_check') {
      bonus += gear.passiveBonus.value;
    }
    if (
      (statKey === 'intellect' || statKey === 'intelligence') &&
      gear.passiveBonus.type === 'intellect_check'
    ) {
      bonus += gear.passiveBonus.value;
    }
  }
  return base + bonus;
}

export function maybeSpawnAnnualRival(
  state: CharacterState,
  catalog: GameCatalog,
  rng: RngFn = Math.random
): { newRival: RivalRecord | null; logEntry: ChronicleEntry | null } {
  if (!state.alive || state.prison || state.age < 18) {
    return { newRival: null, logEntry: null };
  }
  const existing = state.rivals ?? [];
  const active = existing.filter((r) => r.status === 'active');
  if (active.length >= MAX_ACTIVE_RIVALS) {
    return { newRival: null, logEntry: null };
  }

  const heat = state.galactic_heat ?? 0;
  const corruption = state.politicalCorruption ?? 0;
  const notoriety = state.crimeNotoriety ?? 0;
  const rankTier = state.highestRankTier ?? 1;

  let candidateKind: RivalKind | null = null;
  let spawnChance = 0;
  if (heat >= 40 || notoriety >= 35) {
    candidateKind = 'bounty_hunter';
    spawnChance = 0.34;
  } else if (corruption >= 35 || state.criminalRecord >= 2) {
    candidateKind = 'syndicate_enforcer';
    spawnChance = 0.28;
  } else if (rankTier >= 5 || (state.currentJobId && rng() < 0.14)) {
    candidateKind = 'career_rival';
    spawnChance = 0.22;
  }

  if (!candidateKind || rng() >= spawnChance) {
    return { newRival: null, logEntry: null };
  }

  const templates = getEraAccurateRivalTemplates(state.eraId);
  const usedNames = new Set(existing.map((r) => r.name));
  const pool = templates.filter((t) => t.kind === candidateKind && !usedNames.has(t.name));
  const fallbackPool = templates.filter((t) => !usedNames.has(t.name));
  const picked =
    pool[Math.floor(rng() * pool.length)] ??
    fallbackPool[Math.floor(rng() * fallbackPool.length)];
  if (!picked) return { newRival: null, logEntry: null };

  const era = catalog.eras.find((e) => e.id === state.eraId);
  const rivalFactions = (era?.activeFactions ?? [state.factionId]).filter(
    (fid) => fid !== state.factionId
  );
  const factionId =
    candidateKind === 'bounty_hunter'
      ? 'bounty_hunters_guild'
      : candidateKind === 'career_rival'
        ? state.factionId
        : rivalFactions[Math.floor(rng() * Math.max(1, rivalFactions.length))] ?? 'hutt_cartel';

  const threatLevel = clamp(36 + rankTier * 5 + Math.floor(heat * 0.25) + Math.floor(rng() * 14), 35, 92);
  const bountyAmount = Math.round((2400 + threatLevel * 75 + rankTier * 500) / 100) * 100;

  const newRival: RivalRecord = {
    id: `rival_${state.currentYear}_${Math.floor(rng() * 100000)}`,
    name: picked.name,
    title: picked.title,
    species: picked.species,
    factionId,
    kind: picked.kind,
    threatLevel,
    bountyAmount,
    status: 'active',
    spawnYear: state.currentYear,
    lastEncounterYear: state.currentYear,
    reason: picked.reason,
  };

  const logEntry: ChronicleEntry = {
    id: makeEntryId('rival_spawn', state.currentYear, state.age, state.chronicle.length + 1),
    year: state.currentYear,
    age: state.age,
    type: 'warning',
    title: `Rival Marked: ${picked.name}`,
    body: `${picked.name} (${picked.title}) has entered the sector targeting you. ${picked.reason}`,
  };

  return { newRival, logEntry };
}

export function resolveAnnualRivalPressure(
  rivals: RivalRecord[],
  state: CharacterState,
  rng: RngFn = Math.random
): {
  rivals: RivalRecord[];
  healthDelta: number;
  moraleDelta: number;
  creditsDelta: number;
  repDelta: number;
  logEntries: ChronicleEntry[];
} {
  let healthDelta = 0;
  let moraleDelta = 0;
  let creditsDelta = 0;
  let repDelta = 0;
  const logEntries: ChronicleEntry[] = [];

  const updated = rivals.map((rival) => {
    if (rival.status !== 'active' || state.prison) return rival;
    // Escalate pressure every 2+ years if ignored
    if (state.currentYear - rival.lastEncounterYear < 1 || rng() >= 0.36) {
      return rival;
    }

    if (rival.kind === 'bounty_hunter') {
      const dmg = 6 + Math.floor(rng() * 8);
      healthDelta -= dmg;
      moraleDelta -= 5;
      logEntries.push({
        id: makeEntryId('rival_ambush', state.currentYear, state.age, logEntries.length + 1),
        year: state.currentYear,
        age: state.age,
        type: 'warning',
        title: `Ambush by ${rival.name}`,
        body: `Bounty hunter ${rival.name} staged a starport ambush! You fought clear (-${dmg} Health), though the contract remains live.`,
      });
    } else if (rival.kind === 'syndicate_enforcer') {
      const loss = Math.min(Math.max(0, state.credits), 1200 + rival.threatLevel * 20);
      creditsDelta -= loss;
      moraleDelta -= 4;
      logEntries.push({
        id: makeEntryId('rival_extort', state.currentYear, state.age, logEntries.length + 1),
        year: state.currentYear,
        age: state.age,
        type: 'warning',
        title: `Syndicate Squeeze: ${rival.name}`,
        body: `${rival.name} disrupted your off-world shipments, costing ${loss.toLocaleString()} credits.`,
      });
    } else {
      repDelta -= 6;
      moraleDelta -= 4;
      logEntries.push({
        id: makeEntryId('rival_smear', state.currentYear, state.age, logEntries.length + 1),
        year: state.currentYear,
        age: state.age,
        type: 'warning',
        title: `Backroom Sabotage: ${rival.name}`,
        body: `${rival.name} leaked damaging reports to faction command (-6 Faction Standing).`,
      });
    }

    return {
      ...rival,
      threatLevel: clamp(rival.threatLevel + 3, 25, 96),
      lastEncounterYear: state.currentYear,
    };
  });

  return { rivals: updated, healthDelta, moraleDelta, creditsDelta, repDelta, logEntries };
}

export function scanForRivalLead(
  state: CharacterState,
  catalog: GameCatalog,
  rng: RngFn = Math.random
): { state: CharacterState; success: boolean; message: string } {
  if (!state.alive) return { state, success: false, message: 'Character is deceased.' };
  if (state.prison) return { state, success: false, message: 'Unavailable while incarcerated.' };
  if (state.age < 18) return { state, success: false, message: 'Requires Age 18+.' };
  const apPrecheck = spendActionPoint(state, 'rival:scan_lead');
  if (!apPrecheck.allowed) {
    return { state, success: false, message: apPrecheck.message };
  }

  const existing = state.rivals ?? [];
  const active = existing.filter((r) => r.status === 'active');
  if (active.length >= MAX_ACTIVE_RIVALS) {
    return {
      state,
      success: false,
      message: `Already tracking ${MAX_ACTIVE_RIVALS} active rivals — resolve one first.`,
    };
  }

  const templates = getEraAccurateRivalTemplates(state.eraId);
  const usedNames = new Set(existing.map((r) => r.name));
  const pool = templates.filter((t) => !usedNames.has(t.name));
  const picked = pool[Math.floor(rng() * pool.length)] ?? templates[0]!;
  const rankTier = state.highestRankTier ?? 1;
  const threatLevel = clamp(38 + rankTier * 4 + Math.floor(rng() * 14), 35, 90);
  const bountyAmount = Math.round((2600 + threatLevel * 85) / 100) * 100;
  const era = catalog.eras.find((e) => e.id === state.eraId);
  const factionId =
    picked.kind === 'bounty_hunter'
      ? 'bounty_hunters_guild'
      : picked.kind === 'career_rival'
        ? state.factionId
        : era?.activeFactions.find((f) => f !== state.factionId) ?? 'hutt_cartel';

  const newRival: RivalRecord = {
    id: `rival_${state.currentYear}_${Math.floor(rng() * 100000)}`,
    name: picked.name,
    title: picked.title,
    species: picked.species,
    factionId,
    kind: picked.kind,
    threatLevel,
    bountyAmount,
    status: 'active',
    spawnYear: state.currentYear,
    lastEncounterYear: state.currentYear,
    reason: picked.reason,
  };

  const entry: ChronicleEntry = {
    id: makeEntryId('rival_scan', state.currentYear, state.age, state.chronicle.length + 1),
    year: state.currentYear,
    age: state.age,
    type: 'faction',
    title: `Bounty Target Intercepted: ${picked.name}`,
    body: `Your sensors locked onto ${picked.name} (${picked.title}). Threat rating ${threatLevel}/100 · Bounty ${bountyAmount.toLocaleString()} cr.`,
  };

  return {
    success: true,
    message: `Located rival ${picked.name} (${picked.title}) — bounty ${bountyAmount.toLocaleString()} cr.`,
    state: {
      ...apPrecheck.state,
      rivals: [newRival, ...existing],
      chronicle: [entry, ...state.chronicle].slice(0, 120),
    },
  };
}

export function resolveRivalEncounter(
  state: CharacterState,
  rivalId: string,
  method: RivalResolutionMethod,
  rng: RngFn = Math.random
): { state: CharacterState; success: boolean; won: boolean; message: string } {
  if (!state.alive) return { state, success: false, won: false, message: 'Character is deceased.' };
  if (state.prison) return { state, success: false, won: false, message: 'Unavailable while incarcerated.' };
  const apPrecheck = spendActionPoint(state, `rival:encounter:${method}`);
  if (!apPrecheck.allowed) {
    return { state, success: false, won: false, message: apPrecheck.message };
  }

  const rivals = state.rivals ?? [];
  const target = rivals.find((r) => r.id === rivalId);
  if (!target || target.status !== 'active') {
    return { state, success: false, won: false, message: 'Active rival not found.' };
  }

  if (method === 'bribe') {
    if (state.credits < target.bountyAmount) {
      return {
        state,
        success: false,
        won: false,
        message: `Need ${target.bountyAmount.toLocaleString()} credits to buy off this contract.`,
      };
    }
    const updated = rivals.map((r) =>
      r.id === rivalId ? { ...r, status: 'bought_off' as const, lastEncounterYear: state.currentYear } : r
    );
    const entry: ChronicleEntry = {
      id: makeEntryId('rival_bribe', state.currentYear, state.age, state.chronicle.length + 1),
      year: state.currentYear,
      age: state.age,
      type: 'faction',
      title: `Contract Bought Off: ${target.name}`,
      body: `Paid ${target.bountyAmount.toLocaleString()} cr through an off-world escrow broker to clear ${target.name}'s pursuit (-12 Heat).`,
    };
    return {
      success: true,
      won: true,
      message: `Bought off ${target.name} for ${target.bountyAmount.toLocaleString()} cr (-12 Heat).`,
      state: {
        ...apPrecheck.state,
        credits: state.credits - target.bountyAmount,
        galactic_heat: Math.max(0, (state.galactic_heat ?? 0) - 12),
        rivals: updated,
        chronicle: [entry, ...state.chronicle].slice(0, 120),
      },
    };
  }

  const check: StatCheck =
    method === 'confront'
      ? { stat: 'combat', threshold: target.threatLevel }
      : method === 'outmaneuver'
        ? { stat: 'intellect', threshold: Math.max(25, target.threatLevel - 6) }
        : { stat: 'charisma', threshold: Math.max(28, target.threatLevel - 4) };

  const currentStat = getEffectiveStatForExpanded(state, check);
  const diff = currentStat - check.threshold;
  const winProb = clamp(0.55 + diff * 0.015, 0.2, 0.96);
  const won = rng() < winProb;

  if (!won) {
    const wound = method === 'confront' ? 12 : 4;
    const fine = method === 'outmaneuver' ? Math.min(state.credits, 900) : 0;
    const updated = rivals.map((r) =>
      r.id === rivalId
        ? {
            ...r,
            threatLevel: clamp(r.threatLevel + 6, 20, 96),
            lastEncounterYear: state.currentYear,
          }
        : r
    );
    const entry: ChronicleEntry = {
      id: makeEntryId('rival_fail', state.currentYear, state.age, state.chronicle.length + 1),
      year: state.currentYear,
      age: state.age,
      type: 'warning',
      title: `Escaped by ${target.name}`,
      body: `${target.name} countered your ${method} attempt! (-${wound} Health${fine > 0 ? `, -${fine} cr` : ''}).`,
    };
    return {
      success: true,
      won: false,
      message: `${target.name} slipped the trap! (-${wound} Health${fine > 0 ? `, -${fine} cr` : ''}).`,
      state: {
        ...apPrecheck.state,
        credits: state.credits - fine,
        stats: {
          ...apPrecheck.state.stats,
          health: clamp(apPrecheck.state.stats.health - wound, 5, 100),
          morale: clamp(apPrecheck.state.stats.morale - 6, 0, 100),
        },
        rivals: updated,
        chronicle: [entry, ...state.chronicle].slice(0, 120),
      },
    };
  }

  // Victory path!
  if (method === 'flip') {
    const updated = rivals.map((r) =>
      r.id === rivalId ? { ...r, status: 'allied' as const, lastEncounterYear: state.currentYear } : r
    );
    const newCompanion = {
      id: `rel_rival_${rivalId}`,
      name: target.name,
      role: `Former Rival (${target.title})`,
      species: target.species,
      affinity: 68,
    };
    const nextRels = state.relationships.some((r) => r.name === target.name)
      ? state.relationships
      : [...state.relationships, newCompanion];

    const flipScaled = applyScaledStatMods(apPrecheck.state, {
      charisma: Math.max(1, scaleRewardByMultiplier(4, apPrecheck.multiplier)),
      morale: scaleRewardByMultiplier(10, apPrecheck.multiplier),
    });
    const entry: ChronicleEntry = {
      id: makeEntryId('rival_flip', state.currentYear, state.age, state.chronicle.length + 1),
      year: state.currentYear,
      age: state.age,
      type: 'faction',
      title: `Turned Rival Into Ally: ${target.name}`,
      body: `Through sharp diplomacy you persuaded ${target.name} to abandon the vendetta and join your inner circle (+${flipScaled.applied.charisma} Charisma, +7 Merit).`,
    };
    return {
      success: true,
      won: true,
      message: `Flipped ${target.name} into a loyal ally! (+${flipScaled.applied.charisma} Charisma, +7 Merit)`,
      state: {
        ...apPrecheck.state,
        promotionMerit: clamp((state.promotionMerit ?? 0) + scaleRewardByMultiplier(7, apPrecheck.multiplier), 0, 100),
        stats: flipScaled.stats,
        statProgress: flipScaled.statProgress,
        relationships: nextRels,
        rivals: updated,
        chronicle: [entry, ...state.chronicle].slice(0, 120),
      },
    };
  }

  const reward = scaleRewardByMultiplier(target.bountyAmount, apPrecheck.multiplier);
  const updated = rivals.map((r) =>
    r.id === rivalId ? { ...r, status: 'defeated' as const, lastEncounterYear: state.currentYear } : r
  );
  const nextCredits = state.credits + reward;
  const winScaled = applyScaledStatMods(apPrecheck.state, {
    combat: method === 'confront' ? Math.max(1, scaleRewardByMultiplier(4, apPrecheck.multiplier)) : 0,
    intellect: method === 'outmaneuver' ? Math.max(1, scaleRewardByMultiplier(4, apPrecheck.multiplier)) : 0,
    morale: scaleRewardByMultiplier(8, apPrecheck.multiplier),
  });
  const entry: ChronicleEntry = {
    id: makeEntryId('rival_win', state.currentYear, state.age, state.chronicle.length + 1),
    year: state.currentYear,
    age: state.age,
    type: 'career',
    title: `Neutralized Rival: ${target.name}`,
    body:
      method === 'confront'
        ? `Defeated ${target.name} in decisive action and claimed ${reward.toLocaleString()} cr in seized bounty gear (+${winScaled.applied.combat} Combat, +6 Merit).`
        : `Outmaneuvered ${target.name}'s network, clearing your trail and seizing ${reward.toLocaleString()} cr (+${winScaled.applied.intellect} Intellect, -10 Heat, +5 Merit).`,
  };

  return {
    success: true,
    won: true,
    message: `Neutralized ${target.name}! +${reward.toLocaleString()} cr`,
    state: {
      ...apPrecheck.state,
      credits: nextCredits,
      peakCredits: Math.max(state.peakCredits, nextCredits),
      galactic_heat:
        method === 'outmaneuver'
          ? Math.max(0, (state.galactic_heat ?? 0) - 10)
          : state.galactic_heat ?? 0,
      promotionMerit: clamp((state.promotionMerit ?? 0) + scaleRewardByMultiplier(method === 'confront' ? 6 : 5, apPrecheck.multiplier), 0, 100),
      stats: winScaled.stats,
      statProgress: winScaled.statProgress,
      rivals: updated,
      chronicle: [entry, ...state.chronicle].slice(0, 120),
    },
  };
}

// ---------------------------------------------------------------------------
// 3. MULTI-YEAR BRANCHING STORY ARCS
// ---------------------------------------------------------------------------

export const STORY_ARCS_CATALOG: StoryArcDef[] = [
  {
    id: 'arc_lost_holocron',
    title: 'The Shattered Holocron of Tython',
    subtitle: '3-stage Force archaeology saga across Deep Core ruins',
    category: 'force',
    minAge: 18,
    requiresForceSensitive: true,
    startCost: 1200,
    finaleCredits: 16000,
    finaleMerit: 12,
    finaleStatBonuses: { intellect: 6, forceLevel: 12, morale: 14 },
    finaleSummary: '+16,000 cr · +12 Force · +6 Intellect · +12 Promotion Merit',
    stages: [
      {
        stageNumber: 1,
        title: 'Stage 1: Decode the Tho Yor Shard',
        prompt: 'Reconstruct lost Tythonian star-charts carved into an ancient prism.',
        statCheck: { stat: 'intellect', threshold: 45 },
        cautiousCost: 1500,
        skillRewardCredits: 2800,
        skillOutcomeText: 'Your translation unlocked the lost Deep Core coordinates (+2,800 cr).',
        cautiousOutcomeText: 'Hired Coruscant archivist translators to chart the Deep Core route.',
      },
      {
        stageNumber: 2,
        title: 'Stage 2: Cross the Bogan Storm Front',
        prompt: 'Guide your expedition past Ashla-Bogan gravity squalls and sentinel droids.',
        statCheck: { stat: 'forceLevel', threshold: 38 },
        cautiousCost: 2200,
        skillRewardCredits: 4200,
        skillOutcomeText: 'You guided the shuttle purely through Force instinct (+4,200 cr).',
        cautiousOutcomeText: 'Used shielded surveyor drones to clear a safe landing corridor.',
      },
      {
        stageNumber: 3,
        title: 'Stage 3: Bind the Je’daii Holocron',
        prompt: 'Pass the Gatekeeper’s final test of balance inside the sunken sanctuary.',
        statCheck: { stat: 'forceLevel', threshold: 52 },
        cautiousCost: 3000,
        skillRewardCredits: 16000,
        skillOutcomeText: 'The Holocron opened cleanly, flooding your mind with ancient balance.',
        cautiousOutcomeText: 'Sealed the vault safely and logged its wisdom for your Order.',
      },
    ],
  },
  {
    id: 'arc_kessel_run',
    title: 'The Kessel Maw Coaxium Run',
    subtitle: '3-stage smuggling & blockade thriller in the Akkadese Maw',
    category: 'underworld',
    minAge: 18,
    requiresStarship: true,
    startCost: 1800,
    finaleCredits: 28000,
    finaleMerit: 10,
    finaleStatBonuses: { combat: 6, intellect: 5, morale: 12 },
    finaleSummary: '+28,000 cr · +6 Combat · +5 Intellect · +10 Merit',
    stages: [
      {
        stageNumber: 1,
        title: 'Stage 1: Secure Unrefined Coaxium',
        prompt: 'Negotiate or lift unstable hyperfuel canisters inside Kessel’s Pyke tunnels.',
        statCheck: { stat: 'charisma', threshold: 46 },
        cautiousCost: 2000,
        skillRewardCredits: 4000,
        skillOutcomeText: 'Bluffed the mine foreman and loaded triple-sealed canisters (+4,000 cr).',
        cautiousOutcomeText: 'Purchased legitimate surplus canisters from a syndicate dock broker.',
      },
      {
        stageNumber: 2,
        title: 'Stage 2: Thread the Gravity Wells',
        prompt: 'Cut a sub-12-parsec vector past collapsing singularities and carbon-bergs.',
        statCheck: { stat: 'intellect', threshold: 54 },
        cautiousCost: 2600,
        skillRewardCredits: 6000,
        skillOutcomeText: 'Plotted a blistering micro-jump that shattered sector speed records (+6,000 cr).',
        cautiousOutcomeText: 'Took the long outer perimeter around the Maw with zero hull damage.',
      },
      {
        stageNumber: 3,
        title: 'Stage 3: Break the Sector Blockade',
        prompt: 'Outrun customs corvettes before the unstable coaxium destabilizes.',
        statCheck: { stat: 'combat', threshold: 55 },
        cautiousCost: 3500,
        skillRewardCredits: 28000,
        skillOutcomeText: 'Blasted past patrol cutters and delivered the coaxium at Savareen!',
        cautiousOutcomeText: 'Bribed picket captains and offloaded the cargo safely at Savareen.',
      },
    ],
  },
  {
    id: 'arc_senate_tribunal',
    title: 'Shadow Over the Galactic Tribunal',
    subtitle: '3-stage political & intelligence conspiracy inside capital corridors',
    category: 'political',
    minAge: 20,
    startCost: 1500,
    finaleCredits: 18000,
    finaleMerit: 14,
    finaleStatBonuses: { charisma: 8, intellect: 6, morale: 10 },
    finaleSummary: '+18,000 cr · +8 Charisma · +6 Intellect · -20 Corruption · +14 Merit',
    stages: [
      {
        stageNumber: 1,
        title: 'Stage 1: Audit Ghost Appropriations',
        prompt: 'Trace embezzled fleet budgets routed through Cantonica shell accounts.',
        statCheck: { stat: 'intellect', threshold: 48 },
        cautiousCost: 1600,
        skillRewardCredits: 3200,
        skillOutcomeText: 'Exposed three syndicate-backed contractors in the ledger (+3,200 cr).',
        cautiousOutcomeText: 'Commissioned independent forensic accountants to verify the ledger.',
      },
      {
        stageNumber: 2,
        title: 'Stage 2: Flip the Key Witness',
        prompt: 'Convince a nervous consular attaché to testify under Senate protection.',
        statCheck: { stat: 'charisma', threshold: 54 },
        cautiousCost: 2400,
        skillRewardCredits: 4500,
        skillOutcomeText: 'Your impassioned guarantee won over the witness completely (+4,500 cr).',
        cautiousOutcomeText: 'Financed an armored safehouse relocation to secure the witness deposition.',
      },
      {
        stageNumber: 3,
        title: 'Stage 3: Deliver the Floor Indictment',
        prompt: 'Command the rotunda chamber as holographic evidence plays across the galaxy.',
        statCheck: { stat: 'charisma', threshold: 62 },
        cautiousCost: 3000,
        skillRewardCredits: 18000,
        skillOutcomeText: 'The chamber erupted in applause as the corrupt syndicate ring collapsed!',
        cautiousOutcomeText: 'Filed a sealed omnibus censure that quietly purged the corrupt clique.',
      },
    ],
  },
  {
    id: 'arc_rogue_moff',
    title: 'The Rogue Warlord’s Armada',
    subtitle: '3-stage fleet campaign to dismantle a splinter dreadnought cartel',
    category: 'military',
    minAge: 20,
    startCost: 2000,
    finaleCredits: 24000,
    finaleMerit: 15,
    finaleStatBonuses: { combat: 9, intellect: 4, morale: 12 },
    finaleSummary: '+24,000 cr · +9 Combat · +4 Intellect · +15 Merit',
    stages: [
      {
        stageNumber: 1,
        title: 'Stage 1: Intercept the Supply Convoy',
        prompt: 'Ambush fuel tankers feeding the warlord’s hidden Outer Rim staging post.',
        statCheck: { stat: 'combat', threshold: 48 },
        cautiousCost: 2000,
        skillRewardCredits: 4500,
        skillOutcomeText: 'Disabled every escort and captured full convoy manifests (+4,500 cr).',
        cautiousOutcomeText: 'Hired mercenary recon probes to tag the convoy hyper-beacons.',
      },
      {
        stageNumber: 2,
        title: 'Stage 2: Cripple the Drydock Slips',
        prompt: 'Plant ion charges along the orbital shipyard servicing the flagship.',
        statCheck: { stat: 'intellect', threshold: 52 },
        cautiousCost: 2800,
        skillRewardCredits: 5500,
        skillOutcomeText: 'Your timed ion cascade knocked out three slipways cleanly (+5,500 cr).',
        cautiousOutcomeText: 'Paid local dockyard saboteurs to delay the flagship refit.',
      },
      {
        stageNumber: 3,
        title: 'Stage 3: Capture the Flagship Bridge',
        prompt: 'Lead the boarding spearhead onto the crippled warlord dreadnought.',
        statCheck: { stat: 'combat', threshold: 64 },
        cautiousCost: 3800,
        skillRewardCredits: 24000,
        skillOutcomeText: 'Stormed the bridge and seized the warlord’s treasury and battle codes!',
        cautiousOutcomeText: 'Forced a negotiated fleet surrender under orbital crossfire.',
      },
    ],
  },
  {
    id: 'arc_chiss_expedition',
    title: 'Expedition Into the Chaos',
    subtitle: '3-stage deep-space exploration across Unknown Regions anomalies',
    category: 'exploration',
    minAge: 18,
    requiresStarship: true,
    startCost: 1600,
    finaleCredits: 25000,
    finaleMerit: 11,
    finaleStatBonuses: { intellect: 9, charisma: 5, morale: 14 },
    finaleSummary: '+25,000 cr · +9 Intellect · +5 Charisma · +11 Merit',
    stages: [
      {
        stageNumber: 1,
        title: 'Stage 1: Map the Shifting Hyperlanes',
        prompt: 'Calibrate navicomputers against Unknown Regions magnetic turbulence.',
        statCheck: { stat: 'intellect', threshold: 46 },
        cautiousCost: 1800,
        skillRewardCredits: 3600,
        skillOutcomeText: 'Charted three stable jump corridors nobody in Lesser Space knew (+3,600 cr).',
        cautiousOutcomeText: 'Deployed disposable relay buoys to inch safely past the drift.',
      },
      {
        stageNumber: 2,
        title: 'Stage 2: Parley with Chiss Patrols',
        prompt: 'Convince a wary Expansionary Defense Fleet picket not to seize your charts.',
        statCheck: { stat: 'charisma', threshold: 52 },
        cautiousCost: 2400,
        skillRewardCredits: 4800,
        skillOutcomeText: 'Earned formal safe-conduct tokens from the Aristocra envoy (+4,800 cr).',
        cautiousOutcomeText: 'Traded rare Core alloys for a provisional transit permit.',
      },
      {
        stageNumber: 3,
        title: 'Stage 3: Salvage the Pre-Republic Beacon',
        prompt: 'Extract intact Rakatan-era star-maps from a drifting crystalline station.',
        statCheck: { stat: 'intellect', threshold: 60 },
        cautiousCost: 3200,
        skillRewardCredits: 25000,
        skillOutcomeText: 'Extracted complete galactic cartography worth a king’s ransom!',
        cautiousOutcomeText: 'Copied partial star-tables before automated defenses sealed the core.',
      },
    ],
  },
  {
    id: 'arc_sith_excavation',
    title: 'The Whispering Tomb of Malachor',
    subtitle: '3-stage expedition into sunken obsidian vaults and ancient constructs',
    category: 'force',
    minAge: 20,
    requiresForceSensitive: true,
    startCost: 2000,
    finaleCredits: 21000,
    finaleMerit: 12,
    finaleStatBonuses: { combat: 8, forceLevel: 14, morale: 10 },
    finaleSummary: '+21,000 cr · +14 Force · +8 Combat · +12 Merit',
    stages: [
      {
        stageNumber: 1,
        title: 'Stage 1: Unseal the Ash Gate',
        prompt: 'Overcome the obsidian door’s resonance lock beneath petrified spires.',
        statCheck: { stat: 'forceLevel', threshold: 42 },
        cautiousCost: 2000,
        skillRewardCredits: 3500,
        skillOutcomeText: 'Resonated directly with the kyber lock and parted the gate (+3,500 cr).',
        cautiousOutcomeText: 'Used plasma cutters and dampener rigs to breach the outer seal.',
      },
      {
        stageNumber: 2,
        title: 'Stage 2: Defeat the Temple Guardians',
        prompt: 'Cut down ancient war-constructs awakening in the central sanctum.',
        statCheck: { stat: 'combat', threshold: 55 },
        cautiousCost: 2800,
        skillRewardCredits: 5200,
        skillOutcomeText: 'Shattered the constructs cleanly and recovered ancient alloy cores (+5,200 cr).',
        cautiousOutcomeText: 'Detonated EMP mines from cover to short out the guardian array.',
      },
      {
        stageNumber: 3,
        title: 'Stage 3: Master the Crucible Echoes',
        prompt: 'Resist or harness the Dark Side whisper at the heart of the sunken spire.',
        statCheck: { stat: 'forceLevel', threshold: 58 },
        cautiousCost: 3400,
        skillRewardCredits: 21000,
        skillOutcomeText: 'Mastered the Crucible’s echoes and claimed the vault relics intact!',
        cautiousOutcomeText: 'Containment-sealed the core relic and evacuated before collapse.',
      },
    ],
  },
];

export function checkStoryArcStartEligibility(
  state: CharacterState,
  arc: StoryArcDef
): { eligible: boolean; reasons: string[] } {
  const reasons: string[] = [];
  if (!state.alive) reasons.push('Character is deceased');
  if (state.prison) reasons.push('Unavailable while incarcerated');
  if (state.age < arc.minAge) reasons.push(`Requires Age ${arc.minAge}+`);
  if ((state.completedStoryArcIds ?? []).includes(arc.id)) {
    reasons.push('Story arc already completed');
  }
  const active = state.activeStoryArcs ?? [];
  if (active.some((a) => a.arcId === arc.id)) {
    reasons.push('Story arc already active');
  }
  if (active.length >= MAX_ACTIVE_STORY_ARCS) {
    reasons.push(`Max ${MAX_ACTIVE_STORY_ARCS} active story arcs`);
  }
  if (arc.requiresForceSensitive && !state.forceSensitive) {
    reasons.push('Requires Force Sensitivity');
  }
  if (arc.requiresStarship && (state.ownedStarshipIds?.length ?? 0) === 0) {
    reasons.push('Requires owning at least 1 starship');
  }
  if (state.credits < arc.startCost) {
    reasons.push(`Need ${arc.startCost.toLocaleString()} credits`);
  }
  return { eligible: reasons.length === 0, reasons };
}

export function startStoryArc(
  state: CharacterState,
  arcId: string
): { state: CharacterState; success: boolean; message: string } {
  const arc = STORY_ARCS_CATALOG.find((a) => a.id === arcId);
  if (!arc) return { state, success: false, message: 'Story arc not found.' };

  const check = checkStoryArcStartEligibility(state, arc);
  if (!check.eligible) {
    return { state, success: false, message: check.reasons[0] ?? 'Cannot begin story arc.' };
  }

  const nextActive: ActiveStoryArcState = {
    arcId: arc.id,
    currentStageIndex: 0,
    startedYear: state.currentYear,
    lastProgressedYear: state.currentYear,
    progressNote: arc.stages[0]?.title ?? 'Chapter 1 Initiated',
  };

  const entry: ChronicleEntry = {
    id: makeEntryId('arc_start', state.currentYear, state.age, state.chronicle.length + 1),
    year: state.currentYear,
    age: state.age,
    type: 'milestone',
    title: `Story Arc Initiated: ${arc.title}`,
    body: `Invested ${arc.startCost.toLocaleString()} cr to launch "${arc.title}". ${arc.subtitle}.`,
  };

  return {
    success: true,
    message: `Started "${arc.title}" (-${arc.startCost.toLocaleString()} cr).`,
    state: {
      ...state,
      credits: state.credits - arc.startCost,
      activeStoryArcs: [...(state.activeStoryArcs ?? []), nextActive],
      chronicle: [entry, ...state.chronicle].slice(0, 120),
    },
  };
}

export function advanceStoryArcStage(
  state: CharacterState,
  arcId: string,
  mode: 'skill' | 'cautious',
  rng: RngFn = Math.random
): { state: CharacterState; success: boolean; completed: boolean; message: string } {
  if (!state.alive) return { state, success: false, completed: false, message: 'Character is deceased.' };
  if (state.prison) return { state, success: false, completed: false, message: 'Unavailable while incarcerated.' };
  const apPrecheck = spendActionPoint(state, `story_arc:${arcId}`);
  if (!apPrecheck.allowed) {
    return { state, success: false, completed: false, message: apPrecheck.message };
  }

  const arc = STORY_ARCS_CATALOG.find((a) => a.id === arcId);
  const activeArcs = state.activeStoryArcs ?? [];
  const active = activeArcs.find((a) => a.arcId === arcId);
  if (!arc || !active) {
    return { state, success: false, completed: false, message: 'Active story arc not found.' };
  }

  const stage = arc.stages[active.currentStageIndex];
  if (!stage) {
    return { state, success: false, completed: false, message: 'Story stage not found.' };
  }

  let credits = state.credits;
  let passed = false;
  let stageCreditsGain = 0;

  if (mode === 'cautious') {
    if (credits < stage.cautiousCost) {
      return {
        state,
        success: false,
        completed: false,
        message: `Need ${stage.cautiousCost.toLocaleString()} credits for the cautious logistics route.`,
      };
    }
    credits -= stage.cautiousCost;
    passed = true;
  } else {
    const statVal = getEffectiveStatForExpanded(state, stage.statCheck);
    const diff = statVal - stage.statCheck.threshold;
    const prob = clamp(0.62 + diff * 0.015, 0.25, 0.96);
    passed = rng() < prob;
    if (!passed) {
      const entry: ChronicleEntry = {
        id: makeEntryId('arc_setback', state.currentYear, state.age, state.chronicle.length + 1),
        year: state.currentYear,
        age: state.age,
        type: 'warning',
        title: `${arc.title} — Stage Setback`,
        body: `${stage.title} hit heavy resistance (-6 Health). Regroup next action or use the cautious route.`,
      };
      return {
        success: true,
        completed: false,
        message: `${stage.title} encountered heavy resistance (-6 Health). Try again or fund the cautious route.`,
        state: {
          ...apPrecheck.state,
          stats: {
            ...apPrecheck.state.stats,
            health: clamp(apPrecheck.state.stats.health - 6, 5, 100),
            morale: clamp(apPrecheck.state.stats.morale - 4, 0, 100),
          },
          chronicle: [entry, ...state.chronicle].slice(0, 120),
        },
      };
    }
    stageCreditsGain = stage.skillRewardCredits;
    credits += stageCreditsGain;
  }

  const nextStageIdx = active.currentStageIndex + 1;
  const isFinale = nextStageIdx >= arc.stages.length;

  if (!isFinale) {
    const nextTitle = arc.stages[nextStageIdx]?.title ?? `Stage ${nextStageIdx + 1}`;
    const updatedActive = activeArcs.map((a) =>
      a.arcId === arcId
        ? {
            ...a,
            currentStageIndex: nextStageIdx,
            lastProgressedYear: state.currentYear,
            progressNote: nextTitle,
          }
        : a
    );
    const outcomeMsg = mode === 'skill' ? stage.skillOutcomeText : stage.cautiousOutcomeText;
    const entry: ChronicleEntry = {
      id: makeEntryId('arc_prog', state.currentYear, state.age, state.chronicle.length + 1),
      year: state.currentYear,
      age: state.age,
      type: 'milestone',
      title: `${arc.title} — ${stage.title} Complete`,
      body: outcomeMsg,
    };

    return {
      success: true,
      completed: false,
      message: `${stage.title} cleared! Next up: ${nextTitle}`,
      state: {
        ...apPrecheck.state,
        credits,
        peakCredits: Math.max(state.peakCredits, credits),
        activeStoryArcs: updatedActive,
        stats: {
          ...apPrecheck.state.stats,
          morale: clamp(apPrecheck.state.stats.morale + 5, 0, 100),
        },
        chronicle: [entry, ...state.chronicle].slice(0, 120),
      },
    };
  }

  // Finale completion!
  // On finale stage, skill mode already grants stage.skillRewardCredits (which equals finaleCredits) OR cautious grants half finaleCredits.
  const finalePayout =
    mode === 'skill' ? 0 : Math.round(arc.finaleCredits * 0.65);
  credits += finalePayout;
  const completedIds = Array.from(new Set([...(state.completedStoryArcIds ?? []), arc.id]));
  const remainingActive = activeArcs.filter((a) => a.arcId !== arcId);

  const bonus = arc.finaleStatBonuses;
  const nextCorruption =
    arc.id === 'arc_senate_tribunal'
      ? Math.max(0, (state.politicalCorruption ?? 0) - 20)
      : state.politicalCorruption ?? 0;

  const entry: ChronicleEntry = {
    id: makeEntryId('arc_done', state.currentYear, state.age, state.chronicle.length + 1),
    year: state.currentYear,
    age: state.age,
    type: 'milestone',
    title: `Story Arc Completed: ${arc.title}`,
    body: `${mode === 'skill' ? stage.skillOutcomeText : stage.cautiousOutcomeText} Finale rewards: ${arc.finaleSummary}.`,
  };

  const finaleScaled = applyScaledStatMods(apPrecheck.state, {
    intellect: bonus.intellect ?? 0,
    combat: bonus.combat ?? 0,
    charisma: bonus.charisma ?? 0,
    morale: bonus.morale ?? 10,
    forceLevel: bonus.forceLevel ?? 0,
  });

  return {
    success: true,
    completed: true,
    message: `Completed "${arc.title}"! ${arc.finaleSummary}`,
    state: {
      ...apPrecheck.state,
      credits,
      peakCredits: Math.max(state.peakCredits, credits),
      politicalCorruption: nextCorruption,
      promotionMerit: clamp((state.promotionMerit ?? 0) + arc.finaleMerit, 0, 100),
      activeStoryArcs: remainingActive,
      completedStoryArcIds: completedIds,
      stats: finaleScaled.stats,
      forceLevel: finaleScaled.forceLevel,
      statProgress: finaleScaled.statProgress,
      chronicle: [entry, ...state.chronicle].slice(0, 120),
    },
  };
}

// ---------------------------------------------------------------------------
// 4. CROSS-LIFE DYNASTY HALL OF FAME & HEIRLOOM PERKS
// ---------------------------------------------------------------------------

export const LEGACY_HEIRLOOMS: LegacyHeirloomDef[] = [
  {
    id: 'heirloom_beskar_signet',
    name: 'Ancestral Beskar Signet',
    tagline: 'Forged in Honor',
    summary: '+6 Combat · +4 Health · +1,500 cr',
    unlockRequirementLabel: 'Archive any 1 life in the Hall of Fame',
    startingCreditsBonus: 1500,
    startingRepBonus: 5,
    startingMeritBonus: 0,
    statBonuses: { combat: 6, health: 4 },
  },
  {
    id: 'heirloom_dynasty_trust',
    name: 'Corellian Dynasty Trust',
    tagline: 'Enduring Family Capital',
    summary: '+8,000 cr · +5 Charisma',
    unlockRequirementLabel: 'Reach 50,000+ Peak Credits in any archived life',
    startingCreditsBonus: 8000,
    startingRepBonus: 0,
    startingMeritBonus: 0,
    statBonuses: { charisma: 5 },
  },
  {
    id: 'heirloom_temple_holocron',
    name: 'Archived Temple Holocron',
    tagline: 'Echoes of Masterwork',
    summary: '+8 Intellect · +10 Starting Force (if sensitive)',
    unlockRequirementLabel: 'Reach 1,000+ Legacy Score in an archived life',
    startingCreditsBonus: 1000,
    startingRepBonus: 0,
    startingMeritBonus: 4,
    statBonuses: { intellect: 8, forceLevel: 10 },
  },
  {
    id: 'heirloom_diplomatic_seal',
    name: 'Galactic Immunity Charter',
    tagline: 'High-Command Credentials',
    summary: '+15 Starting Rep · +6 Charisma · +5 Merit',
    unlockRequirementLabel: 'Reach Rank Tier 5+ in any archived life',
    startingCreditsBonus: 2500,
    startingRepBonus: 15,
    startingMeritBonus: 5,
    statBonuses: { charisma: 6 },
  },
  {
    id: 'heirloom_divergence_compass',
    name: 'Chrono-Divergence Astrolabe',
    tagline: 'Timeline Architect’s Relic',
    summary: '+4 Intellect/Combat/Charisma · +10 Starting Merit',
    unlockRequirementLabel: 'Trigger a Timeline Divergence or complete a Story Arc',
    startingCreditsBonus: 4000,
    startingRepBonus: 5,
    startingMeritBonus: 10,
    statBonuses: { intellect: 4, combat: 4, charisma: 4 },
  },
  {
    id: 'heirloom_grand_sovereign',
    name: 'Sovereign’s Laurel',
    tagline: 'Galactic Pantheon',
    summary: '+15,000 cr · +6 Intellect/Combat/Charisma · +15 Rep',
    unlockRequirementLabel: 'Reach 2,500+ Legacy Score in any archived life',
    startingCreditsBonus: 15000,
    startingRepBonus: 15,
    startingMeritBonus: 8,
    statBonuses: { intellect: 6, combat: 6, charisma: 6 },
  },
  {
    id: 'heirloom_odan_urr_codex',
    name: 'Odan-Urr’s Ossus Codex',
    tagline: 'Great Library Illumination',
    summary: '+10 Intellect · +8 Force (if sensitive) · +6 Merit',
    unlockRequirementLabel: 'Reach 600+ Legacy Score in any archived life',
    startingCreditsBonus: 2000,
    startingRepBonus: 5,
    startingMeritBonus: 6,
    statBonuses: { intellect: 10, forceLevel: 8 },
  },
  {
    id: 'heirloom_star_forge_core',
    name: 'Star Forge Rakatan Core',
    tagline: 'Infinite Empire Alloy',
    summary: '+12,000 cr · +8 Combat · +6 Intellect',
    unlockRequirementLabel: 'Reach 75,000+ Peak Credits or Rank Tier 6+ in an archived life',
    startingCreditsBonus: 12000,
    startingRepBonus: 5,
    startingMeritBonus: 5,
    statBonuses: { combat: 8, intellect: 6 },
  },
  {
    id: 'heirloom_bane_rule_scroll',
    name: 'Scroll of the Rule of Two',
    tagline: 'Whispered Supremacy',
    summary: '+9 Combat · +9 Charisma · +12 Force (if sensitive)',
    unlockRequirementLabel: 'Reach Rank Tier 7+ or 1,500+ Legacy Score in an archived life',
    startingCreditsBonus: 3500,
    startingRepBonus: 10,
    startingMeritBonus: 8,
    statBonuses: { combat: 9, charisma: 9, forceLevel: 12 },
  },
  {
    id: 'heirloom_imperial_knight_blade',
    name: 'Bastion Silver Kyber Hilt',
    tagline: 'Triumvirate Vanguard',
    summary: '+8 Combat/Charisma/Health · +12 Starting Rep · +6,000 cr',
    unlockRequirementLabel: 'Reach 2,000+ Legacy Score or complete a Galactic Story Arc',
    startingCreditsBonus: 6000,
    startingRepBonus: 12,
    startingMeritBonus: 8,
    statBonuses: { combat: 8, charisma: 8, health: 8, forceLevel: 10 },
  },
];

export function getHeirloomById(heirloomId: string | null | undefined): LegacyHeirloomDef | undefined {
  if (!heirloomId) return undefined;
  return LEGACY_HEIRLOOMS.find((h) => h.id === heirloomId);
}

export function getUnlockedHeirlooms(
  entries: HallOfFameEntry[]
): Array<{ heirloom: LegacyHeirloomDef; unlocked: boolean }> {
  const hasAny = entries.length >= 1;
  const maxPeak = entries.reduce((m, e) => Math.max(m, e.peakCredits), 0);
  const maxLegacy = entries.reduce((m, e) => Math.max(m, e.legacyScore), 0);
  const maxRank = entries.reduce((m, e) => Math.max(m, e.highestRankTier), 0);
  const hasDivergenceOrArc = entries.some(
    (e) => e.divergenceCount >= 1 || e.completedArcsCount >= 1
  );

  return LEGACY_HEIRLOOMS.map((heirloom) => {
    let unlocked = false;
    switch (heirloom.id) {
      case 'heirloom_beskar_signet':
        unlocked = hasAny;
        break;
      case 'heirloom_dynasty_trust':
        unlocked = maxPeak >= 50000;
        break;
      case 'heirloom_temple_holocron':
        unlocked = maxLegacy >= 1000;
        break;
      case 'heirloom_diplomatic_seal':
        unlocked = maxRank >= 5;
        break;
      case 'heirloom_divergence_compass':
        unlocked = hasDivergenceOrArc;
        break;
      case 'heirloom_grand_sovereign':
        unlocked = maxLegacy >= 2500;
        break;
      case 'heirloom_odan_urr_codex':
        unlocked = maxLegacy >= 600;
        break;
      case 'heirloom_star_forge_core':
        unlocked = maxPeak >= 75000 || maxRank >= 6;
        break;
      case 'heirloom_bane_rule_scroll':
        unlocked = maxRank >= 7 || maxLegacy >= 1500;
        break;
      case 'heirloom_imperial_knight_blade':
        unlocked = maxLegacy >= 2000 || hasDivergenceOrArc;
        break;
    }
    return { heirloom, unlocked };
  });
}

export function buildHallOfFameEntry(
  state: CharacterState,
  catalog: GameCatalog,
  legacyScore: number,
  outcome?: HallOfFameEntry['outcome']
): HallOfFameEntry {
  const era = catalog.eras.find((e) => e.id === state.eraId);
  const faction = catalog.factions.find((f) => f.id === state.factionId);
  const bestCareer = state.careerHistory.reduce(
    (best, cur) => {
      const effectiveTier =
        cur.jobId?.startsWith('alt_sovereign_') ? Math.max(cur.rankTier, 15) : cur.rankTier;
      return effectiveTier > best.rankTier ? { title: cur.title, rankTier: effectiveTier } : best;
    },
    { title: 'Independent Citizen', rankTier: state.highestRankTier ?? 1 }
  );
  const crisisRewardTitle =
    state.galacticState?.activeAlternateEra?.crisisCampaign?.status === 'resolved'
      ? state.galacticState.activeAlternateEra.crisisCampaign.rewardTitle
      : undefined;
  const totalDivergences = Math.max(
    state.galacticState?.divergenceCount ?? 0,
    (state.canonDivergences ?? []).length
  );
  const derivedOutcome: HallOfFameEntry['outcome'] =
    outcome ??
    (!state.alive
      ? 'fallen'
      : totalDivergences > 0 || (state.highestRankTier ?? 1) >= 10
        ? 'ascended'
        : 'retired');

  return {
    id: state.id,
    name: state.name,
    gender: state.gender,
    speciesName: state.speciesName,
    eraId: state.eraId,
    eraName: state.galacticState?.activeAlternateEra?.name ?? era?.name ?? state.eraId,
    dynastyName: state.dynastyName ?? state.name.split(' ').slice(-1)[0] ?? 'Chronicle',
    parentEntryId: state.parentEntryId ?? null,
    parentName: state.parentSummary?.name ?? null,
    generation: state.generation ?? 1,
    archetypeName: state.statProfile?.archetypeName,
    heirloomUsedId: state.heirloomId ?? null,
    highestJobTitle: crisisRewardTitle
      ? `${bestCareer.title} · ${crisisRewardTitle}`
      : bestCareer.title,
    highestRankTier: Math.max(state.highestRankTier ?? 1, bestCareer.rankTier),
    factionName: faction?.shortName ?? state.factionId,
    ageReached: state.age,
    finalYear: state.currentYear,
    peakCredits: state.peakCredits,
    legacyScore,
    ribbonsCount: (state.unlockedRibbonIds ?? []).length,
    completedArcsCount: (state.completedStoryArcIds ?? []).length,
    divergenceCount: totalDivergences,
    outcome: derivedOutcome,
    recordedAt: formatYear(state.currentYear),
  };
}

export function loadHallOfFame(): HallOfFameEntry[] {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return [];
    const raw = window.localStorage.getItem(HALL_OF_FAME_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed as HallOfFameEntry[];
  } catch {
    return [];
  }
}

export function saveHallOfFameEntry(entry: HallOfFameEntry): HallOfFameEntry[] {
  const existing = loadHallOfFame();
  const filtered = existing.filter((e) => e.id !== entry.id);
  const next = [entry, ...filtered]
    .sort((a, b) => b.legacyScore - a.legacyScore)
    .slice(0, 30);
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(HALL_OF_FAME_STORAGE_KEY, JSON.stringify(next));
    }
  } catch {
    // ignore storage quota failures
  }
  return next;
}

export function clearHallOfFame(): HallOfFameEntry[] {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.removeItem(HALL_OF_FAME_STORAGE_KEY);
    }
  } catch {
    // ignore
  }
  return [];
}
