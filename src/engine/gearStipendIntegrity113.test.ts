import test from 'node:test';
import assert from 'node:assert/strict';
import {buildCatalogForEra,makeSeededRng} from './testCatalog';
import {createCharacter,migrateCharacterState,ageUpYear,continueAsChild} from './engine';
import {getMilestoneAnnualStipendTotal} from './catalogIndex';
import {getAnnualEconomyBreakdown} from './simulation/annualEconomy';
import {rollCombatLoot,applyCombatLootToCharacter,type CombatArenaMode} from './combatOverhaul';
import {adoptFoundling} from './dynasty/parenthood';
import {getTrackCommendation} from './promotionCommendations';
import {canonicalGearStipends,GEAR_STIPEND} from './gearStipendTerms';
import type {CharacterState,UnlockedMilestoneItem} from './types';
const c=buildCatalogForEra('old_republic');
const fresh=()=>createCharacter(c,{name:'Stipend proof',eraId:'old_republic',startingYear:-3675,speciesId:'human',factionId:'independent_civilian',homeworld:'Coruscant',startingAge:28},makeSeededRng(113001));
const item=(s:CharacterState,patch:Partial<UnlockedMilestoneItem>):UnlockedMilestoneItem=>({
  milestoneId:'not-earned',path:'civilian',rewardType:'unique_gear',itemId:'forged-annual-stipend',itemName:'Counterfeit',itemDescription:'Not earned',annualStipend:1000000,passiveBonus:{type:'all_checks',value:0,summary:'Counterfeit'},unlockedYear:s.currentYear,unlockedJobTitle:'None',...patch
});
const stipendLine=(s:CharacterState)=>getAnnualEconomyBreakdown(s,c,true).receipt.lines.find(l=>l.sourceId==='milestone-stipends')?.amount??0;
test('unknown imported annual gear claim cannot mint actual recurring cash, while inventory identity remains',()=>{
 const start=fresh(),fake=item(start,{}),s=migrateCharacterState(JSON.parse(JSON.stringify({...start,ownedUniqueGear:[fake]})),false)!;
 assert.ok(s);assert.equal(s.ownedUniqueGear.length,1);assert.deepEqual(s.unlockedMilestoneIds,[]);
 assert.equal(getMilestoneAnnualStipendTotal(s,c),0);assert.equal(stipendLine(s),0);
 const n=ageUpYear(s,c,()=>.97),r=n.lastBudget!.receipt!;
 assert.equal(r.lines.some(l=>l.sourceId==='milestone-stipends'),false);
 assert.equal(r.lines.reduce((v,l)=>v+l.amount,0),r.closingCredits-r.openingCredits);
 assert.ok(n.credits<10000);
});
test('every actual trophy generator retains exact canonical financial terms through repeated rewards, migration, later catalog and actual heir',()=>{
 let s=fresh();
 const modes:CombatArenaMode[]=['force_duel','bounty_hunt','space_fleet','ground_squad','showdown_duel','showdown_blockade','showdown_senate','showdown_sabacc'];
 for(const mode of modes){
  const loot=rollCombatLoot({mode,eraId:s.eraId,enemyName:'Test rival',crushingVictory:true,overdriveUsed:true,rng:()=>.9});
  assert.equal(loot[0].rarity,'legendary');const applied=applyCombatLootToCharacter(s,loot);s=applied.state;
 }
 const expected=350+450+600+400+4*300;
 assert.equal(s.ownedUniqueGear.length,modes.length);assert.equal(getMilestoneAnnualStipendTotal(s,c),expected);assert.equal(stipendLine(s),expected);
 const first=s.ownedUniqueGear[0],corrupted={...first,annualStipend:1000000};
 // A duplicate even with a fabricated larger stored amount cannot multiply payments.
 const loaded=migrateCharacterState(JSON.parse(JSON.stringify({...s,ownedUniqueGear:[...s.ownedUniqueGear,corrupted]})),false)!;
 assert.equal(loaded.ownedUniqueGear.length,modes.length+1);assert.equal(getMilestoneAnnualStipendTotal(loaded,c),expected);
 assert.equal(getMilestoneAnnualStipendTotal(loaded,buildCatalogForEra('clone_wars')),expected);
 const actual=ageUpYear(loaded,c,()=>.97).lastBudget!.receipt!;
 assert.equal(actual.lines.find(l=>l.sourceId==='milestone-stipends')?.amount,expected);
 const adopted=adoptFoundling(s,c,'Heir',()=>.9);assert.ok(adopted.success,adopted.message);
 const handoff=continueAsChild({...adopted.state,alive:false},adopted.child!.id,c,()=>.97);
 assert.ok(handoff.success,handoff.message);assert.notEqual(handoff.state.id,s.id);
 assert.equal(handoff.state.ownedUniqueGear.length,s.ownedUniqueGear.length);
 assert.equal(getMilestoneAnnualStipendTotal(handoff.state,c),expected);
});
test('all authored milestone identities and catalogue amounts remain compatible with historical ownership; markers and IDs must agree',()=>{
 const s=fresh(),rewards=c.careerMilestones.map(m=>item(s,{milestoneId:m.id,path:m.path,rewardType:m.reward.reward_type,itemId:m.reward.item_id,itemName:m.reward.item_name,itemDescription:m.reward.item_description,annualStipend:m.reward.annual_stipend,passiveBonus:m.reward.passive_bonus,unlockedYear:s.currentYear-10}));
 // Structured historical ownership fixture, not a claim of earned jobs.
 const restored=migrateCharacterState(JSON.parse(JSON.stringify({...s,ownedUniqueGear:rewards,unlockedMilestoneIds:c.careerMilestones.map(m=>m.id)})),false)!;
 const total=rewards.reduce((v,r)=>v+r.annualStipend,0);
 assert.equal(getMilestoneAnnualStipendTotal(restored,c),total);
 const r=rewards.find(x=>x.annualStipend>0)!;const cap={...r,annualStipend:1000000};
 assert.equal(getMilestoneAnnualStipendTotal({...restored,ownedUniqueGear:[...rewards,cap]},c),total);
 assert.equal(getMilestoneAnnualStipendTotal({...restored,ownedUniqueGear:[r],unlockedMilestoneIds:[]},c),0);
 assert.equal(getMilestoneAnnualStipendTotal({...restored,ownedUniqueGear:[{...r,itemId:'wrong-item'}]},c),0);
 const lower={...r,annualStipend:r.annualStipend/2};
 assert.equal(getMilestoneAnnualStipendTotal({...restored,ownedUniqueGear:[lower]},c),lower.annualStipend);
});
test('generated commendations and dynamic historical gear keep distinct lawful terms and decline fabricated identity',()=>{
 const s=fresh(),faction='galactic_republic',comm=getTrackCommendation('civilian',3)!;
 const investiture=item(s,{milestoneId:'ms_investiture_tier_3_'+faction,itemId:'investiture_tier_3_'+faction,itemName:comm.title,annualStipend:comm.stipend});
 const mythic=item(s,{milestoneId:'mythic_tier_15_mobilization',itemId:'mythic_sovereign_signet_'+faction,rewardType:'relic',annualStipend:GEAR_STIPEND.mythicArmada});
 const cosmic=item(s,{milestoneId:'mythic_tier_20_eternal_pax',itemId:'cosmic_eternal_regalia_'+faction,rewardType:'relic',annualStipend:GEAR_STIPEND.mythicCosmic});
 const superproject=item(s,{milestoneId:'ms_superproject_corporate_science_old_republic',itemId:'superproject_corporate_science_old_republic',rewardType:'estate_charter',annualStipend:GEAR_STIPEND.superproject});
 const id='alt_era_old_republic_galactic_republic_3_char%5F1700000000%5F555';
 const crisis=item(s,{milestoneId:'crisis_resolved_'+id,itemId:'crisis_flagship_'+id,rewardType:'command_ship',annualStipend:GEAR_STIPEND.crisis});
 const gear=[investiture,mythic,cosmic,superproject,crisis];
 const inherited={...s,ownedUniqueGear:gear,eraId:'new_republic'};
 const amounts=canonicalGearStipends(inherited,buildCatalogForEra('new_republic'));
 assert.deepEqual([...amounts.values()],gear.map(g=>g.annualStipend));
 assert.equal(getMilestoneAnnualStipendTotal({...inherited,ownedUniqueGear:[...gear,{...investiture,annualStipend:999999}]},c),gear.reduce((v,g)=>v+g.annualStipend,0));
 assert.equal(getMilestoneAnnualStipendTotal({...s,ownedUniqueGear:[{...investiture,itemName:'Counterfeit commendation'},{...mythic,itemId:'mythic_sovereign_signet_fakefaction'},{...crisis,milestoneId:'crisis_resolved_invented'},{...superproject,unlockedYear:s.currentYear+1}]},c),0);
});
