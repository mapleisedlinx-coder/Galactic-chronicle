import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { BASE_CATALOG } from './catalog';
import { createCharacter } from './engine';
import {
  evaluateBorderShiftImpact,
  resolveDisplacedCareerAction,
} from './borderShiftImpact';
import { getGalacticMarketQuotes } from './galacticMarket';
import type { CharacterState, GameCatalog } from './types';

function loadCatalog(): GameCatalog {
  return {
    ...BASE_CATALOG,
    planets: JSON.parse(readFileSync('public/data/planets.json', 'utf8')),
    jobs: JSON.parse(readFileSync('public/data/jobs_clone_wars.json', 'utf8')),
  };
}

const catalog = loadCatalog();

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
  const repJob = catalog.jobs.find(
    (j) =>
      j.faction === 'galactic_republic' &&
      !(j.requirements?.force?.requiredSensitive || j.requirements?.force_sensitivity)
  );
  return {
    ...base,
    currentPlanetId: 'coruscant',
    credits: 25000,
    currentJobId: repJob?.id ?? base.currentJobId,
  };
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

test('resolveDisplacedCareerAction supports transfer_regime, go_independent, and relocate_allied', () => {
  const base = makeAdultRepublicOfficer();
  const flipped: CharacterState = {
    ...base,
    galacticState: {
      ...(base.galacticState ?? {
        timelineMode: 'divergent',
        divergenceCount: 1,
        galacticStability: 50,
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

  const transfer = resolveDisplacedCareerAction(flipped, catalog, 'transfer_regime');
  assert.equal(transfer.success, true);
  assert.equal(transfer.state.factionId, 'cis_separatists');
  assert.ok((transfer.state.factionRep.cis_separatists ?? 0) > (flipped.factionRep.cis_separatists ?? 0));

  const indep = resolveDisplacedCareerAction(flipped, catalog, 'go_independent');
  assert.equal(indep.success, true);
  assert.equal(indep.state.factionId, 'independent_civilian');

  const reloc = resolveDisplacedCareerAction(flipped, catalog, 'relocate_allied');
  assert.equal(reloc.success, true);
  assert.notEqual(reloc.state.currentPlanetId, 'coruscant');
  const postRelocImpact = evaluateBorderShiftImpact(reloc.state, catalog, reloc.state.currentPlanetId);
  assert.equal(postRelocImpact.controllerFactionId, 'galactic_republic');
  assert.equal(postRelocImpact.currentJobDisplaced, false);
});

test('regime transfer cannot turn a Tier 14 credential into an unearned Tier 15 appointment',()=>{
 const base=makeAdultRepublicOfficer(), source=catalog.jobs.find(j=>j.rankTier===14&&j.faction==='galactic_republic'&&!j.requirements.force.requiredSensitive)!;
 const target=catalog.jobs.find(j=>j.rankTier===15&&j.faction==='cis_separatists'&&!j.requirements.force.requiredSensitive)!;
 assert.ok(source&&target);
 const c={...catalog,jobs:[source,target,...catalog.jobs.filter(j=>j.id!==source.id&&j.id!==target.id)]};
 const flipped:CharacterState={...base,age:40,highestRankTier:14,currentJobId:source.id,galacticState:{timelineMode:'divergent',divergenceCount:1,galacticStability:50,activeAlternateEra:null,planetControlOverrides:{coruscant:'cis_separatists'},factionPowerBalance:{},activeGalacticDecrees:[],proceduralLoreLog:[]}};
 const result=resolveDisplacedCareerAction(flipped,c,'transfer_regime');
 assert.ok(result.success);
 assert.notEqual(result.state.currentJobId,target.id);
 assert.ok((c.jobs.find(j=>j.id===result.state.currentJobId)?.rankTier??0)<15);
 const held=catalog.jobs.find(j=>j.rankTier===15&&j.faction==='galactic_republic'&&!j.requirements.force.requiredSensitive)!;
 const sovereign={...flipped,currentJobId:held.id,highestRankTier:15};
 const denied=resolveDisplacedCareerAction(sovereign,c,'transfer_regime');
 assert.equal(denied.success,false);assert.equal(denied.state,sovereign);
 const resigned=resolveDisplacedCareerAction(sovereign,c,'go_independent');
 assert.ok(resigned.success);assert.notEqual(resigned.state.currentJobId,held.id);

});
