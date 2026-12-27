import { prependChronicle } from '../chronicle/entries';
import type { RngFn } from '../enginePrimitives';
import { clampRange as clamp } from '../limits';
import { scaleRewardByMultiplier, spendActionPoint } from '../actionPoints';
import type { ArchaeologyState, CharacterState, ExcavatedRelicRecord, UnknownSectorId } from '../types';
import { AGE_GATES } from '../ageAndRoleGates';
import { getCrewPassiveBonuses } from '../expandedSystems';
import { getLoadoutCheckBonuses } from '../sandbox/loadouts';
import { applyScaledStatMods } from '../statGrowth';
import { makeChronicle } from './results';
import type { SystemActionResult } from './results';
import { ensureCelebrityState } from './celebrity';

// ============================================================================
// #7 UNKNOWN REGIONS CARTOGRAPHY & ANCIENT ARTIFACT ARCHAEOLOGY
// ============================================================================
export interface UnknownSectorDef {
  id: UnknownSectorId;
  name: string;
  cost: number;
  difficulty: number;
  royaltyBonus: number;
  flavor: string;
}

export const UNKNOWN_REGIONS_SECTORS_CATALOG: UnknownSectorDef[] = [
  {
    id: 'wild_space_spurs',
    name: 'Wild Space Core-Spurs',
    cost: 2800,
    difficulty: 52,
    royaltyBonus: 1800,
    flavor: 'Unmapped hyperlane tendrils beyond the Outer Rim with abandoned Old Republic beacons.',
  },
  {
    id: 'zeffo_tombs',
    name: 'Zeffo Sage Tomb Worlds',
    cost: 5500,
    difficulty: 68,
    royaltyBonus: 2600,
    flavor: 'Wind-carved vaults of an ancient Force-wielding civilization predating the Republic.',
  },
  {
    id: 'csilla_fringe',
    name: 'Csilla Chaos Fringe',
    cost: 8200,
    difficulty: 78,
    royaltyBonus: 3800,
    flavor: 'Shifting hyperspace corridors navigated by Chiss Ozyly-esehembo sky-walkers.',
  },
  {
    id: 'lehon_rakatan',
    name: 'Lehon Rakatan Archipelago',
    cost: 11500,
    difficulty: 86,
    royaltyBonus: 5200,
    flavor: 'Sunken temples of the Infinite Empire guarded by ancient droid sentinels.',
  },
  {
    id: 'exegol_outer_veil',
    name: 'Red Nebula Outer Veil',
    cost: 16000,
    difficulty: 96,
    royaltyBonus: 7200,
    flavor: 'Gravity-well labyrinth hiding pre-Republic wayfinders and celestial star-charts.',
  },
];

export interface AncientRelicDef {
  id: string;
  name: string;
  originCulture: string;
  statKey: 'intellect' | 'combat' | 'charisma' | 'forceLevel';
  statBonus: number;
  museumValue: number;
}

export const ANCIENT_RELICS_CATALOG: AncientRelicDef[] = [
  {
    id: 'rakatan_mind_prism',
    name: 'Rakatan Mind-Prism',
    originCulture: 'Infinite Empire (Rakata)',
    statKey: 'intellect',
    statBonus: 4,
    museumValue: 18000,
  },
  {
    id: 'zeffo_astrium_sphere',
    name: 'Zeffo Astrium Sphere',
    originCulture: 'Zeffo Sages',
    statKey: 'forceLevel',
    statBonus: 5,
    museumValue: 24000,
  },
  {
    id: 'celestial_star_chart',
    name: 'Celestial Core-Spur Star-Chart',
    originCulture: 'The Architects (Celestials)',
    statKey: 'intellect',
    statBonus: 5,
    museumValue: 28000,
  },
  {
    id: 'kwa_infinity_wayfinder',
    name: 'Kwa Infinity Wayfinder',
    originCulture: 'Ancient Kwa',
    statKey: 'combat',
    statBonus: 4,
    museumValue: 22000,
  },
  {
    id: 'tython_jedaii_sundial',
    name: 'Tythonian Je’daii Balance Sundial',
    originCulture: 'Early Je’daii Order',
    statKey: 'charisma',
    statBonus: 4,
    museumValue: 19500,
  },
  {
    id: 'chiss_skywalker_astrolabe',
    name: 'Chiss Ascendancy Astrolabe',
    originCulture: 'Chiss Expansionary Defense',
    statKey: 'intellect',
    statBonus: 4,
    museumValue: 21000,
  },
];

export function ensureArchaeologyState(state: CharacterState): ArchaeologyState {
  if (state.archaeology) return state.archaeology;
  return {
    chartedHyperlanes: 0,
    expeditionsCompleted: 0,
    ownedRelics: [],
    relicsDonated: 0,
  };
}

export function launchUnknownRegionsExpedition(
  state: CharacterState,
  sectorId: UnknownSectorId,
  rng: RngFn = Math.random
): SystemActionResult {
  if (!state.alive) return { state, success: false, message: 'Character is deceased.' };
  if (state.age < AGE_GATES.ARCHAEOLOGY_EXPEDITION) {
    return { state, success: false, message: 'Deep-space Unknown Regions expeditions require Age 16+.' };
  }
  if (state.prison) {
    return { state, success: false, message: 'Cannot launch expeditions while imprisoned.' };
  }
  const apPrecheck = spendActionPoint(state, `archaeology:${sectorId}`);
  if (!apPrecheck.allowed) {
    return { state, success: false, message: apPrecheck.message };
  }
  if (state.world?.survey) return {state, success:false, message:'Return from the active survey first.'};
  const arch = ensureArchaeologyState(state);
  if (arch.lastExpeditionYear === state.currentYear) {
    return { state, success: false, message: 'Already completed an Unknown Regions survey this year.' };
  }
  const sector = UNKNOWN_REGIONS_SECTORS_CATALOG.find((s) => s.id === sectorId);
  if (!sector) return { state, success: false, message: 'Unknown sector coordinates.' };
  if (state.credits < sector.cost) {
    return { state, success: false, message: `Expedition fuel & probes require ${sector.cost.toLocaleString()} cr.` };
  }

  const bonuses = getLoadoutCheckBonuses(state);
  const crew = getCrewPassiveBonuses(state);
  const effIntellect = state.stats.intellect + bonuses.all + bonuses.intellect + crew.allChecks + crew.intellectChecks;
  const effCombat = state.stats.combat + bonuses.all + bonuses.combat + crew.allChecks + crew.combatChecks;
  const effForce = state.forceLevel + bonuses.all + bonuses.forceLevel;
  const hasCoaxiumCoils = (state.ownedStarshipIds ?? []).some((sid) =>
    (state.shipUpgradesByShipId?.[sid] ?? []).includes('hyperdrive_coils')
  );
  const hasDeflectorPlating = (state.ownedStarshipIds ?? []).some((sid) =>
    (state.shipUpgradesByShipId?.[sid] ?? []).includes('deflector_plating')
  );

  const navScore =
    effIntellect * 0.65 +
    effCombat * 0.25 +
    (state.forceSensitive ? effForce * 0.3 : 0) +
    ((state.ownedStarshipIds?.length ?? 0) > 0 ? 12 : 0) +
    (hasCoaxiumCoils ? 12 : 0) +
    (state.fleetCommand ? 10 : 0);

  const succeeded = navScore + rng() * 40 >= sector.difficulty;

  if (!succeeded) {
    const anomalyDamage = hasDeflectorPlating ? -4 : -8;
    const failScaled = applyScaledStatMods(apPrecheck.state, { health: anomalyDamage, intellect: 1 });
    const nextState: CharacterState = {
      ...apPrecheck.state,
      credits: state.credits - sector.cost,
      stats: {
        ...failScaled.stats,
        health: Math.max(1, failScaled.stats.health),
      },
      statProgress: failScaled.statProgress,
      archaeology: {
        ...arch,
        lastExpeditionYear: state.currentYear,
      },
      chronicle: prependChronicle(makeChronicle(
          state,
          'arch_fail',
          'warning',
          `Hyperspace Anomaly in ${sector.name}`,
          `Shifting gravity shadows forced an emergency reversion in ${sector.name} (${anomalyDamage} Health, +1 Intellect from nav-logs).`
        ), state.chronicle),
    };
    return {
      state: nextState,
      success: false,
      message: `Gravity shadow forced retreat from ${sector.name} (${anomalyDamage} Health).`,
    };
  }

  // Chart a hyperlane + chance to excavate an unowned physical relic!
  const ownedDefIds = new Set(arch.ownedRelics.map((r) => r.relicDefId));
  const unownedRelics = ANCIENT_RELICS_CATALOG.filter((r) => !ownedDefIds.has(r.id));
  const foundRelicDef =
    unownedRelics.length > 0 && rng() < 0.68
      ? unownedRelics[Math.floor(rng() * unownedRelics.length)]
      : null;

  const nextOwnedRelics: ExcavatedRelicRecord[] = [...arch.ownedRelics];
  const statMods: Record<string, number> = {
    intellect: 2,
    morale: 6,
  };

  if (foundRelicDef) {
    const record: ExcavatedRelicRecord = {
      id: `relic_${foundRelicDef.id}_${state.currentYear}_${Math.floor(rng() * 999)}`,
      relicDefId: foundRelicDef.id,
      name: foundRelicDef.name,
      originCulture: foundRelicDef.originCulture,
      passiveBonusLabel: `+${foundRelicDef.statBonus} ${
        foundRelicDef.statKey === 'forceLevel'
          ? 'Force'
          : foundRelicDef.statKey[0].toUpperCase() + foundRelicDef.statKey.slice(1)
      }`,
      statKey: foundRelicDef.statKey,
      statBonus: foundRelicDef.statBonus,
      museumValue: foundRelicDef.museumValue,
      discoveredYear: state.currentYear,
      discoveredGeneration: state.generation ?? 1,
    };
    nextOwnedRelics.push(record);
    if (foundRelicDef.statKey === 'forceLevel' && state.forceSensitive) {
      statMods.forceLevel = (statMods.forceLevel ?? 0) + foundRelicDef.statBonus;
    } else if (foundRelicDef.statKey !== 'forceLevel') {
      statMods[foundRelicDef.statKey] = (statMods[foundRelicDef.statKey] ?? 0) + foundRelicDef.statBonus;
    }
  }

  const scaled = applyScaledStatMods(apPrecheck.state, statMods);
  const instantChartGrant = scaleRewardByMultiplier(Math.round(sector.royaltyBonus * 1.6), apPrecheck.multiplier);
  const nextCredits = state.credits - sector.cost + instantChartGrant;
  const title = foundRelicDef
    ? `Relic Unearthed: ${foundRelicDef.name}!`
    : `Hyperlane Charted: ${sector.name}`;
  const body = foundRelicDef
    ? `Mapped a safe hyperlane through ${sector.name} (+${instantChartGrant.toLocaleString()} cr cartography grant) and excavated the physical ${foundRelicDef.name} (${foundRelicDef.originCulture})!`
    : `Successfully charted a stable hyperlane beacon in ${sector.name} (+${instantChartGrant.toLocaleString()} cr grant + permanent annual nav royalties).`;

  const nextState: CharacterState = {
    ...apPrecheck.state,
    credits: nextCredits,
    peakCredits: Math.max(state.peakCredits, nextCredits),
    forceLevel: scaled.forceLevel,
    stats: scaled.stats,
    statProgress: scaled.statProgress,
    archaeology: {
      ...arch,
      chartedHyperlanes: arch.chartedHyperlanes + 1,
      expeditionsCompleted: arch.expeditionsCompleted + 1,
      ownedRelics: nextOwnedRelics,
      lastExpeditionYear: state.currentYear,
    },
    chronicle: prependChronicle(makeChronicle(state, 'arch_ok', 'milestone', title, body), state.chronicle),
  };

  return { state: nextState, success: true, message: title };
}

export function disposeExcavatedRelic(
  state: CharacterState,
  relicId: string,
  mode: 'museum_donate' | 'private_sale'
): SystemActionResult {
  if (!state.alive) return { state, success: false, message: 'Character is deceased.' };
  if (state.prison) return { state, success: false, message: 'Cannot access relic vaults while imprisoned.' };
  if (state.age < AGE_GATES.ARCHAEOLOGY_EXPEDITION) {
    return {
      state,
      success: false,
      message: 'Relic curation and auctions require Age 16+. Inherited relics remain in family vault trust until Age 16.',
    };
  }
  const arch = ensureArchaeologyState(state);
  const relic = arch.ownedRelics.find((r) => r.id === relicId);
  if (!relic) return { state, success: false, message: 'Relic not found in your vault.' };

  const remaining = arch.ownedRelics.filter((r) => r.id !== relicId);
  if (mode === 'museum_donate') {
    const celeb = ensureCelebrityState(state);
    const scaled = applyScaledStatMods(state, { morale: 10, charisma: 2 });
    const nextState: CharacterState = {
      ...state,
      factionRep: {
        ...state.factionRep,
        [state.factionId]: clamp((state.factionRep[state.factionId] ?? 0) + 14, -100, 100),
      },
      stats: scaled.stats,
      statProgress: scaled.statProgress,
      celebrity: {
        ...celeb,
        fame: clamp(celeb.fame + 8, 0, 100),
        holoNetFollowers: celeb.holoNetFollowers + 35000,
      },
      archaeology: {
        ...arch,
        ownedRelics: remaining,
        relicsDonated: arch.relicsDonated + 1,
      },
      chronicle: prependChronicle(makeChronicle(
          state,
          'relic_don',
          'milestone',
          `Donated ${relic.name} to the Galactic Museum`,
          `Your donation of the ${relic.name} (${relic.originCulture}) drew acclaim across the Core Worlds (+14 Faction Rep, +8 Fame).`
        ), state.chronicle),
    };
    return {
      state: nextState,
      success: true,
      message: `Donated ${relic.name} to the Galactic Museum (+14 Rep, +8 Fame).`,
    };
  }

  const nextCredits = state.credits + relic.museumValue;
  const nextState: CharacterState = {
    ...state,
    credits: nextCredits,
    peakCredits: Math.max(state.peakCredits, nextCredits),
    archaeology: {
      ...arch,
      ownedRelics: remaining,
    },
    chronicle: prependChronicle(makeChronicle(
        state,
        'relic_sell',
        'life',
        `Auctioned ${relic.name}`,
        `Sold the ${relic.name} to a Core-World collector for ${relic.museumValue.toLocaleString()} credits.`
      ), state.chronicle),
  };
  return {
    state: nextState,
    success: true,
    message: `Sold ${relic.name} for ${relic.museumValue.toLocaleString()} credits.`,
  };
}
