// Original, offline cinematic portraits. Each atlas row is a stable person
// and each column is their progression through life. Never reroll identity with
// age, faction, job, scars, alignment or a generated save id.
import type { CharacterGender } from './types';
import type { CharacterVisualProfile } from './characterVisual';

export type PortraitAtlasId =
  | 'human-a' | 'human-b' | 'human-c' | 'human-d' | 'lekku' | 'horns-blue' | 'sith-mirialan'
  | 'miraluka-wookiee' | 'rodian-lasat' | 'moncal-bothan'
  | 'kel-nautolan' | 'droids-clones'
  | 'lekku-ii' | 'horns-blue-ii' | 'mirialan-sith-ii' | 'miraluka-wookiee-ii'
  | 'rodian-lasat-ii' | 'moncal-bothan-ii' | 'kel-nautolan-ii' | 'droid-ii' | 'clones-ii';
type Lineage = { atlas:PortraitAtlasId; row:number; presentation:'male'|'female'|'neutral' };
export const PORTRAIT_LINEAGES:Record<string,readonly Lineage[]> = {
  human: [
    {atlas:'human-a',row:0,presentation:'male'},{atlas:'human-a',row:1,presentation:'male'},
    {atlas:'human-a',row:2,presentation:'female'},{atlas:'human-a',row:3,presentation:'female'},
    {atlas:'human-b',row:0,presentation:'male'},{atlas:'human-b',row:1,presentation:'male'},
    {atlas:'human-b',row:2,presentation:'female'},{atlas:'human-b',row:3,presentation:'female'},
    {atlas:'human-c',row:0,presentation:'male'},{atlas:'human-c',row:1,presentation:'male'},
    {atlas:'human-c',row:2,presentation:'female'},{atlas:'human-c',row:3,presentation:'female'},
    {atlas:'human-d',row:0,presentation:'male'},{atlas:'human-d',row:1,presentation:'male'},
    {atlas:'human-d',row:2,presentation:'female'},{atlas:'human-d',row:3,presentation:'female'},
  ],
  twilek:[{atlas:'lekku',row:0,presentation:'male'},{atlas:'lekku',row:1,presentation:'female'},
    {atlas:'lekku-ii',row:0,presentation:'male'},{atlas:'lekku-ii',row:1,presentation:'female'}],
  togruta:[{atlas:'lekku',row:2,presentation:'male'},{atlas:'lekku',row:3,presentation:'female'},
    {atlas:'lekku-ii',row:2,presentation:'male'},{atlas:'lekku-ii',row:3,presentation:'female'}],
  zabrak:[{atlas:'horns-blue',row:0,presentation:'male'},{atlas:'horns-blue',row:1,presentation:'female'},
    {atlas:'horns-blue-ii',row:0,presentation:'male'},{atlas:'horns-blue-ii',row:1,presentation:'female'}],
  chiss:[{atlas:'horns-blue',row:2,presentation:'male'},{atlas:'horns-blue',row:3,presentation:'female'},
    {atlas:'horns-blue-ii',row:2,presentation:'male'},{atlas:'horns-blue-ii',row:3,presentation:'female'}],
  sith_pureblood:[{atlas:'sith-mirialan',row:0,presentation:'male'},{atlas:'sith-mirialan',row:1,presentation:'female'},
    {atlas:'mirialan-sith-ii',row:0,presentation:'male'},{atlas:'mirialan-sith-ii',row:1,presentation:'female'}],
  mirialan:[{atlas:'sith-mirialan',row:2,presentation:'male'},{atlas:'sith-mirialan',row:3,presentation:'female'},
    {atlas:'mirialan-sith-ii',row:2,presentation:'male'},{atlas:'mirialan-sith-ii',row:3,presentation:'female'}],
  miraluka:[{atlas:'miraluka-wookiee',row:0,presentation:'male'},{atlas:'miraluka-wookiee',row:1,presentation:'female'},
    {atlas:'miraluka-wookiee-ii',row:0,presentation:'male'},{atlas:'miraluka-wookiee-ii',row:1,presentation:'female'}],
  wookiee:[{atlas:'miraluka-wookiee',row:2,presentation:'neutral'},{atlas:'miraluka-wookiee',row:3,presentation:'neutral'},
    {atlas:'miraluka-wookiee-ii',row:2,presentation:'neutral'},{atlas:'miraluka-wookiee-ii',row:3,presentation:'neutral'}],
  rodian:[{atlas:'rodian-lasat',row:0,presentation:'neutral'},{atlas:'rodian-lasat',row:1,presentation:'neutral'},
    {atlas:'rodian-lasat-ii',row:0,presentation:'neutral'},{atlas:'rodian-lasat-ii',row:1,presentation:'neutral'}],
  lasat:[{atlas:'rodian-lasat',row:2,presentation:'male'},{atlas:'rodian-lasat',row:3,presentation:'female'},
    {atlas:'rodian-lasat-ii',row:2,presentation:'male'},{atlas:'rodian-lasat-ii',row:3,presentation:'female'}],
  mon_calamari:[{atlas:'moncal-bothan',row:0,presentation:'neutral'},{atlas:'moncal-bothan',row:1,presentation:'neutral'},
    {atlas:'moncal-bothan-ii',row:0,presentation:'neutral'},{atlas:'moncal-bothan-ii',row:1,presentation:'neutral'}],
  bothan:[{atlas:'moncal-bothan',row:2,presentation:'neutral'},{atlas:'moncal-bothan',row:3,presentation:'neutral'},
    {atlas:'moncal-bothan-ii',row:2,presentation:'neutral'},{atlas:'moncal-bothan-ii',row:3,presentation:'neutral'}],
  kel_dor:[{atlas:'kel-nautolan',row:0,presentation:'neutral'},{atlas:'kel-nautolan',row:1,presentation:'neutral'},
    {atlas:'kel-nautolan-ii',row:0,presentation:'neutral'},{atlas:'kel-nautolan-ii',row:1,presentation:'neutral'}],
  nautolan:[{atlas:'kel-nautolan',row:2,presentation:'neutral'},{atlas:'kel-nautolan',row:3,presentation:'neutral'},
    {atlas:'kel-nautolan-ii',row:2,presentation:'neutral'},{atlas:'kel-nautolan-ii',row:3,presentation:'neutral'}],
  droid:[{atlas:'droids-clones',row:0,presentation:'neutral'},{atlas:'droids-clones',row:1,presentation:'neutral'},
    {atlas:'droid-ii',row:0,presentation:'neutral'},{atlas:'droid-ii',row:1,presentation:'neutral'},{atlas:'droid-ii',row:2,presentation:'neutral'},{atlas:'droid-ii',row:3,presentation:'neutral'}],
  // The common clone genetic template appears consistently, but each row
  // preserves a different grooming/aging lineage. Use across genders.
  clone:[{atlas:'droids-clones',row:2,presentation:'neutral'},{atlas:'droids-clones',row:3,presentation:'neutral'},
    {atlas:'clones-ii',row:0,presentation:'neutral'},{atlas:'clones-ii',row:1,presentation:'neutral'},{atlas:'clones-ii',row:2,presentation:'neutral'},{atlas:'clones-ii',row:3,presentation:'neutral'}],
};
const SPECIES_ID_BY_NORMALIZED = Object.fromEntries(Object.keys(PORTRAIT_LINEAGES).map(id=>[id.replaceAll('_',''),id]));
/** Contact records often store a display name rather than a catalog id. */
export function portraitSpeciesId(value:string):string {
  const key=(value??'human').normalize('NFKD').toLowerCase().replace(/[^a-z0-9]/g,'');
  if (key==='humanclone'||key==='clonetrooper') return 'clone';
  if (key==='sith') return 'sith_pureblood';
  if (key.endsWith('droid')||['astromech','astromechrobot','protocolrobot','battlechassis','b1','b2'].includes(key)) return 'droid';
  return SPECIES_ID_BY_NORMALIZED[key]??'human';
}
export function portraitIdentitySeed(name:string,speciesId:string,gender:CharacterGender):number {
  const key=name.trim().toLowerCase().normalize('NFKC')+'|'+portraitSpeciesId(speciesId)+'|'+gender;
  let h=2166136261;
  for(let i=0;i<key.length;i++) h=Math.imul(h^key.charCodeAt(i),16777619);
  return h>>>0;
}
export type PortraitAgeStage = 'infant' | 'child' | 'teen' | 'adult' | 'elder';
export const PORTRAIT_AGE_STAGES: readonly PortraitAgeStage[] = ['infant', 'child', 'teen', 'adult', 'elder'];

/** Number of age columns per portrait atlas (4 for legacy sheets, 5 once Teen stage is remade). */
export const PORTRAIT_ATLAS_COLUMNS: Record<PortraitAtlasId, 4 | 5> = {
  'human-a': 5, 'human-b': 5, 'human-c': 5, 'human-d': 5,
  'lekku': 5, 'horns-blue': 5, 'sith-mirialan': 5, 'miraluka-wookiee': 5,
  'rodian-lasat': 5, 'moncal-bothan': 5, 'kel-nautolan': 5, 'droids-clones': 4,
  'lekku-ii': 5, 'horns-blue-ii': 5, 'mirialan-sith-ii': 5, 'miraluka-wookiee-ii': 5,
  'rodian-lasat-ii': 5, 'moncal-bothan-ii': 5, 'kel-nautolan-ii': 5, 'droid-ii': 5, 'clones-ii': 5,
};

export function getPortraitAtlasColumns(atlas: PortraitAtlasId): 4 | 5 {
  return PORTRAIT_ATLAS_COLUMNS[atlas] ?? 4;
}

export function resolvePortraitAgeColumn(
  species: string,
  ageStage: CharacterVisualProfile['ageStage'],
  age: number,
  columns: 4 | 5,
): number {
  if (columns === 5) {
    // A droid does not biologically age. Its chassis progressively weathers across 5 wear tiers.
    if (species === 'droid') return age < 15 ? 0 : age < 35 ? 1 : age < 60 ? 2 : age < 95 ? 3 : 4;
    // Military-age clones physically mature at around half biological time, with a dedicated Cadet/Teen stage.
    if (species === 'clone') return age < 3 ? 0 : age < 8 ? 1 : age < 12 ? 2 : age < 36 ? 3 : 4;
    return ageStage === 'infant' ? 0 : ageStage === 'child' ? 1 : ageStage === 'teen' ? 2 : ageStage === 'elder' ? 4 : 3;
  }
  // Legacy 4-column atlas fallback: teenage years interpolate between child and adult.
  if (species === 'droid') return age < 25 ? 0 : age < 55 ? 1 : age < 95 ? 2 : 3;
  if (species === 'clone') return age < 3 ? 0 : age < 10 ? 1 : age < 36 ? 2 : 3;
  return ageStage === 'infant' ? 0 : ageStage === 'child' ? 1 : ageStage === 'teen' ? (age < 16 ? 1 : 2) : ageStage === 'elder' ? 3 : 2;
}

/**
 * Portrait Studio previews the same five visual stages used by new atlases.
 * Clones mature faster and droids weather rather than biologically age. Keep
 * this separate from gameplay age eligibility; legacy sheets still use their
 * four-column fallback when rendered.
 */
export function portraitPreviewStage(speciesId:string, ageStage:CharacterVisualProfile['ageStage'], age:number):PortraitAgeStage {
  return PORTRAIT_AGE_STAGES[resolvePortraitAgeColumn(portraitSpeciesId(speciesId),ageStage,age,5)];
}

export function portraitPreviewAges(speciesId:string, maxAge:number):readonly number[] {
  const species=portraitSpeciesId(speciesId);
  const ages=species==='clone'?[2,5,9,22,40]:
    species==='droid'?[8,20,45,80,99]:
    species==='wookiee'?[2,8,15,38,76]:[2,8,15,28,62];
  return ages.map(age=>Math.min(maxAge,age));
}

export type CinematicPortrait = {
  atlas:PortraitAtlasId; row:number; column:number; columns:4|5; lineage:string; src:string;
  mirror:boolean; colorFilter:string;
};
export function selectCinematicPortrait(profile: Pick<CharacterVisualProfile,'speciesId'|'gender'|'ageStage'|'identitySeed'> & {droidChassis?:'battle'},age:number):CinematicPortrait {
  const species=portraitSpeciesId(profile.speciesId),pool=PORTRAIT_LINEAGES[species]??PORTRAIT_LINEAGES.human;
  const matching=pool.filter(l=>l.presentation===profile.gender||l.presentation==='neutral');
  const candidates=matching.length?matching:pool;
  const seed=profile.identitySeed>>>0;
  // Keep the original lineage selection on half of all existing identity
  // hashes, then distribute additional original portraits by the same stable
  // seed. A fresh job or faction never changes the chosen person.
  const original=candidates.filter(l=>!l.atlas.endsWith('-ii'));
  const added=candidates.filter(l=>l.atlas.endsWith('-ii'));
  const group=added.length && ((seed>>>8)&1)?added:original.length?original:added;
  const row=species==='droid'&&profile.droidChassis==='battle'
    ? pool.find(l=>l.atlas==='droid-ii'&&l.row===0)!
    : group[seed%group.length];
  const columns=getPortraitAtlasColumns(row.atlas);
  const column=resolvePortraitAgeColumn(species,profile.ageStage,age,columns);
  const mirror=Boolean((seed>>>7)&1);
  const brightness=.94+((seed>>>12)%13)/100;
  // Small deterministic variations keep repeated contact portraits distinct
  // without inventing impossible Chiss eyes, Mon Calamari skin or other lore.
  const saturation=.93+((seed>>>18)%15)/100;
  return {atlas:row.atlas,row:row.row,column,columns,lineage:row.atlas+'-'+row.row,
    src:'./art/portraits/'+row.atlas+'.webp',mirror,colorFilter:`brightness(${brightness.toFixed(2)}) saturate(${saturation.toFixed(2)})`};
}
