import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { BASE_CATALOG } from './catalog';
import { ageUpYear, continueAsChild, createCharacter, getAnnualEconomyBreakdown, getEffectiveAnnualHousingCost,
  getQuickTravelSummary, migrateCharacterState } from './engine';
import { album, fieldRank, horizonPriority, landmark, readHorizons, underBlockade } from './horizonAtlas';
import { explore, fieldGuide, type FieldAction } from './horizons';
import { getGalacticMarketQuotes } from './galacticMarket';
import { activeRegionalCause } from './regionalCauses';
import { resumeFocus } from './reimagined';
import { lifePriorities } from './lifePriorities';
import { buildTodayPriorityDeck } from './todayDeck';
import type { CharacterState as Life, GameCatalog } from './types';
import sites from '../data/horizons.json';

const c: GameCatalog={...BASE_CATALOG,planets:JSON.parse(readFileSync('public/data/planets.json','utf8'))};
function start(id='taris'):Life {
  const s=createCharacter(c,{name:'Asha Lake',startingAge:42,startingYear:-22,homeworld:'Corellia',
    speciesId:'human',eraId:'clone_wars',factionId:'independent_civilian'},()=>0.5);
  return {...s,currentPlanetId:id,credits:20000,actionsRemaining:5,housingTierId:'sector_apartment',
    stats:{...s.stats,morale:50,health:100}};
}
const year=(s:Life):Life=>({...s,currentYear:s.currentYear+1,age:s.age+1,actionsRemaining:5});
const load=(s:Life)=>migrateCharacterState(JSON.parse(JSON.stringify(s)))!;
const act=(s:Life,action:FieldAction,roll=0)=>explore(s,c,{planet:s.currentPlanetId,year:s.currentYear,action},()=>roll);

test('all 178 worlds have a distinct playable landmark and discovery with a matching controller',()=>{
  const s=start();
  assert.equal(c.planets.length,178);
  assert.deepEqual(Object.keys(sites).sort(),c.planets.map(p=>p.id).sort());
  const places=new Set(),finds=new Set(),zones=new Set();
  const routes=getQuickTravelSummary(s,c).entries;
  for(const {planet,controllerId} of routes) {
    const life={...s,currentPlanetId:planet.id};
    const g=fieldGuide(life,c)!;
    places.add(g.site.place); finds.add(g.site.find); zones.add(g.site.zone);
    assert.equal(g.controller,controllerId);
    assert.ok(g.site.ending && g.site.clue && g.site.custom && g.site.job);
    assert.ok(g.chance>=30 && g.chance<=95);
    const next=act(life,'survey');
    assert.equal(next.horizons?.pages[planet.id].found,life.currentYear);
    assert.equal(next.actionsRemaining,life.actionsRemaining-1);
    assert.equal(horizonPriority(year(next))?.title,'Return to '+g.site.place);
  }
  assert.deepEqual([places.size,finds.size,zones.size],[178,178,12]);
  assert.equal(s.horizons,undefined);
});

test('guides guarantee safe passage and solo setbacks give a guaranteed retry next year',()=>{
  const s=start();
  const guided=act(s,'meet');
  assert.equal(fieldGuide(guided,c)!.chance,100);
  assert.equal(act(guided,'meet'),guided);
  const passed=act(guided,'survey',0.999);
  assert.equal(album(passed.horizons).size,1);
  assert.equal(act(passed,'survey'),passed);
  const failed=act(s,'survey',0.999);
  assert.equal(failed.stats.morale,46);
  assert.equal(act(failed,'survey'),failed);
  assert.equal(album(failed.horizons).size,0);
  const next=year(load(failed));
  assert.equal(fieldGuide(next,c)!.chance,100);
  assert.equal(album(act(next,'survey',0.999).horizons).size,1);
});

test('a discovery returns only on the correct world and only once, including year zero',()=>{
  const first=act({...start(),currentYear:0},'survey');
  assert.equal(act(first,'sold'),first);
  assert.equal(act(first,'public'),first);
  const restored=year(load(first));
  assert.ok(restored.livingGalaxy5?.activeBeat);
  assert.equal(resumeFocus(restored)?.key,'living-galaxy');
  const next={...restored,livingGalaxy5:{...restored.livingGalaxy5!,activeBeat:null}};
  const away={...next,currentPlanetId:'hoth'};
  assert.equal(horizonPriority(away),undefined);
  assert.equal(act(away,'sold'),away);
  assert.equal(resumeFocus(next)?.key,'horizons');
  assert.ok(lifePriorities(next,c).some(v=>v.key==='horizons'));
  assert.ok(buildTodayPriorityDeck(next,c).cards.some(v=>v.target.routeKey==='horizons'));
  const sale=act(next,'sold');
  assert.ok(sale.credits>next.credits);
  assert.equal(fieldGuide(sale,c)!.standing,fieldGuide(next,c)!.standing-8);
  const saved=load(sale);
  assert.equal(act(saved,'sold'),saved);
  assert.equal(act(saved,'public'),saved);
  assert.equal(horizonPriority(saved),undefined);
});

test('local exhibits lower real apartment rent and raise local wages only on that world',()=>{
  const old=year(act(start(),'survey'));
  const s=load(act(old,'public'));
  const control={...s,horizons:undefined};
  const discount=getEffectiveAnnualHousingCost(control).effectiveCost-getEffectiveAnnualHousingCost(s).effectiveCost;
  assert.equal(discount,210);
  assert.equal(getAnnualEconomyBreakdown(s,c,true).net-getAnnualEconomyBreakdown(control,c,true).net,discount);
  assert.equal(ageUpYear(s,c,()=>0.81).credits-ageUpYear(control,c,()=>0.81).credits,discount);
  const travel={...s,currentPlanetId:'kessel'};
  assert.equal(getEffectiveAnnualHousingCost(travel).effectiveCost,getEffectiveAnnualHousingCost({...travel,horizons:undefined}).effectiveCost);
  const job=act(s,'work');
  assert.ok(job.credits>act(control,'work').credits);
  assert.equal(act(job,'work'),job);
});

test('a local blockade changes relief work, survey risk and legal prices without charging the premium twice',()=>{
  const s=start();
  const crisis:Life={...s,activeSieges:[{id:'qa-horizon-siege',planetId:'taris',planetName:'Taris',eraId:s.eraId,startedYear:s.currentYear,yearsActive:1,attackerFactionId:'cis_separatists',defenderFactionId:'galactic_republic',warfrontProgress:40,intensity:3,blockadeActive:true}]};
  assert.ok(underBlockade(crisis));
  assert.equal(underBlockade(crisis,'hoth'),false);
  assert.ok(act(crisis,'work').credits>act(s,'work').credits);
  assert.ok(fieldGuide(crisis,c)!.chance<fieldGuide(s,c)!.chance);
  const normal=getGalacticMarketQuotes(s,c);
  const blocked=getGalacticMarketQuotes(crisis,c);
  assert.ok(blocked.some((v,i)=>!v.def.illegal && v.unitPrice>normal[i].unitPrice));
  blocked.forEach((v,i)=>{if(v.def.illegal) assert.equal(v.unitPrice,normal[i].unitPrice);});
  const pulse={...s.world,pulse:{year:s.currentYear,era:s.eraId,ports:[{id:'taris',kind:'Blockade',startedYear:s.currentYear,until:s.currentYear+2}],pacts:[],profiles:{},outbox:[],reports:[]}} as Life['world'];
  const pulseOnly={...s,world:pulse},both={...crisis,world:pulse};
  assert.equal(activeRegionalCause(pulseOnly,'taris')?.source,'pulse');
  assert.equal(activeRegionalCause(both,'taris')?.source,'siege');
  assert.ok(getGalacticMarketQuotes(pulseOnly,c).some((v,i)=>!v.def.illegal&&v.unitPrice>normal[i].unitPrice));
  assert.deepEqual(getGalacticMarketQuotes(both,c),blocked,'Only the strongest actual incident applies; no duplicate premium');
});

test('festival access is free and a new controller is reflected without moving borders',()=>{
  const s=start('coruscant');
  s.currentYear=-222;
  s.galacticState={...s.galacticState!,planetControlOverrides:{coruscant:'rebel_alliance'}};
  const g=fieldGuide(s,c)!;
  assert.ok(g.festival);
  assert.equal(g.controller,'rebel_alliance');
  const v=act(s,'meet');
  assert.equal(v.credits,s.credits);
  assert.equal(v.worldStory?.worldRecords.coruscant.lastSeenControllerId,'rebel_alliance');
  assert.deepEqual(v.galacticState,s.galacticState);
});

test('pending events, detention, transit, age, insufficient funds and stale requests cannot bypass the gates',()=>{
  const s=start();
  for(const patch of [{actionsRemaining:0},{age:15},{alive:false},{prison:{}},{pendingEventId:'open'},{frontier:{pendingTransit:{}}}]) {
    const locked={...s,...patch} as Life;
    assert.equal(act(locked,'work'),locked);
  }
  const broke={...s,credits:0};
  if(!fieldGuide(broke,c)!.festival) assert.equal(act(broke,'meet'),broke);
  for(const ticket of [{year:s.currentYear,planet:'hoth'},{year:41,planet:'taris'}])
    assert.equal(explore(s,c,{...ticket,action:'work'}),s);
});

test('a dynasty keeps landscape perks and finds, while local privileges and decisions stay personal',()=>{
  let s=start();
  const seen=new Set();
  for(const p of c.planets) {
    const zone=landmark(p.id)!.zone;
    if(seen.has(zone)) continue;
    seen.add(zone);
    s=act({...year(s),currentPlanetId:p.id},'survey');
  }
  assert.equal(fieldRank(s.horizons).payBonus,10);
  s=act(year(s),'public');
  s.relationships=[{id:'ara',name:'Ara Lake',role:'Child',isChild:true,affinity:80,age:21,species:'Human',alive:true}];
  const result=continueAsChild(s,'ara',c,()=>0.52);
  assert.ok(result.success,result.message);
  const heir=load(result.state);
  assert.equal(album(heir.horizons).size,12);
  assert.equal(fieldRank(heir.horizons).guideFee,0);
  assert.deepEqual(heir.horizons?.pages,{});
  assert.equal(horizonPriority(heir),undefined);
});

test('malformed notes cannot grant phantom discoveries or discounts and history stays bounded',()=>{
  const h=readHorizons({inherited:['constructor','fake','taris','taris'],log:[],
    pages:{hoth:{choice:'public'},kessel:{found:20,attempt:20,choice:'public',settled:19}}})!;
  assert.deepEqual(h.inherited,['taris']);
  assert.equal(h.pages.hoth.choice,undefined);
  assert.equal(h.pages.kessel.choice,undefined);
  assert.equal(landmark('constructor'),undefined);
  let life=load(start());
  assert.equal(life.horizons,undefined);
  for(let i=0;i<44;i++) life=year(act(life,'work'));
  assert.equal(life.horizons?.log.length,36);
  assert.equal(Object.keys(life.horizons!.pages).length,1);
});
