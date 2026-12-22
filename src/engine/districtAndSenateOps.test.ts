import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { BASE_CATALOG } from './catalog';
import { createCharacter } from './engine';
import {
  executeSenatePolicyWarTactic,
  getPlanetDistrictProfile,
  getSenatePolicyWarBrief,
  runDistrictOperation,
} from './districtAndSenateOps';
import type { GameCatalog } from './types';

function loadFullCatalog(): GameCatalog {
  return {
    ...BASE_CATALOG,
    planets: JSON.parse(readFileSync('public/data/planets.json', 'utf8')),
    jobs: JSON.parse(readFileSync('public/data/jobs_clone_wars.json', 'utf8')),
  };
}

test('getPlanetDistrictProfile computes law level, living cost, and higher customs risk on flipped/sieged worlds', () => {
  const catalog = loadFullCatalog();
  const base = createCharacter(
    catalog,
    {
      name: 'Nora Kex',
      gender: 'female',
      eraId: 'clone_wars',
      speciesId: 'human',
      homeworld: 'Tatooine',
      factionId: 'independent_civilian',
      originId: 'outer_rim_scrapper',
      startingAge: 22,
      forceSensitive: false,
    },
    () => 0.5
  );

  const calm = getPlanetDistrictProfile(base, catalog);
  assert.ok(calm);
  assert.equal(calm.planetId, base.currentPlanetId);
  assert.ok(calm.smugglingQuote.payoutCredits > 0);
  assert.ok(calm.civicWatchQuote.payoutCredits > 0);

  const sieged = {
    ...base,
    activeSieges: [
      {
        id: 'siege_tat',
        planetId: base.currentPlanetId,
        planetName: 'Tatooine',
        attackerFactionId: 'separatists',
        defenderFactionId: 'galactic_republic',
        yearStarted: base.currentYear,
        intensity: 75,
        blockadeActive: true,
      } as never,
    ],
  };
  const underSiege = getPlanetDistrictProfile(sieged, catalog);
  assert.ok(underSiege);
  assert.equal(underSiege.livingCostStatus, 'Blockaded');
  assert.ok(underSiege.smugglingQuote.customsRiskPct >= calm.smugglingQuote.customsRiskPct);
  assert.ok(underSiege.smugglingQuote.payoutCredits > calm.smugglingQuote.payoutCredits);
});

test('runDistrictOperation resolves smuggling ring payouts/sweeps and civic watch heat relief cleanly', () => {
  const catalog = loadFullCatalog();
  const smuggler = {
    ...createCharacter(
      catalog,
      {
        name: 'Dash Rendar II',
        gender: 'male',
        eraId: 'clone_wars',
        speciesId: 'human',
        homeworld: 'Corellia',
        factionId: 'independent_civilian',
        originId: 'outer_rim_scrapper',
        startingAge: 24,
        forceSensitive: false,
      },
      () => 0.5
    ),
    credits: 2500,
    galactic_heat: 20,
  };

  // Roll 0.99 guarantees clean smuggling run
  const cleanRun = runDistrictOperation(smuggler, catalog, 'contraband', () => 0.99);
  assert.equal(cleanRun.success, true);
  assert.ok(cleanRun.state.credits > smuggler.credits);
  assert.ok(cleanRun.state.galactic_heat > smuggler.galactic_heat);

  // Civic watch reduces heat, pays lawful credits, and boosts governing faction standing
  const profileBeforeCivic = getPlanetDistrictProfile(cleanRun.state, catalog)!;
  const repBefore = cleanRun.state.factionRep?.[profileBeforeCivic.authorityFactionId] ?? 0;
  const civicRun = runDistrictOperation(cleanRun.state, catalog, 'civic_watch', () => 0.5);
  assert.equal(civicRun.success, true);
  assert.ok(civicRun.state.credits > cleanRun.state.credits);
  assert.ok(civicRun.state.galactic_heat < cleanRun.state.galactic_heat);
  assert.equal(
    civicRun.state.factionRep?.[profileBeforeCivic.authorityFactionId],
    repBefore + profileBeforeCivic.civicWatchQuote.repGain
  );
});

test('Senate Policy War gates unauthorized citizens, credits House Marriage Pact votes, and increments bill lobby count', () => {
  const catalog = loadFullCatalog();
  const citizen = {
    ...createCharacter(
      catalog,
      {
        name: 'Bail Antilles',
        gender: 'male',
        eraId: 'clone_wars',
        speciesId: 'human',
        homeworld: 'Alderaan',
        factionId: 'galactic_republic',
        originId: 'core_aristocrat',
        startingAge: 32,
        forceSensitive: false,
      },
      () => 0.5
    ),
    credits: 4000,
    activeMarriagePact: {
      pactId: 'core_noble' as const,
      houseLabel: 'House Organa',
      spouseId: 'sp_1',
      spouseName: 'Lyra Organa',
      votesBonus: 8,
      obligations: 'Attend Core World sessions',
      estateRights: 'Shared Alderaan estate',
      inheritedFeud: 'Rival Core Syndicate',
      signedYear: -22,
    },
  };

  // Unauthorized low-rank citizen without Senate standing is blocked cleanly
  const blocked = executeSenatePolicyWarTactic(citizen, catalog, 'coalition_whip');
  assert.equal(blocked.success, false);
  assert.equal(blocked.state.credits, citizen.credits);

  // Authorized senior delegate / senator can execute war tactics
  const senator = {
    ...citizen,
    highestRankTier: 4,
    factionRep: {
      ...citizen.factionRep,
      galactic_republic: 68,
    },
  };

  const brief = getSenatePolicyWarBrief(senator, catalog);
  assert.equal(brief.housePactVotesBonus, 8);
  assert.equal(brief.housePactLabel, 'House Organa');
  assert.equal(brief.tactics.length, 3);

  const beforeSupport = brief.currentSupportPct;
  const beforeLobbyCount = senator.senateChamberState?.activeBill?.lobbyActionsThisBill ?? 0;
  const res = executeSenatePolicyWarTactic(senator, catalog, 'coalition_whip');
  assert.equal(res.success, true);
  assert.notEqual(res.state.senateChamberState?.activeBill?.supportPct, beforeSupport);
  assert.equal(
    res.state.senateChamberState?.activeBill?.lobbyActionsThisBill,
    beforeLobbyCount + 1
  );
  assert.equal(res.state.credits, senator.credits - 300);
});
