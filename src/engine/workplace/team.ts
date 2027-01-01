import { careerAttendance, activeEmployer, careerNetwork } from '../careerNetwork';
import { ADULT_AGE } from '../enginePrimitives';
import { isJobAgeEligible } from '../ageAndRoleGates';
import { prependChronicle } from '../chronicle/entries';
import { getJobById } from '../catalogIndex';
import { makeUniqueChronicleId } from '../chronicleIds';
import type { CharacterState, GameCatalog, RelationshipRecord } from '../types';

export interface WorkplaceRoster {
  boss?: RelationshipRecord;
  coworker?: RelationshipRecord;
  rival?: RelationshipRecord;
  teamCount: number;
}

export function getWorkplaceRoster(state: CharacterState): WorkplaceRoster {
  const employer=careerNetwork(state).active?.id;
  const living = (state.relationships ?? []).filter((r) => r.alive !== false && !r.detained && (!r.workplaceEmployer||!employer||r.workplaceEmployer===employer));
  const byAff = (a: RelationshipRecord, b: RelationshipRecord) => b.affinity - a.affinity;
  const boss = living.filter((r) => r.role === 'Boss').sort(byAff)[0];
  const coworker = living.filter((r) => r.role === 'Coworker').sort(byAff)[0];
  const rival = living.filter((r) => r.role === 'Rival').sort(byAff)[0];
  const teamCount = [boss, coworker, rival].filter(Boolean).length;
  return { boss, coworker, rival, teamCount };
}

const TEAM_NAMES = {
  boss: ['Director Tala Korr', 'Captain Vexen Daro', 'Foreman Rinn Halcyon', 'Supervisor Nera Olan'],
  coworker: ['Jaro Pell', 'Sora Ven', 'Kaelen Brec', 'Lira Thorne'],
  rival: ['Daxen Mire', 'Cade Rook', 'Vela Ordo', 'Bram Kryze'],
} as const;

function pickTeamName(
  pool: readonly string[],
  existing: RelationshipRecord[],
  seed: number
): string {
  const taken = new Set(existing.map((r) => r.name.toLowerCase()));
  for (let i = 0; i < pool.length; i++) {
    const candidate = pool[(Math.abs(seed) + i) % pool.length];
    if (!taken.has(candidate.toLowerCase())) return candidate;
  }
  return pool[0];
}

export function meetWorkplaceTeam(
  state: CharacterState,
  catalog: GameCatalog
): { success: boolean; state: CharacterState; message: string } {
  if (state.age < ADULT_AGE || !state.alive || state.prison) {
    return { success: false, state, message: 'Unavailable right now.' };
  }
  const job = getJobById(catalog, state.currentJobId);
  if (!job || !isJobAgeEligible(state.age, job)) {
    return { success: false, state, message: 'Take a job first to meet your workplace team.' };
  }
  const lock=careerAttendance(state,catalog).dutyLock;if(lock)return {success:false,state,message:lock};
  const employer=activeEmployer(state,catalog);
  const roster = getWorkplaceRoster(state);
  if (roster.teamCount >= 3) {
    return { success: false, state, message: 'Your supervisor, teammate, and rival are already on your roster.' };
  }

  const nextRels = [...state.relationships];
  const added: string[] = [];
  const seed = Math.abs(state.currentYear) + state.age + nextRels.length;

  if (!roster.boss) {
    const name = pickTeamName(TEAM_NAMES.boss, nextRels, seed);
    nextRels.push({
      id: `wp_boss_${state.currentYear}_${nextRels.length}`,
      name,
      role: 'Boss',
      species: state.speciesName || 'Human',
      speciesId: state.speciesId || 'human',
      affinity: 56,
      age: Math.max(26, state.age + 9),
      occupation: `${job.title} Lead`,
      alive: true,
      workplaceEmployer: employer?.id,
      currentPlanetId: employer?.planetId??state.currentPlanetId,
    });
    added.push(`${name} (Boss)`);
  }
  if (!roster.coworker) {
    const name = pickTeamName(TEAM_NAMES.coworker, nextRels, seed + 1);
    nextRels.push({
      id: `wp_coworker_${state.currentYear}_${nextRels.length}`,
      name,
      role: 'Coworker',
      species: state.speciesName || 'Human',
      speciesId: state.speciesId || 'human',
      affinity: 62,
      age: Math.max(18, state.age + 1),
      occupation: job.title,
      alive: true,
      workplaceEmployer: employer?.id,
      currentPlanetId: employer?.planetId??state.currentPlanetId,
    });
    added.push(`${name} (Coworker)`);
  }
  if (!roster.rival) {
    const name = pickTeamName(TEAM_NAMES.rival, nextRels, seed + 2);
    nextRels.push({
      id: `wp_rival_${state.currentYear}_${nextRels.length}`,
      name,
      role: 'Rival',
      species: state.speciesName || 'Human',
      speciesId: state.speciesId || 'human',
      affinity: 32,
      age: Math.max(18, state.age + 2),
      occupation: job.title,
      alive: true,
      workplaceEmployer: employer?.id,
      currentPlanetId: employer?.planetId??state.currentPlanetId,
    });
    added.push(`${name} (Rival)`);
  }

  const entry = {
    id: makeUniqueChronicleId('workplace_team', state.currentYear, state.chronicle, state.age),
    year: state.currentYear,
    age: state.age,
    type: 'career' as const,
    title: `Joined the Floor · ${job.title}`,
    body: `You got to know the team at ${employer?.name??job.title}: ${added.join(', ')}.`,
  };

  return {
    success: true,
    message: `Met your workplace team: ${added.join(', ')}.`,
    state: {
      ...state,
      relationships: nextRels,
      chronicle: prependChronicle(entry, state.chronicle),
    },
  };
}
