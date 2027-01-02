// Controlled normal high-rank appointment fixtures, not naturally earned
// promotions. Each job ID, age and open career row comes from the actual catalog.
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {buildCatalogForEra,makeSeededRng} from '../src/engine/testCatalog.ts';
import {createCharacter} from '../src/engine/engine.ts';
import {recruitSubordinate,issueSubordinateOrder,tickCommandHierarchyYear,getEffectiveCommandTier} from '../src/engine/commandHierarchy.ts';
import {ensureGalacticTimelineState} from '../src/engine/governance/timeline.ts';
import {applySupremacyAscensionAck,evaluateSupremacyGalaxyReaction,getPendingSupremacyAscensionTier} from '../src/engine/governance/supremacy.ts';
import {withFixtureCurrentAppointment} from '../src/testing/careerProofFixture.ts';
import {governingAppointment} from '../src/engine/governance/historicalAuthority.ts';
export function runSignedAuthorityChecks(){
const c=buildCatalogForEra('reign_of_empire');
const base=createCharacter(c,{name:'Authority finance QA',eraId:'reign_of_empire',speciesId:'human',factionId:'galactic_empire',startingAge:30,homeworld:'Coruscant'},makeSeededRng(112151));
function rank(tier,credits){
 const id=tier===3?'imp_stormtrooper_sgt':'reign_of_empire_imp_mythic_supreme_lord_admiral';
 const j=c.jobs.find(x=>x.id===id&&x.rankTier===tier);assert.ok(j);
 const age=Math.max(base.age,j.requirements.minAge,45);
 return withFixtureCurrentAppointment({...base,age,credits,currentJobId:j.id,highestRankTier:tier,yearsInCurrentJob:2,actionsRemaining:5},c);
}
let s=rank(3,5000);assert.ok(getEffectiveCommandTier(s,c).canDelegate);
const hired=recruitSubordinate(s,c,'counter_intel',()=>.2);assert.ok(hired.success,hired.message);s={...hired.state,credits:-741.25};
const order=issueSubordinateOrder(s,s.commandState.subordinates[0].id,'delegate_field_op',c,()=>0);assert.ok(order.success,order.message);
const annual=tickCommandHierarchyYear(s,c);
const rows=[{id:'actual recruited subordinate zero-cash direct action',opening:s.credits,closing:order.state.credits,expected:s.credits,message:order.message},{id:'actual recruited subordinate zero-cash annual action',opening:s.credits,closing:annual.credits,expected:s.credits}];
s=rank(15,-741.25);
const g=ensureGalacticTimelineState(s,c);
s={...s,acknowledgedSupremacyTier:0,galacticState:{...g,galacticStability:30,factionPowerBalance:{...g.factionPowerBalance,[s.factionId]:40}}};
assert.ok(governingAppointment(s,c));assert.equal(getPendingSupremacyAscensionTier(s,c),15);
const ack=applySupremacyAscensionAck(s,c,()=>0);assert.ok(ack.reaction);assert.equal(ack.reaction.kind,'pushback');
assert.equal(ack.reaction.tributeDelta,0);const annualReaction=evaluateSupremacyGalaxyReaction(ack.state,c,'annual',ack.state.currentYear+1,()=>0);assert.ok(annualReaction);assert.equal(annualReaction.tributeDelta,0);
rows.push({id:'actual eligible controlled organic supremacy ack; no private public tribute',opening:s.credits,closing:ack.state.credits,expected:s.credits,reportedDelta:ack.reaction.tributeDelta,annualReportedDelta:annualReaction.tributeDelta,job:s.currentJobId});
for(const row of rows)assert.equal(row.closing,row.expected,row.id);
return rows;
}
if(process.argv[1]===fileURLToPath(import.meta.url))console.log(JSON.stringify(runSignedAuthorityChecks(),null,2));
