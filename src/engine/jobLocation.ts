import type { JobData, GameCatalog, PlanetData } from './types';
import { getPlanetById } from './catalogIndex';

const JOB_PLANET_TITLE_MATCHERS: ReadonlyArray<{ planetId: string; regex: RegExp }> = [
  { planetId: 'coruscant', regex: /\b(coruscant|coruscanti|level 1313)\b/i },
  { planetId: 'tatooine', regex: /\b(tatooine|mos eisley|mos espa)\b/i },
  { planetId: 'naboo', regex: /\b(naboo|theed)\b/i },
  { planetId: 'nar_shaddaa', regex: /\b(nar shaddaa|nar_shaddaa)\b/i },
  { planetId: 'mandalore', regex: /\b(mandalore|sundari)\b/i },
  { planetId: 'korriban', regex: /\b(korriban|moraband)\b/i },
  { planetId: 'lothal', regex: /\b(lothal)\b/i },
  { planetId: 'onderon', regex: /\b(onderon|iziz)\b/i },
  { planetId: 'christophsis', regex: /\b(christophsis)\b/i },
  { planetId: 'dantooine', regex: /\b(dantooine)\b/i },
  { planetId: 'corellia', regex: /\b(corellia|corellian|corsec)\b/i },
  { planetId: 'bespin', regex: /\b(bespin|cloud city|cloud_city)\b/i },
  { planetId: 'kashyyyk', regex: /\b(kashyyyk|kachirho|wroshyr)\b/i },
  { planetId: 'mon_cala', regex: /\b(mon cala|mon calamari|mon_cala|dac)\b/i },
  { planetId: 'csilla', regex: /\b(csilla)\b/i },
  { planetId: 'kamino', regex: /\b(kamino|kaminoan|tipoca)\b/i },
  { planetId: 'mustafar', regex: /\b(mustafar|fortress inquisitorius)\b/i },
  { planetId: 'dathomir', regex: /\b(dathomir)\b/i },
  { planetId: 'canto_bight', regex: /\b(canto bight|canto_bight|cantonica)\b/i },
  { planetId: 'dagobah', regex: /\b(dagobah)\b/i },
  { planetId: 'exegol', regex: /\b(exegol)\b/i },
  { planetId: 'alderaan', regex: /\b(alderaan|alderaanian)\b/i },
  { planetId: 'kuat', regex: /\b(kuat)\b/i },
  { planetId: 'tython', regex: /\b(tython)\b/i },
  { planetId: 'jakku', regex: /\b(jakku)\b/i },
  { planetId: 'ord_mantell', regex: /\b(ord mantell|ord_mantell)\b/i },
  { planetId: 'ryloth', regex: /\b(ryloth)\b/i },
  { planetId: 'geonosis', regex: /\b(geonosis|geonosian)\b/i },
  { planetId: 'kessel', regex: /\b(kessel)\b/i },
  { planetId: 'hoth', regex: /\b(hoth|echo base)\b/i },
  { planetId: 'endor', regex: /\b(endor)\b/i },
  { planetId: 'scarif', regex: /\b(scarif)\b/i },
  { planetId: 'taris', regex: /\b(taris)\b/i },
  { planetId: 'malachor', regex: /\b(malachor)\b/i },
  { planetId: 'odessen', regex: /\b(odessen)\b/i },
  { planetId: 'ilum', regex: /\b(ilum|starkiller)\b/i },
];

/**
 * Resolves any specific charted planet(s) a career role is stationed on,
 * either from explicit job.requirements.planetIds or when a planet / planetary landmark
 * is named in the job's title or identifier.
 */
export function getRequiredPlanetsForJob(
  job: JobData,
  catalog: GameCatalog
): PlanetData[] {
  const matchedIds = new Set<string>();

  if (Array.isArray(job.requirements?.planetIds) && job.requirements.planetIds.length > 0) {
    for (const pid of job.requirements.planetIds) {
      if (pid) matchedIds.add(pid);
    }
  } else if(!job.civilianInstitution) {
    const titleAndId = `${job.title} ${job.id}`;
    for (const matcher of JOB_PLANET_TITLE_MATCHERS) {
      if (matcher.regex.test(titleAndId)) {
        matchedIds.add(matcher.planetId);
      }
    }
  }

  if (matchedIds.size === 0) return [];
  const planets: PlanetData[] = [];
  for (const pid of matchedIds) {
    const p = getPlanetById(catalog, pid);
    if (p) planets.push(p);
  }
  return planets;
}

