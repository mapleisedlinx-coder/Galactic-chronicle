import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import assert from 'node:assert/strict';

const files = new Map();
for (const root of ['src/data','public/data']) {
  for (const name of readdirSync(root,{recursive:true}).filter(n=>n.endsWith('.json'))) {
    const path=join(root,name);
    let data;
    try { data=JSON.parse(readFileSync(path,'utf8')); }
    catch(e){ throw Error(path+' '+e.message); }
    files.set(path,data);
    if(Array.isArray(data) && data.some(v=>v?.id)){
      const ids=new Set();
      for(const [i,row] of data.entries()) {
        assert(row?.id && !ids.has(row.id),path+' #'+i+' missing or duplicate id '+row?.id);
        ids.add(row.id);
      }
    }
  }
}

const factions=new Set(files.get('src/data/factions.json').map(f=>f.id));
for(const era of files.get('src/data/eras.json')){
  assert(era.bannerImage && existsSync(era.bannerImage),'src/data/eras.json '+era.id+' missing '+era.bannerImage);
  const path='public/data/jobs_'+era.id+'.json';
  const jobs=files.get(path);
  assert(jobs?.length,'missing '+path);
  const byId=new Map(jobs.map(j=>[j.id,j]));
  for(const job of jobs){
    const where=path+' '+job.id;
    assert(factions.has(job.faction),where+' unknown faction '+job.faction);
    assert(Number.isInteger(job.rankTier) && job.rankTier>0 && job.rankTier<=20,where+' invalid rank '+job.rankTier);
    const promotion=job.promotionPath;
    for(const target of [promotion?.nextJobId,...promotion?.branchJobIds??[]].filter(Boolean)){
      assert(byId.has(target),where+' missing promotion '+target);
      assert(byId.get(target).rankTier>=job.rankTier,where+' lower tier promotion '+target);
    }
  }
  const events='public/data/events_'+era.id+'.json';
  assert(files.get(events)?.length,'missing '+events);
}
const notes=files.get('src/data/field_notes.json');
for(const list of [notes.schools,notes.turningPoints]) {
  assert(list.length && new Set(list.map(r=>r.id)).size===list.length,'src/data/field_notes.json duplicate IDs');
}
for(const row of notes.schools) assert(new RegExp(row.pattern,'i') && row.mentor && row.rival,'school '+row.id);
for(const row of notes.turningPoints) assert(row.aid && row.record && Number.isInteger(row.year) && row.next,'dispatch '+row.id);
for(const name of ['bacta','mos-eisley','theed','coruscant','hangar','storm']) {
  assert(existsSync('public/art/'+name+'.webp'),'missing panorama '+name);
}
console.log('Checked',files.size,'catalogs and',files.get('src/data/eras.json').length,'era pairs.');
