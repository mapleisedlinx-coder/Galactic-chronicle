import {test} from 'node:test';
import assert from 'node:assert/strict';
import {buildCatalogForEra} from './testCatalog';
import {createCharacter} from './engine';
import {tickContactLives,contactInvitations,readContactLife,circlePressure} from './contactLives';
import {chooseAutonomousPosting} from './people/autonomousPosting';
import {identityFor,socialRoll} from './people/personality';
import {getRequiredPlanetsForJob} from './jobLocation';
import {getJobArchetype} from './careerCategories';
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
});
test('service NPCs can decline a genuine advancement; stale offsite and unlocated postings are never active',()=>{
 const s=life(),r=person('probe');
 const invalid=c.jobs.find(j=>j.faction==='galactic_republic'&&j.era.includes(s.eraId)&&j.rankTier<=6&&!j.serviceGroup&&!j.requirements.originId&&!j.requirements.force.requiredSensitive&&['pilot_navy','military_combat'].includes(getJobArchetype(j))&&getRequiredPlanetsForJob(j,c).length&&getRequiredPlanetsForJob(j,c).every(p=>p.id!=='coruscant'));
 assert.ok(invalid);
 const posting={id:invalid.id,faction:invalid.faction,years:9,education:[]};
 assert.notEqual(chooseAutonomousPosting(s,c,r,invalid.faction,posting)?.job.id,invalid.id);
 assert.equal(chooseAutonomousPosting(s,c,{...r,currentPlanetId:undefined},invalid.faction,posting),undefined);
 assert.equal(chooseAutonomousPosting(s,c,{...r,alive:false},invalid.faction,posting),undefined);
 assert.equal(chooseAutonomousPosting(s,c,{...r,detained:true},invalid.faction,posting),undefined);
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
