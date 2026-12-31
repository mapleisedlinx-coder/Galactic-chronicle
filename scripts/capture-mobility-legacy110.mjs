// Reproduce the genuine pre-10.11 input fixtures on published 10.10 tree f1106604.
// Do not run to replace historical fixtures after changing the mobility engine.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createCharacter,getTravelCost} from '../src/engine/engine.ts';
import {buildCatalogForEra,makeSeededRng} from '../src/engine/testCatalog.ts';
import {initiateHyperspaceVoyage} from '../src/engine/frontier/hyperspace.ts';
import {ensureFrontierState} from '../src/engine/frontier/state.ts';
import {buyOrLeaseProperty,REAL_ESTATE_LISTINGS} from '../src/engine/realEstateHousehold.ts';
import {adoptFoundling} from '../src/engine/dynasty/parenthood.ts';
let clock=1711113000000;Date.now=()=>clock++;Math.random=makeSeededRng(111301);
const c=buildCatalogForEra('clone_wars'),b=createCharacter(c,{name:'Legacy mobility QA',eraId:'clone_wars',speciesId:'human',factionId:'independent_civilian',homeworld:'Coruscant',startingAge:25,sandboxRules:{difficulty:'standard'}},makeSeededRng(111302));
const base={...b,credits:200000.25,peakCredits:200000.25,actionsRemaining:6};
const deed=buyOrLeaseProperty(base,REAL_ESTATE_LISTINGS[0].id,'owned');assert.ok(deed.success);
const child=adoptFoundling(deed.state,c,undefined,makeSeededRng(111303));assert.ok(child.success);
const from=base.currentPlanetId,destination='naboo',route=ensureFrontierState(base).selectedRouteId,fare=getTravelCost(base,destination,c);
const arrival=initiateHyperspaceVoyage(base,destination,fare,route,c,()=>.99);assert.ok(arrival.success&&!arrival.triggeredEncounter&&arrival.state.worldStory.pendingArrival);
const transit=initiateHyperspaceVoyage(base,destination,fare,route,c,()=>0);assert.ok(transit.success&&transit.triggeredEncounter&&transit.state.frontier.pendingTransit);
const packageData={sourceTree:'f110660462c935a6c08c12796405c49383aeb187',sourceVersion:'10.10',from,destination,route,baseFare:fare,arrivalPaid:base.credits-arrival.state.credits,transitPaid:base.credits-transit.state.credits,arrival:arrival.state,transit:transit.state,deedAndChild:child.state};
fs.writeFileSync('scripts/fixtures/mobility-legacy110.json',JSON.stringify(packageData)+'\n');
console.log(JSON.stringify({arrivalPaid:packageData.arrivalPaid,transitPaid:packageData.transitPaid,deed:child.state.realEstate.properties[0].id,child:child.child.id,bytes:fs.statSync('scripts/fixtures/mobility-legacy110.json').size}));
