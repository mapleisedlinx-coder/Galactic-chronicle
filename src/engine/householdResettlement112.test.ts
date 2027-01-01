import test from 'node:test';
import assert from 'node:assert/strict';
import {buildCatalogForEra,makeSeededRng} from './testCatalog';
import {createCharacter,getTravelCost,travelToPlanet,migrateCharacterState,ageUpYear,getAnnualEconomyBreakdown} from './engine';
import {actSettlement,settlementView,settlementBook} from './settlements';
import {readHouseholdMoves} from './settlements/model';
import {identityFor,bondFor,rememberPersonalBoundary} from './people/personality';
import {quoteHouseholdPassage} from './simulation/passengerQuote';
import {getWorldArrivalView,resolveWorldArrivalChoice} from './worldStory/arrivals';
import {buyOrLeaseProperty,ensureRealEstateState,annualPropertyQuote,togglePropertyRentalMode} from './realEstateHousehold';
import {getBankruptcyQuote} from './creditRestructure';
import {quoteChildRelocation,relocateChildToParentPlanet,mentorDynastyChild,mentorDynastyChildLock} from './dynasty/mentorship';
import {custodyPlanQuote,setCustodyPlan,tickFamilyRealism} from './familyRealism';
import {familyGatheringQuote,spendTimeWithAllRelatives} from './household/relatives';
import {quoteHyperspaceVoyage,boardQuotedVoyage} from './frontier/hyperspace';
import {forkLife,present} from './butterfly';
import type {CharacterState as Life,RelationshipRecord as Person} from './types';
const c=buildCatalogForEra('clone_wars');
const start=():Life=>({...createCharacter(c,{name:'Relocation QA',eraId:'clone_wars',speciesId:'human',factionId:'independent_civilian',homeworld:'Coruscant',startingAge:28,sandboxRules:{instability:0}},makeSeededRng(22)),credits:300000.25,actionsRemaining:8,relationships:[],pendingEventId:null,pendingTransitionId:null,pendingTurningPoint:null,pendingCareerMilestoneId:null,pendingPromotionOffer:null,activeSieges:[]});
const person=(s:Life,id:string,role:string,age:number,place='coruscant'):Person=>({id,name:id,role,age,alive:true,affinity:85,species:'Human',speciesId:'human',currentPlanetId:place,currentHomeworld:c.planets.find(p=>p.id===place)?.name,isChild:role==='Child',married:role==='Spouse',birthPlanetId:'coruscant'});
function arrive(s:Life,dest='naboo'){let r=travelToPlanet(s,dest,c,()=>.99);assert.ok(r.success,r.message);let landed=r.state;if(landed.worldStory?.pendingArrival){const v=getWorldArrivalView(landed,c)!,q=v.choices[0];assert.ok(q);landed=resolveWorldArrivalChoice(landed,q.ticket,c,()=>.99).state;}return landed;}
const homeQuote=(s:Life,ids?:string[])=>settlementView(s,c,s.currentPlanetId,ids)!;
test('actual paid landfall offers selected real household transport, exact independent fee and signed receipt; stale choices cannot move or debit',()=>{
 const a=start(),spouse=person(a,'spouse','Spouse',31),kid={...person(a,'kid','Child',7),coParentId:spouse.id},independent=person(a,'adult-child','Child',19),s={...a,relationships:[spouse,kid,independent]};
 const visitor=arrive(s);assert.equal(settlementBook(visitor,c).residence.planet,'coruscant');
 const full=homeQuote(visitor),chosen=homeQuote(visitor,[kid.id]);assert.deepEqual(chosen.selectedMemberIds,[kid.id]);assert.deepEqual(chosen.members.map(r=>r.id),[kid.id]);assert.equal(chosen.householdFare,quoteHouseholdPassage(visitor,c,'coruscant','naboo').fare);
 assert.ok(full.householdFare>chosen.householdFare);const q=chosen.choices.find(x=>x.ticket.action==='household')!;assert.equal(q.lock,'');assert.equal(q.credits,chosen.registrationCost+chosen.householdFare);
 for(const altered of [{...visitor,credits:visitor.credits+1},{...visitor,actionsRemaining:visitor.actionsRemaining-1},{...visitor,relationships:visitor.relationships.map(r=>r.id===kid.id?{...r,currentPlanetId:'corellia'}:r)},{...visitor,relationships:visitor.relationships.map(r=>r.id===kid.id?{...r,custody:{coParentId:spouse.id,plan:'shared' as const,agreedYear:visitor.currentYear}}:r)},{...visitor,pendingEventId:'busy'}])assert.equal(actSettlement(altered,c,q.ticket),altered);
 const fork=forkLife(visitor,'slot_1',present(visitor),'Other route',{history:'adaptive'},'move-fork')!;assert.equal(actSettlement(fork,c,q.ticket),fork);
 assert.equal(actSettlement(visitor,c,{...q.ticket,memberIds:[kid.id,kid.id]}),visitor);
 const n=actSettlement(visitor,c,q.ticket);assert.notEqual(n,visitor);assert.equal(n.credits,visitor.credits-q.credits);assert.equal(n.actionsRemaining,visitor.actionsRemaining-1);
 assert.equal(n.relationships.find(r=>r.id===spouse.id)?.currentPlanetId,'coruscant');assert.equal(n.relationships.find(r=>r.id===kid.id)?.currentPlanetId,'naboo');
 assert.equal(n.relationships.find(r=>r.id===independent.id)?.currentPlanetId,'coruscant');assert.equal(n.settlements?.worlds.naboo.visits,visitor.settlements?.worlds.naboo.visits);
 const receipt=n.settlements!.householdMoves![0];assert.equal(receipt.owner,n.id);assert.equal(receipt.route,n.id);assert.equal(receipt.origin,'coruscant');assert.equal(receipt.destination,'naboo');assert.equal(receipt.registration+receipt.fare,q.credits);assert.equal(receipt.creditsBefore-receipt.creditsAfter,q.credits);assert.deepEqual(receipt.members.map(m=>[m.id,m.identityKey]),[[kid.id,identityFor(kid).key]]);
 const loaded=migrateCharacterState(JSON.parse(JSON.stringify(n)))!;assert.deepEqual(loaded.settlements?.householdMoves,n.settlements?.householdMoves);assert.equal(actSettlement(loaded,c,q.ticket),loaded);assert.deepEqual(readHouseholdMoves([{...receipt,fare:receipt.fare+1}],n.id,n.currentYear),[]);
});
test('real spouse personal-space refusal, duplicated actor identity and unsafe minor care cannot silently move; shared custody stays with actual local co-parent',()=>{
 const a=start(),w=person(a,'willing','Spouse',31),refused=rememberPersonalBoundary(a,w,'contact','Requested space.'),k=person(a,'minor','Child',8),dup=person(a,'duplicate','Child',9),dupIdentity={...dup,id:'another',personality:identityFor(dup)};
 const visitor=arrive({...a,relationships:[refused,k,dup,dupIdentity]});const v=homeQuote(visitor);
 assert.equal(v.householdCandidates.find(r=>r.person.id===w.id)?.eligible,false);assert.match(v.householdCandidates.find(r=>r.person.id===w.id)!.reason,/Declines/);
 assert.ok(v.householdCandidates.filter(r=>r.person.id===dup.id||r.person.id===dupIdentity.id).every(r=>!r.eligible));
 const solo=v.choices.find(x=>x.ticket.action==='settle')!,household=v.choices.find(x=>x.ticket.action==='household')!;
 assert.ok(solo.lock&&household.lock);assert.equal(actSettlement(visitor,c,household.ticket),visitor);
 const former={...person(a,'former','Former Spouse',32),married:false},shared={...person(a,'shared','Child',8),coParentId:former.id,custody:{coParentId:former.id,plan:'shared' as const,agreedYear:a.currentYear}};
 const safe=arrive({...a,relationships:[former,shared]});const q=homeQuote(safe).choices.find(x=>x.ticket.action==='settle')!;assert.equal(q.lock,'');
 const registered=actSettlement(safe,c,q.ticket);assert.equal(registered.relationships[1].currentPlanetId,'coruscant');
 const deprived={...safe,relationships:[{...former,detained:true},shared]};assert.ok(homeQuote(deprived).choices.find(x=>x.ticket.action==='settle')!.lock);
});
test('actual remote deeds stay independently payable and cannot masquerade as primary housing or protected liquid assets',()=>{
 const a=start(),p=buyOrLeaseProperty(a,'outer_rim_hab_unit','owned');assert.ok(p.success,p.message);
 const visitor=arrive(p.state),q=homeQuote(visitor).choices.find(x=>x.ticket.action==='settle')!;const n=actSettlement(visitor,c,q.ticket);assert.notEqual(n,visitor);
 assert.equal(n.realEstate?.primaryPropertyId,null);assert.equal(n.realEstate?.properties[0].planetId,'coruscant');assert.equal(annualPropertyQuote(n)?.net,annualPropertyQuote(p.state)?.net);
 const remoteLegacy={...n,realEstate:{...n.realEstate!,primaryPropertyId:p.state.realEstate!.properties[0].id}};assert.equal(ensureRealEstateState(remoteLegacy).primaryPropertyId,null);
 assert.ok(getBankruptcyQuote(remoteLegacy,c).liquidAssets>0);
 const local=buyOrLeaseProperty(n,'outer_rim_hab_unit','owned');assert.ok(local.success,local.message);assert.equal(local.state.realEstate?.primaryPropertyId,local.state.realEstate?.properties[1].id);assert.equal(local.state.realEstate?.properties[1].planetId,'naboo');
 const privateRemote=togglePropertyRentalMode(n,n.realEstate!.properties[0].id);assert.ok(privateRemote.success);assert.equal(privateRemote.state.realEstate?.primaryPropertyId,null);
 const annual=ageUpYear(n,c,()=>.99);assert.equal(annual.lastBudget?.receipt?.lines.find(x=>x.sourceId==='property-net')?.amount,annualPropertyQuote(n)?.net);
});
test('local school-age mentorship succeeds once; remote, duplicated, missing, detained and infant contacts cannot gain physical training',()=>{
 const a=start(),kid=person(a,'kid','Child',7),s={...a,relationships:[kid]};
 assert.equal(mentorDynastyChildLock(s,kid.id,c,'combat'),'');const m=mentorDynastyChild(s,kid.id,'combat',c);assert.ok(m.success);assert.equal(m.state.actionsRemaining,s.actionsRemaining-1);assert.equal(mentorDynastyChild(m.state,kid.id,'diplomacy',c).state,m.state);
 for(const alt of [{...kid,currentPlanetId:'naboo'},{...kid,currentPlanetId:undefined},{...kid,detained:true},{...kid,alive:false},{...kid,age:0}]){const n={...a,relationships:[alt]};assert.equal(mentorDynastyChild(n,kid.id,'combat',c).state,n);}
 const dup={...s,relationships:[kid,{...kid,id:'copy',personality:identityFor(kid)}]};assert.equal(mentorDynastyChild(dup,kid.id,'combat',c).state,dup);
 const visitor=arrive(s);assert.equal(relocateChildToParentPlanet(visitor,kid.id,c).state,visitor);
});
test('actual separated co-parent custody passage costs quoted fare; annual safety reassignment does not transport the child for free',()=>{
 const a=start(),former={...person(a,'former','Former Spouse',31,'naboo'),married:false},kid={...person(a,'kid','Child',7),coParentId:former.id,custody:{coParentId:former.id,plan:'shared' as const,agreedYear:a.currentYear}};
 const s={...a,relationships:[former,kid]},q=custodyPlanQuote(s,kid.id,'other',c);assert.ok(q.eligible,q.reason);assert.equal(q.cost,quoteHouseholdPassage(s,c,'coruscant','naboo').fare);
 const n=setCustodyPlan(s,kid.id,'other',c,q.signature);assert.equal(n.credits,s.credits-q.cost);assert.equal(n.relationships[1].currentPlanetId,'naboo');assert.equal(n.relationships[1].custody?.plan,'other');
 assert.equal(setCustodyPlan(n,kid.id,'primary',c),n);
 const advanced={...n,age:n.age+1,currentYear:n.currentYear+1,relationships:[{...former,detained:true},n.relationships[1]]};
 const safe=tickFamilyRealism(n,advanced,c);assert.equal(safe.relationships[1].custody?.plan,'primary');assert.equal(safe.relationships[1].currentPlanetId,'naboo');
 const reunite=quoteChildRelocation(safe,kid.id,c);assert.ok(reunite.eligible,reunite.reason);assert.equal(reunite.cost,quoteHouseholdPassage(safe,c,'naboo','coruscant').fare);
 const reunited=relocateChildToParentPlanet(safe,kid.id,c,reunite.signature);assert.ok(reunited.success,reunited.message);assert.equal(reunited.state.credits,safe.credits-reunite.cost);assert.equal(reunited.state.relationships[1].currentPlanetId,'coruscant');assert.equal(reunited.state.relationships[1].birthPlanetId,kid.birthPlanetId);
});

test('physical gathering uses only actual available local contacts and is unavailable during a real paid pending voyage',()=>{
 const a=start(),local=person(a,'local','Friend',30),remote=person(a,'remote','Friend',30,'naboo'),missing={...person(a,'missing','Friend',30),currentPlanetId:undefined},detained={...person(a,'detained','Friend',30),detained:true},boundary=rememberPersonalBoundary(a,person(a,'boundary','Friend',30),'contact','Requested space.');
 const dupe=person(a,'duplicate','Friend',30),duplicate={...dupe,id:'same-identity',personality:identityFor(dupe)},s={...a,relationships:[local,remote,missing,detained,boundary,dupe,duplicate]};
 assert.deepEqual(familyGatheringQuote(s).contacts.map(r=>r.id),[local.id]);
 const result=spendTimeWithAllRelatives(s);assert.ok(result.ok);assert.equal(result.state.relationships[0].affinity,local.affinity+8);assert.equal(result.state.credits,s.credits);for(let i=1;i<s.relationships.length;i++)assert.equal(result.state.relationships[i],s.relationships[i]);
 assert.equal(spendTimeWithAllRelatives(result.state).state,result.state);
 const quote=quoteHyperspaceVoyage(s,'naboo',getTravelCost(s,'naboo',c),'shadow_run',c);assert.ok(quote.allowed&&quote.ticket);
 const boarding=boardQuotedVoyage(s,quote.ticket,c,()=>.01);assert.ok(boarding.success&&boarding.state.frontier?.pendingTransit,boarding.message);
 const flight=boarding.state;assert.ok(familyGatheringQuote(flight).lock);assert.equal(spendTimeWithAllRelatives(flight).state,flight);
});
