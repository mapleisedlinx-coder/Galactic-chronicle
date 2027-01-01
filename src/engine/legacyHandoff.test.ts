import assert from 'node:assert/strict';
import test from 'node:test';
import { buildCatalogForEra } from './testCatalog';
import { createCharacter,adoptFoundling } from './engine';
import {takeLoan} from './creditSinks';
import {creditDebt} from './creditBook';
import { continueAsChild } from './dynasty/succession';
import { calculateChildInheritance, companySuccession, consortiumSuccession, setUnifiedEstateWill,getSuccessionReadinessPreview } from './dynasty/estate';
import { buildDefaultBusinessEmpireState } from './businessEmpire';
import { ensureTycoonEmpireState, SUBSIDIARY_TARGETS } from './simulation/tycoonEmpire';
import { loadHallOfLegends, HALL_OF_LEGENDS_STORAGE_KEY } from './storyEngine';
import { saveCharacterToSlot, setActiveSaveSlotId, loadRawStateFromSlot, SAVE_SLOTS_STORAGE_KEY } from './saves/slots';
import * as slotStorage from './saves/slots';
import type { CharacterState, RelationshipRecord } from './types';
import { migrateCharacterState } from './simulation/saveGame';

const catalog = buildCatalogForEra('clone_wars');
const child = (id: string, age: number): RelationshipRecord => ({
  id, name: 'Same Name', role: 'Child', isChild: true, alive: true, age,
  species: 'Human', speciesId: 'human', affinity: 75,
  currentPlanetId: 'naboo', currentHomeworld: 'Naboo', birthPlanetId: 'naboo', birthHomeworld: 'Naboo',
});
function parent(): CharacterState {
  const seed = createCharacter(catalog,{name:'Legacy Parent',eraId:'clone_wars',speciesId:'human',factionId:'galactic_republic',startingAge:53,homeworld:'Naboo'},()=>.42);
  return {
    ...seed, id:'legacy-parent', credits:100_000,
    relationships:[child('adult',26),child('young',19)],
    businessEmpire: {...buildDefaultBusinessEmpireState(seed,catalog), history:[{year:seed.currentYear-1,age:52,tier:1,revenue:100000,dividend:10000,branches:1,staff:1,valuation:100000,sharePrice:0}]},
    tycoonEmpire:{...ensureTycoonEmpireState(seed),acquiredSubsidiaryIds:[SUBSIDIARY_TARGETS[0].id],ipoPublic:true},
    ownedVenues:[{id:'corporate-premises',name:'Firm venue',typeId:'spaceport_cantina',planet:'Naboo',planetId:'naboo',securityTier:1,operatingPolicy:'legitimate',baseAnnualProfit:100,companyOwned:true}],
  };
}

function mockStorage(){
  const g=globalThis as unknown as {window?: unknown};
  const prior=g.window;
  const map=new Map<string,string>();
  let fail=false;
  g.window={localStorage:{
    getItem:(key:string)=>map.get(key)??null,
    setItem:(key:string,value:string)=>{if(fail && key===SAVE_SLOTS_STORAGE_KEY)throw new Error('injected storage failure');map.set(key,value);},
    removeItem:(key:string)=>map.delete(key),
  }};
  return {map,failWrites:()=>{fail=true;},allowWrites:()=>{fail=false;},restore:()=>{if(prior===undefined)delete g.window;else g.window=prior;}};
}

// Preparation must be pure irrespective of whether the successor will later be
// committed, abandoned, or rejected by storage. This used to write the Hall.
test('preparing a successor never changes the original estate or the Hall',()=>{
  const storage=mockStorage();
  try{
    const state=parent();
    const snapshot=JSON.stringify(state);
    const next=continueAsChild(state,'adult',catalog,()=>.42);
    assert.ok(next.success,next.message);
    assert.equal(JSON.stringify(state),snapshot);
    assert.equal(storage.map.get(HALL_OF_LEGENDS_STORAGE_KEY),undefined);
    assert.deepEqual(loadHallOfLegends(),[]);
  } finally {storage.restore();}
});

// The two named modes may differ; the exact actual transfer follows the mode,
// not the forecast of what would happen after death.
test('early and posthumous going-concern transfers track legal designation and will, including same-name siblings',()=>{
  const state=parent();
  for (const deceased of [false,true]) {
    for (const designated of [undefined,'adult','young','missing']) {
      for (const childId of ['adult','young']) {
        const current={...state,alive:!deceased,designatedHeirId:designated};
        const company=companySuccession(current,childId,deceased);
        const consortium=consortiumSuccession(current,childId,deceased);
        const preview=calculateChildInheritance(current,deceased,childId);
        const next=continueAsChild(current,childId,catalog,()=>.42);
        assert.ok(next.success,next.message);
        assert.equal(!!next.state.businessEmpire,company.receives);
        assert.equal(next.state.ownedVenues?.some(v=>v.id==='corporate-premises')??false,preview.venueIds?.includes('corporate-premises')??false);
        assert.equal(next.state.tycoonEmpire?.acquiredSubsidiaryIds.includes(SUBSIDIARY_TARGETS[0].id)??false,consortium.receives);
        assert.notEqual(next.state.id,current.id);
        assert.equal(next.state.currentYear,current.currentYear);
        const receipt=next.state.handoffReceipt;
        assert.ok(receipt);
        assert.equal(receipt.parentId,current.id);
        assert.equal(receipt.heirId,next.state.id);
        assert.equal(receipt.childRelationshipId,childId);
        assert.equal(receipt.mode,deceased?'posthumous':'early');
        assert.deepEqual(receipt.inheritance,preview);
        assert.deepEqual(receipt.company,company);
        assert.deepEqual(receipt.consortium,consortium);
        assert.equal(receipt.transferredCredits,next.state.credits);
      }
    }
  }
  const charity=setUnifiedEstateWill(state,'galactic_charity').state;
  const charitable=continueAsChild({...charity,alive:false},'adult',catalog,()=>.42);
  assert.ok(charitable.success);
  assert.equal(charitable.state.businessEmpire,undefined);
  assert.equal(charitable.state.tycoonEmpire?.acquiredSubsidiaryIds.length??0,0);
});

test('durable handoff refuses failed, wrong-slot, and replayed writes and permits a clean retry',()=>{
  const storage=mockStorage();
  try {
    const state={...parent(),designatedHeirId:'adult'};
    const other={...parent(),id:'legacy-other'};
    saveCharacterToSlot(other,'slot_2');
    saveCharacterToSlot(state,'slot_1');
    const next=continueAsChild(state,'adult',catalog,()=>.42);
    assert.ok(next.success,next.message);
    const persist= (slotStorage as unknown as { persistSuccessionState?: (parent:CharacterState,next:CharacterState,slotId:'slot_1'|'slot_2')=>boolean }).persistSuccessionState;
    assert.ok(persist,'durable handoff API missing');
    const original=storage.map.get(SAVE_SLOTS_STORAGE_KEY);
    const falseHistory={...next.state,handoffReceipt:{...next.state.handoffReceipt!,grossCredits:0,parentBalance:{signedCredits:-999,overdraftLiability:999}}};
    assert.equal(persist(state,falseHistory,'slot_1'),false,'self-consistent but false signed estate history cannot commit');
    assert.equal(storage.map.get(SAVE_SLOTS_STORAGE_KEY),original);
    assert.equal(persist(state,next.state,'slot_2'),false);
    storage.failWrites();
    assert.equal(persist(state,next.state,'slot_1'),false);
    assert.equal(storage.map.get(SAVE_SLOTS_STORAGE_KEY),original);
    assert.equal(loadRawStateFromSlot('slot_1')?.id,state.id);
    assert.equal(loadRawStateFromSlot('slot_2')?.id,other.id);
    assert.deepEqual(loadHallOfLegends(),[]);
    storage.allowWrites();
    setActiveSaveSlotId('slot_1');
    assert.equal(persist(state,next.state,'slot_1'),true);
    assert.equal(loadRawStateFromSlot('slot_1')?.id,next.state.id);
    assert.equal(loadRawStateFromSlot('slot_2')?.id,other.id);
    const after=storage.map.get(SAVE_SLOTS_STORAGE_KEY);
    assert.equal(persist(state,next.state,'slot_1'),false);
    assert.equal(storage.map.get(SAVE_SLOTS_STORAGE_KEY),after);
  } finally {storage.restore();}
});

test('settlement receipts round-trip for all five wills and reject forged ownership or non-finite transfers',()=>{
  const state=parent();
  for(const directive of ['equal_children','primary_heir','spouse_and_heirs','institution_endowment','galactic_charity'] as const){
    const current={...setUnifiedEstateWill(state,directive).state,alive:false};
    const result=continueAsChild(current,'adult',catalog,()=>.42);
    assert.ok(result.success);
    const heir=result.state;
    const receipt=heir.handoffReceipt;
    assert.ok(receipt);
    assert.equal(receipt.willDirectiveId,directive);
    assert.deepEqual(receipt.inheritance,calculateChildInheritance(current,true,'adult'));
    const raw=JSON.parse(JSON.stringify(heir));
    const loaded=migrateCharacterState(raw,false);
    assert.ok(loaded,'valid heir must migrate');
    assert.deepEqual(JSON.parse(JSON.stringify(loaded.handoffReceipt)),JSON.parse(JSON.stringify(receipt)));
    assert.equal(migrateCharacterState({...raw,handoffReceipt:undefined},false)?.handoffReceipt,undefined);
    for(const corrupt of [{...receipt,heirId:'other-heir'},{...receipt,transferredCredits:Infinity},{...receipt,transferredVenueIds:['dup','dup']}]) {
      const migrated=migrateCharacterState({...raw,handoffReceipt:corrupt},false);
      assert.ok(migrated,'malformed optional record must not kill the save');
      assert.equal(migrated.handoffReceipt,undefined);
    }
  }
});

test('same-year changed estate on the persisted parent invalidates an earlier handoff',()=>{
  const storage=mockStorage();
  try {
    const state={...parent(),designatedHeirId:'adult'};
    saveCharacterToSlot(state,'slot_1');
    const next=continueAsChild(state,'adult',catalog,()=>.42);
    assert.ok(next.success);
    const changed={...state,credits:state.credits+1000,designatedHeirId:'young'};
    saveCharacterToSlot(changed,'slot_1');
    assert.equal(slotStorage.persistSuccessionState(state,next.state,'slot_1'),false);
    assert.equal(loadRawStateFromSlot('slot_1')?.designatedHeirId,'young');
    assert.equal(loadRawStateFromSlot('slot_1')?.credits,changed.credits);
  }finally{storage.restore();}
});

test('alternate Vault scenario is distinctly labeled, durable, and cannot impersonate an actual estate handoff',async()=>{
  const {createHeirFromDynastyVault}=await import('./expansion/dynastyVault');
  const storage=mockStorage();
  try {
    const state={...parent(),age:53};
    const other={...state,id:'vault-other'};
    saveCharacterToSlot(other,'slot_2');
    saveCharacterToSlot(state,'slot_1');
    const next=createHeirFromDynastyVault(state,catalog,'Scenario heir',state.eraId);
    assert.equal(next.vaultScenario?.mode,'vault_scenario');
    assert.equal(next.vaultScenario?.parentId,state.id);
    assert.equal(next.vaultScenario?.heirId,next.id);
    assert.equal(next.handoffReceipt,undefined);
    assert.equal(slotStorage.persistSuccessionState(state,next,'slot_1'),false);
    const original=storage.map.get(SAVE_SLOTS_STORAGE_KEY);
    assert.equal(slotStorage.persistVaultScenarioState(state,next,'slot_2'),false);
    storage.failWrites();
    assert.equal(slotStorage.persistVaultScenarioState(state,next,'slot_1'),false);
    assert.equal(storage.map.get(SAVE_SLOTS_STORAGE_KEY),original);
    assert.equal(loadRawStateFromSlot('slot_1')?.id,state.id);
    assert.equal(loadRawStateFromSlot('slot_2')?.id,other.id);
    storage.allowWrites();
    assert.equal(slotStorage.persistVaultScenarioState(state,next,'slot_1'),true);
    assert.equal(loadRawStateFromSlot('slot_1')?.id,next.id);
    assert.equal(loadRawStateFromSlot('slot_2')?.id,other.id);
    assert.deepEqual(migrateCharacterState(JSON.parse(JSON.stringify(next)),false)?.vaultScenario,next.vaultScenario);
    assert.equal(slotStorage.persistVaultScenarioState(state,next,'slot_1'),false);
  }finally{storage.restore();}
});

test('interrupted Hall delivery is retried from the committed successor without duplicating the archived parent',async()=>{
  const {buildHallOfLegendsEntry,persistHallOfLegendsEntry}=await import('./storyEngine');
  const storage=mockStorage();
  try {
    const state={...parent(),designatedHeirId:'adult'};
    saveCharacterToSlot(state,'slot_1');
    const next=continueAsChild(state,'adult',catalog,()=>.42);
    assert.ok(next.success);
    const entry=buildHallOfLegendsEntry(state,catalog,123);
    assert.equal(slotStorage.persistSuccessionState(state,next.state,'slot_1',entry),true);
    const current=()=>JSON.parse(storage.map.get(SAVE_SLOTS_STORAGE_KEY)??'{}').slot_1;
    assert.equal(current().state.id,next.state.id);
    assert.equal(current().pendingHall?.id,entry.id);
    slotStorage.recoverPendingSuccessionHall(()=>false);
    assert.equal(current().pendingHall?.id,entry.id);
    assert.deepEqual(loadHallOfLegends(),[]);
    // A Hall write may succeed but the acknowledgment to the slot may fail.
    storage.failWrites();
    slotStorage.recoverPendingSuccessionHall(persistHallOfLegendsEntry);
    assert.equal(current().pendingHall?.id,entry.id);
    assert.equal(loadHallOfLegends().filter(r=>r.id===entry.id).length,1);
    storage.allowWrites();
    slotStorage.recoverPendingSuccessionHall(persistHallOfLegendsEntry);
    assert.equal(current().pendingHall,undefined);
    assert.equal(loadHallOfLegends().filter(r=>r.id===entry.id).length,1);
  }finally{storage.restore();}
});

test('durable revision allows unsaved local edits but rejects cross-tab changes without flushing stale parent',()=>{
  const storage=mockStorage();
  try {
    const state={...parent(),designatedHeirId:'adult'};
    saveCharacterToSlot(state,'slot_1');
    const revision=slotStorage.getDurableSlotRevision('slot_1');
    assert.ok(revision);
    const local={...state,credits:state.credits+20};
    const next=continueAsChild(local,'adult',catalog,()=>.42);
    assert.ok(next.success);
    const external={...state,credits:state.credits+2000};
    saveCharacterToSlot(external,'slot_1');
    assert.equal(slotStorage.persistSuccessionState(local,next.state,'slot_1',undefined,revision),false);
    assert.equal(loadRawStateFromSlot('slot_1')?.credits,external.credits);
    const freshRevision=slotStorage.getDurableSlotRevision('slot_1');
    assert.notEqual(freshRevision,revision);
    const freshLocal={...external,credits:external.credits+10};
    const fresh=continueAsChild(freshLocal,'adult',catalog,()=>.42);
    assert.ok(fresh.success);
    assert.equal(slotStorage.persistSuccessionState(freshLocal,fresh.state,'slot_1',undefined,freshRevision),true);
    assert.equal(loadRawStateFromSlot('slot_1')?.id,fresh.state.id);
  }finally{storage.restore();}
});


test('signed predecessor overdraft is disclosed separately from actual note principal in preview and both lawful handoff modes',()=>{
 const c=buildCatalogForEra('old_republic');const created=createCharacter(c,{name:'Estate stress QA',eraId:'old_republic',speciesId:'human',factionId:'independent_civilian',homeworld:'Coruscant',startingAge:28},()=>.5);
 const adopted=adoptFoundling({...created,credits:15000},c,'Actual ward',()=>.42);assert.ok(adopted.success,adopted.message);assert.ok(adopted.child);
 const borrowed=takeLoan(adopted.state,'igbc_citizen_loan');assert.ok(borrowed.success,borrowed.message);
 // Explicit signed stress (not a new loan). All note and child creation above is actual.
 const parent={...borrowed.state,credits:-15209.25};const snap=JSON.stringify(parent);
 const preview=getSuccessionReadinessPreview(parent,c);assert.deepEqual(preview.parentBalance,{signedCredits:-15209.25,overdraftLiability:15209.25});assert.equal(preview.grossCredits,0);assert.equal(preview.totalDebt,5000);assert.equal(preview.netEstate,0);
 for(const posthumous of [false,true]){
  const predecessor={...parent,alive:!posthumous};const result=continueAsChild(predecessor,adopted.child.id,c,()=>.42);assert.ok(result.success,result.message);
  const heir=result.state,receipt=heir.handoffReceipt!;assert.deepEqual(receipt.parentBalance,preview.parentBalance);assert.equal(receipt.grossCredits,0);assert.equal(receipt.inheritance.debt,5000);assert.equal(receipt.transferredCredits,0);assert.equal(heir.credits,0);assert.equal(creditDebt(heir).activeLoans.length,0);assert.equal(Object.hasOwn(creditDebt(heir),'overdraft'),false);
  const raw=JSON.parse(JSON.stringify(heir));assert.deepEqual(migrateCharacterState(raw,false)?.handoffReceipt,raw.handoffReceipt);
  const {parentBalance:_,...legacy}=raw.handoffReceipt;const old=migrateCharacterState({...raw,handoffReceipt:legacy},false);assert.deepEqual(old?.handoffReceipt,legacy);
  for(const falseBalance of [{signedCredits:-7,overdraftLiability:9},{signedCredits:100,overdraftLiability:0},{signedCredits:Infinity,overdraftLiability:0},null]){
   const recovered=migrateCharacterState({...raw,handoffReceipt:{...legacy,parentBalance:falseBalance}},false);assert.ok(recovered);assert.deepEqual(recovered.handoffReceipt,legacy,'malformed new metadata cannot invent history or erase the old receipt');
  }
 }
 assert.equal(JSON.stringify(parent),snap,'preview and preparation do not alter the real parent estate');
});
