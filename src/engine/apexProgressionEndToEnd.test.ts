import test from 'node:test';
import assert from 'node:assert/strict';
import { buildCatalogForEra } from './testCatalog';
import { createCharacter, executeJobOperation, getAvailableJobOperations, promoteCharacter } from './engine';
import { getRequiredPlanetsForJob } from './simulation/employment';
import { getApexPromotionGate, readApexProof } from './governance/apexProof';
import {withFixtureCurrentAppointment,withFixtureTenure} from '../testing/careerProofFixture';
import {actualCareerStation} from './careerNetwork';

test('six actual career ladders require fresh outcomes at every promotion from Tier 14 to 20', t => {
  const catalog=buildCatalogForEra('clone_wars');
  const starts=[
    'cw_rep_high_admiral_b14',
    'cw_rep_supreme_chancellor_t14',
    'clone_wars_jedi_mythic_living_force_keeper_b14',
    'clone_wars_hutt_cartel_tier12_sovereign_t14',
    'v314_clone_wars_spec_arch_t9_b14',
    'cw_civ_business_owner_t14',
  ];
  let edges=0, outcomes=0;
  for(const id of starts){
    let job=catalog.jobs.find(j=>j.id===id);
    assert.ok(job,id);
    let state=createCharacter(catalog,{name:'Qualified apex candidate',startingAge:45,eraId:'clone_wars',factionId:job.faction,forceSensitive:true,speciesId:job.requirements.species?.[0]??'human',originId:job.requirements.originId as import('./types').CharacterOriginId|undefined},()=>.5);
    // An already-qualified career fixture isolates earned-work requirements
    // from the separate age, posting, aptitude, education and rep requirements.
    state={...state,currentJobId:id,highestRankTier:14,age:45,forceSensitive:true,forceLevel:100,credits:5000000,careerHistory:[],
      statProfile:state.statProfile?{...state.statProfile,caps:{intellect:100,combat:100,charisma:100,forceLevel:100}}:undefined};
    state=withFixtureCurrentAppointment(state,catalog);
    for(let targetTier=15;targetTier<=20;targetTier++){
      const next=catalog.jobs.find(j=>j.id===job!.promotionPath.nextJobId);
      assert.ok(next,id);assert.equal(next.rankTier,targetTier,id);
      const label=id+' → Tier '+targetTier;
      const station=actualCareerStation(state,catalog);assert.ok(station,label+' current appointment');
      const planet=getRequiredPlanetsForJob(next,catalog)[0]?.id??station.employer.planetId;
      state=withFixtureTenure({...state,age:45,yearsInCurrentJob:15,promotionMerit:100,actionsRemaining:15,maxActionsPerYear:15,
        pendingEventId:null,pendingTransitionId:null,pendingCareerMilestoneId:null,pendingTurningPoint:null,pendingPromotionOffer:null,
        currentPlanetId:station.employer.planetId,stats:{...state.stats,intellect:100,combat:100,charisma:100,health:100,morale:100},
        factionRep:{...state.factionRep,[job.faction]:100},forceLevel:100});
      const passive=promoteCharacter({...state,currentPlanetId:planet},catalog,next.id);
      assert.equal(passive.success,false,label+' calendar/merit alone');
      assert.equal(passive.state.currentJobId,job.id,label);
      const required=getApexPromotionGate(state,targetTier).required;
      for(const op of getAvailableJobOperations(state,catalog).slice(0,required)){
        const action=executeJobOperation(state,op.id,catalog,()=>0);
        assert.ok(action.success&&action.passed,label+' work '+op.id+': '+action.message);
        state=action.state;outcomes++;
      }
      assert.equal(getApexPromotionGate(state,targetTier).met,true,label+' proof');
      const promotion=promoteCharacter({...state,currentPlanetId:planet},catalog,next.id);
      assert.ok(promotion.success,label+': '+promotion.message);
      assert.equal(promotion.state.currentJobId,next.id,label);
      assert.equal(readApexProof(promotion.state),undefined,label+' fresh appointment');
      state=promotion.state;job=next;edges++;
    }
  }
  assert.equal(edges,36);
  t.diagnostic(`${edges} real promotion edges, ${outcomes} successful job operations, six career paths`);
});
