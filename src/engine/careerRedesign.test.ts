import assert from 'node:assert/strict';
import test from 'node:test';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { BASE_CATALOG } from './catalog';
import {
  CAREER_BANDS,
  createCharacter,
  getBandThresholdCrossed,
  getCareerBandForTier,
  getCareerPathSummary,
  hydrateCatalogForEra,
} from './engine';
import {
  buildPromotionDilemma,
  getTrackUnlockedDutySummary,
} from './simulation/promotionTracks';
import type { JobData, PromotionTrackId } from './types';

function createLocalFileFetcher() {
  return async (url: string): Promise<unknown> => {
    const rel = url.replace(/^(?:\.\/|\/)+/, '');
    const fullPath = path.resolve(process.cwd(), 'public', rel);
    return JSON.parse(readFileSync(fullPath, 'utf-8'));
  };
}

test('all 15 era job catalogs satisfy +1 tier steps, no pre-T15 Supreme/Sovereign titles, and strictly rising salaries', () => {
  const dataDir = path.resolve(process.cwd(), 'public/data');
  const files = readdirSync(dataDir)
    .filter((f) => f.startsWith('jobs_') && f.endsWith('.json'))
    .sort();
  assert.equal(files.length, 15);

  for (const file of files) {
    const jobs = JSON.parse(readFileSync(path.join(dataDir, file), 'utf-8')) as JobData[];
    const byId = new Map(jobs.map((j) => [j.id, j]));
    const sums = new Map<number, number>();
    const counts = new Map<number, number>();

    for (const job of jobs) {
      assert.ok(job.rankTier >= 1 && job.rankTier <= 20, `${file} ${job.id} invalid tier ${job.rankTier}`);
      sums.set(job.rankTier, (sums.get(job.rankTier) ?? 0) + job.salary);
      counts.set(job.rankTier, (counts.get(job.rankTier) ?? 0) + 1);

      if (job.rankTier <= 14) {
        assert.equal(
          /\b(supreme|sovereign)\b/i.test(job.title),
          false,
          `${file} ${job.id} (T${job.rankTier}) should not use Supreme/Sovereign title: "${job.title}"`
        );
      }

      const nextId = job.promotionPath?.nextJobId;
      if (nextId) {
        const nextJob = byId.get(nextId);
        assert.ok(nextJob, `${file} ${job.id} missing nextJobId ${nextId}`);
        const stepDiff = nextJob.rankTier - job.rankTier;
        assert.ok(
          stepDiff >= 0 && stepDiff <= 1,
          `${file} ${job.id} (T${job.rankTier}) jumps to ${nextId} (T${nextJob.rankTier})`
        );
      }

      for (const brId of job.promotionPath?.branchJobIds ?? []) {
        const brJob = byId.get(brId);
        assert.ok(brJob, `${file} ${job.id} missing branchJobId ${brId}`);
        const brDiff = brJob.rankTier - job.rankTier;
        assert.ok(
          brDiff >= 0 && brDiff <= 1,
          `${file} ${job.id} (T${job.rankTier}) branch jumps to ${brId} (T${brJob.rankTier})`
        );
      }

      if (job.id.endsWith('_civ_business_owner')) {
        assert.equal(job.promotionPath?.nextJobId ?? null, null);
      }
    }

    for (let t = 2; t <= 20; t++) {
      const prevCount = counts.get(t - 1) ?? 0;
      const currCount = counts.get(t) ?? 0;
      if (prevCount > 0 && currCount > 0) {
        const prevAvg = (sums.get(t - 1) ?? 0) / prevCount;
        const currAvg = (sums.get(t) ?? 0) / currCount;
        assert.ok(
          currAvg > prevAvg,
          `${file} salary inversion T${t - 1} (${prevAvg}) >= T${t} (${currAvg})`
        );
      }
    }
  }
});

test('career bands map Local (1–5), Preserve (6–13), Threshold (14), and Supremacy (15–20) with threshold dilemmas', async () => {
  assert.equal(CAREER_BANDS.length, 4);
  assert.equal(getCareerBandForTier(1).id, 'local');
  assert.equal(getCareerBandForTier(5).id, 'local');
  assert.equal(getCareerBandForTier(6).id, 'preserve');
  assert.equal(getCareerBandForTier(13).id, 'preserve');
  assert.equal(getCareerBandForTier(14).id, 'threshold');
  assert.equal(getCareerBandForTier(15).id, 'supremacy');
  assert.equal(getCareerBandForTier(20).id, 'supremacy');

  assert.equal(getBandThresholdCrossed(5, 6), 6);
  assert.equal(getBandThresholdCrossed(13, 14), 14);
  assert.equal(getBandThresholdCrossed(14, 15), 15);
  assert.equal(getBandThresholdCrossed(7, 8), null);

  const catalog = await hydrateCatalogForEra(BASE_CATALOG, 'clone_wars', {
    fetcher: createLocalFileFetcher(),
  });
  const baseChar = createCharacter(
    catalog,
    { name: 'Test Cadet', eraId: 'clone_wars', factionId: 'galactic_republic', startingAge: 22 },
    () => 0.5
  );

  const tracks: PromotionTrackId[] = ['military', 'senate', 'force', 'syndicate', 'civilian'];
  for (const trackId of tracks) {
    for (const tier of [6, 14, 15] as const) {
      const dummyJob: JobData = {
        id: `test_${trackId}_t${tier}`,
        title: `Test ${trackId} T${tier}`,
        era: ['clone_wars'],
        faction: 'galactic_republic',
        rankTier: tier,
        rankLabel: `Tier ${tier}`,
        salary: 50000,
        requirements: {
          minAge: 18,
          minFactionRep: 50,
          minStats: {},
          force: { requiredSensitive: trackId === 'force' },
        },
        promotionPath: { nextJobId: null, yearsRequired: 2 },
        riskLevel: { level: 'low', annualInjuryChance: 0.05, annualFatalityChance: 0.002, notes: 'Test' },
        annualStatGrowth: {},
        description: 'Test',
      };
      const dilemma = buildPromotionDilemma(trackId, dummyJob, baseChar);
      assert.equal(dilemma.bandThresholdTier, tier);
      assert.ok(dilemma.bandLabel && dilemma.bandLabel.length > 0);
      assert.equal(dilemma.choices.length, 3);
    }

    const d14 = getTrackUnlockedDutySummary(trackId, 14);
    const d15 = getTrackUnlockedDutySummary(trackId, 15);
    assert.match(d14, /Threshold|25%/i);
    assert.match(d15, /True Supremacy/i);
  }
});

test('career roadmap exposes T1, T3, T6, T10, T13, T14, T15, T18, T20 milestones (replacing legacy T12 Apex)', async () => {
  const catalog = await hydrateCatalogForEra(BASE_CATALOG, 'clone_wars', {
    fetcher: createLocalFileFetcher(),
  });
  const c = createCharacter(
    catalog,
    { name: 'Roadmap Test', eraId: 'clone_wars', factionId: 'galactic_republic', startingAge: 24 },
    () => 0.5
  );
  const summary = getCareerPathSummary(c, catalog);
  assert.deepEqual(
    summary.milestones.map((m) => m.tier),
    [1, 3, 6, 10, 13, 14, 15, 18, 20]
  );
  const m14 = summary.milestones.find((m) => m.tier === 14)!;
  assert.match(m14.title, /Threshold of Supremacy/i);
});
