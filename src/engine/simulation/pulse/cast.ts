import { activeEmployer } from '../../careerNetwork';
import { isJobAgeEligible } from '../../ageAndRoleGates';
import { prependChronicle } from '../../chronicle/entries';
import { ADULT_AGE, makeLogId } from '../../enginePrimitives';
import type { RngFn } from '../../enginePrimitives';
import { getEraById, getJobById, getCurrentPlanet } from '../../catalogIndex';
import { isBusinessOwnerJob } from '../../venuePortfolio';
import type { CharacterState, GameCatalog, RelationshipRecord } from '../../types';
import { pick, makeUniqueNpcName } from './choices';

/**
 * 1. LIVING CAST AUTO-POPULATION
 * Organically introduces Classmates (ages 6-15), Boss & Coworkers (when employed),
 * and Admirers/Rivals (as adulthood & prestige unfold) so every character enjoys a rich 8-14 person circle.
 */
export function tickLivingCastYear(
  state: CharacterState,
  catalog: GameCatalog,
  rng: RngFn
): CharacterState {
  if (!state.alive || state.prison) return state;
  const rels = state.relationships ?? [];
  const living = rels.filter((r) => r.alive !== false);
  if (living.length >= 15) return state;

  const era = getEraById(catalog, state.eraId) ?? catalog.eras[0];
  const world = getCurrentPlanet(state, catalog)?.name ?? state.homeworld ?? 'Coruscant';
  const pickSpecies = () => pick(era?.speciesPool ?? [{ name: 'Human', id: 'human' }], rng);

  // A. Childhood Classmates & Neighborhood Friends (ages 6-16)
  if (state.age >= 6 && state.age <= 16) {
    const youthFriends = living.filter((r) => r.role === 'Classmate' || r.role === 'Friend');
    if (youthFriends.length < 3 && rng() < 0.42) {
      const sp = pickSpecies();
      const name = makeUniqueNpcName(rels, rng);
      const role = state.age <= 15 ? 'Classmate' : 'Friend';
      const newRec: RelationshipRecord = {
        id: `rel_cast_${state.currentYear}_${rels.length}`,
        name,
        role,
        species: sp.name,
        speciesId: sp.id,
        age: Math.max(5, state.age + (rng() < 0.5 ? 0 : rng() < 0.5 ? 1 : -1)),
        affinity: 60 + Math.floor(rng() * 18),
        alive: true,
        currentPlanetId: state.currentPlanetId,
        currentHomeworld: world,
        loreBio: `Met during academy drills on ${world}.`,
      };
      return {
        ...state,
        relationships: [...rels, newRec],
        chronicle: prependChronicle({
            id: makeLogId('cast_school', state.currentYear, state.age, state.chronicle.length + 1),
            year: state.currentYear,
            age: state.age,
            type: 'life' as const,
            title: `New ${role}: ${name}`,
            body: `You hit it off with ${name} (${sp.name}) after trading notes on ${world}.`,
          }, state.chronicle),
      };
    }
  }

  // B. Workplace Boss & Coworkers (ages 18+, employed)
  // Company staff belong to the business system; an owner is not employed by a fictional supervisor.
  if (state.age >= ADULT_AGE && state.currentJobId && !isBusinessOwnerJob(state.currentJobId)) {
    const job = getJobById(catalog, state.currentJobId);
    const employer=activeEmployer(state,catalog);
    const roster=living.filter(r=>!r.workplaceEmployer||r.workplaceEmployer===employer?.id);
    const hasBoss = roster.some((r) => r.role === 'Boss');
    if (job && isJobAgeEligible(state.age,job) && !hasBoss && rng() < 0.65) {
      const sp = pickSpecies();
      const name = makeUniqueNpcName(rels, rng);
      const newBoss: RelationshipRecord = {
        id: `rel_boss_${state.currentYear}_${rels.length}`,
        name,
        role: 'Boss',
        workplaceEmployer:employer?.id,
        species: sp.name,
        speciesId: sp.id,
        age: Math.max(state.age + 7, 31 + Math.floor(rng() * 14)),
        affinity: 52 + Math.floor(rng() * 16),
        alive: true,
        currentPlanetId: employer?.planetId??state.currentPlanetId,
        currentHomeworld: catalog.planets.find(p=>p.id===employer?.planetId)?.name??world,
        occupation: `Senior Director · ${job.title}`,
        loreBio: `Your supervising director during your ${job.title} posting.`,
      };
      return {
        ...state,
        relationships: [...rels, newBoss],
        chronicle: prependChronicle({
            id: makeLogId('cast_boss', state.currentYear, state.age, state.chronicle.length + 1),
            year: state.currentYear,
            age: state.age,
            type: 'career' as const,
            title: `Assigned Supervisor: ${name}`,
            body: `${name} (${sp.name}) now oversees your performance evaluations as ${job.title}.`,
          }, state.chronicle),
      };
    }

    const coworkers = roster.filter((r) => r.role === 'Coworker');
    if (job && isJobAgeEligible(state.age,job) && coworkers.length < 2 && rng() < 0.44) {
      const sp = pickSpecies();
      const name = makeUniqueNpcName(rels, rng);
      const newCoworker: RelationshipRecord = {
        id: `rel_coworker_${state.currentYear}_${rels.length}`,
        name,
        role: 'Coworker',
        workplaceEmployer:employer?.id,
        species: sp.name,
        speciesId: sp.id,
        age: Math.max(18, state.age + Math.floor(rng() * 9) - 3),
        affinity: 55 + Math.floor(rng() * 20),
        alive: true,
        currentPlanetId: employer?.planetId??state.currentPlanetId,
        currentHomeworld: catalog.planets.find(p=>p.id===employer?.planetId)?.name??world,
        occupation: `${job.title} Desk`,
        loreBio: `Worked alongside you on the ${job.title} roster.`,
      };
      return {
        ...state,
        relationships: [...rels, newCoworker],
        chronicle: prependChronicle({
            id: makeLogId('cast_coworker', state.currentYear, state.age, state.chronicle.length + 1),
            year: state.currentYear,
            age: state.age,
            type: 'life' as const,
            title: `New Colleague: ${name}`,
            body: `${name} joined your ${job.title} team—already swapping sector gossip over caf.`,
          }, state.chronicle),
      };
    }
  }

  // C. Adult Admirers, Friends & Sector Rivals (ages 20+, keeps social web vibrant)
  if (state.age >= 20 && living.length < 13 && rng() < 0.22) {
    const sp = pickSpecies();
    const name = makeUniqueNpcName(rels, rng);
    const hasRival = living.some((r) => r.role === 'Rival');
    const spawnRival = !hasRival && (state.credits >= 14000 || (state.highestRankTier ?? 1) >= 2) && rng() < 0.42;
    const role = spawnRival ? 'Rival' : rng() < 0.55 ? 'Admirer' : 'Friend';
    const newContact: RelationshipRecord = {
      id: `rel_social_${state.currentYear}_${rels.length}`,
      name,
      role,
      species: sp.name,
      speciesId: sp.id,
      age: Math.max(19, state.age + Math.floor(rng() * 9) - 4),
      affinity: spawnRival ? 24 + Math.floor(rng() * 14) : 64 + Math.floor(rng() * 18),
      alive: true,
      currentPlanetId: state.currentPlanetId,
      currentHomeworld: world,
      loreBio: spawnRival
        ? `An ambitious rival competing for the same sector limelight on ${world}.`
        : `Crossed paths with you at a lively ${world} cantina gala.`,
    };
    return {
      ...state,
      relationships: [...rels, newContact],
      chronicle: prependChronicle({
          id: makeLogId('cast_social', state.currentYear, state.age, state.chronicle.length + 1),
          year: state.currentYear,
          age: state.age,
          type: 'life' as const,
          title: spawnRival ? `Sector Rival Emerges: ${name}` : `New ${role}: ${name}`,
          body: spawnRival
            ? `${name} openly challenged your standing on ${world}—a rivalry is born.`
            : `${name} (${sp.name}) struck up a warm conversation and asked to stay in touch.`,
        }, state.chronicle),
    };
  }

  return state;
}
