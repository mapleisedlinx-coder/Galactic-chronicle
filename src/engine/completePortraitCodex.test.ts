import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { BASE_CATALOG } from './catalog';
import { buildCatalogForEra } from './testCatalog';
import { deriveCharacterVisual } from './characterVisual';
import { portraitSpeciesId, selectCinematicPortrait } from './portraitArt';
import { rolePortraitSrc } from './jobPortrait';
import { getJobMinimumAge } from './ageAndRoleGates';
import type { JobData } from './types';
import { playerPortrait } from './starlight';
import { createCharacter } from './engine';

test('Every currently playable species and eligible era job has a local cinematic illustration without changing the citizen identity',()=>{
 const species=new Set<string>(), paths=new Set<string>(), atlases=new Set<string>();
 let jobCount=0,checked=0;
 const local=(src:string)=>existsSync('public/'+src.replace(/^\.\//,''));
 for(const era of BASE_CATALOG.eras){
  const c=buildCatalogForEra(era.id);
  const representatives=new Map<string,JobData>();
  for(const j of c.jobs){
   jobCount++;
   const art=rolePortraitSrc(j);
   assert.ok(art&&local(art),j.id+' missing local role portrait');
   paths.add(art);
   // All job records are checked; sample the actual distinct art pathways for
   // the cross-product with every species that can exist in this era.
   const key=art+'|'+j.faction+'|'+(j.requirements.species??[]).join(',')+'|'+j.rankTier;
   if(!representatives.has(key))representatives.set(key,j);
  }
  for(const sp of era.speciesPool){
   species.add(sp.id);
   assert.equal(portraitSpeciesId(sp.name),sp.id,sp.name);
   for(const gender of ['male','female'] as const){
    const plain={name:'Portrait QA '+sp.id,gender,speciesId:sp.id,factionId:'independent_civilian',age:30};
    const base=deriveCharacterVisual(plain);
    assert.equal(base.speciesId,sp.id);
    const face=selectCinematicPortrait(base,30);
    assert.ok(local(face.src),sp.id);
    atlases.add(face.src);
    for(const j of representatives.values()){
     if(j.requirements.species?.length&&!j.requirements.species.includes(sp.id))continue;
     const age=Math.max(30,getJobMinimumAge(j));
     const previous=selectCinematicPortrait(deriveCharacterVisual({...plain,age}),age);
     const worker=deriveCharacterVisual({...plain,age,job:j,currentJobId:j.id,jobTitle:j.title,factionId:j.faction});
     const employed=selectCinematicPortrait(worker,age);
     assert.equal(worker.speciesId,sp.id,j.id);
     assert.equal(employed.lineage,previous.lineage,j.id+' changed identity on employment');
     assert.ok(local(employed.src),j.id);
     checked++;
    }
   }
  }
 }
 assert.equal(jobCount,12652);
 assert.equal(species.size,17);
 assert.ok(paths.size>=30,'separate profession artwork paths');
 assert.ok(atlases.size>=12,'distinct species atlas assets');
 assert.ok(checked>5000,'cross-product of real jobs and species');
 console.log(`Portrait integration: ${jobCount} jobs; ${species.size} playable species; ${paths.size} job portrait assets; ${checked} species/role/age cases.`);
});

test('Assigned battle droid construction is retained after service release, not derived from a later job',()=>{
 const c=buildCatalogForEra('clone_wars');
 const s=createCharacter(c,{name:'BX-427',speciesId:'droid',factionId:'cis_separatists',eraId:'clone_wars',startingAge:18},()=>.5);
 assert.equal(s.serviceObligation?.group,'battle_droid');
 const first=playerPortrait(s,s.age,c.jobs.find(j=>j.id===s.currentJobId));
 assert.equal(first.droidChassis,'battle');
 const released={...s,factionId:'independent_civilian',currentJobId:null,serviceObligation:{...s.serviceObligation!,status:'released' as const}};
 const second=playerPortrait(released);
 assert.equal(second.droidChassis,'battle');
 assert.equal(selectCinematicPortrait(deriveCharacterVisual(first),s.age).lineage,selectCinematicPortrait(deriveCharacterVisual(second),s.age).lineage);
 const ordinary=playerPortrait({...released,serviceObligation:undefined});
 assert.equal(ordinary.droidChassis,undefined);
});
