// Partition only manifest keys, never alter a seeded career simulation or its output.
import assert from 'node:assert/strict';
export function planCareerBatches(manifest,requested,seen,batchSize){
 assert.ok(Number.isSafeInteger(batchSize)&&batchSize>0&&batchSize<=30);
 assert.ok(Array.isArray(requested)&&new Set(requested).size===requested.length&&requested.every(i=>manifest[i]?.index===i));
 const groups=new Map(),remaining=requested.filter(i=>!seen.has(i));
 for(const i of remaining){const era=manifest[i].eraId;assert.ok(typeof era==='string'&&era);const group=groups.get(era)??[];group.push(i);groups.set(era,group);}
 // Keep each batch within one origin era. Reusable immutable catalogs are then
 // shared across rows in that worker; round-robin groups diversify early coverage.
 const batches=[];for(let start=0;;start+=batchSize){let added=0;for(const [era,ids] of groups){const batch=ids.slice(start,start+batchSize);if(batch.length){assert.ok(batch.every(i=>manifest[i].eraId===era));batches.push(batch);added++;}}if(!added)break;}
 const all=batches.flat(),unique=new Set(all);
 assert.equal(unique.size,remaining.length);assert.equal(all.length,remaining.length);assert.ok(remaining.every(i=>unique.has(i)&&!seen.has(i)));
 return batches;
}
