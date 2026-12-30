// Single checked list for serial local runs and the CI matrix. No browser suite
// can be silently omitted, duplicated, or replaced by an unknown script.
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
const plan=JSON.parse(readFileSync(new URL('./browser-check-shards.json',import.meta.url),'utf8'));
assert.ok(Array.isArray(plan.all)&&plan.all.length>0,'No browser suites');
assert.equal(new Set(plan.all).size,plan.all.length,'Duplicate suite in all');
assert.ok(plan.shards&&typeof plan.shards==='object'&&!Array.isArray(plan.shards),'Invalid shard plan');
const names=Object.keys(plan.shards);
assert.ok(names.length>=2,'Missing browser shards');
for(const name of names){
 assert.match(name,/^[a-z0-9-]+$/);
 assert.ok(Array.isArray(plan.shards[name])&&plan.shards[name].length>0,`Empty shard: ${name}`);
}
const flattened=names.flatMap(name=>plan.shards[name]);
assert.deepEqual([...flattened].sort(),[...plan.all].sort(),'Browser shards must partition every listed test exactly once');
for(const suite of plan.all){
 assert.match(suite,/^check-[a-z0-9-]+$/);
 assert.ok(existsSync(new URL(`./${suite}.mjs`,import.meta.url)),`Missing browser suite: ${suite}`);
}
const [mode,name,...extra]=process.argv.slice(2);
assert.equal(extra.length,0,'Unexpected arguments');
if(mode==='--matrix'&&name===undefined) console.log(JSON.stringify({shard:names}));
else if(mode==='--all'&&name===undefined) console.log(plan.all.join('\n'));
else if(mode==='--shard'&&Object.hasOwn(plan.shards,name)) console.log(plan.shards[name].join('\n'));
else throw new Error('Usage: browser-check-shards.mjs --matrix | --all | --shard NAME');
