// Read-only analysis of committed checkpoint records; no life simulation.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { jobsForEra } from '../src/engine/testCatalog.ts';
import { classifyCareerAuthorityTrack } from '../src/engine/governance/authority.ts';
import { getBusinessTierFromJobId } from '../src/engine/businessEmpire.ts';

const directory=process.argv[2] ?? 'audit/bulk-111';
const checkpoint=JSON.parse(fs.readFileSync(path.join(directory,'checkpoint.json'),'utf8'));
const manifest=JSON.parse(fs.readFileSync(path.join(directory,'manifest.json'),'utf8'));
const cases=new Map(manifest.groups.flatMap(g=>g.indices.map(i=>[i,g])));
const jobs=new Map();
const classify=job=>{if(getBusinessTierFromJobId(job.id))return 'business';const t=classifyCareerAuthorityTrack(job).trackCategory;return t==='corporate_science'?'civilian':t==='underworld'?'criminal':t;};
for(const era of manifest.eras)for(const j of jobsForEra(era)){
  const t=classify(j),e=jobs.get(j.id)??new Set();e.add(t);jobs.set(j.id,e);
}
const track=id=>!id?'none':jobs.get(id)?.size===1?[...jobs.get(id)][0]:'unresolved';
const readRows=dir=>fs.readdirSync(path.join(dir,'batches')).filter(f=>f.endsWith('.jsonl')).flatMap(f=>fs.readFileSync(path.join(dir,'batches',f),'utf8').trim().split('\n').filter(Boolean).map(JSON.parse));
const records=readRows(directory);
assert.equal(records.length,checkpoint.completed);
assert.equal(new Set(records.map(r=>r.case)).size,records.length);
assert.equal(new Set(records.map(r=>r.initialOwner)).size,records.length);
for(const r of records){const g=cases.get(r.case);assert.ok(g);assert.equal(r.era,g.era);assert.equal(r.difficulty,g.difficulty);assert.equal(r.pin,manifest.pin);assert.equal(r.initialOwner,r.finalOwner);assert.equal(r.initialAge,0);assert.equal(r.initialCredits,0);assert.equal(r.terminal,true);assert.equal(r.alive,false);}
const sum=(a,f)=>a.reduce((v,r)=>v+r[f],0);
const n=(a,p)=>a.filter(p).length;
const quantile=(a,f,p)=>{const v=a.map(r=>r[f]).sort((x,y)=>x-y);if(!v.length)return null;const i=(v.length-1)*p,j=Math.floor(i);return Math.round((v[j]+(v[Math.ceil(i)]-v[j])*(i-j))*100)/100;};
const median=(a,f)=>quantile(a,f,.5);
const percentiles=(a,f)=>Object.fromEntries([.1,.5,.9].map(p=>['p'+(p*100),quantile(a,f,p)]));
function summarize(a){
  const adult=a.filter(r=>r.finalAge>=18);
  const years=sum(a,'years'),salary=sum(a,'annualSalary'),living=sum(a,'annualLiving');
  return {n:a.length,adults:adult.length,years,receipts:sum(a,'receipts'),missing:sum(a,'missingReceipts'),reportedAnomalies:a.reduce((t,r)=>t+r.anomalies.length,0),
    revised:sum(a,'receiptsRevised'),negativeLives:n(a,r=>r.negativeYears>0),negativeYears:sum(a,'negativeYears'),negativeEnds:n(a,r=>r.finalCash<0),recoveredToNonnegativeTerminal:n(a,r=>r.negativeYears>0&&r.finalCash>=0),
    terminalLoans:n(a,r=>r.totalLoans>0),terminalLoanPrincipal:sum(a,'totalLoans'),unknownTerminalLoan:n(a,r=>r.totalLoans===null),medianFinalAge:median(a,'finalAge'),
    entered:n(a,r=>r.entered),firstJob:n(a,r=>!!r.firstJobId),firstJobAge:median(a.filter(r=>r.firstJobAge!==null),'firstJobAge'),
    cash:percentiles(a,'finalCash'),adultCash:percentiles(adult,'finalCash'),millionaireEnds:n(a,r=>r.finalCash>=1e6),adultMillionaireEnds:n(adult,r=>r.finalCash>=1e6),
    minFinalCash:Math.min(...a.map(r=>r.finalCash)),maxFinalCash:Math.max(...a.map(r=>r.finalCash)),salaryLives:n(a,r=>r.annualSalary>0),medianLifetimeSalary:median(a,'annualSalary'),
    salaryTotal:salary,salaryPerSimulatedYear:Math.round(salary/years),livingTotal:living,livingPerSimulatedYear:Math.round(living/years),
    pensionLives:n(a,r=>r.annualPension>0),pensionTotal:sum(a,'annualPension'),propertyIncomeLives:n(a,r=>r.annualPropertyNet!==0),propertyNetTotal:sum(a,'annualPropertyNet'),
    dividendLives:n(a,r=>r.annualCompanyDividends>0),dividendTotal:sum(a,'annualCompanyDividends'),medianPositiveDividends:median(a.filter(r=>r.annualCompanyDividends>0),'annualCompanyDividends'),arrearsLives:n(a,r=>r.companyArrearsYears>0),arrearsYears:sum(a,'companyArrearsYears'),
    passiveContributionLives:n(a,r=>r.annualPassiveContribution>0),passiveContribution:sum(a,'annualPassiveContribution'),wealthContributionLives:n(a,r=>r.annualWealthContribution>0),wealthContribution:sum(a,'annualWealthContribution'),
    medianHighestActualRank:median(a,'highestActualRank'),apexLives:n(a,r=>r.apexYears>0),apexYears:sum(a,'apexYears')};
}
const group=(f)=>Object.fromEntries([...new Set(records.map(f))].sort().map(k=>[k,summarize(records.filter(r=>f(r)===k))]));
const detail=r=>Object.fromEntries(['case','seed','ambientSeed','era','difficulty','path','firstJobId','firstJobAge','finalJob','finalAge','finalEra','finalFaction','years','entered','finalCash','minCash','maxCash','negativeYears','annualSalary','annualPension','annualPropertyNet','annualCompanyDividends','annualLiving','annualPassiveContribution','annualWealthContribution','highestActualRank','apexYears','companyArrearsYears','totalLoans'].map(k=>[k,r[k]]));
const sorted=(a,compare,limit)=>a.slice().sort(compare).slice(0,limit).map(detail);
const output={
  checkpoint:{pin:checkpoint.pin,tree:checkpoint.tree,manifestHash:checkpoint.manifestHash,goal:checkpoint.goal,completed:checkpoint.completed,remaining:checkpoint.remaining},
  aggregate:summarize(records),byDifficulty:group(r=>r.difficulty),byEra:group(r=>r.era),
  byIntendedPath:group(r=>r.path),byFirstObservedJobTrack:group(r=>track(r.firstJobId)),byTerminalJobTrack:group(r=>track(r.finalJob)),
  byEraDifficultyPath:group(r=>[r.era,r.difficulty,r.path].join('/')),
  byDifficultyIntendedPath:group(r=>r.difficulty+'/'+r.path),byDifficultyTerminalTrack:group(r=>r.difficulty+'/'+track(r.finalJob)),
  intendedEntryVsActualTerminal:group(r=>r.path+'/'+track(r.finalJob)),
  unresolvedFirstJobIds:[...new Set(records.filter(r=>track(r.firstJobId)==='unresolved').map(r=>r.firstJobId))],
  unresolvedTerminalJobIds:[...new Set(records.filter(r=>track(r.finalJob)==='unresolved').map(r=>r.finalJob))],
  negativeAnnualLives:sorted(records.filter(r=>r.negativeYears>0),(x,y)=>x.finalCash-y.finalCash,records.length),
  highestTerminalCash:sorted(records,(x,y)=>y.finalCash-x.finalCash,12),
  highestDividends:sorted(records.filter(r=>r.annualCompanyDividends>0),(x,y)=>y.annualCompanyDividends-x.annualCompanyDividends,10),
};
if(process.argv[3]){
 const priorDirectory=process.argv[3],priorCheckpoint=JSON.parse(fs.readFileSync(path.join(priorDirectory,'checkpoint.json'),'utf8')),prior=readRows(priorDirectory);
 assert.equal(priorCheckpoint.pin,checkpoint.pin);assert.equal(priorCheckpoint.manifestHash,checkpoint.manifestHash);assert.equal(prior.length,priorCheckpoint.completed);assert.equal(new Set(prior.map(r=>r.case)).size,prior.length);
 const current=new Map(records.map(r=>[r.case,r])),olderIds=new Set(prior.map(r=>r.case));
 for(const row of prior)assert.deepEqual(current.get(row.case),row,'prior case '+row.case+' unchanged');
 const delta=records.filter(r=>!olderIds.has(r.case));
 const partialGap=r=>r.finalCash-r.annualSalary-r.annualPension-r.annualPropertyNet-r.annualCompanyDividends+r.annualLiving+r.annualPassiveContribution+r.annualWealthContribution;
 output.delta={priorCount:prior.length,unchangedPrior:prior.length,summary:summarize(delta),negative:sorted(delta.filter(r=>r.negativeYears>0),(a,b)=>a.finalCash-b.finalCash,delta.length),
  // Selected lines only. This residual is not a reconciled wealth gap.
  omittedSourcesResidualExtremes:delta.slice().sort((a,b)=>partialGap(b)-partialGap(a)).slice(0,10).map(r=>({...detail(r),partialResidual:partialGap(r)}))};
}
assert.equal(output.aggregate.years,checkpoint.annualYears);
assert.equal(output.aggregate.receipts,checkpoint.receipts);
console.log(JSON.stringify(output,null,2));
