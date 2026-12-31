import test from 'node:test';
import assert from 'node:assert/strict';
import {createCharacter,quoteCurrentVoyage} from './engine';
import {buildCatalogForEra,makeSeededRng} from './testCatalog';
import {boardQuotedVoyage} from './frontier/hyperspace';
import {buyGalacticCommodity,sellGalacticCommodity,getGalacticMarketQuotes} from './galacticMarket';
test('actual pending passage or arrival cannot trade physical cargo; quotes remain read-only',()=>{
 const c=buildCatalogForEra('clone_wars');
 const s={...createCharacter(c,{name:'QA pending cargo',eraId:'clone_wars',speciesId:'human',factionId:'independent_civilian',homeworld:'Coruscant',startingAge:30},makeSeededRng(122)),credits:30000.25,actionsRemaining:6};
 const item=getGalacticMarketQuotes(s,c).find(q=>!q.def.illegal)!.def.id;
 const held=buyGalacticCommodity(s,c,item,1);assert.ok(held.success);
 const ticket=quoteCurrentVoyage(held.state,'naboo',c).ticket;assert.ok(ticket);
 const board=boardQuotedVoyage(held.state,ticket,c,()=>0);assert.ok(board.success&&board.triggeredEncounter&&board.state.frontier?.pendingTransit);
 const smooth=boardQuotedVoyage(held.state,ticket,c,()=>.99);assert.ok(smooth.success&&smooth.state.worldStory?.pendingArrival);
 for(const pending of [board.state,smooth.state]){
  const snapshot=JSON.stringify(pending);
  assert.ok(getGalacticMarketQuotes(pending,c).length>0);
  assert.equal(JSON.stringify(pending),snapshot,'reading quotes does not change cargo or cash');
  const buy=buyGalacticCommodity(pending,c,item,1),sell=sellGalacticCommodity(pending,c,item,1);
  assert.equal(buy.success,false);assert.equal(buy.state,pending);
  assert.equal(sell.success,false);assert.equal(sell.state,pending);assert.equal(sell.profit,0);
 }
 const sold=sellGalacticCommodity(held.state,c,item,1);assert.ok(sold.success,'normal local trading remains available');
});
