import type {CharacterState,CreateCharacterOptions,GameCatalog} from '../types';
import type {RngFn} from '../enginePrimitives';
import {getJobById} from '../catalogIndex';
import {applyForJob,checkJobEligibility} from '../simulation/employment';
import {getBusinessTierFromJobId} from '../businessEmpire';
import {getJobArchetype} from '../careerCategories';
import {adoptFoundling} from '../dynasty/parenthood';
import {enrollEducation} from '../simulation/education';
import {travelToPlanet} from '../simulation/travel';
import {generateRandomCitizenName} from '../characterRandomizer';
import {replayTemplate,readReplayLaunch,replaySeeded,type ReplayLaunch,type ReplayTemplate} from './model';
import type {LifeDifficulty} from '../difficulty';

export function buildReplayLaunchOptions(templateId:string,seed:number,difficulty:LifeDifficulty,name?:string):CreateCharacterOptions|null{
 const launch=readReplayLaunch({templateId,seed,difficulty});if(!launch)return null;
 const t=replayTemplate(launch.templateId)!;
 const rng=replaySeeded(seed);
 return {name:name?.trim().slice(0,80)||generateRandomCitizenName(undefined,rng,{speciesId:'human',factionId:'independent_civilian',eraId:t.eraId,style:'species_era'}),
   eraId:t.eraId,homeworld:t.homeworld,startingAge:t.startingAge,startingYear:t.startingYear,
   originId:t.originId,speciesId:'human',factionId:'independent_civilian',forceSensitive:false,livingGalaxy:true,
   sandboxRules:{difficulty,startingCreditsOverride:t.startingCredits},replay:launch};
}
export function canonicalReplayOptions(input:CreateCharacterOptions):{options:CreateCharacterOptions;launch:ReplayLaunch;template:ReplayTemplate}|undefined{
 if(input.replay===undefined)return;
 const launch=readReplayLaunch(input.replay);
 if(!launch)throw Error('Choose a valid replay template, seed and difficulty.');
 const options=buildReplayLaunchOptions(launch.templateId,launch.seed,launch.difficulty,input.name)!;
 return {options,launch,template:replayTemplate(launch.templateId)!};
}
/** Setup is an actual sequence of ordinary lawful actions, never an invented appointment/credential. */
export function finishReplayStart(s:CharacterState,c:GameCatalog,t:ReplayTemplate,rng:RngFn):CharacterState{
 if(s.eraId!==t.eraId||s.currentYear!==t.startingYear||s.age!==t.startingAge||s.homeworld!==t.homeworld||s.forceSensitive||s.factionId!=='independent_civilian'||!s.replay)
   throw Error('The replay starting world or eligibility could not be verified.');
 if(t.id==='worker'){
   const eligible=(j:import('../types').JobData)=>j.rankTier===1&&j.faction==='independent_civilian'&&!getBusinessTierFromJobId(j.id)&&
     ['civilian_tech','medical_science','artisan_merchant'].includes(getJobArchetype(j))&&checkJobEligibility(s,j,c).eligible;
   const preferred=getJobById(c,'or_ind_coruscant_slicer');
   const job=preferred&&eligible(preferred)?preferred:c.jobs.find(eligible);
   if(!job)throw Error('No lawful entry-level civilian appointment found for this replay. Load its era catalog and try again.');
   const result=applyForJob(s,job.id,c);
   if(!result.success)throw Error(result.message);
   return result.state;
 }
 if(t.id==='caregiver'){
   const result=adoptFoundling(s,c,undefined,rng);if(!result.success||!result.child)throw Error(result.message);
   return {...result.state,replay:{...s.replay,setupChildId:result.child.id,setupChildAge:result.child.age}};
 }
 if(t.id==='scholar'){
   const result=enrollEducation(s,'edu_sector_diploma',c);if(!result.success)throw Error(result.message);return result.state;
 }
 if(t.id==='exile'){
   const result=travelToPlanet(s,'dantooine',c,rng);if(!result.success)throw Error(result.message);return result.state;
 }
 return s;
}
