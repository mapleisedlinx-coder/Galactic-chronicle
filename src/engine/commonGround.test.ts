import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { importGameStateFromJson, migrateCharacterState } from './engine';
import { buildCatalogForEra } from './testCatalog';
import { inheritLine } from './infiniteLives';
import { freeTime, spendFreeTime } from './lifeFlow';
import { lifeStories } from './lifeStories';
import {
  canPlan, directProject, planProject, projectShift, projectStage, readPass,
  readProject, routes, siteKeys, sites, visitProject, type Project, type Route, type Site,
} from './commonGround';
import type { CharacterState as Life, RelationshipRecord } from './types';

const c = buildCatalogForEra('age_of_rebellion');
const load = () => importGameStateFromJson(readFileSync('scripts/fixtures/fleet.json','utf8')).state!;
const restore = (s:Life) => migrateCharacterState(JSON.parse(JSON.stringify(s)))!;
const year = (s:Life):Life => ({...s,currentYear:s.currentYear+1,age:s.age+1,actionsRemaining:3});
const person:RelationshipRecord = {
  id:'crew__one', name:'Sol Neri', species:'Human', age:23, alive:true, affinity:72, role:'Friend',
};
function life(): Life {
  return {...load(),relationships:[{...person}]};
}
const plan = (kind:Site='clinic') => planProject(life(),c,person.id,kind);
const open = (kind:Site, route:Route) =>
  projectShift(directProject(year(projectShift(plan(kind))),route));

test('a 7.7 memory offers a project on My Life even below the usual trust threshold',()=>{
  const s=life();
  const friend=s.relationships[0];
  friend.affinity=42;
  assert.equal(planProject(s,c,friend.id,'clinic'),s);
  friend.closeTie={owner:s.id,kind:'rival',started:s.age-2,decided:s.age-1,path:'learn',finished:s.age};
  const offer=lifeStories(s,c).find(v=>v.id==='ground')!;
  assert.equal(offer.choices.length,3);
  const started=offer.choices[1].run();
  assert.equal(started.lifeLine?.project?.kind,'school');
  assert.match(started.chronicle[0].body,/truce flag/);
  assert.equal(started.actionsRemaining,s.actionsRemaining);
  assert.equal(planProject(started,c,friend.id,'clinic'),started);
  assert.ok(!lifeStories(started,c).some(v=>v.id==='ground'));
  assert.equal(directProject(started,'cancel').lifeLine?.project,undefined);
  assert.equal(canPlan({...s,id:'heir'},friend),false);
});

test('two spare shifts are forecast without side effects, with an explicit design decision between them',()=>{
  const s=plan();
  const original=JSON.stringify(s);
  assert.equal(freeTime(s,c)?.title,sites.clinic.build);
  assert.equal(JSON.stringify(s),original);
  const shifted=spendFreeTime(s,c);
  assert.equal(shifted.actionsRemaining,s.actionsRemaining-1);
  assert.equal(shifted.relationships[0].affinity,77);
  assert.equal(spendFreeTime(shifted,c),shifted);
  assert.equal(projectShift(shifted),shifted);
  assert.equal(directProject(shifted,'cancel'),shifted);
  assert.equal(directProject(shifted,'mobile'),shifted);
  const next=restore(year(shifted));
  assert.equal(projectStage(next,next.lifeLine!.project!),'decision');
  assert.equal(projectShift(next),next);
  assert.equal(spendFreeTime(next,c).lifeLine?.project?.route,undefined);
  const picked=directProject(next,'mobile');
  assert.equal(directProject(picked,'local'),picked);
  assert.equal(freeTime(picked,c)?.title,'Open the night clinic');
  const launched=restore(spendFreeTime(picked,c));
  assert.equal(launched.lifeLine?.project?.opened,next.age);
  assert.equal(launched.lifeLine?.project?.visits,0);
  assert.match(launched.lifeLine?.lastActivity?.text??'',/landing clearance/);
  assert.equal(launched.credits,s.credits);
});

test('manual mode, rest, contested actions and missing founders preserve the plans',()=>{
  const s=plan('freight');
  const manual={...s,lifeLine:{...s.lifeLine,manual:true}};
  assert.equal(spendFreeTime(manual,c),manual);
  assert.ok(projectShift(manual).lifeLine?.project?.first);
  const sick={...s,relationships:[],stats:{...s.stats,health:20}};
  assert.equal(freeTime(sick,c)?.title,'Take time to recover');
  for(const flag of [{actionsRemaining:0},{pendingEventId:'waiting'},{alive:false}]) {
    const paused={...s,...flag};
    assert.equal(projectShift(paused),paused);
  }
  for(const flag of [{age:11},{alive:false},{detained:true}]) {
    assert.equal(canPlan(life(),{...person,...flag}),false);
  }
  const first=projectShift(s);
  for(const people of [[],[{...person,alive:false}],[{...person,detained:true}]]) {
    const opened=projectShift(directProject({...year(first),relationships:people},'local'));
    assert.equal(opened.lifeLine?.project?.partner,person.name);
    assert.deepEqual(opened.relationships,people);
    assert.match(opened.chronicle[0].body,/crew follows/i);
  }
});

for (const kind of siteKeys) for (const route of routes) {
  test(kind+' / '+route+' honors travel, annual limits, reloads, and one heir pass',()=>{
    let s=restore(open(kind,route));
    const away={...s,currentPlanetId:'kamino'};
    if(route==='local') assert.equal(visitProject(away),away);
    else s=away;
    for(let i=1;i<=3;i++) {
      const before={...s,actionsRemaining:0,stats:{...s.stats,health:60,morale:50}};
      const visited=visitProject(before);
      assert.equal(visited.lifeLine?.project?.visits,i);
      assert.equal(visited.actionsRemaining,0);
      if(kind==='clinic') assert.equal(visited.stats.health,route==='local'?80:70);
      if(kind==='school') {
        assert.equal(visited.stats.morale,route==='local'?58:54);
        assert.ok(visited.stats.combat>before.stats.combat || visited.statProgress?.combat!==before.statProgress?.combat);
      }
      if(kind==='freight') assert.equal(visited.credits,before.credits+(route==='local'?800:400));
      const back=restore(visited);
      assert.equal(visitProject(back),back);
      s=year(back);
    }
    assert.equal(visitProject(s),s);
    const child=restore(inheritLine(s,{...life(),generation:2,id:'heir',currentPlanetId:'kamino'}));
    assert.equal(child.lifeLine?.project,undefined);
    assert.equal(child.lifeLine?.legacyPass?.name,s.name);
    assert.equal(child.lifeLine?.legacyPass?.partner,person.name);
    const childPlan=planProject(child,c,person.id,'clinic');
    assert.ok(childPlan.lifeLine?.project);
    const used=restore(visitProject(childPlan,true));
    assert.equal(used.lifeLine?.legacyPass,undefined);
    assert.equal(used.lifeLine?.project?.kind,'clinic');
    assert.equal(visitProject(used,true),used);
    assert.equal(inheritLine(child,life()).lifeLine?.legacyPass,undefined);
  });
}

test('full health, unfinished projects and invalid saves do not produce stray rewards',()=>{
  const s=open('clinic','local');
  const full={...s,stats:{...s.stats,health:100}};
  assert.equal(visitProject(full),full);
  assert.equal(inheritLine(plan(),life()).lifeLine?.legacyPass,undefined);
  const p=s.lifeLine!.project!;
  for (const corrupt of [{kind:'__proto__'},{route:'other'},{visits:-1},{visits:1},{first:p.opened}]) {
    assert.equal(readProject({...p,...corrupt} as Project),undefined);
  }
  assert.equal(readPass(JSON.parse('{"kind":"constructor"}')),undefined);
  assert.equal(restore({...s,id:'someone-else'}).lifeLine?.project,undefined);
});
