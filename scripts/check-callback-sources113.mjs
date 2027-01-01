// Real annual guardian hazard and response, then later source-bound callback.
// Forced annual RNG is a controlled danger fixture, not a frequency estimate.
import assert from 'node:assert/strict';
import {buildCatalogForEra,makeSeededRng} from '../src/engine/testCatalog.ts';
import {createCharacter,ageUpYear,migrateCharacterState,resolveEventChoice,getEventById} from '../src/engine/engine.ts';
import {resolveTurningPointChoice} from '../src/engine/dramaticPacing.ts';
import {pendingRelationshipCallback,conversationOptions,talkToPerson,peopleStories} from '../src/engine/people/stories.ts';
import {bondFor} from '../src/engine/people/personality.ts';
import {forkLife,present} from '../src/engine/butterfly.ts';
const c=buildCatalogForEra('old_republic'),rng=makeSeededRng(113610);
let clock=1711136100000;const oldNow=Date.now,oldRandom=Math.random;Date.now=()=>clock++;Math.random=makeSeededRng(113611);
function quiet(s){
 for(let k=0;k<8&&s.alive;k++){
  if(s.pendingTurningPoint){const ch=s.pendingTurningPoint.choices.find(x=>x.id.startsWith('stabilize/'))??s.pendingTurningPoint.choices[0];const n=resolveTurningPointChoice(s,ch.id,c).state;if(n===s)break;s=n;continue;}
  if(s.pendingEventId){const e=getEventById(c,s.pendingEventId,s)??s.pendingProceduralEvent;let changed=false;for(const ch of e?.choices??[]){const r=resolveEventChoice(s,ch.id,c,rng);if(r.success||!r.state.pendingEventId){s=r.state;changed=true;break;}}if(changed)continue;}
  break;
 }
 return s;
}
const actor=(s,id)=>s.relationships.find(r=>r.id===id);
function annual(s){const p=quiet(s),n=ageUpYear(p,c,()=>.97);assert.equal(n.currentYear,p.currentYear+1,'actual annual');return quiet(n);}
try{
 let rescued,receipt,attempts=0;
 for(let i=0;i<6;i++){
  attempts++;
  const s=createCharacter(c,{name:'Guardian source '+i,eraId:'old_republic',homeworld:'Coruscant',speciesId:'human',startingAge:6,sandboxRules:{difficulty:'survival',childMortality:'off'}},makeSeededRng(113620+i));
  const n=ageUpYear(s,c,()=>0);
  if(!n.guardianRescue?.guardianId)continue;
  const ch=n.pendingTurningPoint.choices.find(x=>x.id.startsWith('stabilize/'));assert.ok(ch);
  const out=resolveTurningPointChoice(n,ch.id,c).state,r=out.guardianRescueReceipts?.[0];assert.ok(r&&r.guardianId&&r.guardianKey);
  assert.equal(r.choice,'stabilize');assert.ok(out.alive);assert.equal(out.credits,n.credits);assert.equal(out.actionsRemaining,n.actionsRemaining);
  if(!actor(out,r.guardianId)||actor(out,r.guardianId).affinity<40)continue;
  rescued=quiet(out);receipt=r;break;
 }
 assert.ok(rescued,'bounded actual guardian fixture');
 const id=receipt.guardianId,original=actor(rescued,id),anchor=bondFor(rescued,original).anchors?.find(a=>a.sourceId===receipt.id);assert.ok(anchor,'actual rescue creates support anchor');
 assert.equal(anchor.kind,'support');assert.equal(anchor.year,receipt.year);assert.equal(pendingRelationshipCallback(rescued,original,c),undefined);
 const one=annual(rescued);assert.notEqual(pendingRelationshipCallback(one,actor(one,id),c)?.id,anchor.id);
 const two=annual(one),p=actor(two,id),callback=pendingRelationshipCallback(two,p,c);assert.equal(callback?.id,anchor.id);
 const options=conversationOptions(two,p,c),choice=options.find(o=>o.id==='boundary'&&!o.lock);assert.ok(choice&&choice.ticket);
 const featured=peopleStories(two,c).find(s=>s.id==='people-talk-'+id);
 if(featured){assert.equal(featured.priority,1);assert.deepEqual(featured.payoff,{sourceId:anchor.id,dueYear:anchor.year+2,expiresYear:anchor.year+4});assert.equal(featured.category,'relationships');}
 assert.equal(talkToPerson(two,id,two.currentYear-1,'boundary',anchor.id,undefined,choice.ticket,c),two,'wrong year denied');
 const duplicate={...two,relationships:[...two.relationships,p]};assert.equal(talkToPerson(duplicate,id,two.currentYear,'boundary',anchor.id,undefined,choice.ticket,c),duplicate,'duplicate identity denied');
 const staleSource={...two,guardianRescueReceipts:two.guardianRescueReceipts.filter(r=>r.id!==receipt.id)};assert.equal(talkToPerson(staleSource,id,two.currentYear,'boundary',anchor.id,undefined,choice.ticket,c),staleSource,'missing source receipt denied');
 const fork=forkLife(two,'slot_1',present(two),'Other childhood',{history:'free',difficulty:'survival',credits:0},'qa113-callback-route');assert.ok(fork);
 assert.equal(talkToPerson(fork,id,fork.currentYear,'boundary',anchor.id,undefined,choice.ticket,c),fork,'old route ticket denied');
 const fresh=conversationOptions(fork,actor(fork,id),c).find(o=>o.id==='boundary'&&!o.lock);assert.ok(fresh&&fresh.ticket!==choice.ticket);
 const answer=talkToPerson(fork,id,fork.currentYear,'boundary',anchor.id,undefined,fresh.ticket,c);assert.notEqual(answer,fork);assert.equal(answer.credits,fork.credits);assert.equal(answer.actionsRemaining,fork.actionsRemaining);
 const rb=bondFor(answer,actor(answer,id));assert.equal(rb.callbackReceipts?.filter(r=>r.anchorId===anchor.id).length,1);assert.equal(talkToPerson(answer,id,answer.currentYear,'boundary',anchor.id,undefined,fresh.ticket,c),answer,'duplicate response denied');
 const loaded=migrateCharacterState(JSON.parse(JSON.stringify(answer)),false);assert.ok(loaded);assert.equal(bondFor(loaded,actor(loaded,id)).callbackReceipts?.filter(r=>r.anchorId===anchor.id).length,1);
 let elapsed=two;while(elapsed.currentYear<anchor.year+5&&elapsed.alive)elapsed=annual(elapsed);
 const b=bondFor(elapsed,actor(elapsed,id));assert.ok(b.callbackClosures?.some(r=>r.anchorId===anchor.id),'actual unresolved source archived after elapsed window');assert.ok(!b.callbackReceipts?.some(r=>r.anchorId===anchor.id));
 assert.notEqual(pendingRelationshipCallback(elapsed,actor(elapsed,id),c)?.id,anchor.id);
 console.log(JSON.stringify({attempts,source:receipt.id,anchor:anchor.id,due:anchor.year+2,featured:!!featured,staleYear:true,staleRoute:true,duplicateActor:true,staleSource:true,duplicateReply:true,verifiedReload:true,actualClosure:b.callbackClosures?.find(r=>r.anchorId===anchor.id),annualYears:elapsed.currentYear-rescued.currentYear}));
}finally{Date.now=oldNow;Math.random=oldRandom;}
