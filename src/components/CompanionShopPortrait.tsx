import { companionShopArt } from '../engine/companionShopArt';
import { useOptionalLightbox, type LightboxImageEntry } from './ImageLightbox';
import { PetCreaturePortraitSvg } from './CommodityAndCompanionSvg';
import { useState } from 'react';

export function CompanionShopPortrait({id,name,subtitle,compact=false}:{id:string;name:string;subtitle:string;compact?:boolean}) {
  const viewer=useOptionalLightbox();
  const src=companionShopArt(id);
  const [failed,setFailed]=useState<string>();
  if(!src||src===failed) return <PetCreaturePortraitSvg id={id} name={name} species={subtitle} size={compact?64:88}/>;
  const entry:LightboxImageEntry={kind:'image',title:name,subtitle:subtitle+' · Original artistic interpretation',src,alt:name+' artistic portrait'};
  const image=<img loading="lazy" referrerPolicy="no-referrer" src={src} alt={entry.alt} onError={()=>setFailed(src)} className="w-full h-full object-contain"/>;
  const className=compact?'w-20 h-16 shrink-0':'w-full h-28 sm:h-32';
  return viewer ? <button type="button" aria-label={'Inspect '+name} data-companion-art={id} className={className+' overflow-hidden rounded-lg border border-white/10 bg-[#0B1420] focus-visible:ring-2 focus-visible:ring-sky-400'} onClick={()=>viewer.openLightbox([entry],0)}>{image}</button>
    : <div data-companion-art={id} className={className+' overflow-hidden rounded-lg border border-white/10 bg-[#0B1420]'}>{image}</div>;
}
