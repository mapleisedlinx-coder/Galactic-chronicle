import { heldOfficeJurisdictionLock } from '../elections/jurisdiction';
import { getRegisteredElectedOfficeJob } from '../elections/office';
import type { CharacterState, EventData, GameCatalog, JobData } from '../types';

function normalizeProceduralAlternateJob(job: JobData): JobData {
  if (job.id.startsWith('alt_cosmic_')) {
    return { ...job, rankTier: Math.max(job.rankTier, 20), salary: Math.max(job.salary, 180000) };
  }
  if (job.id.startsWith('alt_conclave_')) {
    return { ...job, rankTier: Math.max(job.rankTier, 19), salary: Math.max(job.salary, 155000) };
  }
  if (job.id.startsWith('alt_regent_')) {
    return { ...job, rankTier: Math.max(job.rankTier, 18), salary: Math.max(job.salary, 135000) };
  }
  if (job.id.startsWith('alt_warden_')) {
    return { ...job, rankTier: Math.max(job.rankTier, 17), salary: Math.max(job.salary, 118000) };
  }
  if (job.id.startsWith('alt_hegemon_')) {
    return { ...job, rankTier: Math.max(job.rankTier, 16), salary: Math.max(job.salary, 102000) };
  }
  if (job.id.startsWith('alt_sovereign_')) {
    return {
      ...job,
      rankTier: Math.max(job.rankTier, 15),
      rankLabel: job.rankLabel.replace(/^Tier X\b/, 'Tier XV'),
      salary: Math.max(job.salary, 85000),
    };
  }
  if (job.id.startsWith('alt_warmaster_')) {
    return {
      ...job,
      rankTier: Math.max(job.rankTier, 14),
      rankLabel: job.rankLabel.replace(/^Tier IX\b/, 'Tier XIV'),
      salary: Math.max(job.salary, 64000),
    };
  }
  if (job.id.startsWith('alt_archon_')) {
    return {
      ...job,
      rankTier: Math.max(job.rankTier, 13),
      rankLabel: job.rankLabel.replace(/^Tier VIII\b/, 'Tier XIII'),
      salary: Math.max(job.salary, 50000),
    };
  }
  return job;
}

// Procedural content belongs to the active save, never to a process-wide registry.
export function registerProceduralJobsAndEvents(_jobs: JobData[] = [], _events: EventData[] = []): void {}
export function registerProceduralStateContent(_state: CharacterState | null | undefined): void {}
export function getRegisteredProceduralJob(jobId: string | null | undefined, state?: CharacterState | null): JobData | undefined {
  const job = state?.galacticState?.activeAlternateEra?.proceduralJobs?.find(j => j.id === jobId);
  return job ? normalizeProceduralAlternateJob(job) : undefined;
}
export function getRegisteredProceduralEvent(eventId: string | null | undefined, state?: CharacterState | null): EventData | undefined {
  if (!eventId) return undefined;
  if (state?.pendingProceduralEvent?.id === eventId && state.pendingEventId === eventId) return state.pendingProceduralEvent;
  return state?.galacticState?.activeAlternateEra?.proceduralEvents?.find(e => e.id === eventId);
}
export function getRegisteredProceduralJobsForEra(eraId: string, factionId?: string, state?: CharacterState | null): JobData[] {
  return (state?.galacticState?.activeAlternateEra?.proceduralJobs ?? []).filter(j=>j.era.includes(eraId) && (!factionId || j.faction === factionId)).map(normalizeProceduralAlternateJob);
}
// Weakly cache immutable catalog/job list associations; rescoping strips previous life content.
const scopes = new WeakMap<GameCatalog,{base:GameCatalog; jobs:JobData[]}>();
const overlays = new WeakMap<GameCatalog,WeakMap<JobData[],GameCatalog>>();
function alternateCatalogForCharacter(catalog: GameCatalog, state?: CharacterState | null): GameCatalog {
  const scope = scopes.get(catalog), base = scope?.base ?? catalog;
  const jobs = state?.galacticState?.activeAlternateEra?.proceduralJobs;
  if (!jobs?.length) return base;
  if (scope?.jobs === jobs) return catalog;
  let byJobs = overlays.get(base);
  if (!byJobs) { byJobs = new WeakMap(); overlays.set(base, byJobs); }
  const existing = byJobs.get(jobs);
  if (existing) return existing;
  const ids = new Set(jobs.map(j=>j.id));
  const scoped = {...base, jobs:[...base.jobs.filter(j=>!ids.has(j.id)), ...jobs.map(normalizeProceduralAlternateJob)]};
  scopes.set(scoped,{base,jobs}); byJobs.set(jobs,scoped);
  return scoped;
}
type HeldOffice = NonNullable<NonNullable<CharacterState['electionState']>['heldOffice']>;
const electedScopes = new WeakMap<GameCatalog,{base:GameCatalog; job:JobData}>();
const electedOverlays = new WeakMap<GameCatalog,WeakMap<HeldOffice,{id:string;catalog:GameCatalog}>>();
export function catalogForCharacter(catalog: GameCatalog, state?: CharacterState | null): GameCatalog {
  const base = alternateCatalogForCharacter(electedScopes.get(catalog)?.base ?? catalog,state);
  const held = state?.electionState?.heldOffice;
  const id = state?.currentJobId;
  if (!held || !id?.startsWith('elected_') || !state || heldOfficeJurisdictionLock(state,base,held)) return base;
  let cache = electedOverlays.get(base);
  if(!cache){cache=new WeakMap();electedOverlays.set(base,cache);}
  const existing=cache.get(held);
  if(existing?.id===id)return existing.catalog;
  const job=getRegisteredElectedOfficeJob(id,state,base);
  if(!job)return base;
  const scoped={...base}; // same authored job list, state-owned exact lookup only
  electedScopes.set(scoped,{base,job});cache.set(held,{id,catalog:scoped});
  return scoped;
}
export function getScopedElectedOfficeJob(catalog:GameCatalog,id:string):JobData|undefined {
  const job=electedScopes.get(catalog)?.job;
  return job?.id===id?job:undefined;
}
export function findJobInStateOrCatalog(state: CharacterState | null | undefined, catalog: GameCatalog, jobId: string | null | undefined): JobData | undefined {
  if (!jobId) return undefined;
  const scoped = catalogForCharacter(catalog,state);
  return getRegisteredProceduralJob(jobId, state) ?? scoped.jobs.find(j => j.id === jobId) ?? getScopedElectedOfficeJob(scoped,jobId);
}
