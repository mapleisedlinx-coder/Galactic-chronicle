// Non-counting tests; input is the actual independently executed smoke JSONL.
// No official controller or manifest writes.
import fs from 'node:fs';
import {gunzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
import test from 'node:test';
import {validateCareerResult} from './job-career-result-validation.mjs';
import {captureAppointment} from './job-career-worker.mjs';
import {buildCatalogForEra,makeSeededRng} from '../../src/engine/testCatalog.ts';
import {createCharacter,applyForJob} from '../../src/engine/engine.ts';
import {checkJobEligibility,resignFromJob} from '../../src/engine/simulation/employment.ts';
const input=process.env.CAREER_SMOKE_JOURNALS?.split(':')??[];
const manifest=gunzipSync(fs.readFileSync('docs/audit/job-career-phase2-manifest.jsonl.gz')).toString().trimEnd().split('\n').map(JSON.parse);
const ctx={pin:'fee8dcc98221849ce7cb6f085c46d373c5c57c96',mode:'non-counting-smoke',legacyQualificationSmoke:true,hash:'73bb2ab7e8daef25a874ea71567b3876adb0478539e754e8ceb69cebe834b885'};
const actual=input.flatMap(f=>fs.readFileSync(f,'utf8').trimEnd().split('\n').map(JSON.parse));
test('actual same-ID same-year rehire has distinct exact history index/key and closed former source',()=>{
 const c=buildCatalogForEra('old_republic'),s=createCharacter(c,{name:'Rehire QA',eraId:'old_republic',speciesId:'human',factionId:'independent_civilian',startingAge:24},makeSeededRng(7731));
 const j=c.jobs.find(j=>j.rankTier===1&&j.faction==='independent_civilian'&&checkJobEligibility(s,j,c).eligible);assert.ok(j);
 const hire=applyForJob(s,j.id,c);assert.ok(hire.success);
 const a=captureAppointment(hire.state,c);assert.ok(a.valid&&a.stationKind==='verified-adult');
 const resigned=resignFromJob(hire.state,c);assert.notEqual(resigned,hire.state);assert.equal(resigned.currentJobId,null);assert.equal(resigned.careerHistory[a.historyIndex].endYear,s.currentYear);
 const rehired=applyForJob(resigned,j.id,c);assert.ok(rehired.success);
 const b=captureAppointment(rehired.state,c);assert.ok(b.valid);assert.equal(a.jobId,b.jobId);assert.equal(a.startYear,b.startYear);assert.ok(b.historyIndex>a.historyIndex);assert.notEqual(a.key,b.key);
});
test('actual schema-v2 smoke records validate and adversarial edits cannot become official career ends',()=>{
 assert.ok(actual.length>=7,'supply actual smoke NDJSON; not a synthetic validity test');
 for(const r of actual)assert.deepEqual(validateCareerResult(r,manifest[r.index],ctx),[],String(r.index));
 const good=actual.find(r=>r.status==='career-ended'&&r.careerChain.length>2&&r.terminalReceipt);assert.ok(good);
 const cases=[
  x=>x.seed++,
  x=>x.attempts[0].attemptSeed++,
  x=>x.entry.jobId='wrong-role',
  x=>x.careerChain[0].appointment.history.endYear=x.entry.year,
  x=>x.careerChain[0].appointment.employerId='invented/wrong/site',
  x=>x.careerChain[0].continuation.toKey='wrong successor',
  x=>x.careerChain[1].appointment.historyIndex=x.careerChain[0].appointment.historyIndex,
  x=>x.careerEnd.closedHistory.endYear=null,
  x=>x.terminalReceipt.receipt.closingCredits++,
  x=>x.careerEnd.actualCashDelta+=999,
  x=>x.finalAge++,
  x=>x.finalYear++,
  x=>x.actualYears++,
  x=>x.careerChain[0].end.age++,
  x=>x.careerChain[1].appointment.age++,
  x=>x.actualEntry=false,
  x=>x.auditMode='official',
 ];
 for(const [i,mutate] of cases.entries()){const forged=structuredClone(good);mutate(forged);assert.ok(validateCareerResult(forged,manifest[good.index],ctx).length,'tamper '+i);}
 const refused=actual.find(r=>!r.actualEntry&&r.attemptCount===3);assert.ok(refused);assert.equal(refused.status,'entry-ineligible');assert.equal(refused.careerEnd,null);assert.equal(refused.actualYears,0);
});
