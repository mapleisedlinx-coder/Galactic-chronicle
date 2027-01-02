// Repeatable current-source release sentinel, separate from the frozen official audits.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {execFileSync,spawnSync} from 'node:child_process';
import {performance} from 'node:perf_hooks';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
process.chdir(root);
const args=process.argv.slice(2);
const arg=name=>args.find(a=>a.startsWith('--'+name+'='))?.slice(name.length+3);
assert.ok(args.every(a=>a==='--smoke'||/^--(?:difficulty|out|journal)=.+$/.test(a)),'usage: node scripts/check-release-sentinel.mjs [--smoke] [--difficulty=standard] [--out=/tmp/report.json] [--journal=/tmp/lives.jsonl]');
for(const k of ['difficulty','out','journal'])assert.ok(args.filter(a=>a.startsWith('--'+k+'=')).length<=1,'duplicate option '+k);
const smoke=args.includes('--smoke'),count=smoke?6:90,difficulty=arg('difficulty')??'standard';
assert.ok(['casual','standard','hard','survival'].includes(difficulty),'valid difficulty');
const out=arg('out'),journal=arg('journal');
for(const p of [out,journal].filter(Boolean))assert.ok(!fs.existsSync(p),'output must be fresh: '+p);
if(out&&journal)assert.notEqual(path.resolve(out),path.resolve(journal),'distinct outputs');

const git=(...a)=>execFileSync('git',a,{encoding:'utf8'}).trim();
const head=git('rev-parse','HEAD'),tree=git('rev-parse','HEAD^{tree}');
function cleanSource(){
  assert.equal(git('rev-parse','HEAD'),head,'source commit moved');
  assert.equal(git('status','--porcelain','--untracked-files=all','--','src','public','scripts','package.json','package-lock.json','bun.lock'),'','commit exact runtime, harness and dependencies before sentinel');
}
cleanSource();
const digest=p=>createHash('sha256').update(fs.readFileSync(p)).digest('hex');
const harnessHashes=Object.fromEntries(['scripts/check-release-sentinel.mjs','scripts/check-lifetimes.mjs','scripts/audit-story-rhythm113.mjs','package.json','bun.lock'].map(p=>[p,digest(p)]));
const targeted=[
 'src/engine/annualReceipt.test.ts',
 'src/engine/auditEconomyRegression.test.ts',
 'src/engine/transitionPosting110.test.ts',
 'src/engine/pulseCareerStation11.test.ts',
 'src/engine/sovereignDivergenceAge110.test.ts',
 'src/engine/careerTrainingCeiling.test.ts',
 'src/engine/familyReferral.test.ts',
 'src/engine/guardianMortality112.test.ts',
 'src/engine/guardianIntegrated112.test.ts',
 'src/engine/storageReliability109.test.ts',
 'src/engine/severeEconomy110.test.ts',
 'src/engine/guardianContinuity11.test.ts',
 'src/engine/careerCeiling110.test.ts',
 'src/engine/identityBelonging111.test.ts',
 'src/engine/livedIdentity111.test.ts',
 'src/engine/npcAutonomy111.test.ts',
 'src/engine/relationshipBoundaries.test.ts',
 'src/engine/allegianceMobility.test.ts',
 'src/engine/civicJurisdiction111.test.ts',
 'src/engine/mobilityResettlement112.test.ts',
 'src/engine/careerAttendance112.test.ts',
 'src/engine/lineageMobility112.test.ts',
 'src/engine/travelReceipt112.test.ts',
 'src/engine/mobilityTickets111.test.ts',
 'src/engine/housingMobility111.test.ts',
 'src/engine/connectedCareerTransit.test.ts',
 'src/engine/homecoming.test.ts',
 'src/engine/worldStoryEngine.test.ts',
 'src/engine/ageAppropriateMoments.test.ts',
 'src/engine/settlements.test.ts',
 'src/engine/familyRealism.test.ts',
 'src/engine/worldIdentityAudit.test.ts',
 'src/engine/householdResettlement112.test.ts',
 'src/engine/improvementsPlan.test.ts',
 'src/engine/distinctCareers113.test.ts',
 'src/engine/careerProjects113.test.ts',
 'src/engine/professionMastery113.test.ts',
 'src/engine/workplaceReview113.test.ts',
 'src/engine/enterpriseTender113.test.ts',
 'src/engine/careerArcIntegrity.test.ts',
 'src/engine/careerArcSettlement.test.ts',
 'src/engine/careerWork.test.ts',
 'src/engine/earnedCareerPromotion.test.ts',
 'src/engine/businessTreasury108.test.ts',
 'src/engine/lifePath.test.ts',
 'src/engine/recoveryFinance114.test.ts',
 'src/engine/housingRecovery114.test.ts',
 'src/engine/employmentRecovery114.test.ts',
 'src/engine/occupationalDispatch114.test.ts',
 'src/engine/personalRecovery114.test.ts',
 'src/engine/assetLienDisposal114.test.ts',
 'src/components/wayfindingRecovery114.test.ts',
 'src/engine/eraPrologue115.test.ts',
 'src/engine/historicalBoundary115.test.ts',
 'src/engine/historicalCrossroads115.test.ts',
 'src/engine/localDivergence115.test.ts',
 'src/engine/historicalAuthority115.test.ts',
 'src/engine/livingHistory.test.ts',
 'src/engine/apexReactiveDivergence.test.ts',
 'src/engine/sovereigntyActions.test.ts',
 'src/engine/sovereignPublicTreasury116.test.ts',
 'src/engine/sovereignAuthority116.test.ts',
 'src/engine/sovereignCouncil116.test.ts',
 'src/engine/sovereignAgenda.test.ts',
 'src/engine/authorityFreeActions.test.ts',
 'src/engine/bandThresholdDilemmas.test.ts',
 'src/engine/vaultCharter116.test.ts',
 'src/engine/navigation/releaseBriefing.test.ts',
 'src/engine/navigationAttention120.test.ts',
 'src/engine/catalogUnity120.test.ts',
 'src/engine/wayfinderUnity120.test.ts',
 'src/engine/offlinePack120.test.ts',
 'src/engine/appUpdater.test.ts',
 'src/engine/saveSlots.test.ts',
 'src/engine/regimeDecreeAuthority113.test.ts',
];
function run(argv,label){
 const started=performance.now();
 const result=spawnSync(process.execPath,argv,{encoding:'utf8',maxBuffer:32*1024*1024,cwd:root});
 const elapsedMs=Math.round(performance.now()-started);
 if(result.error||result.status!==0){process.stderr.write(result.stdout??'');process.stderr.write(result.stderr??'');throw Error(label+' failed ('+String(result.error??result.signal??result.status)+')');}
 return {stdout:result.stdout,elapsedMs};
}
const focused=run(['--import','tsx','--test','--test-reporter=tap','--test-concurrency=2',...targeted],'focused release checks');
const tests=Number(focused.stdout.match(/^# tests (\d+)$/m)?.[1]),passed=Number(focused.stdout.match(/^# pass (\d+)$/m)?.[1]),failed=Number(focused.stdout.match(/^# fail (\d+)$/m)?.[1]),skipped=Number(focused.stdout.match(/^# skipped (\d+)$/m)?.[1]),cancelled=Number(focused.stdout.match(/^# cancelled (\d+)$/m)?.[1]);
assert.ok(Number.isSafeInteger(tests)&&tests>0);
assert.equal(passed,tests,'all focused tests must pass');assert.equal(failed,0);assert.equal(skipped,0);assert.equal(cancelled,0);
const life=run(['--import','tsx','scripts/check-lifetimes.mjs',String(count),'0','--definitive','--work-policy=adaptive','--difficulty='+difficulty,'--seed-ambient','--release-sentinel',...(journal?['--rhythm-journal='+journal]:[])],'ordered life sentinel');
const result=JSON.parse(life.stdout.trim().split('\n').at(-1));
assert.equal(result.dynasties,count,'founder count');
assert.equal(result.lives,count,'actual completed lives');
const cells=Object.entries(result.matrix);
assert.equal(cells.length,count,'one case per intended matrix cell');
for(const [key,cell] of cells){assert.equal(cell.started,1,key+' started once');assert.equal(cell.completed,1,key+' completed once');assert.ok(cell.entered===0||cell.entered===1,key+' bounded actual entry');}
assert.equal(new Set(cells.map(([k])=>k.split('/')[0])).size,smoke?1:15,'origin era denominator');
assert.equal(new Set(cells.map(([k])=>k.split('/')[1])).size,6,'path denominator');
const audit=result.releaseSentinel;
assert.equal(audit.annualReceipts,result.years,'all advanced years reconciled');
assert.equal(audit.terminalIdentityChecks,count,'actual terminal identity roundtrips');
assert.equal(audit.ceilingRoutineAvailableYears+audit.ceilingNoRoutineYears,audit.ceilingYears,'ceiling observation denominator');
assert.equal(audit.ceilingDutyAttempts,audit.ceilingRoutineAvailableYears,'attempt actual offered routine');
assert.ok(audit.ceilingDutyPassed<=audit.ceilingDutyAccepted&&audit.ceilingDutyAccepted<=audit.ceilingDutyAttempts,'actual duty outcomes');
if(journal){
 const rows=fs.readFileSync(journal,'utf8').trimEnd().split('\n').map(JSON.parse);
 assert.equal(rows.length,count,'journal row count');
 for(const [i,row] of rows.entries()){assert.equal(row.case,i);assert.equal(row.seed,82000+i);assert.equal(row.ambientSeed,197000000+i);assert.equal(row.alive,false);}
}
cleanSource();
for(const [p,hash] of Object.entries(harnessHashes))assert.equal(digest(p),hash,'source/harness changed: '+p);
const report={
 schemaVersion:1,source:{commit:head,tree,harnessHashes,node:process.version,v8:process.versions.v8},
 scope:smoke?'six-case smoke (first origin only)':'fixed 90-case ordered current-source release sentinel',
 officialAuditCount:0,policy:{species:'human',difficulty,work:'adaptive promotion effort and lawful offered routine at catalogue ceiling',seed:'82000 + case',ambientSeed:'197000000 + case',order:'single process, origin then pathway',generations:1},
 focused:{files:targeted,tests,passed,failed,skipped,cancelled,wallMs:focused.elapsedMs},
 cohort:{started:count,completed:result.lives,actualIntendedEntries:cells.reduce((n,[,v])=>n+v.entered,0),annualYears:result.years,actualPromotions:result.promotions,actualElections:result.elections,regions:{ledgerYears:result.causalLedgerYears,recordCapYears:result.causalRecordCapYears,effectCapYears:result.causalEffectCapYears},...audit,wallMs:life.elapsedMs,cells:Object.fromEntries(cells)},
 ...(journal?{journal:{sha256:digest(journal),rows:count}}:{}),
 limitations:'Not a substitute for either official pinned audit, Android/browser checks, or human enjoyment measurement. No authored higher adjacent same-era posting is a catalogue-ceiling observation, not proof all targets are unobtainable. Duty availability includes AP and legal operation gate. No real player minigame execution claimed. Different policy from historical audits; do not apply it retrospectively.'
};
const json=JSON.stringify(report,null,2)+'\n';
if(out)fs.writeFileSync(out,json,{flag:'wx'});
process.stdout.write(json);
