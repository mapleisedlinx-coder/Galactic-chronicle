import eras from '../data/eras.json';

export const LEGENDS_ERAS = new Set(['dawn_of_jedi','great_hyperspace_war','mandalorian_wars','jedi_civil_war','old_republic','new_sith_wars','new_jedi_order','legacy_era']);
export const eraContinuity=(id:string):'Legends'|'Canon' => LEGENDS_ERAS.has(id)?'Legends':'Canon';
export const eraLoreArt=(id?:string)=>eras.find(e=>e.id===id)?.bannerImage;
export const namedWorldVisuals:Record<string,{art:string;label:string;continuity:'Canon'|'Legends'|'Both'}> = {
  coruscant:{art:'./art/coruscant.webp',label:'Layered city-world',continuity:'Both'},
  tatooine:{art:'./art/mos-eisley.webp',label:'Twin-sun desert',continuity:'Both'},
  naboo:{art:'./art/theed.webp',label:'Rivers, lakes and Theed architecture',continuity:'Both'},
};
const worlds:Record<string,[string,'Canon'|'Legends'|'Both']>={
  hoth:['Snow and ice','Both'],kashyyyk:['Wroshyr canopy and tree settlements','Both'],mustafar:['Lava rivers and volcanic rock','Both'],endor:['Forest moon and tree villages','Both'],
  yavin_4:['Jungle and Massassi temples','Both'],nar_shaddaa:['Smuggler’s Moon urban canyon','Both'],mandalore:['Arid terrain and domed city','Both'],kamino:['Rainy ocean and stilt-mounted cities','Both'],
  odessen:['Forest mountain Alliance base','Legends'],dromund_kaas:['Storm-dark jungle capital','Legends'],csilla:['Ice-world urban caverns','Both'],tython:['Ancient rocky forest temple world','Both'],
  nevarro:['Dark volcanic terrain and settlement','Canon'],oba_diah:['Rocky Pyke industrial world','Canon'],ord_mantell:['Used-future industrial port','Both'],chandrila:['Civic city and green terraces','Both'],
  korriban:['Red sandstone tomb valleys','Legends'],geonosis:['Dry ochre rock spires and hives','Both'],crait:['White salt over red minerals','Canon'],jakku:['Wreck-strewn arid dunes','Canon'],
  utapau:['Deep sinkhole cities','Both'],dagobah:['Undeveloped humid swamp','Both'],mon_cala:['Aquatic coral cities','Both'],dathomir:['Red light and shadowed forests','Both'],umbara:['Perpetually dark luminous wilds','Canon'],
  ilum:['Frozen crystalline caves','Both'],kijimi:['Frigid mountain settlement','Canon'],ahch_to:['Rocky islands and ocean','Canon'],corellia:['Industrial shipyards','Both'],alderaan:['Alpine lakes and terraces','Both'],
  lothal:['Golden grasslands and stone spires','Canon'],bespin:['Floating Cloud City','Both'],felucia:['Towering alien fungi and jungle','Both'],kessel:['Industrial mining terrain','Both'],
};
for(const [id,[label,continuity]] of Object.entries(worlds))namedWorldVisuals[id]={art:'./art/planets/'+id+'.webp',label,continuity};
export const namedPlanetVisual=(id?:string|null)=>id&&Object.hasOwn(namedWorldVisuals,id)?namedWorldVisuals[id]:undefined;
export const storyIllustrations = {
  school:'School friendship',mentor:'Training with a mentor',review:'Career crossroads',recovery:'A second chance',senior:'Senior contribution',
  retirement:'Retirement',family:'Family disagreements',service:'Memories of service',heir:'Inherited choices',
} as const;
export function storyIllustration(id:string):string|undefined {
  const k=id.startsWith('saga-aspiration')||id.startsWith('saga-thread-school')||id.startsWith('school-')?'school':
    id.startsWith('saga-career-training')?'mentor':id.startsWith('saga-career-review')||id.startsWith('profession-case')?'review':
    id.startsWith('saga-career-recovery')?'recovery':id.startsWith('saga-career-senior')?'senior':id.startsWith('saga-career-retirement')?'retirement':
    id.startsWith('saga-thread-family')||id.startsWith('household-')?'family':id.startsWith('saga-thread-service')?'service':id.startsWith('saga-heir')?'heir':undefined;
  return k?'./art/stories/'+k+'.webp':undefined;
}
