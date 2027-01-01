import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BASE_CATALOG } from './catalog';
import { buildCatalogForEra } from './testCatalog';
import { createCharacter,interactWithRelationship,canCourtRelationship,proposeWithVows,migrateCharacterState,goOnPlanetaryDate,hostCulturalWedding } from './engine';
import { tickContactLives } from './contactLives';
import { identityFor,bondFor,recordPersonInteraction,confidenceText,personalBoundaryFor,readPersonIdentity,readPersonalBond,compatibility } from './people/personality';
import { activeCircleNotices,circleSummary,connectionsFor,inheritSocialGalaxy,readSocialGalaxy,resolveCircleNotice,socialBook,tickSocialGalaxy,applyCircleMailChoice } from './people/network';
import { conversationOptions,goalProgress,peopleStories,talkToPerson } from './people/stories';
import { canInvite } from './closeTies';
import { evaluateNpcBetrayalEvent,applyNpcBetrayalPostChoice,tickNpcAutonomyYear } from './simulation/npcAutonomy';
import { lifeStories } from './lifeStories';
import { yearAgenda } from './yearAgenda';
import type { CharacterState as Life,RelationshipRecord as Person } from './types';
import type { NpcConnection,SocialGalaxy } from './people/model';

const c=buildCatalogForEra('clone_wars');
function life(age=25):Life {
 const e=BASE_CATALOG.eras.find(e=>e.id==='clone_wars')!;
 const b=createCharacter(c,{name:'Ren Test',eraId:e.id,factionId:e.defaultFactionId,speciesId:'human',startingAge:age,homeworld:'coruscant'},()=>.42);
 return {...b,age,currentPlanetId:'coruscant',homeworld:'Coruscant',credits:50000,actionsRemaining:5,
  pendingEventId:null,pendingTransitionId:null,pendingCareerMilestoneId:null,pendingPromotionOffer:null,
  relationships:[],galacticState:{...b.galacticState!,activeCrises:[],crisisHistory:[],planetControlOverrides:{}}};
}
function person(id:string,age=25,role='Friend',world='coruscant'):Person {
 const p:Person={id,name:id==='a'?'Mira Vale':id==='b'?'Tovan Pell':'Contact '+id,age,role,affinity:74,alive:true,species:'Human',speciesId:'human',currentPlanetId:world,currentHomeworld:world==='coruscant'?'Coruscant':'Naboo',occupation:'Freight apprentice'};
 const i=identityFor(p);
 p.personality={...i,traits:{sociability:75,empathy:76,ambition:65,caution:65,principle:75,loyalty:72},values:['family','community'],style:'conversation',goal:'belonging'};
 p.autonomousLife={contactId:id,track:'trade',careerStep:2,yearsInRole:2,income:2000,lastIncome:2000,savings:5000,factionId:'galactic_republic',controller:'galactic_republic',loyalty:65,lastYear:-30,children:0,history:[]};
 return p;
}
const advance=(s:Life,n=1):Life=>({...s,currentYear:s.currentYear+n,age:s.age+n,actionsRemaining:5,relationships:s.relationships.map(r=>({...r,age:(r.age??18)+n}))});
const key=(r:Person)=>identityFor(r).key;
function arc(s:Life,a:Person,b:Person,kind:NpcConnection['kind']='friendship'):NpcConnection{
 const [x,y]=[key(a),key(b)].sort();return {id:JSON.stringify([x,y]),a:x,b:y,kind,affinity:65,trust:60,tension:28,metYear:s.currentYear-4,lastYear:s.currentYear-1,lastMomentYear:s.currentYear-3,history:[{year:s.currentYear-4,kind:'met',text:'They met at the depot.'}]};
}
function network(s:Life,e:NpcConnection):SocialGalaxy{
 return {owner:s.id,lastYear:s.currentYear,edges:[e],notices:[{id:'circle-notice',edgeId:e.id,year:s.currentYear,kind:'conflict',title:'A disagreement',text:'They disagreed about a shared project.'}]};
}

test('personality remains stable through age, work, role and location changes; trust is separate from affinity',()=>{
 const s=life(),a=person('a');
 const i=identityFor(a);
 assert.deepEqual(identityFor({...a,age:60,role:'Former Partner',occupation:'Archivist',currentPlanetId:'naboo'}),i);
 assert.equal(compatibility(a,person('b'))>65,true);
 const strained=recordPersonInteraction(s,a,'argue','A heated conversation.');
 assert.equal(strained.affinity,a.affinity);
 assert.ok(bondFor(s,strained).grievance>=12);
 assert.ok(bondFor(s,strained).trust<bondFor(s,a).trust);
 const forgiven=recordPersonInteraction(s,strained,'repair','A sincere apology.');
 assert.ok(bondFor(s,forgiven).grievance<bondFor(s,strained).grievance);
 assert.ok(bondFor(s,forgiven).memory.some(h=>h.kind==='argue'));
 assert.deepEqual(readPersonIdentity(i),i);
 assert.equal(readPersonIdentity({...i,confidenceId:10000}),undefined);
 assert.equal(readPersonalBond(forgiven.personalBond,'different owner',s.currentYear),undefined);
});

test('confidences are revealed only by a real attentive choice, not profile generation or a gift',()=>{
 let s=life();const a=person('a');s={...s,relationships:[{...a,personalBond:{...bondFor(s,a),trust:79,confidenceKnown:false}}]};
 assert.equal(confidenceText(s,s.relationships[0]),undefined);
 const gifted=interactWithRelationship(s,'a','gift',()=>.1);
 assert.ok(gifted.success);assert.equal(confidenceText(gifted.state,gifted.state.relationships[0]),undefined);
 const n=talkToPerson(gifted.state,'a',s.currentYear,'listen');
 assert.notEqual(n,gifted.state);
 assert.ok(confidenceText(n,n.relationships[0]));
 assert.equal(talkToPerson(n,'a',s.currentYear,'listen'),n);
 assert.equal(talkToPerson({...n,pendingEventId:'other'},'a',s.currentYear,'encourage').credits,n.credits);
 assert.ok(n.chronicle[0].body.includes('A private confidence is now known to you'));
 assert.ok(!n.chronicle[0].body.includes(confidenceText(n,n.relationships[0])!));
});

test('NPCs develop their own real local ties, without consuming player credits or inventing jobs',()=>{
 let s={...life(),relationships:[person('a'),person('b'),person('far',28,'Friend','naboo'),person('minor',12,'Friend'),person('detained',24),person('child',7,'Child')]};
 s.relationships[4].detained=true;
 const before=s;let n=tickSocialGalaxy(s,advance(s),c);
 assert.ok(socialBook(n).edges.length>0);
 assert.equal(n.credits,s.credits);
 assert.deepEqual(n.relationships.map(r=>r.occupation),s.relationships.map(r=>r.occupation));
 assert.equal(tickSocialGalaxy(before,n,c),n);
 for(let i=0;i<18;i++){const prev=n;n=tickSocialGalaxy(prev,advance(prev),c);}
 const edges=socialBook(n).edges;
 assert.ok(edges.some(e=>e.history.length>1));
 assert.ok(edges.every(e=>!(!e.closed&&[e.a,e.b].includes(key(n.relationships[4])))));
 assert.ok(edges.every(e=>!([e.a,e.b].includes(key(n.relationships[2])))),'a different-world unconnected NPC is not arbitrarily placed together');
 assert.ok(edges.every(e=>e.kind!=='romance'||[e.a,e.b].every(k=>n.relationships.find(r=>key(r)===k)!.age!>=18)));
 assert.ok(edges.length<=48);
 assert.ok(circleSummary(n).history.length<=8);
 assert.equal(n.credits,before.credits);
});

test('actual known NPCs can date, their commitment prevents courting them, and mutual family records match',()=>{
 let s={...life(30),relationships:[person('a',22),person('b',22)]};
 const e=arc(s,s.relationships[0],s.relationships[1]);e.affinity=90;e.trust=85;e.tension=0;
 s={...s,socialGalaxy:{owner:s.id,lastYear:s.currentYear-1,edges:[e],notices:[]}};
 for(let i=0;i<20;i++){const old=s;s=tickSocialGalaxy(old,advance(old),c);}
 const edge=socialBook(s).edges[0];
 assert.equal(edge.kind,'romance');assert.equal(edge.commitment,'committed');
 const [a,b]=s.relationships;
 assert.equal(a.autonomousLife?.partnerContactId,key(b));assert.equal(b.autonomousLife?.partnerContactId,key(a));
 assert.equal(a.autonomousLife?.children,b.autonomousLife?.children);assert.equal(a.autonomousLife?.children,edge.children);
 assert.equal(canInvite(s,a),false);assert.equal(canCourtRelationship(s,a),false);assert.equal(proposeWithVows(s,a.id,false).ok,false);
 assert.equal(goOnPlanetaryDate(s,a.id,c).success,false);assert.equal(hostCulturalWedding(s,a.id,'cantina_banquet',c).success,false);
 assert.ok(connectionsFor(s,a).some(x=>x.other?.id===b.id&&x.edge.kind==='romance'));
 const dead={...s,relationships:s.relationships.map(r=>r.id===b.id?{...r,alive:false}:r)};
 const next=tickSocialGalaxy(s,advance(dead),c);
 assert.equal(socialBook(next).edges[0].closed,true);
 assert.equal(next.relationships[0].autonomousLife?.partnerContactId,undefined);
 assert.ok(socialBook(next).edges[0].history.some(m=>m.kind==='loss'));
});

test('circle mediation changes the real mutual edge; no repeated, stale, or locked invitations',()=>{
 const a=person('a'),b=person('b');let s={...life(),relationships:[a,b]};
 const e=arc(s,a,b);s={...s,socialGalaxy:network(s,e)};
 assert.equal(activeCircleNotices(s).length,1);
 assert.ok(peopleStories(s,c).some(v=>v.id.startsWith('people-circle-')));
 assert.ok(yearAgenda(s,c).some(m=>m.label==='People of the Galaxy'));
 const n=resolveCircleNotice(s,'circle-notice','mediate');
 assert.equal(n.credits,s.credits);assert.equal(n.actionsRemaining,s.actionsRemaining-1);
 assert.equal(socialBook(n).edges[0].tension,e.tension-10);
 assert.equal(socialBook(n).notices.length,0);
 assert.equal(resolveCircleNotice(n,'circle-notice','mediate'),n);
 const blocked={...s,actionsRemaining:0};
 assert.equal(resolveCircleNotice(blocked,'circle-notice','mediate'),blocked);
 const sided=resolveCircleNotice(s,'circle-notice','support-a');
 assert.ok(sided.relationships[0].affinity>a.affinity);assert.ok(sided.relationships[1].affinity<b.affinity);
 assert.equal(socialBook(sided).edges[0].tension,e.tension+5);
 assert.equal(resolveCircleNotice({...s,pendingEventId:'other'},'circle-notice','listen').socialGalaxy,s.socialGalaxy);
 assert.equal(resolveCircleNotice({...s,relationships:[a,{...b,alive:false}]},'circle-notice','listen').socialGalaxy,s.socialGalaxy);
});

test('existing two-person mail updates the same graph, and successor retains real peers but not private confidences or notices',()=>{
 const a=person('a'),b=person('b');let s={...life(),relationships:[a,b]};
 const e=arc(s,a,b);s={...s,socialGalaxy:network(s,e)};
 const linked=applyCircleMailChoice(s,a,b,'strained');
 assert.equal(socialBook(linked).edges.length,1);
 assert.equal(socialBook(linked).edges[0].tension,e.tension+12);
 const withSecret=talkToPerson(linked,a.id,s.currentYear,'listen');
 const heir={...life(20),id:'heir-9.4',currentYear:s.currentYear,relationships:[{...a,id:'sibling_a',role:'Sibling'},{...b,id:'sibling_b',role:'Sibling'}]};
 const n=inheritSocialGalaxy(withSecret,heir);
 assert.equal(socialBook(n).owner,heir.id);assert.equal(socialBook(n).edges.length,1);
 assert.equal(socialBook(n).notices.length,0);
 assert.equal(identityFor(n.relationships[0]).key,key(a));
 assert.equal(n.relationships[0].personalBond,undefined);
 assert.equal(confidenceText(n,n.relationships[0]),undefined);
 const restored=migrateCharacterState(JSON.parse(JSON.stringify(n)));assert.ok(restored);
 assert.deepEqual(JSON.parse(JSON.stringify(restored.socialGalaxy?.edges)),JSON.parse(JSON.stringify(n.socialGalaxy?.edges)));
});

test('minor and non-organic contacts may form friendships but not independent adult relationships or biological families',()=>{
 const minor=person('child',12,'Child'),b=person('b',12,'Classmate'),d= {...person('droid',24),species:'Droid',speciesId:'droid'};
 let s={...life(12),relationships:[minor,b,d]};
 for(let i=0;i<4;i++){const old=s;s=tickSocialGalaxy(old,advance(old),c);}
 assert.ok(socialBook(s).edges.every(e=>e.kind!=='romance'));
 assert.equal(canCourtRelationship(s,b),false);
 const n=tickContactLives(s,advance(s),c);
 assert.ok(n.relationships.find(r=>r.id==='droid')?.autonomousLife);
 assert.equal(n.relationships.find(r=>r.id==='droid')?.autonomousLife?.partner,undefined);
 const edge=arc(s,minor,b,'romance');
 assert.equal(readSocialGalaxy(network(s,edge),s)?.edges.length,0);
});

test('NPC ambition encourages real personal progress, and an accounted loan can only transfer their actual savings',()=>{
 const a={...person('a'),autonomousLife:{...person('a').autonomousLife!,savings:200}};
 const s={...life(),relationships:[a]};
 const n=talkToPerson(s,a.id,s.currentYear,'encourage');
 assert.equal(n.credits,s.credits);assert.equal(n.actionsRemaining,s.actionsRemaining-1);
 assert.ok(goalProgress(n,n.relationships[0])>goalProgress(s,a));
 assert.equal(conversationOptions(n,n.relationships[0]).every(x=>!!x.lock),true);
 const loan=interactWithRelationship(s,a.id,'ask_loan',()=>0);
 assert.ok(loan.success);assert.ok(loan.state.credits-s.credits<=200);
 assert.equal(200-loan.state.relationships[0].autonomousLife!.savings,loan.state.credits-s.credits);
});

test('betrayal is a personal breach, not a free windfall or reclassification of family; detained children cannot be married autonomously',()=>{
 const a={...person('a'),affinity:25},kid={...person('child',24,'Child'),isChild:true,affinity:15,detained:true};
 const s={...life(40),relationships:[kid,a]};
 const e=evaluateNpcBetrayalEvent(s,()=>0.01)!;
 assert.ok(e.id.startsWith('npc_betrayal__a__'));assert.ok(e.choices.every(x=>(x.success_outcome?.credits_delta??0)===0));
 const n=applyNpcBetrayalPostChoice(s,e.id,'betrayal_expose');
 assert.equal(n.relationships[0].role,'Child');assert.equal(n.relationships[1].role,'Rival');
 assert.ok(bondFor(n,n.relationships[1]).grievance>=20);
 const tick=tickNpcAutonomyYear(s,()=>0.01);assert.equal(tick.relationships[0].married,undefined);
});

test('new people moments preserve the existing workshop and all age-gated destinations',()=>{
 let s={...life(26),dock:{letter:'Your family left a workshop invitation.'},relationships:[person('a'),person('b')]};
 const e=arc(s,s.relationships[0],s.relationships[1]);s={...s,socialGalaxy:network(s,e)};
 const stories=lifeStories(s,c,true);
 assert.ok(stories.findIndex(x=>x.id==='workshop')<stories.findIndex(x=>x.id.startsWith('people-')));
 assert.ok(stories.some(x=>x.id.startsWith('people-')));
});

test('generated identities vary by actual person and remain independent of changing role, age and world',()=>{
 const identities=Array.from({length:100},(_,i)=>{
  const p={...person('generated-'+i,18+i%40),personality:undefined};
  const profile=identityFor(p);
  assert.deepEqual(identityFor({...p,role:'Retired',age:92,currentPlanetId:'naboo'}),profile);
  assert.equal(new Set(profile.values).size,2);
  return profile;
 });
 assert.equal(new Set(identities.map(p=>p.key)).size,100);
 assert.ok(new Set(identities.map(p=>p.goal)).size>=6);
 for(const trait of ['sociability','empathy','ambition','caution','principle','loyalty'] as const){
  assert.ok(identities.some(p=>p.traits[trait]<35)&&identities.some(p=>p.traits[trait]>65),trait+' varies across individuals');
 }
});

test('high affinity does not override a real grievance, and a declined romance is respected across activities',()=>{
 const s=life(),a=person('a');
 const r={...a,affinity:95,personalBond:{...bondFor(s,a),trust:35,grievance:65}};
 const n={...s,relationships:[r]};
 assert.equal(canInvite(n,r),false);assert.equal(canCourtRelationship(n,r),false);
 assert.equal(proposeWithVows(n,r.id,false).ok,false);
 assert.equal(goOnPlanetaryDate(n,r.id,c).success,false);
 assert.equal(hostCulturalWedding(n,r.id,'cantina_banquet',c).success,false);
 const declined={...a,friendsOnlyWith:s.id};
 const m={...s,relationships:[declined]};
 assert.equal(canCourtRelationship(m,declined),false);
 const repair=talkToPerson(n,r.id,s.currentYear,'repair');
 assert.equal(bondFor(repair,repair.relationships[0]).grievance,65);
 assert.equal(bondFor(repair,repair.relationships[0]).trust,35);
 assert.equal(repair.actionsRemaining,n.actionsRemaining);
 assert.equal(personalBoundaryFor(repair,repair.relationships[0])?.source,'contact');
});
