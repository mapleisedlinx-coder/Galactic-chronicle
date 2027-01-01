import type { CharacterState as Life, GameCatalog, JobData, RelationshipRecord as Person } from '../types';
import { getJobById,getJobsForEra } from '../catalogIndex';
import { getJobArchetype } from '../careerCategories';
import { getRequiredPlanetsForJob } from '../jobLocation';
import { isJobAgeEligible } from '../ageAndRoleGates';
import { activeServiceComrade } from '../lifeSaga/service';
import { identityFor, socialRoll } from './personality';

const requiredWorlds=new WeakMap<GameCatalog,WeakMap<JobData,string[]>>();
function postingWorlds(c:GameCatalog,j:JobData):string[]{
  let map=requiredWorlds.get(c);if(!map){map=new WeakMap();requiredWorlds.set(c,map);}
  let worlds=map.get(j);if(!worlds){worlds=getRequiredPlanetsForJob(j,c).map(p=>p.id);map.set(j,worlds);}return worlds;
}
function eligible(s:Life,c:GameCatalog,r:Person,j:JobData,faction:string):boolean{
  const sp=r.speciesId??r.species.toLowerCase().replace(/[^a-z0-9]+/g,'_');
  const req=j.requirements;
  const worlds=postingWorlds(c,j);
  const place=r.currentPlanetId;
  if(!place||!c.planets.some(p=>p.id===place)||worlds.length&&!worlds.includes(place))return false;
  return j.era.includes(s.eraId)&&j.faction===faction&&isJobAgeEligible(r.age??0,j)&&
    j.rankTier>=1&&j.rankTier<=6&&!j.serviceGroup&&!j.civilianInstitution&&!req.originId&&!req.force.requiredSensitive&&!req.force_sensitivity&&
    (!req.species?.length||req.species.includes(sp))&&(!req.planetIds?.length||!!r.currentPlanetId&&req.planetIds.includes(r.currentPlanetId))&&
    ['military_combat','pilot_navy'].includes(getJobArchetype(j));
}
/** A published contact role is not proof of a live local appointment. Historical titles
 * remain visible, but only this verified source may confer current role context. */
export function verifiedAutonomousPosting(s:Life,c:GameCatalog,r:Person):JobData|undefined{
  const profile=r.autonomousLife,posting=profile?.posting;
  if(r.alive===false||r.detained||profile?.contactId!==r.id||profile.careerStep<=0||!posting||posting.training||posting.faction!==profile.factionId||!r.currentPlanetId||!c.planets.some(p=>p.id===r.currentPlanetId))return;
  const job=getJobById(c,posting.id);
  if(!job||job.faction!==posting.faction||!job.era.includes(s.eraId)||!isJobAgeEligible(r.age??0,job)||r.occupation!==job.title)return;
  const worlds=postingWorlds(c,job),explicit=job.requirements.planetIds;
  if(worlds.length&&!worlds.includes(r.currentPlanetId)||explicit?.length&&!explicit.includes(r.currentPlanetId))return;
  return job;
}
export type AutonomousPosting={id:string;years:number;faction:string;education:string[];training?:string};
type Posting=AutonomousPosting;
const catalogEntries=new WeakMap<GameCatalog,Map<string,JobData[]>>();
function entries(c:GameCatalog,era:string,faction:string){
  let cache=catalogEntries.get(c);if(!cache){cache=new Map();catalogEntries.set(c,cache);}
  const key=era+'/'+faction;
  let rows=cache.get(key);if(!rows){rows=getJobsForEra(c,era,faction).filter(j=>j.rankTier===1&&!j.serviceGroup&&['military_combat','pilot_navy'].includes(getJobArchetype(j))).sort((a,b)=>a.id.localeCompare(b.id));cache.set(key,rows);}
  return rows;
}
/** NPCs enter an authentic active-era ladder and earn advancement only through
 * their own tenure and ambition. Their career never follows the player's rank.
 * Specialized origins/Force/planet restrictions are honored. */
export function chooseAutonomousPosting(s:Life,c:GameCatalog,r:Person,faction:string,prior?:Posting):{posting:Posting;job:JobData;changed:boolean;declined?:string}|undefined {
  if(r.alive===false||r.detained||(r.age??0)<18||faction==='independent_civilian'||activeServiceComrade(s,c,r)||r.serviceIdentity?.status==='kia'||r.serviceIdentity?.status==='captured')return;
  if(r.serviceIdentity&&faction!==(r.autonomousLife?.factionId??r.serviceIdentity.factionId))return;
  if(r.serviceIdentity&&['deserted','defected'].includes(r.serviceIdentity.status)&&(!r.serviceIdentity.factionId||r.serviceIdentity.factionId===faction))return;
  const ident=identityFor(r);
  const current=prior&&getJobById(c,prior.id);
  if(current&&prior.faction===faction&&eligible(s,c,r,current,faction)){
    const years=prior.years+1;
    const education=Array.isArray(prior.education)?prior.education:[];
    if(prior.training){
      if(years<2)return {posting:{...prior,years,education},job:current,changed:false};
      return {posting:{...prior,years:0,education:[...new Set([...education,prior.training])],training:undefined},job:current,changed:true};
    }
    const nextIds=[current.promotionPath.nextJobId,...(current.promotionPath.branchJobIds??[])].filter((id):id is string=>!!id);
    const next=nextIds.map(id=>getJobById(c,id)).find((j):j is JobData=>!!j&&j.rankTier>current.rankTier&&eligible(s,c,r,j,faction));
    const qualified=next&&years>=Math.max(3,current.promotionPath.yearsRequired??0)+Math.floor((100-ident.traits.ambition)/25);
    if(qualified&&socialRoll(r.id,s.currentYear,'posting-advancement')<.32+ident.traits.ambition*.004){
      // The contact—not the player's standing—decides whether to accept.
      if((ident.values.includes('security')||ident.values.includes('family')||ident.traits.ambition<45)&&socialRoll(r.id,s.currentYear,'posting-decline')<.24)
        return {posting:{...prior,years,education},job:current,changed:false,declined:next.title};
      if(next.requirements.education&&!education.includes(next.requirements.education))
        return {posting:{id:current.id,years:0,faction,education,training:next.requirements.education},job:current,changed:true};
      return {posting:{id:next.id,years:0,faction,education},job:next,changed:true};
    }
    return {posting:{id:current.id,years,faction,education},job:current,changed:false};
  }
  const candidates=entries(c,s.eraId,faction).filter(j=>eligible(s,c,r,j,faction));
  if(!candidates.length)return;
  const wantsFlight=ident.goal==='discovery'||socialRoll(r.id,0,'naval-interest')<.5;
  const preferred=candidates.filter(j=>getJobArchetype(j)===(wantsFlight?'pilot_navy':'military_combat')&&j.promotionPath.nextJobId);
  const rows=preferred.length?preferred:candidates;
  const j=rows[Math.floor(socialRoll(r.id,s.currentYear,'posting-entry')*rows.length)];
  return {posting:{id:j.id,years:0,faction,education:prior?.education??[],training:j.requirements.education&&!prior?.education?.includes(j.requirements.education)?j.requirements.education:undefined},job:j,changed:true};
}
