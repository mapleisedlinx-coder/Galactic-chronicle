import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {ageUpYear,importGameStateFromJson,migrateCharacterState} from './engine';
import {buildCatalogForEra} from './testCatalog';
import {answer} from './letters';
import {answerErrand,deadlines,dockYear,evacuation,planPort,rescue,retireMate} from './dockside';
import {acceptGrant,keepsakes,pinKeepsake} from './infiniteLives';
import {createHeirFromDynastyVault} from './galacticExpansion';
import {continueAsChild} from './dynastySuccession';
import type {CharacterState as Life} from './types';

const c=buildCatalogForEra('age_of_rebellion');
const read=(file='fleet')=>importGameStateFromJson(readFileSync('scripts/fixtures/'+file+'.json','utf8')).state!;
const restore=(s:Life)=>migrateCharacterState(JSON.parse(JSON.stringify(s)))!;
function later(s:Life,n=1) {
  return restore(dockYear({...s,age:s.age+n,currentYear:s.currentYear+n}));
}
function pledge(s:Life) {
  return answer({...s,relationships:[...s.relationships,{id:'old-friend',role:'Friend',name:'Tova',
    species:'Human',age:38,affinity:65,alive:true}]},'old-friend','pledge');
}

test('preview skips quiet years and shows at most three actionable opportunities, even after reload',()=>{
  const s=read();
  assert.deepEqual(deadlines(s,false),[]);
  const busy=later(planPort(pledge({...s,stats:{...s.stats,health:20}}),'fees'));
  assert.deepEqual(deadlines(busy,true),['mail','rest','port']);
  assert.deepEqual(deadlines({...busy,actionsRemaining:0},true),['mail','port','promotion']);
  assert.deepEqual(deadlines(restore({...busy,dock:{...busy.dock,dismissed:busy.currentYear}}),true),[]);
  assert.ok(deadlines(later(busy),true).length);
});

test('the port books close once per year, with three distinct ownership outcomes',()=>{
  const base=read();
  for(const [order,ending,fee] of [['fees','community',1800],['repair','community',1800],['deal','company',900],['skip','closed',0]] as const){
    let s=base;
    for(let i=0;i<3;i++){
      if(order!=='skip'||i===0) {
        s=restore(planPort(s,order==='skip'?'fees':order));
        assert.equal(planPort(s,'deal'),s);
      }
      s=later(s);
      assert.equal(dockYear(s),s);
    }
    assert.equal(s.dock?.port?.ending,ending);
    assert.equal(s.credits,base.credits+fee);
    assert.equal(planPort(s,'repair'),s);
    assert.equal(later(s).credits,s.credits);
  }
  const sim=ageUpYear(planPort(base,'repair'),c,()=>.95);
  assert.equal(sim.dock?.port?.year,2);
  assert.equal(sim.dock?.port?.traffic,15);
});

test('Lantern needs a working reserve for twelve people, spends once and sends one later letter',()=>{
  const s=read();
  const grounded={...s,fleetCommand:{...s.fleetCommand!,escortShips:s.fleetCommand!.escortShips!.map(v=>({...v,integrity:79}))}};
  assert.match(evacuation(grounded).extra,/80%/);
  assert.equal(rescue(grounded,'both'),grounded);
  for(const k of ['families','crew','both'] as const) {
    const next=restore(rescue(s,k));
    assert.equal(next.dock?.rescue?.route,k);
    assert.equal(rescue(next,k),next);
    if(k==='both'){
      assert.equal(next.credits,s.credits-800);
      assert.equal(next.fleetCommand!.escortShips!.find(v=>v.id===evacuation(s).reserve!.id)!.integrity,65);
    }else assert.equal(rescue(grounded,k).dock?.rescue?.route,k);
    assert.equal(later(next).dock?.rescue?.letter,undefined);
    const future=later(later(next,2),5);
    assert.match(future.dock!.rescue!.letter!,k==='families'?/Mira Pell/:k==='crew'?/Aven Rho/:/twelve/);
    assert.equal(future.chronicle.filter(v=>v.title==='A letter from Lantern').length,1);
  }
});

test('a retired officer is replaced, remembers the right rescue and cannot return twice or after death',()=>{
  const base=read();
  for(const route of ['families','both'] as const){
    const field=rescue(base,route);
    const m=field.militaryCombat!.squadmates![0];
    const home=restore(retireMate(field,m.id));
    assert.equal(home.dock?.veteran?.name,m.name);
    assert.notEqual(home.militaryCombat!.squadmates![0].name,m.name);
    assert.equal(retireMate(home,m.id),home);
    assert.match(home.dock!.veteran!.event,route==='both'?/both groups/:/five relatives/);
    assert.equal(later(home,2).dock?.veteran?.scene,undefined);
    const visit=later(home,3);
    assert.match(visit.dock!.veteran!.scene!,m.trust>=55?/clinic/:/canteen/);
    assert.equal(later(visit,4).stats.morale,visit.stats.morale);
    const heir=restore(createHeirFromDynastyVault(visit,c,'Neri'));
    assert.match(heir.dock!.letter!,/workshop/);
    const dead=later({...home,relationships:[{id:'mate',name:m.name,species:'Human',role:'Friend',affinity:70,alive:false}]},4);
    assert.match(dead.dock!.veteran!.scene!,/uniform/);
    assert.equal(dead.stats.morale,home.stats.morale);
  }
});

test('a promise survives either handoff, three replies retire it, and the grant is independent',()=>{
  const s=read('family');
  assert.equal(createHeirFromDynastyVault(s,c,'New').dock?.errand,undefined);
  const parent=pledge(s);
  assert.ok(parent.mail?.promise);
  const heirs=[createHeirFromDynastyVault(parent,c,'New'),continueAsChild(parent,'child0',c,()=>.3).state];
  for(const h of heirs) {
    const heir=restore(h);
    assert.equal(heir.dock?.errand?.name,'Tova');
    assert.equal(heir.dock?.errand?.text,parent.mail.promise.text);
    for(const k of ['honor','change','refuse'] as const){
      const next=restore(answerErrand(heir,k));
      assert.equal(next.dock?.errand,undefined);
      assert.equal(next.credits,heir.credits-(k==='honor'?250:0));
      assert.equal(next.actionsRemaining,heir.actionsRemaining-(k==='change'?1:0));
      assert.match(next.lifeLine!.history![0].promise!,/Tova/);
      assert.equal(next.relationships.find(r=>r.name==='Tova')?.affinity,k==='honor'?63:k==='change'?51:41);
      assert.equal(answerErrand(next,'honor'),next);
      assert.equal(acceptGrant(next).credits,next.credits+3000);
      assert.equal(next.currentJobId,heir.currentJobId);
      assert.equal(answerErrand({...heir,credits:-30,actionsRemaining:0},'refuse').dock?.errand,undefined);
    }
  }
});

test('three pinned stories outlive their owners and the entire twelve-life roll',()=>{
  const base=read('family');
  let s:Life={...base,careerHistory:[{jobId:'pilot',title:'Pilot',rankTier:4,startYear:0,endYear:null,factionId:base.factionId,yearsServed:3}],
    relationships:[...base.relationships,{id:'friend',name:'Lia',species:'Human',role:'Friend',alive:true,affinity:94}]};
  for(const k of keepsakes(s)) s=pinKeepsake(s,k.id);
  const wall=s.dock!.pins!;
  assert.equal(wall.length,3);
  assert.equal(new Set(wall.map(v=>v.art)).size,3);
  for(let i=0;i<14;i++) s=restore(createHeirFromDynastyVault({...s,age:45},c,'Heir '+i));
  assert.equal(s.lifeLine?.history?.length,12);
  assert.ok(!s.lifeLine?.history?.some(v=>v.name===base.name));
  assert.deepEqual(keepsakes(s).slice(0,3),wall);
  assert.equal(pinKeepsake(s,wall[0].id).dock?.pins?.length,2);
});
