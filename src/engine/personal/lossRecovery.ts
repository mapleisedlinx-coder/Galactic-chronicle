import type {CharacterState as Life,GameCatalog,RelationshipRecord as Person} from '../types';
import type {Story} from '../lifeStories';
import {lifeDecisionBusy} from '../lifeAvailability';
import {identityFor,bondFor,personalBoundaryFor,recordPersonInteraction} from '../people/personality';
import {historyFor,remember} from '../sharedLife';
import {hasActionPoints,spendActionPoint} from '../actionPoints';
import {ensureDeepLifeState} from './profile';
import {makeChronicle,prependChronicle} from '../chronicle/entries';
import {clamp} from '../enginePrimitives';
const key='recovery:loss';
const unique=(s:Life,r:Person)=>r.id!==s.id&&s.relationships.filter(p=>p.id===r.id||identityFor(p).key===identityFor(r).key).length===1;
const loss=(s:Life)=>s.relationships.filter(r=>unique(s,r)&&r.alive===false&&Number.isSafeInteger(r.deceasedYear)&&r.deceasedYear!<=s.currentYear&&r.deceasedYear!>=s.currentYear-1&&(r.affinity>=45||/parent|guardian|mother|father|spouse|partner|sibling|brother|sister|child/i.test(r.role))).sort((a,b)=>b.deceasedYear!-a.deceasedYear!||b.affinity-a.affinity||a.id.localeCompare(b.id))[0];
const support=(s:Life,c:GameCatalog)=>s.relationships.filter(r=>unique(s,r)&&r.alive!==false&&!r.detained&&(r.age??0)>=18&&r.currentPlanetId===s.currentPlanetId&&c.planets.some(p=>p.id===r.currentPlanetId)&&r.affinity>=55&&bondFor(s,r).trust>=55&&bondFor(s,r).grievance<=25&&!personalBoundaryFor(s,r)&&!historyFor(s,r).estranged).sort((a,b)=>bondFor(s,b).trust-bondFor(s,a).trust||a.id.localeCompare(b.id))[0];
export function recentLossRecoveryStories(s:Life,c:GameCatalog):Story[]{
 if(s.age<18||s.sandboxRules?.challenge!=null||lifeDecisionBusy(s)||s.pendingProceduralEvent||s.annualApLedger?.actionUsage?.[key])return [];
 const deceased=loss(s);if(!deceased)return [];
 const witness=support(s,c),sig=JSON.stringify([s.id,s.timeline?.id??s.id,s.currentYear,s.currentPlanetId,deceased.id,identityFor(deceased).key,deceased.deceasedYear,witness?.id,witness&&identityFor(witness).key,witness&&bondFor(s,witness)]);
 const act=(latest:Life,id:'private'|'talk'|'decline')=>{
  const actual=recentLossRecoveryStories(latest,c)[0];if(actual?.ticket!==sig||!actual.choices.some(q=>q.id===id&&!q.lock))return latest;
  const ap=spendActionPoint(latest,key,id==='talk'?1:0);if(!ap.allowed)return latest;
  const dl=ensureDeepLifeState(latest),actor=support(latest,c),name=loss(latest)!.name;
  const text=id==='decline'?'You chose not to reflect on the loss this year. No obligation or effect.':id==='talk'?'You talked with '+actor!.name+' about your own grief for '+name+'. They chose to listen. The loss remains.':'You took a private moment to remember '+name+'. The loss remains.';
  if(id==='decline')return {...ap.state,chronicle:prependChronicle(makeChronicle(latest,'loss_recovery','life','Taking time after a loss',text),latest.chronicle)};
  return {...ap.state,stats:{...latest.stats,morale:clamp(latest.stats.morale+(id==='talk'?3:2),0,100)},deepLife:{...dl,stress:clamp(dl.stress-(id==='talk'?4:2),0,100)},relationships:latest.relationships.map(r=>id==='talk'&&r===actor?remember(latest,recordPersonInteraction(latest,r,'listen',text),text):r),chronicle:prependChronicle(makeChronicle(latest,'loss_recovery','life','Remembering '+name,text),latest.chronicle)};
 };
 return [{id:'recover-loss-'+deceased.id,title:'Remembering '+deceased.name,text:'A recorded death in your life. Recovery can take time; you may remember them privately, talk to a willing local contact, or leave the decision for another year.',priority:2,category:'relationships',cause:deceased.name+' died in year '+deceased.deceasedYear,ticket:sig,choices:[{id:'private',label:'Take a private moment',detail:'Free · up to +2 morale, −2 stress; no contact needed',run:(latest=s)=>act(latest,'private')},...(witness?[{id:'talk',label:'Talk with '+witness.name,detail:'1 AP · up to +3 morale, −4 stress; no relationship commitment',lock:hasActionPoints(s)?undefined:'Needs 1 AP',run:(latest=s)=>act(latest,'talk')}]:[]),{id:'decline',label:'Not this year',detail:'Free · no effect',run:(latest=s)=>act(latest,'decline')}]}];
}
