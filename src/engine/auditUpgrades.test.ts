import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { identityFor } from './people/personality';
import { preserveServicePerson } from './lifeSaga/service';
import { BASE_CATALOG } from './catalog';
import { buildCatalogForEra } from './testCatalog';
import { createCharacter, getFactionById } from './engine';
import {
  applyDefectionRelationshipRipples,applyDefectionSocialMemory,
  evaluateReactiveConsequenceEvent,
} from './reactiveConsequences';
import { computePrioritySuggestions } from './navigation';
import { getAllLivingCompanions } from './livingCompanions';
import { buildOfflineAssetManifest } from './offlinePrecache';
import {
  compactCharacterForLocalStorage,
  getStorageHealthStatus,
} from './saveSlots';
import {
  INITIAL_UI_MODAL_FLAGS,
  getOpenUiModals,
  uiModalReducer,
} from './uiModalReducer';

test('expanded thinner eras all have >= 27 valid handcrafted events with unique IDs', () => {
  const targets = [
    'events_new_sith_wars.json',
    'events_legacy_era.json',
    'events_great_hyperspace_war.json',
    'events_jedi_civil_war.json',
  ];
  for (const file of targets) {
    const full = path.resolve(process.cwd(), 'public/data', file);
    const events = JSON.parse(fs.readFileSync(full, 'utf8')) as Array<{
      id: string;
      title: string;
      choices: Array<{ id: string; label: string }>;
    }>;
    assert.ok(events.length >= 27, `${file} expected >= 27 events, got ${events.length}`);
    const ids = new Set(events.map((e) => e.id));
    assert.equal(ids.size, events.length, `${file} should have unique event IDs`);
    for (const ev of events) {
      assert.ok(ev.choices.length >= 2, `${ev.id} should offer at least 2 choices`);
    }
  }
});

test('optimized HD scene and era images stay compact (<= 220 KB each)', () => {
  const optimizedFiles = [
    'src/assets/images/scene_senate_rotunda_chamber_1797101743147.jpg',
    'src/assets/images/biome_core_ecumenopolis_1797101741363.jpg',
    'src/assets/images/scene_frontier_homestead_meadow_1797101745251.jpg',
    'src/assets/images/era_legacy_galaxy_1797101740103.jpg',
    'src/assets/images/era_new_sith_wars_1797101742145.jpg',
  ];
  for (const rel of optimizedFiles) {
    const stat = fs.statSync(path.resolve(process.cwd(), rel));
    assert.ok(
      stat.size > 20_000 && stat.size <= 220 * 1024,
      `${rel} should be compressed <= 220KB, got ${Math.round(stat.size / 1024)}KB`
    );
  }
});

test('saveSlots chronicle compaction preserves milestones while bounding localStorage size', () => {
  const base = createCharacter(
    BASE_CATALOG,
    { name: 'Orin Kess', eraId: 'clone_wars', factionId: 'galactic_republic', startingAge: 22 },
    () => 0.4
  );
  const bigChronicle = Array.from({ length: 220 }, (_, i) => ({
    id: `c_${i}`,
    year: -22 + Math.floor(i / 4),
    age: 22 + Math.floor(i / 4),
    type: (i % 25 === 0 ? 'milestone' : 'life') as 'milestone' | 'life',
    title: `Entry ${i}`,
    body: `Body text ${i}`,
  }));
  const compacted = compactCharacterForLocalStorage({ ...base, chronicle: bigChronicle }, 100);
  assert.ok(compacted.chronicle.length <= 100);
  assert.ok(compacted.chronicle.some((e) => e.id === 'c_0'));
  assert.ok(compacted.chronicle.some((e) => e.id === 'c_100' && e.type === 'milestone'));

  const health = getStorageHealthStatus();
  assert.ok(health.estimatedQuotaBytes > 0);
  assert.ok(health.usagePct >= 0 && health.usagePct <= 100);
});

test('reactiveConsequences generates defection fallout, Dark Side pleas, notoriety stakeouts, and child milestones', () => {
  const reactiveCatalog=buildCatalogForEra('clone_wars');
  const base = createCharacter(
    reactiveCatalog,
    {
      name: 'Kira Sol',
      eraId: 'clone_wars',
      factionId: 'galactic_republic',
      forceSensitive: true,
      startingAge: 34,
    },
    () => 0.45
  );
  const oldFaction = getFactionById(reactiveCatalog, 'galactic_republic')!;
  const newFaction = getFactionById(reactiveCatalog, 'cis_separatists')!;
  const withFamily = {
    ...base,
    relationships: [
      {
        id: 'rel_sp',
        name: 'Talen Sol',
        role: 'Spouse',
        species: 'Human',
        married: true,
        affinity: 85,
        alive: true,
        age: 33, currentPlanetId:base.currentPlanetId,
      },
      {
        id: 'rel_kid',
        name: 'Jori Sol',
        role: 'Child',
        isChild: true,
        species: 'Human',
        affinity: 90,
        alive: true,
        age: 11, currentPlanetId:base.currentPlanetId,
      },
    ],
  };

  // Defection ripples record betrayed faction & shift spouse affinity
  const ripples = applyDefectionRelationshipRipples(withFamily,oldFaction,newFaction,reactiveCatalog);
  assert.ok(ripples.expansionState?.factionsBetrayed.includes('galactic_republic'));
  assert.equal(ripples.relationships[0].affinity, 85,'Unknown spouse allegiance cannot be invented');
  assert.equal(ripples.memorySubjects.length,0);
  assert.equal(ripples.relationships[1].affinity,90);

  // No documented disagreement means no political confrontation.
  const unsourced={...withFamily,factionId:newFaction.id,relationships:ripples.relationships,expansionState:ripples.expansionState};
  assert.ok(!evaluateReactiveConsequenceEvent(unsourced,reactiveCatalog,()=>.5)?.id.startsWith('reactive_defection_'));
  // Establish a real affiliated adult and record the actual consequence first.
  const actualComrade=preserveServicePerson({...base,relationships:[]},{id:'test-service',name:'Talen Sol',species:'Human',role:'Guard',specialtyTrait:'Service',trust:85,tours:1,readyYear:base.currentYear,lastPost:'Coruscant',status:'ready'}).relationships[0];
  const sourced={...withFamily,relationships:[{...actualComrade,role:'Spouse',married:true},withFamily.relationships[1]]};
  const actual=applyDefectionRelationshipRipples(sourced,oldFaction,newFaction,reactiveCatalog);
  const afterDefection=applyDefectionSocialMemory({...sourced,factionId:newFaction.id,relationships:actual.relationships,expansionState:actual.expansionState},actual,reactiveCatalog);
  const defEv = evaluateReactiveConsequenceEvent(afterDefection, reactiveCatalog, () => 0.5);
  assert.ok(defEv && defEv.id === 'reactive_defection_galactic_republic');
  assert.ok(defEv.prompt.includes('Talen Sol'));

  // 2. Dark Side descent plea fires once defection is seen
  const darkState = {
    ...afterDefection,
    forceAlignment: -60,
    triggeredUniqueEvents: [defEv.id],
  };
  const darkEv = evaluateReactiveConsequenceEvent(darkState, reactiveCatalog, () => 0.5);
  assert.ok(darkEv && darkEv.id === 'reactive_dark_side_home');

  // 3. Growing child calling milestone fires at Age 11
  const childCallingState = {
    ...darkState,
    triggeredUniqueEvents: [defEv.id, darkEv.id],
  };
  const kidEv = evaluateReactiveConsequenceEvent(childCallingState, reactiveCatalog, () => 0.2);
  assert.ok(kidEv && kidEv.id === 'reactive_child_calling_rel_kid');
  assert.ok(kidEv.title.includes('Jori Sol'));

  // 4. Child adulthood launch fires at Age 19
  const childLaunchState = {
    ...childCallingState,
    triggeredUniqueEvents: [defEv.id, darkEv.id, kidEv.id],
    relationships: childCallingState.relationships.map((r) =>
      r.id === 'rel_kid' ? { ...r, age: 19 } : r
    ),
  };
  const launchEv = evaluateReactiveConsequenceEvent(childLaunchState, reactiveCatalog, () => 0.5);
  assert.ok(launchEv && launchEv.id === 'reactive_child_launch_rel_kid');
});

test('computePrioritySuggestions surfaces companion quests, strained family bonds, and active sieges (max 3)', () => {
  const base = createCharacter(
    BASE_CATALOG,
    { name: 'Vex Mara', eraId: 'age_of_rebellion', factionId: 'rebel_alliance', startingAge: 28 },
    () => 0.5
  );
  const activeState = {
    ...base,
    relationships: [
      {
        id: 'rel_sp',
        name: 'Nara Mara',
        role: 'Spouse',
        species: 'Human',
        married: true,
        affinity: 30,
        alive: true,
        age: 27,
      },
    ],
    livingCompanions: {
      roster: [
        {
          companionId: getAllLivingCompanions()[0]!.id,
          loyalty: 40,
          stageOneCompleted: false,
          stageTwoCompleted: false,
          recruitedYear: -4,
        },
      ],
      totalQuestsCompleted: 0,
      lastBanterYear: null,
    },
    activeSieges: [
      {
        id: 'siege_test',
        planetId: 'tatooine',
        planetName: 'Tatooine',
        attackerFactionId: 'galactic_empire',
        defenderFactionId: 'rebel_alliance',
        attackerName: 'Galactic Empire',
        defenderName: 'Rebel Alliance',
        startedYear: -4,
        progress: 2,
      },
    ],
  };

  const suggestions = computePrioritySuggestions(activeState as unknown as typeof base, BASE_CATALOG);
  assert.ok(suggestions.length >= 2 && suggestions.length <= 3);
  assert.equal(suggestions[0].id, 'companion_quest_ready');
  assert.equal(suggestions[1].id, 'strained_family_bond');
  assert.equal(suggestions[2].id, 'active_galactic_siege');
});

test('offlinePrecache manifest covers all 15 eras jobs, events, banners, and shared data', () => {
  const manifest = buildOfflineAssetManifest(BASE_CATALOG.eras);
  assert.equal(BASE_CATALOG.eras.length, 15);
  assert.ok(manifest.length >= 4 + 15 * 3, `expected >= 49 assets, got ${manifest.length}`);
  assert.ok(manifest.some((m) => m.url === './data/events_new_sith_wars.json'));
  assert.ok(manifest.some((m) => m.url === './data/jobs_legacy_era.json'));
  assert.ok(manifest.some((m) => m.url === './data/planets.json'));
});

test('uiModalReducer manages open, exclusive, toggle, close, and close_all predictably', () => {
  let flags = uiModalReducer(INITIAL_UI_MODAL_FLAGS, { type: 'open', modal: 'quickJump' });
  flags = uiModalReducer(flags, { type: 'open', modal: 'storyEngine' });
  assert.deepEqual(getOpenUiModals(flags).sort(), ['quickJump', 'storyEngine']);

  flags = uiModalReducer(flags, { type: 'open', modal: 'holocronGuide', exclusive: true });
  assert.deepEqual(getOpenUiModals(flags), ['holocronGuide']);

  flags = uiModalReducer(flags, { type: 'toggle', modal: 'holocronGuide' });
  assert.deepEqual(getOpenUiModals(flags), []);

  flags = uiModalReducer(flags, { type: 'set', modal: 'hallOfFame', value: true });
  flags = uiModalReducer(flags, { type: 'close_all' });
  assert.deepEqual(getOpenUiModals(flags), []);
});

test('reactive political consequences never infer membership from old territorial profiles or ended service',()=>{
 const c=buildCatalogForEra('clone_wars'),old=getFactionById(c,'galactic_republic')!,neutral=getFactionById(c,'independent_civilian')!;
 const start=createCharacter(c,{name:'Proof QA',eraId:'clone_wars',factionId:old.id,homeworld:'Coruscant',startingAge:30,speciesId:'human'},()=>.45);
 const original={...start,relationships:[]};
 const actor=preserveServicePerson(original,{id:'proof',name:'Known guard',species:'Human',role:'Guard',specialtyTrait:'Service',trust:80,tours:2,readyYear:start.currentYear,lastPost:'Coruscant',status:'ready'}).relationships[0];
 const legacy={id:'legacy-resident',name:'Old resident',role:'Friend',species:'Human',age:32,alive:true,affinity:80,currentPlanetId:'coruscant',autonomousLife:{contactId:'legacy-resident',track:'trade' as const,careerStep:2,yearsInRole:3,income:2000,lastIncome:2000,savings:500,factionId:old.id,controller:old.id,loyalty:80,lastYear:start.currentYear,children:0,history:[]}};
 for(const invalid of [legacy,...(['deserted','defected','kia','captured'] as const).map(status=>({...actor,serviceIdentity:{...actor.serviceIdentity!,status}}))]){
  const s={...start,relationships:[invalid]},r=applyDefectionRelationshipRipples(s,old,neutral,c);
  assert.deepEqual(r.memorySubjects,[]);assert.equal(r.relationships[0],invalid);
  const changed=applyDefectionSocialMemory({...s,factionId:neutral.id,expansionState:r.expansionState},r,c);
  assert.ok(!evaluateReactiveConsequenceEvent(changed,c,()=>.99)?.id.startsWith('reactive_defection_'));
 }
 const explicit={...legacy,autonomousLife:{...legacy.autonomousLife,affiliationEvidence:{kind:'voluntary' as const,identityKey:identityFor(legacy).key,factionId:old.id,year:start.currentYear,planetId:'coruscant'}}};
 const explicitState={...start,relationships:[explicit]},explicitRipple=applyDefectionRelationshipRipples(explicitState,old,neutral,c);
 assert.deepEqual(explicitRipple.memorySubjects.map(x=>x.id),[explicit.id]);assert.ok(explicitRipple.relationships[0].affinity<explicit.affinity);
 const wrongEvidence={...explicit,autonomousLife:{...explicit.autonomousLife,affiliationEvidence:{...explicit.autonomousLife.affiliationEvidence,identityKey:'another'}}};
 assert.equal(applyDefectionRelationshipRipples({...start,relationships:[wrongEvidence]},old,neutral,c).memorySubjects.length,0);
 const proven={...start,relationships:[actor]},r=applyDefectionRelationshipRipples(proven,old,neutral,c);
 assert.deepEqual(r.memorySubjects.map(x=>x.id),[actor.id]);assert.ok(r.relationships[0].affinity<actor.affinity);
 const next=applyDefectionSocialMemory({...proven,factionId:neutral.id,relationships:r.relationships,expansionState:r.expansionState},r,c);
 assert.match(evaluateReactiveConsequenceEvent(next,c,()=>.99)?.prompt??'',/Known guard/);
 const renamed={...next,relationships:[{...next.relationships[0],name:'Known guard, renamed'}]};assert.match(evaluateReactiveConsequenceEvent(renamed,c,()=>.99)?.prompt??'',/renamed/);
 const deserted={...next,relationships:[{...next.relationships[0],serviceIdentity:{...actor.serviceIdentity!,status:'deserted' as const}}]};
 assert.ok(!evaluateReactiveConsequenceEvent(deserted,c,()=>.99)?.id.startsWith('reactive_defection_'));
});
