import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DYNASTY_ROLE_META,
  applyLivingArcPostChoice,
  appointAdultChildToDynastyRole,
  evaluateLivingArcEvent,
  tickDynastyRolesOnAgeUp,
} from './simulation/livingArcs';
import { getTrackTenureAndMeritTargets } from './simulation/promotionTracks';
import { createCharacter } from './engine';
import { BASE_CATALOG } from './catalog';
import { buildCatalogForEra } from './testCatalog';
import { getPlayableChildren } from './enginePrimitives';
import type { CharacterState, JobData } from './types';

const ERA = BASE_CATALOG.eras[0];
const CAT = buildCatalogForEra(ERA.id);

function makeChar(overrides: Partial<CharacterState> = {}): CharacterState {
  const base = createCharacter(
    CAT,
    {
      name: 'Aria Korr',
      eraId: ERA.id,
      speciesId: ERA.speciesPool[0].id,
      factionId: ERA.defaultFactionId,
      startingAge: 0,
      sandboxRules: { difficulty: 'standard', startingAge: 0 },
    },
    () => 0.4
  );
  return { ...base, ...overrides };
}

describe('livingArcs (BitLife-surpassing family, career, medical, and dynasty systems)', () => {
  it('supports organic romance -> marriage -> child -> heir playability flow', () => {
    const single = makeChar({ age: 24, credits: 5000 });
    const meetEv = evaluateLivingArcEvent(single, CAT, () => 0.05);
    assert.ok(meetEv && meetEv.id.startsWith('arc_romance_meet__'));

    const dating = applyLivingArcPostChoice(single, meetEv.id, 'arc_romance_accept');
    const partner = dating.relationships.find((r) => r.role === 'Partner');
    assert.ok(partner);

    const marryEv = evaluateLivingArcEvent({ ...dating, age: 26 }, CAT, () => 0.05);
    assert.ok(marryEv && marryEv.id.startsWith('arc_marriage_propose__'));

    const married = applyLivingArcPostChoice({ ...dating, age: 26 }, marryEv.id, 'arc_marriage_yes');
    const spouse = married.relationships.find((r) => r.role === 'Spouse');
    assert.ok(spouse && spouse.married === true);

    const childEv = evaluateLivingArcEvent({ ...married, age: 28 }, CAT, () => 0.05);
    assert.ok(childEv && childEv.id.startsWith('arc_family_child__'));

    const parent = applyLivingArcPostChoice({ ...married, age: 28 }, childEv.id, 'arc_child_welcome');
    const kids = getPlayableChildren(parent);
    assert.equal(kids.length, 1);
    assert.equal(kids[0].isChild, true);
  });

  it('handles amicable divorce with consistent 35% credit settlement and strained spouse reconciliation', () => {
    const strained = makeChar({
      age: 35,
      credits: 10000,
      relationships: [
        { id: 'sp1', name: 'Dax Vex', role: 'Spouse', species: 'Human', affinity: 28, age: 34, alive: true, married: true },
      ],
    });
    const ev = evaluateLivingArcEvent(strained, CAT, () => 0.05);
    assert.ok(ev && ev.id.startsWith('arc_divorce__'));

    const divorced = applyLivingArcPostChoice(strained, ev.id, 'arc_divorce_split');
    assert.equal(divorced.credits, 6500);
    assert.equal(divorced.relationships[0].role, 'Former Spouse');

    const reconciled = applyLivingArcPostChoice(strained, ev.id, 'arc_divorce_reconcile');
    assert.ok(reconciled.relationships[0].affinity > strained.relationships[0].affinity);
  });

  it('triggers medbay escalation for untreated illnesses and cures them cleanly', () => {
    const sick = makeChar({
      age: 42,
      deepLife: {
        ...makeChar().deepLife!,
        activeIllnesses: [
          { id: 'krytos_fever', name: 'Krytos Strain Fever', severity: 'severe', contractedYear: -1, yearsActive: 2 },
        ],
        curedIllnessCount: 0,
        stress: 40,
      },
    });
    const medEv = evaluateLivingArcEvent(sick, CAT, () => 0.05);
    assert.ok(medEv && medEv.id.startsWith('arc_medbay_'));

    const cured = applyLivingArcPostChoice(sick, medEv.id, 'arc_med_full_bacta');
    assert.equal(cured.deepLife?.activeIllnesses.length, 0);
    assert.equal(cured.deepLife?.curedIllnessCount, 1);
  });

  it('appoints adult children to dynasty roles that grant annual credits and standing', () => {
    const base = makeChar({
      age: 50,
      credits: 5000,
      factionRep: { [ERA.defaultFactionId]: 20 },
      relationships: [
        { id: 'kid1', name: 'Jett Korr', role: 'Child', species: 'Human', affinity: 88, age: 22, alive: true, isChild: true },
      ],
    });
    const appt = appointAdultChildToDynastyRole(base, 'kid1', 'business_partner');
    assert.equal(appt.success, true);
    const ticked = tickDynastyRolesOnAgeUp(appt.state);
    assert.equal(ticked.credits, 5000 + DYNASTY_ROLE_META.business_partner.annualCredits);

    const aide = appointAdultChildToDynastyRole(base, 'kid1', 'political_aide');
    const aideTicked = tickDynastyRolesOnAgeUp(aide.state);
    assert.equal(
      aideTicked.factionRep[ERA.defaultFactionId],
      20 + DYNASTY_ROLE_META.political_aide.annualRep
    );
  });

  it('boosts career merit on defining moments and rewards degrees on upper promotion tiers', () => {
    const s = makeChar({ age: 30, promotionMerit: 20 });
    const boosted = applyLivingArcPostChoice(s, 'arc_career_moment_mil_100', 'arc_cm_mil_strike');
    assert.equal(boosted.promotionMerit, 34);

    const makeJob = (tier: number): JobData => ({
      id: `j_${tier}`,
      title: `Tier ${tier}`,
      rankLabel: `Tier ${tier}`,
      promotionPath: { nextJobId: null, yearsRequired: 1 },
      annualStatGrowth: {},
      faction: s.factionId,
      era: [s.eraId],
      rankTier: tier,
      salary: 15000,
      description: '',
      requirements: { minAge: 18, minStats: {}, force: { requiredSensitive: false } },
      riskLevel: { level: 'low', annualInjuryChance: 0.02, annualFatalityChance: 0.002, notes: '' },
    });
    const noDeg = getTrackTenureAndMeritTargets('military', 16, makeJob(15), makeJob(16), {
      ...s,
      completedEducationIds: [],
    });
    const twoDeg = getTrackTenureAndMeritTargets('military', 16, makeJob(15), makeJob(16), {
      ...s,
      completedEducationIds: ['deg1', 'deg2'],
    });
    assert.ok(twoDeg.tierTenureFloor < noDeg.tierTenureFloor);
    assert.ok(twoDeg.baseRequiredMerit < noDeg.baseRequiredMerit);
  });
});
