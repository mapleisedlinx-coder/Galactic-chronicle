// Independent exact persisted-state comparison on same-seed, same-command
// pairs, not a subset projection. Only observed owner/route and paired generated
// chronicle IDs are normalized. Unexpected fields fail visibly.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {buildCatalogForEra,makeSeededRng} from '../src/engine/testCatalog.ts';
import {createCharacter,ageUpYear,resolveEventChoice,getEventById,performLifeActivity,migrateCharacterState,continueAsChild} from '../src/engine/engine.ts';
import * as replay from '../src/engine/replay/index.ts';
import {runSmartYears} from '../src/engine/annualRoutine.ts';
import {fastForwardYears} from '../src/engine/simulation/fastForward.ts';
import {spendFreeTime} from '../src/engine/lifeFlow.ts';
import {getWorldArrivalView,resolveWorldArrivalChoice} from '../src/engine/worldStory/arrivals.ts';
import {getActiveHyperspaceEncounterView,resolveHyperspaceEncounter} from '../src/engine/frontier/hyperspace.ts';
import {resolveTurningPointChoice} from '../src/engine/dramaticPacing.ts';
import {getLoanOffersForCharacter,takeLoan,repayLoan} from '../src/engine/creditSinks.ts';
import {checkActivityEligibility} from '../src/engine/catalogIndex.ts';
const originalRandom=Math.random,originalNow=Date.now,owners=new Set(),cats=new Map();
function cat(era){if(!cats.has(era))cats.set(era,buildCatalogForEra(era));return cats.get(era);}
const digest=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const modes=['casual','standard','hard','survival'];
const clocks=[1712010000000,1712020000000];
const raw=s=>JSON.parse(JSON.stringify(s));
function stable(x){if(Array.isArray(x))return x.map(stable);if(x&&typeof x==='object')return Object.fromEntries(Object.keys(x).sort().map(k=>[k,stable(x[k])]));return x;}
function compare(a,b,label){
 const ma=new Map([[a.id,'@life']]),mb=new Map([[b.id,'@life']]);
 const aa=a.timeline?.id,bb=b.timeline?.id;
 assert.equal(!!aa,!!bb,label+' route presence');if(aa&&bb&&aa!==a.id&&bb!==b.id){ma.set(aa,'@route');mb.set(bb,'@route');}
 assert.notEqual(a.id,b.id,label+' independent owner');
 // Chronicle IDs are generated globally; normalize only aligned, factually
 // identical entries, preserving exact type, year, age, prefix, order and refs.
 function mapChronicle(x,y,key){
  assert.equal(x.length,y.length,label+' '+key+' length');
  for(let i=0;i<x.length;i++){
   const left=x[i],right=y[i],lid=left.id,rid=right.id;
   if(lid===rid)continue;
   assert.ok(typeof lid==='string'&&typeof rid==='string',label+' chronicle id type');
   const prefix=id=>{
    // Exact documented presentation-only generators in household/state.ts
    // and youthEngine.ts, preserving their authored source/year/age.
    const household=id.match(/^(ovh_-?\d+)_[a-z0-9]+_[a-z0-9]+$/);
    if(household)return household[1];
    const youth=id.match(/^(youth_\d+_-?\d+)_\d+_[a-z0-9]+$/);
    if(youth)return youth[1];
    return id.replace(/_\d+$/,'');
   };
   assert.equal(prefix(lid),prefix(rid),label+' '+key+' generated ID provenance');
   const oldA=ma.get(lid),oldB=mb.get(rid),token=oldA??oldB??'@'+key+'-'+i;
   assert.ok((!oldA||oldA===token)&&(!oldB||oldB===token),label+' repeated reference maps');
   ma.set(lid,token);mb.set(rid,token);
  }
 }
 mapChronicle(a.chronicle??[],b.chronicle??[],'chronicle');
 mapChronicle(a.milestoneArchive?.entries??[],b.milestoneArchive?.entries??[],'archive');
 const norm=(s,map)=>{
  // Exact actual identity token substitutions only. No arbitrary digit filters.
  const replace=x=>{if(typeof x!=='string')return x;for(const [old,token] of [...map].sort((u,v)=>v[0].length-u[0].length)){if(x===old)x=token;else if(old.length>12&&x.includes(old))x=x.split(old).join(token);}return x;};
  const visit=x=>Array.isArray(x)?x.map(visit):x&&typeof x==='object'?Object.fromEntries(Object.entries(x).map(([k,v])=>[replace(k),visit(v)])):replace(x);
  return stable(visit(raw(s)));
 };
 const x=norm(a,ma),y=norm(b,mb);
 if(digest(x)!==digest(y)){
  const diff=[];
  function walk(x,y,p){if(diff.length>=12||Object.is(x,y))return;if(x&&y&&typeof x==='object'&&typeof y==='object'){for(const k of new Set([...Object.keys(x),...Object.keys(y)]))walk(x[k],y[k],p+'/'+k);return;}diff.push({path:p,left:x,right:y});}
  walk(x,y,'');throw Error(label+' unexpected persisted-state differences '+JSON.stringify(diff).slice(0,10000));
 }
 return digest(x);
}
function invoke(side,fn){
 Date.now=()=>clocks[side]++;Math.random=side?()=>.999:()=>.001;
 return fn();
}
function create(t,seed,mode,side){
 const result=invoke(side,()=>createCharacter(cat(t.eraId),replay.buildReplayLaunchOptions(t.id,seed,mode)));
 assert.ok(result.replay&&result.replay.owner===result.id&&result.replay.route===(result.timeline?.id??result.id));
 assert.ok(!owners.has(result.id));owners.add(result.id);return result;
}
function settle(s,c){
 if(s.frontier?.pendingTransit){
  for(const choice of getActiveHyperspaceEncounterView(s,c)?.choices??[]){const o=resolveHyperspaceEncounter(s,choice.ticket,c);if(o.success)return o.state;}
 }
 if(s.worldStory?.pendingArrival){
  const choices=getWorldArrivalView(s,c)?.choices??[];
  const ch=choices.find(x=>x.id==='arrival_continue')??choices[0];if(ch){const r=resolveWorldArrivalChoice(s,ch.ticket,c);if(r.success)return r.state;}
 }
 if(s.pendingTurningPoint){const r=resolveTurningPointChoice(s,s.pendingTurningPoint.choices[0].id,c);if(r.state!==s)return r.state;}
 if(s.pendingEventId){
  const ev=getEventById(c,s.pendingEventId,s)??s.pendingProceduralEvent;
  for(const choice of ev?.choices??[]){const r=resolveEventChoice(s,choice.id,c);if(r.success||!r.state.pendingEventId)return r.state;}
 }
 return s;
}
function receipt(s,n){
 if(n.currentYear===s.currentYear+1){
  const r=n.lastBudget?.receipt;assert.ok(r,'actual annual receipt');assert.equal(r.ownerId,n.id);assert.equal(r.closingCredits,n.credits);
  assert.equal(Math.round(r.openingCredits*100)+r.lines.reduce((v,l)=>v+Math.round(l.amount*100),0),Math.round(r.closingCredits*100));
  return 1;
 }
 return 0;
}
const rows=[];
const templates=(replay.ALL_REPLAY_TEMPLATES??replay.REPLAY_TEMPLATES).filter(t=>!t.id.startsWith('sovereign_'));
const limit=Number(process.argv.find(a=>a.startsWith('--limit='))?.split('=')[1]??templates.length*modes.length);
const output=process.argv.find(a=>a.startsWith('--out='))?.split('=')[1];
try{
 for(const [index,[t,mode]] of templates.flatMap(t=>modes.map(m=>[t,m])).slice(0,limit).entries()){
  const seed=987+index*37;
  let a=create(t,seed,mode,0),b=create(t,seed,mode,1);
  compare(a,b,t.id+'/'+mode+' launch');
  const label=t.id+'/'+mode+'/'+seed;let years=0,commands=0;
  for(const kind of ['manual','auto','ff']){
   if(!a.alive)break;
   const ac=cat(a.eraId),bc=cat(b.eraId);
   for(let i=0;i<5;i++){
    const ax=invoke(0,()=>settle(a,ac)),bx=invoke(1,()=>settle(b,bc));
    compare(ax,bx,label+' settle '+i+' '+kind);
    if(ax===a&&bx===b)break;
    assert.equal(ax===a,bx===b,label+' accepted decision parity');a=ax;b=bx;commands++;
   }
   const prev=a;
   const action=(s,c)=>kind==='manual'?{state:ageUpYear(spendFreeTime(s,c),c)}:kind==='auto'?runSmartYears(s,1,c):fastForwardYears(s,1,c);
   const x=invoke(0,()=>action(a,ac)),y=invoke(1,()=>action(b,bc));
   assert.equal(x.yearsAdvanced,y.yearsAdvanced,label+' '+kind+' count');assert.equal(x.stopReason,y.stopReason,label+' '+kind+' stop reason');
   compare(x.state,y.state,label+' '+kind);years+=receipt(prev,x.state);a=x.state;b=y.state;commands++;
   const la=invoke(0,()=>migrateCharacterState(raw(a),false)),lb=invoke(1,()=>migrateCharacterState(raw(b),false));
   assert.ok(la&&lb);assert.equal(la.id,a.id);assert.equal(lb.id,b.id);assert.equal(la.credits,a.credits);assert.equal(lb.credits,b.credits);
   compare(la,lb,label+' reload '+kind);a=la;b=lb;
  }
  rows.push({template:t.id,mode,seed,actualYears:years,commands,semanticHash:compare(a,b,label+' final')});
  if(output)fs.appendFileSync(output,JSON.stringify(rows.at(-1))+'\n');
 }
 // Explicit previously failing default activity and Auto cases, not random-only
 // coverage; use real eligible action/loan and actual launched adult.
 const explorer=templates.find(t=>t.id==='explorer'),survivor=templates.find(t=>t.id==='survivor');
 assert.ok(explorer&&survivor);
 let a=create(explorer,987,'standard',0),b=create(explorer,987,'standard',1),c=cat(explorer.eraId);
 const activity=c.life.activities.find(x=>x.canMeetCompanion&&checkActivityEligibility(a,x).eligible);assert.ok(activity);
 const x=invoke(0,()=>performLifeActivity(a,activity.id,c)),y=invoke(1,()=>performLifeActivity(b,activity.id,c));
 assert.equal(x.success,y.success);compare(x.state,y.state,'explorer987 actual activity');
 a=create(survivor,987,'standard',0);b=create(survivor,987,'standard',1);c=cat(survivor.eraId);
 const autoA=invoke(0,()=>runSmartYears(a,1,c)),autoB=invoke(1,()=>runSmartYears(b,1,c));
 assert.equal(autoA.yearsAdvanced,autoB.yearsAdvanced);compare(autoA.state,autoB.state,'survivor987 default Auto');
 const eligible=getLoanOffersForCharacter(a).find(o=>o.eligible);assert.ok(eligible);
 const borrow=takeLoan(a,eligible.offer.id);assert.ok(borrow.success);
 const view=replay.replayView(borrow.state);const goal=view.goals.find(g=>g.id==='recover');assert.ok(goal&&!goal.completed,'borrowed funds alone do not satisfy earned recovery');
 const paid=repayLoan(borrow.state,borrow.state.debtState.activeLoans[0].loanId,'full');assert.ok(paid.success);assert.equal(paid.state.credits,a.credits);
 console.log(JSON.stringify({pairs:rows.length,actualYears:rows.reduce((n,r)=>n+r.actualYears,0),commands:rows.reduce((n,r)=>n+r.commands,0),uniqueOwners:owners.size,explicit:['explorer987 actual activity','survivor987 Auto','actual loan not earned reserve']}));
}finally{Math.random=originalRandom;Date.now=originalNow;}
