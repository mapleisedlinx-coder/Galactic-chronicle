import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { describe, it } from 'node:test';
import { BASE_CATALOG } from './catalog';
import { dedupeChronicleEntries, makeUniqueChronicleId } from './chronicleIds';
import { recruitSubordinate, toggleCommandPolicy } from './commandHierarchy';
import { createCharacter, hydrateCatalogForEra, migrateCharacterState } from './engine';
import type { CharacterState, ChronicleEntry, GameCatalog } from './types';

function createLocalFileFetcher() {
  return async (url: string): Promise<unknown> => {
    const rel = url.replace(/^(?:\.\/|\/)+/, '');
    const fullPath = path.resolve(process.cwd(), 'public', rel);
    const raw = await fs.readFile(fullPath, 'utf-8');
    return JSON.parse(raw);
  };
}

async function loadFullEraCatalog(eraId: string): Promise<GameCatalog> {
  return hydrateCatalogForEra(BASE_CATALOG, eraId, { fetcher: createLocalFileFetcher() });
}

function makeSeededChronicle(count: number, year: number): ChronicleEntry[] {
  return Array.from({ length: count }, (_, idx) => ({
    id: `seed_${year}_${idx + 1}`,
    year,
    age: 35,
    type: 'life',
    title: `Seeded Entry ${idx + 1}`,
    body: `Historical record #${idx + 1}.`,
  }));
}

async function makeHighTierCommander(
  year = -24862
): Promise<{ state: CharacterState; catalog: GameCatalog }> {
  const catalog = await loadFullEraCatalog('clone_wars');
  const base = createCharacter(
    catalog,
    {
      name: 'Admiral Vex',
      speciesId: 'human',
      eraId: 'clone_wars',
      factionId: 'galactic_republic',
      startingAge: 35,
    },
    () => 0.42
  );

  const apexJob = [...catalog.jobs].sort((a, b) => b.rankTier - a.rankTier)[0];
  assert.ok(apexJob, 'Expected hydrated era catalog to include jobs');

  const state: CharacterState = {
    ...base,
    currentYear: year,
    age: 35,
    factionId: apexJob.faction,
    currentJobId: apexJob.id,
    highestRankTier: Math.max(10, apexJob.rankTier),
    credits: 500_000,
    actionsRemaining: 10,
    stats: {
      ...base.stats,
      charisma: 95,
      intellect: 95,
      combat: 95,
      health: 95,
      morale: 95,
    },
    chronicle: makeSeededChronicle(120, year),
  };

  return { state, catalog };
}

describe('chronicleIds & 120-entry cap uniqueness', () => {
  it('dedupeChronicleEntries preserves reference when unique and disambiguates duplicates oldest-first', () => {
    const clean: ChronicleEntry[] = [
      { id: 'a', year: -10, age: 20, type: 'life', title: 'A', body: 'A' },
      { id: 'b', year: -10, age: 20, type: 'life', title: 'B', body: 'B' },
    ];
    assert.strictEqual(dedupeChronicleEntries(clean), clean);

    const legacyCorrupted: ChronicleEntry[] = [
      {
        id: 'chron_pol_en_-24862_121',
        year: -24862,
        age: 35,
        type: 'faction',
        title: 'Second Policy',
        body: 'Newer policy enactment',
      },
      {
        id: 'chron_pol_en_-24862_121',
        year: -24862,
        age: 35,
        type: 'faction',
        title: 'First Policy',
        body: 'Older policy enactment',
      },
      {
        id: 'chron_sub_rec_-24862_121',
        year: -24862,
        age: 35,
        type: 'career',
        title: 'Second Recruit',
        body: 'Newer recruit',
      },
      {
        id: 'chron_sub_rec_-24862_121',
        year: -24862,
        age: 35,
        type: 'career',
        title: 'First Recruit',
        body: 'Older recruit',
      },
    ];

    const deduped = dedupeChronicleEntries(legacyCorrupted);
    const ids = deduped.map((e) => e.id);
    assert.equal(new Set(ids).size, deduped.length);
    // Older entries keep their original IDs
    assert.equal(deduped[1].id, 'chron_pol_en_-24862_121');
    assert.equal(deduped[3].id, 'chron_sub_rec_-24862_121');
    // Newer colliding entries receive unique disambiguated IDs
    assert.notEqual(deduped[0].id, deduped[1].id);
    assert.notEqual(deduped[2].id, deduped[3].id);
  });

  it('migrateCharacterState sanitizes legacy saves with duplicate chronicle keys', async () => {
    const { state: base } = await makeHighTierCommander(-24862);
    const corruptedSave: Partial<CharacterState> = {
      ...base,
      chronicle: [
        {
          id: 'chron_pol_en_-24862_121',
          year: -24862,
          age: 35,
          type: 'faction',
          title: 'Policy 2',
          body: 'Enacted policy 2',
        },
        {
          id: 'chron_pol_en_-24862_121',
          year: -24862,
          age: 35,
          type: 'faction',
          title: 'Policy 1',
          body: 'Enacted policy 1',
        },
        {
          id: 'chron_sub_rec_-24862_121',
          year: -24862,
          age: 35,
          type: 'career',
          title: 'Recruit 2',
          body: 'Recruited sub 2',
        },
        {
          id: 'chron_sub_rec_-24862_121',
          year: -24862,
          age: 35,
          type: 'career',
          title: 'Recruit 1',
          body: 'Recruited sub 1',
        },
      ],
    };

    const migrated = migrateCharacterState(corruptedSave);
    assert.ok(migrated);
    const uniqueIds = new Set(migrated.chronicle.map((e) => e.id));
    assert.equal(uniqueIds.size, migrated.chronicle.length);
  });

  it('repeated recruitSubordinate and toggleCommandPolicy in the same year at the 120-entry cap never produce duplicate IDs', async () => {
    const setup = await makeHighTierCommander(-24862);
    let state = setup.state;
    const { catalog } = setup;
    assert.equal(state.chronicle.length, 120);

    // Recruit two subordinates in the exact same year while chronicle is already at 120 entries
    const rec1 = recruitSubordinate(state, catalog, 'duty_merit', () => 0.15);
    assert.equal(rec1.success, true, rec1.message);
    state = rec1.state;

    const rec2 = recruitSubordinate(state, catalog, 'logistics_revenue', () => 0.65);
    assert.equal(rec2.success, true, rec2.message);
    state = rec2.state;

    // Enact two command policies in the exact same year while chronicle is still at 120 entries
    const pol1 = toggleCommandPolicy(state, 'martial_law_garrison', catalog);
    assert.equal(pol1.success, true, pol1.message);
    state = pol1.state;

    const pol2 = toggleCommandPolicy(state, 'free_trade_tariffs', catalog);
    assert.equal(pol2.success, true, pol2.message);
    state = pol2.state;

    // Revoke and re-enact in the same year
    const rev1 = toggleCommandPolicy(state, 'martial_law_garrison', catalog);
    assert.equal(rev1.success, true, rev1.message);
    state = rev1.state;

    const pol3 = toggleCommandPolicy(state, 'research_fleet_subsidy', catalog);
    assert.equal(pol3.success, true, pol3.message);
    state = pol3.state;

    assert.equal(state.chronicle.length, 120);
    const ids = state.chronicle.map((e) => e.id);
    assert.equal(new Set(ids).size, ids.length, 'All 120 chronicle entries must have unique IDs');
  });

  it('makeUniqueChronicleId never collides with existing entries even if suffixes overlap', () => {
    const existing: Array<{ id: string }> = [{ id: 'chron_test_-100_2_1' }];
    const id1 = makeUniqueChronicleId('chron_test', -100, existing);
    const id2 = makeUniqueChronicleId('chron_test', -100, [...existing, { id: id1 }]);
    assert.notEqual(id1, id2);
    assert.notEqual(id1, existing[0].id);
    assert.notEqual(id2, existing[0].id);
  });
});
