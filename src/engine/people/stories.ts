import type { CharacterState as Life, GameCatalog, RelationshipRecord as Person } from '../types';
import type { Story } from '../lifeStories';
import { identityFor,bondFor,confidenceText,goalNames,recordPersonInteraction,styleNames,valueNames,socialRoll } from './personality';
import { activeCircleNotices,circleResponseInfo,resolveCircleNotice,connectionsFor,socialBook,type CircleResponse } from './network';
import { clampRange as clamp } from '../limits';
import { lifeDecisionBusy } from '../lifeAvailability';
import { hasActionPoints,spendActionPoint } from '../actionPoints';
import { makeChronicle,prependChronicle } from '../chronicle/entries';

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
const eligible=(s:Life,r:Person)=>s.age>=6&&!lifeDecisionBusy(s)&&s.sandboxRules?.challenge==null&&r.alive!==false&&!r.detained&&
 !(r.sharedLife?.owner===s.id&&r.sharedLife.estranged)&&r.affinity>=20&&(r.age??s.age)>=6;
export function conversationOptions(s:Life,r:Person) {
 const b=bondFor(s,r),i=identityFor(r);
 const lock=!eligible(s,r)?'Unavailable right now.':b.lastConversationYear===s.currentYear?'You already had this conversation this year.':undefined;
 return choices.filter(id=>id!=='repair'||b.grievance>=8||b.trust<45).map(id=>{
  const ap=(id==='repair'||id==='encourage')&&s.age>=12?1:0;
  return {id,ap,label:id==='listen'?'Ask what matters to '+r.name:id==='encourage'?'Encourage their own goal':id==='repair'?'Acknowledge the hurt and rebuild trust':'Respect their space',
   detail:id==='listen'?'Free · Get to know them and build trust':id==='encourage'?(ap?'1 AP · ':'Free · ')+'Support their ambition; they choose their own path':id==='repair'?(ap?'1 AP · ':'Free · ')+'Build trust and ease the grievance':'Free · No new commitment',
   lock:lock||(ap&&!hasActionPoints(s,ap)?'Needs 1 AP':undefined),
   context:styleNames[i.style]};
 });
}
export function talkToPerson(s:Life,personId:string,year:number,choice:PersonConversation):Life {
 if(year!==s.currentYear||!choices.includes(choice))return s;
 const r=s.relationships.find(p=>p.id===personId);if(!r)return s;
 const option=conversationOptions(s,r).find(o=>o.id===choice);if(!option||option.lock)return s;
 let n=s;if(option.ap){const payment=spendActionPoint(s,'people:conversation:'+r.id,option.ap);if(!payment.allowed)return s;n=payment.state;}
 const old=bondFor(s,r),i=identityFor(r);
 const amount=choice==='listen'?2:choice==='encourage'?4:choice==='repair'?3:0;
 const action=choice==='boundary'?'boundary':choice;
 const basic=choice==='listen'?r.name+' told you that '+valueNames[i.values[0]].toLowerCase()+' and '+valueNames[i.values[1]].toLowerCase()+' matter to them.':
   choice==='encourage'?'You encouraged '+r.name+' to pursue their own goal: '+goalNames[i.goal].toLowerCase()+'. No career or family outcome was promised.':
   choice==='repair'?'You acknowledged the hurt between you and '+r.name+'. They have not forgotten the past, but your attempt matters.':
   'You respected '+r.name+'’s boundaries and did not press for more.';
 let changed=recordPersonInteraction(s,{...r,affinity:clamp(r.affinity+amount,0,100)},action,basic);
 changed={...changed,personalBond:{...bondFor(s,changed),lastConversationYear:s.currentYear}};
 const after=bondFor(s,changed);
 const privateText=!old.confidenceKnown&&after.confidenceKnown?' '+r.name+' shared a private confidence: '+confidenceText(s,changed):'';
 const body=basic+privateText+' Trust '+(after.trust-old.trust>=0?'+':'')+(after.trust-old.trust)+
   ' · grievance '+(after.grievance-old.grievance>=0?'+':'')+(after.grievance-old.grievance)+'.';
 // Chronicles retain the real discussion without manufacturing an outside
 // action or revealing the person's private confidence to other NPCs.
 n={...n,relationships:n.relationships.map(x=>x.id===r.id?changed:x),socialGalaxy:{...socialBook(n),lastFeaturedConversationYear:n.currentYear}};
 return {...n,chronicle:prependChronicle(makeChronicle(n,'person-conversation','life',r.name+' · '+option.label,basic+' '+(privateText?'A private confidence is now known to you. ':'')+body.slice(basic.length+privateText.length)),n.chronicle)};
}
/** Dialogue reflects a real contact's own values, current goals and remembered
 * relationship. It proposes no invented appointments, promises or outcomes. */
export function personalConversationText(s:Life,r:Person):string {
 const i=identityFor(r),b=bondFor(s,r);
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
 const story:Story[]=[];
 if(circle){
  const {notice,edge,a,b}=circle;
  const responses:CircleResponse[]=['listen','mediate','support-a','support-b','pass'];
  story.push({id:'people-circle-'+notice.id,title:notice.title,text:notice.text+' They have their own relationship; how will you respond?',priority:1,
   choices:responses.map(id=>({id,...circleResponseInfo(s,notice,edge,a,b,id)})).filter(o=>o.valid).map(o=>({id:o.id,label:o.label,detail:o.detail,lock:o.lock,run:()=>resolveCircleNotice(s,notice.id,o.id)})),
   locationId:a.currentPlanetId});
 }
 // Offer one relevant conversation, not a new list of obligatory side quests.
 const person=socialBook(s).lastFeaturedConversationYear===s.currentYear?undefined:[...s.relationships].filter(r=>eligible(s,r)&&bondFor(s,r).lastConversationYear!==s.currentYear&&r.affinity>=40)
  .sort((a,b)=>Number(bondFor(s,b).grievance>=12)-Number(bondFor(s,a).grievance>=12)||
   bondFor(s,a).lastMeaningfulYear-bondFor(s,b).lastMeaningfulYear||b.affinity-a.affinity||a.id.localeCompare(b.id))[0];
 if(person){
  const b=bondFor(s,person),tension=b.grievance>=8||b.trust<45;
  const opts=conversationOptions(s,person);
  story.push({id:'people-talk-'+person.id,title:person.name+' · '+(tension?'Something left unsaid':'A moment to talk'),
   text:personalConversationText(s,person),
   priority:3,locationId:person.currentPlanetId,choices:opts.map(o=>({id:o.id,label:o.label,detail:o.detail,lock:o.lock,run:()=>talkToPerson(s,person.id,s.currentYear,o.id)}))});
 }
 return story;
}
