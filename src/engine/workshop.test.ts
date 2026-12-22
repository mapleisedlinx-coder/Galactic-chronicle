import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { importGameStateFromJson, migrateCharacterState, ageUpYear } from './engine';
import { buildCatalogForEra } from './testCatalog';
import { continueAsChild } from './dynastySuccession';
import { createHeirFromDynastyVault } from './galacticExpansion';
import { dockYear, planPort, portCost, rescue, retireMate } from './dockside';
import { acceptGrant, inheritLine, keepsakes, pinKeepsake, takeRest } from './infiniteLives';
import { freeTime, spendFreeTime } from './lifeFlow';
import { lifeStories } from './lifeStories';
import { readWorkshop, workshopAction as act, workshopView } from './workshop';
import type { CharacterState as Life } from './types';

const c=buildCatalogForEra('age_of_rebellion');
const load=(id='fleet')=>importGameStateFromJson(readFileSync('scripts/fixtures/'+id+'.json','utf8')).state!;
const restore=(s:Life)=>migrateCharacterState(JSON.parse(JSON.stringify(s)))!;
const nextYear=(s:Life)=>restore(dockYear({...s,currentYear:s.currentYear+1,age:s.age+1,actionsRemaining:4}));
const ready=(s:Life)=>act(nextYear(act(act(s,'join'),'wind')),'test');

test('a retired squadmate offers both kinds of heir a bench without using their grant',()=>{
  const former=rescue(load(),'crew');
  const retired=retireMate(former,former.militaryCombat!.squadmates![0].id);
  const family=load('family');
  const parent={...family,dock:retired.dock};
  const child=family.relationships[0].id;
  for(const heir of [continueAsChild(parent,child,c,()=>.4).state,createHeirFromDynastyVault(parent,c,'Rin',parent.eraId,child)]) {
    const s=restore(heir);
    const view=workshopView(s);
    assert.equal(view.source,'family');
    assert.ok(view.text.includes(retired.dock!.veteran!.name));
    assert.match(view.text,/Aven Rho/);
    const joined=restore(act(s,'join'));
    assert.equal(joined.dock?.workshop?.stage,'enrolled');
    assert.equal(joined.currentJobId,s.currentJobId);
    assert.equal(acceptGrant(joined).credits,s.credits+3000);
    assert.equal(act(joined,'join'),joined);
  }
  const fallen={...parent,relationships:[...parent.relationships,{id:'old',name:retired.dock!.veteran!.name,
    species:'Human',role:'Friend',alive:false,affinity:20}]};
  assert.equal(inheritLine(fallen,load()).dock?.letter,undefined);
});

test('old letters, survivor mail and open enrolment have separate introductions',()=>{
  const s=load();
  const old=restore({...s,dock:{letter:'To Ren from Sol · Bring your own gloves.'}});
  assert.match(workshopView(old).text,/Sol/);
  assert.equal(workshopView(nextYear(nextYear(rescue(s,'families')))).source,'lantern');
  const teen={...s,age:16};
  assert.equal(workshopView(teen).source,'guild');
  assert.ok(lifeStories(teen,c).some(t=>t.id==='workshop'));
  assert.equal(spendFreeTime(teen,c).dock?.workshop,undefined);
  const declined=restore(act(teen,'decline'));
  assert.equal(act(declined,'join'),declined);
  assert.equal(declined.actionsRemaining,teen.actionsRemaining);
  assert.equal(workshopView(declined).choices.length,0);
});

test('one shift per year, no purchases and no automatic handover',()=>{
  const base=load();
  const s=act({...base,stats:{...base.stats,health:90},credits:0},'join');
  const snapshot=JSON.stringify(s);
  assert.equal(freeTime(s,c)?.title,'Wind the copper coil');
  assert.equal(snapshot,JSON.stringify(s));
  const wound=restore(spendFreeTime(s,c));
  assert.equal(wound.actionsRemaining,s.actionsRemaining-1);
  assert.equal(wound.credits,0);
  assert.equal(wound.dock?.workshop?.stage,'wound');
  assert.equal(act(wound,'test'),wound);
  assert.equal(act(wound,'wind'),wound);
  assert.equal(spendFreeTime(wound,c),wound);
  const aged=restore(ageUpYear(wound,c,()=>.82));
  assert.equal(aged.dock?.workshop?.stage,'wound');
  const second=restore(spendFreeTime(nextYear(wound),c));
  assert.equal(second.dock?.workshop?.stage,'ready');
  assert.equal(second.actionsRemaining,3);
  assert.equal(spendFreeTime(nextYear(second),c).dock?.workshop?.stage,'ready');
  assert.equal(act(second,'test'),second);
  assert.equal(workshopView(second).choices.length,3);
});

test('story and manual controls share real AP, challenge, custody and interruption gates',()=>{
  const s=load();
  for(const blocked of [{...s,age:15},{...s,alive:false},{...s,prison:{...s.prison!,yearsRemaining:1}},
    {...s,sandboxRules:{challenge:0}}, {...s,pendingEventId:'hold'}]) {
    assert.equal(act(blocked,'join'),blocked);
    assert.equal(lifeStories(blocked,c).some(t=>t.id==='workshop'),false);
  }
  const enrolled=act(s,'join');
  const manual={...enrolled,lifeLine:{manual:true}};
  assert.equal(spendFreeTime(manual,c),manual);
  assert.equal(act(manual,'wind').actionsRemaining,manual.actionsRemaining-1);
  const empty={...enrolled,actionsRemaining:0};
  assert.equal(act(empty,'wind'),empty);
  assert.equal(spendFreeTime(empty,c).dock?.workshop?.stage,'enrolled');
  const sick={...enrolled,stats:{...s.stats,health:22}};
  assert.equal(freeTime(sick,c)?.title,'Take time to recover');
  assert.equal(act(s,'sell'),s);
  assert.equal(readWorkshop({source:'guild',stage:'ready',year:NaN}),undefined);
  assert.equal(readWorkshop(JSON.parse('{"source":"guild","stage":"unknown","year":1}')),undefined);
});

test('three endings affect actual recovery, port cash or personal credits, once per life',()=>{
  const s=restore(ready(load()));
  const scene=lifeStories(s,c).find(t=>t.id==='workshop')!;
  for (const id of ['clinic','quay','sell'] as const) {
    const end=restore(scene.choices.find(o=>o.id===id)!.run());
    assert.equal(end.credits,s.credits+(id==='sell'?1500:id==='quay'?700:0));
    assert.equal(end.dock?.workshop?.stage,id);
    assert.equal(act(end,'sell'),end);
    assert.equal(portCost(end,'repair'),id==='quay'?250:400);
    assert.equal(planPort(end,'repair').dock?.port?.cash,id==='quay'?950:800);
    const rest=takeRest({...end,stats:{...end.stats,health:22}});
    assert.equal(rest.stats.health,id==='clinic'?40:34);
    assert.deepEqual(rest.activeInjury,end.activeInjury);
    const after=nextYear(nextYear(end));
    assert.equal(after.chronicle.filter(e=>e.title==='A year in service').length,1);
    assert.equal(after.credits,end.credits);
    const relay=keepsakes(after).find(k=>k.art==='relay')!;
    const heir=restore(inheritLine(pinKeepsake(after,relay.id),load()));
    assert.equal(heir.dock?.workshop,undefined);
    assert.equal(portCost(heir,'repair'),400);
    assert.equal(heir.dock?.pins?.[0].caption,relay.caption);
  }
});
