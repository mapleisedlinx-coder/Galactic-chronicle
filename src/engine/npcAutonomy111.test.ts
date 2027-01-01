import {test} from 'node:test';
import assert from 'node:assert/strict';
import {buildCatalogForEra} from './testCatalog';
import {createCharacter,migrateCharacterState} from './engine';
import {echoQuote} from './unwritten';
import type {LivingEcho} from './unwritten/model';
import {tickContactLives,contactInvitations,readContactLife,circlePressure,documentedContactAffiliation} from './contactLives';
import {chooseAutonomousPosting,verifiedAutonomousPosting} from './people/autonomousPosting';
import {identityFor,socialRoll} from './people/personality';
import {getRequiredPlanetsForJob} from './jobLocation';
import {forkLife,present} from './butterfly';
import {planetEconomy} from './regions';
import type {CharacterState as Life,RelationshipRecord as Person,GalacticCrisisRecord} from './types';
const c=buildCatalogForEra('clone_wars');
const life=():Life=>{const s=createCharacter(c,{name:'NPC mobility test',eraId:'clone_wars',speciesId:'human',factionId:'galactic_republic',startingAge:30},()=>.42);return {...s,credits:100000,relationships:[],currentPlanetId:'coruscant',pendingEventId:null,pendingCareerMilestoneId:null,pendingTransitionId:null,pendingPromotionOffer:null,activeSieges:[],livingGalaxy5:undefined,winds:undefined,galacticState:{...s.galacticState!,activeCrises:[],crisisHistory:[],planetControlOverrides:{}}};};
const person=(id:string):Person=>({id,name:'Tavi '+id,role:'Friend',age:30,alive:true,affinity:80,species:'Human',speciesId:'human',currentPlanetId:'coruscant',occupation:'Dock clerk'});
const advance=(s:Life):Life=>({...s,age:s.age+1,currentYear:s.currentYear+1,relationships:s.relationships.map(r=>({...r,age:r.age!+1}))});
const tick=(s:Life)=>tickContactLives(s,advance(s),c);
const crisis=(s:Life):GalacticCrisisRecord=>({id:'npc-closure',templateId:'hyperlane_blockade',title:'Core blockade',summary:'Supply closures',category:'blockade',eraId:s.eraId,startedYear:s.currentYear,yearsElapsed:1,totalYears:4,challengerFactionId:'cis_separatists',defenderFactionId:'galactic_republic',worldsAtStake:[{planetId:'coruscant',planetName:'Coruscant'}],escalation:95,playerStanceTakenThisYear:null,playerInterventionCount:0});
test('an autonomous relocation must occur on a known commercial world and use the contact’s own savings; remote presence and policies remain truthful',()=>{
 const seed=life();
 const settled=tick({...seed,relationships:Array.from({length:100},(_,i)=>person('npc-move-'+i))});
 const setup=(savings:number)=>({...settled,relationships:settled.relationships.map(r=>({...r,autonomousLife:{...r.autonomousLife!,savings}})),galacticState:{...settled.galacticState!,activeCrises:[crisis(settled)]}});
 const poor=tick(setup(0)),rich=tick(setup(4000));
 const moved=rich.relationships.filter(r=>r.currentPlanetId!=='coruscant');
 assert.ok(moved.length>0);assert.equal(poor.relationships.some(r=>r.currentPlanetId!=='coruscant'),false);
 assert.ok(poor.relationships.some(r=>r.autonomousLife?.history.some(h=>h.text.includes('could not afford passage'))));
 for(const r of moved){
  const actual=r.autonomousLife!,fare=Number(actual.history.find(h=>h.kind==='move')?.text.match(/paying (\d+) cr/)?.[1]);
  assert.ok(fare>=25&&fare<=4000);assert.equal(r.currentHomeworld,c.planets.find(p=>p.id===r.currentPlanetId)?.name);
  assert.ok(!c.planets.find(p=>p.id===r.currentPlanetId)!.region.toLowerCase().includes('unknown'));
  assert.equal(actual.savings,Math.max(0,4000-fare+Math.round(actual.lastIncome*.18-Math.max(0,planetEconomy(rich,c,r.currentPlanetId!).cost)*12)));
 }
 assert.equal(rich.credits,settled.credits);assert.equal(rich.currentPlanetId,settled.currentPlanetId);
 assert.ok(!circlePressure(rich,c).contacts.some(r=>moved.some(m=>m.id===r.id)));
 const minimal={...setup(4000),interwoven:{owner:settled.id,route:settled.id,policy:'minimal' as const,lastYear:settled.currentYear,records:[]},relationships:setup(4000).relationships.map(r=>({...r,autonomousLife:{...r.autonomousLife!,invitation:undefined}}))};
 const quiet=tick(minimal);assert.equal(contactInvitations(quiet).length,0);
});
test('unknown, dead and detained contacts do not invent presence, wage settlement or a new appointment; no cross-owner or stale fork time tick',()=>{
 const base=life();
 const s={...base,relationships:[{...person('unknown'),currentPlanetId:undefined}, {...person('invalid'),currentPlanetId:'not-world'}, {...person('dead'),alive:false},{...person('detained'),detained:true}, {...person('remote'),currentPlanetId:'naboo'}]};
 const n=tick(s);
 assert.equal(n.relationships[0].currentPlanetId,undefined);assert.equal(n.relationships[0].autonomousLife,undefined);
 assert.equal(n.relationships[1].autonomousLife,undefined);assert.equal(n.relationships[2].autonomousLife,undefined);
 assert.equal(n.relationships[3].autonomousLife?.lastIncome,0);assert.equal(n.relationships[3].autonomousLife?.invitation,undefined);
 assert.equal(n.relationships[4].currentPlanetId,'naboo');
 assert.equal(circlePressure(n,c).contacts.length,0);
 const foreign={...advance(n),id:'another-owner'};assert.equal(tickContactLives(n,foreign,c),foreign);
 const fork=forkLife(n,'slot_1',present(n),'NPC branch',{history:'adaptive'},'npc-branch')!;
 assert.ok(fork);const later=advance(fork);assert.equal(tickContactLives(n,later,c),later);
 const progressed=tickContactLives(fork,later,c);assert.equal(progressed.relationships[4].autonomousLife?.lastYear,later.currentYear);
 const p=progressed.relationships[4];assert.deepEqual(readContactLife(JSON.parse(JSON.stringify(p.autonomousLife)),p.id,progressed.id,progressed.currentYear)?.history,p.autonomousLife?.history);
 const loaded=migrateCharacterState(JSON.parse(JSON.stringify(progressed)));assert.ok(loaded);assert.deepEqual(loaded.relationships.find(v=>v.id===p.id)?.autonomousLife?.history,p.autonomousLife?.history);
});
test('service NPCs can decline a genuine advancement; stale offsite and unlocated postings are never active',()=>{
 const s=life(),r=person('probe');
 const localCatalog=buildCatalogForEra('late_republic'),local={...s,eraId:'late_republic'};
 const job=localCatalog.jobs.find(j=>j.id==='lr_rep_naboo_trooper')!;
 assert.ok(job);assert.deepEqual(getRequiredPlanetsForJob(job,localCatalog).map(v=>v.id),['naboo']);
 const posting={id:job.id,faction:job.faction,years:1,education:[job.requirements.education!]};
 assert.notEqual(chooseAutonomousPosting(local,localCatalog,r,job.faction,posting)?.job.id,job.id);
 assert.equal(chooseAutonomousPosting(local,localCatalog,{...r,currentPlanetId:undefined},job.faction,posting),undefined);
 assert.equal(chooseAutonomousPosting(local,localCatalog,{...r,alive:false},job.faction,posting),undefined);
 assert.equal(chooseAutonomousPosting(local,localCatalog,{...r,detained:true},job.faction,posting),undefined);
 assert.equal(chooseAutonomousPosting(local,localCatalog,{...r,currentPlanetId:'naboo'},job.faction,posting)?.job.id,job.id);
 let declined=0;
 for(let i=0;i<250;i++){
  const npc=person('independent-choice-'+i),identity=identityFor(npc);
  const fixed={...npc,personality:{...identity,values:['family','security'] as typeof identity.values}};
  const first=chooseAutonomousPosting(s,c,fixed,'galactic_republic');if(!first)continue;
  const attempt=chooseAutonomousPosting(s,c,fixed,'galactic_republic',{...first.posting,years:12,training:undefined});
  if(attempt?.declined){declined++;assert.equal(attempt.job.id,first.job.id);assert.equal(attempt.posting.years,13);assert.equal(attempt.changed,false);}
 }
 assert.ok(declined>0);
});
test('a real autonomous civilian can pursue a different own ambition without a player action',()=>{
 const seed=life(),r=person('career-change-candidate');
 const n=tick({...seed,relationships:[r]});
 const p=n.relationships[0],year=n.currentYear+1;
 const id=Array.from({length:1000},(_,i)=>'career-switch-'+i).find(id=>socialRoll(id,year,'career-redirection')<.055)!;
 assert.ok(id);
 const contact={...p,id,name:'Independent artist',occupation:'Dock clerk',personality:{...identityFor({...p,id,personality:undefined}),goal:'creativity' as const},autonomousLife:{...p.autonomousLife!,contactId:id,track:'trade' as const,careerStep:1,yearsInRole:5}};
 const start={...n,relationships:[contact]};
 const after=tick(start),actual=after.relationships[0];
 assert.equal(actual.autonomousLife?.track,'creative');assert.equal(actual.occupation,'Holo editor');
 assert.ok(actual.autonomousLife?.history.some(m=>m.text.includes('pursuing their own ambition')));
 assert.equal(after.credits,start.credits);assert.equal(after.actionsRemaining,start.actionsRemaining);
});

test('a verified local Naboo service posting supplies career context, but stale/offsite/training claims cannot award echo merit',()=>{
 const localCatalog=buildCatalogForEra('late_republic'),job=localCatalog.jobs.find(j=>j.id==='lr_rep_naboo_trooper')!;
 const base=createCharacter(localCatalog,{name:'Naboo echo QA',eraId:'late_republic',speciesId:'human',factionId:'galactic_republic',startingAge:30,homeworld:'Naboo'},()=>.42);
 const s={...base,currentPlanetId:'naboo',currentJobId:job.id,promotionMerit:0};
 const contact:Person={...person('naboo-service'),currentPlanetId:'naboo',occupation:job.title,autonomousLife:{contactId:'naboo-service',track:'service',careerStep:1,yearsInRole:2,income:job.salary,lastIncome:job.salary,savings:1500,factionId:job.faction,controller:job.faction,loyalty:65,lastYear:s.currentYear,children:0,history:[],posting:{id:job.id,faction:job.faction,years:2,education:[job.requirements.education!]}}};
 const e:LivingEcho={id:'echo/naboo',owner:s.id,personId:contact.id,personName:contact.name,kind:'school',source:'Remembered school training',originYear:s.currentYear-12,originAge:18,dueYear:s.currentYear,chapter:0};
 assert.equal(verifiedAutonomousPosting(s,localCatalog,contact)?.id,job.id);
 assert.ok(echoQuote({...s,relationships:[contact]},localCatalog,e,'renew').gain>0);
 for(const r of [{...contact,currentPlanetId:'coruscant'},{...contact,currentPlanetId:undefined},{...contact,autonomousLife:{...contact.autonomousLife!,posting:{...contact.autonomousLife!.posting!,training:job.requirements.education}}},{...contact,alive:false},{...contact,detained:true}]){
   assert.equal(verifiedAutonomousPosting(s,localCatalog,r),undefined);
   assert.equal(echoQuote({...s,relationships:[r]},localCatalog,e,'renew').gain,0);
 }
});

test('ordinary residents stay neutral through birth and border changes; only a recorded voluntary NPC choice changes valid affiliation',()=>{
 const initial=life(),year=initial.currentYear+2;
 const volunteerId=Array.from({length:1000},(_,i)=>'volunteer-'+i).find(id=>socialRoll(id,year,'voluntary-allegiance')<.3)!;
 assert.ok(volunteerId);
 const ordinary=person('ordinary-resident'),volunteer=person(volunteerId),veteran=person('historically-affiliated');
 const grounded=(p:Person)=>({...p,personality:{...identityFor(p),goal:'stability' as const,values:['security','family'] as ReturnType<typeof identityFor>['values']}});
 const seed=tick({...initial,relationships:[grounded(ordinary),{...volunteer,personality:{...identityFor(volunteer),goal:'service',values:['duty','community'],traits:{...identityFor(volunteer).traits,ambition:80}}},grounded(veteran)]});
 assert.ok(seed.relationships.every(p=>p.autonomousLife?.factionId==='independent_civilian'&&p.autonomousLife?.controller==='galactic_republic'));
 const prior={...seed,relationships:seed.relationships.map(r=>({...r,autonomousLife:{...r.autonomousLife!,track:'technical' as const,savings:0,factionId:r.id===veteran.id?'galactic_republic':'independent_civilian',loyalty:80}}))};
 const flip={...prior,galacticState:{...prior.galacticState!,planetControlOverrides:{coruscant:'cis_separatists'}}};
 const n=tick(flip),[quiet,active,old]=n.relationships;
 assert.equal(quiet.autonomousLife?.controller,'cis_separatists');assert.equal(quiet.autonomousLife?.factionId,'independent_civilian');
 assert.equal(active.autonomousLife?.factionId,'cis_separatists');assert.ok(active.autonomousLife?.history.some(h=>h.kind==='allegiance'&&h.text.includes('voluntarily chose')));
 assert.equal(documentedContactAffiliation(n,c,active),'cis_separatists');assert.equal(documentedContactAffiliation(n,c,quiet),undefined);
 const saved=migrateCharacterState(JSON.parse(JSON.stringify(n)));assert.ok(saved);const actual=saved.relationships.find(r=>r.id===active.id)!;assert.equal(documentedContactAffiliation(saved,c,actual),'cis_separatists');
 assert.equal(old.autonomousLife?.factionId,'galactic_republic');assert.equal(old.autonomousLife?.controller,'cis_separatists');assert.equal(documentedContactAffiliation(n,c,old),undefined);
 const falseClaim={...active,autonomousLife:{...active.autonomousLife!,affiliationEvidence:{...active.autonomousLife!.affiliationEvidence!,identityKey:'not-the-actor'}}};assert.equal(documentedContactAffiliation({...n,relationships:[quiet,falseClaim,old]},c,falseClaim),undefined);
 assert.equal(quiet.affinity,ordinary.affinity);assert.equal(active.affinity,volunteer.affinity);assert.equal(old.affinity,veteran.affinity);
 assert.equal(n.factionId,prior.factionId);
});

test('Unwritten correspondence treats old controller-derived affiliation as unverified, not political opposition',()=>{
 const base=life(),p=person('old-reported-rival');
 assert.ok(c.factions.find(f=>f.id===base.factionId)?.rivals.includes('cis_separatists'));
 const actual:Person={...p,autonomousLife:{contactId:p.id,track:'trade',careerStep:2,yearsInRole:3,income:3000,lastIncome:3000,savings:1500,factionId:'cis_separatists',controller:'cis_separatists',loyalty:60,lastYear:base.currentYear,children:0,history:[]}};
 const e:LivingEcho={id:'echo/old-claim',owner:base.id,personId:p.id,personName:p.name,kind:'school',source:'Remembered school',originYear:base.currentYear-12,originAge:18,dueYear:base.currentYear,chapter:0};
 assert.equal(echoQuote({...base,relationships:[actual]},c,e,'renew').change,8);
 const chosen={...actual,autonomousLife:{...actual.autonomousLife!,affiliationEvidence:{kind:'voluntary' as const,identityKey:identityFor(actual).key,factionId:'cis_separatists',year:base.currentYear,planetId:'coruscant'}}};
 assert.equal(echoQuote({...base,relationships:[chosen]},c,e,'renew').change,5);
});
