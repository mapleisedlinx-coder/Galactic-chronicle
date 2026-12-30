import test from 'node:test';
import assert from 'node:assert/strict';
import { buildCatalogForEra } from './testCatalog';
import { createCharacter, applyForJob, resignFromJob, getRequiredPlanetsForJob, checkJobEligibility, migrateCharacterState, continueAsChild, executeJobOperation, getAvailableJobOperations } from './engine';
import { professionFor, professions } from './lifePath';
import { getJobMinimumAge } from './ageAndRoleGates';
import { isGarCloneJob } from './serviceJobCatalog';
import { syncCareerNetwork } from './careerNetwork';
import { catalogForCharacter } from './governance/registry';
import { generateProceduralAlternateEra } from './governance/alternateEras';
import { ensureGalacticTimelineState } from './governance/timeline';
import { careerArcDefinitions, careerArcBook, careerArcBands, careerArcBand, careerArcViews, tickCareerArcs, resolveCareerArc, readCareerArcs, careerArcHistory, inheritCareerArcs, type CareerArcView } from './careerArcs';
import { careerArcContext } from './careerArcs/context';
import type { CharacterState as Life, GameCatalog, JobData, RelationshipRecord } from './types';

const eraId='old_republic', c=buildCatalogForEra(eraId), cw=buildCatalogForEra('clone_wars');
let serial=0;
const allowed=(j:JobData)=>getJobMinimumAge(j)<=40&&!j.requirements.species?.length&&!j.requirements.originId&&!isGarCloneJob(j);
function base(job:JobData,catalog:GameCatalog):Life {
 const e=catalog.eras.find(e=>e.id===job.era[0])!;
 const species=isGarCloneJob(job)?'clone':job.requirements.species?.[0]??'human';
 const force=!!(job.requirements.force.requiredSensitive||job.requirements.force_sensitivity);
 const b=createCharacter(catalog,{name:'Arc QA',eraId:e.id,factionId:job.faction,speciesId:species,forceSensitive:force,startingAge:40,startingYear:e.startYear+1},()=>.5);
 return {...b,id:'arc_fixture_'+(++serial),eraId:e.id,age:40,speciesId:species,factionId:job.faction,forceSensitive:force,forceLevel:force?100:0,
   forceAlignment:job.requirements.force.allowedAlignment?.includes('dark')?-90:job.requirements.force.allowedAlignment?.includes('light')?90:0,
   originId:job.requirements.originId as Life['originId'],currentPlanetId:getRequiredPlanetsForJob(job,catalog)[0]?.id??b.currentPlanetId,
   alive:true,prison:null,retirement:null,actionsRemaining:8,credits:50000,promotionMerit:30,
   stats:{...b.stats,health:100,morale:80,intellect:100,combat:100,charisma:100},factionRep:Object.fromEntries(catalog.factions.map(f=>[f.id,90])),
   relationships:[],currentJobId:null,highestRankTier:1,yearsInCurrentJob:0,careerHistory:[],careerNetwork:undefined,careerArcs:undefined,
   pendingEventId:null,pendingTransitionId:null,pendingCareerMilestoneId:null,pendingPromotionOffer:null,pendingProceduralEvent:null,pendingTurningPoint:null};
}
// Explicit synthetic current appointment fixture backed by an exact catalog row.
// High-rank fixtures test scope/outcomes, not a claim the rank was earned in a full life.
function appointed(s:Life,job:JobData,catalog:GameCatalog,withContact=true):Life {
 let next:Life={...s,currentJobId:job.id,highestRankTier:job.rankTier,yearsInCurrentJob:0,careerNetwork:undefined,
   careerHistory:[{jobId:job.id,title:job.title,factionId:job.faction,rankTier:job.rankTier,startYear:s.currentYear,endYear:null,yearsServed:0}]};
 next=syncCareerNetwork(next,catalogForCharacter(catalog,next));
 assert.ok(next.careerNetwork?.active,'real appointment '+job.id);
 if(withContact){
  const r:RelationshipRecord={id:'peer-'+s.id,name:'Mira QA',role:'Coworker',age:35,alive:true,affinity:60,species:'Human',speciesId:'human',workplaceEmployer:next.careerNetwork.active.id,currentPlanetId:next.currentPlanetId};
  next={...next,relationships:[r]};
 }
 return next;
}
function fixture(job:JobData,catalog=c,contact=true):Life{return appointed(base(job,catalog),job,catalog,contact)}
// Advance the calendar/appointment clock deliberately, without rolling unrelated life events.
function later(s:Life,n:number,catalog=c):Life {
 return tickCareerArcs({...s,currentYear:s.currentYear+n,age:s.age+n,actionsRemaining:8,yearsInCurrentJob:s.currentJobId?s.yearsInCurrentJob+n:0,
   careerHistory:s.careerHistory.map(h=>h.endYear===null?{...h,yearsServed:h.yearsServed+n}:h)},catalog);
}
function view(s:Life,stage:CareerArcView['stage'],catalog=c,id?:string):CareerArcView {
 const v=careerArcViews(s,catalog).find(v=>v.stage===stage&&(!id||v.id===id));
 assert.ok(v,'Missing '+stage+' '+(id??'')+' in '+s.eraId+', '+s.age+', '+s.currentJobId+': '+JSON.stringify(careerArcViews(s,catalog).map(v=>[v.id,v.stage])));return v;
}
function unchangedRole(before:Life,after:Life){
 assert.equal(after.currentJobId,before.currentJobId);assert.equal(after.highestRankTier,before.highestRankTier);
 assert.equal(after.factionId,before.factionId);assert.equal(after.currentPlanetId,before.currentPlanetId);
 assert.equal(after.credits,before.credits);assert.deepEqual(after.factionRep,before.factionRep);
 assert.deepEqual(after.professionMastery,before.professionMastery);assert.deepEqual(after.careerHistory,before.careerHistory);
 assert.deepEqual(after.electionState,before.electionState);assert.deepEqual(after.businessEmpire,before.businessEmpire);
 assert.equal(after.relationships.length,before.relationships.length,'no fabricated contact');
}
function settle(s:Life,v:CareerArcView,choice:string,catalog=c){
 const o=v.choices.find(o=>o.id===choice);assert.ok(o&&!o.lock,v.id+'/'+choice+' '+(o?.lock??'missing'));
 const r=resolveCareerArc(s,catalog,v.ticket,choice);assert.ok(r.success,r.message);assert.notEqual(r.state,s);
 unchangedRole(s,r.state);
 const rc=careerArcBook(r.state).arcs.find(a=>a.id===v.id)?.receipts.at(-1);assert.ok(rc,'lost receipt '+v.id+' '+choice);
 assert.equal(s.actionsRemaining-r.state.actionsRemaining,rc.ap);assert.equal((r.state.promotionMerit??0)-(s.promotionMerit??0),rc.merit);
 assert.equal(r.state.stats.morale-s.stats.morale,rc.morale);
 if(rc.personId){const before=s.relationships.find(x=>x.id===rc.personId)!;const after=r.state.relationships.find(x=>x.id===rc.personId)!;assert.ok(before&&after);assert.equal(after.affinity-before.affinity,rc.affinity);}
 else assert.deepEqual(r.state.relationships,s.relationships);
 assert.equal(resolveCareerArc(r.state,catalog,v.ticket,choice).state,r.state,'replay blocked');
 return {s:r.state,receipt:rc};
}
function familyJob(f:keyof typeof professions){const j=c.jobs.find(j=>allowed(j)&&professionFor(j)===f&&careerArcBand(j.rankTier)===1)??c.jobs.find(j=>allowed(j)&&professionFor(j)===f);assert.ok(j,'missing '+f);return j}

test('all 22 distinct authored arcs in 11 professions run real decision, later return and private legacy paths',()=>{
 assert.equal(careerArcDefinitions.length,22);assert.equal(new Set(careerArcDefinitions.map(d=>d.id)).size,22);
 const exercised=new Set<string>();
 for(const family of Object.keys(professions) as (keyof typeof professions)[]){
  const defs=careerArcDefinitions.filter(d=>d.profession===family);assert.equal(defs.length,2,family);
  const job=familyJob(family);
  for(const which of [0,1]){
   let s=tickCareerArcs(fixture(job),c);
   if(which===1){const first=view(s,'decision');const r=settle({...s,actionsRemaining:0},first,'decline');assert.equal(r.receipt.outcome,'declined');assert.equal(r.receipt.ap,0);s=later(r.s,2);}
   const opening=view(s,'decision');const def=defs.find(d=>d.id===opening.id);assert.ok(def);exercised.add(def.id);
   assert.equal(opening.title,def.title);assert.ok(opening.text.includes(job.title));assert.equal(new Set(def.approaches.map(a=>a.mode)).size,3);
   const op=def.approaches.find(a=>a.mode==='performance')!;
   const decided=settle(s,opening,op.id);assert.equal(decided.receipt.outcome,'success');assert.equal(decided.receipt.ap,1);assert.ok(decided.receipt.merit>0);
   assert.ok(!careerArcViews(decided.s,c).some(v=>v.stage==='return'));
   const returning=later(decided.s,1),rv=view(returning,'return',c,opening.id);assert.ok(rv.text.includes(decided.receipt.summary));
   const follow=settle(returning,rv,'followup');assert.equal(follow.receipt.outcome,'success');
   assert.ok(!careerArcViews(later(follow.s,1),c).some(v=>v.id===opening.id&&v.stage==='legacy'));
   const legacy=later(follow.s,2),lv=view(legacy,'legacy',c,opening.id);const closed=settle(legacy,lv,'private');
   assert.equal(closed.receipt.ap,0);assert.equal(careerArcBook(closed.s).arcs.find(a=>a.id===opening.id)?.closedReason,'completed');
  }
 }
 assert.equal(exercised.size,22);
});

test('all real available family/rank-band combinations respect job scope and age/species/allegiance/era gates',()=>{
 const bands=new Set<number>(),tested=new Set<string>();
 for(const j of c.jobs){const family=professionFor(j),band=careerArcBand(j.rankTier),key=family+':'+band;if(tested.has(key)||!allowed(j))continue;tested.add(key);bands.add(band);
   const s=tickCareerArcs(fixture(j),c),ctx=careerArcContext(s,c);assert.ok(ctx,j.id);assert.equal(ctx.origin.band,band);
   const v=view(s,'decision');assert.ok(v.scope.includes(careerArcBands[band].name));assert.ok(v.scope.includes(careerArcBands[band].scope));
   const def=careerArcDefinitions.find(d=>d.id===v.id)!;const r=settle(s,v,def.approaches.find(a=>a.mode==='performance')!.id);assert.equal(r.receipt.outcome,'success');
 }
 assert.equal(bands.size,5);assert.ok(tested.size>=40,'Only '+tested.size+' actual combinations');
 const s=fixture(familyJob('technical')),v=view(s,'decision');
 for(const bad of [{...s,age:17},{...s,alive:false},{...s,prison:{} as never},{...s,retirement:{} as never},{...s,pendingEventId:'busy'},{...s,sandboxRules:{challenge:0}},{...s,eraId:'legacy_era'},{...s,currentJobId:null},{...s,careerNetwork:undefined},{...s,id:'different-owner'}]){
  assert.equal(careerArcContext(bad,c),undefined);assert.equal(resolveCareerArc(bad,c,v.ticket,v.choices[0].id).state,bad);
 }
 const clone=cw.jobs.find(j=>isGarCloneJob(j))!;const cloneState=fixture(clone,cw);assert.ok(careerArcContext(cloneState,cw));assert.equal(careerArcContext({...cloneState,speciesId:'human'},cw),undefined);
 const forceJob=c.jobs.find(j=>allowed(j)&&professionFor(j)==='force'&&j.requirements.force.requiredSensitive)!;const f=fixture(forceJob);assert.equal(careerArcContext({...f,forceSensitive:false},c),undefined);
 const militaryJob=c.jobs.find(j=>allowed(j)&&professionFor(j)==='military'&&j.faction!=='independent_civilian'&&!j.civilianInstitution)!;const m=fixture(militaryJob);assert.equal(careerArcContext({...m,factionId:'independent_civilian'},c),undefined);
});

test('weak performance fails with real disclosed cost, repair returns two years later; lost role can only archive',()=>{
 const s0=fixture(familyJob('medical')),s={...s0,stats:{...s0.stats,intellect:0,combat:0,charisma:0},forceLevel:0};
 const v=view(s,'decision'),def=careerArcDefinitions.find(d=>d.id===v.id)!,p=def.approaches.find(a=>a.mode==='performance')!;
 const blocked={...s,actionsRemaining:0};assert.equal(resolveCareerArc(blocked,c,v.ticket,p.id).state,blocked);
 const failed=settle(s,v,p.id);assert.equal(failed.receipt.outcome,'failure');assert.equal(failed.receipt.ap,1);assert.ok(failed.receipt.merit<=0);assert.ok(failed.receipt.morale<0);
 assert.ok(!careerArcViews(later(failed.s,1),c).some(x=>x.stage==='return'&&x.id===v.id));
 const due=later(failed.s,2),rv=view(due,'return',c,v.id);assert.ok(rv.choices.some(o=>o.id==='repair'&&!o.lock));
 const recovered=settle({...due,stats:{...due.stats,intellect:100,combat:100,charisma:100},forceLevel:100},rv,'repair');assert.equal(recovered.receipt.outcome,'recovered');
 const unemployed=resignFromJob(due,c),old=view(unemployed,'return',c,v.id);assert.ok(old.choices.find(o=>o.id==='repair')?.lock);assert.equal(resolveCareerArc(unemployed,c,rv.ticket,'repair').state,unemployed);
 const archived=settle(unemployed,old,'archive');assert.equal(archived.receipt.ap,0);assert.equal(archived.receipt.merit,0);assert.equal(archived.s.currentJobId,null);
});

test('collaboration affects only the actual contact and cannot revive or fabricate a colleague',()=>{
 const s=fixture(familyJob('research')),v=view(s,'decision'),def=careerArcDefinitions.find(d=>d.id===v.id)!,choice=def.approaches.find(a=>a.mode==='collaboration')!;
 assert.match(v.personLabel??'',/Mira QA/);
 const r=settle(s,v,choice.id);assert.equal(r.receipt.outcome,'success');assert.equal(r.receipt.personId,s.relationships[0].id);assert.ok(r.receipt.affinity>0);
 for(const bad of [{...s,relationships:[]},{...s,relationships:s.relationships.map(r=>({...r,alive:false}))},{...s,relationships:s.relationships.map(r=>({...r,detained:true}))},{...s,relationships:s.relationships.map(r=>({...r,workplaceEmployer:'unrelated'}))}]){
   assert.equal(resolveCareerArc(bad,c,v.ticket,choice.id).state,bad);
   const fresh=view(bad,'decision');assert.ok(fresh.choices.find(o=>o.id===choice.id)?.lock);
 }
 const due=later(r.s,1),dead={...due,relationships:due.relationships.map(r=>({...r,alive:false}))},rv=view(dead,'return',c,v.id);
 assert.ok(rv.choices.find(o=>o.id==='followup')?.lock);const archived=settle(dead,rv,'archive');assert.deepEqual(archived.s.relationships,dead.relationships);
});

test('evidence requires actual earned duty proof, real hire/rehire cannot replay an old ticket',()=>{
 const j=c.jobs.find(j=>j.rankTier===1&&j.faction==='independent_civilian'&&allowed(j))!;assert.ok(j);
 const start=base(j,c);assert.ok(checkJobEligibility(start,j,c).eligible,checkJobEligibility(start,j,c).reasons.join(';'));
 const hired=applyForJob(start,j.id,c);assert.ok(hired.success,hired.message);
 const s=tickCareerArcs(hired.state,c),v=view(s,'decision'),def=careerArcDefinitions.find(d=>d.id===v.id)!,evidence=def.approaches.find(a=>a.mode==='evidence')!;
 const empty=settle(s,v,evidence.id);assert.equal(empty.receipt.outcome,'failure');assert.equal(empty.receipt.ap,0);
 const duty=getAvailableJobOperations(s,c)[0];assert.ok(duty);const performed=executeJobOperation(s,duty.id,c,()=>0);assert.ok(performed.success&&performed.passed);
 const earned=view(performed.state,'decision'),accepted=settle(performed.state,earned,evidence.id);assert.equal(accepted.receipt.outcome,'success');assert.equal(accepted.receipt.ap,0);
 const left=resignFromJob(s,c);assert.equal(left.currentJobId,null);const rehire=applyForJob(left,j.id,c);assert.ok(rehire.success,rehire.message);
 assert.equal(rehire.state.currentJobId,s.currentJobId);assert.equal(rehire.state.currentYear,s.currentYear);assert.equal(resolveCareerArc(rehire.state,c,v.ticket,evidence.id).state,rehire.state);
});

test('alternate timeline same-ID stale ticket, real encoded identity roundtrip, malformed receipts, and inheritance isolation',()=>{
 const seed=fixture(familyJob('civic'));const alternate=generateProceduralAlternateEra(seed,c,undefined,()=>.5),job=alternate.proceduralJobs[0];assert.ok(job.id.includes('%5F'),'generated owner namespace');
 const a=appointed({...seed,careerArcs:undefined,galacticState:{...ensureGalacticTimelineState(seed,c),timelineMode:'divergent',activeAlternateEra:alternate}},job,c);
 const s=tickCareerArcs(a,c),v=view(s,'decision');
 const b={...s,galacticState:{...s.galacticState!,activeAlternateEra:{...alternate,id:alternate.id+'-other-fork'}}};
 assert.equal(b.currentJobId,s.currentJobId);assert.equal(resolveCareerArc(b,c,v.ticket,'decline').state,b);
 const renamed={...job,title:job.title+' · Different appointment'},sameIdOther={...s,careerHistory:s.careerHistory.map(h=>({...h,title:renamed.title})),galacticState:{...s.galacticState!,activeAlternateEra:{...alternate,proceduralJobs:[renamed,...alternate.proceduralJobs.slice(1)]}}};
 assert.equal(resolveCareerArc(sameIdOther,c,v.ticket,'decline').state,sameIdOther);
 const def=careerArcDefinitions.find(d=>d.id===v.id)!,won=settle(s,v,def.approaches.find(a=>a.mode==='performance')!.id);
 const book=careerArcBook(won.s);assert.equal(book.arcs[0].origin.jobId,job.id);assert.equal(readCareerArcs({...book,owner:'wrong'},won.s.id,won.s.currentYear,won.s.age),undefined);
 const broken={...book,arcs:book.arcs.map(a=>({...a,receipts:a.receipts.map(r=>({...r,ap:99}))}))};assert.equal(readCareerArcs(broken,won.s.id,won.s.currentYear,won.s.age)?.arcs.length,0);
 const loaded=migrateCharacterState(JSON.parse(JSON.stringify(won.s)));assert.ok(loaded);assert.equal(careerArcBook(loaded).arcs[0]?.origin.jobId,job.id);assert.equal(resolveCareerArc(loaded,c,v.ticket,won.receipt.choice).state,loaded);
 const due=later(loaded,1),rv=view(due,'return',c,v.id),r=settle(due,rv,'followup'),done=later(r.s,2),lv=view(done,'legacy',c,v.id),parent=settle(done,lv,'preserve').s;
 assert.ok(careerArcHistory(parent).length>=3);
 const fresh=base(familyJob('civic'),c),memory=inheritCareerArcs(parent,fresh),inherited=careerArcBook(memory);assert.equal(inherited.owner,fresh.id);assert.equal(inherited.arcs.length,0);assert.ok(inherited.inherited);
 const iv=view(memory,'inherited'),remembered=resolveCareerArc(memory,c,iv.ticket,'remember');assert.ok(remembered.success);unchangedRole(memory,remembered.state);assert.equal(careerArcBook(remembered.state).inherited?.resolved,true);
 const child:RelationshipRecord={id:'arc-child',name:'Heir QA',role:'Child',isChild:true,age:20,alive:true,affinity:75,species:'Human',speciesId:'human',currentPlanetId:parent.currentPlanetId};
 const next=continueAsChild({...parent,alive:false,relationships:[...parent.relationships,child]},child.id,c,()=>.5);assert.ok(next.success,next.message);assert.equal(careerArcBook(next.state).owner,next.state.id);assert.equal(careerArcBook(next.state).arcs.length,0);assert.ok(careerArcBook(next.state).inherited);assert.equal(resolveCareerArc(next.state,c,lv.ticket,'preserve').state,next.state);
});
