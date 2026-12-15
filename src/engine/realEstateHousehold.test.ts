import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { BASE_CATALOG } from './catalog';
import { createCharacter } from './engine';
import {
  buyOrLeaseProperty,
  ensureRealEstateState,
  getPropertyAnnualYieldAndBonuses,
  hostHouseholdActivity,
  installHomeFurnishing,
  sellOrTerminateProperty,
  setPrimaryResidence,
  tickAnnualRealEstate,
  togglePropertyRentalMode,
  toggleRealEstateSteward,
} from './realEstateHousehold';

function makeAdult(credits = 50000) {
  const base = createCharacter(
    BASE_CATALOG,
    {
      name: 'Kaelen Home',
      eraId: 'clone_wars',
      speciesId: 'human',
      homeworld: 'Corellia',
      factionId: 'galactic_republic',
      startingAge: 24,
      forceSensitive: true,
    },
    () => 0.5
  );
  return { ...base, credits, actionsRemaining: 3 };
}

describe('realEstateHousehold engine', () => {
  it('migrates legacy housingTierId into a leased property without losing state', () => {
    const legacy = { ...makeAdult(), housingTierId: 'core_spire' as const };
    const re = ensureRealEstateState(legacy);
    assert.equal(re.properties.length, 1);
    assert.equal(re.properties[0].ownership, 'leased');
    assert.equal(re.primaryPropertyId, re.properties[0].id);
  });

  it('buys properties, switches primary residence, toggles tenant rental, installs furnishings, and collects annual rent', () => {
    let state = makeAdult(100000);
    const buy1 = buyOrLeaseProperty(state, 'moisture_homestead', 'owned');
    assert.equal(buy1.success, true);
    state = buy1.state;
    const prop1Id = state.realEstate!.properties[0].id;
    assert.equal(state.realEstate!.primaryPropertyId, prop1Id);

    const buy2 = buyOrLeaseProperty(state, 'sector_sky_apartment', 'owned');
    assert.equal(buy2.success, true);
    state = buy2.state;
    const prop2Id = state.realEstate!.properties[1].id;
    assert.equal(state.realEstate!.properties[1].mode, 'rental');

    const furnRes = installHomeFurnishing(state, prop2Id, 'cantina_bar');
    assert.equal(furnRes.success, true);
    state = furnRes.state;

    const yieldInfo = getPropertyAnnualYieldAndBonuses(state);
    assert.ok(yieldInfo.netAnnualRent > 0);

    const beforeCredits = state.credits;
    state = toggleRealEstateSteward(state);
    state = tickAnnualRealEstate(state, () => 0.5);
    assert.ok(state.credits > beforeCredits);
    assert.ok((state.realEstate?.totalRentCollected ?? 0) > 0);

    const setPrim = setPrimaryResidence(state, prop2Id);
    assert.equal(setPrim.success, true);
    assert.equal(setPrim.state.realEstate?.primaryPropertyId, prop2Id);

    const toggleRent = togglePropertyRentalMode(setPrim.state, prop2Id);
    assert.equal(toggleRent.success, true);

    const sellRes = sellOrTerminateProperty(toggleRent.state, prop1Id);
    assert.equal(sellRes.success, true);
    assert.equal(sellRes.state.realEstate?.properties.length, 1);
  });

  it('hosts household dinners and repairs home condition', () => {
    let state = makeAdult(30000);
    const bought = buyOrLeaseProperty(state, 'outer_rim_hab_unit', 'owned');
    state = bought.state;
    state.realEstate!.properties[0].condition = 60;

    const res = hostHouseholdActivity(state, 'chore_day');
    assert.equal(res.success, true);
    assert.ok(res.state.realEstate!.properties[0].condition > 60);
    assert.equal(res.state.actionsRemaining, 2);

    const second = hostHouseholdActivity(res.state, 'shared_dinner');
    assert.equal(second.success, false);
  });
});
