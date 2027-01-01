import test from 'node:test';
import assert from 'node:assert/strict';
import {buildCatalogForEra,makeSeededRng} from './testCatalog';
import {ageUpYear,createCharacter,migrateCharacterState} from './engine';
import {generateFamilyBackgroundSeed} from './familyLore';
import {resolveTurningPointChoice} from './dramaticPacing';
import {bondFor,identityFor,recordPersonInteraction} from './people/personality';
import {peopleStories,conversationOptions,pendingRelationshipCallback,talkToPerson,tickRelationshipCallbacks} from './people/stories';
import {featuredYearMoments,yearAgenda,yearMomentDue,yearMomentCategory,yearMomentPayoff,canAdvanceQuietYear,yearSessionKey,stepKey,type YearMoment} from './yearAgenda';
import {forkLife,present} from './butterfly';
import {inheritSocialGalaxy} from './people/network';
import type {CharacterState as Life} from './types';
const c=buildCatalogForEra('old_republic');
function ward(age=6){const family=generateFamilyBackgroundSeed(c,{characterName:'Ward',eraId:'old_republic',speciesId:'human',homeworld:'Coruscant',factionId:'independent_civilian',startingAge:age,forcedStructure:'two_parents'},makeSeededRng(112));return createCharacter(c,{name:'Ward',eraId:'old_republic',speciesId:'human',factionId:'independent_civilian',homeworld:'Coruscant',startingAge:age,familySeed:family,sandboxRules:{difficulty:'survival',childMortality:'off',frequency:0,instability:0}},makeSeededRng(82055));}
const round=(s:Life)=>migrateCharacterState(JSON.parse(JSON.stringify(s)),false)!;
const get=(s:Life,id:string)=>s.relationships.find(r=>r.id===id)!;
const due=(s:Life,n=1):Life=>({...s,age:s.age+n,currentYear:s.currentYear+n,relationships:s.relationships.map(p=>({...p,age:(p.age??0)+n}))});

test('actual childhood care creates one factual source-bound optional memory, survives annual progression, reload and fork; no extra trust/debit',()=>{
 const start=ward(),event=ageUpYear({...start,stats:{...start.stats,health:12}},c,()=>0);assert.ok(event.guardianRescue?.guardianId);const id=event.guardianRescue.guardianId!;
 const prior=bondFor(event,get(event,id));const saved=round(event);const choice=saved.pendingTurningPoint!.choices.find(v=>v.id.startsWith('stabilize/'))!;
 const cared=resolveTurningPointChoice(saved,choice.id,c).state;assert.ok(cared.alive);assert.equal(cared.credits,event.credits);assert.equal(cared.actionsRemaining,event.actionsRemaining);const g=get(cared,id),b=bondFor(cared,g);
 assert.equal(b.trust,prior.trust);assert.equal(b.grievance,prior.grievance);const a=b.anchors?.find(v=>v.sourceId===cared.guardianRescueReceipts?.[0].id);assert.ok(a);assert.equal(pendingRelationshipCallback(cared,g,c),undefined);assert.equal(cared.guardianRescueReceipts?.[0].guardianId,id);
 let n=cared;for(let i=0;i<2;i++){const next=ageUpYear(n,c,()=>.99);assert.equal(next.age,n.age+1);assert.equal(next.currentYear,n.currentYear+1);assert.equal(next.guardianRescue,undefined);n=round(next);}
 const person=get(n,id),anchor=pendingRelationshipCallback(n,person,c);assert.equal(anchor?.id,a.id);
 const agenda=yearAgenda(n,c),m=agenda.find(v=>v.story?.payoff?.sourceId===a.id);assert.ok(m);assert.equal(yearMomentDue(m),false);assert.equal(yearMomentCategory(m),'relationships');assert.ok(featuredYearMoments(agenda).includes(m));
 assert.ok(m.story?.text.includes(a.text));const opted=m.story!.choices.find(x=>x.id==='listen')!;const branch=forkLife(n,'slot_1',present(n),'Care branch',{history:'adaptive'},'care-rhythm-fork')!;assert.ok(branch);assert.notEqual(yearSessionKey(n),yearSessionKey(branch));assert.equal(opted.run(branch),branch,'parent quote cannot cross branch');
 const branchMoment=yearAgenda(branch,c).find(v=>v.story?.payoff?.sourceId===a.id)!;assert.ok(branchMoment);const responded=branchMoment.story!.choices.find(x=>x.id==='listen')!.run(branch);assert.equal(responded.credits,branch.credits);assert.equal(responded.actionsRemaining,branch.actionsRemaining);assert.equal(bondFor(responded,get(responded,id)).callbackReceipts?.[0].anchorId,a.id);assert.equal(pendingRelationshipCallback(round(responded),get(responded,id),c),undefined);
 // Source link is not authority: an injected mismatched guardian receipt cannot open a memory.
 const foreign={...n,guardianRescueReceipts:n.guardianRescueReceipts!.map(v=>({...v,guardianId:'fake-guardian'}))};assert.equal(pendingRelationshipCallback(foreign,person,c),undefined);
});

test('old ordinary source survives optional delay; duplicate, unknown place, stale correspondence, and closed archive cannot fake a conversation',()=>{
 const base=ward(10);const p=base.relationships.find(r=>r.alive)!;const withAnchor=recordPersonInteraction(base,p,'school_project','An actual school project together.');const origin={...base,relationships:base.relationships.map(r=>r.id===p.id?withAnchor:r)};
 const two=round(due(origin,2)),current=get(two,p.id),a=pendingRelationshipCallback(two,current,c)!;assert.ok(a);const options=conversationOptions(two,current,c),listen=options.find(o=>o.id==='listen')!;
 const remote={...two,relationships:two.relationships.map(r=>r.id===p.id?{...r,currentPlanetId:'naboo'}:r)};
 assert.equal(talkToPerson(remote,p.id,two.currentYear,'listen',a.id,two.id,listen.ticket,c),remote);
 const far=get(remote,p.id),fresh=conversationOptions(remote,far,c).find(o=>o.id==='listen')!;assert.match(peopleStories(remote,c).find(s=>s.payoff?.sourceId===a.id)!.text,/correspondence/);
 const heard=talkToPerson(remote,p.id,remote.currentYear,'listen',a.id,remote.id,fresh.ticket,c);assert.notEqual(heard,remote);assert.equal(heard.currentPlanetId,remote.currentPlanetId);assert.equal(heard.credits,remote.credits);
 const double={...two,relationships:[...two.relationships,{...current,id:'duplicate',personality:identityFor(current)}]};assert.equal(pendingRelationshipCallback(double,current,c),undefined);
 const unknown={...two,relationships:two.relationships.map(r=>r.id===p.id?{...r,currentPlanetId:'unknown'}:r)};assert.equal(pendingRelationshipCallback(unknown,get(unknown,p.id),c),undefined);
 const busy={...two,pendingEventId:'mandatory-fixture'};assert.equal(pendingRelationshipCallback(busy,current,c),undefined);
 const three=tickRelationshipCallbacks(busy,due({...busy,pendingEventId:null},1),c);assert.equal(pendingRelationshipCallback(three,get(three,p.id),c)?.id,a.id);
 const end=tickRelationshipCallbacks(two,due(two,3),c);assert.equal(bondFor(end,get(end,p.id)).callbackClosures?.[0].reason,'window-passed');assert.equal(bondFor(end,get(end,p.id)).trust,bondFor(two,current).trust);assert.equal(end.credits,two.credits);assert.equal(tickRelationshipCallbacks(two,end,c),end);
 const loaded=round(end);assert.deepEqual(bondFor(loaded,get(loaded,p.id)).callbackClosures,bondFor(end,get(end,p.id)).callbackClosures);assert.equal(pendingRelationshipCallback(loaded,get(loaded,p.id),c),undefined);
 const deceased={...due(two,1),relationships:two.relationships.map(r=>r.id===p.id?{...r,alive:false,age:(r.age??0)+1}:r)};const closed=tickRelationshipCallbacks(two,deceased,c);assert.equal(bondFor(closed,get(closed,p.id)).callbackClosures?.[0].reason,'contact-unavailable');assert.equal(bondFor(closed,get(closed,p.id)).callbackReceipts?.length??0,0);
 // Real heir rules strip prior person's bond rather than reassigning a conversation receipt.
 const next=inheritSocialGalaxy(heard,{...ward(10),id:'actual-heir-scope',relationships:heard.relationships});assert.equal(next.relationships.some(r=>r.personalBond?.owner===heard.id),false);
});

test('optional payoff metadata promotes real source within diverse agenda without forcing quiet-year choices',()=>{
 const story=(id:string,priority=3,payoff?:{sourceId:string;dueYear:number;expiresYear?:number},category?:NonNullable<YearMoment['story']>['category']):YearMoment=>({id:'story/'+id,title:id,label:'choice',story:{id,title:id,text:id,priority,payoff,category,choices:[{id:'ok',label:'OK',detail:'Free',run:()=>{throw Error('presentation executed action');}}]}});
 const a=story('people-talk-ordinary',3),b=story('people-talk-payoff',1,{sourceId:'old',dueYear:2,expiresYear:4},'relationships'),d=story('director-actual',1,{sourceId:'career',dueYear:1,expiresYear:3},'career'),mandatory=story('port',0),e=story('settlement-actual',3,undefined,'galaxy');
 assert.deepEqual(featuredYearMoments([a,b,d,mandatory,e]),[mandatory,b,e]); // actual career deadline already occupies career category
 assert.equal(yearMomentDue(b),false);assert.equal(yearMomentPayoff(b)?.sourceId,'old');assert.equal(yearMomentCategory(d),'career');assert.notEqual(stepKey(b.story!),stepKey({...b.story!,payoff:{sourceId:'new',dueYear:2}}));
 const s={...ward(10),stats:{...ward(10).stats,health:90},activeInjury:null};assert.ok(canAdvanceQuietYear(s,c,[b]));
});

test('oldest optional callback gets featured; another real contact can still be answered directly in the same year',()=>{
 const b=ward(12),p=b.relationships.filter(r=>r.alive!==false);assert.ok(p.length>=2);
 const first=recordPersonInteraction(b,p[0],'school_project','First actual shared school work.');
 const younger=due(b,1),second=recordPersonInteraction(younger,get(younger,p[1].id),'encourage','Actual encouragement for the other caregiver.');
 const now=due({...younger,relationships:younger.relationships.map(r=>r.id===first.id?{...first,age:(first.age??0)+1}:r.id===second.id?second:r)},3);
 const a=pendingRelationshipCallback(now,get(now,first.id),c),d=pendingRelationshipCallback(now,get(now,second.id),c);assert.ok(a&&d);assert.ok(a.year<d.year);
 const shown=peopleStories(now,c).filter(v=>!!v.payoff);assert.equal(shown.length,1);assert.equal(shown[0].payoff?.sourceId,a.id);
 const answered=shown[0].choices.find(v=>v.id==='listen')!.run();assert.equal(peopleStories(answered,c).filter(v=>!!v.payoff).length,0,'only one featured conversation per year');
 const target=get(answered,second.id),option=conversationOptions(answered,target,c).find(v=>v.id==='listen')!;assert.equal(option.anchorId,d.id);
 const both=talkToPerson(answered,target.id,answered.currentYear,'listen',d.id,answered.id,option.ticket,c);assert.notEqual(both,answered);assert.equal(bondFor(both,get(both,second.id)).callbackReceipts?.[0].anchorId,d.id);assert.equal(both.credits,now.credits);
});
