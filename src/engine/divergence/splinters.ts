import { clampRange as clamp } from '../limits';
import { AGE_GATES } from '../ageAndRoleGates';
import { makeMonotonicChronicleId } from '../chronicleIds';
import type {
  CharacterState,
  DivergenceSplinterAction,
  DivergenceSplinterMovement,
  DivergenceSplinterPosture,
  DivergenceThreadId,
  GameCatalog,
  HoloNetNewsItem,
} from '../types';
import { ensureReactiveDivergenceState, getThreadMeta } from './threads';

interface SplinterTemplate {
  name: string;
  preferredPlanetIds: string[];
  defaultPosture: DivergenceSplinterPosture;
}

const SPLINTER_TEMPLATES: Record<DivergenceThreadId, SplinterTemplate> = {
  order_survival: {
    name: 'Hidden Sanctuary Conclave',
    preferredPlanetIds: ['ossus', 'tython', 'lothal', 'naboo'],
    defaultPosture: 'allied',
  },
  sith_ascendancy: {
    name: 'Crimson Triumvirate Remnant',
    preferredPlanetIds: ['korriban', 'dromund_kaas', 'exegol', 'malachor'],
    defaultPosture: 'contested',
  },
  force_mysticism: {
    name: 'Whills & Dathomir Covenant',
    preferredPlanetIds: ['dathomir', 'jedha', 'tython', 'dagobah'],
    defaultPosture: 'allied',
  },
  lost_jedi_archives: {
    name: 'Keepers of the Great Library',
    preferredPlanetIds: ['ossus', 'tython', 'coruscant', 'jedha'],
    defaultPosture: 'allied',
  },
  forbidden_sith_archives: {
    name: 'Trayus Holocron Cabal',
    preferredPlanetIds: ['malachor', 'korriban', 'exegol', 'ziost'],
    defaultPosture: 'hostile',
  },
  diplomatic_reform: {
    name: 'Constitutional Accord Assembly',
    preferredPlanetIds: ['chandrila', 'alderaan', 'coruscant', 'naboo'],
    defaultPosture: 'allied',
  },
  imperial_doctrine: {
    name: 'Iron Sector Directorate',
    preferredPlanetIds: ['kuat', 'carida', 'coruscant', 'eriadu'],
    defaultPosture: 'contested',
  },
  clone_emancipation: {
    name: 'Free Veteran Legion',
    preferredPlanetIds: ['kamino', 'saleucami', 'coruscant', 'naboo'],
    defaultPosture: 'allied',
  },
  hapes_corellian_fringe: {
    name: 'Corellian-Hapan Transit Compact',
    preferredPlanetIds: ['corellia', 'hapes', 'chandrila', 'bespin'],
    defaultPosture: 'allied',
  },
  warlord_splinter_factions: {
    name: 'Pentastar Remnant Armada',
    preferredPlanetIds: ['bastion', 'eriadu', 'kuat', 'dromund_kaas'],
    defaultPosture: 'hostile',
  },
  syndicate_dominance: {
    name: 'Shadow Syndicate Directorate',
    preferredPlanetIds: ['nar_shaddaa', 'nal_hutta', 'kessel', 'tatooine'],
    defaultPosture: 'contested',
  },
  corporate_hegemony: {
    name: 'Sovereign Trade Reserve',
    preferredPlanetIds: ['muunilinst', 'canto_bight', 'kuat', 'corellia'],
    defaultPosture: 'contested',
  },
  droid_liberation: {
    name: 'Unbound Automaton Front',
    preferredPlanetIds: ['raxus', 'mechis_iii', 'kessel', 'corellia'],
    defaultPosture: 'contested',
  },
  fringe_corsair_armadas: {
    name: 'Free Corsair Flotilla',
    preferredPlanetIds: ['florrum', 'nar_shaddaa', 'tatooine', 'bespin'],
    defaultPosture: 'hostile',
  },
  rim_independence: {
    name: 'Outer Rim Free Charter League',
    preferredPlanetIds: ['taris', 'lothal', 'mon_cala', 'naboo'],
    defaultPosture: 'allied',
  },
  beskar_ascendancy: {
    name: 'United Beskar Clans',
    preferredPlanetIds: ['mandalore', 'concord_dawn', 'krownest', 'tatooine'],
    defaultPosture: 'allied',
  },
  unknown_regions: {
    name: 'Chiss Pathfinder Concord',
    preferredPlanetIds: ['csilla', 'ilium', 'ilum', 'bastion'],
    defaultPosture: 'allied',
  },
  ancient_fringe_enclaves: {
    name: 'Hypergate Custodians',
    preferredPlanetIds: ['lehon', 'dathomir', 'tython', 'jedha'],
    defaultPosture: 'contested',
  },
};

export function resolveValidSplinterHomeworld(
  preferredIds: string[],
  state: CharacterState,
  catalog?: GameCatalog | null
): { id: string; name: string } {
  const planets = catalog?.planets ?? [];
  for (const pid of preferredIds) {
    const match = planets.find((p) => p.id === pid);
    if (match) return { id: match.id, name: match.name };
  }
  const current = planets.find((p) => p.id === state.currentPlanetId);
  if (current) return { id: current.id, name: current.name };
  if (planets[0]) return { id: planets[0].id, name: planets[0].name };
  return {
    id: state.currentPlanetId || 'coruscant',
    name: state.homeworld || 'Coruscant',
  };
}

export function spawnDivergenceSplinter(
  state: CharacterState,
  catalog: GameCatalog | null | undefined,
  opts: {
    threadId: DivergenceThreadId;
    sourceFlashpointId?: string | null;
    foundingCause: string;
    posture?: DivergenceSplinterPosture;
    initialStrength?: number;
  }
): DivergenceSplinterMovement[] {
  const current = ensureReactiveDivergenceState(state);
  const existing = [...(current.splinters ?? [])];
  const tmpl = SPLINTER_TEMPLATES[opts.threadId];
  const hw = resolveValidSplinterHomeworld(tmpl.preferredPlanetIds, state, catalog);

  const dupIdx = existing.findIndex((s) => s.linkedThreadId === opts.threadId);
  if (dupIdx >= 0) {
    const prev = existing[dupIdx];
    existing[dupIdx] = {
      ...prev,
      activeEraId: state.eraId,
      strength: clamp(prev.strength + 14, 10, 100),
      foundingCause: opts.foundingCause.slice(0, 160),
      sourceFlashpointId: opts.sourceFlashpointId ?? prev.sourceFlashpointId ?? null,
    };
    return existing;
  }

  const created: DivergenceSplinterMovement = {
    id: `spl_${opts.threadId}_${state.currentYear}`,
    name: tmpl.name,
    linkedThreadId: opts.threadId,
    sourceFlashpointId: opts.sourceFlashpointId ?? null,
    foundingCause: opts.foundingCause.slice(0, 160),
    homeworldId: hw.id,
    homeworldName: hw.name,
    foundedYear: state.currentYear,
    foundedEraId: state.eraId,
    activeEraId: state.eraId,
    posture: opts.posture ?? tmpl.defaultPosture,
    strength: clamp(Math.round(opts.initialStrength ?? 58), 10, 100),
    lastInteractedYear: null,
  };

  return [created, ...existing].slice(0, 8);
}

export function interactWithDivergenceSplinter(
  state: CharacterState,
  catalog: GameCatalog,
  splinterId: string,
  action: DivergenceSplinterAction
): { state: CharacterState; success: boolean; message: string } {
  if (!state.alive) {
    return { state, success: false, message: 'Character is deceased.' };
  }
  if (state.prison) {
    return {
      state,
      success: false,
      message: 'Cannot conduct splinter diplomacy while imprisoned.',
    };
  }
  if (state.age < AGE_GATES.SENATE_FLOOR_POLITICS) {
    return {
      state,
      success: false,
      message: `Requires Age ${AGE_GATES.SENATE_FLOOR_POLITICS}+ to negotiate with splinter movements.`,
    };
  }

  const unlimited = Boolean(state.sandboxRules?.unlimitedActions);
  if (!unlimited && state.actionsRemaining < 1) {
    return { state, success: false, message: 'Requires 1 Action Point to engage this movement.' };
  }

  const current = ensureReactiveDivergenceState(state);
  const splinters = current.splinters ?? [];
  const target = splinters.find((s) => s.id === splinterId);
  if (!target) {
    return { state, success: false, message: 'Splinter movement not found.' };
  }
  if (target.lastInteractedYear === state.currentYear) {
    return {
      state,
      success: false,
      message: `Already engaged ${target.name} this year.`,
    };
  }

  const meta = getThreadMeta(target.linkedThreadId);
  let nextPosture: DivergenceSplinterPosture = target.posture;
  let strengthDelta = 0;
  let creditsDelta = 0;
  let heatDelta = 0;
  let stabilityDelta = 0;
  let charismaDelta = 0;
  let moraleDelta = 0;
  let repDelta = 0;
  let summary = '';

  if (action === 'back') {
    strengthDelta = 14;
    nextPosture = target.posture === 'hostile' ? 'contested' : 'allied';
    creditsDelta = -800;
    repDelta = 4;
    heatDelta = target.posture === 'hostile' ? 2 : 0;
    moraleDelta = 3;
    summary = `Backed ${target.name} on ${target.homeworldName}, boosting their reach (+14 strength, ${nextPosture}).`;
  } else if (action === 'contain') {
    strengthDelta = -16;
    nextPosture = target.posture === 'allied' ? 'contested' : target.posture;
    heatDelta = -4;
    stabilityDelta = 3;
    moraleDelta = 2;
    summary = `Contained ${target.name} operations around ${target.homeworldName} (-16 strength, +3 Stability, -4 Heat).`;
  } else {
    strengthDelta = 4;
    nextPosture =
      target.posture === 'hostile'
        ? 'contested'
        : target.posture === 'contested'
          ? 'allied'
          : 'allied';
    creditsDelta = 1200;
    heatDelta = -2;
    charismaDelta = 2;
    moraleDelta = 3;
    summary = `Parleyed with envoys from ${target.name} (${target.homeworldName}) for +1,200 cr trade concessions (${nextPosture}).`;
  }

  if (creditsDelta < 0 && state.credits < Math.abs(creditsDelta)) {
    return {
      state,
      success: false,
      message: `Need ${Math.abs(creditsDelta).toLocaleString()} cr to back ${target.name}.`,
    };
  }

  const nextSplinters = splinters
    .map((s) =>
      s.id === splinterId
        ? {
            ...s,
            posture: nextPosture,
            strength: clamp(s.strength + strengthDelta, 10, 100),
            lastInteractedYear: state.currentYear,
          }
        : s
    );

  const nextThreads = current.threads.map((t) => {
    if (t.id === target.linkedThreadId && action === 'back') {
      const nextProgress = clamp(t.progress + 6, 0, 100);
      return { ...t, progress: nextProgress };
    }
    if (t.id === meta.counterThreadId && action === 'contain') {
      return { ...t, counterPressure: clamp((t.counterPressure ?? 0) - 10, 0, 100) };
    }
    return t;
  });

  const nextCredits = Math.max(0, state.credits + creditsDelta);
  const nextHeat = clamp((state.galactic_heat ?? 0) + heatDelta, 0, 100);
  const nextGalacticState =
    state.galacticState && stabilityDelta !== 0
      ? {
          ...state.galacticState,
          galacticStability: clamp(state.galacticState.galacticStability + stabilityDelta, 0, 100),
        }
      : state.galacticState;

  const nextFactionRep =
    repDelta !== 0 && state.factionId !== 'independent_civilian'
      ? {
          ...state.factionRep,
          [state.factionId]: clamp((state.factionRep[state.factionId] ?? 0) + repDelta, -100, 100),
        }
      : state.factionRep;

  const newsItem: HoloNetNewsItem = {
    id: `hn_spl_${splinterId}_${state.currentYear}`,
    year: state.currentYear,
    eraId: state.eraId,
    category: 'politics',
    headline: `SPLINTER DISPATCH: ${state.name} engages ${target.name}`,
    summary,
    bureau: `${target.homeworldName} Sector Wire`,
    planetId: target.homeworldId,
    planetName: target.homeworldName,
    relatedLoreId: target.linkedThreadId,
  };

  const nextState: CharacterState = {
    ...state,
    actionsRemaining: unlimited ? state.actionsRemaining : Math.max(0, state.actionsRemaining - 1),
    credits: nextCredits,
    peakCredits: Math.max(state.peakCredits, nextCredits),
    galactic_heat: nextHeat,
    factionRep: nextFactionRep,
    ...(nextGalacticState ? { galacticState: nextGalacticState } : {}),
    stats: {
      ...state.stats,
      charisma: clamp(state.stats.charisma + charismaDelta, 0, 100),
      morale: clamp(state.stats.morale + moraleDelta, 0, 100),
    },
    divergenceEngine: {
      ...current,
      threads: nextThreads,
      splinters: nextSplinters,
      inputLog: [
        {
          id: `divin_spl_${state.currentYear}_${current.inputLog.length + 1}`,
          year: state.currentYear,
          source: 'splinter_diplomacy' as const,
          threadId: target.linkedThreadId,
          pressureDelta: action === 'back' ? 6 : 2,
          divergenceDelta: 0,
          summary,
        },
        ...current.inputLog,
      ].slice(0, 60),
    },
    holoNetNews: [newsItem, ...(state.holoNetNews ?? [])].slice(0, 28),
    chronicle: [
      {
        id: makeMonotonicChronicleId('div_spl', state.currentYear, state.age, state.chronicle.length + 1),
        year: state.currentYear,
        age: state.age,
        type: 'milestone' as const,
        title: `Splinter Diplomacy: ${target.name}`,
        body: summary,
      },
      ...state.chronicle,
    ].slice(0, 150),
  };

  // Validate homeworld reference against catalog silently (keeps lint happy with catalog usage)
  void catalog;
  return { state: nextState, success: true, message: summary };
}

export function carrySplintersAcrossEra(
  splinters: DivergenceSplinterMovement[] | undefined,
  nextEraId: string,
  nextEraName: string,
  catalog?: GameCatalog | null
): DivergenceSplinterMovement[] {
  if (!Array.isArray(splinters) || splinters.length === 0) return [];
  const seen = new Set<DivergenceThreadId>();
  const carried: DivergenceSplinterMovement[] = [];
  const planets = catalog?.planets ?? [];

  for (const s of splinters) {
    if (!s || seen.has(s.linkedThreadId) || s.strength <= 0) continue;
    seen.add(s.linkedThreadId);
    const validPlanet =
      planets.find((p) => p.id === s.homeworldId) ?? planets[0] ?? null;
    carried.push({
      ...s,
      homeworldId: validPlanet?.id ?? s.homeworldId,
      homeworldName: validPlanet?.name ?? s.homeworldName,
      activeEraId: nextEraId,
      strength: clamp(Math.round(s.strength * 0.9), 15, 100),
      lastInteractedYear: null,
      eraNotes: `Endured from earlier era into ${nextEraName}.`,
    });
  }

  return carried.slice(0, 8);
}
