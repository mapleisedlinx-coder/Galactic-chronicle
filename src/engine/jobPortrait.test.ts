import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { CharacterAvatar } from '../components/CharacterAvatar';
import { deriveCharacterVisual } from './characterVisual';
import { selectCinematicPortrait } from './portraitArt';
import { JOB_COSTUMES, portraitRoleFacts, rolePortraitSrc, rolePortraitId, isHelmetCompatibleSpecies } from './jobPortrait';
import type { JobData } from './types';
import { withCivilianInstitutionJobs } from './civilianCareerCatalog';
import { withServiceJobs } from './serviceJobCatalog';

const jobs=readdirSync('public/data').filter(n=>n.startsWith('jobs_')&&n.endsWith('.json'))
  .flatMap(n=>withCivilianInstitutionJobs(n.slice(5,-5),withServiceJobs(n.slice(5,-5),JSON.parse(readFileSync('public/data/'+n,'utf8')) as JobData[])));
const citizen={name:'Tal Lor',speciesId:'human',gender:'female' as const,factionId:'hutt_cartel',age:26};
const byId=(id:string)=>jobs.find(j=>j.id===id)!;
const render=(job:JobData,extra:Partial<Parameters<typeof deriveCharacterVisual>[0]>={})=>renderToStaticMarkup(createElement(CharacterAvatar,{...citizen,job,currentJobId:job.id,jobTitle:job.title,...extra}));

test('Correct exact reported spice-runner bug and historical prefixes; affiliation cannot override current job',()=>{
 const job=byId('mandalorian_wars_uw_shadow_vigo_t1');
 assert.equal(job.title,'Syndicate Spice Runner');assert.equal(job.faction,'hutt_cartel');
 for(const input of [{job,currentJobId:job.id,jobTitle:job.title},{currentJobId:job.id,jobTitle:job.title}]){
   const profile=deriveCharacterVisual({...citizen,...input});
   assert.equal(profile.attireStyle,'underworld_collar');
   assert.equal(profile.wearsMandoHelmet,false);
   assert.equal(profile.jobCostume,'shadow_freight');
 }
 const newJob=deriveCharacterVisual({...citizen,factionId:'mandalorians',job,currentJobId:job.id});
 assert.equal(newJob.wearsMandoHelmet,false);
 assert.equal(newJob.jobCostume,'shadow_freight');
 assert.match(render(job),/data-portrait-mode="cinematic-webp"/);
 assert.match(render(job),/data-portrait-costume-art="shadow_freight"/);
 assert.match(render(job),/job-costumes\/shadow_freight.webp/);
 // Purchased intentional wardrobe remains wearable, an unrelated automatic one does not.
 assert.match(render(job,{wardrobeStyleId:'beskar_kit'}),/data-portrait-mode="helmet-webp"/);
 assert.match(render(job,{wardrobeStyleId:'beskar_kit',incarcerated:true}),/data-portrait-mode="cinematic-webp"/);
 assert.equal(deriveCharacterVisual({...citizen,factionId:'mandalorians',wardrobeStyleId:'spacer_poncho'}).wearsMandoHelmet,false);
});

test('Catalog-wide roles never inherit armor from an era prefix, and costume art is available',()=>{
 const seen=new Set<string>();
 const representatives=new Set<string>();
 const artFiles=new Set(readdirSync('public/art/job-portraits'));
 const costumeFiles=new Set(readdirSync('public/art/job-costumes'));
 let civilian=0;
 for(const job of jobs){
   const profile=deriveCharacterVisual({...citizen,speciesId:job.requirements.species?.[0]??'human',factionId:job.faction,job,currentJobId:job.id,age:45});
   const revealed=deriveCharacterVisual({...citizen,speciesId:job.requirements.species?.[0]??'human',factionId:job.faction,job,currentJobId:job.id,age:45,showFaceInPreview:true});
   if(revealed.jobCostume)seen.add(revealed.jobCostume);
   if(job.faction!=='mandalorians')assert.equal(profile.wearsMandoHelmet,false,job.id);
   if(profile.jobCostume){
     seen.add(profile.jobCostume); civilian++;
     assert.ok(JOB_COSTUMES.includes(profile.jobCostume),job.id);
     assert.ok(costumeFiles.has(profile.jobCostume+'.webp'),job.id);
     assert.ok(!profile.serviceHelmet,job.id);
   }
   const src=rolePortraitSrc(job);
   assert.ok(src,job.id);
   assert.ok(artFiles.has(src.split('/').at(-1)!),job.id+' '+src);
   representatives.add(src);
   if(job.civilianInstitution){assert.equal(profile.helmetPortrait,undefined,job.id);assert.equal(profile.serviceHelmet,undefined,job.id);}
   if(profile.helmetPortrait)assert.ok(artFiles.has(profile.helmetPortrait+'.webp'),job.id);
   const youth=deriveCharacterVisual({...citizen,factionId:job.faction,job,currentJobId:job.id,age:2});
   assert.equal(youth.jobCostume,undefined,job.id);
   assert.equal(youth.wearsMandoHelmet,false,job.id);
   assert.equal(youth.serviceHelmet,undefined,job.id);
 }
 assert.equal(jobs.length,12652);
 assert.ok(civilian>1000);
 assert.equal(seen.size,JOB_COSTUMES.length);
 assert.ok(representatives.size>=70,representatives.size.toString());
});
test('Specialty clothing changes job without rerolling face, career transition and species preserve identity',()=>{
 const role=(specialty:string)=>jobs.find(j=>portraitRoleFacts(j).specialty===specialty&&j.faction==='independent_civilian')!;
 const roles=['agriculture','medicine','engineering','trade','finance','logistics'].map(role);
 for(const speciesId of ['human','twilek','chiss','wookiee','droid','clone','kel_dor']){
   const before=selectCinematicPortrait(deriveCharacterVisual({...citizen,speciesId}),26);
   for(const job of roles){
     assert.ok(job,roles.map(r=>r?.id).join(','));
     const profile=deriveCharacterVisual({...citizen,speciesId,job});
     assert.ok(profile.jobCostume,job.title);
     assert.deepEqual(selectCinematicPortrait(profile,26),before);
   }
 }
 assert.ok(deriveCharacterVisual({...citizen,factionId:'mandalorians'}).wearsMandoHelmet);
});

test('All service portraits respect actual job, faction, date, compatible anatomy and age',()=>{
 const clone=byId('cw_rep_clone_trooper'), imperial=byId('gcw_imp_stormtrooper'), first=byId('fo_fn_stormtrooper'), flight=byId('imp_tie_pilot');
 const walker=byId('v314_age_of_rebellion_imp_arm_t1'), droid=jobs.find(j=>j.serviceGroup==='battle_droid')!;
 assert.ok(clone&&imperial&&first&&flight&&walker&&droid);
 assert.equal(rolePortraitId(clone,-22),'clone_phase1');
 assert.equal(rolePortraitId(clone,-20),'clone_phase2');
 assert.equal(rolePortraitId(imperial),'imperial');
 assert.equal(rolePortraitId(first),'first_order');
 assert.equal(rolePortraitId(flight),'imperial_pilot');
 assert.equal(rolePortraitId(byId('aor_reb_ywing_pilot')),'rebel_pilot_reference');
 assert.equal(rolePortraitId(byId('rfo_res_t70_pilot')),'rebel_flight');
 assert.equal(rolePortraitId(walker),'imperial_ground');
 assert.equal(rolePortraitId(droid),'battle_droid_b1');
 const remnant=byId('nr_fo_remnant_trooper'),silver=byId('jcw_sith_navy_silver_trooper');
 assert.equal(rolePortraitId(remnant),'imperial');
 assert.equal(rolePortraitId(silver),'sith_silver');
 const get=(job:JobData,speciesId:string,age:number,extra={})=>deriveCharacterVisual({...citizen,job,factionId:job.faction,speciesId,age,...extra});
 assert.equal(get(clone,'clone',10,{currentYear:-22}).helmetPortrait,'clone_phase1');
 assert.equal(get(clone,'clone',12,{currentYear:-20}).helmetPortrait,'clone_phase2');
 assert.equal(get(clone,'clone',9).helmetPortrait,undefined);
 assert.equal(get(clone,'human',10).helmetPortrait,undefined);
 assert.equal(get(clone,'clone',10,{showFaceInPreview:true}).helmetPortrait,undefined);
 assert.equal(get(clone,'clone',10,{incarcerated:true}).helmetPortrait,undefined);
 assert.equal(get(imperial,'human',26).helmetPortrait,'imperial');
 assert.equal(get(remnant,'human',26).helmetPortrait,'imperial');
 assert.equal(get(silver,'human',26).helmetPortrait,'sith_silver');
 assert.equal(get(silver,'twilek',26).helmetPortrait,undefined);
 assert.equal(get(silver,'twilek',26).jobCostume,'sith_silver_armor');
 for(const speciesId of ['twilek','togruta','zabrak','wookiee','rodian','lasat','mon_calamari','bothan','kel_dor','nautolan','droid','sith_pureblood']){
   assert.equal(isHelmetCompatibleSpecies(speciesId),false);
   const alien=get(imperial,speciesId,26);
   assert.equal(alien.helmetPortrait,undefined,speciesId);
   assert.ok(alien.jobCostume,speciesId);
   assert.equal(get(imperial,speciesId,26,{wardrobeStyleId:'beskar_kit'}).helmetPortrait,undefined,speciesId);
 }
 for(const speciesId of ['droid','wookiee']){
   const artwork=render(imperial,{speciesId,wardrobeStyleId:'imperial_dress',hasActiveInjury:true});
   assert.doesNotMatch(artwork,/data-job-costume=|data-portrait-costume-art=|data-portrait-evolution="rank-bars/);
   assert.match(artwork,/data-badge-kind="active_injury"/);
 }
 const forged=render(imperial,{wardrobeStyleId:'beskar_kit',beskarPlateHex:'#B8C4D4',beskarAccentHex:'#E0A43E'});
 assert.match(forged,/data-portrait-mode="helmet-webp"/);
 assert.match(forged,/job-portraits\/mandalorian.webp/);
 assert.match(forged,/data-helmet-plate-tint="#B8C4D4"/);
 assert.match(forged,/data-helmet-accent-tint="#E0A43E"/);
});

test('All occupational WebPs are distinct credited offline files within mobile budget',()=>{
 const manifest=JSON.parse(readFileSync('docs/job-portrait-assets.json','utf8')) as {assets:{file:string;sha256:string;bytes:number;width:number;height:number}[]};
 assert.ok(manifest.assets.length>=100);
 assert.equal(new Set(manifest.assets.map(a=>a.sha256)).size,manifest.assets.length);
 for(const a of manifest.assets){
   const b=readFileSync(a.file);
   assert.equal(b.length,a.bytes);
   assert.equal(createHash('sha256').update(b).digest('hex'),a.sha256);
   assert.equal(b.toString('ascii',0,4),'RIFF');
   assert.equal(b.toString('ascii',8,12),'WEBP');
   assert.equal(a.width,300);
 }
 assert.ok(manifest.assets.reduce((n,a)=>n+a.bytes,0)<2.5*1024*1024);
});

test('Only the six approved helmet role images use original 10.0.4 concepts',()=>{
 const manifest=JSON.parse(readFileSync('docs/job-portrait-assets.json','utf8')) as { assets: {file:string;source_kind?:string;sheet_cell?:number;source_url?:string;source_image_url?:string}[] };
 const refs=manifest.assets.filter(a=>a.source_kind==='original_helmet_concept').sort((a,b)=>(a.sheet_cell??0)-(b.sheet_cell??0));
 assert.deepEqual(refs.map(a=>a.file.split('/').at(-1)),['clone_phase1.webp','clone_phase2.webp','imperial.webp','first_order.webp','imperial_pilot.webp','rebel_pilot_reference.webp']);
 assert.deepEqual(refs.map(a=>a.sheet_cell),[1,2,3,4,5,6]);
 assert.ok(refs.every(a=>!a.source_url&&!a.source_image_url));
 assert.ok(manifest.assets.every(a=>a.source_kind!=='credited_movie_reference'));
});
