import type { CharacterState, EventData, GameCatalog, JobData } from '../types';

const PROCEDURAL_JOB_REGISTRY = new Map<string, JobData>();

export const PROCEDURAL_EVENT_REGISTRY = new Map<string, EventData>();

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

export function registerProceduralJobsAndEvents(
  jobs: JobData[] = [],
  events: EventData[] = []
): void {
  for (const rawJob of jobs) {
    const j = normalizeProceduralAlternateJob(rawJob);
    PROCEDURAL_JOB_REGISTRY.set(j.id, j);
  }
  for (const e of events) {
    PROCEDURAL_EVENT_REGISTRY.set(e.id, e);
  }
}

export function registerProceduralStateContent(state: CharacterState | null | undefined): void {
  if (state?.pendingProceduralEvent) {
    PROCEDURAL_EVENT_REGISTRY.set(state.pendingProceduralEvent.id, state.pendingProceduralEvent);
  }
  if (!state?.galacticState?.activeAlternateEra) return;
  const alt = state.galacticState.activeAlternateEra;
  registerProceduralJobsAndEvents(alt.proceduralJobs, alt.proceduralEvents);
}

export function getRegisteredProceduralJob(jobId: string | null | undefined): JobData | undefined {
  if (!jobId) return undefined;
  return PROCEDURAL_JOB_REGISTRY.get(jobId);
}

export function getRegisteredProceduralEvent(
  eventId: string | null | undefined
): EventData | undefined {
  if (!eventId) return undefined;
  return PROCEDURAL_EVENT_REGISTRY.get(eventId);
}

export function getRegisteredProceduralJobsForEra(
  eraId: string,
  factionId?: string
): JobData[] {
  const results: JobData[] = [];
  for (const job of PROCEDURAL_JOB_REGISTRY.values()) {
    if (job.era.includes(eraId) && (!factionId || job.faction === factionId)) {
      results.push(job);
    }
  }
  return results;
}

export function findJobInStateOrCatalog(
  state: CharacterState | null | undefined,
  catalog: GameCatalog,
  jobId: string | null | undefined
): JobData | undefined {
  if (!jobId) return undefined;
  const fromCatalog = catalog.jobs.find((j) => j.id === jobId);
  if (fromCatalog) return fromCatalog;
  const procJobs = state?.galacticState?.activeAlternateEra?.proceduralJobs ?? [];
  const foundInState = procJobs.find((j) => j.id === jobId);
  if (foundInState) {
    const normalized = normalizeProceduralAlternateJob(foundInState);
    PROCEDURAL_JOB_REGISTRY.set(normalized.id, normalized);
    return normalized;
  }
  return PROCEDURAL_JOB_REGISTRY.get(jobId);
}
