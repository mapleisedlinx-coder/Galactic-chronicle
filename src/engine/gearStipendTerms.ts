/** Fixed financial terms used by the reward creators and the annual ledger.
 * Inventory records are historical display data, not authority to change rates. */
import {getTrackCommendation} from './promotionCommendations';
import type {CharacterState,GameCatalog,PromotionTrackId,UnlockedMilestoneItem} from './types';

export const GEAR_STIPEND={
  crisis:12000,mythicArmada:10000,mythicCosmic:18000,superproject:4500,
  trophy:{kyber:350,bounty:450,fleet:600,ground:400,arena:300},
} as const;
const tracks:PromotionTrackId[]=['military','senate','force','syndicate','civilian'];
const trophyNames={kyber:'Duelist’s Attuned Kyber Reliquary',bounty:'Guild Master’s Beskar Tracking Vambrace',fleet:'Admiral’s Battle-Scarred Command Pennant',ground:'Vanguard Squad Tactical Visor',arena:'Champion’s Corellian Signet'} as const;
const knownEra=(s:CharacterState,c:GameCatalog,id:string)=>c.eras.some(e=>e.id===id)||s.galacticState?.activeAlternateEra?.id===id;
const knownFaction=(c:GameCatalog,id:string)=>c.factions.some(f=>f.id===id);
function actualAlternateIdentity(s:CharacterState,c:GameCatalog,id:string){
  const current=s.galacticState?.activeAlternateEra;
  if(current?.id===id)return current.crisisCampaign?.status==='resolved';
  // A historical or inherited procedural reward needn't belong to the current
  // job/era. Its generated identity still contains a real era/faction and count.
  for(const prefix of ['alt_era_','alt_preserved_']){
    if(!id.startsWith(prefix))continue;
    for(const era of c.eras)for(const faction of c.factions){
      const root=prefix+era.id+'_'+faction.id+'_';
      if(id.startsWith(root)&&/^\d+(?:_(?:[\w.!~*'()-]|%[0-9A-Fa-f]{2})+)?$/.test(id.slice(root.length)))return true;
    }
  }
  return false;
}
function terms(s:CharacterState,c:GameCatalog,g:UnlockedMilestoneItem):number|undefined{
  if(!g||typeof g.itemId!=='string'||!g.itemId||typeof g.milestoneId!=='string'||!Number.isSafeInteger(g.unlockedYear)||g.unlockedYear>s.currentYear)return;
  const milestone=(c.careerMilestones??[]).find(m=>m.id===g.milestoneId);
  if(milestone){
    const reward=milestone.reward;
    return reward.item_id===g.itemId&&reward.reward_type===g.rewardType&&milestone.path===g.path&&s.unlockedMilestoneIds?.includes(milestone.id)?reward.annual_stipend:undefined;
  }
  const investiture=/^investiture_tier_(\d{1,2})_(.+)$/.exec(g.itemId);
  if(investiture&&g.milestoneId==='ms_'+g.itemId&&g.rewardType==='unique_gear'&&knownFaction(c,investiture[2])){
    const tier=Number(investiture[1]);
    const definition=tracks.map(t=>getTrackCommendation(t,tier)).find(d=>d?.title===g.itemName);
    return definition?.stipend;
  }
  const trophy=/^trophy_(kyber|bounty|fleet|ground|arena)_(.+)$/.exec(g.itemId);
  if(trophy&&g.milestoneId==='combat_loot_'+g.itemId&&g.rewardType==='unique_gear'){
    const kind=trophy[1] as keyof typeof trophyNames,source=trophy[2];
    const validSource=kind==='arena'?['showdown_duel','showdown_blockade','showdown_senate','showdown_sabacc'].includes(source):knownEra(s,c,source);
    if(validSource&&g.itemName===trophyNames[kind])return GEAR_STIPEND.trophy[kind];
    return;
  }
  const mythic=/^mythic_sovereign_signet_(.+)$/.exec(g.itemId);
  if(mythic&&g.milestoneId==='mythic_tier_15_mobilization'&&g.rewardType==='relic'&&knownFaction(c,mythic[1]))return GEAR_STIPEND.mythicArmada;
  const cosmic=/^cosmic_eternal_regalia_(.+)$/.exec(g.itemId);
  if(cosmic&&g.milestoneId==='mythic_tier_20_eternal_pax'&&g.rewardType==='relic'&&knownFaction(c,cosmic[1]))return GEAR_STIPEND.mythicCosmic;
  const superproject=/^superproject_(political|military|force|underworld|corporate_science)_(.+)$/.exec(g.itemId);
  if(superproject&&g.milestoneId==='ms_'+g.itemId&&g.rewardType==='estate_charter'&&knownEra(s,c,superproject[2]))return GEAR_STIPEND.superproject;
  const crisis=/^crisis_flagship_(.+)$/.exec(g.itemId);
  if(crisis&&g.milestoneId==='crisis_resolved_'+crisis[1]&&g.rewardType==='command_ship'&&actualAlternateIdentity(s,c,crisis[1]))return GEAR_STIPEND.crisis;
}
/** A valid unique identity is paid once, at no more than canonical terms.
 * Legacy lower rates are not rewritten upward; malformed or unknown items are
 * retained as inventory/history but confer no stipend. This is a structural
 * financial authority check, not cryptographic authentication of user saves. */
export function canonicalGearStipendAmount(s:CharacterState,c:GameCatalog,gear:UnlockedMilestoneItem):number{
  if(!gear||!Number.isFinite(gear.annualStipend)||gear.annualStipend<=0)return 0;
  const maximum=terms(s,c,gear);
  return maximum!==undefined&&Number.isFinite(maximum)&&maximum>0?Math.min(gear.annualStipend,maximum):0;
}
export function canonicalGearStipends(s:CharacterState,c:GameCatalog):Map<string,number>{
 const amounts=new Map<string,number>();
 for(const gear of s.ownedUniqueGear??[]){
   const amount=canonicalGearStipendAmount(s,c,gear);
   if(amount>0)amounts.set(gear.itemId,Math.max(amounts.get(gear.itemId)??0,amount));
 }
 return amounts;
}
export function canonicalGearStipendTotal(s:CharacterState,c:GameCatalog):number{
 return [...canonicalGearStipends(s,c).values()].reduce((sum,amount)=>sum+amount,0);
}
