import type {CharacterState,PendingAssetBuyback} from './types';
import {lifeDecisionBusy} from './lifeAvailability';
/** Owner and exact asset title are independent of affordability. Legacy liens can be
 * recovered only from their actual issue entry, not a raw imported title/price. */
export function validBuyback(state:CharacterState,lien:PendingAssetBuyback):boolean{
 if(!lien||!['asset','starship'].includes(lien.assetType)||typeof lien.assetId!=='string'||!lien.assetId||typeof lien.assetName!=='string'||!lien.assetName||typeof lien.lenderName!=='string'||!lien.lenderName||!Number.isSafeInteger(lien.buybackPrice)||lien.buybackPrice<=0||!Number.isSafeInteger(lien.seizedYear)||lien.seizedYear>state.currentYear||lien.deadlineYear!==lien.seizedYear+1||lien.id!==`buyback_${lien.assetType==='asset'?'asset':'ship'}_${lien.assetId}_${lien.seizedYear}`)return false;
 const title=lien.assetType==='asset'?state.ownedAssetIds:state.ownedStarshipIds;
 if(title?.filter(id=>id===lien.assetId).length!==1)return false;
 const list=state.pendingAssetBuybacks??[];
 if(list.filter(x=>x?.id===lien.id||x?.assetType===lien.assetType&&x.assetId===lien.assetId).length!==1)return false;
 if(lien.owner!==undefined)return lien.owner===state.id;
 const ship=lien.assetType==='starship',titleText=`${ship?'Impound Lien':'Seizure Notice'} & Buyback Window: ${lien.assetName}`;
 const prefix=ship?`${lien.lenderName} impounded ${lien.assetName}. Pay the `:`${lien.lenderName} placed a foreclosure lien on ${lien.assetName}. You have until next year to pay the `;
 const suffix=ship?' cr redemption price before next year to recover full title.':' cr buyback price before permanent seizure.';
 return state.chronicle.some(e=>{
  if(e.year!==lien.seizedYear||e.type!=='warning'||!e.id.startsWith(`buyback_notice_${lien.seizedYear}_`)||e.title!==titleText||!e.body.startsWith(prefix)||!e.body.endsWith(suffix))return false;
  const amount=e.body.slice(prefix.length,-suffix.length);return /^[\d,.\s\u00a0\u202f]+$/.test(amount)&&Number(amount.replace(/\D/g,''))===lien.buybackPrice;
 });
}
export function activeAssetBuybacks(state:CharacterState):PendingAssetBuyback[]{return !state.alive||state.age<18?[]:(state.pendingAssetBuybacks??[]).filter(l=>validBuyback(state,l)&&state.currentYear<=l.deadlineYear);}
export function assetBuybackQuote(state:CharacterState,buybackId:string){
 const lien=activeAssetBuybacks(state).find(l=>l.id===buybackId),cost=lien?.buybackPrice??0;
 const lock=!lien?'No matching active title lien.':lifeDecisionBusy(state)||state.age<18||state.pendingProceduralEvent?'Resolve current decisions first.':!Number.isFinite(state.credits)||state.credits<cost?'Need '+cost.toLocaleString()+' cr to redeem '+lien.assetName+'.':undefined;
 return {lien,cost,lock,signature:lien?JSON.stringify([state.id,state.timeline?.id??state.id,state.currentYear,state.credits,lien]):''};
}
