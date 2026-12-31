/**
 * Static inventory only; does not run any career/lifetime simulation.
 * Run from the repository root: node --import tsx scripts/audit/generate-job-career-manifest.ts
 * This dedicated audit branch intentionally does not change production runtime.
 */
import fs from 'node:fs';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { gzipSync } from 'node:zlib';
import { BASE_CATALOG } from '../../src/engine/catalog';
import { buildCatalogForEra } from '../../src/engine/testCatalog';
import { getJobArchetype } from '../../src/engine/careerCategories';
import { getRequiredPlanetsForJob } from '../../src/engine/jobLocation';
import { getJobMinimumAge } from '../../src/engine/ageAndRoleGates';

const SOURCE = 'fee8dcc98221849ce7cb6f085c46d373c5c57c96';
const TREE = '488749ad8e4fa1549edbab8a07c9a216be18bce5';
const EXPECTED_SHA = '73bb2ab7e8daef25a874ea71567b3876adb0478539e754e8ceb69cebe834b885';
const OUTPUT = 'docs/audit';
const sha = (data: string | Buffer) => crypto.createHash('sha256').update(data).digest('hex');
const git = (...args: string[]) => execFileSync('git', args, {encoding:'utf8'}).trim();
if (git('rev-parse', SOURCE+'^{tree}') !== TREE) throw new Error('Pinned source tree is unavailable or mismatched.');
// The audit-only branch may add documentation/scripts, never change the catalog,
// engine, package or dependency versions underpinning this frozen inventory.
git('diff', '--quiet', SOURCE, '--', 'src', 'public', 'package.json', 'package-lock.json');

const total = {
 rows:0,rank1:0,linked:0,terminal:0,validAdjacent:0,missingCanonical:0,
 species:0,location:0,force:0,education:0,origin:0,activeFactionMissing:0,
 youth:0,civilianInstitution:0,serviceGroup:0
};
type Counts = typeof total;
const counterKeys = Object.keys(total) as Array<keyof Counts>;
const ids = new Set<string>(), titles = new Set<string>(), paths = new Set<string>();
const families: Record<string,number> = {}, tiers: Record<string,number> = {};
const inventory: string[] = [];
const rows = BASE_CATALOG.eras.flatMap(e => {
 const c = buildCatalogForEra(e.id);
 const map = new Map(c.jobs.map(j => [j.id,j]));
 const n: Counts = Object.fromEntries(counterKeys.map(key=>[key,0])) as Counts;
 const distinct = new Set<string>();
 const result = c.jobs.map(j => {
  const archetype=getJobArchetype(j), location=getRequiredPlanetsForJob(j,c).map(p=>p.id);
  n.rows++; ids.add(j.id); titles.add(j.title); distinct.add(j.id);
  families[archetype]=(families[archetype]||0)+1;
  tiers[j.rankTier]=(tiers[j.rankTier]||0)+1;
  const link=j.promotionPath.nextJobId;
  if(link) {
   n.linked++; const p=map.get(link);
   if(!p)n.missingCanonical++;
   else if(p.rankTier===j.rankTier+1)n.validAdjacent++;
  } else n.terminal++;
  if(j.rankTier===1){n.rank1++;paths.add(e.id+'|'+j.id);}
  if(j.requirements.species?.length)n.species++;
  if(location.length)n.location++;
  if(j.requirements.force.requiredSensitive)n.force++;
  if(j.requirements.education)n.education++;
  if(j.requirements.originId)n.origin++;
  if(!e.activeFactions.includes(j.faction))n.activeFactionMissing++;
  if(j.requirements.minAge<16)n.youth++;
  if(j.civilianInstitution)n.civilianInstitution++;
  if(j.serviceGroup)n.serviceGroup++;
  return {
   eraId:e.id,jobId:j.id,title:j.title,tier:j.rankTier,faction:j.faction,archetype,
   nextJobId:link,branchJobIds:j.promotionPath.branchJobIds??[],minimumAge:getJobMinimumAge(j),
   species:j.requirements.species??[],location,requiresForce:j.requirements.force.requiredSensitive,
   origin:j.requirements.originId??null,educationDescription:j.requirements.education??null,
   civilianInstitution:j.civilianInstitution?.lineId??null,serviceGroup:j.serviceGroup??null,
   startClass:j.rankTier===1?'qualified-entry':'controlled-higher-rank',
   source:SOURCE
  };
 });
 for(const k of counterKeys)total[k]+=n[k];
 inventory.push(JSON.stringify({era:e.id,...n,uniqueIds:distinct.size}));
 return result;
}).sort((a,b)=>a.eraId.localeCompare(b.eraId,'en-US')||a.jobId.localeCompare(b.jobId,'en-US'));
inventory.push(JSON.stringify({total,uniqueJobIds:ids.size,uniqueTitles:titles.size,rank1Paths:paths.size,families,tiers}));

const seeds=new Set<number>();
const manifest=rows.map((row,index)=>{
 let attempt=0,seed:number;
 do {
  seed=crypto.createHash('sha256')
   .update(SOURCE+'|'+row.eraId+'|'+row.jobId+'|'+attempt++)
   .digest().readUInt32LE(0);
 } while(seeds.has(seed));
 seeds.add(seed);
 return JSON.stringify({index,seed,...row});
}).join('\n')+'\n';
const hash=sha(manifest);
if(rows.length!==12652||ids.size!==rows.length||seeds.size!==rows.length||
 BASE_CATALOG.eras.length!==15||total.rank1!==1079||total.missingCanonical!==0||hash!==EXPECTED_SHA)
 throw new Error('Frozen catalog/manifest mismatch: '+JSON.stringify({rows:rows.length,uniqueIds:ids.size,seeds:seeds.size,hash}));
fs.mkdirSync(OUTPUT,{recursive:true});
const compressed=gzipSync(manifest,{level:9});
fs.writeFileSync(OUTPUT+'/job-career-phase2-manifest.jsonl.gz',compressed);
fs.writeFileSync(OUTPUT+'/job-career-phase2-inventory.jsonl',inventory.join('\n')+'\n');
fs.writeFileSync(OUTPUT+'/job-career-phase2-checksums.json',JSON.stringify({
 source:SOURCE,tree:TREE,eras:BASE_CATALOG.eras.length,rows:rows.length,uniqueSeeds:seeds.size,
 sha256Uncompressed:hash,sha256Gzip:sha(compressed)
},null,2)+'\n');
console.log(JSON.stringify({rows:rows.length,uniqueSeeds:seeds.size,sha256:hash,compressedBytes:compressed.length}));
