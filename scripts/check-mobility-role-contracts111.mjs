// Risk-stratified actual job-entry contracts: 15 eras × six authority tracks.
// Controlled eligibility fixtures (stats/standing/credits); never inject an appointed job.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {BASE_CATALOG} from '../src/engine/catalog.ts';
import {buildCatalogForEra,makeSeededRng} from '../src/engine/testCatalog.ts';
import {createCharacter,applyForJob,canDefectToFaction,defectToFaction,getTravelCost,quoteCurrentVoyage,checkJobEligibility,getRequiredPlanetsForJob} from '../src/engine/engine.ts';
import {getActiveFactionsForEra,getJobById} from '../src/engine/catalogIndex.ts';
import {getJobMinimumAge} from '../src/engine/ageAndRoleGates.ts';
import {getBusinessTierFromJobId} from '../src/engine/businessEmpire.ts';
import {classifyCareerAuthorityTrack} from '../src/engine/governance/authority.ts';
import * as voyages from '../src/engine/frontier/hyperspace.ts';
import * as arrivals from '../src/engine/worldStory/arrivals.ts';
import {ensureFrontierState} from '../src/engine/frontier/state.ts';
import {actualCareerStation} from '../src/engine/careerNetwork.ts';
import {makeWorldCondition} from '../src/engine/livingGalaxy/world.ts';
import {ensureLivingGalaxy5} from '../src/engine/livingGalaxy5.ts';
import {evaluateBorderShiftImpact,resolveDisplacedCareerAction} from '../src/engine/borderShiftImpact.ts';
const baseline=process.argv.includes('--baseline'),out=process.argv.find(a=>a.startsWith('--out='))?.slice(6);
const board=(s,planet,c)=>baseline?voyages.initiateHyperspaceVoyage(s,planet,getTravelCost(s,planet,c),ensureFrontierState(s).selectedRouteId,c,()=>.99):voyages.boardQuotedVoyage(s,quoteCurrentVoyage(s,planet,c).ticket,c,()=>.99);
const resolveArrival=(s,c)=>{const view=baseline?s.worldStory.pendingArrival:arrivals.getWorldArrivalView(s,c);return baseline?arrivals.resolveWorldArrivalChoice(s,view.choices[0].id,c,()=>.99):arrivals.resolveWorldArrivalChoice(s,view.choices[0].ticket,c,()=>.99);};
const tracks=['civilian','force','military','political','criminal','business'],rows=[];
const track=j=>getBusinessTierFromJobId(j.id)?'business':(({corporate_science:'civilian',underworld:'criminal'})[classifyCareerAuthorityTrack(j).trackCategory]??classifyCareerAuthorityTrack(j).trackCategory);
const cents=x=>Math.round(x*100);
for(const [ei,era] of BASE_CATALOG.eras.entries()){
 const c=buildCatalogForEra(era.id),valid=new Set(getActiveFactionsForEra(c,era.id).map(f=>f.id));
 for(const [ti,path] of tracks.entries()){
  let selected=null;const refusals=[];
  const candidates=c.jobs.filter(j=>j.era.includes(era.id)&&j.rankTier===1&&valid.has(j.faction)&&track(j)===path&&getJobMinimumAge(j)<=30&&!j.requirements.originId).sort((a,b)=>a.riskLevel.annualFatalityChance-b.riskLevel.annualFatalityChance||a.id.localeCompare(b.id));
  const label=era.id+'/'+path;
  for(const job of candidates){
   let clock=1711112000000+(ei*6+ti)*10000;Date.now=()=>clock++;const rng=makeSeededRng(111500+ei*6+ti);Math.random=rng;
   const force=Boolean(job.requirements.force.requiredSensitive||job.requirements.force_sensitivity),required=getRequiredPlanetsForJob(job,c)[0];
   let s=createCharacter(c,{name:'Mobility role '+label,eraId:era.id,speciesId:job.requirements.species?.[0]??'human',factionId:job.faction,forceSensitive:force,startingAge:30,startingYear:era.startYear+1,homeworld:required?.name,sandboxRules:{difficulty:'standard',instability:0}},rng);
   s={...s,credits:50000.25,actionsRemaining:8,forceSensitive:force,forceLevel:force?100:0,forceAlignment:job.requirements.force.allowedAlignment?.includes('dark')?-90:job.requirements.force.allowedAlignment?.includes('light')?90:0,stats:{...s.stats,health:100,morale:100,intellect:100,charisma:100,combat:100},factionRep:Object.fromEntries(c.factions.map(f=>[f.id,90]))};
   if(required&&s.currentPlanetId!==required.id){const trip=board(s,required.id,c);if(!trip.success){refusals.push(trip.message);continue;}s=trip.state;if(s.worldStory?.pendingArrival){const a=resolveArrival(s,c);if(!a.success){refusals.push(a.message);continue;}s=a.state;}}
   const eligible=checkJobEligibility(s,job,c);if(!eligible.eligible){refusals.push(eligible.reasons[0]??'not eligible');continue;}
   const h=applyForJob(s,job.id,c);if(!h.success){refusals.push(h.message);continue;}s=h.state;
   assert.equal(s.currentJobId,job.id);assert.ok(s.careerHistory.some(x=>x.jobId===job.id));const station=actualCareerStation(s,c);
   const dest=['naboo','corellia','coruscant','tatooine'].find(x=>x!==s.currentPlanetId&&c.planets.some(p=>p.id===x));const q=quoteCurrentVoyage(s,dest,c);
   if(!q.allowed){selected={job:job.id,station:station?.employer.planetId??null,travelBlocked:q.reason,actualEntry:true};break;}
   const trip=board(s,dest,c);assert.ok(trip.success,trip.message);
   assert.equal(trip.state.currentPlanetId,dest);assert.equal(cents(s.credits-trip.state.credits),cents(q.fare));assert.equal(trip.state.actionsRemaining,s.actionsRemaining-q.apCost);
   assert.equal(trip.state.currentJobId,s.currentJobId,label+' visits do not transfer appointment');assert.deepEqual(trip.state.careerHistory,s.careerHistory,label+' actual job continuity');assert.equal(trip.state.factionId,s.factionId,label+' no automatic allegiance');assert.deepEqual(trip.state.ownedAssetIds,s.ownedAssetIds,label+' assets continuity');
   const alternate=c.factions.find(f=>valid.has(f.id)&&f.id!==s.factionId&&f.id!=='independent_civilian')?.id;
   const fixture={...trip.state,galacticState:{...trip.state.galacticState,planetControlOverrides:{...trip.state.galacticState.planetControlOverrides,[dest]:alternate}}};
   const impact=evaluateBorderShiftImpact(fixture,c,dest);assert.equal(impact.currentJobDisplaced,false,label+' remote visitor never falsely displaced');
   const locked=resolveDisplacedCareerAction(fixture,c,'transfer_regime');assert.equal(locked.success,false,label+' no automatic invented equivalent job');
   selected={job:job.id,station:station?.employer.planetId??null,actualEntry:true,destination:dest,travelPaid:q.fare,travelAp:q.apCost,remoteDisplaced:impact.currentJobDisplaced,remoteTransfer:locked.success,departureOptions:impact.transferOptions.map(o=>({id:o.id,available:o.available})),membershipNeutral:canDefectToFaction(s,'independent_civilian',c).eligible};
   break;
  }
  rows.push({era:era.id,path,candidates:candidates.length,selected,refusals:[...new Set(refusals)].slice(0,5)});
 }
}
const report={baseline,cells:rows.length,actualEntries:rows.filter(r=>r.selected).length,actualTrips:rows.filter(r=>r.selected?.destination).length,unavailable:rows.filter(r=>!r.selected).map(r=>({era:r.era,path:r.path,candidates:r.candidates,refusals:r.refusals})),rows};
if(out)fs.writeFileSync(out,JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify({...report,rows:undefined}));
