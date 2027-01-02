import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { applyForJob,resignFromJob,importGameStateFromJson, migrateCharacterState } from './engine';
import {actualCareerStation} from './careerNetwork';
import { buildCatalogForEra } from './testCatalog';
import type { CharacterState as Life, RelationshipRecord } from './types';
import { answerWorkMail, workMail } from './workMail';
import { workLetters } from './workLetters';
import {
  WORKPLACE_ARCS, createEmptyWorkplaceState, performWorkplaceAction, raiseForecast,meetWorkplaceTeam,workplaceActionLock,
  sanitizeWorkplaceState, startWorkplaceArc, workplaceContact, type WorkplaceArcId,
} from './workplaceStories';

const c=buildCatalogForEra('age_of_rebellion');
const original=importGameStateFromJson(readFileSync('scripts/fixtures/fleet.json','utf8')).state!;
const job='gcw_reb_cell_courier';
const ids=Object.keys(WORKPLACE_ARCS) as WorkplaceArcId[];
const rival: RelationshipRecord={id:'named__rival',name:'Mira Pell',role:'Rival',affinity:64,age:28,species:'Human',alive:true};
const life=():Life=>{
  const base={...structuredClone(original),relationships:[]};
  const hired=applyForJob(base,job,c);assert.ok(hired.success,hired.message);
  const station=actualCareerStation(hired.state,c)!;assert.ok(station);
  const actor={...rival,workplaceEmployer:station.employer.id,currentPlanetId:station.employer.planetId};
  return {...hired.state,yearsInCurrentJob:1,promotionMerit:15,pendingCareerMilestoneId:null,
    relationships:[{...actor,id:'other',affinity:21},{...actor}]};
};
const load=(s:Life)=>migrateCharacterState(JSON.parse(JSON.stringify(s)))!;
const year=(s:Life):Life=>({...s,age:s.age+1,currentYear:s.currentYear+1,actionsRemaining:3});
const act=(s:Life,key:string,id:string)=>{
  const res=answerWorkMail(s,c,key,id);
  assert.ok(res.success,key+' / '+id+' · '+res.message);
  return res.state;
};
function pending() {
  const first=act(life(),'decision-credit_theft','collaborate');
  return year(act(year(first),'outcome-credit_theft','collect'));
}

test('all six workplace files lead to playable mail, with 30 distinct authored outcomes and no double payment',()=>{
  const endings=new Set<string>();
  let paths=0;
  for (const arc of ids) for (const choice of ['bold','collaborate','cautious'] as const) {
    const s=life();
    s.workplace={...createEmptyWorkplaceState(),completedArcIds:ids.filter(id=>id!==arc)};
    const before=JSON.stringify(s);
    const message=workMail(s,c)[0];
    assert.equal(message.key,'decision-'+arc);
    assert.equal(JSON.stringify(s),before);
    const started=load(act(s,message.key,choice));
    assert.equal(started.actionsRemaining,s.actionsRemaining);
    assert.equal(workMail(started,c).length,0);
    assert.equal(answerWorkMail(started,c,message.key,choice).state,started);
    const received=load(act(year(started),'outcome-'+arc,'collect'));
    assert.equal(workMail(received,c).length,0);
    const due=load(year(received));
    const style=WORKPLACE_ARCS[arc].choices[choice].reputationTag;
    due.workplace!.reputationStyle=style==='Team Player'?'High-Flyer':'Team Player';
    const letter=workMail(due,c)[0];
    assert.equal(letter.key,'letter-'+arc);
    assert.deepEqual(letter.choices.map(o=>o.id),['crew','deal','name'],arc);
    assert.equal(letter.choices[2].label,workLetters[arc].byName[style]![0]);
    for (const o of letter.choices) {
      const reply=load(act(due,letter.key,o.id));
      const end=reply.workplace!.memories[0].reply!;
      assert.equal(end.action,o.id);
      const scene=workLetters[arc];
      const expected=end.action==='name' ? scene.byName[style]! : scene[end.action];
      assert.ok(end.ending.startsWith(expected[1]+' '),arc+' / '+choice+' / '+o.id);
      endings.add(expected[1]);
      assert.equal(reply.actionsRemaining,due.actionsRemaining-(o.id==='crew'?1:0));
      assert.equal(answerWorkMail(reply,c,letter.key,'deal').state,reply);
      assert.equal(workMail(year(reply),c).length,0);
      paths++;
    }
  }
  assert.equal(endings.size,30);
  assert.equal(paths,54);
});

test('the named person keeps both halves of a bond across identical names, role and job changes',()=>{
  const opened=startWorkplaceArc(life(),c).state;
  assert.equal(opened.workplace?.activeArc?.counterpartId,rival.id);
  const chosen=load(act(opened,'decision-credit_theft','collaborate'));
  assert.equal(chosen.relationships[0].affinity,21);
  const first=chosen.relationships[1].affinity;
  assert.ok(first>rival.affinity);
  const oldTitle=chosen.workplace!.activeArc!.jobTitle;
  chosen.relationships[1].role='Friend';
  chosen.currentJobId=null;
  const filed=act(year(chosen),'outcome-credit_theft','collect');
  assert.equal(filed.relationships[0].affinity,21);
  assert.ok(filed.relationships[1].affinity>first);
  assert.equal(filed.workplace!.memories[0].jobTitle,oldTitle);
  const later=load(year(filed));
  assert.equal(workMail(later,c).length,1);
  const paid=act(later,'letter-credit_theft','deal');
  assert.equal(paid.credits,later.credits+650);
  assert.equal(paid.relationships[0].affinity,21);
  assert.equal(paid.relationships[1].affinity,later.relationships[1].affinity-6);
  assert.equal(workplaceContact(later.relationships,{counterpartName:rival.name}),undefined);
});

test('legacy files need no invented contact and unavailable people cannot be replaced',()=>{
  const s=pending();
  const key='letter-credit_theft';
  for (const change of [{alive:false},{detained:true},{id:'replacement'}]) {
    const away={...s,relationships:[{...rival,...change}]};
    assert.equal(workMail(away,c)[0].source.startsWith('Workplace archive'),true);
    assert.deepEqual(act(away,key,'crew').relationships,away.relationships);
  }
  delete s.workplace!.memories[0].counterpartName;
  delete s.workplace!.memories[0].counterpartId;
  const legacy=load(s);
  assert.deepEqual(act(legacy,key,'name').relationships,legacy.relationships);
  const finished=act(legacy,key,'deal');
  const raw=finished.workplace!;
  const restored=sanitizeWorkplaceState({...raw,memories:[...raw.memories,...legacy.workplace!.memories]})!;
  assert.equal(restored.memories.length,1);
  assert.equal(restored.memories[0].reply?.action,'deal');
});

test('completed ties and matching projects can cover a shift without using visits or spare actions',()=>{
  const s=pending();
  s.actionsRemaining=0;
  const key='letter-credit_theft';
  const project={kind:'school' as const,owner:s.id,partnerId:'friend',partner:'Jo',planet:'kamino',name:s.name,
    place:'Kamino',route:'local' as const,started:19,first:19,opened:20,visits:2,lastVisit:21};
  const local={...s,lifeLine:{project}};
  const here={...local,currentPlanetId:project.planet};
  const mobile={...s,lifeLine:{project:{...project,route:'mobile' as const}}};
  const wrongKind={...here,lifeLine:{project:{...project,kind:'clinic' as const}}};

  for (const blocked of [s,local,wrongKind]) {
    const result=answerWorkMail(blocked,c,key,'crew');
    assert.equal(result.success,false);
    assert.equal(result.state,blocked);
  }
  for (const supported of [here,mobile]) {
    const result=act(supported,key,'crew');
    assert.equal(result.actionsRemaining,0);
    assert.deepEqual(result.lifeLine?.project,supported.lifeLine.project);
  }

  // The original contact can cover a shift even when the local project cannot.
  const tied=structuredClone(wrongKind);
  tied.relationships[1].closeTie={owner:s.id,kind:'rival',started:18,path:'learn',decided:19,finished:20};
  const covered=answerWorkMail(tied,c,key,'crew');
  assert.ok(covered.success);
  assert.match(covered.message,/Mira Pell/);
  assert.equal(covered.state.actionsRemaining,0);
});

test('paid and free choices respect pending decisions, death, challenges and stale input',()=>{
  const s=pending();
  for(const flag of [{pendingEventId:'urgent'},{alive:false},{pendingTransitionId:'event'},
    {sandboxRules:{...s.sandboxRules,challenge:0}}]) {
    const locked={...s,...flag};
    for (const id of ['crew','name','deal']) {
      assert.equal(answerWorkMail(locked,c,'letter-credit_theft',id).state,locked);
    }
  }
  assert.equal(answerWorkMail(s,c,'letter-credit_theft','constructor').state,s);
  assert.equal(answerWorkMail(s,c,'decision-midnight_audit','name').state,s);
  const later={...s,age:s.age+23,currentYear:s.currentYear+23};
  assert.ok(act(later,'letter-credit_theft','name').workplace?.memories[0].reply);
});

test('a reference changes real raise odds once, survives blocks and caps, and is spent even on a loss',()=>{
  const due=pending();
  const s=load(act(due,'letter-credit_theft','crew'));
  const forecast=raiseForecast(s);
  assert.equal(forecast.count,1);
  assert.equal(forecast.chance,Math.min(92,forecast.base+15));
  const attempt=(v:Life,roll:number)=>performWorkplaceAction(v,c,'negotiate_raise',()=>roll);
  const noAP={...s,actionsRemaining:0};
  assert.equal(attempt(noAP,0).state,noAP);
  const boosted=attempt(s,(forecast.base+1)/100);
  assert.ok(boosted.state.workplace!.salaryBonusPct>s.workplace!.salaryBonusPct);
  assert.equal(raiseForecast(load(boosted.state)).count,0);
  assert.equal(attempt(boosted.state,0).success,false);
  const lost=attempt(s,.999).state;
  assert.equal(raiseForecast(load(lost)).count,0);
  const capped={...s,yearsInCurrentJob:40};
  assert.equal(raiseForecast(capped).chance,92);
  assert.equal(raiseForecast(attempt(capped,0).state).count,1);
  const max={...s,workplace:{...s.workplace!,salaryBonusPct:30}};
  assert.equal(attempt(max,0).state,max);
  assert.equal(raiseForecast(max).count,1);

  const atMax={...due,workplace:{...due.workplace!,salaryBonusPct:30}};
  const paid=act(atMax,'letter-credit_theft','crew');
  assert.equal(paid.credits,atMax.credits+350);
  assert.equal(raiseForecast(paid).count,0);
});

test('a genuine former workplace file pays once but cannot seed merit or raise in a new appointment of the same title',()=>{
 const due=pending();
 const memory=due.workplace!.memories[0];assert.ok(memory.appointment);
 const left=resignFromJob(due,c);assert.equal(left.currentJobId,null);
 const rehire=applyForJob(left,job,c);assert.ok(rehire.success,rehire.message);
 const current={...rehire.state,pendingCareerMilestoneId:null},beforeMerit=current.promotionMerit;
 assert.notEqual(actualCareerStation(current,c)?.historyIndex,memory.appointment!.historyIndex);
 const option=workMail(current,c).find(v=>v.key==='letter-credit_theft')!.choices.find(v=>v.id==='name')!;
 assert.ok(!option.detail.includes('merit'));
 const done=act(current,'letter-credit_theft','name');assert.equal(done.promotionMerit,beforeMerit);
 assert.ok(done.workplace?.memories[0].reply);assert.equal(answerWorkMail(done,c,'letter-credit_theft','name').state,done);
});

test('pay and team support never create a colleague; only explicit actual employer onboarding can enable them',()=>{
 const s=life();
 assert.ok(workplaceActionLock(s,c,'back_team'));assert.ok(workplaceActionLock(s,c,'negotiate_raise'));
 for(const kind of ['back_team','negotiate_raise'] as const)assert.equal(performWorkplaceAction(s,c,kind,()=>{throw Error('unavailable review drew RNG')}).state,s);
 const met=meetWorkplaceTeam(s,c);assert.ok(met.success,met.message);
 const real=met.state,station=actualCareerStation(real,c)!;
 const actors=real.relationships.filter(r=>r.workplaceEmployer===station.employer.id&&['Boss','Coworker'].includes(r.role));
 assert.ok(actors.length===2&&actors.every(r=>r.currentPlanetId===station.employer.planetId));
 const away={...real,relationships:real.relationships.map(r=>actors.some(a=>a.id===r.id)?{...r,currentPlanetId:'naboo'}:r)};
 assert.equal(performWorkplaceAction(away,c,'back_team').state,away);
 assert.equal(performWorkplaceAction(away,c,'negotiate_raise').state,away);
 const support=performWorkplaceAction(real,c,'back_team');assert.ok(support.success,support.message);
 assert.equal(support.state.actionsRemaining,real.actionsRemaining-1);assert.equal(support.state.relationships.length,real.relationships.length);
});
