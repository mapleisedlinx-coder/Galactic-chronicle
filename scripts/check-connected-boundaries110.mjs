// Explicit boundary fixtures around actual gameplay actions; not complete lives.
// Run exact integrated 10.10: node --import tsx scripts/check-connected-boundaries110.mjs
import assert from 'node:assert/strict';
import {buildCatalogForEra,makeSeededRng} from '../src/engine/testCatalog.ts';
import {createCharacter,applyForJob,travelToPlanet,ageUpYear,getAnnualEconomyBreakdown,migrateCharacterState,getJobsForEra} from '../src/engine/engine.ts';
import {planetEconomy,opening} from '../src/engine/regions.ts';
import {computePlanetMarketDemand} from '../src/engine/localMarketDemand.ts';
import {getGalacticMarketQuotes,buyGalacticCommodity} from '../src/engine/galacticMarket.ts';
import {makeWorldCondition} from '../src/engine/livingGalaxy/world.ts';
import {ensureLivingGalaxy5} from '../src/engine/livingGalaxy5.ts';
import {activateWorld} from '../src/engine/livingWorld.ts';
import {settlementView,actSettlement} from '../src/engine/settlements/index.ts';
import {registeredResidenceId} from '../src/engine/settlements/model.ts';
import {stepAnnualGalacticCrises} from '../src/engine/galacticCrises.ts';
import {quote,dispatch,advanceWinds} from '../src/engine/freight.ts';
import {underBlockade} from '../src/engine/horizonAtlas.ts';
import {quoteCurrentVoyage} from '../src/engine/simulation/voyageQuote.ts';
import {assessWorldRegime} from '../src/engine/worldStory/profile.ts';
import {evaluateBorderShiftImpact,resolveDisplacedCareerAction} from '../src/engine/borderShiftImpact.ts';
import {getBusinessTierFromJobId,computeBusinessEmpireSnapshot,quoteBusinessTransfer,transferBusinessCapital,openBusinessBranch} from '../src/engine/businessEmpire.ts';
import {activeRegionalCause, regionalBlockade} from '../src/engine/regionalCauses.ts';
import {act as pulseAction} from '../src/engine/galaxyPulse.ts';
import {adoptFoundling} from '../src/engine/dynasty/parenthood.ts';
import {continueAsChild} from '../src/engine/dynasty/succession.ts';
import {forkLife,present,routeId} from '../src/engine/butterfly.ts';
const rng=makeSeededRng(110109);Math.random=rng;let clock=1711109000000;Date.now=()=>clock++;
const c=buildCatalogForEra('clone_wars'),birth=createCharacter(c,{name:'Causal boundary QA',eraId:'clone_wars',speciesId:'human',factionId:'independent_civilian',homeworld:'Coruscant',startingAge:25,sandboxRules:{difficulty:'standard',history:'fixed',instability:0}},rng);
const s={...birth,credits:1000000.25,peakCredits:1000000.25,actionsRemaining:8,activeSieges:[],holoNetNews:[],chronicle:[],livingGalaxy5:{...ensureLivingGalaxy5(birth,c),worldConditions:{}},winds:opening(birth,c),galacticState:{...birth.galacticState,activeCrises:[],crisisHistory:[],planetControlOverrides:{}},world:undefined};
const world=id=>c.planets.find(p=>p.id===id),result={},eq=(a,b,label)=>assert.deepEqual(a,b,label);
const condition=(p,kind,start=s.currentYear,duration=2)=>({...makeWorldCondition(p,world(p).name,kind,start,duration,'galactic_republic','Republic','Explicit controlled world condition boundary'),eraId:s.eraId});
const withCondition=(v,p,kind,start=v.currentYear,duration=2)=>({...v,livingGalaxy5:{...ensureLivingGalaxy5(v,c),worldConditions:{[p]:condition(p,kind,start,duration)}}});
const source=(r,id)=>r.lines.filter(l=>l.sourceId===id).reduce((sum,l)=>sum+l.amount,0);
const cargo=(v,p='coruscant')=>getGalacticMarketQuotes({...v,currentPlanetId:p},c).filter(q=>!q.def.illegal).map(q=>[q.def.id,q.unitPrice]);
const market=(v,p='tatooine')=>computePlanetMarketDemand(world(p),v,c).venueMultipliers;
const receipt=v=>getAnnualEconomyBreakdown(v,c,true).receipt;
const next=v=>({...v,currentYear:v.currentYear+1,age:v.age+1});
const note={id:'private',year:s.currentYear,age:s.age,type:'life',title:'Quiet evening',body:'A friend read a war novel.'};
const report={id:'future',year:s.currentYear+1,eraId:'legacy_era',category:'politics',bureau:'QA future report',planetId:'coruscant',planetName:'Coruscant',headline:'A blockade and famine',summary:'Unrelated future remote report'};
eq(market({...s,chronicle:[note]}),market(s),'private words cannot move another world market');
eq(market({...s,holoNetNews:[report]}),market(s),'future remote news cannot move market');
const blockade=withCondition(s,'tatooine','blockade');
eq(market({...blockade,holoNetNews:[{...report,year:s.currentYear,eraId:s.eraId,planetId:'tatooine',planetName:'Tatooine'}]}),market(blockade),'same incident news cannot double demand');
const stable=withCondition(s,'coruscant','stable');
eq(planetEconomy(stable,c,'coruscant'),planetEconomy(s,c,'coruscant'),'stable explicitly zero disruption');
const shortage=withCondition(s,'coruscant','shortage'),shortageQuote=planetEconomy(shortage,c,'coruscant');
assert.ok(shortageQuote.cost>0&&shortageQuote.cargo>0&&shortageQuote.cause?.kind==='supply');
assert.ok(cargo(shortage).some(([id,price],i)=>id===cargo(s)[i][0]&&price>cargo(s)[i][1]),'actual legal cargo reacts to shortage');
const future=withCondition(s,'coruscant','shortage',s.currentYear+1),expired=withCondition(s,'coruscant','shortage',s.currentYear-2),wrongEra={...shortage,livingGalaxy5:{...shortage.livingGalaxy5,worldConditions:{coruscant:{...shortage.livingGalaxy5.worldConditions.coruscant,eraId:'old_republic'}}}};
for(const v of [future,expired,wrongEra,blockade]){assert.equal(activeRegionalCause(v,'coruscant'),undefined);eq(cargo(v),cargo(s),'future/expired/wrong-era/remote cargo isolation');}
const crisis={id:'old-blockade',templateId:'fixture',title:'Prior era blockade',summary:'Legacy boundary',category:'blockade',eraId:'old_republic',startedYear:s.currentYear-100,yearsElapsed:3,totalYears:3,worldsAtStake:[{planetId:'coruscant',planetName:'Coruscant'}],challengerFactionId:'cis',defenderFactionId:'galactic_republic',escalation:90,playerStanceTakenThisYear:null,playerInterventionCount:0};
const stale={...s,galacticState:{...s.galacticState,activeCrises:[crisis]}};
assert.equal(underBlockade(stale),false);assert.equal(regionalBlockade(stale,'coruscant'),false);eq(cargo(stale),cargo(s),'stale prior era crisis cannot charge');
const nb=withCondition(s,'naboo','blockade'),q0=quoteCurrentVoyage(s,'naboo',c),q1=quoteCurrentVoyage(nb,'naboo',c);
assert.ok(q1.fare>q0.fare||q1.apCost>q0.apCost||q1.allowed!==q0.allowed||assessWorldRegime(nb,'naboo',c).checkpointRiskPct>assessWorldRegime(s,'naboo',c).checkpointRiskPct,'actual passenger route reflects blockade');
result.scope={shortage:shortageQuote,baseCargo:cargo(s),affectedCargo:cargo(shortage),baseVoyage:q0,affectedVoyage:q1};
const quiet={...s,sandboxRules:{...s.sandboxRules,history:'adaptive',instability:0}},spawn=stepAnnualGalacticCrises(quiet,c,s.currentYear+1,s.age+1,()=>.44);
assert.equal(spawn.galacticState.activeCrises.length,0,'zero-instability no new crisis');
const live={...crisis,id:'live-blockade',eraId:s.eraId,title:'Finite live blockade',startedYear:s.currentYear,yearsElapsed:0,totalYears:2};
let fixed={...s,galacticState:{...s.galacticState,activeCrises:[live]}};
assert.ok(regionalBlockade(fixed,'coruscant'));
for(let k=0;k<3;k++)fixed={...fixed,...stepAnnualGalacticCrises(fixed,c,fixed.currentYear+1,fixed.age+1,()=>.99),currentYear:fixed.currentYear+1,age:fixed.age+1};
assert.ok(!regionalBlockade(fixed,'coruscant'),'fixed existing incident expires');assert.equal(fixed.galacticState.activeCrises.length,0);
result.fixed={endYear:fixed.currentYear,active:fixed.galacticState.activeCrises.length};
const route=opening(s,c).regions.find(r=>world(r.port).region!==world(s.currentPlanetId).region),item='bacta_vials';
const locked={...s,pendingTurningPoint:{id:'pendingQA'}};assert.ok(quote(locked,c,route.port,item).blocked);assert.equal(dispatch(locked,c,route.port,item,'relief'),locked);
const real=dispatch(s,c,route.port,item,'relief');assert.notEqual(real,s);assert.equal(real.credits,s.credits);assert.equal(real.actionsRemaining,s.actionsRemaining-1);
const actual=advanceWinds(real,next(real),c);assert.equal(actual.winds.completed,1);assert.ok(actual.credits>real.credits);
const none={...real,winds:{...real.winds,manifest:undefined}},noDelivery=advanceWinds(none,next(none),c);
const futureManifest={...real,winds:{...real.winds,manifest:{...real.winds.manifest,year:s.currentYear+4}}};
const wrongOwner={...next(real),id:'other-life',credits:-741.25,winds:{...opening(s,c),completed:3,net:-123,reports:[]}},cross=advanceWinds(real,wrongOwner,c);assert.equal(cross,wrongOwner,'foreign timeline cannot copy public or personal shipment history');assert.equal(cross.credits,wrongOwner.credits);
const bad=advanceWinds(futureManifest,next(futureManifest),c);assert.equal(bad.credits,futureManifest.credits);eq(bad.winds.regions,noDelivery.winds.regions,'future manifest cannot materially deliver goods');
const twice=advanceWinds(real,actual,c);assert.equal(twice.credits,actual.credits);assert.equal(twice.winds.completed,1);
result.freight={actualPayout:actual.credits-real.credits,actualCompleted:actual.winds.completed,futurePayout:bad.credits-futureManifest.credits,wrongOwnerCredit:cross.credits};
const job=c.jobs.find(j=>j.civilianInstitution?.specialty==='medicine'&&j.faction==='galactic_republic'&&j.rankTier===1);
const hire=applyForJob({...s,stats:{...s.stats,intellect:95,charisma:95},factionRep:{...s.factionRep,galactic_republic:90,cis_separatists:-80}},job.id,c);assert.ok(hire.success);
const visitor0=travelToPlanet(hire.state,'naboo',c,()=>.99);assert.ok(visitor0.success);assert.equal(visitor0.state.careerNetwork?.active?.planetId,'coruscant');
const visitor={...visitor0.state,credits:-741.25,galacticState:{...visitor0.state.galacticState,planetControlOverrides:{naboo:'cis_separatists'}}};
assert.equal(evaluateBorderShiftImpact(visitor,c,'naboo').currentJobDisplaced,false,'remote visitor not falsely dismissed');
const transfer=resolveDisplacedCareerAction(visitor,c,'transfer_regime');assert.equal(transfer.success,false);assert.equal(transfer.state.credits,-741.25);assert.equal(transfer.state.currentJobId,job.id);assert.equal(transfer.state.factionId,visitor.factionId);
result.visitor={job:job.id,planet:visitor.currentPlanetId,work:visitor.careerNetwork.active.planetId,credits:transfer.state.credits};
// Real registered residence at a second world and visit the original work station.
// Pending arrival is resolved through its canonical choices, never erased by hand.
import {resolveCurrentWorldArrivalChoice,getWorldArrivalView} from '../src/engine/worldStory/arrivals.ts';
function arrival(v){if(v.worldStory?.pendingArrival){for(const choice of getWorldArrivalView(v,c)?.choices??[]){const r=resolveCurrentWorldArrivalChoice(v,choice.id,c,()=>.99);if(r.success)return r.state;}}return v;}
let residence=arrival(visitor0.state);
const register=settlementView(residence,c).choices.find(x=>x.ticket.action==='settle'&&!x.lock);assert.ok(register,'legal residential registration');
residence=actSettlement(residence,c,register.ticket);assert.equal(registeredResidenceId(residence),'naboo');
const returnTravel=travelToPlanet(residence,'coruscant',c,()=>.99);assert.ok(returnTravel.success,'actual return to work');residence=arrival(returnTravel.state);
assert.equal(registeredResidenceId(residence),'naboo');assert.equal(residence.currentPlanetId,'coruscant');
const homeShock=withCondition(residence,'naboo','shortage'),workShock=withCondition(residence,'coruscant','shortage');
const qBase=receipt(residence),qh=receipt(homeShock),qw=receipt(workShock);
assert.equal(source(qh,'salary'),source(qBase,'salary'),'remote home shortage cannot reduce wages at work');
assert.ok(source(qh,'living-cost')<source(qBase,'living-cost'),'actual retained home needs higher living costs');
assert.ok(source(qw,'salary')<source(qBase,'salary'),'actual work wage responds to localized shortage');
assert.ok(qh.lines.find(x=>x.sourceId==='living-cost').causes.some(x=>x.planetId==='naboo'&&x.weight===.7),'home quote 70% scope');
assert.ok(qw.lines.find(x=>x.sourceId==='salary').causes.some(x=>x.planetId==='coruscant'&&x.weight===1),'wage quote actual workplace');
result.home={home:registeredResidenceId(residence),work:'coruscant',baseSalary:source(qBase,'salary'),homeSalary:source(qh,'salary'),workSalary:source(qw,'salary'),baseLiving:source(qBase,'living-cost'),homeLiving:source(qh,'living-cost'),workLiving:source(qw,'living-cost')};
// Remaining company and actual recovery checks below.
// Real company establishment, reserve contribution and lawful deed; then actual trip
// away from the site. Controlled market condition changes the site, not visitor.
import {acquireVenueBusiness,getVenuePurchaseOffer} from '../src/engine/companions/venues.ts';
const t1=getJobsForEra(c,s.eraId).find(j=>getBusinessTierFromJobId(j.id)===1);
let founder=applyForJob(s,t1.id,c);assert.ok(founder.success,'actual founder hire');
const transferQuote=quoteBusinessTransfer(founder.state,c,'contribute',10000),capital=transferBusinessCapital(founder.state,c,'contribute',10000,transferQuote);assert.ok(capital.success,'actual capital contribution');
const deedQuote=getVenuePurchaseOffer(capital.state,'spaceport_cantina',c);assert.ok(deedQuote.allowed,deedQuote.reason);
const deed=acquireVenueBusiness(capital.state,'spaceport_cantina',c);assert.equal(deed.state.ownedVenues.length,1);assert.equal(deed.state.credits,capital.state.credits);
const founderTravel=travelToPlanet(deed.state,'naboo',c,()=>.99);assert.ok(founderTravel.success);const visitingFounder=arrival(founderTravel.state);
const companyBase=computeBusinessEmpireSnapshot(visitingFounder,c),companyShock=computeBusinessEmpireSnapshot(withCondition(visitingFounder,'coruscant','shortage'),c),visitorShock=computeBusinessEmpireSnapshot(withCondition(visitingFounder,'naboo','shortage'),c);
assert.ok(companyShock.annualRevenue<companyBase.annualRevenue,'real operated company site responds to shortage');
assert.equal(visitorShock.annualRevenue,companyBase.annualRevenue,'visiting remote world cannot change company site revenue');
assert.ok(companyShock.operatingReceipt.marketSites.some(x=>x.planetId==='coruscant'&&x.channel==='business'),'actual business site causal receipt');
const actualCompany=ageUpYear(withCondition(visitingFounder,'coruscant','shortage'),c,makeSeededRng(110201));
const corporate=actualCompany.businessEmpire.treasury.lastAnnual,companyBook=regionalLedger(actualCompany);
assert.ok(corporate.marketSites.some(x=>x.planetId==='coruscant'&&x.channel==='business'),'actual settled company exposure');
assert.ok(companyBook.records.some(x=>x.cause.planet==='coruscant'&&x.perspectives.includes('business')),'actual remote site observation');
assert.ok(companyBook.effects.some(x=>x.planet==='coruscant'&&x.system==='company'&&x.amountScope==='whole-line'&&x.amount===corporate.lines.find(y=>y.source==='operating-receipts').cashDelta),'company amount is one reference to actual operating line');
result.company={site:deed.state.ownedVenues[0].planetId,visitor:visitingFounder.currentPlanetId,ordinaryRevenue:companyBase.annualRevenue,siteRevenue:companyShock.annualRevenue,visitorRevenue:visitorShock.annualRevenue,annualOperatingReceipts:corporate.lines.find(y=>y.source==='operating-receipts').cashDelta};
// Natural recovery cannot override a genuine simultaneous blockade; an actual
// paid relief action can mitigate market pressure without lifting legal access.
let worldLife=activateWorld({...s,sandboxRules:{...s.sandboxRules,history:'free',instability:1}});
worldLife={...worldLife,world:{...worldLife.world,pulse:{year:s.currentYear,era:s.eraId,pacts:[],ports:[{id:'coruscant',kind:'Recovery',until:s.currentYear+2,source:'natural-recovery'}],profiles:{},reports:[],outbox:[]}},galacticState:{...worldLife.galacticState,activeCrises:[live]}};
assert.notEqual(activeRegionalCause(worldLife,'coruscant')?.kind,'recovery');
const activePort={...worldLife,world:{...worldLife.world,pulse:{...worldLife.world.pulse,ports:[{id:'coruscant',kind:'Blockade',until:s.currentYear+2,source:live.id}]}}};
const paid=pulseAction(activePort,c,'aid/coruscant');assert.notEqual(paid,activePort,'actual paid aid');assert.equal(activePort.credits-paid.credits,320);assert.equal(activeRegionalCause(paid,'coruscant')?.kind,'recovery');assert.ok(regionalBlockade(paid,'coruscant'),'paid economic recovery does not cancel physical restriction');
assert.equal(planetEconomy(paid,c,'coruscant').severity,0);assert.equal(pulseAction(paid,c,'aid/coruscant'),paid,'duplicate aid blocked');
const intervention=paid.world.pulse.interventionReceipts.filter(x=>x.action==='relief'&&x.owner===paid.id);
assert.equal(intervention.length,1,'one authoritative debit receipt');assert.equal(intervention[0].amount,-320);assert.equal(intervention[0].planet,'coruscant');
const paidAfter=ageUpYear(paid,c,makeSeededRng(110333));assert.equal(paidAfter.currentYear,paid.currentYear+1);
assert.equal(paidAfter.lastBudget.receipt.openingCredits,paid.credits,'exact already-debited opening, no second subtraction');
const reliefEffects=v=>regionalLedger(v).effects.filter(e=>e.system==='settlement'&&e.sourceId==='pulse-relief'&&e.causeId===intervention[0].causeId);
assert.equal(reliefEffects(paidAfter).length,1,'actual annual causal history links paid action once');
assert.equal(reliefEffects(paidAfter)[0].amount,-320);assert.equal(reliefEffects(paidAfter)[0].amountScope,'actual-transfer');
assert.equal(recordRegionalCauses(paid,paidAfter,c),paidAfter,'duplicate annual observation unchanged');
const paidLater=recordRegionalCauses(paidAfter,next(paidAfter),c);assert.equal(reliefEffects(paidLater).length,1,'later observation does not duplicate original debit');
const paidReload=migrateCharacterState(structuredClone(paidAfter),false);assert.ok(paidReload);assert.equal(reliefEffects(paidReload).length,1,'save reload preserves one real debit reference');
result.recovery={paid:activePort.credits-paid.credits,market:planetEconomy(paid,c,'coruscant'),blockade:regionalBlockade(paid,'coruscant'),actualTransfer:reliefEffects(paidAfter)[0].amount,countAfterReload:reliefEffects(paidReload).length};
// Remaining held cargo checks below.
// Dispatch actual purchased cargo BEFORE new blockade; no cargo/income/dock
// effects while held and one completion only after a real finite expiry.
const commodity=buyGalacticCommodity(s,c,item,1);assert.ok(commodity.success,commodity.message);
const commercialQuote=quote(commodity.state,c,route.port,item);assert.ok(commercialQuote.held&&!commercialQuote.blocked);
const commercial=dispatch(commodity.state,c,route.port,item,'fixed');assert.notEqual(commercial,commodity.state);
assert.equal(commodity.state.credits-commercial.credits,commercialQuote.paidNow);const commercialBlocked=withCondition(commercial,route.port,'blockade');
assert.equal(source(receipt(commercialBlocked),'freight'),0,'known physical hold cannot promise annual payout');
const hold=advanceWinds(commercialBlocked,next(commercialBlocked),c);assert.equal(hold.credits,commercialBlocked.credits);assert.equal(hold.winds.completed,0);assert.ok(hold.winds.manifest,'prepaid cargo held');
const noManifest={...commercialBlocked,winds:{...commercialBlocked.winds,manifest:undefined}};
const noMaterial=advanceWinds(noManifest,next(noManifest),c);eq(hold.winds.regions,noMaterial.winds.regions,'held commercial has no supply/docks effect');
const resumed=advanceWinds(hold,next(hold),c);assert.equal(resumed.winds.completed,1,'actual route reopened');assert.equal(resumed.credits-hold.credits,commercialQuote.fixed);assert.ok(!resumed.winds.manifest);
const repeat=advanceWinds(hold,resumed,c);assert.equal(repeat.credits,resumed.credits);assert.equal(repeat.winds.completed,1);
result.commercial={paid:commercialQuote.paidNow,heldPayout:hold.credits-commercialBlocked.credits,resumedPayout:resumed.credits-hold.credits,completed:resumed.winds.completed};
// Remaining causal history checks below.
// Durable public causal history retains factual source and past owner while
// rebinding the ledger to actual fork/heir. None of this creates cash or AP.
import {regionalLedger,recordRegionalCauses} from '../src/engine/regionalLedger.ts';
const parentBase=adoptFoundling(s,c);assert.ok(parentBase.success,'actual eligible adoption');
const parent=withCondition(parentBase.state,'coruscant','shortage');
const parentAfter=ageUpYear(parent,c,makeSeededRng(110321));
const ledger=regionalLedger(parentAfter),active=ledger.records.find(r=>r.cause.planet==='coruscant'&&r.cause.kind==='supply');
assert.ok(active,'annual ledger observes authoritative local cause');
assert.equal(ledger.owner,parent.id);assert.equal(ledger.route,routeId(parent));assert.equal(active.originOwner,parent.id);
assert.equal(active.observedFrom,parent.currentYear);assert.equal(active.observedThrough,parentAfter.currentYear);
const migrated=migrateCharacterState(structuredClone(parentAfter),false);assert.ok(migrated);eq(regionalLedger(migrated),ledger,'valid ledger roundtrip');
const futureBook={...parentAfter,regionalCauses:{...ledger,throughYear:parentAfter.currentYear+1}};
assert.equal(regionalLedger(migrateCharacterState(structuredClone(futureBook),false)).records.length,0,'future ledger quarantined');
const foreignBook={...parentAfter,regionalCauses:{...ledger,owner:'wrong-owner'}};
assert.equal(regionalLedger(migrateCharacterState(structuredClone(foreignBook),false)).records.length,0,'foreign ledger quarantined');
const fork=forkLife(parentAfter,'slot_1',present(parentAfter),'QA alternate',{history:'fixed'},'qa-regional-fork');assert.ok(fork,'actual timeline fork');
const forkBook=regionalLedger(fork);assert.equal(forkBook.owner,parent.id);assert.equal(forkBook.route,'qa-regional-fork');eq(forkBook.records,ledger.records,'fork preserves factual history');
assert.equal(fork.credits,parentAfter.credits);assert.notEqual(forkBook.route,ledger.route);
const child=parentAfter.relationships.find(r=>r.isChild&&r.alive!==false);assert.ok(child);
const continuation=continueAsChild(parentAfter,child.id,c,makeSeededRng(110322));assert.ok(continuation.success,continuation.message);
const heir=continuation.state,heirBook=regionalLedger(heir);assert.notEqual(heir.id,parent.id);assert.equal(heirBook.owner,heir.id);assert.equal(heirBook.route,routeId(heir));assert.ok(heirBook.records.some(r=>r.key===active.key&&r.originOwner===parent.id),'factual source inherited, not reauthored');
assert.equal(recordRegionalCauses(parent,parentAfter,c),parentAfter,'already-observed annual cannot repeat');
result.persistence={records:ledger.records.length,effects:ledger.effects.length,fork:forkBook.route,origin:active.originOwner,heirRecords:heirBook.records.length,wrongOwnerRejected:true,futureRejected:true};
// Remaining severe employment checks below.
// Real appointment, explicit mature low-merit observation boundary. Advance
// actual consecutive observation years with the same source, not synthetic
// replacement jobs or an elapsed calendar gap; severe notice only.
import {syncCareerNetwork} from '../src/engine/careerNetwork.ts';
const mature={...hire.state,yearsInCurrentJob:2,promotionMerit:0,credits:-741.25};
const severe=withCondition(mature,'coruscant','famine',mature.currentYear,5);
const warning=syncCareerNetwork(severe,c);assert.equal(warning.currentJobId,job.id);assert.equal(warning.careerNetwork.notice.observedYears,1);
assert.equal(syncCareerNetwork(warning,c),warning,'same-year observation cannot count twice');
const gap=syncCareerNetwork({...warning,currentYear:warning.currentYear+2,age:warning.age+2},c);assert.equal(gap.currentJobId,job.id);assert.equal(gap.careerNetwork.notice.observedYears,1,'gap does not become consecutive proof');
const newEpisode=withCondition(next(warning),'coruscant','famine',warning.currentYear+1,5),reset=syncCareerNetwork(newEpisode,c);assert.equal(reset.careerNetwork.notice.observedYears,1,'new source cannot inherit prior warning');
const warn2=syncCareerNetwork(next(warning),c);assert.equal(warn2.currentJobId,job.id);assert.equal(warn2.careerNetwork.notice.observedYears,2);
const closed=syncCareerNetwork(next(warn2),c);assert.equal(closed.currentJobId,null,'third Standard consecutive severe low-merit opening closes actual posting');
assert.equal(closed.credits,mature.credits+Math.round(job.salary*.15),'severance exact signed cash');
assert.equal(closed.careerNetwork.lastDisruption.causeId,warning.careerNetwork.notice.causeId);
assert.equal(syncCareerNetwork(closed,c).credits,closed.credits,'no repeated severance');
assert.equal(closed.careerHistory.at(-1).endYear,closed.currentYear,'close actual career history');
result.employment={post:job.id,observations:3,severance:closed.credits-mature.credits,closingCash:closed.credits,cause:closed.careerNetwork.lastDisruption.causeId,gapReset:true,newEpisodeReset:true};
console.log(JSON.stringify({status:'PASS',...result}));
