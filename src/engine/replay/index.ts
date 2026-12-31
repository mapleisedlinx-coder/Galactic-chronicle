import type {CharacterState,GameCatalog} from '../types';
import type {LifeDifficulty} from '../difficulty';
import {createCharacter} from '../simulation/characterCreation';
import {getJobById} from '../catalogIndex';
import {buildReplayLaunchOptions} from './setup';
import {replayTemplate,replayRun,type ReplaySettings} from './model';
import {regionalCausesAt} from '../regionalCauses';
import {readSovereignTreasury} from '../sovereignScenario/treasury';
export {REPLAY_TEMPLATES,JOURNEY_TEMPLATES,RULER_TEMPLATES,ALL_REPLAY_TEMPLATES} from './model';
export {buildReplayLaunchOptions} from './setup';
export {replayView,tickReplayProgress,reflectReplayJourney,abandonReplayJourney} from './progress';
/** Pure same-definition starting-state description, excluding unique owner
 * IDs. Used by the actual final slot confirmation after catalog hydration. */
export function describeReplayStart(s:CharacterState,catalog:GameCatalog){
 const r=replayRun(s);if(!r)return;
 const t=replayTemplate(r.templateId)!;
 const publicAccount=readSovereignTreasury(s.sovereignTreasury,s);
 const council=s.sovereignScenario?.councilIds.map(id=>s.relationships.find(x=>x.id===id)).filter(Boolean).map(x=>({name:x!.name,role:x!.role,age:x!.age,affinity:x!.affinity}));
 const anchoredContact=r.anchors?.contactId?s.relationships.find(p=>p.id===r.anchors!.contactId):undefined;
 const actualChild=s.relationships.find(x=>x.id===r.setupChildId)??s.relationships.find(x=>x.isChild);
 const data={templateId:t.id,name:s.name,age:s.age,year:s.currentYear,eraId:s.eraId,planetId:s.currentPlanetId,homeworld:s.homeworld,
   factionId:s.factionId,speciesId:s.speciesId,jobId:s.currentJobId,jobTitle:getJobById(catalog,s.currentJobId)?.title??'No appointment',credits:s.credits,forceSensitive:s.forceSensitive,
   actionsRemaining:s.actionsRemaining,difficulty:r.difficulty,seed:r.launchSeed??r.seed,definitionVersion:r.definitionVersion??1,catalogVersion:r.catalogVersion,childMortality:r.childMortality??'difficulty-default',situation:r.situation,setup:t.setup,goals:t.goals,endpoints:t.endpoints??[],
   child:actualChild?.name,childAge:actualChild?.age,childAffinity:actualChild?.affinity,education:s.activeEducation?.programName,contact:anchoredContact?.name,contactAffinity:anchoredContact?.affinity,
   publicTreasury:publicAccount?.balance,council,condition:regionalCausesAt(s,s.currentPlanetId).map(x=>({id:x.id,label:x.label,severity:x.severity})),arrival:s.worldStory?.pendingArrival?{planet:s.worldStory.pendingArrival.planetId,reason:s.worldStory.pendingArrival.reason}:undefined,
   guardian:s.guardianRescue?{kind:s.guardianRescue.kind,hazardAge:s.guardianRescue.hazardAge}:undefined,stats:s.stats};
 return {...data,fingerprint:JSON.stringify(data)};
}
export function replayStartPreview(templateId:string,seed:number,difficulty:LifeDifficulty,catalog:GameCatalog,customName?:string,settings:ReplaySettings={}){
 const options=buildReplayLaunchOptions(templateId,seed,difficulty,customName,settings),t=replayTemplate(templateId);
 if(!options||!t)return {ok:false as const,error:'Choose a valid replay template, seed and difficulty.'};
 try{
  const s=createCharacter(catalog,options),preview=describeReplayStart(s,catalog);
  if(!preview)return {ok:false as const,error:'Replay metadata could not be verified.'};
  return {ok:true as const,preview};
 }catch(e){return {ok:false as const,error:e instanceof Error?e.message:'Replay setup could not be completed.'};}
}
