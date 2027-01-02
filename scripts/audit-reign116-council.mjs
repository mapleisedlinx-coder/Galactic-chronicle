import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {buildCatalogForEra,makeSeededRng} from '../src/engine/testCatalog.ts';
import {createCharacter,ageUpYear,continueAsChild,adoptFoundling,migrateCharacterState} from '../src/engine/engine.ts';
import {buildReplayLaunchOptions} from '../src/engine/replay/setup.ts';
import {sovereignCouncilView,resolveSovereignCouncil} from '../src/engine/sovereignCouncil.ts';
import {sovereignOfficeExitQuote,leaveSovereignOffice} from '../src/engine/sovereignScenario/exit.ts';
import {getSovereignTreasuryView,readSovereignTreasury} from '../src/engine/sovereignScenario/treasury.ts';
import {getYearlySovereignAgenda} from '../src/engine/sovereignAgenda.ts';
const source={commit:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),tree:execFileSync('git',['rev-parse','HEAD^{tree}'],{encoding:'utf8'}).trim()};
const seed=116001,results=[];
for(const [template,era] of [['sovereign_emperor','reign_of_empire'],['sovereign_chancellor','new_republic']]){
 const c=buildCatalogForEra(era),opts=buildReplayLaunchOptions(template,seed,'standard','Independent council witness',{situation:'established'});assert.ok(opts);let s=createCharacter(c,opts,makeSeededRng(seed));let v=sovereignCouncilView(s,c);assert.ok(v);assert.equal(v.seats.length,2);assert.ok(v.seats.every(x=>x.available&&x.person&&x.record));
 const opening=v.seats.map(x=>({role:x.role,id:x.person.id,name:x.person.name,record:x.record,proposal:x.proposal}));
 const actions=[];
 function take(id){const view=sovereignCouncilView(s,c),q=view?.choices.find(x=>x.id===id);assert.ok(q&&!q.reason,q?.reason??'Missing '+id);const old=s,r=resolveSovereignCouncil(old,c,q.ticket,id);assert.ok(r.success,r.message);s=r.state;assert.equal(s.credits,old.credits);assert.equal(s.sovereignTreasury?.balance.cash,old.sovereignTreasury?.balance.cash);assert.equal(old.actionsRemaining-s.actionsRemaining,q.ap);assert.equal(resolveSovereignCouncil(s,c,q.ticket,id).state,s);actions.push({id,quote:q,message:r.message,view:sovereignCouncilView(s,c),before:{cash:old.credits,public:old.sovereignTreasury?.balance,ap:old.actionsRemaining},after:{cash:s.credits,public:s.sovereignTreasury?.balance,ap:s.actionsRemaining}});}
 const hear=v.choices.find(x=>x.id==='hear');assert.ok(hear&&!hear.reason);const advisor=v.seats.find(x=>x.role==='advisor').person;
 // Controlled stale actor variants isolate actual identity/location/access guard. Do not grant replacement contact history.
 for(const altered of [{...s,relationships:s.relationships.filter(x=>x.id!==advisor.id)},{...s,relationships:s.relationships.map(x=>x.id===advisor.id?{...x,alive:false}:x)},{...s,relationships:s.relationships.map(x=>x.id===advisor.id?{...x,currentPlanetId:'naboo'}:x)},{...s,id:'foreign'}]){
  const deny=resolveSovereignCouncil(altered,c,hear.ticket,'hear');assert.equal(deny.success,false);assert.equal(deny.state,altered);
 }
 take('hear');
 const talk=sovereignCouncilView(s,c)?.choices.find(x=>x.id==='talk:advisor');if(talk&&!talk.reason)take('talk:advisor');
 const release=sovereignCouncilView(s,c)?.choices.find(x=>x.id==='release:advisor');assert.ok(release&&!release.reason,release?.reason);take('release:advisor');
 v=sovereignCouncilView(s,c);assert.ok(v);const vacant=v.seats.find(x=>x.role==='advisor');assert.ok(vacant&&!vacant.available,'vacant seat not fictional replacement');assert.ok(!vacant.record||!vacant.person);
 const eligible=v.choices.find(x=>x.id.startsWith('appoint:advisor:')&&!x.reason);
 if(eligible)take(eligible.id);
 const reloaded=migrateCharacterState(JSON.parse(JSON.stringify(s)),false);assert.ok(reloaded);assert.equal(reloaded.credits,s.credits);assert.deepEqual(sovereignCouncilView(reloaded,c)?.seats.map(x=>[x.role,x.record?.id??null,x.available]),sovereignCouncilView(s,c)?.seats.map(x=>[x.role,x.record?.id??null,x.available]));s=reloaded;
 // Actual adoption and child continuation while public office still active, no source inheritance.
 const adopted=adoptFoundling(s,c,undefined,()=>.42);assert.ok(adopted.success,adopted.message);const child=adopted.state.relationships.find(x=>x.isChild&&!s.relationships.some(a=>a.id===x.id));assert.ok(child);const heir=continueAsChild(adopted.state,child.id,c,()=>.42);assert.ok(heir.success,heir.message);assert.equal(heir.state.currentJobId,null);assert.equal(sovereignCouncilView(heir.state,c),undefined);assert.equal(getYearlySovereignAgenda(heir.state,c).unlocked,false);
 // Voluntary abdication public/private balance split and stale ticket denial.
 const exit=sovereignOfficeExitQuote(s,c);assert.ok(exit&&!exit.reason,exit?.reason);const left=leaveSovereignOffice(s,c,exit.ticket,'abdicate');assert.ok(left.success,left.message);assert.equal(left.state.credits,s.credits);assert.equal(left.state.sovereignTreasury?.balance.cash,s.sovereignTreasury?.balance.cash);assert.equal(left.state.currentJobId,null);assert.equal(getYearlySovereignAgenda(left.state,c).unlocked,false);assert.ok(!sovereignCouncilView(left.state,c));assert.equal(leaveSovereignOffice(left.state,c,exit.ticket,'abdicate').state,left.state);
 results.push({template,opening,actions,replacement:eligible?.id??null,heir:{id:heir.state.id,age:heir.state.age,job:heir.state.currentJobId,agenda:getYearlySovereignAgenda(heir.state,c).unlocked,public:getSovereignTreasuryView(heir.state,c)??null},exit:{year:s.currentYear,personal:s.credits,public:s.sovereignTreasury?.balance,endingJob:left.state.currentJobId,endingAgenda:getYearlySovereignAgenda(left.state,c).unlocked}});
}
console.log(JSON.stringify({source,policy:'Actual direct starters, actual council/hear/talk/release/appointment quote where available; controlled dead/remote/missing/foreign actor tickets denied. Actual adopted child and voluntary exit do not inherit public office. No fabricated replacement if no qualifying contact.'},null,2));
console.log(JSON.stringify({results},null,2));
