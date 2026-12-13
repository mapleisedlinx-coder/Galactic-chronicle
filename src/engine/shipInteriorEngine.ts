import { makeMonotonicChronicleId } from './chronicleIds';
import type {
  CharacterState,
  ShipInteriorState,
  ShipRoomId,
  ShipTrophyRecord,
} from './types';

export interface ShipRoomBlueprint {
  id: ShipRoomId;
  title: string;
  deckLabel: string;
  actionLabel: string;
  description: string;
  accentHex: string;
}

export const SHIP_ROOM_BLUEPRINTS: ShipRoomBlueprint[] = [
  {
    id: 'cockpit',
    title: 'Forward Cockpit',
    deckLabel: 'Deck 01 · Astrogation',
    actionLabel: 'Plot Hyperlane Shortcuts',
    description: 'Calibrate navicomputer vectors, scan local transponders, and check hyperspace lanes.',
    accentHex: '#38BDF8',
  },
  {
    id: 'holotable',
    title: 'Crew Lounge & Dejarik Table',
    deckLabel: 'Deck 01 · Commons',
    actionLabel: 'Play Dejarik & Crew Briefing',
    description: 'Challenge companions at holographic dejarik and share stories over caf and corellian ale.',
    accentHex: '#E0A43E',
  },
  {
    id: 'engineering',
    title: 'Hyperdrive Engineering',
    deckLabel: 'Deck 02 · Reactor Core',
    actionLabel: 'Overclock Hyperdrive Coils',
    description: 'Tune motivator coils, silence rattles in the sublight vents, and boost starship reliability.',
    accentHex: '#F97316',
  },
  {
    id: 'medbay',
    title: 'Bacta Med-Bay',
    deckLabel: 'Deck 02 · Medical',
    actionLabel: 'Run Preventive Bacta Diagnostic',
    description: 'Flush toxins, mend field bruises, and maintain emergency cybernetic calibration rigs.',
    accentHex: '#3FA372',
  },
  {
    id: 'quarters',
    title: 'Captain\'s Quarters & Trophy Wall',
    deckLabel: 'Deck 01 · Private',
    actionLabel: 'Reflect on Legacy Relics',
    description: 'Inspect holocrons, defeated nemesis emblems, and trophies mounted along the bulkhead.',
    accentHex: '#A78BFA',
  },
  {
    id: 'cargo_hold',
    title: 'Armory & Smuggler Hold',
    deckLabel: 'Deck 03 · Lower Bay',
    actionLabel: 'Audit Secret Compartments',
    description: 'Check shielded floor panels, service blasters, and verify off-ledger salvage crates.',
    accentHex: '#F472B6',
  },
];

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function formatPlanetLabel(planetId: string): string {
  return planetId
    .split(/[_-]/)
    .map((w) => (w ? w[0].toUpperCase() + w.slice(1) : ''))
    .join(' ');
}

export function deriveSyncedShipTrophies(state: CharacterState): ShipTrophyRecord[] {
  const trophies: ShipTrophyRecord[] = [];
  const planetName = formatPlanetLabel(state.currentPlanetId);

  const forgedSaber = (state.expansionState?.forgedArsenal ?? []).find(
    (item) => item.category === 'lightsaber'
  );
  if (forgedSaber) {
    trophies.push({
      id: 'trophy_saber',
      title: `${forgedSaber.customName} Hilt Rack`,
      origin: `Forged on ${planetName}`,
      yearEarned: forgedSaber.forgedYear ?? state.currentYear,
      accentHex: '#38BDF8',
    });
  }

  if (state.beskarArmorForge) {
    trophies.push({
      id: 'trophy_beskar',
      title: `Clan ${state.beskarArmorForge.signetId ?? state.dynastyName ?? 'Mandalore'} Pauldron`,
      origin: 'Forged in pure Beskar',
      yearEarned: state.currentYear,
      accentHex: '#E0A43E',
    });
  }

  const defeatedCount = state.shadowRivals?.totalRivalsDefeated ?? 0;
  if (defeatedCount > 0) {
    trophies.push({
      id: 'trophy_nemesis',
      title: `Shadow Nemesis Signet (${defeatedCount} Defeated)`,
      origin: 'Claimed in Tactical Showdowns',
      yearEarned: state.currentYear,
      accentHex: '#EF4444',
    });
  }

  if (state.legacyInstitution) {
    trophies.push({
      id: 'trophy_institution',
      title: `${state.legacyInstitution.name} Charter Seal`,
      origin: state.legacyInstitution.planetName,
      yearEarned: state.legacyInstitution.foundedYear,
      accentHex: '#A78BFA',
    });
  }

  const divergenceCount = state.canonDivergences?.length ?? 0;
  if (divergenceCount > 0 || (state.divergenceEngine?.divergenceIndex ?? 0) >= 25) {
    trophies.push({
      id: 'trophy_divergence',
      title: `Chronicle Prism: ${state.divergenceEngine?.timelineBranchTitle ?? 'Divergent Axis'}`,
      origin: `Divergence Index ${state.divergenceEngine?.divergenceIndex ?? 25}%`,
      yearEarned: state.currentYear,
      accentHex: '#7DD3FC',
    });
  }

  const heirlooms = state.sagaExpansion?.livingHeirlooms ?? [];
  for (const h of heirlooms.slice(0, 3)) {
    trophies.push({
      id: `trophy_relic_${h.id}`,
      title: h.customName,
      origin: `Living Heirloom · Tier ${h.tier}`,
      yearEarned: state.currentYear,
      accentHex: '#F59E0B',
    });
  }

  if (trophies.length === 0) {
    trophies.push({
      id: 'trophy_compass',
      title: 'Weathered Astrogation Star-Chart',
      origin: `First departure from ${planetName}`,
      yearEarned: state.currentYear,
      accentHex: '#94A3B8',
    });
  }

  return trophies;
}

export function ensureShipInteriorState(state: CharacterState): ShipInteriorState {
  const existing = state.shipInterior;
  const syncedTrophies = deriveSyncedShipTrophies(state);
  return {
    activeRoomId: existing?.activeRoomId ?? 'holotable',
    lastRoomActionYear: existing?.lastRoomActionYear ? { ...existing.lastRoomActionYear } : {},
    trophies: syncedTrophies,
    dejarikWins: existing?.dejarikWins ?? 0,
    hyperdriveTunedYear: existing?.hyperdriveTunedYear ?? null,
  };
}

export function getShipRoomCompanionVignette(state: CharacterState, roomId: ShipRoomId): string {
  const crew = state.expansionState?.crew ?? [];
  const spouse = (state.relationships ?? []).find((r) => r.married && r.alive);
  const companionName = crew[0]?.name ?? spouse?.name ?? 'your astromech droid';
  const planetName = formatPlanetLabel(state.currentPlanetId);
  const branch = state.divergenceEngine?.timelineBranchTitle ?? 'the shifting galaxy';

  switch (roomId) {
    case 'cockpit':
      return `${companionName} is comparing encrypted beacon chatter from ${planetName} against ${branch}.`;
    case 'holotable':
      return `${companionName} just slid a holographic Kintan Strider across the dejarik board and raised an eyebrow.`;
    case 'engineering':
      return `Steam hisses beside the hyperdrive motivator as ${companionName} calibrates power relays for a quick jump.`;
    case 'medbay':
      return `The bacta tank hums quietly in blue luminescence while diagnostic drones scan your vitals.`;
    case 'quarters':
      return `Soft viewport starlight illuminates your bulkhead trophy rack and personal holo-journals.`;
    case 'cargo_hold':
      return `${companionName} checks the magnetic locks on the smuggling deck plates before the next customs sweep.`;
    default:
      return `${companionName} checks status consoles across the ${planetName} approach corridor.`;
  }
}

export function performShipRoomAction(
  state: CharacterState,
  roomId: ShipRoomId,
  rng: () => number = Math.random
): { state: CharacterState; success: boolean; message: string } {
  if (!state.alive) return { state, success: false, message: 'Character is deceased.' };
  const interior = ensureShipInteriorState(state);
  if (interior.lastRoomActionYear[roomId] === state.currentYear) {
    return {
      state,
      success: false,
      message: 'You already tended to this ship compartment this year. Check another room or age up.',
    };
  }

  let healthDelta = 0;
  let happinessDelta = 0;
  let intellectDelta = 0;
  let charismaDelta = 0;
  let combatDelta = 0;
  let creditsDelta = 0;
  let dejarikWins = interior.dejarikWins;
  let hyperdriveTunedYear = interior.hyperdriveTunedYear;
  let summary = '';

  switch (roomId) {
    case 'cockpit': {
      intellectDelta = 2;
      creditsDelta = 650;
      summary = 'Plotted a high-efficiency hyperlane shortcut through local gravity wells (+2 Intellect, +650 cr fuel savings).';
      break;
    }
    case 'holotable': {
      const wonDejarik = rng() < 0.62;
      happinessDelta = wonDejarik ? 7 : 4;
      charismaDelta = 2;
      if (wonDejarik) dejarikWins += 1;
      summary = wonDejarik
        ? `Outmaneuvered the crew in a tense holographic Dejarik match! (${dejarikWins} career wins · +7 Morale, +2 Charisma).`
        : 'Shared banter and a close Dejarik defeat around the crew holotable (+4 Morale, +2 Charisma).';
      break;
    }
    case 'engineering': {
      intellectDelta = 2;
      hyperdriveTunedYear = state.currentYear;
      summary = 'Overclocked the hyperdrive motivator coils and balanced inertial dampeners (+2 Intellect, hyperdrive tuned).';
      break;
    }
    case 'medbay': {
      healthDelta = 8;
      happinessDelta = 2;
      summary = 'Completed a preventive bacta flush and cellular scan in the onboard med-bay (+8 Health, +2 Morale).';
      break;
    }
    case 'quarters': {
      happinessDelta = 5;
      intellectDelta = 1;
      summary = `Reflected beside your ${interior.trophies.length} mounted bulkhead relics and updated your personal log (+5 Morale, +1 Intellect).`;
      break;
    }
    case 'cargo_hold': {
      combatDelta = 2;
      creditsDelta = 900;
      summary = 'Serviced armory blasters and liquidated forgotten salvage crates in the lower cargo bay (+2 Combat, +900 cr).';
      break;
    }
  }

  const nextInterior: ShipInteriorState = {
    ...interior,
    activeRoomId: roomId,
    dejarikWins,
    hyperdriveTunedYear,
    lastRoomActionYear: {
      ...interior.lastRoomActionYear,
      [roomId]: state.currentYear,
    },
  };

  const nextState: CharacterState = {
    ...state,
    credits: state.credits + creditsDelta,
    stats: {
      ...state.stats,
      health: clamp(state.stats.health + healthDelta, 0, 100),
      morale: clamp(state.stats.morale + happinessDelta, 0, 100),
      intellect: clamp(state.stats.intellect + intellectDelta, 0, 100),
      charisma: clamp(state.stats.charisma + charismaDelta, 0, 100),
      combat: clamp(state.stats.combat + combatDelta, 0, 100),
    },
    shipInterior: nextInterior,
    chronicle: [
      {
        id: makeMonotonicChronicleId('ship_room', state.currentYear, state.age, state.chronicle.length + 1),
        year: state.currentYear,
        age: state.age,
        type: 'life' as const,
        title: `Starship Deck Log: ${SHIP_ROOM_BLUEPRINTS.find((r) => r.id === roomId)?.title ?? roomId}`,
        body: summary,
      },
      ...state.chronicle,
    ].slice(0, 150),
  };

  return { state: nextState, success: true, message: summary };
}
