import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BASE_CATALOG as c } from './catalog';
import { createCharacter, migrateCharacterState } from './engine';
import { continueAsChild, adoptFoundling } from './dynastySuccession';
import { checkDynastyHeirAccess } from './ageAndRoleGates';
import { createHeirFromDynastyVault } from './galacticExpansion';
import { forkLife, present } from './butterfly';
import { acceptGrant, accidentRisk, chooseGoal, freshPool, inheritLine, progress, readLine, ready,
  rememberDraw, settle, takeRest } from './infiniteLives';
import type { CharacterState as Life, EventData } from './types';

const rng=()=>.65;
const start=():Life=>({...createCharacter(c,{name:'Ari Vale',speciesId:'human',eraId:'clone_wars',
  startingAge:18},rng),age:32,credits:52000,peakCredits:52000});
const reload=(s:Life)=>migrateCharacterState(JSON.parse(JSON.stringify(s)))!;
const parent=()=>settle(chooseGoal(start(),'fortune'),'heir');

test('a 5.9 life can switch goals until it settles one award, including after a reload',()=>{
  const s=reload(start());
  assert.equal(s.lifeLine,undefined);
  const chosen=chooseGoal(s,'service');
  assert.equal(settle(chosen,'heir'),chosen);
  const paid=reload(settle(chooseGoal(chosen,'fortune'),'now'));
  assert.equal(paid.credits,s.credits+1500);
  assert.equal(paid.peakCredits,paid.credits);
  assert.equal(chooseGoal(paid,'service'),paid);
  assert.equal(settle(paid,'now'),paid);
  assert.equal(settle(paid,'heir'),paid);
  assert.equal(s.credits,52000);
});
test('an adopted heir keeps their age and the campaign rules, and collects a grant once',()=>{
  const s=parent();
  const adoption=adoptFoundling({...s,age:20},c,'Aven',rng);
  assert.ok(adoption.child);
  assert.ok(checkDynastyHeirAccess(adoption.state).allowed);
  const elder={...adoption.child,age:78,speciesId:'human'};
  const next=continueAsChild({...adoption.state,age:103,alive:false,relationships:[elder],
    sandboxRules:{difficulty:'survival',ironman:true,startingAge:21}},elder.id,c,rng);
  assert.ok(next.success);
  const heir=reload(next.state);
  assert.equal(heir.age,78);
  assert.equal(heir.sandboxRules?.difficulty,'survival');
  assert.ok(heir.sandboxRules?.ironman);
  assert.equal(heir.sandboxRules?.startingAge,undefined);
  assert.equal(heir.lifeLine?.history?.[0].name,s.name);
  const claimed=reload(acceptGrant(heir));
  assert.equal(claimed.credits,heir.credits+3000);
  assert.equal(acceptGrant(claimed),claimed);
  assert.equal(acceptGrant(inheritLine(claimed,start())).lifeLine?.grant,false);
});
test('vault succession retains history and a grant while resetting personal travel and awards',()=>{
  const s=parent();
  s.postcards=[{planet:'taris',light:'Dawn',sky:'rain',room:'Home',label:'Berth',year:1}];
  s.horizons={pages:{taris:{choice:'public',found:1}},inherited:[],log:[]};
  const heir=reload(createHeirFromDynastyVault(s,c,'Ryn',s.eraId));
  assert.equal(progress(heir,'skies'),0);
  assert.equal(progress(heir,'field'),0);
  assert.equal(heir.lifeLine?.reward,undefined);
  assert.equal(acceptGrant(heir).credits,heir.credits+3000);
});
test('family trail stays bounded and malformed saves cannot manufacture an unbacked grant',()=>{
  const founder=start();
  let s=founder;
  for(let i=2;i<=32;i++) s=inheritLine(s,{...founder,generation:i});
  const line=reload(s).lifeLine!;
  assert.equal(line.history?.length,12);
  assert.equal(line.history[0].generation,31);
  const raw=JSON.parse('{"history":[null,42],"goal":"__proto__","reward":"now","grant":true,"recent":[true,1,"a"]}');
  const clean=readLine(raw)!;
  assert.equal(clean.goal,undefined);
  assert.deepEqual(clean.recent,['a']);
  assert.equal(clean.grant,false);
});
test('ordinary draws avoid the last ten while sparse pools and mandatory events remain playable',()=>{
  const s=start();
  for (const id of ['e1','e2','e3','e4','e5','e6','e7','e8','e9','e10','e11']) s.lifeLine=rememberDraw(s,id);
  const recent=reload(s).lifeLine!.recent;
  assert.deepEqual(recent,['e11','e10','e9','e8','e7','e6','e5','e4','e3','e2']);
  const pool=['e11','e8','e1'].map(id=>({id} as EventData));
  assert.deepEqual(freshPool(pool,recent),[pool[2]]);
  assert.deepEqual(freshPool(pool.slice(0,2),recent),[pool[1]]);
  assert.deepEqual(freshPool([pool[0]],recent),[pool[0]]);
});
test('two worlds count independently of lighting, deceased relatives and private sales do not count',()=>{
  const s=start();
  const card={planet:'taris',light:'Dawn',sky:'rain',room:'Home',label:'Berth',year:1} as const;
  s.postcards=[card,{...card,light:'Day'}];
  assert.equal(ready(s,'skies'),false);
  s.postcards.push({...card,planet:'kamino'});
  assert.ok(ready(s,'skies'));
  s.relationships=[true,true,false].map((alive,i)=>({id:String(i),role:'Friend',species:'Human',name:'NPC '+i,affinity:80,alive}));
  assert.equal(progress(s,'ties'),2);
  s.horizons={pages:{taris:{choice:'sold'},kamino:{choice:'public'}},inherited:['naboo'],log:[]};
  assert.equal(progress(s,'field'),1);
});
test('a timeline can choose a different award without mutating the original',()=>{
  const s=chooseGoal(start(),'fortune');
  const branch=forkLife(s,'slot_1',present(s),'Second chance',{history:'adaptive'},'next')!;
  assert.equal(settle(branch,'heir').lifeLine?.reward,'heir');
  assert.equal(settle(s,'now').lifeLine?.reward,'now');
  assert.equal(s.lifeLine?.reward,undefined);
});
test('rest consumes one action once a year, and pending decisions and challenges block rewards',()=>{
  const s=chooseGoal(start(),'fortune');
  s.stats.health=10;
  const healed=reload(takeRest(s));
  assert.equal(healed.actionsRemaining,s.actionsRemaining-1);
  assert.equal(healed.stats.health,32);
  healed.stats.health=18;
  assert.equal(takeRest(healed),healed);
  for(const blocked of [{...s,pendingEventId:'wait'},{...s,alive:false},{...s,sandboxRules:{challenge:0}}]){
    assert.equal(takeRest(blocked),blocked);
    assert.equal(settle(blocked,'now'),blocked);
  }
  const exhausted={...s,actionsRemaining:0};
  assert.equal(takeRest(exhausted),exhausted);
});
test('difficulty changes the background accident roll independently of career and age hazards',()=>{
  const s=start();
  assert.equal(accidentRisk(s,29,false),.02);
  assert.equal(accidentRisk({...s,age:0},80,true),0);
  assert.equal(accidentRisk({...s,sandboxRules:{difficulty:'survival'}},29,false),.035);
  assert.equal(accidentRisk({...s,sandboxRules:{difficulty:'casual'}},29,false),.007);
});
