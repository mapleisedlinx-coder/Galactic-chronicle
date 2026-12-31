import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import type { CharacterState as Life, GameCatalog, SectorSiegeRecord } from './types';
import { BASE_CATALOG } from './catalog';
import { ageUpYear, createCharacter, getAnnualEconomyBreakdown, migrateCharacterState } from './engine';
import { climates, evolveWorld, inheritWorld, seeded } from './livingWorld';
import { closeBooks, exposedFirm, industries, statement } from './companies';
import { worldMenu } from './worldActions';
import { buyGalacticCommodity, getGalacticMarketQuotes } from './galacticMarket';
import { capacity, inputFor, routeQuote } from './tycoon';
import { advanceWinds } from './freight';

const c: GameCatalog = {
  ...BASE_CATALOG,
  planets: JSON.parse(readFileSync('public/data/planets.json', 'utf8')),
};
function start() {
  const s = createCharacter(c, {
    name: 'Ira', speciesId: 'human', eraId: 'old_republic', homeworld: 'Coruscant',
    startingAge: 21, factionId: 'galactic_republic', forceSensitive: false, livingGalaxy: true,
    sandboxRules: { instability: 0 },
  }, seeded(48));
  s.currentPlanetId = 'coruscant';
  s.credits = 80000;
  s.actionsRemaining = 6;
  s.world!.wishes = [];
  s.galacticState!.diplomaticPacts = {};
  s.activeSieges = [];
  return s;
}
const firm = (s: Life) => s.world!.firms[0];
const board = (s: Life) => firm(s).board!;
const yard = (s: Life) => board(s).yard!;
const books = (s: Life) => statement(firm(s), s.world!, climates[s.world!.climate].demand, 0, s,c);
const shop = (s: Life, kind = 2) => worldMenu(s, c, 'Work', undefined,
  { kind, price: 800, term: 3, name: '', port: 'tatooine' });
function act(s: Life, id: string, kind = 2) {
  const result = shop(s, kind).perform(id);
  assert.ok(result.success, id + ' ' + result.message);
  return result.state;
}
const found = () => act(start(), 'firm2');
const next = (s: Life) => evolveWorld(s, { ...s, currentYear: s.currentYear + 1,
  age: s.age + 1, actionsRemaining: 6 }, c);
const reload = (s: Life) => migrateCharacterState(JSON.parse(JSON.stringify(s)))!;
const blocked = (s: Life):Life => ({ ...s, activeSieges: [{
  id:'qa-hq-blockade',planetId:'coruscant',planetName:'Coruscant',eraId:s.eraId,
  startedYear:s.currentYear,yearsActive:1,attackerFactionId:'sith_empire',defenderFactionId:'galactic_republic',
  warfrontProgress:40,intensity:3,blockadeActive:true,
} satisfies SectorSiegeRecord] });

test('every industry sources legal stock at its own HQ price, with no repeat charge or foreign cargo', () => {
  industries.forEach((_, k) => {
    const home = act(start(), 'firm' + k, k);
    const price = getGalacticMarketQuotes(home, c).find(q => q.def.id === inputFor(k).id)!;
    assert.equal(price.def.illegal, false);
    const away = { ...home, currentPlanetId: 'tatooine' };
    const menu = shop(away, k);
    const stocked = menu.perform('source').state;
    assert.equal(away.credits - stocked.credits, price.unitPrice);
    assert.equal(stocked.actionsRemaining, away.actionsRemaining - 1);
    assert.equal(menu.perform('source').success, false);
    assert.deepEqual(yard(stocked).lots, [price.unitPrice]);
    assert.equal(board(home).yard, undefined);
    assert.equal(shop(away, k).perform('unload').success, false);
    assert.equal(shop(stocked, k).perform('trade-tatooine').success, false);
  });
});

test('buying cargo and unloading it are separate operations, never duplicated across reloads', () => {
  const s = act(found(), 'build-depot');
  const id = inputFor(2).id;
  const bought = buyGalacticCommodity(s, c, id, 2).state;
  const cost = bought.galacticMarket!.cargo[id].avgCostBasis;
  assert.equal(shop({ ...bought, currentPlanetId: 'taris' }).perform('unload').success, false);
  const stored = act(bought, 'unload');
  assert.equal(stored.credits, bought.credits);
  assert.equal(bought.galacticMarket!.cargo[id].units, 2);
  assert.equal(stored.galacticMarket!.cargo[id].units, 1);
  assert.equal(shop(reload(stored)).perform('source').success, false);
  const more = act(next(reload(stored)), 'unload');
  assert.equal(more.galacticMarket!.cargo[id], undefined);
  assert.deepEqual(yard(more).lots, [cost, cost]);
});

test('dispatch reprices the annual forecast, settles once and retains the real cash flow in Books', () => {
  const s = act(found(), 'source');
  const sent = reload(act(s, 'trade-coruscant'));
  const income = books(sent).yard.freight;
  assert.ok(income > 0);
  assert.equal(s.credits, sent.credits);
  assert.equal(s.actionsRemaining, sent.actionsRemaining);
  assert.equal(books(act(sent, 'reserve')).net, books(s).net);
  assert.equal(getAnnualEconomyBreakdown(sent, c).assetIncome - getAnnualEconomyBreakdown(s, c).assetIncome, income);
  const end = ageUpYear(sent, c, seeded(20));
  assert.equal(end.credits - ageUpYear(s, c, seeded(20)).credits, income);
  assert.equal(board(end).history[0].net, books(sent).net);
  assert.equal(yard(end).lots.length, 0);
  assert.equal(yard(end).dispatch, undefined);
  assert.equal(books(end).yard.freight, 0);
  assert.equal(shop(end).perform('trade-coruscant').success, false);
});

test('supplies wait in quiet years and cover an HQ blockade even while the owner travels', () => {
  const s = next(act(found(), 'source'));
  assert.equal(yard(s).lots.length, 1);
  const future=blocked(s);
  future.activeSieges![0].startedYear=s.currentYear+1;
  assert.equal(books(future).yard.freight,0,'a future blockade cannot consume current reserve stock');
  assert.equal(books(future).yard.used,0);
  const away = { ...blocked(s), currentPlanetId: 'taris' };
  assert.equal(books(away).yard.disruption, 0);
  assert.equal(books(away).yard.freight, inputFor(2).basePrice);
  const sell = act(away, 'trade-coruscant');
  assert.ok(books(sell).yard.disruption > 0);
  assert.equal(exposedFirm(sell), firm(sell));
  assert.equal(exposedFirm(away), undefined);
  const end = next(away);
  assert.equal(yard(end).lots.length, 0);
  assert.match(board(end).history[0].message, /Reserve stock/);
  assert.ok(books(end).net < 0);
  assert.equal(board(next(next(end))).losses, 2);
});

test('a depot can cover production and trade in the same year, in purchase order', () => {
  const s = act(next(act(act(found(), 'build-depot'), 'source')), 'source');
  assert.equal(capacity(board(s)), 3);
  const sell = act(blocked(s), 'trade-coruscant');
  assert.equal(books(sell).yard.disruption, 0);
  assert.equal(books(sell).yard.used, 2);
  assert.equal(books(sell).yard.freight,
    routeQuote(sell, sell.world!, firm(sell), board(sell), board(sell).hq).trade + inputFor(2).basePrice);
  assert.equal(yard(next(sell)).lots.length, 0);
});

test('branch relief shifts supply and jobs at the destination and the market remembers it once', () => {
  const s = act(act(found(), 'branch'), 'source');
  const branch = board(s).branches[0];
  const r = (v: Life) => v.winds!.regions.find(node => node.name === branch.region)!;
  r(s).supply = 18;
  const relief = act(s, 'relief-' + branch.id);
  const trade = act(relief, 'trade-' + branch.id);
  assert.ok(books(trade).yard.freight > books(relief).yard.freight);
  const settle = (v: Life) => advanceWinds(v, next(v), c);
  const end = settle(relief);
  assert.ok(r(end).supply > r(settle(trade)).supply);
  assert.ok(r(end).jobs > r(settle(s)).jobs);
  assert.match(r(end).details, /16 supply/);
  assert.doesNotMatch(r(settle(end)).details, /Company deliveries/);
  assert.match(board(end).history[0].message, /water droid/);
});

test('property shares the yearly investment slot and land, staff and directors affect returns', () => {
  const s = found();
  const land = act(s, 'land');
  const built = act(land, 'build-depot');
  assert.equal(land.credits - built.credits, 1700);
  assert.equal(shop(built).perform('hire2').success, false);
  assert.equal(shop(next(built)).perform('build-depot').success, false);
  const boss = act(built, 'chief0');
  const cost = getGalacticMarketQuotes(s, c).find(v => v.def.id === inputFor(2).id)!.unitPrice;
  assert.equal(yard(act(boss, 'source')).lots[0], Math.round(cost * 0.85));
  assert.equal(books(act(s, 'build-homes')).net - books(s).net, 220);
  const sale = act(act(s, 'source'), 'trade-coruscant');
  assert.equal(books(act(sale, 'build-works')).net - books(sale).net, 400);
  const relief = act(sale, 'relief-coruscant');
  assert.equal(books(act(relief, 'chief2')).yard.freight, inputFor(2).basePrice);
});

test('a strike keeps freight on hold, recapitalizing saves it and restructuring forfeits it', () => {
  const s = act(act(act(found(), 'build-homes'), 'source'), 'relief-coruscant');
  firm(s).crisis = true;
  const down = next(next(s));
  assert.equal(books(down).net, 0);
  assert.deepEqual(yard(down), yard(s));
  assert.equal(books(act(down, 'rescue')).yard.used, 1);
  assert.equal(board(act(down, 'rebuild')).yard, undefined);
  assert.equal(act(down, 'liquidate').world!.firms.length, 0);
});

test('a protected heir keeps independent assets and a rival bid includes the facilities and unsold stock', () => {
  const s = act(act(next(act(found(), 'branch')), 'build-homes'), 'source');
  s.world!.split = true;
  const child = inheritWorld(act(s, 'trust'), start());
  assert.deepEqual(yard(child), yard(s));
  yard(child).lots.pop();
  assert.equal(yard(s).lots.length, 1);
  const plain = structuredClone(s);
  delete board(plain).yard;
  for (const v of [s, plain]) closeBooks(firm(v), board(v), v.currentYear, 0, () => {});
  assert.equal(board(s).offer!.value - board(plain).offer!.value, 1680 + yard(s).lots[0]);
  assert.equal(shop(s).perform('trade-coruscant').success, false);
});

test('legacy boards, invalid storage, blocked actions and negative supply budgets are safe', () => {
  const s = found();
  assert.deepEqual(board(reload(s)), board(s));
  for (const bad of [{ lots: [-1], buildings: [] }, { lots: [200, 200], buildings: [] },
    { lots: [], buildings: ['bogus'] }, { lots: null, buildings: [] }]) {
    board(s).yard = bad as any;
    const loaded = reload(s);
    assert.equal(board(loaded).yard, undefined);
    assert.equal(board(loaded).name, board(s).name);
  }
  delete board(s).yard;
  for (const change of [{ credits: 0 }, { alive: false }, { actionsRemaining: 0 },
    { pendingEventId: 'pending' }, { age: 15 }, { prison: {} }, { frontier: { pendingTransit: true } }]) {
    const locked = { ...s, ...change } as Life;
    assert.equal(shop(locked).perform('source').state, locked);
  }
});
