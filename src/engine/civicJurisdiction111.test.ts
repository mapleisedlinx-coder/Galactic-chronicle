import {verifiedHistoricalCareer} from './governance/historicalCareer';
import {test} from 'node:test';
import {BASE_CATALOG} from './catalog';
import assert from 'node:assert/strict';
import {buildCatalogForEra} from './testCatalog';
import {ageUpYear,createCharacter,travelToPlanet,resolveWorldArrivalChoice,getWorldArrivalView,getElectionOverview,getJobById,resolveEraTransition,dismissPendingElectionResolution,getAnnualOfficeStipend,getAnnualEconomyBreakdown} from './engine';
import {declareCandidacy,runCampaignAction} from './elections/campaign';
import {resolveElectionDay} from './elections/results';
import {tickElectionsOnAgeUp} from './elections/terms';
import {civicController,civicResidence,forkElectionJurisdiction,heldOfficeJurisdictionLock} from './elections/jurisdiction';
import {preserveServicePerson} from './lifeSaga/service';
import {applyDefectionRelationshipRipples,applyDefectionSocialMemory} from './reactiveConsequences';
import {residenceRegistrationPolicy,planetIdentity,employerWagePlanetId} from './planetIdentity';
import {planetEconomy} from './regions';
import {makeWorldCondition} from './livingGalaxy/world';
import {checkSenateFloorDutyAccess,checkDiplomaticSummitAccess} from './ageAndRoleGates';
import {getBorderAuthorityQuote} from './senateCoalition';
import type {CharacterState as Life} from './types';
const c=buildCatalogForEra('clone_wars');
const planks=['hyperlane_prosperity','sector_defense'];
function resident(){
 const a=createCharacter(c,{name:'Civic QA',eraId:'clone_wars',speciesId:'human',factionId:'galactic_republic',homeworld:'Coruscant',startingAge:28,sandboxRules:{instability:0}},()=>.5);
 return {...a,credits:80000,actionsRemaining:6,stats:{...a.stats,charisma:90,intellect:90},factionRep:{...a.factionRep,galactic_republic:80},relationships:[]} as Life;
}
function visit(s:Life,planetId:string){const trip=travelToPlanet(s,planetId,c,()=>.99);assert.ok(trip.success,trip.message);return trip.state;}
function resolveArrival(s:Life){const pending=s.worldStory?.pendingArrival;if(!pending)return s;const r=resolveWorldArrivalChoice(s,getWorldArrivalView(s,c)!.choices[0].ticket,c,()=>.99);assert.ok(r.success,r.message);return r.state;}
function validCampaign(s:Life){const file=declareCandidacy(s,'municipal',planks,c,()=>.5);assert.ok(file.success,file.message);const a=runCampaignAction(file.state,'rally',c,()=>.8);assert.ok(a.success,a.message);const b=runCampaignAction(a.state,'debate',c,()=>.95);assert.ok(b.success,b.message);return b.state;}
test('actual paid rival arrival cannot found a foreign municipal seat; lawful resident wins on scheduled real annual close',()=>{
 const s=resident(),a=visit(s,'onderon');assert.equal(civicController(a,c,'onderon'),'cis_separatists');assert.equal(civicResidence(a,c),'coruscant');assert.ok(a.credits<s.credits);assert.ok(a.worldStory?.pendingArrival);
 assert.equal(declareCandidacy(a,'municipal',planks,c).state,a);
 const v=resolveArrival(a);assert.equal(declareCandidacy(v,'municipal',planks,c).state,v);assert.match(getElectionOverview(v,c).tiers[0].lockReason??'',/another faction/);
 const fraudulent={...v,factionId:'cis_separatists',birthPlanetId:'missing',settlements:{...v.settlements!,residence:{planet:'onderon',since:v.currentYear,years:0,former:[]}}};
 assert.equal(civicResidence(fraudulent,c),undefined);assert.equal(declareCandidacy(fraudulent,'municipal',planks,c).state,fraudulent);
 const active=validCampaign(s);assert.equal(resolveElectionDay(active,c).state,active);
 const future={...active,currentYear:active.currentYear+2,age:active.age+2};assert.equal(resolveElectionDay(future,c).state,future);
 const done=ageUpYear(active,c,()=>.99);assert.equal(done.currentYear,active.currentYear+1);assert.equal(done.electionState?.heldOffice?.planetId,'coruscant');assert.equal(done.electionState?.heldOffice?.owner,s.id);
 assert.ok(getJobById(c,done.currentJobId,done));assert.equal(done.electionState?.history[0].controllerId,'galactic_republic');
});
test('temporary legal visit preserves office but actual administration change ends only the mandate with historical source receipt',()=>{
 const a=validCampaign(resident()),won=resolveElectionDay({...a,currentYear:a.currentYear+1,age:a.age+1},c,()=>.9).state;
 const s={...won,electionState:{...won.electionState!,pendingResolution:null}};
 const visitor=resolveArrival(visit(s,'onderon'));assert.equal(heldOfficeJurisdictionLock(visitor,c,visitor.electionState!.heldOffice!),'');assert.ok(getJobById(c,visitor.currentJobId,visitor));
 const job=getJobById(c,visitor.currentJobId,visitor)!;
 assert.equal(employerWagePlanetId(visitor,c,job),'coruscant');
 // Actual dated pressure at the registered seat is reflected in wages while a
 // different incident at the temporary visitor station is not.
 const local=makeWorldCondition('coruscant','Coruscant','shortage',visitor.currentYear,2,'galactic_republic','Republic','Seat shortage fixture',visitor.eraId);
 const remote=makeWorldCondition('onderon','Onderon','boom',visitor.currentYear,2,'cis_separatists','CIS','Visitor boom fixture',visitor.eraId);
 const atSeat={...visitor,livingGalaxy5:{...visitor.livingGalaxy5!,worldConditions:{coruscant:local}}};
 const mixed={...atSeat,livingGalaxy5:{...atSeat.livingGalaxy5,worldConditions:{coruscant:local,onderon:remote}}};
 const wage=getAnnualEconomyBreakdown(mixed,c),control=getAnnualEconomyBreakdown(atSeat,c);
 assert.equal(wage.salary,control.salary);assert.ok(wage.salary>0);
 const line=wage.receipt.lines.find(l=>l.sourceId==='salary')!;
 assert.equal(line.amount,wage.salary);assert.ok(line.causes?.some(x=>x.planetId==='coruscant'&&x.sourceId.includes('/shortage/')));
 assert.ok(line.causes?.every(x=>x.planetId==='coruscant'));assert.equal(getAnnualOfficeStipend(mixed,c),0);
 const forecast=getAnnualEconomyBreakdown(mixed,c,true),settled=ageUpYear(mixed,c,()=>.99),receipt=settled.lastBudget?.receipt;
 assert.equal(settled.currentYear,mixed.currentYear+1);assert.ok(receipt);
 const paid=receipt.lines.filter(l=>l.sourceId==='salary');assert.equal(paid.length,1);assert.equal(paid[0].amount,forecast.salary);
 assert.ok(paid[0].causes?.some(x=>x.planetId==='coruscant'));assert.equal(receipt.lines.filter(l=>l.sourceId==='office-stipend').reduce((n,l)=>n+l.amount,0),0);
 assert.equal(receipt.openingCredits+receipt.lines.reduce((n,l)=>n+l.amount,0),receipt.closingCredits);


 const lost={...visitor,galacticState:{...visitor.galacticState!,planetControlOverrides:{coruscant:'cis_separatists'}}};
 assert.match(heldOfficeJurisdictionLock(lost,c,lost.electionState!.heldOffice!),/another faction/);assert.equal(getJobById(c,lost.currentJobId,lost),undefined);
 const stalePolitical={...lost,highestRankTier:1,factionRep:{galactic_republic:0},currentJobId:'elected_senatorial_galactic_republic_clone_wars',electionState:{...lost.electionState!,heldOffice:{...lost.electionState!.heldOffice!,tierNumber:4}}};
 assert.equal(checkSenateFloorDutyAccess(stalePolitical,c).allowed,false);assert.equal(checkDiplomaticSummitAccess(stalePolitical,c).allowed,false);
 const n=tickElectionsOnAgeUp({...lost,currentYear:lost.currentYear+1,age:lost.age+1},c,()=>.9);
 assert.equal(n.currentJobId,null);assert.equal(n.electionState?.heldOffice,null);assert.equal(n.credits,lost.credits);assert.deepEqual(n.ownedStarshipIds,lost.ownedStarshipIds);
 assert.equal(n.electionState?.history[0].won,true);assert.equal(n.electionState?.authorityTransitions?.[0].sourceId,s.electionState!.heldOffice!.sourceCampaignId);
 assert.equal(n.electionState?.authorityTransitions?.[0].controllerId,'cis_separatists');
 const fork={...s,timeline:{id:'actual-test-fork'} as Life['timeline']};const bound={...fork,electionState:forkElectionJurisdiction(s,fork)};
 assert.equal(heldOfficeJurisdictionLock(bound,c,bound.electionState!.heldOffice!),'');assert.equal(bound.electionState!.heldOffice!.route,'actual-test-fork');assert.equal(bound.electionState!.history[0].route,s.id);
});
test('Canon Lock consistently ignores foreign override across political, market and customs authority; civilian registration distinct from public permit',()=>{
 const s=resident();const fixed={...s,sandboxRules:{...s.sandboxRules,history:'fixed' as const},galacticState:{...s.galacticState!,planetControlOverrides:{coruscant:'cis_separatists'}}};
 const p=c.planets.find(p=>p.id==='coruscant')!;assert.equal(civicController(fixed,c,p.id),'galactic_republic');assert.equal(planetEconomy(fixed,c,p.id).controller,'galactic_republic');assert.equal(getBorderAuthorityQuote(fixed,p,c).controllerFactionId,'galactic_republic');
 const imperial=buildCatalogForEra('age_of_rebellion'),coruscant=imperial.planets.find(p=>p.id==='coruscant')!;const high={...s,eraId:'age_of_rebellion',galactic_heat:90,factionRep:{...s.factionRep,galactic_empire:-90}};
 const permit=residenceRegistrationPolicy(high,coruscant,'galactic_empire');assert.equal(permit.status,'humanitarian');assert.equal(permit.lock,'');assert.match(permit.detail,/no citizenship/i);
});
test('only actual identified adult relevant allegiance can produce political relationship memory; ordinary neutral pledge no betrayal',()=>{
 const s=resident(),old=c.factions.find(f=>f.id==='galactic_republic')!,newF=c.factions.find(f=>f.id==='cis_separatists')!,neutral=c.factions.find(f=>f.id==='independent_civilian')!;
 const clean=applyDefectionRelationshipRipples({...s,factionId:neutral.id},neutral,old,c);
 assert.equal(clean.memorySubjects.length,0);assert.equal(clean.expansionState.factionsBetrayed.includes(neutral.id),false);
 assert.deepEqual(applyDefectionSocialMemory(s,clean,c).npcMemoryLedger,s.npcMemoryLedger);
 const spouse={...preserveServicePerson({...s,relationships:[]},{id:'service-spouse',name:'Known adult',species:'Human',role:'Guard',specialtyTrait:'Service',trust:80,tours:1,readyYear:s.currentYear,lastPost:'Coruscant',status:'ready'}).relationships[0],role:'Spouse',married:true};
 const child={...spouse,id:'child',age:12,isChild:true};const unknown={...spouse,id:'friend',name:'No allegiance',autonomousLife:undefined,serviceIdentity:undefined};
 const actual={...s,relationships:[spouse,child,unknown]};const r=applyDefectionRelationshipRipples(actual,old,newF,c);
 assert.deepEqual(r.memorySubjects.map(v=>v.id),[spouse.id]);assert.equal(r.relationships[0].affinity,72);assert.equal(r.relationships[1].affinity,80);assert.equal(r.relationships[2].affinity,80);
 const next=applyDefectionSocialMemory({...actual,relationships:r.relationships,factionId:newF.id},r,c);assert.equal(next.npcMemoryLedger?.length,1);assert.equal(next.npcMemoryLedger?.[0].contactId,spouse.id);assert.equal(next.npcMemoryLedger?.[0].owner,s.id);
});

test('each of all 15 authored eras retains at least one lawful local office route using real territorial catalog',()=>{
 for(const e of BASE_CATALOG.eras){
  const catalog=buildCatalogForEra(e.id);
  const legal=catalog.planets.find(p=>!planetIdentity(p).isolated&&catalog.factions.some(f=>f.id===p.controlling_faction_by_era?.[e.id]&&f.eras.includes(e.id)));
  assert.ok(legal,e.id);
  const faction=legal.controlling_faction_by_era![e.id];
  const raw=createCharacter(catalog,{name:'Local civic '+e.id,eraId:e.id,factionId:faction,speciesId:'human',homeworld:legal.name,startingAge:30,sandboxRules:{instability:0}},()=>.5);
  const s={...raw,credits:80000,actionsRemaining:6,stats:{...raw.stats,charisma:90,intellect:90},factionRep:{...raw.factionRep,[faction]:80}};
  const view=getElectionOverview(s,catalog);assert.equal(view.tiers[0].eligible,true,e.id+' '+view.tiers[0].lockReason);
  const f=declareCandidacy(s,'municipal',view.availablePlanks.slice(0,2).map(p=>p.id),catalog,()=>.5);assert.ok(f.success,e.id+' '+f.message);
  const r=runCampaignAction(f.state,'rally',catalog,()=>.8);assert.ok(r.success,e.id+' '+r.message);
  const d=runCampaignAction(r.state,'debate',catalog,()=>.95);assert.ok(d.success,e.id+' '+d.message);
  const result=resolveElectionDay({...d.state,currentYear:d.state.currentYear+1,age:d.state.age+1},catalog,()=>.9);
  assert.ok(result.won,e.id);assert.equal(result.state.electionState?.heldOffice?.planetId,legal.id,e.id);
 }
});

test('a genuinely due annual election settles alongside a newly generated mandatory era transition without overwriting either decision',()=>{
 const raw=createCharacter(c,{name:'Election transition QA',eraId:'clone_wars',speciesId:'human',factionId:'galactic_republic',homeworld:'Coruscant',startingAge:28,startingYear:-20,sandboxRules:{instability:0}},()=>.5);
 const s={...raw,credits:80000,actionsRemaining:6,stats:{...raw.stats,charisma:90,intellect:90},factionRep:{...raw.factionRep,galactic_republic:80},relationships:[]};
 assert.equal(s.currentYear,-20);
 const active=validCampaign(s);assert.equal(active.electionState!.activeCampaign!.electionYear,-19);
 assert.equal(active.pendingTransitionId,null);assert.equal(active.electionState?.pendingResolution,null);
 const blocked={...active,pendingTransitionId:'trans_19_bby_order_66'};assert.equal(ageUpYear(blocked,c,()=>.99),blocked);
 const due={...active,currentYear:-19,age:active.age+1,pendingTransitionId:'trans_19_bby_order_66'};
 assert.equal(resolveElectionDay(due,c,()=>.9).state,due,'Manual election tally cannot bypass a pending scene');
 const retained=tickElectionsOnAgeUp(due,c,()=>.9);
 assert.equal(retained.electionState?.activeCampaign?.id,active.electionState!.activeCampaign!.id);
 assert.equal(retained.electionState?.pendingResolution,null);
 const next=ageUpYear(active,c,()=>.99);
 assert.equal(next.currentYear,-19);
 assert.equal(next.pendingTransitionId,'trans_19_bby_order_66');
 assert.equal(next.electionState?.pendingResolution?.campaignId,active.electionState!.activeCampaign!.id);
 assert.equal(next.electionState?.pendingResolution?.won,true);
 assert.equal(next.electionState?.history.filter(h=>h.id===active.electionState!.activeCampaign!.id).length,1);
 assert.equal(next.electionState?.activeCampaign,null);
 assert.equal(next.electionState?.heldOffice?.sourceCampaignId,active.electionState!.activeCampaign!.id);
 const receipt=next.lastBudget?.receipt;assert.ok(receipt);
 assert.equal(receipt.openingCredits+receipt.lines.reduce((n,l)=>n+l.amount,0),receipt.closingCredits);
 assert.equal(ageUpYear(next,c,()=>.99),next,'Both pending decisions remain independently acknowledgeable');
 const imperial=buildCatalogForEra('reign_of_empire');
 const prior=verifiedHistoricalCareer(next,imperial);assert.ok(prior);assert.equal(prior.job.id,next.currentJobId);
 // A look-alike dynamic title without the winning mandate proof cannot
 // become an ordinary compatible successor grade.
 const fake={...next,electionState:{...next.electionState!,history:[]}};
 assert.equal(verifiedHistoricalCareer(fake,imperial),undefined);
 const fakeResult=resolveEraTransition(fake,'o66_rep_empire',imperial,()=>.99);assert.ok(fakeResult.success);assert.equal(fakeResult.state.currentJobId,'imp_stormtrooper');
 const changed=resolveEraTransition(next,'o66_rep_empire',imperial,()=>.99);assert.ok(changed.success,changed.message);
 const survivor=changed.state;assert.equal(survivor.eraId,'reign_of_empire');assert.equal(survivor.electionState?.heldOffice,null);
 assert.equal(survivor.currentJobId,'re_imp_compnor_envoy','The actual lawful new appointment is retained');
 assert.equal(survivor.electionState?.history[0].id,active.electionState!.activeCampaign!.id);
 assert.equal(survivor.electionState?.pendingResolution?.campaignId,active.electionState!.activeCampaign!.id);
 assert.equal(survivor.electionState?.authorityTransitions?.[0].sourceId,active.electionState!.activeCampaign!.id);
 assert.equal(survivor.electionState?.authorityTransitions?.[0].controllerId,'galactic_empire');
 assert.equal(getAnnualOfficeStipend(survivor,imperial),0);
 const acknowledged=dismissPendingElectionResolution(survivor);assert.equal(acknowledged.electionState?.pendingResolution,null);assert.equal(acknowledged.currentJobId,survivor.currentJobId);
 assert.equal(acknowledged.credits,survivor.credits);assert.equal(resolveEraTransition(survivor,'o66_rep_empire',imperial).state,survivor);
});
