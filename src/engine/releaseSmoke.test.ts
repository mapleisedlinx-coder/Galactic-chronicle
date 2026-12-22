import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {importGameStateFromJson,migrateCharacterState,performActivity,repairFleetDrydock,computeFleetRepairCost} from './engine';
import {buildCatalogForEra} from './testCatalog';
import {createHeirFromDynastyVault} from './galacticExpansion';
import {continueAsChild} from './dynastySuccession';
import {acceptGrant} from './infiniteLives';
import {hullRoster,readinessGroups,summarizeHullReadiness} from './fleetExpansion';
import {yearAdvanceForecast} from './dockside';
import {computeNextTurnDirective} from './navigation';
import {computeCombatReadinessSummary} from './tacticalFeedback';
import {takeRest} from './infiniteLives';
import type {CharacterState as Life} from './types';

const c=buildCatalogForEra('age_of_rebellion');
function fixture(name:'fleet'|'family') {
  const file=readFileSync('scripts/fixtures/'+name+'.json','utf8');
  const imported=importGameStateFromJson(file);
  assert.ok(imported.state,imported.message);
  return imported.state;
}
const reload=(s:Life)=>migrateCharacterState(JSON.parse(JSON.stringify(s)))!;

test('6.0 pre-treatment save clears the injury, directive and treatment action together',()=>{
  const s=fixture('fleet');
  assert.ok(s.activeInjury);
  assert.ok(computeCombatReadinessSummary(s,c).injuryName);
  const result=performActivity(s,'act_medbay_bacta',c,()=>.8);
  assert.ok(result.success,result.message);
  for(const life of [result.state,reload(result.state)]){
    assert.equal(life.stats.health,result.state.stats.health);
    assert.ok(life.stats.health>s.stats.health);
    assert.equal(life.activeInjury,null);
    assert.equal(computeCombatReadinessSummary(life,c).injuryName,null);
    assert.notEqual(computeNextTurnDirective(life,c).id,'medical_alert');
    assert.equal(life.actionsRemaining,s.actionsRemaining);
    assert.equal(performActivity(life,'act_medbay_bacta',c).success,false);
    assert.equal(takeRest(life),life);
  }
});

test('6.0 task force has seven unique hulls before and after drydock and reload',()=>{
  const s=fixture('fleet');
  function counts(life:Life) {
    const rows=hullRoster(life);
    const n=readinessGroups.map(key=>rows.filter(v=>v.status===key).length);
    const sum=summarizeHullReadiness(rows);
    assert.equal(sum.ready,n[0]);
    assert.equal(sum.repairing,n[1]);
    assert.equal(sum.unavailable,n[2]);
    assert.equal(sum.total,7);
    assert.equal(n.reduce((a,b)=>a+b),7);
    assert.equal(new Set(rows.map(v=>v.id)).size,7);
    return n;
  }
  assert.deepEqual(counts(s),[3,4,0]);
  const discounted=computeFleetRepairCost({...s,commission:"logistics"});
  assert.equal(discounted.discountPct,Math.min(55,computeFleetRepairCost(s).discountPct+10));
  assert.ok(discounted.totalCost<computeFleetRepairCost(s).totalCost);
  const repair=repairFleetDrydock(s);
  assert.ok(repair.success);
  assert.equal(s.credits-repair.state.credits,computeFleetRepairCost(s).totalCost);
  assert.deepEqual(counts(repair.state),[7,0,0]);
  assert.deepEqual(counts(reload(repair.state)),[7,0,0]);
  assert.deepEqual(counts({...s,age:15}),[0,0,7]);
  assert.deepEqual(hullRoster({...s,fleetCommand:undefined}),[]);
  const fleet=s.fleetCommand!;
  const unknown={...fleet.escortShips![0],hullId:'retired-hull'};
  const saved=reload({...s,fleetCommand:{...fleet,escortShips:[unknown,null as never]}});
  assert.deepEqual(hullRoster(saved).map(v=>v.status),['Repairing','Unavailable']);
  assert.equal(hullRoster({...s,fleetCommand:{...fleet,escortShips:undefined}}).length,1);
});

test('6.0 funded heir retains age, difficulty, family history and one grant on both routes',()=>{
  const s=fixture('family');
  const children=s.relationships;
  assert.equal(children[0].name,children[1].name);
  assert.equal(children[0].age,72);
  for(const child of children) {
    const next=continueAsChild(s,child.id,c,()=>.4);
    assert.ok(next.success);
    const vault=createHeirFromDynastyVault(s,c,'Rin',s.eraId,child.id);
    for(const heir of [next.state,vault]){
      for(const life of [heir,reload(heir)]) {
        assert.equal(life.age,child.age);
        assert.equal(life.currentYear,s.currentYear);
        assert.equal(life.sandboxRules?.difficulty,'survival');
        assert.equal(life.generation,2);
        assert.equal(life.lifeLine?.history?.[0].name,s.name);
        assert.equal(life.lifeLine?.grant,true);
        assert.equal(life.credits,heir.credits);
        const paid=reload(acceptGrant(life));
        assert.equal(paid.credits,heir.credits+3000);
        assert.equal(acceptGrant(paid),paid);
      }
    }
  }
  assert.equal(createHeirFromDynastyVault(s,c,'Newcomer').age,18);
  assert.throws(()=>createHeirFromDynastyVault(s,c,'Rin',s.eraId,'missing'));
});

test('6.6 age-up preview quantifies missed stakes and unused actions clearly',()=>{
  const s=fixture('fleet');
  const forecast=yearAdvanceForecast({...s,actionsRemaining:2,stats:{...s.stats,health:22}},['port','rest','promotion']);
  assert.equal(forecast.unusedActions,2);
  assert.match(forecast.summary,/2 unused actions/);
  assert.equal(forecast.forecasts.length,3);
  assert.match(forecast.forecasts[0].stake,/4 arrivals/);
  assert.match(forecast.forecasts[1].stake,/22\/100/);
});
