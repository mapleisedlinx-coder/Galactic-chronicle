import assert from 'node:assert/strict';
import test from 'node:test';
import { applyForJob,createCharacter,migrateCharacterState,resignFromJob } from './engine';
import { checkJobEligibility } from './simulation/employment';
import { buildCatalogForEra,makeSeededRng } from './testCatalog';
import { continueAsChild } from './dynasty/succession';
import { createHeirFromDynastyVault } from './expansion/dynastyVault';
import { meetWorkplaceTeam } from './workplaceStories';
import {
  careerArcBook,careerArcDefinitions,careerArcViews,careerArcHistory,inheritCareerArcs,
  quoteCareerArc,resolveCareerArc,tickCareerArcs,
} from './careerArcs';
import { readCareerArcs } from './careerArcs/state';
import { professionFor } from './lifePath';
import { lifeStories } from './lifeStories';
import type { CharacterState } from './types';
const catalog=buildCatalogForEra('age_of_rebellion');
function adult():CharacterState {
  return {...createCharacter(catalog,{name:'Arc QA',eraId:'age_of_rebellion',speciesId:'human',factionId:'independent_civilian',homeworld:'Coruscant',startingAge:28},()=>.44),
    stats:{health:90,morale:80,intellect:95,combat:95,charisma:95},credits:50000,actionsRemaining:4,
    pendingEventId:null,pendingTransitionId:null,pendingCareerMilestoneId:null,pendingPromotionOffer:null,
    pendingTurningPoint:null,pendingProceduralEvent:null,relationships:[]};
}
function hired():CharacterState {
  const base=adult();
  const job=catalog.jobs.find(j=>j.faction==='independent_civilian'&&j.rankTier<=2&&professionFor(j)==='medical'&&checkJobEligibility(base,j,catalog).eligible)!;
  assert.ok(job,'actual eligible medical appointment');
  const result=applyForJob(base,job.id,catalog);
  assert.ok(result.success,result.message);
  return result.state;
}
const later=(s:CharacterState,n:number):CharacterState=>({...s,currentYear:s.currentYear+n,age:s.age+n,actionsRemaining:4});
const opening=(s:CharacterState)=>careerArcViews(s,catalog).find(v=>v.stage==='decision')!;
const byMode=(id:string,mode:string)=>careerArcDefinitions.find(d=>d.id===id)!.approaches.find(a=>a.mode===mode)!.id;

test('a genuine appointment offers distinct actual-work, colleague and evidence choices, never new money or mastery proof',()=>{
  const s=meetWorkplaceTeam(hired(),catalog).state;
  const before=structuredClone(s);
  const view=opening(s);
  assert.ok(view);
  const performance=byMode(view.id,'performance'),collab=byMode(view.id,'collaboration'),evidence=byMode(view.id,'evidence');
  assert.match(view.text,/Clinic|Medical|Care/i);
  assert.deepEqual(s,before);
  assert.match(quoteCareerArc(s,catalog,view.ticket,performance)!.detail,/1 AP/);
  const work=resolveCareerArc(s,catalog,view.ticket,performance);
  assert.ok(work.success,work.message);assert.equal(work.state.actionsRemaining,s.actionsRemaining-1);
  assert.equal(work.state.credits,s.credits);assert.equal(work.state.currentJobId,s.currentJobId);
  assert.equal(work.state.professionMastery,s.professionMastery);
  assert.equal(careerArcBook(work.state).arcs[0]?.receipts[0]?.outcome,'success');
  assert.ok((work.state.promotionMerit??0)>(s.promotionMerit??0));
  const shared=resolveCareerArc(s,catalog,view.ticket,collab);assert.ok(shared.success,shared.message);
  assert.equal(shared.state.actionsRemaining,s.actionsRemaining-1);
  assert.equal(shared.state.promotionMerit,s.promotionMerit);
  const person=careerArcBook(shared.state).arcs[0]?.origin.personId;
  assert.ok(person);
  assert.ok(shared.state.relationships.find(p=>p.id===person)!.affinity>s.relationships.find(p=>p.id===person)!.affinity);
  const recorded=resolveCareerArc(s,catalog,view.ticket,evidence);
  assert.ok(recorded.success);assert.equal(recorded.state.actionsRemaining,s.actionsRemaining);
  assert.equal(careerArcBook(recorded.state).arcs[0]?.receipts[0]?.outcome,'failure');
  assert.equal(recorded.state.professionMastery,s.professionMastery);
  assert.equal(recorded.state.currentJobId,s.currentJobId);
  assert.equal(resolveCareerArc(work.state,catalog,view.ticket,performance).state,work.state);
  const story=lifeStories(s,catalog,true).find(v=>v.id==='career-arc-'+view.id)!;
  assert.ok(story);assert.equal(story.choices.find(r=>r.id===performance)!.run(work.state),work.state);
});

test('stale, blocked, cross-route and post-departure decisions are rejected; return and inheritance are factual only',()=>{
  const s=hired(),view=opening(s),performance=byMode(view.id,'performance');
  for(const blocked of [
    {...s,pendingEventId:'open'}, {...s,actionsRemaining:0}, later(s,1),
    {...s,timeline:{...s.timeline,id:'alternate'} as NonNullable<CharacterState['timeline']>},
    {...s,age:17},resignFromJob(s,catalog),
  ]){
    assert.equal(resolveCareerArc(blocked,catalog,view.ticket,performance).state,blocked);
  }
  const first=resolveCareerArc(s,catalog,view.ticket,performance).state;
  const restored=migrateCharacterState(JSON.parse(JSON.stringify(first)))!;
  assert.equal(careerArcHistory(restored).length,1);
  const old=careerArcBook(restored).arcs[0];
  const former=later(resignFromJob(restored,catalog),old.dueYear-restored.currentYear);
  const ret=careerArcViews(former,catalog).find(v=>v.stage==='return')!;
  assert.ok(ret, 'retrospective survives job loss');
  assert.ok(ret.choices.find(o=>o.id==='followup')?.lock);
  const archive=resolveCareerArc(former,catalog,ret.ticket,'archive');
  assert.ok(archive.success);assert.equal(archive.state.actionsRemaining,former.actionsRemaining);
  assert.equal(archive.state.currentJobId,null);assert.equal(archive.state.credits,former.credits);
  const third=later(archive.state,2),legacy=careerArcViews(third,catalog).find(v=>v.stage==='legacy')!;
  assert.ok(legacy);
  const closed=resolveCareerArc(third,catalog,legacy.ticket,'preserve').state;
  assert.equal(careerArcBook(closed).arcs[0].closedReason,'completed');
  assert.equal(careerArcHistory(closed).length,3);
  assert.equal(closed.milestoneArchive?.entries.filter(x=>x.title.startsWith('Career anthology')).length,3);
  const heir=inheritCareerArcs(closed,{...adult(),id:'young-heir',age:6});
  assert.equal(careerArcBook(heir).arcs.length,0);assert.ok(careerArcBook(heir).inherited);
  assert.equal(careerArcViews(heir,catalog).length,0);
  assert.equal(heir.promotionMerit,adult().promotionMerit);
  const parent={...closed,relationships:[...closed.relationships,{
    id:'actual-child',name:'Rin',role:'Child',species:'Human',speciesId:'human',age:6,affinity:80,alive:true,isChild:true,
  }]};
  const realChild=continueAsChild(parent,'actual-child',catalog,makeSeededRng(42));
  assert.ok(realChild.success,realChild.message);
  const vault=createHeirFromDynastyVault(parent,catalog,'New heir');
  for(const successor of [realChild.state,vault]){
    const book=careerArcBook(successor);
    assert.equal(book.owner,successor.id);assert.notEqual(successor.id,parent.id);
    assert.deepEqual(book.arcs,[]);assert.ok(book.inherited?.summary.includes(parent.careerArcs!.arcs[0].origin.jobTitle));
    assert.ok(!book.offer);assert.ok(!successor.milestoneArchive?.entries.some(e=>e.title.startsWith('Career anthology')));
  }
});

test('offer pacing, decline and malformed imported records cannot duplicate benefits',()=>{
  const s=hired(),tick=tickCareerArcs(s,catalog),a=opening(tick);
  assert.ok(a);assert.equal(tickCareerArcs(tick,catalog),tick);
  const decline=resolveCareerArc(tick,catalog,a.ticket,'decline').state;
  assert.equal(careerArcBook(decline).arcs[0].closedReason,'declined');
  assert.equal(careerArcViews(later(decline,1),catalog).length,0);
  const next=opening(tickCareerArcs(later(decline,2),catalog));
  assert.ok(next);assert.notEqual(next.id,a.id);
  const malformed=structuredClone(decline.careerArcs!);
  malformed.arcs[0].receipts[0].year=Infinity;
  assert.equal(readCareerArcs(malformed,decline.id,decline.currentYear,decline.age)?.arcs.length,0);
  assert.equal(readCareerArcs(decline.careerArcs,'another-owner',decline.currentYear,decline.age),undefined);
  for(const field of ['specialty','outcome']){
    const bad=JSON.parse(JSON.stringify(decline.careerArcs));
    if(field==='specialty')bad.arcs[0].origin.specialty={toString:null};
    else bad.arcs[0].receipts[0].outcome={toString:null};
    assert.equal(readCareerArcs(bad,decline.id,decline.currentYear,decline.age)?.arcs.length,0);
  }
});
