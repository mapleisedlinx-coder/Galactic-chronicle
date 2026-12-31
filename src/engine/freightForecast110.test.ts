import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createCharacter,ageUpYear,getAnnualEconomyBreakdown} from './engine';
import {buildCatalogForEra} from './testCatalog';
import {opening} from './regions';
import {advanceWinds,dispatch} from './freight';
import {makeWorldCondition} from './livingGalaxy/world';
import {receiptTotal,creditPrecision} from './annualReceipt';
import type {CharacterState as Life} from './types';
const c=buildCatalogForEra('old_republic');
function calm():Life{
 const s=createCharacter(c,{name:'Freight forecast QA',speciesId:'human',eraId:'old_republic',homeworld:'Coruscant',startingAge:28,factionId:'independent_civilian',livingGalaxy:true,sandboxRules:{instability:0}},()=>.44);
 return {...s,alive:true,credits:100000.25,actionsRemaining:8,winds:opening(s,c),activeSieges:[],pendingEventId:null,pendingTransitionId:null,pendingCareerMilestoneId:null,pendingPromotionOffer:null,livingGalaxy5:{...s.livingGalaxy5!,worldConditions:{}},galacticState:{...s.galacticState!,activeCrises:[]}};
}
const quote=(s:Life)=>getAnnualEconomyBreakdown(s,c,true);
const step=(s:Life)=>advanceWinds(s,{...s,currentYear:s.currentYear+1,age:s.age+1},c);
test('fixed dispatch gross proceeds forecast only for actual owned due manifest, no forged/future payout',()=>{
 const start=calm(),s=dispatch(start,c,'tatooine','bacta_vials','fixed');
 const m=s.winds!.manifest!;assert.ok(m&&m.owner===s.id);
 assert.equal(quote(start).freight,0);
 assert.equal(quote(s).freightStatus?.state,'expected');
 assert.equal(quote(s).freight,m.quote);
 assert.equal(quote(s).receipt.lines.find(v=>v.sourceId==='freight')?.amount,m.quote);
 for(const manifest of [{...m,owner:'foreign-life'},{...m,route:'foreign-route'},{...m,year:s.currentYear+3},{...m,id:'forged'}, {...m,quote:Infinity}]){
   const bad={...s,winds:{...s.winds!,manifest}};
   assert.equal(quote(bad).freight,0);
   assert.equal(quote(bad).freightStatus?.state,'unavailable');
   assert.equal(quote(bad).receipt.lines.some(v=>v.sourceId==='freight'),false);
   assert.equal(step(bad).credits,bad.credits);
 }
 const actual=ageUpYear(s,c,()=>.45);
 assert.equal(actual.lastBudget?.receipt?.lines.find(v=>v.sourceId==='freight')?.amount,m.quote);
 assert.equal(creditPrecision(actual.lastBudget!.receipt!.closingCredits-actual.lastBudget!.receipt!.openingCredits),receiptTotal(actual.lastBudget!.receipt!.lines));
 assert.equal(quote(actual).freight,0);
});
test('actual origin or destination blockade means no forecast or payout; reopening settles exactly once',()=>{
 const s=dispatch(calm(),c,'tatooine','bacta_vials','fixed'),m=s.winds!.manifest!;
 for(const site of [m.from,m.to]){
   const blocked={...s,livingGalaxy5:{...s.livingGalaxy5!,worldConditions:{[site]:makeWorldCondition(site,site,'blockade',s.currentYear,3,'old_republic','Old Republic','forecast QA')}}};
   const preview=quote(blocked);
   assert.equal(preview.freight,0);assert.equal(preview.freightStatus?.state,'held');
   assert.equal(preview.receipt.lines.some(v=>v.sourceId==='freight'),false);
   const actual=ageUpYear(blocked,c,()=>.45);
   assert.equal(actual.lastBudget?.receipt?.lines.some(v=>v.sourceId==='freight'),false);
   assert.equal(actual.winds!.manifest?.id,m.id);
   const waited=step(blocked);assert.equal(waited.credits,blocked.credits);assert.equal(waited.winds!.completed,s.winds!.completed);
   assert.equal(waited.winds!.manifest?.id,m.id);
   assert.equal(quote(waited).freight,0);
   const open={...waited,livingGalaxy5:{...waited.livingGalaxy5!,worldConditions:{}}};
   assert.equal(quote(open).freight,m.quote);
   const delivered=step(open);
   assert.equal(delivered.credits-open.credits,m.quote);
   assert.equal(delivered.winds!.completed,s.winds!.completed+1);
   assert.equal(quote(delivered).freight,0);
   assert.equal(step(delivered).credits,delivered.credits);
 }
});
