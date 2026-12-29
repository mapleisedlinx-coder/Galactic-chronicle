import test from 'node:test';
import assert from 'node:assert/strict';
import { BASE_CATALOG } from './catalog';
import { buildCatalogForEra,makeSeededRng } from './testCatalog';
import { createCharacter,checkJobEligibility,createJobEligibilityChecker,buildJobRequirementChecklist,
  getTravelCost,quoteCurrentVoyage,getVoyageMapSummary } from './engine';
import { buyGalacticCommodity,sellGalacticCommodity,getGalacticMarketQuotes } from './galacticMarket';
import { buyMarketAsset,sellMarketAsset } from './simulation/markets';
import { buyTradeCargo,sellTradeCargo } from './sandbox/trade';
import { ensureFrontierState,initiateHyperspaceVoyage,computeRouteAdjustedFare } from './frontier';
import { grantBonusActionPoints,spendActionPoint,markFreeRoutineUsed } from './actionPoints';
import { getLifeStageProfile } from './navigation';
import { computeTopArbitrageRoutes } from './tacticalFeedback';
import type { CharacterState } from './types';

const era='age_of_rebellion',catalog=buildCatalogForEra(era);
const life=():CharacterState => ({
  ...createCharacter(catalog,{name:'Audit',eraId:era,speciesId:'human',factionId:'independent_civilian',homeworld:'Coruscant',startingAge:25},makeSeededRng(954)),
  currentPlanetId:'coruscant',credits:150000,ownedStarshipIds:[],currentJobId:null,
  pendingEventId:null,pendingTransitionId:null,pendingCareerMilestoneId:null,pendingPromotionOffer:null,
  forceSensitive:true,forceAlignment:22,forceLevel:40,actionsRemaining:3,
});
test('single and batched career access match the canonical checklist for every era, age, force alignment and injury snapshot',()=>{
  let count=0;
  for(const e of BASE_CATALOG.eras){
    const c=buildCatalogForEra(e.id);
    const fresh=createCharacter(c,{name:'Audit',eraId:e.id,speciesId:'human',startingAge:18},makeSeededRng(954));
    for(const state of [
      {...fresh,age:6,forceSensitive:true,forceAlignment:21},
      {...fresh,age:18,forceSensitive:false,forceAlignment:-22},
      {...fresh,age:45,forceSensitive:true,forceAlignment:-21,forceLevel:60,highestRankTier:12,
        activeInjury:{id:'audit',name:'Audit injury',description:'',severity:'moderate' as const,healthPenalty:5,combatPenalty:12,sustainedYear:fresh.currentYear},
        stats:{...fresh.stats,combat:60,intellect:75,charisma:70}},
    ]){
      const check=createJobEligibilityChecker(state,c);
      for(const j of c.jobs){
        const one=checkJobEligibility(state,j,c),batch=check(j);
        assert.deepEqual(batch,one,j.id);
        assert.equal(buildJobRequirementChecklist(state,j,c).every(x=>x.met),one.eligible,j.id);
        count++;
      }
    }
  }
  assert.ok(count>=29000);
  console.log('Canonical job requirement audit:',count,'job/life combinations.');
});

test('numeric inputs cannot poison credits, inventory, markets, or the annual AP ledger',()=>{
  const s=life();
  const security=catalog.life.galacticMarket![0].id;
  const commodity='bacta_vials', ton='coaxium';
  const b1=buyGalacticCommodity(s,catalog,commodity,1);assert.equal(b1.success,true);
  const b2=buyTradeCargo(b1.state,ton,1,catalog);assert.equal(b2.success,true);
  const b3=buyMarketAsset(b2.state,security,1,catalog);assert.equal(b3.success,true);
  const owned=b3.state;
  for(const invalid of [NaN,Infinity,-Infinity,-1,0,0.5,1.5,Number.MAX_SAFE_INTEGER+1]){
    for(const res of [
      buyGalacticCommodity(owned,catalog,commodity,invalid),sellGalacticCommodity(owned,catalog,commodity,invalid),
      buyTradeCargo(owned,ton,invalid,catalog),sellTradeCargo(owned,ton,invalid,catalog),
      buyMarketAsset(owned,security,invalid,catalog),sellMarketAsset(owned,security,invalid,catalog),
    ]){assert.equal(res.success,false,String(invalid));assert.equal(res.state,owned);}
  }
  for(const invalid of [NaN,Infinity,-Infinity,-1,0.5,Number.MAX_SAFE_INTEGER+1]){
    const spent=spendActionPoint(owned,'audit',invalid);
    assert.equal(spent.allowed,false);assert.equal(spent.state,owned);
  }
  for(const invalid of [NaN,Infinity,-Infinity,-5]){
    const grant=grantBonusActionPoints(owned,invalid);assert.equal(grant.granted,0);assert.equal(grant.state,owned);
  }
  assert.equal(spendActionPoint(owned,'free',0).allowed,true);
});

test('every route-adjusted map quote matches direct selected passage; stale, underage and duplicate voyages refuse unchanged',()=>{
  const s=life();
  const state={...s,frontier:{...ensureFrontierState(s),selectedRouteId:'shadow_run' as const}};
  const dest='naboo', base=getTravelCost(state,dest,catalog),quote=quoteCurrentVoyage(state,dest,catalog);
  assert.equal(quote.allowed,true);assert.equal(quote.fare,computeRouteAdjustedFare(base,state,'shadow_run',catalog));
  assert.notEqual(quote.fare,base);
  assert.equal(quote.apCost,0);
  for(const entry of getVoyageMapSummary(state,catalog).entries){
    if(entry.isHomeBase)continue;
    const q=quoteCurrentVoyage(state,entry.planet.id,catalog);
    assert.equal(entry.fare,q.fare,entry.planet.id);assert.equal(entry.canJumpNow,q.allowed);assert.equal(entry.actionCost,q.apCost);
  }
  const result=initiateHyperspaceVoyage(state,dest,base,'shadow_run',catalog,()=>.99);
  assert.equal(result.success,true);assert.equal(state.credits-result.state.credits,quote.fare);
  assert.equal(result.state.actionsRemaining,state.actionsRemaining);
  const noAp=markFreeRoutineUsed({...state,actionsRemaining:0},'travel');
  assert.equal(getLifeStageProfile({...state,age:16}).visibleSelfSubTabs.includes('travel_fleet'),true);
  assert.equal(getLifeStageProfile({...state,age:15}).visibleSelfSubTabs.includes('travel_fleet'),false);
  assert.equal(quoteCurrentVoyage({...state,age:16},dest,catalog).allowed,true);
  const blocked=[{...state,age:15},{...state,pendingEventId:'unresolved'},{...state,pendingTransitionId:'unresolved'},noAp,{...state,credits:quote.fare-1}];
  for(const st of blocked){
    assert.equal(quoteCurrentVoyage(st,dest,catalog).allowed,false);
    const r=initiateHyperspaceVoyage(st,dest,base,'shadow_run',catalog,()=>{throw Error('Blocked voyage used RNG');});
    assert.equal(r.success,false);assert.equal(r.state,st);
  }
  const unknown=catalog.planets.find(p=>p.region.toLowerCase().includes('unknown'))!;
  assert.equal(quoteCurrentVoyage(state,unknown.id,catalog).allowed,false);
  assert.equal(initiateHyperspaceVoyage(state,unknown.id,base,'shadow_run',catalog).state,state);
  const waiting=initiateHyperspaceVoyage(state,dest,base,'shadow_run',catalog,()=>.01);
  assert.equal(waiting.triggeredEncounter,true);
  assert.equal(initiateHyperspaceVoyage(waiting.state,'tatooine',base,'shadow_run',catalog).state,waiting.state);
});

test('trade tips expose one-way route-adjusted fare, budget, capacity, projected margins and actual age limits',()=>{
 const s=life();
 const routes=computeTopArbitrageRoutes(s,catalog,100);
 const local=getGalacticMarketQuotes(s,catalog);
 assert.ok(routes.length>0);
 for(const r of routes){
   const q=quoteCurrentVoyage(s,r.sellPlanetId,catalog);
   assert.equal(r.fare,q.fare);assert.equal(r.apCost,q.apCost);assert.equal(r.canAffordJump,q.allowed);
   assert.equal(r.projectedNet,r.projectedUnits*r.profitPerUnit-r.fare);
   assert.ok(r.projectedUnits<=4);
   assert.ok(r.projectedUnits*r.buyPrice+r.fare<=s.credits);
   assert.equal(r.buyPrice,local.find(x=>x.def.id===r.commodityId)!.unitPrice);
 }
 const teen=computeTopArbitrageRoutes({...s,age:17},catalog,100);
 assert.ok(teen.length>0);assert.ok(teen.every(x=>!x.illegal));
 assert.deepEqual(computeTopArbitrageRoutes({...s,age:15},catalog,100),[]);
});
