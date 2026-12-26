import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { classifyMilitaryCareer } from './militaryCombat';
import type { JobData } from './types';

const PUBLIC_DATA_DIR = path.resolve(process.cwd(), 'public', 'data');

const EXCLUDED_FACTIONS = new Set([
  'independent_civilian',
  'black_sun',
  'pyke_syndicate',
  'hutt_cartel',
  'bounty_hunters_guild',
  'jedi_order',
  'crimson_dawn',
  'corporate_sector_authority',
]);

const EXCLUDED_ID_RE =
  /med_orderly|kamino_orderly|droid_architect|voss_mystic|pol_sector_moff|pol_planetary|inquisitor|knight_of_ren|forgemaster|salvage_smith|beskar_smith|armorer|sundari_guard|hidden_path|force_warden|sith_acolyte|knight_initiate|ahchto_warden|qordis_acolyte|med_laureate|minister_logistics|ren_acolyte/i;

function getEraJobFiles(): string[] {
  return fs
    .readdirSync(PUBLIC_DATA_DIR)
    .filter((f) => f.startsWith('jobs_') && f.endsWith('.json'))
    .sort();
}

function loadEraJobs(file: string): JobData[] {
  return JSON.parse(fs.readFileSync(path.join(PUBLIC_DATA_DIR, file), 'utf8')) as JobData[];
}

test('All 15 eras: every army career promotion ladder progresses strictly one rank per tier with zero skipped tiers', () => {
  const files = getEraJobFiles();
  assert.equal(files.length, 15, `Expected 15 era job catalogs, found ${files.length}`);

  let totalArmyJobs = 0;
  let totalGeneratedArmyRanks = 0;
  const skippedEdges: string[] = [];

  for (const file of files) {
    const jobs = loadEraJobs(file);
    const jobMap = new Map<string, JobData>(jobs.map((j) => [j.id, j]));

    // Shared promotion paths need their edge and salary checks only once per era.
    const checked = new Set<string>();
    for (const job of jobs) {
      const branch = classifyMilitaryCareer(job);
      const isGeneratedArmy = /_army_t\d+(_\d+)?$/.test(job.id);
      if (isGeneratedArmy) {
        totalGeneratedArmyRanks++;
        assert.equal(
          branch,
          'army',
          `[${file}] Generated army rank ${job.id} (${job.title}) must classify as 'army'`,
        );
        assert.ok(
          job.title.trim().length >= 6 && !/placeholder|todo|tbd/i.test(job.title),
          `[${file}] Generated army rank ${job.id} has invalid title "${job.title}"`,
        );
        assert.ok(
          job.description.trim().length >= 20,
          `[${file}] Generated army rank ${job.id} has empty/short description`,
        );
      }

      if (branch !== 'army') continue;
      totalArmyJobs++;

      if (EXCLUDED_FACTIONS.has(job.faction) || EXCLUDED_ID_RE.test(job.id)) continue;

      let cur: JobData | undefined = job;
      while (cur && !checked.has(cur.id)) {
        checked.add(cur.id);
        const nextId = cur.promotionPath?.nextJobId || cur.promotion_path;
        if (!nextId) break;
        const nxt = jobMap.get(nextId);
        assert.ok(nxt, `[${file}] Army job ${cur.id} points to missing nextJobId "${nextId}"`);

        if (!EXCLUDED_ID_RE.test(cur.id) && !EXCLUDED_ID_RE.test(nxt.id)) {
          const delta = (nxt.rankTier || 1) - (cur.rankTier || 1);
          if (delta > 1) {
            skippedEdges.push(
              `${file}: ${cur.id} (T${cur.rankTier}) -> ${nxt.id} (T${nxt.rankTier}) [gap=${delta}]`,
            );
          }
          assert.ok(
            delta >= 0,
            `[${file}] Tier regression on army chain: ${cur.id} (T${cur.rankTier}) -> ${nxt.id} (T${nxt.rankTier})`,
          );
          if (/_army_t\d+(_\d+)?$/.test(nxt.id)) {
            assert.ok(
              nxt.salary > cur.salary,
              `[${file}] Salary must strictly increase into generated army rank: ${cur.id} (${cur.salary}) -> ${nxt.id} (${nxt.salary})`,
            );
          }
        }
        cur = nxt;
      }
    }
  }

  assert.equal(
    skippedEdges.length,
    0,
    `Found skipped tiers in army career ladders:\n${skippedEdges.slice(0, 20).join('\n')}`,
  );
  assert.ok(totalArmyJobs >= 1500, `Expected 1500+ total army ranks across 15 eras, got ${totalArmyJobs}`);
  assert.ok(
    totalGeneratedArmyRanks >= 1000,
    `Expected 1000+ newly added one-per-tier army ranks, got ${totalGeneratedArmyRanks}`,
  );
});

test('Flagship Star Wars army careers span unbroken Tier 1 through Tier 20 ladders (1 rank per tier)', () => {
  const checks: Array<{ file: string; startId: string; expectedEndTier: number }> = [
    { file: 'jobs_old_republic.json', startId: 'or_rep_trooper', expectedEndTier: 20 },
    { file: 'jobs_clone_wars.json', startId: 'cw_rep_clone_trooper', expectedEndTier: 20 },
    { file: 'jobs_clone_wars.json', startId: 'cw_cis_militia_trooper', expectedEndTier: 20 },
    { file: 'jobs_age_of_rebellion.json', startId: 'gcw_imp_stormtrooper', expectedEndTier: 20 },
    { file: 'jobs_age_of_rebellion.json', startId: 'gcw_reb_trooper', expectedEndTier: 20 },
    { file: 'jobs_rise_of_first_order.json', startId: 'res_trooper', expectedEndTier: 20 },
    { file: 'jobs_rise_of_first_order.json', startId: 'fo_fn_stormtrooper', expectedEndTier: 20 },
  ];

  for (const { file, startId, expectedEndTier } of checks) {
    const jobs = loadEraJobs(file);
    const jobMap = new Map<string, JobData>(jobs.map((j) => [j.id, j]));
    const tiers: number[] = [];
    const seen = new Set<string>();
    let cur: JobData | undefined = jobMap.get(startId);
    assert.ok(cur, `[${file}] Missing flagship army start job ${startId}`);

    while (cur && !seen.has(cur.id)) {
      seen.add(cur.id);
      tiers.push(cur.rankTier);
      const nextId: string | null | undefined = cur.promotionPath?.nextJobId || cur.promotion_path;
      cur = nextId ? jobMap.get(nextId) : undefined;
    }

    const expectedTiers = Array.from({ length: expectedEndTier }, (_, idx) => idx + 1);
    assert.deepEqual(
      tiers,
      expectedTiers,
      `[${file}] ${startId} should cover every tier 1..${expectedEndTier} without skips, got [${tiers.join(', ')}]`,
    );
  }
});
