import type {CharacterState,GameCatalog} from '../types';
import {lifeDecisionBusy} from '../lifeAvailability';
import {clearCareerAppointment} from '../careerNetwork';
import {governingAppointment,isGoverningRuler} from '../governance/historicalAuthority';
import {resignFromJob} from '../simulation/employment';
import {checkRetirementEligibility,retireFromCareer} from '../simulation/retirement';
import {quoteServiceExit,serviceExitText} from '../serviceObligations';
import {reconcileSovereignCouncil} from '../sovereignCouncil';
import {makeChronicle,prependChronicle} from '../chronicle/entries';
import {finalizeSovereignExit,isScenarioCurrentJob,sovereignScenarioRecord,sovereignScenarioDefinition,sovereignAppointment} from './model';

export function sovereignExitQuote(s:CharacterState,_c:GameCatalog):{ticket:string,title:string,reason?:string}|undefined{
 const record=sovereignScenarioRecord(s);
 if(!record||record.endedYear!==undefined||!isScenarioCurrentJob(s))return;
 const reason=lifeDecisionBusy(s)||s.pendingProceduralEvent?'Resolve the current alert before leaving office.':undefined;
 const title=sovereignScenarioDefinition(record.templateId)!.title;
 return {title,reason,ticket:JSON.stringify([s.id,record.route,s.currentYear,record.jobId,record.startedYear,s.currentPlanetId,s.factionId,s.alive,!!s.prison,reason??null])};
}
export function abdicateSovereignScenario(s:CharacterState,c:GameCatalog,ticket:string):{state:CharacterState;success:boolean;message:string}{
 const q=sovereignExitQuote(s,c);
 if(!q||q.reason||q.ticket!==ticket)return {state:s,success:false,message:q?.reason??'This office or departure quote is no longer current.'};
 const ended=finalizeSovereignExit(s,'abdicated');
 const entry=makeChronicle(s,'sovereignScenario','career','Left office: '+q.title,'Returned to private citizenship. Public reserves remain with the institution; the opening appointment is not an earned career qualification.');
 return {state:reconcileSovereignCouncil(clearCareerAppointment({...ended,currentJobId:null,yearsInCurrentJob:0,promotionMerit:0,apexPromotionProof:undefined,pendingPromotionOffer:null,politicalPromotionBoost:0,chronicle:prependChronicle(entry,s.chronicle)})),success:true,message:'Left office; public money and authority remain with the institution.'};
}

/** Actual institutional closure or loss ends the source appointment. Travel
 * merely suspends local decision access. Oversight uses actual disclosed
 * corruption and legitimacy, not a random reward or forced loyalty. */
export function reconcileSovereignAppointment(s:CharacterState,c:GameCatalog,forceEnd=false):CharacterState{
 const r=sovereignScenarioRecord(s);if(!r||r.endedYear!==undefined)return reconcileSovereignCouncil(s);
 const siteScope=sovereignAppointment({...s,currentPlanetId:r.siteId,prison:null},c);
 const removal=(s.politicalCorruption??0)>=60&&(s.sovereignAgenda?.stabilityScore??100)<=40;
 if(!forceEnd&&siteScope&&!removal)return reconcileSovereignCouncil(s);
 const ended=finalizeSovereignExit(s,'appointment-ended');
 if(!isScenarioCurrentJob(s))return reconcileSovereignCouncil(ended);
 const note=makeChronicle(s,'sovereignScenario','career','Scenario appointment ended',
  removal?'Documented corruption and loss of legitimacy ended your public commission.':'The office is no longer held under its original lawful jurisdiction. Public reserves remain with the institution.');
 return reconcileSovereignCouncil(clearCareerAppointment({...ended,currentJobId:null,yearsInCurrentJob:0,promotionMerit:0,apexPromotionProof:undefined,pendingPromotionOffer:null,
  pendingCareerMilestoneId:null,politicalPromotionBoost:0,chronicle:prependChronicle(note,s.chronicle)}));
}

export function sovereignOfficeExitQuote(s:CharacterState,c:GameCatalog){
 const direct=sovereignExitQuote(s,c);
 if(direct)return {...direct,source:'scenario' as const,retireEligible:false,retireReason:'Leave this scenario office before ordinary retirement.',privateCost:0,retirementBonus:0,annualPension:0,detail:'End this scenario appointment. No private payout or public reserve transfer.'};
 const a=governingAppointment(s,c);if(!a||a.source!=='earned'||!isGoverningRuler(s,c))return;
 const reason=lifeDecisionBusy(s)||s.pendingProceduralEvent?'Resolve the current decision before leaving office.':undefined;
 const service=quoteServiceExit(s,c),retirement=checkRetirementEligibility(s,c),privateCost=service?.credits??0;
 return {source:'earned' as const,title:a.job.title,reason,privateCost,retireEligible:!reason&&retirement.eligible,retireReason:reason??retirement.reasons.join(' · '),retirementBonus:retirement.estimatedBonus,annualPension:retirement.estimatedAnnualPension,detail:'Return to private citizenship; public reserves and appointment authority stay with the institution.'+(service?' '+serviceExitText(service):''),ticket:JSON.stringify([s.id,s.timeline?.id??s.id,s.currentYear,a.job.id,a.station.startedYear,a.station.historyIndex,a.siteId,a.polity,s.credits,service,retirement.eligible,retirement.estimatedBonus,retirement.estimatedAnnualPension,reason])};
}
export function leaveSovereignOffice(s:CharacterState,c:GameCatalog,ticket:string,mode:'abdicate'|'retire'='abdicate'):{state:CharacterState;success:boolean;message:string}{
 const q=sovereignOfficeExitQuote(s,c);if(!q||q.reason||q.ticket!==ticket||!['abdicate','retire'].includes(mode))return {state:s,success:false,message:q?.reason??'The actual office or departure terms changed.'};
 if(q.source==='scenario')return mode==='abdicate'?abdicateSovereignScenario(s,c,ticket):{state:s,success:false,message:q.retireReason};
 if(mode==='retire'){if(!q.retireEligible)return {state:s,success:false,message:q.retireReason};const r=retireFromCareer(s,c);return {state:r.success?reconcileSovereignCouncil(r.state):s,success:r.success,message:r.message};}
 const ended=resignFromJob(s,c);if(ended===s||ended.currentJobId!==null)return {state:s,success:false,message:'Actual appointment could not be closed.'};
 return {state:reconcileSovereignCouncil(ended),success:true,message:'Left the actual office; no public reserve or authority was transferred.'};
}
