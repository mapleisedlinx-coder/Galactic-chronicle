import {careerAttendance} from '../careerNetwork';
import type { CharacterState,GameCatalog } from '../types';
import type { Story } from '../lifeStories';
import { makeChronicle,prependChronicle } from '../chronicle/entries';
import { captureMilestoneArchive } from '../chronicle/milestoneArchive';
import { actionCostLabel } from '../actionCostLabel';
import { hasActionPoints,spendActionPoint } from '../actionPoints';
import { evaluateStatCheck, getJobById } from '../catalogIndex';
import { catalogForCharacter } from '../governance/registry';
import { credentialReadiness,getProfessionMastery } from '../professionMastery';
import { bondFor,recordPersonInteraction,identityFor } from '../people/personality';
import { clamp } from '../enginePrimitives';
import { planetEconomy } from '../regions';
import { arcPlayable,careerArcBands,careerArcContext,careerArcTimeline,sameArcAppointment,type CareerArcContext } from './context';
import { careerArcBook,MAX_ACTIVE_CAREER_ARCS,MAX_CAREER_ARCS } from './state';
import { careerArcDefinitions,careerArcDefinitionsById } from './definitions';
import type {
  CareerArcApproach,CareerArcBook,CareerArcChoiceView,CareerArcDef,CareerArcHistoryItem,
  CareerArcOutcome,CareerArcReceipt,CareerArcRecord,CareerArcTicket,CareerArcView,
} from './model';
export type { CareerArcBook,CareerArcTicket,CareerArcView,CareerArcChoiceView,CareerArcHistoryItem } from './model';
export { readCareerArcs,careerArcBook } from './state';
export { careerArcDefinitions } from './definitions';
export { careerArcBands,careerArcBand } from './context';

const signed=(n:number)=>(n>0?'+':'')+n;
const label=(arc:CareerArcRecord)=>arc.origin.jobTitle+' · '+arc.origin.employerName;
const stage=(arc:CareerArcRecord)=>arc.receipts.length===0?'decision':arc.receipts.length===1?'return':'legacy';
const ready=(s:CharacterState,b:CareerArcBook)=>arcPlayable(s)&&b.lastDecisionYear!==s.currentYear;
function openingOffer(s:CharacterState,c:GameCatalog,b:CareerArcBook):CareerArcRecord|undefined {
  if(careerAttendance(s,c).dutyLock||!ready(s,b)||b.arcs.length>=MAX_CAREER_ARCS||b.arcs.filter(a=>!a.closedReason).length>=MAX_ACTIVE_CAREER_ARCS)return;
  if(b.offer?.origin.year===s.currentYear){
    const ctx=careerArcContext(s,c,b.offer.origin.personId);
    return sameArcAppointment(s,ctx,b.offer.origin)&&ctx?.job.id===b.offer.origin.jobId?b.offer:undefined;
  }
  if(b.lastOfferYear!==undefined&&s.currentYear-b.lastOfferYear<2)return;
  const ctx=careerArcContext(s,c);if(!ctx)return;
  if((s.currentYear-ctx.origin.assignedYear)%2!==0)return;
  const def=careerArcDefinitions.find(d=>d.profession===ctx.origin.profession&&!b.arcs.some(a=>a.defId===d.id));
  if(!def)return;
  return {id:def.id,defId:def.id,origin:ctx.origin,dueYear:s.currentYear,receipts:[]};
}
/** A single annual boundary may preserve an optional opening; no cost or duty is settled automatically. */
export function tickCareerArcs(s:CharacterState,c:GameCatalog):CharacterState {
  if(!s.alive||s.sandboxRules?.challenge!=null||s.age<18)return s;
  const b=careerArcBook(s),offer=openingOffer(s,c,b);
  if(!offer){
    return b.offer&&b.offer.origin.year!==s.currentYear?{...s,careerArcs:{...b,offer:undefined}}:s;
  }
  if(b.offer?.id===offer.id&&b.offer.origin.year===offer.origin.year)return s;
  return {...s,careerArcs:{...b,offer,lastOfferYear:s.currentYear}};
}

type EffectPlan=CareerArcChoiceView&{
  ap:number; outcome:CareerArcOutcome; merit:number; affinity:number; morale:number;
  personId?:string; action?:string; body:string; socialDetail?:string;
};
type Candidate={view:CareerArcView;arc?:CareerArcRecord;plans:EffectPlan[]};
function ticket(s:CharacterState,c:GameCatalog,id:string,beat:number,ctx?:CareerArcContext,personId?:string):CareerArcTicket {
  const currentJob=getJobById(catalogForCharacter(c,s),s.currentJobId);
  return {owner:s.id,arcId:id,beat,year:s.currentYear,jobId:s.currentJobId??null,
    employerId:ctx?.origin.employerId,assignedYear:ctx?.origin.assignedYear,timeline:careerArcTimeline(s),
    appointment:JSON.stringify([currentJob?.id,currentJob?.title,currentJob?.faction,currentJob?.rankTier,ctx?.origin.historyIndex,
      ctx?.origin.specialty,ctx?.origin.profession,ctx?.origin.planet,s.currentPlanetId,personId,ctx?.contact?.id,ctx?.contact&&identityFor(ctx.contact).key])};
}
function equivalent(a:CareerArcTicket,b:CareerArcTicket):boolean {
  return !!a&&a.owner===b.owner&&a.arcId===b.arcId&&a.beat===b.beat&&a.year===b.year&&a.jobId===b.jobId&&
    a.employerId===b.employerId&&a.assignedYear===b.assignedYear&&a.timeline===b.timeline&&a.appointment===b.appointment;
}
const capDelta=(before:number,delta:number)=>clamp(before+delta,0,100)-before;
function plan(s:CharacterState,arc:CareerArcRecord,id:string,title:string,body:string,outcome:CareerArcOutcome,detail:string,ap=0,
  effect:{merit?:number;affinity?:number;morale?:number;personId?:string;action?:string;lock?:string}={}):EffectPlan {
  // The ordinary AP ledger is the only payment path; preview is side-effect free.
  const payment=ap?spendActionPoint(s,'career-arc:'+arc.id+':'+arc.receipts.length,ap):undefined;
  const merit=capDelta(s.promotionMerit??0,Math.trunc((effect.merit??0)*(payment?.multiplier??1)));
  const person=effect.personId?s.relationships.find(r=>r.id===effect.personId):undefined;
  const affinity=person?capDelta(person.affinity,effect.affinity??0):0;
  const morale=capDelta(s.stats.morale,effect.morale??0);
  const lock=effect.lock||(ap&&!hasActionPoints(s)?'Needs 1 AP':undefined);
  const updatedPerson=person&&effect.action?recordPersonInteraction(s,{...person,affinity:clamp(person.affinity+affinity,0,100)},effect.action,body):undefined;
  const oldBond=person&&bondFor(s,person),newBond=updatedPerson&&bondFor(s,updatedPerson);
  const socialDetail=oldBond&&newBond?[newBond.trust!==oldBond.trust?signed(newBond.trust-oldBond.trust)+' trust':'',
    newBond.grievance!==oldBond.grievance?signed(newBond.grievance-oldBond.grievance)+' grievance':''].filter(Boolean).join(' · '):undefined;
  const effects=[merit?signed(merit)+' merit':'',affinity?signed(affinity)+' bond with '+person?.name:'',
    morale?signed(morale)+' morale':'',socialDetail].filter(Boolean);
  return {id,label:title,detail:[actionCostLabel(s,ap,0),detail,...effects].filter(Boolean).join(' · '),lock,
    ap,outcome,body,merit,affinity,morale,personId:person?.id,action:effect.action,socialDetail};
}
function score(ctx:CareerArcContext,def:CareerArcDef,threshold:number,bonus=0) {
  const stat=def.skill==='forceLevel'&&!ctx.state.forceSensitive?'intellect':def.skill;
  const skill=evaluateStatCheck(ctx.state,{stat,threshold},ctx.catalog).current;
  return Math.round(skill+credentialReadiness(ctx.state,ctx.job)+bonus);
}
function evidenceInfo(ctx:CareerArcContext) {
  const mastery=getProfessionMastery(ctx.state,ctx.catalog);
  const proofCount=mastery?.proofCount??0,needed=Math.max(1,ctx.origin.band+1);
  return {proofCount,needed,passed:proofCount>=needed&&(mastery?.fieldProofs.length??0)>0};
}
function localPressure(ctx:CareerArcContext) {
  const economy=planetEconomy(ctx.state,ctx.catalog,ctx.origin.planet);
  return {label:economy.label,pressure:Math.min(6,Math.round(Math.max(0,economy.severity)/15))};
}
function requiredReadiness(ctx:CareerArcContext,def:CareerArcDef) {
  return careerArcBands[ctx.origin.band].threshold+def.difficulty+localPressure(ctx).pressure;
}
function sameProjectActor(contact:CareerArcContext['contact'],arc:CareerArcRecord){
 return !!contact&&contact.id===arc.origin.personId&&(arc.origin.personIdentityKey?identityFor(contact).key===arc.origin.personIdentityKey:contact.name===arc.origin.personName&&contact.role===arc.origin.personRole);
}
function openingPlan(s:CharacterState,arc:CareerArcRecord,ctx:CareerArcContext,def:CareerArcDef,a:CareerArcApproach):EffectPlan {
  const threshold=requiredReadiness(ctx,def);
  if(a.mode==='performance'){
    const value=score(ctx,def,threshold),passed=value>=threshold;
    return plan(s,arc,a.id,a.label,passed?a.success:a.failure,passed?'success':'failure',
      'Readiness '+value+'/'+threshold+' · '+(passed?'documented work accepted':'work remains unresolved'),1,
      passed?{merit:6}:{merit:-2,morale:-3});
  }
  if(a.mode==='collaboration'){
    const contact=sameProjectActor(ctx.contact,arc)?ctx.contact:undefined;
    const value=score(ctx,def,threshold,contact?Math.round(bondFor(s,contact).trust/8):0),passed=!!contact&&value>=threshold;
    return plan(s,arc,a.id,a.label,passed?a.success:a.failure,passed?'success':'failure',
      contact?'Readiness '+value+'/'+threshold+' · '+(passed?'shared work recorded':'agreement remains unresolved'):'Needs an actual available workplace contact',1,
      {personId:contact?.id,affinity:passed?6:-2,action:passed?'support':'argue',morale:passed?0:-2,lock:contact?undefined:'No eligible colleague or service contact'});
  }
  const evidence=evidenceInfo(ctx);
  return plan(s,arc,a.id,a.label,evidence.passed?a.success:a.failure,evidence.passed?'success':'failure',
    'Earned duty evidence '+evidence.proofCount+'/'+evidence.needed+' · '+(evidence.passed?'supporting record accepted':'record incomplete; a later review may return')+' · no qualification granted');
}
function returnPlans(s:CharacterState,arc:CareerArcRecord,ctx:CareerArcContext|undefined,def:CareerArcDef):EffectPlan[] {
  const same=sameArcAppointment(s,ctx,arc.origin);
  const actual=same?ctx:undefined;
  const contact=sameProjectActor(actual?.contact,arc)?actual?.contact:undefined;
  const initial=def.approaches.find(a=>a.id===arc.receipts[0].choice);
  const failed=arc.receipts[0].outcome==='failure';
  const offers:EffectPlan[]=[];
  if(failed){
    const threshold=actual?requiredReadiness(actual,def)-4:0;
    const evidence=actual&&initial?.mode==='evidence'?evidenceInfo(actual):undefined;
    const value=actual?score(actual,def,threshold,contact?Math.round(bondFor(s,contact).trust/8):0):0;
    const passed=!!actual&&(initial?.mode==='collaboration'?!!contact&&value>=threshold:evidence?evidence.passed:value>=threshold);
    offers.push(plan(s,arc,'repair',def.repairLabel,passed?def.repairText:'The proposed correction did not yet resolve the original record. The earlier failure remains.',
      passed?'recovered':'failure',evidence?'Earned evidence '+evidence.proofCount+'/'+evidence.needed:'Readiness '+value+'/'+threshold,1,
      {...(contact&&initial?.mode==='collaboration'?{personId:contact.id,affinity:passed?4:0,action:passed?'repair':'pass'}:{}),
        ...(passed&&initial?.mode==='performance'?{merit:3}:{}),lock:!actual?'The original appointment is no longer active':initial?.mode==='collaboration'&&!contact?'The original colleague is unavailable':undefined}));
  }else {
    const evidence=actual&&initial?.mode==='evidence'?evidenceInfo(actual):undefined;
    const valid=!!actual&&(initial?.mode==='collaboration'?!!contact:initial?.mode==='evidence'?!!evidence?.passed:true);
    offers.push(plan(s,arc,'followup',def.followupLabel,valid?def.followupText:'This follow-up is no longer available through the original appointment.',
      valid?'success':'recorded',valid?'Record the next contribution through the same institution':'Preserve past work without affecting a new appointment',1,
      {lock:valid?undefined:!actual?'The original appointment is no longer active':!contact&&initial?.mode==='collaboration'?'The original colleague is unavailable':'The supporting evidence is no longer available',
        ...(valid&&initial?.mode==='collaboration'&&contact?{personId:contact.id,affinity:4,action:'support'}:{}),
        ...(valid&&initial?.mode==='performance'?{merit:3}:{}),...(valid&&initial?.mode==='evidence'?{merit:2}:{})}));
  }
  offers.push(plan(s,arc,'archive','Keep the original account without further involvement',
    'You recorded the past outcome without making new commitments or modifying the original appointment.','recorded','No new rewards or obligations'));
  return offers;
}
function arcCandidate(s:CharacterState,c:GameCatalog,arc:CareerArcRecord):Candidate|undefined {
  const def=careerArcDefinitionsById.get(arc.defId);if(!def||arc.closedReason||arc.dueYear>s.currentYear)return;
  const ctx=careerArcContext(s,c,arc.origin.personId);
  const same=sameArcAppointment(s,ctx,arc.origin);
  const band=careerArcBands[same&&ctx?ctx.origin.band:arc.origin.band];
  const currentStage=stage(arc);let title:string,body:string,plans:EffectPlan[];
  if(currentStage==='decision'){
    if(!same||!ctx||ctx.job.id!==arc.origin.jobId)return;
    title=def.title;
    const local=localPressure(ctx);
    const planet=ctx.catalog.planets.find(p=>p.id===ctx.origin.planet)?.name;
    body=def.introduction+' Your current specialty is '+arc.origin.specialty+' in '+(planet??'the recorded posting')+'.'+
      (local.label?' Local conditions: '+local.label+'. Readiness pressure: +'+local.pressure+'.':'');
    plans=def.approaches.map(a=>openingPlan(s,arc,ctx,def,a));
    plans.push(plan(s,arc,'decline','Decline the additional responsibility',
      'You declined the opportunity and kept your existing appointment unchanged.','declined','No change to the current role; this invitation will not repeat'));
  }else if(currentStage==='return'){
    title=def.returnTitle;
    body=arc.receipts[0].summary+' '+def.returnText;
    plans=returnPlans(s,arc,ctx,def);
  }else{
    title=def.legacyTitle;
    body=arc.receipts.map(r=>r.summary).join(' ')+' '+def.legacyText;
    plans=[
      plan(s,arc,'preserve','Preserve the account for your family',
        'You preserved the actual career account for your family. It offers memory, not appointment, reward or authority.','recorded','Record a factual family memory'),
      plan(s,arc,'private','Keep the account private',
        'You kept your professional recollection private. No professional benefit or pending responsibility was transferred.','recorded','No family bequest'),
    ];
  }
  const attendance=careerAttendance(s,c);
  if(same&&attendance.dutyLock)plans=plans.map(p=>p.ap>0?{...p,lock:p.lock??attendance.dutyLock}:p);
  const actualPerson=sameProjectActor(ctx?.contact,arc)?ctx?.contact:undefined;
  const personLabel=arc.origin.personName?(actualPerson?actualPerson.name+' · '+actualPerson.role:arc.origin.personName+' · Earlier record only'):undefined;
  const scope=same?band.name+' · '+band.scope:'Earlier appointment · Retrospective only; no current employer effects.';
  const preview:CareerArcView={id:arc.id,title,text:label(arc)+' · '+scope+' '+(personLabel?'Contact: '+personLabel+'. ':'')+body,
    stage:currentStage,scope,careerLabel:label(arc),personLabel,dueYear:arc.dueYear,
    ticket:ticket(s,c,arc.id,arc.receipts.length,ctx,arc.origin.personId),choices:plans.map(({id,label,detail,lock})=>({id,label,detail,lock}))};
  return {view:preview,arc,plans};
}
function inheritedCandidate(s:CharacterState,c:GameCatalog,b:CareerArcBook):Candidate|undefined {
  const inherited=b.inherited;if(!inherited||inherited.resolved||inherited.year>s.currentYear)return;
  const ctx=careerArcContext(s,c);
  const plans:EffectPlan[]=[
    {id:'remember',label:'Remember the family account',detail:actionCostLabel(s,0,0)+' · No professional reward',ap:0,merit:0,affinity:0,morale:0,outcome:'recorded',body:'You remembered the family account of '+inherited.parent+'. '+inherited.summary},
    {id:'private',label:'Leave the account private',detail:actionCostLabel(s,0,0)+' · No obligations',ap:0,merit:0,affinity:0,morale:0,outcome:'recorded',body:'You kept the inherited account private and did not claim its authority.'},
  ];
  return {plans,view:{id:inherited.id,title:inherited.title,text:'Inherited from '+inherited.parent+' · '+inherited.careerLabel+'. '+inherited.summary,
    stage:'inherited',scope:'Family memory only; no job, qualification or money inherited.',careerLabel:inherited.careerLabel,
    dueYear:inherited.year,ticket:ticket(s,c,inherited.id,0,ctx),choices:plans.map(({id,label,detail,lock})=>({id,label,detail,lock}))}};
}
function candidates(s:CharacterState,c:GameCatalog):Candidate[] {
  const b=careerArcBook(s);if(!ready(s,b))return [];
  const due=b.arcs.filter(a=>!a.closedReason&&a.dueYear<=s.currentYear).sort((a,b)=>a.dueYear-b.dueYear||a.id.localeCompare(b.id));
  const out=due.flatMap(a=>{const v=arcCandidate(s,c,a);return v?[v]:[];});
  const inheritance=inheritedCandidate(s,c,b);if(inheritance)out.push(inheritance);
  const offer=openingOffer(s,c,b);
  if(offer){const v=arcCandidate(s,c,offer);if(v)out.push(v);}
  return out;
}
export function careerArcViews(s:CharacterState,c:GameCatalog):CareerArcView[] {
  return candidates(s,c).map(v=>v.view);
}
export function quoteCareerArc(s:CharacterState,c:GameCatalog,t:CareerArcTicket,choice:string):CareerArcChoiceView|undefined {
  return candidates(s,c).find(v=>equivalent(t,v.view.ticket))?.view.choices.find(v=>v.id===choice);
}
export function resolveCareerArc(s:CharacterState,c:GameCatalog,t:CareerArcTicket,choice:string):{state:CharacterState;success:boolean;message:string} {
  const reject=(message:string)=>({state:s,success:false,message});
  const found=candidates(s,c).find(v=>equivalent(t,v.view.ticket));
  const p=found?.plans.find(v=>v.id===choice);
  if(!found||!p)return reject('This career moment is no longer available.');
  if(p.lock)return reject(p.lock);
  const b=careerArcBook(s);
  let next=s;
  const previous=found.arc;
  let paid=0;
  if(p.ap){
    const payment=spendActionPoint(s,'career-arc:'+t.arcId+':'+t.beat,p.ap);
    if(!payment.allowed)return reject(payment.message);
    next=payment.state;paid=payment.spentCost;
  }
  if(p.merit||p.morale)next={...next,promotionMerit:clamp((next.promotionMerit??0)+p.merit,0,100),stats:{...next.stats,morale:clamp(next.stats.morale+p.morale,0,100)}};
  if(p.personId&&p.action){
    next={...next,relationships:next.relationships.map(r=>r.id===p.personId?recordPersonInteraction(next,{...r,affinity:clamp(r.affinity+p.affinity,0,100)},p.action!,p.body):r)};
  }
  const effects=[paid+' AP',p.merit?signed(p.merit)+' merit':'',p.affinity?signed(p.affinity)+' affinity':'',p.morale?signed(p.morale)+' morale':'',p.socialDetail].filter(Boolean).join(' · ');
  const relevantPerson=p.personId?s.relationships.find(r=>r.id===p.personId):undefined;
  const summary=(previous?label(previous)+' · ':'')+p.body+(relevantPerson?' Contact: '+relevantPerson.name+' ('+relevantPerson.role+').':'')+' ('+effects+'; no credits or appointments granted.)';
  if(previous){
    const receipt:CareerArcReceipt={year:s.currentYear,age:s.age,choice:p.id,outcome:p.outcome,summary,
      ap:paid,merit:p.merit,affinity:p.affinity,morale:p.morale,personId:p.personId};
    const receipts=[...previous.receipts,receipt];
    const closedReason=choice==='decline'?'declined':receipts.length===3?'completed':undefined;
    const arc:CareerArcRecord={...previous,receipts,dueYear:s.currentYear+(closedReason?0:receipts.length===1?(p.outcome==='failure'?2:1):2),closedReason};
    const arcs=b.arcs.some(a=>a.id===arc.id)?b.arcs.map(a=>a.id===arc.id?arc:a):[...b.arcs,arc];
    next={...next,careerArcs:{...b,arcs,lastDecisionYear:s.currentYear,
      lastOfferYear:previous.receipts.length===0?s.currentYear:b.lastOfferYear,
      offer:previous.receipts.length===0?undefined:b.offer}};
  }else{
    if(!b.inherited)return reject('No inherited career account.');
    next={...next,careerArcs:{...b,lastDecisionYear:s.currentYear,inherited:{...b.inherited,resolved:true}}};
  }
  const entry=makeChronicle(next,'careerArc','milestone','Career anthology · '+found.view.title,summary);
  next={...next,chronicle:prependChronicle(entry,next.chronicle)};
  return {state:captureMilestoneArchive(next,s),success:true,message:summary};
}
export function careerArcStories(s:CharacterState,c:GameCatalog):Story[] {
  return careerArcViews(s,c).map(v=>({id:'career-arc-'+v.id,title:v.title,text:v.text,
    priority:v.stage==='decision'?2:1,choices:v.choices.map(o=>({...o,run:(latest=s)=>resolveCareerArc(latest,c,v.ticket,o.id).state}))}));
}
export function careerArcHistory(s:CharacterState):CareerArcHistoryItem[] {
  const b=careerArcBook(s);
  return b.arcs.flatMap(a=>a.receipts.map((r,index)=>({id:a.id+':'+index,title:careerArcDefinitionsById.get(a.defId)?.title??a.defId,
    year:r.year,summary:r.summary,careerLabel:label(a)}))).sort((a,b)=>b.year-a.year);
}
export function inheritCareerArcs(parent:CharacterState,child:CharacterState):CharacterState {
  const raw=careerArcBook(parent);
  const chosen=raw.arcs.filter(a=>a.receipts.at(-1)?.choice==='preserve').sort((a,b)=>b.receipts.at(-1)!.year-a.receipts.at(-1)!.year)[0];
  const fresh:CareerArcBook={owner:child.id,version:1,arcs:[]};
  if(chosen){
    const def=careerArcDefinitionsById.get(chosen.defId);
    const summary=chosen.receipts.slice(0,2).map(r=>r.summary).join(' ').slice(0,1600);
    fresh.inherited={id:'inherited-'+chosen.id,title:'A career remembered · '+(def?.title??chosen.defId),parent:parent.name,
      summary,careerLabel:label(chosen),year:child.currentYear};
  }
  return {...child,careerArcs:fresh,careerProject:undefined};
}
