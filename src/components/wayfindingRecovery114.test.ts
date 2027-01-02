import assert from 'node:assert/strict';
import test from 'node:test';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {useDirectory} from './wayfinding';
import type {QuickJumpDestination} from './DatapadQuickJumpModal';
import {buildCatalogForEra} from '../engine/testCatalog';
import {createCharacter} from '../engine/engine';
import {activeAssetBuybacks,assetBuybackQuote,issueAssetBuybackNotice} from '../engine/recoveryArcs';
import type {CharacterState as Life} from '../engine/types';
const c=buildCatalogForEra('clone_wars');
function recoveryRoute(s:Life){
 let route:QuickJumpDestination|undefined;
 function Probe(){route=useDirectory(s,c,false,()=>{},()=>{},()=>{}).find(x=>x.id==='jump-recovery');return null;}
 renderToStaticMarkup(createElement(Probe));return route!;
}
test('11.4 actual directory opens only an active encumbered title, including when unaffordable',()=>{
 const raw=createCharacter(c,{name:'Recovery directory',eraId:'clone_wars',speciesId:'human',factionId:'independent_civilian',homeworld:'Coruscant',startingAge:35},()=>.5);
 const s:Life={...raw,credits:1000000,galactic_heat:0,criminalRecord:0,factionRep:{...raw.factionRep,[raw.factionId]:50},ownedAssetIds:[c.life.assets.find(a=>a.price>0)!.id],pendingCourtMartial:null,lastingScars:[],outerRimAlias:null};
 assert.equal(recoveryRoute(s).locked,'No active recovery options');
 const issued=issueAssetBuybackNotice(s,c);assert.ok(issued.created);
 assert.equal(recoveryRoute(issued.state).locked,undefined);
 const poor={...issued.state,credits:0};assert.ok(assetBuybackQuote(poor,issued.created.id).lock);assert.equal(recoveryRoute(poor).locked,undefined);
 for(const bad of [{...issued.state,ownedAssetIds:[]},{...issued.state,currentYear:issued.created.deadlineYear+1},{...issued.state,id:'different-owner'}]){
  assert.equal(activeAssetBuybacks(bad).length,0);assert.equal(recoveryRoute(bad).locked,'No active recovery options');
 }
});
