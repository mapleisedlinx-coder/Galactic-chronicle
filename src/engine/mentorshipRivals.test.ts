import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { BASE_CATALOG } from './catalog';
import { createCharacter } from './engine';
import {
  attemptMasterTrialStage,
  dispatchApprenticeJointMission,
  executeRivalChapterStep,
  getNextMasterTrial,
  setApprenticeDoctrine,
} from './mentorshipRivals';
import { getEraAccurateMasterCandidates, recruitApprentice, seekMaster } from './sandboxFeatures';

function makeSeasonedHero() {
  const base = createCharacter(
    BASE_CATALOG,
    {
      name: 'Vex Solis',
      eraId: 'clone_wars',
      speciesId: 'human',
      homeworld: 'Coruscant',
      factionId: 'galactic_republic',
      startingAge: 26,
      forceSensitive: true,
    },
    () => 0.5
  );
  return {
    ...base,
    credits: 40000,
    actionsRemaining: 4,
    stats: {
      health: 90,
      morale: 80,
      intellect: 75,
      combat: 78,
      charisma: 76,
    },
  };
}

describe('mentorshipRivals engine', () => {
  it('advances multi-stage Master Trials and unlocks signature maneuvers', () => {
    let state = makeSeasonedHero();
    const candidate = getEraAccurateMasterCandidates(state.eraId)[0];
    assert.ok(candidate);

    const joinRes = seekMaster(state, candidate.id);
    assert.equal(joinRes.success, true);
    state = joinRes.state;

    const nextTrial = getNextMasterTrial(state);
    assert.equal(nextTrial?.stage, 1);

    const trialRes = attemptMasterTrialStage(state);
    assert.equal(trialRes.success, true);
    assert.equal(trialRes.state.mentorship?.masterStage, 1);
    assert.ok((trialRes.state.mentorship?.unlockedManeuvers?.length ?? 0) >= 1);
  });

  it('sets apprentice doctrine and completes joint missions toward graduation', () => {
    let state = makeSeasonedHero();
    const rec = recruitApprentice(state, 'combat', () => 0.2);
    assert.equal(rec.success, true);
    state = rec.state;

    const docRes = setApprenticeDoctrine(state, 'diplomatic');
    assert.equal(docRes.success, true);
    state = docRes.state;
    assert.equal(state.mentorship?.apprenticeDoctrine, 'diplomatic');

    const miss = dispatchApprenticeJointMission(state, 'escort_convoy', () => 0.3);
    assert.equal(miss.success, true);
    assert.equal(miss.state.mentorship?.apprenticeMissionsDone, 1);
    assert.ok((miss.state.mentorship?.apprentice?.skill ?? 0) > (state.mentorship?.apprentice?.skill ?? 0));
  });

  it('progresses 4-chapter rival arcs and resolves truces or final reckonings', () => {
    let state = makeSeasonedHero();
    state = {
      ...state,
      rivals: [
        {
          id: 'riv_test_1',
          name: 'Cade Kryze',
          title: 'Bounty Tracker',
          species: 'Human',
          factionId: 'bounty_hunters_guild',
          kind: 'bounty_hunter',
          threatLevel: 45,
          bountyAmount: 4000,
          status: 'active',
          spawnYear: state.currentYear,
          lastEncounterYear: state.currentYear,
          reason: 'Crossed paths on Nar Shaddaa.',
          chapter: 1,
          grudgeScore: 20,
        },
      ],
    };

    const step1 = executeRivalChapterStep(state, 'riv_test_1', 'counter_sabotage', () => 0.8);
    assert.equal(step1.success, true);
    assert.equal(step1.state.rivals?.[0].chapter, 2);

    const truce = executeRivalChapterStep(step1.state, 'riv_test_1', 'broker_truce', () => 0.5);
    assert.equal(truce.success, true);
    assert.equal(truce.state.rivals?.[0].status, 'allied');
    assert.equal(truce.state.rivals?.[0].resolvedOutcome, 'truce');
  });
});
