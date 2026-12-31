import type {CharacterState as Life,GameCatalog} from './types';
import type {Shipment,Winds} from './regions';

const commodities=new Set(['bacta_vials','doonium_plates','coaxium_hyperfuel','aurodium_bullion']);
const route=(s:Life)=>s.timeline?.id??s.id;
const text=(v:unknown):v is string=>typeof v==='string'&&!!v.length&&v.length<=700;
const amount=(v:unknown):v is number=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=0&&v<=100_000_000;
const year=(v:unknown):v is number=>typeof v==='number'&&Number.isSafeInteger(v);
const idFor=(s:Life,m:Pick<Shipment,'from'|'to'|'item'|'mode'|'year'>)=>'freight/'+JSON.stringify([route(s),s.id,m.year,m.from,m.to,m.item,m.mode]);
export const freightManifestId=idFor;
/** Runtime settlement accepts only actual current-life/current-route records; legacy
 * manifests are adopted once during migration, never reconstructed by gameplay. */
export function activeFreightManifest(s:Life,c?:GameCatalog):Shipment|undefined {
 const m=s.winds?.manifest;
 if(!m||m.owner!==s.id||m.route!==route(s)||!text(m.id)||m.id!==idFor(s,m)||
   !year(m.year)||m.year>s.currentYear||m.year<s.currentYear-s.age||!text(m.from)||!text(m.to)||m.from===m.to||
   !commodities.has(m.item)||!['fixed','open','relief'].includes(m.mode)||!amount(m.cost)||!amount(m.quote)||
   !amount(m.paidNow)||!amount(m.heldBasis)||m.paidNow!+m.heldBasis!==m.cost||
   (m.mode==='relief'&&(m.cost!==0||m.paidNow!==0||m.heldBasis!==0))||
   (m.mode!=='relief'&&m.paidNow!<=0)||
   (m.heldCauseId!==undefined&&(!text(m.heldCauseId)||!(m.heldPlanetId===m.from||m.heldPlanetId===m.to)||!year(m.heldSinceYear)||m.heldSinceYear!<=m.year||m.heldSinceYear!>s.currentYear))||
   (m.heldCauseId===undefined&&(m.heldSinceYear!==undefined||m.heldPlanetId!==undefined)))return;
 if(c&&(!c.planets.some(p=>p.id===m.from)||!c.planets.some(p=>p.id===m.to)||!s.winds?.regions.some(r=>r.port===m.to)))return;
 return m;
}
function removeManifest(w:Winds):Winds{const {manifest:_,...rest}=w;return rest;}
/** Old authored dispatches include a same-year Chronicle entry. It proves an
 * actual launch and exact paid fee. Preserve the original booked basis,
 * never invent a refund. Legacy records without authentic dispatch text fail closed. */
export function restoreFreightManifest(s:Life):Winds|undefined{
 const w=s.winds,m=w?.manifest;if(!w||!m)return w;
 if(m.owner!==undefined||m.route!==undefined||m.id!==undefined||m.paidNow!==undefined||m.heldBasis!==undefined)
   return activeFreightManifest(s)?w:removeManifest(w);
 if(!year(m.year)||m.year>s.currentYear||m.year<s.currentYear-s.age||!amount(m.cost)||!amount(m.quote)||
  !text(m.from)||!text(m.to)||m.from===m.to||!commodities.has(m.item)||!['fixed','open','relief'].includes(m.mode) )return removeManifest(w);
 const entry=s.chronicle.find(e=>e.year===m.year&&e.type==='career'&&e.id.startsWith('freight_')&&
    (m.mode==='relief'?e.body.includes('guild supplied the cargo'):e.body.includes('shipped from')&&e.body.includes('Due next year')));
 if(!entry)return removeManifest(w);
 const paid=m.mode==='relief'?0:Number(entry.body.match(/Paid ([\d, .\u00a0\u202f]+) cr/)?.[1].replace(/[^0-9]/g,''));
 if(!amount(paid)||paid>m.cost||(m.mode!=='relief'&&paid===0))return removeManifest(w);
 const manifest:Shipment={...m,owner:s.id,route:route(s),id:idFor(s,m),paidNow:paid,heldBasis:m.cost-paid};
 return activeFreightManifest({...s,winds:{...w,manifest}})?{...w,manifest}:removeManifest(w);
}
export function forkFreightManifest(before:Life,fork:Life):Winds|undefined{
 if(!fork.winds)return;
 const original=activeFreightManifest(before);
 if(!original)return removeManifest(fork.winds);
 const manifest={...original,owner:fork.id,route:route(fork),id:idFor(fork,original)};
 return {...fork.winds,manifest};
}
