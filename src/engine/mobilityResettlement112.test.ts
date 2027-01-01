import test from 'node:test';
import assert from 'node:assert/strict';
import {BASE_CATALOG} from './catalog';
import {buildCatalogForEra,makeSeededRng} from './testCatalog';
import {createCharacter,ageUpYear,getAnnualEconomyBreakdown,applyForJob,checkJobEligibility,getAvailableJobOperations,executeJobOperation,migrateCharacterState,travelToPlanet} from './engine';
import {getTravelCost} from './simulation/travel';
import {quoteHyperspaceVoyage,boardQuotedVoyage,getActiveHyperspaceEncounterView,resolveHyperspaceEncounter} from './frontier/hyperspace';
import {getWorldArrivalView,resolveWorldArrivalChoice} from './worldStory/arrivals';
import {settlementBook,settlementView,actSettlement} from './settlements';
import {actualCareerStation} from './careerNetwork';
import {mobilityCareerView,resolveCareerMobility} from './borderShiftImpact';
import {quotePropertyAction,executePropertyAction,annualPropertyQuote} from './realEstateHousehold';
import {rememberPersonalBoundary,identityFor} from './people/personality';
import {mentorDynastyChild,relocateChildToParentPlanet} from './dynasty/mentorship';
import {visitHome} from './homecoming';
import {continueAsChild} from './dynasty/succession';
import {forkLife,present} from './butterfly';
import type {CharacterState as Life,GameCatalog,RelationshipRecord as Person} from './types';

const modes=['casual','standard','hard','survival'] as const;
const cents=(x:number)=>Math.round(x*100),noRoll=()=>{throw Error('Rejected or no-choice action consumed RNG');};
function start(c:GameCatalog,eraId:string,mode:typeof modes[number],age=30,seed=19711201){
 const era=c.eras.find(e=>e.id===eraId)!;
 const raw=createCharacter(c,{name:'Mobility QA '+eraId,eraId,startingYear:era.startYear,startingAge:age,factionId:'independent_civilian',speciesId:'human',homeworld:'Coruscant',forceSensitive:false,sandboxRules:{difficulty:mode,instability:0,childMortality:'off'}},makeSeededRng(seed));
 // Controlled wallet/stat/AP capacity; not a claim of organic earnings.
 return {...raw,credits:100000.25,peakCredits:100000.25,actionsRemaining:8,maxActionsPerYear:8,stats:{...raw.stats,health:95,morale:90,intellect:85,charisma:85,combat:85},factionRep:Object.fromEntries(c.factions.map(f=>[f.id,75])),relationships:[]};
}
function person(s:Life,id:string,role:string,age:number,overrides:Partial<Person>={}):Person{
 const p:Person={id,name:id,role,age,affinity:80,species:'Human',speciesId:'human',alive:true,currentPlanetId:s.currentPlanetId,currentHomeworld:s.homeworld,birthPlanetId:s.birthPlanetId,isChild:role==='Child',married:role==='Spouse',...overrides};
 return {...p,personality:identityFor(p)};
}
const reload=(s:Life)=>{const n=migrateCharacterState(JSON.parse(JSON.stringify(s)),false);assert.ok(n);return n;};
const receiptLine=(r:NonNullable<Life['lastBudget']>['receipt'],kind:string)=>r?.lines.filter(l=>l.sourceId===kind).reduce((n,l)=>n+cents(l.amount),0)??0;
function board(s:Life,c:GameCatalog,to:string,route:'safe_core'|'shadow_run'='safe_core',rng=()=>.99){
 const q=quoteHyperspaceVoyage(s,to,getTravelCost(s,to,c),route,c);assert.ok(q.allowed&&q.ticket,q.reason??'');
 const r=boardQuotedVoyage(s,q.ticket,c,rng);assert.ok(r.success,r.message);
 assert.equal(cents(s.credits)-cents(r.state.credits),cents(q.fare),'actual signed fare once');assert.equal(s.actionsRemaining-r.state.actionsRemaining,q.apCost,'actual AP only');
 return {state:r.state,q,encounter:r.triggeredEncounter};
}
function neutral(s:Life,c:GameCatalog){
 if(!s.worldStory?.pendingArrival)return s;
 const v=getWorldArrivalView(s,c);assert.ok(v);const q=v.choices.find(o=>o.id==='arrival_continue');assert.ok(q);
 const n=resolveWorldArrivalChoice(s,q.ticket,c,noRoll);assert.ok(n.success,n.message);assert.equal(n.state.credits,s.credits);assert.equal(n.state.actionsRemaining,s.actionsRemaining);
 assert.equal(resolveWorldArrivalChoice(n.state,q.ticket,c,noRoll).state,n.state);
 return n.state;
}
function assertMoveReceipt(before:Life,after:Life,origin:string,destination:string,memberIds:string[]){
 const receipt=after.settlements?.householdMoves?.[0];assert.ok(receipt);
 assert.equal(receipt.owner,before.id);assert.equal(receipt.route,before.timeline?.id??before.id);assert.equal(receipt.era,before.eraId);assert.equal(receipt.year,before.currentYear);assert.equal(receipt.origin,origin);assert.equal(receipt.destination,destination);
 assert.equal(cents(receipt.creditsBefore),cents(before.credits));assert.equal(cents(receipt.creditsAfter),cents(after.credits));assert.equal(cents(receipt.creditsBefore)-cents(receipt.creditsAfter),cents(receipt.registration)+cents(receipt.fare));
 assert.equal(receipt.members.reduce((n,v)=>n+cents(v.fare),0),cents(receipt.fare));assert.deepEqual(receipt.members.map(v=>v.id).sort(),memberIds.slice().sort());assert.equal(receipt.ap,before.actionsRemaining-after.actionsRemaining);
 return receipt;
}
function quietAnnual(s:Life,c:GameCatalog){
 const forecast=getAnnualEconomyBreakdown(s,c,true).receipt,next=ageUpYear(s,c,()=>.99),r=next.lastBudget?.receipt;
 assert.equal(next.currentYear,s.currentYear+1);assert.equal(next.age,s.age+1);assert.ok(r);
 assert.equal(r.ownerId,s.id);assert.equal(r.year,next.currentYear);assert.equal(cents(r.openingCredits),cents(s.credits));assert.equal(cents(r.openingCredits)+r.lines.reduce((a,l)=>a+cents(l.amount),0),cents(r.closingCredits));
 assert.equal(receiptLine(r,'housing-rent'),receiptLine(forecast,'housing-rent'));assert.equal(receiptLine(r,'property-net'),receiptLine(forecast,'property-net'));
 assert.equal(receiptLine(r,'salary'),receiptLine(forecast,'salary'));return next;
}
test('15 authored eras × four difficulties: actual commercial outward/return/revisit paid once, residence explicitly changes only after neutral landing, signed annual receipts',t=>{
 let cells=0,legs=0,moves=0,annuals=0,firstRolls=0,repeatNoOffer=0,teens=0;
 for(const [i,era] of BASE_CATALOG.eras.entries()){
  const c=buildCatalogForEra(era.id);
  for(const [j,mode] of modes.entries()){
   const raw=start(c,era.id,mode,30,19711201+i*4+j);assert.equal(raw.currentPlanetId,'coruscant');
   const partner=person(raw,'partner-'+era.id+'-'+mode,'Spouse',30);
   const s={...raw,relationships:[partner]};const origin=s.currentPlanetId,dest='naboo';
   const first=board(s,c,dest);assert.equal(first.encounter,false);assert.equal(first.state.currentPlanetId,dest);legs++;
   assert.equal(first.state.expansionState?.travelHistory?.at(-1)?.fromPlanetId,origin);assert.equal(first.state.expansionState?.travelHistory?.at(-1)?.mode,'commercial');
   assert.equal(settlementBook(first.state,c).residence.planet,origin);assert.equal(first.state.relationships[0].currentPlanetId,origin);assert.equal(first.state.birthPlanetId,s.birthPlanetId);
   if(first.state.worldStory?.pendingArrival){firstRolls++;const view=getWorldArrivalView(first.state,c)!;assert.equal(view.recovery,false);assert.ok(settlementView(first.state,c)!.choices.find(x=>x.ticket.action==='settle')?.lock);}
   const here=neutral(first.state,c);
   const back=board(here,c,origin);assert.equal(back.encounter,false);legs++;const returned=neutral(back.state,c);
   assert.equal(returned.currentPlanetId,origin);assert.equal(settlementBook(returned,c).residence.planet,origin);assert.equal(returned.expansionState?.travelHistory?.at(-1)?.fromPlanetId,dest);
   const revisit=board(returned,c,dest);assert.equal(revisit.encounter,false);legs++;
   assert.equal(revisit.state.worldStory?.pendingArrival??null,null,'same administration and seen destination has no repeat reward');repeatNoOffer++;
   assert.equal(revisit.state.worldStory?.worldRecords[dest].visits,2);assert.equal(revisit.state.settlements?.worlds[dest].visits,2);
   assert.equal(settlementBook(revisit.state,c).residence.planet,origin);assert.equal(revisit.state.relationships[0].currentPlanetId,origin);
   const option=settlementView(revisit.state,c)!.choices.find(x=>x.ticket.action==='settle')!;assert.ok(option&&!option.lock,era.id+' '+mode+' '+option?.lock);
   const moved=actSettlement(revisit.state,c,option.ticket);assert.notEqual(moved,revisit.state);assert.equal(cents(revisit.state.credits)-cents(moved.credits),cents(option.credits));assert.equal(revisit.state.actionsRemaining-moved.actionsRemaining,option.ap);
   assert.equal(moved.settlements?.residence.planet,dest);assert.equal(moved.birthPlanetId,s.birthPlanetId);assert.equal(moved.relationships[0].currentPlanetId,origin);assert.equal(actSettlement(moved,c,option.ticket),moved);assertMoveReceipt(revisit.state,moved,origin,dest,[]);moves++;
   const restored=reload(moved);assert.equal(restored.settlements?.residence.planet,dest);assert.equal(restored.relationships[0].currentPlanetId,origin);assert.deepEqual(restored.settlements?.householdMoves,moved.settlements?.householdMoves);
   quietAnnual(restored,c);annuals++;
   const child=start(c,era.id,mode,15,19711201+i*4+j);const teen=quoteHyperspaceVoyage(child,dest,getTravelCost(child,dest,c),'safe_core',c);assert.equal(teen.allowed,false);assert.equal(travelToPlanet(child,dest,c,noRoll).state,child);teens++;
   assert.equal(boardQuotedVoyage(s,{...first.q.ticket!,fare:0},c,noRoll).state,s);assert.equal(boardQuotedVoyage(returned,first.q.ticket!,c,noRoll).state,returned);cells++;
  }
 }
 assert.equal(cells,60);assert.equal(legs,180);assert.equal(moves,60);assert.equal(annuals,60);assert.equal(repeatNoOffer,60);assert.equal(teens,60);assert.equal(firstRolls,60);t.diagnostic(JSON.stringify({cells,actualCommercialLegs:legs,firstArrivals:firstRolls,sameYearNoOffer:repeatNoOffer,actualIndependentMoves:moves,annualReceipts:annuals,underAgeBlocked:teens}));
});

test('paid first arrival option cannot pay twice after same-year revisit; actual changed administration at home produces a factual new scene',()=>{
 const c=buildCatalogForEra('clone_wars'),s=start(c,'clone_wars','standard');
 const first=board(s,c,'naboo').state,v=getWorldArrivalView(first,c)!;const receive=v.choices.find(x=>x.id==='arrival_civic_register')!;assert.ok(receive&&receive.creditsDelta>0);
 const n=resolveWorldArrivalChoice(first,receive.ticket,c,()=>0);assert.ok(n.success);assert.equal(cents(n.state.credits)-cents(first.credits),cents(receive.creditsDelta));
 const changed={...n.state,galacticState:{...n.state.galacticState!,planetControlOverrides:{coruscant:'cis_separatists'}}};
 const back=board(changed,c,'coruscant').state,scene=getWorldArrivalView(back,c)!;assert.equal(scene.reason,'regime_change');assert.equal(scene.controllerId,'cis_separatists');assert.match(scene.introProse,/When you last departed/);
 const home=neutral(back,c),second=board(home,c,'naboo').state;assert.equal(second.worldStory?.pendingArrival??null,null);assert.equal(resolveWorldArrivalChoice(second,receive.ticket,c,noRoll).state,second);
 assert.equal(second.worldStory?.worldRecords.naboo.visits,2);
});

test('an actual paid unresolved voyage blocks physical meeting and dynasty mentorship',()=>{
 const c=buildCatalogForEra('clone_wars'),raw=start(c,'clone_wars','hard');
 const child=person(raw,'young-child','Child',8);const s={...raw,relationships:[child]};
 assert.ok(mentorDynastyChild(s,child.id,'combat',c).success,'local known live child permits training before boarding');
 const pending=board(s,c,'naboo','shadow_run',()=>.01);assert.ok(pending.encounter);const flight=pending.state;assert.ok(flight.frontier?.pendingTransit);assert.equal(flight.currentPlanetId,s.currentPlanetId);assert.equal(visitHome(flight,'child/'+child.id,'first'),flight);
 assert.ok(mentorDynastyChild(flight,child.id,'combat',c).state===flight,'in-flight physical training must not consume AP or award inherited proof');
});

test('legacy paid transit recovers neutrally without landfall/refund; fork and successor cannot redeem a foreign permit',()=>{
 const c=buildCatalogForEra('clone_wars'),raw=start(c,'clone_wars','hard'),child=person(raw,'young-child','Child',8),s={...raw,relationships:[child]};
 const flight=board(s,c,'naboo','shadow_run',()=>.01).state;assert.ok(flight.frontier?.pendingTransit);
 const legacy=structuredClone(flight);delete legacy.frontier!.pendingTransit!.episode;const imported=reload(legacy);const recovery=getActiveHyperspaceEncounterView(imported,c)!;assert.equal(recovery.recovery,true);assert.deepEqual(recovery.choices.map(v=>v.id),['voyage_cancel']);
 const cancel=resolveHyperspaceEncounter(imported,recovery.choices[0].ticket,c,noRoll);assert.ok(cancel.success);assert.equal(cancel.state.currentPlanetId,s.currentPlanetId);assert.equal(cancel.state.credits,flight.credits);assert.equal(cancel.state.actionsRemaining,flight.actionsRemaining);assert.equal(cancel.state.frontier?.pendingTransit,null);
 // An interrupted first voyage can legitimately have no travel-history
 // collection at all. Compare normalized exact records rather than require
 // an invented initial landing, then independently rule out any destination
 // stamp, visit, receipt, log, or refund.
 assert.deepEqual(cancel.state.expansionState?.travelHistory??[],flight.expansionState?.travelHistory??[]);
 assert.deepEqual(cancel.state.expansionState?.visitedPlanetIds??[],flight.expansionState?.visitedPlanetIds??[]);
 assert.equal(cancel.state.worldStory?.worldRecords.naboo?.visits??0,flight.worldStory?.worldRecords.naboo?.visits??0);
 assert.equal(cancel.state.settlements?.worlds.naboo?.visits??0,flight.settlements?.worlds.naboo?.visits??0);
 assert.equal(cancel.state.worldStory?.pendingArrival??null,null);
 assert.deepEqual(cancel.state.frontier?.lastVoyageReceipt,flight.frontier?.lastVoyageReceipt);
 assert.ok(!(cancel.state.expansionState?.travelHistory??[]).some(leg=>leg.planetId==='naboo'));
 assert.deepEqual(cancel.state.chronicle,imported.chronicle);
 const fresh=board(s,c,'naboo','shadow_run',()=>.01).state;const branch=forkLife(fresh,'slot_1',present(fresh),'Interrupted branch',{history:'adaptive'},'mobility112-bound')!;assert.ok(branch);
 const ticket=getActiveHyperspaceEncounterView(fresh,c)!.choices[0].ticket;assert.equal(resolveHyperspaceEncounter(branch,ticket,c,noRoll).state,branch);
 const childAdult={...child,age:18};const heir=continueAsChild({...fresh,relationships:[childAdult]},child.id,c,()=>.99);if(heir.success){assert.equal(heir.state.frontier?.pendingTransit??null,null);assert.equal(heir.state.worldStory?.pendingArrival??null,null);}else assert.equal(heir.state.frontier?.pendingTransit?.episode?.owner,fresh.id);
});

test('remote, dead and ambiguous children cannot receive physical dynasty training',()=>{
 const c=buildCatalogForEra('clone_wars'),s=start(c,'clone_wars','hard'),local=person(s,'child','Child',8);
 const actual={...s,relationships:[local]};assert.ok(mentorDynastyChild(actual,local.id,'combat',c).success);
 const invalid=[{...local,currentPlanetId:'naboo'},{...local,alive:false},{...local,detained:true}];
 const results=invalid.map(child=>{const bad={...s,relationships:[child]};return mentorDynastyChild(bad,child.id,'combat',c).state===bad;});
 const duplicated={...s,relationships:[local,{...local,id:'other'}]};results.push(mentorDynastyChild(duplicated,local.id,'combat',c).state===duplicated);
 assert.deepEqual(results,[true,true,true,true],'remote, dead, detained and duplicate identity all independently blocked');
});

test('actual household move excludes a contact who requested space, duplicate identity and duplicate ID; custody and unrelated actors stay',()=>{
 const c=buildCatalogForEra('clone_wars'),raw=start(c,'clone_wars','standard');
 const own=person(raw,'primary','Child',9,{custody:{coParentId:'ex',plan:'primary',agreedYear:raw.currentYear,reviewed:true}});
 const refused=rememberPersonalBoundary(raw,person(raw,'refused','Spouse',30),'contact','I need space rather than a joint move.');
 const shared=person(raw,'shared','Child',9,{custody:{coParentId:'ex',plan:'shared',agreedYear:raw.currentYear,reviewed:true}});
 const other=person(raw,'other','Child',9,{custody:{coParentId:'ex',plan:'other',agreedYear:raw.currentYear,reviewed:true}});
 const duplicate=person(raw,'original-id','Child',7),duplicate2={...duplicate,id:'duplicated-identity'};
 const dupeId=person(raw,'duplicate-id','Child',8),dupeId2={...dupeId,name:'Ambiguous same ID'};
 const unrelated=person(raw,'unrelated','Friend',38),adultChild=person(raw,'adult-child','Child',21);
 const s={...raw,relationships:[own,refused,shared,other,duplicate,duplicate2,dupeId,dupeId2,unrelated,adultChild]};
 const landed=neutral(board(s,c,'naboo').state,c),view=settlementView(landed,c)!;
 assert.deepEqual(view.members.map(r=>r.id),[own.id],'only actual eligible primary dependent; withheld or ambiguous identities not included');
 // A malformed set of dependent actors must not relocate those ambiguous rows.
 const q=view.choices.find(x=>x.ticket.action==='household');
 if(q&&!q.lock){
  const moved=actSettlement(landed,c,q.ticket);assert.notEqual(moved,landed);assert.equal(cents(landed.credits)-cents(moved.credits),cents(q.credits));assert.equal(moved.relationships.find(r=>r.id===own.id)?.currentPlanetId,'naboo');
  assert.ok(moved.relationships.filter(r=>r.id!==own.id).every(r=>r.currentPlanetId==='coruscant'));
 }
});

test('actual medical clerk appointment and deed remain at origin; away annual cannot claim physical salary/operation; actual return restores work',()=>{
 const c=buildCatalogForEra('clone_wars');
 for(const mode of modes){
  const s=start(c,'clone_wars',mode),job=c.jobs.find(j=>j.rankTier===1&&j.civilianInstitution?.category==='medical_science'&&j.faction==='galactic_republic'&&checkJobEligibility(s,j,c).eligible);assert.ok(job);
  const hired=applyForJob(s,job.id,c);assert.ok(hired.success,hired.message);const at=actualCareerStation(hired.state,c)!;assert.equal(at.employer.planetId,s.currentPlanetId);
  const bought=executePropertyAction(hired.state,quotePropertyAction(hired.state,'buy','outer_rim_hab_unit'));assert.ok(bought.success,bought.message);const base=bought.state,property=base.realEstate!.properties[0];
  const homePay=getAnnualEconomyBreakdown(base,c,true).salary;assert.ok(homePay>0);const duty=getAvailableJobOperations(base,c)[0];assert.ok(duty);
  const visit=neutral(board(base,c,'naboo').state,c);assert.equal(actualCareerStation(visit,c)?.employer.id,at.employer.id);assert.equal(visit.realEstate?.properties[0].planetId,property.planetId);
  const view=mobilityCareerView(visit,c)!;assert.ok(view.relevant&&!view.here&&view.departureTicket);
  assert.equal(getAnnualEconomyBreakdown(visit,c,true).salary,0,mode+' no physical paid shift without presence');
  assert.equal(getAvailableJobOperations(visit,c).length,0);assert.ok(executeJobOperation(visit,duty.id,c,noRoll).state===visit);
  const moved=actSettlement(visit,c,settlementView(visit,c)!.choices.find(x=>x.ticket.action==='settle')!.ticket);assert.equal(moved.settlements?.residence.planet,'naboo');assert.equal(moved.realEstate?.properties[0].planetId,property.planetId);assert.equal(moved.realEstate?.primaryPropertyId??null,null,'former remote primary deed is retained but not occupied');assert.equal(annualPropertyQuote(moved)?.net,annualPropertyQuote(base)?.net);
  const absent=quietAnnual(moved,c);assert.equal(receiptLine(absent.lastBudget?.receipt,'salary'),0);assert.equal(absent.currentJobId,job.id,'absence itself is not silent dismissal after one year');assert.equal(absent.yearsInCurrentJob,moved.yearsInCurrentJob);assert.equal(absent.careerHistory.at(-1)?.yearsServed,moved.careerHistory.at(-1)?.yearsServed);assert.equal(actualCareerStation(absent,c)?.employer.id,at.employer.id);
  const returned=neutral(board(visit,c,'coruscant').state,c);assert.equal(actualCareerStation(returned,c)?.employer.id,at.employer.id);assert.ok(getAnnualEconomyBreakdown(returned,c,true).salary>0);assert.ok(getAvailableJobOperations(returned,c).length>0);
  const left=resolveCareerMobility(visit,c,view.departureTicket!);assert.ok(left.success,left.message);assert.equal(left.state.currentJobId,null);assert.equal(left.state.credits,visit.credits);assert.equal(left.state.currentPlanetId,visit.currentPlanetId);assert.equal(resolveCareerMobility(left.state,c,view.departureTicket!).state,left.state);
 }
});

test('standalone escort cannot bypass shared custody, unknown child location, adult consent or pending transit',()=>{
 const c=buildCatalogForEra('clone_wars'),s=start(c,'clone_wars','standard');
 const remote=person(s,'remote-child','Child',8,{currentPlanetId:'naboo',currentHomeworld:'Naboo'});
 const childCases=[
  {...remote,custody:{coParentId:'ex',plan:'shared' as const,agreedYear:s.currentYear,reviewed:true}},
  {...remote,age:21},
  {...remote,currentPlanetId:undefined,currentHomeworld:undefined,birthPlanetId:'naboo',birthHomeworld:'Naboo'},
 ];
 const blocked=childCases.map(child=>{const n={...s,relationships:[child]};return relocateChildToParentPlanet(n,child.id,c).state===n;});
 const ready={...s,relationships:[remote]},flight=board(ready,c,'tatooine','shadow_run',()=>.01).state;assert.ok(flight.frontier?.pendingTransit);
 blocked.push(relocateChildToParentPlanet(flight,remote.id,c).state===flight);
 assert.deepEqual(blocked,[true,true,true,true],'shared custody, adult child, unknown actual location and in-flight escort separately blocked');
});

test('genuine registered home is not birthplace: paid visit to old birth world then paid return to new home',()=>{
 const c=buildCatalogForEra('clone_wars'),s=start(c,'clone_wars','standard');
 const visit=neutral(board(s,c,'naboo').state,c),q=settlementView(visit,c)!.choices.find(x=>x.ticket.action==='settle')!;assert.ok(!q.lock);
 const moved=actSettlement(visit,c,q.ticket);assert.equal(moved.settlements?.residence.planet,'naboo');assert.equal(moved.birthPlanetId,'coruscant');
 const born=board(moved,c,'coruscant').state;assert.equal(born.settlements?.residence.planet,'naboo');assert.ok(!born.chronicle[0].body.includes('Coming home to Coruscant'),'visit to birthplace is not coming home after recorded move');
 const away=neutral(born,c),returned=board(away,c,'naboo').state;assert.equal(returned.currentPlanetId,'naboo');assert.equal(returned.settlements?.residence.planet,'naboo');assert.equal(returned.birthPlanetId,'coruscant');
 assert.match(returned.chronicle[0].body,/home|residence/i,'actual registered return acknowledged');assert.equal(reload(returned).settlements?.residence.planet,'naboo');
});

test('actual selective household move has explicit signed member fare, leaves willing unselected spouse, never abandons primary child',()=>{
 const c=buildCatalogForEra('clone_wars'),raw=start(c,'clone_wars','survival');
 const own=person(raw,'primary-selected','Child',9,{custody:{coParentId:'other-parent',plan:'primary',agreedYear:raw.currentYear,reviewed:true}});
 const spouse=person(raw,'willing-spouse','Spouse',30);
 const s={...raw,relationships:[own,spouse]};const landed=neutral(board(s,c,'naboo').state,c);
 const ordinary=settlementView(landed,c)!;const solo=ordinary.choices.find(x=>x.ticket.action==='settle')!;assert.ok(solo.lock,'primary child cannot be abandoned to relocate solo');
 const all=ordinary.choices.find(x=>x.ticket.action==='household')!;assert.ok(all&&!all.lock);
 const selected=settlementView(landed,c,landed.currentPlanetId,[own.id])!;const offer=selected.choices.find(x=>x.ticket.action==='household')!;assert.ok(offer&&!offer.lock);
 assert.deepEqual(selected.members.map(x=>x.id),[own.id]);assert.ok(offer.credits<all.credits);
 assert.deepEqual(offer.ticket.memberIds,[own.id]);
 const missing={...landed,relationships:landed.relationships.filter(r=>r.id!==own.id)};assert.ok(actSettlement(missing,c,offer.ticket)===missing);
 const changed={...landed,relationships:landed.relationships.map(r=>r.id===own.id?{...r,custody:{...r.custody!,plan:'shared' as const}}:r)};assert.ok(actSettlement(changed,c,offer.ticket)===changed);
 const repriced={...landed,credits:landed.credits+1};assert.ok(actSettlement(repriced,c,offer.ticket)===repriced);
 const branch=forkLife(landed,'slot_1',present(landed),'Move fork',{history:'adaptive'},'move-ticket-qa')!;assert.ok(branch);assert.ok(actSettlement(branch,c,offer.ticket)===branch);
 const moved=actSettlement(landed,c,offer.ticket);assert.notEqual(moved,landed);assert.equal(moved.settlements?.residence.planet,'naboo');assert.equal(cents(landed.credits)-cents(moved.credits),cents(offer.credits));assert.equal(moved.relationships.find(r=>r.id===own.id)?.currentPlanetId,'naboo');assert.equal(moved.relationships.find(r=>r.id===spouse.id)?.currentPlanetId,'coruscant');
 const receipt=assertMoveReceipt(landed,moved,'coruscant','naboo',[own.id]);assert.ok(receipt.fare>0);assert.equal(receipt.members[0].identityKey,identityFor(own).key);
 assert.equal(actSettlement(moved,c,offer.ticket),moved);
 const restored=reload(moved);assert.deepEqual(restored.settlements?.householdMoves,moved.settlements?.householdMoves);assert.equal(restored.relationships.find(r=>r.id===own.id)?.currentPlanetId,'naboo');assert.equal(restored.relationships.find(r=>r.id===own.id)?.birthPlanetId,'coruscant');
});

test('sixteen-year-old lawful solo paid visit does not teleport verified caregiver or permanent household',()=>{
 const c=buildCatalogForEra('clone_wars'),s=start(c,'clone_wars','hard',16);
 const guardian=person(s,'teen-parent','Parent',44);const life={...s,relationships:[guardian]};
 const boarded=board(life,c,'naboo');assert.equal(boarded.state.currentPlanetId,'naboo');assert.equal(boarded.state.relationships[0].currentPlanetId,'coruscant');assert.equal(settlementBook(boarded.state,c).residence.planet,'coruscant');
 const neutralVisit=neutral(boarded.state,c);assert.equal(neutralVisit.relationships[0].currentPlanetId,'coruscant');
});
