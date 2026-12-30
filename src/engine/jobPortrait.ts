import type { JobData } from './types';
import { getJobArchetype } from './careerCategories';
import { getMeritSpecialty, type MeritSpecialty } from './simulation/jobMeritProfiles';

/** Role-specific costume photography is separate from the lifelong face atlas.
 * A role's actual employer and specialty, not its era prefix, select clothing. */
export type JobCostume =
  | 'shadow_freight' | 'syndicate' | 'merchant' | 'farmer' | 'clinic' | 'science'
  | 'engineer' | 'droid_tech' | 'freight' | 'salvage' | 'archive' | 'civic'
  | 'finance' | 'hospitality' | 'civilian_flight' | 'formal'
  | 'republic_ground' | 'republic_navy' | 'imperial_navy' | 'imperial_flight'
  | 'rebel_ground' | 'rebel_flight' | 'resistance_navy' | 'new_republic_navy'
  | 'first_order_navy' | 'chiss_service' | 'separatist_service' | 'sith_service'
  | 'jedi_robe' | 'sith_robe' | 'mando_armor' | 'force_robes'
  | 'clone_armor' | 'imperial_armor' | 'first_order_armor' | 'imperial_ground' | 'sith_silver_armor';

export const JOB_COSTUMES: readonly JobCostume[] = [
  'shadow_freight','syndicate','merchant','farmer','clinic','science','engineer','droid_tech',
  'freight','salvage','archive','civic','finance','hospitality','civilian_flight','formal',
  'republic_ground','republic_navy','imperial_navy','imperial_flight',
  'rebel_ground','rebel_flight','resistance_navy','new_republic_navy',
  'first_order_navy','chiss_service','separatist_service','sith_service',
  'jedi_robe','sith_robe','mando_armor','force_robes',
  'clone_armor','imperial_armor','first_order_armor','imperial_ground','sith_silver_armor',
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
  const service=job ? (!job.civilianInstitution&&(arch==='military_combat'||arch==='pilot_navy')) : /\b(army|navy|naval|military|fleet|trooper|stormtrooper|starfighter|commando|officer|admiral|marshal|commander|general|colonel|sergeant)\b/.test(roleText);
  const groundCrew=/\b(walker|at-at|at-st|at-te|ground vehicle)\b/.test(roleText)||Boolean(job&&arch==='military_combat');
  const pilot=!groundCrew&&(job ? specialty==='pilot' : /\b(pilot|starfighter|x-wing|flight|squadron)\b/.test(roleText));
  const costume:JobCostume|undefined= job?.civilianInstitution && /archive|records|collection|heritage|historical/.test(roleText) && ['research','media','service'].includes(specialty??'') ? 'archive' as const : specialty ? SPECIALTY_COSTUMES[specialty] : (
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
  const civilianWork=Boolean(job?.civilianInstitution)||Boolean(specialty && !['infantry','recon','navy','pilot','mandalorian','force','jedi','sith'].includes(specialty)) ||
    Boolean(costume && !service);
  return {roleText,arch,specialty,service,pilot,costume,civilianWork,groundCrew};
}

/** Every art key denotes an original representative (not a specific playable
 * character). Shared portraits are deliberately representative of a role
 * family; a player's actual face continues to use their own species/lineage. */
export type ServiceHelmet = 'clone_phase1'|'clone_phase2'|'imperial'|'imperial_pilot'|'imperial_scout'|'first_order'|'first_order_pilot'|'sith_trooper'|'sith_silver';
export type HelmetPortrait = ServiceHelmet|'mandalorian'|'mandalorian_pilot'|'mandalorian_dark_pilot'|'neo_crusader';

export function isHelmetCompatibleSpecies(speciesId:string):boolean {
  // No standard humanoid shell is ever forced onto an alien with horns, lekku,
  // montrals, external breathing apparatus or a nonhuman chassis.
  return ['human','clone','chiss','mirialan','miraluka'].includes(speciesId);
}

export function serviceRoleHelmet(faction:string, roleText:string, pilot:boolean, era:string|undefined, year?:number, clone=false):ServiceHelmet|undefined {
  if(faction==='galactic_republic'&&clone) return year!=null&&year>=-21?'clone_phase2':'clone_phase1';
  // Only actual frontline specialties can call this. Navy/command appointments
  // get an exposed uniform, not a trooper helmet because of their faction.
  if(faction==='galactic_empire') {
    if(pilot||/\btie\b/.test(roleText))return 'imperial_pilot';
    if(/scout|recon|pathfinder/.test(roleText))return 'imperial_scout';
    if(/trooper|stormtrooper|infantry|commando|marksman/.test(roleText))return 'imperial';
  }
  if(faction==='first_order') {
    if(pilot||/\btie\b/.test(roleText))return 'first_order_pilot';
    if(/trooper|stormtrooper|infantry|commando/.test(roleText))return 'first_order';
  }
  if(faction==='sith_empire'&&/trooper|infantry|marksman|vanguard/.test(roleText))return era==='jedi_civil_war'?'sith_silver':'sith_trooper';
}

/** The catalog groups the remnant ladder under the future First Order
 * faction. During the New Republic only these old Imperial-remnant jobs wear
 * Imperial service costumes; this never changes their gameplay allegiance. */
export function portraitServiceFaction(job:JobData|undefined,faction:string,era?:string,title?:string|null):string {
  const employer=job?.faction??faction;
  const historical=era??job?.era?.[0];
  if(employer==='first_order'&&historical==='new_republic'&&(/remnant/i.test(job?.title??title??'')||/^nr_fo_remnant/.test(job?.id??'')))return 'galactic_empire';
  return employer;
}

export function serviceCostume(faction:string, pilot:boolean, navy:boolean):JobCostume {
  switch(faction){
    case 'galactic_republic':return pilot||navy?'republic_navy':'republic_ground';
    case 'galactic_empire':return pilot?'imperial_flight':navy?'imperial_navy':'imperial_ground';
    case 'first_order':return pilot?'imperial_flight':'first_order_navy';
    case 'rebel_alliance':return pilot?'rebel_flight':navy?'resistance_navy':'rebel_ground';
    case 'resistance':return pilot?'rebel_flight':'resistance_navy';
    case 'new_republic':return pilot?'rebel_flight':'new_republic_navy';
    case 'chiss_ascendancy':return 'chiss_service';
    case 'cis_separatists':return 'separatist_service';
    case 'sith_empire':return 'sith_service';
    case 'mandalorians':return 'mando_armor';
    default:return navy?'new_republic_navy':'rebel_ground';
  }
}

function factionCivilianPortrait(job:JobData, facts:ReturnType<typeof portraitRoleFacts>):string {
  const {costume,specialty,roleText}=facts;
  if(job.civilianInstitution) return job.faction==='chiss_ascendancy'&&specialty==='service'&&job.rankTier>=6?'chiss_civilian':costume??'formal';
  switch(specialty){
    case 'medicine':return /naval|fleet|field medic|medical corps|frontline|garrison/.test(roleText)&&job.faction!=='independent_civilian'&&!job.requirements.species?.includes('human')?'naval_medic':'clinic';
    case 'logistics':return job.faction!=='independent_civilian'&&/army|field|fleet|quartermaster|military/.test(roleText)?'field_logistics':'freight';
    case 'bounty':return 'bounty_hunter';
    case 'racing':return 'racer';
    case 'justice':return 'magistrate';
    case 'governance':return job.faction==='sith_empire'&&job.rankTier>=7?'sith_court':'governor';
    case 'diplomacy':return /senat|chancellor/.test(roleText)?'senator':'diplomat';
    case 'intelligence':return 'intelligence_analyst';
    case 'media':return /engineer|technician|broadcast tech/.test(roleText)?'holonet_tech':'journalist';
    case 'forging':return job.faction==='mandalorians'?'mando_armorer':'artisan';
    case 'smuggling':return job.faction==='pyke_syndicate'?'pyke_freight':'shadow_freight';
    case 'syndicate':return job.faction==='crimson_dawn'?'crimson_broker':job.faction==='hutt_cartel'&&/enforcer|guard/.test(roleText)?'hutt_enforcer':'syndicate';
    case 'trade':return /wookiee/.test(roleText)?'wookiee_captain':/owner|executive|magnate|director/.test(roleText)?'business_leader':'merchant';
    case 'service':return 'service_worker';
    case 'pilot':return /flight instructor|academy instructor/.test(roleText)?'flight_instructor':/scout|recon/.test(roleText)?'recon_pilot':job.faction==='independent_civilian'&&/pilot/.test(roleText)?'frontier_pilot':'civilian_flight';
    case 'relic':return 'archive';
    default:return costume??'formal';
  }
}

/** Deterministic complete job illustration matching the actual employer and
 * profession, including generated roles. Year is optional for Clone Wars
 * armor phases; without a supplied date use the early-war phase. */
export function rolePortraitId(job: JobData, currentYear?:number): string {
  const facts=portraitRoleFacts(job);
  const {roleText,specialty,service,pilot,civilianWork}=facts;
  const era=job.era?.[0];
  const faction=portraitServiceFaction(job,job.faction,era);
  const species=job.requirements.species??[];
  if(job.serviceGroup==='battle_droid')return /\bb2\b/.test(roleText)?'battle_droid_b2':'battle_droid_b1';
  if(job.serviceGroup==='clone'||species.length===1&&species[0]==='clone'){
    if(faction==='galactic_republic'&&service&&!civilianWork&&pilot)return 'clone_pilot';
    if(faction==='galactic_republic'&&service&&!civilianWork)return currentYear!=null&&currentYear>=-21?'clone_phase2':'clone_phase1';
    if(faction==='galactic_empire')return 'imperial_clone';
    if(faction==='rebel_alliance')return 'rebel_clone';
    if(specialty==='medicine')return 'clone_medic';
    return 'clone_veteran';
  }
  if(species.length===1&&species[0]==='droid')return /astromech/.test(roleText)?'astromech_droid':'protocol_droid';
  if(specialty==='jedi')return /padawan|youngling|initiate|apprentice/.test(roleText)?'jedi_apprentice':era==='new_jedi_order'?'new_jedi_guardian':'jedi_knight';
  if(specialty==='sith')return /acolyte|apprentice|initiate/.test(roleText)?'sith_acolyte':/inquisitor/.test(roleText)?'sith_inquisitor':'sith_lord';
  if(specialty==='force')return faction==='galactic_empire'&&era==='legacy_era'?'imperial_knight':era==='dawn_of_jedi'?'jedaii_scholar':'force_scholar';
  if(civilianWork||job.civilianInstitution)return factionCivilianPortrait(job,facts);
  if(faction==='mandalorians'&&(service||specialty==='mandalorian')){
    if(pilot)return job.rankTier>=9?'mandalorian_dark_pilot':'mandalorian_pilot';
    return era==='mandalorian_wars'||/neo.crusader/.test(roleText)?'neo_crusader':'mandalorian';
  }
  if(service){
    const navy=specialty==='navy'||facts.arch==='pilot_navy'&&!pilot;
    const helmet=serviceRoleHelmet(faction,roleText,pilot,era,currentYear,false);
    if(helmet)return helmet;
    if(faction==='galactic_empire'&&facts.groundCrew)return 'imperial_ground';
    switch(faction){
      case 'galactic_republic':return pilot?'republic_pilot':navy?'republic_navy':job.rankTier>=10?'republic_commander':'republic_ground';
      case 'galactic_empire':return 'imperial_navy';
      case 'first_order':return 'first_order_navy';
      case 'rebel_alliance':return pilot?'rebel_pilot_reference':navy?'resistance_navy':'rebel_ground';
      case 'resistance':return pilot?'rebel_flight':'resistance_navy';
      case 'new_republic':return navy?(job.rankTier>=10?'moncal_admiral':'new_republic_navy'):pilot?'rebel_flight':'rebel_ground';
      case 'chiss_ascendancy':return navy||pilot?'chiss_navy':'chiss_ground';
      case 'cis_separatists':return 'separatist_navy';
      case 'sith_empire':return navy||pilot?'sith_navy':era==='jedi_civil_war'?'sith_silver':'sith_trooper';
      case 'corporate_sector_authority':return 'corporate_security';
      default:return specialty==='recon'?'recon_scout':'republic_commander';
    }
  }
  return factionCivilianPortrait(job,facts);
}
export function rolePortraitSrc(job:JobData,currentYear?:number):string {
  return './art/job-portraits/'+rolePortraitId(job,currentYear)+'.webp';
}
