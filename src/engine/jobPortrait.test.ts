import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { CharacterAvatar } from '../components/CharacterAvatar';
import { deriveCharacterVisual } from './characterVisual';
import { selectCinematicPortrait } from './portraitArt';
import { JOB_COSTUMES, portraitRoleFacts, rolePortraitSrc } from './jobPortrait';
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
 assert.match(render(job,{wardrobeStyleId:'beskar_kit'}),/data-portrait-mode="helmet-svg128"/);
 assert.match(render(job,{wardrobeStyleId:'beskar_kit',incarcerated:true}),/data-portrait-mode="cinematic-webp"/);
 assert.equal(deriveCharacterVisual({...citizen,factionId:'mandalorians',wardrobeStyleId:'spacer_poncho'}).wearsMandoHelmet,false);
});

test('Catalog-wide roles never inherit armor from an era prefix, and costume art is available',()=>{
 const seen=new Set<string>();
 let civilian=0;
 for(const job of jobs){
   const profile=deriveCharacterVisual({...citizen,factionId:job.faction,job,currentJobId:job.id,age:35});
   if(job.faction!=='mandalorians')assert.equal(profile.wearsMandoHelmet,false,job.id);
   if(profile.jobCostume){
     seen.add(profile.jobCostume); civilian++;
     assert.ok(JOB_COSTUMES.includes(profile.jobCostume),job.id);
     assert.ok(readFileSync('public/art/job-costumes/'+profile.jobCostume+'.webp').length>100,job.id);
     assert.ok(!profile.serviceHelmet,job.id);
   }
   const src=rolePortraitSrc(job);
   if(src) assert.ok(readFileSync('public/'+src.slice(2)).length>100,job.id);
   const youth=deriveCharacterVisual({...citizen,factionId:job.faction,job,currentJobId:job.id,age:2});
   assert.equal(youth.jobCostume,undefined,job.id);
   assert.equal(youth.wearsMandoHelmet,false,job.id);
   assert.equal(youth.serviceHelmet,undefined,job.id);
 }
 assert.equal(jobs.length,12652);
 assert.ok(civilian>1000);
 assert.equal(seen.size,JOB_COSTUMES.length);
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

test('All occupational WebPs are distinct original offline files within mobile budget',()=>{
 const manifest=JSON.parse(readFileSync('docs/job-portrait-assets.json','utf8')) as {assets:{file:string;sha256:string;bytes:number;width:number;height:number}[]};
 assert.equal(manifest.assets.length,32);
 assert.equal(new Set(manifest.assets.map(a=>a.sha256)).size,32);
 for(const a of manifest.assets){
   const b=readFileSync(a.file);
   assert.equal(b.length,a.bytes);
   assert.equal(createHash('sha256').update(b).digest('hex'),a.sha256);
   assert.equal(b.toString('ascii',0,4),'RIFF');
   assert.equal(b.toString('ascii',8,12),'WEBP');
   assert.equal(a.width,300);
 }
 assert.ok(manifest.assets.reduce((n,a)=>n+a.bytes,0)<512*1024);
});
