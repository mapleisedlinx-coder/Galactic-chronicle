import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import type { CharacterState as Life, GameCatalog } from './types';
import { BASE_CATALOG } from './catalog';
import {
  ageUpYear,
  createCharacter,
  fastForwardYears,
  getAnnualEconomyBreakdown,
  migrateCharacterState,
} from './engine';
import { evolveWorld, inheritWorld, profit, seeded, worldIncome } from './livingWorld';
import { boardAlert, branchNet, closeBooks, tender } from './companies';
import { worldMenu } from './worldActions';
import type { Proposal } from './boardActions';
import { runSmartYears } from './annualRoutine';

const c: GameCatalog = {
  ...BASE_CATALOG,
  planets: JSON.parse(readFileSync('public/data/planets.json', 'utf8')),
};
function start() {
  const s = createCharacter(
    c,
    {
      name: 'Lee',
      speciesId: 'human',
      eraId: 'old_republic',
      homeworld: 'Coruscant',
      startingAge: 21,
      factionId: 'galactic_republic',
      forceSensitive: false,
      livingGalaxy: true,
      sandboxRules: { instability: 0 },
    },
    seeded(48),
  );
  s.currentPlanetId = 'coruscant';
  s.credits = 200000;
  s.actionsRemaining = 12;
  s.world!.wishes = [];
  s.galacticState!.diplomaticPacts = {};
  s.activeSieges = [];
  return s;
}
const firm = (s: Life) => s.world!.firms[0];
const board = (s: Life) => firm(s).board!;
const menu = (s: Life, opts: Partial<Proposal> = {}) =>
  worldMenu(s, c, 'Work', undefined, {
    kind: 2,
    price: 800,
    term: 3,
    name: 'Red Sky',
    port: 'tatooine',
    ...opts,
  });
function act(s: Life, id: string, opts?: Partial<Proposal>) {
  const r = menu(s, opts).perform(id);
  assert.ok(r.success, id + ' ' + r.message);
  return r.state;
}
const found = () => act(start(), 'firm2');
const next = (s: Life) =>
  evolveWorld(s, { ...s, age: s.age + 1, currentYear: s.currentYear + 1, actionsRemaining: 12 }, c);

test('office and Work share the same company, charges and yearly investment limit', () => {
  const s = start(),
    original = structuredClone(s);
  const owned = act(s, 'firm2');
  assert.deepEqual(s, original);
  assert.equal(owned.credits, s.credits - 3500);
  const named = act(owned, 'rename');
  assert.equal(board(named).name, 'Red Sky');
  assert.equal(named.actionsRemaining, s.actionsRemaining - 1);
  const staffed = act(named, 'hire2');
  assert.equal(worldMenu(staffed, c, 'Work').perform('design2').success, false);
  assert.equal(menu(staffed).perform('branch').success, false);
  const developed = act(next(staffed), 'design2');
  const acquired = act(next(developed), 'merge2');
  assert.equal(firm(acquired).product, 1);
  assert.equal(board(acquired).acquired.length, 1);
  assert.equal(firm(acquired).sites, 2);
});
test('unaffordable, underage and interrupted transactions leave state untouched', () => {
  for (const s of [
    { ...start(), age: 17 },
    { ...start(), credits: 0 },
    { ...start(), actionsRemaining: 0 },
    { ...start(), pendingEventId: 'event' },
  ]) {
    assert.equal(menu(s).perform('firm2').state, s);
  }
  const s = found();
  assert.equal(menu(s, { price: 9000 }).perform('sign').success, false);
  assert.equal(menu(s, { price: -200 }).perform('sign').success, false);
  assert.equal(menu(s, { port: 'coruscant' }).perform('branch').success, false);
  assert.equal(menu(s, { port: 'missing' }).perform('branch').success, false);
});
test('executives set pay and bid limits, and signed prices survive reload and expire after exactly three payments', () => {
  const s = found();
  s.galacticState!.diplomaticPacts = {};
  s.activeSieges = [];
  // This fixed-price benchmark isolates the negotiated contract from the
  // independent local blockade seeded by an aged starting character.
  if(s.livingGalaxy5)s.livingGalaxy5={...s.livingGalaxy5,worldConditions:{}};
  const insured = act(s, 'sign', { term: 1, price: 900 });
  firm(insured).crisis = true;
  const cancelled = next(insured);
  assert.equal(firm(cancelled).lastProfit, -200);
  assert.equal(board(cancelled).contract, undefined);
  const director = act(s, 'chief2');
  const atWar = {
    ...director,
    galacticState: { ...director.galacticState!, diplomaticPacts: { rival: 'war' as const } },
  };
  assert.equal(tender(atWar, firm(atWar), board(atWar), 3).limit, 1400,'Unverified global war label cannot alter an unrelated local HQ tender.');
  assert.equal(menu(director).perform('chief0').success, false);
  assert.equal(tender(director, firm(director), board(director), 3).limit, 1400);
  const signed = act(director, 'sign', { price: 1400 });
  let cur = migrateCharacterState(JSON.parse(JSON.stringify(signed)))!;
  assert.deepEqual(board(cur), board(signed));
  for (let i = 0; i < 3; i++) {
    const old = cur;
    cur = next(cur);
    assert.equal(cur.credits - old.credits, 1655);
    assert.equal(firm(cur).lastProfit, 1655);
  }
  assert.equal(board(cur).contract, undefined);
  assert.equal(board(cur).wins, 1);
  assert.equal(next(cur).credits - cur.credits, 255);
});
test('the financial preview matches actual year-end pay, including regional branch demand', () => {
  const s = act(act(found(), 'branch'), 'sign');
  const noFirm = structuredClone(s);
  noFirm.world!.firms = [];
  const amount = worldIncome(s, s.world!,0,c);
  assert.equal(
    amount,
    getAnnualEconomyBreakdown(s, c).assetIncome - getAnnualEconomyBreakdown(noFirm, c).assetIncome,
  );
  assert.equal(ageUpYear(s, c, seeded(20)).credits - ageUpYear(noFirm, c, seeded(20)).credits, amount);
  const b = board(s).branches[0],
    initial = branchNet(s, b, 1,c);
  s.winds!.regions.find((r) => r.name === b.region)!.docks = 4;
  assert.equal(branchNet(s, b, 1,c) - initial, 440);
  assert.equal(menu(next(s)).perform('branch').success, false);
  assert.ok(branchNet(s, b, 0.67,c) < initial + 440);
});
test('strikes breach contracts once, suspend trading after two losses, and allow a cashless rescue', () => {
  const s = act(found(), 'sign');
  firm(s).crisis = true;
  const first = next(s),
    second = next(first);
  assert.equal(firm(first).lastProfit, -600);
  assert.equal(board(first).contract, undefined);
  assert.equal(firm(second).lastProfit, -200);
  assert.equal(board(second).losses, 2);
  assert.equal(worldIncome(second, second.world!), 0);
  assert.equal(menu(second).perform('hire2').success, false);
  const broke = { ...second, credits: 0, actionsRemaining: 0 };
  assert.equal(menu(broke).perform('rescue').success, false);
  assert.equal(boardAlert(act(broke, 'rebuild')), undefined);
  assert.equal(act(broke, 'liquidate').world!.firms.length, 0);
  assert.equal(board(act({ ...s, credits: 0 }, 'partners')).cooperative, true);
});
test('hostile bids pause automated years and resolve once by sale, defense or sharing', () => {
  const s = act(found(), 'branch'),
    f = firm(s);
  closeBooks(f, board(s), s.currentYear, 0, () => {});
  const amount = board(s).offer!.value;
  assert.equal(fastForwardYears(s, 5, c).yearsAdvanced, 0);
  assert.equal(runSmartYears(s, 5, c).yearsAdvanced, 0);
  assert.equal(menu(s).perform('hire2').success, false);
  const sold = act(s, 'sell');
  assert.equal(sold.credits, s.credits + amount);
  assert.equal(menu(sold).perform('sell').success, false);
  assert.equal(boardAlert(act(s, 'defend')), undefined);
  const shared = act(s, 'share');
  assert.ok(worldIncome(shared, shared.world!) < worldIncome(s, s.world!));
  closeBooks(firm(shared), board(shared), shared.currentYear + 1, 0, () => {});
  assert.equal(boardAlert(shared), undefined);
});
test('a family trust protects the newest firm and passes an independent copy to a contested heir', () => {
  const s = act(act(found(), 'branch'), 'sign');
  s.world!.split = true;
  assert.equal(inheritWorld(s, start()).world!.firms.length, 0);
  const parent = act(s, 'trust'),
    child = inheritWorld(parent, start());
  assert.equal(board(child).generation, 2);
  assert.equal(board(child).founder, parent.name);
  assert.deepEqual(board(child).contract, board(parent).contract);
  board(child).branches.length = 0;
  assert.equal(board(parent).branches.length, 1);
});
test('older companies keep their earnings and invalid new records are safely ignored', () => {
  const s = found();
  delete firm(s).board;
  const restored = migrateCharacterState(s)!;
  assert.equal(profit(firm(restored), restored.world!), 455);
  let old = restored;
  for (let i = 0; i < 12; i++) old = next(old);
  assert.equal(board(old).history.length, 8);
  board(old).branches = null as any;
  const recovered = migrateCharacterState(old)!;
  assert.equal(firm(recovered).board, undefined);
  assert.equal(firm(recovered).staff, 1);
});
