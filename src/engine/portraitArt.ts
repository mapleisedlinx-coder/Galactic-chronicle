// Original, offline cinematic portraits. Each atlas row is a stable person
// and each column is their progression through life. Never reroll identity with
// age, faction, job, scars, alignment or a generated save id.
import type { CharacterGender } from './types';
import type { CharacterVisualProfile } from './characterVisual';

export type PortraitAtlasId =
  | 'human-a' | 'human-b' | 'human-c' | 'human-d' | 'lekku' | 'horns-blue' | 'sith-mirialan'
  | 'miraluka-wookiee' | 'rodian-lasat' | 'moncal-bothan'
  | 'kel-nautolan' | 'droids-clones';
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
  twilek:[{atlas:'lekku',row:0,presentation:'male'},{atlas:'lekku',row:1,presentation:'female'}],
  togruta:[{atlas:'lekku',row:2,presentation:'male'},{atlas:'lekku',row:3,presentation:'female'}],
  zabrak:[{atlas:'horns-blue',row:0,presentation:'male'},{atlas:'horns-blue',row:1,presentation:'female'}],
  chiss:[{atlas:'horns-blue',row:2,presentation:'male'},{atlas:'horns-blue',row:3,presentation:'female'}],
  sith_pureblood:[{atlas:'sith-mirialan',row:0,presentation:'male'},{atlas:'sith-mirialan',row:1,presentation:'female'}],
  mirialan:[{atlas:'sith-mirialan',row:2,presentation:'male'},{atlas:'sith-mirialan',row:3,presentation:'female'}],
  miraluka:[{atlas:'miraluka-wookiee',row:0,presentation:'male'},{atlas:'miraluka-wookiee',row:1,presentation:'female'}],
  wookiee:[{atlas:'miraluka-wookiee',row:2,presentation:'neutral'},{atlas:'miraluka-wookiee',row:3,presentation:'neutral'}],
  rodian:[{atlas:'rodian-lasat',row:0,presentation:'neutral'},{atlas:'rodian-lasat',row:1,presentation:'neutral'}],
  lasat:[{atlas:'rodian-lasat',row:2,presentation:'male'},{atlas:'rodian-lasat',row:3,presentation:'female'}],
  mon_calamari:[{atlas:'moncal-bothan',row:0,presentation:'neutral'},{atlas:'moncal-bothan',row:1,presentation:'neutral'}],
  bothan:[{atlas:'moncal-bothan',row:2,presentation:'neutral'},{atlas:'moncal-bothan',row:3,presentation:'neutral'}],
  kel_dor:[{atlas:'kel-nautolan',row:0,presentation:'neutral'},{atlas:'kel-nautolan',row:1,presentation:'neutral'}],
  nautolan:[{atlas:'kel-nautolan',row:2,presentation:'neutral'},{atlas:'kel-nautolan',row:3,presentation:'neutral'}],
  droid:[{atlas:'droids-clones',row:0,presentation:'neutral'},{atlas:'droids-clones',row:1,presentation:'neutral'}],
  // The common clone genetic template appears consistently, but each row
  // preserves a different grooming/aging lineage. Use across genders.
  clone:[{atlas:'droids-clones',row:2,presentation:'neutral'},{atlas:'droids-clones',row:3,presentation:'neutral'}],
};
const SPECIES_ID_BY_NORMALIZED = Object.fromEntries(Object.keys(PORTRAIT_LINEAGES).map(id=>[id.replaceAll('_',''),id]));
/** Contact records often store a display name rather than a catalog id. */
export function portraitSpeciesId(value:string):string {
  const key=(value??'human').normalize('NFKD').toLowerCase().replace(/[^a-z0-9]/g,'');
  if (key==='humanclone'||key==='clonetrooper') return 'clone';
  if (key==='sith') return 'sith_pureblood';
  if (key.endsWith('droid')) return 'droid';
  return SPECIES_ID_BY_NORMALIZED[key]??'human';
}
export function portraitIdentitySeed(name:string,speciesId:string,gender:CharacterGender):number {
  const key=name.trim().toLowerCase().normalize('NFKC')+'|'+portraitSpeciesId(speciesId)+'|'+gender;
  let h=2166136261;
  for(let i=0;i<key.length;i++) h=Math.imul(h^key.charCodeAt(i),16777619);
  return h>>>0;
}
export type CinematicPortrait = {
  atlas:PortraitAtlasId; row:number; column:number; lineage:string; src:string;
  mirror:boolean; colorFilter:string;
};
export function selectCinematicPortrait(profile: Pick<CharacterVisualProfile,'speciesId'|'gender'|'ageStage'|'identitySeed'>,age:number):CinematicPortrait {
  const species=portraitSpeciesId(profile.speciesId),pool=PORTRAIT_LINEAGES[species]??PORTRAIT_LINEAGES.human;
  const matching=pool.filter(l=>l.presentation===profile.gender||l.presentation==='neutral');
  const candidates=matching.length?matching:pool;
  const seed=profile.identitySeed>>>0;
  const row=candidates[seed%candidates.length];
  // The teenage years interpolate visually by using the mature youth image
  // until 16, then the young-adult image. The row never changes.
  let column=profile.ageStage==='infant'?0:profile.ageStage==='child'?1:profile.ageStage==='teen'?(age<16?1:2):profile.ageStage==='elder'?3:2;
  // A droid does not biologically age. Its chassis progressively weathers.
  if(species==='droid') column=age<25?0:age<55?1:age<95?2:3;
  const mirror=Boolean((seed>>>7)&1);
  const brightness=.94+((seed>>>12)%13)/100;
  // Small deterministic variations keep repeated contact portraits distinct
  // without inventing impossible Chiss eyes, Mon Calamari skin or other lore.
  const saturation=.93+((seed>>>18)%15)/100;
  return {atlas:row.atlas,row:row.row,column,lineage:row.atlas+'-'+row.row,
    src:'./art/portraits/'+row.atlas+'.webp',mirror,colorFilter:`brightness(${brightness.toFixed(2)}) saturate(${saturation.toFixed(2)})`};
}
