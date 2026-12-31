import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {buildCatalogForEra,makeSeededRng} from './testCatalog';
import {createCharacter,ageUpYear,applyForJob,migrateCharacterState,importGameStateFromJson,importGameStateFromJsonDurable,saveGameState,saveGameStateDurable,clearGameStateDurable,transferBusinessCapital,checkJobEligibility} from './engine';
import {parseImportedSaveJson,invalidSaveShape} from './saves/importSave';
import {exportCharacterSaveJson,clearInMemorySaveCacheForTests,getDurableSlotRevision,loadRawStateFromSlot} from './saves/slots';
import {enrollEducation,setEducationPaused} from './simulation/education';
import {getBusinessTierFromJobId} from './businessEmpire';
import {treasuryOf} from './businessTreasury';
import {careerWorkView,resolveCareerWork,workSchedulePayFactor} from './careerWork';
import {activeFormative,resolveFormative} from './people/formative';
import {settlementView,actSettlement,inheritSettlements} from './settlements';
import {settlementEconomy} from './settlements/model';
import {readReplayRun,replayTemplate} from './replay/model';
import {forkLife,present} from './butterfly';
import type {CharacterState as Life} from './types';

const c=buildCatalogForEra('old_republic');
const j=(tier:number)=>c.jobs.find(x=>getBusinessTierFromJobId(x.id)===tier)!;
const json=<T>(v:T):T=>JSON.parse(JSON.stringify(v));
function make(age=30,species='human',seed=197):Life{
 const s=createCharacter(c,{name:'Portable Life '+seed,eraId:'old_republic',speciesId:species,startingAge:age,homeworld:'Coruscant',factionId:'independent_civilian',sandboxRules:{difficulty:'standard',frequency:0}},makeSeededRng(seed));
 return {...s,credits:20000,actionsRemaining:4};
}
function roundtrip(s:Life):Life{
 const exported=exportCharacterSaveJson(s),parsed=parseImportedSaveJson(exported);assert.ok(parsed.success,parsed.error??'');assert.ok(parsed.state);
 const loaded=migrateCharacterState(parsed.state,false);assert.ok(loaded);
 const imported=importGameStateFromJson(exported);assert.ok(imported.success,imported.message);assert.ok(imported.state);
 // Compare canonical semantic state after the documented migration once; reimport must not lose further information.
 assert.deepEqual(json(imported.state),json(loaded));
 return loaded;
}

test('lawful long lives and exact signed fractional and safely representable large balances survive portable export/import',()=>{
 const d=make(30,'droid');assert.equal(d.lifespanMax,240);
 // Controlled lifespan boundary: valid catalog droid, actual coherent chronology.
 const old={...d,age:205,currentYear:d.currentYear+175,credits:-741.25,galactic_heat:23.75,factionRep:{...d.factionRep,independent_civilian:14.25}};
 const result=roundtrip(old);assert.equal(result.age,205);assert.equal(result.currentYear,old.currentYear);assert.equal(result.credits,-741.25);assert.equal(result.lifespanMax,240);assert.equal(result.galactic_heat,23.75);assert.equal(result.factionRep.independent_civilian,14.25);assert.equal(result.id,old.id);
 for(const [age,extra] of [[240,{}],[499,{lifespanMax:500,lifespanMin:495,sandboxRules:{...d.sandboxRules,lifespan:500}}],[700,{lifespanMax:710,lifespanMin:706,sandboxRules:{...d.sandboxRules,extraLives:true}}],[600,{lifespanMax:650,lifespanMin:645,sandboxRules:{...d.sandboxRules,lifespan:650}}],[999,{sandboxRules:{...d.sandboxRules,noAgeLimit:true}}]] as const){
  const s={...old,...extra,age,currentYear:d.currentYear+(age-d.age),credits:999_999_999_999.25};const loaded=roundtrip(s);assert.equal(loaded.age,age);assert.equal(loaded.credits,s.credits);assert.equal(loaded.currentYear,s.currentYear);
 }
 for(const name of ['fleet','family']){
  const raw=JSON.parse(readFileSync('scripts/fixtures/'+name+'.json','utf8')) as Life;
  const loaded=roundtrip(raw);assert.equal(loaded.age,raw.age,name);assert.equal(loaded.credits,raw.credits,name);assert.equal(loaded.id,raw.id,name);
 }
});

test('future single envelope/character, incomplete, impossible age, unsafe exact currency and invalid replay fail closed',()=>{
 const s=make(),expected=json(s),envelope={format:'galactic-chronicle-save',schemaVersion:1,state:s};
 for(const raw of [{...envelope,schemaVersion:999},{...envelope,schemaVersion:null},{...envelope,format:'foreign-app'},{...envelope,state:null},{...s,version:999},{...s,version:null},
  {...s,age:999},{...s,age:30.5},{...s,credits:Number.MAX_SAFE_INTEGER},{...s,credits:-Number.MAX_SAFE_INTEGER},{...s,lifespanMax:-1},{...s,stats:{health:80}},
  {name:s.name,eraId:s.eraId,age:s.age,stats:s.stats},
  {...s,replay:{version:999,owner:s.id}}]){
  const parsed=parseImportedSaveJson(JSON.stringify(raw));assert.equal(parsed.success,false,JSON.stringify(raw).slice(0,140));assert.equal(parsed.state,null);
  assert.equal(importGameStateFromJson(JSON.stringify(raw)).success,false);
 }
 for(const raw of [s,{...s,version:2},{...envelope,schemaVersion:undefined},envelope])assert.equal(parseImportedSaveJson(JSON.stringify(raw)).success,true);
 assert.deepEqual(json(s),expected);
 const parsed=parseImportedSaveJson(JSON.stringify({format:'galactic-chronicle-save',state:{...s,['__proto__']:{bad:true},['constructor']:{bad:true}}}));assert.ok(parsed.success);assert.equal(Object.hasOwn(parsed.state!,'__proto__'),false);assert.equal(Object.hasOwn(parsed.state!,'constructor'),false);
});

test('actual company reserves, paid education, annual receipts and charter identity survive export/import without invented cash',()=>{
 const hired=applyForJob(make(),j(1).id,c);assert.ok(hired.success,hired.message);
 const capital=transferBusinessCapital(hired.state,c,'contribute',5000);assert.ok(capital.success,capital.message);
 const edu=enrollEducation(capital.state,'edu_sector_diploma',c);assert.ok(edu.success,edu.message);
 const aged=ageUpYear(edu.state,c,()=>.99);assert.ok(aged.activeEducation);assert.ok(aged.businessEmpire?.treasury?.lastAnnual);assert.ok(aged.lastBudget?.receipt);
 const imported=roundtrip(aged);assert.equal(imported.credits,aged.credits);assert.deepEqual(json(imported.activeEducation),json(aged.activeEducation));assert.deepEqual(json(imported.businessEmpire!.treasury!),json(aged.businessEmpire!.treasury!));assert.equal(imported.businessEmpire!.charterId,aged.businessEmpire!.charterId);assert.deepEqual(json(imported.lastBudget!.receipt!),json(aged.lastBudget!.receipt!));
 assert.equal(treasuryOf(imported.businessEmpire!).cash,treasuryOf(aged.businessEmpire!).cash);
 // An active paid program with one completed year stays active through another import.
 const paused=setEducationPaused(imported,true,c);if(paused.success){assert.deepEqual(json(roundtrip(paused.state).activeEducation),json(paused.state.activeEducation));}
});

test('actual career schedule and childhood memory retain exact appointment identity and timeline through portable import',()=>{
 const base={...make(),stats:{health:90,morale:90,intellect:80,combat:80,charisma:80},factionRep:{independent_civilian:100}};
 const candidate=c.jobs.filter(x=>x.rankTier===1&&x.faction==='independent_civilian').find(x=>checkJobEligibility(base,x,c).eligible&&careerWorkView(applyForJob(base,x.id,c).state,c));assert.ok(candidate);
 const hired=applyForJob(base,candidate.id,c);assert.ok(hired.success);const work=careerWorkView(hired.state,c)!;const reduced=resolveCareerWork(hired.state,c,work.ticket,'reduced');assert.equal(workSchedulePayFactor(reduced,candidate.id,c),.6);
 const imported=roundtrip(reduced);assert.deepEqual(json(imported.careerWork!),json(reduced.careerWork!));assert.equal(workSchedulePayFactor(imported,candidate.id,c),.6);
 // Known local caregivers now exist at creation, so the actual age-eight
 // offer must be answered before aging; skipping correctly records it as ignored.
 const child=make(8,'human',1),memory=activeFormative(child,c);
 assert.ok(memory);assert.equal(memory.actor.currentPlanetId,child.currentPlanetId);
 const skipped=ageUpYear(child,c,()=>.99);assert.equal(skipped.age,child.age+1);
 assert.ok(skipped.formative?.records.some(r=>r.id===memory.record.id&&r.status==='ignored'));
 assert.equal(activeFormative(skipped,c),undefined,'the real skipped theme is on its short cooldown');
 const engaged=resolveFormative(child,c,memory.id,'engage');
 const completed=engaged.formative?.records.find(r=>r.id===memory.record.id);assert.ok(completed);assert.equal(completed.status,'completed');
 const formed=ageUpYear(engaged,c,()=>.99);assert.equal(formed.age,child.age+1);
 assert.deepEqual(formed.formative?.records.find(r=>r.id===memory.record.id),completed);
 const recalled=roundtrip(formed);assert.deepEqual(json(recalled.formative!),json(formed.formative!));
 const fork=forkLife(formed,'slot_1',present(formed),'Portable branch',{history:'adaptive'},'test-portable-branch');assert.ok(fork);const restored=roundtrip(fork);assert.deepEqual(json(restored.timeline!),json(fork.timeline!));assert.deepEqual(json(restored.formative!),json(fork.formative!));
});

test('actual local project receipts preserve successor history, foreign/future books cannot affect rates',()=>{
 const s={...make(),livingGalaxy5:undefined},v=settlementView(s,c)!;
 const controlled={...s,settlements:{...v.book,worlds:{...v.book.worlds,[v.record.planet]:{...v.record,metrics:{clinic:15,school:80,market:80,housing:80}}}}};
 const offer=settlementView(controlled,c)!.choices.find(x=>x.ticket.action==='start')!;assert.ok(offer&&!offer.lock,offer?.lock);
 const started=actSettlement(controlled,c,offer.ticket),volunteer=settlementView(started,c)!.choices.find(x=>x.ticket.action==='volunteer')!;assert.ok(volunteer&&!volunteer.lock,volunteer?.lock);
 const served=actSettlement(started,c,volunteer.ticket);assert.ok(served.settlements?.projectReceipts?.length);const imported=roundtrip(served);
 assert.deepEqual(json(imported.settlements!.projectReceipts!),json(served.settlements!.projectReceipts!));
 const heir={...make(24,'human',15),currentYear:served.currentYear};const inherited=inheritSettlements(served,heir,c);assert.equal(inherited.settlements!.owner,heir.id);
 const after=roundtrip(inherited);assert.deepEqual(json(after.settlements!.projectReceipts!),json(inherited.settlements!.projectReceipts!));
 const forged={...served,settlements:{...served.settlements!,owner:'foreign-slot',worlds:{...served.settlements!.worlds,[served.currentPlanetId]:{...served.settlements!.worlds[served.currentPlanetId],improvements:{clinic:3,school:3,market:3,housing:3}}}}};
 assert.deepEqual(settlementEconomy(forged,forged.currentPlanetId),{pay:0,cost:0,business:0,cargo:0});assert.equal(roundtrip(forged).settlements,undefined);assert.equal(inheritSettlements(forged,heir,c),heir);
 const future={...served,settlements:{...served.settlements!,year:served.currentYear+1}};assert.equal(roundtrip(future).settlements,undefined);assert.equal(inheritSettlements(future,heir,c),heir);assert.equal(settlementView(future,c)!.book.year,future.currentYear);
});

test('replay identity, seed and valid policy preserved; corrupt present replay never becomes ordinary global life',()=>{
 const template=replayTemplate('worker')!,s=createCharacter(c,{name:'Portable replay',eraId:template.eraId,speciesId:'human',factionId:'independent_civilian',startingAge:template.startingAge,homeworld:template.homeworld,startingYear:template.startingYear,sandboxRules:{difficulty:'hard'}},makeSeededRng(429));
 const run={version:1 as const,owner:s.id,route:s.id,templateId:'worker' as const,seed:429,difficulty:'hard' as const,startedAge:s.age,startedYear:s.currentYear,completedGoalIds:[]};
 const valid={...s,replay:run};assert.ok(readReplayRun(run,valid));assert.deepEqual(roundtrip(valid).replay,run);
 for(const replay of [{...run,owner:'wrong'},{...run,route:'foreign-route'},{...run,seed:-1},{...run,difficulty:'survival'},{...run,completedGoalIds:['fake']},{...run,version:99},null]){
  const forged={...valid,replay};assert.ok(invalidSaveShape(forged));assert.equal(migrateCharacterState(forged as unknown as Life,false),null);assert.equal(parseImportedSaveJson(JSON.stringify(forged)).success,false);
 }
});

test('sync and awaited import/save fail truthfully when persistence is unavailable, stale revision cannot overwrite',async()=>{
 const prior=globalThis.window,storage=new Map<string,string>();let deny=false;
 const put=(key:string,value:string)=>{if(deny)throw Error('quota');storage.set(key,value)};
 Object.defineProperty(globalThis,'window',{configurable:true,value:{localStorage:{getItem:(key:string)=>storage.get(key)??null,setItem:put,removeItem:(key:string)=>storage.delete(key)}}});
 clearInMemorySaveCacheForTests();
 try{
  const old=make(),replacement={...make(30,'human',123),credits:-741.25};
  assert.equal(saveGameState(old,'slot_1',true,null),true);const revision=getDurableSlotRevision('slot_1');assert.ok(revision);
  assert.equal(loadRawStateFromSlot('slot_1')?.id,old.id);
  deny=true;
  assert.equal(saveGameState(replacement,'slot_1',true,revision),false);
  assert.equal(importGameStateFromJson(exportCharacterSaveJson(replacement),'slot_1',revision).success,false);
  assert.equal((await saveGameStateDurable(replacement,'slot_1',true,revision)).success,false);
  const failed=await importGameStateFromJsonDurable(exportCharacterSaveJson(replacement),'slot_1',revision);assert.equal(failed.success,false);assert.equal(failed.state,null);
  assert.equal(loadRawStateFromSlot('slot_1')?.id,old.id);assert.equal(getDurableSlotRevision('slot_1'),revision);
  deny=false;
  const imported=await importGameStateFromJsonDurable(exportCharacterSaveJson(replacement),'slot_1',revision);assert.ok(imported.success,imported.message);assert.equal(imported.state?.credits,-741.25);assert.equal(loadRawStateFromSlot('slot_1')?.id,replacement.id);
  assert.equal((await saveGameStateDurable(old,'slot_1',true,revision)).success,false);
  assert.equal((await clearGameStateDurable(revision)).success,false);assert.equal(loadRawStateFromSlot('slot_1')?.id,replacement.id);
 }finally{
  clearInMemorySaveCacheForTests();if(prior===undefined)Reflect.deleteProperty(globalThis,'window');else Object.defineProperty(globalThis,'window',{configurable:true,value:prior});
 }
});
