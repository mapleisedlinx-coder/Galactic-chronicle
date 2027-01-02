import {actualCareerStation,recordAssignedServiceAppointment} from './careerNetwork';
import {verifiedOpenCareerRow} from './careerStationCore';
import type { CharacterState, GameCatalog, JobData } from './types';
import { getJobMinimumAge } from './ageAndRoleGates';
import { getJobById } from './catalogIndex';
import { serviceJobGroup, servicePostingId } from './serviceJobCatalog';
import { clamp, closeCurrentCareerEntry, makeLogId } from './enginePrimitives';
import { prependChronicle } from './chronicle/entries';
import { getRequiredPlanetsForJob } from './jobLocation';
import { syncYearlyApCapacity } from './actionPoints';

type Obligation=NonNullable<CharacterState['serviceObligation']>;
export function startingServiceFaction(era:string,species:string,faction:string):string {
 if(species!=='clone')return faction;
 if(era==='clone_wars')return 'galactic_republic';
 if(era==='reign_of_empire'||era==='age_of_rebellion'){
   if(faction==='galactic_empire'||faction==='rebel_alliance')return faction;
   return 'independent_civilian';
 }
 return faction;
}
function initialObligation(s:CharacterState,c:GameCatalog):Obligation|undefined {
 let group:string|undefined, id:string|undefined;
 if(s.speciesId==='clone'){
   group='clone';id=s.eraId==='clone_wars'?'cw_rep_clone_trooper':servicePostingId(s.eraId,group,s.factionId);
 }else if(s.speciesId==='droid'&&s.eraId==='clone_wars'&&s.factionId==='cis_separatists'){
   group='battle_droid';id=servicePostingId(s.eraId,group,s.factionId);
 }else if(s.speciesId==='human'&&s.eraId==='rise_of_first_order'&&s.factionId==='first_order'&&s.originId==='clone_barrack_ward'){
   group='conscript';id=servicePostingId(s.eraId,group,s.factionId);
 }else{
   const jobs=c.jobs.filter(j=>j.era.includes(s.eraId)&&j.faction===s.factionId&&j.rankTier===1);
   if(s.originId==='mandalorian_foundling'&&s.factionId==='mandalorians'){
     group='clan';id=jobs.find(j=>/foundling/i.test(j.title))?.id??jobs.find(j=>/warrior|commando|vanguard/i.test(j.title))?.id;
   }else if(s.originId==='chiss_syndic_cadet'&&s.speciesId==='chiss'&&s.factionId==='chiss_ascendancy'){
     group='cadet';id=jobs.find(j=>/cadet/i.test(j.title))?.id;
   }else if(s.originId==='sith_acolyte_ward'&&s.forceSensitive&&s.factionId==='sith_empire'){
     group='acolyte';id=jobs.find(j=>/acolyte|initiate/i.test(j.title)&&j.requirements.force.requiredSensitive)?.id;
   }
 }
 if(!group||!id||!getJobById(c,id))return;
 return {group,factionId:s.factionId,entryJobId:id,status:'pending'};
}
export function belongsToService(o:Obligation,job:JobData|undefined,c:GameCatalog):boolean {
 if(!job||job.faction!==o.factionId)return false;
 if(serviceJobGroup(job)===o.group||job.id===o.entryJobId)return true;
 // Authored institutional ladders (clan, cadet, acolyte) retain their own promotion paths.
 if(['clone','battle_droid','conscript'].includes(o.group))return false;
 const seen=new Set<string>(), queue=[o.entryJobId];
 while(queue.length){
   const id=queue.pop()!;if(seen.has(id))continue;seen.add(id);if(id===job.id)return true;
   const j=getJobById(c,id);if(!j||j.faction!==o.factionId)continue;
   queue.push(...[j.promotionPath.nextJobId,...(j.promotionPath.branchJobIds??[]),...(j.promotion_paths??[])].filter((x):x is string=>!!x));
 }
 return false;
}
export function syncServicePosting(s:CharacterState,c:GameCatalog,initialize=false):CharacterState {
 if(!s.alive)return s;
 const o=s.serviceObligation??(initialize?initialObligation(s,c):undefined);
 if(!o||o.status==='released')return s;
 if(o.status==='active'){
   const assigned=getJobById(c,s.currentJobId);
   if(s.factionId!==o.factionId || !belongsToService(o,assigned,c)){
     // Historical regime change or dismissal is not voluntary desertion.
     return {...s,serviceObligation:{...o,status:'released'}};
   }
   if(!assigned||actualCareerStation(s,c)||s.careerNetwork?.active)return s;
   const row=verifiedOpenCareerRow(s,assigned);if(!row)return s;
   const required=getRequiredPlanetsForJob(assigned,c);
   // A legacy service record may not identify a former unbound work site after
   // travel. Recover from a fixed site or from an exact recorded appointment
   // with no subsequent recorded departure, never from raw currentJobId alone.
   const travelled=(s.expansionState?.travelHistory??[]).some(v=>v.year>=row.startedYear&&v.mode!=='birth'&&v.mode!=='stationed'&&!!v.fromPlanetId);
   const planet=required.length===1?required[0].id:!travelled?s.currentPlanetId:undefined;
   return planet?recordAssignedServiceAppointment(s,c,assigned,planet):s;
 }
 const job=getJobById(c,o.entryJobId);
 if(!job||!job.era.includes(s.eraId)||s.factionId!==o.factionId||s.world?.collapsed.includes(o.factionId))
   return {...s,serviceObligation:{...o,status:'released'}};
 if(s.age<getJobMinimumAge(job)||s.prison)return {...s,serviceObligation:o};
 const stats={...s.stats};
 for(const [k,n] of Object.entries(job.requirements.minStats))if(typeof n==='number'&&k in stats)stats[k as keyof typeof stats]=Math.max(stats[k as keyof typeof stats],n);
 const rep={...s.factionRep,[o.factionId]:Math.max(s.factionRep[o.factionId]??0,job.requirements.minFactionRep??0)};
 const stationed=getRequiredPlanetsForJob(job,c);
 const destination=stationed.length&&!stationed.some(p=>p.id===s.currentPlanetId)?stationed[0]:null;
 const aligned=job.requirements.force.allowedAlignment;
 const forceAlignment=job.requirements.force.requiredSensitive&&aligned?.length?(aligned.includes('dark')?-35:aligned.includes('light')?35:0):s.forceAlignment;
 const start={jobId:job.id,title:job.title,factionId:job.faction,rankTier:job.rankTier,startYear:s.currentYear,endYear:null,yearsServed:0};
 const chronicle=prependChronicle({id:makeLogId('service_posting',s.currentYear,s.age,s.chronicle.length+1),year:s.currentYear,age:s.age,type:'career',title:'Assigned service: '+job.title,body:'Your upbringing or construction prepared you for this posting. You can pursue a different life as an adult, but early departure carries a serious release penalty.'+(destination?' Your institution arranged your posting on '+destination.name+'.':'')},s.chronicle);
 const assignedState:CharacterState={...s,stats,factionRep:rep,currentPlanetId:destination?.id??s.currentPlanetId,forceAlignment,forceLevel:job.requirements.force.requiredSensitive?Math.max(s.forceLevel,job.requirements.force.minForceLevel??0):s.forceLevel,
   currentJobId:job.id,yearsInCurrentJob:0,promotionMerit:0,highestRankTier:Math.max(s.highestRankTier??1,job.rankTier),
   careerHistory:[...closeCurrentCareerEntry(s.careerHistory,s.currentYear),start],chronicle,
   serviceObligation:{...o,status:'active',assignedYear:s.currentYear}};
 return syncYearlyApCapacity(recordAssignedServiceAppointment(assignedState,c,job,assignedState.currentPlanetId),c,{refillOnIncrease:true});
}
export function quoteServiceExit(s:CharacterState,c:GameCatalog,target?:JobData|null) {
 const o=s.serviceObligation;
 if(!o||o.status==='released'||(target&&belongsToService(o,target,c)))return null;
 const annual=getJobById(c,s.currentJobId)?.salary??getJobById(c,o.entryJobId)?.salary??2500;
 const assessed=Math.max(5000,Math.round(annual*2));
 return {credits:Math.min(Math.max(0,s.credits),assessed),assessed,rep:35,heat:20,morale:12,factionId:o.factionId};
}
export function serviceExitText(q:NonNullable<ReturnType<typeof quoteServiceExit>>) {
 return `Release from assigned service: ${q.credits.toLocaleString()} credits (${q.assessed.toLocaleString()} assessed, limited to available funds), −${q.rep} former sponsor standing, +${q.heat} Heat, −${q.morale} morale.`;
}
export function settleServiceExit(before:CharacterState,after:CharacterState,c:GameCatalog,target?:JobData|null):CharacterState {
 const q=quoteServiceExit(before,c,target);if(!q)return after;
 q.credits=Math.min(q.credits,Math.max(0,after.credits));
 const o=before.serviceObligation!;
 return {...after,credits:after.credits-q.credits,stats:{...after.stats,morale:clamp(after.stats.morale-q.morale,0,100)},
   factionRep:{...after.factionRep,[q.factionId]:clamp((after.factionRep[q.factionId]??0)-q.rep,-100,100)},
   galactic_heat:clamp(after.galactic_heat+q.heat,0,100),serviceObligation:{...o,status:'released'},
   chronicle:prependChronicle({id:makeLogId('service_exit',after.currentYear,after.age,after.chronicle.length+1),year:after.currentYear,age:after.age,type:'career',title:'Broke assigned service',body:serviceExitText(q)},after.chronicle)};
}
export function dischargeService(s:CharacterState):CharacterState {
 return s.serviceObligation?{...s,serviceObligation:{...s.serviceObligation,status:'released'}}:s;
}
