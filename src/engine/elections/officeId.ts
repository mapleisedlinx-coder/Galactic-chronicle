import type {ElectionTierId} from '../types';

export function makeElectedOfficeJobId(
  tierId: ElectionTierId,
  factionId: string,
  eraId: string
): string {
  return `elected_${tierId}_${factionId}_${eraId}`;
}

export function isElectedOfficeJobId(jobId: string | null | undefined): boolean {
  return Boolean(jobId && jobId.startsWith('elected_'));
}

