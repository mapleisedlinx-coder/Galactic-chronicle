import {test} from 'node:test';
import assert from 'node:assert/strict';
import {buildCatalogForEra} from './testCatalog';
import {createCharacter,ageUpYear,continueAsChild,getJobsForEra} from './engine';
import {chooseSchoolFocus} from './lifePath';
import {recordPersonInteraction} from './people/personality';
import {tickContactLives} from './contactLives';
import {tickUnwrittenPaths,unwrittenStories,unwrittenBook,answerLivingEcho,readUnwrittenBook,institutionPosts,stewardProjectBonus} from './unwritten';
import {tickSettlements} from './settlements';
import {chooseAutonomousPosting} from './people/autonomousPosting';
import {getJobArchetype} from './careerCategories';
import {yearAgenda} from './yearAgenda';
import type {CharacterState as Life,RelationshipRecord as Person} from './types';
import {migrateCharacterState} from './simulation/saveGame';

const c=buildCatalogForEra('clone_wars');
function newLife(age=18):Life{
 const s=createCharacter(c,{name:'Lio Tale',eraId:'clone_wars',speciesId:'human',factionId:'galactic_republic',startingAge:age},()=>.42);
 return {...s,age,currentPlanetId:'coruscant',credits:9000,actionsRemaining:4,relationships:[],currentJobId:null,prison:null,
  pendingEventId:null,pendingTransitionId:null,pendingCareerMilestoneId:null,pendingPromotionOffer:null,pendingTurningPoint:undefined};
}
const person=(id:string,age:number,occupation='Clinic coordinator',planet='coruscant'):Person=>({id,name:'Tavi '+id,role:'Friend',age,species:'Human',speciesId:'human',affinity:70,alive:true,currentPlanetId:planet,occupation});
const step=(s:Life):Life=>({...s,age:s.age+1,currentYear:s.currentYear+1,relationships:s.relationships.map(p=>({...p,age:(p.age??s.age)+1}))});
function advance(s:Life):Life{
 let n=step(s);n=tickSettlements(s,n,c);n=tickContactLives(s,n,c);return tickUnwrittenPaths(s,n,c);
}
function clear(s:Life):Life{return {...s,prison:null,pendingEventId:null,pendingTransitionId:null,pendingCareerMilestoneId:null,pendingPromotionOffer:null,pendingTurningPoint:undefined};}
test('actual school choice survives twelve years and returns under real name, with one choice and decade-later second chapter',()=>{
 let s=chooseSchoolFocus(newLife(6),'discovery');
 const friend=s.relationships.find(r=>r.role==='School friend')!;assert.ok(friend);
 assert.ok(friend.personalBond?.anchors?.some(a=>a.kind==='school'));
 for(let i=0;i<12;i++)s=advance(s);
 s=clear(s);assert.equal(s.age,18);
 const actual=s.relationships.find(r=>r.id===friend.id)!;assert.ok(actual);
 const echo=unwrittenBook(s).echoes.find(e=>e.personId===friend.id)!;assert.ok(echo);
 const story=unwrittenStories(s,c)[0];assert.ok(story);assert.match(story.text,new RegExp(friend.name));assert.ok(yearAgenda(s,c).some(x=>x.story?.id===story.id));
 const underage={...s,age:17};assert.equal(unwrittenStories(underage,c).length,0);
 const busy={...s,pendingEventId:'choice'};assert.equal(answerLivingEcho(busy,c,echo.id,s.currentYear,echo.chapter,'renew'),busy);
 const updated=story.choices.find(x=>x.id==='renew')!.run();assert.notEqual(updated,s);
 assert.equal(updated.credits,s.credits);assert.equal(updated.actionsRemaining,s.actionsRemaining);
 assert.equal(updated.relationships.find(r=>r.id===actual.id)!.affinity,Math.min(100,actual.affinity+8));
 assert.equal(answerLivingEcho(updated,c,echo.id,s.currentYear,0,'renew'),updated);
 assert.equal(unwrittenStories(updated,c).length,0);
 let n=updated;for(let i=0;i<12;i++)n=advance(n);
 const follow=unwrittenBook(n).echoes.find(e=>e.id===echo.id)!;assert.equal(follow.chapter,1);
 assert.equal(follow.dueYear,n.currentYear);
 assert.equal(readUnwrittenBook(JSON.parse(JSON.stringify(n.unwrittenPaths)),n.id,n.currentYear)?.echoes.find(e=>e.id===echo.id)?.chapter,1);
});
test('actual betrayal or repair is retained despite many routine conversations; dead contacts are not revived',()=>{
 let s=newLife(25);let p=person('old-peer',25);
 p=recordPersonInteraction(s,p,'argue','You broke your agreement with Tavi old-peer.');
 for(let i=0;i<20;i++)p=recordPersonInteraction(s,p,'listen','Ordinary conversation.');
 assert.equal(p.personalBond?.anchors?.length,1);
 s={...s,relationships:[p]};for(let i=0;i<6;i++)s=advance(s);
 s=clear({...s,relationships:s.relationships.map(p=>({...p,alive:false}))});
 const story=unwrittenStories(s,c)[0];assert.ok(story);assert.match(story.text,/passed away/);
 const result=story.choices[0].run();assert.equal(result.relationships[0].alive,false);assert.equal(result.relationships[0].affinity,s.relationships[0].affinity);
 assert.equal(result.credits,s.credits);
});
test('qualified actual contacts become local stewards; independent projects advance without player aid or invented income',()=>{
 let s={...newLife(30),relationships:[person('clinic',35,'Clinic coordinator'),person('remote',38,'Council aide','naboo'),person('child',12,'Clinic coordinator')]};
 s=advance(s);
 s={...s,relationships:s.relationships.map(p=>p.id!=='child'?{...p,autonomousLife:{...p.autonomousLife!,careerStep:3}}:p)};
 s=advance(s);
 const posts=institutionPosts(s);assert.ok(posts.some(x=>x.person.id==='clinic'&&x.post.kind==='clinic'));
 assert.ok(posts.some(x=>x.person.id==='remote'&&x.post.planet==='naboo'));
 assert.ok(!posts.some(x=>x.person.id==='child'));
 assert.equal(new Set(posts.map(x=>x.person.id)).size,posts.length);
 const world=s.settlements!.worlds.coruscant;
 const tailored={...s,settlements:{...s.settlements!,worlds:{...s.settlements!.worlds,coruscant:{...world,project:{kind:'clinic' as const,started:s.currentYear-1,progress:10,labor:0,funds:0},metrics:{...world.metrics,clinic:40}}}}};
 const ordinary={...tailored,unwrittenPaths:{...unwrittenBook(tailored),stewards:[]}};
 const advanced=tickSettlements(tailored,step(tailored),c);
 const base=tickSettlements(ordinary,step(ordinary),c);
 assert.ok(stewardProjectBonus(tailored,'coruscant','clinic')>0);
 assert.ok(advanced.settlements!.worlds.coruscant.project!.progress>base.settlements!.worlds.coruscant.project!.progress);
 assert.equal(advanced.credits,s.credits);
 assert.equal(tickUnwrittenPaths(s,s,c),s);
});
test('service NPC enters real era/career ladder and advances in its own faction; no restricted origin or underage job',()=>{
 const s=newLife(30),p=person('flight-peer',18,'Student');const first=chooseAutonomousPosting(s,c,p,'galactic_republic');assert.ok(first);
 assert.equal(first.job.rankTier,1);assert.equal(first.job.faction,'galactic_republic');assert.ok(!first.job.serviceGroup);
 assert.ok(['military_combat','pilot_navy'].includes(getJobArchetype(first.job)));
 assert.equal(chooseAutonomousPosting(s,c,{...p,age:12},'galactic_republic'),undefined);
 let v=first;for(let i=1;i<=40;i++){const n=chooseAutonomousPosting({...s,currentYear:s.currentYear+i},c,{...p,age:18+i},'galactic_republic',v.posting);assert.ok(n);v=n;}
 assert.ok(v.job.rankTier>=2);assert.ok(getJobsForEra(c,s.eraId,'galactic_republic').some(j=>j.id===v.posting.id));
});
test('actual succession preserves old records for independent heir choice, not a parent job, romance or reward',()=>{
 let parent=newLife(40);const kid={...person('heir',19),role:'Child',isChild:true};
 const peer=recordPersonInteraction(parent,person('mentor',43),'support','You supported this mentor during a local crisis.');
 parent={...parent,relationships:[peer,kid]};parent=advance(parent);
 const result=continueAsChild({...parent,alive:false},kid.id,c,()=>.45);assert.ok(result.success);
 const heir=result.state;assert.ok(heir.unwrittenPaths?.echoes.some(e=>e.inheritedFrom===parent.name&&e.personId===peer.id));
 const rel=heir.relationships.find(r=>r.id===peer.id);assert.ok(rel&&!rel.married&&!rel.isChild);
 assert.equal(heir.unwrittenPaths!.owner,heir.id);assert.equal(heir.unwrittenPaths!.lastResponseYear,undefined);
 assert.ok(!unwrittenStories(clear({...heir,age:0}),c).length);
 const restored=migrateCharacterState(JSON.parse(JSON.stringify(heir)));assert.ok(restored?.unwrittenPaths?.echoes.length);
});
test('annual real gameplay invokes the independent living path settlement',()=>{
 let s=newLife(27);s={...s,relationships:[recordPersonInteraction(s,person('senior',30),'encourage','You encouraged their career.')]};
 const n=ageUpYear(s,c,()=>.99);assert.equal(n.unwrittenPaths?.lastYear,n.currentYear);assert.ok(n.unwrittenPaths?.echoes.length);
});
