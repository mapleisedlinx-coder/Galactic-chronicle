import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { BASE_CATALOG } from './catalog';
import { createCharacter, continueAsChild, getAnnualEconomyBreakdown, ageUpYear, migrateCharacterState } from './engine';
import { canDedicate, decideHouse, dedicate, estatePay, houseContacts, housePriority, inheritHouse, readHouse, reviewHouse, wings, type HouseAction } from './bloodlines';
import { home } from './homecoming';
import { lifePriorities } from './lifePriorities';
import { buildTodayPriorityDeck } from './todayDeck';
import { resumeFocus } from './reimagined';
import type { CharacterState as Life, GameCatalog, RelationshipRecord } from './types';

const c: GameCatalog = { ...BASE_CATALOG, planets: JSON.parse(readFileSync('public/data/planets.json','utf8')) };
function relation(id: string, role: string): RelationshipRecord {
  return { id, role, name: id + ' Vale', affinity: 55, age: 21, species: 'Human', speciesId: 'human', isChild: role === 'Child' };
}
function start(): Life {
  const s = createCharacter(c, { name:'Ona Vale', startingAge:43, startingYear:-22, homeworld:'Corellia',
    speciesId:'human', eraId:'clone_wars', factionId:'independent_civilian' }, () => 0.45);
  return { ...s, credits: 50000, actionsRemaining: 3, relationships: [
    relation('Tess','Child'), relation('Kei','Child'), relation('Ivo','Partner'), relation('Sora','Friend'),
  ] };
}
const year = (s: Life): Life => ({ ...s, age: s.age+1, currentYear:s.currentYear+1, actionsRemaining:3 });
const vow = (wing=0, contact='Ivo'): HouseAction => ({ kind:'promise', name:'Vale', crest:'Star', contact, wing });
const reload = (s: Life) => migrateCharacterState(JSON.parse(JSON.stringify(s)))!;
function child(s: Life) {
  const result = continueAsChild(s,'Tess',c,()=>0.45);
  assert.ok(result.success, result.message);
  return result.state;
}
test('a signed promise waits a year and resumes through all three navigation paths', () => {
  const first = start();
  const signed = decideHouse(first,vow());
  assert.equal(signed.actionsRemaining,2);
  assert.equal(home(signed).standing,1);
  assert.equal(signed.relationships[2].affinity,58);
  assert.equal(first.relationships[2].affinity,55);
  assert.equal(estatePay(signed),0);
  assert.equal(decideHouse(signed,{kind:'keep',wing:0}),signed);
  assert.equal(decideHouse(signed,vow(1)),signed);
  const s = year(reload(signed));
  assert.equal(housePriority(s)?.wing,0);
  assert.equal(resumeFocus(s)?.key,'bloodlines');
  assert.ok(lifePriorities(s,c).some(x=>x.key==='bloodlines'));
  assert.ok(buildTodayPriorityDeck(s,c).cards.some(x=>x.target.routeKey==='bloodlines'));
  assert.equal(decideHouse(s,vow(1)),s);
});
test('all three projects match their previews, forecast and actual asset income',()=>{
  for(const [wing,w] of wings.entries()){
    const s=year(decideHouse(start(),vow(wing)));
    const action={kind:'keep' as const,wing};
    const preview=reviewHouse(s,action)!;
    const after=decideHouse(s,action);
    assert.equal(estatePay(after),w.pay);
    assert.equal(after.credits,s.credits-w.cost);
    assert.equal(preview.credits,-w.cost);
    assert.equal(preview.income,estatePay(after));
    assert.equal(after.relationships[2].affinity-s.relationships[2].affinity,preview.bond);
    const control={...after,bloodlines:undefined};
    assert.equal(getAnnualEconomyBreakdown(after,c,true).assetIncome-getAnnualEconomyBreakdown(control,c,true).assetIncome,w.pay);
    assert.equal(ageUpYear(after,c,()=>0.5).credits-ageUpYear(control,c,()=>0.5).credits,w.pay);
    const later=year(after);
    assert.equal(decideHouse(later,action),later);
    assert.equal(decideHouse(later,{kind:'sell',wing}),later);
  }
});
test('betrayal affects the 5.0 friend, freezes revenue and permits a costly reconciliation',()=>{
  const first=start();
  const friend=houseContacts(first).find(x=>x.id.startsWith('lg5:'))!;
  const s=year(decideHouse(first,vow(1,friend.id)));
  const after=decideHouse(s,{kind:'sell',wing:1});
  assert.equal(after.credits,s.credits+950);
  assert.equal(estatePay(after),0);
  assert.equal(houseContacts(after).find(x=>x.id===friend.id)!.bond,friend.bond-27);
  assert.equal(housePriority(year(after))?.wing,1);
  const defended=decideHouse(year(after),{kind:'defend',wing:1});
  assert.equal(estatePay(defended),95);
  const repaired=decideHouse(year(defended),{kind:'repair',wing:1});
  assert.equal(estatePay(repaired),190);
  assert.equal(repaired.credits,after.credits-1900);
  assert.equal(repaired.bloodlines?.grants[0].phase,'reconciled');
});
test('deceased signers never collect bond or prevent the surviving household from honoring a deed',()=>{
  const s=year(decideHouse(start(),vow()));
  s.relationships[2].alive=false;
  assert.equal(houseContacts(s).some(x=>x.id==='Ivo'),false);
  const act={kind:'keep' as const,wing:0};
  assert.equal(reviewHouse(s,act)?.bond,0);
  const after=decideHouse(s,act);
  assert.equal(after.relationships[2].affinity,s.relationships[2].affinity);
  assert.equal(estatePay(after),80);
});
test('living handoff preserves unfinished business and maps a sibling to the original signer',()=>{
  const parent=decideHouse(start(),vow(2,'Kei'));
  const heir=child(parent);
  assert.equal(heir.bloodlines?.grants[0].contact,'sibling_Kei');
  assert.equal(decideHouse(heir,{kind:'sell',wing:2}),heir);
  const settled=decideHouse(year(heir),{kind:'keep',wing:2});
  assert.equal(estatePay(settled),320);
  assert.equal(settled.bloodlines?.grants[0].founder,'Ona Vale');
  assert.equal(estatePay(parent),0);
});
test('inherited rivalry creates a named claimant and a single contested archive decision',()=>{
  const founder=decideHouse(year(decideHouse(start(),vow(0,'Sora'))),{kind:'sell',wing:0});
  const heir=year(reload(child({...founder,alive:false})));
  const id=heir.bloodlines!.grants[0].contact;
  const claimant=heir.relationships.find(r=>r.id===id)!;
  assert.equal(claimant.role,'Rival');
  assert.match(claimant.loreBio!,/Sora Vale/);
  assert.equal(heir.bloodlines?.secret,0);
  const reveal={kind:'reveal' as const,wing:0};
  const shared=decideHouse(heir,reveal);
  assert.equal(shared.relationships.find(r=>r.id===id)?.role,'Friend');
  assert.equal(estatePay(shared),80);
  const saved=year(reload(shared));
  assert.equal(decideHouse(saved,reveal),saved);
  const hidden=decideHouse(heir,{kind:'seal',wing:0});
  assert.equal(estatePay(hidden),40);
  assert.equal(hidden.bloodlines?.grants[0].phase,'contested');
});
test('monument requires three peaceful deeds and pays once after succession and reload',()=>{
  let s=start();
  assert.equal(dedicate(s,'Too early'),s);
  for(let i=0;i<3;i++) s=year(decideHouse(year(decideHouse(s,vow(i))),{kind:'keep',wing:i}));
  assert.ok(canDedicate(s.bloodlines));
  const result=dedicate(s,'We kept the lights on.');
  assert.equal(estatePay(result),690);
  const next=year(result);
  assert.equal(dedicate(next,'Overwrite'),next);
  const heir=reload(child(result));
  assert.equal(heir.bloodlines?.monument?.inscription,'We kept the lights on.');
  assert.equal(estatePay(heir),690);
});
test('age, money, AP, unavailable contacts and malformed imports cannot bypass gates',()=>{
  const s=start();
  for(const failure of [{age:15},{alive:false},{actionsRemaining:0},{pendingEventId:'x'}]){
    const blocked={...s,...failure};
    assert.equal(decideHouse(blocked,vow()),blocked);
  }
  assert.equal(decideHouse(s,vow(0,'unknown')),s);
  assert.equal(decideHouse(s,vow(12)),s);
  const broke={...year(decideHouse(s,vow())),credits:10};
  assert.equal(decideHouse(broke,{kind:'keep',wing:0}),broke);
  const h=broke.bloodlines!;
  assert.equal(readHouse({...h,grants:[...h.grants,...h.grants]}),undefined);
  assert.equal(readHouse({...h,secret:2}),undefined);
  assert.equal(readHouse({...h,grants:[{...h.grants[0],wing:500}]}),undefined);
  assert.equal(readHouse(undefined),undefined);
  assert.equal(estatePay(reload(s)),0);
});

test('an anniversary is a real relationship event with a cooldown and cannot survive a loss', () => {
  const s = year(decideHouse(year(decideHouse(start(), vow())), {kind:'keep',wing:0}));
  s.stats.morale = 60;
  const act = {kind:'gather' as const,wing:0};
  assert.match(reviewHouse(s, act)!.title, /anniversary/);
  const next = decideHouse(s,act);
  assert.equal(next.stats.morale,66);
  assert.equal(next.relationships[2].affinity,s.relationships[2].affinity+8);
  const early = year(reload(next));
  assert.equal(decideHouse(early,act),early);
  const ready = year(year(early));
  assert.equal(decideHouse(ready,act).credits,ready.credits-60);
  ready.relationships[2].alive=false;
  assert.equal(reviewHouse(ready,act),undefined);
});

test('a dynasty uncovers each secret once, carries deferred evidence and remembers each outcome', () => {
  let s = start();
  for (let i = 0; i < wings.length; i++) {
    s = year(decideHouse(year(decideHouse(s, vow(i))), {kind:'keep', wing:i}));
  }
  const pass = (parent: Life) => reload(inheritHouse(parent, {
    ...start(), currentYear: parent.currentYear + 20, generation: (parent.generation ?? 1) + 1,
  }));
  s = pass(s);
  assert.equal(s.bloodlines?.secret, 0);
  for (const [wing, w] of wings.entries()) {
    s = pass(s);
    assert.equal(s.bloodlines?.secret, wing);
    const hide = wing === 1;
    s = reload(decideHouse(s, {kind: hide ? 'seal' : 'reveal', wing}));
    const h = s.bloodlines!;
    assert.equal(h.secret, undefined);
    assert.ok(h.history[0].body.includes(hide ? w.concealed : w.published));
    assert.equal(readHouse({...h, secret: wing}), undefined);
    if (hide) s = decideHouse(year(s), {kind:'repair', wing});
  }
  const last = pass(s);
  assert.equal(last.bloodlines?.secret, undefined);
  assert.deepEqual(last.bloodlines?.grants.map(g=>g.evidence), ['published','concealed','published']);
  assert.ok(canDedicate(last.bloodlines));
  assert.equal(estatePay(last), 590);
});
