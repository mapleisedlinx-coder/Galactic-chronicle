import test from 'node:test';
import assert from 'node:assert/strict';
import { buildCatalogForEra } from './testCatalog';
import { createCharacter } from './simulation/characterCreation';
import { ensureLivingGalaxy5 } from './livingGalaxy/initialState';
import { makeWorldCondition } from './livingGalaxy/world';
import { regionalCausesAt } from './regionalCauses';
import { recordRegionalCauses, regionalLedger, readRegionalLedger } from './regionalLedger';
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
