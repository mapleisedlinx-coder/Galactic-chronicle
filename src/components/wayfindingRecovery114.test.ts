import assert from 'node:assert/strict';
import test from 'node:test';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {useDirectory,revealSection,cancelActiveReveal} from './wayfinding';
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

test('Unity actual directory callback rechecks a same-life navigation lease; optional Living Galaxy is review-only',()=>{
 const created=createCharacter(c,{name:'Directory lease',eraId:'clone_wars',speciesId:'human',factionId:'independent_civilian',homeworld:'Coruscant',startingAge:35},()=>.45);
 const s:Life={...created,world:undefined};
 let lease=true,entries:QuickJumpDestination[]=[];const visits:string[]=[];const selections:string[]=[];
 function Probe(){entries=useDirectory(s,c,false,id=>selections.push(id),(tab,view,_title,anchor)=>visits.push([tab,view,anchor].join('/')),()=>{},true,()=>lease);return null;}
 renderToStaticMarkup(createElement(Probe));
 const optional=entries.find(x=>x.id==='jump-world')!;assert.equal(optional.readiness?.status,'review');assert.equal(optional.locked,undefined);
 assert.equal(s.world,undefined);optional.action();assert.deepEqual(visits,['self/adventures/living-galaxy']);assert.deepEqual(selections,[]);assert.equal(s.world,undefined);
 lease=false;optional.action();assert.equal(visits.length,1);assert.equal(selections.length,0);
 const locked=entries.find(x=>x.id==='jump-tribunal')!;assert.equal(locked.readiness?.status,'absent');lease=true;locked.action();assert.equal(visits.length,1);
});


test('Unity in-flight DOM observation cancels before a late focus or launcher when the current lease is revoked',()=>{
 let lease=true,notify=()=>{},frame:FrameRequestCallback|undefined,disconnected=0,cleared=0;
 const statuses:string[]=[];const restore=new Map<string,PropertyDescriptor|undefined>();
 const replace=(key:string,value:unknown)=>{restore.set(key,Object.getOwnPropertyDescriptor(globalThis,key));Object.defineProperty(globalThis,key,{configurable:true,writable:true,value});};
 try{
  replace('document',{body:{},getElementById(){throw Error('Revoked route attempted DOM access');}});
  replace('MutationObserver',class {constructor(cb:()=>void){notify=cb;}observe(){}disconnect(){disconnected++;}});
  replace('requestAnimationFrame',(cb:FrameRequestCallback)=>{frame=cb;return 13;});
  replace('cancelAnimationFrame',(_id:number)=>{frame=undefined;});
  replace('window',{setTimeout:()=>19,clearTimeout:()=>{cleared++;}});
  revealSection('living-galaxy',true,()=>{throw Error('Cancelled route reported unavailable');},{isCurrent:()=>lease,onStatus:v=>statuses.push(v)});
  assert.deepEqual(statuses,['loading']);assert.ok(frame);
  const queued=frame!;lease=false;notify(); // same owner/year, actual lease revoked while awaiting lazy mount
  assert.deepEqual(statuses,['loading','cancelled']);assert.equal(disconnected,1);assert.equal(cleared,1);assert.equal(frame,undefined);
  queued(0);assert.deepEqual(statuses,['loading','cancelled']); // even a stale queued callback cannot touch DOM
 }finally{cancelActiveReveal();for(const [key,descriptor] of restore){if(descriptor)Object.defineProperty(globalThis,key,descriptor);else Reflect.deleteProperty(globalThis,key);}}
});
