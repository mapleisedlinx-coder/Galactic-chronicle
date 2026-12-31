import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import type { CharacterState, ChronicleEntry } from './types';
import { buildCatalogForEra, makeSeededRng } from './testCatalog';
import { createCharacter } from './simulation/characterCreation';
import { ageUpYear } from './simulation/advanceYear';
import { fastForwardYears } from './simulation/fastForward';
import { continueAsChild } from './dynasty/succession';
import { createHeirFromDynastyVault } from './expansion/dynastyVault';
import { migrateCharacterState, importGameStateFromJson } from './simulation/saveGame';
import { exportCharacterSaveJson } from './saves/slots';
import { composeLifeStory } from './narrative/lifeStory';
import { normalizeChronologicalEntries } from './narrative/chronology';
import { exportLifeStoryText } from './expansion/biography';
import { alignArchiveAfterChronicleDedupe, captureMilestoneArchive, MILESTONE_ARCHIVE_LIMIT, readMilestoneArchive } from './chronicle/milestoneArchive';
import { dedupeChronicleEntries } from './chronicleIds';
import { CHRONICLE_LIMIT, prependChronicle, recentChronicle } from './chronicle/entries';

const catalog = buildCatalogForEra('old_republic');
function life() {
  return createCharacter(catalog,{
    name:'Archive Tester', eraId:'old_republic', startingAge:22, homeworld:'Coruscant', forceSensitive:false,
  },makeSeededRng(523));
}
const milestone: ChronicleEntry = {
  id:'career_marker_archive_regression',year:-1,age:12,type:'career',
  title:'Commissioned: Archive Lantern Curator',body:'A named curator kept the lantern record intact.',
};
function marker(s: CharacterState): ChronicleEntry { return {...milestone,year:s.currentYear-10,age:s.age-10}; }
function routine(s: CharacterState,index:number): ChronicleEntry {
  return {id:'routine_'+index,year:s.currentYear,age:s.age,type:'life',
    title:'Routine visit '+index,body:'An ordinary visit.'};
}

test('milestones survive beyond the feed cap, dedupe with recent records, and reach biography exports', () => {
  const base = life(), major = marker(base), opening = base.chronicle.find(e=>e.title.startsWith('Chronicle Opened'))!;
  assert.ok(base.milestoneArchive?.entries.some(e=>e.id===opening.id));
  const original = captureMilestoneArchive({...base,chronicle:[major,...base.chronicle]});
  let next = original;
  for (let i=0;i<140;i++) {
    const updated = {...next,chronicle:prependChronicle(routine(base,i),next.chronicle)};
    next = captureMilestoneArchive(updated,next);
    assert.ok(next.chronicle.length <= CHRONICLE_LIMIT);
  }
  assert.equal(next.chronicle.length,120);
  assert.ok(!next.chronicle.some(e=>e.id===major.id));
  assert.ok(next.milestoneArchive?.entries.some(e=>e.id===major.id));
  assert.ok(next.milestoneArchive?.entries.some(e=>e.id===opening.id));
  assert.ok(!next.milestoneArchive?.entries.some(e=>e.id.startsWith('routine_')));
  assert.equal(normalizeChronologicalEntries(next).filter(e=>e.id===major.id).length,1);
  const roundtrip=importGameStateFromJson(exportCharacterSaveJson(next)).state!;
  assert.ok(roundtrip);
  assert.deepEqual(roundtrip.milestoneArchive,next.milestoneArchive);
  const story=composeLifeStory(roundtrip,catalog);
  const index=story.appendixSections.find(section=>section.id==='appendix_milestones')!;
  assert.ok(index.lines.some(line=>line.includes(major.title)&&line.includes(major.body)));
  assert.equal(index.lines.filter(line=>line.includes(major.title)).length,1);
  assert.match(story.text,/Archive Lantern Curator/);
  assert.match(story.text,/A named curator kept the lantern record intact/);
  assert.equal(exportLifeStoryText(roundtrip,catalog),composeLifeStory(roundtrip,catalog).text);
});

test('annual and fast-forward boundaries retain older records while ordinary chronicle stays bounded', () => {
  const infant = createCharacter(catalog,{name:'Year Boundary Tester',eraId:'old_republic',startingAge:0,
    forceSensitive:false},makeSeededRng(528));
  const birth = infant.chronicle.find(e=>e.title.startsWith('Born on '))!;
  assert.ok(birth);
  // Real engine age-up after a full recent feed; its previous oldest birth
  // entry is retained even if the next annual log pushes it out.
  const full={...infant,milestoneArchive:undefined,chronicle:[
    ...Array.from({length:CHRONICLE_LIMIT-1},(_,i)=>routine(infant,i)),birth,
  ]};
  const first=ageUpYear(full,catalog,()=>.99);
  assert.equal(first.age,full.age+1);
  assert.ok(first.milestoneArchive?.entries.some(e=>e.id===birth.id));
  assert.ok(first.chronicle.length<=CHRONICLE_LIMIT);
  const fresh = {...infant,milestoneArchive:undefined,chronicle:full.chronicle};
  const ff = fastForwardYears(fresh,4,catalog,()=>.99);
  assert.ok(ff.yearsAdvanced>1,ff.stopReason);
  assert.ok(ff.state.milestoneArchive?.entries.some(e=>e.id===birth.id));
  assert.ok(ff.state.chronicle.length<=CHRONICLE_LIMIT);
});

test('migration accepts only owner-matching valid records, never fabricates missing history, and bounds the archive', () => {
  const base=life(), major=marker(base);
  const legacy={...base,chronicle:recentChronicle(Array.from({length:130},(_,i)=>routine(base,i))),milestoneArchive:undefined};
  assert.deepEqual(migrateCharacterState(legacy)?.milestoneArchive?.entries,[]);
  const wrongOwner={...legacy,milestoneArchive:{owner:'different-life',entries:[major]}};
  assert.deepEqual(migrateCharacterState(wrongOwner)?.milestoneArchive?.entries,[]);
  const raw={owner:base.id,entries:[
    major,major, {...major,id:'future',year:base.currentYear+1},
    {...major,id:'bad-age',age:-1}, {...major,id:'oversized',body:'x'.repeat(9999)},
    ...Array.from({length:MILESTONE_ARCHIVE_LIMIT+20},(_,i)=>({...major,id:'m_'+i,title:'Commissioned: '+i,year:base.currentYear,age:base.age})),
    {...major,id:'original-birth',year:base.currentYear-base.age,age:0,title:'Born on Coruscant',type:'milestone' as const},
  ]};
  const checked=readMilestoneArchive(raw,base.id,base.currentYear,base.age)!;
  assert.equal(checked.entries.length,MILESTONE_ARCHIVE_LIMIT);
  assert.ok(checked.entries.some(e=>e.id==='original-birth'));
  assert.ok(!checked.entries.some(e=>e.id==='future'||e.id==='bad-age'));
  const migrated = migrateCharacterState({...legacy,milestoneArchive:raw})!;
  assert.equal(migrated.milestoneArchive?.entries.length,MILESTONE_ARCHIVE_LIMIT);
});

test('both heirs start their own archive without claiming a parent’s recorded deeds', () => {
  const raw=JSON.parse(readFileSync('scripts/fixtures/family.json','utf8')) as CharacterState;
  const c=buildCatalogForEra(raw.eraId);
  const parent=captureMilestoneArchive({...raw,chronicle:[marker(raw),...raw.chronicle]});
  const child=parent.relationships.find(r=>r.isChild&&r.alive!==false)!;
  const result=continueAsChild(parent,child.id,c,makeSeededRng(661));
  assert.ok(result.success,result.message);
  assert.notEqual(result.state.id,parent.id);
  assert.equal(result.state.milestoneArchive?.owner,result.state.id);
  assert.ok(result.state.milestoneArchive?.entries.length);
  assert.ok(!result.state.milestoneArchive?.entries.some(e=>e.id===milestone.id));
  assert.ok(parent.milestoneArchive?.entries.some(e=>e.id===milestone.id));
  const other=createHeirFromDynastyVault(parent,c,'Archive Heir');
  assert.equal(other.milestoneArchive?.owner,other.id);
  assert.ok(!other.milestoneArchive?.entries.some(e=>e.id===milestone.id));
});


test('a single large append and further prepends cannot drop a newly written major event before commit', () => {
  const base=life(), major=marker(base);
  const hugeBatch=[...Array.from({length:CHRONICLE_LIMIT+10},(_,i)=>routine(base,i)),major];
  const recent=prependChronicle(hugeBatch,base.chronicle);
  assert.equal(recent.length,CHRONICLE_LIMIT);
  assert.ok(!recent.some(e=>e.id===major.id));
  // The array-local handoff follows ordinary prepend operations until the
  // first actual state capture, without adding the record to the visible feed.
  const next={...base,chronicle:prependChronicle(routine(base,999),recent)};
  const captured=captureMilestoneArchive(next,base);
  assert.ok(captured.milestoneArchive?.entries.some(e=>e.id===major.id));
  assert.equal(captured.chronicle.length,CHRONICLE_LIMIT);
  assert.equal(normalizeChronologicalEntries(captured).filter(e=>e.id===major.id).length,1);
  const unrelated=life();
  assert.ok(!unrelated.milestoneArchive?.entries.some(e=>e.id===major.id));
});


test('independent fork snapshots sharing a character ID do not take each other’s later records', () => {
  const base=life(), major=marker(base);
  const source=captureMilestoneArchive({...base,chronicle:[major,...base.chronicle]});
  const fork={...base,timeline:{id:'independent-fork',name:'New decision',parent:base.id,source:'slot_1' as const,
    point:{kind:'Present' as const,key:'now',title:'Separate route',choice:'Continue',year:base.currentYear,age:base.age}}};
  const committed=captureMilestoneArchive(fork,source);
  assert.equal(committed.id,source.id);
  assert.ok(!committed.milestoneArchive?.entries.some(e=>e.id===major.id));
  assert.ok(source.milestoneArchive?.entries.some(e=>e.id===major.id));
});


test('legacy same-ID collisions remap archive copies at migration and React commit without losing distinct events', () => {
  const base=life(), first={...marker(base),id:'legacy_same',title:'Commissioned: Lantern Curator'};
  const second={...first,title:'Commissioned: Trade Steward',body:'A different career milestone.'};
  const third={...second,id:'legit-distinct-id'};
  const source=captureMilestoneArchive({...base,chronicle:[third,second,first,...base.chronicle]});
  const repaired=migrateCharacterState(JSON.parse(JSON.stringify(source)))!;
  assert.ok(repaired);
  const expectedRecords=[first,second,third];
  function check(s:CharacterState) {
    const recent=s.chronicle.filter(e=>expectedRecords.some(m=>m.title===e.title));
    const archived=s.milestoneArchive!.entries.filter(e=>expectedRecords.some(m=>m.title===e.title));
    assert.equal(recent.length,3);
    assert.equal(new Set(recent.map(e=>e.id)).size,3);
    assert.equal(archived.length,3);
    assert.deepEqual(archived.map(e=>[e.id,e.title]),recent.map(e=>[e.id,e.title]));
    const history=normalizeChronologicalEntries(s);
    assert.equal(history.filter(e=>e.title===first.title).length,1);
    assert.equal(history.filter(e=>e.title===second.title).length,2,'identical text under genuinely different IDs is retained');
  }
  check(repaired);
  check(migrateCharacterState(JSON.parse(JSON.stringify(repaired)))!);
  // The previous React snapshot still uses the old IDs. Align those copies
  // too, so commit doesn't resurrect the obsolete identity as a third copy.
  const aligned=alignArchiveAfterChronicleDedupe(source,dedupeChronicleEntries(source.chronicle),source);
  check(captureMilestoneArchive(aligned.state,aligned.previous,aligned.discarded));
});


test('actual home purchases, changed primary designation and sale survive recent-feed eviction without restoring assets', async()=>{
  const {buyOrLeaseProperty,setPrimaryResidence,sellOrTerminateProperty,REAL_ESTATE_LISTINGS}=await import('./realEstateHousehold');
  const original={...life(),age:30,credits:10_000_000};
  const first=buyOrLeaseProperty(original,REAL_ESTATE_LISTINGS[0].id,'owned');
  assert.ok(first.success,first.message);
  const second=buyOrLeaseProperty(first.state,REAL_ESTATE_LISTINGS[1].id,'owned');
  assert.ok(second.success,second.message);
  const previous=second.state.realEstate!.primaryPropertyId!;
  const changed=setPrimaryResidence(second.state,second.state.realEstate!.properties[1].id);
  assert.ok(changed.success,changed.message);
  const sold=sellOrTerminateProperty(changed.state,previous);
  assert.ok(sold.success,sold.message);
  let next=captureMilestoneArchive(sold.state);
  for(let i=0;i<140;i++){const updated={...next,chronicle:prependChronicle(routine(next,500+i),next.chronicle)};next=captureMilestoneArchive(updated,next);}
  const archived=next.milestoneArchive!.entries;
  assert.ok(archived.some(e=>e.title.startsWith('Primary Residence:')&&e.body.includes('Changed primary residence from')));
  assert.ok(archived.some(e=>e.title.startsWith('Sold ')));
  assert.equal(next.realEstate!.properties.some(p=>p.id===previous),false);
  assert.ok(!next.chronicle.some(e=>e.title.startsWith('Sold ')));
  const loaded=migrateCharacterState(JSON.parse(JSON.stringify(next)))!;
  assert.ok(loaded.milestoneArchive?.entries.some(e=>e.title.startsWith('Sold ')));
  assert.equal(loaded.realEstate!.properties.some(p=>p.id===previous),false);
});
