import {test} from 'node:test';
import assert from 'node:assert/strict';
import {buildCatalogForEra,makeSeededRng} from './testCatalog';
import {createCharacter,travelToPlanet,resolveCurrentWorldArrivalChoice,adoptFoundling,continueAsChild,migrateCharacterState,ageUpYear} from './engine';
import {getLivedIdentity} from './livedIdentity';
import {readHandoffReceipt} from './dynasty/handoffReceipt';
import {actSettlement,settlementView} from './settlements';
import {ensureGalacticExpansionState} from './travelLog';
import {parseImportedSaveJson,SAVE_SLOT_IDS} from './saveSlots';
import {forkLife,present} from './butterfly';
import type {CharacterState as Life,RelationshipRecord} from './types';
const c=buildCatalogForEra('old_republic');
function reload(s:Life):Life{
 const p=parseImportedSaveJson(JSON.stringify(s));assert.ok(p.success,p.error??'');
 const n=migrateCharacterState(p.state!,false);assert.ok(n);return n;
}
function go(s:Life,id:string):Life{
 const r=travelToPlanet(s,id,c,()=>.97);assert.ok(r.success,r.message);
 if(!r.state.worldStory?.pendingArrival)return r.state;
 const done=resolveCurrentWorldArrivalChoice(r.state,'arrival_continue',c,()=>.97);assert.ok(done.success,done.message);return done.state;
}
function family(){
 const created=createCharacter(c,{name:'Lineage witness',eraId:'old_republic',speciesId:'human',factionId:'independent_civilian',homeworld:'Coruscant',startingAge:30,sandboxRules:{instability:0}},makeSeededRng(1122));
 // Explicit controlled affordable checkpoint; adoption, travel and registration are actual engine actions.
 const s:Life={...created,credits:500000,peakCredits:500000,actionsRemaining:8,activeSieges:[]};
 const a=adoptFoundling(s,c,undefined,()=>.42);assert.ok(a.success,a.message);assert.ok(a.child);
 const arrived=go(a.state,'naboo'),q=settlementView(arrived,c)!.choices.find(x=>x.ticket.action==='household')!;
 assert.ok(q);assert.equal(q.lock,'');
 const moved=actSettlement(arrived,c,q.ticket);assert.notEqual(moved,arrived);
 const parent=go(moved,'corellia');
 const child=parent.relationships.find(x=>x.id===a.child!.id)!;assert.ok(child);
 assert.equal(child.birthPlanetId,'coruscant');assert.equal(child.currentPlanetId,'naboo');
 return {parent,child};
}
function handoff(parent:Life,child:RelationshipRecord,posthumous=true):Life{
 const r=continueAsChild(posthumous?{...parent,alive:false}:parent,child.id,c,()=>.42);
 assert.ok(r.success,r.message);return r.state;
}
function alter(parent:Life,child:RelationshipRecord,patch:Partial<RelationshipRecord>):Life{
 return {...parent,relationships:parent.relationships.map(r=>r.id===child.id?{...r,...patch}:r)};
}
test('actual ordinary heir preserves own birth and actual relocated home, not predecessor current station or personally owned route history',()=>{
 const {parent,child}=family();const heir=handoff(parent,child,false),p=getLivedIdentity(heir,c);
 assert.equal(parent.currentPlanetId,'corellia');
 assert.equal(heir.handoffReceipt?.birthplace?.status,'recorded');assert.equal(heir.handoffReceipt?.birthplace?.childRelationshipId,child.id);
 assert.equal(p.birthplace?.id,'coruscant');assert.equal(p.currentPlace?.id,'naboo');assert.equal(p.residence?.id,'naboo');assert.equal(p.residence?.source,'starting-home');
 assert.equal(heir.relationships.find(r=>r.id==='parent_'+parent.id)?.currentHomeworld,'Corellia');
 assert.ok(parent.settlements!.reports.some(r=>r.kind==='arrival'||r.kind==='residence'));
 assert.equal(heir.settlements?.reports.some(r=>r.kind==='arrival'||r.kind==='residence'),false);
 assert.equal(heir.settlements?.residence.former.length,0);assert.equal(heir.settlements?.worlds.corellia?.visits??0,0);
 assert.equal(heir.worldStory?.worldRecords.coruscant.yearsLived,0);assert.equal(heir.worldStory?.worldRecords.naboo.yearsLived,0);
 assert.equal(heir.worldStory?.worldRecords.naboo.visits,1);assert.equal(heir.worldStory?.worldRecords.naboo.lastVisitYear,heir.currentYear);
 const log=ensureGalacticExpansionState(heir,c).travelHistory!;
 assert.ok(log.some(r=>r.mode==='birth'&&r.planetId==='coruscant'));assert.ok(log.some(r=>r.mode==='stationed'&&r.planetId==='naboo'));
 assert.equal(log.some(r=>r.planetId==='corellia'),false);
 assert.deepEqual(getLivedIdentity(reload(heir),c).birthplace,p.birthplace);
});
test('unknown legacy child birth remains unknown through actual handoff, portable reload, actual fork and lawful travel gate',()=>{
 const {parent,child}=family();
 const old=reload(alter(parent,child,{birthPlanetId:undefined,birthHomeworld:undefined}));
 const oldChild=old.relationships.find(r=>r.id===child.id)!;assert.equal(oldChild.birthPlanetId,undefined);assert.equal(oldChild.birthHomeworld,undefined);
 const heir=handoff(old,oldChild),p=getLivedIdentity(heir,c);
 assert.equal(heir.birthPlanetId,undefined);assert.equal(heir.homeworld,'Unknown');assert.equal(heir.handoffReceipt?.birthplace?.status,'unknown');
 assert.equal(p.birthplace,undefined);assert.equal(p.currentPlace?.id,'naboo');assert.equal(p.residence?.id,'naboo');assert.equal(p.residence?.source,'starting-home');
 assert.equal(heir.worldStory?.worldRecords.naboo.yearsLived,0);assert.equal(heir.worldStory?.worldRecords.naboo.firstVisitYear,heir.currentYear);
 const exp=ensureGalacticExpansionState(heir,c);assert.deepEqual(exp.travelHistory?.map(r=>[r.planetId,r.mode]),[['naboo','stationed']]);
 const restored=reload({...heir,expansionState:exp});assert.equal(restored.birthPlanetId,undefined);assert.equal(getLivedIdentity(restored,c).birthplace,undefined);
 const fork=forkLife(restored,SAVE_SLOT_IDS[0],present(restored),'Unknown birth fork',{history:'adaptive'},'unknown-birth-fork')!;assert.ok(fork);
 assert.equal(getLivedIdentity(fork,c).birthplace,undefined);assert.equal(getLivedIdentity(fork,c).residence?.id,'naboo');
 // Do not fabricate age advancement to force solo travel. If this actual
 // child is not old enough, the ordinary gate preserves the fork unchanged.
 const attempted=travelToPlanet(fork,'tatooine',c,()=>.97);
 const after=getLivedIdentity(attempted.state,c);assert.equal(after.birthplace,undefined);assert.equal(after.residence?.id,'naboo');
 if(!attempted.success){assert.equal(attempted.state,fork);assert.equal(after.currentPlace?.id,'naboo');}
});
test('ordinary child exact-name evidence is accepted, conflicting birth fields fail closed, and a legacy parent without settlement cannot lend their address',()=>{
 const {parent,child}=family();
 const named=handoff(alter(parent,child,{birthPlanetId:undefined}),child);
 assert.equal(getLivedIdentity(named,c).birthplace?.id,'coruscant');
 const conflict=handoff(alter(parent,child,{birthHomeworld:'Naboo'}),child);
 assert.equal(getLivedIdentity(conflict,c).birthplace,undefined);
 const noBook=handoff({...parent,settlements:undefined},child);
 const p=getLivedIdentity(noBook,c);
 assert.equal(p.birthplace?.id,'coruscant');assert.equal(p.currentPlace?.id,'naboo');assert.equal(p.residence?.id,'naboo');assert.equal(p.residence?.source,'starting-home');
 assert.equal(noBook.settlements?.residence.planet,'naboo');
});
test('stale or malformed handoff birthplace evidence cannot overwrite owner birth or invent a new birthplace on import',()=>{
 const {parent,child}=family(),heir=handoff(parent,child),r=heir.handoffReceipt!;
 const wrongChild={...heir,handoffReceipt:{...r,birthplace:{status:'recorded' as const,childRelationshipId:'other-child',planetId:'naboo'}}};
 assert.equal(getLivedIdentity(wrongChild,c).birthplace,undefined);
 const badChild=reload(wrongChild);assert.equal(badChild.birthPlanetId,undefined);assert.equal(readHandoffReceipt(badChild.handoffReceipt,badChild.id,badChild.currentYear)?.birthplace?.status,'unknown');
 const conflict={...heir,birthPlanetId:'naboo'};
 assert.equal(getLivedIdentity(conflict,c).birthplace,undefined);assert.equal(reload(conflict).birthPlanetId,undefined);
 const foreign={...heir,handoffReceipt:{...r,heirId:'foreign-life'}};
 assert.equal(getLivedIdentity(foreign,c).birthplace,undefined);const restored=reload(foreign);assert.equal(restored.birthPlanetId,undefined);assert.equal(restored.handoffReceipt,undefined);
 const legacy={...heir,handoffReceipt:{...r,birthplace:undefined}};
 assert.equal(reload(legacy).birthPlanetId,'coruscant');
 const contradictoryName={...heir,homeworld:'Naboo'};
 const canonical=reload(contradictoryName);assert.equal(canonical.birthPlanetId,'coruscant');assert.equal(canonical.homeworld,'Coruscant');
 const oldConflict={...legacy,homeworld:'Naboo'};assert.equal(reload(oldConflict).birthPlanetId,undefined);
 const nameOnly={...legacy,birthPlanetId:undefined};assert.equal(reload(nameOnly).birthPlanetId,'coruscant');
 const founder=createCharacter(c,{name:'Unrelated founder',eraId:'old_republic',speciesId:'human',factionId:'independent_civilian',homeworld:'Tatooine'},makeSeededRng(1123));
 const attached={...founder,handoffReceipt:r};assert.equal(getLivedIdentity(attached,c).birthplace?.id,'tatooine');
 const restoredFounder=reload(attached);assert.equal(restoredFounder.birthPlanetId,'tatooine');assert.equal(restoredFounder.handoffReceipt,undefined);
 const missing={...legacy,birthPlanetId:undefined,homeworld:'Unknown'};
 assert.equal(getLivedIdentity(reload(missing),c).birthplace,undefined);
});

test('legacy owner-stamped settlement reload discards provably pre-handoff personal history only',()=>{
 const {parent,child}=family();
 const advanced=ageUpYear(parent,c,()=>.97);assert.ok(advanced.alive);assert.equal(advanced.currentYear,parent.currentYear+1);
 const actualChild=advanced.relationships.find(r=>r.id===child.id)!;assert.ok(actualChild);
 const heir=handoff(advanced,actualChild),r=heir.handoffReceipt!,old=advanced.settlements!;
 assert.ok(old.reports.some(x=>x.year<r.year&&(x.kind==='arrival'||x.kind==='residence')));
 assert.ok(old.worlds.naboo.visits>0);assert.ok(old.worlds.naboo.lastSeen<r.year);
 // Re-create the old owner-stamped inheritance defect from genuine parent's
 // actual travel/registration book. Two explicit report sentinels distinguish
 // pre-handoff public history and ambiguous same-year history from old personal.
 const legacy={...heir,handoffReceipt:{...r,birthplace:undefined},settlements:{...old,owner:heir.id,residence:heir.settlements!.residence,reports:[{year:r.year,planet:'naboo',kind:'arrival' as const,text:'Same-year recorded arrival (ambiguous owner)'},{year:r.year-1,planet:'naboo',kind:'authority' as const,text:'Earlier public authority bulletin'},...old.reports]}};
 const restored=reload(legacy),book=restored.settlements!;
 assert.ok(book);assert.equal(book.reports.some(x=>x.year<r.year&&(x.kind==='arrival'||x.kind==='residence')),false);
 assert.ok(book.reports.some(x=>x.text==='Same-year recorded arrival (ambiguous owner)'));assert.ok(book.reports.some(x=>x.text==='Earlier public authority bulletin'));
 assert.equal(book.worlds.naboo.visits,0);assert.equal(book.worlds.corellia.visits,old.worlds.corellia.visits);
 assert.deepEqual(book.projectReceipts,old.projectReceipts??[]);assert.deepEqual(book.projectCompletions,old.projectCompletions??[]);
});
