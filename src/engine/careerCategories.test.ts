import {resolvePromotionTrack} from './engine';
import { withCivilianInstitutionJobs } from './civilianCareerCatalog';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { withServiceJobs } from './serviceJobCatalog';
import { getJobArchetype } from './catalogIndex';
import { classifyMilitaryCareer } from './military/rules';
import { classifyCareerAuthorityTrack } from './governance/authority';
import { getSpecialistCareerCategory } from './careerCategories';
import { JOB_BRANCH_OPTIONS, filterAndSortJobs } from '../components/career/jobFilters.js';
import type { CharacterState, GameCatalog, JobData } from './types';

const dir = path.join(process.cwd(), 'public', 'data');
const jobs: JobData[] = fs.readdirSync(dir).filter(name => /^jobs_.*\.json$/.test(name))
  .flatMap(name => withCivilianInstitutionJobs(name.slice(5,-5),withServiceJobs(name.slice(5,-5),JSON.parse(fs.readFileSync(path.join(dir, name), 'utf8')))));
const categoryToAuthority: Record<string, string> = {
  politics_intel: 'political', civilian_tech: 'corporate_science',
  medical_science: 'corporate_science', artisan_merchant: 'corporate_science',
  military_combat: 'military', pilot_navy: 'military', force_order: 'force',
  underworld_bounty: 'underworld',
};

test('Every era job has a real Job Board branch and an aligned engine authority track', () => {
  assert.ok(jobs.length >= 9791);
  assert.equal(new Set(jobs.flatMap(job => job.era)).size, 15);
  const categories = new Set(JOB_BRANCH_OPTIONS.map(({id}) => id));
  for (const job of jobs) {
    const category = getJobArchetype(job);
    assert.ok(categories.has(category), job.id);
    assert.equal(classifyCareerAuthorityTrack(job).trackCategory, categoryToAuthority[category], job.id);
  }
});

test('Heavy Walker Gunner appears in the actual Army branch filter in all nine authored eras', () => {
  const walkers = jobs.filter(job => job.title === 'Heavy Walker Gunner');
  assert.equal(walkers.length, 9);
  for (const job of walkers) {
    assert.equal(getJobArchetype(job), 'military_combat', job.id);
    assert.equal(classifyMilitaryCareer(job), 'army', job.id);
    const args = {
      jobs: jobs.filter(j => classifyMilitaryCareer(j) === 'army'),
      state: { factionId: job.faction, eraId:job.era[0] } as CharacterState,
      catalog: { jobs } as GameCatalog,
      branchFilter: 'military_combat',
      searchQuery: 'Heavy Walker Gunner',
      eligibleOnly: false,
      checkEligibility: () => ({eligible: true}),
    };
    assert.ok(filterAndSortJobs(args).some(row => row.id === job.id), job.id);
  }
});

test('Specialist military branches and non-combat professions stay in intended categories', () => {
  for (const job of jobs) {
    const category = getSpecialistCareerCategory(job);
    if (!category) continue;
    const expectedService = category === 'military_combat' ? 'army' : category === 'pilot_navy' ? 'navy' : null;
    assert.equal(classifyMilitaryCareer(job), expectedService, job.id);
  }
  for (const job of jobs.filter(job => job.title === 'AT-ST / AT-AT Walker Pilot')) {
    assert.equal(getJobArchetype(job), 'military_combat', job.id);
    assert.equal(classifyMilitaryCareer(job), 'army', job.id);
  }
  for (const [id, category, service] of [
    ['gcw_imp_stormtrooper', 'military_combat', 'army'],
    ['or_rep_trooper', 'military_combat', 'army'],
    ['cw_rep_clone_trooper', 'military_combat', 'army'],
    ['clone_wars_chiss_edf_cadet', 'pilot_navy', 'navy'],
    ['cw_ind_swoop_rookie', 'civilian_tech', null],
    ['gcw_civ_corellian_captain', 'civilian_tech', null],
    ['nr_civ_salvage_breaker', 'civilian_tech', null],
    ['fo_civ_jakku_scavenger', 'civilian_tech', null],
    ['cw_ind_med_orderly', 'medical_science', null],
    ['cw_rep_senate_aide', 'politics_intel', null],
    ['cw_jedi_knight', 'force_order', 'combined'],
  ] as const) {
    const job = jobs.find(row => row.id === id);
    assert.ok(job, id);
    assert.equal(getJobArchetype(job), category, id);
    assert.equal(classifyMilitaryCareer(job), service, id);
  }
});


test('actual authored NJO technical and media bridge jobs keep civilian promotion classification',()=>{
 const ids=['njo_civ_starport_tech','njo_civ_starport_tech_b2','njo_civ_starport_tech_b3','njo_civ_holonet_archivist','njo_civ_holonet_archivist_b5','njo_civ_holonet_archivist_b6'];
 for(const id of ids){const job=jobs.find(j=>j.id===id&&j.era.includes('new_jedi_order'));assert.ok(job,id);assert.equal(getJobArchetype(job),'civilian_tech',id);assert.equal(classifyCareerAuthorityTrack(job).trackCategory,'corporate_science',id);assert.equal(resolvePromotionTrack(job),'civilian',id);assert.equal(classifyMilitaryCareer(job),null,id);}
 const political=jobs.find(j=>j.id==='njo_civ_sovereign_mayor');assert.ok(political);assert.equal(getJobArchetype(political),'politics_intel');
 const realSenate=jobs.find(j=>j.id==='cw_rep_senate_aide');assert.ok(realSenate);assert.equal(getJobArchetype(realSenate),'politics_intel');
});
