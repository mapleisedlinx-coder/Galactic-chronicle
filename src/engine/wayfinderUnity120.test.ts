import test from 'node:test';
import assert from 'node:assert/strict';
import {buildCatalogForEra,makeSeededRng} from './testCatalog';
import {createCharacter} from './engine';
import {buildReplayLaunchOptions} from './replay/setup';
import {withFixtureCurrentAppointment} from '../testing/careerProofFixture';
import {abdicateSovereignScenario,sovereignExitQuote} from './sovereignScenario/exit';
import {resolveDirectoryRoute} from './wayfinderReadiness';
import {routes,directoryRouteScope,canNavigateDirectory} from './wayfinder';
import {resolveNavigationTarget,getUnlockedPathOperations} from './subTabNavigation';
import type {CharacterState} from './types';
const route=(key:string)=>routes.find(r=>r[0]===key)!;

test('Unity directory distinguishes actual direct/earned rulers, an archived office and absent authority',()=>{
 for(const [mode,era] of [['sovereign_emperor','reign_of_empire'],['sovereign_chancellor','new_republic']] as const){
  const c=buildCatalogForEra(era),s=createCharacter(c,buildReplayLaunchOptions(mode,12001,'standard','Ruler',{situation:'established'})!,makeSeededRng(12001));
  assert.equal(s.highestRankTier,1);
  for(const key of ['apex','command']){const r=resolveDirectoryRoute(s,c,route(key));assert.equal(r.readiness.status,'ready');assert.equal(r.tab,'path');assert.equal(r.anchor,'sovereign-command-room');}
  assert.ok(getUnlockedPathOperations(s,c,false).includes('supremacy'));
  const remote={...s,currentPlanetId:'naboo'};assert.notEqual(resolveDirectoryRoute(remote,c,route('apex')).readiness.status,'ready');
  const q=sovereignExitQuote(s,c)!;assert.ok(q&&!q.reason);const ended=abdicateSovereignScenario(s,c,q.ticket);assert.ok(ended.success,ended.message);
  const archive=resolveDirectoryRoute(ended.state,c,route('command'));assert.equal(archive.readiness.status,'review');assert.equal(archive.tab,'self');assert.equal(archive.anchor,'sovereign-archive-panel');
 }
 const c=buildCatalogForEra('clone_wars'),job=c.jobs.find(j=>j.id==='cw_rep_supreme_chancellor_t15')!;
 const base=createCharacter(c,{name:'Officeholder',speciesId:'human',eraId:'clone_wars',startingAge:30,homeworld:'Coruscant',factionId:job.faction},()=>.45);
 const raw={...base,age:45,currentJobId:job.id,highestRankTier:15,credits:2e6};
 assert.notEqual(resolveDirectoryRoute(raw,c,route('apex')).readiness.status,'ready');
 const s:CharacterState=withFixtureCurrentAppointment(raw,c);assert.equal(resolveDirectoryRoute(s,c,route('apex')).readiness.status,'ready');
});

test('Unity route scope invalidates a new slot, life, year, era or timeline; ordinary cash does not change navigation identity',()=>{
 const c=buildCatalogForEra('clone_wars'),s=createCharacter(c,{name:'Wayfinder',speciesId:'human',eraId:'clone_wars',startingAge:30,homeworld:'Coruscant',factionId:'independent_civilian'},()=>.45);
 const k=directoryRouteScope(s,'slot-1');assert.equal(directoryRouteScope({...s},'slot-1'),k);
 for(const changed of [{...s,id:'another'},{...s,eraId:'new_republic'},{...s,currentYear:s.currentYear+1},{...s,timeline:{...s.timeline!,id:'other-timeline'}}])assert.notEqual(directoryRouteScope(changed,'slot-1'),k);
 assert.notEqual(directoryRouteScope(s,'slot-2'),k);assert.notEqual(directoryRouteScope(null,'slot-1'),k);
 assert.deepEqual(resolveNavigationTarget('chronicle','play',s,false),{tab:'self',view:'adventures'});
 assert.equal(resolveNavigationTarget('life','shop',s,false).tab,'assets');
 assert.equal(resolveDirectoryRoute(s,c,route('role'),false,false).readiness.status,'loading');
 assert.equal(resolveDirectoryRoute(s,c,route('tribunal')).readiness.status,'absent');
 const youth={...s,age:8,forceSensitive:false};assert.equal(resolveDirectoryRoute(youth,c,route('powers')).readiness.status,'locked');
 assert.equal(canNavigateDirectory('review'),true);assert.equal(canNavigateDirectory('loading'),false);assert.equal(canNavigateDirectory('absent'),false);
});
