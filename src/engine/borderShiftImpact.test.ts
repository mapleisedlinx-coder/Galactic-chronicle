import test from 'node:test';
import assert from 'node:assert/strict';
import {buildCatalogForEra} from './testCatalog';
import {createCharacter,applyForJob,checkJobEligibility,travelToPlanet} from './engine';
import {actualCareerStation,recordCareerHire} from './careerNetwork';
import {resolveCurrentWorldArrivalChoice,getWorldArrivalView} from './worldStory/arrivals';
import {
  evaluateBorderShiftImpact,
  resolveDisplacedCareerAction,
} from './borderShiftImpact';
import { getGalacticMarketQuotes } from './galacticMarket';
import type { CharacterState } from './types';

const catalog=buildCatalogForEra('clone_wars');

function makeAdultRepublicOfficer(): CharacterState {
  const base = createCharacter(
    catalog,
    {
      name: 'Kaelen Vorn',
      speciesId: 'human',
      eraId: 'clone_wars',
      startingYear: -21,
      startingAge: 24,
      factionId: 'galactic_republic',
      homeworld: 'Coruscant',
    },
    () => 0.5
  );
  const qualified={...base,credits:25000,stats:{health:90,morale:90,intellect:90,combat:90,charisma:90},factionRep:{...base.factionRep,galactic_republic:100,independent_civilian:100}};
  const repJob=catalog.jobs.find(j=>j.faction==='galactic_republic'&&j.civilianInstitution&&j.rankTier===1&&checkJobEligibility(qualified,j,catalog).eligible);
  assert.ok(repJob,'actual local civilian institution appointment');
  const hired=applyForJob(qualified,repJob.id,catalog);assert.ok(hired.success,hired.message);
  return hired.state;
}

test('evaluateBorderShiftImpact reports baseline values on stable canonical world', () => {
  const state = makeAdultRepublicOfficer();
  const impact = evaluateBorderShiftImpact(state, catalog, 'coruscant');

  assert.equal(impact.planetId, 'coruscant');
  assert.equal(impact.controllerFactionId, 'galactic_republic');
  assert.equal(impact.isFlipped, false);
  assert.equal(impact.underSiege, false);
  assert.equal(impact.currentJobDisplaced, false);
  assert.equal(impact.transferOptions.length, 0);
  assert.ok(impact.inspectionRiskPct >= 3 && impact.inspectionRiskPct <= 92);
});

test('evaluateBorderShiftImpact reflects planetControlOverrides flip into tariffs, risk, market, and career displacement', () => {
  const base = makeAdultRepublicOfficer();
  const flipped: CharacterState = {
    ...base,
    galacticState: {
      ...(base.galacticState ?? {
        timelineMode: 'divergent',
        divergenceCount: 1,
        galacticStability: 52,
        activeAlternateEra: null,
        planetControlOverrides: {},
        factionPowerBalance: {},
        activeGalacticDecrees: [],
        proceduralLoreLog: [],
      }),
      planetControlOverrides: {
        coruscant: 'cis_separatists',
      },
    },
  };

  const baselineImpact = evaluateBorderShiftImpact(base, catalog, 'coruscant');
  const flippedImpact = evaluateBorderShiftImpact(flipped, catalog, 'coruscant');

  assert.equal(flippedImpact.isFlipped, true);
  assert.equal(flippedImpact.controllerFactionId, 'cis_separatists');
  assert.equal(flippedImpact.jobRecruiterFactionId, 'cis_separatists');
  assert.ok(flippedImpact.customsTariffDeltaPct < baselineImpact.customsTariffDeltaPct);
  assert.ok(flippedImpact.inspectionRiskPct > baselineImpact.inspectionRiskPct);
  assert.ok(flippedImpact.marketPriceMultiplier > baselineImpact.marketPriceMultiplier);
  assert.ok(flippedImpact.contrabandMultiplier > baselineImpact.contrabandMultiplier);
  assert.equal(flippedImpact.currentJobDisplaced, true);
  assert.equal(flippedImpact.transferOptions.length, 3);

  // Verify Galactic Market quotes pick up the border shift ripple
  const baseQuotes = getGalacticMarketQuotes(base, catalog);
  const flippedQuotes = getGalacticMarketQuotes(flipped, catalog);
  const legalBase = baseQuotes.find((q) => !q.def.illegal)!;
  const legalFlipped = flippedQuotes.find((q) => q.def.id === legalBase.def.id)!;
  assert.ok(legalFlipped.unitPrice >= legalBase.unitPrice);
});

test('evaluateBorderShiftImpact respects Canon Lock (sandboxRules.history === fixed)', () => {
  const base = makeAdultRepublicOfficer();
  const locked: CharacterState = {
    ...base,
    sandboxRules: {
      ...(base.sandboxRules ?? {}),
      history: 'fixed',
    },
    galacticState: {
      ...(base.galacticState ?? {
        timelineMode: 'canonical',
        divergenceCount: 0,
        galacticStability: 70,
        activeAlternateEra: null,
        planetControlOverrides: {},
        factionPowerBalance: {},
        activeGalacticDecrees: [],
        proceduralLoreLog: [],
      }),
      planetControlOverrides: {
        coruscant: 'cis_separatists',
      },
    },
  };

  const impact = evaluateBorderShiftImpact(locked, catalog, 'coruscant');
  assert.equal(impact.canonLocked, true);
  assert.equal(impact.isFlipped, false);
  assert.equal(impact.controllerFactionId, 'galactic_republic');
  assert.equal(impact.currentJobDisplaced, false);
});

test('changed administration permits actual civilian departure but no automatic new appointment, allegiance or waived fare',()=>{
 const base=makeAdultRepublicOfficer(),flipped={...base,credits:-741.25,galacticState:{...base.galacticState!,planetControlOverrides:{coruscant:'cis_separatists'}}};
 for(const action of ['transfer_regime','relocate_allied'] as const){
  const result=resolveDisplacedCareerAction(flipped,catalog,action);
  assert.equal(result.success,false);assert.equal(result.state,flipped);
 }
 const departure=resolveDisplacedCareerAction(flipped,catalog,'go_independent');
 assert.ok(departure.success,departure.message);assert.equal(departure.state.currentJobId,null);
 assert.equal(departure.state.factionId,flipped.factionId);assert.equal(departure.state.credits,-741.25);
 assert.equal(departure.state.careerHistory.at(-1)?.endYear,flipped.currentYear);
 assert.equal(resolveDisplacedCareerAction(departure.state,catalog,'go_independent').success,false);
});
test('actual visiting Naboo does not displace the confirmed Coruscant civilian job or erase signed debt',()=>{
 const base=makeAdultRepublicOfficer();
 const travel=travelToPlanet(base,'naboo',catalog,()=>.99);assert.ok(travel.success,travel.message);
 let visitor=travel.state;
 for(const q of getWorldArrivalView(visitor,catalog)?.choices??[]){const r=resolveCurrentWorldArrivalChoice(visitor,q.id,catalog,()=>.99);if(r.success){visitor=r.state;break;}}
 const independent={...visitor,factionId:'independent_civilian',credits:-741.25,galacticState:{...visitor.galacticState!,planetControlOverrides:{naboo:'cis_separatists'}}};
 assert.equal(actualCareerStation(independent,catalog)?.employer.planetId,'coruscant');
 assert.equal(evaluateBorderShiftImpact(independent,catalog,'naboo').currentJobDisplaced,false);
 assert.equal(evaluateBorderShiftImpact(independent,catalog,'coruscant').currentJobDisplaced,false);
 for(const action of ['transfer_regime','go_independent','relocate_allied'] as const){
  const blocked=resolveDisplacedCareerAction(independent,catalog,action);assert.equal(blocked.success,false);assert.equal(blocked.state,independent);
 }
 const homeAnnexed={...independent,galacticState:{...independent.galacticState!,planetControlOverrides:{coruscant:'cis_separatists'}}};
 assert.equal(evaluateBorderShiftImpact(homeAnnexed,catalog,'coruscant').currentJobDisplaced,true);
 const departed=resolveDisplacedCareerAction(homeAnnexed,catalog,'go_independent');assert.ok(departed.success,departed.message);
 assert.equal(departed.state.credits,-741.25);assert.equal(departed.state.factionId,'independent_civilian');assert.equal(departed.state.currentJobId,null);
});
test('protected authority postings cannot be reassigned by border shortcuts',()=>{
 const base=makeAdultRepublicOfficer(),held=catalog.jobs.find(j=>j.rankTier===15&&j.faction==='galactic_republic'&&!j.requirements.force.requiredSensitive)!;
 assert.ok(held);
 const synthetic={...base,currentJobId:held.id,highestRankTier:15,careerHistory:[{jobId:held.id,title:held.title,factionId:held.faction,rankTier:held.rankTier,startYear:base.currentYear,endYear:null,yearsServed:0}],galacticState:{...base.galacticState!,planetControlOverrides:{coruscant:'cis_separatists'}}};
 const protectedState=recordCareerHire(base,synthetic,catalog,held);
 for(const action of ['transfer_regime','go_independent','relocate_allied'] as const){
  const denied=resolveDisplacedCareerAction(protectedState,catalog,action);assert.equal(denied.success,false);assert.equal(denied.state,protectedState);
 }
});
