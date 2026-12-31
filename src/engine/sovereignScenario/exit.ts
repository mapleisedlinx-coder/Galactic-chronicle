import type {CharacterState,GameCatalog} from '../types';
import {lifeDecisionBusy} from '../lifeAvailability';
import {clearCareerAppointment} from '../careerNetwork';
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
 return {state:clearCareerAppointment({...ended,currentJobId:null,yearsInCurrentJob:0,promotionMerit:0,apexPromotionProof:undefined,pendingPromotionOffer:null,politicalPromotionBoost:0,chronicle:prependChronicle(entry,s.chronicle)}),success:true,message:'Left office; public money and authority remain with the institution.'};
}

/** Actual institutional closure or loss ends the source appointment. Travel
 * merely suspends local decision access. Oversight uses actual disclosed
 * corruption and legitimacy, not a random reward or forced loyalty. */
export function reconcileSovereignAppointment(s:CharacterState,c:GameCatalog,forceEnd=false):CharacterState{
 const r=sovereignScenarioRecord(s);if(!r||r.endedYear!==undefined)return s;
 const siteScope=sovereignAppointment({...s,currentPlanetId:r.siteId,prison:null},c);
 const removal=(s.politicalCorruption??0)>=60&&(s.sovereignAgenda?.stabilityScore??100)<=40;
 if(!forceEnd&&siteScope&&!removal)return s;
 const ended=finalizeSovereignExit(s,'appointment-ended');
 if(!isScenarioCurrentJob(s))return ended;
 const note=makeChronicle(s,'sovereignScenario','career','Scenario appointment ended',
  removal?'Documented corruption and loss of legitimacy ended your public commission.':'The office is no longer held under its original lawful jurisdiction. Public reserves remain with the institution.');
 return clearCareerAppointment({...ended,currentJobId:null,yearsInCurrentJob:0,promotionMerit:0,apexPromotionProof:undefined,pendingPromotionOffer:null,
  pendingCareerMilestoneId:null,politicalPromotionBoost:0,chronicle:prependChronicle(note,s.chronicle)});
}
