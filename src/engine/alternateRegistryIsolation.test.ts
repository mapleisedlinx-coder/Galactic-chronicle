import test from 'node:test';
import assert from 'node:assert/strict';
import { buildCatalogForEra } from './testCatalog';
import { createCharacter, getJobById, getJobsForEra, getEventById, getPromotionOptions } from './engine';
import { generateProceduralAlternateEra } from './governance/alternateEras';
import { catalogForCharacter, registerProceduralStateContent } from './governance/registry';
import { ensureGalacticTimelineState } from './governance/timeline';
import {declareCandidacy,runCampaignAction,resolveElectionDay,dismissPendingElectionResolution} from './elections';

test('alternate jobs and events are isolated to explicit saves and cannot pollute canonical catalogs',()=>{
 const c=buildCatalogForEra('age_of_rebellion');
 const a={...createCharacter(c,{name:'Fork A',eraId:'age_of_rebellion',factionId:'galactic_empire',startingAge:40},()=>.5),id:'fork-a'};
 const b={...a,id:'fork-b',name:'Fork B',factionId:'rebel_alliance'};
 const aa=generateProceduralAlternateEra(a,c,undefined,()=>.5), bb=generateProceduralAlternateEra(b,c,undefined,()=>.5);
 const ca={...a,currentJobId:aa.proceduralJobs[0].id,galacticState:{...ensureGalacticTimelineState(a,c),activeAlternateEra:aa}};
 const cb={...b,currentJobId:bb.proceduralJobs[0].id,galacticState:{...ensureGalacticTimelineState(b,c),activeAlternateEra:bb}};
 registerProceduralStateContent(ca); registerProceduralStateContent(cb);
 const n=getJobsForEra(c,a.eraId).length;
 assert.equal(getJobsForEra(c,a.eraId).some(j=>j.id.startsWith('alt_')),false);
 assert.equal(getJobById(c,aa.proceduralJobs[0].id),undefined);
 assert.equal(getJobById(c,aa.proceduralJobs[0].id,ca)?.faction,a.factionId);
 assert.equal(getJobById(c,aa.proceduralJobs[0].id,cb),undefined);
 assert.equal(getEventById(c,aa.proceduralEvents[0].id,cb),undefined);
 assert.equal(getEventById(c,aa.proceduralEvents[0].id,ca)?.prompt,aa.proceduralEvents[0].prompt);
 const scopedA=catalogForCharacter(c,ca),scopedB=catalogForCharacter(scopedA,cb);
 assert.equal(getJobsForEra(scopedA,a.eraId).length,n+aa.proceduralJobs.length);
 assert.equal(getJobsForEra(scopedB,b.eraId).length,n+bb.proceduralJobs.length);
 assert.equal(getJobById(scopedB,aa.proceduralJobs[0].id),undefined);
 assert.strictEqual(catalogForCharacter(scopedB,a),c);
 assert.ok(getPromotionOptions(ca,c).length>0);
 const legacy='alt_warmaster_age_of_rebellion_1';
 const legacyA={...ca,galacticState:{...ca.galacticState,activeAlternateEra:{...aa,proceduralJobs:[{...aa.proceduralJobs[1],id:legacy}]}}};
 const legacyB={...cb,galacticState:{...cb.galacticState,activeAlternateEra:{...bb,proceduralJobs:[{...bb.proceduralJobs[1],id:legacy}]}}};
 assert.equal(getJobById(c,legacy,legacyA)?.faction,a.factionId);
 assert.equal(getJobById(c,legacy,legacyB)?.faction,b.factionId);
 assert.equal(getJobById(c,legacy),undefined);
 const eid='proc_high_tier_summit_age_of_rebellion';
 const pa={...ca,pendingEventId:eid,pendingProceduralEvent:{...aa.proceduralEvents[0],id:eid,title:'A only'}};
 const pb={...cb,pendingEventId:eid,pendingProceduralEvent:{...bb.proceduralEvents[0],id:eid,title:'B only'}};
 assert.equal(getEventById(c,eid,pa)?.title,'A only');
 assert.equal(getEventById(c,eid,pb)?.title,'B only');
 assert.equal(getEventById(c,eid),undefined);
});

test('elected offices with identical era/faction/tier IDs belong only to their own saves',()=>{
 const c=buildCatalogForEra('age_of_rebellion');
 const a=createCharacter(c,{name:'Mayor A',eraId:'age_of_rebellion',factionId:'rebel_alliance',speciesId:'human',homeworld:'Lothal',startingAge:40},()=>.5);
 const b=createCharacter(c,{name:'Mayor B',eraId:'age_of_rebellion',factionId:'rebel_alliance',speciesId:'human',homeworld:'Ryloth',startingAge:40},()=>.6);
 const id='elected_municipal_rebel_alliance_age_of_rebellion';
 // Real local campaign filings and scheduled results; only title/salary are
 // controlled distinct terms below to detect accidental shared registry state.
 const elect=(person:typeof a,title:string,salary:number)=>{
  const base={...person,credits:60000,actionsRemaining:4,stats:{...person.stats,charisma:90,intellect:90},factionRep:{...person.factionRep,rebel_alliance:90}};
  const filing=declareCandidacy(base,'municipal',['hyperlane_prosperity','civic_relief'],c,()=>.5);assert.ok(filing.success,filing.message);
  const rally=runCampaignAction(filing.state,'rally',c,()=>.5);assert.ok(rally.success,rally.message);
  const camp=rally.state.electionState!.activeCampaign!;
  const leading={...rally.state,currentYear:camp.electionYear,age:rally.state.age+camp.electionYear-rally.state.currentYear,electionState:{...rally.state.electionState!,activeCampaign:{...camp,playerPollPct:80,rivalPollPct:15}}};
  const outcome=resolveElectionDay(leading,c,()=>.5);assert.ok(outcome.won);const held=dismissPendingElectionResolution(outcome.state);
  assert.equal(held.currentJobId,id);assert.ok(held.electionState?.heldOffice);
  return {...held,electionState:{...held.electionState!,heldOffice:{...held.electionState!.heldOffice!,officeTitle:title,equivalentSalary:salary}}};
 };
 const ca=elect(a,'Mayor A',7200),cb=elect(b,'Mayor B',14800);
 assert.notEqual(ca.id,cb.id);assert.equal(ca.electionState!.heldOffice!.planetId,'lothal');assert.equal(cb.electionState!.heldOffice!.planetId,'ryloth');
 const sa=catalogForCharacter(c,ca),sb=catalogForCharacter(sa,cb);
 assert.equal(getJobById(c,id),undefined);
 assert.equal(getJobById(sa,id)?.salary,7200);assert.equal(getJobById(sb,id)?.salary,14800);
 assert.equal(getJobById(sa,id,cb)?.title,'Mayor B');assert.equal(getJobById(sb,id,ca)?.title,'Mayor A');
 assert.equal(getJobById(c,id,JSON.parse(JSON.stringify(cb)))?.salary,14800);
 assert.equal(getJobsForEra(sa,a.eraId).some(j=>j.id===id),false);
 assert.strictEqual(catalogForCharacter(sb,a),c);
 assert.equal(getJobById(sb,id,a),undefined);
});
