import type {CharacterState,GameCatalog,JobData} from '../types';
import {isScenarioCurrentJob} from '../sovereignScenario/model';
import {AGE_GATES,isJobAgeEligible} from '../ageAndRoleGates';
import {verifiedCareerStation,careerAttendanceForJob} from '../careerStationCore';
import {catalogForCharacter,findJobInStateOrCatalog} from './registry';
import {isElectedOfficeJobId} from '../elections/office';
import {heldOfficeJurisdictionLock} from '../elections/jurisdiction';
import {getElectionCatalog} from '../elections/rules';
import {readApexProof,getApexPromotionGate} from './apexProof';
import {difficultyPolicy} from '../difficulty';

/** Career rank is not itself power over history. Only a real, current
 * institutional appointment in the person's polity supplies historical command. */
export function historicalAppointment(s:CharacterState,raw:GameCatalog){
 if(!s.alive||s.prison||s.retirement||s.age<AGE_GATES.SENATE_FLOOR_POLITICS||isScenarioCurrentJob(s))return;
 const c=catalogForCharacter(raw,s),job=findJobInStateOrCatalog(s,c,s.currentJobId);
 if(!job||job.civilianInstitution||job.faction==='independent_civilian'||job.faction!==s.factionId||!isJobAgeEligible(s.age,job))return;
 const station=verifiedCareerStation(s,c,job);
 if(!station||careerAttendanceForJob(s,c,job).unpaidAway)return;
 if(isElectedOfficeJobId(job.id)){
   const office=s.electionState?.heldOffice,def=office&&getElectionCatalog(c).tiers.find(t=>t.id===office.tierId&&t.tierNumber===office.tierNumber);
   if(!office||!def||office.owner!==s.id||office.route!==(s.timeline?.id??s.id)||office.linkedJobId!==job.id||!office.inductedAsJob||
       (office.unlockedPoliticalRankTier??0)>def.unlockedPoliticalRankTier||job.rankTier>(office.unlockedPoliticalRankTier??0)||office.termYearsLeft>office.termYears||
       heldOfficeJurisdictionLock(s,c,office))return;
 }
 return {job,station,tier:Math.max(0,Math.min(20,job.rankTier))};
}
export interface HistoricalApexGate {
 tier:number;count:number;required:number;years:number;requiredYears:number;substantial:boolean;lock?:string;
}
/** Historical interventions require newly proven work at this grade, including
 * a substantial distinct outcome and sustained actual service; old passive ranks
 * and pre-receipt legacy outcomes are retained as history rather than authority. */
export function historicalApexGate(s:CharacterState,c:GameCatalog):HistoricalApexGate{
 const a=historicalAppointment(s,c),tier=a?.tier??0,policy=difficultyPolicy(s);
 const base=getApexPromotionGate(s,Math.max(15,tier),c,a?.job);
 const outcomes=a&&tier>=15?(readApexProof(s,c,a.job)?.outcomes??[]).filter(o=>!!o.evidence):[];
 const count=new Set(outcomes.map(o=>o.id)).size,years=new Set(outcomes.map(o=>o.year)).size,substantial=outcomes.some(o=>o.substantial);
 const required=base.required,requiredYears=Math.max(base.requiredYears,policy.mode==='casual'?1:2);
 const lock=!a?'A verified current institutional appointment in your polity is required.':tier<15?'Apex Tier 15+ is required to steer galactic canon.':
  count<required||!substantial||years<requiredYears||s.yearsInCurrentJob<1||s.currentYear<=a.station.startedYear?
   'Earn current-grade historical mandate work: '+count+'/'+required+' distinct successful outcomes, '+years+'/'+requiredYears+' separate service years, '+(substantial?'substantial work recorded':'substantial work required')+'; complete at least one service year.':undefined;
 return {tier,count,required,years,requiredYears,substantial,lock};
}
export function historicalThroneCost(job:JobData|undefined):number{
 return Math.max(5000,Math.round(((job?.salary??1500)*.6)/100)*100);
}
