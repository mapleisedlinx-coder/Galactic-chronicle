import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ageUpYear, importGameStateFromJson, interactWithRelationship, migrateCharacterState } from './engine';
import { buildCatalogForEra } from './testCatalog';
import { personalMail, answerPersonalMail } from './personalMail';
import type { CharacterState } from './types';

import { createEmptyAnnualApLedger } from './actionPoints';
import { takeSmallAction } from './yearChoices';
import { personalYear } from './personalYear';
import { historyFor, temperament, tuitionQuote, type Topic } from './sharedLife';
import { enrollEducation } from './simulation/education';
import { performFamilyCheckIn } from './tacticalFeedback';
import { buyOrLeaseProperty } from './realEstateHousehold';

const catalog = buildCatalogForEra('age_of_rebellion');
const base = importGameStateFromJson(readFileSync('scripts/fixtures/fleet.json', 'utf8')).state!;
const reload = (s: CharacterState) => migrateCharacterState(JSON.parse(JSON.stringify(s)))!;
const setup = (role = 'Parent'): CharacterState => ({
  ...structuredClone(base), age: 14, actionsRemaining: 3,
  relationships: [{ id: 'home', name: 'Vale', age: 37, role, species: 'Human', affinity: 50, alive: true }],
});

test('40 family and gift cases deliver a letter only after a successful interaction and a birthday', () => {
  let delivered = 0;
  for (const [i, action] of (['compliment', 'deep_talk', 'argue', 'gift'] as const).entries()) {
    for (const [credits, affinity] of [[0,30],[300,80],[1000,50],[5000,80],[50000,95]]) {
      for (const actionsRemaining of [0,3]) {
        const s = { ...setup(action === 'gift' ? 'Friend' : 'Parent'), age: 10 + i * 2, credits, actionsRemaining };
        s.relationships[0].affinity = affinity;
        const res = interactWithRelationship(s, 'home', action);
        assert.equal(res.success, action !== 'gift' || (actionsRemaining > 0 && credits >= 350));
        assert.deepEqual(personalMail(res.state), []);
        const next = reload(ageUpYear(res.state, catalog, () => 0.5));
        assert.equal(next.age, s.age + 1);
        assert.equal(res.state.chronicle.length > 0 && res.state.chronicle[0] !== s.chronicle[0], res.success);
        const letters = personalMail(next).filter(l => l.topic === action);
        assert.equal(letters.length, Number(res.success), action);
        assert.equal(res.state.actionsRemaining, actionsRemaining - Number(res.success && action === 'gift'));
        if (!res.success) {
          assert.equal(res.state, s);
          const made = takeSmallAction(s,'keepsake','home');
          assert.ok(made.success);
          assert.equal(made.state.actionsRemaining,actionsRemaining);
          assert.equal(made.state.credits,credits);
          const later = reload(ageUpYear(made.state, catalog, () => 0.5));
          assert.equal(personalMail(later).filter(l => l.topic === 'gift').length,1);
          continue;
        }
        delivered++;
        assert.equal(letters[0].topic, action);
        assert.ok(!personalMail(ageUpYear(s, catalog, () => 0.5)).some(l => l.topic === action));
      }
    }
  }
  assert.equal(delivered, 33);
});

test('nine parent and gift replies are free, recorded and cannot be replayed after loading', () => {
  let count = 0;
  for (const action of ['argue','compliment','deep_talk','gift'] as const) {
    const s = { ...setup(action === 'gift' ? 'Friend' : 'Guardian'), credits: 350 };
    const due = { ...interactWithRelationship(s,'home',action).state, age: 17, actionsRemaining: 0, annualApLedger: createEmptyAnnualApLedger() };
    const [letter] = personalMail(due);
    for (const [index, option] of letter.options.entries()) {
      const result = answerPersonalMail(due, letter.key, index)!;
      assert.equal(result.state.chronicle[0].body.includes(option.outcome), true);
      assert.equal(result.state.actionsRemaining, 0);
      assert.equal(result.state.credits, due.credits);
      const restored = reload(result.state);
      assert.equal(answerPersonalMail(restored, letter.key, index), undefined);
      const again = interactWithRelationship({...restored, actionsRemaining: 3, credits: 350}, 'home', action);
      assert.ok(again.success);
      const later = personalMail({...again.state, age: 18});
      assert.equal(later.length, Number(action === 'argue' && index !== 2));
      assert.ok(later.every(l => l.key !== letter.key));
      count++;
    }
  }
  assert.equal(count, 9);
});

test('pending decisions and unavailable contacts block replies without losing other messages', () => {
  const first = interactWithRelationship(setup(), 'home', 'argue').state;
  const due = { ...interactWithRelationship(first, 'home', 'deep_talk').state, age: 15 };
  const [a,b] = personalMail(due);
  for (const blocked of [{alive:false}, {pendingEventId:'busy'}, {relationships:[]},
    {relationships:[{...due.relationships[0],detained:true}]}, {relationships:[{...due.relationships[0],alive:false}]}]) {
    assert.equal(answerPersonalMail({...due,...blocked},a.key,0), undefined);
  }
  assert.equal(answerPersonalMail(due,a.key,99), undefined);
  const answered = answerPersonalMail(due,b.key,0)!;
  assert.deepEqual(personalMail(answered.state).map(item => item.key), [a.key]);
});

const tick = (s: CharacterState) => personalYear(s,{ ...s, age: s.age + 1, currentYear: s.currentYear + 1 });
function reply(s: CharacterState, topic: Topic, option = 0) {
  const letter = personalMail(s,catalog).find(l => l.topic === topic);
  assert.ok(letter,topic);
  const result = answerPersonalMail(s, letter.key, option,catalog);
  assert.ok(result,topic);
  return reload(result.state);
}

test('ages 16, 19 and 27 link a confidence to tuition and a risky evacuation after reloads', () => {
  const teen = setup('Classmate');
  teen.age = teen.relationships[0].age = 15;
  const beginning = tick(teen);
  const program = catalog.life.educationPrograms?.find(p => !p.requiresForceSensitive && p.minAge <= 19 && p.cost >= 500)!;
  assert.ok(program);
  for (const kept of [true,false]) {
    const secret = reply(beginning,'confidence',kept ? 0 : 1);
    assert.equal(secret.turningPoints?.stories.find(t => t.source === 'trust')?.variant, kept);
    assert.ok(!personalMail({...secret,age:18}).some(m => m.topic === 'reference'));
    const s = reply({...secret,age:19,completedEducationIds:[],activeEducation:null},'reference');
    const fee = program.cost - 500;
    assert.equal(tuitionQuote(s,program.cost).cost,kept ? fee : program.cost);
    assert.equal(enrollEducation({...s,credits:fee-1},program.id,catalog).success,false);
    const res = enrollEducation({...s,credits:fee},program.id,catalog);
    assert.equal(res.success,kept);
    if (kept) {
      assert.equal(res.state.credits,0);
      assert.equal(tuitionQuote(reload(res.state),program.cost).cost,program.cost);
    }
    assert.ok(!personalMail({...res.state,age:26}).some(m => m.topic === 'evacuation'));
    const last = { ...res.state, age:27, currentJobId:'gcw_reb_cell_courier', promotionMerit:30, galactic_heat:0 };
    const finale = personalMail(last,catalog).find(l => l.topic === 'evacuation')!;
    assert.equal(finale.options.length,kept ? 3 : 2);
    const after = reply(last,'evacuation');
    assert.equal(after.promotionMerit,kept ? 30 : 20);
    assert.equal(after.galactic_heat,kept ? 0 : 5);
  }
});

test('friends form a reciprocal bond and remember whose side you took', () => {
  const s = setup('Friend');
  s.relationships.push({ ...s.relationships[0], name:'Ari', id:'second' });
  const next = reload(tick(tick(s)));
  const [a,b] = next.relationships;
  assert.equal(a.sharedLife?.friendId,b.id);
  assert.equal(b.sharedLife?.friendId,a.id);
  const split = reply(next,'circle',1);
  assert.deepEqual(split.relationships.map(r => r.sharedLife?.friendship),['strained','strained']);
  assert.deepEqual(split.relationships.map(r => r.affinity),[59,44]);
  assert.ok(!personalMail({...next,relationships:[a]}).some(l => l.topic === 'circle'));
  assert.deepEqual(reply(next,'circle').relationships.map(r => r.affinity),[55,55]);
});

test('family calls, a job and a new residence each get a specific reply', () => {
  const s = {...setup(),age:28,credits:200000,realEstate:undefined,housingTierId:'spacer_berth' as const};
  s.careerHistory = [{jobId:'courier',title:'Route Courier',startYear:s.currentYear,endYear:null,
    promoted:false,rankTier:1,yearsServed:0,factionId:s.factionId}];
  s.currentJobId = 'courier';
  const call = performFamilyCheckIn(s);
  assert.ok(call.success);
  const bought = buyOrLeaseProperty(call.state,'sector_sky_apartment','owned');
  assert.ok(bought.success);
  const next = reload(tick(bought.state));
  const mail = personalMail(next);
  assert.ok(mail.some(m => m.topic === 'checkIn'));
  assert.match(mail.find(m => m.topic === 'job')!.text,/Route Courier/);
  assert.ok(mail.find(m => m.topic === 'home')!.text.includes(bought.state.realEstate!.properties[0].name));
  assert.equal(personalMail(tick(s)).some(m => m.topic === 'home'),false);
});

test('anniversaries stop after a breakup, former partners move on without a reunion', () => {
  const s = tick({...setup('Partner'),age:23});
  assert.ok(personalMail(s).some(m => m.topic === 'anniversary'));
  const separated = reload(interactWithRelationship(s,'home','breakup').state);
  assert.equal(separated.relationships[0].role,'Former Partner');
  assert.equal(personalMail(separated).length,0);
  const later = tick(separated);
  const last = reload(tick(tick(tick(later))));
  assert.ok(later.relationships[0].occupation);
  assert.notEqual(later.relationships[0].occupation,last.relationships[0].occupation);
  assert.equal(reply(last,'former').relationships[0].role,'Former Partner');
});

test('a boundary, estrangement and a deliberate return remain distinct', () => {
  const s = tick(interactWithRelationship(setup(),'home','argue').state);
  assert.equal(reply(s,'argue',1).relationships[0].sharedLife?.estranged,false);
  const away = reply(s,'argue',2);
  const quiet = tick(interactWithRelationship(away,'home','compliment').state);
  assert.deepEqual(personalMail(quiet),[]);
  const returned = interactWithRelationship({...quiet,actionsRemaining:2},'home','deep_talk').state;
  assert.equal(historyFor(returned,returned.relationships[0]).estranged,false);
  assert.ok(personalMail(returned).some(l => l.topic === 'compliment'));
});

test('personalities change invitations, birthdays remember a moment and heirs start fresh', () => {
  const s = setup('Friend');
  s.relationships[0].affinity = 60;
  for (const id of ['c','a','b']) {
    const r = {...s.relationships[0],id};
    const next = tick({...s,relationships:[r]});
    assert.equal(personalMail(next).some(l => l.topic === 'invitation'),temperament(r) !== 'Reserved');
  }
  const call = interactWithRelationship({...setup(),age:12},'home','compliment');
  const birthday = tick(call.state);
  assert.equal(personalMail(birthday).find(l => l.topic === 'birthday')!.context,call.state.chronicle[0].body);
  assert.deepEqual(personalMail(reload({...birthday,id:'heir'})),[]);
  const bad = structuredClone(birthday);
  bad.relationships[0].sharedLife!.moments = null as never;
  bad.relationships[0].sharedLife!.mail = { argue:{age:-9,due:0} };
  assert.deepEqual(personalMail(reload(bad)),[]);
});

test('twelve milestone birthdays each have a distinct conversation that waits for the player', () => {
  const prompts = new Set<string>();
  for (const age of [6,13,18,21,30,40,50,60,70,80,90,100]) {
    const birthday = tick({...setup(),age:age-1});
    const late = reload({...birthday,age:age+2});
    const letter = personalMail(late).find(l => l.topic === 'birthday')!;
    assert.equal(letter.age,age);
    assert.ok(letter.text.includes(birthday.name));
    prompts.add(letter.text);
    for (const index of [0,1]) assert.ok(reply(late,'birthday',index).chronicle[0].body.includes(letter.options[index].outcome));
  }
  assert.equal(prompts.size,12);
});
