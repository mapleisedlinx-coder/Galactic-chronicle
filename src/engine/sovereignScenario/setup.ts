import type {CharacterState,GameCatalog,RelationshipRecord} from '../types';
import type {RngFn} from '../enginePrimitives';
import { recordCareerHire } from '../careerNetwork';
import { makeChronicle,prependChronicle } from '../chronicle/entries';
import { generateRandomCitizenName } from '../characterRandomizer';
import { makeWorldCondition } from '../livingGalaxy/world';
import { ensureLivingGalaxy5 } from '../livingGalaxy/initialState';
import { sovereignScenarioDefinition, sovereignAppointment, validSovereignSituation, type SovereignScenarioRecord, type SovereignTemplateId, type SovereignSituationId } from './model';
import { initializeSovereignTreasury } from './treasury';
import {initializeSovereignCouncil} from '../sovereignCouncil';

/** Explicit scenario constitution. No earned career history, reward, tenure, or election is invented. */
export function finishSovereignReplayStart(s:CharacterState,c:GameCatalog,templateId:SovereignTemplateId,situation:SovereignSituationId,rng:RngFn):CharacterState{
 const d=sovereignScenarioDefinition(templateId);
 if(!d||!validSovereignSituation(situation)||!s.replay||s.eraId!==d.eraId||s.age!==d.startingAge||s.currentYear!==d.startingYear||
 s.factionId!==d.factionId||s.currentPlanetId!==d.siteId||s.forceSensitive||s.currentJobId||s.careerHistory.length)throw Error('Sovereign start could not be verified.');
 const job=c.jobs.find(j=>j.id===d.jobId),site=c.planets.find(p=>p.id===d.siteId),faction=c.factions.find(f=>f.id===d.factionId);
 if(!job||!site||!faction||job.rankTier!==d.rankTier||job.faction!==d.factionId||!job.era.includes(d.eraId))throw Error('Load the correct office catalog before starting.');
 const councilIds:[string,string]=['council_'+s.replay.seed+'_advisor','council_'+s.replay.seed+'_comptroller'];
 const council:RelationshipRecord[]=councilIds.map((id,i)=>{
   const age=38+i*9+Math.floor(rng()*7);
   return {id,name:generateRandomCitizenName(undefined,rng,{speciesId:'human',factionId:d.factionId,eraId:d.eraId,style:'species_era'}),
    role:i===0?'Council advisor':'Treasury comptroller',occupation:i===0?(templateId==='sovereign_emperor'?'Imperial Advisory Council':'New Republic Council'):'Public Treasury Comptroller',
    age,birthYear:s.currentYear-age,species:'Human',speciesId:'human',alive:true,affinity:situation==='established'?64:48,
    currentPlanetId:d.siteId,currentHomeworld:site.name,birthPlanetId:d.siteId,birthHomeworld:site.name,
    autonomousLife:{contactId:id,track:'civic',careerStep:0,yearsInRole:0,income:0,lastIncome:0,savings:0,factionId:d.factionId,loyalty:65,controller:d.factionId,lastYear:s.currentYear,children:0,history:[]}};
 });
 const record:SovereignScenarioRecord={version:1,owner:s.id,route:s.timeline?.id??s.id,templateId,situation,jobId:job.id,startedYear:s.currentYear,siteId:d.siteId,factionId:d.factionId,councilIds};
 const stability=situation==='established'?82:situation==='fragile'?46:37;
 const living=ensureLivingGalaxy5(s,c,rng);
 const condition=makeWorldCondition(d.siteId,site.name,situation==='inherited-crisis'?'famine':'stable',s.currentYear,3,d.factionId,faction.name,
  'sovereign-initial-condition/'+templateId+'/'+s.replay.seed,d.eraId);
 const entry=makeChronicle(s,'sovereignScenario','career','Scenario appointment: '+d.title,
  'The opening situation is authored for this optional replay. Your current office starts today; no prior personal tenure, election or promotion is recorded.');
 let next:CharacterState={...s,sovereignScenario:record,currentJobId:job.id,yearsInCurrentJob:0,highestRankTier:1,promotionMerit:0,
  careerHistory:[{source:'sovereign-scenario',jobId:job.id,title:job.title,factionId:job.faction,rankTier:job.rankTier,startYear:s.currentYear,endYear:null,yearsServed:0}],
  relationships:[...s.relationships,...council],apexPromotionProof:undefined,pendingPromotionOffer:null,pendingCareerMilestoneId:null,
  acknowledgedSupremacyTier:0,heirAppointedTier:1,politicalPromotionBoost:0,politicalCorruption:0,
  sovereignAgenda:{stabilityScore:stability,resolvedYear:null,resolvedAgendaId:null,resolvedChoiceId:null,resolvedOutcomeSummary:null,stableYearsStreak:0,history:[]},
  livingGalaxy5:{...living,worldConditions:{...living.worldConditions,[d.siteId]:condition}},
  chronicle:prependChronicle(entry,s.chronicle)};
 next=recordCareerHire(s,next,c,job);
 if(!sovereignAppointment(next,c))throw Error('The current office is not lawful at the scenario seat.');
 return initializeSovereignTreasury(initializeSovereignCouncil(next,c));
}
