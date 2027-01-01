import test from 'node:test';import assert from 'node:assert/strict';
import {buildCatalogForEra,makeSeededRng} from './testCatalog';
import {createCharacter} from './engine';
import {recruitLivingCompanion,quoteLivingCompanionQuest,resolveLivingCompanionQuest} from './livingCompanions';
import {computeTabBadges} from './navigation/badges';
import {computePrioritySuggestions} from './navigation/priorities';
import type {CharacterState as Life} from './types';
const c=buildCatalogForEra('clone_wars');
const badge=(s:Life)=>computeTabBadges(s,c).self.items.some(x=>/companion quest.*ready/i.test(x.text));
test('actual recruited companion notice uses legal stage and affordable choices from resolver',()=>{
 const b=createCharacter(c,{name:'Companion QA',eraId:'clone_wars',speciesId:'human',factionId:'galactic_republic',startingAge:28,sandboxRules:{startingCreditsOverride:100000}},makeSeededRng(30));
 const hire=recruitLivingCompanion(b,'comp_clone_vet');assert.ok(hire.success,hire.message);
 const id='comp_clone_vet',base=hire.state;assert.equal(quoteLivingCompanionQuest(base,id,1).ready,false);assert.equal(badge(base),false);
 const fixture=(loyalty:number,credits:number):Life=>({...base,credits,livingCompanions:{...base.livingCompanions!,roster:base.livingCompanions!.roster.map(r=>r.companionId===id?{...r,loyalty}:r)}});
 for(const loyalty of [29,30,39]){
  const s=fixture(loyalty,100000);assert.equal(quoteLivingCompanionQuest(s,id,1).ready,false);assert.equal(badge(s),false);assert.equal(computePrioritySuggestions(s,c).some(x=>x.id==='companion_quest_ready'),false);
 }
 const poor=fixture(40,3999),pq=quoteLivingCompanionQuest(poor,id,1);assert.equal(pq.unlocked,true);assert.equal(pq.ready,false);assert.equal(badge(poor),false);
 assert.ok(pq.choices.every(x=>!x.affordable));assert.equal(resolveLivingCompanionQuest(poor,id,1,pq.choices[0].id).state,poor);
 const ready=fixture(40,4000),q=quoteLivingCompanionQuest(ready,id,1);assert.equal(q.ready,true);assert.equal(badge(ready),true);
 const chosen=q.choices.find(x=>x.affordable);assert.ok(chosen);const done=resolveLivingCompanionQuest(ready,id,1,chosen.id);assert.ok(done.success,done.message);assert.equal(done.state.credits,ready.credits+chosen.creditsDelta);assert.equal(quoteLivingCompanionQuest(done.state,id,1).ready,false);
 const next=(loyalty:number):Life=>({...done.state,credits:100000,livingCompanions:{...done.state.livingCompanions!,roster:done.state.livingCompanions!.roster.map(r=>r.companionId===id?{...r,loyalty}:r)}});
 for(const loyalty of [64,65,69]){const s=next(loyalty);assert.equal(quoteLivingCompanionQuest(s,id,2).ready,false);assert.equal(badge(s),false);}
 const second=next(70);assert.equal(quoteLivingCompanionQuest(second,id,2).ready,true);assert.equal(badge(second),true);
});
