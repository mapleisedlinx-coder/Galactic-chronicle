import { prependChronicle } from '../chronicle/entries';
import { clampInteger as clamp } from '../limits';
import { scaleRewardByMultiplier, spendActionPoint } from '../actionPoints';
import { applyScaledStatMods } from '../statGrowth';
import type { CharacterState, ChronicleEntry, GameCatalog, PlanetData, SectorSiegeRecord } from '../types';
import { makeSandboxLogId } from './shared';
import type { RngFn } from './shared';
import { getLoadoutCheckBonuses } from './loadouts';

// ============================================================================
// 6. DYNAMIC SECTOR SIEGES & SHIFTING MAP CONTROL
// ============================================================================
function getEffectivePlanetOwner(
  state: CharacterState,
  planet: PlanetData
): string {
  const override = state.galacticState?.planetControlOverrides?.[planet.id];
  if (override) return override;
  return planet.controlling_faction_by_era[state.eraId] ?? state.factionId;
}

export function pickSiegeCandidatePlanet(
  state: CharacterState,
  catalog: GameCatalog,
  rng: RngFn = Math.random
): SectorSiegeRecord | null {
  const era = catalog.eras.find((e) => e.id === state.eraId);
  if (!era || era.activeFactions.length < 2) return null;

  const existingPlanets = new Set((state.activeSieges ?? []).map((s) => s.planetId));
  const candidates = catalog.planets.filter((p) => !existingPlanets.has(p.id));
  if (candidates.length === 0) return null;

  const planet = candidates[Math.floor(rng() * candidates.length) % candidates.length];
  const defenderFactionId = getEffectivePlanetOwner(state, planet);
  const defenderObj = catalog.factions.find((f) => f.id === defenderFactionId);
  const eraFactions = era.activeFactions.filter((fid) => fid !== defenderFactionId);
  const rivalCandidates = (defenderObj?.rivals ?? []).filter((r) => eraFactions.includes(r));
  const attackerPool = rivalCandidates.length > 0 ? rivalCandidates : eraFactions;
  if (attackerPool.length === 0) return null;

  const attackerFactionId = attackerPool[Math.floor(rng() * attackerPool.length) % attackerPool.length];
  return {
    id: `siege_${planet.id}_${state.currentYear}`,
    eraId:state.eraId,
    planetId: planet.id,
    planetName: planet.name,
    attackerFactionId,
    defenderFactionId,
    warfrontProgress: 42 + Math.floor(rng() * 18),
    intensity: 2 + Math.floor(rng() * 3),
    blockadeActive: rng() < 0.7,
    startedYear: state.currentYear,
    yearsActive: 0,
  };
}

export function stepAnnualSectorSieges(
  state: CharacterState,
  catalog: GameCatalog,
  nextYear: number,
  nextAge: number,
  rng: RngFn = Math.random
): {
  activeSieges: SectorSiegeRecord[];
  planetControlOverrides: Record<string, string>;
  logEntries: ChronicleEntry[];
} {
  const overrides = { ...(state.galacticState?.planetControlOverrides ?? {}) };
  const logEntries: ChronicleEntry[] = [];
  const nextSieges: SectorSiegeRecord[] = [];

  for (const siege of state.activeSieges ?? []) {
    if(siege.eraId&&siege.eraId!==state.eraId||siege.startedYear>state.currentYear)continue;
    const swing = Math.round((rng() - 0.44) * (14 + siege.intensity * 4));
    const nextProgress = clamp(siege.warfrontProgress + swing, 0, 100);
    const atkName = catalog.factions.find((f) => f.id === siege.attackerFactionId)?.shortName ?? siege.attackerFactionId;
    const defName = catalog.factions.find((f) => f.id === siege.defenderFactionId)?.shortName ?? siege.defenderFactionId;

    if (nextProgress >= 100 && state.sandboxRules?.history === 'fixed') {
      logEntries.push({
        id: makeSandboxLogId('siege_truce', nextYear, nextAge, logEntries.length + 1),
        year: nextYear, age: nextAge, type: 'faction', title: 'Armistice on ' + siege.planetName,
        body: atkName + ' won passage through orbit. Historical borders held after the ceasefire.',
      });
    } else if (nextProgress >= 100) {
      overrides[siege.planetId] = siege.attackerFactionId;
      logEntries.push({
        id: makeSandboxLogId('siege_fall', nextYear, nextAge, logEntries.length + 1),
        year: nextYear,
        age: nextAge,
        type: 'faction',
        title: `World Fallen: ${siege.planetName} Captured by ${atkName}`,
        body: `After ${siege.yearsActive + 1} years of orbital siege, ${atkName} forces broke ${defName} defenses on ${siege.planetName} and seized planetary control!`,
      });
    } else if (nextProgress <= 0) {
      logEntries.push({
        id: makeSandboxLogId('siege_held', nextYear, nextAge, logEntries.length + 1),
        year: nextYear,
        age: nextAge,
        type: 'faction',
        title: `Siege Broken: ${defName} Holds ${siege.planetName}`,
        body: `${defName} fleets shattered the ${atkName} blockade around ${siege.planetName}, restoring safe hyperlane transit.`,
      });
    } else {
      nextSieges.push({
        ...siege,
        warfrontProgress: nextProgress,
        yearsActive: siege.yearsActive + 1,
      });
    }
  }

  // Keep 1-2 active sector sieges rolling in adult eras for dynamic map movement
  if (nextSieges.length < 2 && (nextSieges.length === 0 || rng() < 0.45)) {
    const spawned = pickSiegeCandidatePlanet(
      { ...state, currentYear: nextYear, activeSieges: nextSieges },
      catalog,
      rng
    );
    if (spawned) {
      nextSieges.push(spawned);
      const atkName = catalog.factions.find((f) => f.id === spawned.attackerFactionId)?.shortName ?? spawned.attackerFactionId;
      logEntries.push({
        id: makeSandboxLogId('siege_new', nextYear, nextAge, logEntries.length + 1),
        year: nextYear,
        age: nextAge,
        type: 'warning',
        title: `Sector Flashpoint: Siege of ${spawned.planetName}`,
        body: `${atkName} dreadnoughts have established an orbital siege around ${spawned.planetName}${
          spawned.blockadeActive ? ' with a full trade blockade (+commodity prices)' : ''
        }.`,
      });
    }
  }

  return { activeSieges: nextSieges, planetControlOverrides: overrides, logEntries };
}

export const MIN_SIEGE_INTERVENTION_AGE = 16;

export function participateInSectorSiege(
  state: CharacterState,
  siegeId: string,
  action: 'rally_defense' | 'spearhead_assault' | 'run_blockade',
  _catalog: GameCatalog,
  rng: RngFn = Math.random
): { state: CharacterState; success: boolean; message: string } {
  if (!state.alive) return { state, success: false, message: 'Character is deceased.' };
  if (state.prison) return { state, success: false, message: 'Unavailable while incarcerated.' };
  if (state.age < MIN_SIEGE_INTERVENTION_AGE) {
    return {
      state,
      success: false,
      message: `Characters must be at least Age ${MIN_SIEGE_INTERVENTION_AGE} to intervene in sector conflicts.`,
    };
  }
  const apPrecheck = spendActionPoint(state, `siege:${action}:${siegeId}`);
  if (!apPrecheck.allowed) {
    return { state, success: false, message: apPrecheck.message };
  }

  const sieges = state.activeSieges ?? [];
  const target = sieges.find((s) => s.id === siegeId);
  if (!target) return { state, success: false, message: 'Active sector siege not found.' };

  const overrides = { ...(state.galacticState?.planetControlOverrides ?? {}) };
  const nextRep = { ...state.factionRep };

  const checkBonuses = getLoadoutCheckBonuses(state);
  const hasDeflectorPlating = (state.ownedStarshipIds ?? []).some((sid) =>
    (state.shipUpgradesByShipId?.[sid] ?? []).includes('deflector_plating')
  );
  const hasCoaxiumCoils = (state.ownedStarshipIds ?? []).some((sid) =>
    (state.shipUpgradesByShipId?.[sid] ?? []).includes('hyperdrive_coils')
  );

  if (action === 'run_blockade') {
    const hasShip = (state.ownedStarshipIds?.length ?? 0) > 0;
    const effCombat = state.stats.combat + checkBonuses.all + checkBonuses.combat;
    const effIntellect = state.stats.intellect + checkBonuses.all + checkBonuses.intellect;
    const bonus =
      (hasShip ? 15 : 0) +
      (hasDeflectorPlating ? 8 : 0) +
      (hasCoaxiumCoils ? 8 : 0) +
      (effCombat + effIntellect) * 0.3;
    const passed = rng() * 100 < clamp(48 + bonus, 35, 95);
    if (!passed) {
      const hullDamage = hasDeflectorPlating ? 4 : 8;
      return {
        success: true,
        message: `Interceptor fire clipped your hull breaking the ${target.planetName} blockade! (-${hullDamage} Health, +5 Heat)`,
        state: {
          ...apPrecheck.state,
          galactic_heat: clamp((state.galactic_heat ?? 0) + 5, 0, 100),
          stats: {
            ...state.stats,
            health: clamp(state.stats.health - hullDamage, 5, 100),
          },
        },
      };
    }

    const payout = 3200 + target.intensity * 600;
    const scaled = applyScaledStatMods(apPrecheck.state, { intellect: 2, combat: 2, morale: 6 });
    const entry: ChronicleEntry = {
      id: makeSandboxLogId('siege_block', state.currentYear, state.age, state.chronicle.length + 1),
      year: state.currentYear,
      age: state.age,
      type: 'career',
      title: `Blockade Run: ${target.planetName}`,
      body: `Slipped emergency medical & coaxium freight past orbital pickets on ${target.planetName} (+${payout.toLocaleString()} cr).`,
    };
    return {
      success: true,
      message: `Ran the ${target.planetName} blockade! +${payout.toLocaleString()} cr`,
      state: {
        ...apPrecheck.state,
        credits: state.credits + scaleRewardByMultiplier(payout, apPrecheck.multiplier),
        peakCredits: Math.max(state.peakCredits, state.credits + scaleRewardByMultiplier(payout, apPrecheck.multiplier)),
        stats: scaled.stats,
        statProgress: scaled.statProgress,
        chronicle: prependChronicle(entry, state.chronicle),
      },
    };
  }

  // Combat / strategic campaign to push warfront toward 0 (defend) or 100 (attack)
  const delta = action === 'spearhead_assault' ? 28 : -28;
  const nextProgress = clamp(target.warfrontProgress + delta, 0, 100);
  const resolvedAttack = nextProgress >= 100;
  const resolvedDefense = nextProgress <= 0;

  let nextSieges = sieges;
  let title = '';
  let body = '';
  const payout = resolvedAttack || resolvedDefense ? 4800 : 1800;

  if (resolvedAttack) {
    if (state.sandboxRules?.history !== 'fixed') overrides[target.planetId] = target.attackerFactionId;
    nextSieges = sieges.filter((s) => s.id !== target.id);
    nextRep[target.attackerFactionId] = clamp((nextRep[target.attackerFactionId] ?? 0) + 14, -100, 100);
    title = `Victory on ${target.planetName}! World Liberated / Annexed`;
    body = `Your decisive spearhead shattered orbital defenses on ${target.planetName}, flipping control on the Galactic Map (+${payout.toLocaleString()} cr, +14 Rep, +12 Merit)!`;
    if (state.sandboxRules?.history === 'fixed') {
      title = 'Armistice on ' + target.planetName;
      body = 'The offensive secured a ceasefire without annexation. +' + payout.toLocaleString() + ' cr, +14 Rep, +12 Merit.';
    }
  } else if (resolvedDefense) {
    nextSieges = sieges.filter((s) => s.id !== target.id);
    nextRep[target.defenderFactionId] = clamp((nextRep[target.defenderFactionId] ?? 0) + 14, -100, 100);
    title = `Siege Lifted at ${target.planetName}!`;
    body = `Rallied planetary garrisons to drive the invaders out of ${target.planetName} orbit (+${payout.toLocaleString()} cr, +14 Rep, +12 Merit)!`;
  } else {
    nextSieges = sieges.map((s) => (s.id === target.id ? { ...s, warfrontProgress: nextProgress } : s));
    const sideFac = action === 'spearhead_assault' ? target.attackerFactionId : target.defenderFactionId;
    nextRep[sideFac] = clamp((nextRep[sideFac] ?? 0) + 6, -100, 100);
    title = `Warfront Shift: ${target.planetName} (${nextProgress}%)`;
    body = `Pressed the ${action === 'spearhead_assault' ? 'assault' : 'defense'} on ${target.planetName}, shifting warfront balance to ${nextProgress}% (+${payout.toLocaleString()} cr, +6 Merit).`;
  }

  const scaled = applyScaledStatMods(apPrecheck.state, { combat: 4, morale: 7 });
  const entry: ChronicleEntry = {
    id: makeSandboxLogId('siege_act', state.currentYear, state.age, state.chronicle.length + 1),
    year: state.currentYear,
    age: state.age,
    type: 'faction',
    title,
    body,
  };

  return {
    success: true,
    message: title,
    state: {
      ...apPrecheck.state,
      credits: state.credits + scaleRewardByMultiplier(payout, apPrecheck.multiplier),
      peakCredits: Math.max(state.peakCredits, state.credits + scaleRewardByMultiplier(payout, apPrecheck.multiplier)),
      promotionMerit: clamp((state.promotionMerit ?? 0) + scaleRewardByMultiplier(resolvedAttack || resolvedDefense ? 12 : 6, apPrecheck.multiplier), 0, 100),
      factionRep: nextRep,
      stats: scaled.stats,
      statProgress: scaled.statProgress,
      activeSieges: nextSieges,
      galacticState: state.galacticState
        ? {
            ...state.galacticState,
            planetControlOverrides: overrides,
          }
        : {
            timelineMode: 'canonical',
            divergenceCount: 0,
            galacticStability: 72,
            activeAlternateEra: null,
            planetControlOverrides: overrides,
            factionPowerBalance: {},
            activeGalacticDecrees: [],
            proceduralLoreLog: [],
          },
      chronicle: prependChronicle(entry, state.chronicle),
    },
  };
}
