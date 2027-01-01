// Runner infrastructure regression tests. No Chromium or game needed; the
// real game gate list remains in run-browser-checks.sh.
import assert from 'node:assert/strict';
import { mkdtempSync,mkdirSync,copyFileSync,writeFileSync,readFileSync,readdirSync,rmSync } from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';

const root=mkdtempSync(join(tmpdir(),'gc-runner-qa-'));
try {
  mkdirSync(join(root,'scripts'));
  copyFileSync('scripts/run-browser-checks.sh',join(root,'scripts/run-browser-checks.sh'));
  copyFileSync('scripts/browser-check-shards.mjs',join(root,'scripts/browser-check-shards.mjs'));
  const definitions=[
    ['check-qa-fail',5131,'console.error("AssertionError: unexpected result"); console.error("page.screenshot: Timeout 100ms exceeded"); process.exitCode=7;'],
    ['check-qa-retry',5132,'if(process.env.GC_BROWSER_ARTIFACT_DIR.endsWith("attempt-1")) { console.error("page.screenshot: Timeout 100ms exceeded"); process.exitCode=1; }'],
    ['check-qa-pass',5133,''],
    ['check-qa-pass-fast',5134,''],
    ['check-qa-conflict',5133,''],
    ['check-qa-crash',5135,'if(process.env.GC_BROWSER_ARTIFACT_DIR.endsWith("attempt-1")) { console.error("Target page, context or browser has been closed"); process.exitCode=1; }'],
  ];
  const plan={all:definitions.slice(0,4).map(x=>x[0]),shards:{alpha:['check-qa-fail','check-qa-pass-fast'],beta:['check-qa-retry','check-qa-pass']}};
  const planPath=join(root,'scripts/browser-check-shards.json');
  writeFileSync(planPath,JSON.stringify(plan));
  for(const [name,port,action] of definitions) {
    writeFileSync(join(root,'scripts',name+'.mjs'), `// preview: {port: ${port}}
import {mkdirSync,writeFileSync,appendFileSync} from 'node:fs';
const dir=process.env.GC_BROWSER_ARTIFACT_DIR;
mkdirSync(dir,{recursive:true});
writeFileSync(dir+'/output.png','fixture');
appendFileSync('events.tsv', '${name}\\tstart\\t'+Date.now()+'\\t'+dir+'\\n');
await new Promise(r=>setTimeout(r,200));
appendFileSync('events.tsv', '${name}\\tend\\t'+Date.now()+'\\t'+dir+'\\n');
${action}
`);
  }
  function run(workers,suites) {
    const result=spawnSync('bash',['scripts/run-browser-checks.sh',...suites],{
      cwd:root,encoding:'utf8',env:{...process.env,CI:'true',CHROME_BIN:'unused',BROWSER_DEPS:'unused',GC_BROWSER_WORKERS:workers===null?'':String(workers),RUNNER_TEMP:root},
      timeout:20000,
    });
    assert.ifError(result.error);return result;
  }
  function events(){return readFileSync(join(root,'events.tsv'),'utf8').trim().split('\n').map(row=>row.split('\t'));}
  function clearEvents(){writeFileSync(join(root,'events.tsv'),'');}
  function concurrency(rows){let n=0,peak=0;for(const [,kind] of rows){n+=kind==='start'?1:-1;peak=Math.max(peak,n);assert.ok(n>=0);}assert.equal(n,0);return peak;}
  function started(rows){return rows.filter(x=>x[1]==='start').map(x=>x[0]);}
  let result=run(2,definitions.slice(0,4).map(x=>x[0]));
  assert.equal(result.status,1,result.stdout+result.stderr);
  let rows=events(),attempts=started(rows);
  assert.equal(concurrency(rows),2,'two lanes were actually occupied');
  assert.equal(attempts.filter(x=>x==='check-qa-fail').length,1,'assertion failure must not retry');
  assert.equal(attempts.filter(x=>x==='check-qa-retry').length,2,'screenshot failure must retry exactly once');
  assert.ok(attempts.includes('check-qa-pass')&&attempts.includes('check-qa-pass-fast'),'all later gates still run');
  assert.equal(new Set(rows.filter(x=>x[1]==='start').map(x=>x[3])).size,5,'unique suite/attempt artifacts');
  assert.match(result.stdout,/All 4 browser gates attempted/);
  const logRoot=join(root,'galactic-browser-logs');
  let runs=readdirSync(logRoot);
  assert.equal(runs.length,1);
  let files=readdirSync(join(logRoot,runs[0]));
  assert.ok(files.includes('check-qa-retry.log')&&files.includes('check-qa-retry.retry.log'));
  assert.ok(!files.includes('check-qa-fail.retry.log'));
  clearEvents();
  result=run(1,['check-qa-pass','check-qa-retry']);
  assert.equal(result.status,0,result.stdout+result.stderr);
  rows=events();assert.equal(concurrency(rows),1);
  assert.deepEqual(started(rows),['check-qa-pass','check-qa-retry','check-qa-retry']);
  assert.equal(readdirSync(logRoot).length,2,'separate invocation logs');
  clearEvents();
  result=run(2,['check-qa-pass','check-qa-conflict']);
  assert.equal(result.status,2);assert.match(result.stderr,/Conflicting Vite port/);
  assert.equal(readFileSync(join(root,'events.tsv'),'utf8'),'','collision rejected before any suite');
  result=run(2,['check-qa-pass','check-qa-pass']);
  assert.equal(result.status,2);assert.match(result.stderr,/Duplicate browser suite/);
  result=run(8,['check-qa-pass']);
  assert.equal(result.status,2);assert.match(result.stderr,/GC_BROWSER_WORKERS/);
  // Manifest paths must keep the complete gate set and avoid nested workers.
  const listed=spawnSync('bash',['scripts/run-browser-checks.sh','--list'],{cwd:root,encoding:'utf8',env:{...process.env,CHROME_BIN:'',BROWSER_DEPS:''}});
  assert.equal(listed.status,0,listed.stderr);
  assert.deepEqual(listed.stdout.trim().split('\n'),plan.all);
  clearEvents();
  result=run(null,['--shard','beta']);
  assert.equal(result.status,0,result.stdout+result.stderr);
  rows=events();assert.equal(concurrency(rows),1,'matrix defaults to one worker even on CI');
  assert.deepEqual(started(rows),['check-qa-retry','check-qa-retry','check-qa-pass']);
  clearEvents();
  result=run(2,['--shard','beta']);
  assert.equal(result.status,2);assert.match(result.stderr,/Matrix shards must use/);
  assert.equal(readFileSync(join(root,'events.tsv'),'utf8'),'');
  result=run(null,[]);
  assert.equal(result.status,1,result.stdout+result.stderr);
  rows=events();assert.equal(concurrency(rows),2,'standalone CI defaults to two workers');
  assert.deepEqual([...new Set(started(rows))].sort(),[...plan.all].sort());
  clearEvents();
  writeFileSync(planPath,JSON.stringify({...plan,shards:{...plan.shards,beta:['check-qa-pass']}}));
  result=run(1,['--shard','alpha']);
  assert.notEqual(result.status,0);assert.match(result.stderr,/partition every listed test/);
  assert.equal(readFileSync(join(root,'events.tsv'),'utf8'),'','invalid partition rejected before any gate');
  clearEvents();
  result=run(1,['check-qa-crash']);
  assert.equal(result.status,0,result.stdout+result.stderr);
  rows=events();
  assert.deepEqual(started(rows),['check-qa-crash','check-qa-crash'],'transient browser crash must retry exactly once');
  console.log('Browser runner synthetic QA PASS: bounded concurrency, all gates despite failure, assertion non-retry, screenshot/browser-crash retry, unique outputs, serial mode, port/duplicate validation, manifest list/partition, matrix single-worker enforcement, and standalone CI worker default.');
}finally{rmSync(root,{recursive:true,force:true});}
