import {workSchedulePayFactor} from '../careerWork';
import {actualCareerStation,careerAttendance,localCareerContacts} from '../careerNetwork';
import {canonicalCareerEmployerKey} from '../careerStationCore';
import {getRequiredPlanetsForJob} from '../jobLocation';
import {getMeritAssignments} from '../simulation/jobMeritProfiles';
import {getJobArchetype} from '../careerCategories';
import {catalogForCharacter} from '../governance/registry';
import {identityFor} from '../people/personality';
import {hasActionPoints,spendActionPoint} from '../actionPoints';
import {prependChronicle} from '../chronicle/entries';
import type {RngFn} from '../enginePrimitives';
import {getJobById} from '../catalogIndex';
import {makeUniqueChronicleId} from '../chronicleIds';
import {clampInteger} from '../limits';
import {checkPromotionEligibility,promoteCharacter} from '../simulation/promotions';
import {applyScaledStatMods} from '../statGrowth';
import type {CharacterState,GameCatalog,JobData,RelationshipRecord} from '../types';
import type {PromotionReviewApproach,PromotionReviewReceipt} from './catalog';
import {ensureWorkplaceState} from './state';

export interface PromotionChecklistItem {id:string;label:string;met:boolean;detail:string}
export interface PromotionReviewChoice {id:PromotionReviewApproach;label:string;detail:string;ap:number;lock?:string;ticket:string;actorId?:string;chancePct?:number}
export interface PromotionReviewSummary {
 currentJob:JobData|null;nextJob:JobData|null;eligible:boolean;reasons:string[];checks:PromotionChecklistItem[];
 salaryBonusPct:number;effectiveSalary:number;projectedNextSalary:number;bossBacking:number;teamBacking:number;
 employerName?:string;postingPlanetId?:string;approaches:PromotionReviewChoice[];
}
const ids:PromotionReviewApproach[]=['record','negotiate','mandate'];
const route=(s:CharacterState)=>s.timeline?.id??s.id;
const quoteChance=(s:CharacterState,r:RelationshipRecord,id:PromotionReviewApproach)=>Math.round(100*(id==='negotiate'?
 Math.min(.92,Math.max(.32,(s.stats.charisma*.55+r.affinity*.45)/100)):Math.min(.92,Math.max(.35,(Math.max(s.stats.intellect,s.stats.combat)*.55+r.affinity*.45)/100))));
export function getPromotionReviewSummary(state:CharacterState,raw:GameCatalog,targetJobId?:string):PromotionReviewSummary{
 const catalog=catalogForCharacter(raw,state),currentJob=getJobById(catalog,state.currentJobId)??null,wp=ensureWorkplaceState(state);
 const station=actualCareerStation(state,catalog),attendance=careerAttendance(state,catalog);
 const people=localCareerContacts(state,catalog,station),boss=people.find(r=>r.role==='Boss'),team=people.find(r=>r.role==='Coworker');
 const bossBacking=boss?.affinity??0,teamBacking=team?.affinity??0;
 if(!currentJob)return {currentJob:null,nextJob:null,eligible:false,reasons:['Hold an active role to unlock promotion reviews.'],checks:[],salaryBonusPct:wp.salaryBonusPct,effectiveSalary:0,projectedNextSalary:0,bossBacking,teamBacking,approaches:[]};
 const promo=checkPromotionEligibility(state,catalog,targetJobId),nextJob=promo.nextJob??null,option=promo.options.find(o=>o.targetJob.id===nextJob?.id);
 const reasons=[...promo.reasons];if(!station&&!reasons.includes('No verified current appointment.'))reasons.push('No verified current appointment.');
 const eligible=promo.eligible&&!!station;
 const checks=(option?.checklist??[]).map((x,i)=>({id:x.kind+':'+i,label:x.label,met:x.met,detail:x.currentText+' / '+x.requiredText+(x.note?' · '+x.note:'')}));
 if(!eligible&&checks.every(c=>c.met)&&reasons.length)checks.push({id:'gate',label:'Eligibility Gate',met:false,detail:reasons[0]});
 const required=nextJob?getRequiredPlanetsForJob(nextJob,catalog):[];
 const targetPlanet=station&&(!required.length||required.some(p=>p.id===station.employer.planetId))?station.employer.planetId:state.currentPlanetId;
 const sameEmployer=!!nextJob&&!!station&&canonicalCareerEmployerKey(nextJob,targetPlanet).id===station.employer.id;
 const effectiveSalary=attendance.unpaidAway?0:Math.round(currentJob.salary*(1+wp.salaryBonusPct/100)*workSchedulePayFactor(state,currentJob.id,catalog));
 const projectedNextSalary=nextJob?Math.round(nextJob.salary*(1+(sameEmployer?wp.salaryBonusPct:0)/100)):effectiveSalary;
 const duty=nextJob&&getMeritAssignments(nextJob,state.age,getJobArchetype(nextJob))[0];
 const terms=(id:PromotionReviewApproach,actor?:RelationshipRecord):PromotionReviewChoice=>{
  const ap=id==='record'?0:1,chancePct=actor&&id!=='record'?quoteChance(state,actor,id):undefined;
  const payStep=Math.min(6,30-wp.salaryBonusPct);
  const signing=nextJob?Math.max(200,Math.round(nextJob.salary*.12)):0;
  const lock=!eligible?reasons[0]??'Earn this promotion first.':id==='record'?undefined:
   !attendance.here?'An optional in-person review requires attendance at your actual posting.':
   !sameEmployer?'This promotion changes employer. Accept the earned appointment; negotiate with the new institution later.':
   !actor?'No documented, available local '+(id==='negotiate'?'supervisor':'coworker')+' is present for this review.':
   id==='negotiate'&&payStep<=0?'The negotiated salary band is already at its cap.':
   !hasActionPoints(state)?'Needs 1 AP. The ordinary promotion remains available.':undefined;
  const label=id==='record'?'Present your earned record':id==='negotiate'?'Negotiate the new pay band':'Agree on the next role’s priorities';
  const detail=id==='record'?'Free · Only the earned appointment and its canonical rewards.':
   id==='negotiate'?(actor?actor.name+' · '+chancePct+'% approval · ':'')+'1 AP · If approved: +'+Math.max(0,payStep)+'% base salary band and '+signing.toLocaleString()+' cr signing uplift. If declined, the earned promotion still proceeds.':
   (actor?actor.name+' · '+chancePct+'% agreement · ':'')+'1 AP · '+(duty?.title??'Plan the new assignment')+' · Agree on priorities; no starting merit, work proof or authority is awarded.';
  const ticket=JSON.stringify([state.id,route(state),state.eraId,state.currentYear,state.currentPlanetId,currentJob.id,station?.employer.id,station?.historyIndex,station?.startedYear,state.careerNetwork?.assignedYear,
    nextJob?.id,id,actor?.id,actor&&identityFor(actor).key,actor?.affinity,state.actionsRemaining,state.promotionMerit,wp.salaryBonusPct,eligible,checks,lock,chancePct]);
  return {id,label,detail,ap,lock,ticket,actorId:actor?.id,chancePct};
 };
 return {currentJob,nextJob,eligible,reasons,checks,salaryBonusPct:wp.salaryBonusPct,effectiveSalary,projectedNextSalary,bossBacking,teamBacking,
  employerName:station?.employer.name,postingPlanetId:station?.employer.planetId,approaches:nextJob?[terms('record'),terms('negotiate',boss),terms('mandate',team)]:[]};
}
export function conductPromotionReview(state:CharacterState,raw:GameCatalog,approach:PromotionReviewApproach,targetJobId?:string,dilemmaChoiceId?:string,rng:RngFn=Math.random,expectedTicket?:string):{success:boolean;state:CharacterState;message:string}{
 const reject=(message:string)=>({success:false,state,message});
 if(!ids.includes(approach))return reject('Unknown promotion review approach.');
 const c=catalogForCharacter(raw,state),summary=getPromotionReviewSummary(state,c,targetJobId),choice=summary.approaches.find(v=>v.id===approach);
 if(!choice||choice.lock||!summary.eligible||!summary.nextJob)return reject(choice?.lock??summary.reasons[0]??'No current earned promotion review.');
 if(expectedTicket!==undefined&&choice.ticket!==expectedTicket)return reject('The appointment or review terms changed. Review the current offer.');
 const prior=actualCareerStation(state,c);if(!prior)return reject('No verified current appointment.');
 const actor=choice.actorId?localCareerContacts(state,c,prior).find(r=>r.id===choice.actorId):undefined;
 if(approach!=='record'&&!actor)return reject('The required local workplace contact is no longer available.');
 const payment=choice.ap?spendActionPoint(state,'workplace:promotion_review:'+approach,choice.ap):undefined;
 if(payment&&!payment.allowed)return reject(payment.message??'Needs 1 AP.');
 const promoted=promoteCharacter(payment?.state??state,c,summary.nextJob.id,dilemmaChoiceId);
 if(!promoted.success)return reject(promoted.message);
 let next=promoted.state;const station=actualCareerStation(next,c);
 if(!station)return reject('The promoted appointment could not be verified.');
 const wp=ensureWorkplaceState(next);
 let note='',outcome:PromotionReviewReceipt['outcome']='recorded',salaryPct=wp.salaryBonusPct,extraCredits=0;
 if(approach==='record'){
  const v=applyScaledStatMods(next,{morale:6});
  next={...next,stats:v.stats,statProgress:v.statProgress,annualStatGains:v.annualStatGains};
  note='Your earned record was acknowledged (+6 morale). No new-grade work was credited.';
 }else{
  // Both options explicitly follow the same employer and actual local contact.
  if(station.employer.id!==prior.employer.id||!actor)return reject('The employer or participant changed.');
  const current=localCareerContacts(next,c,station).find(r=>r.id===actor.id&&identityFor(r).key===identityFor(actor).key);
  if(!current)return reject('The required workplace contact is no longer available.');
  const passed=rng()<(choice.chancePct??0)/100;outcome=passed?'approved':'declined';
  if(approach==='negotiate'){
   if(passed){
    salaryPct=clampInteger(wp.salaryBonusPct+6,0,30);extraCredits=Math.max(200,Math.round(station.job.salary*.12));
    const credits=next.credits+extraCredits;next={...next,credits,peakCredits:Math.max(next.peakCredits,credits)};
    note=current.name+' approved the new pay terms (+'+(salaryPct-wp.salaryBonusPct)+'% salary band and '+extraCredits.toLocaleString()+' cr signing uplift).';
   }else note=current.name+' declined the pay request; your earned promotion remains valid.';
  }else{
   const duty=getMeritAssignments(station.job,next.age,getJobArchetype(station.job))[0];
   const v=applyScaledStatMods(next,{morale:passed?4:0});
   const stress=next.deepLife?clampInteger((next.deepLife.stress??10)+(passed?0:3),0,100):undefined;
   next={...next,stats:v.stats,statProgress:v.statProgress,annualStatGains:v.annualStatGains,...(next.deepLife?{deepLife:{...next.deepLife,stress:stress!}}:{}),
    relationships:next.relationships.map(r=>r.id===current.id&&identityFor(r).key===identityFor(current).key?{...r,affinity:clampInteger(r.affinity+(passed?4:0),0,100)}:r)};
   note=passed?current.name+' agreed to prioritize '+(duty?.title??'the next assigned duty')+'. +4 morale and up to +4 bond; still complete the real duty to earn merit.':current.name+' did not endorse the proposed priorities. Your earned promotion stands; no work or merit was credited.';
  }
 }
 const receipt:PromotionReviewReceipt={owner:state.id,route:route(state),year:state.currentYear,jobId:prior.job.id,grade:prior.job.rankTier,historyIndex:prior.historyIndex,startedYear:prior.startedYear,employerId:prior.employer.id,
  newJobId:station.job.id,newGrade:station.job.rankTier,newEmployerId:station.employer.id,approach,outcome,ap:payment?.spentCost??0,extraCredits,salaryBonusDelta:salaryPct-wp.salaryBonusPct,
  ...(actor?{actorId:actor.id,actorKey:identityFor(actor).key}:{})};
 const entry={id:makeUniqueChronicleId('workplace_review',next.currentYear,next.chronicle,next.age),year:next.currentYear,age:next.age,type:'career' as const,title:'Promotion Review · '+station.job.title,body:note};
 return {success:true,message:promoted.message+' '+note,state:{...next,workplace:{...wp,salaryBonusPct:salaryPct,reviewsPassed:Math.min(99,wp.reviewsPassed+1),lastPromotionReview:receipt},chronicle:prependChronicle(entry,next.chronicle)}};
}
