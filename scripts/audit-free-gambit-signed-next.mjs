// Ordinary engine-created adult with signed cash acquired from actual annual obligations.
// No fabricated negative balance or malformed save.
import assert from 'node:assert/strict';
import {buildCatalogForEra,makeSeededRng} from '../src/engine/testCatalog.ts';
import {createCharacter,ageUpYear,resolveEventChoice,getEventById,selectHousingTier} from '../src/engine/engine.ts';
import {getAvailableExpansionPacks,advanceExpansionPackStep} from '../src/engine/expansionPacks.ts';
import {getActiveEraPrologue,resolveEraPrologueChoice} from '../src/engine/eraPrologues.ts';
import {spinYearlyGambit} from '../src/engine/simulation/addictiveLoops.ts';
const eraId='clone_wars',c=buildCatalogForEra(eraId),seed=82377;
let clock=1700082377000;Date.now=()=>clock++;
const rng=makeSeededRng(seed);
let s=createCharacter(c,{name:'No income',eraId,speciesId:'human',factionId:'independent_civilian',startingAge:18,sandboxRules:{difficulty:'survival'}},rng);
const opening={id:s.id,age:s.age,credits:s.credits,ap:s.actionsRemaining};
const annual=[];
console.error('opening',opening);
const housing=selectHousingTier(s,'sector_apartment',c);if(housing.success)s=housing.state;
console.error('housing',housing.success,s.credits);

for(let year=0;year<12 && s.credits>=0;year++){
 if(s.pendingEventId){const e=getEventById(c,s.pendingEventId,s)??s.pendingProceduralEvent;for(const ch of e.choices){const r=resolveEventChoice(s,ch.id,c,()=>.94);if(r.success){s=r.state;break;}}}
 const next=ageUpYear(s,c,()=>.94);
 console.error('year',s.age,s.credits,'→',next.age,next.credits,'pending',s.pendingEventId,s.pendingTurningPoint?.kind,s.pendingTransitionId);
 assert.equal(next.age,s.age+1);assert.ok(next.lastBudget.receipt);
 annual.push({age:next.age,opening:s.credits,closing:next.credits,lines:next.lastBudget.receipt.lines});
 s=next;
}
assert.ok(s.credits<0&&s.alive&&!s.prison,JSON.stringify({opening,annual}));
const r=spinYearlyGambit(s,()=>.01);
assert.ok(r.success);assert.equal(r.creditsDelta,0);assert.equal(r.stake,0);
const other=[];
for (const card of getAvailableExpansionPacks(s,c)){
 for (const choice of card.step.choices){
  if ((choice.costCredits??0)!==0)continue;const t=advanceExpansionPackStep(s,card.pack.id,choice.id,c);if(!t.success)continue;
  const expected=s.credits+(choice.effects.credits??0);
  if(t.state.credits!==expected)other.push({kind:'expansion',id:card.pack.id,choice:choice.id,expected,before:s.credits,after:t.state.credits,delta:choice.effects.credits??0});
 }
}
const prologue=getActiveEraPrologue(s,c);if(prologue){for(const choice of prologue.choices){if((choice.costCredits??0)!==0)continue;const t=resolveEraPrologueChoice(s,prologue.prologue.id,choice.id,c);if(t.success&&t.state.credits!==s.credits+(choice.immediate.credits??0))other.push({kind:'prologue',id:prologue.prologue.id,choice:choice.id,before:s.credits,after:t.state.credits,delta:choice.immediate.credits??0});}}
console.log(JSON.stringify({seed,opening,annual,other,spin:{before:s.credits,after:r.state.credits,delta:r.creditsDelta,stake:r.stake,apBefore:s.actionsRemaining,apAfter:r.state.actionsRemaining,year:s.currentYear,reported:r.message}},null,2));
assert.ok(r.state.credits!==s.credits,'actual regression no longer reproduced');
