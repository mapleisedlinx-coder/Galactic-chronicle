import type { CharacterState,GameCatalog,JobData } from '../types';
import {masterySpecialties} from '../professionMasteryCases';
import {getJobArchetype} from '../careerCategories';
import {getMeritSpecialty,getMeritMinigameAssignments,masteryDutyTypes} from '../simulation/jobMeritProfiles';
import {isJediYounglingJob,getTempleYounglingDrillConfig} from '../jediYounglingRecruitment';
import {getLegislativeBills} from '../elections/rules';

const directives:Record<string,number>={
 field_operation:1,special_assignment:2,planetary_charter:3,establish_academy:4,sector_mobilization:5,annex_planet:5,
 black_ops_sabotage:6,supreme_decree:7,theater_offensive:7,purge_high_command:7,commission_superproject:8,preserve_faction_regime:6,diverge_timeline:15,
};
export type ProofKind='field'|'duty'|'directive';
export interface ProofSource {actionKey:string;substantial?:boolean}
export function canonicalProofSource(s:CharacterState,kind:ProofKind,id:string,job?:JobData,catalog?:GameCatalog):ProofSource|undefined{
 if(!s.currentJobId||job&&job.id!==s.currentJobId)return;
 const prefix=s.currentJobId;
 if(kind==='field'){
  if(!id.startsWith(prefix+'__op_'))return;
  const suffix=id.slice((prefix+'__op_').length);
  if(/_civ_business_owner(?:_t\d+)?$/i.test(prefix)){
   if(!['floor_audit','supply_charter','front_ledger','sector_franchise'].includes(suffix))return;
   return {actionKey:'job_op:'+id,substantial:suffix!=='floor_audit'};
  }
  const drill=getTempleYounglingDrillConfig(id);
  if(drill&&suffix===drill.suffix&&(!job||isJediYounglingJob(job)))return {actionKey:'job_op:'+id,substantial:drill.riskTier!=='routine'};
  const risk=['routine','tactical','high_stakes'].find(r=>suffix.endsWith('_'+r));
  if(!risk)return;
  const specialty=suffix.slice(0,-risk.length-1);
  if(!masterySpecialties.some(v=>v===specialty)||job&&getMeritSpecialty(job,getJobArchetype(job))!==specialty)return;
  return {actionKey:'job_op:'+id,substantial:risk!=='routine'};
 }
 if(kind==='duty'){
  if(!id.startsWith(prefix+'__duty_'))return;
  const suffix=id.slice((prefix+'__duty_').length);
  const specialty=job?getMeritSpecialty(job,getJobArchetype(job)):masterySpecialties.find(sp=>suffix.startsWith(sp+'_'));
  if(!specialty||!suffix.startsWith(specialty+'_'))return;
  const type=suffix.slice(specialty.length+1);
  if(!masteryDutyTypes(specialty).some(t=>t===type))return;
  if(job&&(!getMeritMinigameAssignments(job,getJobArchetype(job)).some(([t])=>t===type)||catalog&&!Object.values(catalog.minigames.jobArchetypes).flat().some(t=>t.type===type)))return;
  return {actionKey:'minigame:job:'+id};
 }
 if(id==='politics:campaign-lobby')return (!job||getJobArchetype(job)==='politics_intel')?{actionKey:'politics:campaign_lobby',substantial:false}:undefined;
 if(id.startsWith('politics:bill:')){
  const bill=id.slice('politics:bill:'.length);
  return (!job||getJobArchetype(job)==='politics_intel')&&(bill==='default'||getLegislativeBills(catalog).some(b=>b.id===bill))?{actionKey:'politics:draft_legislation',substantial:true}:undefined;
 }
 if(!Object.hasOwn(directives,id)||job&&job.rankTier<directives[id])return;
 return {actionKey:'directive:'+id,substantial:directives[id]>=7};
}
