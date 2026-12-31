// Real historical 10.10 fixtures, explicit adversarial copies, actual new 10.11
// legal actions. Never mutate user saves or infer natural frequency.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as E from '../src/engine/engine.ts';
import {buildCatalogForEra,makeSeededRng} from '../src/engine/testCatalog.ts';
import * as A from '../src/engine/worldStory/arrivals.ts';
import * as V from '../src/engine/frontier/hyperspace.ts';
import {ensureFrontierState} from '../src/engine/frontier/state.ts';
import {forkLife,present,routeId} from '../src/engine/butterfly.ts';
import {settlementView,actSettlement} from '../src/engine/settlements/index.ts';
import {registeredResidenceId} from '../src/engine/settlements/model.ts';
import {adoptFoundling} from '../src/engine/dynasty/parenthood.ts';
import {makeWorldCondition} from '../src/engine/livingGalaxy/world.ts';
import {ensureLivingGalaxy5} from '../src/engine/livingGalaxy5.ts';
import * as P from '../src/engine/realEstateHousehold.ts';
import {mobilityCareerView,resolveCareerMobility,evaluateBorderShiftImpact} from '../src/engine/borderShiftImpact.ts';
import {actualCareerStation} from '../src/engine/careerNetwork.ts';
import {toggleRoommate,getActiveRoommate} from '../src/engine/dailyLife.ts';
import {continueAsChild} from '../src/engine/dynasty/succession.ts';
const raw=JSON.parse(fs.readFileSync('scripts/fixtures/mobility-legacy110.json','utf8')),c=buildCatalogForEra('clone_wars');
let clock=1711114000000;Date.now=()=>clock++;Math.random=makeSeededRng(111400);
const result={},eq=(a,b,label)=>assert.deepEqual(a,b,label),cents=x=>Math.round(x*100);
const read=x=>{const n=E.migrateCharacterState(structuredClone(x),false);assert.ok(n,'actual save migration');return n;};
const actual=read(raw.arrival);assert.equal(actual.currentPlanetId,raw.destination);assert.equal(actual.credits,raw.arrival.credits);
const view=A.getWorldArrivalView(actual,c);assert.ok(view&&!view.recovery,'genuine matching legacy completed arrival reconstructs canonical options');
const first=view.choices.find(x=>x.id==='arrival_civic_register')??view.choices.find(x=>x.id!=='arrival_continue');assert.ok(first);
assert.equal(A.resolveWorldArrivalChoice(actual,first.id,c,()=>0).state,actual,'unqualified stale id cannot execute current arrival');
const resolved=A.resolveWorldArrivalChoice(actual,first.ticket,c,()=>0);assert.ok(resolved.success);
assert.equal(cents(resolved.state.credits-actual.credits),cents(first.creditsDelta-(first.costCredits??0)),'canonical exact gain');
assert.equal(A.resolveWorldArrivalChoice(resolved.state,first.ticket,c,()=>0).state,resolved.state,'one arrival resolution');
const badDisplay=structuredClone(raw.arrival);badDisplay.worldStory.pendingArrival.choices=[{...badDisplay.worldStory.pendingArrival.choices[0],id:first.id,costCredits:-9999,creditsDelta:100000,standingDelta:90}];
const loadedTamper=read(badDisplay),v2=A.getWorldArrivalView(loadedTamper,c),q2=v2.choices.find(x=>x.id===first.id);
assert.ok(q2&&q2.creditsDelta===first.creditsDelta&&q2.costCredits===first.costCredits,'display payload cannot grant credits');
const restored=A.resolveWorldArrivalChoice(loadedTamper,q2.ticket,c,()=>0);assert.ok(restored.success);assert.equal(cents(restored.state.credits-loadedTamper.credits),cents(resolved.state.credits-actual.credits));
const remote=structuredClone(raw.arrival);Object.assign(remote.worldStory.pendingArrival,{planetId:'tatooine',planetName:'Tatooine',controllerId:'hutt_cartel'});
const invalid=read(remote),bad=A.getWorldArrivalView(invalid,c);assert.ok(bad.recovery&&bad.choices.every(x=>x.id==='arrival_continue'));
assert.equal(A.resolveWorldArrivalChoice(invalid,first.ticket,c,()=>0).state,invalid);
const neutral=A.resolveWorldArrivalChoice(invalid,bad.choices[0].ticket,c,()=>0);assert.ok(neutral.success);assert.equal(neutral.state.credits,invalid.credits);assert.equal(neutral.state.currentPlanetId,invalid.currentPlanetId);eq(neutral.state.worldStory.worldRecords,invalid.worldStory.worldRecords,'no remote standing/visit invented');
for(const invalidOwner of [{...actual,id:'wrong-owner'},{...actual,currentYear:actual.currentYear+1},{...actual,eraId:'old_republic'}])assert.equal(A.resolveWorldArrivalChoice(invalidOwner,first.ticket,c,()=>0).state,invalidOwner);
const fork=forkLife(actual,'slot_1',present(actual),'Arrival alternate',{history:'fixed'},'qa-mobility-arrival-fork');assert.ok(fork);assert.equal(A.resolveWorldArrivalChoice(fork,first.ticket,c,()=>0).state,fork);assert.ok(A.getWorldArrivalView(fork,c).choices.length);
result.arrival={legacyGain:resolved.state.credits-actual.credits,forgedGain:restored.state.credits-loadedTamper.credits,wrongOwnerRouteYearRejected:true,remoteNeutral:neutral.state.credits===invalid.credits};
const oldTransit=read(raw.transit);assert.equal(oldTransit.currentPlanetId,raw.from);assert.equal(oldTransit.credits,raw.transit.credits);
const tv=V.getActiveHyperspaceEncounterView(oldTransit,c);assert.ok(tv,'genuine legacy interrupted voyage offers safe recovery');
const choice=tv.choices.find(x=>x.id!=='voyage_cancel')??tv.choices.find(x=>x.id==='voyage_cancel');assert.ok(choice);
const complete=V.resolveHyperspaceEncounter(oldTransit,choice.ticket,c,()=>.99);assert.ok(complete.success);
if(tv.recovery){assert.equal(complete.state.currentPlanetId,raw.from);assert.equal(complete.state.credits,oldTransit.credits,'no invented refund');}
else {assert.equal(complete.state.currentPlanetId,raw.destination);assert.ok(!complete.state.frontier.pendingTransit);}
const forgedTransit=structuredClone(raw.transit);forgedTransit.frontier.pendingTransit.destinationPlanetId='tatooine';forgedTransit.frontier.pendingTransit.destinationPlanetName='Tatooine';
const badTransit=read(forgedTransit),forgedView=V.getActiveHyperspaceEncounterView(badTransit,c);assert.ok(forgedView?.recovery,'unverifiable legacy destination cannot create new arrival');const cancel=V.resolveHyperspaceEncounter(badTransit,forgedView.choices.find(x=>x.id==='voyage_cancel').ticket,c,()=>0);assert.ok(cancel.success);assert.equal(cancel.state.currentPlanetId,raw.from);assert.equal(cancel.state.credits,badTransit.credits);
result.transit={paid:raw.transitPaid,genuineRecovery:tv.recovery??false,actualDestination:complete.state.currentPlanetId,forgedDestinationAfter:cancel.state.currentPlanetId};
// Actual current journey opening ticket.
const s=E.createCharacter(c,{name:'Boundary mobility',speciesId:'human',eraId:'clone_wars',factionId:'independent_civilian',startingAge:25,homeworld:'Coruscant'},makeSeededRng(111401)),base={...s,credits:20000.25,actionsRemaining:6,world:undefined,activeSieges:[],livingGalaxy5:{...ensureLivingGalaxy5(s,c),worldConditions:{}},galacticState:{...s.galacticState,activeCrises:[],crisisHistory:[],planetControlOverrides:{}}};
const target='naboo',q=E.quoteCurrentVoyage(base,target,c);assert.ok(q.allowed&&q.ticket);
assert.equal(V.initiateHyperspaceVoyage(base,target,0,ensureFrontierState(base).selectedRouteId,c,()=>.99).state,base);
assert.equal(V.initiateHyperspaceVoyage(base,target,E.getTravelCost(base,target,c),'unknown-route',c,()=>.99).state,base);
const low={...base,credits:-741.25};assert.ok(!E.quoteCurrentVoyage(low,target,c).allowed);assert.equal(V.boardQuotedVoyage(low,q.ticket,c,()=>.99).state,low);
const condition={...makeWorldCondition(target,'Naboo','blockade',base.currentYear,2,base.factionId,'Authority','Controlled incident boundary'),eraId:base.eraId};
const shock={...base,livingGalaxy5:{...ensureLivingGalaxy5(base,c),worldConditions:{[target]:condition}}};
assert.ok(E.quoteCurrentVoyage(shock,target,c).fare>q.fare);assert.equal(V.boardQuotedVoyage(shock,q.ticket,c,()=>.99).state,shock);
for(const invalid of [{...base,id:'wrong-owner'},{...base,currentYear:base.currentYear+1},{...base,alive:false},{...base,age:8},{...base,pendingTurningPoint:{id:'qa-pending'}}])assert.equal(V.boardQuotedVoyage(invalid,q.ticket,c,()=>.99).state,invalid);
const journey=V.boardQuotedVoyage(base,q.ticket,c,()=>.99);assert.ok(journey.success);assert.equal(journey.state.currentPlanetId,target);assert.equal(cents(base.credits-journey.state.credits),cents(q.fare));assert.equal(base.actionsRemaining-journey.state.actionsRemaining,q.apCost);
assert.equal(V.boardQuotedVoyage(journey.state,q.ticket,c,()=>.99).state,journey.state);
const arrivalCompleted=A.resolveCurrentWorldArrivalChoice(journey.state,'arrival_continue',c,()=>.99);assert.ok(arrivalCompleted.success);
result.voyage={ordinaryFare:q.fare,blockedFare:E.quoteCurrentVoyage(shock,target,c).fare,actualDebit:base.credits-journey.state.credits,lowDebtPreserved:low.credits};
// Fresh authenticated boarding is distinct from unverifiable historic transit.
const fresh=V.boardQuotedVoyage(base,q.ticket,c,()=>0);assert.ok(fresh.success&&fresh.triggeredEncounter);
assert.equal(fresh.state.currentPlanetId,base.currentPlanetId);assert.equal(cents(base.credits-fresh.state.credits),cents(q.fare));
const freshView=V.getActiveHyperspaceEncounterView(fresh.state,c);assert.ok(freshView&&!freshView.recovery);
const freshChoice=freshView.choices.find(x=>x.id!=='voyage_cancel'&&x.canAfford);assert.ok(freshChoice);
const freshFork=forkLife(fresh.state,'slot_1',present(fresh.state),'Transit alternate',{history:'fixed'},'qa-fresh-transit');assert.ok(freshFork);
assert.equal(V.resolveHyperspaceEncounter(freshFork,freshChoice.ticket,c,()=>.99).state,freshFork);
const completed=V.resolveHyperspaceEncounter(fresh.state,freshChoice.ticket,c,()=>.99);assert.ok(completed.success);assert.equal(completed.state.currentPlanetId,target);
assert.equal(V.resolveHyperspaceEncounter(completed.state,freshChoice.ticket,c,()=>.99).state,completed.state);
const malformed=structuredClone(fresh.state);malformed.frontier.pendingTransit.destinationPlanetId='tatooine';malformed.frontier.pendingTransit.destinationPlanetName='Tatooine';
const badFresh=read(malformed),badFreshView=V.getActiveHyperspaceEncounterView(badFresh,c);assert.ok(badFreshView.recovery);assert.equal(V.resolveHyperspaceEncounter(badFresh,freshChoice.ticket,c,()=>.99).state,badFresh);
const neutralFresh=V.resolveHyperspaceEncounter(badFresh,badFreshView.choices.find(x=>x.id==='voyage_cancel').ticket,c,()=>.99);assert.ok(neutralFresh.success);assert.equal(neutralFresh.state.currentPlanetId,base.currentPlanetId);assert.equal(neutralFresh.state.credits,badFresh.credits);
result.voyage.freshAuthenticatedDestination=completed.state.currentPlanetId;result.voyage.forgedFreshRecovery=neutralFresh.state.currentPlanetId;
// Explicit adult spouse-record fixture, then actual roommate and both voyage paths.
const spouse={id:'qa-spouse',name:'Taren Vos',role:'Spouse',married:true,species:'Human',speciesId:'human',age:25,affinity:70,alive:true,currentPlanetId:'tatooine',currentHomeworld:'Tatooine'};
const couple={...base,relationships:[...base.relationships,spouse]};
const remoteInvite=toggleRoommate(couple,spouse.id,c);assert.equal(remoteInvite.success,false);assert.equal(remoteInvite.state,couple);
const coLocated={...couple,relationships:couple.relationships.map(x=>x.id===spouse.id?{...x,currentPlanetId:base.currentPlanetId,currentHomeworld:'Coruscant'}:x)};
const invite=toggleRoommate(coLocated,spouse.id,c);assert.ok(invite.success);assert.equal(getActiveRoommate(invite.state)?.id,spouse.id);
const d=E.travelToPlanet(invite.state,target,c,()=>.99),r=V.boardQuotedVoyage(invite.state,E.quoteCurrentVoyage(invite.state,target,c).ticket,c,()=>.99);
assert.ok(d.success&&r.success);
for(const x of [d.state,r.state]){assert.equal(x.relationships.find(y=>y.id===spouse.id).currentPlanetId,base.currentPlanetId,'no involuntary spouse movement');assert.equal(x.relationships.find(y=>y.id===spouse.id).id,spouse.id);}
result.remoteSpouse={remoteInviteDenied:true,directAndRoutedRetainHome:true};
// Actual adopted child and lawfully registered home, no automatic dependent teleport.
const child=adoptFoundling(base,c,undefined,makeSeededRng(111402));assert.ok(child.success);assert.equal(child.child.currentPlanetId,raw.from,'actual adoption starts at household site');
const childQuote=E.quoteCurrentVoyage(child.state,target,c);const trip=V.boardQuotedVoyage(child.state,childQuote.ticket,c,()=>.99);assert.ok(trip.success);
let caregiver=A.resolveCurrentWorldArrivalChoice(trip.state,'arrival_continue',c,()=>.99).state;
assert.equal(caregiver.relationships.find(x=>x.id===child.child.id).currentPlanetId,raw.from);
const household=settlementView(caregiver,c),move=household.choices.find(x=>x.ticket.action==='household'&&!x.lock);
assert.ok(move&&household.members.some(x=>x.id===child.child.id),'actual adopted child visible');
const forkHome=forkLife(caregiver,'slot_1',present(caregiver),'Household alternate',{history:'fixed'},'qa-move-fork');assert.ok(forkHome);assert.equal(actSettlement(forkHome,c,move.ticket),forkHome,'original worldline move ticket denied');
const expensive={...caregiver,livingGalaxy5:{...ensureLivingGalaxy5(caregiver,c),worldConditions:{[target]:{...condition,kind:'shortage',priceMultiplier:1.15,salaryMultiplier:.95}}}};
assert.equal(actSettlement(expensive,c,move.ticket),expensive,'same-year reprice denied stale quote');
const relocated=actSettlement(caregiver,c,move.ticket);assert.notEqual(relocated,caregiver);assert.equal(cents(caregiver.credits-relocated.credits),cents(move.credits));assert.equal(caregiver.actionsRemaining-relocated.actionsRemaining,move.ap);assert.equal(registeredResidenceId(relocated),target);assert.equal(relocated.relationships.find(x=>x.id===child.child.id).currentPlanetId,target);
assert.equal(actSettlement(relocated,c,move.ticket),relocated);
result.household={child:child.child.id,actualCost:move.credits,childAfter:relocated.relationships.find(x=>x.id===child.child.id).currentPlanetId};
const estate=read(raw.deedAndChild),deed=estate.realEstate.properties[0];assert.equal(deed.id,raw.deedAndChild.realEstate.properties[0].id);assert.equal(estate.credits,raw.deedAndChild.credits);
const sale=P.quotePropertyAction(estate,'sell',deed.id);assert.ok(sale.eligible);
const altered={...estate,realEstate:{...estate.realEstate,properties:estate.realEstate.properties.map(x=>x.id===deed.id?{...x,condition:60}:x)}};assert.equal(P.executePropertyAction(altered,sale).state,altered,'changed deed quote rejected');
const fraud=structuredClone(raw.deedAndChild);fraud.realEstate.properties[0].purchaseValue=1e9;fraud.realEstate.properties[0].annualUpkeep=-1e9;const filtered=read(fraud);
assert.ok(!P.quotePropertyAction(filtered,'sell',deed.id).eligible,'malformed deed cannot mint money');assert.equal(filtered.credits,estate.credits);
const sold=P.executePropertyAction(estate,sale);assert.ok(sold.success);assert.equal(cents(sold.state.credits-estate.credits),cents(sale.proceeds));assert.equal(P.executePropertyAction(sold.state,sale).state,sold.state);
result.property={legacyDeed:deed.id,lawfulProceeds:sale.proceeds,forgedDeedQuarantined:true};
const standing={...base,factionRep:Object.fromEntries(c.factions.map(f=>[f.id,90]))},pledge=E.quoteAllegianceChange(standing,'galactic_republic',c);assert.ok(pledge.eligible);
const blocked={...standing,pendingTurningPoint:{id:'qa-pending'}};assert.equal(E.resolveAllegianceReview(blocked,c,pledge.ticket,'change',()=>.99).state,blocked);
const change=E.resolveAllegianceReview(standing,c,pledge.ticket,'change',()=>.99);assert.ok(change.success);assert.equal(change.state.factionId,'galactic_republic');assert.equal(change.state.credits,standing.credits);assert.equal(change.state.factionRep.galactic_republic,standing.factionRep.galactic_republic,'membership no free reputation');assert.equal(change.state.npcMemoryLedger?.length??0,standing.npcMemoryLedger?.length??0,'no synthetic personal opponent memory');
assert.equal(E.defectToFaction(change.state,'independent_civilian',c,()=>.99).state,change.state,'one annual review');
const remain=E.resolveAllegianceReview(standing,c,pledge.ticket,'remain');assert.ok(remain.success);eq(remain.state.factionRep,standing.factionRep);assert.equal(remain.state.factionId,standing.factionId);
assert.equal(E.resolveAllegianceReview(remain.state,c,pledge.ticket,'change').state,remain.state);
result.allegiance={changed:change.state.factionId,neutral:remain.state.factionId,credits:change.state.credits,onceYear:true};
// Actual elected jurisdiction checks below.
// Independent jurisdiction contract using actual campaign filing and travel,
// not a synthetic office. Controlled high civics stats and reputation only.
import {declareCandidacy,runCampaignAction,resolveElectionDay,dismissPendingElectionResolution,getAnnualOfficeStipend} from '../src/engine/elections.ts';
const politician=E.createCharacter(c,{name:'Jurisdiction QA',eraId:'clone_wars',speciesId:'human',factionId:'galactic_republic',homeworld:'Coruscant',startingAge:28},makeSeededRng(111405));
const political={...politician,credits:30000.25,actionsRemaining:6,stats:{...politician.stats,intellect:85,charisma:85,combat:85,health:90,morale:90},factionRep:Object.fromEntries(c.factions.map(f=>[f.id,90]))};
const visitorQuote=E.quoteCurrentVoyage(political,'naboo',c),visitorTrip=V.boardQuotedVoyage(political,visitorQuote.ticket,c,()=>.99);assert.ok(visitorTrip.success);
const visitor=A.resolveCurrentWorldArrivalChoice(visitorTrip.state,'arrival_continue',c,()=>.99).state;
const civicPlanks=['hyperlane_prosperity','civic_relief'];
const wrong=declareCandidacy(visitor,'municipal',civicPlanks,c,()=>.5);assert.equal(wrong.success,false,'actual foreign residence visitor cannot file office');assert.equal(wrong.state,visitor);
const local=declareCandidacy(political,'municipal',civicPlanks,c,()=>.5);assert.ok(local.success,local.message);
assert.equal(resolveElectionDay(local.state,c,()=>.9).state,local.state,'early election resolution denied');
let campaign=runCampaignAction(local.state,'rally',c,()=>.8);assert.ok(campaign.success,campaign.message);campaign=runCampaignAction(campaign.state,'debate',c,()=>.95);assert.ok(campaign.success,campaign.message);
const scheduledYear=campaign.state.electionState.activeCampaign.electionYear;
let campaignLife=campaign.state;
for(let k=0;k<5&&campaignLife.currentYear<scheduledYear;k++){const n=E.ageUpYear(campaignLife,c,()=>.99);assert.equal(n.currentYear,campaignLife.currentYear+1,'ordinary election campaign years');campaignLife=n;}
let office=campaignLife.electionState?.heldOffice;
if(!office&&campaignLife.electionState?.activeCampaign&&campaignLife.currentYear===scheduledYear&&!campaignLife.pendingEventId&&!campaignLife.pendingTurningPoint){const actual=resolveElectionDay(campaignLife,c,()=>.9);campaignLife=actual.state;office=actual.state.electionState?.heldOffice;}
assert.ok(office,'actual lawful scheduled election won by controlled high-civic fixture');
const acknowledged=dismissPendingElectionResolution(campaignLife),visitQ=E.quoteCurrentVoyage(acknowledged,'naboo',c);
assert.ok(visitQ.allowed,visitQ.reason);const officeTrip=V.boardQuotedVoyage(acknowledged,visitQ.ticket,c,()=>.99);assert.ok(officeTrip.success);
const atVisitor=A.resolveCurrentWorldArrivalChoice(officeTrip.state,'arrival_continue',c,()=>.99).state;
assert.equal(atVisitor.electionState.heldOffice.linkedJobId,office.linkedJobId,'temporary legal visit retains office');
assert.equal(getAnnualOfficeStipend(atVisitor,c),getAnnualOfficeStipend(acknowledged,c),'temporary visit not office revocation');
const opposed={...atVisitor,galacticState:{...atVisitor.galacticState,planetControlOverrides:{...atVisitor.galacticState.planetControlOverrides,coruscant:'cis_separatists'}},sandboxRules:{...atVisitor.sandboxRules,history:'adaptive'}};
assert.equal(getAnnualOfficeStipend(opposed,c),0,'lost jurisdiction stops fresh authority stipend');
result.civic={visitorFilingDenied:true,actualOffice:office.officeTitle,electedYear:office.electedYear,temporaryVisitRetains:true,rivalSeatStipend:0};
console.log(JSON.stringify({status:'PASS',...result}));
