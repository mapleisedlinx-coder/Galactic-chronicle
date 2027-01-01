import test from 'node:test';
import assert from 'node:assert/strict';
import {buildCatalogForEra} from './testCatalog';
import {createCharacter,migrateCharacterState,continueAsChild,courtCompanion} from './engine';
import {identityFor,bondFor,personalBoundaryFor} from './people/personality';
import {conversationOptions,talkToPerson,peopleStories} from './people/stories';
import {activeInterwoven,tickInterwoven,interwovenStories,resolveInterwoven,setAutonomyPolicy,interwovenRecords} from './people/interwoven';
import {contactInvitationId,contactInvitations,replyToContact,tickContactLives} from './contactLives';
import {activeCircleNotices,resolveCircleNotice,tickSocialGalaxy} from './people/network';
import {familyCheckInContacts,performFamilyCheckIn} from './daily/familyCheckIn';
import {relationshipOffer,smallOption} from './yearChoices';
import {forkLife,present} from './butterfly';
import type {CharacterState as Life,RelationshipRecord as Person} from './types';
const c=buildCatalogForEra('clone_wars');
const base=(age=28):Life=>({...createCharacter(c,{name:'Boundary test',startingAge:age,eraId:'clone_wars',speciesId:'human',homeworld:'Coruscant'},()=>.52),age,currentPlanetId:'coruscant',relationships:[],actionsRemaining:4,maxActionsPerYear:4,credits:4000,pendingEventId:null,pendingTransitionId:null,pendingCareerMilestoneId:null,pendingTurningPoint:null,pendingPromotionOffer:null,prison:null});
const person=(s:Life,id='friend',age=s.age,role='Friend',place='coruscant'):Person=>{
 const p:Person={id,name:'Mira',age,role,alive:true,affinity:85,currentPlanetId:place,species:'Human',speciesId:'human'};
 return {...p,personality:identityFor(p),personalBond:{...bondFor(s,p),trust:70,grievance:0}};
};
const later=(s:Life,n=1):Life=>({...s,currentYear:s.currentYear+n,age:s.age+n,actionsRemaining:4,annualApLedger:undefined,relationships:s.relationships.map(p=>({...p,age:(p.age??0)+n}))});
test('voluntary personal boundary persists through reload and actual fork, protects same actor and expires without forced romance',()=>{
 const a=base(),r=person(a),s={...a,relationships:[r]};
 const n=talkToPerson(s,r.id,s.currentYear,'boundary',undefined,undefined,conversationOptions(s,r,c)[0].ticket,c);
 const boundary=personalBoundaryFor(n,n.relationships[0]);assert.ok(boundary);assert.equal(boundary.source,'player');assert.equal(boundary.untilYear,s.currentYear+2);
 assert.equal(n.relationships[0].affinity,r.affinity);assert.equal(bondFor(n,n.relationships[0]).trust,70);
 assert.equal(n.actionsRemaining,s.actionsRemaining);assert.equal(n.credits,s.credits);
 const loaded=migrateCharacterState(JSON.parse(JSON.stringify(n)))!;
 assert.deepEqual(personalBoundaryFor(loaded,loaded.relationships[0]),boundary);
 const branch=forkLife(loaded,'slot_1',present(loaded),'A little space',{history:'adaptive'},'boundary-fork')!;assert.deepEqual(personalBoundaryFor(branch,branch.relationships[0]),boundary);
 for(const x of [n,loaded,branch,later(n)]){
  assert.ok(conversationOptions(x,x.relationships[0],c).every(o=>o.lock));
  assert.equal(courtCompanion(x,r.id).success,false);
  assert.ok(relationshipOffer(x,x.relationships[0],'deep_talk').lock);assert.ok(smallOption(x,'keepsake',x.relationships[0]).lock);
  assert.equal(talkToPerson(x,r.id,x.currentYear,'listen'),x);
  assert.equal(performFamilyCheckIn(x).state,x);
 }
 const after=later(n,2);assert.equal(personalBoundaryFor(after,after.relationships[0]),undefined);assert.equal(conversationOptions(after,after.relationships[0],c)[0].lock,undefined);assert.equal(after.relationships[0].role,'Friend');
 const malformed=migrateCharacterState(JSON.parse(JSON.stringify({...n,relationships:[{...n.relationships[0],personalBond:{...n.relationships[0].personalBond,personalBoundary:{...boundary,identityKey:'wrong',untilYear:s.currentYear+100}}}]})))!;
 assert.equal(personalBoundaryFor(malformed,malformed.relationships[0]),undefined);
 const kid={...person(n,'child',21,'Child'),isChild:true};
 const heir=continueAsChild({...n,age:49,alive:false,relationships:[n.relationships[0],kid]},kid.id,c,()=>.42);
 assert.equal(heir.success,true,heir.message);assert.notEqual(heir.state.id,n.id);
 assert.ok(heir.state.relationships.every(p=>!personalBoundaryFor(heir.state,p)));
});
test('severely strained actual contact can refuse repair without fee or bond boost and a later willing repair uses earned trust context',()=>{
 const a=base(),p=person(a),r={...p,personalBond:{...bondFor(a,p),trust:32,grievance:65}},s={...a,relationships:[r]};
 const opt=conversationOptions(s,r,c).find(o=>o.id==='repair')!;assert.equal(opt.ap,0);assert.match(opt.detail,/not ready/);
 const n=talkToPerson(s,r.id,s.currentYear,'repair',undefined,undefined,opt.ticket,c);
 assert.equal(personalBoundaryFor(n,n.relationships[0])?.source,'contact');assert.equal(n.actionsRemaining,s.actionsRemaining);assert.equal(n.relationships[0].affinity,r.affinity);assert.equal(bondFor(n,n.relationships[0]).trust,32);assert.equal(bondFor(n,n.relationships[0]).grievance,65);assert.match(n.chronicle[0].body,/declined reconciliation/);
 const q={...p,personalBond:{...bondFor(a,p),trust:55,grievance:25}},ready={...a,relationships:[q]};
 assert.equal(talkToPerson(s,r.id,s.currentYear,'repair',undefined,undefined,conversationOptions(ready,q,c).find(x=>x.id==='repair')!.ticket,c),s,'stale repair quote cannot silently change terms');
 const fixed=talkToPerson(ready,q.id,ready.currentYear,'repair');assert.equal(fixed.actionsRemaining,ready.actionsRemaining-1);assert.ok(bondFor(fixed,fixed.relationships[0]).grievance<25);assert.ok(bondFor(fixed,fixed.relationships[0]).trust>55);assert.equal(personalBoundaryFor(fixed,fixed.relationships[0]),undefined);
});
test('actual remote correspondence remains voluntary, unknown/dead/duplicate and unrelated adult-youth contacts fail closed',()=>{
 const a=base(),remote=person(a,'remote',28,'Friend','naboo'),dead={...person(a,'dead'),alive:false},detained={...person(a,'detained'),detained:true},youth=person(a,'youth',12),child={...person(a,'child',12,'Child'),isChild:true};
 const unknown=person(a,'unknown',28,'Friend','nonexistent');
 const s={...a,relationships:[remote,dead,detained,youth,child,unknown]};
 assert.match(peopleStories({...s,relationships:[remote]},c).find(x=>x.id==='people-talk-remote')!.text,/message arrives/);
 assert.equal(conversationOptions(s,remote,c)[0].lock,undefined);
 for(const p of [dead,detained,youth,unknown])assert.ok(conversationOptions(s,p,c).every(o=>o.lock));
 assert.equal(conversationOptions(s,child,c)[0].lock,undefined);
 const adolescent=base(12),stranger=person(adolescent,'adult',28),parent=person(adolescent,'parent',35,'Parent');
 assert.ok(conversationOptions({...adolescent,relationships:[stranger]},stranger,c).every(o=>o.lock));
 assert.equal(conversationOptions({...adolescent,relationships:[parent]},parent,c)[0].lock,undefined);
 const d={...s,relationships:[remote,{...remote,id:'same-identity'}]};assert.equal(talkToPerson(d,remote.id,d.currentYear,'listen',undefined,undefined,undefined,c),d);
});
test('stale interwoven menu cannot restore older credits or act after movement/another same-contact conversation, quiet policy remains optional',()=>{
 const a=base(),r=person(a,'remote',28,'Friend','naboo'),initial={...a,relationships:[r]};
 const s=tickInterwoven(initial,later(initial),c),i=activeInterwoven(s,c)!;assert.ok(i);
 const choice=interwovenStories(s,c)[0].choices.find(x=>x.id==='listen')!;
 const changed={...s,credits:123};assert.equal(choice.run(changed).credits,123);
 const moved={...s,relationships:[{...s.relationships[0],currentPlanetId:'coruscant'}]};assert.equal(choice.run(moved),moved);
 const ordinary=talkToPerson(s,r.id,s.currentYear,'listen');assert.notEqual(ordinary,s);assert.equal(choice.run(ordinary),ordinary);
 const accepted=resolveInterwoven(s,c,i.record.id,'listen');assert.notEqual(accepted,s);assert.equal(talkToPerson(accepted,r.id,accepted.currentYear,'listen'),accepted);
 const quiet=setAutonomyPolicy(s,'minimal');assert.equal(activeInterwoven(quiet,c),undefined);assert.equal(choice.run(quiet),quiet);
});
test('family check-in only visits unique available contacts and does not secretly improve contacts who asked for space',()=>{
 const a=base(),r=person(a),q=person(a,'other'),dead={...person(a,'dead'),alive:false},detained={...person(a,'detained'),detained:true},dup=person(a,'duplicate');
 const s={...a,relationships:[r,q,dead,detained,dup,{...dup,id:'twin'}]};
 const n=talkToPerson(s,r.id,s.currentYear,'boundary');assert.deepEqual(familyCheckInContacts(n).map(p=>p.id),['other']);
 const result=performFamilyCheckIn(n);assert.ok(result.success);assert.equal(result.state.relationships[1].affinity,q.affinity+4);
 for(const ix of [0,2,3,4,5])assert.equal(result.state.relationships[ix],n.relationships[ix]);
});

test('actual offered interwoven repair records refusal and later remembers that exact choice without claiming forgiveness',()=>{
 let s:Life|undefined;
 for(let i=0;i<50;i++){const a=base(),p=person(a,'strain-'+i),r={...p,personalBond:{...bondFor(a,p),trust:30,grievance:65}},start={...a,relationships:[r]};const candidate=tickInterwoven(start,later(start),c);if(activeInterwoven(candidate,c)?.record.theme==='reconciliation'){s=candidate;break;}}
 assert.ok(s);const invite=activeInterwoven(s,c)!;assert.equal(invite.choices[0].ap,0);
 const n=resolveInterwoven(s,c,invite.record.id,'accept');assert.equal(n.actionsRemaining,s.actionsRemaining);assert.equal(personalBoundaryFor(n,n.relationships[0])?.source,'contact');assert.equal(interwovenRecords(n)[0].response,'space-requested');
 const saved=migrateCharacterState(JSON.parse(JSON.stringify(n)))!;assert.equal(interwovenRecords(saved)[0].response,'space-requested');
 const a=tickInterwoven(saved,later(saved),c),b=tickInterwoven(a,later(a),c),record=interwovenRecords(b).find(r=>r.id===invite.record.id)!;
 assert.equal(record.status,'completed');assert.match(record.callback!,/asked for space rather than accepting reconciliation/);
 assert.equal(b.relationships[0].role,'Friend');assert.equal(bondFor(b,b.relationships[0]).grievance,65);
});

test('existing optional invitation and circle reply respect active saved boundary while other NPC career and network histories continue',()=>{
 const a=base(),p=person(a,'mail');
 const invitation={id:contactInvitationId(p.id,a.currentYear,a.id),owner:a.id,contactId:p.id,route:a.id,year:a.currentYear,kind:'crisis' as const,title:'Actual crisis news',text:'A difficult year, requesting essentials.'};
 const r:Person={...p,occupation:'Dock clerk',autonomousLife:{contactId:p.id,track:'trade',careerStep:1,yearsInRole:1,income:1200,lastIncome:1200,savings:300,factionId:'independent_civilian',controller:'galactic_republic',loyalty:60,lastYear:a.currentYear,children:0,history:[],invitation}};
 const s={...a,relationships:[r]};assert.equal(contactInvitations(s).length,1);
 const n=talkToPerson(s,p.id,s.currentYear,'boundary');const saved=migrateCharacterState(JSON.parse(JSON.stringify(n)))!;
 assert.equal(contactInvitations(saved).length,0);for(const reply of ['support','listen','pass'] as const)assert.equal(replyToContact(saved,invitation.id,reply),saved);
 const moved={...saved,relationships:[{...saved.relationships[0],currentPlanetId:'naboo'}]};assert.equal(contactInvitations(moved).length,0);assert.equal(replyToContact(moved,invitation.id,'support'),moved);
 const ticked=tickContactLives(moved,later(moved),c);assert.equal(ticked.relationships[0].autonomousLife?.lastYear,ticked.currentYear);assert.equal(contactInvitations(ticked).length,0);assert.ok(personalBoundaryFor(ticked,ticked.relationships[0]));
 let pair:Life|undefined;
 for(let i=0;i<50;i++){const b=base(),start={...b,relationships:[person(b,'left-'+i),person(b,'right-'+i)]};const out=tickSocialGalaxy(start,later(start),c);if(activeCircleNotices(out).length){pair=out;break;}}
 assert.ok(pair);const notice=activeCircleNotices(pair)[0],target=notice.a;
 const paused=talkToPerson(pair,target.id,pair.currentYear,'boundary');assert.notEqual(paused,pair);
 assert.equal(activeCircleNotices(paused).length,0);assert.equal(resolveCircleNotice(paused,notice.notice.id,'listen'),paused);
 const advanced=tickSocialGalaxy(paused,later(paused),c);assert.equal(advanced.socialGalaxy?.lastYear,advanced.currentYear);assert.ok(advanced.socialGalaxy?.edges.length);assert.equal(activeCircleNotices(advanced).length,0);assert.ok(personalBoundaryFor(advanced,advanced.relationships.find(x=>x.id===target.id)!));
});

test('NPC political tension requires both actual documented affiliations, not distinct raw legacy controllers',()=>{
 const a=base(),factions=['galactic_republic','cis_separatists'] as const;
 const actor=(id:string,faction:string):Person=>{const p=person(a,id);return {...p,personality:{...identityFor(p),values:['duty','community'],traits:{sociability:70,empathy:70,ambition:50,caution:50,principle:60,loyalty:65}},autonomousLife:{contactId:id,track:'trade',careerStep:1,yearsInRole:1,income:1000,lastIncome:1000,savings:500,factionId:faction,controller:faction,loyalty:80,lastYear:a.currentYear,children:0,history:[]}};};
 const start={...a,relationships:[actor('party-a',factions[0]),actor('party-b',factions[1])]},first=tickSocialGalaxy(start,later(start),c);assert.equal(first.socialGalaxy?.edges.length,1);
 const step=later(first);
 const neutral={...step,relationships:step.relationships.map(p=>({...p,autonomousLife:{...p.autonomousLife!,factionId:'independent_civilian'}}))};
 const explicit={...step,relationships:step.relationships.map(p=>({...p,autonomousLife:{...p.autonomousLife!,affiliationEvidence:{kind:'voluntary' as const,identityKey:identityFor(p).key,factionId:p.autonomousLife!.factionId,year:first.currentYear,planetId:'coruscant'}}}))};
 const raw=tickSocialGalaxy(first,step,c).socialGalaxy!.edges[0],control=tickSocialGalaxy(first,neutral,c).socialGalaxy!.edges[0],proven=tickSocialGalaxy(first,explicit,c).socialGalaxy!.edges[0];
 assert.deepEqual(raw,control,'unproven controller-derived affiliation cannot invent opposition');assert.ok(proven.affinity<raw.affinity,'actual differing affiliations under duty values change the relationship');
});
