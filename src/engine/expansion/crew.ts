import { prependChronicle } from '../chronicle/entries';
import { clampRange as clamp } from '../limits';
import type {
  CharacterState,
  ChronicleEntry,
  CrewPassiveSummary,
  CrewSpecialistDef,
  OwnedCrewRecord,
} from '../types';
import { makeMonotonicChronicleId as makeEntryId } from '../chronicleIds';

export type { RngFn } from '../enginePrimitives';
export const MAX_TOTAL_CREW = 9;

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
      chronicle: prependChronicle(entry, state.chronicle),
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
      chronicle: prependChronicle(entry, state.chronicle),
    },
  };
}
