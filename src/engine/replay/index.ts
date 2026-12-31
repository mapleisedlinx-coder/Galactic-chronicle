import type {GameCatalog} from '../types';
import type {LifeDifficulty} from '../difficulty';
import {createCharacter} from '../simulation/characterCreation';
import {getJobById} from '../catalogIndex';
import {buildReplayLaunchOptions} from './setup';
import {replayTemplate} from './model';
export {REPLAY_TEMPLATES} from './model';
export {buildReplayLaunchOptions} from './setup';
export {replayView,tickReplayProgress} from './progress';
export function replayStartPreview(templateId:string,seed:number,difficulty:LifeDifficulty,catalog:GameCatalog,customName?:string){
 const options=buildReplayLaunchOptions(templateId,seed,difficulty,customName),t=replayTemplate(templateId);
 if(!options||!t)return {ok:false as const,error:'Choose a valid replay template, seed and difficulty.'};
 try{
  const s=createCharacter(catalog,options);
  return {ok:true as const,preview:{templateId:t.id,name:s.name,age:s.age,year:s.currentYear,eraId:s.eraId,planetId:s.currentPlanetId,homeworld:s.homeworld,
   factionId:s.factionId,speciesId:s.speciesId,jobTitle:getJobById(catalog,s.currentJobId)?.title??'No appointment',credits:s.credits,forceSensitive:s.forceSensitive,
   actionsRemaining:s.actionsRemaining,difficulty,seed,setup:t.setup,goals:t.goals,
   child:s.relationships.find(r=>r.isChild)?.name,education:s.activeEducation?.programName}};
 }catch(e){return {ok:false as const,error:e instanceof Error?e.message:'Replay setup could not be completed.'};}
}
