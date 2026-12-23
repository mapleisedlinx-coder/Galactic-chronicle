import sagaCatalog from '../../data/saga_expansion.json';
import { makeUniqueChronicleId } from '../chronicleIds';
import type {
  CharacterState,
  ChronicleEntry,
  DynastyTreeNode,
  GameCatalog,
  HeistRoleKey,
  LivingHeirloomRecord,
  SagaExpansionState,
  VeteranClassId,
  VeteranTrooperRecord,
} from '../types';

export const SAGA_EXPANSION_CATALOG = sagaCatalog;

export interface SagaActionResult {
  state: CharacterState;
  success: boolean;
  message: string;
  triggerXcomEscape?: boolean;
  triggerSpaceConquest?: boolean;
  triggerGroundConquest?: boolean;
}

export interface SagaCombatBonuses {
  xcomAimBonus: number;
  xcomHpBonus: number;
  xcomDamageBonus: number;
  xcomExtraGrenades: number;
  xcomExtraMedkits: number;
  rtsFleetAttackPct: number;
  rtsFleetDefensePct: number;
  rtsIonCooldownScale: number;
  swornAllyHeroName: string | null;
  swornAllyHeroTitle: string | null;
  heistRoleBonuses: Record<HeistRoleKey, number>;
  shipDeckSummary?: {
    staffedStationsCount: number;
    upgradedRoomsCount: number;
  };
}

function getEraById(catalog: GameCatalog, eraId: string) {
  return catalog.eras.find((e) => e.id === eraId);
}

export function getFactionById(catalog: GameCatalog, factionId: string) {
  return catalog.factions.find((f) => f.id === factionId);
}

export function getExpansionSlice(state: CharacterState) {
  const dynastyName = state.dynastyName || state.name.split(' ').slice(-1)[0] || 'Skywalker';
  const raw = state.expansionState;
  return {
    crew: Array.isArray(raw?.crew) ? raw.crew : [],
    strongholdSafeHouseActive: raw?.strongholdSafeHouseActive ?? false,
    sabaccHandsWon: raw?.sabaccHandsWon ?? 0,
    sabaccHandsPlayed: raw?.sabaccHandsPlayed ?? 0,
    sabaccNetCredits: raw?.sabaccNetCredits ?? 0,
    activeRumors: Array.isArray(raw?.activeRumors) ? raw.activeRumors : [],
    forgedArsenal: Array.isArray(raw?.forgedArsenal) ? raw.forgedArsenal : [],
    duelStats: {
      duelsFought: raw?.duelStats?.duelsFought ?? 0,
      duelsWon: raw?.duelStats?.duelsWon ?? 0,
      duelsLost: raw?.duelStats?.duelsLost ?? 0,
      masteredFormIds: Array.isArray(raw?.duelStats?.masteredFormIds) ? raw.duelStats.masteredFormIds : [],
      criticalClashes: raw?.duelStats?.criticalClashes ?? 0,
    },
    bountyStats: {
      huntsCompleted: raw?.bountyStats?.huntsCompleted ?? 0,
      capturedAliveCount: raw?.bountyStats?.capturedAliveCount ?? 0,
      eliminatedCount: raw?.bountyStats?.eliminatedCount ?? 0,
      rivalHuntersDefeated: raw?.bountyStats?.rivalHuntersDefeated ?? 0,
      totalBountyCredits: raw?.bountyStats?.totalBountyCredits ?? 0,
    },
    convoyHistory: Array.isArray(raw?.convoyHistory) ? raw.convoyHistory : [],
    proxyEspionage: {
      covertIntel: raw?.proxyEspionage?.covertIntel ?? 20,
      plantedMoles: Array.isArray(raw?.proxyEspionage?.plantedMoles) ? raw.proxyEspionage.plantedMoles : [],
      coupsExecuted: raw?.proxyEspionage?.coupsExecuted ?? 0,
      bribedEnclaves: Array.isArray(raw?.proxyEspionage?.bribedEnclaves) ? raw.proxyEspionage.bribedEnclaves : [],
    },
    dynastyVault: {
      dynastyName: raw?.dynastyVault?.dynastyName || dynastyName,
      generationNumber: raw?.dynastyVault?.generationNumber ?? state.generation ?? 1,
      vaultedItemIds: Array.isArray(raw?.dynastyVault?.vaultedItemIds) ? raw.dynastyVault.vaultedItemIds : [],
      vaultedFlagshipId: raw?.dynastyVault?.vaultedFlagshipId ?? state.ownedStarshipIds?.[0] ?? null,
      ancestors: Array.isArray(raw?.dynastyVault?.ancestors) ? raw.dynastyVault.ancestors : [],
    },
    visitedPlanetIds: Array.isArray(raw?.visitedPlanetIds)
      ? raw.visitedPlanetIds
      : state.currentPlanetId
        ? [state.currentPlanetId]
        : [],
    factionsServed: Array.isArray(raw?.factionsServed)
      ? raw.factionsServed
      : state.factionId
        ? [state.factionId]
        : [],
    factionsBetrayed: Array.isArray(raw?.factionsBetrayed) ? raw.factionsBetrayed : [],
  };
}

export function ensureTimelineSlice(state: CharacterState) {
  return (
    state.galacticState ?? {
      timelineMode: 'canonical' as const,
      divergenceCount: 0,
      galacticStability: 70,
      activeAlternateEra: null,
      planetControlOverrides: {} as Record<string, string>,
      factionPowerBalance: {} as Record<string, number>,
      activeGalacticDecrees: [],
      proceduralLoreLog: [],
    }
  );
}

export function pushSagaChronicle(
  state: CharacterState,
  title: string,
  body: string,
  type: ChronicleEntry['type'] = 'life'
): CharacterState {
  const id = makeUniqueChronicleId('chron_saga', state.currentYear, state.chronicle, state.age);
  const entry: ChronicleEntry = {
    id,
    year: state.currentYear,
    age: state.age,
    type,
    title,
    body,
  };
  return {
    ...state,
    chronicle: [entry, ...state.chronicle].slice(0, 140),
  };
}

export function resolveRankForXp(xp: number): { tier: number; label: string } {
  let matched = sagaCatalog.veteranRanks[0];
  for (const r of sagaCatalog.veteranRanks) {
    if (xp >= r.xpRequired) matched = r;
  }
  return { tier: matched.tier, label: matched.label };
}

function makeStarterSquad(): VeteranTrooperRecord[] {
  return sagaCatalog.starterTrooperCallsigns.map((t, idx) => ({
    id: `vet_starter_${idx + 1}`,
    callsign: t.callsign,
    classId: t.classId as VeteranClassId,
    rankTier: 1,
    rankLabel: 'Rookie',
    xp: 0,
    kills: 0,
    missionsCompleted: 0,
    woundedYearsRemaining: 0,
    activeInSquad: idx < 3,
  }));
}

function buildInitialDynastyNodes(state: CharacterState, catalog?: GameCatalog): DynastyTreeNode[] {
  const eraName = catalog ? getEraById(catalog, state.eraId)?.shortName ?? state.eraId : state.eraId;
  const careerTitle =
    catalog && state.currentJobId
      ? catalog.jobs.find((j) => j.id === state.currentJobId)?.title ?? 'Galactic Citizen'
      : 'Galactic Citizen';
  const alignmentLabel = !state.forceSensitive
    ? 'Non-Sensitive'
    : state.forceAlignment >= 25
      ? 'Light Side'
      : state.forceAlignment <= -25
        ? 'Dark Side'
        : 'Grey Balance';

  const nodes: DynastyTreeNode[] = [];
  const exp = getExpansionSlice(state);
  let lastAncestorId: string | null = null;

  for (const anc of exp.dynastyVault.ancestors) {
    const id = `node_anc_gen${anc.generation}_${anc.name.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`;
    nodes.push({
      id,
      parentId: lastAncestorId,
      generation: anc.generation,
      name: anc.name,
      role: anc.generation === 1 ? 'founder' : 'heir',
      eraName: anc.eraName,
      birthYear: state.currentYear - 40,
      deathYear: state.currentYear - 10,
      alive: false,
      forceGhost: anc.duelsWon >= 3,
      careerTitle: anc.careerTitle,
      alignmentLabel: 'Lineage Ancestor',
      creditsPeak: 0,
      notableDeed:
        anc.worldsFlipped > 0
          ? `Reshaped ${anc.worldsFlipped} world${anc.worldsFlipped === 1 ? '' : 's'}`
          : anc.notableHeirloom ?? `${anc.battlesWon} battles won`,
    });
    lastAncestorId = id;
  }

  const currentId = `node_char_${state.id}`;
  nodes.push({
    id: currentId,
    parentId: lastAncestorId,
    generation: state.generation ?? 1,
    name: state.name,
    role: (state.generation ?? 1) === 1 ? 'founder' : 'heir',
    eraName,
    birthYear: state.currentYear - state.age,
    deathYear: state.alive ? null : state.currentYear,
    alive: state.alive,
    forceGhost: false,
    careerTitle,
    alignmentLabel,
    creditsPeak: state.peakCredits ?? state.credits,
    notableDeed: state.alive ? 'Active torchbearer of the house' : state.causeOfDeath ?? 'Entered the Force',
  });

  for (const rel of state.relationships) {
    const isSpouse = Boolean(rel.married || rel.role === 'Spouse' || rel.role === 'Partner');
    const isChild = Boolean(rel.isChild || rel.role === 'Child');
    if (isSpouse || isChild) {
      nodes.push({
        id: `node_rel_${rel.id}`,
        parentId: currentId,
        generation: isChild ? (state.generation ?? 1) + 1 : state.generation ?? 1,
        name: rel.name,
        role: isChild ? 'child' : 'spouse',
        eraName,
        birthYear: state.currentYear - Math.max(0, rel.age ?? 18),
        deathYear: rel.alive === false ? state.currentYear : null,
        alive: rel.alive !== false,
        forceGhost: false,
        careerTitle: rel.role || (isChild ? 'Heir Apparent' : 'Consort'),
        alignmentLabel: rel.species || state.speciesName,
        creditsPeak: 0,
        notableDeed: isSpouse ? `Bond ${rel.affinity}%` : `Heir · Bond ${rel.affinity}%`,
      });
    }
  }

  return nodes;
}

export function ensureSagaExpansionState(
  state: CharacterState,
  catalog?: GameCatalog
): SagaExpansionState {
  const existing = state.sagaExpansion;
  const starterHeirlooms: LivingHeirloomRecord[] = existing?.livingHeirlooms ?? [];

  return {
    veteranSquad:
      existing?.veteranSquad && existing.veteranSquad.length > 0
        ? existing.veteranSquad
        : makeStarterSquad(),
    activeConquest: existing?.activeConquest ?? null,
    conqueredPlanetIds: existing?.conqueredPlanetIds ?? [],
    loyaltyProgress: existing?.loyaltyProgress ?? {},
    forceSpecializationId: existing?.forceSpecializationId ?? null,
    greyForcePath: existing?.greyForcePath ?? {
      awakened: false,
      balanceYears: 0,
      unlockedPowerIds: [],
      sanctuaryPlanetId: null,
    },
    mandalorianCreed: existing?.mandalorianCreed ?? {
      sworn: false,
      sect: null,
      livingWatersRedeemed: false,
      beskarIngots: 1,
      forgedPieceIds: [],
      ralliedClanIds: [],
      holdsDarksaber: false,
      isMandalore: false,
    },
    underworldEmpire: existing?.underworldEmpire ?? {
      activeHeist: null,
      completedHeistIds: [],
      totalHeistPayout: 0,
      controlledTurfIds: [],
      turfWarsWon: 0,
      rivalSyndicateHeat: {},
      lastTurfWarYear: null,
    },
    livingHeirlooms: starterHeirlooms,
    dynastyTreeNodes:
      existing?.dynastyTreeNodes && existing.dynastyTreeNodes.length > 0
        ? existing.dynastyTreeNodes
        : buildInitialDynastyNodes(state, catalog),
    activeSagas: existing?.activeSagas ?? [],
    completedSagaIds: existing?.completedSagaIds ?? [],
    lastLifeMilestoneYear: existing?.lastLifeMilestoneYear ?? null,
    lastYearDigest: existing?.lastYearDigest ?? null,
  };
}

export function updateSagaState(
  state: CharacterState,
  updater: (saga: SagaExpansionState) => SagaExpansionState,
  catalog?: GameCatalog
): CharacterState {
  const current = ensureSagaExpansionState(state, catalog);
  return {
    ...state,
    sagaExpansion: updater(current),
  };
}

export function syncDynastyFamilyTree(
  state: CharacterState,
  catalog?: GameCatalog
): CharacterState {
  const saga = ensureSagaExpansionState(state, catalog);
  const eraName = catalog ? getEraById(catalog, state.eraId)?.shortName ?? state.eraId : state.eraId;
  const careerTitle =
    catalog && state.currentJobId
      ? catalog.jobs.find((j) => j.id === state.currentJobId)?.title ?? 'Galactic Citizen'
      : 'Galactic Citizen';
  const alignmentLabel = !state.forceSensitive
    ? 'Non-Sensitive'
    : state.forceAlignment >= 25
      ? 'Light Side'
      : state.forceAlignment <= -25
        ? 'Dark Side'
        : 'Grey Balance';

  const currentId = `node_char_${state.id}`;
  const nodesMap = new Map<string, DynastyTreeNode>();
  for (const n of saga.dynastyTreeNodes) {
    nodesMap.set(n.id, n);
  }

  const prevSelf = nodesMap.get(currentId);
  const ancestorFallback =
    saga.dynastyTreeNodes.find(
      (n) => (n.role === 'founder' || n.role === 'heir') && n.generation === (state.generation ?? 1) - 1
    )?.id ?? null;

  nodesMap.set(currentId, {
    id: currentId,
    parentId: prevSelf?.parentId ?? ancestorFallback,
    generation: state.generation ?? 1,
    name: state.name,
    role: (state.generation ?? 1) === 1 ? 'founder' : 'heir',
    eraName,
    birthYear: prevSelf?.birthYear ?? state.currentYear - state.age,
    deathYear: state.alive ? null : state.currentYear,
    alive: state.alive,
    forceGhost:
      prevSelf?.forceGhost ||
      (!state.alive && state.forceSensitive && state.forceLevel >= 70),
    careerTitle,
    alignmentLabel,
    creditsPeak: Math.max(prevSelf?.creditsPeak ?? 0, state.peakCredits ?? state.credits),
    notableDeed: saga.mandalorianCreed.isMandalore
      ? "Mand'alor — Wielder of the Darksaber"
      : saga.conqueredPlanetIds.length > 0
        ? `Conquered ${saga.conqueredPlanetIds.length} world${saga.conqueredPlanetIds.length === 1 ? '' : 's'}`
        : saga.greyForcePath.awakened
          ? 'Master of Grey Force Balance'
          : state.alive
            ? 'Active torchbearer of the house'
            : state.causeOfDeath ?? 'One with the Force',
  });

  for (const rel of state.relationships) {
    const isSpouse = Boolean(rel.married || rel.role === 'Spouse' || rel.role === 'Partner');
    const isChild = Boolean(rel.isChild || rel.role === 'Child');
    if (isSpouse || isChild) {
      const relId = `node_rel_${rel.id}`;
      nodesMap.set(relId, {
        id: relId,
        parentId: currentId,
        generation: isChild ? (state.generation ?? 1) + 1 : state.generation ?? 1,
        name: rel.name,
        role: isChild ? 'child' : 'spouse',
        eraName,
        birthYear: state.currentYear - Math.max(0, rel.age ?? 18),
        deathYear: rel.alive === false ? state.currentYear : null,
        alive: rel.alive !== false,
        forceGhost: false,
        careerTitle: rel.role || (isChild ? 'Heir Apparent' : 'Spouse'),
        alignmentLabel: rel.species || state.speciesName,
        creditsPeak: 0,
        notableDeed: isSpouse
          ? `Devoted partner · Bond ${rel.affinity}%`
          : `Next generation · Bond ${rel.affinity}%`,
      });
    }
  }

  return updateSagaState(
    state,
    (s) => ({ ...s, dynastyTreeNodes: Array.from(nodesMap.values()) }),
    catalog
  );
}
