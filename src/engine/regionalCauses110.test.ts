import test from 'node:test';
import assert from 'node:assert/strict';
import {BASE_CATALOG} from './catalog';
import {buildCatalogForEra,makeSeededRng} from './testCatalog';
import {createCharacter,migrateCharacterState} from './engine';
import {lifePriorities} from './lifePriorities';
import {planetEconomy, opening} from './regions';
import {activeRegionalCause,regionalBlockade,regionalRoutePressureFactsAt} from './regionalCauses';
import {makeWorldCondition} from './livingGalaxy/world';
import {getGalacticMarketQuotes} from './galacticMarket';
import {computePlanetMarketDemand} from './localMarketDemand';
import {settlementView,tickSettlements} from './settlements';
import {stepAnnualGalacticCrises} from './galacticCrises';
import {recordRegionalCauses,regionalLedger,readRegionalLedger,forkRegionalLedger,inheritRegionalLedger} from './regionalLedger';
import {activateWorld} from './livingWorld';
import {act as pulseAct} from './galaxyPulse';
import type {CharacterState as Life,GameCatalog} from './types';

function fixture(c:GameCatalog,era='clone_wars'):Life{
 const x=createCharacter(c,{name:'Cause QA',eraId:era,speciesId:'human',factionId:'independent_civilian',homeworld:'Coruscant',startingAge:24},makeSeededRng(110));
 return {...x,id:'cause-'+era,currentPlanetId:'coruscant',birthPlanetId:'coruscant',world:undefined,livingGalaxy5:undefined,activeSieges:[],holoNetNews:[],chronicle:[],winds:undefined,settlements:undefined,divergenceEngine:undefined,sandboxRules:{...x.sandboxRules,instability:1,history:'adaptive'},currentJobId:null,credits:9999,actionsRemaining:5,pendingEventId:null,pendingTransitionId:null,pendingCareerMilestoneId:null,pendingTurningPoint:null,pendingPromotionOffer:null,galacticState:{...x.galacticState!,activeCrises:[],crisisHistory:[],lastCrisisYear:null,planetControlOverrides:{}}};
}
const condition=(s:Life,kind:Parameters<typeof makeWorldCondition>[2],planet='coruscant',era=s.eraId)=>makeWorldCondition(planet,planet,kind,s.currentYear,2,'galactic_republic','Republic','Actual typed fixture',era);
function withCondition(s:Life,kind:Parameters<typeof makeWorldCondition>[2],planet='coruscant',era=s.eraId):Life{return {...s,livingGalaxy5:{...s.livingGalaxy5!,worldConditions:{[planet]:condition(s,kind,planet,era)}}};}
test('All 15 eras: local typed supply, civic and recovery causes, stable no pressure, remote/wrong-era/future do not apply',()=>{
 for(const e of BASE_CATALOG.eras){
  const c=buildCatalogForEra(e.id),s=fixture(c,e.id);
  const base=planetEconomy(s,c,'coruscant');
  const stable=planetEconomy(withCondition(s,'stable'),c,'coruscant');assert.equal(stable.severity,0,e.id);assert.equal(stable.cause,undefined,e.id);
  const shortage=withCondition(s,'shortage'),q=planetEconomy(shortage,c,'coruscant');
  assert.equal(q.cause?.kind,'supply',e.id);assert.ok(q.cost>base.cost&&q.cargo>base.cargo,e.id);
  assert.equal(planetEconomy(shortage,c,'naboo').cause,undefined,e.id);
  const civic=planetEconomy(withCondition(s,'government_shift'),c,'coruscant');assert.equal(civic.cause?.kind,'civic',e.id);
  const recovery=planetEconomy(withCondition(s,'boom'),c,'coruscant');assert.equal(recovery.cause?.kind,'recovery',e.id);assert.equal(recovery.severity,0,e.id);assert.ok(recovery.cost<base.cost,e.id);
  assert.equal(planetEconomy(withCondition(s,'blockade','coruscant','wrong-era'),c,'coruscant').cause,undefined,e.id);
  const b=withCondition(s,'blockade');b.livingGalaxy5!.worldConditions.coruscant.startedYear=s.currentYear+1;
  assert.equal(regionalBlockade(b,'coruscant'),false,e.id);
 }
});
test('Headlines never change venue profit; exact local siege typed cause applies once and actual shortage drives legal cargo',()=>{
 const c=buildCatalogForEra('clone_wars'),s=fixture(c),p=c.planets.find(x=>x.id==='tatooine')!;
 const baseline=computePlanetMarketDemand(p,s,c);
 const news={id:'future',year:s.currentYear+1,eraId:'legacy_era',category:'economy' as const,bureau:'QA',planetId:'coruscant',planetName:'Coruscant',headline:'Blockade and famine',summary:'Private record'};
 const note={id:'private',year:s.currentYear,age:s.age,type:'life' as const,title:'A quiet evening',body:'A friend read a war novel.'};
 assert.deepEqual(computePlanetMarketDemand(p,{...s,holoNetNews:[news],chronicle:[note]},c),baseline);
 const actual=withCondition(s,'blockade',p.id),a=computePlanetMarketDemand(p,actual,c);
 assert.ok(a.venueMultipliers.corellian_drydock>baseline.venueMultipliers.corellian_drydock);
 assert.deepEqual(computePlanetMarketDemand(p,{...actual,holoNetNews:[{...news,eraId:s.eraId,year:s.currentYear,planetId:p.id}]},c),a);
 const cargo=(x:Life)=>getGalacticMarketQuotes(x,c).filter(r=>!r.def.illegal).map(r=>r.unitPrice);
 assert.ok(cargo(withCondition(s,'shortage')).some((v,i)=>v>cargo(s)[i]));
});
test('Typed actual blockade restricts community proposal, but stable condition does not erode local service',()=>{
 const c=buildCatalogForEra('clone_wars'),s=fixture(c),block=withCondition(s,'blockade');
 assert.ok(regionalBlockade(block));assert.ok(settlementView(block,c)!.choices.find(x=>x.ticket.action==='start')?.lock);
 const year=(x:Life)=>tickSettlements(x,{...x,currentYear:x.currentYear+1,age:x.age+1},c).settlements!.worlds.coruscant.metrics;
 assert.deepEqual(year(withCondition(s,'stable')),year(s));
});
test('Stable policy spawns no new crisis, historical mode expires prior crisis without border rewrite; expired or wrong-era source no blockage',()=>{
 const c=buildCatalogForEra('clone_wars'),s=fixture(c);
 const no=stepAnnualGalacticCrises({...s,sandboxRules:{...s.sandboxRules,instability:0}},c,s.currentYear+1,s.age+1,()=>.44);
 assert.equal(no.galacticState.activeCrises?.length,0);
 const active=stepAnnualGalacticCrises(s,c,s.currentYear+1,s.age+1,()=>.44).galacticState;
 assert.ok(active.activeCrises?.length);const event=active.activeCrises![0],planet=event.worldsAtStake[0].planetId;
 const fixed={...s,currentYear:event.startedYear+event.totalYears-1,galacticState:active,sandboxRules:{...s.sandboxRules,history:'fixed' as const}};
 const resolved=stepAnnualGalacticCrises(fixed,c,fixed.currentYear+1,fixed.age+1,()=>.44);
 assert.equal(resolved.galacticState.activeCrises?.length,0);assert.equal(resolved.galacticState.crisisHistory?.[0].outcomeType,'ceasefire');
 assert.deepEqual(resolved.galacticState.planetControlOverrides,active.planetControlOverrides);
 const stale={...fixed,currentYear:fixed.currentYear+10,galacticState:{...active,activeCrises:[{...event,category:'blockade' as const}]}};
 assert.equal(regionalBlockade(stale,planet),false);
 assert.equal(activeRegionalCause(stale,planet),undefined);
 const prior={...s,galacticState:{...active,activeCrises:[{...event,category:'blockade' as const,eraId:'old_republic',startedYear:s.currentYear-1}]}};
 assert.equal(regionalBlockade(prior,planet),false);
});
test('Authorized paid relief mitigates real local crisis while physical restriction persists; natural recovery cannot hide active war',()=>{
 const c=buildCatalogForEra('clone_wars'),base=fixture(c),s=activateWorld(base);
 const actual=withCondition(s,'blockade');
 const p={year:s.currentYear,era:s.eraId,pacts:[],profiles:{},reports:[],outbox:[],ports:[{id:'coruscant',kind:'Recovery' as const,until:s.currentYear+2,startedYear:s.currentYear,source:'natural-recovery'}]};
 const natural={...actual,world:{...actual.world!,pulse:p}};
 assert.equal(activeRegionalCause(natural,'coruscant')?.kind,'supply');
 const paid={...natural,world:{...natural.world!,pulse:{...p,relief:s.currentYear,ports:[{...p.ports[0],source:'player-relief'}]}}};
 assert.equal(activeRegionalCause(paid,'coruscant')?.kind,'recovery');assert.ok(regionalBlockade(paid,'coruscant'));
 assert.ok(planetEconomy(paid,c,'coruscant').cost<planetEconomy(natural,c,'coruscant').cost);
 assert.ok(lifePriorities(paid,c,key=>key==='local-world').some(x=>x.urgent && x.title.includes('limits travel')));
 const forged={...paid,world:{...paid.world!,pulse:{...paid.world!.pulse!,relief:undefined}}};
 assert.equal(activeRegionalCause(forged,'coruscant')?.kind,'supply');
});
test('Ledger records observed actual regional causes without changing resources, bounded and preserves source identities through reload/heir/fork',()=>{
 const c=buildCatalogForEra('clone_wars'),s=withCondition(fixture(c),'shortage'),after={...s,currentYear:s.currentYear+1,age:s.age+1};
 const n=recordRegionalCauses(s,after,c);assert.equal(n.credits,after.credits);assert.equal(n.actionsRemaining,after.actionsRemaining);
 const b=regionalLedger(n),r=b.records[0];assert.ok(r);assert.equal(r.cause.planet,'coruscant');assert.equal(r.originOwner,s.id);assert.ok(r.perspectives.includes('station'));assert.equal(b.throughYear,n.currentYear);
 assert.equal(recordRegionalCauses(s,n,c),n);assert.equal(recordRegionalCauses(s,{...after,id:'other'},c).regionalCauses,undefined);
 const restored=migrateCharacterState(JSON.parse(JSON.stringify(n)),false)!;
 assert.deepEqual(JSON.parse(JSON.stringify(restored.regionalCauses)),JSON.parse(JSON.stringify(n.regionalCauses)));
 const fork={...n,timeline:{id:'fork',name:'Fork',parent:n.id,source:'slot_1' as const,point:{kind:'Present' as const,key:'here',title:'Here',choice:'Continue',year:n.currentYear,age:n.age}}};
 const f=forkRegionalLedger(n,fork)!;assert.equal(f.route,'fork');assert.equal(f.records[0].originRoute,r.originRoute);
 const heir={...n,id:'heir',timeline:undefined};const inherited=inheritRegionalLedger(n,heir);assert.equal(inherited.regionalCauses!.owner,heir.id);assert.equal(inherited.regionalCauses!.records[0].originOwner,s.id);
 const malformed={...b,arbitrary:'x'.repeat(5000),records:[{...r,arbitrary:'y'.repeat(5000),cause:{...r.cause,unknown:'z'.repeat(5000)}}]};
 const safe=readRegionalLedger(malformed,n)!;assert.ok(!JSON.stringify(safe).includes('arbitrary'));assert.ok(!JSON.stringify(safe).includes('unknown'));
});

test('Legacy fixed-score challenge keeps the local pulse quote only, physical blockade remains factual and not remote',()=>{
 const c=buildCatalogForEra('clone_wars'),s=activateWorld(fixture(c));
 // Challenge challenge-specific condition wages/costs are settled by annualRates
 // at the actual site; the canonical quote retains its old pulse-only score path.
 const challenge={...withCondition(s,'blockade'),sandboxRules:{...s.sandboxRules,challenge:110}};
 assert.equal(planetEconomy(challenge,c,'coruscant').cause,undefined);
 assert.equal(regionalBlockade(challenge,'coruscant'),true);assert.equal(regionalBlockade(challenge,'naboo'),false);
 const pulse={year:s.currentYear,era:s.eraId,pacts:[],profiles:{},reports:[],outbox:[],ports:[{id:'coruscant',kind:'Famine' as const,startedYear:s.currentYear,until:s.currentYear+2}]};
 const local={...challenge,world:{...challenge.world!,pulse}};
 assert.equal(planetEconomy(local,c,'coruscant').cause?.source,'pulse');assert.ok(planetEconomy(local,c,'coruscant').cost>planetEconomy(local,c,'naboo').cost);
});

test('Actual paid relief records its exact personal debit/AP and one subsequent causal ledger reference',()=>{
 const c=buildCatalogForEra('clone_wars'),s=activateWorld(fixture(c)),p={year:s.currentYear,era:s.eraId,pacts:[],profiles:{},reports:[],outbox:[],ports:[{id:'coruscant',kind:'Famine' as const,until:s.currentYear+2,startedYear:s.currentYear}]};
 const local={...s,world:{...s.world!,pulse:p}};
 const aided=pulseAct(local,c,'aid/coruscant');assert.notEqual(aided,local);
 const paid=aided.world!.pulse!.interventionReceipts![0];assert.equal(paid.amount,aided.credits-local.credits);assert.equal(paid.amount,-320);assert.equal(paid.ap,local.actionsRemaining-aided.actionsRemaining);
 const n=recordRegionalCauses(aided,{...aided,age:aided.age+1,currentYear:aided.currentYear+1},c),effects=regionalLedger(n).effects.filter(e=>e.sourceId==='pulse-relief');
 assert.equal(effects.length,1);assert.equal(effects[0].amount,-320);assert.equal(effects[0].causeId,paid.causeId);assert.equal(n.credits,aided.credits);assert.equal(recordRegionalCauses(aided,n,c),n);
});


test('11.0 · One annual step from an actual hub across all 15 eras, without exporting a route closure', () => {
  for (const era of BASE_CATALOG.eras) {
    const c = buildCatalogForEra(era.id);
    const start = fixture(c, era.id);
    const blocked = withCondition({...start,winds:opening(start,c)}, 'blockade');
    const nearby = (s:Life) => planetEconomy(s,c,'corellia');
    assert.equal(nearby(blocked).cause,undefined,'no immediate propagation');
    const next = {...blocked,currentYear:start.currentYear+1,winds:{...blocked.winds!,year:start.currentYear+1}};
    const quote = nearby(next);
    const source = activeRegionalCause(next,'coruscant')!;
    assert.equal(quote.cause?.source,'region');
    assert.ok(quote.cause?.id.endsWith(source.id));
    assert.equal(quote.cause?.originPlanet,'coruscant');
    assert.equal(quote.cause?.originCauseId,source.id);
    assert.equal(quote.cause?.startedYear,start.currentYear+1);
    assert.equal(quote.cause?.endsYear,start.currentYear+2);
    assert.equal(regionalBlockade(next,'corellia'),false);
    assert.equal(regionalBlockade(next,'coruscant'),true);
    assert.ok(Math.abs(quote.cost - 5) < 1e-8, 'bounded cost pressure applied once');
    assert.equal(quote.business,-5);
    assert.ok(quote.cargo>0 && quote.cargo<=5 && quote.pay<0 && quote.pay>=-5);
    assert.deepEqual(planetEconomy(next,c,'coruscant'),planetEconomy({...next,winds:undefined},c,'coruscant'));
    assert.equal(planetEconomy(next,c,'naboo').cause,undefined);
    const falseHub = {...next.winds,regions:next.winds.regions.map(r=>r.port==='coruscant'?{...r,port:'alderaan'}:r)};
    assert.equal(nearby({...next,winds:falseHub}).cause,undefined);
    const own = withCondition(next,'shortage','corellia');
    const both = {...own,livingGalaxy5:{...own.livingGalaxy5!,worldConditions:{
      ...next.livingGalaxy5!.worldConditions,...own.livingGalaxy5!.worldConditions,
    }}};
    assert.deepEqual(nearby(both),nearby(own),'local quote takes precedence');
    const wrong = withCondition(start,'blockade','coruscant','wrong-era');
    assert.equal(nearby({...next,livingGalaxy5:wrong.livingGalaxy5}).cause,undefined);
    assert.equal(nearby({...next,winds:blocked.winds}).cause,undefined);
    assert.equal(nearby({...next,currentYear:start.currentYear+2,winds:{...next.winds,year:start.currentYear+2}}).cause,undefined);
    assert.equal(nearby({...next,sandboxRules:{...next.sandboxRules,instability:0}}).cause,undefined);
    assert.equal(nearby({...next,sandboxRules:{...next.sandboxRules,challenge:110}}).cause,undefined);
  }
});

test('11.0 · An ongoing upstream episode is factual even while local and inventory pressure mask the quote',()=>{
  const c=buildCatalogForEra('clone_wars'),start=fixture(c);
  const hub=makeWorldCondition('coruscant','Coruscant','blockade',start.currentYear,5,
    'galactic_republic','Republic','Documented hub disruption',start.eraId);
  const base:Life={...start,currentPlanetId:'corellia',winds:opening(start,c),
    livingGalaxy5:{...start.livingGalaxy5!,worldConditions:{coruscant:hub}}};
  const at=(s:Life,years:number,conditions:NonNullable<Life['livingGalaxy5']>['worldConditions']={coruscant:hub}):Life=>({
    ...s,currentYear:start.currentYear+years,age:start.age+years,
    winds:{...base.winds!,year:start.currentYear+years},
    livingGalaxy5:{...base.livingGalaxy5!,worldConditions:conditions},
  });
  const openingYear=at(base,1);
  const upstream=planetEconomy(openingYear,c,'corellia').cause!;
  assert.ok(upstream.originCauseId);
  const own=makeWorldCondition('corellia','Corellia','shortage',start.currentYear+2,1,
    'galactic_republic','Republic','Documented local shortage',start.eraId);
  const masked=at(openingYear,2,{coruscant:hub,corellia:own});
  assert.equal(planetEconomy(masked,c,'corellia').cause?.source,'condition');
  assert.equal(regionalRoutePressureFactsAt(masked,c,'corellia')[0]?.id,upstream.id);
  const observed=recordRegionalCauses(openingYear,masked,c);
  let row=regionalLedger(observed).records.find(r=>r.cause.id===upstream.id)!;
  assert.equal(row.observedThrough,masked.currentYear);
  assert.equal(row.lastSelectedYear,openingYear.currentYear);
  assert.equal(row.endedYear,undefined);
  assert.equal(row.cause.originPlanet,'coruscant');
  assert.equal(row.cause.originCauseId,upstream.originCauseId);
  const restored=migrateCharacterState(JSON.parse(JSON.stringify(observed)),false)!;
  assert.equal(regionalLedger(restored).records.find(r=>r.cause.id===upstream.id)?.cause.originCauseId,upstream.originCauseId);
  const forged=structuredClone(regionalLedger(observed));
  forged.records.find(r=>r.cause.id===upstream.id)!.cause.originPlanet='naboo';
  assert.ok(!readRegionalLedger(forged,observed)!.records.some(r=>r.cause.id===upstream.id));
  const resumed=recordRegionalCauses(observed,at(observed,3),c);
  row=regionalLedger(resumed).records.find(r=>r.cause.id===upstream.id)!;
  assert.equal(row.lastSelectedYear,resumed.currentYear);
  assert.equal(row.endedYear,undefined);
  assert.equal(regionalLedger(resumed).records.filter(r=>r.cause.id===upstream.id).length,1);
  const strongInventory=at(resumed,4);
  strongInventory.winds={...strongInventory.winds!,regions:strongInventory.winds!.regions.map(r=>r.name==='Core Worlds'?{...r,supply:15,jobs:10}:r)};
  assert.ok(planetEconomy(strongInventory,c,'corellia').cause?.id.startsWith('region/'));
  const strained=recordRegionalCauses(resumed,strongInventory,c);
  row=regionalLedger(strained).records.find(r=>r.cause.id===upstream.id)!;
  assert.equal(row.lastSelectedYear,resumed.currentYear);
  assert.equal(row.endedYear,undefined);
  const expired=recordRegionalCauses(strained,at(strained,5),c);
  row=regionalLedger(expired).records.find(r=>r.cause.id===upstream.id)!;
  assert.equal(row.endedYear,expired.currentYear);
  assert.deepEqual(regionalRoutePressureFactsAt(expired,c,'corellia'),[]);
});

test('11.0 · Concurrent hub episodes stay distinct but only one is economically selected',()=>{
  const c=buildCatalogForEra('clone_wars'),s=activateWorld(fixture(c));
  const hub=makeWorldCondition('coruscant','Coruscant','blockade',s.currentYear-1,6,
    'galactic_republic','Republic','Documented hub blockade',s.eraId);
  const pulse={year:s.currentYear,era:s.eraId,pacts:[],profiles:{},reports:[],outbox:[],
    ports:[{id:'coruscant',kind:'Blockade' as const,startedYear:s.currentYear-1,until:s.currentYear+2}]};
  const both:Life={...s,currentPlanetId:'corellia',winds:opening(s,c),
    world:{...s.world!,pulse},livingGalaxy5:{...s.livingGalaxy5!,worldConditions:{coruscant:hub}}};
  const upstream=regionalRoutePressureFactsAt(both,c,'corellia');
  assert.equal(upstream.length,2);
  assert.equal(new Set(upstream.map(x=>x.originCauseId)).size,2);
  const selected=planetEconomy(both,c,'corellia').cause!;
  assert.equal(upstream.filter(x=>x.id===selected.id).length,1);
  const after:Life={...both,currentYear:both.currentYear+1,age:both.age+1,
    winds:{...both.winds!,year:both.currentYear+1},
    activeSieges:[{id:'hub-siege-observation',planetId:'coruscant',planetName:'Coruscant',eraId:both.eraId,
      startedYear:both.currentYear+1,yearsActive:1,attackerFactionId:'cis',
      defenderFactionId:'galactic_republic',warfrontProgress:40,intensity:3,blockadeActive:true}]};
  assert.equal(planetEconomy(after,c,'corellia').cause,undefined,'Siege is already represented by inventory');
  assert.equal(regionalRoutePressureFactsAt(after,c,'corellia').length,2);
  const book=regionalLedger(recordRegionalCauses(both,after,c));
  const rows=book.records.filter(r=>r.cause.planet==='corellia'&&r.cause.originPlanet==='coruscant');
  assert.equal(rows.length,2);
  assert.ok(rows.every(r=>r.endedYear===undefined&&r.observedThrough===after.currentYear));
  assert.equal(rows.filter(r=>r.lastSelectedYear===both.currentYear).length,1);
});
