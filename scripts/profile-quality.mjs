// Run with node --import tsx scripts/profile-quality.mjs. Disposable fixture only.
import {performance} from 'node:perf_hooks';
import {createHash} from 'node:crypto';
import {buildCatalogForEra} from '../src/engine/testCatalog.ts';
import {readFileSync} from 'node:fs';
import {checkJobEligibility,createJobEligibilityChecker} from '../src/engine/simulation/employment.ts';
import {quoteCurrentVoyage,getVoyageMapSummary} from '../src/engine/simulation/voyageQuote.ts';
import {getQuickTravelSummary} from '../src/engine/simulation/travel.ts';
import {computeTopArbitrageRoutes} from '../src/engine/tacticalFeedback.ts';
const c=buildCatalogForEra('age_of_rebellion');
const fixture=JSON.parse(readFileSync('scripts/fixtures/fleet.json','utf8'));
const s={...fixture,alive:true,age:45,currentJobId:null,prison:null,pendingTransitionId:null,pendingEventId:null,pendingCareerMilestoneId:null,
  currentPlanetId:'coruscant',credits:250000,forceSensitive:true,forceAlignment:22,forceLevel:66,
  careerHistory:Array.from({length:30},(_,i)=>({rankTier:Math.min(8,i+1),jobId:c.jobs[i].id,yearsServed:1})),
  loreMastery:{studiedLoreIds:(c.lore ?? []).slice(0,40).map(x=>x.id)},ownedStarshipIds:['yt_1300'],stats:{...fixture.stats,intellect:70,combat:65,charisma:60}};
function bench(label,fn,n=12){
 let digest;
 for(let i=0;i<3;i++)fn();
 const times=[];
 for(let i=0;i<n;i++){
   const start=performance.now();const v=fn();times.push(performance.now()-start);
   digest=createHash('sha256').update(JSON.stringify(v)).digest('hex').slice(0,16);
 }
 times.sort((a,b)=>a-b);console.log(JSON.stringify({label,medianMs:+times[Math.floor(n/2)].toFixed(3),minMs:+times[0].toFixed(3),digest}));
}
console.log(JSON.stringify({jobs:c.jobs.length,planets:c.planets.length}));
bench('career scan (individual)',()=>c.jobs.map(j=>checkJobEligibility(s,j,c)));
bench('career scan (batched)',()=>c.jobs.map(createJobEligibilityChecker(s,c)));
bench('travel overview',()=>getQuickTravelSummary(s,c));
bench('single-planet travel quote',()=>quoteCurrentVoyage(s,'naboo',c));
bench('interactive route map',()=>getVoyageMapSummary(s,c));
bench('market routes',()=>computeTopArbitrageRoutes(s,c,16));
