import sagaCatalog from '../data/saga_expansion.json';
import { AGE_GATES } from './ageAndRoleGates';
import { makeUniqueChronicleId } from './chronicleIds';
import type {
  ActiveHeistPlan,
  CharacterState,
  ChronicleEntry,
  CompanionLoyaltyProgress,
  DynastyTreeNode,
  GameCatalog,
  HeistApproachId,
  HeistRoleKey,
  LivingHeirloomRecord,
  MandalorianSectId,
  PlanetaryConquestCampaign,
  SagaExpansionState,
  VeteranClassId,
  VeteranTrooperRecord,
  YearEndDigestSummary,
} from './types';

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
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function getEraById(catalog: GameCatalog, eraId: string) {
  return catalog.eras.find((e) => e.id === eraId);
}

function getFactionById(catalog: GameCatalog, factionId: string) {
  return catalog.factions.find((f) => f.id === factionId);
}

function getExpansionSlice(state: CharacterState) {
  return (
    state.expansionState ?? {
      crew: [],
      strongholdSafeHouseActive: false,
      sabaccHandsWon: 0,
      sabaccHandsPlayed: 0,
      sabaccNetCredits: 0,
      activeRumors: [],
      forgedArsenal: [],
      duelStats: {
        duelsFought: 0,
        duelsWon: 0,
        duelsLost: 0,
        masteredFormIds: [],
        criticalClashes: 0,
      },
      bountyStats: {
        huntsCompleted: 0,
        capturedAliveCount: 0,
        eliminatedCount: 0,
        rivalHuntersDefeated: 0,
        totalBountyCredits: 0,
      },
      convoyHistory: [],
      proxyEspionage: {
        covertIntel: 20,
        plantedMoles: [],
        coupsExecuted: 0,
        bribedEnclaves: [],
      },
      dynastyVault: {
        dynastyName: state.dynastyName || state.name.split(' ').slice(-1)[0] || 'Skywalker',
        generationNumber: state.generation ?? 1,
        vaultedItemIds: [],
        vaultedFlagshipId: state.ownedStarshipIds?.[0] ?? null,
        ancestors: [],
      },
      visitedPlanetIds: state.currentPlanetId ? [state.currentPlanetId] : [],
      factionsServed: state.factionId ? [state.factionId] : [],
      factionsBetrayed: [],
    }
  );
}

function ensureTimelineSlice(state: CharacterState) {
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

function pushSagaChronicle(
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

function resolveRankForXp(xp: number): { tier: number; label: string } {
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

function updateSagaState(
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

// ============================================================================
// AGGREGATE CROSS-SYSTEM COMBAT & HEIST BONUSES
// ============================================================================

export function getSagaCombatBonuses(state: CharacterState): SagaCombatBonuses {
  const saga = ensureSagaExpansionState(state);
  const exp = getExpansionSlice(state);
  const bonuses: SagaCombatBonuses = {
    xcomAimBonus: 0,
    xcomHpBonus: 0,
    xcomDamageBonus: 0,
    xcomExtraGrenades: 0,
    xcomExtraMedkits: 0,
    rtsFleetAttackPct: 0,
    rtsFleetDefensePct: 0,
    rtsIonCooldownScale: 1,
    swornAllyHeroName: null,
    swornAllyHeroTitle: null,
    heistRoleBonuses: { mastermind: 0, slicer: 0, muscle: 0, pilot: 0 },
  };

  // 1. Force Specialization bonuses
  if (saga.forceSpecializationId) {
    const spec = sagaCatalog.forceSpecializations.find((s) => s.id === saga.forceSpecializationId);
    if (spec) {
      bonuses.xcomAimBonus += spec.xcomAimBonus;
      bonuses.xcomHpBonus += spec.xcomHpBonus;
      bonuses.rtsFleetAttackPct += spec.rtsFleetBonus;
      if (spec.id === 'jedi_consular') bonuses.xcomExtraMedkits += 2;
      if (spec.id === 'jedi_sentinel') bonuses.heistRoleBonuses.slicer += 12;
      if (spec.id === 'sith_assassin') bonuses.heistRoleBonuses.slicer += 14;
    }
  }

  // 2. Mandalorian Beskar Forge & Darksaber bonuses
  for (const pieceId of saga.mandalorianCreed.forgedPieceIds) {
    const piece = sagaCatalog.mandalorianForgePieces.find((p) => p.id === pieceId);
    if (!piece) continue;
    bonuses.xcomHpBonus += piece.xcomHpBonus ?? 0;
    bonuses.xcomAimBonus += piece.xcomAimBonus ?? 0;
    bonuses.xcomDamageBonus += piece.xcomDamageBonus ?? 0;
    if (piece.id === 'whistling_birds') bonuses.xcomExtraGrenades += 1;
  }
  if (saga.mandalorianCreed.holdsDarksaber) {
    bonuses.xcomDamageBonus += 2;
    bonuses.xcomAimBonus += 6;
    bonuses.rtsFleetAttackPct += 8;
  }
  bonuses.rtsFleetDefensePct += saga.mandalorianCreed.ralliedClanIds.length * 3;

  // 3. Sworn Ally Companion synergies
  for (const comp of exp.crew) {
    const prog = saga.loyaltyProgress[comp.id];
    if (!prog?.swornAlly) continue;
    const arc =
      sagaCatalog.companionLoyaltyArcs.find((a) => a.companionId === comp.id) ??
      sagaCatalog.defaultLoyaltyArcTemplate;
    const syn = arc.synergyBonus as Record<string, number | boolean>;
    if (syn.xcomHero && !bonuses.swornAllyHeroName) {
      bonuses.swornAllyHeroName = comp.name;
      bonuses.swornAllyHeroTitle = `Sworn ${comp.role}`;
    }
    if (typeof syn.spaceFleetPct === 'number') bonuses.rtsFleetAttackPct += syn.spaceFleetPct;
    if (syn.spaceIonBoost) bonuses.rtsIonCooldownScale = 0.75;
    if (typeof syn.heistMastermind === 'number') bonuses.heistRoleBonuses.mastermind += syn.heistMastermind;
    if (typeof syn.heistSlicer === 'number') bonuses.heistRoleBonuses.slicer += syn.heistSlicer;
    if (typeof syn.heistMuscle === 'number') bonuses.heistRoleBonuses.muscle += syn.heistMuscle;
    if (typeof syn.heistPilot === 'number') bonuses.heistRoleBonuses.pilot += syn.heistPilot;
  }

  // 4. Living Heirloom Tier Bonuses
  for (const heirloom of saga.livingHeirlooms) {
    if (heirloom.category === 'weapon') {
      bonuses.xcomDamageBonus += Math.max(1, heirloom.tier - 1);
      bonuses.xcomAimBonus += heirloom.tier * 2;
    } else if (heirloom.category === 'armor') {
      bonuses.xcomHpBonus += heirloom.tier * 2;
    } else if (heirloom.category === 'commerce') {
      bonuses.rtsFleetDefensePct += heirloom.tier * 3;
      bonuses.heistRoleBonuses.pilot += heirloom.tier * 3;
    } else if (heirloom.category === 'underworld') {
      bonuses.heistRoleBonuses.mastermind += heirloom.tier * 4;
    }
  }

  // 5. Conquered worlds supply line bonus
  bonuses.rtsFleetAttackPct += Math.min(20, saga.conqueredPlanetIds.length * 3);
  bonuses.rtsFleetDefensePct += Math.min(20, saga.conqueredPlanetIds.length * 3);

  return bonuses;
}

// ============================================================================
// PILLAR 1: MULTI-STAGE PLANETARY CONQUEST & PERSISTENT XCOM VETERAN SQUAD
// ============================================================================

export function startPlanetaryConquest(
  state: CharacterState,
  catalog: GameCatalog,
  planetId: string
): SagaActionResult {
  if (!state.alive) return { state, success: false, message: 'Character is deceased.' };
  if (state.prison) return { state, success: false, message: 'Cannot command planetary invasions while imprisoned.' };
  if (state.age < 16) {
    return { state, success: false, message: 'Planetary Conquest commands unlock at Age 16+.' };
  }
  const saga = ensureSagaExpansionState(state, catalog);
  if (saga.activeConquest && saga.activeConquest.stage !== 'completed') {
    return {
      state,
      success: false,
      message: `Already running a conquest of ${saga.activeConquest.planetName}. Finish or abort it first.`,
    };
  }
  const planet = catalog.planets.find((p) => p.id === planetId);
  if (!planet) return { state, success: false, message: 'Target world not found on the Holomap.' };

  const galacticState = ensureTimelineSlice(state);
  const defenderId =
    galacticState.planetControlOverrides[planetId] ??
    planet.controlling_faction_by_era[state.eraId] ??
    'independent';

  if (defenderId === state.factionId) {
    return {
      state,
      success: false,
      message: `${planet.name} is already under ${getFactionById(catalog, state.factionId)?.shortName ?? 'your faction'}'s banner.`,
    };
  }

  const launchCost = 2200;
  if (state.credits < launchCost) {
    return {
      state,
      success: false,
      message: `Need ${launchCost.toLocaleString()} cr to stage an orbital task force and drop-ship wing.`,
    };
  }

  const defenderName = getFactionById(catalog, defenderId)?.shortName ?? defenderId;
  const campaign: PlanetaryConquestCampaign = {
    id: `conq_${planet.id}_${state.currentYear}`,
    planetId: planet.id,
    planetName: planet.name,
    defenderFactionId: defenderId,
    defenderFactionName: defenderName,
    attackerFactionId: state.factionId,
    stage: 'orbital_blockade',
    orbitalSupremacy: false,
    orbitalStrikesBonus: 0,
    startedYear: state.currentYear,
    lastUpdateNote: `Stage 1 Ready: Break ${defenderName}'s orbital blockade above ${planet.name} in Space RTS.`,
  };

  let next = updateSagaState(
    { ...state, credits: state.credits - launchCost },
    (s) => ({ ...s, activeConquest: campaign }),
    catalog
  );
  next = pushSagaChronicle(
    next,
    `Planetary Invasion Launched: ${planet.name}`,
    `Task Force mobilized against ${defenderName} above ${planet.name}. Stage 1 (Orbital Blockade Break) is ready for Space RTS engagement.`,
    'faction'
  );
  return {
    state: next,
    success: true,
    message: `Invasion of ${planet.name} launched! Break the orbital blockade first.`,
    triggerSpaceConquest: true,
  };
}

export function completeConquestOrbitalStage(
  state: CharacterState,
  catalog: GameCatalog,
  won: boolean
): SagaActionResult {
  const saga = ensureSagaExpansionState(state, catalog);
  const conq = saga.activeConquest;
  if (!conq || conq.stage !== 'orbital_blockade') {
    return { state, success: false, message: 'No active orbital blockade stage.' };
  }

  if (!won) {
    let next = updateSagaState(
      state,
      (s) => ({
        ...s,
        activeConquest: {
          ...conq,
          lastUpdateNote: `Orbital fleet repelled by ${conq.defenderFactionName}. Regroup and assault again or abort.`,
        },
      }),
      catalog
    );
    next = pushSagaChronicle(
      next,
      `Orbital Blockade Held Above ${conq.planetName}`,
      `${conq.defenderFactionName} warships repelled our first orbital push above ${conq.planetName}.`,
      'warning'
    );
    return { state: next, success: false, message: `Blockade held above ${conq.planetName}. Regroup and try again.` };
  }

  const updated: PlanetaryConquestCampaign = {
    ...conq,
    stage: 'ground_assault',
    orbitalSupremacy: true,
    orbitalStrikesBonus: 2,
    lastUpdateNote: `Orbital Supremacy Secured! Drop your Veteran XCOM Squad onto ${conq.planetName} with +2 Orbital Bombardments.`,
  };

  let next = updateSagaState(state, (s) => ({ ...s, activeConquest: updated }), catalog);
  next = awardHeirloomRenown(next, 35, `Broke the orbital blockade of ${conq.planetName}`);
  next = pushSagaChronicle(
    next,
    `Orbital Supremacy Above ${conq.planetName}`,
    `Enemy fleet shattered! Drop-ships are cleared for Stage 2: XCOM 2 Planetary Ground Assault with +2 Orbital Strikes.`,
    'milestone'
  );
  return {
    state: next,
    success: true,
    message: `Orbital supremacy won above ${conq.planetName}! Stage 2 Ground Assault unlocked (+2 Orbital Strikes).`,
    triggerGroundConquest: true,
  };
}

export function completeConquestGroundStage(
  state: CharacterState,
  catalog: GameCatalog,
  won: boolean
): SagaActionResult {
  const saga = ensureSagaExpansionState(state, catalog);
  const conq = saga.activeConquest;
  if (!conq || conq.stage !== 'ground_assault') {
    return { state, success: false, message: 'No active ground invasion stage.' };
  }

  if (!won) {
    let next = updateSagaState(
      state,
      (s) => ({
        ...s,
        activeConquest: {
          ...conq,
          lastUpdateNote: `Ground assault repelled on ${conq.planetName}. Orbital supremacy remains—heal troopers and drop again.`,
        },
      }),
      catalog
    );
    next = pushSagaChronicle(
      next,
      `Ground Drop Repelled on ${conq.planetName}`,
      `Hostile garrison held the command bunker on ${conq.planetName}. Orbital fleet remains on station.`,
      'warning'
    );
    return { state: next, success: false, message: `Ground assault repelled on ${conq.planetName}.` };
  }

  // Flip planet ownership on the Galactic Holomap!
  const timeline = ensureTimelineSlice(state);
  const nextOverrides = {
    ...timeline.planetControlOverrides,
    [conq.planetId]: conq.attackerFactionId,
  };
  const conquestPayout = 8500;
  const attackerName = getFactionById(catalog, conq.attackerFactionId)?.shortName ?? conq.attackerFactionId;
  const conqueredSet = Array.from(new Set([...saga.conqueredPlanetIds, conq.planetId]));

  let next: CharacterState = {
    ...state,
    credits: state.credits + conquestPayout,
    peakCredits: Math.max(state.peakCredits, state.credits + conquestPayout),
    factionRep: {
      ...state.factionRep,
      [conq.attackerFactionId]: clamp((state.factionRep[conq.attackerFactionId] ?? 0) + 14, -100, 100),
    },
    galacticState: {
      ...timeline,
      planetControlOverrides: nextOverrides,
    },
    sagaExpansion: {
      ...saga,
      activeConquest: null,
      conqueredPlanetIds: conqueredSet,
    },
  };

  next = awardHeirloomRenown(next, 60, `Conquered ${conq.planetName} for ${attackerName}`);
  next = syncDynastyFamilyTree(next, catalog);
  next = pushSagaChronicle(
    next,
    `${conq.planetName} Conquered for ${attackerName}!`,
    `Combined Space RTS & XCOM 2 assault succeeded! ${conq.planetName} has flipped to ${attackerName} on the Galactic Holomap (+${conquestPayout.toLocaleString()} cr war spoils, +14 Rep).`,
    'milestone'
  );
  return {
    state: next,
    success: true,
    message: `${conq.planetName} annexed for ${attackerName}! +${conquestPayout.toLocaleString()} cr & permanent sector fleet bonus.`,
  };
}

export function abandonPlanetaryConquest(state: CharacterState, catalog?: GameCatalog): SagaActionResult {
  const saga = ensureSagaExpansionState(state, catalog);
  if (!saga.activeConquest) return { state, success: false, message: 'No active planetary conquest.' };
  const name = saga.activeConquest.planetName;
  const next = updateSagaState(state, (s) => ({ ...s, activeConquest: null }), catalog);
  return { state: next, success: true, message: `Withdrew task force from ${name}.` };
}

export function applyXcomBattleOutcomeToSquad(
  state: CharacterState,
  result: {
    won: boolean;
    deployedVeteranIds: string[];
    casualtyVeteranIds: string[];
    totalEnemyKills: number;
  }
): { state: CharacterState; promotions: string[]; woundedNames: string[] } {
  const saga = ensureSagaExpansionState(state);
  const deployedSet = new Set(result.deployedVeteranIds);
  const casualtySet = new Set(result.casualtyVeteranIds);
  const promotions: string[] = [];
  const woundedNames: string[] = [];
  const shareKills =
    result.deployedVeteranIds.length > 0
      ? Math.max(1, Math.round(result.totalEnemyKills / result.deployedVeteranIds.length))
      : 0;

  const updatedSquad = saga.veteranSquad.map((t) => {
    if (!deployedSet.has(t.id)) return t;
    const isWounded = casualtySet.has(t.id);
    const xpGain = (result.won ? 95 : 40) + shareKills * 18;
    const nextXp = t.xp + xpGain;
    const rank = resolveRankForXp(nextXp);
    if (rank.tier > t.rankTier) {
      promotions.push(`${t.callsign} → ${rank.label}`);
    }
    if (isWounded) {
      woundedNames.push(t.callsign);
    }
    return {
      ...t,
      xp: nextXp,
      rankTier: rank.tier,
      rankLabel: rank.label,
      kills: t.kills + shareKills,
      missionsCompleted: t.missionsCompleted + 1,
      woundedYearsRemaining: isWounded ? 1 : t.woundedYearsRemaining,
      scarNote: isWounded ? `Wounded in ${state.currentYear}` : t.scarNote,
    };
  });

  let next = updateSagaState(state, (s) => ({ ...s, veteranSquad: updatedSquad }));
  if (result.won) {
    next = awardHeirloomRenown(next, 25, `Led veteran squad to tactical victory (${result.totalEnemyKills} hostiles neutralized)`);
  }
  if (promotions.length > 0) {
    next = pushSagaChronicle(
      next,
      'Veteran Squad Promotions',
      `Field commendations awarded: ${promotions.join(', ')}.`,
      'career'
    );
  }
  return { state: next, promotions, woundedNames };
}

export function toggleVeteranDeployment(state: CharacterState, trooperId: string): SagaActionResult {
  const saga = ensureSagaExpansionState(state);
  const target = saga.veteranSquad.find((t) => t.id === trooperId);
  if (!target) return { state, success: false, message: 'Trooper not found.' };
  if (!target.activeInSquad && target.woundedYearsRemaining > 0) {
    return { state, success: false, message: `${target.callsign} is recovering in Med-Bay.` };
  }
  const activeCount = saga.veteranSquad.filter((t) => t.activeInSquad).length;
  if (!target.activeInSquad && activeCount >= 3) {
    return { state, success: false, message: 'Maximum 3 primary XCOM troopers deployed (Sworn Ally joins as 4th).' };
  }
  if (target.activeInSquad && activeCount <= 1) {
    return { state, success: false, message: 'At least 1 veteran trooper must stay assigned to the strike team.' };
  }
  const next = updateSagaState(state, (s) => ({
    ...s,
    veteranSquad: s.veteranSquad.map((t) =>
      t.id === trooperId ? { ...t, activeInSquad: !t.activeInSquad } : t
    ),
  }));
  return {
    state: next,
    success: true,
    message: `${target.callsign} ${target.activeInSquad ? 'moved to reserve' : 'assigned to active XCOM squad'}.`,
  };
}

export function assignVeteranClass(
  state: CharacterState,
  trooperId: string,
  classId: VeteranClassId
): SagaActionResult {
  const saga = ensureSagaExpansionState(state);
  const target = saga.veteranSquad.find((t) => t.id === trooperId);
  if (!target) return { state, success: false, message: 'Trooper not found.' };
  const cost = 450;
  if (state.credits < cost) {
    return { state, success: false, message: `Need ${cost} cr to retrain ${target.callsign}.` };
  }
  const cls = sagaCatalog.veteranClasses.find((c) => c.id === classId);
  const next = updateSagaState(
    { ...state, credits: state.credits - cost },
    (s) => ({
      ...s,
      veteranSquad: s.veteranSquad.map((t) => (t.id === trooperId ? { ...t, classId } : t)),
    })
  );
  return {
    state: next,
    success: true,
    message: `${target.callsign} retrained as ${cls?.name ?? classId}.`,
  };
}

export function healVeteranInMedbay(state: CharacterState, trooperId: string): SagaActionResult {
  const saga = ensureSagaExpansionState(state);
  const target = saga.veteranSquad.find((t) => t.id === trooperId);
  if (!target || target.woundedYearsRemaining <= 0) {
    return { state, success: false, message: 'Trooper does not need Bacta immersion.' };
  }
  const cost = 600;
  if (state.credits < cost) return { state, success: false, message: `Need ${cost} cr for urgent Bacta tank treatment.` };
  const next = updateSagaState(
    { ...state, credits: state.credits - cost },
    (s) => ({
      ...s,
      veteranSquad: s.veteranSquad.map((t) =>
        t.id === trooperId ? { ...t, woundedYearsRemaining: 0 } : t
      ),
    })
  );
  return { state: next, success: true, message: `${target.callsign} cleared for immediate combat deployment!` };
}

export function recruitVeteranTrooper(state: CharacterState, callsign: string): SagaActionResult {
  if (!state.alive) return { state, success: false, message: 'Character is deceased.' };
  if (state.prison) return { state, success: false, message: 'Cannot recruit troopers while imprisoned.' };
  if (state.age < 16) {
    return { state, success: false, message: 'Recruiting veteran strike troopers requires Age 16+.' };
  }
  const saga = ensureSagaExpansionState(state);
  if (saga.veteranSquad.length >= 6) {
    return { state, success: false, message: 'Strike barracks full (6/6 veteran troopers).' };
  }
  const tpl = sagaCatalog.recruitableTrooperPool.find((p) => p.callsign === callsign);
  if (!tpl) return { state, success: false, message: 'Recruit not found.' };
  if (saga.veteranSquad.some((t) => t.callsign === tpl.callsign)) {
    return { state, success: false, message: `${tpl.callsign} is already in your unit.` };
  }
  if (state.credits < tpl.hireCost) {
    return { state, success: false, message: `Need ${tpl.hireCost.toLocaleString()} cr signing bonus.` };
  }
  const newTrooper: VeteranTrooperRecord = {
    id: `vet_${Date.now()}_${saga.veteranSquad.length + 1}`,
    callsign: tpl.callsign,
    classId: tpl.classId as VeteranClassId,
    rankTier: 2,
    rankLabel: 'Squaddie',
    xp: 110,
    kills: 2,
    missionsCompleted: 1,
    woundedYearsRemaining: 0,
    activeInSquad: saga.veteranSquad.filter((t) => t.activeInSquad).length < 3,
  };
  let next = updateSagaState(
    { ...state, credits: state.credits - tpl.hireCost },
    (s) => ({ ...s, veteranSquad: [...s.veteranSquad, newTrooper] })
  );
  next = pushSagaChronicle(
    next,
    `Veteran Recruited: ${tpl.callsign}`,
    `Signed ${tpl.callsign} to your permanent XCOM strike roster.`,
    'career'
  );
  return { state: next, success: true, message: `${tpl.callsign} joined your XCOM strike roster!` };
}

// ============================================================================
// PILLAR 2: COMPANION LOYALTY MISSIONS & EVERYDAY LIFE MILESTONES
// ============================================================================

export function getLoyaltyArcForCompanion(companionId: string) {
  return (
    sagaCatalog.companionLoyaltyArcs.find((a) => a.companionId === companionId) ??
    sagaCatalog.defaultLoyaltyArcTemplate
  );
}

export function advanceCompanionLoyaltyMission(
  state: CharacterState,
  companionId: string,
  rng: () => number = Math.random
): SagaActionResult {
  if (!state.alive) return { state, success: false, message: 'Character is deceased.' };
  if (state.prison) return { state, success: false, message: 'Cannot run companion missions while imprisoned.' };
  if (state.age < 16) {
    return { state, success: false, message: 'Companion loyalty missions unlock at Age 16+.' };
  }
  const exp = getExpansionSlice(state);
  const comp = exp.crew.find((c) => c.id === companionId);
  if (!comp) return { state, success: false, message: 'Companion is not currently in your crew.' };

  const saga = ensureSagaExpansionState(state);
  const prog: CompanionLoyaltyProgress = saga.loyaltyProgress[companionId] ?? {
    companionId,
    stageCompleted: 0,
    swornAlly: false,
    swornPerkId: null,
    swornPerkLabel: null,
    lastMissionYear: null,
  };
  if (prog.swornAlly || prog.stageCompleted >= 3) {
    return { state, success: false, message: `${comp.name} is already your Sworn Ally.` };
  }
  if (prog.lastMissionYear === state.currentYear) {
    return { state, success: false, message: `Already ran a loyalty mission with ${comp.name} this year.` };
  }

  const arc = getLoyaltyArcForCompanion(companionId);
  const stageDef = arc.stages[prog.stageCompleted];
  if (!stageDef) return { state, success: false, message: 'Loyalty arc complete.' };
  if (state.credits < stageDef.costCredits) {
    return { state, success: false, message: `Need ${stageDef.costCredits.toLocaleString()} cr to fund this mission.` };
  }

  const statKey = stageDef.stat as 'combat' | 'intellect' | 'charisma';
  const statVal = state.stats[statKey];
  const roll = statVal + Math.round((rng() - 0.35) * 26);
  const passed = roll >= stageDef.threshold;
  const nextStage = prog.stageCompleted + 1;
  const becameSworn = nextStage >= 3;
  const payout = passed ? stageDef.rewardCredits : Math.round(stageDef.rewardCredits * 0.45);
  const loyaltyGain = passed ? stageDef.loyaltyGain : Math.round(stageDef.loyaltyGain * 0.65);

  const nextProg: CompanionLoyaltyProgress = {
    companionId,
    stageCompleted: nextStage,
    swornAlly: becameSworn,
    swornPerkId: becameSworn ? arc.swornPerkId : null,
    swornPerkLabel: becameSworn ? arc.swornPerkLabel : null,
    lastMissionYear: state.currentYear,
  };

  let next: CharacterState = {
    ...state,
    credits: state.credits - stageDef.costCredits + payout,
    peakCredits: Math.max(state.peakCredits, state.credits - stageDef.costCredits + payout),
    stats: {
      ...state.stats,
      morale: clamp(state.stats.morale + (becameSworn ? 10 : 5), 0, 100),
      health: passed ? state.stats.health : clamp(state.stats.health - 5, 5, 100),
    },
    expansionState: {
      ...exp,
      crew: exp.crew.map((c) =>
        c.id === companionId
          ? {
              ...c,
              loyalty: clamp(c.loyalty + loyaltyGain, 0, 100),
              lastReaction: becameSworn
                ? `Sworn Ally unlocked: ${arc.swornPerkLabel}`
                : passed
                  ? stageDef.successText
                  : stageDef.failText,
            }
          : c
      ),
    },
    sagaExpansion: {
      ...saga,
      loyaltyProgress: {
        ...saga.loyaltyProgress,
        [companionId]: nextProg,
      },
    },
  };

  if (becameSworn) {
    next = awardHeirloomRenown(next, 35, `Earned the Sworn Oath of ${comp.name}`);
  }
  next = pushSagaChronicle(
    next,
    becameSworn
      ? `Sworn Ally: ${comp.name} (${arc.arcTitle})`
      : `Loyalty Stage ${nextStage}/3: ${stageDef.title}`,
    `${passed ? stageDef.successText : stageDef.failText} (+${payout.toLocaleString()} cr, +${loyaltyGain} Loyalty)${becameSworn ? ` · Synergy Unlocked: ${arc.swornPerkLabel}` : ''}`,
    becameSworn ? 'milestone' : 'life'
  );

  return {
    state: next,
    success: true,
    message: becameSworn
      ? `${comp.name} is now a Sworn Ally! ${arc.swornPerkLabel}`
      : `${stageDef.title}: ${passed ? 'Success!' : 'Scraped through!'} (+${payout.toLocaleString()} cr)`,
  };
}

export function performEverydayLifeMilestone(
  state: CharacterState,
  milestoneId: string
): SagaActionResult {
  if (!state.alive) return { state, success: false, message: 'Character is deceased.' };
  if (state.prison) return { state, success: false, message: 'Unavailable while imprisoned.' };
  const saga = ensureSagaExpansionState(state);
  if (saga.lastLifeMilestoneYear === state.currentYear) {
    return { state, success: false, message: 'Already enjoyed a major personal outing this year.' };
  }
  const def = sagaCatalog.everydayLifeMilestones.find((m) => m.id === milestoneId);
  if (!def) return { state, success: false, message: 'Milestone not found.' };
  const requiredAge =
    milestoneId === 'life_cantina_night' || milestoneId === 'life_mentor_child_trials'
      ? 18
      : milestoneId === 'life_naboo_retreat'
        ? 16
        : 12;
  if (state.age < requiredAge) {
    return {
      state,
      success: false,
      message: `${def.title} unlocks at Age ${requiredAge}+ (currently Age ${state.age}).`,
    };
  }
  if (state.credits < def.costCredits) {
    return { state, success: false, message: `Need ${def.costCredits.toLocaleString()} cr.` };
  }

  const exp = getExpansionSlice(state);
  let next: CharacterState = {
    ...state,
    credits: state.credits - def.costCredits,
    stats: {
      ...state.stats,
      morale: clamp(state.stats.morale + (def.moraleDelta ?? 0), 0, 100),
      health: clamp(state.stats.health + (def.healthDelta ?? 0), 0, 100),
      charisma: clamp(state.stats.charisma + (def.charismaDelta ?? 0), 0, 100),
      intellect: clamp(state.stats.intellect + (def.intellectDelta ?? 0), 0, 100),
      combat: clamp(state.stats.combat + (def.combatDelta ?? 0), 0, 100),
    },
    relationships: state.relationships.map((r) =>
      r.alive !== false ? { ...r, affinity: clamp(r.affinity + (def.relationshipDelta ?? 0), 0, 100) } : r
    ),
    expansionState: {
      ...exp,
      crew: exp.crew.map((c) => ({
        ...c,
        loyalty: clamp(c.loyalty + (def.loyaltyDelta ?? 0), 0, 100),
      })),
    },
    sagaExpansion: {
      ...saga,
      lastLifeMilestoneYear: state.currentYear,
    },
  };

  next = pushSagaChronicle(next, def.title, def.summary, 'life');
  return { state: next, success: true, message: `${def.title} boosted morale, bonds, and crew spirit!` };
}

// ============================================================================
// PILLAR 3: JEDI/SITH SPECIALIZATIONS, GREY FORCE & MANDALORIAN CREED
// ============================================================================

export function selectForceSpecialization(
  state: CharacterState,
  specializationId: string
): SagaActionResult {
  if (!state.alive) return { state, success: false, message: 'Character is deceased.' };
  if (state.age < AGE_GATES.JEDI_PADAWAN) {
    return {
      state,
      success: false,
      message: `Force Specializations unlock at Age ${AGE_GATES.JEDI_PADAWAN}+ (Padawan initiation).`,
    };
  }
  if (!state.forceSensitive) {
    return { state, success: false, message: 'Requires Force sensitivity to claim a Force specialization.' };
  }
  const spec = sagaCatalog.forceSpecializations.find((s) => s.id === specializationId);
  if (!spec) return { state, success: false, message: 'Specialization not found.' };
  if (state.forceLevel < spec.minForceLevel) {
    return { state, success: false, message: `Requires Force Level ${spec.minForceLevel}+ (currently ${state.forceLevel}).` };
  }
  if (state.forceAlignment < spec.minAlignment || state.forceAlignment > spec.maxAlignment) {
    return {
      state,
      success: false,
      message: `${spec.name} requires alignment between ${spec.minAlignment} and ${spec.maxAlignment} (currently ${state.forceAlignment}).`,
    };
  }
  const saga = ensureSagaExpansionState(state);
  if (saga.forceSpecializationId === spec.id) {
    return { state, success: false, message: `Already walking the path of ${spec.name}.` };
  }

  const sb = spec.statBonus as Record<string, number | undefined>;
  let next: CharacterState = {
    ...state,
    forceLevel: clamp(state.forceLevel + (sb.forceLevel ?? 0), 0, 100),
    stats: {
      ...state.stats,
      combat: clamp(state.stats.combat + (sb.combat ?? 0), 0, 100),
      intellect: clamp(state.stats.intellect + (sb.intellect ?? 0), 0, 100),
      charisma: clamp(state.stats.charisma + (sb.charisma ?? 0), 0, 100),
      health: clamp(state.stats.health + (sb.health ?? 0), 0, 100),
    },
    sagaExpansion: {
      ...saga,
      forceSpecializationId: spec.id,
      greyForcePath:
        spec.alignmentTrack === 'grey'
          ? { ...saga.greyForcePath, awakened: true }
          : saga.greyForcePath,
    },
  };
  next = pushSagaChronicle(
    next,
    `Force Discipline Claimed: ${spec.name}`,
    `${spec.lore} ${spec.summary}`,
    'milestone'
  );
  return { state: next, success: true, message: `Claimed the mantle of ${spec.name}!` };
}

export function awakenGreyForcePath(state: CharacterState): SagaActionResult {
  if (!state.alive) return { state, success: false, message: 'Character is deceased.' };
  if (state.age < AGE_GATES.JEDI_PADAWAN) {
    return {
      state,
      success: false,
      message: `Grey Force Balance unlocks at Age ${AGE_GATES.JEDI_PADAWAN}+.`,
    };
  }
  if (!state.forceSensitive) {
    return { state, success: false, message: 'Only Force-sensitive beings can hear the Bendu balance.' };
  }
  if (Math.abs(state.forceAlignment) > 25) {
    return {
      state,
      success: false,
      message: `Grey Force requires alignment between -25 and +25 (currently ${state.forceAlignment}). Center your spirit first.`,
    };
  }
  const saga = ensureSagaExpansionState(state);
  if (saga.greyForcePath.awakened) {
    return { state, success: false, message: 'You already walk the Path of the Bendu / Je’daii Balance.' };
  }
  let next = updateSagaState(state, (s) => ({
    ...s,
    greyForcePath: {
      ...s.greyForcePath,
      awakened: true,
      sanctuaryPlanetId: state.currentPlanetId,
    },
  }));
  next = {
    ...next,
    forceLevel: clamp(next.forceLevel + 6, 0, 100),
    stats: { ...next.stats, morale: clamp(next.stats.morale + 10, 0, 100) },
  };
  next = pushSagaChronicle(
    next,
    'Awakened: The Grey Force & Path of the Bendu',
    'Rejecting both Jedi rigidity and Sith tyranny, you embrace Ashla and Bogan in harmony (+6 Force Level).',
    'milestone'
  );
  return { state: next, success: true, message: 'Grey Force Balance awakened! Dual-aspect powers unlocked.' };
}

export function learnGreyForcePower(state: CharacterState, powerId: string): SagaActionResult {
  if (!state.alive) return { state, success: false, message: 'Character is deceased.' };
  if (state.age < AGE_GATES.JEDI_PADAWAN) {
    return { state, success: false, message: `Requires Age ${AGE_GATES.JEDI_PADAWAN}+ to master Grey Force powers.` };
  }
  const saga = ensureSagaExpansionState(state);
  if (!saga.greyForcePath.awakened) {
    return { state, success: false, message: 'Awaken the Grey Force Balance path first.' };
  }
  const power = sagaCatalog.greyForcePowers.find((p) => p.id === powerId);
  if (!power) return { state, success: false, message: 'Grey Force power not found.' };
  if (saga.greyForcePath.unlockedPowerIds.includes(powerId)) {
    return { state, success: false, message: `Already mastered ${power.name}.` };
  }
  if (state.forceLevel < power.minForceLevel) {
    return { state, success: false, message: `Requires Force Level ${power.minForceLevel}+.` };
  }
  if (state.credits < power.costCredits) {
    return { state, success: false, message: `Need ${power.costCredits.toLocaleString()} cr for ancient texts & focus meditation.` };
  }
  const sb = power.statBonus as Record<string, number | undefined>;
  let next: CharacterState = {
    ...state,
    credits: state.credits - power.costCredits,
    forceLevel: clamp(state.forceLevel + (sb.forceLevel ?? 0), 0, 100),
    forceAlignment:
      power.id === 'grey_balance_meditation'
        ? Math.round(state.forceAlignment * 0.35)
        : state.forceAlignment,
    stats: {
      ...state.stats,
      combat: clamp(state.stats.combat + (sb.combat ?? 0), 0, 100),
      intellect: clamp(state.stats.intellect + (sb.intellect ?? 0), 0, 100),
      charisma: clamp(state.stats.charisma + (sb.charisma ?? 0), 0, 100),
      health: clamp(state.stats.health + (sb.health ?? 0), 0, 100),
      morale: clamp(state.stats.morale + (sb.morale ?? 0), 0, 100),
    },
    sagaExpansion: {
      ...saga,
      greyForcePath: {
        ...saga.greyForcePath,
        unlockedPowerIds: [...saga.greyForcePath.unlockedPowerIds, power.id],
      },
    },
  };
  next = pushSagaChronicle(next, `Grey Force Mastered: ${power.name}`, `${power.lore} ${power.summary}`, 'life');
  return { state: next, success: true, message: `Mastered ${power.name}!` };
}

export function swearMandalorianCreed(
  state: CharacterState,
  sect: MandalorianSectId
): SagaActionResult {
  if (!state.alive) return { state, success: false, message: 'Character is deceased.' };
  if (state.prison) return { state, success: false, message: 'Unavailable while imprisoned.' };
  if (state.age < 12) {
    return { state, success: false, message: 'Swearing the Mandalorian Creed unlocks at Age 12+ (Foundling rite).' };
  }
  const saga = ensureSagaExpansionState(state);
  if (saga.mandalorianCreed.sworn) {
    return { state, success: false, message: 'You have already sworn the Mandalorian Creed. This is the Way.' };
  }
  const sectLabel =
    sect === 'children_of_watch'
      ? 'Children of the Watch'
      : sect === 'nite_owls'
        ? 'Nite Owls'
        : 'Traditionalist Clans';
  let next = updateSagaState(state, (s) => ({
    ...s,
    mandalorianCreed: {
      ...s.mandalorianCreed,
      sworn: true,
      sect,
      beskarIngots: s.mandalorianCreed.beskarIngots + 2,
    },
  }));
  next = {
    ...next,
    stats: {
      ...next.stats,
      combat: clamp(next.stats.combat + 4, 0, 100),
      morale: clamp(next.stats.morale + 8, 0, 100),
    },
  };
  next = pushSagaChronicle(
    next,
    `Swore the Creed (${sectLabel})`,
    'You spoke the Resol’nare vows and received 2 pure Beskar ingots from the Armorer. This is the Way.',
    'milestone'
  );
  return { state: next, success: true, message: `Swore the Creed with ${sectLabel}! +2 Beskar Ingots.` };
}

export function acquireBeskarIngot(state: CharacterState): SagaActionResult {
  if (!state.alive) return { state, success: false, message: 'Character is deceased.' };
  if (state.prison) return { state, success: false, message: 'Unavailable while imprisoned.' };
  if (state.age < AGE_GATES.GEAR_FORGE) {
    return { state, success: false, message: `Salvaging pure Beskar ingots requires Age ${AGE_GATES.GEAR_FORGE}+.` };
  }
  const saga = ensureSagaExpansionState(state);
  if (!saga.mandalorianCreed.sworn) {
    return { state, success: false, message: 'Swear the Mandalorian Creed first.' };
  }
  const cost = 1400;
  if (state.credits < cost) {
    return { state, success: false, message: `Need ${cost.toLocaleString()} cr to recover pure Beskar salvage.` };
  }
  const next = updateSagaState(
    { ...state, credits: state.credits - cost },
    (s) => ({
      ...s,
      mandalorianCreed: {
        ...s.mandalorianCreed,
        beskarIngots: s.mandalorianCreed.beskarIngots + 1,
      },
    })
  );
  return { state: next, success: true, message: 'Acquired +1 Pure Beskar Ingot for the Forge.' };
}

export function completeLivingWatersTrial(state: CharacterState): SagaActionResult {
  if (!state.alive) return { state, success: false, message: 'Character is deceased.' };
  if (state.prison) return { state, success: false, message: 'Unavailable while imprisoned.' };
  if (state.age < 16) {
    return { state, success: false, message: 'The Living Waters pilgrimage to Mandalore requires Age 16+.' };
  }
  const saga = ensureSagaExpansionState(state);
  if (!saga.mandalorianCreed.sworn) {
    return { state, success: false, message: 'Swear the Mandalorian Creed first.' };
  }
  if (saga.mandalorianCreed.livingWatersRedeemed) {
    return { state, success: false, message: 'You have already bathed in the Living Waters beneath Mandalore.' };
  }
  const cost = 1800;
  if (state.credits < cost) return { state, success: false, message: `Need ${cost.toLocaleString()} cr for the Mandalore expedition.` };

  let next = updateSagaState(
    {
      ...state,
      credits: state.credits - cost,
      stats: {
        ...state.stats,
        combat: clamp(state.stats.combat + 4, 0, 100),
        charisma: clamp(state.stats.charisma + 5, 0, 100),
        morale: clamp(state.stats.morale + 14, 0, 100),
      },
    },
    (s) => ({
      ...s,
      mandalorianCreed: {
        ...s.mandalorianCreed,
        livingWatersRedeemed: true,
        beskarIngots: s.mandalorianCreed.beskarIngots + 2,
      },
    })
  );
  next = pushSagaChronicle(
    next,
    'Redeemed in the Living Waters of Mandalore',
    'Descending into the sunken Civic Center mines beneath Sundari, you surfaced beneath the mythosaur’s shadow (+2 Beskar Ingots, +5 Charisma).',
    'milestone'
  );
  return { state: next, success: true, message: 'Living Waters Trial completed! +2 Beskar Ingots & Clan respect.' };
}

export function forgeBeskarPiece(state: CharacterState, pieceId: string): SagaActionResult {
  if (!state.alive) return { state, success: false, message: 'Character is deceased.' };
  if (state.prison) return { state, success: false, message: 'Unavailable while imprisoned.' };
  if (state.age < AGE_GATES.GEAR_FORGE) {
    return { state, success: false, message: `Forging Beskar armor pieces requires Age ${AGE_GATES.GEAR_FORGE}+.` };
  }
  const saga = ensureSagaExpansionState(state);
  if (!saga.mandalorianCreed.sworn) {
    return { state, success: false, message: 'Swear the Mandalorian Creed to use the Covert Beskar Forge.' };
  }
  const piece = sagaCatalog.mandalorianForgePieces.find((p) => p.id === pieceId);
  if (!piece) return { state, success: false, message: 'Forge blueprint not found.' };
  if (saga.mandalorianCreed.forgedPieceIds.includes(pieceId)) {
    return { state, success: false, message: `${piece.name} is already forged.` };
  }
  if (saga.mandalorianCreed.beskarIngots < piece.ingotCost) {
    return { state, success: false, message: `Need ${piece.ingotCost} Beskar Ingots (have ${saga.mandalorianCreed.beskarIngots}).` };
  }
  if (state.credits < piece.creditCost) {
    return { state, success: false, message: `Need ${piece.creditCost.toLocaleString()} cr forge fee.` };
  }

  let next = updateSagaState(
    {
      ...state,
      credits: state.credits - piece.creditCost,
      stats: {
        ...state.stats,
        combat: clamp(state.stats.combat + piece.combatBonus, 0, 100),
      },
    },
    (s) => ({
      ...s,
      mandalorianCreed: {
        ...s.mandalorianCreed,
        beskarIngots: s.mandalorianCreed.beskarIngots - piece.ingotCost,
        forgedPieceIds: [...s.mandalorianCreed.forgedPieceIds, piece.id],
      },
    })
  );
  next = pushSagaChronicle(next, `Beskar Forged: ${piece.name}`, piece.summary, 'life');
  return { state: next, success: true, message: `Forged ${piece.name}! Active in XCOM 2 battles.` };
}

export function rallyMandalorianClan(state: CharacterState, clanId: string): SagaActionResult {
  if (!state.alive) return { state, success: false, message: 'Character is deceased.' };
  if (state.prison) return { state, success: false, message: 'Unavailable while imprisoned.' };
  if (state.age < 16) {
    return { state, success: false, message: 'Rallying Mandalorian clans under your banner requires Age 16+.' };
  }
  const saga = ensureSagaExpansionState(state);
  if (!saga.mandalorianCreed.sworn) {
    return { state, success: false, message: 'Swear the Mandalorian Creed before rallying clans.' };
  }
  const clan = sagaCatalog.mandalorianClans.find((c) => c.id === clanId);
  if (!clan) return { state, success: false, message: 'Clan not found.' };
  if (saga.mandalorianCreed.ralliedClanIds.includes(clanId)) {
    return { state, success: false, message: `${clan.name} already marches beneath your signet.` };
  }
  if (state.stats.combat < clan.minCombat || state.stats.charisma < clan.minCharisma) {
    return {
      state,
      success: false,
      message: `${clan.name} demands Combat ${clan.minCombat}+ and Charisma ${clan.minCharisma}+.`,
    };
  }
  let next = updateSagaState(state, (s) => ({
    ...s,
    mandalorianCreed: {
      ...s.mandalorianCreed,
      ralliedClanIds: [...s.mandalorianCreed.ralliedClanIds, clanId],
    },
  }));
  next = pushSagaChronicle(
    next,
    `Mandalorian Clan Rallied: ${clan.name}`,
    `${clan.summary} Their ships reinforce your Space RTS fleet defense (+3%).`,
    'faction'
  );
  return { state: next, success: true, message: `${clan.name} swore fealty to your banner!` };
}

export function challengeForDarksaber(
  state: CharacterState,
  catalog?: GameCatalog,
  rng: () => number = Math.random
): SagaActionResult {
  if (!state.alive) return { state, success: false, message: 'Character is deceased.' };
  if (state.prison) return { state, success: false, message: 'Unavailable while imprisoned.' };
  if (state.age < 16) {
    return { state, success: false, message: 'Trial by Combat for the Darksaber requires Age 16+.' };
  }
  const saga = ensureSagaExpansionState(state, catalog);
  if (!saga.mandalorianCreed.sworn) {
    return { state, success: false, message: 'Only sworn Mandalorians may issue the Darksaber challenge.' };
  }
  if (saga.mandalorianCreed.holdsDarksaber) {
    return { state, success: false, message: "You already wield the Darksaber as Mand'alor!" };
  }
  if (saga.mandalorianCreed.ralliedClanIds.length < 3) {
    return {
      state,
      success: false,
      message: `Rally at least 3 Mandalorian Clans first (${saga.mandalorianCreed.ralliedClanIds.length}/3).`,
    };
  }

  const powerScore =
    state.stats.combat +
    saga.mandalorianCreed.forgedPieceIds.length * 6 +
    (saga.mandalorianCreed.livingWatersRedeemed ? 8 : 0) +
    (state.forceSensitive ? Math.round(state.forceLevel * 0.2) : 0);
  const roll = powerScore + Math.round((rng() - 0.35) * 28);
  const won = roll >= 78;

  if (!won) {
    let next: CharacterState = {
      ...state,
      stats: {
        ...state.stats,
        health: clamp(state.stats.health - 18, 5, 100),
        combat: clamp(state.stats.combat + 2, 0, 100),
      },
    };
    next = pushSagaChronicle(
      next,
      'Darksaber Trial by Combat — Defeated',
      'The reigning champion forced you to yield in the beskar circle. Forge more armor and challenge again!',
      'warning'
    );
    return { state: next, success: false, message: 'Defeated in Trial by Combat (-18 Health, +2 Combat). Forge more Beskar and try again!' };
  }

  let next = updateSagaState(
    {
      ...state,
      stats: {
        ...state.stats,
        combat: clamp(state.stats.combat + 8, 0, 100),
        charisma: clamp(state.stats.charisma + 10, 0, 100),
        morale: 100,
      },
    },
    (s) => ({
      ...s,
      mandalorianCreed: {
        ...s.mandalorianCreed,
        holdsDarksaber: true,
        isMandalore: true,
      },
    }),
    catalog
  );
  next = awardHeirloomRenown(next, 75, "Won the Darksaber in Trial by Combat to become Mand'alor");
  next = syncDynastyFamilyTree(next, catalog);
  next = pushSagaChronicle(
    next,
    "Mand'alor — Wielder of the Darksaber!",
    'You disarmed the reigning holder in honorable Trial by Combat! The black-bladed Darksaber hums in your fist as the clans kneel.',
    'milestone'
  );
  return {
    state: next,
    success: true,
    message: "Victory! You claimed the Darksaber and became Mand'alor (+8 Combat, +10 Charisma, permanent combat aura)!",
  };
}

// ============================================================================
// PILLAR 4: UNDERWORLD HEIST PLANNER & SYNDICATE TURF WARS
// ============================================================================

export function startHeistPlan(state: CharacterState, heistId: string): SagaActionResult {
  if (!state.alive) return { state, success: false, message: 'Character is deceased.' };
  if (state.prison) return { state, success: false, message: 'Cannot plan heists while imprisoned.' };
  if (state.age < 16) {
    return { state, success: false, message: 'Underworld Heist planning requires Age 16+.' };
  }
  const saga = ensureSagaExpansionState(state);
  if (saga.underworldEmpire.activeHeist && !saga.underworldEmpire.activeHeist.completed) {
    return { state, success: false, message: 'Already planning or running an active heist.' };
  }
  const def = sagaCatalog.underworldHeists.find((h) => h.id === heistId);
  if (!def) return { state, success: false, message: 'Heist target not found.' };

  const plan: ActiveHeistPlan = {
    heistId: def.id,
    title: def.title,
    planetId: def.planetId,
    planetName: def.planetName,
    targetSyndicate: def.targetSyndicate,
    reconDone: false,
    approach: 'stealth',
    assignedRoles: { mastermind: 'self', slicer: null, muscle: null, pilot: null },
    currentPhase: 0,
    alarmRaised: false,
    requiresXcomEscape: false,
    phaseLog: [`Target locked: ${def.title} (${def.targetSyndicate}) on ${def.planetName}.`],
    potentialPayout: def.basePayout,
    completed: false,
    succeeded: false,
  };

  const next = updateSagaState(state, (s) => ({
    ...s,
    underworldEmpire: { ...s.underworldEmpire, activeHeist: plan },
  }));
  return { state: next, success: true, message: `Opened heist dossier for ${def.title}.` };
}

export function runHeistRecon(state: CharacterState): SagaActionResult {
  const saga = ensureSagaExpansionState(state);
  const plan = saga.underworldEmpire.activeHeist;
  if (!plan || plan.currentPhase > 0) {
    return { state, success: false, message: 'Recon is only available during the planning stage.' };
  }
  if (plan.reconDone) return { state, success: false, message: 'Recon already completed.' };
  const def = sagaCatalog.underworldHeists.find((h) => h.id === plan.heistId);
  const cost = def?.reconCost ?? 1000;
  if (state.credits < cost) {
    return { state, success: false, message: `Need ${cost.toLocaleString()} cr to bribe informants & slice security schedules.` };
  }
  const next = updateSagaState(
    { ...state, credits: state.credits - cost },
    (s) => ({
      ...s,
      underworldEmpire: {
        ...s.underworldEmpire,
        activeHeist: {
          ...plan,
          reconDone: true,
          potentialPayout: Math.round(plan.potentialPayout * 1.15),
          phaseLog: [
            ...plan.phaseLog,
            'Recon complete: patrol blind-spots mapped (+14% Check Odds, +15% Vault Cut).',
          ],
        },
      },
    })
  );
  return { state: next, success: true, message: 'Recon complete! +14% phase odds and +15% potential vault cut.' };
}

export function assignHeistRole(
  state: CharacterState,
  role: HeistRoleKey,
  assigneeId: string | null
): SagaActionResult {
  const saga = ensureSagaExpansionState(state);
  const plan = saga.underworldEmpire.activeHeist;
  if (!plan || plan.currentPhase > 0) {
    return { state, success: false, message: 'Cannot reassign crew after heist launch.' };
  }
  const next = updateSagaState(state, (s) => ({
    ...s,
    underworldEmpire: {
      ...s.underworldEmpire,
      activeHeist: {
        ...plan,
        assignedRoles: { ...plan.assignedRoles, [role]: assigneeId },
      },
    },
  }));
  return { state: next, success: true, message: `Assigned ${role.toUpperCase()} slot.` };
}

export function setHeistApproach(state: CharacterState, approach: HeistApproachId): SagaActionResult {
  const saga = ensureSagaExpansionState(state);
  const plan = saga.underworldEmpire.activeHeist;
  if (!plan || plan.currentPhase > 0) {
    return { state, success: false, message: 'Approach is locked once the heist begins.' };
  }
  const next = updateSagaState(state, (s) => ({
    ...s,
    underworldEmpire: {
      ...s.underworldEmpire,
      activeHeist: { ...plan, approach },
    },
  }));
  return { state: next, success: true, message: `Heist doctrine set to ${approach.toUpperCase()}.` };
}

export function advanceHeistPhase(
  state: CharacterState,
  rng: () => number = Math.random
): SagaActionResult {
  const saga = ensureSagaExpansionState(state);
  const plan = saga.underworldEmpire.activeHeist;
  if (!plan || plan.completed) return { state, success: false, message: 'No active heist to advance.' };
  const def = sagaCatalog.underworldHeists.find((h) => h.id === plan.heistId);
  if (!def) return { state, success: false, message: 'Heist blueprint missing.' };

  const phaseIdx = plan.currentPhase === 0 ? 0 : plan.currentPhase - 1;
  const phaseDef = def.phases[phaseIdx];
  if (!phaseDef) return { state, success: false, message: 'Heist phases already finished.' };

  const bonuses = getSagaCombatBonuses(state);
  const roleKey = phaseDef.roleKey as HeistRoleKey;
  const assignee = plan.assignedRoles[roleKey];
  const exp = getExpansionSlice(state);
  const assignedComp = assignee && assignee !== 'self' ? exp.crew.find((c) => c.id === assignee) : null;

  const baseStat =
    roleKey === 'slicer'
      ? state.stats.intellect
      : roleKey === 'muscle'
        ? state.stats.combat
        : roleKey === 'mastermind'
          ? state.stats.charisma
          : Math.round((state.stats.intellect + state.stats.combat) * 0.5);

  const crewBonus = assignedComp ? Math.round(assignedComp.loyalty * 0.22) + 8 : assignee === 'self' ? 6 : -10;
  const reconBonus = plan.reconDone ? 14 : 0;
  const approachBonus =
    (plan.approach === 'stealth' && roleKey === 'slicer') ||
    (plan.approach === 'con' && roleKey === 'mastermind') ||
    (plan.approach === 'loud' && roleKey === 'muscle')
      ? 10
      : 0;
  const synergyBonus = bonuses.heistRoleBonuses[roleKey] ?? 0;

  const score = baseStat + crewBonus + reconBonus + approachBonus + synergyBonus + Math.round((rng() - 0.35) * 24);
  const passed = score >= def.difficulty;

  const nextPhaseNum = phaseIdx + 2; // 2, 3, 4(complete)
  const alarmTripped = plan.alarmRaised || !passed || plan.approach === 'loud';
  const phaseNote = passed
    ? `Phase ${phaseDef.phase} (${phaseDef.name}) CLEARED cleanly by ${assignedComp ? assignedComp.name : assignee === 'self' ? state.name : 'improvised team'}!`
    : `Phase ${phaseDef.phase} (${phaseDef.name}) tripped security alarms! Enforcers converging.`;

  // If final phase finished
  if (phaseIdx >= def.phases.length - 1) {
    // If loud or alarm raised and player hasn't escaped via XCOM yet, offer XCOM extraction firefight or finalize!
    if (alarmTripped && !passed) {
      const updatedPlan: ActiveHeistPlan = {
        ...plan,
        currentPhase: 3,
        alarmRaised: true,
        requiresXcomEscape: true,
        phaseLog: [...plan.phaseLog, phaseNote, 'EXTRACTION BLOCKED: Fight your way out in XCOM 2 tactical combat!'],
      };
      const next = updateSagaState(state, (s) => ({
        ...s,
        underworldEmpire: { ...s.underworldEmpire, activeHeist: updatedPlan },
      }));
      return {
        state: next,
        success: true,
        message: 'Alarms tripped at extraction! Launch XCOM 2 Breakout to escape with the vault loot!',
        triggerXcomEscape: true,
      };
    }

    const finalPayout = alarmTripped ? Math.round(plan.potentialPayout * 0.82) : plan.potentialPayout;
    const completedPlan: ActiveHeistPlan = {
      ...plan,
      currentPhase: 4,
      alarmRaised: alarmTripped,
      completed: true,
      succeeded: true,
      phaseLog: [
        ...plan.phaseLog,
        phaseNote,
        `HEIST COMPLETE! Cleared ${finalPayout.toLocaleString()} cr from ${def.targetSyndicate}.`,
      ],
    };

    let next: CharacterState = {
      ...state,
      credits: state.credits + finalPayout,
      peakCredits: Math.max(state.peakCredits, state.credits + finalPayout),
      galactic_heat: clamp(state.galactic_heat + (alarmTripped ? def.heatGain : Math.round(def.heatGain * 0.5)), 0, 100),
      crimeNotoriety: clamp((state.crimeNotoriety ?? 0) + 12, 0, 100),
      sagaExpansion: {
        ...saga,
        underworldEmpire: {
          ...saga.underworldEmpire,
          activeHeist: completedPlan,
          completedHeistIds: Array.from(new Set([...saga.underworldEmpire.completedHeistIds, def.id])),
          totalHeistPayout: saga.underworldEmpire.totalHeistPayout + finalPayout,
          rivalSyndicateHeat: {
            ...saga.underworldEmpire.rivalSyndicateHeat,
            [def.targetSyndicate]: (saga.underworldEmpire.rivalSyndicateHeat[def.targetSyndicate] ?? 0) + 20,
          },
        },
      },
    };
    next = awardHeirloomRenown(next, 45, `Pulled off the ${def.title} heist (+${finalPayout.toLocaleString()} cr)`);
    next = pushSagaChronicle(
      next,
      `Heist Executed: ${def.title}`,
      `Hit ${def.targetSyndicate} on ${def.planetName} for ${finalPayout.toLocaleString()} cr${alarmTripped ? ' amid blazing alarms' : ' like ghosts'}.`,
      'milestone'
    );
    return { state: next, success: true, message: `Heist succeeded! +${finalPayout.toLocaleString()} cr!` };
  }

  const nextPlan: ActiveHeistPlan = {
    ...plan,
    currentPhase: nextPhaseNum,
    alarmRaised: alarmTripped,
    phaseLog: [...plan.phaseLog, phaseNote],
  };
  const next = updateSagaState(state, (s) => ({
    ...s,
    underworldEmpire: { ...s.underworldEmpire, activeHeist: nextPlan },
  }));
  return { state: next, success: true, message: phaseNote };
}

export function resolveHeistXcomEscape(state: CharacterState, won: boolean): SagaActionResult {
  const saga = ensureSagaExpansionState(state);
  const plan = saga.underworldEmpire.activeHeist;
  if (!plan) return { state, success: false, message: 'No active heist.' };
  const def = sagaCatalog.underworldHeists.find((h) => h.id === plan.heistId);
  const payout = won ? Math.round(plan.potentialPayout * 0.9) : 0;

  let next: CharacterState = {
    ...state,
    credits: state.credits + payout,
    peakCredits: Math.max(state.peakCredits, state.credits + payout),
    galactic_heat: clamp(state.galactic_heat + (won ? 18 : 26), 0, 100),
    stats: {
      ...state.stats,
      health: won ? state.stats.health : clamp(state.stats.health - 15, 5, 100),
    },
    sagaExpansion: {
      ...saga,
      underworldEmpire: {
        ...saga.underworldEmpire,
        activeHeist: {
          ...plan,
          currentPhase: 4,
          requiresXcomEscape: false,
          completed: true,
          succeeded: won,
          phaseLog: [
            ...plan.phaseLog,
            won
              ? `XCOM BREAKOUT VICTORY! Escaped with ${payout.toLocaleString()} cr!`
              : 'Pinned down at the landing pad—dropped the vault crates to escape alive.',
          ],
        },
        completedHeistIds: won
          ? Array.from(new Set([...saga.underworldEmpire.completedHeistIds, plan.heistId]))
          : saga.underworldEmpire.completedHeistIds,
        totalHeistPayout: saga.underworldEmpire.totalHeistPayout + payout,
      },
    },
  };
  next = pushSagaChronicle(
    next,
    won ? `Heist Breakout Success: ${plan.title}` : `Heist Blown: ${plan.title}`,
    won
      ? `Blasted through ${def?.targetSyndicate ?? 'syndicate'} enforcers in XCOM combat and escaped with ${payout.toLocaleString()} cr!`
      : 'Forced to ditch the score under heavy fire.',
    won ? 'milestone' : 'warning'
  );
  return {
    state: next,
    success: won,
    message: won ? `Escaped with ${payout.toLocaleString()} cr!` : 'Heist blown—escaped empty-handed.',
  };
}

export function abandonHeistPlan(state: CharacterState): SagaActionResult {
  const next = updateSagaState(state, (s) => ({
    ...s,
    underworldEmpire: { ...s.underworldEmpire, activeHeist: null },
  }));
  return { state: next, success: true, message: 'Cleared heist board.' };
}

export function claimSyndicateTurf(
  state: CharacterState,
  turfId: string,
  rng: () => number = Math.random
): SagaActionResult {
  if (!state.alive) return { state, success: false, message: 'Character is deceased.' };
  if (state.prison) return { state, success: false, message: 'Cannot seize syndicate turf while imprisoned.' };
  if (state.age < 16) {
    return { state, success: false, message: 'Syndicate Turf Wars unlock at Age 16+.' };
  }
  const saga = ensureSagaExpansionState(state);
  const turf = sagaCatalog.syndicateTurfDistricts.find((t) => t.id === turfId);
  if (!turf) return { state, success: false, message: 'District not found.' };
  if (saga.underworldEmpire.controlledTurfIds.includes(turfId)) {
    return { state, success: false, message: `You already control ${turf.name}.` };
  }
  if (state.credits < turf.claimCost) {
    return { state, success: false, message: `Need ${turf.claimCost.toLocaleString()} cr to muscle into ${turf.name}.` };
  }

  const power = Math.round(state.stats.combat * 0.6 + state.stats.charisma * 0.4) + saga.veteranSquad.length * 3;
  const won = power + Math.round((rng() - 0.35) * 24) >= turf.defenseRating;

  if (!won) {
    let next: CharacterState = {
      ...state,
      credits: state.credits - Math.round(turf.claimCost * 0.5),
      galactic_heat: clamp(state.galactic_heat + 10, 0, 100),
      stats: { ...state.stats, health: clamp(state.stats.health - 8, 5, 100) },
    };
    next = pushSagaChronicle(
      next,
      `Turf Push Repelled: ${turf.name}`,
      `${turf.rivalSyndicate} enforcers defended ${turf.name}. Build more Combat/Charisma or veteran support.`,
      'warning'
    );
    return { state: next, success: false, message: `${turf.rivalSyndicate} held ${turf.name} (-50% staging cost).` };
  }

  let next: CharacterState = {
    ...state,
    credits: state.credits - turf.claimCost,
    galactic_heat: clamp(state.galactic_heat + 12, 0, 100),
    crimeNotoriety: clamp((state.crimeNotoriety ?? 0) + 10, 0, 100),
    sagaExpansion: {
      ...saga,
      underworldEmpire: {
        ...saga.underworldEmpire,
        controlledTurfIds: [...saga.underworldEmpire.controlledTurfIds, turf.id],
        turfWarsWon: saga.underworldEmpire.turfWarsWon + 1,
        lastTurfWarYear: state.currentYear,
      },
    },
  };
  next = pushSagaChronicle(
    next,
    `Syndicate Turf Seized: ${turf.name}`,
    `Ousted ${turf.rivalSyndicate} from ${turf.name}. Passive income: +${turf.annualDividend.toLocaleString()} cr/yr (${turf.commodity}).`,
    'faction'
  );
  return {
    state: next,
    success: true,
    message: `Seized ${turf.name}! Generates +${turf.annualDividend.toLocaleString()} cr/yr.`,
  };
}

export function getAnnualTurfDividends(state: CharacterState): number {
  if (state.age < 16) return 0;
  const saga = ensureSagaExpansionState(state);
  let total = 0;
  for (const id of saga.underworldEmpire.controlledTurfIds) {
    const turf = sagaCatalog.syndicateTurfDistricts.find((t) => t.id === id);
    if (turf) total += turf.annualDividend;
  }
  return total;
}

// ============================================================================
// PILLAR 5: LIVING HEIRLOOMS & MULTI-GENERATION DYNASTY
// ============================================================================

export function getHeirloomTierLabel(tier: number): string {
  if (tier >= 4) return 'Tier IV · Mythic Relic';
  if (tier === 3) return 'Tier III · Legendary';
  if (tier === 2) return 'Tier II · Proven';
  return 'Tier I · Forged';
}

export function forgeLivingHeirloom(
  state: CharacterState,
  blueprintId: string,
  customName?: string
): SagaActionResult {
  if (!state.alive) return { state, success: false, message: 'Character is deceased.' };
  if (state.prison) return { state, success: false, message: 'Unavailable while imprisoned.' };
  if (state.age < AGE_GATES.GEAR_FORGE) {
    return {
      state,
      success: false,
      message: `Commissioning a Living Heirloom requires Age ${AGE_GATES.GEAR_FORGE}+.`,
    };
  }
  const saga = ensureSagaExpansionState(state);
  const bp = sagaCatalog.livingHeirloomBlueprints.find((b) => b.id === blueprintId);
  if (!bp) return { state, success: false, message: 'Heirloom blueprint not found.' };
  if (saga.livingHeirlooms.length >= 4) {
    return { state, success: false, message: 'Dynasty vault supports up to 4 Living Heirlooms.' };
  }
  if (state.credits < bp.forgeCost) {
    return { state, success: false, message: `Need ${bp.forgeCost.toLocaleString()} cr to commission ${bp.defaultName}.` };
  }

  const record: LivingHeirloomRecord = {
    id: `heirloom_${bp.id}_${Date.now()}`,
    blueprintId: bp.id,
    customName: (customName && customName.trim()) || `${state.dynastyName || state.name.split(' ').slice(-1)[0]} ${bp.defaultName}`,
    category: bp.category as LivingHeirloomRecord['category'],
    accentHex: bp.accentHex,
    tier: 1,
    renownXp: 0,
    deeds: [`Forged by ${state.name} in ${state.currentYear < 0 ? `${Math.abs(state.currentYear)} BBY` : `${state.currentYear} ABY`}`],
    createdByName: state.name,
    createdYear: state.currentYear,
    generationsHeld: 1,
  };

  const bs = bp.baseStats as Record<string, number | undefined>;
  let next: CharacterState = {
    ...state,
    credits: state.credits - bp.forgeCost,
    forceLevel: clamp(state.forceLevel + (state.forceSensitive ? (bs.forceLevel ?? 0) : 0), 0, 100),
    stats: {
      ...state.stats,
      combat: clamp(state.stats.combat + (bs.combat ?? 0), 0, 100),
      intellect: clamp(state.stats.intellect + (bs.intellect ?? 0), 0, 100),
      charisma: clamp(state.stats.charisma + (bs.charisma ?? 0), 0, 100),
      health: clamp(state.stats.health + (bs.health ?? 0), 0, 100),
    },
    sagaExpansion: {
      ...saga,
      livingHeirlooms: [...saga.livingHeirlooms, record],
    },
  };
  next = pushSagaChronicle(next, `Living Heirloom Forged: ${record.customName}`, bp.lore, 'milestone');
  return { state: next, success: true, message: `Forged ${record.customName} (Tier I)! Earns Renown from battles & milestones.` };
}

export function awardHeirloomRenown(
  state: CharacterState,
  renownGain: number,
  deedText: string
): CharacterState {
  const saga = ensureSagaExpansionState(state);
  if (saga.livingHeirlooms.length === 0) return state;

  const updated = saga.livingHeirlooms.map((h) => {
    const nextXp = h.renownXp + renownGain;
    const deeds = [deedText, ...h.deeds].slice(0, 8);
    return { ...h, renownXp: nextXp, deeds };
  });
  return updateSagaState(state, (s) => ({ ...s, livingHeirlooms: updated }));
}

export function upgradeLivingHeirloom(state: CharacterState, heirloomId: string): SagaActionResult {
  if (!state.alive) return { state, success: false, message: 'Character is deceased.' };
  if (state.prison) return { state, success: false, message: 'Unavailable while imprisoned.' };
  if (state.age < AGE_GATES.GEAR_FORGE) {
    return {
      state,
      success: false,
      message: `Upgrading Living Heirlooms requires Age ${AGE_GATES.GEAR_FORGE}+.`,
    };
  }
  const saga = ensureSagaExpansionState(state);
  const target = saga.livingHeirlooms.find((h) => h.id === heirloomId);
  if (!target) return { state, success: false, message: 'Heirloom not found.' };
  if (target.tier >= 4) return { state, success: false, message: `${target.customName} has reached Mythic Relic (Tier IV)!` };

  const xpNeeded = target.tier * 80;
  const creditCost = target.tier * 2500;
  if (target.renownXp < xpNeeded) {
    return {
      state,
      success: false,
      message: `Needs ${xpNeeded} Renown XP (currently ${target.renownXp}). Win battles, conquests, or heists to inscribe deeds.`,
    };
  }
  if (state.credits < creditCost) {
    return { state, success: false, message: `Need ${creditCost.toLocaleString()} cr to temper ${target.customName}.` };
  }

  const bp = sagaCatalog.livingHeirloomBlueprints.find((b) => b.id === target.blueprintId);
  const tb = (bp?.tierBonusPerLevel ?? { combat: 2, charisma: 2 }) as Record<string, number | undefined>;
  const nextTier = target.tier + 1;

  let next: CharacterState = {
    ...state,
    credits: state.credits - creditCost,
    forceLevel: clamp(state.forceLevel + (state.forceSensitive ? (tb.forceLevel ?? 0) : 0), 0, 100),
    stats: {
      ...state.stats,
      combat: clamp(state.stats.combat + (tb.combat ?? 0), 0, 100),
      intellect: clamp(state.stats.intellect + (tb.intellect ?? 0), 0, 100),
      charisma: clamp(state.stats.charisma + (tb.charisma ?? 0), 0, 100),
      health: clamp(state.stats.health + (tb.health ?? 0), 0, 100),
    },
    sagaExpansion: {
      ...saga,
      livingHeirlooms: saga.livingHeirlooms.map((h) =>
        h.id === heirloomId
          ? {
              ...h,
              tier: nextTier,
              deeds: [`Ascended to ${getHeirloomTierLabel(nextTier)} under ${state.name}`, ...h.deeds].slice(0, 8),
            }
          : h
      ),
    },
  };
  next = pushSagaChronicle(
    next,
    `Heirloom Ascended: ${target.customName}`,
    `${target.customName} reached ${getHeirloomTierLabel(nextTier)}, empowering your bloodline across generations!`,
    'milestone'
  );
  return { state: next, success: true, message: `${target.customName} ascended to ${getHeirloomTierLabel(nextTier)}!` };
}

// ============================================================================
// PILLAR 6: MULTI-YEAR BRANCHING SAGAS, ANNUAL TICK & HEIR INHERITANCE
// ============================================================================

export function startMultiYearSaga(state: CharacterState, sagaId: string): SagaActionResult {
  const sagaState = ensureSagaExpansionState(state);
  const def = sagaCatalog.multiYearSagas.find((s) => s.id === sagaId);
  if (!def) return { state, success: false, message: 'Saga not found.' };
  if (state.age < def.minAge) return { state, success: false, message: `Requires age ${def.minAge}+.` };
  if (sagaState.completedSagaIds.includes(sagaId)) {
    return { state, success: false, message: 'You have already completed this saga.' };
  }
  if (sagaState.activeSagas.some((a) => a.sagaId === sagaId)) {
    return { state, success: false, message: 'This saga is already active.' };
  }

  let next = updateSagaState(state, (s) => ({
    ...s,
    activeSagas: [
      ...s.activeSagas,
      {
        sagaId: def.id,
        title: def.title,
        currentChapter: 1,
        startedYear: state.currentYear,
        lastPlayedYear: null,
        choiceHistory: [],
      },
    ],
  }));
  next = pushSagaChronicle(next, `Multi-Year Saga Begun: ${def.title}`, def.summary, 'event');
  return { state: next, success: true, message: `Started saga: ${def.title}!` };
}

export function resolveMultiYearSagaChapter(
  state: CharacterState,
  sagaId: string,
  choiceId: string,
  rng: () => number = Math.random
): SagaActionResult {
  const sagaState = ensureSagaExpansionState(state);
  const active = sagaState.activeSagas.find((a) => a.sagaId === sagaId);
  if (!active) return { state, success: false, message: 'Saga is not active.' };
  if (active.lastPlayedYear === state.currentYear) {
    return { state, success: false, message: 'Wait until next year for the next chapter of this saga to unfold.' };
  }
  const def = sagaCatalog.multiYearSagas.find((s) => s.id === sagaId);
  const chapDef = def?.chapters.find((c) => c.chapter === active.currentChapter);
  const choice = chapDef?.choices.find((c) => c.id === choiceId);
  if (!def || !chapDef || !choice) return { state, success: false, message: 'Invalid chapter choice.' };

  const statKey = choice.stat as 'combat' | 'intellect' | 'charisma';
  const passed = state.stats[statKey] + Math.round((rng() - 0.35) * 24) >= choice.threshold;
  const creditsDelta = passed ? choice.creditsDelta : Math.round(choice.creditsDelta * 0.4);
  const repDelta = passed ? choice.repDelta : Math.round(choice.repDelta * 0.5);
  const finished = active.currentChapter >= def.chapters.length;

  let next: CharacterState = {
    ...state,
    credits: state.credits + creditsDelta,
    peakCredits: Math.max(state.peakCredits, state.credits + creditsDelta),
    factionRep: {
      ...state.factionRep,
      [state.factionId]: clamp((state.factionRep[state.factionId] ?? 0) + repDelta, -100, 100),
    },
    sagaExpansion: {
      ...sagaState,
      activeSagas: finished
        ? sagaState.activeSagas.filter((a) => a.sagaId !== sagaId)
        : sagaState.activeSagas.map((a) =>
            a.sagaId === sagaId
              ? {
                  ...a,
                  currentChapter: a.currentChapter + 1,
                  lastPlayedYear: state.currentYear,
                  choiceHistory: [...a.choiceHistory, choice.label],
                }
              : a
          ),
      completedSagaIds: finished
        ? Array.from(new Set([...sagaState.completedSagaIds, sagaId]))
        : sagaState.completedSagaIds,
    },
  };

  if (finished) {
    next = awardHeirloomRenown(next, 50, `Completed the saga "${def.title}"`);
  }
  next = pushSagaChronicle(
    next,
    finished ? `Saga Concluded: ${def.title}` : `${def.title} — Ch. ${active.currentChapter}: ${chapDef.title}`,
    `${choice.outcomeText} (${creditsDelta >= 0 ? '+' : ''}${creditsDelta.toLocaleString()} cr, ${repDelta >= 0 ? '+' : ''}${repDelta} Rep)`,
    finished ? 'milestone' : 'event'
  );
  return {
    state: next,
    success: true,
    message: finished
      ? `Completed "${def.title}"! +${creditsDelta.toLocaleString()} cr.`
      : `Chapter ${active.currentChapter} resolved! Next chapter unlocks next year.`,
  };
}

export function tickSagaExpansionYear(
  prevState: CharacterState,
  nextState: CharacterState,
  catalog?: GameCatalog
): CharacterState {
  if (!nextState.alive) {
    return syncDynastyFamilyTree(nextState, catalog);
  }
  const saga = ensureSagaExpansionState(nextState, catalog);

  // 1. Heal wounded XCOM veteran troopers
  let healedTroopers = 0;
  const updatedSquad = saga.veteranSquad.map((t) => {
    if (t.woundedYearsRemaining > 0) {
      const rem = Math.max(0, t.woundedYearsRemaining - 1);
      if (rem === 0) healedTroopers += 1;
      return { ...t, woundedYearsRemaining: rem };
    }
    return t;
  });

  // 2. Collect passive Syndicate Turf dividends
  const turfDividends = getAnnualTurfDividends(nextState);

  // 3. Track Grey Force Balance years
  let greyForceNote: string | null = null;
  let nextGrey = saga.greyForcePath;
  if (nextState.forceSensitive && Math.abs(nextState.forceAlignment) <= 25) {
    const balanceYears = nextGrey.balanceYears + 1;
    nextGrey = { ...nextGrey, balanceYears };
    if (nextGrey.awakened) {
      greyForceNote = `Grey Balance sustained (${balanceYears} yrs): +1 Force clarity`;
    }
  }

  // 4. Active Conquest / Saga reminder notes
  const conquestNote = saga.activeConquest
    ? `Invasion of ${saga.activeConquest.planetName}: ${saga.activeConquest.stage === 'orbital_blockade' ? 'Stage 1 Space RTS Ready' : 'Stage 2 XCOM Ground Assault Ready'}`
    : null;
  const readySaga = saga.activeSagas.find((a) => a.lastPlayedYear !== nextState.currentYear);
  const sagaNote = readySaga ? `Chapter ${readySaga.currentChapter} ready: ${readySaga.title}` : null;

  const creditDelta = nextState.credits + turfDividends - prevState.credits;
  const headlineParts: string[] = [];
  if (turfDividends > 0) headlineParts.push(`+${turfDividends.toLocaleString()} cr Turf Dividends`);
  if (healedTroopers > 0) headlineParts.push(`${healedTroopers} Veteran${healedTroopers > 1 ? 's' : ''} cleared from Med-Bay`);
  if (sagaNote) headlineParts.push(sagaNote);
  if (conquestNote) headlineParts.push(conquestNote);

  const digest: YearEndDigestSummary = {
    year: nextState.currentYear,
    age: nextState.age,
    creditDelta,
    turfDividends,
    healedTroopers,
    conquestNote,
    sagaNote,
    greyForceNote,
    headline:
      headlineParts.length > 0
        ? headlineParts.join(' · ')
        : `Year ${nextState.currentYear < 0 ? `${Math.abs(nextState.currentYear)} BBY` : `${nextState.currentYear} ABY`} recorded (${creditDelta >= 0 ? '+' : ''}${creditDelta.toLocaleString()} cr net).`,
  };

  let out: CharacterState = {
    ...nextState,
    credits: nextState.credits + turfDividends,
    peakCredits: Math.max(nextState.peakCredits, nextState.credits + turfDividends),
    forceLevel:
      nextGrey.awakened && nextState.forceSensitive
        ? clamp(nextState.forceLevel + 1, 0, 100)
        : nextState.forceLevel,
    sagaExpansion: {
      ...saga,
      veteranSquad: updatedSquad,
      greyForcePath: nextGrey,
      lastYearDigest: digest,
    },
  };

  out = syncDynastyFamilyTree(out, catalog);
  return out;
}

export function inheritSagaExpansionForHeir(
  parentState: CharacterState,
  heirState: CharacterState,
  catalog?: GameCatalog
): CharacterState {
  const syncedParent = syncDynastyFamilyTree(
    { ...parentState, alive: false },
    catalog
  );
  const parentSaga = ensureSagaExpansionState(syncedParent, catalog);

  // Heirlooms pass down and increment generationsHeld!
  const inheritedHeirlooms: LivingHeirloomRecord[] = parentSaga.livingHeirlooms.map((h) => ({
    ...h,
    generationsHeld: h.generationsHeld + 1,
    renownXp: h.renownXp + 40,
    deeds: [`Inherited by ${heirState.name} (Gen ${heirState.generation ?? 2})`, ...h.deeds].slice(0, 8),
  }));

  // Carry forward Veteran Squad legacy + Syndicate Turf + Dynasty Tree
  const inheritedSaga: SagaExpansionState = {
    veteranSquad: parentSaga.veteranSquad.map((t) => ({ ...t, woundedYearsRemaining: 0 })),
    activeConquest: null,
    conqueredPlanetIds: [...parentSaga.conqueredPlanetIds],
    loyaltyProgress: {},
    forceSpecializationId: null,
    greyForcePath: {
      awakened: false,
      balanceYears: 0,
      unlockedPowerIds: [],
      sanctuaryPlanetId: parentSaga.greyForcePath.sanctuaryPlanetId,
    },
    mandalorianCreed: {
      sworn: parentSaga.mandalorianCreed.sworn,
      sect: parentSaga.mandalorianCreed.sect,
      livingWatersRedeemed: false,
      beskarIngots: Math.max(1, parentSaga.mandalorianCreed.beskarIngots),
      forgedPieceIds: [...parentSaga.mandalorianCreed.forgedPieceIds],
      ralliedClanIds: [],
      holdsDarksaber: parentSaga.mandalorianCreed.holdsDarksaber,
      isMandalore: false,
    },
    underworldEmpire: {
      activeHeist: null,
      completedHeistIds: [],
      totalHeistPayout: 0,
      controlledTurfIds: [...parentSaga.underworldEmpire.controlledTurfIds],
      turfWarsWon: 0,
      rivalSyndicateHeat: {},
      lastTurfWarYear: null,
    },
    livingHeirlooms: inheritedHeirlooms,
    dynastyTreeNodes: parentSaga.dynastyTreeNodes,
    activeSagas: [],
    completedSagaIds: [],
    lastLifeMilestoneYear: null,
    lastYearDigest: null,
  };

  let out: CharacterState = {
    ...heirState,
    sagaExpansion: inheritedSaga,
  };
  out = syncDynastyFamilyTree(out, catalog);
  return out;
}
