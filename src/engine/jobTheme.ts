import jobThemesJson from '../data/job_themes.json';
import { classifyCareerAuthorityTrack } from './governance/authority';
import type { CharacterState, GameCatalog, JobData } from './types';

export type JobThemeId =
  | 'imperial_command'
  | 'military_fleet'
  | 'mandalorian_clan'
  | 'political_senate'
  | 'jedi_sanctuary'
  | 'sith_holocron'
  | 'underworld_syndicate'
  | 'corporate_science'
  | 'civilian_classic';

export interface JobThemeProfile {
  flightDeck?: boolean;
  id: JobThemeId;
  label: string;
  terminalHeader: string;
  deskSubtitle: string;
  insigniaTag: string;
  canvasHex: string;
  surfaceHex: string;
  surfaceRgb: string;
  surfaceAltHex: string;
  surfaceAltRgb: string;
  barRgb: string;
  borderRgba: string;
  accentHex: string;
  accentRgb: string;
  secondaryHex: string;
  secondaryRgb: string;
  glowTop: string;
  glowBottom: string;
}

const JOB_THEMES_MAP: Record<JobThemeId, JobThemeProfile> = (
  jobThemesJson as unknown as { themes: Record<JobThemeId, JobThemeProfile> }
).themes;

export function getAllJobThemes(): JobThemeProfile[] {
  return Object.values(JOB_THEMES_MAP);
}

export function getJobThemeById(id: JobThemeId): JobThemeProfile {
  return JOB_THEMES_MAP[id] ?? JOB_THEMES_MAP.civilian_classic;
}

/**
 * Resolves the active Datapad UI theme from the character's current job, faction, and Force alignment.
 * Data-driven from src/data/job_themes.json.
 */
export function resolveJobThemeProfile(
  state: CharacterState | null | undefined,
  catalog: GameCatalog | null | undefined
): JobThemeProfile {
  if (!state || !state.currentJobId || !catalog) {
    return JOB_THEMES_MAP.civilian_classic;
  }

  const job: JobData | undefined = catalog.jobs.find((j) => j.id === state.currentJobId);
  if (!job) {
    return JOB_THEMES_MAP.civilian_classic;
  }

  const combined = `${job.title} ${job.rankLabel} ${job.faction}`.toLowerCase();
  const { trackCategory } = classifyCareerAuthorityTrack(job);

  // Dark Force / Sith / Inquisitorius
  if (
    trackCategory === 'force' &&
    (job.faction === 'sith_empire' ||
      job.faction === 'one_sith' ||
      /\b(sith|darth|inquisitor|acolyte|marauder|assassin|dark council|dark lord|hand)\b/.test(
        combined
      ) ||
      state.forceAlignment <= -25)
  ) {
    return JOB_THEMES_MAP.sith_holocron;
  }

  // Light Force / Jedi / Je'daii
  if (trackCategory === 'force') {
    return JOB_THEMES_MAP.jedi_sanctuary;
  }

  // Mandalorian Creed & Clan Command
  if (job.faction === 'mandalorians' || /\b(mandalorian|mand'alor|rally master|supercommando)\b/.test(combined)) {
    return JOB_THEMES_MAP.mandalorian_clan;
  }

  // Imperial / First Order Military, ISB, Moff & Fleet Command
  if (
    (job.faction === 'galactic_empire' ||
      job.faction === 'first_order' ||
      job.faction === 'imperial_remnant' ||
      job.faction === 'fel_empire') &&
    (trackCategory === 'military' || /\b(isb|compnor|moff|grand moff|imperial|stormtrooper|tie|death trooper|admiral)\b/.test(combined))
  ) {
    return JOB_THEMES_MAP.imperial_command;
  }

  // Underworld, Syndicate & Bounty Guild
  if (trackCategory === 'underworld') {
    return JOB_THEMES_MAP.underworld_syndicate;
  }

  // Political, Senate, Diplomatic & Executive (including all elected positions)
  if (trackCategory === 'political' || job.id.startsWith('elected_')) {
    return JOB_THEMES_MAP.political_senate;
  }

  // Military & Naval Command (Republic, Rebel, New Republic, CIS, etc.)
  if (trackCategory === 'military') {
    return JOB_THEMES_MAP.military_fleet;
  }

  // Commerce, Engineering, Science & Medical
  return JOB_THEMES_MAP.corporate_science;
}
