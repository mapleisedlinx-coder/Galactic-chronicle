import assert from 'node:assert/strict';
import test from 'node:test';
import {buildCatalogForEra} from './testCatalog';
import {createCharacter,resolveEventChoice} from './engine';
import {checkEventChoiceAvailable} from './simulation/eventSelection';
import {applyLivingPulsePostChoice,evaluateOrganicCareerEvent} from './simulation/livingPulse';
import type {EventData} from './types';

const c=buildCatalogForEra('clone_wars');
const from=c.jobs.find(j=>j.id==='cw_rep_supreme_chancellor_t14')!;
const to=c.jobs.find(j=>j.id==='cw_rep_supreme_chancellor_t15')!;
const adult={...createCharacter(c,{name:'Apex QA',eraId:'clone_wars',factionId:from.faction,speciesId:'human',startingAge:30},()=>.5), age:40,currentJobId:from.id,highestRankTier:14,yearsInCurrentJob:20,promotionMerit:100};
test('organic review cannot bypass earned sovereign promotion even at high merit and tenure',()=>{
 assert.equal(from.promotionPath?.nextJobId,to.id);
 const offered=evaluateOrganicCareerEvent(adult,c,()=>0);
 assert.ok(!offered?.id.startsWith('living_career_promo__'));
 const staleId='living_career_promo__'+encodeURIComponent(to.id)+'__'+adult.currentYear;
 assert.equal(applyLivingPulsePostChoice(adult,staleId,'lp_promo_accept',true,c),adult);
 const choice={id:'lp_promo_accept',label:'Accept',description:'Accept promotion',effects:{}} as EventData['choices'][number];
 const event={id:staleId,title:'Stale promotion',category:'career',min_age:18,max_age:140,weight:0,prompt:'Stale',choices:[choice]} as EventData;
 const pending={...adult,pendingEventId:event.id,pendingProceduralEvent:event};
 assert.equal(checkEventChoiceAvailable(pending,choice,c,event).eligible,false);
 assert.equal(resolveEventChoice(pending,choice.id,c,()=>{throw Error('unexpected RNG');}).state,pending);
});
test('explicit scripted event appointment cannot grant apex even using saved high tier',()=>{
 const choice={id:'accept',label:'Accept',description:'Accept offer',success_outcome:{assign_job_id:to.id,text:'Appointed',stat_changes:{},credits_delta:0,reputation_delta:{},death_chance:0}} as EventData['choices'][number];
 const event={id:'apex-scripted-offer',title:'Scripted offer',category:'career',min_age:18,max_age:140,weight:0,prompt:'Offer',choices:[choice]} as EventData;
 const pending={...adult,highestRankTier:20,pendingEventId:event.id,pendingProceduralEvent:event};
 assert.equal(checkEventChoiceAvailable(pending,choice,c,event).eligible,false);
 assert.equal(resolveEventChoice(pending,choice.id,c,()=>{throw Error('unexpected RNG');}).state,pending);
 // Existing active role is not retroactively disqualified.
 const held={...pending,currentJobId:to.id};
 assert.equal(checkEventChoiceAvailable(held,choice,c,event).eligible,true);
});
