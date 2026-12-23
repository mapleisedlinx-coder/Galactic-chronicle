import { clampInteger as clamp } from './limits';
import type {
  CharacterState,
  NemesisGrudgeTier,
  NemesisMemoryEntry,
  NemesisRefitId,
} from './types';

export interface NemesisGrudgeTierDef {
  tier: NemesisGrudgeTier;
  title: string;
  powerScaleAdd: number;
  bountyCredits: number;
  refitSlots: number;
}

export interface NemesisRefitDef {
  id: NemesisRefitId;
  label: string;
  shortTag: string;
  detail: string;
}

export const NEMESIS_GRUDGE_TIERS: Record<NemesisGrudgeTier, NemesisGrudgeTierDef> = {
  1: {
    tier: 1,
    title: 'Marked Adversary',
    powerScaleAdd: 0,
    bountyCredits: 1500,
    refitSlots: 0,
  },
  2: {
    tier: 2,
    title: 'Refitted Flagship',
    powerScaleAdd: 0.08,
    bountyCredits: 3200,
    refitSlots: 1,
  },
  3: {
    tier: 3,
    title: 'Dreadnought Vendetta',
    powerScaleAdd: 0.16,
    bountyCredits: 5500,
    refitSlots: 2,
  },
  4: {
    tier: 4,
    title: 'Iron Nemesis',
    powerScaleAdd: 0.24,
    bountyCredits: 9000,
    refitSlots: 3,
  },
};

export const NEMESIS_REFIT_CATALOG: Record<NemesisRefitId, NemesisRefitDef> = {
  reinforced_arcs: {
    id: 'reinforced_arcs',
    label: 'Reinforced Deflector Grid',
    shortTag: '+28% Shield Arcs',
    detail: 'Enemy flagship retrofitted with hardened directional shield capacitors (+28% arc HP).',
  },
  gravity_projectors: {
    id: 'gravity_projectors',
    label: 'Mass-Shadow Gravity Projectors',
    shortTag: 'Blockade Lock · +35% Interdictor',
    detail: 'Deploys Interdictor gravity well locks even in skirmishes with +35% Interdictor hull armor.',
  },
  hunter_interceptors: {
    id: 'hunter_interceptors',
    label: 'Hunter-Killer Wing Racks',
    shortTag: '+2 Enemy Fighters',
    detail: 'Enemy carrier launches +2 veteran interceptor flights tuned to counter wing scrambles.',
  },
  heavy_broadsides: {
    id: 'heavy_broadsides',
    label: 'Overcharged Quad Broadsides',
    shortTag: '+18% Capital Fire · +12% Hull',
    detail: 'Main batteries up-gunned for prolonged capital slugfests (+18% firepower, +12% hull).',
  },
};

const REFIT_ROTATION: NemesisRefitId[] = [
  'reinforced_arcs',
  'hunter_interceptors',
  'heavy_broadsides',
  'gravity_projectors',
];

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

export function inferNemesisGrudgeTier(entry: Pick<NemesisMemoryEntry, 'encounters' | 'grudgeTier'>): NemesisGrudgeTier {
  if (entry.grudgeTier === 1 || entry.grudgeTier === 2 || entry.grudgeTier === 3 || entry.grudgeTier === 4) {
    return entry.grudgeTier;
  }
  if (entry.encounters >= 4) return 4;
  if (entry.encounters === 3) return 3;
  if (entry.encounters === 2) return 2;
  return 1;
}

export function deriveNemesisRefits(
  commanderName: string,
  grudgeTier: NemesisGrudgeTier,
  existingRefits?: NemesisRefitId[]
): NemesisRefitId[] {
  const needed = NEMESIS_GRUDGE_TIERS[grudgeTier].refitSlots;
  if (needed <= 0) return [];
  const chosen: NemesisRefitId[] = [];
  for (const r of existingRefits ?? []) {
    if (NEMESIS_REFIT_CATALOG[r] && !chosen.includes(r)) {
      chosen.push(r);
    }
  }
  const startIdx = hashSeed(commanderName) % REFIT_ROTATION.length;
  for (let step = 0; step < REFIT_ROTATION.length && chosen.length < needed; step += 1) {
    const candidate = REFIT_ROTATION[(startIdx + step) % REFIT_ROTATION.length];
    if (!chosen.includes(candidate)) {
      chosen.push(candidate);
    }
  }
  return chosen.slice(0, needed);
}

export interface ResolvedFleetNemesis {
  isExistingNemesis: boolean;
  id: string;
  name: string;
  callsign: string;
  grudgeTier: NemesisGrudgeTier;
  tierTitle: string;
  encounters: number;
  defeats: number;
  victories: number;
  refits: NemesisRefitId[];
  refitMetas: NemesisRefitDef[];
  powerScaleAdd: number;
  bountyCredits: number;
  adaptationNote: string;
}

export function resolveActiveNemesisForFleet(
  state: CharacterState,
  fallbackCommander: string,
  fallbackCallsign: string,
  preferredNemesisName?: string
): ResolvedFleetNemesis {
  const ledger = state.chronicleSystems?.nemesisLedger ?? [];
  const match =
    (preferredNemesisName
      ? ledger.find((n) => n.name.toLowerCase() === preferredNemesisName.toLowerCase())
      : undefined) ??
    ledger.find((n) => n.name.toLowerCase() === fallbackCommander.toLowerCase()) ??
    [...ledger]
      .filter((n) => n.factionId === state.factionId || inferNemesisGrudgeTier(n) >= 2)
      .sort((a, b) => inferNemesisGrudgeTier(b) - inferNemesisGrudgeTier(a) || b.encounters - a.encounters)[0];

  if (!match) {
    const tierMeta = NEMESIS_GRUDGE_TIERS[1];
    return {
      isExistingNemesis: false,
      id: `nem_${fallbackCommander.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`,
      name: fallbackCommander,
      callsign: fallbackCallsign,
      grudgeTier: 1,
      tierTitle: tierMeta.title,
      encounters: 0,
      defeats: 0,
      victories: 0,
      refits: [],
      refitMetas: [],
      powerScaleAdd: tierMeta.powerScaleAdd,
      bountyCredits: tierMeta.bountyCredits,
      adaptationNote: 'First fleet clash on record — defeat creates a persistent rivalry.',
    };
  }

  const grudgeTier = inferNemesisGrudgeTier(match);
  const tierMeta = NEMESIS_GRUDGE_TIERS[grudgeTier];
  const refits = deriveNemesisRefits(match.name, grudgeTier, match.refits);
  return {
    isExistingNemesis: true,
    id: match.id,
    name: match.name,
    callsign: match.callsign || fallbackCallsign,
    grudgeTier,
    tierTitle: tierMeta.title,
    encounters: match.encounters,
    defeats: match.defeats ?? 0,
    victories: match.victories ?? 0,
    refits,
    refitMetas: refits.map((id) => NEMESIS_REFIT_CATALOG[id]),
    powerScaleAdd: tierMeta.powerScaleAdd,
    bountyCredits: tierMeta.bountyCredits,
    adaptationNote: match.adaptationNote,
  };
}

export function escalateNemesisAdmiral(
  state: CharacterState,
  commanderName: string,
  factionId: string,
  outcome: 'victory' | 'retreat' | 'defeat',
  callsign?: string
): {
  state: CharacterState;
  entry: NemesisMemoryEntry;
  previousTier: NemesisGrudgeTier | 0;
  newTier: NemesisGrudgeTier;
  newlyFitted: NemesisRefitDef[];
} {
  const sys = state.chronicleSystems ?? {
    nemesisLedger: [],
    scarsAndTransformations: [],
    fleetLogistics: {
      combatReadiness: state.fleetCommand?.readiness ?? 100,
      mothballed: false,
      lastUpkeepPaid: 0,
      lastMobilizedYear: null,
    },
    blueOptionsUsedCount: 0,
    failForwardCount: 0,
  };
  const ledger = [...(sys.nemesisLedger ?? [])];
  const existingIdx = ledger.findIndex(
    (n) => n.name.toLowerCase() === commanderName.toLowerCase()
  );

  const playerWon = outcome === 'victory';
  const tagLabel = playerWon ? 'Fleet Humiliated' : 'Task Force Repulsed';
  const prev = existingIdx !== -1 ? ledger[existingIdx] : null;
  const previousTier: NemesisGrudgeTier | 0 = prev ? inferNemesisGrudgeTier(prev) : 0;
  const nextEncounters = (prev?.encounters ?? 0) + 1;
  const nextTier = clamp(
    nextEncounters >= 4 ? 4 : nextEncounters === 3 ? 3 : nextEncounters === 2 ? 2 : 1,
    1,
    4
  ) as NemesisGrudgeTier;

  const prevRefits = prev?.refits ?? [];
  const nextRefits = deriveNemesisRefits(commanderName, nextTier, prevRefits);
  const newlyFitted = nextRefits
    .filter((id) => !prevRefits.includes(id))
    .map((id) => NEMESIS_REFIT_CATALOG[id]);

  const prevTags = prev?.tags ?? [];
  const nextTags = prevTags.includes(tagLabel) ? prevTags : [...prevTags, tagLabel];
  const tierMeta = NEMESIS_GRUDGE_TIERS[nextTier];

  const adaptationNote =
    newlyFitted.length > 0
      ? `Escalated to ${tierMeta.title} (Tier ${nextTier}) with ${newlyFitted.map((r) => r.label).join(', ')}.`
      : playerWon
        ? `Analyzing your tactical vectors after ${nextEncounters} clash${nextEncounters === 1 ? '' : 'es'} (${tierMeta.title}).`
        : `Pressing advantage after repulsing ${state.fleetCommand?.callsign ?? 'your fleet'} (${tierMeta.title}).`;

  const updatedEntry: NemesisMemoryEntry = {
    id: prev?.id ?? `nem_${commanderName.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`,
    name: commanderName,
    factionId,
    tags: nextTags.slice(-4),
    encounters: nextEncounters,
    lastSeenYear: state.currentYear,
    adaptationNote,
    grudgeTier: nextTier,
    refits: nextRefits,
    callsign: prev?.callsign ?? callsign,
    defeats: (prev?.defeats ?? 0) + (playerWon ? 1 : 0),
    victories: (prev?.victories ?? 0) + (playerWon ? 0 : 1),
    ambushReadyYear: state.currentYear + 2,
  };

  if (existingIdx !== -1) {
    ledger.splice(existingIdx, 1);
  }
  ledger.unshift(updatedEntry);

  return {
    state: {
      ...state,
      chronicleSystems: {
        ...sys,
        nemesisLedger: ledger.slice(0, 6),
      },
    },
    entry: updatedEntry,
    previousTier,
    newTier: nextTier,
    newlyFitted,
  };
}

export function findEligibleAmbushNemesis(state: CharacterState): NemesisMemoryEntry | null {
  const ledger = state.chronicleSystems?.nemesisLedger ?? [];
  const eligible = ledger
    .filter((entry) => {
      const tier = inferNemesisGrudgeTier(entry);
      const readyYear = entry.ambushReadyYear ?? entry.lastSeenYear + 2;
      return tier >= 2 && state.currentYear >= readyYear;
    })
    .sort((a, b) => inferNemesisGrudgeTier(b) - inferNemesisGrudgeTier(a) || b.encounters - a.encounters);
  return eligible[0] ?? null;
}
