import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { BASE_CATALOG } from './catalog';
import { createCharacter } from './engine';
import {
  assignCrewDutyStation,
  getShipDeckOperationalBonuses,
  getShipRoomTier,
  launchShipErrand,
  tickAnnualShipOperations,
  upgradeShipRoom,
} from './shipInteriorEngine';

import type { CharacterState } from './types';

function makeCaptain(): CharacterState {
  const base = createCharacter(
    BASE_CATALOG,
    {
      name: 'Hera Capt',
      eraId: 'age_of_rebellion',
      speciesId: 'twilek',
      homeworld: 'Ryloth',
      factionId: 'rebel_alliance',
      startingAge: 25,
    },
    () => 0.5
  );
  return {
    ...base,
    credits: 45000,
    actionsRemaining: 3,
    ownedStarshipIds: ['yt1300_freighter'],
    shipCrew: [
      {
        id: 'crew_eng_1',
        name: 'Chopper MkII',
        role: 'Astromech Engineer',
        species: 'Droid',
        hiredYear: base.currentYear,
        annualUpkeep: 200,
        bonusType: 'intellect_check' as const,
        bonusValue: 5,
        summary: 'Tinkers reactors',
      },
    ],
  };
}

describe('shipInteriorEngine upgrades, stations, and errands', () => {
  it('upgrades deck rooms, assigns crew duty stations, launches ship errands, and ticks passive bonuses', () => {
    let state = makeCaptain();
    const upg = upgradeShipRoom(state, 'cockpit');
    assert.equal(upg.success, true);
    state = upg.state;
    assert.equal(getShipRoomTier(state, 'cockpit'), 2);

    const assign = assignCrewDutyStation(state, 'chief_engineer', 'crew:crew_eng_1');
    assert.equal(assign.success, true);
    state = assign.state;

    const bonuses = getShipDeckOperationalBonuses(state);
    assert.ok(bonuses.errandYieldMult > 1);
    assert.ok(bonuses.errandSafetyBonus > 0);
    assert.equal(bonuses.staffedStationCount, 1);

    const beforeCredits = state.credits;
    const err = launchShipErrand(state, 'salvage_sweep', () => 0.9);
    assert.equal(err.success, true);
    assert.ok(err.state.credits > beforeCredits);
    assert.equal(err.state.shipInterior?.errandsCompleted, 1);

    const medUpg = upgradeShipRoom(err.state, 'medbay');
    assert.equal(medUpg.success, true);
    const ticked = tickAnnualShipOperations({
      ...medUpg.state,
      stats: { ...medUpg.state.stats, health: 70 },
    });
    assert.ok(ticked.stats.health > 70);
  });
});
