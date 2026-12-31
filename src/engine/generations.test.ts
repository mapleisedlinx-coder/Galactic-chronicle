import assert from 'node:assert/strict';
import { buildCatalogForEra, makeSeededRng, jobsForEra, MILESTONES, TRANSITIONS } from './testCatalog';
import { ageUpYear, applyForJob, checkEventChoiceAvailable, createCharacter, executeJobOperation,
  getAvailableJobOperations, getEventById, getPromotionOptions, getTransitionOutcomeForCharacter,
  migrateCharacterState, promoteCharacter, resolveCareerMilestone, resolveEraTransition, resolveEventChoice } from './engine';
import { adoptFoundling, continueAsChild } from './dynastySuccession';
import { getPlayableChildren } from './enginePrimitives';
import { test } from 'node:test';
import { invalidSaveShape, parseImportedSaveJson } from './saves/importSave';
import { exportCharacterSaveJson } from './saves/slots';
import { resolveTurningPointChoice } from './dramaticPacing';
import { dismissPendingElectionResolution } from './elections';
import { acceptGrant, chooseGoal, settle, takeRest } from './infiniteLives';
import type { SandboxRulesConfig } from './types';

function runLine(seed:number, eraId:string, difficulty:SandboxRulesConfig['difficulty'], generations:number) {
  const savedNow=Date.now;
  let logicalTime=1700000000000+seed*1000000;
  Date.now=()=>logicalTime++;
  try {
  const rng = makeSeededRng(seed);
  let catalog = buildCatalogForEra(eraId);
  let s = createCharacter(catalog,{name:'Ari Vale',speciesId:'human',eraId,startingAge:0},rng);
  s.sandboxRules={difficulty};
  let years=0, steps=0, maxBytes=0, lives=0, decisions=0, grants=0, repeated=0, guardians=0;
  const endings=new Set<string>();
  const times:number[]=[];
  for(let g=1;g<=generations;g++){
    const events:string[]=[];
    lives++;
    assert.equal(s.generation,g);
    assert.equal(s.sandboxRules?.difficulty,difficulty);
    assert.equal(s.lifeLine?.history?.length??0,g-1);
    if(s.lifeLine?.grant) {
      const claimed=acceptGrant(s);
      assert.equal(claimed.credits,s.credits+3000);
      assert.equal(acceptGrant(claimed),claimed);
      grants++;
      s=claimed;
    }
    s=chooseGoal(s,'career');
    let repeats=0;
    while(s.alive) {
      assert.ok(++steps<6000, 'decisions must eventually yield a new year');
      if (!catalog.jobs.some(j=>j.era.includes(s.eraId))) catalog=buildCatalogForEra(s.eraId);
      if(s.pendingTransitionId) {
        const tr=TRANSITIONS.find(t=>t.id===s.pendingTransitionId)!;
        const next=buildCatalogForEra(tr.from_era,jobsForEra(tr.to_era));
        const outcome=getTransitionOutcomeForCharacter(tr,s,next);
        const result=resolveEraTransition(s,outcome.choices[0].id,next,rng);
        assert.ok(result.success,result.message);
        s=result.state;
        catalog=buildCatalogForEra(s.eraId);
        continue;
      }
      if(s.electionState?.pendingResolution) {
        s=dismissPendingElectionResolution(s);
        assert.equal(Boolean(s.electionState?.pendingResolution),false);
        continue;
      }
      if(s.pendingTurningPoint) {
        const point=s.pendingTurningPoint, before=s;
        const choice=point.choices[0];
        assert.ok(choice,point.title);
        s=resolveTurningPointChoice(s,choice.id,catalog).state;
        assert.equal(s.pendingTurningPoint,null,point.title+' actually resolved');
        assert.equal(s.currentYear,before.currentYear,point.title+' decision does not age the character');
        if(point.kind==='guardian_rescue'){
          assert.ok(choice.id.startsWith('stabilize/'),'the harness explicitly chooses safe emergency stabilization');
          assert.equal(s.alive,true);assert.equal(s.age,before.age);assert.equal(s.credits,before.credits);assert.equal(s.actionsRemaining,before.actionsRemaining);
          assert.equal(s.guardianRescue,undefined);assert.equal(s.guardianRescueReceipts?.[0]?.choice,'stabilize');guardians++;
        }
        continue;
      }
      if(s.pendingCareerMilestoneId) {
        const ms=MILESTONES.find(m=>m.id===s.pendingCareerMilestoneId)!;
        s=resolveCareerMilestone(s,ms.choices[0].id,catalog).state;
        assert.ok(!s.pendingCareerMilestoneId);
        continue;
      }
      if(s.pendingEventId) {
        const event=getEventById(catalog, s.pendingEventId, s)??s.pendingProceduralEvent!;
        const choice=event.choices.find(c=>checkEventChoiceAvailable(s,c,catalog,event).eligible);
        // The player can let guardians handle an age-locked event without a
        // personal commitment, rather than pretending an adult branch is eligible.
        if(!choice)assert.ok(s.age<18,event.id);
        if(events.slice(-4).includes(event.id))repeats++;
        events.push(event.id);
        const result=resolveEventChoice(s,choice?.id??'age_safe_observe',catalog,rng);
        if(!choice){
          assert.equal(result.state.pendingEventId,null,event.id);
          for(const key of ['factionId','currentJobId','credits','actionsRemaining'] as const)assert.equal(result.state[key],s[key],event.id+' guardian '+key);
        }else assert.ok(result.success,result.message);
        s=result.state;
        continue;
      }
      s=settle(s,'heir');
      if (s.stats.health<30) s=takeRest(s);
      if(s.age>=18 && !s.prison) {
        if(s.age>=32 && !getPlayableChildren(s).length) s=adoptFoundling(s,catalog,'Nova',rng).state;
        if(!s.currentJobId && !s.retirement) {
          for(const job of catalog.jobs.filter(j=>(j.rankTier||1)===1)) {
            const hired=applyForJob(s,job.id,catalog);
            if(hired.success){s=hired.state;break;}
          }
        }
        if(s.currentJobId) {
          const op=getAvailableJobOperations(s,catalog)[0];
          if(op) s=executeJobOperation(s,op.id,catalog,rng).state;
          const promo=getPromotionOptions(s,catalog).find(o=>o.eligible);
          if(promo) s=promoteCharacter(s,catalog,promo.targetJob.id).state;
        }
      }
      if(!s.alive || s.pendingCareerMilestoneId || s.pendingEventId) continue;
      const age=s.age, before=performance.now();
      s=ageUpYear(s,catalog,rng);
      times.push(performance.now()-before);
      years++;
      assert.equal(s.age,age+1);
      assert.ok((!s.alive || s.age<s.lifespanMax) && years<2000);
      assert.ok([s.credits,...Object.values(s.stats)].every(Number.isFinite));
      if(years%10===0) {
        const save=JSON.stringify(s);
        maxBytes=Math.max(maxBytes,Buffer.byteLength(save));
        const portable=parseImportedSaveJson(exportCharacterSaveJson(s));
        assert.ok(portable.success&&portable.state,'Portable single-life export must remain importable: '+portable.error);
        assert.equal(portable.state.id,s.id);assert.equal(portable.state.currentYear,s.currentYear);
        const parsed=JSON.parse(save);
        const restored=migrateCharacterState(parsed);
        assert.ok(restored,'Save roundtrip failed at age '+s.age+' year '+s.currentYear+': '+(invalidSaveShape(parsed)??'migration rejected valid shape'));
        assert.equal(restored.pendingEventId,s.pendingEventId);
        assert.equal(restored.currentYear,s.currentYear);
        assert.equal(restored.lifeLine?.reward,s.lifeLine?.reward);
        s=restored;
      }
    }
    const heir=getPlayableChildren(s)[0];
    assert.ok(s.causeOfDeath);
    endings.add(s.causeOfDeath.split(' ').slice(0,2).join(' '));
    maxBytes=Math.max(maxBytes,Buffer.byteLength(JSON.stringify(s)));
    repeated+=repeats;
    decisions+=events.length;
    if(!heir||g===generations)break;
    const year=s.currentYear;
    const next=continueAsChild(s,heir.id,catalog,rng);
    assert.ok(next.success,next.message);
    s=migrateCharacterState(JSON.parse(JSON.stringify(next.state)))!;
    assert.equal(s.age,heir.age);
    assert.equal(s.currentYear,year);
    assert.equal(s.lifeLine?.goal,undefined);
  }
  // In the current IDB-backed storage, don't impose the old pre-IDB 500k
  // local mirror assumption on a rich life. The published 10.11 audit already
  // has valid 566k saves. Keep a stricter fixture ceiling than the real 2MB
  // portable import cap, and verify actual portable exports each decade above.
  assert.ok(maxBytes<750_000, 'this sampled full-life save exceeds the 750k compact-byte regression budget: '+maxBytes);
  const p95=times.sort((a,b)=>a-b)[Math.floor(times.length*.95)];
  console.log({seed,eraId,difficulty,lives,years,decisions,grants,repeated,maxBytes,p95ms:+p95.toFixed(2),endings:[...endings]});
  return {lives,years,grants,decisions,repeated,guardians};
  } finally { Date.now=savedNow; }
}

test('complete lives survive decisions, death, reload and succession across eras',()=>{
  // The same Survival seed that used to die without a choice now has a
  // genuine childhood rescue; it can safely continue into actual later lives.
  const early=runLine(115,'age_of_rebellion','survival',3);
  assert.ok(early.guardians>0,'the formerly fatal seed must exercise real guardian care');
  assert.ok(early.lives>=1&&early.years>=18,'the rescued founder reaches subsequent years and a factual ending');
  assert.equal(early.grants,0);
  const runs=[
    runLine(42,'age_of_rebellion','standard',3),
    runLine(224,'clone_wars','casual',3),
    runLine(355,'age_of_rebellion','survival',3),
  ];
  assert.ok(runs.some(r=>r.lives===3 && r.grants>0));
  assert.ok(runs.some(r=>r.years>=70));
  assert.ok(runs.every(r=>r.decisions>0 && r.repeated<r.decisions/4));
});
