import test from 'node:test';
import assert from 'node:assert/strict';
import { BASE_CATALOG } from './catalog';
import { buildCatalogForEra, jobsForEra, makeSeededRng, TRANSITIONS } from './testCatalog';
import { createCharacter, resolveEventChoice, resolveEraTransition, checkEventChoiceAvailable, checkJobEligibility, getBusinessTierFromJobId } from './engine';
import { AGE_GATES, checkEventAgeAccess, getJobMinimumAge } from './ageAndRoleGates';
import { getActiveFactionsForEra, getTransitionOutcomeForCharacter } from './catalogIndex';
import { isOrganicPromotionTarget } from './simulation/pulse/career';
import { MIN_DEFECTION_AGE, MIN_MARRIAGE_AGE } from './enginePrimitives';
import { EVENT_CHOICE_AGE_FLOORS } from './eventAgeRules';
import { JEDI_YOUNGLING_CONFIG } from './jediYounglingRecruitment';
import type { CharacterState } from './types';

const ages=[0,2,3,4,5,6,10,12,13,14,15,16,17,18,30,60];
const noMutation=(before:CharacterState, after:CharacterState, label:string)=>{
  for(const k of ['factionId','currentJobId','credits','actionsRemaining','stats','relationships','factionRep','currentPlanetId','alive','prison'] as const){
    assert.deepEqual(after[k],before[k],`${label} must not change ${k}`);
  }
};

test('Every era: authored event and choice age bounds reject direct resolution without mutating life',()=>{
  let checks=0,events=0;
  for(const era of BASE_CATALOG.eras){
    const c=buildCatalogForEra(era.id);
    const born=createCharacter(c,{name:'Age boundary',eraId:era.id,speciesId:'human',forceSensitive:true},makeSeededRng(42));
    for(const event of c.events){
      if(event.eras?.length&&!event.eras.includes(era.id))continue;
      events++;
      for(const age of ages){
        const state={...born,age,credits:1_000_000,actionsRemaining:5,stats:{...born.stats,intellect:100,combat:100,charisma:100},pendingEventId:event.id,pendingProceduralEvent:null};
        for(const choice of event.choices){
          const outcomes=[choice.success_outcome,choice.fail_outcome];
          const targetFactions=[choice.effects?.defectToFaction,...outcomes.map(o=>o?.grant_faction)].filter(Boolean);
          const targetJobs=outcomes.flatMap(o=>o?.assign_job_id?c.jobs.filter(j=>j.id===o.assign_job_id):[]);
          const romance=['partner','spouse'].includes(choice.effects?.addRelationship?.role?.toLowerCase()??'');
          const guardianJedi = (event.id===JEDI_YOUNGLING_CONFIG.eventId&&age===JEDI_YOUNGLING_CONFIG.triggerAge&&choice.id==='join_jedi_temple_coruscant')
            || (event.id==='cw_ev_27_child_jedi_scout'&&choice.id==='scout_join'&&age>=4&&age<=12);
          const disallowed=!checkEventAgeAccess(age,event).allowed
            || (choice.requirements?.minAge??0)>age
            || (EVENT_CHOICE_AGE_FLOORS[choice.id]??0)>age
            || (String(event.category)==='politics'&&age<AGE_GATES.SENATE_FLOOR_POLITICS)
            || (event.category==='underworld'&&age<AGE_GATES.CONTRABAND_SMUGGLING)
            || (age<AGE_GATES.SOLO_TRAVEL&&!guardianJedi&&outcomes.some(o=>o?.move_to_planet_id&&o.move_to_planet_id!==state.currentPlanetId))
            || (age<AGE_GATES.SENATE_FLOOR_POLITICS&&outcomes.some(o=>(o?.corruption_delta??0)>0||o?.impeach_or_demote||o?.rival_seize_planets||o?.repeal_newest_decree))
            || targetJobs.some(j=>getJobMinimumAge(j)>age)
            || (romance&&age<MIN_MARRIAGE_AGE)
            || (age<MIN_DEFECTION_AGE&&targetFactions.some(f=>f!==state.factionId)&&!guardianJedi);
          if(!disallowed)continue;
          const label=`${era.id}/${event.id}/${choice.id}/age ${age}`;
          const result=resolveEventChoice(state,choice.id,c,()=>{throw new Error(`${label} rolled RNG despite age lock`);});
          assert.equal(result.success,false,label);
          noMutation(state,result.state,label);
          checks++;
        }
      }
    }
  }
  assert.ok(events>450);assert.ok(checks>4_000);
  console.log(`Age matrix: ${events} era-event rows, ${checks} denied choices across ${ages.length} life stages.`);
});

test('Every historical transition and active faction: toddlers and children cannot select old political branches',()=>{
  let scenarios=0,rejected=0;
  for(const tr of TRANSITIONS){
    const c=buildCatalogForEra(tr.from_era,jobsForEra(tr.to_era));
    for(const fac of getActiveFactionsForEra(c,tr.from_era)){
      const base=tr.faction_outcomes[fac.id]??tr.faction_outcomes.default;
      const born=createCharacter(c,{name:'Guardian matrix',eraId:tr.from_era,speciesId:'human',factionId:fac.id,forceSensitive:true},makeSeededRng(22));
      for(const age of [0,2,13]){
        const state={...born,age,currentYear:tr.trigger_year,pendingTransitionId:tr.id};
        const label=`${tr.id}/${fac.id}/age ${age}`;
        const options=getTransitionOutcomeForCharacter(tr,state,c).choices;
        assert.equal(options.length,1,`${label}: single guardian-led route`);
        assert.equal(options[0].new_job_id,null,label);
        assert.equal(options[0].death_chance,0,label);
        for(const old of base.choices.filter(c=>c.id!==options[0].id)){
          const result=resolveEraTransition(state,old.id,c,()=>{throw new Error(`${label} rolled RNG on denied choice`);});
          assert.equal(result.success,false,`${label}/${old.id}`);
          noMutation(state,result.state,label);
          rejected++;
        }
        const accepted=resolveEraTransition(state,options[0].id,c,makeSeededRng(255));
        assert.equal(accepted.success,true,label);
        assert.equal(accepted.state.eraId,tr.to_era,label);
        assert.equal(accepted.state.alive,true,label);
        assert.equal(accepted.state.currentJobId,null,label);
        scenarios++;
      }
    }
  }
  assert.ok(scenarios>=TRANSITIONS.length*3);assert.ok(rejected>scenarios);
  console.log(`Guardian matrix: ${scenarios} childhood transitions, ${rejected} rejected historical political branches.`);
});


test('Procedural career offers encode the same job-age and availability lock in both UI and resolver',()=>{
  const c=buildCatalogForEra('clone_wars');
  const job=c.jobs.find(j=>getJobMinimumAge(j)>=18)!;
  const born=createCharacter(c,{name:'Stale offer',eraId:'clone_wars',speciesId:'human'},makeSeededRng(3));
  for(const [prefix,accept,decline] of [['living_career_entry__','lp_entry_accept','lp_entry_decline'],['living_career_promo__','lp_promo_accept','lp_promo_decline'],['living_career_promo__','lp_promo_negotiate','lp_promo_decline']]){
    for(const target of [job.id,'missing_retired_job']){
      const event={id:prefix+encodeURIComponent(target)+'__'+born.currentYear,title:'Stale appointment',category:'career' as const,min_age:0,max_age:100,weight:1,prompt:'An older recruitment record.',choices:[{id:accept,label:'Accept',effects:{credits:10000}},{id:decline,label:'Decline',effects:{}}]};
      const underage={...born,age:getJobMinimumAge(job)-1,pendingEventId:event.id,pendingProceduralEvent:event};
      const gate=checkEventChoiceAvailable(underage,event.choices[0],c,event);
      assert.equal(gate.eligible,false);assert.ok(gate.reasons.length);
      const denied=resolveEventChoice(underage,accept,c,()=>{throw new Error('Locked offer consumed RNG');});
      assert.equal(denied.success,false);noMutation(underage,denied.state,event.id);
      assert.equal(checkEventChoiceAvailable(underage,event.choices[1],c,event).eligible,true);
      const adult={...underage,age:getJobMinimumAge(job)};
      const expected=target===job.id&&!getBusinessTierFromJobId(job.id)&&
        (prefix==='living_career_entry__'?checkJobEligibility(adult,job,c).eligible:isOrganicPromotionTarget(adult,job.id,c));
      assert.equal(checkEventChoiceAvailable(adult,event.choices[0],c,event).eligible,expected);
    }
  }
});
