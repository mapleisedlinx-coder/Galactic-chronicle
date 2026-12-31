import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { BASE_CATALOG } from './catalog';
import { createCharacter, migrateCharacterState, ageUpYear, fastForwardYears, declareCandidacy } from './engine';
import { forkLife, recordAnswer } from './butterfly';
import { advanceAffairs, desk, readAffairs } from './shadows';
import type { CharacterState as Life, GameCatalog } from './types';

const c: GameCatalog = { ...BASE_CATALOG,
  planets: JSON.parse(readFileSync('public/data/planets.json','utf8')),
  jobs: JSON.parse(readFileSync('public/data/jobs_clone_wars.json','utf8')) };
function start() {
  const s = createCharacter(c, { name:'Rin', eraId:'clone_wars', factionId:'independent_civilian',
    homeworld:'Taris', startingAge:18, startingYear:-22, livingGalaxy:true }, () => 0.45);
  return { ...s, stats:{...s.stats,charisma:50}, credits:6000 };
}
const reload = (s:Life) => migrateCharacterState(JSON.parse(JSON.stringify(s)))!;
const next = (s:Life) => advanceAffairs({...s,currentYear:s.currentYear+1,actionsRemaining:4},c);
function play(s:Life,...ids:string[]) {
  for (const id of ids) {
    const d = desk(s,c);
    const outcome = d.act(id);
    assert.ok(outcome,'Missing '+id+': '+JSON.stringify(d.moves));
    s=outcome.state;
  }
  return s;
}
const crisis = () => play(start(),'hire0','trace','hunt');
const elected = () => play(start(),'promise-clinic','debate','vote');

test('legacy saves and malformed records fail closed without spending actions or money',()=>{
  const s=reload(start());
  assert.equal(s.affairs,undefined);
  for (const patch of [{age:17},{alive:false},{actionsRemaining:0},{credits:0}]) {
    assert.equal(desk({...s,...patch},c).act('hire0'),undefined);
  }
  assert.equal(desk(s,c).act('vote'),undefined);
  const a=crisis().affairs!;
  for (const patch of [{witness:9},{exposure:1},{crew:[0,0]},{owner:'former'},{intel:Infinity}])
    assert.equal(readAffairs({...a,...patch},a.owner),undefined);
  assert.equal(readAffairs({...a,seat:{...elected().affairs!.seat!,order:'missing' as 'audit'}},a.owner),undefined);
});

test('intercepts, warrants and informant exposure survive reload, no repeat collection',()=>{
  const s=start(), original=structuredClone(s);
  const a=play(s,'hire0','trace');
  assert.deepEqual(s,original);
  assert.equal(a.affairs!.intel,2);
  assert.equal(desk(a,c).act('watch'),undefined);
  const b=reload(play(a,'hunt'));
  assert.equal(b.affairs!.witness,0);
  assert.equal(b.actionsRemaining,1);
  assert.equal(desk(b,c).act('hunt'),undefined);
  const paid=play({...b,actionsRemaining:0},'rescue');
  assert.equal(paid.credits,b.credits-850);
  assert.deepEqual(paid.affairs!.crew,[0]);
  assert.equal(desk(paid,c).act('testify'),undefined);
  assert.equal(desk(paid,c).act('hunt'),undefined);
});

test('quiet surveillance and a fence pay out once with no arrest',()=>{
  const a=play(start(),'hire1','watch');
  assert.equal(a.affairs!.exposure,0);
  const b=play(a,'fence');
  assert.equal(b.credits-a.credits,1950);
  assert.equal(b.galactic_heat,12);
  assert.equal(b.affairs!.exposure,1);
  assert.equal(desk(b,c).act('hunt'),undefined);
  assert.equal(play(b,'quiet').affairs!.exposure,0);
});

test('Butterfly replay keeps testimony and betrayal separate and records the new answer',()=>{
  const s=crisis();
  const original=desk(s,c).act('testify')!;
  const point={...original.choice!,year:s.currentYear,age:s.age};
  const branch=forkLife(original.state,'slot_1',{before:s,point},'Paid off',{history:'fixed'},'other')!;
  const other=desk(reload(branch),c).act('betray')!;
  assert.equal(recordAnswer(other.state,other.choice!).timeline!.answer,'Sell their identity');
  assert.equal(original.state.affairs!.trust-other.state.affairs!.trust,32);
  assert.equal(other.state.credits-original.state.credits,2400);
  assert.equal(original.state.affairs!.intel,0);
  assert.equal(desk(other.state,c).act('hire0'),undefined);
});

test('silence costs the named source once, despite reload and repeated processing',()=>{
  const s=crisis(), n=next(s);
  assert.equal(n.affairs!.trust,s.affairs!.trust-10);
  assert.equal(n.affairs!.intel,0);
  assert.equal(n.holoNetNews![0].year,s.currentYear);
  assert.match(n.holoNetNews![0].summary,/Nera Venn/);
  const restored=reload(n);
  assert.equal(advanceAffairs(restored,c),restored);
  assert.equal(next(restored).affairs!.trust,n.affairs!.trust);
});

test('votes close, ties lose, and rival victories cannot be retried until next year',()=>{
  const s=play({...start(),galactic_heat:90},'promise-docks');
  assert.ok(desk(s,c).poll < 50);
  const loss=play(s,'vote');
  assert.equal(loss.affairs!.seat,undefined);
  assert.equal(desk(loss,c).act('promise-docks'),undefined);
  assert.ok(desk(next(loss),c).act('promise-docks'));
  assert.match(next(s).affairs!.last,/unopposed/);
});

test('a single lead can decide an election and the second can negotiate an exchange',()=>{
  const s=play(start(),'hire0','trace','promise-clinic','files','vote','talk-training');
  assert.equal(s.affairs!.seat!.remaining,3);
  assert.equal(desk(s,c).act('debate'),undefined);
  const n=play(reload(s),'counter','order-clinic');
  assert.equal(n.affairs!.seat!.budget,3);
  assert.equal(n.affairs!.intel,0);
  assert.equal(desk(n,c).act('order-audit'),undefined);
  assert.equal(desk(n,c).act('match'),undefined);
  const r=desk(n,c).region!;
  const after=next({...n,currentPlanetId:'coruscant'});
  assert.equal(desk(after,c).region!.supply,r.supply+10);
  assert.equal(desk(after,c).region!.jobs,r.jobs+3);
  assert.equal(after.affairs!.trust,62);
  assert.equal(after.affairs!.seat!.remaining,2);
  assert.match(after.holoNetNews![0].summary,/Promise kept/);
  assert.equal(after.affairs!.seat!.name,'Taris');
});

test('funded treaty, budget limits and broken pledge are applied across the three-year term',()=>{
  const s=play(elected(),'talk-freight','match','order-docks');
  assert.equal(s.affairs!.seat!.budget,1);
  const end=next(next(next(s)));
  assert.equal(end.affairs!.seat,undefined);
  assert.equal(end.affairs!.trust,50+3-8-8-18);
  assert.match(end.affairs!.last,/Broken promise/);
  assert.equal(next(end).affairs!.trust,end.affairs!.trust);
});

test('real age-up publishes policy and syndicate inquiry once and preserves independent career',()=>{
  const s=play(start(),'promise-audit','buy','vote','order-audit');
  const n=ageUpYear(reload(s),c,()=>0.45);
  assert.equal(n.affairs!.seat!.remaining,2);
  assert.equal(n.affairs!.trust,50+3+9-15);
  assert.equal(n.holoNetNews!.filter(item => item.summary.includes("syndicate payment")).length,1);
  assert.equal(n.electionState?.heldOffice,null);
  assert.equal(reload(n).affairs!.seat!.kept,true);
});

test('automatic turns stop before a warrant, ballot or unfunded budget',()=>{
  for (const s of [crisis(),play(start(),'promise-audit'),elected()]) {
    const paused=fastForwardYears(s,3,c);
    assert.equal(paused.yearsAdvanced,0);
    assert.match(paused.stopReason!,/Ascendancy|Shadows/);
  }
});

test('a leaked receipt affects a real concurrent municipal campaign',()=>{
  const s=createCharacter(c,{name:'Rin',eraId:'clone_wars',factionId:'galactic_republic',homeworld:'Coruscant',
    startingAge:28, startingYear:-22},()=>0.45);
  s.credits=60000;
  s.factionRep.galactic_republic=50;
  const filed=declareCandidacy(s,'municipal',['hyperlane_prosperity','civic_relief'],c,()=>0.3);
  assert.ok(filed.success,filed.message);
  const before=play({...filed.state,actionsRemaining:4},'hire0','trace','hunt');
  const after=play(before,'betray');
  assert.equal(after.electionState!.activeCampaign!.scandalExposure,15);
  assert.ok(after.electionState!.activeCampaign!.playerPollPct<before.electionState!.activeCampaign!.playerPollPct);
  assert.equal(before.electionState!.activeCampaign!.scandalExposure,0);
});

test('an era transition still settles the outgoing council year',()=>{
  const s=play({...start(),currentYear:-20},'promise-docks','debate','vote','order-docks');
  const transitions=JSON.parse(readFileSync('public/data/transitions.json','utf8'));
  const n=ageUpYear(s,{...c,transitions},()=>0.45);
  assert.ok(n.pendingTransitionId);
  assert.equal(n.affairs!.seat!.remaining,2);
  assert.equal(n.affairs!.trust,62);
});

test('first-year allowances let an adult take a warrant through to the polls without extra AP',()=>{
  const s=start();
  assert.equal(s.actionsRemaining,4);
  const child=createCharacter(c,{name:'Rin',startingAge:8,eraId:'clone_wars'},()=>0.45);
  assert.equal(child.actionsRemaining,3);
  const life=play(s,'hire0','trace','hunt','rescue','promise-clinic','files','vote','order-clinic');
  assert.equal(life.actionsRemaining,0);
  assert.equal(life.affairs!.seat!.order,'clinic');
  assert.equal(desk(life,c).act('talk-training'),undefined);
});
