import {test} from 'node:test';
import assert from 'node:assert/strict';
import {buildCatalogForEra} from './testCatalog';
import {createCharacter,continueAsChild} from './engine';
import {tickContactLives,contactInvitations,replyToContact} from './contactLives';
import {preserveServicePerson,servicePersonId,activeServiceComrade} from './lifeSaga/service';
import {chooseAutonomousPosting} from './people/autonomousPosting';
import {getJobArchetype} from './careerCategories';
import {answerLivingEcho,unwrittenStories,readUnwrittenBook,unwrittenBook,tickUnwrittenPaths} from './unwritten';
import {tickSettlements} from './settlements';
import {recordPersonInteraction} from './people/personality';
import type {CharacterState as Life,MilitarySquadmateRecord,RelationshipRecord as Person} from './types';
import {tickInstitutionStewards} from './unwritten/institutions';

const c=buildCatalogForEra('clone_wars');
function life(age=30):Life{
 const s=createCharacter(c,{name:'Audit',eraId:'clone_wars',speciesId:'human',factionId:'galactic_republic',startingAge:age},()=>.42);
 return {...s,age,actionsRemaining:4,credits:1000,currentPlanetId:'coruscant',pendingEventId:null,pendingCareerMilestoneId:null,pendingTransitionId:null,pendingPromotionOffer:null,pendingTurningPoint:undefined,prison:null,relationships:[],currentJobId:null};
}
function person(id:string,age:number,role='Friend'):Person{return {id,name:'Tavi '+id,age,role,affinity:70,alive:true,currentPlanetId:'coruscant',occupation:'Clinic coordinator',species:'Human',speciesId:'human'};}
function step(s:Life):Life{return {...s,age:s.age+1,currentYear:s.currentYear+1,relationships:s.relationships.map(r=>({...r,age:(r.age??0)+1}))};}
test('pending turning points block independent contact aid without debiting credits or consuming the invitation',()=>{
 let s={...life(),relationships:[person('clinic',33)]};
 let n=tickContactLives(s,step(s),c);
 n={...n,relationships:n.relationships.map(r=>({...r,autonomousLife:{...r.autonomousLife!,invitation:{id:'audit-contact',owner:n.id,year:n.currentYear,kind:'crisis',title:'Clinic closed',text:'Need help'}}}))};
 assert.ok(contactInvitations(n).length);
 const blocked={...n,pendingTurningPoint:{id:'actual-turning-point'} as NonNullable<Life['pendingTurningPoint']>};
 assert.deepEqual(contactInvitations(blocked),[]);assert.equal(replyToContact(blocked,'audit-contact','support'),blocked);
 const paid=replyToContact(n,'audit-contact','support');assert.equal(paid.credits,n.credits-150);
});
test('a real roster member preserves assignment and allegiance while serving, then old identity can earn a real posting after relief without following the player faction',()=>{
 let s=life();
 const m:MilitarySquadmateRecord={id:'sol',name:'Real veteran',species:'Human',role:'Guard',specialtyTrait:'Service',trust:75,tours:4,readyYear:s.currentYear,lastPost:'Coruscant',status:'ready'};
 const job=c.jobs.find(j=>j.faction==='galactic_republic'&&j.rankTier===1&&getJobArchetype(j)==='military_combat')!;
 s={...s,currentJobId:job.id,militaryCombat:{...s.militaryCombat!,squadmates:[m]}};
 s=preserveServicePerson(s,m);const id=servicePersonId(s,m);const real=s.relationships[0];
 assert.equal(real.serviceIdentity?.factionId,'galactic_republic');assert.ok(activeServiceComrade(s,c,real));
 assert.equal(chooseAutonomousPosting(s,c,real,'galactic_republic'),undefined);
 let n=tickContactLives(s,step(s),c);let actual=n.relationships.find(r=>r.id===id)!;
 assert.equal(actual.occupation,'Guard');assert.equal(actual.autonomousLife?.factionId,'galactic_republic');assert.equal(actual.autonomousLife?.posting,undefined);
 const replacement={...m,name:'Replacement',replacementNumber:1,tours:0};
 const released={...n,militaryCombat:{...n.militaryCombat!,squadmates:[replacement]},factionId:'cis_separatists'};
 assert.equal(activeServiceComrade(released,c,actual),false);
 n=tickContactLives(n,step(released),c);actual=n.relationships.find(r=>r.id===id)!;
 assert.equal(actual.serviceIdentity?.owner,s.id);assert.equal(actual.serviceIdentity?.replacement,0);
 assert.equal(actual.autonomousLife?.factionId,'galactic_republic');assert.ok(actual.autonomousLife?.posting);
 assert.equal(c.jobs.find(j=>j.id===actual.autonomousLife!.posting!.id)?.faction,'galactic_republic');
 assert.equal(chooseAutonomousPosting(n,c,actual,'cis_separatists'),undefined);
 const retired={...n,relationships:[{...actual,age:80}]};
 const after=tickContactLives(retired,step(retired),c);
 assert.equal(after.relationships[0].autonomousLife?.careerStep,-1);assert.equal(after.relationships[0].autonomousLife?.posting,undefined);
 const deserter={...actual,serviceIdentity:{...actual.serviceIdentity!,status:'deserted' as const}};
 assert.equal(chooseAutonomousPosting(n,c,deserter,'galactic_republic',deserter.autonomousLife?.posting),undefined);
});
test('a terminal echo cannot be reopened or award a second reward via either imported saves or a direct stale resolver',()=>{
 let s=life();
 const friend=recordPersonInteraction(s,person('old',31),'argue','Breach of trust.');
 s={...s,relationships:[friend]};
 let n=tickUnwrittenPaths(s,step(s),c);
 const e=unwrittenBook(n).echoes[0];
 n={...n,currentYear:e.dueYear,age:36,unwrittenPaths:{...unwrittenBook(n),echoes:[{...e,chapter:2,closed:false}]}};
 assert.equal(unwrittenStories(n,c).length,0);
 assert.equal(answerLivingEcho(n,c,e.id,n.currentYear,2,'renew'),n);
 assert.equal(readUnwrittenBook(n.unwrittenPaths,n.id,n.currentYear)?.echoes[0].closed,true);
});
test('steward appointments respect the same wartime project permission and imported duplicate identity records cannot stack',()=>{
 let s={...life(),relationships:[person('clinic',36),person('second',38)]};
 let n=tickSettlements(s,step(s),c);n=tickContactLives(s,n,c);
 n={...n,relationships:n.relationships.map(r=>({...r,autonomousLife:{...r.autonomousLife!,careerStep:3,track:'care'}}))};
 const r=n.settlements!.worlds.coruscant;
 n={...n,settlements:{...n.settlements!,worlds:{...n.settlements!.worlds,coruscant:{...r,project:undefined,metrics:{...r.metrics,clinic:30}}}},activeSieges:[{id:'qa-steward-siege',eraId:n.eraId,planetId:'coruscant',planetName:'Coruscant',attackerFactionId:'cis_separatists',defenderFactionId:'galactic_republic',warfrontProgress:40,intensity:3,blockadeActive:false,startedYear:n.currentYear,yearsActive:1}]};
 const result=tickInstitutionStewards(n,c,unwrittenBook(n));
 assert.ok(result.book.stewards.length);assert.equal(result.state.settlements?.worlds.coruscant.project,undefined);
 const post=result.book.stewards[0],dupes=[post,{...post,kind:'school' as const},{...post,personId:'second'}];
 assert.equal(readUnwrittenBook({...result.book,lastYear:n.currentYear,stewards:dupes},n.id,n.currentYear)?.stewards.length,1);
});
test('inherited acquaintance preserves actual identity and deceased sibling remains a remembered sibling',()=>{
 let s=life(40);
 const a=recordPersonInteraction(s,{...person('dead-child',19,'Child'),isChild:true},'support','Helped the family before the loss.');
 const heir={...person('heir',18,'Child'),isChild:true};
 s={...s,relationships:[{...a,alive:false,deceasedYear:s.currentYear,causeOfDeath:'Illness'},heir]};
 // Succession uses actual old contact identity, not a fabricated unrelated relationship.
 const n=continueAsChild({...s,alive:false},heir.id,c,()=>.45);assert.ok(n.success);
 const sibling=n.state.relationships.find(r=>r.id===a.id||r.id==='sibling_'+a.id)!;
 assert.ok(sibling);assert.equal(sibling.role,'Sibling');assert.equal(sibling.alive,false);assert.equal(sibling.deceasedYear,s.currentYear);assert.equal(sibling.personality?.key,a.personality?.key);
});
