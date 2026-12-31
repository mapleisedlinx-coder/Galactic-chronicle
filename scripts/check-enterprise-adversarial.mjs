// Explicit controlled fixtures for old bypass reproduction; not natural playthroughs.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {buildCatalogForEra,makeSeededRng} from '../src/engine/testCatalog.ts';
import {createCharacter,applyForJob,getAnnualEconomyBreakdown,ageUpYear,getJobsForEra} from '../src/engine/engine.ts';
import {activateWorld} from '../src/engine/livingWorld.ts';
import {getBusinessTierFromJobId,computeBusinessEmpireSnapshot, syncBusinessEmpireOnJobChange, runBusinessGovernmentContract, getBusinessGovernmentContractPreview,advanceBusinessEmpireOnAgeUp} from '../src/engine/businessEmpire.ts';
import {opening} from '../src/engine/regions.ts';
import {ensureLivingGalaxy5} from '../src/engine/livingGalaxy5.ts';
import {makeWorldCondition} from '../src/engine/livingGalaxy/world.ts';
const c=buildCatalogForEra('old_republic'), rows=[];
const base=activateWorld({...createCharacter(c,{name:'Enterprise controlled stress',eraId:'old_republic',speciesId:'human',factionId:'independent_civilian',startingAge:30},makeSeededRng(108)),credits:50000,actionsRemaining:8,id:'enterprise-audit'});
const source=(receipt,id)=>receipt.lines.filter(l=>l.sourceId===id).reduce((a,l)=>a+l.amount,0);
for(const difficulty of ['standard','hard','survival']){
 // Deliberate mature holdings fixture. No claim of naturally earned firm size.
 const portfolio={...base,sandboxRules:{difficulty},world:{...base.world,land:{[base.currentPlanetId]:5},role:0,rank:2,firms:[{kind:0,staff:8,product:4,sites:4,crisis:false,lastProfit:0}]}};
 const q=getAnnualEconomyBreakdown(portfolio,c,true),after=ageUpYear(portfolio,c,()=>.97),a=after.lastBudget.receipt;
 const t1=getJobsForEra(c,base.eraId).find(x=>getBusinessTierFromJobId(x.id)===1),t2=getJobsForEra(c,base.eraId).find(x=>getBusinessTierFromJobId(x.id)===2);
 const hired=applyForJob({...base,sandboxRules:{difficulty}},t1.id,c);assert.ok(hired.success);
 const founder=hired.state,fq=getAnnualEconomyBreakdown(founder,c,true);
 // Explicit synthetic Tier2 to exercise a tender (not natural promotion evidence).
 const tenderFounder=syncBusinessEmpireOnJobChange({...founder,currentJobId:t2.id,actionsRemaining:8},c);
 const tenderQuote=getBusinessGovernmentContractPreview(tenderFounder,c),pending={...tenderFounder,pendingEventId:'qa-pending'};
 const tender=runBusinessGovernmentContract(pending,c);
 // Same legal T1 founder, controlled severe economic shock and regulatory heat.
 const planet=c.planets.find(p=>p.id===founder.currentPlanetId),winds=opening(founder,c);
 const living=ensureLivingGalaxy5(founder,c);
 const condition=makeWorldCondition(planet.id,planet.name,'blockade',founder.currentYear,3,founder.factionId,'Controlled adverse environment','QA fixture');
 const t20=getJobsForEra(c,base.eraId).find(x=>getBusinessTierFromJobId(x.id)===20);
 const mature=syncBusinessEmpireOnJobChange({...founder,currentJobId:t20.id},c);
 const distressed={...mature,businessEmpire:{...mature.businessEmpire,staffCount:250000,isPublic:true},galactic_heat:100,winds:{...winds,regions:winds.regions.map(r=>r.name===planet.region?{...r,jobs:0}:r)},livingGalaxy5:{...living,worldConditions:{...living.worldConditions,[planet.id]:condition}}};
 const snap=computeBusinessEmpireSnapshot(distressed,c),next=advanceBusinessEmpireOnAgeUp(distressed,{...distressed,currentYear:distressed.currentYear+1,age:distressed.age+1},c);
 rows.push({difficulty,worldForecast:source(q.receipt,'world-income'),worldActual:source(a,'world-income'),passiveForecast:source(q.receipt,'difficulty-passive-contribution'),passiveActual:source(a,'difficulty-passive-contribution'),ownerSalary:fq.salary,pendingTenderEligible:tenderQuote.canFulfill,pendingTenderSucceeded:tender.success,pendingTenderHouseholdGain:tender.state.credits-pending.credits,distressed:{revenue:snap.annualRevenue,cost:snap.annualOperatingCost,signedNet:snap.annualNetProfit-snap.annualOperatingLoss,loss:snap.annualOperatingLoss,ownerPay:snap.annualOwnerCompensation,householdChange:next.credits-distressed.credits,history:next.businessEmpire?.history?.at(-1),businessKeys:Object.keys(next.businessEmpire??{})}});
}
console.log(JSON.stringify(rows,null,2));if(process.argv[2])fs.writeFileSync(process.argv[2],JSON.stringify(rows,null,2)+'\n');
