import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { BASE_CATALOG } from './catalog';
import { ageUpYear, createCharacter, getAnnualEconomyBreakdown, interveneInGalacticCrisis, migrateCharacterState, continueAsChild, calculateChildInheritance, travelToPlanet } from './engine';
import { findBacta, sendBacta, dispatch, advanceWinds } from './freight';
import { clearInspection, visitClinic } from './bacta';
import { blank, rescue } from './lastLight';
import { answer, due } from './letters';
import { study, schoolOptions, redeemReference, respond, followUp } from './fieldNotes';
import { exportCharacterSaveJson, loadRawStateFromSlot, importSaveBundleOrSingleSlot, saveCharacterToSlot } from './saveSlots';
import type { CharacterState as Life, GameCatalog, JobData } from './types';

const c:GameCatalog={...BASE_CATALOG,planets:JSON.parse(readFileSync('public/data/planets.json','utf8')),
  jobs:JSON.parse(readFileSync('public/data/jobs_clone_wars.json','utf8'))};
const make=()=>createCharacter(c,{name:'Ren',eraId:'clone_wars',startingYear:-22,startingAge:21,
  homeworld:'Corellia',speciesId:'human',factionId:'independent_civilian',livingGalaxy:true,bactaStart:true},()=>0.5);
const reload=(s:Life)=>migrateCharacterState(JSON.parse(JSON.stringify(s)))!;
const step=(s:Life)=>advanceWinds(s,{...s,currentYear:s.currentYear+1,age:s.age+1},c);
const child=(id:string,age:number)=>({name:'Sam',role:'Child',id,age,species:'Human',affinity:60,isChild:true});
test('Ryloth separates the clinic from the port, honors a signed quote and only pays once',()=>{
  const s={...make(),credits:100};
  const a=findBacta(s,c)!;
  assert.equal(a.clinic.id,'ryloth');
  assert.equal(a.q.dest.id,'tatooine');
  assert.equal(a.q.relief,180);
  const control=step(dispatch(s,c,a.q.dest.id,'bacta_vials','relief'));
  for(const choice of ['sign','scrub','broadcast'] as const) {
    const sent=sendBacta(reload(s),c,a,choice);
    assert.equal(sent.actionsRemaining,s.actionsRemaining-1);
    assert.equal(sent.credits,choice==='scrub'?0:100);
    assert.equal(sent.galactic_heat,choice==='broadcast'?8:0);
    assert.equal(findBacta(sent,c),undefined);
    const restored=reload(sent);
    const arrived=step(restored);
    assert.equal(arrived.credits,choice==='scrub'?180:280);
    assert.equal(arrived.stats.morale,control.stats.morale);
    assert.deepEqual(arrived.winds!.regions,control.winds!.regions);
    assert.equal(arrived.winds!.archive![0].choice,choice);
    assert.equal(findBacta(arrived,c),undefined);
    const again=reload(arrived);
    assert.equal(advanceWinds(restored,again,c),again);
    assert.equal(step(again).credits,arrived.credits);
    if(choice==='broadcast') assert.equal(again.holoNetNews!.filter(n=>n.id.startsWith('bacta/')).length,1);
  }
});
test('failed, declined and stale routes spend nothing and leave ordinary freight available',()=>{
  const s=make(), a=findBacta(s,c)!;
  for(const invalid of [{...s,age:17},{...s,actionsRemaining:0},{...s,currentPlanetId:'tatooine'}]){
    assert.equal(findBacta(invalid,c),undefined);
    assert.equal(sendBacta(invalid,c,a,'broadcast'),invalid);
  }
  const broke={...s,credits:99};
  assert.equal(sendBacta(broke,c,a,'scrub'),broke);
  const closed={...c,planets:c.planets.filter(v=>v.id!=='tatooine')};
  assert.equal(sendBacta(s,closed,a,'sign'),s);
  const declined=sendBacta(s,c,a,'decline');
  assert.deepEqual(declined.factionRep,s.factionRep);
  assert.equal(findBacta(declined,c),undefined);
  assert.ok(dispatch(declined,c,'tatooine','bacta_vials','relief').winds!.manifest);
});
test('Kessel erasure waives the fee, selling codes preserves the warning and cost',()=>{
  for(const ledger of ['wipe','deal'] as const){
    const r=blank(); r.paid=1; r.ledger=ledger; r.book.fill(1,0,4);
    const s=reload({...make(),lastLight:r,credits:100});
    const a=findBacta(s,c)!;
    const sent=sendBacta(s,c,a,'scrub');
    assert.equal(sent.winds?.manifest?.bacta?.ledger,ledger);
    assert.equal(sent.credits,ledger==='wipe'?100:0);
  }
});
test('broadcast spends this crisis intervention and never crosses 50 or changes fixed or ended history',()=>{
  const s=make(), a=findBacta(s,c)!;
  const sent=sendBacta(s,c,a,'broadcast');
  assert.equal(interveneInGalacticCrisis(sent,a.crisis.id,'reinforce_defender',c).success,false);
  const spent=interveneInGalacticCrisis(s,a.crisis.id,'reinforce_defender',c,()=>0.5).state;
  assert.equal(sendBacta(spent,c,a,'broadcast'),spent);
  const locked={...s,sandboxRules:{...s.sandboxRules,history:'fixed'} as Life['sandboxRules']};
  assert.equal(sendBacta(locked,c,a,'broadcast'),locked);
  assert.ok(sendBacta(locked,c,a,'sign').winds?.manifest);
  for(const [before,after] of [[63,57],[47,50],[50,50]]) {
    const v={...sent,galacticState:{...sent.galacticState!,activeCrises:[{...a.crisis,escalation:before}]}};
    assert.equal(step(v).galacticState!.activeCrises![0].escalation,after);
    assert.equal(step({...v,sandboxRules:locked.sandboxRules}).galacticState!.activeCrises![0].escalation,before);
    assert.equal(step({...v,eraId:'reign_of_empire'}).galacticState!.activeCrises![0].escalation,before);
  }
  const local=step({...sent,galacticState:{...sent.galacticState!,activeCrises:[]}});
  assert.equal(local.galacticState!.activeCrises!.length,0);
  assert.equal(local.credits,s.credits+a.q.relief);
});
test('issuer survives conquest and invalid story data falls back to ordinary freight',()=>{
  const s=make(), a=findBacta(s,c)!;
  const sent=sendBacta(s,c,a,'sign');
  const changed=step({...sent,galacticState:{...sent.galacticState!,planetControlOverrides:{ryloth:'cis_separatists'}}});
  assert.equal(changed.factionRep[a.issuer],s.factionRep[a.issuer]+4);
  const damaged=structuredClone(sent);
  delete (damaged.winds!.manifest!.bacta as Partial<{clinic:string}>).clinic;
  const plain=reload(damaged);
  assert.equal(plain.winds!.manifest!.bacta,undefined);
  assert.equal(step(plain).credits,s.credits+a.q.relief);
});
test('Nera remembers by ID, only covers one inspection and leaves one letter to the family',()=>{
  const s=make();
  const sent=sendBacta(s,c,findBacta(s,c)!,'scrub');
  const delivered=step(sent);
  const debt=delivered.npcMemoryLedger![0];
  const twin={...debt,id:'twin'};
  const v=reload({...delivered,npcMemoryLedger:[twin,debt]});
  const repaid=clearInspection(v);
  assert.equal(repaid.npcMemoryLedger![0].resolved,false);
  assert.equal(clearInspection(repaid),repaid);
  const arrival=travelToPlanet(v,'ryloth',c,()=>0.9);
  assert.ok(arrival.success,arrival.message);
  assert.match(arrival.state.chronicle[0].title,/Nera/);
  assert.equal(visitClinic(arrival.state),arrival.state);
  for(const parent of [sent,v]){
    const heir=continueAsChild({...parent,relationships:[child('a',19)]},'a',c,()=>0.5).state;
    assert.equal(heir.winds!.manifest,undefined);
    assert.equal(heir.winds!.completed,0);
    assert.equal(clearInspection(heir),heir);
    if(parent===v)assert.ok(heir.winds!.archive![0].inherited);
  }
});
test('quota failure, in-flight export, other slot import and annual receipts retain three systems',()=>{
  const original=Object.getOwnPropertyDescriptor(globalThis,'window');
  const storage={getItem:()=>null,setItem(){throw Error('QuotaExceededError')},removeItem(){}};
  Object.defineProperty(globalThis,'window',{configurable:true,value:{localStorage:storage}});
  try{
    const base={...make(),actionsRemaining:5,relationships:[{...child('p0',45),isChild:false,role:'Parent'}]};
    const flying=rescue(answer(base,'p0','pledge'),{kind:'launch',index:0,hull:0});
    const s=sendBacta(flying,c,findBacta(flying,c)!,'scrub');
    saveCharacterToSlot(s,'slot_1');
    const data=exportCharacterSaveJson(loadRawStateFromSlot('slot_1')!);
    const restored=importSaveBundleOrSingleSlot(data,'slot_2');
    assert.ok(restored.success,restored.error??'');
    const loaded=reload(restored.primaryState!);
    assert.ok(loaded.lastLight?.active);
    assert.ok(loaded.mail?.promise);
    assert.equal(loaded.winds?.manifest?.bacta?.choice,'scrub');
    const year=ageUpYear(loaded,c,()=>0.5);
    assert.equal(due(year)?.id,'p0');
    assert.equal(year.lastBudget?.shipment,180);
    assert.equal(year.lastBudget?.expected,getAnnualEconomyBreakdown(loaded,c,true).net);
    assert.equal(year.lastBudget?.actual,year.credits-loaded.credits);
    assert.equal(year.lastBudget!.actual,year.lastBudget!.expected+year.lastBudget!.events);
    assert.equal(year.winds?.completed,1);
  } finally {
    if(original) Object.defineProperty(globalThis,'window',original); else Reflect.deleteProperty(globalThis,'window');
  }
});
test('estate previews by ID match a real transfer and fall back if the named heir dies',()=>{
  const s={...make(),age:58,alive:false,designatedHeirId:'younger',relationships:[child('older',25),child('younger',20)],
    ownedStarshipIds:['yt_1300_freighter'],credits:16000};
  assert.equal(calculateChildInheritance(s,true,'older').creditsShare,0);
  const preview=calculateChildInheritance(s,true,'younger');
  const heir=continueAsChild(s,'younger',c,()=>0.5).state;
  assert.equal(preview.creditsShare,heir.credits);
  assert.deepEqual(heir.ownedStarshipIds,preview.starshipIds);
  const loss={...s,relationships:[s.relationships[0],{...s.relationships[1],alive:false}]};
  assert.equal(calculateChildInheritance(loss).beneficiaryId,'older');
  assert.equal(continueAsChild(loss,'younger',c).success,false);
});
test('apprentices have one reference, Force gates, a returning rival and four one-shot year callbacks',()=>{
  const kid={...make(),age:12,forceSensitive:false};
  assert.equal(schoolOptions(kid,c).length,3);
  const enrolled=study(kid,c,'yard');
  assert.equal(study(enrolled,c,'office'),enrolled);
  const adult=reload({...enrolled,age:16});
  const job={title:'Freighter pilot',rankTier:1} as JobData;
  const hired=redeemReference(adult,job);
  assert.equal(hired.promotionMerit,(adult.promotionMerit??0)+10);
  assert.equal(redeemReference(hired,job),hired);
  assert.equal(hired.relationships.at(-1)?.role,'Childhood rival');
  for(const currentYear of [-19,4,25,34]){
    const acted=respond({...adult,currentYear},'record');
    assert.equal(respond(acted,'aid'),acted);
    const end=followUp({...acted,currentYear:currentYear+1});
    assert.equal(end.promotionMerit,(adult.promotionMerit??0)+6);
    assert.equal(followUp(end),end);
  }
});
