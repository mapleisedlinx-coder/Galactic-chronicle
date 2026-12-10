import assert from 'node:assert/strict';
import test from 'node:test';
import { BASE_CATALOG } from './catalog';
import { createCharacter, getFactionById } from './engine';
import {
  getFactionDossierRecord,
  getFactionTopLeadershipThreshold,
  resolveFactionDossier,
} from './factionDossiers';
import type { GameCatalog, JobData } from './types';

function makeMockJob(overrides: Partial<JobData> & Pick<JobData, 'id' | 'title' | 'faction' | 'rankTier'>): JobData {
  return {
    era: ['age_of_rebellion', 'clone_wars'],
    rankLabel: overrides.title,
    salary: 50000,
    requirements: {
      minAge: 18,
      minStats: {},
      force: { requiredSensitive: false },
    },
    promotionPath: {
      nextJobId: null,
      yearsRequired: 3,
    },
    riskLevel: {
      level: 'moderate',
      annualInjuryChance: 0.05,
      annualFatalityChance: 0.01,
      notes: 'Command post',
    },
    annualStatGrowth: {},
    description: 'Command position',
    ...overrides,
  };
}

test('Every faction in BASE_CATALOG has a complete dossier record', () => {
  assert.ok(BASE_CATALOG.factions.length >= 19, 'Expected at least 19 factions');

  for (const faction of BASE_CATALOG.factions) {
    const record = getFactionDossierRecord(faction.id);
    assert.ok(record, `Missing dossier record for faction: ${faction.id}`);
    assert.ok(record.motto.trim().length > 0, `${faction.id}: empty motto`);
    assert.ok(record.governmentType.trim().length > 0, `${faction.id}: empty governmentType`);
    assert.ok(record.ideology.trim().length > 0, `${faction.id}: empty ideology`);
    assert.ok(record.lawsAndJustice.trim().length > 0, `${faction.id}: empty lawsAndJustice`);
    assert.ok(record.dailyLife.trim().length > 0, `${faction.id}: empty dailyLife`);
    assert.ok(record.capitalWorld.trim().length > 0, `${faction.id}: empty capitalWorld`);
    assert.ok(record.strongholds.length >= 2, `${faction.id}: expected >= 2 strongholds`);
    assert.ok(record.signatureFleets.length >= 1, `${faction.id}: expected signatureFleets`);
    assert.ok(record.groundForces.length >= 1, `${faction.id}: expected groundForces`);
    assert.ok(record.specialUnits.length >= 1, `${faction.id}: expected specialUnits`);
  }
});

test('Every active (faction, era) combination has era-specific leader and high command', () => {
  for (const faction of BASE_CATALOG.factions) {
    const record = getFactionDossierRecord(faction.id);
    assert.ok(record, `Missing dossier for ${faction.id}`);

    for (const eraId of faction.eras) {
      assert.ok(
        record.leadershipByEra[eraId],
        `Missing era-specific leadership entry for ${faction.id} in era ${eraId}`
      );
      const resolved = resolveFactionDossier(faction, eraId, BASE_CATALOG);
      assert.ok(
        resolved.activeLeader.name.trim().length > 0,
        `${faction.id}/${eraId}: missing leader name`
      );
      assert.ok(
        resolved.activeLeader.title.trim().length > 0,
        `${faction.id}/${eraId}: missing leader title`
      );
      assert.ok(
        resolved.activeLeader.bio.trim().length > 0,
        `${faction.id}/${eraId}: missing leader bio`
      );
      assert.ok(
        resolved.highCommand.length >= 2,
        `${faction.id}/${eraId}: expected >= 2 high command officers`
      );
      assert.equal(resolved.playerIsLeader, false);
      assert.equal(resolved.rankLadder.length, faction.rank_ladder.length);
    }
  }
});

test('Faction leaders shift accurately across Star Wars eras', () => {
  const republic = getFactionById(BASE_CATALOG, 'galactic_republic')!;
  const jedi = getFactionById(BASE_CATALOG, 'jedi_order')!;
  const empire = getFactionById(BASE_CATALOG, 'galactic_empire')!;
  const crimsonDawn = getFactionById(BASE_CATALOG, 'crimson_dawn')!;

  const repOld = resolveFactionDossier(republic, 'old_republic', BASE_CATALOG);
  const repHigh = resolveFactionDossier(republic, 'high_republic', BASE_CATALOG);
  const repClone = resolveFactionDossier(republic, 'clone_wars', BASE_CATALOG);
  assert.match(repOld.activeLeader.name, /Saresh/i);
  assert.match(repHigh.activeLeader.name, /Lina Soh/i);
  assert.match(repClone.activeLeader.name, /Palpatine/i);

  const jediOld = resolveFactionDossier(jedi, 'old_republic', BASE_CATALOG);
  const jediClone = resolveFactionDossier(jedi, 'clone_wars', BASE_CATALOG);
  const jediNjo = resolveFactionDossier(jedi, 'new_jedi_order', BASE_CATALOG);
  assert.match(jediOld.activeLeader.name, /Satele Shan/i);
  assert.match(jediClone.activeLeader.name, /Yoda/i);
  assert.match(jediNjo.activeLeader.name, /Luke Skywalker/i);

  const empReb = resolveFactionDossier(empire, 'age_of_rebellion', BASE_CATALOG);
  const empLegacy = resolveFactionDossier(empire, 'legacy_era', BASE_CATALOG);
  assert.match(empReb.activeLeader.name, /Palpatine/i);
  assert.match(empLegacy.activeLeader.name, /Roan Fel/i);
  assert.notEqual(empReb.capitalWorld, empLegacy.capitalWorld);

  const dawnClone = resolveFactionDossier(crimsonDawn, 'clone_wars', BASE_CATALOG);
  const dawnEmpire = resolveFactionDossier(crimsonDawn, 'reign_of_empire', BASE_CATALOG);
  const dawnReb = resolveFactionDossier(crimsonDawn, 'age_of_rebellion', BASE_CATALOG);
  assert.match(dawnClone.activeLeader.name, /Maul/i);
  assert.match(dawnEmpire.activeLeader.name, /Dryden Vos/i);
  assert.match(dawnReb.activeLeader.name, /Qi'ra/i);
});

test('Aligned player reaching top rank dynamically assumes Supreme Leader slot', () => {
  const empire = getFactionById(BASE_CATALOG, 'galactic_empire')!;
  const grandAdmiralJob = makeMockJob({
    id: 'emp_grand_admiral',
    title: 'Grand Admiral of the Empire',
    faction: 'galactic_empire',
    rankTier: 12,
  });
  const captainJob = makeMockJob({
    id: 'emp_captain',
    title: 'Star Destroyer Captain',
    faction: 'galactic_empire',
    rankTier: 7,
  });
  const testCatalog: GameCatalog = {
    ...BASE_CATALOG,
    jobs: [...BASE_CATALOG.jobs, grandAdmiralJob, captainJob],
  };

  const baseState = createCharacter(testCatalog, {
    name: 'Cassian Ordo',
    speciesId: 'human',
    homeworld: 'Corellia',
    eraId: 'age_of_rebellion',
    factionId: 'galactic_empire',
  });

  // Mid-rank officer does NOT take over faction leadership
  const midRankState = {
    ...baseState,
    currentJobId: captainJob.id,
    highestRankTier: 7,
  };
  const midDossier = resolveFactionDossier(empire, 'age_of_rebellion', testCatalog, midRankState);
  assert.equal(midDossier.playerIsLeader, false);
  assert.equal(midDossier.activeLeader.isPlayer, false);
  assert.match(midDossier.activeLeader.name, /Palpatine/i);
  assert.equal(midDossier.playerActiveRankTier, 7);
  assert.equal(midDossier.rankLadder.find((r) => r.tier === 7)?.isCurrent, true);

  // Tier 12 Grand Admiral DOES assume Supreme Leadership, keeping Palpatine as predecessor
  const apexState = {
    ...baseState,
    currentJobId: grandAdmiralJob.id,
    highestRankTier: 12,
    dynastyName: 'Ordo',
    generation: 2,
  };
  const apexDossier = resolveFactionDossier(empire, 'age_of_rebellion', testCatalog, apexState);
  assert.equal(apexDossier.playerIsLeader, true);
  assert.equal(apexDossier.activeLeader.isPlayer, true);
  assert.equal(apexDossier.activeLeader.name, 'Cassian Ordo');
  assert.equal(apexDossier.activeLeader.title, 'Grand Admiral of the Empire');
  assert.match(apexDossier.activeLeader.reignNote, /House Ordo/);
  assert.ok(apexDossier.canonicalPredecessor);
  assert.match(apexDossier.canonicalPredecessor.name, /Palpatine/i);
  assert.ok(
    apexDossier.highCommand.some((m) => /Palpatine/i.test(m.name)),
    'Canonical predecessor should remain visible in High Command'
  );

  // Deceased character does NOT remain active faction leader
  const deadApexState = { ...apexState, alive: false };
  const deadDossier = resolveFactionDossier(empire, 'age_of_rebellion', testCatalog, deadApexState);
  assert.equal(deadDossier.playerIsLeader, false);
  assert.match(deadDossier.activeLeader.name, /Palpatine/i);

  // Unaligned faction does NOT show player as its leader
  const rebels = getFactionById(testCatalog, 'rebel_alliance')!;
  const rebelDossier = resolveFactionDossier(rebels, 'age_of_rebellion', testCatalog, apexState);
  assert.equal(rebelDossier.playerIsLeader, false);
  assert.match(rebelDossier.activeLeader.name, /Mon Mothma/i);
});

test('10-rung factions recognize Tier 10 via careerHistory fallback as Supreme Leader', () => {
  const hutts = getFactionById(BASE_CATALOG, 'hutt_cartel')!;
  assert.equal(getFactionTopLeadershipThreshold(hutts), 10);

  const baseState = createCharacter(BASE_CATALOG, {
    name: 'Vexa Nal',
    speciesId: 'human',
    homeworld: 'Nal Hutta',
    eraId: 'age_of_rebellion',
    factionId: 'hutt_cartel',
  });

  const huttDaimyoState = {
    ...baseState,
    currentJobId: 'hutt_grand_overlord',
    highestRankTier: 10,
    careerHistory: [
      {
        jobId: 'hutt_grand_overlord',
        title: 'Outer Rim Cartel Daimyo',
        factionId: 'hutt_cartel',
        rankTier: 10,
        startYear: baseState.currentYear,
        endYear: null,
        yearsServed: 4,
      },
    ],
  };

  const resolved = resolveFactionDossier(hutts, 'age_of_rebellion', BASE_CATALOG, huttDaimyoState);
  assert.equal(resolved.playerIsLeader, true);
  assert.equal(resolved.activeLeader.name, 'Vexa Nal');
  assert.equal(resolved.activeLeader.title, 'Outer Rim Cartel Daimyo');
  assert.ok(resolved.canonicalPredecessor);
  assert.match(resolved.canonicalPredecessor.name, /Jabba/i);
});
