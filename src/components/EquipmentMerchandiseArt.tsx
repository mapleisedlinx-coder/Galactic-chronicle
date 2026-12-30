import { useId, type ReactNode } from 'react';

// Original stylized inventory emblems for the exact fictional catalog IDs.
// These are decorative game icons, not engineering drawings or specifications.
type Motif='paired'|'blade'|'armor'|'robes'|'implant'|'headband'|'chassis'|'crystal'|'module'|'screen';
interface Design {motif:Motif;accent:string;detail:string;variant:number}
const designs: Record<string, Design> = {
  gear_westar_pistols:{motif:'paired',accent:'#F5BE76',detail:'#809EBA',variant:0},
  gear_darksaber_vibroblade:{motif:'blade',accent:'#E9D5A5',detail:'#88CFE4',variant:1},
  gear_beskar_cuirass:{motif:'armor',accent:'#CFE4EC',detail:'#7597B2',variant:2},
  gear_senatorial_robes:{motif:'robes',accent:'#BDB0EC',detail:'#F2CE80',variant:3},
  cyber_combat_reflex:{motif:'implant',accent:'#56DDBD',detail:'#FFD38A',variant:4},
  cyber_aj6_cognitive:{motif:'headband',accent:'#A6B7F7',detail:'#50D2DB',variant:5},
  cyber_synth_chassis:{motif:'chassis',accent:'#8CB8CD',detail:'#F89F78',variant:6},
  kyber_ilum_blue:{motif:'crystal',accent:'#6DDEFF',detail:'#D9F6FF',variant:7},
  kyber_corusca_crimson:{motif:'crystal',accent:'#F36A7B',detail:'#F9C095',variant:8},
  kyber_solari_relic:{motif:'crystal',accent:'#FFDE88',detail:'#FAF7D6',variant:9},
  wep_dual_lasers:{motif:'module',accent:'#F7AE75',detail:'#EADCC4',variant:0},
  wep_ion_cannon:{motif:'module',accent:'#65DBFD',detail:'#C4F0FF',variant:1},
  wep_quad_turbolaser:{motif:'module',accent:'#F37C72',detail:'#FFE1A5',variant:2},
  wep_proton_torpedo:{motif:'module',accent:'#D2A5F5',detail:'#F6C59F',variant:3},
  wep_seismic_rack:{motif:'module',accent:'#F2BC65',detail:'#EADAF1',variant:4},
  wep_heavy_ion_battery:{motif:'module',accent:'#91A4FF',detail:'#76DAF0',variant:5},
  wep_concussion_salvo_pod:{motif:'module',accent:'#EBA4C6',detail:'#F5D97F',variant:6},
  wep_repeating_turbolasers:{motif:'module',accent:'#FA9473',detail:'#E9E8FF',variant:7},
  wep_seismic_charge_bay:{motif:'module',accent:'#A4E3B8',detail:'#FBCA89',variant:8},
  wep_composite_proton_lance:{motif:'module',accent:'#EBB5FE',detail:'#D0F5EA',variant:9},
  shd_corellian_deflector:{motif:'screen',accent:'#7EDAFF',detail:'#CBF1FF',variant:0},
  shd_bacta_capacitor:{motif:'screen',accent:'#73EDD2',detail:'#CFEEA5',variant:1},
  shd_moncal_redundant:{motif:'screen',accent:'#80AFFF',detail:'#D4EDFF',variant:2},
  shd_beskar_hull:{motif:'screen',accent:'#CBD9E8',detail:'#F5BE82',variant:3},
  shd_stygium_screen:{motif:'screen',accent:'#C49BF2',detail:'#78DADC',variant:4},
  shd_mon_cala_redundant:{motif:'screen',accent:'#79CFEC',detail:'#9CB0FF',variant:5},
  shd_stygium_stealth_hull:{motif:'screen',accent:'#AC87D7',detail:'#D0C7F2',variant:6},
  shd_beskar_bulkheads:{motif:'screen',accent:'#A4C1CF',detail:'#FFE1A5',variant:7},
  shd_rapid_capacitor_bank:{motif:'screen',accent:'#FFD178',detail:'#B5E8E7',variant:8},
  shd_molecular_deflector:{motif:'screen',accent:'#A6F1CA',detail:'#D8F5FF',variant:9},
};
export function hasEquipmentArtwork(id?:string|null){return !!id&&Object.hasOwn(designs,id);}
function artShape(d:Design):ReactNode {
  const {motif,accent:a,detail:b,variant:v}=d;
  switch(motif){
    case 'paired': return <g stroke={a} strokeWidth="2.6" strokeLinejoin="round" fill={a} fillOpacity=".23">
      <path d="M14 27h23v7h-9l-5 14h-7l4-14h-6z"/><path d="M70 27H47v7h9l5 14h7l-4-14h6z"/>
      <path d="M19 30h12M53 30h12" stroke={b}/><circle cx="42" cy="58" r="4" fill={b} stroke="none"/>
    </g>;
    case 'blade':return <g><path d="M23 58 60 16 64 12l1 21-29 34z" stroke={a} strokeWidth="2.6" fill={b} fillOpacity=".22"/>
      <path d="M18 64 26 55l11 10-9 10" fill={a}/><path d="M30 59 62 21" stroke={a} strokeWidth="2.5" strokeLinecap="round"/></g>;
    case 'armor':return <g stroke={a} strokeWidth="2.7" strokeLinejoin="round">
      <path d="m26 17 16 7 16-7 10 13-8 28-18 11-18-11-8-28z" fill={a} fillOpacity=".25"/>
      <path d="m26 35 16 7 16-7M28 48l14 8 14-8" stroke={b} fill="none"/><path d="M9 40h10l-3 22H6zM65 40h10l3 22H68z" fill={a} fillOpacity=".3"/>
    </g>;
    case 'robes':return <g stroke={a} strokeWidth="2.5" strokeLinejoin="round">
      <path d="m32 15-15 10-8 22 13 5 5-15-5 37h40l-5-37 5 15 13-5-8-22-15-10-10 8z" fill={a} fillOpacity=".24"/>
      <path d="m32 15 14 16-8 43M24 43h35" stroke={b} fill="none"/><circle cx="42" cy="43" r="4" fill={b} stroke="none"/>
    </g>;
    case 'implant':return <g stroke={a} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
      <path d="M24 24 42 16l18 8v20L42 65 24 44z" fill={a} fillOpacity=".2"/><path d="M42 18v45M24 38h36M29 49l13-11 13 11" fill="none"/>
      <circle cx="42" cy="38" r="7" fill={b}/><path d="m17 22-5 8m55-8 5 8" stroke={b}/>
    </g>;
    case 'headband':return <g stroke={a} strokeWidth="2.6">
      <path d="M12 43a30 30 0 0 1 60 0v10H58V43a16 16 0 0 0-32 0v10H12z" fill={a} fillOpacity=".22"/>
      <rect x="34" y="14" width="16" height="17" rx="4" fill={b} fillOpacity=".75"/><path d="M13 58h12m34 0h12" stroke={b} strokeLinecap="round"/>
    </g>;
    case 'chassis':return <g stroke={a} strokeWidth="2.5" strokeLinejoin="round">
      <rect x="30" y="11" width="24" height="18" rx="5" fill={a} fillOpacity=".3"/><path d="m27 31 15 6 15-6 7 22-10 11H30L20 53z" fill={a} fillOpacity=".2"/>
      <path d="M16 38 10 60m58-22 6 22M33 65l-3 11m21-11 3 11" stroke={b} strokeLinecap="round"/><circle cx="42" cy="49" r="6" fill={b}/>
    </g>;
    case 'crystal':return <g stroke={a} strokeWidth="2.2" strokeLinejoin="round">
      {v===7?<path d="m43 9 17 22-6 32-12 14-18-23 4-28z" fill={a} fillOpacity=".36"/>:v===8?<path d="m42 8 22 30-16 37-23-9-8-31z" fill={a} fillOpacity=".36"/>:<path d="m42 9 22 18 5 26-27 24-27-24 5-26z" fill={a} fillOpacity=".36"/>}
      <path d="m42 9 5 32-5 36-20-24 25-12 17 12" stroke={b} fill="none"/><path d="m30 25 12-16 22 18-17 14z" fill={b} fillOpacity=".24"/>
    </g>;
    case 'module':return <g stroke={a} strokeWidth="2.6" strokeLinejoin="round" strokeLinecap="round">
      {/* Abstract console badges: each model has a distinct decorative emblem. */}
      <path d="m42 15 25 14v26L42 69 17 55V29z" fill={a} fillOpacity=".12"/>
      {v%5===0?<path d="M25 31h34l-12 11 12 11H25l12-11z" fill={a} fillOpacity=".38"/>:
        v%5===1?<><circle cx="42" cy="42" r="18" fill={a} fillOpacity=".2"/><path d="m45 23-12 21h13l-7 19" stroke={b}/></>:
        v%5===2?<><rect x="24" y="24" width="14" height="14" rx="3" fill={a} fillOpacity=".32"/><rect x="46" y="24" width="14" height="14" rx="3" fill={a} fillOpacity=".32"/><rect x="24" y="46" width="14" height="14" rx="3" fill={a} fillOpacity=".32"/><rect x="46" y="46" width="14" height="14" rx="3" fill={a} fillOpacity=".32"/></>:
        v%5===3?<><path d="m42 20 20 22-20 22-20-22z" fill={a} fillOpacity=".24"/><circle cx="42" cy="42" r="9" fill={b}/></>:
        <><circle cx="42" cy="42" r="8" fill={b}/>{[0,60,120,180,240,300].map(d=><path key={d} d="M42 18v10" transform={'rotate('+d+' 42 42)'}/>)}</>}
      {v>=5&&<path d="m16 66 8 5m44-5-8 5" stroke={b}/>}
    </g>;
    case 'screen': return <g stroke={a} strokeWidth="2.5" strokeLinejoin="round">
      <path d="m42 15 23 8v20c0 12-10 22-23 28C29 65 19 55 19 43V23z" fill={a} fillOpacity=".18"/>
      {v%5===0?<path d="m42 25 12 17-12 17-12-17z" fill={a} fillOpacity=".4"/>:
        v%5===1?<path d="M37 29h10v8h8v10h-8v8H37v-8h-8V37h8z" fill={b} fillOpacity=".65"/>:
        v%5===2?<><circle cx="37" cy="42" r="12" fill={a} fillOpacity=".2"/><circle cx="47" cy="42" r="12" fill={a} fillOpacity=".2"/></>:
        v%5===3?<path d="m29 30 13 5 13-5v21l-13 7-13-7z" fill={b} fillOpacity=".28"/>:
        <path d="M28 51q14-36 28 0M33 53q9-23 18 0" fill="none" strokeLinecap="round"/>}
      {v>=5&&<path d="m22 18 20-8 20 8" stroke={b} fill="none"/>}
    </g>;
  }
}

export function EquipmentMerchandiseArt({id,name,size,className='',gearIcon}: {id:string;name:string;size:number;className?:string;gearIcon?:string}) {
  const gradient=useId().replace(/:/g,'');
  if(!hasEquipmentArtwork(id))return null;
  const design=designs[id];
  return <svg width={size} height={size} viewBox="0 0 84 84" role="img" aria-label={name+' display illustration'}
    data-equipment-art-id={id} data-gear-icon={gearIcon} className={'shrink-0 rounded-lg '+className}>
    <defs><radialGradient id={gradient}><stop offset="0" stopColor={design.accent} stopOpacity=".20"/><stop offset="1" stopColor="#0B111B"/></radialGradient></defs>
    <rect x="1" y="1" width="82" height="82" rx="12" fill={'url(#'+gradient+')'} stroke={design.accent} strokeOpacity=".55" strokeWidth="1.4"/>
    <circle cx="42" cy="42" r="30" stroke={design.accent} strokeOpacity=".15" fill="none"/>
    <path d="M8 18v-7h7M69 11h7v7M8 66v7h7m54 0h7v-7" stroke={design.detail} strokeOpacity=".55" fill="none" strokeWidth="1.6"/>
    {artShape(design)}
    <path d="M10 78h64" stroke={design.accent} strokeOpacity=".3" strokeWidth="1.5"/>
  </svg>;
}
