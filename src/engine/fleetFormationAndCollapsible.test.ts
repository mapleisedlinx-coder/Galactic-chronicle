import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { BASE_CATALOG } from './catalog';
import {
  acceptSmugglingContract,
  computeFleetCombatPower,
  computeFleetComplementCount,
  computeRouteAdjustedFare,
  createCharacter,
  ensureFrontierState,
  getActiveFleetFormation,
  getActiveFleetFormationBonuses,
  getAvailableSmugglingContracts,
  getAvailableStarshipsForEra,
  getFleetFormations,
  hydrateCatalogForEra,
  initiateHyperspaceVoyage,
  isFleetFormationUnlocked,
  purchaseStarship,
  selectFleetFormation,
} from './engine';
import {
  COLLAPSIBLE_PREFS_STORAGE_KEY,
  GLOBAL_COLLAPSIBLE_STATE_KEY,
  forceExpandSection,
  getCollapsiblePref,
  getGlobalMenusState,
  loadCollapsiblePrefs,
  resetCollapsiblePrefs,
  setAllMenusOpen,
  setCollapsiblePref,
  setManyCollapsiblePrefs,
  subscribeCollapsiblePrefs,
  toggleCollapsiblePref,
} from './collapsiblePrefs';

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

test('Fleet Formations: catalog data, complement unlock progression, and persistence', async () => {
  const catalog = await hydrateCatalogForEra(BASE_CATALOG, 'age_of_rebellion', {
    fetcher: createLocalFileFetcher(),
  });

  const formations = getFleetFormations(catalog);
  assert.equal(formations.length, 6, 'Expected 6 data-driven Star Wars fleet formations');
  const byId = new Map(formations.map((f) => [f.id, f]));
  const soloDef = byId.get('solo_outrider')!;
  const wedgeDef = byId.get('vanguard_wedge')!;
  const diamondDef = byId.get('convoy_escort_diamond')!;
  const picketDef = byId.get('shadow_picket_echelon')!;
  const ackbarDef = byId.get('ackbar_slash')!;
  const margDef = byId.get('marg_sabl_closure')!;
  assert.ok(soloDef && wedgeDef && diamondDef && picketDef && ackbarDef && margDef);

  let state = createCharacter(
    catalog,
    {
      name: 'Wedge Antilles',
      eraId: 'age_of_rebellion',
      speciesId: 'human',
      factionId: 'independent_civilian',
      startingAge: 24,
      homeworld: 'Corellia',
    },
    fixedRng(0.45)
  );
  state = { ...state, credits: 250000 };

  // Default formation is solo_outrider
  assert.equal(ensureFrontierState(state).selectedFormationId, 'solo_outrider');
  assert.equal(computeFleetComplementCount(state), 0);

  // Without any ship, selecting a formation requiring vessels is blocked
  const noShipResult = selectFleetFormation(state, 'vanguard_wedge', catalog);
  assert.equal(noShipResult.success, false);

  // Buy 1 starship -> 3 starter formations unlock; 2+ unit formations stay locked
  const ships = getAvailableStarshipsForEra(catalog, 'age_of_rebellion');
  assert.ok(ships.length >= 2, 'Expected multiple Age of Rebellion starships');
  const buy1 = purchaseStarship(state, ships[0].id, catalog);
  assert.equal(buy1.success, true);
  state = buy1.state;
  assert.equal(computeFleetComplementCount(state), 1);

  assert.equal(isFleetFormationUnlocked(state, soloDef).unlocked, true);
  assert.equal(isFleetFormationUnlocked(state, wedgeDef).unlocked, true);
  assert.equal(isFleetFormationUnlocked(state, diamondDef).unlocked, true);
  assert.equal(isFleetFormationUnlocked(state, picketDef).unlocked, false);
  assert.equal(isFleetFormationUnlocked(state, ackbarDef).unlocked, false);
  assert.equal(isFleetFormationUnlocked(state, margDef).unlocked, false);

  // Blocked formation cannot be selected
  const lockedAttempt = selectFleetFormation(state, 'ackbar_slash', catalog);
  assert.equal(lockedAttempt.success, false);

  // Select unlocked Vanguard Wedge
  const wedgeRes = selectFleetFormation(state, 'vanguard_wedge', catalog);
  assert.equal(wedgeRes.success, true);
  state = wedgeRes.state;
  assert.equal(ensureFrontierState(state).selectedFormationId, 'vanguard_wedge');
  assert.equal(getActiveFleetFormation(state, catalog)?.id, 'vanguard_wedge');

  // Add second vessel -> unlocks shadow_picket_echelon (2+)
  const buy2 = purchaseStarship(state, ships[1].id, catalog);
  assert.equal(buy2.success, true);
  state = buy2.state;
  assert.equal(computeFleetComplementCount(state), 2);
  assert.equal(isFleetFormationUnlocked(state, picketDef).unlocked, true);
  assert.equal(isFleetFormationUnlocked(state, ackbarDef).unlocked, false);

  // Commission a capital flagship + 2 wingmen (complement >= 5 with capital flagship) -> unlocks Ackbar Slash & Marg Sabl
  state = {
    ...state,
    fleetCommand: {
      hullId: 'mc80_liberty',
      hullName: 'MC80 Star Cruiser',
      callsign: 'Home One',
      category: 'capital_flagship',
      wingmenCount: 2,
      maxWingmen: 4,
      upgradeLevel: 2,
      readiness: 95,
      annualUpkeep: 4200,
      missionsCompleted: 0,
      eraCommissioned: 'age_of_rebellion',
    },
  };
  assert.ok(computeFleetComplementCount(state) >= 4);
  assert.equal(isFleetFormationUnlocked(state, ackbarDef).unlocked, true);
  assert.equal(isFleetFormationUnlocked(state, margDef).unlocked, true);

  const margRes = selectFleetFormation(state, 'marg_sabl_closure', catalog);
  assert.equal(margRes.success, true);
  state = margRes.state;
  assert.equal(getActiveFleetFormation(state, catalog)?.id, 'marg_sabl_closure');
});

test('Fleet Formations: tactical bonuses affect combat power, fuel fares, and smuggling settlement', async () => {
  const catalog = await hydrateCatalogForEra(BASE_CATALOG, 'age_of_rebellion', {
    fetcher: createLocalFileFetcher(),
  });

  let state = createCharacter(
    catalog,
    {
      name: 'Hera Syndulla',
      eraId: 'age_of_rebellion',
      speciesId: 'twilek',
      factionId: 'independent_civilian',
      startingAge: 28,
      homeworld: 'Corellia',
    },
    fixedRng(0.4)
  );
  state = { ...state, credits: 250000 };

  const ships = getAvailableStarshipsForEra(catalog, 'age_of_rebellion');
  state = purchaseStarship(state, ships[0].id, catalog).state;
  state = {
    ...state,
    fleetCommand: {
      hullId: 'pelta_frigate',
      hullName: 'Pelta-class Command Frigate',
      callsign: 'Phoenix Home',
      category: 'capital_flagship',
      wingmenCount: 3,
      maxWingmen: 4,
      upgradeLevel: 2,
      readiness: 100,
      annualUpkeep: 3500,
      missionsCompleted: 0,
      eraCommissioned: 'age_of_rebellion',
    },
  };

  // 1. Combat power scales with offensive formations
  const soloState = selectFleetFormation(state, 'solo_outrider', catalog).state;
  const wedgeState = selectFleetFormation(state, 'vanguard_wedge', catalog).state;
  const margState = selectFleetFormation(state, 'marg_sabl_closure', catalog).state;

  const soloPower = computeFleetCombatPower(soloState);
  const wedgePower = computeFleetCombatPower(wedgeState);
  const margPower = computeFleetCombatPower(margState);

  assert.ok(wedgePower > soloPower, `Expected Vanguard Wedge (${wedgePower}) > Solo Outrider (${soloPower})`);
  assert.ok(margPower > wedgePower, `Expected Marg Sabl (${margPower}) > Vanguard Wedge (${wedgePower})`);

  // 2. Fuel fare discount applies for Solo Outrider vs Vanguard Wedge
  const baseFare = 200;
  const soloFare = computeRouteAdjustedFare(baseFare, soloState, 'safe_core', catalog);
  const wedgeFare = computeRouteAdjustedFare(baseFare, wedgeState, 'safe_core', catalog);
  assert.ok(soloFare < wedgeFare, `Expected Solo Outrider fare (${soloFare}) < Vanguard Wedge fare (${wedgeFare})`);

  // 3. Convoy Escort Diamond boosts smuggling payout & trims heat on arrival
  const diamondState = selectFleetFormation(state, 'convoy_escort_diamond', catalog).state;
  const diamondBonuses = getActiveFleetFormationBonuses(diamondState, catalog);
  assert.ok(diamondBonuses.smugglingPayoutBonusPct > 0);
  assert.ok(diamondBonuses.heatDeltaOnRun < 0);

  const contracts = getAvailableSmugglingContracts(diamondState, catalog);
  assert.ok(contracts.length > 0, 'Expected at least one smuggling contract');
  const contract = contracts[0];

  const acceptedSolo = acceptSmugglingContract(soloState, contract, catalog);
  const acceptedDiamond = acceptSmugglingContract(diamondState, contract, catalog);
  assert.equal(acceptedSolo.success, true);
  assert.equal(acceptedDiamond.success, true);

  // Trigger clean arrival (no encounter: rng = 0.99)
  const voyageSolo = initiateHyperspaceVoyage(
    acceptedSolo.state,
    contract.destinationPlanetId,
    180,
    'safe_core',
    catalog,
    fixedRng(0.99)
  );
  const voyageDiamond = initiateHyperspaceVoyage(
    acceptedDiamond.state,
    contract.destinationPlanetId,
    180,
    'safe_core',
    catalog,
    fixedRng(0.99)
  );
  assert.equal(voyageSolo.success, true);
  assert.equal(voyageDiamond.success, true);

  const soloNetGain = voyageSolo.state.credits - acceptedSolo.state.credits;
  const diamondNetGain = voyageDiamond.state.credits - acceptedDiamond.state.credits;
  assert.ok(
    diamondNetGain > soloNetGain,
    `Expected Convoy Escort Diamond net gain (${diamondNetGain}) > Solo Outrider net gain (${soloNetGain})`
  );
});

test('Collapsible Preferences: toggle, persist to localStorage, forceExpand, subscribe, and reset', () => {
  const backingStore = new Map<string, string>();
  const mockLocalStorage = {
    getItem: (key: string) => (backingStore.has(key) ? backingStore.get(key)! : null),
    setItem: (key: string, value: string) => {
      backingStore.set(key, String(value));
    },
    removeItem: (key: string) => {
      backingStore.delete(key);
    },
    clear: () => {
      backingStore.clear();
    },
    key: (index: number) => Array.from(backingStore.keys())[index] ?? null,
    get length() {
      return backingStore.size;
    },
  };

  const prevLocalStorage = (globalThis as Record<string, unknown>).localStorage;
  Object.defineProperty(globalThis, 'localStorage', {
    value: mockLocalStorage,
    configurable: true,
    writable: true,
  });

  try {
    resetCollapsiblePrefs();
    let notifications = 0;
    const unsubscribe = subscribeCollapsiblePrefs(() => {
      notifications += 1;
    });

    // Default fallback when unset
    assert.equal(getCollapsiblePref('self_everyday_rhythm', true), true);
    assert.equal(getCollapsiblePref('self_everyday_rhythm', false), false);

    // Toggle persists to localStorage
    const nextVal = toggleCollapsiblePref('self_everyday_rhythm', true);
    assert.equal(nextVal, false);
    assert.equal(getCollapsiblePref('self_everyday_rhythm', true), false);
    assert.ok(backingStore.has(COLLAPSIBLE_PREFS_STORAGE_KEY));
    assert.equal(notifications, 1);

    // Explicit set & reload
    setCollapsiblePref('self_ship_quarters', false);
    setManyCollapsiblePrefs({
      story_chronicle_feed: false,
      galaxy_holomap: true,
    });
    const reloaded = loadCollapsiblePrefs();
    assert.equal(reloaded.self_everyday_rhythm, false);
    assert.equal(reloaded.self_ship_quarters, false);
    assert.equal(reloaded.story_chronicle_feed, false);
    assert.equal(reloaded.galaxy_holomap, true);

    // forceExpandSection re-opens collapsed section
    forceExpandSection('self_ship_quarters');
    assert.equal(getCollapsiblePref('self_ship_quarters', false), true);

    // Global collapse-all closes both defaultOpen=true and previously opened menus
    setAllMenusOpen(false);
    assert.equal(getGlobalMenusState(), 'collapsed');
    assert.equal(getCollapsiblePref('self_ship_quarters', true), false);
    assert.equal(getCollapsiblePref('menu_subtabs_chronicle-subtab', true), false);
    assert.equal(getCollapsiblePref('menu_subtabs_self-subtab', true), false);
    assert.equal(getCollapsiblePref('menu_subtabs_path-subtab', true), false);
    assert.equal(getCollapsiblePref('menu_subtabs_galaxy-subtab', true), false);
    assert.equal(getCollapsiblePref('menu_desktop_primary_nav', true), false);
    assert.equal(getCollapsiblePref('menu_today_priority_deck', true), false);
    assert.equal(getCollapsiblePref('menu_ops_desk_switcher', true), false);
    assert.equal(getCollapsiblePref('self_sec_social', true), false);
    assert.equal(getCollapsiblePref('self_planetary_almanac', true), false);
    assert.equal(getCollapsiblePref('story_era_prologue', true), false);
    assert.equal(getCollapsiblePref('story_expansion_packs', true), false);
    assert.equal(getCollapsiblePref('galaxy_senate_coalition', true), false);
    assert.equal(getCollapsiblePref('hub_cat_social', true), false);
    assert.equal(loadCollapsiblePrefs()[GLOBAL_COLLAPSIBLE_STATE_KEY], false);

    // Individual menu override works cleanly after global collapse
    const reopened = toggleCollapsiblePref('menu_subtabs_path-subtab', true);
    assert.equal(reopened, true);
    assert.equal(getCollapsiblePref('menu_subtabs_path-subtab', true), true);
    assert.equal(getCollapsiblePref('other_unopened_menu', true), false);
    assert.equal(getGlobalMenusState(), 'mixed');

    // forceExpandSection works after global collapse
    forceExpandSection('other_unopened_menu');
    assert.equal(getCollapsiblePref('other_unopened_menu', true), true);

    // Global expand-all reopens even defaultOpen=false menus
    setAllMenusOpen(true);
    assert.equal(getGlobalMenusState(), 'open');
    assert.equal(getCollapsiblePref('vitals_budget_ledger', false), true);
    assert.equal(getCollapsiblePref('menu_annual_routine_setup', false), true);
    assert.equal(getCollapsiblePref('self_sec_daily', false), true);
    assert.equal(getCollapsiblePref('menu_today_priority_deck', false), true);

    // Reset clears saved preferences and returns to mixed default state
    resetCollapsiblePrefs();
    assert.equal(getGlobalMenusState(), 'mixed');
    assert.equal(getCollapsiblePref('self_everyday_rhythm', true), true);
    assert.equal(getCollapsiblePref('vitals_budget_ledger', false), false);
    assert.equal(backingStore.has(COLLAPSIBLE_PREFS_STORAGE_KEY), false);

    unsubscribe();
  } finally {
    if (prevLocalStorage === undefined) {
      delete (globalThis as Record<string, unknown>).localStorage;
    } else {
      Object.defineProperty(globalThis, 'localStorage', {
        value: prevLocalStorage,
        configurable: true,
        writable: true,
      });
    }
  }
});
