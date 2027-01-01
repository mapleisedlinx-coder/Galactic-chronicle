import {ageUpYear,getAnnualEconomyBreakdown} from './engine';
import {advanceWinds} from './freight';
import {opening, storedWinds} from './regions';
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildCatalogForEra } from './testCatalog';
import { createCharacter } from './simulation/characterCreation';
import { ensureLivingGalaxy5 } from './livingGalaxy/initialState';
import { makeWorldCondition } from './livingGalaxy/world';
import { regionalBlockade, regionalCausesAt } from './regionalCauses';
import { recordRegionalCauses, regionalLedger, readRegionalLedger } from './regionalLedger';
import { activateWorld, worldIncomeExposures, type Company } from './livingWorld';
import { office } from './companies';
import { lifePriorities } from './lifePriorities';
import type { CharacterState as Life } from './types';

const catalog=buildCatalogForEra('clone_wars');
function setup():Life {
  const created=createCharacter(catalog,{name:'Regional contract QA',speciesId:'human',
    eraId:'clone_wars',factionId:'galactic_republic',homeworld:'Coruscant',startingAge:30,startingYear:-22},()=>.45);
  const life={...created,credits:-741,currentPlanetId:'coruscant',activeSieges:[],world:undefined,winds:undefined,
    pendingEventId:null,pendingTransitionId:null,pendingCareerMilestoneId:null,pendingPromotionOffer:null};
  const lg=ensureLivingGalaxy5(life,catalog,()=>.45);
  const condition=makeWorldCondition('coruscant','Coruscant','shortage',life.currentYear,3,
    'galactic_republic','Galactic Republic','regional-contract-source');
  return {...life,livingGalaxy5:{...lg,worldConditions:{coruscant:condition}}};
}
const withoutBook=(life:Life)=>{ const {regionalCauses:_,...rest}=life; return rest; };

test('regional projection and ledger observation are read-only outside the factual book',()=>{
  const before=setup(), next={...before,age:before.age+1,currentYear:before.currentYear+1,credits:-321};
  const old=structuredClone(before), oldNext=structuredClone(next);
  const first=regionalCausesAt(before,'coruscant');
  assert.ok(first.some(c=>c.source==='condition'&&c.kind==='supply'&&c.planet==='coruscant'));
  assert.deepEqual(regionalCausesAt(before,'coruscant'),first,'opening the same view cannot produce a different source or new reward');
  const observed=recordRegionalCauses(before,next,catalog);
  assert.deepEqual(before,old);
  assert.deepEqual(next,oldNext);
  assert.deepEqual(withoutBook(observed),withoutBook(oldNext),'Only ledger metadata may change. Money, AP, appointment, resources, relations, owner, authority, and chronology remain exactly the canonical settled state.');
  const book=regionalLedger(observed);
  assert.equal(book.owner,before.id); assert.equal(book.throughYear,next.currentYear);
  assert.ok(book.records.some(r=>r.cause.source==='condition'&&r.cause.planet==='coruscant'));
  assert.deepEqual(book.effects,[],'A real local cause alone cannot create a receipt for an unexecuted annual/enterprise/appointment outcome.');
  assert.equal(recordRegionalCauses(before,observed,catalog),observed,'Re-observing a committed year is a no-op');
  const wrongOwner={...next,id:'different-life'};
  assert.equal(recordRegionalCauses(before,wrongOwner,catalog),wrongOwner);
  const wrongRoute={...next,timeline:{id:'other-route'} as NonNullable<Life['timeline']>};
  assert.equal(recordRegionalCauses(before,wrongRoute,catalog),wrongRoute);
  const skipped={...next,currentYear:next.currentYear+1};
  assert.equal(recordRegionalCauses(before,skipped,catalog),skipped,'Do not invent a missing year of personal history');

  const forged={...book,owner:'another-life'};
  assert.equal(readRegionalLedger(forged,observed),undefined,'Foreign books are not current-life evidence');
  assert.deepEqual(regionalLedger({...observed,regionalCauses:forged}).records,[]);
  const roundTrip=readRegionalLedger(JSON.parse(JSON.stringify(book)),observed);
  assert.deepEqual(roundTrip,book,'Portable ledger data is stable and remains nonexecuting.');
});

test('11.0 · A nearby household sees a signed expense, a separate site rate and no invented local blockade', () => {
  const base = {...setup(),id:'corellia-neighbour-test'};
  const condition = makeWorldCondition('coruscant','Coruscant','blockade',base.currentYear,2,
    'galactic_republic','Galactic Republic','Regional routes',base.eraId);
  const start: Life = {...base,currentPlanetId:'corellia',settlements:undefined,
    sandboxRules:{...base.sandboxRules,instability:1},winds:opening(base,catalog),
    livingGalaxy5:{...base.livingGalaxy5!,worldConditions:{coruscant:condition}}};
  const step = (s: Life) => advanceWinds(s, {...s,currentYear:s.currentYear+1,age:s.age+1},catalog);
  const exposed = step(start);
  const control = step({...start,livingGalaxy5:{...start.livingGalaxy5!,worldConditions:{}}});
  const source = regionalCausesAt(exposed,'coruscant').find(cause=>cause.blockade)!;
  assert.equal(exposed.credits,control.credits);
  assert.deepEqual(exposed.winds,control.winds,'direct hub economy cannot receive a second hit');
  assert.equal(exposed.actionsRemaining,control.actionsRemaining);
  assert.deepEqual(storedWinds(JSON.parse(JSON.stringify(exposed.winds))),exposed.winds);
  assert.equal(regionalBlockade(exposed),false);
  const quote = (s:Life) => getAnnualEconomyBreakdown(s,catalog,true).receipt.lines.find(x=>x.sourceId==='living-cost')!;
  const expected = quote(exposed);
  assert.ok(expected.amount<quote(control).amount);
  assert.ok(expected.causes?.some(site=>site.sourceId.endsWith(source.id) && site.planetId==='corellia'));
  const after = ageUpYear(exposed,catalog,()=>.45);
  const line = after.lastBudget!.receipt!.lines.find(x=>x.sourceId==='living-cost')!;
  const effect = regionalLedger(after).effects.find(e=>e.sourceId==='living-cost'&&e.planet==='corellia')!;
  assert.equal(line.amount,expected.amount);
  assert.equal(effect.amount,line.amount);
  assert.equal(effect.amountScope,'whole-line');
  assert.equal(effect.rate?.channel,'cost');
  assert.equal(effect.rate?.percent,expected.causes![0].percent);
  assert.equal(effect.rate?.weight,1);
  assert.equal(recordRegionalCauses(exposed,after,catalog),after);
  assert.ok(!regionalCausesAt(after,'coruscant').some(cause=>cause.id===source.id));
  assert.ok(regionalLedger(after).records.some(r=>r.cause.id===effect.causeId&&r.endedYear===after.currentYear));
  const prior = structuredClone(after.regionalCauses!);
  prior.effects.find(e=>e.sourceId==='living-cost')!.rate!.weight=9;
  assert.equal(readRegionalLedger(prior,after)!.effects.find(e=>e.sourceId==='living-cost')!.rate,undefined);
});

test('11.0 · A distant active legacy firm is linked to the actual mixed World Income receipt',()=>{
  const base=activateWorld({...setup(),currentPlanetId:'naboo',credits:100000,settlements:undefined,
    sandboxRules:{...setup().sandboxRules,instability:1}});
  const company:Company={kind:0,staff:2,product:1,sites:1,crisis:false,lastProfit:0};
  const board=office({...base,currentPlanetId:'corellia'},catalog,company);
  const localCause=makeWorldCondition('corellia','Corellia','shortage',base.currentYear,3,
    'galactic_republic','Galactic Republic','Actual distant firm exposure',base.eraId);
  const life:Life={...base,world:{...base.world!,firms:[{...company,board}]},
    livingGalaxy5:{...base.livingGalaxy5!,worldConditions:{corellia:localCause}}};
  const priority=lifePriorities(life,catalog,k=>k==='world');
  assert.equal(priority[0]?.key,'world');
  assert.match(priority[0]?.detail??'',/Corellia/);
  const expected=getAnnualEconomyBreakdown(life,catalog,true).receipt.lines.find(l=>l.sourceId==='world-income')!;
  const site=expected.causes?.find(v=>v.planetId==='corellia')!;
  assert.ok(site&&site.channel==='business');
  assert.deepEqual(worldIncomeExposures({...life,world:{...life.world!,firms:[{...company,board,crisis:true}]}},catalog),[]);
  assert.deepEqual(worldIncomeExposures({...life,world:{...life.world!,firms:[{...company,board:{...board,hq:{...board.hq,id:'missing'}}}]}},catalog),[]);
  const closed=ageUpYear(life,catalog,()=>.45);
  const actual=closed.lastBudget!.receipt!.lines.find(l=>l.sourceId==='world-income')!;
  const book=regionalLedger(closed);
  const row=book.records.find(r=>r.cause.id===site.sourceId&&r.cause.planet==='corellia');
  const effect=book.effects.find(e=>e.sourceId==='world-income'&&e.planet==='corellia');
  assert.ok(row?.perspectives.includes('business'));
  assert.ok(effect);
  assert.equal(actual.amount,expected.amount);
  assert.equal(effect.amount,actual.amount);
  assert.equal(effect.amountScope,'whole-line');
  assert.equal(effect.rate?.percent,site.percent);
  assert.equal(effect.rate?.weight,site.weight);
  assert.equal(effect.owner,life.id);
  assert.ok(book.effects.filter(x=>x.id===effect.id).length===1);
});
