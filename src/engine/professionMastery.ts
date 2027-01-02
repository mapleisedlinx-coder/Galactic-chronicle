import {careerAttendanceForJob,verifiedCareerStation} from './careerStationCore';
import {catalogForCharacter} from './governance/registry';
import type { CharacterState, GameCatalog, JobData, JobOperationDef, JobMinigameDef } from './types';
import { getMasteryCase, masterySpecialties } from './professionMasteryCases';
import { lifeDecisionBusy } from './lifeAvailability';
import { isJobAgeEligible } from './ageAndRoleGates';
import { getJobById, getJobArchetype, evaluateStatCheck } from './catalogIndex';
import { getMeritAssignments, getMeritSpecialty, masteryDutyTypes, type MeritSpecialty } from './simulation/jobMeritProfiles';
import { makeChronicle, prependChronicle } from './chronicle/entries';
import { isOutOfActions, spendActionPoint } from './actionPoints';
import {canonicalProofSource} from './governance/apexProofSource';
import {isScenarioCurrentJob} from './sovereignScenario/model';
import {getTempleYounglingDrillConfig} from './jediYounglingRecruitment';
import {knownPropertyPlanet} from './propertyIntegrity';
import {archiveAndRecentChronicle} from './chronicle/milestoneArchive';
import {identityFor,personalBoundaryFor} from './people/personality';
import {historyFor} from './sharedLife';
import {careerTrainingCeilingNote} from './careerTrainingCeiling';
import {quoteEducationEnrollment} from './simulation/education';

type Grade = 'certified' | 'distinguished';
type Assessment = 'review' | 'demonstration';
type FieldProof = JobOperationDef['riskTier'];
type Skill = NonNullable<JobOperationDef['trainingStat']>;
type SourceKind='field'|'duty';
type Proof={owner:string;route:string;earnedRoute:string;key:string;year:number;age:number;era:string;jobId:string;rank:number;historyIndex:number;startedYear:number;employerId?:string;stationPlanetId?:string;planetId:string;kind:SourceKind;sourceId:string;category:string;actionKey:string;usage:number;score?:number};
type ReviewReceipt={owner:string;route:string;earnedRoute:string;key:string;jobId:string;year:number;age:number;historyIndex:number;startedYear:number;employerId?:string;stationPlanetId?:string;assessment:Assessment;grade:Grade;actionKey:string;usage:number;proofIds:string[]};
type LegacyPortfolio={fieldProofs:FieldProof[];dutyProofs:string[];exemplary:boolean};
type LegacyAward={owner:string;route:string;earnedRoute:string;key:string;year:number;age:number;jobId:string;historyIndex:number;startedYear:number;grade:Grade;logId:string;logTitle:string;logBody:string;portfolio:LegacyPortfolio};
type RecordEntry = { fieldProofs: FieldProof[]; dutyProofs: string[]; exemplary: boolean; grade?: Grade; awardedYear?: number; attemptedYear?: number; renewedProofYear?: number; evidence?:Proof[]; award?:ReviewReceipt; legacyPortfolio?:LegacyPortfolio; legacyAward?:LegacyAward };
export interface ProfessionMasteryState { owner: string; version?:2; records: Record<string, RecordEntry> }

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
const allowedKeys=new Set(masteryKeys);
const route=(s:CharacterState)=>s.timeline?.id??s.id;
const word=(v:unknown,max=400):v is string=>typeof v==='string'&&v.length>0&&v.length<=max;
const yearOk=(s:CharacterState,v:unknown):v is number=>Number.isSafeInteger(v)&&Number(v)>=s.currentYear-s.age&&Number(v)<=s.currentYear;
const gradeOk=(x:unknown):x is Grade=>x==='certified'||x==='distinguished';
const getKey=(k:string)=>{const [,specialty,bandKey]=k.match(/^(?:youth:)?([^:]+):(\d+)$/)??[];return {specialty:specialty as MeritSpecialty,band:Number(bandKey),youth:k.startsWith('youth:')};};
function storedRecords(state: CharacterState):Record<string,RecordEntry> {
  const raw=state.professionMastery;
  return raw?.owner===state.id && raw.records && typeof raw.records==='object' && !Array.isArray(raw.records) ? raw.records : {};
}
function portfolio(raw:Partial<RecordEntry>|LegacyPortfolio|undefined,specialty:MeritSpecialty):LegacyPortfolio{
 const fields=Array.isArray(raw?.fieldProofs)?raw.fieldProofs.slice(0,32):[];
 const duties=Array.isArray(raw?.dutyProofs)?raw.dutyProofs.slice(0,64):[];
 const allowed=new Set(masteryDutyTypes(specialty));
 const fieldProofs=[...new Set(fields.filter(p=>['routine','tactical','high_stakes'].includes(p)))];
 const dutyProofs=[...new Set(duties.filter(p=>typeof p==='string'&&allowed.has(p)))].slice(0,7);
 return {fieldProofs,dutyProofs,exemplary:dutyProofs.length>0&&raw?.exemplary===true};
}
function qualified(p:LegacyPortfolio,band:number){
 const spec=bands[band];return !!spec&&p.fieldProofs.length>0&&p.dutyProofs.length>0&&p.fieldProofs.length+p.dutyProofs.length>=spec.need&&(!spec.advanced||p.exemplary||p.fieldProofs.includes('high_stakes'));
}
function actualHistory(s:CharacterState,jobId:string,rank:number,historyIndex:number,startedYear:number,year:number){
 const row=Number.isSafeInteger(historyIndex)&&historyIndex>=0?s.careerHistory[historyIndex]:undefined;
 return row&&row.source!=='sovereign-scenario'&&row.jobId===jobId&&row.rankTier===rank&&row.startYear===startedYear&&year>=row.startYear&&(row.endYear===null||year<=row.endYear)?row:undefined;
}
function fieldRisk(id:string):FieldProof|undefined{
 if(/__op_floor_audit$/.test(id))return 'routine';
 if(/__op_supply_charter$/.test(id))return 'tactical';
 if(/__op_(?:front_ledger|sector_franchise)$/.test(id))return 'high_stakes';
 const drill=getTempleYounglingDrillConfig(id);if(drill)return drill.riskTier;
 return (['routine','tactical','high_stakes'] as const).find(x=>id.endsWith('_'+x));
}
const proofId=(p:Proof)=>JSON.stringify([p.earnedRoute,p.jobId,p.startedYear,p.year,p.sourceId,p.usage]);
function proofRead(s:CharacterState,key:string,p:Proof):Proof|undefined{
 const {specialty,band,youth}=getKey(key);
 if(!p||p.owner!==s.id||p.route!==route(s)||!word(p.earnedRoute)||p.key!==key||!yearOk(s,p.year)||!Number.isSafeInteger(p.age)||p.age<0||(p.age<18)!==youth||!word(p.era)||!word(p.jobId)||!Number.isSafeInteger(p.rank)||p.rank<1||p.rank>20||!yearOk(s,p.startedYear)||
  (!youth&&bands.findIndex(b=>p.rank<=b.max)!==band)||!word(p.sourceId,512)||!word(p.planetId)||!knownPropertyPlanet(p.planetId)||!Number.isSafeInteger(p.usage)||p.usage<1||p.usage>1000||!['field','duty'].includes(p.kind))return;
 const row=actualHistory(s,p.jobId,p.rank,p.historyIndex,p.startedYear,p.year);if(!row)return;
 // Protected instruction has no adult employer. Adult records must identify
 // the actual institution under which the work was performed.
 if(youth?(p.employerId!==undefined||p.stationPlanetId!==undefined):(!word(p.employerId)||!word(p.stationPlanetId)||!knownPropertyPlanet(p.stationPlanetId)||!p.employerId.startsWith(row.factionId+'/'+p.stationPlanetId+'/')||!p.employerId.endsWith('/'+specialty)))return;
 const source=canonicalProofSource({...s,currentJobId:p.jobId},p.kind,p.sourceId);
 if(!source||source.actionKey!==p.actionKey)return;
 if(p.kind==='field'&&(fieldRisk(p.sourceId)!==p.category||p.score!==undefined||
   (!getTempleYounglingDrillConfig(p.sourceId)&&!/_civ_business_owner(?:_t\d+)?$/i.test(p.jobId)&&p.sourceId!==p.jobId+'__op_'+specialty+'_'+p.category)))return;
 if(p.kind==='duty'&&(!masteryDutyTypes(specialty).includes(p.category)||p.sourceId!==p.jobId+'__duty_'+specialty+'_'+p.category||!Number.isFinite(p.score)||p.score!<0||p.score!>100))return;
 if(p.year===s.currentYear&&(s.annualApLedger?.actionUsage?.[p.actionKey]??0)<p.usage)return;
 return p;
}
function legacyReview(s:CharacterState,key:string,a:LegacyAward):LegacyAward|undefined{
 const {specialty,band,youth}=getKey(key);
 if(!a||a.owner!==s.id||a.route!==route(s)||!word(a.earnedRoute)||a.key!==key||!yearOk(s,a.year)||!Number.isSafeInteger(a.age)||a.age<0||(a.age<18)!==youth||!gradeOk(a.grade)||!word(a.jobId)||!word(a.logId)||!a.logId.startsWith('profession_review')||!word(a.logTitle,240)||!a.logTitle.startsWith('Earned ')||!word(a.logBody,2500))return;
 const row=s.careerHistory[a.historyIndex];
 if(!row||!actualHistory(s,a.jobId,row.rankTier,a.historyIndex,a.startedYear,a.year)||(!youth&&bands.findIndex(b=>row.rankTier<=b.max)!==band))return;
 const p=portfolio(a.portfolio,specialty),c=getMasteryCase(specialty,band);
 const label=youth?(a.grade==='certified'?'Submit instructor-reviewed practice portfolio':'Complete instructor-supervised practical demonstration'):a.grade==='certified'?c.review:c.demonstration;
 if(!qualified(p,band)||!a.logBody.startsWith(row.title+':')||!a.logBody.includes(label)||!a.logBody.includes(': '+a.grade+'. Future matching field operations'))return;
 return {...a,portfolio:p};
}
function oldReview(s:CharacterState,key:string,r:RecordEntry,p:LegacyPortfolio):LegacyAward|undefined{
 const {specialty,band,youth}=getKey(key);
 if(!gradeOk(r.grade)||!yearOk(s,r.awardedYear)||!qualified(p,band))return;
 const log=archiveAndRecentChronicle(s).find(e=>e.year===r.awardedYear&&e.type==='career'&&e.id.startsWith('profession_review')&&e.title.startsWith('Earned ')&&((e.age<18)===youth)&&e.body.includes(': '+r.grade+'. Future matching field operations'));
 if(!log)return;
 const i=s.careerHistory.findIndex(h=>h.source!=='sovereign-scenario'&&h.startYear<=log.year&&(h.endYear===null||h.endYear>=log.year)&&log.body.startsWith(h.title+':')&&(youth||bands.findIndex(b=>h.rankTier<=b.max)===band));
 if(i<0)return;
 const row=s.careerHistory[i];
 return legacyReview(s,key,{owner:s.id,route:route(s),earnedRoute:route(s),key,year:log.year,age:log.age,jobId:row.jobId,historyIndex:i,startedYear:row.startYear,grade:r.grade,logId:log.id,logTitle:log.title,logBody:log.body,portfolio:p});
}
function collect(specialty:MeritSpecialty,evidence:Proof[],legacy?:LegacyAward):LegacyPortfolio{
 return portfolio({fieldProofs:[...(legacy?.portfolio.fieldProofs??[]),...evidence.filter(x=>x.kind==='field').map(x=>x.category as FieldProof)],dutyProofs:[...(legacy?.portfolio.dutyProofs??[]),...evidence.filter(x=>x.kind==='duty').map(x=>x.category)],exemplary:!!legacy?.portfolio.exemplary||evidence.some(x=>x.kind==='duty'&&(x.score??0)>=90)},specialty);
}
function awardRead(s:CharacterState,key:string,a:ReviewReceipt,evidence:Proof[],legacy?:LegacyAward):ReviewReceipt|undefined{
 const {specialty,band,youth}=getKey(key);
 if(!a||a.owner!==s.id||a.route!==route(s)||!word(a.earnedRoute)||a.key!==key||!word(a.jobId)||!yearOk(s,a.year)||!Number.isSafeInteger(a.age)||a.age<0||(a.age<18)!==youth||!gradeOk(a.grade)||a.assessment!==(a.grade==='certified'?'review':'demonstration')||a.actionKey!=='professional_review:'+key||!Number.isSafeInteger(a.usage)||a.usage<1||a.usage>1000||!Array.isArray(a.proofIds)||!a.proofIds.length||a.proofIds.length>32||new Set(a.proofIds).size!==a.proofIds.length)return;
 const row=s.careerHistory[a.historyIndex];
 if(!row||!actualHistory(s,a.jobId,row.rankTier,a.historyIndex,a.startedYear,a.year)||(!youth&&bands.findIndex(b=>row.rankTier<=b.max)!==band))return;
 if(youth?(a.employerId!==undefined||a.stationPlanetId!==undefined):(!word(a.employerId)||!word(a.stationPlanetId)||!knownPropertyPlanet(a.stationPlanetId)||!a.employerId.startsWith(row.factionId+'/'+a.stationPlanetId+'/')||!a.employerId.endsWith('/'+specialty)))return;
 const used=evidence.filter(p=>a.proofIds.includes(proofId(p))&&p.year<=a.year);
 if(used.length!==a.proofIds.length||!qualified(collect(specialty,used,legacy),band))return;
 if(a.assessment==='demonstration'&&!used.some(p=>p.jobId===a.jobId&&p.historyIndex===a.historyIndex&&p.startedYear===a.startedYear&&(youth||p.employerId===a.employerId&&p.planetId===a.stationPlanetId)))return;
 if(a.year===s.currentYear&&(s.annualApLedger?.actionUsage?.[a.actionKey]??0)<a.usage)return;
 return a;
}
function entry(state:CharacterState,key:string): RecordEntry {
 const raw=storedRecords(state),r=Object.hasOwn(raw,key)?raw[key]:undefined;
 if(!r||typeof r!=='object'||Array.isArray(r)||!allowedKeys.has(key))return empty();
 const {specialty}=getKey(key);
 const isV2=state.professionMastery?.version===2;
 const old=portfolio(isV2?r.legacyPortfolio:r,specialty);
 const legacyAward=isV2?(r.legacyAward?legacyReview(state,key,r.legacyAward):undefined):oldReview(state,key,r,old);
 const seen=new Set<string>(),evidence=(isV2&&Array.isArray(r.evidence)?r.evidence.slice(0,32):[]).flatMap(p=>{
  const valid=proofRead(state,key,p);
  if(!valid||seen.has(proofId(valid)))return [];seen.add(proofId(valid));return [valid];
 });
 const award=isV2&&r.award?awardRead(state,key,r.award,evidence,legacyAward):undefined;
 const grade=award?.grade??legacyAward?.grade,awardedYear=award?.year??legacyAward?.year;
 const p=collect(specialty,evidence,legacyAward);
 const renewed=grade==='certified'?evidence.filter(x=>x.year>awardedYear!&&(x.kind==='field'?x.category==='high_stakes':(x.score??0)>=90)).map(x=>x.year):[];
 const attempted=yearOk(state,r.attemptedYear)&&((r.attemptedYear!==state.currentYear)||(state.annualApLedger?.actionUsage?.['professional_review:'+key]??0)>0)?r.attemptedYear:undefined;
 return {...p,grade,awardedYear,attemptedYear:attempted,renewedProofYear:renewed.length?Math.max(...renewed):undefined,evidence,award,legacyAward,legacyPortfolio:old};
}
function eligible(state:CharacterState,job:JobData) {
 return state.alive&&!state.prison&&!state.retirement&&!isScenarioCurrentJob(state)&&state.sandboxRules?.challenge==null&&isJobAgeEligible(state.age,job)&&state.currentJobId===job.id&&job.era.includes(state.eraId);
}
function appointment(state:CharacterState,job:JobData,catalog:GameCatalog){
 const youth=state.age<18;
 if(youth){
  const matches=state.careerHistory.map((h,i)=>({h,i})).filter(({h})=>h.endYear===null);
  const v=matches.length===1?matches[0]:undefined;
  if(!v||v.h.source==='sovereign-scenario'||v.h.jobId!==job.id||v.h.rankTier!==job.rankTier||v.h.factionId!==job.faction||v.h.title!==job.title||!yearOk(state,v.h.startYear)||!catalog.planets.some(p=>p.id===state.currentPlanetId))return;
  return {historyIndex:v.i,startedYear:v.h.startYear,employerId:undefined as string|undefined,stationPlanetId:undefined as string|undefined};
 }
 const v=verifiedCareerStation(state,catalog,job);
 return v?{historyIndex:v.historyIndex,startedYear:v.startedYear,employerId:v.employer.id,stationPlanetId:v.employer.planetId}:undefined;
}
function write(state:CharacterState,key:string,r:RecordEntry):CharacterState {
 const raw=storedRecords(state),records:Record<string,RecordEntry>={};
 for(const k of Object.keys(raw))if(allowedKeys.has(k))records[k]=entry(state,k);
 records[key]=r;
 return {...state,professionMastery:{owner:state.id,version:2,records}};
}
function actualProof(state:CharacterState,job:JobData,catalog:GameCatalog,kind:SourceKind,sourceId:string,category:string,score?:number){
 if(!eligible(state,job)||lifeDecisionBusy(state)||state.pendingProceduralEvent)return state;
 const appt=appointment(state,job,catalog);if(!appt)return state;
 const source=canonicalProofSource(state,kind,sourceId,job,catalog),usage=source?state.annualApLedger?.actionUsage?.[source.actionKey]??0:0;
 if(!source||usage<1)return state;
 const {key}=context(job,state.age),r=entry(state,key);
 if(r.grade==='distinguished')return state;
 const p:Proof={owner:state.id,route:route(state),earnedRoute:route(state),key,year:state.currentYear,age:state.age,era:state.eraId,jobId:job.id,rank:job.rankTier,...appt,planetId:state.currentPlanetId,kind,sourceId,category,actionKey:source.actionKey,usage,...(score===undefined?{}:{score})};
 if(!proofRead(state,key,p))return state;
 const evidence=r.evidence??[],same=evidence.filter(x=>x.kind===kind&&x.category===category);
 // Keep the first earned category, the latest on-appointment proof, and any
 // referenced award evidence. Repeated work never inflates distinct counts.
 const keep=new Set(r.award?.proofIds??[]);
 const latest=same.at(-1);
 if(latest&&latest.year===p.year&&latest.historyIndex===p.historyIndex&&latest.planetId===p.planetId&&(latest.score??0)>=(p.score??0))return state;
 const next=evidence.filter(x=>x!==latest||same.length===1||keep.has(proofId(x)));
 if(next.length>=32)return state;
 return write(state,key,{...r,evidence:[...next,p]});
}
/** Called only by actual successful field/duty settlement, with current catalog
 * and the paid annual action receipt. No raw job, lost duty or arcade counts. */
export function recordMasteryFieldProof(state:CharacterState,job:JobData,op:JobOperationDef,catalog:GameCatalog):CharacterState {
 return actualProof(state,job,catalog,'field',op.id,op.riskTier);
}
export function recordMasteryDutyProof(state:CharacterState,job:JobData,mg:JobMinigameDef,score:number,catalog:GameCatalog):CharacterState {
 if(mg.jobId!==job.id||!Number.isFinite(score)||score<0||score>100)return state;
 return actualProof(state,job,catalog,'duty',mg.id,mg.type,score);
}
export function forkProfessionMastery(before:CharacterState,after:CharacterState):ProfessionMasteryState|undefined{
 if(before.id!==after.id||before.professionMastery?.owner!==before.id)return;
 const records:Record<string,RecordEntry>={};
 for(const key of Object.keys(storedRecords(before)))if(allowedKeys.has(key)){
  const r=entry(before,key);
  records[key]={...r,evidence:r.evidence?.map(p=>({...p,route:route(after)})),award:r.award?{...r.award,route:route(after)}:undefined,legacyAward:r.legacyAward?{...r.legacyAward,route:route(after)}:undefined};
 }
 return {owner:after.id,version:2,records};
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

const gradeKey=(r:RecordEntry)=>[r.grade,r.awardedYear,r.attemptedYear,r.renewedProofYear];
export function getProfessionMastery(state:CharacterState,catalog:GameCatalog) {
  const job=getJobById(catalog,state.currentJobId);
  if(!job||!eligible(state,job))return null;
  const {archetype,specialty,band,youth,spec,key}=context(job,state.age), r=entry(state,key);
  const [foundation,specialist,masterwork]=getMeritAssignments(job,youth?Math.min(state.age,15):state.age,archetype);
  const situation=getMasteryCase(specialty,band);
  const title=foundation.loreTag.split(' · ')[0]+' · '+(youth?'Supervised training certificate':spec.label);
  const proofCount=r.fieldProofs.length+r.dutyProofs.length;
  const missing: string[]=[];
  const appt=appointment(state,job,catalog);
  const legacyUnverified=!r.legacyAward?((r.legacyPortfolio?.fieldProofs.length??0)+(r.legacyPortfolio?.dutyProofs.length??0)):0;
  if(!appt)missing.push(youth?'A documented supervised training appointment is required.':'A documented current institutional appointment is required.');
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
  const employer=!youth&&appt&&active?.id===appt.employerId?active:undefined;
  const mentor=employer&&state.currentPlanetId===employer.planetId?state.relationships.find(p=>p.alive!==false&&!p.detained&&!p.isChild&&(p.age??0)>=18&&p.currentPlanetId===employer.planetId&&p.workplaceEmployer===employer.id&&(p.role==='Boss'||p.role==='Professional mentor')&&p.affinity>=65&&!historyFor(state,p).estranged&&!personalBoundaryFor(state,p)&&state.relationships.filter(x=>x.id===p.id).length===1&&state.relationships.filter(x=>identityFor(x).key===identityFor(p).key).length===1):undefined;
  const attendance=careerAttendanceForJob(state,catalog,job);
  const currentProof=(r.evidence??[]).some(p=>appt&&p.jobId===job.id&&p.historyIndex===appt.historyIndex&&p.startedYear===appt.startedYear&&p.planetId===state.currentPlanetId&&(youth||p.employerId===appt.employerId&&p.planetId===appt.stationPlanetId));
  const practicalLock=attendance.dutyLock??(!youth&&appt&&state.currentPlanetId!==appt.stationPlanetId?'Return to your documented workplace for the practical assessment.':!currentProof?'Complete an actual assignment at this appointment before the practical assessment.':undefined);
  const cases=([
    {id:'review',label:youth?'Submit instructor-reviewed practice portfolio':situation.review,task:band===0?foundation.title:specialist.title,stat:safeStat(specialist.stat),threshold:spec.threshold,grade:'certified' as const,meritBonus:10,failMorale:3,failRep:0},
    {id:'demonstration',label:youth?'Complete instructor-supervised practical demonstration':situation.demonstration,task:masterwork.title,stat:safeStat(masterwork.stat),threshold:spec.threshold+9,grade:'distinguished' as const,meritBonus:20,failMorale:youth?3:6,failRep:youth?0:3},
   ]as const).filter(c=>r.grade!=='certified'||c.id==='demonstration').map(c=>{
     const raw=evaluateStatCheck(state,{stat:c.stat,threshold:c.threshold},catalog);
     const assisted=c.id==='review'&&mentor?5:0;
     const passed=raw.current+assisted>=c.threshold;
     const ceiling=!passed?careerTrainingCeilingNote(state,c.stat,c.threshold,next=>evaluateStatCheck(next,{stat:c.stat,threshold:c.threshold},catalog).current+assisted):undefined;
     const study=!passed&&!ceiling?(catalog.life.educationPrograms??[]).filter(p=>(p.statBonus[c.stat]??0)>0).map(p=>quoteEducationEnrollment(state,p.id,catalog)).filter(q=>q.eligible&&q.program).sort((a,b)=>a.cost-b.cost).slice(0,2).map(q=>({programId:q.program!.id,name:q.program!.name,years:q.program!.years,cost:q.cost})):[];
     const trainingGuidance=passed?undefined:ceiling?ceiling+' A lawful lateral path remains an alternative; no promotion or credential is owed.':'Use actual matching duties or optional eligible education to prepare for the next review. A failed review does not erase the earned portfolio.';
     return {...c,trainingGuidance,study,evidence:youth?(c.id==='review'?'Use your recorded instructor-supervised exercises.':'Show a recorded practice exercise at this supervised training appointment; never independent deployment.'):(c.id==='review'?situation.reviewEvidence:situation.demonstrationEvidence),lock:c.id==='demonstration'?practicalLock:undefined,check:{...raw,current:raw.current+assisted,bonus:raw.bonus+assisted,passed:raw.current+assisted>=c.threshold},skillLabel:skillName(c.stat),assistedBy:assisted?mentor?.name:undefined};
   });
  const assessmentToken=JSON.stringify([state.id,route(state),state.eraId,state.currentYear,state.age,job.id,key,appt,gradeKey(r),(r.evidence??[]).map(proofId),r.legacyAward?.logId,mentor&&[mentor.id,identityFor(mentor).key],state.actionsRemaining,missing,cases.map(v=>[v.id,v.lock,v.check.current,v.check.threshold,v.check.passed])]);
  return {key,jobId:job.id,year:state.currentYear,title,situation:youth?'Your instructor reviews safe practice in '+job.title+' and checks your progress without independent deployment.':situation.situation,jobTitle:job.title,employer:youth?'Training instructor':employer?.name,youth,specialty:specialty as MeritSpecialty,scope:youth?'your instructor reviews supervised practice only; no adult authority is granted':spec.scope,proofCount,required:spec.need,fieldProofs:r.fieldProofs,dutyProofs:r.dutyProofs,exemplary:r.exemplary,grade:r.grade,bonus:masteryMeritBonus(state,job),missing,cases,assessmentToken,legacyUnverified,appointmentConfirmed:!!appt};

}
/** Exact job/year tokens prevent stale UI or double settlement. A failed review has a disclosed, recoverable cost. */
export function resolveProfessionMastery(state:CharacterState,catalog:GameCatalog,expectedJobId:string,expectedYear:number,assessment:Assessment,expectedToken?:string) {
  catalog=catalogForCharacter(catalog,state);
  const panel=getProfessionMastery(state,catalog);
  const blocked=(message:string)=>({state,success:false,passed:false,message});
  if(!panel||panel.jobId!==expectedJobId||panel.year!==expectedYear||panel.grade==='distinguished'||expectedToken!==undefined&&expectedToken!==panel.assessmentToken)return blocked('No current unqualified professional review.');
  const c=panel.cases.find(c=>c.id===assessment);
  if(!c||panel.missing.length||c.lock)return blocked(c?.lock??panel.missing[0]??'Review unavailable.');
  const ap=spendActionPoint(state,'professional_review:'+panel.key);
  if(!ap.allowed)return blocked(ap.message);
  const job=getJobById(catalog,panel.jobId)!;
  const r=entry(state,panel.key),passed=c.check.passed,appt=appointment(state,job,catalog);
  if(!appt)return blocked('Current appointment changed.');
  const actionKey='professional_review:'+panel.key,usage=ap.state.annualApLedger?.actionUsage?.[actionKey]??0;
  const award:ReviewReceipt|undefined=passed?{owner:state.id,route:route(state),earnedRoute:route(state),key:panel.key,jobId:job.id,year:state.currentYear,age:state.age,...appt,assessment,grade:c.grade,actionKey,usage,proofIds:(r.evidence??[]).map(proofId)}:r.award;
  let next=write(ap.state,panel.key,{...r,attemptedYear:state.currentYear,award,...(passed?{grade:c.grade,awardedYear:state.currentYear}:{})});
  if(passed&&!awardRead(next,panel.key,award!,r.evidence??[],r.legacyAward))return blocked('The actual portfolio no longer matches the assessment.');
  if(!passed)next={...next,stats:{...next.stats,morale:Math.max(0,next.stats.morale-c.failMorale)},factionRep:c.failRep?{...next.factionRep,[job.faction]:Math.max(-100,(next.factionRep[job.faction]??0)-c.failRep)}:next.factionRep};
  const message=passed?`${panel.title}: ${c.grade}. Future matching field operations award +${c.meritBonus}% merit.`:`${c.task}: review returned for more practice. −${c.failMorale} morale${c.failRep?` · −${c.failRep} standing`:''}. Try again next year.`;
  const log=makeChronicle(next,'profession_review','career',passed?`Earned ${panel.title}`:`${panel.title} review deferred`,`${job.title}: ${panel.situation} ${c.label}. ${c.task}. ${message}`);
  return {state:{...next,chronicle:prependChronicle(log,next.chronicle)},success:true,passed,message};
}
