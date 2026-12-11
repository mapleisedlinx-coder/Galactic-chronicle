import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { BASE_CATALOG } from './catalog';
import {
  computeFleetCombatPower,
  computeShieldBayTelemetry,
  computeShipPowerAllocation,
  computeWeaponBayTelemetry,
  continueAsChild,
  createCharacter,
  ensureFrontierState,
  getActiveHyperspaceEncounterView,
  getActiveModularShipBonuses,
  getAvailableStarshipsForEra,
  getEffectiveShipStats,
  getHyperlaneRoutes,
  getShipModularLoadout,
  getShipShieldModules,
  getShipWeaponModules,
  hydrateCatalogForEra,
  initiateHyperspaceVoyage,
  installShipModularUpgrade,
  purchaseStarship,
  setShipReactorFocus,
  tickFrontierYear,
  unequipShipModularUpgrade,
} from './engine';
import { getEraCombatLore } from './eraLoreProfile';
import { getAvailableMilitaryDeployments, createMilitaryBattleSession } from './militaryCombat';
import { createSpaceRtsState } from './spaceRtsEngine';

function fixedRng(val: number): () => number {
  return () => val;
}

function createLocalFileFetcher() {
  return async (url: string): Promise<unknown> => {
    const cleanRel = url.replace(/^(?:\.\/|\/)+/, '');
    const filePath = path.resolve(process.cwd(), 'public', cleanRel);
    const data = await fs.readFile(filePath, 'utf-8');
    return JSON.parse(data);
  };
}

test('Ship Modular Upgrades: data catalog, gating, bay equip/swap/unequip, and armory ownership', async () => {
  const catalog = await hydrateCatalogForEra(BASE_CATALOG, 'age_of_rebellion', {
    fetcher: createLocalFileFetcher(),
  });

  const weapons = getShipWeaponModules(catalog);
  const shields = getShipShieldModules(catalog);
  assert.equal(weapons.length, 10, 'Expected 10 data-driven weapon bay modules');
  assert.equal(shields.length, 10, 'Expected 10 data-driven shield bay modules');

  // 1. Youth (< 16) cannot access ship hardpoint bays
  let kid = createCharacter(
    catalog,
    {
      name: 'Jaina Solo',
      eraId: 'age_of_rebellion',
      speciesId: 'human',
      factionId: 'independent_civilian',
      startingAge: 10,
      homeworld: 'Corellia',
    },
    fixedRng(0.4)
  );
  kid = { ...kid, credits: 50000, ownedStarshipIds: ['yt_1300'] };
  const youthAttempt = installShipModularUpgrade(
    kid,
    'yt_1300',
    'weapon',
    weapons[0].id,
    0,
    catalog
  );
  assert.equal(youthAttempt.success, false, 'Under-16 pilot should be blocked from modular bays');

  // 2. Adult without any owned starship cannot install modular upgrades
  let pilot = createCharacter(
    catalog,
    {
      name: 'Dash Rendar',
      eraId: 'age_of_rebellion',
      speciesId: 'human',
      factionId: 'independent_civilian',
      startingAge: 25,
      homeworld: 'Corellia',
    },
    fixedRng(0.4)
  );
  pilot = { ...pilot, credits: 80000 };

  const noShipAttempt = installShipModularUpgrade(
    pilot,
    'nonexistent_ship',
    'weapon',
    weapons[0].id,
    0,
    catalog
  );
  assert.equal(noShipAttempt.success, false);

  // Purchase an era starship
  const ships = getAvailableStarshipsForEra(catalog, 'age_of_rebellion');
  assert.ok(ships.length >= 1, 'Expected starships in Age of Rebellion');
  const buyShip = purchaseStarship(pilot, ships[0].id, catalog);
  assert.equal(buyShip.success, true);
  pilot = buyShip.state;
  const shipId = ships[0].id;

  // Insufficient credits check
  const brokePilot = { ...pilot, credits: 100 };
  const brokeAttempt = installShipModularUpgrade(
    brokePilot,
    shipId,
    'weapon',
    'wep_quad_turbolaser',
    0,
    catalog
  );
  assert.equal(brokeAttempt.success, false);

  // 3. Purchase and mount weapon modules into Bay 1 (0) and Bay 2 (1)
  const laserDef = weapons.find((w) => w.id === 'wep_dual_lasers')!;
  const quadDef = weapons.find((w) => w.id === 'wep_quad_turbolaser')!;
  const creditsBefore = pilot.credits;

  const installWep0 = installShipModularUpgrade(pilot, shipId, 'weapon', laserDef.id, 0, catalog);
  assert.equal(installWep0.success, true);
  pilot = installWep0.state;
  assert.equal(pilot.credits, creditsBefore - laserDef.price);
  assert.ok(ensureFrontierState(pilot).ownedShipModules?.includes(laserDef.id));

  const installWep1 = installShipModularUpgrade(pilot, shipId, 'weapon', quadDef.id, 1, catalog);
  assert.equal(installWep1.success, true);
  pilot = installWep1.state;
  assert.equal(pilot.credits, creditsBefore - laserDef.price - quadDef.price);

  let loadout = getShipModularLoadout(pilot, shipId);
  assert.deepEqual(loadout.weaponSlots, [laserDef.id, quadDef.id]);

  // 4. Swap owned module from Bay 2 into Bay 1 -> zero additional credit cost!
  const creditsPreSwap = pilot.credits;
  const swapRes = installShipModularUpgrade(pilot, shipId, 'weapon', quadDef.id, 0, catalog);
  assert.equal(swapRes.success, true);
  pilot = swapRes.state;
  assert.equal(pilot.credits, creditsPreSwap, 'Swapping owned modules between bays must be free');
  loadout = getShipModularLoadout(pilot, shipId);
  assert.deepEqual(loadout.weaponSlots, [quadDef.id, laserDef.id]);

  // 5. Unequip Bay 2 -> keeps armory ownership and re-equips free
  const unequipRes = unequipShipModularUpgrade(pilot, shipId, 'weapon', 1, catalog);
  assert.equal(unequipRes.success, true);
  pilot = unequipRes.state;
  loadout = getShipModularLoadout(pilot, shipId);
  assert.deepEqual(loadout.weaponSlots, [quadDef.id, null]);
  assert.ok(ensureFrontierState(pilot).ownedShipModules?.includes(laserDef.id));

  const reequipFree = installShipModularUpgrade(pilot, shipId, 'weapon', laserDef.id, 1, catalog);
  assert.equal(reequipFree.success, true);
  pilot = reequipFree.state;
  assert.equal(pilot.credits, creditsPreSwap, 'Re-equipping armory module must not charge credits');

  // 6. Install Shield Bay 1 and Shield Bay 2
  const monCalDef = shields.find((s) => s.id === 'shd_moncal_redundant')!;
  const stygiumDef = shields.find((s) => s.id === 'shd_stygium_screen')!;
  pilot = installShipModularUpgrade(pilot, shipId, 'shield', monCalDef.id, 0, catalog).state;
  pilot = installShipModularUpgrade(pilot, shipId, 'shield', stygiumDef.id, 1, catalog).state;

  const bonuses = getActiveModularShipBonuses(pilot, catalog, shipId);
  assert.equal(bonuses.firepowerBonus, quadDef.firepowerBonus + laserDef.firepowerBonus);
  assert.equal(bonuses.shieldCapacityBonus, monCalDef.shieldCapacityBonus + stygiumDef.shieldCapacityBonus);
  assert.equal(bonuses.mitigationPct, monCalDef.mitigationPct + stygiumDef.mitigationPct);
  assert.equal(bonuses.encounterChanceDelta, stygiumDef.encounterChanceDelta);
  assert.equal(bonuses.heatDeltaOnRun, stygiumDef.heatDeltaOnRun);
});

test('Ship Modular Upgrades: gameplay integration across shipyard stats, fleet power, space combat, RTS, hyperspace, annual tick, and heir inheritance', async () => {
  const catalog = await hydrateCatalogForEra(BASE_CATALOG, 'age_of_rebellion', {
    fetcher: createLocalFileFetcher(),
  });

  let pilot = createCharacter(
    catalog,
    {
      name: 'Keyan Farlander',
      eraId: 'age_of_rebellion',
      speciesId: 'human',
      factionId: 'rebel_alliance',
      startingAge: 26,
      homeworld: 'Corellia',
    },
    fixedRng(0.4)
  );
  pilot = {
    ...pilot,
    credits: 150000,
    stats: {
      ...pilot.stats,
      combat: 60,
      intellect: 58,
      charisma: 55,
      health: 70,
    },
    fleetCommand: {
      hullId: 'cr90_corvette',
      hullName: 'CR90 Blockade Runner',
      callsign: 'Tantive',
      category: 'starfighter_squadron',
      wingmenCount: 2,
      maxWingmen: 4,
      upgradeLevel: 1,
      readiness: 100,
      annualUpkeep: 1800,
      missionsCompleted: 0,
      eraCommissioned: 'age_of_rebellion',
    },
  };

  const ships = getAvailableStarshipsForEra(catalog, 'age_of_rebellion');
  const ship = ships[0];
  pilot = purchaseStarship(pilot, ship.id, catalog).state;

  // Baseline measurements before modular weapons/shields
  const baseEffective = getEffectiveShipStats(pilot, ship);
  const baseFleetPower = computeFleetCombatPower(pilot);
  const spaceDeployments = getAvailableMilitaryDeployments(pilot, catalog, 'space');
  assert.ok(spaceDeployments.length >= 1, 'Expected space combat deployments');
  const baseBattle = createMilitaryBattleSession(pilot, spaceDeployments[0], catalog, fixedRng(0.5));

  // Mount high-tier weapon + shield modules
  let modded = installShipModularUpgrade(pilot, ship.id, 'weapon', 'wep_seismic_rack', 0, catalog).state;
  modded = installShipModularUpgrade(modded, ship.id, 'weapon', 'wep_ion_cannon', 1, catalog).state;
  modded = installShipModularUpgrade(modded, ship.id, 'shield', 'shd_beskar_hull', 0, catalog).state;
  modded = installShipModularUpgrade(modded, ship.id, 'shield', 'shd_bacta_capacitor', 1, catalog).state;

  // 1. Shipyard effective stats increase
  const modEffective = getEffectiveShipStats(modded, ship);
  assert.ok(modEffective.modularFirepowerBonus > 0);
  assert.ok(modEffective.modularShieldBonus > 0);
  assert.ok(
    modEffective.combatRating > baseEffective.combatRating,
    `Expected modded ship combatRating (${modEffective.combatRating}) > base (${baseEffective.combatRating})`
  );

  // 2. Fleet Combat Power increases
  const modFleetPower = computeFleetCombatPower(modded);
  assert.ok(
    modFleetPower > baseFleetPower,
    `Expected modded fleet power (${modFleetPower}) > base (${baseFleetPower})`
  );

  // 3. Space military combat battle session reflects weapon/shield/hull modular bonuses
  const modBattle = createMilitaryBattleSession(modded, spaceDeployments[0], catalog, fixedRng(0.5));
  assert.ok(
    modBattle.playerAttackBonus > baseBattle.playerAttackBonus,
    `Expected modded space attack (${modBattle.playerAttackBonus}) > base (${baseBattle.playerAttackBonus})`
  );
  assert.ok(
    modBattle.playerDefenseBonus > baseBattle.playerDefenseBonus,
    `Expected modded space defense (${modBattle.playerDefenseBonus}) > base (${baseBattle.playerDefenseBonus})`
  );
  assert.ok(
    modBattle.playerMaxIntegrity > baseBattle.playerMaxIntegrity,
    `Expected modded space maxIntegrity (${modBattle.playerMaxIntegrity}) > base (${baseBattle.playerMaxIntegrity})`
  );
  assert.ok(modBattle.statBonusesSummary.includes('Ship Bays'));

  // 4. Space RTS Engine scales allied ship HP, shields, firepower, and cooldowns
  const lore = getEraCombatLore('age_of_rebellion', 'rebel_alliance');
  const modBonuses = getActiveModularShipBonuses(modded, catalog);
  const rtsBase = createSpaceRtsState(lore, { rankTier: 4, difficulty: 'standard' });
  const rtsMod = createSpaceRtsState(lore, {
    rankTier: 4,
    difficulty: 'standard',
    shipModuleModifiers: modBonuses,
  });

  const baseAllied = rtsBase.units.filter((u) => u.side === 'allied');
  const modAllied = rtsMod.units.filter((u) => u.side === 'allied');
  assert.equal(baseAllied.length, modAllied.length);
  const sumBaseHp = baseAllied.reduce((s, u) => s + u.maxHp, 0);
  const sumModHp = modAllied.reduce((s, u) => s + u.maxHp, 0);
  const sumBaseShd = baseAllied.reduce((s, u) => s + u.maxShield, 0);
  const sumModShd = modAllied.reduce((s, u) => s + u.maxShield, 0);
  const sumBaseDmg = baseAllied.reduce((s, u) => s + u.damage, 0);
  const sumModDmg = modAllied.reduce((s, u) => s + u.damage, 0);
  assert.ok(sumModHp > sumBaseHp, 'Expected modular hull bonus to boost RTS allied HP');
  assert.ok(sumModShd > sumBaseShd, 'Expected modular shield bonus to boost RTS allied shields');
  assert.ok(sumModDmg > sumBaseDmg, 'Expected modular firepower bonus to boost RTS allied damage');
  assert.ok(rtsMod.ionMaxCooldown < rtsBase.ionMaxCooldown, 'Expected ion module to reduce RTS ion cooldown');
  assert.ok(
    rtsMod.shieldOverchargeMaxCooldown < rtsBase.shieldOverchargeMaxCooldown,
    'Expected shield regen module to reduce RTS shield overcharge cooldown'
  );

  // 5. Hyperspace arrival heat reduction & encounter combat/evade odds boost
  let stealthRunner = installShipModularUpgrade(
    pilot,
    ship.id,
    'shield',
    'shd_stygium_screen',
    0,
    catalog
  ).state;
  stealthRunner = { ...stealthRunner, galactic_heat: 25 };
  const baseRunner = { ...pilot, galactic_heat: 25 };
  const routes = getHyperlaneRoutes(catalog);
  assert.ok(routes.length > 0);
  const destPlanet = catalog.planets.find((p) => p.id !== pilot.currentPlanetId)!;

  // High rng = 0.99 skips random encounter -> clean jump compares heat delta
  const jumpBase = initiateHyperspaceVoyage(
    baseRunner,
    destPlanet.id,
    200,
    'safe_core',
    catalog,
    fixedRng(0.99)
  );
  const jumpStealth = initiateHyperspaceVoyage(
    stealthRunner,
    destPlanet.id,
    200,
    'safe_core',
    catalog,
    fixedRng(0.99)
  );
  assert.ok(
    jumpStealth.state.galactic_heat < jumpBase.state.galactic_heat,
    `Expected Stygium screen heat (${jumpStealth.state.galactic_heat}) < base (${jumpBase.state.galactic_heat})`
  );

  // Pending encounter view odds benefit from Stygium evade + Seismic combat
  const combatAndStealth = installShipModularUpgrade(
    stealthRunner,
    ship.id,
    'weapon',
    'wep_seismic_rack',
    0,
    catalog
  ).state;
  const encBase = initiateHyperspaceVoyage(
    baseRunner,
    destPlanet.id,
    200,
    'shadow_run',
    catalog,
    fixedRng(0.01)
  );
  const encMod = initiateHyperspaceVoyage(
    combatAndStealth,
    destPlanet.id,
    200,
    'shadow_run',
    catalog,
    fixedRng(0.01)
  );
  assert.equal(encBase.triggeredEncounter, true);
  assert.equal(encMod.triggeredEncounter, true);
  // Check encounter view directly on identical pending encounter ID
  const forcedPending = ensureFrontierState(encBase.state).pendingTransit!;
  const viewBase = getActiveHyperspaceEncounterView(
    {
      ...baseRunner,
      frontier: {
        ...ensureFrontierState(baseRunner),
        pendingTransit: { ...forcedPending, encounterId: 'enc_pirate_toll' },
      },
    },
    catalog
  )!;
  const viewMod = getActiveHyperspaceEncounterView(
    {
      ...combatAndStealth,
      frontier: {
        ...ensureFrontierState(combatAndStealth),
        pendingTransit: { ...forcedPending, encounterId: 'enc_pirate_toll' },
      },
    },
    catalog
  )!;
  const combatChoiceBase = viewBase.choices.find((c) => c.id === 'outfly_raiders')!;
  const combatChoiceMod = viewMod.choices.find((c) => c.id === 'outfly_raiders')!;
  assert.ok(
    (combatChoiceMod.checkChancePct ?? 0) > (combatChoiceBase.checkChancePct ?? 0),
    `Expected modular weapon combat chance (${combatChoiceMod.checkChancePct}) > base (${combatChoiceBase.checkChancePct})`
  );

  // 6. Annual tick applies Chempat Bacta Capacitor health regeneration
  const tickedModded = tickFrontierYear(modded, 1000, catalog);
  assert.ok(
    tickedModded.stats.health > modded.stats.health,
    `Expected annual Bacta Capacitor heal (${tickedModded.stats.health}) > (${modded.stats.health})`
  );

  // 7. Heir inheritance carries ownedShipModules & ship modular loadouts forward
  const parentWithHeir = {
    ...modded,
    alive: false,
    relationships: [
      {
        id: 'heir_farlander_1',
        name: 'Kira Farlander',
        role: 'Child' as const,
        species: 'Human',
        age: 19,
        affinity: 90,
        alive: true,
        birthPlanetId: modded.currentPlanetId,
        birthHomeworld: modded.homeworld,
        currentPlanetId: modded.currentPlanetId,
      },
    ],
  };
  const heirRes = continueAsChild(parentWithHeir, 'heir_farlander_1', catalog, fixedRng(0.45));
  assert.equal(heirRes.success, true);
  const heirFrontier = ensureFrontierState(heirRes.state);
  assert.ok(
    heirFrontier.ownedShipModules?.includes('wep_seismic_rack'),
    'Expected heir to inherit ship armory modules'
  );
  const heirLoadout = getShipModularLoadout(heirRes.state, ship.id);
  assert.equal(heirLoadout.weaponSlots[0], 'wep_seismic_rack');
  assert.equal(heirLoadout.shieldSlots[0], 'shd_beskar_hull');
});

test('Ship Power Allocation & Weapon Status Telemetry: normalization, focus presets, and bay indicators', async () => {
  const catalog = await hydrateCatalogForEra(BASE_CATALOG, 'age_of_rebellion', {
    fetcher: createLocalFileFetcher(),
  });

  let pilot = createCharacter(
    catalog,
    {
      name: 'Nien Nunb',
      eraId: 'age_of_rebellion',
      speciesId: 'human',
      factionId: 'rebel_alliance',
      startingAge: 28,
      homeworld: 'Corellia',
    },
    fixedRng(0.45)
  );
  pilot = { ...pilot, credits: 150000 };

  // Without owning a ship, reactor focus cannot be changed
  const blockedFocus = setShipReactorFocus(pilot, 'weapons');
  assert.equal(blockedFocus.success, false);

  const ships = getAvailableStarshipsForEra(catalog, 'age_of_rebellion');
  const ship = ships[0];
  pilot = purchaseStarship(pilot, ship.id, catalog).state;
  pilot = installShipModularUpgrade(pilot, ship.id, 'weapon', 'wep_quad_turbolaser', 0, catalog).state;
  pilot = installShipModularUpgrade(pilot, ship.id, 'shield', 'shd_moncal_redundant', 0, catalog).state;

  const baseBonuses = getActiveModularShipBonuses(pilot, catalog, ship.id);
  const balSnapshot = computeShipPowerAllocation({
    weaponModules: baseBonuses.weaponModules,
    shieldModules: baseBonuses.shieldModules,
    ship,
    routeId: 'safe_core',
    reactorFocus: 'balanced',
  });
  assert.equal(
    balSnapshot.weapons.pct + balSnapshot.shields.pct + balSnapshot.engines.pct,
    100,
    'Balanced power allocation must sum to 100%'
  );

  // Switch reactor focus to Weapons -> shifts power share & boosts firepower/space combat
  const wepFocusRes = setShipReactorFocus(pilot, 'weapons');
  assert.equal(wepFocusRes.success, true);
  pilot = wepFocusRes.state;
  assert.equal(ensureFrontierState(pilot).reactorFocus, 'weapons');

  const wepBonuses = getActiveModularShipBonuses(pilot, catalog, ship.id);
  assert.equal(wepBonuses.firepowerBonus, baseBonuses.firepowerBonus + 4);
  assert.equal(wepBonuses.spaceCombatBonus, baseBonuses.spaceCombatBonus + 3);

  const wepSnapshot = computeShipPowerAllocation({
    weaponModules: wepBonuses.weaponModules,
    shieldModules: wepBonuses.shieldModules,
    ship,
    routeId: 'safe_core',
    reactorFocus: 'weapons',
  });
  assert.equal(wepSnapshot.weapons.pct + wepSnapshot.shields.pct + wepSnapshot.engines.pct, 100);
  assert.ok(wepSnapshot.weapons.pct > balSnapshot.weapons.pct);
  assert.equal(wepSnapshot.weapons.overcharged, true);

  // Bay status telemetry: Bay 1 armed/overcharged, Bay 2 standby
  const bay1Telemetry = computeWeaponBayTelemetry(0, wepBonuses.weaponModules[0], 'weapons');
  const bay2Telemetry = computeWeaponBayTelemetry(1, null, 'weapons');
  assert.equal(bay1Telemetry.armed, true);
  assert.equal(bay1Telemetry.statusCode, 'overcharged');
  assert.ok(bay1Telemetry.chargePct >= 85);
  assert.equal(bay2Telemetry.armed, false);
  assert.equal(bay2Telemetry.statusCode, 'standby');
  assert.equal(bay2Telemetry.chargePct, 0);

  // Shield bay telemetry responds to shields focus
  const shdTelemetry = computeShieldBayTelemetry(0, wepBonuses.shieldModules[0], 'shields');
  assert.equal(shdTelemetry.armed, true);
  assert.equal(shdTelemetry.statusCode, 'overcharged');
  assert.equal(shdTelemetry.statusLabel, 'Reinforced');
});

