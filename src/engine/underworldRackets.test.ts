import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { BASE_CATALOG } from './catalog';
import { createCharacter } from './engine';
import {
  interactCantinaLife,
  openSyndicateRacket,
  operateSyndicateRacket,
  tickAnnualRacketsAndCantina,
  upgradeSyndicateRacket,
} from './underworldRackets';

function makeScoundrel() {
  const base = createCharacter(
    BASE_CATALOG,
    {
      name: 'Dash Rendaro',
      eraId: 'age_of_rebellion',
      speciesId: 'human',
      homeworld: 'Corellia',
      factionId: 'hutt_cartel',
      startingAge: 23,
    },
    () => 0.5
  );
  return { ...base, credits: 35000, actionsRemaining: 3 };
}

describe('underworldRackets & Cantina Life engine', () => {
  it('opens, upgrades, skims, cools, and ticks annual revenue for syndicate rackets', () => {
    let state = makeScoundrel();
    const openRes = openSyndicateRacket(state, 'cantina_skim');
    assert.equal(openRes.success, true);
    state = openRes.state;
    const rackId = state.underworldCantina!.rackets[0].id;

    const upgRes = upgradeSyndicateRacket(state, rackId);
    assert.equal(upgRes.success, true);
    state = upgRes.state;
    assert.equal(state.underworldCantina!.rackets[0].tier, 2);

    const beforeTickCredits = state.credits;
    state = tickAnnualRacketsAndCantina(state, () => 0.9);
    assert.ok(state.credits > beforeTickCredits);
    assert.ok((state.underworldCantina?.totalRacketRevenue ?? 0) > 0);

    // Move year forward to allow fresh manual op
    state = { ...state, currentYear: state.currentYear + 1 };
    const skimRes = operateSyndicateRacket(state, rackId, 'skim_profit', () => 0.5);
    assert.equal(skimRes.success, true);
    assert.ok(skimRes.state.credits > state.credits);

    state = { ...skimRes.state, currentYear: skimRes.state.currentYear + 1 };
    const coolRes = operateSyndicateRacket(state, rackId, 'lay_low', () => 0.5);
    assert.equal(coolRes.success, true);
    assert.ok(
      coolRes.state.underworldCantina!.rackets[0].heatLevel <
        state.underworldCantina!.rackets[0].heatLevel
    );
  });

  it('supports cantina rounds, rumor lead claims, bonding regulars, and stage sets', () => {
    let state = makeScoundrel();
    const round = interactCantinaLife(state, 'buy_round', undefined, () => 0.1);
    assert.equal(round.success, true);
    state = round.state;
    const leadId = state.underworldCantina!.activeRumors[0].id;

    const claim = interactCantinaLife(state, 'claim_rumor', leadId);
    assert.equal(claim.success, true);
    state = claim.state;
    assert.equal(state.underworldCantina!.activeRumors[0].claimed, true);

    const bond = interactCantinaLife(state, 'bond_regular', 'bith_sax');
    assert.equal(bond.success, true);
    state = bond.state;
    assert.ok(state.underworldCantina!.bondedRegularIds.includes('bith_sax'));

    state = { ...state, currentYear: state.currentYear + 1 };
    const gig = interactCantinaLife(state, 'stage_set');
    assert.equal(gig.success, true);
    assert.equal(gig.state.underworldCantina!.stageStreak, 1);
  });
});
