import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { BASE_CATALOG } from './catalog';
import { ageUpYear, createCharacter } from './engine';
import {
  completeYouthRiteOfPassage,
  ensureYouthJourneyState,
  getAvailableCapersForState,
  getYouthStageForAge,
  joinYouthClub,
  resolveYouthCaperChoice,
  resolveYouthReflexDrill,
  selectYouthFirstKeepsake,
} from './youthEngine';

describe('youthEngine (Ages 0-16 childhood overhaul)', () => {
  it('resolves all four growth stages cleanly across ages 0-16', () => {
    assert.equal(getYouthStageForAge(0).id, 'cradle');
    assert.equal(getYouthStageForAge(3).id, 'cradle');
    assert.equal(getYouthStageForAge(4).id, 'youngling');
    assert.equal(getYouthStageForAge(10).id, 'padawan_crew');
    assert.equal(getYouthStageForAge(15).id, 'coming_of_age');
  });

  it('lets kids pick a first keepsake, join a youth club, and earn annual club growth on ageUpYear', () => {
    let child = createCharacter(BASE_CATALOG, {
      name: 'Ezra-Style Kid',
      eraId: 'reign_of_empire',
      speciesId: 'human',
      factionId: 'independent',
      startingAge: 0,
    });

    const keepRes = selectYouthFirstKeepsake(child, 'droid_motivator');
    assert.equal(keepRes.success, true);
    assert.equal(ensureYouthJourneyState(keepRes.state).firstKeepsakeId, 'droid_motivator');
    assert.ok(keepRes.state.credits >= child.credits + 120);

    // Prevent picking a second first keepsake
    const dupRes = selectYouthFirstKeepsake(keepRes.state, 'mini_starfighter');
    assert.equal(dupRes.success, false);

    // Join a Youth Crew at age 8 and verify annual credits + stats apply on ageUpYear
    const age8 = { ...keepRes.state, age: 8 };
    const clubRes = joinYouthClub(age8, 'junkyard_builders');
    assert.equal(clubRes.success, true);
    const creditsBefore = clubRes.state.credits;
    const aged = ageUpYear(clubRes.state, BASE_CATALOG, () => 0.5);
    assert.equal(aged.age, 9);
    assert.ok(aged.credits >= creditsBefore + 220, 'Youth club grants annual pocket credits');
  });

  it('resolves multi-choice capers, adds childhood friends to relationships, and awards reflex drills', () => {
    let kid = createCharacter(BASE_CATALOG, {
      name: 'Kira Solis',
      eraId: 'clone_wars',
      speciesId: 'togruta',
      factionId: 'independent',
      startingAge: 5,
    });
    kid = { ...kid, age: 5 };

    const capers = getAvailableCapersForState(kid);
    assert.ok(capers.length >= 1);

    // Resolve scrapyard fort choice to make a Childhood Best Friend
    const caperRes = resolveYouthCaperChoice(kid, 'youngling_scrapyard', 'play_fort', () => 0.4);
    assert.equal(caperRes.success, true);
    assert.ok(
      caperRes.state.relationships.some((r) => r.role === 'Childhood Best Friend'),
      'Childhood Best Friend added to real relationships'
    );

    // Second caper in same age blocked until aging up
    const blocked = resolveYouthCaperChoice(caperRes.state, 'youngling_dejarik_match', 'team_up');
    assert.equal(blocked.success, false);

    // Perfect Gold Reflex Drill at center (0.50)
    const drillRes = resolveYouthReflexDrill(caperRes.state, 0.5);
    assert.equal(drillRes.success, true);
    assert.equal(ensureYouthJourneyState(drillRes.state).drillBestTier, 'gold');
    assert.equal(ensureYouthJourneyState(drillRes.state).drillWins, 1);
  });

  it('unlocks Coming-of-Age Rite of Passage at age 15-16 with permanent title, treasure, and bonus credits', () => {
    let teen = createCharacter(BASE_CATALOG, {
      name: 'Jace Ordo',
      eraId: 'old_republic',
      speciesId: 'human',
      factionId: 'independent',
      startingAge: 15,
    });
    teen = { ...teen, age: 15 };

    const riteRes = completeYouthRiteOfPassage(teen, 'solo_freighter_run');
    assert.equal(riteRes.success, true);
    const journey = ensureYouthJourneyState(riteRes.state);
    assert.equal(journey.riteCompletedId, 'solo_freighter_run');
    assert.equal(journey.riteBadgeTitle, 'Born Star-Pilot');
    assert.ok(journey.treasures.includes('Solo Wings Flight Patch'));
    assert.ok(riteRes.state.credits >= teen.credits + 1400);
  });
});
