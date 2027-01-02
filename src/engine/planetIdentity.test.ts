import test from 'node:test';
import assert from 'node:assert/strict';
import {applyForJob,createCharacter,migrateCharacterState} from './engine';
import {buildCatalogForEra,makeSeededRng} from './testCatalog';
import {actSettlement,inheritSettlements,noteSettlementArrival,settlementStories,tickSettlements,settlementView} from './settlements';
import {namedWorldIdentity} from './planetIdentityLore';
import {planetIdentity,generatedLocalFestival,localIdentityPolicy} from './planetIdentity';
import {getActivePlanetFestival,getPlanetaryLivingAlmanac} from './daily/almanac';
import {celebrateActiveFestival} from './daily/routines';
import {computePlanetMarketDemand} from './localMarketDemand';
import {createEmptyAnnualApLedger} from './actionPoints';
import type {CharacterState} from './types';
const c=buildCatalogForEra('clone_wars');
function person(age=30,id='tatooine'):CharacterState{
 const p=c.planets.find(x=>x.id===id)!;
 return {...createCharacter(c,{name:'Local resident',eraId:'clone_wars',speciesId:'human',factionId:'galactic_republic',homeworld:p.name,startingAge:Math.min(30,age)},makeSeededRng(8)),age,livingGalaxy5:undefined,currentPlanetId:id,birthPlanetId:id,homeworld:p.name,credits:10000,actionsRemaining:4,annualApLedger:createEmptyAnnualApLedger(),pendingEventId:null,pendingTransitionId:null,pendingCareerMilestoneId:null,pendingPromotionOffer:null,pendingTurningPoint:null,prison:null,relationships:[],stats:{health:70,morale:50,combat:30,intellect:30,charisma:30},activeSieges:[]};
}
const experience=(s:CharacterState,id=s.currentPlanetId)=>settlementView(s,c,id)!.choices.find(o=>o.ticket.action==='experience')!;
test('all 178 catalog worlds have coherent, distinct context, with iconic worlds grounded in their geography',()=>{
 const kinds=new Set<string>(),names=new Set<string>();assert.deepEqual(Object.keys(namedWorldIdentity).sort(),c.planets.map(p=>p.id).sort());
 for(const p of c.planets){const profile=planetIdentity(p);kinds.add(profile.kind);names.add(profile.festivalName);assert.ok(profile.culture&&profile.industry&&profile.school&&profile.statute&&profile.lesson&&profile.work);}
 assert.ok(kinds.size>=8);assert.equal(names.size,c.planets.length);assert.equal(new Set(c.planets.map(p=>planetIdentity(p).culture)).size,c.planets.length);
 const by=(id:string)=>planetIdentity(c.planets.find(p=>p.id===id)!);
 assert.match(by('tatooine').industry,/moisture farming/i);assert.match(by('coruscant').culture,/city/);assert.match(by('naboo').school,/arts/i);assert.match(by('corellia').industry,/shipbuilding/i);
});
test('local experience is age-specific, limited to one year even after travel and reload, and spends the disclosed AP',()=>{
 const adult=person(),school=person(10),infant=person(0);
 assert.match(experience(school).label,/school|class/i);assert.match(experience(adult).label,/water ledger/i);
 assert.ok(experience(infant).lock);assert.equal(actSettlement(infant,c,experience(infant).ticket),infant);
 const choice=experience(adult);assert.equal(choice.ap,1);assert.equal(choice.credits,0);assert.equal(choice.lock,'');
 const next=actSettlement(adult,c,choice.ticket);
 assert.equal(next.actionsRemaining,3);assert.equal(next.credits,adult.credits);assert.equal(next.settlements?.identityExperienceYear,adult.currentYear);assert.ok(next.stats.intellect>=adult.stats.intellect);assert.match(next.chronicle[0].title,/Tatooine/);
 const reload=migrateCharacterState(JSON.parse(JSON.stringify(next)))!;
 assert.ok(experience(reload).lock);assert.equal(actSettlement(reload,c,choice.ticket),reload);
 const moved=noteSettlementArrival(next,{...next,currentPlanetId:'naboo'},c);
 assert.ok(experience(moved).lock);assert.equal(actSettlement(moved,c,choice.ticket),moved);
 const older={...moved,currentYear:moved.currentYear+1,age:moved.age+1};
 assert.equal(experience(older).lock,'');assert.match(experience(older).label,/harvest/i);
 const heir={...older,id:'heir',age:12};
 assert.equal(inheritSettlements(next,heir,c).settlements?.identityExperienceYear,undefined);
});
test('law changes with real administration and siege, blocked local offers cannot be executed',()=>{
 const s=person(),p=c.planets.find(x=>x.id==='tatooine')!;
 const coruscant=c.planets.find(x=>x.id==='coruscant')!;
 assert.match(localIdentityPolicy(s,coruscant,'galactic_empire').law,/clearance/);
 assert.ok(localIdentityPolicy({...s,galactic_heat:75},coruscant,'galactic_empire').permitLock);
 assert.equal(localIdentityPolicy({...s,galactic_heat:75},p,'galactic_empire').permitLock,'','desert household programmes follow different rules');
 const oppressed={...s,currentPlanetId:'coruscant',galactic_heat:75,galacticState:{...s.galacticState!,planetControlOverrides:{coruscant:'galactic_empire'}}};
 assert.match(experience(oppressed).lock,/clearance|gatherings/);
 assert.equal(actSettlement(oppressed,c,experience(oppressed).ticket),oppressed);
 const siege={id:'qa-siege',startedYear:-22,eraId:'clone_wars',planetId:p.id,planetName:p.name,attackerFactionId:'cis',defenderFactionId:'galactic_republic',yearsActive:1,warfrontProgress:4,intensity:1,blockadeActive:true} as NonNullable<CharacterState['activeSieges']>[number];
 const war={...s,activeSieges:[siege]};
 assert.match(experience(war).lock,/siege/);assert.equal(actSettlement(war,c,experience(s).ticket),war);assert.equal(generatedLocalFestival(p,war),null);
});
test('a generated local festival feeds existing festival and market engines, and may only be celebrated once',()=>{
 // Find a real catalog place/year with no authored festival overriding the generated one.
 let chosen:CharacterState|undefined;
 for(const p of c.planets.slice(0,40)) for(let year=1;year<=16;year++){
  const s={...person(24,p.id),currentYear:year};
  if(getActivePlanetFestival(p,s,c)?.id==='local_heritage_'+p.id){chosen=s;break;}
 }
 assert.ok(chosen);
 const p=c.planets.find(x=>x.id===chosen.currentPlanetId)!;
 const festival=getPlanetaryLivingAlmanac(chosen,c).activeFestival!;
 assert.equal(festival.cost,0);assert.match(festival.name,new RegExp(p.name.replace(/[.*+?^\${}()|[\]\\]/g,'\\$&')));
 assert.ok(computePlanetMarketDemand(p,chosen,c).drivers.some(d=>d.includes(festival.name)));
 const result=celebrateActiveFestival(chosen,c);assert.ok(result.success);assert.equal(result.state.credits,chosen.credits);assert.equal(celebrateActiveFestival(result.state,c).success,false);
});

test('world-specialized school choices grant actual aptitude effort through the existing school story', async()=>{
 const {lifePathStories}=await import('./lifePath'),{applyScaledStatMods}=await import('./statGrowth');
 const s=person(10,'tatooine');
 const choices=lifePathStories(s,c).find(v=>v.id==='school-focus')!.choices;
 const craft=choices.find(v=>v.id==='craft')!;
 assert.match(craft.detail,/Local specialty/);
 const next=craft.run();
 assert.equal(next.lifePath?.focus,'craft');
 assert.ok(next.relationships.every(r=>r.currentPlanetId==='tatooine'));
 const expected=applyScaledStatMods(s,{intellect:5});assert.equal(next.stats.intellect,expected.stats.intellect);
 assert.deepEqual(next.statProgress,expected.statProgress);
 assert.equal(next.credits,s.credits);
 const nonLocal=lifePathStories({...s,currentPlanetId:'coruscant'},c).find(v=>v.id==='school-focus')!.choices.find(v=>v.id==='craft')!.run();
 const ordinary=applyScaledStatMods(s,{intellect:3});assert.deepEqual(nonLocal.statProgress,ordinary.statProgress);
});
test('a real local profession earns a bounded wage differential only where industry matches, and the shared annualRates reflects it',async()=>{
 const {localIndustryPremium}=await import('./planetIdentity');const {annualRates}=await import('./simulation/annualEconomy');
 const job=c.jobs.find(j=>j.title==='Moisture Farm Harvester')!;
 assert.ok(job);
 function hire(id:string){
  const applicant=person(30,id),result=applyForJob({...applicant,factionRep:{...applicant.factionRep,[job.faction]:20}},job.id,c);
  assert.ok(result.success,result.message);return result.state;
 }
 const resident=hire('tatooine');
 const elsewhere=hire('coruscant');
 assert.equal(localIndustryPremium(resident,c,job),4);
 assert.equal(localIndustryPremium(elsewhere,c,job),0);
 assert.equal(localIndustryPremium({...resident,age:10},c,job),0);
 // The same year's job quote differs from an otherwise identical catalog planet with a nonmatching sector.
 const neutral={...c,planets:c.planets.map(p=>p.id==='tatooine'?{...p,id:'neutral_farming',name:'Neutral world',description:'Pastoral town',region:p.region}:p)};
 const moved={...resident,currentPlanetId:'neutral_farming'};
 assert.equal(localIndustryPremium(moved,neutral,job),0);
 // Actual retained Tatooine appointment does not pay while the worker is away.
 assert.equal(annualRates({...resident,currentPlanetId:'coruscant'},c,job.salary,false,resident.eraId,1200).salary,0);
 const withPremium=annualRates(resident,c,job.salary,false,resident.eraId,1200);
 const without=annualRates(resident,c,job.salary,false,resident.eraId,1200,resident.age+1,null);
 assert.ok(withPremium.salary>0&&without.salary>0);
 assert.ok(Math.abs(withPremium.salary-without.salary*1.04)<=1,'same annual quote includes exactly the local premium');
});
test('remote sites have no ordinary invented public festivals and no civilian programme',()=>{
 for(const id of ['mortis','exegol','ilum','ahch_to','polis_massa']){
  const s=person(18,id),p=c.planets.find(x=>x.id===id)!;
  assert.ok(planetIdentity(p).isolated);assert.ok(experience(s).lock);assert.ok(settlementView(s,c)!.choices.find(o=>o.ticket.action==='start')?.lock);const settled=tickSettlements(s,{...s,currentYear:s.currentYear+1,age:s.age+1},c);assert.equal(settled.settlements?.worlds[id]?.project,undefined);
  for(let year=1;year<8;year++)assert.equal(generatedLocalFestival(p,{...s,currentYear:year}),null);
 }
});

test('periodic identity story uses the same real activity and annual guard',()=>{
 const s=person(10,'tatooine'),world=settlementView(s,c)!;
 // A read local bulletin allows calm identity opportunities in the existing same-year story surface.
 const calendar={...s,currentYear:4-('tatooine'.length%4),settlements:{...world.book,worlds:{tatooine:{...world.record,lastReadYear:4-('tatooine'.length%4),lastYear:4-('tatooine'.length%4)}},year:4-('tatooine'.length%4)}};
 const story=settlementStories(calendar,c).find(v=>v.id.startsWith('identity-'))!;
 assert.ok(story);
 const next=story.choices[0].run();
 assert.equal(next.actionsRemaining,calendar.actionsRemaining-1);
 assert.equal(next.settlements?.identityExperienceYear,calendar.currentYear);
 assert.ok(!settlementStories(next,c).some(v=>v.id.startsWith('identity-')));
});

test('Pasaana ancestral festival follows its signed 42-year lore cycle, not a generic repeating fair',()=>{
 const s=person(20,'pasaana'),p=c.planets.find(x=>x.id==='pasaana')!;
 for(const currentYear of [-49,-7,35,77]){const x={...s,currentYear};assert.equal(generatedLocalFestival(p,x)?.id,'pasaana_festival_ancestors');assert.equal(getActivePlanetFestival(p,x,c)?.id,'pasaana_festival_ancestors');assert.equal(generatedLocalFestival(p,{...x,currentYear:currentYear+1}),null);}
});
