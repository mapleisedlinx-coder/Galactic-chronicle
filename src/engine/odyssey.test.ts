import { buildTodayPriorityDeck } from './todayDeck';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { BASE_CATALOG } from './catalog';
import {
  createCharacter,
  continueAsChild,
  migrateCharacterState,
  getTravelCost,
  getQuickTravelSummary,
  hydrateCatalogForEra,
  travelToPlanet,
  resolveCurrentWorldArrivalChoice,
} from './engine';
import {
  initiateHyperspaceVoyage,
  resolveHyperspaceEncounter,
  getActiveHyperspaceEncounterView,
} from './frontier';
import {
  journeys,
  passport,
  restoreOdyssey,
  writePostcard,
  cardsFor,
  ending,
  fareDiscount,
  nextJourney,
} from './odyssey';
import { lifePriorities } from './lifePriorities';
const load = hydrateCatalogForEra(BASE_CATALOG, 'clone_wars', {
  fetcher: async (url) =>
    JSON.parse(await readFile('public/' + url.replace(/^(\.\/|\/)+/, ''), 'utf8')),
});
async function start() {
  const c = await load;
  const s = createCharacter(
    c,
    {
      name: 'Tess Day',
      speciesId: 'human',
      homeworld: 'Coruscant',
      startingAge: 21,
      startingYear: -22,
      eraId: 'clone_wars',
      factionId: 'independent_civilian',
    },
    () => 0.45,
  );
  return { ...s, credits: 50000, actionsRemaining: 20 };
}
test('postcards require a real landing, an available action and the next chapter', async () => {
  const s = await start();
  for (const blocked of [
    { age: 15 },
    { alive: false },
    { pendingEventId: 'event' },
    { actionsRemaining: 0 },
    { currentPlanetId: 'lothal' },
  ]) {
    const before = { ...s, ...blocked };
    assert.equal(writePostcard(before, before.currentPlanetId, 1), before);
  }
  assert.equal(writePostcard(s, 'naboo', 1), s);
  const first = writePostcard(s, 'coruscant', 0);
  assert.equal(first.actionsRemaining, s.actionsRemaining - 1);
  assert.equal(first.credits, s.credits + 450);
  assert.equal(first.stats.charisma, Math.min(100, s.stats.charisma + 4));
  assert.equal(writePostcard(first, 'coruscant', 1), first);
  assert.equal(first.odyssey?.length, 1);
  assert.ok(
    buildTodayPriorityDeck(first, await load).cards.some((x) => x.target.routeKey === 'odyssey'),
  );
  assert.equal(s.odyssey, undefined);
  assert.ok(
    lifePriorities(first, await load).some(
      (x) => x.key === 'odyssey' && x.detail.includes('Lothal'),
    ),
  );
});
test('all 24 route permutations reach the correct ending and persist the fare benefit', async () => {
  const c = await load;
  const original = await start();
  for (const story of journeys)
    for (let mask = 0; mask < 8; mask++) {
      let s = original;
      let paid = 0;
      for (const [i, stop] of story.stops.entries()) {
        assert.ok(c.planets.some((p) => p.id === stop.id));
        const choice = mask & (1 << i) ? 1 : 0;
        paid += choice;
        s = writePostcard({ ...s, currentPlanetId: stop.id }, stop.id, choice);
        assert.equal(fareDiscount(s.odyssey), i === 2 ? 5 : 0);
      }
      const saved = migrateCharacterState(JSON.parse(JSON.stringify(s)))!;
      assert.equal(ending(story, cardsFor(saved.odyssey, story)), story.ends[paid >= 2 ? 1 : 0]);
      assert.equal(saved.credits, original.credits + paid * 1100 + (3 - paid) * 450);
      assert.ok(
        getTravelCost(saved, 'kamino', c) <
          getTravelCost({ ...saved, odyssey: undefined }, 'kamino', c),
      );
    }
});
test('interleaved stories cap at 15% and pass to an heir with their original signatures', async () => {
  const c = await load;
  let s = await start();
  for (let i = 0; i < 3; i++)
    for (const story of journeys) {
      const id = story.stops[i].id;
      s = writePostcard({ ...s, currentPlanetId: id }, id, 1);
    }
  assert.equal(fareDiscount(s.odyssey), 15);
  assert.equal(nextJourney(s), undefined);
  const fare = (life: typeof s) =>
    getQuickTravelSummary(life, c).entries.find((x) => x.planet.id === 'naboo')!.fare;
  assert.ok(Math.abs(fare(s) - fare({ ...s, odyssey: undefined }) * 0.85) < 1);
  const child = continueAsChild(
    {
      ...s,
      age: 43,
      relationships: [
        {
          id: 'child',
          name: 'Mira Day',
          role: 'Child',
          species: 'Human',
          affinity: 90,
          age: 19,
          isChild: true,
          speciesId: 'human',
          forceSensitive: false,
        },
      ],
    },
    'child',
    c,
    () => 0.5,
  );
  assert.ok(child.success);
  assert.deepEqual(child.state.odyssey, s.odyssey);
  assert.equal(child.state.odyssey?.[0].author, 'Tess Day');
  assert.equal(fareDiscount(child.state.odyssey), 15);
});
test('malformed imports cannot repeat rewards, skip stops or invent routes', () => {
  const card = { id: 'coruscant', choice: 1, author: 'Tess', year: 0 };
  assert.deepEqual(
    restoreOdyssey([
      null,
      { ...card, id: 'lothal' },
      card,
      card,
      { ...card, id: 'bespin' },
      { ...card, id: 'lothal', choice: 4 },
      { ...card, id: 'kamino' },
    ]),
    [card],
  );
  assert.equal(restoreOdyssey({ id: 'x' }), undefined);
});
test('passport combines prior records with current location, direct travel and regular hyperspace', async () => {
  const s = await start(),
    c = await load;
  const first = travelToPlanet(s, 'naboo', c, () => 0.99);
  assert.ok(first.success);
  const pending=first.state.worldStory?.pendingArrival;
  assert.ok(pending,'first visit creates mandatory arrival decision');
  const blocked=initiateHyperspaceVoyage(first.state,'bespin',getTravelCost(first.state,'bespin',c),'safe_core',c,()=>.99);
  assert.equal(blocked.success,false);
  assert.strictEqual(blocked.state,first.state);
  const arrival=resolveCurrentWorldArrivalChoice(first.state,pending.choices[0].id,c,()=>.99);
  assert.ok(arrival.success,arrival.message);
  const next = initiateHyperspaceVoyage(arrival.state, 'bespin', getTravelCost(arrival.state,'bespin',c), 'safe_core', c, () => 0.99);
  assert.ok(next.success && !next.triggeredEncounter);
  const exp = next.state.expansionState!;
  assert.deepEqual(
    exp.travelHistory?.map((x) => x.planetId),
    ['coruscant', 'naboo', 'bespin'],
  );
  const old = {
    ...next.state,
    expansionState: {
      ...exp,
      travelHistory: [],
      visitedPlanetIds: ['coruscant', 'lothal', 'bad_id', 'lothal'],
    },
  };
  assert.deepEqual(
    passport(old, c)
      .map((p) => p.id)
      .sort(),
    ['bespin', 'coruscant', 'lothal', 'naboo'],
  );
});
test('an interrupted voyage stamps the passport once, only on resolving the encounter', async () => {
  const s = await start(),
    c = await load;
  const jump = initiateHyperspaceVoyage(s, 'naboo', getTravelCost(s,'naboo',c), 'shadow_run', c, () => 0.01);
  assert.ok(jump.triggeredEncounter);
  assert.equal(passport(jump.state, c).length, 1);
  assert.equal(writePostcard(jump.state, 'coruscant', 1), jump.state);
  const view = getActiveHyperspaceEncounterView(jump.state, c)!;
  const landed = resolveHyperspaceEncounter(jump.state, view.choices[0].ticket, c, () => 0.9);
  assert.ok(landed.success);
  assert.equal(passport(landed.state, c).length, 2);
  assert.equal(
    landed.state.expansionState?.travelHistory?.filter((x) => x.planetId === 'naboo').length,
    1,
  );
});
