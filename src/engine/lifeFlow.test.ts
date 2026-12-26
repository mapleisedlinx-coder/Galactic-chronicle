import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { ageUpYear, createCharacter, importGameStateFromJson, migrateCharacterState } from './engine';
import { buildCatalogForEra, makeSeededRng } from './testCatalog';
import { BASE_CATALOG } from './catalog';
import { freeTime, spendFreeTime } from './lifeFlow';
import { lifeStories } from './lifeStories';
import { inheritLine, readLine } from './infiniteLives';
import { collectEvidence, proof } from './lanternInquiry';
import { dockYear } from './dockside';
import type { CharacterState as Life } from './types';

const c=buildCatalogForEra('age_of_rebellion');
const load=()=>importGameStateFromJson(readFileSync('scripts/fixtures/fleet.json','utf8')).state!;
const restore=(s:Life)=>migrateCharacterState(JSON.parse(JSON.stringify(s)))!;
const turn=(s:Life)=>restore(dockYear({...s,currentYear:s.currentYear+1,age:s.age+1,actionsRemaining:3}));
function pick(s:Life,story:string,id:string) {
  const response=lifeStories(s,c).find(v=>v.id===story)?.choices.find(o=>o.id===id);
  assert.ok(response,story+' / '+id);
  assert.ok(!response.lock,response.lock);
  const next=response.run();
  assert.notEqual(next,s);
  return next;
}

test('the year preview is pure and rest uses one expiring action only once',()=>{
  const s=load();
  s.stats.health=22;
  const snapshot=JSON.stringify(s);
  assert.equal(freeTime(s,c)?.title,'Take time to recover');
  assert.deepEqual(lifeStories(s,c).map(v=>v.id),lifeStories(s,c).map(v=>v.id));
  assert.equal(JSON.stringify(s),snapshot);
  const rested=spendFreeTime(s,c);
  assert.equal(rested.stats.health,34);
  assert.equal(rested.actionsRemaining,s.actionsRemaining-1);
  assert.equal(rested.credits,s.credits);
  const back=restore(rested);
  assert.equal(spendFreeTime(back,c),back);
  const aged=restore(ageUpYear(back,c,()=>.82));
  assert.equal(aged.age,s.age+1);
  assert.equal(aged.lifeLine?.lastActivity?.year,s.currentYear);
  assert.equal(aged.lifeLine?.lastActivity?.title,'Take time to recover');
});

test('manual mode, detention, challenges and unresolved events do not automate or offer other stories',()=>{
  const s=load();
  const cases:Life[]=[{...s,alive:false},{...s,pendingEventId:'hold'}, {...s,pendingTransitionId:'hold'},
    {...s,pendingCareerMilestoneId:'review'},{...s,sandboxRules:{challenge:0}},
    {...s,prison:{...s.prison!,yearsRemaining:2}},restore({...s,lifeLine:{manual:true}})];
  for(const v of cases) {
    assert.equal(spendFreeTime(v,c),v);
    assert.deepEqual(lifeStories(v,c),[]);
  }
  const heir=inheritLine(cases.at(-1)!,s);
  assert.equal(heir.lifeLine?.manual,true);
  assert.equal(heir.lifeLine?.lastActivity,undefined);
  assert.equal(readLine({lastActivity:{year:NaN,title:'Bad data',text:'x'}})?.lastActivity,undefined);
});

test('a promise made in the timeline becomes next year’s automatic visit',()=>{
  const s=load();
  s.relationships.push({id:'friend',name:'Tova',role:'Friend',age:30,alive:true,affinity:48,species:'Human'});
  const promised=pick(s,'letter','pledge');
  const next=turn(promised);
  assert.equal(lifeStories(next,c)[0].id,'promise');
  const kept=spendFreeTime(next,c);
  assert.equal(kept.mail?.history[0].kind,'kept');
  assert.equal(kept.actionsRemaining,next.actionsRemaining-1);
  assert.equal(kept.mail?.promise,undefined);
});

test('a rescue leads to free evidence in separate years and a player-controlled hearing',()=>{
  const s=pick(load(),'rescue','crew');
  const first=spendFreeTime(s,c);
  assert.equal(first.dock?.inquiry?.exhibits[0].source,'rho');
  const second=spendFreeTime(turn(first),c);
  assert.equal(proof(second.dock!.inquiry!),4);
  assert.equal(second.credits,s.credits);
  const third=turn(second);
  assert.equal(spendFreeTime(third,c).dock?.inquiry?.filing,undefined);
  const next=pick(third,'hearing','protect');
  assert.equal(next.dock?.inquiry?.ruled,undefined);
  assert.equal(turn(next).dock?.inquiry?.ruled,next.currentYear+1);
});

test('no automatic purchase or weak second lead locks the player out of public testimony',()=>{
  const s=turn(collectEvidence(load(),'voice'));
  const next=spendFreeTime(s,c);
  assert.equal(next.dock?.inquiry?.exhibits.length,1);
  assert.equal(next.credits,s.credits);
  const recovered=pick(s,'inquiry','relay');
  assert.equal(recovered.credits,s.credits-250);
  assert.equal(proof(recovered.dock!.inquiry!),3);
});

test('annual port orders, the next arrival report and permanent outcomes use the real ledger',()=>{
  const s=pick(load(),'port','fees');
  assert.equal(lifeStories(s,c).some(v=>v.id==='port'),false);
  const next=turn(s);
  assert.equal(lifeStories(next,c)[0].id,'port');
  assert.equal(next.dock?.port?.traffic,13);
  const end=turn(pick(turn(pick(next,'port','repair')),'port','fees'));
  assert.equal(end.dock?.port?.ending,'community');
  assert.equal(end.credits,s.credits+1800);
});

test('travel, an award, a grant and the next generation form one continuous story',()=>{
  const s=pick(load(),'ambition','skies');
  const home=spendFreeTime(s,c);
  assert.equal(home.postcards?.length,1);
  const away=spendFreeTime({...turn(home),currentPlanetId:'taris'},c);
  assert.equal(away.postcards?.length,2);
  const parent=pick(away,'award','heir');
  const child=inheritLine(parent,load());
  const next=spendFreeTime(child,c);
  assert.equal(next.credits,child.credits+3000);
  assert.equal(spendFreeTime(next,c),next);
  assert.equal(next.lifeLine?.grant,false);
});

test('council and company actions preserve their prices and political checkpoints',()=>{
  const s={...load(),credits:50000};
  const launch=lifeStories(s,c).find(v=>v.id==='business')!.choices[0];
  const owner=launch.run();
  assert.equal(owner.world?.firms.length,1);
  assert.ok(owner.credits<s.credits);
  const pledge=lifeStories(s,c).find(v=>v.id==='council')!.choices[0];
  const race=pledge.run();
  assert.equal(race.credits,s.credits-250);
  const debate=lifeStories(race,c).find(v=>v.id==='vote')!.choices.find(v=>v.id==='debate')!;
  assert.equal(debate.run().affairs?.seat?.tactic,'debate');
  assert.equal(debate.decision?.kind,'Career');
});

test('new lives across every era only use available time and never spend personal funds automatically',()=>{
  const seen=new Set<string>();
  for(const {id:eraId} of BASE_CATALOG.eras) {
    const catalog=buildCatalogForEra(eraId);
    const s=createCharacter(catalog,{name:'Ari Vale',speciesId:'human',eraId,startingAge:0,livingGalaxy:true},makeSeededRng(48));
    for(const age of [0,5,10,15,16,18,24,39,64]) {
      for(const ap of [0,2]) {
        const before={...s,credits:age===24 ? 8000 : 0,actionsRemaining:ap,age,currentYear:s.currentYear+age};
        const original=JSON.stringify(before);
        const stories=lifeStories(before,catalog);
        if (!before.credits) assert.ok(!stories.some(x=>['sources','business','council'].includes(x.id)));
        for(const scene of stories) {
          seen.add(scene.id);
          assert.ok(scene.choices.some(x=>!x.lock));
        }
        const after=spendFreeTime(before,catalog);
        assert.equal(JSON.stringify(before),original);
        assert.ok(after.credits>=before.credits);
        assert.ok(after.actionsRemaining>=Math.max(0,ap-1));
        assert.equal(spendFreeTime(after,catalog),after);
        if (age<18) assert.ok(!stories.some(x=>['rescue','port','inquiry','sources','council'].includes(x.id)));
      }
    }
  }
  for(const id of ['visit','youth','idea','estate','inquiry','field','ambition','vocation','sources','council']) assert.ok(seen.has(id),id);
});
