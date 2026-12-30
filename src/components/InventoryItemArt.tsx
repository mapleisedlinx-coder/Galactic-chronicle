import { useState } from 'react';
import { inventoryIllustration, inventoryCategoryFallback, type InventoryIllustration } from '../engine/inventoryArt';
import type { LifeAsset } from '../engine/types';

function CatalogPicture({record,name,testId,className='',unknown=false}:{
  record:InventoryIllustration;name:string;testId:string;className?:string;unknown?:boolean;
}) {
  const [failed,setFailed]=useState<string>();
  const src=failed===record.art?record.fallback:record.art;
  return <img
    src={src} alt={name} data-testid={testId}
    data-art-source={unknown?'category-concept':failed===record.art?'vector-fallback':record.source}
    data-art-family={record.family}
    title={unknown?'Category illustration; exact artwork not yet recorded':undefined}
    loading="lazy" decoding="async" width={256} height={180}
    onError={()=>{if(src!==record.fallback)setFailed(record.art);}}
    className={'w-[92px] h-[65px] sm:w-[108px] sm:h-[76px] shrink-0 rounded-lg border border-[#35444d] bg-[#0b1420] object-cover '+className}
  />;
}

export function InventoryItemArt({item,className}:{item:Pick<LifeAsset,'id'|'name'|'type'>;className?:string}) {
  const exact=inventoryIllustration(item.id);
  const record=exact??inventoryIllustration(inventoryCategoryFallback[item.type]);
  if(!record)return null;
  return <CatalogPicture key={item.id} record={record} name={item.name}
    testId={'inventory-art-'+item.id} className={className} unknown={!exact}/>;
}

export function VenueArt({typeId,name,className}:{typeId:string;name:string;className?:string}) {
  const exact=inventoryIllustration(typeId);
  const record=exact??inventoryIllustration('spaceport_cantina');
  if(!record)return null;
  return <CatalogPicture key={typeId} record={record} name={name}
    testId={'venue-art-'+typeId} className={className} unknown={!exact}/>;
}
