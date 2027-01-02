import {buildCatalogForEra} from './testCatalog';
import {buildReplayLaunchOptions} from './replay/setup';
import {createDiplomaticSummitSession,autoResolveDiplomaticSummit,commitDiplomaticSummitOutcome} from './diplomaticSummit';
import {getFactionDiplomacyOptions,executeFactionDiplomacy} from './governance/diplomacy';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { BASE_CATALOG } from './catalog';
import { ageUpYear, createCharacter, getAnnualEconomyBreakdown, migrateCharacterState } from './engine';
import { buyGalacticCommodity, getGalacticMarketQuotes } from './galacticMarket';
import { advanceWinds, dispatch, loads, quote } from './freight';
import { inheritedWinds, liveMarkets, opening, storedWinds, tickRegions } from './regions';
import type { CharacterState as Life, GameCatalog, SectorSiegeRecord } from './types';

const c: GameCatalog = {
  ...BASE_CATALOG,
  planets: JSON.parse(readFileSync('public/data/planets.json', 'utf8')),
};
function make(): Life {
  const s = createCharacter(
    c,
    {
      name: 'Ada',
      speciesId: 'human',
      eraId: 'old_republic',
      homeworld: 'Coruscant',
      startingAge: 21,
      factionId: 'galactic_republic',
      forceSensitive: false,
      livingGalaxy: true,
    },
    () => 0.5,
  );
  return { ...s, currentPlanetId: 'coruscant', credits: 100000, actionsRemaining: 3 };
}
const step = (s: Life) =>
  advanceWinds(s, { ...s, currentYear: s.currentYear + 1, age: s.age + 1, actionsRemaining: 3 }, c);
const to = 'tatooine',
  item = loads[0];
const outer = (s: Life) => s.winds!.regions.find((r) => r.port === to)!;

test('regional shocks are reproducible across saves and keep only eight years', () => {
  let s = make();
  const snapshot = structuredClone(s);
  assert.equal(s.winds!.regions.length, 9);
  assert.ok(c.planets.every((p) => s.winds!.regions.some((r) => r.name === p.region)));
  let next = step(s);
  assert.deepEqual(s, snapshot);
  for (let year = 0; year < 100; year++) {
    assert.deepEqual(next.winds, step(JSON.parse(JSON.stringify(s))).winds);
    for (const r of next.winds!.regions) {
      assert.ok(r.jobs >= 5 && r.jobs <= 95 && r.supply >= 5 && r.supply <= 95);
      assert.equal(r.history.at(-1), r.supply);
      assert.equal(r.history.length, Math.min(8, year + 2));
    }
    s = next;
    next = step(s);
  }
});
test('a blockade depresses supply while an actual signed local trade pact only restocks its verified port', () => {
  const s = make();
  s.winds = opening(s, c);
  s.activeSieges = [{ id:'qa-freight-siege',planetId:to,planetName:'Tatooine',eraId:s.eraId,startedYear:s.currentYear,yearsActive:1,attackerFactionId:'sith_empire',defenderFactionId:'independent_civilian',warfrontProgress:40,intensity:3,blockadeActive:true } satisfies SectorSiegeRecord];
  const blockaded = step(s);
  assert.equal(outer(blockaded).event, 'Blockade');
  assert.ok(outer(blockaded).supply < 40);
  assert.match(blockaded.winds!.lane, /Independent/);
  const policy = (kind: 'war' | 'trade_pact') =>
    tickRegions(
      { ...s, galacticState: { ...s.galacticState!, diplomaticPacts: { other: kind } } },
      c,
      s.winds!,
    ).regions;
  const war = policy('war');
  assert.deepEqual(policy('trade_pact'),war,'Raw unrelated diplomatic labels cannot affect warehouses.');
  const catalog=buildCatalogForEra('reign_of_empire'),options=buildReplayLaunchOptions('sovereign_emperor',421987,'standard','Warehouse consent witness',{situation:'established'});assert.ok(options);
  const ruler=createCharacter(catalog,options,()=>.44),target=catalog.eras.find(e=>e.id===ruler.eraId)!.activeFactions.find(id=>id!==ruler.factionId&&id!=='independent_civilian'&&catalog.factions.some(f=>f.id===id))!;assert.ok(target);
  const started=createDiplomaticSummitSession(ruler,catalog,target,'hyperlane_free_trade_accord',[],()=>.75);assert.ok(started.session,started.error??'');
  const consent=commitDiplomaticSummitOutcome(ruler,catalog,autoResolveDiplomaticSummit(started.session,ruler,catalog,()=>.99),()=>.99);assert.ok(consent.success,consent.message);
  const q=getFactionDiplomacyOptions(consent.state,target,catalog).find(o=>o.id==='trade_pact')!;assert.ok(q.unlocked,q.lockReason??'');
  const implemented=executeFactionDiplomacy(consent.state,target,'trade_pact',catalog,undefined,q.signature);assert.ok(implemented.success,implemented.message);
  const inventory=opening(ruler,catalog),before=tickRegions(consent.state,catalog,inventory).regions,after=tickRegions(implemented.state,catalog,inventory).regions;
  const port=ruler.currentPlanetId,index=before.findIndex(r=>r.port===port);assert.ok(index>=0);
  assert.ok(after[index].supply>before[index].supply);assert.ok(after[index].jobs>before[index].jobs);
  for(const [i,row] of before.entries())if(i!==index){assert.equal(after[i].supply,row.supply);assert.equal(after[i].jobs,row.jobs);}

});
test('old saves open on neutral prices and damaged freight data is discarded', () => {
  const old = migrateCharacterState({ ...make(), winds: undefined })!;
  assert.ok(liveMarkets(old, c).regions.every((r) => r.supply === 50));
  const w = step(old).winds!;
  assert.equal(storedWinds({ ...w, regions: [{ ...w.regions[0], history: [NaN] }] }), undefined);
  const sent = dispatch(old, c, to, item, 'fixed').winds!;
  assert.equal(storedWinds({ ...sent, manifest: { ...sent.manifest!, cost: -1 } }), undefined);
  assert.deepEqual(inheritedWinds({ ...old, winds: sent }), {
    year: sent.year,
    lane: sent.lane,
    regions: sent.regions,
    net: 0,
    completed: 0,
    reports: [],
  });
});
test('a shortage increases legal prices and projected living costs without repricing contraband', () => {
  const s = make();
  const setSupply = (supply: number) => ({
    ...s,
    winds: { ...s.winds!, regions: s.winds!.regions.map((r) => ({ ...r, supply })) },
  });
  const scarce = setSupply(10),
    rich = setSupply(90);
  assert.ok(
    getAnnualEconomyBreakdown(scarce, c).livingCost > getAnnualEconomyBreakdown(rich, c).livingCost,
  );
  const low = getGalacticMarketQuotes(scarce, c),
    high = getGalacticMarketQuotes(rich, c);
  assert.ok(
    low.find((q) => q.def.id === item)!.unitPrice > high.find((q) => q.def.id === item)!.unitPrice,
  );
  assert.deepEqual(
    low.filter((q) => q.def.illegal),
    high.filter((q) => q.def.illegal),
  );
});
test('fixed freight deducts one action, survives save migration and pays exactly once through age up', () => {
  const s = make(),
    before = structuredClone(s),
    q = quote(s, c, to, item)!;
  const sent = dispatch(s, c, to, item, 'fixed');
  assert.deepEqual(s, before);
  assert.equal(sent.credits, s.credits - q.cost);
  assert.equal(sent.actionsRemaining, 2);
  assert.equal(dispatch(sent, c, to, item, 'relief'), sent);
  const loaded = migrateCharacterState(JSON.parse(JSON.stringify(sent)))!;
  assert.deepEqual(loaded.winds, sent.winds);
  const done = ageUpYear(loaded, c, () => 0.99);
  assert.equal(done.winds!.net, q.fixed - q.cost);
  assert.equal(done.winds!.completed, 1);
  assert.equal(done.winds!.manifest, undefined);
  assert.equal(done.winds!.reports[0].year, done.currentYear);
  assert.equal(advanceWinds(loaded, done, c), done);
  assert.equal(step(done).winds!.completed, 1);
});
test('open freight sells at the destination after delivery changes next year’s supply', () => {
  const s = make();
  for (const load of loads) {
    const sent = dispatch(s, c, to, load, 'open'),
      done = step(sent);
    const price = getGalacticMarketQuotes({ ...done, currentPlanetId: to }, c).find(
      (q) => q.def.id === load,
    )!.unitPrice;
    assert.equal(done.credits - sent.credits, price);
    assert.equal(done.winds!.net, price - sent.winds!.manifest!.cost);
    assert.equal(done.galacticMarket!.totalProfitEarned, done.winds!.net);
  }
});
test('owned cargo consumes just one crate and the fee, keeping its cost basis', () => {
  const s = make();
  const bought = buyGalacticCommodity(s, c, item, 2);
  assert.ok(bought.success, bought.message);
  const q = quote(bought.state, c, to, item)!;
  const sent = dispatch(bought.state, c, to, item, 'fixed');
  assert.equal(bought.state.galacticMarket!.cargo[item].units, 2);
  assert.equal(sent.galacticMarket!.cargo[item].units, 1);
  assert.equal(sent.credits, bought.state.credits - q.fee);
  assert.equal(sent.winds!.manifest!.cost, q.here.avgCostBasis + q.fee);
});
test('free relief boosts morale and develops permanent docks with a cap and a fee discount', () => {
  const s = make();
  s.credits = 0;
  s.stats.morale = 60;
  const sent = dispatch(s, c, to, item, 'relief');
  const done = step(sent);
  assert.equal(done.credits, 180);
  assert.equal(done.stats.morale, 66);
  assert.ok(outer(done).supply > outer(step(s)).supply);
  let later = done;
  for (let i = 0; i < 12; i++) later = step(dispatch(later, c, to, item, 'relief'));
  assert.equal(outer(later).docks, 4);
  assert.equal(later.winds!.reports.length, 8);
  assert.ok(quote(later, c, to, item)!.fee < quote(s, c, to, item)!.fee);
  assert.equal(inheritedWinds(later)!.completed, 0);
  assert.equal(inheritedWinds(later)!.net, 0);
  assert.deepEqual(inheritedWinds(later)!.regions, later.winds!.regions);
});
test('invalid routes, pending decisions, locked characters and unaffordable orders do nothing', () => {
  const s = make();
  for (const blocked of [
    { ...s, credits: 0 },
    { ...s, actionsRemaining: 0 },
    { ...s, age: 17 },
    { ...s, alive: false },
    { ...s, pendingEventId: 'choice' },
  ]) {
    assert.equal(dispatch(blocked, c, to, item, 'fixed'), blocked);
  }
  for (const invalid of ['coruscant', 'missing'])
    assert.equal(dispatch(s, c, invalid, item, 'fixed'), s);
  assert.equal(dispatch(s, c, to, 'ryll_spice', 'fixed'), s);
});
