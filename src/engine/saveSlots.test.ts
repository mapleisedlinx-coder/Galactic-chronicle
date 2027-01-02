import assert from 'node:assert/strict';
import test from 'node:test';
import { BASE_CATALOG } from './catalog';
import { createCharacter, saveGameState } from './engine';
import { ensureChronicleSystems } from './chronicleSystems';
import {
  ACTIVE_SAVE_SLOT_KEY,
  LEGACY_SAVE_STORAGE_KEY,
  MAX_SAVE_SLOTS,
  deleteSaveSlot,
  exportCharacterSaveJson,
  getActiveSaveSlotId,
  getStorageQuotaHealth,hydrateSaveInventory,
  listSaveSlots,
  loadRawStateFromSlot,
  parseImportedSaveJson,
  saveCharacterToSlot,
  setActiveSaveSlotId,
} from './saveSlots';

function installMockLocalStorage() {
  const store = new Map<string, string>();
  const g = globalThis as unknown as { window?: unknown };
  const prevWindow = g.window;
  g.window = {
    localStorage: {
      getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
      setItem: (k: string, v: string) => store.set(k, String(v)),
      removeItem: (k: string) => store.delete(k),
      clear: () => store.clear(),
    },
  };
  return {
    store,
    restore: () => {
      if (prevWindow === undefined) delete g.window;
      else g.window = prevWindow;
    },
  };
}

test('saveSlots supports multi-slot save/load/delete, active slot tracking, and legacy slot_1 fallback', () => {
  const env = installMockLocalStorage();
  try {
    const hero1 = createCharacter(
      BASE_CATALOG,
      { name: 'Revana', eraId: 'jedi_civil_war', factionId: 'jedi_order', startingAge: 22 },
      () => 0.4
    );
    const hero2 = createCharacter(
      BASE_CATALOG,
      { name: 'Thane Kyrell', eraId: 'age_of_rebellion', factionId: 'galactic_empire', startingAge: 25 },
      () => 0.6
    );
    const heroWithSystems = {
      ...hero2,
      chronicleSystems: ensureChronicleSystems(hero2, BASE_CATALOG, () => 0.5),
    };

    assert.equal(getActiveSaveSlotId(), 'slot_1');
    saveCharacterToSlot(hero1, 'slot_1');
    saveCharacterToSlot(heroWithSystems, 'slot_2');
    assert.equal(getActiveSaveSlotId(), 'slot_2');

    const slots = listSaveSlots(BASE_CATALOG);
    assert.equal(slots.length, MAX_SAVE_SLOTS);
    assert.equal(slots[0].isEmpty, false);
    assert.equal(slots[0].characterName, 'Revana');
    assert.equal(slots[1].isEmpty, false);
    assert.equal(slots[1].characterName, 'Thane Kyrell');
    assert.equal(slots[2].isEmpty, true);

    const loaded2 = loadRawStateFromSlot('slot_2');
    assert.ok(loaded2);
    assert.equal(loaded2!.chronicleSystems?.fleetLogistics.combatReadiness, 100);

    // Deleting active slot removes it cleanly
    deleteSaveSlot('slot_2');
    assert.equal(loadRawStateFromSlot('slot_2'), null);

    // Legacy single-slot fallback populates slot_1 when slot map is absent
    env.store.clear();
    env.store.set(LEGACY_SAVE_STORAGE_KEY, JSON.stringify(hero1));
    setActiveSaveSlotId('slot_1');
    assert.equal(env.store.get(ACTIVE_SAVE_SLOT_KEY), 'slot_1');
    const legacyLoaded = loadRawStateFromSlot('slot_1');
    assert.ok(legacyLoaded);
    assert.equal(legacyLoaded!.name, 'Revana');
    saveCharacterToSlot(hero2,'slot_2');
    assert.equal(loadRawStateFromSlot('slot_1')?.id,hero1.id);
    assert.equal(loadRawStateFromSlot('slot_2')?.id,hero2.id);
    deleteSaveSlot('slot_1');
    assert.equal(loadRawStateFromSlot('slot_1'),null);
  } finally {
    env.restore();
  }
});

test('saveSlots export/import round-trips intact saves and rejects corrupted or polluted payloads', () => {
  const hero = createCharacter(
    BASE_CATALOG,
    { name: 'Satele Shan', eraId: 'old_republic', factionId: 'jedi_order', startingAge: 26 },
    () => 0.5
  );
  const exported = exportCharacterSaveJson(hero);
  const imported = parseImportedSaveJson(exported);
  assert.equal(imported.success, true);
  assert.equal(imported.state?.name, 'Satele Shan');

  // Prototype pollution keys are stripped safely
  const polluted = JSON.stringify({
    format: 'galactic-chronicle-save',
    state: {
      ...hero,
      __proto__: { hacked: true },
    },
  });
  const sanitized = parseImportedSaveJson(polluted);
  assert.equal(sanitized.success, true);
  assert.equal(({} as Record<string, unknown>).hacked, undefined);

  // Invalid/corrupted inputs fail gracefully with error messages
  assert.equal(parseImportedSaveJson('').success, false);
  assert.equal(parseImportedSaveJson('{bad json').success, false);
  assert.equal(parseImportedSaveJson(JSON.stringify({ name: '', age: -5 })).success, false);
});

test('saveSlots enforces numeric sanitization bounds on import and reports storage quota health', () => {
  const env = installMockLocalStorage();
  try {
    const hero = createCharacter(
      BASE_CATALOG,
      { name: 'Jaina Solo', eraId: 'new_republic', factionId: 'new_republic', startingAge: 24 },
      () => 0.5
    );
    const healthy = getStorageQuotaHealth();
    assert.equal(healthy.needsBackupWarning, false);
    assert.ok(healthy.usagePct >= 0 && healthy.usagePct <= 100);

    // Impossible identity ages and unrepresentable money fail closed. Legacy stat
    // safety clamps remain; valid large exact credit balances are portable.
    const extremePayload = JSON.stringify({
      format: 'galactic-chronicle-save',
      state: {
        ...hero,
        age: hero.age,
        credits: 999_999_999_999.25,
        galactic_heat: 250,
        forceLevel: 500,
        forceAlignment: -400,
        stats: {
          health: 220,
          morale: -30,
          intellect: 150,
          combat: -5,
          charisma: 105,
        },
        factionRep: {
          new_republic: 999,
          imperial_remnant: -999,
        },
      },
    });
    const clamped = parseImportedSaveJson(extremePayload);
    assert.equal(clamped.success, true);
    assert.equal(clamped.state!.age, hero.age);
    assert.equal(clamped.state!.credits, 999_999_999_999.25);
    assert.equal(parseImportedSaveJson(JSON.stringify({...hero,age:999})).success,false);
    assert.equal(parseImportedSaveJson(JSON.stringify({...hero,credits:Number.MAX_SAFE_INTEGER})).success,false);
    assert.equal(clamped.state!.galactic_heat, 100);
    assert.equal(clamped.state!.forceLevel, 100);
    assert.equal(clamped.state!.forceAlignment, -100);
    assert.equal(clamped.state!.stats.health, 100);
    assert.equal(clamped.state!.stats.morale, 0);
    assert.equal(clamped.state!.stats.intellect, 100);
    assert.equal(clamped.state!.stats.combat, 0);
    assert.equal(clamped.state!.stats.charisma, 100);
    assert.equal(clamped.state!.factionRep.new_republic, 100);
    assert.equal(clamped.state!.factionRep.imperial_remnant, -100);
  } finally {
    env.restore();
  }
});



test('deferred write to a former slot leaves the newly active life and compatibility mirror unchanged', () => {
  const env = installMockLocalStorage();
  try {
    const a = createCharacter(BASE_CATALOG,{name:'Outgoing life',eraId:'old_republic'},()=>.4);
    const b = {...a,id:'separate-life',name:'Incoming life'};
    saveCharacterToSlot(a,'slot_1');
    // Capture the destination when the action commits, before switching slots.
    const deferred = {state:{...a,credits:a.credits+25},slotId:getActiveSaveSlotId()};
    saveCharacterToSlot(b,'slot_2');
    const currentMirror = env.store.get(LEGACY_SAVE_STORAGE_KEY);
    assert.equal(saveGameState(deferred.state,deferred.slotId,getActiveSaveSlotId()===deferred.slotId),true);
    assert.equal(getActiveSaveSlotId(),'slot_2');
    assert.deepEqual(loadRawStateFromSlot('slot_2'),JSON.parse(JSON.stringify(b)));
    assert.deepEqual(loadRawStateFromSlot('slot_1'),JSON.parse(JSON.stringify(deferred.state)));
    assert.equal(env.store.get(LEGACY_SAVE_STORAGE_KEY),currentMirror);
    // Same-slot write still updates the mirror normally.
    const update = {...b,credits:b.credits+1};
    assert.equal(saveGameState(update,'slot_2',true),true);
    assert.equal(getActiveSaveSlotId(),'slot_2');
    assert.deepEqual(JSON.parse(env.store.get(LEGACY_SAVE_STORAGE_KEY)!),JSON.parse(JSON.stringify(update)));
  } finally {
    env.restore();
  }
});


test('Unity inventory distinguishes verified readable local-only saves from an unknown device-only slot inventory',async()=>{
 const env=installMockLocalStorage();const previous=Object.getOwnPropertyDescriptor(globalThis,'indexedDB');
 try{Reflect.deleteProperty(globalThis,'indexedDB');const state=createCharacter(BASE_CATALOG,{name:'Existing local save',eraId:'old_republic',startingAge:25},()=>.5);assert.ok(saveCharacterToSlot(state,'slot_1').success);const snapshot=new Map(env.store);
 const ready=await hydrateSaveInventory();assert.equal(ready.status,'ready');assert.equal(ready.mode,'local');
 Object.defineProperty(globalThis,'indexedDB',{configurable:true,value:{open(){throw Error('unavailable device database');}}});const blocked=await hydrateSaveInventory();assert.equal(blocked.status,'unavailable');assert.equal(blocked.mode,'unknown');assert.deepEqual(env.store,snapshot);assert.equal(loadRawStateFromSlot('slot_1')?.id,state.id);
 }finally{if(previous)Object.defineProperty(globalThis,'indexedDB',previous);else Reflect.deleteProperty(globalThis,'indexedDB');env.restore();}
});
