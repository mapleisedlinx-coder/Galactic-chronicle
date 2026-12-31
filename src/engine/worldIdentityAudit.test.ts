import test from 'node:test';
import assert from 'node:assert/strict';
import { createCharacter, applyForJob } from './engine';
import { buildCatalogForEra } from './testCatalog';
import {createEmptyAnnualApLedger} from './actionPoints';
import {annualRates,getAnnualEconomyBreakdown} from './simulation/annualEconomy';
import {planetIdentity,generatedLocalFestival,localIndustryPremium,employerWagePlanetId} from './planetIdentity';
import {actSettlement,noteSettlementArrival,settlementView,tickSettlements} from './settlements';
import {celebrateActiveFestival} from './daily/routines';
import {getActivePlanetFestival,getPlanetaryLivingAlmanac,getEffectiveAnnualHousingCost} from './daily/almanac';
import {computePlanetMarketDemand} from './localMarketDemand';
import type {CharacterState as Life, RelationshipRecord} from './types';
const c=buildCatalogForEra('clone_wars');
function fixture(id='tatooine',age=30):Life {
 const p=c.planets.find(p=>p.id===id)!;
 const s=createCharacter(c,{name:'World audit',homeworld:p.name,eraId:'clone_wars',speciesId:'human',factionId:'independent_civilian',startingAge:age},()=>.6);
 return {...s,livingGalaxy5:undefined,age,currentPlanetId:id,birthPlanetId:id,credits:500000,actionsRemaining:6,annualApLedger:createEmptyAnnualApLedger(),stats:{...s.stats,intellect:100,charisma:100,combat:100,morale:70,health:100},relationships:[],activeSieges:[],pendingEventId:null,pendingTransitionId:null,pendingPromotionOffer:null,pendingCareerMilestoneId:null,pendingTurningPoint:null,worldStory:undefined};
}
function choice(s:Life,action:string){return settlementView(s,c)!.choices.find(o=>o.ticket.action===action)!;}
const siege=(id:string)=>({id:'qa-siege-'+id,startedYear:-22,eraId:'clone_wars',planetId:id,planetName:id,attackerFactionId:'cis_separatists',defenderFactionId:'galactic_republic',yearsActive:2,warfrontProgress:40,intensity:1,blockadeActive:true}) as NonNullable<Life['activeSieges']>[number];
test('actual employer wage station survives travel and independent residence change; genuine hire adopts new station',()=>{
 const job=c.jobs.find(j=>j.title==='Moisture Farm Harvester')!;
 const hired=applyForJob(fixture(),job.id,c);assert.ok(hired.success,hired.message);
 const s=hired.state,homeRate=annualRates(s,c,job.salary,false,s.eraId,1200);
 const visitor=noteSettlementArrival(s,{...s,currentPlanetId:'coruscant'},c);
 assert.equal(employerWagePlanetId(visitor,c,job),'tatooine');
 assert.equal(localIndustryPremium(visitor,c,job),4);
 assert.equal(getAnnualEconomyBreakdown(visitor,c,true).salary,getAnnualEconomyBreakdown(s,c,true).salary);
 const settled=actSettlement(visitor,c,choice(visitor,'settle').ticket);
 assert.equal(settled.settlements?.residence.planet,'coruscant');
 assert.equal(annualRates(settled,c,job.salary,false,s.eraId,1200).salary,homeRate.salary);
 const changed=applyForJob({...settled,currentJobId:null},job.id,c);assert.ok(changed.success,changed.message);
 assert.equal(employerWagePlanetId(changed.state,c,job),'coruscant');
 assert.equal(localIndustryPremium(changed.state,c,job),0);
 const atOther=annualRates(changed.state,c,job.salary,false,s.eraId,1200);
 assert.equal(getAnnualEconomyBreakdown(changed.state,c,true).salary,atOther.salary);
});
test('public authority shared with local experience: festivals follow regular signed schedule, market not affected by individual travel clearance',()=>{
 for(const p of c.planets){
   const s=fixture(p.id);const years=Array.from({length:17},(_,i)=>i-8).filter(currentYear=>generatedLocalFestival(p,{...s,currentYear}));
   if(planetIdentity(p).isolated||p.id==='pasaana')continue;
   assert.ok(years.length>=4,p.id);
   for(let i=1;i<years.length;i++) assert.equal(years[i]-years[i-1],4,p.id);
 }
 const desert=c.planets.find(p=>p.id==='tatooine')!;
 const festivalYears=[-8,-5,-2,1,4,7];
 for(const year of festivalYears)assert.equal(getActivePlanetFestival(desert,{...fixture('tatooine'),currentYear:year},c)?.id,'boonta_eve','authored festival retains signed interval');
 const p=c.planets.find(p=>p.id==='coruscant')!;
 const open={...fixture('coruscant'),currentYear:0,galacticState:{...fixture('coruscant').galacticState!,planetControlOverrides:{coruscant:'galactic_empire'}},galactic_heat:0};
 const denied={...open,galactic_heat:80};
 const global=getActivePlanetFestival(p,open,c);assert.ok(global);
 assert.equal(getActivePlanetFestival(p,denied,c)?.id,global.id);
 assert.ok(computePlanetMarketDemand(p,denied,c).drivers.some(x=>x.includes(global.name)));
 assert.equal(getPlanetaryLivingAlmanac(denied,c).activeFestival,null);
 assert.match(getPlanetaryLivingAlmanac(denied,c).festivalLockReason??'',/clearance/i);
 const deniedResult=celebrateActiveFestival(denied,c);assert.equal(deniedResult.state,denied);assert.equal(deniedResult.success,false);
 const attended=celebrateActiveFestival(open,c);assert.ok(attended.success);assert.equal(open.credits-attended.state.credits,global.cost);
 assert.equal(getActivePlanetFestival(p,{...open,activeSieges:[siege('coruscant')]},c),null);
});
test('non-relief civic work freezes under siege but clinic relief can continue; remote worlds never start an ordinary project',()=>{
 const base=fixture('coruscant'),started=actSettlement(base,c,choice(base,'start').ticket),book=started.settlements!,row=book.worlds.coruscant;
 const at=(kind:'clinic'|'school')=>({...started,activeSieges:[siege('coruscant')],settlements:{...book,worlds:{...book.worlds,coruscant:{...row,project:{kind,started:started.currentYear,progress:0,labor:0,funds:0}}}}});
 const school=at('school');assert.match(choice(school,'volunteer').lock,/siege/i);assert.equal(actSettlement(school,c,choice(school,'fund').ticket),school);
 const tick=(s:Life)=>tickSettlements(s,{...s,age:s.age+1,currentYear:s.currentYear+1},c);
 assert.equal(tick(school).settlements!.worlds.coruscant.project!.progress,0);
 const clinic=at('clinic');assert.equal(choice(clinic,'volunteer').lock,'');
 const helped=actSettlement(clinic,c,choice(clinic,'volunteer').ticket);assert.equal(helped.actionsRemaining,clinic.actionsRemaining-1);
 assert.ok(tick(helped).settlements!.worlds.coruscant.project!.progress>16);
 const war={...base,activeSieges:[siege('coruscant')]};
 for(let i=1;i<8;i++){const next=tickSettlements(war,{...war,age:war.age+i,currentYear:war.currentYear+i},c);assert.equal(next.settlements!.worlds.coruscant.project,undefined);}
 const off=noteSettlementArrival(base,{...base,currentPlanetId:'mortis'},c);
 assert.ok(choice(off,'settle').lock);assert.equal(actSettlement(off,c,choice(off,'settle').ticket),off);
});
test('relocating household respects custody and registered home roommate expense',()=>{
 const s=fixture('coruscant');
 const member=(id:string,role:string,age:number,plan?:'primary'|'shared'|'other'):RelationshipRecord=>({id,name:id,role,species:'Human',speciesId:'human',age,alive:true,affinity:80,currentPlanetId:'coruscant',married:role==='Spouse',isChild:role==='Child',custody:plan?{coParentId:'ex',plan,agreedYear:s.currentYear,reviewed:true}:undefined});
 const residents={...s,relationships:[member('spouse','Spouse',30),member('primary','Child',7,'primary'),member('other','Child',7,'other'),member('shared','Child',7,'shared'),member('ex','Former Spouse',30)]};
 const visitor=noteSettlementArrival(residents,{...residents,currentPlanetId:'naboo'},c);
 const quote=settlementView(visitor,c)!;assert.deepEqual(quote.members.map(x=>x.id).sort(),['primary','spouse']);
 const moved=actSettlement(visitor,c,choice(visitor,'household').ticket);
 for(const id of ['primary','spouse'])assert.equal(moved.relationships.find(x=>x.id===id)?.currentPlanetId,'naboo');
 for(const id of ['other','shared','ex'])assert.equal(moved.relationships.find(x=>x.id===id)?.currentPlanetId,'coruscant');
 const rental={...moved,housingTierId:'sector_apartment' as const,dailyLife:{...moved.dailyLife!,roommateRelationshipId:'spouse'}};
 const rent=getEffectiveAnnualHousingCost(rental,c);
 assert.ok(rent.hasRoommateSplit);assert.equal(getEffectiveAnnualHousingCost({...rental,currentPlanetId:'coruscant'},c).effectiveCost,rent.effectiveCost);
});
