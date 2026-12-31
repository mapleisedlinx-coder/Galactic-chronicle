import type {CharacterState,CreateCharacterOptions,GameCatalog} from '../types';
import type {RngFn} from '../enginePrimitives';
import {getJobById} from '../catalogIndex';
import {applyForJob,checkJobEligibility} from '../simulation/employment';
import {getBusinessTierFromJobId} from '../businessEmpire';
import {getJobArchetype} from '../careerCategories';
import {adoptFoundling} from '../dynasty/parenthood';
import {enrollEducation} from '../simulation/education';
import {travelToPlanet} from '../simulation/travel';
import {markFreeRoutineUsed} from '../actionPoints';
import {generateRandomCitizenName} from '../characterRandomizer';
import {interactWithRelationship} from '../simulation/relationships';
import {isParent} from '../sharedLife';
import {regionalCausesAt} from '../regionalCauses';
import {finishSovereignReplayStart} from '../sovereignScenario/setup';
import {REPLAY_CATALOG_VERSION,replayTemplate,readReplayLaunch,replaySeeded,type ReplayLaunch,type ReplayTemplate,type ReplaySettings} from './model';
import type {LifeDifficulty} from '../difficulty';

export function buildReplayLaunchOptions(templateId:string,seed:number,difficulty:LifeDifficulty,name?:string,settings:ReplaySettings={}):CreateCharacterOptions|null{
 const t=replayTemplate(templateId);if(!t)return null;
 const launch=readReplayLaunch({templateId,seed,difficulty,definitionVersion:t.definitionVersion??1,catalogVersion:REPLAY_CATALOG_VERSION,childMortality:settings.childMortality??'difficulty-default',
 ...(t.kind==='ruler'?{situation:settings.situation??'established'}:settings.situation!==undefined?{situation:settings.situation}:{})});
 if(!launch)return null;
 const rng=replaySeeded(seed),factionId=t.factionId??'independent_civilian';
 return {name:name?.trim().slice(0,80)||generateRandomCitizenName(undefined,rng,{speciesId:'human',factionId,eraId:t.eraId,style:'species_era'}),
   eraId:t.eraId,homeworld:t.homeworld,startingAge:t.startingAge,startingYear:t.startingYear,
   originId:t.originId,speciesId:'human',factionId,forceSensitive:false,livingGalaxy:true,
   sandboxRules:{difficulty,startingCreditsOverride:t.startingCredits,childMortality:launch.childMortality},replay:launch};
}
export function canonicalReplayOptions(input:CreateCharacterOptions):{options:CreateCharacterOptions;launch:ReplayLaunch;template:ReplayTemplate}|undefined{
 if(input.replay===undefined)return;
 const raw=readReplayLaunch(input.replay);
 if(!raw)throw Error('Choose a valid replay template, seed and difficulty.');
 const template=replayTemplate(raw.templateId)!;
 if(raw.definitionVersion!==undefined&&raw.definitionVersion!==(template.definitionVersion??1)||raw.catalogVersion!==undefined&&raw.catalogVersion!==REPLAY_CATALOG_VERSION)
    throw Error('This replay begins from a different definition version. Review current starting conditions before launching.');
 const options=buildReplayLaunchOptions(raw.templateId,raw.seed,raw.difficulty,input.name,{childMortality:raw.childMortality,situation:raw.situation})!;
 return {options,launch:options.replay!,template};
}
function hireEntry(s:CharacterState,c:GameCatalog,technical:boolean){
 const eligible=(j:import('../types').JobData)=>j.rankTier===1&&j.faction==='independent_civilian'&&!getBusinessTierFromJobId(j.id)&&
   (!technical||['civilian_tech','medical_science','artisan_merchant'].includes(getJobArchetype(j)))&&checkJobEligibility(s,j,c).eligible;
 const preferred=getJobById(c,'or_ind_coruscant_slicer');
 const job=preferred&&eligible(preferred)?preferred:c.jobs.find(eligible);
 if(!job)throw Error('No lawful entry-level civilian appointment found for this replay. Load its era catalog and try again.');
 const result=applyForJob(s,job.id,c);
 if(!result.success)throw Error(result.message);
 return result.state;
}
/** Setup is an actual sequence of ordinary lawful actions; the explicitly
 * separate ruler scenario uses its own source-bound appointment factory. */
export function finishReplayStart(s:CharacterState,c:GameCatalog,t:ReplayTemplate,rng:RngFn):CharacterState{
 if(s.eraId!==t.eraId||s.currentYear!==t.startingYear||s.age!==t.startingAge||s.homeworld!==t.homeworld||s.forceSensitive||s.factionId!==(t.factionId??'independent_civilian')||!s.replay)
   throw Error('The replay starting world or eligibility could not be verified.');
 if(t.id==='sovereign_emperor'||t.id==='sovereign_chancellor')return finishSovereignReplayStart(s,c,t.id,s.replay.situation??'established',rng);
 if(t.id==='worker')return hireEntry(s,c,true);
 if(t.id==='journey_artisan'||t.id==='journey_retiree'){
  const next=hireEntry(s,c,t.id==='journey_artisan');
  return {...next,replay:{...next.replay!,anchors:{jobId:next.currentJobId!,home:s.currentPlanetId}}};
 }
 if(t.id==='caregiver'||t.id==='journey_caregiving'||t.id==='journey_displaced'){
   const cause=t.id==='journey_displaced'?regionalCausesAt(s,s.currentPlanetId).find(v=>v.severity>0):undefined;
   if(t.id==='journey_displaced'&&!cause)throw Error('This start has no verified local disruption. Choose another supported starting condition.');
   const result=adoptFoundling(s,c,undefined,rng);if(!result.success||!result.child)throw Error(result.message);
   return {...result.state,replay:{...result.state.replay!,setupChildId:result.child.id,setupChildAge:result.child.age,
      ...(t.kind==='journey'?{anchors:{childId:result.child.id,childAge:result.child.age,home:s.currentPlanetId,...(cause?{causeId:cause.id}:{})}}:{})}};
 }
 if(t.id==='journey_newcomer'){
  const contact=s.relationships.find(r=>isParent(r)&&r.alive!==false);
  if(!contact)throw Error('No living starting family contact. Try another seed.');
  return {...s,replay:{...s.replay,anchors:{home:s.currentPlanetId,contactId:contact.id}}};
 }
 if(t.id==='journey_kin'){
  const contact=s.relationships.find(r=>isParent(r)&&r.alive!==false);
  if(!contact)throw Error('No living family contact for this starting disagreement. Try another seed.');
  const argument=interactWithRelationship(s,contact.id,'argue',rng);
  if(!argument.success)throw Error(argument.message);
  const strained=argument.state.relationships.find(r=>r.id===contact.id)!;
  return {...argument.state,replay:{...argument.state.replay!,anchors:{contactId:contact.id,affinity:strained.affinity,home:s.currentPlanetId}}};
 }
 if(t.id==='scholar'){
   const result=enrollEducation(s,'edu_sector_diploma',c);if(!result.success)throw Error(result.message);return result.state;
 }
 if(t.id==='exile'){
   const result=travelToPlanet(s,'dantooine',c,rng);if(!result.success)throw Error(result.message);return markFreeRoutineUsed(result.state,'travel');
 }
 return s;
}
