// Confirmed 10.11 next-release audit seam: real local purchases must not
// execute after a paid boarding episode and before physical landing.
// Run against current source to report; optional --expect-fixed asserts guards.
import assert from 'node:assert/strict';
import {createCharacter,quoteCurrentVoyage} from '../src/engine/engine.ts';
import {buildCatalogForEra,makeSeededRng} from '../src/engine/testCatalog.ts';
import {boardQuotedVoyage} from '../src/engine/frontier/hyperspace.ts';
import {buyGalacticCommodity,sellGalacticCommodity,getGalacticMarketQuotes} from '../src/engine/galacticMarket.ts';
let clock=1711120000000;Date.now=()=>clock++;Math.random=makeSeededRng(122);
const c=buildCatalogForEra('clone_wars'),s={...createCharacter(c,{name:'QA pending cargo',eraId:'clone_wars',speciesId:'human',factionId:'independent_civilian',homeworld:'Coruscant',startingAge:30},makeSeededRng(122)),credits:30000.25,actionsRemaining:6};
const item=getGalacticMarketQuotes(s,c).find(q=>!q.def.illegal).def.id;
const held=buyGalacticCommodity(s,c,item,1);assert.ok(held.success);
const board=boardQuotedVoyage(held.state,quoteCurrentVoyage(held.state,'naboo',c).ticket,c,()=>0);assert.ok(board.success&&board.triggeredEncounter&&board.state.frontier.pendingTransit);
const buy=buyGalacticCommodity(board.state,c,item,1),sell=sellGalacticCommodity(board.state,c,item,1,()=>.99);
const smooth=boardQuotedVoyage(held.state,quoteCurrentVoyage(held.state,'naboo',c).ticket,c,()=>.99);assert.ok(smooth.success&&smooth.state.worldStory.pendingArrival);
const arrivalBuy=buyGalacticCommodity(smooth.state,c,item,1),arrivalSell=sellGalacticCommodity(smooth.state,c,item,1,()=>.99);
const result={item,boarded:true,encounter:true,origin:board.state.currentPlanetId,pendingDestination:board.state.frontier.pendingTransit.destinationPlanetId,buySuccess:buy.success,buyCashDelta:buy.state.credits-board.state.credits,sellSuccess:sell.success,sellCashDelta:sell.state.credits-board.state.credits,stillPending:!!buy.state.frontier.pendingTransit,arrivalBuy:arrivalBuy.success,arrivalSell:arrivalSell.success};
if(process.argv.includes('--expect-fixed'))for(const [before,r] of [[board.state,buy],[board.state,sell],[smooth.state,arrivalBuy],[smooth.state,arrivalSell]]){assert.equal(r.success,false);assert.equal(r.state,before);}
console.log(JSON.stringify(result));
