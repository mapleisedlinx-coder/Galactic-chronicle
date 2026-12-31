import type {GameCatalog,JobData} from './types';

function buildJobIndices(jobs: JobData[]): {
  jobsById: Map<string, JobData>;
  duplicateFirstJobsById: Map<string, JobData>;
  jobsByEraId: Map<string, JobData[]>;
  jobsByEraFaction: Map<string, JobData[]>;
} {
  const jobsById = new Map<string, JobData>();
  const duplicateFirstJobsById = new Map<string, JobData>();
  const jobsByEraId = new Map<string, JobData[]>();
  const jobsByEraFaction = new Map<string, JobData[]>();
  for (let i = 0; i < jobs.length; i++) {
    const job = jobs[i];
    const previous=jobsById.get(job.id);
    if(previous&&!duplicateFirstJobsById.has(job.id))duplicateFirstJobsById.set(job.id,previous);
    jobsById.set(job.id, job);
    for (let e = 0; e < job.era.length; e++) {
      const eraId = job.era[e];
      let eraList = jobsByEraId.get(eraId);
      if (!eraList) {
        eraList = [];
        jobsByEraId.set(eraId, eraList);
      }
      eraList.push(job);
      const key = `${eraId}\u0000${job.faction}`;
      let facList = jobsByEraFaction.get(key);
      if (!facList) {
        facList = [];
        jobsByEraFaction.set(key, facList);
      }
      facList.push(job);
    }
  }
  return { jobsById, duplicateFirstJobsById, jobsByEraId, jobsByEraFaction };
}

// Like the existing catalog index, jobs arrays are immutable catalog/overlay
// associations; rebuilding on array replacement or length change avoids stale
// structural entries. No CharacterState or worldline keyed cache.
const indices=new WeakMap<JobData[],{length:number;value:ReturnType<typeof buildJobIndices>}>();
export function getJobCatalogIndices(jobs:JobData[]){
 const existing=indices.get(jobs);if(existing?.length===jobs.length)return existing.value;
 const value=buildJobIndices(jobs);indices.set(jobs,{length:jobs.length,value});return value;
}
/** Graph lookup preserves Array.find first-match semantics without changing
 * the normal catalog registry's existing last-match semantics. Only actual
 * duplicate IDs require an extra entry. */
export function createFirstCatalogJobLookup(catalog:Pick<GameCatalog,'jobs'>){
 const index=getJobCatalogIndices(catalog.jobs);
 return (id:string)=>index.duplicateFirstJobsById.get(id)??index.jobsById.get(id);
}
