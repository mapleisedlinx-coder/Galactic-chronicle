// Controlled actual annual hazard evaluation: 6 onset ages × 4 difficulties × 3 mortality policies.
// No queueGuardianRescue invocation and no fabricated health or pending rescue. Forced RNG
// selects actual engine danger when reachable; this is not estimated childhood risk.
import assert from 'node:assert/strict';
import {buildCatalogForEra,makeSeededRng} from '../src/engine/testCatalog.ts';
import {createCharacter,ageUpYear,migrateCharacterState} from '../src/engine/engine.ts';
import {getChildMortality,setChildMortality,guardianTurningPoint,readGuardianRescue} from '../src/engine/childMortality.ts';
import {resolveTurningPointChoice} from '../src/engine/dramaticPacing.ts';
import {fastForwardYears} from '../src/engine/simulation/fastForward.ts';
const c=buildCatalogForEra('clone_wars'),ages=[0,3,6,12,16,17],modes=['casual','standard','hard','survival'],policies=['difficulty-default','reduced','off'];
let clock=1711120000000;const oldNow=Date.now,oldRandom=Math.random;Date.now=()=>clock++;Math.random=makeSeededRng(112002);
const rows=[];let active=0,safe=0,paid=0,risky=0,quiet=0,offRisk=0;
function assertSigned(before,after,r){
 assert.equal(r.ownerId,after.id);assert.equal(r.openingCredits,before.credits);assert.equal(r.closingCredits,after.credits);
 assert.equal(Math.round(r.openingCredits*100)+r.lines.reduce((n,l)=>n+Math.round(l.amount*100),0),Math.round(after.credits*100));
}
try{
 for(const [index,[age,mode,policy]] of ages.flatMap(a=>modes.flatMap(m=>policies.map(p=>[a,m,p]))).entries()){
  const s=createCharacter(c,{name:'Guardian matrix '+index,eraId:'clone_wars',homeworld:'Coruscant',speciesId:'human',startingAge:age,sandboxRules:{difficulty:mode,childMortality:policy}},makeSeededRng(112100+index));
  assert.equal(getChildMortality(s),policy);assert.equal(s.age,age);
  const n=ageUpYear(s,c,()=>0);
  assert.equal(n.age,age+1);assert.ok(n.lastBudget?.receipt,'actual household annual');
  assertSigned(s,n,n.lastBudget.receipt);
  assert.ok(n.alive,mode+'/'+policy+'/'+age+' child hazard cannot end life before guardian response');
  if(!n.guardianRescue){quiet++;rows.push({age,mode,policy,hazard:false,health:n.stats.health});continue;}
  active++;const record=readGuardianRescue(n.guardianRescue,n);assert.ok(record);
  assert.equal(record.hazardAge,age);assert.equal(record.owner,n.id);assert.equal(record.mode,policy);
  assert.equal(n.pendingTurningPoint?.kind,'guardian_rescue');
  assert.equal(ageUpYear(n,c,()=>.9),n,'pending danger blocks extra annual');
  const ff=fastForwardYears(n,2,c,()=>.9);assert.equal(ff.yearsAdvanced,0);assert.equal(ff.state,n);
  const change=setChildMortality(n,policy==='off'?'reduced':'off');assert.equal(change.success,false,'pinned pending rescue setting');
  const saved=migrateCharacterState(JSON.parse(JSON.stringify(n)),false);assert.ok(saved);
  const restored=readGuardianRescue(saved.guardianRescue,saved);assert.ok(restored);assert.equal(restored.id,record.id);
  // Quote from current hydrated site/guardian facts; receipt and balances must match.
  const choices=guardianTurningPoint(saved,restored,c).choices;
  for(const prefix of ['stabilize','treat','wait']){
   const option=choices.find(x=>x.id.startsWith(prefix+'/')||x.id===prefix);if(!option)continue;
   const before=saved,after=resolveTurningPointChoice(before,option.id,c).state;
   assert.notEqual(after,before,prefix+' actual decision');
   assert.equal(after.currentYear,before.currentYear);assert.equal(after.age,before.age);assert.equal(after.actionsRemaining,before.actionsRemaining);
   assert.ok(!after.guardianRescue);assert.notEqual(after.pendingTurningPoint?.kind,'guardian_rescue');
   const r=after.guardianRescueReceipts?.[0];assert.ok(r);assert.equal(r.id,restored.id);assert.equal(r.choice,prefix);assert.equal(r.owner,before.id);
   assert.equal(after.credits,before.credits-(r.payer==='household'?r.amount:0));
   if(r.payer==='guardian'){
    const old=before.relationships.find(p=>p.id===r.payerId),now=after.relationships.find(p=>p.id===r.payerId);assert.ok(old&&now);
    assert.equal(now.autonomousLife.savings,old.autonomousLife.savings-r.amount);
   }
   if(prefix==='stabilize'){safe++;assert.ok(after.alive);assert.equal(r.amount,0);}
   if(prefix==='treat'){paid++;assert.ok(after.alive);assert.equal(r.amount,250);}
   if(prefix==='wait'){risky++;if(policy==='off'){offRisk++;assert.ok(after.alive,'off means survival even waiting');}}
   assert.equal(resolveTurningPointChoice(after,option.id,c).state,after,'stale same danger has no second settlement');
  }
  rows.push({age,mode,policy,hazard:true,kind:record.kind,payerAvailable:choices.some(x=>x.id.startsWith('treat/')),guardian:!!record.guardianId});
 }
 assert.equal(rows.length,72);assert.ok(active>0&&safe===active&&risky===active);assert.ok(offRisk>0);
 console.log(JSON.stringify({profiles:rows.length,actualHazards:active,quiet,safe,paid,risky,offRisk,rows}));
}finally{Date.now=oldNow;Math.random=oldRandom;}
