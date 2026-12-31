import {doCareerOperation,withFixtureTenure} from '../testing/careerProofFixture';
import test from 'node:test';
import assert from 'node:assert/strict';
import { BASE_CATALOG } from './catalog';
import { buildCatalogForEra, makeSeededRng } from './testCatalog';
import {
  applyForJob, checkEventChoiceAvailable, checkJobEligibility, createCharacter, getBusinessTierFromJobId,
  getJobById, getJobsForEra, resolveEventChoice, travelToPlanet,
} from './engine';
import { applyLivingPulsePostChoice, evaluateOrganicCareerEvent, tickLivingCastYear } from './simulation/livingPulse';
import { registeredResidenceId } from './settlements/model';
import type { EventData } from './types';

test('Fresh recruiters offer only currently eligible real jobs across all eras, never an imagined employer for a sole founder', () => {
  let offers = 0;
  for (const era of BASE_CATALOG.eras) {
    const catalog = buildCatalogForEra(era.id);
    for (let seed = 0; seed < 10; seed++) {
      const state = createCharacter(catalog, {
        name: 'Recruit Audit', eraId: era.id, speciesId: 'human', startingAge: 18,
        sandboxRules: { difficulty: 'standard', startingAge: 18 },
      }, makeSeededRng(9000 + seed));
      for (let n = 0; n < 12; n++) {
        const event = evaluateOrganicCareerEvent(state, catalog, () => n === 0 ? 0.01 : n / 34);
        if (!event) continue;
        offers++;
        const target = getJobById(catalog, decodeURIComponent(event.id.split('__')[1]));
        assert.ok(target, event.id);
        assert.equal(getBusinessTierFromJobId(target.id), 0, 'Entrepreneurship is not a recruiter offer');
        assert.equal(checkJobEligibility(state, target, catalog).eligible, true, event.id);
        assert.equal(checkEventChoiceAvailable(state, event.choices[0], catalog, event).eligible, true);
        const accepted = applyLivingPulsePostChoice(state, event.id, 'lp_entry_accept', true, catalog, () => 0.5);
        assert.equal(accepted.currentJobId, target.id, event.id);
      }
    }
  }
  assert.ok(offers >= 1000, `Expected broad recruiter coverage, got ${offers}`);
  console.log(`Recruiter friction audit: ${offers} eligible offers across 15 eras.`);
});

test('A recruiter cannot grant a Tier 2 / wrong-planet job and signing reward through direct event resolution', () => {
  const era = BASE_CATALOG.eras.find(e => e.id === 'dawn_of_jedi')!;
  const catalog = buildCatalogForEra(era.id);
  const state = createCharacter(catalog, {
    name: 'Recruit Gate', eraId: era.id, speciesId: 'human', homeworld: 'Onderon',
    startingAge: 18, sandboxRules: { difficulty: 'standard', startingAge: 18 },
  }, makeSeededRng(9000));
  const blocked = getJobsForEra(catalog, era.id).find(j => j.rankTier === 2 && !checkJobEligibility(state, j, catalog).eligible)!;
  assert.ok(blocked);
  const event: EventData = {
    id: `living_career_entry__${encodeURIComponent(blocked.id)}__${state.currentYear}`,
    title: 'Appointment', prompt: 'An ineligible recruiter offer.', category: 'career',
    min_age: 16, max_age: 65, weight: 1,
    choices: [
      { id: 'lp_entry_accept', label: 'Accept', effects: { credits: 800 } },
      { id: 'lp_entry_decline', label: 'Decline', effects: {} },
    ],
  };
  const pending = { ...state, pendingEventId: event.id, pendingProceduralEvent: event };
  assert.equal(checkEventChoiceAvailable(pending, event.choices[0], catalog, event).eligible, false);
  const denied = resolveEventChoice(pending, 'lp_entry_accept', catalog, () => { throw new Error('Locked offer consumed RNG'); });
  assert.equal(denied.success, false);
  assert.equal(denied.state, pending);
  assert.equal(applyLivingPulsePostChoice(pending, event.id, 'lp_entry_accept', true, catalog), pending);
  assert.equal(checkEventChoiceAvailable(pending, event.choices[1], catalog, event).eligible, true);
});

test('Sole founder has no invented supervisor, coworker or generic executive promotion; real HQ ownership is unchanged', () => {
  const era = BASE_CATALOG.eras.find(e => e.id === 'age_of_rebellion')!;
  const catalog = buildCatalogForEra(era.id);
  const state = createCharacter(catalog, {
    name: 'Solo Owner', eraId: era.id, speciesId: 'human', homeworld: 'Coruscant',
    startingAge: 18, sandboxRules: { difficulty: 'standard', startingAge: 18 },
  }, makeSeededRng(9551));
  const founder = getJobsForEra(catalog, era.id).find(j => getBusinessTierFromJobId(j.id) === 1)!;
  const result = applyForJob(state, founder.id, catalog);
  assert.equal(result.success, true);
  const owned = result.state;
  const cast = tickLivingCastYear(owned, catalog, () => 0.1);
  assert.ok(!cast.relationships.some(p => p.role === 'Boss' || p.role === 'Coworker'));
  assert.deepEqual(cast.businessEmpire, owned.businessEmpire);
  const mature = { ...owned, age: 28, yearsInCurrentJob: 6, promotionMerit: 100 };
  assert.equal(evaluateOrganicCareerEvent(mature, catalog, () => 0.05), null);
  const tier2 = getJobsForEra(catalog, era.id).find(j => getBusinessTierFromJobId(j.id) === 2)!;
  const eventId = `living_career_promo__${encodeURIComponent(tier2.id)}__${mature.currentYear}`;
  assert.equal(applyLivingPulsePostChoice(mature, eventId, 'lp_promo_accept', true, catalog), mature);
});

test('A paid visit remains an arrival, not a relocation, and freshly introduced people belong on the actual world', () => {
  const era = BASE_CATALOG.eras.find(e => e.id === 'age_of_rebellion')!;
  const catalog = buildCatalogForEra(era.id);
  const state = createCharacter(catalog, {
    name: 'Travelling Audit', eraId: era.id, speciesId: 'human', homeworld: 'Coruscant',
    startingAge: 18, sandboxRules: { difficulty: 'standard', startingAge: 18 },
  }, makeSeededRng(9551));
  const travel = travelToPlanet(state, 'naboo', catalog, () => 0.9);
  assert.equal(travel.success, true);
  assert.equal(travel.state.currentPlanetId, 'naboo');
  assert.equal(registeredResidenceId(travel.state), registeredResidenceId(state));
  assert.ok(travel.state.chronicle.some(entry => /Arrived on Naboo/.test(entry.title)));
  assert.ok(!travel.state.chronicle.some(entry => /Relocated to Naboo/.test(entry.title)));
  const adult = { ...travel.state, age: 25, relationships: [] };
  const cast = tickLivingCastYear(adult, catalog, () => 0.1);
  assert.ok(cast.relationships.length);
  const contact = cast.relationships.at(-1)!;
  assert.equal(contact.currentPlanetId, 'naboo');
  assert.equal(contact.currentHomeworld, 'Naboo');
  assert.ok(contact.loreBio?.includes('Naboo'));
});

test('Organic promotion review accepts only a declared next role, never an unrelated rank or stale unemployed offer', () => {
  const era = BASE_CATALOG.eras.find(e => e.id === 'age_of_rebellion')!;
  const catalog = buildCatalogForEra(era.id);
  const state = createCharacter(catalog, {
    name: 'Career Review', eraId: era.id, speciesId: 'human', homeworld: 'Coruscant',
    startingAge: 18, sandboxRules: { difficulty: 'standard', startingAge: 18 },
  }, makeSeededRng(3471));
  const job = getJobsForEra(catalog, era.id).find(j => !getBusinessTierFromJobId(j.id)
    && j.rankTier === 1 && checkJobEligibility(state,j,catalog).eligible
    && (j.promotionPath?.nextJobId || j.promotion_path))!;
  assert.ok(job);
  const applied = applyForJob(state,job.id,catalog);
  assert.equal(applied.success,true);
  const passive=withFixtureTenure({...applied.state,age:30,promotionMerit:60,
    stats:{health:95,morale:95,intellect:95,combat:95,charisma:95},
    factionRep:{...applied.state.factionRep,[job.faction]:95}},8);
  assert.ok(!evaluateOrganicCareerEvent(passive,catalog,()=>0.01)?.id.startsWith('living_career_promo__'),'Passive tenure and merit cannot generate a promotion review');
  const ready=doCareerOperation(passive,catalog);
  const valid = evaluateOrganicCareerEvent(ready,catalog,()=>0.01);
  assert.ok(valid);
  assert.ok(valid.id.startsWith('living_career_promo__'));
  assert.equal(checkEventChoiceAvailable(ready,valid.choices[0],catalog,valid).eligible,true);
  const promoted = applyLivingPulsePostChoice(ready,valid.id,'lp_promo_accept',true,catalog);
  assert.notEqual(promoted.currentJobId,job.id);
  assert.equal(promoted.apexPromotionProof,undefined);
  const invalidTarget = getJobsForEra(catalog,era.id).find(j => j.id!==job.id && j.id!==promoted.currentJobId &&
    !getBusinessTierFromJobId(j.id) && j.rankTier === 2 &&
    ![...(job.promotionPath?.branchJobIds??[]),...(job.promotion_paths??[])].includes(j.id))!;
  assert.ok(invalidTarget);
  const event = { ...valid,id:`living_career_promo__${encodeURIComponent(invalidTarget.id)}__${ready.currentYear}` };
  const pending = { ...ready,pendingEventId:event.id,pendingProceduralEvent:event };
  assert.equal(checkEventChoiceAvailable(pending,event.choices[0],catalog,event).eligible,false);
  const denied = resolveEventChoice(pending,'lp_promo_accept',catalog,()=>{throw new Error('Unrelated job consumed RNG')});
  assert.equal(denied.state,pending);
  assert.equal(applyLivingPulsePostChoice(pending,event.id,'lp_promo_accept',true,catalog),pending);
  assert.equal(checkEventChoiceAvailable({...ready,currentJobId:null},valid.choices[0],catalog,valid).eligible,false);
});
