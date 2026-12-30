import { useId } from 'react';
import type { HousingTierId } from '../engine/types';

/** A deed keeps its actual architectural identity; the older housing tiers
 * share the matching listing illustration except the distinct included bunk.
 * Unknown legacy listings get a generic silhouette rather than a mislabeled home. */
export const housingListingArt = {
  outer_rim_hab_unit: 'hab',
  moisture_homestead: 'homestead',
  lower_level_loft: 'loft',
  sector_sky_apartment: 'apartment',
  corellian_shipwright_house: 'harbor',
  cloud_spire_suite: 'penthouse',
  naboo_lake_retreat: 'villa',
  republica_manor: 'manor',
} as const;
export const housingTierArt: Record<HousingTierId, HousingArtKey> = {
  spacer_berth: 'berth',
  sector_apartment: 'apartment',
  core_spire: 'penthouse',
  planetary_estate: 'manor',
};
type HousingArtKey = typeof housingListingArt[keyof typeof housingListingArt] | 'berth' | 'unknown';
export function housingArtKey(listingId?: string, tierId?: HousingTierId): HousingArtKey {
  if (listingId) return Object.hasOwn(housingListingArt, listingId) ? housingListingArt[listingId as keyof typeof housingListingArt] : 'unknown';
  return (tierId && housingTierArt[tierId]) || 'berth';
}
const palettes: Record<HousingArtKey, readonly [string, string, string, string]> = {
  berth: ['#121726','#3c5966','#a9bfd3','#e9b773'],
  hab: ['#182a3a','#986e52','#edd2ad','#ffad64'],
  homestead: ['#351e3e','#c88451','#e6bb86','#ffe0a1'],
  loft: ['#19162f','#593c78','#929dc3','#ff81c0'],
  apartment: ['#172e45','#64879c','#c0e6e8','#ffb86d'],
  harbor: ['#203942','#497b79','#c5bd9d','#f4bb6f'],
  penthouse: ['#192744','#6b94ad','#d2f0ef','#ffd8a3'],
  villa: ['#252d48','#588e91','#eacfaa','#fef2cd'],
  manor: ['#201b39','#625e89','#d4c9b7','#ffd596'],
  unknown: ['#182936','#526678','#a9bcc7','#e3bf91'],
};

export function HousingIllustration({ listingId, tierId, label, compact = false }: {
  listingId?: string;
  tierId?: HousingTierId;
  label: string;
  compact?: boolean;
}) {
  const key = housingArtKey(listingId, tierId);
  const id = useId().replace(/:/g, '');
  const [sky, horizon, wall, light] = palettes[key];
  const city = ['loft','apartment','penthouse','manor'].includes(key);
  const line = '#131d2b';
  return (
    <svg viewBox="0 0 320 160" preserveAspectRatio="xMidYMid meet" role="img"
      aria-label={key === 'unknown' ? `Illustrative residence silhouette for ${label}` : `Architectural illustration of ${label}`}
      data-housing-art={key}
      className={`block w-full rounded-lg border border-white/10 bg-[#111720] ${compact ? 'max-w-[10rem]' : ''}`}>
      <defs>
        <linearGradient id={id+'sky'} x1="0" y1="0" x2="0" y2="1"><stop stopColor={sky}/><stop offset="1" stopColor={horizon}/></linearGradient>
        <linearGradient id={id+'wall'} x1="0" y1="0" x2="1" y2="1"><stop stopColor={wall}/><stop offset="1" stopColor={horizon}/></linearGradient>
        <linearGradient id={id+'glass'} x1="0" y1="0" x2="1" y2="1"><stop stopColor="#101b35"/><stop offset=".68" stopColor={horizon}/><stop offset="1" stopColor={light}/></linearGradient>
        <radialGradient id={id+'glow'}><stop stopColor={light} stopOpacity=".55"/><stop offset="1" stopColor={light} stopOpacity="0"/></radialGradient>
      </defs>
      <rect width="320" height="160" fill={`url(#${id}sky)`}/>
      {key !== 'berth' && <>
        <circle cx="254" cy="34" r="34" fill={`url(#${id}glow)`}/><circle cx="254" cy="34" r="14" fill={light} opacity=".62"/>
        <g fill="#fff" opacity=".6"><circle cx="32" cy="19" r=".8"/><circle cx="69" cy="12" r="1"/><circle cx="112" cy="31" r=".7"/><circle cx="197" cy="14" r="1"/><circle cx="286" cy="17" r=".7"/></g>
      </>}
      {city && <g fill="#161e34" opacity=".66">
        {Array.from({length:14},(_,i)=>{ const h=18+(i*29%60); return <g key={i}><path d={`M${i*25-7} 117V${117-h}h19v${h}Z`}/><path d={`M${i*25} ${119-h}v-7`} stroke={horizon} strokeWidth="2"/><path d={`M${i*25-3} ${126-h}h3m6 7h3m-9 8h3m6 8h3`} stroke={light} strokeWidth="1.5" opacity=".62"/></g>; })}
        <path d="M0 84l134-19m62 19 124-18" stroke={light} opacity=".4"/>
      </g>}
      {key === 'berth' && <g stroke={line} strokeWidth="2" strokeLinejoin="round">
        <path d="M0 0h320v160H0Z" fill="#263440"/><path d="M0 0l56 30h205L320 0M0 160l56-33h205l59 33" fill="none" stroke="#77909b"/>
        <path d="M56 30h205v97H56Z" fill="#334653"/><path d="M0 0l56 30v97L0 160Z" fill="#455764"/><path d="M320 0l-59 30v97l59 33Z" fill="#1c2936"/>
        <rect x="77" y="48" width="87" height="41" rx="5" fill="#14212c"/><path d="M83 53h75v18H83Z" fill="#597b8d"/><path d="M91 57h14m12 0h37" stroke={light} strokeWidth="2"/>
        <path d="M66 99h104v24H66Z" fill="#6b8290"/><path d="M70 94h101v13H70Z" fill="#c0ccd0"/><path d="M72 93h38v12H72Z" fill="#e8c99f"/><path d="M90 108v15m64-15v15" stroke="#34495a"/>
        <path d="M197 45h45v75h-45z" fill="#1b2833"/><path d="M202 51h35v26h-35zM202 82h35v32h-35z" fill="#586c76"/><path d="M229 65h4m-4 31h4" stroke={light}/>
        <path d="M33 30h15v49H33zM273 31h10v46h-10Z" fill={light} opacity=".9" stroke="none"/><path d="M105 135h110m-62 12h52" stroke="#7d919d" opacity=".5"/>
      </g>}
      {key === 'hab' && <g stroke={line} strokeWidth="2" strokeLinejoin="round">
        <path d="M0 107l35-18 48 9 52-21 74 16 62-20 49 20v67H0Z" fill="#655047" stroke="none"/>
        <path d="M18 117h35V69l13-18h51l12 18v48h13V77l12-15h70l14 15v40h24v22H18Z" fill={`url(#${id}wall)`}/>
        <path d="M53 69h76m13 8h96M64 80h25v26H64zM151 89h25v22h-25zM207 88h21v14h-21z" fill="#27323e"/>
        <path d="M93 112V87h25v30M181 112V88h19v29" fill="#394852"/><path d="M97 91h16m72 0h10" stroke={light}/>
        <path d="M17 139h245l40-17H71Z" fill="#363e45"/><path d="M43 142h67m18 0h49m19 0h68" stroke={light} strokeWidth="1"/>
        <path d="M244 122V48h8v74M240 47h16v-9h-16z" fill="#51616c"/><circle cx="248" cy="36" r="3" fill={light}/><path d="M263 120h31v7h-31z" fill="#a2bcc3"/>
      </g>}
      {key === 'homestead' && <g stroke={line} strokeWidth="2" strokeLinejoin="round">
        <path d="M0 89l55-16 59 17 60-25 68 20 78-10v85H0Z" fill="#926247" stroke="none"/><path d="M0 113l85-17 93 10 94-19 48 19v54H0Z" fill="#c79163" stroke="none"/>
        <ellipse cx="162" cy="132" rx="99" ry="22" fill="#684b43"/><path d="M89 128q0-53 49-53t49 53Z" fill={`url(#${id}wall)`}/><path d="M113 127v-24q14-19 28 0v24" fill="#242d32"/><path d="M150 112v-11q11-10 22 0v11z" fill="#374c56"/><path d="M156 105h13" stroke={light}/>
        <path d="M183 129v-43h48l24 22v21Z" fill="#ac896b"/><path d="M191 128v-29h38l17 15v14" fill="#393b3e"/><path d="M194 102h32" stroke={light}/>
        {[36,268,288].map((x,i)=><g key={x} transform={`translate(${x} ${i===1?6:0})`}><path d="M-4 118h8V58h-8zM-11 69h22l-4-11h-14zM-7 55h14v-9H-7z" fill="#a8b0a8"/><path d="M0 46V34m-4 3h8" stroke="#e8cba5"/><ellipse cy="120" rx="10" ry="3" fill="#826044"/></g>)}
        <path d="M8 145l55-8m193 8 52-12" stroke="#edc78e" strokeWidth="1"/>
      </g>}
      {key === 'loft' && <g stroke={line} strokeWidth="2" strokeLinejoin="round">
        <path d="M0 0h27v160H0ZM292 0h28v160h-28Z" fill="#222c43"/><path d="M20 17h280v10H20Z" fill="#405064"/>
        <path d="M46 135V45l29-14h174l26 16v88Z" fill="#495068"/><path d="M46 45h229v12H46z" fill="#697287"/>
        <path d="M62 66h63v40H62zM137 66h63v40h-63zM212 66h47v40h-47z" fill={`url(#${id}glass)`}/>
        <path d="M82 66v40m22-40v40m54-40v40m21-40v40m56-40v40" stroke="#96b7d2" strokeWidth="1"/>
        <path d="M68 143v-26h43v26M224 143v-25h34v25" fill="#202c3c"/><path d="M25 143h270v10H25z" fill="#242b3b"/>
        <path d="M58 59h205M30 112h25m209 0h26" stroke="#fa83df" strokeWidth="3"/><path d="M42 83h9v16h-9zM274 73h9v26h-9z" fill="#6ee4ef" stroke="none"/>
        <path d="M0 155h320" stroke="#d686ff"/>
      </g>}
      {key === 'apartment' && <g stroke={line} strokeWidth="2" strokeLinejoin="round">
        <path d="M74 160V44l36-18h126l30 30v104Z" fill={`url(#${id}wall)`}/><path d="M74 44l36-18v134H74Z" fill="#457081"/><path d="M110 26h126l30 30H110Z" fill="#e2d6bd"/>
        {[0,1,2,3].map(y=><g key={y}><path d={`M120 ${53+y*24}h126v18H120z`} fill={`url(#${id}glass)`}/><path d={`M146 ${53+y*24}v18m29-18v18m29-18v18m26-18v18`} stroke="#a4c6d2" strokeWidth="1"/></g>)}
        <path d="M105 100h151v7H105zM105 124h151v7H105z" fill="#d1d7c9"/><path d="M110 90h140v10H110z" fill="#324e65" opacity=".8"/><path d="M116 91h128" stroke="#e6b77b"/>
        <path d="M0 141h89m174 0h57" stroke="#bad7de" strokeWidth="3"/><path d="M17 137h45l12 4H10Z" fill="#e0aa83"/>
      </g>}
      {key === 'harbor' && <g stroke={line} strokeWidth="2" strokeLinejoin="round">
        <path d="M0 100h320v60H0Z" fill="#3c6d78" stroke="none"/><path d="M0 121h52m24 9h54m104-10h68m-36 22h46M5 150h77" stroke="#abd3ce" strokeWidth="1" opacity=".65"/>
        <path d="M42 129h226l23-11H66Z" fill="#523f35"/><path d="M70 117V62l58-32 57 32v55Z" fill={`url(#${id}wall)`}/><path d="M60 64l68-38 67 38-5 5-62-35-62 35Z" fill="#3d4c52"/>
        <path d="M128 34v82M75 75h105M70 93h116" stroke="#654c39" strokeWidth="3"/>
        <path d="M85 65h27v23H85zM141 65h27v23h-27zM88 97h23v20H88zM140 98h24v19h-24z" fill="#47676b"/><path d="M89 68h19m37 0h19" stroke={light}/>
        <path d="M185 118V85l35-17 33 17v33Z" fill="#88918b"/><path d="M178 86l42-22 39 22" fill="none" stroke="#344555" strokeWidth="6"/><path d="M197 118v-27h45v27z" fill="#3a4850"/>
        <path d="M41 128v20m42-20v16m185-16v19m17-27v17" stroke="#423c39" strokeWidth="3"/>
        <path d="M258 133h38l-11 11h-23Z" fill="#abb9b1"/>
      </g>}
      {key === 'penthouse' && <g stroke={line} strokeWidth="2" strokeLinejoin="round">
        <path d="M103 160V78h136v82Z" fill="#486578"/><path d="M123 160V78h20v82m59-82h15v82" fill="#688b9a"/>
        <path d="M67 65l38-30h126l29 30v16H67Z" fill="#cededc"/><path d="M77 65h173v40H77Z" fill={`url(#${id}glass)`}/>
        <path d="M95 65v40m24-40v40m26-40v40m27-40v40m30-40v40m25-40v40" stroke="#b9d6de" strokeWidth="2"/>
        <path d="M54 101h216v11H54zM60 112h204l-15 9H76Z" fill="#bac6c4"/>
        <path d="M105 35l19-15h82l25 15" fill="#e1e0ce"/><path d="M159 19V8m10 11V4" stroke="#e1e0ce" strokeWidth="2"/>
        <path d="M60 100h204M87 76h152" stroke={light} strokeWidth="1.5"/>
        <path d="M0 131q68-14 126 1m80 10 114-10M0 150q83-21 142-5" stroke="#c5e1e3" strokeWidth="4" opacity=".28" fill="none"/>
      </g>}
      {key === 'villa' && <g stroke={line} strokeWidth="2" strokeLinejoin="round">
        <path d="M0 90l65-30 50 26 68-34 48 22 89-28v114H0Z" fill="#506c68" stroke="none"/><path d="M0 109h320v51H0Z" fill="#407e82" stroke="none"/><path d="M0 126h80m8 11h82m66-13h84m-125 24h108" stroke="#aec9bf" strokeWidth="1" opacity=".75"/>
        <path d="M42 121L67 92h185l26 29-16 9H53Z" fill="#afbaa0"/><path d="M83 108V54h151v54Z" fill={`url(#${id}wall)`}/><path d="M72 56l18-15h135l20 15Z" fill="#b49e80"/>
        <path d="M103 108V80q8-15 16 0v28m21 0V80q8-15 16 0v28m21 0V80q8-15 16 0v28m21 0V80q8-15 16 0v28" fill="#4b6a6f"/>
        <path d="M88 64h140M89 73h140" stroke="#f8deb3"/><path d="M83 109h151l10 7H73Z" fill="#e6cda3"/>
        {[53,265].map(x=><g key={x}><path d={`M${x} 106V71`} stroke="#584e39" strokeWidth="3"/><path d={`M${x-10} 75q10-19 20 0q5 8-10 15q-15-7-10-15`} fill="#3d6452"/></g>)}
        <ellipse cx="158" cy="125" rx="23" ry="7" fill="#546e76"/><ellipse cx="158" cy="125" rx="18" ry="5" fill="none" stroke="#f3dbb2"/>
      </g>}
      {key === 'manor' && <g stroke={line} strokeWidth="2" strokeLinejoin="round">
        <path d="M97 160V101h128v59Z" fill="#777187"/><path d="M61 103l31-38h36V42l32-23 32 23v23h36l31 38-17 11H78Z" fill={`url(#${id}wall)`}/>
        <path d="M128 42l32-23 32 23M160 19V4" stroke={light} strokeWidth="2"/><path d="M139 89V54h42v35Z" fill={`url(#${id}glass)`}/><path d="M153 54v35m14-35v35" stroke="#b7b4b0"/>
        <path d="M93 83h30v13H93zM197 83h29v13h-29z" fill="#526273"/><path d="M99 85h19m83 0h19" stroke={light}/>
        <path d="M59 103h202v10H59zM75 113h170v7H75zM91 120h138v7H91z" fill="#dfc8a9"/>
        <path d="M108 127h16v18h-16zM133 127h16v25h-16zM171 127h16v25h-16zM196 127h16v18h-16z" fill="#a0919e"/>
        <path d="M31 108h28v9H31zM261 108h28v9h-28z" fill="#d4c9b0"/><path d="M0 145h93m136 0h91" stroke="#d4c9b0" opacity=".6"/>
        <circle cx="160" cy="41" r="5" fill={light}/>
      </g>}
      {key === 'unknown' && <g stroke={line} strokeWidth="2" strokeLinejoin="round">
        <path d="M0 117h320v43H0Z" fill="#30404a"/><path d="M75 120V78l83-38 87 38v42Z" fill={`url(#${id}wall)`}/><path d="M65 80l93-44 97 44" fill="none" stroke={wall} strokeWidth="7"/><path d="M94 88h41v24H94zM183 88h41v24h-41zM145 120V85h27v35Z" fill="#31495a"/><path d="M100 92h29m60 0h29" stroke={light}/>
      </g>}
      <path d="M7 7h15M7 7v9M313 7h-15m15 0v9M7 153h15m-15 0v-9m306 9h-15m15 0v-9" fill="none" stroke={light} strokeWidth=".8" opacity=".52"/>
    </svg>
  );
}

export const furnishingArtIds = [
  'workbench_bay','hydroponics_garden','cantina_bar','private_armory','security_turrets','meditation_alcove',
] as const;

/** A compact interior plate for each purchasable household furnishing. */
export function FurnishingIllustration({ furnishingId, label }: { furnishingId: string; label: string }) {
  const known = (furnishingArtIds as readonly string[]).includes(furnishingId);
  const id = useId().replace(/:/g,'');
  return <svg viewBox="0 0 240 108" role="img" aria-label={`Interior illustration of ${label}`}
    data-furnishing-art={known ? furnishingId : 'unknown'}
    className="block w-full rounded-md border border-white/10 bg-[#111720]">
    <defs><linearGradient id={id+'room'} x1="0" y1="0" x2="0" y2="1"><stop stopColor="#1b2a40"/><stop offset="1" stopColor="#65747e"/></linearGradient></defs>
    <path d="M0 0h240v108H0z" fill={`url(#${id}room)`}/>
    <path d="M0 90h240v18H0z" fill="#222e3b"/><path d="M0 90h240M42 90V0m156 90V0M12 100h216" stroke="#8d9d9e" opacity=".3"/>
    <g stroke="#18212d" strokeWidth="2" strokeLinejoin="round">
      {furnishingId === 'workbench_bay' && <>
        <path d="M49 76h143v8H49zM57 83h11v18H57zM174 83h11v18h-11Z" fill="#ad9a80"/>
        <path d="M61 30h52v43H61z" fill="#34475d"/><path d="M66 35h42v19H66z" fill="#5d9e9a"/><path d="M70 42h9l4 6 6-10 5 5h11" fill="none" stroke="#ecdd99"/><path d="M70 59h10m5 0h10m5 0h6" stroke="#bec7bd"/>
        <path d="M135 68v-18q0-22 18-22t18 22v18Z" fill="#a7bdc0"/><path d="M139 45h28v12h-28z" fill="#345367"/><circle cx="153" cy="50" r="3" fill="#ffc96d"/><path d="M137 69h35v7h-35z" fill="#778690"/>
      </>}
      {furnishingId === 'hydroponics_garden' && <>
        <path d="M49 83h98v9H49zM54 92v10m88-10v10" fill="#898e86"/><path d="M50 19h96v8H50z" fill="#b9ebbb"/><path d="M57 27v57m82-57v57" stroke="#627d7e" strokeWidth="4"/>
        {[71,98,124].map((x,i)=><g key={x}><path d={`M${x-9} 72h18l-3 12h-12z`} fill="#a68565"/><path d={`M${x} 71V${43+i*4}m0 14q-19-18-14 1q3 6 14 5m0-3q20-18 16-3q-4 9-16 8`} fill="#77bf87" stroke="#31695b"/></g>)}
        <path d="M160 87h44v8h-44zM165 95v8m34-8v8" fill="#af9277"/><path d="M173 73h18v12h-18z" fill="#d6c8ac"/><path d="M191 75q9-4 9 4t-9 4" fill="none" stroke="#d6c8ac"/>
      </>}
      {furnishingId === 'cantina_bar' && <>
        <path d="M58 20h125v36H58z" fill="#38455c"/><path d="M53 56h135v7H53z" fill="#af9071"/>
        {[72,90,113,135,157,171].map((x,i)=><path key={x} d={`M${x} 54V${32+i%3*5}h4v-8h5v8h3v${22-i%3*5}Z`} fill={i%2?'#aab89e':'#c0a476'}/>)}
        <path d="M44 67h152v9H44zM51 76h138v26H51z" fill="#a88063"/><path d="M56 85h128" stroke="#e0b778"/><path d="M66 98h24v-8H66zM150 98h24v-8h-24z" fill="#32455a"/>
        <path d="M18 89h24v8H18zM30 97v9M199 89h24v8h-24zM211 97v9" fill="#d0b5a1"/>
      </>}
      {furnishingId === 'private_armory' && <>
        <path d="M55 13h130v87H55z" fill="#667681"/><path d="M64 22h56v69H64zM120 22h56v69h-56z" fill="#95a2a3"/>
        <path d="M112 51h5v13h-5zM123 51h5v13h-5z" fill="#d4c2a0"/><path d="M65 28h11m-11 55h11m90-55h9m-9 55h9" stroke="#516070"/><path d="M94 70h52v12H94z" fill="#344659"/><path d="M112 75h16" stroke="#e2c284"/>
        <path d="M23 96h194l-10 9H33z" fill="#526578"/>
      </>}
      {furnishingId === 'security_turrets' && <>
        <path d="M64 15h112v83H64z" fill="#84969a"/><path d="M73 24h94v74H73z" fill="#3c5065"/><path d="M120 25v73" stroke="#9caab2"/>
        <path d="M120 31l21 8v16q-3 14-21 22-18-8-21-22V39Z" fill="#709b99" stroke="#b7e2d6"/><path d="M111 52l7 7 12-14" fill="none" stroke="#e0f7de" strokeWidth="3"/>
        <path d="M44 42h13v28H44zM183 42h13v28h-13z" fill="#1f303f"/><circle cx="50" cy="49" r="2" fill="#ddc47f"/><circle cx="189" cy="49" r="2" fill="#ddc47f"/>
      </>}
      {furnishingId === 'meditation_alcove' && <>
        <path d="M65 87V47q0-32 55-32t55 32v40Z" fill="#8d938d"/><path d="M78 87V48q0-21 42-21t42 21v39Z" fill="#3d5167"/>
        <path d="M110 60l10-21 10 21-10 11Z" fill="#a4d8d4" stroke="#d4eade"/><path d="M120 43v25" stroke="#f4ffff"/><path d="M87 72h66l-9 10H96Z" fill="#9c927c"/><ellipse cx="120" cy="91" rx="43" ry="13" fill="#a69080"/><ellipse cx="120" cy="91" rx="33" ry="8" fill="#c9b9a5"/>
        <path d="M49 68v21m142-21v21" stroke="#c7b799" strokeWidth="5"/><ellipse cx="49" cy="65" rx="5" ry="8" fill="#ffd5a2"/><ellipse cx="191" cy="65" rx="5" ry="8" fill="#ffd5a2"/>
      </>}
      {!known && <path d="M80 35h80v62H80Z" fill="#87999e"/>}
    </g>
  </svg>;
}
