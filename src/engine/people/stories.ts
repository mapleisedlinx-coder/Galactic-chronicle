import { interwovenStories } from './interwoven';
import { autonomyPolicy,interwovenRoute } from './interwovenModel';
import {readDecisionAnchors,readRelationshipCallbackClosures,type DecisionAnchor,type RelationshipCallbackClosure} from './decisionAnchors';
import { formatGalacticYear } from '../enginePrimitives';
import type { CharacterState as Life, GameCatalog, RelationshipRecord as Person } from '../types';
import type { Story } from '../lifeStories';
import { identityFor,bondFor,confidenceText,goalNames,recordPersonInteraction,styleNames,valueNames,socialRoll,personalBoundaryFor,rememberPersonalBoundary,personalDialogueAgeCompatible,repairNeedsSpace } from './personality';
import { activeCircleNotices,circleResponseInfo,resolveCircleNotice,connectionsFor,socialBook,type CircleResponse } from './network';
import { clampRange as clamp } from '../limits';
import { lifeDecisionBusy } from '../lifeAvailability';
import { hasActionPoints,spendActionPoint } from '../actionPoints';
import { makeChronicle,prependChronicle } from '../chronicle/entries';
import {readGuardianReceipts} from '../childMortality';

export function goalProgress(s:Life,r:Person) {
 const i=identityFor(r),n=r.autonomousLife,connections=connectionsFor(s,r).filter(x=>!x.edge.closed);
 const support=bondFor(s,r).goalSupport;
 let progress=0;
 switch(i.goal){
 case 'mastery':progress=Math.max(0,n?.careerStep??0)*20;break;
 case 'stability':progress=Math.min(90,Math.floor((n?.savings??0)/140));break;
 case 'belonging':progress=connections.filter(x=>['friendship','family','romance'].includes(x.edge.kind)).length*18+(n?.partner?20:0);break;
 case 'service':progress=Math.max(0,n?.careerStep??0)*15+connections.filter(x=>x.edge.kind==='mentorship').length*20;break;
 case 'discovery':progress=(n?.history.filter(h=>h.kind==='move').length??0)*22+(r.currentPlanetId&&r.birthPlanetId&&r.currentPlanetId!==r.birthPlanetId?25:0);break;
 case 'independence':progress=Math.max(0,n?.careerStep??0)*12+Math.min(35,Math.floor((n?.savings??0)/300));break;
 case 'creativity':progress=Math.max(0,n?.careerStep??0)*12+connections.filter(x=>x.edge.kind==='friendship').length*15;break;
 case 'reconciliation':progress=connections.filter(x=>x.edge.history.some(h=>h.kind==='repair')).length*24+(100-bondFor(s,r).grievance)*.25;break;
 }
 // Encouragement is a contribution, not a fake qualification, salary, new
 // family member, or completed promotion.
 return clamp(Math.round(progress+Math.min(20,support*.2)),0,100);
}
export type PersonConversation='listen'|'encourage'|'repair'|'boundary';
const choices:PersonConversation[]=['listen','encourage','repair','boundary'];
const uniqueContact=(s:Life,r:Person)=>s.relationships.filter(p=>p.id===r.id).length===1&&s.relationships.filter(p=>identityFor(p).key===identityFor(r).key).length===1&&s.relationships.some(p=>p.id===r.id&&identityFor(p).key===identityFor(r).key);
const knownPlace=(s:Life,r:Person,c?:GameCatalog)=>!!s.currentPlanetId&&!!r.currentPlanetId&&(!c||c.planets.some(p=>p.id===s.currentPlanetId)&&c.planets.some(p=>p.id===r.currentPlanetId));
const eligible=(s:Life,r:Person,c?:GameCatalog)=>s.age>=6&&!lifeDecisionBusy(s)&&s.sandboxRules?.challenge==null&&r.alive!==false&&!r.detained&&
 !(r.sharedLife?.owner===s.id&&r.sharedLife.estranged)&&r.affinity>=20&&personalDialogueAgeCompatible(s,r)&&!personalBoundaryFor(s,r)&&uniqueContact(s,r)&&knownPlace(s,r,c);
function actualGuardianMemory(s:Life,r:Person,a:DecisionAnchor):boolean{
 return readGuardianReceipts(s.guardianRescueReceipts,s).some(v=>{
  if(v.id!==a.sourceId||v.year!==a.year||!v.alive||v.choice==='wait'||v.guardianId!==r.id||v.guardianKey!==identityFor(r).key||!v.id.startsWith('guardian/'))return false;
  try{const id=JSON.parse(v.id.slice('guardian/'.length));return Array.isArray(id)&&id.length===9&&id[0]===s.id&&id[1]===v.route&&typeof id[2]==='string'&&id[3]===v.year&&id[4]===a.age&&id[5]===v.planetId&&id[6]===v.kind&&id[7]===v.sourceId&&Number.isSafeInteger(id[8])&&id[8]>=0&&id[8]<18&&(id[8]===a.age||id[8]+1===a.age&&v.kind.startsWith('annual-'));}catch{return false;}
 });
}
function sourceAnchors(s:Life,r:Person){
 const b=bondFor(s,r);return readDecisionAnchors(b.anchors,s.currentYear).filter(a=>a.id===r.id+'/'+a.kind+'/'+a.year&&a.text.trim()&&a.age<=s.age&&s.age-a.age===s.currentYear-a.year&&(!a.sourceId||a.kind==='support'&&actualGuardianMemory(s,r,a)));
}
const settledAnchorIds=(s:Life,r:Person,anchors=sourceAnchors(s,r))=>new Set([...(bondFor(s,r).callbackReceipts??[]).map(v=>v.anchorId),...readRelationshipCallbackClosures(bondFor(s,r).callbackClosures,s.currentYear,anchors).map(v=>v.anchorId)]);
/** Reflections return shortly after a real decision, before long Unwritten Paths echoes (6–12 years). */
export function pendingRelationshipCallback(s:Life,r:Person,c?:GameCatalog):DecisionAnchor|undefined {
 const actual=s.relationships.find(p=>p.id===r.id&&identityFor(p).key===identityFor(r).key);
 if(!actual||!eligible(s,actual,c)||actual.affinity<40)return undefined;
 const b=bondFor(s,actual);
 if(b.lastConversationYear===s.currentYear)return undefined;
 const anchors=sourceAnchors(s,actual),answered=settledAnchorIds(s,actual,anchors);
 return anchors.filter(a=>a.age<s.age&&s.currentYear-a.year>=2&&s.currentYear-a.year<=4&&!answered.has(a.id))
  .sort((a,d)=>a.year-d.year||Number(d.kind==='conflict'&&b.grievance>=8)-Number(a.kind==='conflict'&&b.grievance>=8)||a.id.localeCompare(d.id))[0];
}
/** Only a genuinely ended life, unavailable actor or elapsed window is archival.
 * Earlier mandatory decisions do not erase or manufacture a voluntary response. */
export function tickRelationshipCallbacks(before:Life,s:Life,c:GameCatalog):Life{
 if(before.id!==s.id||before.currentYear>=s.currentYear||s.sandboxRules?.challenge!=null)return s;
 let changed=false;
 const relationships=s.relationships.map(r=>{
  if(!r.personalBond?.anchors?.length||r.personalBond.owner!==s.id||!uniqueContact(s,r))return r;
  const b=bondFor(s,r),anchors=sourceAnchors(s,r),settled=settledAnchorIds(s,r,anchors);
  const fresh:RelationshipCallbackClosure[]=anchors.flatMap(a=>{
   if(settled.has(a.id)||s.currentYear<a.year+2)return [];
   const unavailable=r.detained||r.sharedLife?.owner===s.id&&r.sharedLife.estranged||!knownPlace(s,r,c)||r.affinity<40;
   const reason=!s.alive?'life-ended':r.alive===false?'contact-unavailable':s.currentYear>a.year+4?(unavailable?'contact-unavailable':'window-passed'):undefined;
   return reason?[{anchorId:a.id,year:s.currentYear,reason}]:[];
  });
  if(!fresh.length)return r;
  changed=true;return {...r,personalBond:{...b,callbackClosures:[...fresh,...readRelationshipCallbackClosures(b.callbackClosures,s.currentYear,anchors)].slice(0,24)}};
 });
 return changed?{...s,relationships}:s;
}
const conversationTicket=(s:Life,r:Person,a?:DecisionAnchor)=>{const b=bondFor(s,r);return JSON.stringify([s.id,interwovenRoute(s),s.currentYear,s.currentPlanetId,r.id,identityFor(r).key,r.currentPlanetId,r.role,r.age,r.affinity,b.trust,b.grievance,b.lastConversationYear??null,personalBoundaryFor(s,r)?.untilYear??null,a?.id??null]);};
const callbackNouns:Record<DecisionAnchor['kind'],string>={school:'the school project',support:'the support you offered',conflict:'the disagreement',repair:'the earlier effort to repair things'};
function callbackLabel(a:DecisionAnchor,id:PersonConversation,r:Person):string {
 if(id==='boundary')return 'Leave that chapter where it is';
 if(id==='repair')return a.kind==='conflict'?'Acknowledge your part in the disagreement':'Make time to rebuild the trust';
 if(id==='encourage')return a.kind==='school'?'Encourage what '+r.name+' wants to learn now':'Support '+r.name+'’s next steps';
 return a.sourceId?'Remember the care you received':a.kind==='school'?'Remember what you learned together':a.kind==='conflict'?'Hear '+r.name+'’s side of what happened':a.kind==='repair'?'Recognize the effort you both made':'Ask what the support meant to '+r.name;
}
function callbackBasic(a:DecisionAnchor,id:PersonConversation,r:Person):string {
 const source='You returned to '+(a.sourceId?'the childhood care you received':callbackNouns[a.kind])+' with '+r.name+' from '+formatGalacticYear(a.year)+': '+a.text;
 if(id==='boundary')return source+' You chose to leave that chapter where it was, without making any new commitments.';
 if(id==='repair')return source+' You acknowledged your part and made room for their feelings. The past was not erased.';
 if(id==='encourage'&&(r.age??0)<12)return source+' You encouraged their own interests and learning, without making a commitment for them.';
 if(id==='encourage')return source+' You encouraged their own goal: '+goalNames[identityFor(r).goal].toLowerCase()+'. They remain free to choose their direction.';
 return source+' You listened to their view of that moment without asking them for a promise.';
}
export function conversationOptions(s:Life,r:Person,c?:GameCatalog) {
 const b=bondFor(s,r),i=identityFor(r),callback=pendingRelationshipCallback(s,r,c);
 const lock=personalBoundaryFor(s,r)?'Personal space was requested; check back in a later year.':!eligible(s,r,c)?'Unavailable right now.':b.lastConversationYear===s.currentYear?'You already had this conversation this year.':undefined;
 const available=choices.filter(id=>(callback?.kind!=='conflict'||id!=='encourage')&&(id!=='repair'||callback?.kind==='conflict'||b.grievance>=8||b.trust<45));
 return available.map(id=>{
  const refused=id==='repair'&&repairNeedsSpace(s,r);
  const ap=!refused&&(id==='repair'||id==='encourage')&&s.age>=12?1:0;
  const label=callback?callbackLabel(callback,id,r):id==='listen'?'Ask what matters to '+r.name:id==='encourage'?'Encourage their own goal':id==='repair'?'Acknowledge the hurt and rebuild trust':'Respect their space';
  const detail=id==='listen'?'Free · Build trust and hear their perspective':id==='encourage'?(ap?'1 AP · ':'Free · ')+'Support their ambition; they choose their own path':id==='repair'?(refused?'Free · They are not ready to reconcile; acknowledge their request for space.':(ap?'1 AP · ':'Free · ')+'Try to rebuild trust; forgiveness is not guaranteed.'): 'Free · Give this personal conversation two years of space.';
  return {id,ap,label,detail,anchorId:callback?.id,lock:lock||(ap&&!hasActionPoints(s,ap)?'Needs 1 AP':undefined),context:styleNames[i.style],ticket:conversationTicket(s,r,callback)};
 });
}
export function talkToPerson(s:Life,personId:string,year:number,choice:PersonConversation,expectedAnchorId?:string,expectedRoute?:string,expectedTicket?:string,c?:GameCatalog):Life {
 if(year!==s.currentYear||expectedRoute!==undefined&&expectedRoute!==interwovenRoute(s)||!choices.includes(choice))return s;
 const matches=s.relationships.filter(p=>p.id===personId);const r=matches.length===1?matches[0]:undefined;if(!r||s.relationships.filter(p=>identityFor(p).key===identityFor(r).key).length!==1)return s;
 const callback=pendingRelationshipCallback(s,r,c);
 if(expectedTicket!==undefined&&expectedTicket!==conversationTicket(s,r,callback))return s;
 if(expectedAnchorId!==undefined&&callback?.id!==expectedAnchorId)return s;
 const option=conversationOptions(s,r,c).find(o=>o.id===choice);if(!option||option.lock)return s;
 let n=s;if(option.ap){const payment=spendActionPoint(s,'people:conversation:'+r.id,option.ap);if(!payment.allowed)return s;n=payment.state;}
 const old=bondFor(s,r),i=identityFor(r);
 const refused=choice==='repair'&&repairNeedsSpace(s,r);
 const amount=choice==='listen'?2:choice==='encourage'?4:choice==='repair'&&!refused?3:0;
 const action=choice==='boundary'?'boundary':choice;
 let basic=callback?callbackBasic(callback,choice,r):choice==='listen'?r.name+' told you that '+valueNames[i.values[0]].toLowerCase()+' and '+valueNames[i.values[1]].toLowerCase()+' matter to them.':
   choice==='encourage'?'You encouraged '+r.name+' to pursue their own goal: '+goalNames[i.goal].toLowerCase()+'. No career or family outcome was promised.':
   choice==='repair'?'You acknowledged the hurt between you and '+r.name+'. They have not forgotten the past, but your attempt matters.':
   'You respected '+r.name+'’s boundaries and did not press for more.';
 if(refused)basic=(callback?'You returned to the recorded moment with '+r.name+': '+callback.text+'. ':'You acknowledged the hurt between you and '+r.name+'. ')+r.name+' declined reconciliation for now and asked for personal space. You accepted their decision without spending credits or action points.';
 let changed=refused||choice==='boundary'?rememberPersonalBoundary(s,r,refused?'contact':'player',basic):recordPersonInteraction(s,{...r,affinity:clamp(r.affinity+amount,0,100)},action,basic);
 // A later response changes the actual bond, not its original historical decision.
 changed={...changed,personalBond:{...bondFor(s,changed),lastConversationYear:s.currentYear,
  ...(callback?{anchors:old.anchors,callbackReceipts:[{anchorId:callback.id,year:s.currentYear,choice},...(old.callbackReceipts??[])].slice(0,24)}:{})}};
 const after=bondFor(s,changed);
 const privateText=!old.confidenceKnown&&after.confidenceKnown?' '+r.name+' shared a private confidence: '+confidenceText(s,changed):'';
 const body=basic+privateText+' Trust '+(after.trust-old.trust>=0?'+':'')+(after.trust-old.trust)+
   ' · grievance '+(after.grievance-old.grievance>=0?'+':'')+(after.grievance-old.grievance)+'.';
 // Chronicles retain the real discussion without manufacturing an outside
 // action or revealing the person's private confidence to other NPCs.
 n={...n,relationships:n.relationships.map(x=>x.id===r.id?changed:x),socialGalaxy:{...socialBook(n),lastFeaturedConversationYear:n.currentYear}};
 return {...n,chronicle:prependChronicle(makeChronicle(n,callback?'relationship-callback':'person-conversation',callback?'milestone':'life',r.name+' · '+option.label,basic+' '+(privateText?'A private confidence is now known to you. ':'')+body.slice(basic.length+privateText.length)),n.chronicle)};
}
/** Dialogue reflects a real contact's own values, current goals and remembered
 * relationship. It proposes no invented appointments, promises or outcomes. */
export function personalConversationText(s:Life,r:Person,c?:GameCatalog):string {
 const i=identityFor(r),b=bondFor(s,r),callback=pendingRelationshipCallback(s,r,c);
 if(callback){
   const where=r.currentPlanetId&&r.currentPlanetId!==s.currentPlanetId?'By correspondence across worlds, ':'';
   return where+r.name+' returns to a real moment from '+(s.currentYear-callback.year)+' years ago ('+formatGalacticYear(callback.year)+', age '+callback.age+'): “'+callback.text+'” '+
     (callback.kind==='conflict'?'“I still remember what happened. Can we talk about it?”':callback.kind==='school'?'“Remember when we worked on that? What do you think about it now?”':callback.kind==='repair'?'“I remember that we tried to make things better.”':'“I remember that moment. It meant something to me.”');
 }
 const goal=goalNames[i.goal].toLowerCase().replace(/\btheir\b/g,'my');
 const value=valueNames[i.values[0]].toLowerCase();
 const young=(r.age??s.age)<12;
 const tension=b.grievance>=8||b.trust<45;
 const callbacks=b.memory.some(m=>m.year<s.currentYear&&['argue','betray','breach','back_other','breakup'].includes(m.kind))||b.anchors?.some(a=>a.kind==='conflict'&&a.year<s.currentYear);
 const intro=r.currentPlanetId&&r.currentPlanetId!==s.currentPlanetId?'A message arrives from '+r.name+'. ':r.name+' says, ';
 const variants=young
   ? tension?['“Can we talk about what happened?”','“I’m still upset. Can we just talk for a bit?”']:['“I want to learn more about things I like. What do you like doing?”','“Do you have time to talk? I have things I want to try.”']
   : tension
      ? callbacks?['“What happened between us still matters. I don’t expect it to disappear, but we can talk.”','“I remember how we left things. I’d rather hear you out than guess.”']
        : ['“I’m not ready to pretend everything is fine. I can listen, though.”','“There are things I haven’t been able to say. Can we talk without making promises?”']
      : i.traits.sociability>=60
        ? ['“I’ve been thinking about what comes next. I want to '+goal+'. What matters most to me is '+value+'.”','“Do you have a little time? I want to '+goal+', and I don’t want to leave '+value+' behind.”']
        : ['“I don’t usually talk about this. I want to '+goal+'. '+value.charAt(0).toUpperCase()+value.slice(1)+' matters to me.”','“I’m trying to '+goal+'. I’d like to know what you think, if you have time.”'];
 const index=Math.floor(socialRoll(i.key,s.currentYear,'conversation:'+b.memory.length)*variants.length);
 return intro+variants[index];
}

export function peopleStories(s:Life,_c:GameCatalog):Story[]{
 if(lifeDecisionBusy(s)||s.age<6||s.sandboxRules?.challenge!=null)return [];
 const notices=activeCircleNotices(s);
 const circle=notices[0];
 const story:Story[]=interwovenStories(s,_c);
 if(circle){
  const {notice,edge,a,b}=circle;
  const responses:CircleResponse[]=['listen','mediate','support-a','support-b','pass'];
  story.push({id:'people-circle-'+notice.id,title:notice.title,text:notice.text+' They have their own relationship; how will you respond?',priority:1,
   choices:responses.map(id=>({id,...circleResponseInfo(s,notice,edge,a,b,id)})).filter(o=>o.valid).map(o=>({id:o.id,label:o.label,detail:o.detail,lock:o.lock,run:(latest=s)=>resolveCircleNotice(latest,notice.id,o.id)})),
   locationId:a.currentPlanetId});
 }
 // Offer one relevant conversation, not a new list of obligatory side quests.
 const candidate=socialBook(s).lastFeaturedConversationYear===s.currentYear?undefined:s.relationships.filter(r=>eligible(s,r,_c)&&bondFor(s,r).lastConversationYear!==s.currentYear&&r.affinity>=40)
  .map(person=>({person,callback:pendingRelationshipCallback(s,person,_c)})).sort((a,b)=>Number(!!b.callback)-Number(!!a.callback)||(a.callback?.year??Infinity)-(b.callback?.year??Infinity)||Number(bondFor(s,b.person).grievance>=12)-Number(bondFor(s,a.person).grievance>=12)||
   bondFor(s,a.person).lastMeaningfulYear-bondFor(s,b.person).lastMeaningfulYear||b.person.affinity-a.person.affinity||a.person.id.localeCompare(b.person.id))[0];
 const person=candidate?.person;
 if(person&&(candidate?.callback||!story.some(v=>v.id.startsWith('people-interwoven/'))&&autonomyPolicy(s)!=='minimal')){
  const b=bondFor(s,person),tension=b.grievance>=8||b.trust<45;
  const callback=candidate?.callback,opts=conversationOptions(s,person,_c);
  story.push({id:'people-talk-'+person.id,title:person.name+' · '+(callback?'A decision remembered':tension?'Something left unsaid':'A moment to talk'),
   text:personalConversationText(s,person,_c),
   priority:callback?1:3,category:'relationships',ticket:opts[0]?.ticket,...(callback?{payoff:{sourceId:callback.id,dueYear:callback.year+2,expiresYear:callback.year+4}}:{}),locationId:person.currentPlanetId,choices:opts.map(o=>({id:o.id,label:o.label,detail:o.detail,lock:o.lock,run:(latest=s)=>talkToPerson(latest,person.id,s.currentYear,o.id,o.anchorId,interwovenRoute(s),o.ticket,_c)}))});
 }
 return story;
}
