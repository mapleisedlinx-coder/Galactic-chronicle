import assert from 'node:assert/strict';
import test from 'node:test';
import {
  MAX_CHILDREN,
  adoptFoundling,
  countBiologicalBirthsInYear,
  createCharacter,
  getAnnualBirthQuotaStatus,
  getSpeciesBirthProfile,
  haveChildWithPartner,
} from './engine';
import { BASE_CATALOG } from './catalog';
import { buildCatalogForEra } from './testCatalog';
import type { CharacterState, RelationshipRecord } from './types';

function makeAdultParentWithPartner(
  speciesId: string,
  partnerSpecies: string,
  partnerSpeciesId?: string
): { state: CharacterState; partnerId: string; catalog: ReturnType<typeof buildCatalogForEra> } {
  const era =
    BASE_CATALOG.eras.find((e) => e.speciesPool.some((s) => s.id === speciesId)) ??
    BASE_CATALOG.eras[0];
  const catalog = buildCatalogForEra(era.id);
  const base = createCharacter(
    catalog,
    {
      name: 'Kael Voss',
      eraId: era.id,
      speciesId,
      homeworld: 'Coruscant',
      gender: 'male',
      startingAge: 26,
    },
    () => 0.45
  );

  const partnerId = 'partner_test_1';
  const partner: RelationshipRecord = {
    id: partnerId,
    name: 'Lyra Sol',
    role: 'Spouse',
    species: partnerSpecies,
    speciesId: partnerSpeciesId,
    gender: 'female',
    affinity: 92,
    married: true,
    age: 26,
    alive: true,
    currentPlanetId: base.currentPlanetId,
    currentHomeworld: base.homeworld,
  };

  return {
    partnerId,
    catalog,
    state: {
      ...base,
      credits: 5000,
      actionsRemaining: 10,
      maxActionsPerYear: 10,
      relationships: [...base.relationships, partner],
    },
  };
}

test('human couples are limited to 1 biological birth per year and reset on next year', () => {
  const { state, partnerId, catalog } = makeAdultParentWithPartner('human', 'Human', 'human');

  const quotaBefore = getAnnualBirthQuotaStatus(state, state.relationships.find((r) => r.id === partnerId));
  assert.equal(quotaBefore.maxBirthsPerYear, 1);
  assert.equal(quotaBefore.birthsUsed, 0);
  assert.equal(quotaBefore.remaining, 1);
  assert.equal(quotaBefore.canGiveBirth, true);

  const first = haveChildWithPartner(state, partnerId, catalog, undefined, () => 0.5);
  assert.equal(first.success, true);
  assert.equal(first.isTwins, false);
  assert.equal(first.children?.length, 1);
  assert.equal(countBiologicalBirthsInYear(first.state), 1);

  const apAfterFirst = first.state.actionsRemaining;
  const secondSameYear = haveChildWithPartner(first.state, partnerId, catalog, undefined, () => 0.5);
  assert.equal(secondSameYear.success, false);
  assert.match(secondSameYear.message, /Annual birth limit reached \(1\/1 this year\)/i);
  assert.equal(secondSameYear.state.actionsRemaining, apAfterFirst, 'blocked birth should not spend AP');

  const nextYearState: CharacterState = {
    ...first.state,
    currentYear: first.state.currentYear + 1,
    age: first.state.age + 1,
  };
  const nextYearBirth = haveChildWithPartner(nextYearState, partnerId, catalog, undefined, () => 0.5);
  assert.equal(nextYearBirth.success, true);
  assert.equal(countBiologicalBirthsInYear(nextYearBirth.state), 1);
});

test('multi-brood species (Rodian, Mon Calamari, Nautolan, Bothan) allow up to 2 biological births per year', () => {
  for (const speciesId of ['rodian', 'mon_calamari', 'nautolan', 'bothan'] as const) {
    const profile = getSpeciesBirthProfile(speciesId);
    assert.equal(profile.maxBirthsPerYear, 2, `${speciesId} should allow 2 births/year`);
    assert.ok(profile.twinChance >= 0.12, `${speciesId} should have elevated twin chance`);
  }

  const { state, partnerId, catalog } = makeAdultParentWithPartner('rodian', 'Rodian', 'rodian');
  const first = haveChildWithPartner(state, partnerId, catalog, undefined, () => 0.5);
  assert.equal(first.success, true);
  assert.equal(countBiologicalBirthsInYear(first.state), 1);

  const second = haveChildWithPartner(first.state, partnerId, catalog, undefined, () => 0.5);
  assert.equal(second.success, true);
  assert.equal(countBiologicalBirthsInYear(second.state), 2);

  const apBeforeThird = second.state.actionsRemaining;
  const thirdSameYear = haveChildWithPartner(second.state, partnerId, catalog, undefined, () => 0.5);
  assert.equal(thirdSameYear.success, false);
  assert.match(thirdSameYear.message, /Annual birth limit reached \(2\/2 this year\)/i);
  assert.equal(thirdSameYear.state.actionsRemaining, apBeforeThird);
});

test('droids cannot have biological children without spending AP, while adoption remains available', () => {
  const { state, partnerId, catalog } = makeAdultParentWithPartner('droid', 'Human', 'human');
  const apBefore = state.actionsRemaining;
  const bioAttempt = haveChildWithPartner(state, partnerId, catalog, undefined, () => 0.5);
  assert.equal(bioAttempt.success, false);
  assert.match(bioAttempt.message, /cannot have biological children/i);
  assert.equal(bioAttempt.state.actionsRemaining, apBefore);

  const adoptAttempt = adoptFoundling(state, catalog, undefined, () => 0.5);
  assert.equal(adoptAttempt.success, true);
  assert.equal(adoptAttempt.child?.role, 'Adopted Child');
});

test('mixed-species couples resolve combined annual birth limit and averaged twin chance', () => {
  const humanRodian = getSpeciesBirthProfile('human', 'Rodian');
  assert.equal(humanRodian.maxBirthsPerYear, 2);
  assert.equal(humanRodian.twinChance, 0.1);

  const humanChiss = getSpeciesBirthProfile('human', 'Chiss');
  assert.equal(humanChiss.maxBirthsPerYear, 1);
  assert.equal(humanChiss.twinChance, 0.055);

  const humanDroid = getSpeciesBirthProfile('human', 'Sentient Droid');
  assert.equal(humanDroid.maxBirthsPerYear, 0);
  assert.equal(humanDroid.twinChance, 0);
});

test('twins roll produces two linked children with distinct names and counts as 1 birth event', () => {
  const { state, partnerId, catalog } = makeAdultParentWithPartner('human', 'Human', 'human');

  // Constant 0.01 is below human twinChance (0.06) and also stress-tests unique naming under constant RNG.
  const res = haveChildWithPartner(state, partnerId, catalog, undefined, () => 0.01);
  assert.equal(res.success, true);
  assert.equal(res.isTwins, true);
  assert.equal(res.children?.length, 2);

  const [twinA, twinB] = res.children!;
  assert.notEqual(twinA.id, twinB.id);
  assert.notEqual(twinA.name, twinB.name, 'twins must always have distinct names');
  assert.equal(twinA.isTwin, true);
  assert.equal(twinB.isTwin, true);
  assert.ok(twinA.twinGroupId && twinA.twinGroupId === twinB.twinGroupId);
  assert.equal(twinA.birthYear, state.currentYear);
  assert.equal(twinB.birthYear, state.currentYear);
  assert.match(res.message, /^Twins!/);
  assert.match(res.state.chronicle[0]?.title ?? '', /^Twins Born on /);

  // Twin delivery counts as 1 biological birth event for the year.
  assert.equal(countBiologicalBirthsInYear(res.state), 1);

  // Human reaches 1/1 for the year after twins.
  const second = haveChildWithPartner(res.state, partnerId, catalog, undefined, () => 0.5);
  assert.equal(second.success, false);
  assert.match(second.message, /1\/1 this year/);

  // Rodian twin delivery uses 1/2 for the year, leaving 1 birth remaining.
  const rodianSetup = makeAdultParentWithPartner('rodian', 'Rodian', 'rodian');
  const rodianTwins = haveChildWithPartner(
    rodianSetup.state,
    rodianSetup.partnerId,
    rodianSetup.catalog,
    undefined,
    () => 0.01
  );
  assert.equal(rodianTwins.success, true);
  assert.equal(rodianTwins.isTwins, true);
  assert.equal(countBiologicalBirthsInYear(rodianTwins.state), 1);
  const rodianQuota = getAnnualBirthQuotaStatus(
    rodianTwins.state,
    rodianTwins.state.relationships.find((r) => r.id === rodianSetup.partnerId)
  );
  assert.equal(rodianQuota.remaining, 1);
});

test('twins do not overflow MAX_CHILDREN when only 1 household slot remains', () => {
  const { state, partnerId, catalog } = makeAdultParentWithPartner('human', 'Human', 'human');
  const fivePriorChildren: RelationshipRecord[] = Array.from({ length: MAX_CHILDREN - 1 }, (_, i) => ({
    id: `prior_child_${i}`,
    name: `Prior${i} Voss`,
    role: 'Child',
    species: 'Human',
    speciesId: 'human',
    affinity: 85,
    isChild: true,
    age: 5 + i,
    birthYear: state.currentYear - (5 + i),
  }));

  const almostFullState: CharacterState = {
    ...state,
    relationships: [...state.relationships, ...fivePriorChildren],
  };

  const res = haveChildWithPartner(almostFullState, partnerId, catalog, undefined, () => 0.01);
  assert.equal(res.success, true);
  assert.equal(res.isTwins, false, 'should fall back to singleton when only 1 child slot remains');
  assert.equal(res.children?.length, 1);
  const totalChildren = res.state.relationships.filter((r) => r.isChild).length;
  assert.equal(totalChildren, MAX_CHILDREN);
});

test('adopting a foundling does not consume or get blocked by the biological birth quota', () => {
  const { state, partnerId, catalog } = makeAdultParentWithPartner('human', 'Human', 'human');
  const adopted = adoptFoundling(state, catalog, undefined, () => 0.5);
  assert.equal(adopted.success, true);
  assert.equal(countBiologicalBirthsInYear(adopted.state), 0);

  const bio = haveChildWithPartner(adopted.state, partnerId, catalog, undefined, () => 0.5);
  assert.equal(bio.success, true);
  assert.equal(countBiologicalBirthsInYear(bio.state), 1);

  const adoptedAfterBio = adoptFoundling(bio.state, catalog, undefined, () => 0.5);
  assert.equal(adoptedAfterBio.success, true);
  assert.equal(countBiologicalBirthsInYear(adoptedAfterBio.state), 1);
});
