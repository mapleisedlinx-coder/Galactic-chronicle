import test from 'node:test';
import assert from 'node:assert/strict';
import {buildCatalogForEra} from './testCatalog';
import {createCharacter,migrateCharacterState} from './engine';
import {createEmptyAnnualApLedger} from './actionPoints';
import {careForAgingParentOrSibling,familyRecoveryQuote,divorceSpouse,divorceRecoveryQuote} from './personal/family';
import {recentLossRecoveryStories} from './personal/lossRecovery';
import {familyRealismStories,setFamilyFinance,custodyPlanQuote,setCustodyPlan} from './familyRealism';
import {identityFor,bondFor,personalBoundaryFor} from './people/personality';
import {activeAssetBuybacks,assetBuybackQuote,issueAssetBuybackNotice,redeemAssetBuyback,expireOverdueBuybacksOnAgeUp} from './recoveryArcs';
import {buildTodayPriorityDeck} from './todayDeck';
import {computeTabBadges} from './navigation/badges';
import {buildPreYearLedger} from './preYearLedger';
import {takeSmallAction} from './yearChoices';
import {quoteCurrentVoyage} from './simulation/voyageQuote';
import {boardQuotedVoyage} from './frontier/hyperspace';
import {forkLife,present} from './butterfly';
import {medbayPatchQuote,treatWoundsMedbay} from './simulation/medicalCare';
import type {CharacterState as Life,RelationshipRecord as Person} from './types';
const c=buildCatalogForEra('clone_wars');
const mk=(id:string,role:string,affinity=80):Person=>({id,role,name:id,alive:true,age:role==='Parent'?64:34,species:'Human',speciesId:'human',affinity,currentPlanetId:'coruscant',currentHomeworld:'Coruscant'});
const parent=mk('parent','Parent'),sib=mk('sibling','Sibling'),spouse={...mk('spouse','Spouse'),married:true};
function adult():Life{const s=createCharacter(c,{name:'Recovery witness',eraId:'clone_wars',speciesId:'human',factionId:'independent_civilian',homeworld:'Coruscant',startingAge:38},()=>.5);return {...s,credits:1000,actionsRemaining:4,annualApLedger:createEmptyAnnualApLedger(),relationships:[parent,sib,spouse],pendingEventId:null,pendingTransitionId:null,pendingPromotionOffer:null,pendingCareerMilestoneId:null,pendingTurningPoint:null,pendingProceduralEvent:null};}
const reload=(s:Life)=>migrateCharacterState(JSON.parse(JSON.stringify(s)))!;
const modify=(s:Life,id:string,f:(r:Person)=>Person):Life=>({...s,relationships:s.relationships.map(r=>r.id===id?f(r):r)});
const year=(s:Life):Life=>({...s,currentYear:s.currentYear+1,age:s.age+1,annualApLedger:createEmptyAnnualApLedger(),actionsRemaining:4});
test('11.4 paid family care verifies exact local adult relation, single paid action and signed credit/AP; free option survives poverty',()=>{
 const s=adult(),q=familyRecoveryQuote(s,parent.id,'care_parent');assert.ok(!q.lock);assert.equal(q.cost,350);assert.equal(q.ap,1);
 const done=careForAgingParentOrSibling(s,parent.id,'care_parent',q.signature);assert.ok(done.ok,done.message);assert.equal(done.state.credits,650);assert.equal(done.state.actionsRemaining,3);assert.equal(done.state.relationships[0].affinity,85);assert.equal(done.state.deepLife?.parentCareCount,1);assert.equal(done.state.stats.charisma,s.stats.charisma);
 const restored=reload(done.state);assert.equal(careForAgingParentOrSibling(restored,sib.id,'listen_sibling').state,restored);
 const poor={...year(restored),credits:-75};assert.match(familyRecoveryQuote(poor,parent.id,'care_parent').lock!,/350/);
 const free=careForAgingParentOrSibling(poor,parent.id,'check_parent');assert.ok(free.ok);assert.equal(free.state.credits,-75);assert.equal(free.state.actionsRemaining,3);assert.equal(free.state.relationships[0].affinity,88);assert.equal(free.state.deepLife?.parentCareCount,1);
 const stale={...s,credits:999};assert.equal(careForAgingParentOrSibling(stale,parent.id,'care_parent',q.signature).state,stale);
 for(const bad of [modify(s,parent.id,r=>({...r,currentPlanetId:'naboo'})),modify(s,parent.id,r=>({...r,currentPlanetId:undefined})),modify(s,parent.id,r=>({...r,detained:true})),modify(s,parent.id,r=>({...r,alive:false})),modify(s,parent.id,r=>({...r,age:10})),{...s,relationships:[...s.relationships,{...parent,id:'duplicate',personality:identityFor(parent)}]}, {...s,pendingEventId:'anything'},{...s,age:17}])assert.equal(careForAgingParentOrSibling(bad,parent.id,'care_parent').state,bad);
 assert.equal(careForAgingParentOrSibling(s,spouse.id,'reconcile_sibling').state,s);
});
test('11.4 independent refusal respects space, no spending or forced repair; later gradual trust does not turn family into romance',()=>{
 const base=adult(),s=modify({...base,credits:-80,actionsRemaining:0},sib.id,r=>({...r,personalBond:{...bondFor(base,r),trust:20,grievance:65}}));
 const q=familyRecoveryQuote(s,sib.id,'reconcile_sibling');assert.equal(q.refused,true);assert.equal(q.ap,0);assert.equal(q.cost,0);
 const no=careForAgingParentOrSibling(s,sib.id,'reconcile_sibling',q.signature);assert.ok(no.ok);const r=no.state.relationships[1];assert.equal(no.state.credits,s.credits);assert.equal(no.state.actionsRemaining,0);assert.equal(r.affinity,s.relationships[1].affinity);assert.equal(bondFor(no.state,r).grievance,65);assert.ok(personalBoundaryFor(no.state,r));assert.equal(r.role,'Sibling');
 const next=year(reload(no.state));assert.equal(careForAgingParentOrSibling(next,sib.id,'listen_sibling').state,next);
 const later=modify(year(next),sib.id,p=>({...p,personalBond:{...bondFor(next,p),trust:60,grievance:30}}));const repaired=careForAgingParentOrSibling(later,sib.id,'listen_sibling');assert.ok(repaired.ok);assert.equal(repaired.state.relationships[1].role,'Sibling');assert.equal(bondFor(repaired.state,repaired.state.relationships[1]).grievance,17);
});
test('11.4 actual recorded recent death supports private reflection and willing local contact only, no synthetic money/relationship resurrection',()=>{
 const s=modify({...adult(),credits:-200,actionsRemaining:0},parent.id,r=>({...r,alive:false,deceasedYear:-20}));const actual={...s,relationships:s.relationships.map(r=>r.id===parent.id?{...r,deceasedYear:s.currentYear}:r)};
 const story=recentLossRecoveryStories(actual,c)[0];assert.ok(story);assert.ok(story.choices.find(q=>q.id==='talk')?.lock);
 const p=story.choices.find(q=>q.id==='private')!.run(actual);assert.equal(p.credits,-200);assert.equal(p.actionsRemaining,0);assert.equal(p.relationships[0].alive,false);assert.deepEqual(p.relationships,actual.relationships);assert.equal(recentLossRecoveryStories(reload(p),c).length,0);
 const next=year(reload(p)),story2=recentLossRecoveryStories(next,c)[0];assert.ok(story2);const moved=modify(next,sib.id,r=>({...r,currentPlanetId:'naboo'}));assert.equal(story2.choices.find(q=>q.id==='talk')!.run(moved),moved);
 const supported=story2.choices.find(q=>q.id==='talk')!.run(next);assert.equal(supported.actionsRemaining,3);assert.equal(supported.credits,-200);assert.equal(supported.relationships[0].alive,false);assert.equal(recentLossRecoveryStories(year(supported),c).length,0);
 assert.ok(familyRealismStories(actual,c).some(st=>st.id===story.id));
});
test('11.4 separation keeps signed balance and real custody, no coercive repair; stale spouse finance consent blocks',()=>{
 const s={...adult(),credits:-40,relationships:[parent,sib,spouse,{...mk('child','Child'),isChild:true,age:9,coParentId:spouse.id}]};
 const finance=familyRealismStories(s,c).find(st=>st.id==='household-finance')!;assert.ok(finance);
 const blocked=modify(s,spouse.id,r=>({...r,personalBond:{...bondFor(s,r),trust:12,grievance:80}}));assert.equal(finance.choices[0].run(blocked),blocked);assert.equal(setFamilyFinance(blocked,'pooled'),blocked);
 const q=divorceRecoveryQuote(s,spouse.id),d=divorceSpouse(s,spouse.id,q.signature);assert.ok(d.ok);assert.equal(d.state.credits,-40);assert.equal(d.state.relationships.find(r=>r.id===spouse.id)?.role,'Former Spouse');
 const kid=d.state.relationships.find(r=>r.id==='child')!,cq=custodyPlanQuote(d.state,kid.id,'primary',c);assert.ok(cq.eligible,cq.reason);const after=setCustodyPlan(d.state,kid.id,'primary',c,cq.signature);assert.equal(after.relationships.find(r=>r.id===kid.id)?.affinity,kid.affinity);assert.equal(after.credits,-40);
 const pending={...s,pendingTransitionId:'transition'};assert.equal(divorceSpouse(pending,spouse.id).state,pending);
});
test('11.4 actual title lien signed redemption/reload, deadline and owner, zero funds truthful alert, stale/nonowned hidden',()=>{
 const asset=c.life.assets.find(a=>a.price>0)!,s={...adult(),credits:1000000,ownedAssetIds:[asset.id]};
 const issued=issueAssetBuybackNotice(s,c);assert.ok(issued.created);const lien=issued.created!,state=issued.state,q=assetBuybackQuote(state,lien.id);assert.ok(!q.lock);
 const legacy={...state,pendingAssetBuybacks:[{...lien,owner:undefined}]};assert.equal(activeAssetBuybacks(reload(legacy)).length,1);const noSource={...legacy,chronicle:[]};assert.equal(activeAssetBuybacks(noSource).length,0);
 const fork=forkLife(state,'slot_1',present(state),'Lien branch',{history:'adaptive'},'recovery-fork');assert.ok(fork);assert.equal(redeemAssetBuyback(fork,lien.id,q.signature).state,fork);assert.ok(!assetBuybackQuote(fork,lien.id).lock);
 const done=redeemAssetBuyback(state,lien.id,q.signature);assert.ok(done.success);assert.equal(done.state.credits,s.credits-lien.buybackPrice);assert.deepEqual(done.state.ownedAssetIds,[asset.id]);assert.equal(redeemAssetBuyback(reload(done.state),lien.id).success,false);
 const poor={...state,credits:0};assert.match(assetBuybackQuote(poor,lien.id).lock!,/Need/);assert.equal(activeAssetBuybacks(poor).length,1);const card=buildTodayPriorityDeck(poor,c).cards.find(x=>x.id==='today_buyback');assert.match(card?.detail??'',/Need/);assert.equal(card?.ctaLabel,'Review lien');
 const late={...state,currentYear:lien.deadlineYear+1};for(const bad of [late,{...state,ownedAssetIds:[]},{...state,id:'different-owner'},{...state,pendingAssetBuybacks:[lien,lien]}]){assert.equal(redeemAssetBuyback(bad,lien.id).state,bad);assert.equal(activeAssetBuybacks(bad).length,0);assert.equal(buildTodayPriorityDeck(bad,c).cards.some(x=>x.id==='today_buyback'),false);assert.equal(buildPreYearLedger(bad,c).buybacks.length,0);assert.ok(!computeTabBadges(bad,c).assets.items?.some(x=>x.text.includes('asset lien')));}
 assert.equal(expireOverdueBuybacksOnAgeUp(state,lien.deadlineYear+1).ownedAssetIds.length,0);
 const foreign={...state,id:'different-owner'};assert.equal(expireOverdueBuybacksOnAgeUp(foreign,lien.deadlineYear+1).ownedAssetIds.length,1);
});
test('11.4 negative cash injury can rest once without erasing injury, later paid treatment leaves actual lasting scar',()=>{
 const s:Life={...adult(),credits:-30,actionsRemaining:0,stats:{...adult().stats,health:40},activeInjury:{id:'actual-injury',name:'Fracture',severity:'severe',sustainedYear:-22,healthPenalty:10,combatPenalty:6,description:'Severe injury'}};
 assert.ok(medbayPatchQuote(s).lock);const r=takeSmallAction(s,'rest');assert.ok(r.success);assert.equal(r.state.credits,-30);assert.equal(r.state.stats.health,48);assert.equal(r.state.activeInjury,s.activeInjury);assert.equal(takeSmallAction(reload(r.state),'rest').state.credits,-30);
 const voyageStart={...adult(),credits:30000,stats:s.stats,activeInjury:s.activeInjury};const trip=quoteCurrentVoyage(voyageStart,'naboo',c);assert.ok(trip.ticket&&trip.allowed);const boarded=boardQuotedVoyage(voyageStart,trip.ticket!,c,()=>.01);assert.ok(boarded.success&&boarded.triggeredEncounter);assert.match(medbayPatchQuote(boarded.state).lock!,/passage/);assert.equal(treatWoundsMedbay(boarded.state,c).state,boarded.state);
 const healed=treatWoundsMedbay({...year(r.state),credits:250},c);assert.ok(healed.success);assert.equal(healed.state.credits,0);assert.equal(healed.state.actionsRemaining,3);assert.equal(healed.state.activeInjury,null);assert.equal(healed.state.lastingScars?.[0].sourceInjuryName,'Fracture');
});
