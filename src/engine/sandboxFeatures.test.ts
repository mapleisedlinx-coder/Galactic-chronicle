import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';
import { BASE_CATALOG } from './catalog';
import {
  buildHallOfFameEntry,
  buyLoadoutItem,
  buyTradeCargo,
  clearEraDataCaches,
  continueAsChild,
  createCharacter,
  establishStronghold,
  evaluateStatCheck,
  getAnnualEconomyBreakdown,
  getEffectiveShipStats,
  getMaxCargoCapacity,
  getPlanetCommodityQuotes,
  getQuickTravelSummary,
  getStatGrowthEfficiency,
  hydrateCatalogForEra,
  installStarshipUpgrade,
  mentorApprentice,
  participateInSectorSiege,
  recruitApprentice,
  seekMaster,
  sellTradeCargo,
  stepAnnualSectorSieges,
  trainWithMaster,
  upgradeStrongholdWing,
} from './engine';

function createLocalFileFetcher() {
  return async (url: string): Promise<unknown> => {
    const rel = url.replace(/^(?:\.\/|\/)+/, '');
    const fullPath = path.resolve(process.cwd(), 'public', rel);
    const raw = await fs.readFile(fullPath, 'utf-8');
    return JSON.parse(raw);
  };
}

function seqRng(values: number[]): () => number {
  let i = 0;
  return () => {
    const val = values[i % values.length];
    i += 1;
    return val;
  };
}

test('Sandbox systems: Master/Apprentice cap breakthrough, Cybernetic Loadout tradeoff, Stronghold wings, Ship Refits, Trade, Sieges & Dynasty Lineage', async () => {
  clearEraDataCaches();
  const fetcher = createLocalFileFetcher();
  const catalog = await hydrateCatalogForEra(BASE_CATALOG, 'clone_wars', { fetcher });

  let hero = createCharacter(
    catalog,
    {
      name: 'Kaelan Vizsla',
      eraId: 'clone_wars',
      speciesId: 'human',
      factionId: 'mandalorians',
      forceSensitive: true,
      startingAge: 24,
    },
    seqRng([0.4, 0.5, 0.6, 0.3])
  );

  // Force reasonable non-100 base caps so dynamic breakthroughs and cybernetic tradeoffs are observable
  hero = {
    ...hero,
    credits: 95000,
    statProfile: {
      ...hero.statProfile!,
      caps: { intellect: 80, combat: 82, charisma: 80, forceLevel: 84 },
    },
  };

  // 1. Seek Master & reach >= 80 Bond to unlock +6 cap breakthrough
  const seekRes = seekMaster(hero, 'master_echani_blademaster');
  assert.equal(seekRes.success, true);
  hero = seekRes.state;
  for (let i = 0; i < 3; i++) {
    const tRes = trainWithMaster({ ...hero, actionsRemaining: 3 });
    assert.equal(tRes.success, true);
    hero = tRes.state;
  }
  assert.equal(hero.mentorship?.capBreakthroughs.combat, 6);
  assert.equal(getStatGrowthEfficiency(hero, 'combat').cap, 88);

  // 2. Equip Full Durasteel Cyber-Chassis (+8 Combat cap, -10 Force cap) & verify tradeoff + stat check bonus
  const buyCyber = buyLoadoutItem(hero, 'cyber_synth_chassis');
  assert.equal(buyCyber.success, true);
  hero = buyCyber.state;
  assert.equal(getStatGrowthEfficiency(hero, 'combat').cap, 96); // 82 base + 6 master + 8 cyber
  assert.equal(getStatGrowthEfficiency(hero, 'forceLevel').cap, 74); // 84 base - 10 cyber tradeoff
  const chk = evaluateStatCheck(hero, { stat: 'combat', threshold: 40 }, catalog);
  assert.ok(chk.bonus >= 16);

  // 3. Recruit & train Apprentice to graduation
  const recApp = recruitApprentice(hero, 'combat', () => 0.2);
  assert.equal(recApp.success, true);
  hero = recApp.state;
  for (let i = 0; i < 5; i++) {
    const mRes = mentorApprentice({ ...hero, actionsRemaining: 3 }, 'balanced');
    assert.equal(mRes.success, true);
    hero = mRes.state;
  }
  assert.equal(hero.mentorship?.apprentice?.status, 'graduated_ally');
  assert.ok(hero.relationships.some((r) => r.role === 'Sworn Apprentice'));

  // 4. Stronghold construction + Orbital Hangar & Economy breakdown
  const foundSh = establishStronghold(hero, 'mandalorian_enclave');
  assert.equal(foundSh.success, true);
  hero = foundSh.state;
  const wingRes = upgradeStrongholdWing(hero, 'orbital_hangar');
  assert.equal(wingRes.success, true);
  hero = wingRes.state;
  const eco = getAnnualEconomyBreakdown(hero, catalog);
  assert.ok((eco.strongholdIncome ?? 0) > 0);

  // 5. Starship refit: Class-0.75 Coaxium Hyperdrive Coils unlocks Unknown Regions on slow freighter
  const slowShip = catalog.starships.find((s) => s.hyperdrive_rating !== null && s.hyperdrive_rating > 1.8);
  assert.ok(slowShip);
  hero = { ...hero, ownedStarshipIds: [slowShip!.id] };
  assert.equal(getQuickTravelSummary(hero, catalog).canReachUnknownRegions, false);
  const refitHyp = installStarshipUpgrade(hero, slowShip!.id, 'hyperdrive_coils', catalog);
  assert.equal(refitHyp.success, true);
  hero = refitHyp.state;
  const effShip = getEffectiveShipStats(hero, slowShip!);
  assert.ok(effShip.hyperdriveRating !== null && effShip.hyperdriveRating < slowShip!.hyperdrive_rating!);

  // 6. Planetary Trade & Smuggling cargo hold + profit tracking
  const maxCap = getMaxCargoCapacity(hero, catalog);
  assert.ok(maxCap >= 16);
  const quotes = getPlanetCommodityQuotes(hero, hero.currentPlanetId, catalog);
  assert.equal(quotes.length, 6);
  const buyCargo = buyTradeCargo(hero, 'spice_ryll', 3, catalog);
  assert.equal(buyCargo.success, true);
  hero = buyCargo.state;
  const sellCargo = sellTradeCargo(hero, 'spice_ryll', 3, catalog, () => 0.99);
  assert.equal(sellCargo.success, true);
  hero = sellCargo.state;
  assert.equal(hero.tradeManifest?.smugglingRunsCompleted, 1);

  // 7. Dynamic Sector Siege victory flips planet control override on Galaxy Map
  const siege = hero.activeSieges?.[0];
  assert.ok(siege);
  const pushed = participateInSectorSiege(
    {
      ...hero,
      actionsRemaining: 3,
      activeSieges: [{ ...siege!, warfrontProgress: 85 }],
    },
    siege!.id,
    'spearhead_assault',
    catalog
  );
  assert.equal(pushed.success, true);
  assert.equal(
    pushed.state.galacticState?.planetControlOverrides?.[siege!.planetId],
    siege!.attackerFactionId
  );

  const annualStep = stepAnnualSectorSieges(pushed.state, catalog, hero.currentYear + 1, hero.age + 1, () => 0.3);
  assert.ok(annualStep.activeSieges.length >= 1);

  // 8. Dynasty Lineage parentEntryId links Hall of Fame generations
  hero = {
    ...pushed.state,
    relationships: [
      ...pushed.state.relationships,
      { id: 'child_1', name: 'Ahsoka Vizsla', role: 'Daughter', species: 'Human', affinity: 95, age: 18, isChild: true },
    ],
  };
  const hofParent = buildHallOfFameEntry(hero, catalog, 1200);
  assert.equal(hofParent.id, hero.id);
  const childRes = continueAsChild(hero, 'child_1', catalog, () => 0.5);
  assert.equal(childRes.success, true);
  assert.equal(childRes.state.parentEntryId, hero.id);
  const hofChild = buildHallOfFameEntry(childRes.state, catalog, 500);
  assert.equal(hofChild.parentEntryId, hero.id);
  assert.equal(hofChild.parentName, hero.name);
});
