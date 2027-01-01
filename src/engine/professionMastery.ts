import {careerAttendanceForJob} from './careerStationCore';
import {catalogForCharacter} from './governance/registry';
import type { CharacterState, GameCatalog, JobData, JobOperationDef, JobMinigameDef } from './types';
import { getMasteryCase, masterySpecialties } from './professionMasteryCases';
import { lifeDecisionBusy } from './lifeAvailability';
import { isJobAgeEligible } from './ageAndRoleGates';
import { getJobById, getJobArchetype, evaluateStatCheck } from './catalogIndex';
import { getMeritAssignments, getMeritSpecialty, masteryDutyTypes, type MeritSpecialty } from './simulation/jobMeritProfiles';
import { makeChronicle, prependChronicle } from './chronicle/entries';
import { isOutOfActions, spendActionPoint } from './actionPoints';

type Grade = 'certified' | 'distinguished';
type Assessment = 'review' | 'demonstration';
type FieldProof = JobOperationDef['riskTier'];
type Skill = NonNullable<JobOperationDef['trainingStat']>;
type RecordEntry = { fieldProofs: FieldProof[]; dutyProofs: string[]; exemplary: boolean; grade?: Grade; awardedYear?: number; attemptedYear?: number; renewedProofYear?: number };
export interface ProfessionMasteryState { owner: string; records: Record<string, RecordEntry> }

const bands = [
  { max:2, label:'Foundation certificate', scope:'an instructor reviews your individual work', need:2, threshold:35, advanced:false },
  { max:5, label:'Specialist qualification', scope:'you own the case and account for the result', need:3, threshold:48, advanced:false },
  { max:9, label:'Team leadership accreditation', scope:'you are accountable for a team’s delivery', need:4, threshold:58, advanced:true },
  { max:13, label:'Regional stewardship credential', scope:'you justify scarce resources and institution-wide results', need:5, threshold:68, advanced:true },
  { max:20, label:'Strategic mastery', scope:'you set and defend lasting professional standards', need:6, threshold:78, advanced:true },
] as const;

function context(job: JobData, age: number) {
  const archetype = getJobArchetype(job);
  const specialty = getMeritSpecialty(job, archetype);
  const youth=age<18;
  const band = youth ? 0 : Math.max(0,bands.findIndex(b=>job.rankTier<=b.max));
  return { archetype, specialty, band, youth, spec:bands[band], key:`${youth?'youth:':''}${specialty}:${band}` };
}
const empty = (): RecordEntry => ({ fieldProofs:[], dutyProofs:[], exemplary:false });
const masteryKeys=masterySpecialties.flatMap(s=>[...bands.map((_,i)=>`${s}:${i}`),`youth:${s}:0`]);
function storedRecords(state: CharacterState):Record<string,RecordEntry> {
  const raw=state.professionMastery;
  return raw?.owner===state.id && raw.records && typeof raw.records==='object' && !Array.isArray(raw.records) ? raw.records : {};
}
function entry(state:CharacterState,key:string): RecordEntry {
  const records=storedRecords(state);
  const r=Object.hasOwn(records,key)?records[key]:undefined;
  if(!r||typeof r!=='object'||Array.isArray(r))return empty();
  const validYear=(year:unknown):year is number=>typeof year==='number'&&Number.isSafeInteger(year)&&year<=state.currentYear;
  const awardedYear=validYear(r.awardedYear)?r.awardedYear:undefined;
  const [,specialty,bandKey]=key.match(/^(?:youth:)?([^:]+):(\d+)$/)??[];
  const band=bands[Number(bandKey)];
  if(!band||!masterySpecialties.includes(specialty as MeritSpecialty))return empty();
  const allowed=new Set(masteryDutyTypes(specialty as MeritSpecialty));
  const proofs=Array.isArray(r.fieldProofs)?r.fieldProofs.slice(0,32):[];
  const duties=Array.isArray(r.dutyProofs)?r.dutyProofs.slice(0,64):[];
  const fieldProofs=[...new Set(proofs.filter(p=>['routine','tactical','high_stakes'].includes(p)))];
  const dutyProofs=[...new Set(duties.filter(p=>typeof p==='string'&&allowed.has(p)))].slice(0,7);
  const exemplary = dutyProofs.length>0 && r.exemplary===true;
  const qualified=fieldProofs.length>0&&dutyProofs.length>0&&fieldProofs.length+dutyProofs.length>=band.need&&
    (!band.advanced||exemplary||fieldProofs.includes('high_stakes'));
  const grade=qualified&&awardedYear!==undefined&&(r.grade==='certified'||r.grade==='distinguished')?r.grade:undefined;
  return {
    fieldProofs,dutyProofs,exemplary,grade,awardedYear:grade?awardedYear:undefined,
    attemptedYear:validYear(r.attemptedYear)?r.attemptedYear:undefined,
    renewedProofYear:grade&&validYear(r.renewedProofYear)&&r.renewedProofYear>awardedYear!?r.renewedProofYear:undefined,
  };
}
function eligible(state:CharacterState,job:JobData) {
  return state.alive && !state.prison && !state.retirement && state.sandboxRules?.challenge==null && isJobAgeEligible(state.age,job) && state.currentJobId===job.id && job.era.includes(state.eraId);
}
function write(state:CharacterState,key:string,r:RecordEntry):CharacterState {
  const raw=storedRecords(state),records:Record<string,RecordEntry>={};
  for(const k of masteryKeys)if(Object.hasOwn(raw,k))records[k]=entry(state,k);
  records[key]=r;
  return {...state,professionMastery:{owner:state.id,records}};
}
/** Evidence is earned only by successfully settling actual duty actions, not by practice arcade or free clicks. */
export function recordMasteryFieldProof(state:CharacterState,job:JobData,op:JobOperationDef):CharacterState {
  if(!eligible(state,job) || lifeDecisionBusy(state) || state.pendingProceduralEvent || !op.id.startsWith(job.id+'__op_'))return state;
  const {key}=context(job,state.age), r=entry(state,key);
  if(r.grade==='distinguished')return state;
  const renewedProofYear=r.grade==='certified'&&state.currentYear>(r.awardedYear??state.currentYear)&&op.riskTier==='high_stakes'?state.currentYear:r.renewedProofYear;
  if(r.fieldProofs.includes(op.riskTier)&&renewedProofYear===r.renewedProofYear)return state;
  return write(state,key,{...r,renewedProofYear,fieldProofs:[...new Set([...r.fieldProofs,op.riskTier])]});
}
export function recordMasteryDutyProof(state:CharacterState,job:JobData,mg:JobMinigameDef,score:number):CharacterState {
  if(!eligible(state,job)||lifeDecisionBusy(state)||state.pendingProceduralEvent||mg.jobId!==job.id||!Number.isFinite(score)||score<0)return state;
  const {key}=context(job,state.age),r=entry(state,key);
  if(r.grade==='distinguished')return state;
  const renewedProofYear=r.grade==='certified'&&state.currentYear>(r.awardedYear??state.currentYear)&&score>=90?state.currentYear:r.renewedProofYear;
  const exemplary=r.exemplary || score>=90;
  const dutyProofs=r.dutyProofs.includes(mg.type)?r.dutyProofs:[...r.dutyProofs,mg.type].slice(0,7);
  if(exemplary===r.exemplary && dutyProofs.length===r.dutyProofs.length&&renewedProofYear===r.renewedProofYear)return state;
  return write(state,key,{...r,dutyProofs,exemplary,renewedProofYear});
}
/** A matching earned adult qualification supports an interview/review but never
 * substitutes for statutory job eligibility or directly credits merit. */
export function credentialReadiness(state:CharacterState,job:JobData):number {
  if(state.age<18||state.sandboxRules?.challenge!=null||!isJobAgeEligible(state.age,job))return 0;
  const grade=entry(state,context(job,state.age).key).grade;
  return grade==='distinguished'?8:grade==='certified'?5:0;
}
export function masteryMeritBonus(state:CharacterState,job:JobData) {
  if(!eligible(state,job))return 0;
  const grade=entry(state,context(job,state.age).key).grade;
  return grade==='distinguished'?20:grade==='certified'?10:0;
}
export function withMasteryMerit(state:CharacterState,job:JobData,op:JobOperationDef):JobOperationDef {
  const bonus=masteryMeritBonus(state,job);
  return bonus?{...op,meritReward:Math.round(op.meritReward*(1+bonus/100)),loreTag:`${op.loreTag} · Qualified +${bonus}% merit`}:op;
}
const skillName=(s:Skill)=>s==='forceLevel'?'Force':s[0].toUpperCase()+s.slice(1);

export function getProfessionMastery(state:CharacterState,catalog:GameCatalog) {
  const job=getJobById(catalog,state.currentJobId);
  if(!job||!eligible(state,job))return null;
  const {archetype,specialty,band,youth,spec,key}=context(job,state.age), r=entry(state,key);
  const [foundation,specialist,masterwork]=getMeritAssignments(job,youth?Math.min(state.age,15):state.age,archetype);
  const situation=getMasteryCase(specialty,band);
  const title=foundation.loreTag.split(' · ')[0]+' · '+(youth?'Supervised training certificate':spec.label);
  const proofCount=r.fieldProofs.length+r.dutyProofs.length;
  const missing: string[]=[];
  if(proofCount<spec.need)missing.push(`${proofCount}/${spec.need} distinct successful assignments`);
  if(!r.fieldProofs.length)missing.push('Complete a field operation');
  if(!r.dutyProofs.length)missing.push('Win a duty minigame');
  if(spec.advanced&&!r.exemplary&&!r.fieldProofs.includes('high_stakes'))missing.push('Exemplary duty (90+) or high-stakes success');
  if(r.grade==='certified'){
    if(state.currentYear-(r.awardedYear??state.currentYear)<2)missing.push('Distinction upgrade opens two years after certification');
    if((r.renewedProofYear??-Infinity)<=(r.awardedYear??state.currentYear))missing.push('Complete a new exemplary duty (90+) or high-stakes assignment after certification');
  }
  if(r.attemptedYear===state.currentYear)missing.push('Review panel returns next year');
  if(lifeDecisionBusy(state)||state.pendingProceduralEvent)missing.push('Resolve the active decision first');
  if(isOutOfActions(state))missing.push('Requires 1 AP');
  const safeStat=(stat:Skill):Skill=>stat==='forceLevel'&&!state.forceSensitive?'intellect':stat;
  const active=state.careerNetwork?.owner===state.id?state.careerNetwork.active:undefined;
  const employer=!youth&&active?.specialty===specialty&&active.factionId===job.faction?active:undefined;
  const mentor=employer&&state.relationships.find(p=>p.alive!==false&&!p.detained&&p.workplaceEmployer===employer.id&&(p.role==='Boss'||p.role==='Professional mentor')&&p.affinity>=65);
  const attendanceCatalog=state.careerNetwork?.active?catalogForCharacter(catalog,state):catalog;
  const practicalLock=state.careerNetwork?.active?careerAttendanceForJob(state,attendanceCatalog,getJobById(attendanceCatalog,state.currentJobId)).dutyLock:undefined;
  const cases=([
    {id:'review',label:youth?'Submit instructor-reviewed practice portfolio':situation.review,task:band===0?foundation.title:specialist.title,stat:safeStat(specialist.stat),threshold:spec.threshold,grade:'certified' as const,meritBonus:10,failMorale:3,failRep:0},
    {id:'demonstration',label:youth?'Complete instructor-supervised practical demonstration':situation.demonstration,task:masterwork.title,stat:safeStat(masterwork.stat),threshold:spec.threshold+9,grade:'distinguished' as const,meritBonus:20,failMorale:youth?3:6,failRep:youth?0:3},
   ]as const).filter(c=>r.grade!=='certified'||c.id==='demonstration').map(c=>{
     const raw=evaluateStatCheck(state,{stat:c.stat,threshold:c.threshold},catalog);
     const assisted=c.id==='review'&&mentor?5:0;
     return {...c,lock:c.id==='demonstration'?practicalLock:undefined,check:{...raw,current:raw.current+assisted,bonus:raw.bonus+assisted,passed:raw.current+assisted>=c.threshold},skillLabel:skillName(c.stat),assistedBy:assisted?mentor?.name:undefined};
   });
  return {key,jobId:job.id,year:state.currentYear,title,situation:youth?'Your instructor reviews safe practice in '+job.title+' and checks your progress without independent deployment.':situation.situation,jobTitle:job.title,employer:youth?'Training instructor':employer?.name, youth,specialty: specialty as MeritSpecialty, scope:youth?'your instructor reviews supervised practice only; no adult authority is granted':spec.scope,proofCount,required:spec.need,fieldProofs:r.fieldProofs,dutyProofs:r.dutyProofs,exemplary:r.exemplary,grade:r.grade,bonus:masteryMeritBonus(state,job),missing,cases};
}
/** Exact job/year tokens prevent stale UI or double settlement. A failed review has a disclosed, recoverable cost. */
export function resolveProfessionMastery(state:CharacterState,catalog:GameCatalog,expectedJobId:string,expectedYear:number,assessment:Assessment) {
  const panel=getProfessionMastery(state,catalog);
  const blocked=(message:string)=>({state,success:false,passed:false,message});
  if(!panel||panel.jobId!==expectedJobId||panel.year!==expectedYear||panel.grade==='distinguished')return blocked('No current unqualified professional review.');
  const c=panel.cases.find(c=>c.id===assessment);
  if(!c||panel.missing.length||c.lock)return blocked(c?.lock??panel.missing[0]??'Review unavailable.');
  const ap=spendActionPoint(state,'professional_review:'+panel.key);
  if(!ap.allowed)return blocked(ap.message);
  const job=getJobById(catalog,panel.jobId)!;
  const r=entry(state,panel.key),passed=c.check.passed;
  let next=write(ap.state,panel.key,{...r,attemptedYear:state.currentYear,...(passed?{grade:c.grade,awardedYear:state.currentYear}:{})});
  if(!passed)next={...next,stats:{...next.stats,morale:Math.max(0,next.stats.morale-c.failMorale)},factionRep:c.failRep?{...next.factionRep,[job.faction]:Math.max(-100,(next.factionRep[job.faction]??0)-c.failRep)}:next.factionRep};
  const message=passed?`${panel.title}: ${c.grade}. Future matching field operations award +${c.meritBonus}% merit.`:`${c.task}: review returned for more practice. −${c.failMorale} morale${c.failRep?` · −${c.failRep} standing`:''}. Try again next year.`;
  const log=makeChronicle(next,'profession_review','career',passed?`Earned ${panel.title}`:`${panel.title} review deferred`,`${job.title}: ${panel.situation} ${c.label}. ${c.task}. ${message}`);
  return {state:{...next,chronicle:prependChronicle(log,next.chronicle)},success:true,passed,message};
}
