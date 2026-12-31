// Controlled normal high-rank appointment fixtures, not naturally earned
// promotions. Each job ID, age and open career row comes from the actual catalog.
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {buildCatalogForEra,makeSeededRng} from '../src/engine/testCatalog.ts';
import {createCharacter} from '../src/engine/engine.ts';
import {recruitSubordinate,issueSubordinateOrder,tickCommandHierarchyYear,getEffectiveCommandTier} from '../src/engine/commandHierarchy.ts';
import {ensureGalacticTimelineState} from '../src/engine/governance/timeline.ts';
import {applySupremacyAscensionAck,getPendingSupremacyAscensionTier} from '../src/engine/governance/supremacy.ts';
export function runSignedAuthorityChecks(){
const c=buildCatalogForEra('reign_of_empire');
const base=createCharacter(c,{name:'Authority finance QA',eraId:'reign_of_empire',speciesId:'human',factionId:'galactic_empire',startingAge:30,homeworld:'Coruscant'},makeSeededRng(112151));
function rank(tier,credits){
 const j=c.jobs.find(x=>x.faction==='galactic_empire'&&x.rankTier===tier&&!x.civilianInstitution&&x.era.includes(base.eraId));assert.ok(j);
 const age=Math.max(base.age,j.requirements.minAge,45);
 return {...base,age,credits,currentJobId:j.id,highestRankTier:tier,yearsInCurrentJob:2,careerHistory:[{jobId:j.id,title:j.title,factionId:j.faction,rankTier:tier,startYear:base.currentYear-2,endYear:null,yearsServed:2}],actionsRemaining:5};
}
let s=rank(3,5000);assert.ok(getEffectiveCommandTier(s,c).canDelegate);
const hired=recruitSubordinate(s,c,'counter_intel',()=>.2);assert.ok(hired.success,hired.message);s={...hired.state,credits:-741.25};
const order=issueSubordinateOrder(s,s.commandState.subordinates[0].id,'delegate_field_op',c,()=>0);assert.ok(order.success,order.message);
const annual=tickCommandHierarchyYear(s,c);
const rows=[{id:'actual recruited subordinate zero-cash direct action',opening:s.credits,closing:order.state.credits,expected:s.credits,message:order.message},{id:'actual recruited subordinate zero-cash annual action',opening:s.credits,closing:annual.credits,expected:s.credits}];
s=rank(15,-741.25);
const g=ensureGalacticTimelineState(s,c);
s={...s,acknowledgedSupremacyTier:0,galacticState:{...g,galacticStability:30,factionPowerBalance:{...g.factionPowerBalance,[s.factionId]:40}}};
assert.equal(getPendingSupremacyAscensionTier(s,c),15);
const ack=applySupremacyAscensionAck(s,c,()=>0);assert.ok(ack.reaction);assert.equal(ack.reaction.kind,'pushback');
rows.push({id:'actual eligible controlled organic supremacy ack',opening:s.credits,closing:ack.state.credits,expected:s.credits+ack.reaction.tributeDelta,reportedDelta:ack.reaction.tributeDelta,job:s.currentJobId});
for(const row of rows)assert.equal(row.closing,row.expected,row.id);
return rows;
}
if(process.argv[1]===fileURLToPath(import.meta.url))console.log(JSON.stringify(runSignedAuthorityChecks(),null,2));
