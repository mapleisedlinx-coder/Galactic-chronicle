import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { CinematicFace } from '../components/avatar/CinematicFace';
import { CharacterAvatar } from '../components/CharacterAvatar';
import { deriveAgeStage, deriveCharacterVisual } from './characterVisual';
import { PORTRAIT_AGE_STAGES, PORTRAIT_ATLAS_COLUMNS, PORTRAIT_LINEAGES, portraitPreviewAges, portraitPreviewStage, portraitSpeciesId, resolvePortraitAgeColumn, selectCinematicPortrait } from './portraitArt';
import type { PortraitAtlasId } from './portraitArt';
import type { CharacterGender } from './types';

const eras=JSON.parse(readFileSync('src/data/eras.json','utf8')) as {speciesPool:{id:string;name:string}[]}[];
const species=[...new Map(eras.flatMap(e=>e.speciesPool).map(s=>[s.id,s])).values()];
const manifest=JSON.parse(readFileSync('docs/portrait-art-assets.json','utf8')) as {assets:{atlas:string;file:string;sha256:string;bytes:number;rows:string[];width:number;height:number;columns:number}[]};
const citizen={name:'Aven Varr',speciesId:'human',gender:'female' as const, factionId:'independent_civilian',age:24};

test('All 17 catalog species and their display names map to matching cinematic atlas rows',()=>{
  assert.equal(species.length,17);
  assert.deepEqual(Object.keys(PORTRAIT_LINEAGES).sort(),species.map(s=>s.id).sort());
  for(const s of species) {
    assert.equal(portraitSpeciesId(s.name),s.id,s.name);
    for(const gender of ['male','female','non-binary'] as CharacterGender[]){
      const base={...citizen,gender,speciesId:s.name};
      const young=selectCinematicPortrait(deriveCharacterVisual({...base,age:0}),0);
      for(const age of [0,5,14,17,28,50,75,100]){
        const input={...base,age,id:'a different save id',factionId:'rebel_alliance',jobTitle:'Captain'};
        const result=selectCinematicPortrait(deriveCharacterVisual(input),age);
        assert.equal(result.lineage,young.lineage);
        assert.equal(result.mirror,young.mirror);
        assert.equal(result.colorFilter,young.colorFilter);
        assert.equal(manifest.assets.find(a=>a.atlas===result.atlas)?.rows[result.row],s.id);
        assert.ok(result.column>=0&&result.column<result.columns);
      }
    }
  }
});
test('Lineages age predictably with species lifespans or chassis wear',()=>{
  const columns=(speciesId:string,ages:number[])=>ages.map(age=>selectCinematicPortrait(deriveCharacterVisual({...citizen,speciesId,age}),age).column);
  const humanCols=selectCinematicPortrait(deriveCharacterVisual({...citizen,speciesId:'human',age:18}),18).columns;
  assert.deepEqual(
    columns('human',[1,8,14,17,18,57,58,80]),
    humanCols===5 ? [0,1,2,2,3,3,4,4] : [0,1,1,2,2,2,3,3],
  );
  const cloneCols=selectCinematicPortrait(deriveCharacterVisual({...citizen,speciesId:'clone',age:18}),18).columns;
  assert.deepEqual(
    columns('clone',[1,3,9,10,12,23,36]),
    cloneCols===5 ? [0,1,2,2,3,3,4] : [0,1,1,2,2,2,3],
  );
  const wookieeCols=selectCinematicPortrait(deriveCharacterVisual({...citizen,speciesId:'wookiee',age:18}),18).columns;
  assert.deepEqual(
    columns('wookiee',[1,8,58,72]),
    wookieeCols===5 ? [0,1,3,4] : [0,1,2,3],
  );
  const droidCols=selectCinematicPortrait(deriveCharacterVisual({...citizen,speciesId:'droid',age:18}),18).columns;
  assert.deepEqual(
    columns('droid',[2,30,60,100]),
    droidCols===5 ? [0,1,3,4] : [0,1,2,3],
  );
});
test('Five-stage portrait engine maps Infant, Child, Teen, Adult, and Elder to dedicated columns and renders 500% atlas width',()=>{
  assert.deepEqual([...PORTRAIT_AGE_STAGES],['infant','child','teen','adult','elder']);
  const fiveCols=(speciesId:string,ages:number[])=>ages.map(age=>resolvePortraitAgeColumn(speciesId,deriveAgeStage(age,speciesId),age,5));
  assert.deepEqual(fiveCols('human',[2,8,13,17,18,57,58]),[0,1,2,2,3,3,4]);
  assert.deepEqual(fiveCols('clone',[2,5,9,12,35,36]),[0,1,2,3,3,4]);
  assert.deepEqual(fiveCols('wookiee',[2,8,15,58,72]),[0,1,2,3,4]);
  assert.deepEqual(fiveCols('droid',[10,20,45,80,95]),[0,1,2,3,4]);
  const profile=deriveCharacterVisual({...citizen,age:15});
  const base=selectCinematicPortrait(profile,15);
  const teenMarkup=renderToStaticMarkup(createElement(CinematicFace,{
    profile,
    portrait:{...base,columns:5,column:2},
    uid:'teen-check',
    age:15,
  }));
  assert.match(teenMarkup,/width:500%/);
  assert.match(teenMarkup,/left:-200%/);
});
test('Portrait Studio presets select all five visual stages for organic, clone and droid lineages',()=>{
  for(const speciesId of ['human','twilek','wookiee','clone','droid']){
    const ages=portraitPreviewAges(speciesId,100);
    assert.equal(ages.length,5);
    assert.deepEqual(ages.map(age=>portraitPreviewStage(speciesId,deriveAgeStage(age,speciesId),age)),PORTRAIT_AGE_STAGES,speciesId);
    assert.deepEqual(ages.map(age=>resolvePortraitAgeColumn(speciesId,deriveAgeStage(age,speciesId),age,5)),[0,1,2,3,4],speciesId);
  }
});
test('All sixteen human lineages are reachable and stable despite changing IDs',()=>{
  const lineages=new Set<string>();
  for(const gender of ['male','female'] as const) for(let n=0;n<1000;n++){
    const a={...citizen,name:'Citizen '+n,gender,id:'creator-preview'};
    const first=selectCinematicPortrait(deriveCharacterVisual(a),a.age);
    const saved=selectCinematicPortrait(deriveCharacterVisual({...a,id:'actual-save',name:a.name.toUpperCase()}),a.age);
    assert.deepEqual(first,saved);
    lineages.add(first.lineage);
  }
  assert.equal(lineages.size,16);
});
test('All art remains local, distinct, complete and under the 4 MiB mobile budget',()=>{
  assert.equal(manifest.assets.length,21);
  assert.equal(new Set(manifest.assets.map(a=>a.sha256)).size,21);
  assert.deepEqual(readdirSync('public/art/portraits').sort(),manifest.assets.map(a=>a.atlas+'.webp').sort());
  let bytes=0;
  for(const asset of manifest.assets){
    const buf=readFileSync(asset.file);
    bytes+=buf.length;
    assert.equal(buf.length,asset.bytes);
    assert.equal(createHash('sha256').update(buf).digest('hex'),asset.sha256);
    assert.equal(buf.toString('ascii',0,4),'RIFF');
    assert.equal(buf.toString('ascii',8,12),'WEBP');
    assert.equal(asset.rows.length,4);
    assert.equal(asset.columns,PORTRAIT_ATLAS_COLUMNS[asset.atlas as PortraitAtlasId]);
    assert.equal(asset.width,asset.columns*300);
    assert.equal(asset.height,1200);
  }
  assert.ok(bytes<4*1024*1024);
});
test('Shared avatar really renders cinematic art, and preserves covered helmets',()=>{
  const render=(input:Partial<Parameters<typeof deriveCharacterVisual>[0]>={})=>renderToStaticMarkup(createElement(CharacterAvatar,{...citizen,...input}));
  const exposed=render({speciesId:"Twi'lek",showFaceInPreview:true});
  assert.match(exposed,/data-portrait-mode="cinematic-webp"/);
  assert.match(exposed,/\.\/art\/portraits\/lekku\.webp/);
  assert.match(exposed,/data-portrait-cell="1:3"/);
  const trooper={factionId:'galactic_republic',speciesId:'clone',jobTitle:'Clone Trooper',age:23};
  assert.match(render({...trooper,currentYear:-22}),/data-portrait-mode="helmet-webp"/);
  assert.match(render({...trooper,currentYear:-20}),/data-portrait-mode="helmet-webp"/);
  assert.match(render({...trooper,showFaceInPreview:true}),/data-portrait-mode="cinematic-webp"/);
  assert.match(render({...trooper,age:10}),/data-portrait-mode="cinematic-webp"/);
});

// Every artist-authored row must be reachable through a legitimate species/
// presentation and remain stable when the character's job or faction changes.
test('All 84 lineages are reachable, with at least four for every playable species',()=>{
  const all=new Set<string>();
  for(const s of species){
    const catalogRows=PORTRAIT_LINEAGES[s.id],seen=new Set<string>();
    assert.ok(catalogRows.length>=4,s.id);
    for(const gender of ['male','female','non-binary'] as const){
      const byGender=new Set<string>();
      for(let n=0;n<256;n++){
        const input={...citizen,name:`Citizen ${n}`,speciesId:s.id,gender,age:22};
        const a=selectCinematicPortrait(deriveCharacterVisual(input),22);
        const later=selectCinematicPortrait(deriveCharacterVisual({...input,age:60,factionId:'galactic_empire',jobTitle:'Admiral'}),60);
        assert.equal(a.lineage,later.lineage);
        assert.ok(catalogRows.some(l=>`${l.atlas}-${l.row}`===a.lineage && (gender==='non-binary'||l.presentation===gender||l.presentation==='neutral')));
        byGender.add(a.lineage);seen.add(a.lineage);all.add(a.lineage);
      }
      assert.ok(byGender.size>=2,`${s.id}/${gender}`);
    }
    assert.equal(seen.size,catalogRows.length,s.id);
  }
  assert.equal(all.size,84);
});
test('Mechanical species aliases and genuine battle chassis keep the right anatomy at every age and after release',()=>{
  for(const name of ['Sentient Droid','B1 Battle Droid','astromech','B2','Protocol Droid'])assert.equal(portraitSpeciesId(name),'droid');
  assert.equal(portraitSpeciesId('Clone Trooper'),'clone');
  const battle={...citizen,speciesId:'Sentient Droid',name:'BX-211',factionId:'cis_separatists'};
  for(const [age,column] of [[0,0],[14,0],[15,1],[35,2],[60,3],[95,4]]){
    const p=selectCinematicPortrait({...deriveCharacterVisual({...battle,age,factionId:age<25?'cis_separatists':'independent_civilian',jobTitle:age<25?'B1 Battle Droid':'Farmer'}),droidChassis:'battle'},age);
    assert.equal(p.lineage,'droid-ii-0');
    assert.equal(p.column,column);
  }
});
