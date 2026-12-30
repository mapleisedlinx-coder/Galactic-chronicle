import type { JobData } from './types';
import { getJobArchetype } from './careerCategories';
import { getMeritSpecialty, type MeritSpecialty } from './simulation/jobMeritProfiles';

/** Role-specific costume photography is separate from the lifelong face atlas.
 * A role's actual employer and specialty, not its era prefix, select clothing. */
export type JobCostume =
  | 'shadow_freight' | 'syndicate' | 'merchant' | 'farmer' | 'clinic' | 'science'
  | 'engineer' | 'droid_tech' | 'freight' | 'salvage' | 'archive' | 'civic'
  | 'finance' | 'hospitality' | 'civilian_flight' | 'formal';

export const JOB_COSTUMES: readonly JobCostume[] = [
  'shadow_freight','syndicate','merchant','farmer','clinic','science','engineer','droid_tech',
  'freight','salvage','archive','civic','finance','hospitality','civilian_flight','formal',
];
export const SPECIALTY_COSTUMES: Partial<Record<MeritSpecialty, JobCostume>> = {
  smuggling:'shadow_freight', syndicate:'syndicate', bounty:'salvage', trade:'merchant',
  agriculture:'farmer', medicine:'clinic', research:'science', engineering:'engineer',
  droids:'droid_tech', forging:'engineer', logistics:'freight', salvage:'salvage',
  relic:'archive', governance:'civic', diplomacy:'civic', intelligence:'formal', justice:'civic',
  finance:'finance', hospitality:'hospitality', media:'formal', pilot:'civilian_flight',
  racing:'civilian_flight', navy:'freight', service:'formal',
};
const ERA_PREFIX = /^(?:v314_)?(?:dawn_of_jedi|great_hyperspace_war|mandalorian_wars|jedi_civil_war|old_republic|new_sith_wars|high_republic|late_republic|clone_wars|reign_of_empire|age_of_rebellion|new_republic|rise_of_first_order|new_jedi_order|legacy_era)_/;
export function portraitRoleFacts(job:JobData|undefined, title?:string|null, id?:string|null) {
  const roleText = (job?.title || title || (id ?? '').replace(ERA_PREFIX,'')).replaceAll('_',' ').toLowerCase();
  const arch=job ? getJobArchetype(job) : undefined;
  const specialty=job ? getMeritSpecialty(job,arch!) : undefined;
  const service=job ? (arch==='military_combat'||arch==='pilot_navy') : /\b(army|navy|naval|military|fleet|trooper|stormtrooper|starfighter|commando|officer|admiral|marshal|commander|general|colonel|sergeant)\b/.test(roleText);
  const pilot=job ? specialty==='pilot' : /\b(pilot|starfighter|x-wing|flight|squadron)\b/.test(roleText);
  const costume= job?.civilianInstitution && /archive|records|collection|heritage|historical/.test(roleText) && ['research','media','service'].includes(specialty??'') ? 'archive' as const : specialty ? SPECIALTY_COSTUMES[specialty] : (
    /spice runner|smuggl|contraband|shadow vigo/.test(roleText)?'shadow_freight':
    /syndicate|cartel|vigo/.test(roleText)?'syndicate':
    /medic|healer|doctor|surgeon|clinic/.test(roleText)?'clinic':
    /archive|librarian|relic/.test(roleText)?'archive':
    /farmer|farm|harvest/.test(roleText)?'farmer':
    /engineer|mechanic|armorer/.test(roleText)?'engineer':
    /pilot|racer/.test(roleText)?'civilian_flight':
    /merchant|shop|trader/.test(roleText)?'merchant':
    /cargo|freight/.test(roleText)?'freight':
    /bank|financ/.test(roleText)?'finance':
    /scientist|research/.test(roleText)?'science':
    /senator|diplomat|administrator/.test(roleText)?'civic':undefined
  );
  // Military-themed artisan, scientist, medic and freight jobs are not infantry.
  const civilianWork=Boolean(specialty && !['infantry','recon','navy','pilot','mandalorian','force','jedi','sith'].includes(specialty)) ||
    Boolean(costume && !service);
  return {roleText,arch,specialty,service,pilot,costume,civilianWork};
}

/** A representative worker, never a replacement for the player's actual face. */
export function rolePortraitSrc(job: JobData): string | undefined {
  const facts=portraitRoleFacts(job);
  const costume=facts.costume;
  return costume && (facts.civilianWork || !facts.service)
    ? './art/job-portraits/'+costume+'.webp' : undefined;
}
