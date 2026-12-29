import type { JobData } from './types';

type Posting = {era:string; faction:string; group:string; title:string; species?:string; origin?:string; age:number; ranks:string[]};
const postings: Posting[] = [
 {era:'clone_wars',faction:'cis_separatists',group:'battle_droid',title:'B1 Battle Droid',species:'droid',age:16,ranks:['Battle Droid Squad Leader','Battle Droid Platoon Coordinator','Battle Droid Battalion Commander']},
 {era:'reign_of_empire',faction:'galactic_empire',group:'clone',title:'Imperial Clone Trooper',species:'clone',age:10,ranks:['Imperial Clone Sergeant','Imperial Clone Lieutenant','Imperial Clone Training Officer']},
 {era:'reign_of_empire',faction:'rebel_alliance',group:'clone',title:'Rebel Clone Veteran',species:'clone',age:10,ranks:['Rebel Clone Sergeant','Rebel Clone Instructor','Rebel Clone Commander']},
 {era:'reign_of_empire',faction:'independent_civilian',group:'clone',title:'Independent Clone Veteran',species:'clone',age:10,ranks:['Clone Veterans Liaison','Clone Veterans Instructor','Clone Veterans Coordinator']},
 {era:'age_of_rebellion',faction:'galactic_empire',group:'clone',title:'Imperial Clone Veteran',species:'clone',age:10,ranks:['Imperial Clone Sergeant','Imperial Clone Lieutenant','Imperial Clone Training Officer']},
 {era:'age_of_rebellion',faction:'rebel_alliance',group:'clone',title:'Rebel Clone Veteran',species:'clone',age:10,ranks:['Rebel Clone Sergeant','Rebel Clone Instructor','Rebel Clone Commander']},
 {era:'age_of_rebellion',faction:'independent_civilian',group:'clone',title:'Independent Clone Veteran',species:'clone',age:10,ranks:['Clone Veterans Liaison','Clone Veterans Instructor','Clone Veterans Coordinator']},
 {era:'rise_of_first_order',faction:'first_order',group:'conscript',title:'First Order Conscript Trooper',species:'human',origin:'clone_barrack_ward',age:16,ranks:['Conscript Trooper Sergeant','Conscript Trooper Lieutenant','Conscript Trooper Commander']},
];

export const isGarCloneJob=(job:Pick<JobData,'id'>)=>/^cw_rep_(?:clone_(?:trooper|corporal|sergeant|sgt_major|2nd_lt|lt|captain|major|bn_cmdr|reg_cmdr|sr_cmdr|commander)(?:_|$)|arc_trooper(?:_|$))/.test(job.id);
export function serviceJobGroup(job:JobData):string|undefined {
 if(isGarCloneJob(job))return 'clone';
 return job.serviceGroup;
}
export const servicePostingId=(era:string,group:string,faction:string)=>`posting_${era}_${group}_${faction}`;
export const additionalJobCount=(era:string)=>(era==='clone_wars'?9:0)+postings.filter(p=>p.era===era).reduce((n,p)=>n+1+p.ranks.length,0);
export function withServiceJobs(era:string, rows:JobData[]):JobData[] {
 const corrected=rows.map(job=>{
   if(isGarCloneJob(job))return {...job,serviceGroup:'clone',requirements:{...job.requirements,species:['clone']}};
   if(era!=='clone_wars')return job;
   const replacements:Record<string,string>={cw_rep_med_laureate:'cw_rep_med_laureate_b11',cw_rep_med_laureate_b11:'cw_rep_medical_director_t12',cw_rep_venator_high_admiral:'cw_rep_high_admiral'};
   const target=replacements[job.id];if(!target)return job;
   return {...job,...(job.id==='cw_rep_med_laureate_b11'?{title:'Republic Medical Corps Executive'}:{}),
     promotion_path:target,promotion_paths:[target],promotionPath:{...job.promotionPath,nextJobId:target,branchJobIds:[target]}};
 });
 const extra=postings.filter(p=>p.era===era).flatMap(p=>{
   const root=servicePostingId(p.era,p.group,p.faction);
   const names=[p.title,...p.ranks];
   return names.map((title,i):JobData=>{
     const id=i?root+'_t'+(i+1):root, next=i<names.length-1?root+'_t'+(i+2):null;
     const military=p.faction!=='independent_civilian';
     return {id,title,era:[era],faction:p.faction,rankTier:i+1,rankLabel:'Tier '+(i+1)+' · '+(i?'Senior service':'Assigned service'),serviceGroup:p.group,
       salary:military?2700+i*1900:1800+i*1500,risk_level:military?5:1,promotion_path:next,promotion_paths:next?[next]:[],
       requirements:{minAge:p.age,min_age:p.age,species:p.species?[p.species]:null,originId:p.origin,minFactionRep:i?i*8:0,minStats:{combat:military?10+i*6:undefined,intellect:military?undefined:10+i*6},force:{requiredSensitive:false}},
       promotionPath:{nextJobId:next,yearsRequired:2,minFactionRep:i*8,minPerformanceStats:military?{combat:12+i*5}:{intellect:12+i*5}},
       riskLevel:{level:military?'moderate':'low',annualInjuryChance:military?.07:.01,annualFatalityChance:military?.009:0,notes:military?'Institutional service entails operational danger.':'Veterans support fellow former soldiers.'},
       annualStatGrowth:military?{combat:4,intellect:2,factionRep:3}:{intellect:3,charisma:2,factionRep:2},
       description:p.group==='battle_droid'?'A Separatist combat chassis serving a designated droid unit. Autonomous life is possible after breaking service directives.':p.group==='conscript'?'A recruit raised within First Order service; departure carries a substantial institutional penalty.':military?'A clone soldier assigned to a surviving military institution.':'A former clone soldier supporting the veteran community outside military command.'};
   });
 });
 if(era==='clone_wars'){
   const base=corrected.find(j=>j.id==='cw_rep_med_laureate_b11');
   if(base) {
     const titles=['Republic Medical Corps Director','Republic Chief Medical Officer','Republic Clinical Research Commissioner','Republic Medical Council Chair','Galactic Medical Services Director','Republic Surgeon-General','Republic Health Systems Commissioner','Galactic Medical Council President','Republic Chief of Medical Services'];
     titles.forEach((title,i)=>{
       const tier=12+i,id='cw_rep_medical_director_t'+tier,next=i===titles.length-1?null:'cw_rep_medical_director_t'+(tier+1);
       extra.push({...base,id,title,rankTier:tier,rankLabel:'Tier '+tier+' · Medical administration',salary:Math.round(base.salary*(1+i*.22)),
         promotion_path:next,promotion_paths:next?[next]:[],promotionPath:{nextJobId:next,branchJobIds:next?[next]:[],yearsRequired:3,minFactionRep:Math.min(95,75+i*2),minPerformanceStats:{intellect:Math.min(85,60+i*3)}},
         requirements:{...base.requirements,minAge:Math.max(base.requirements.minAge,24+i),minFactionRep:Math.min(95,70+i*2),minStats:{intellect:Math.min(85,60+i*3)}},
         description:'Oversee medical service, research and patient care in the Republic, with expanding institutional responsibility.'});
     });
   }
 }
 return [...corrected,...extra.filter(j=>!rows.some(r=>r.id===j.id))];
}
