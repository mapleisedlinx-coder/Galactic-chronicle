import { documentedContactAffiliation } from '../contactLives';
import { autonomyPolicy,interwovenRoute } from './interwovenModel';
import type { CharacterState as Life, GameCatalog, RelationshipRecord as Person } from '../types';
import type { CircleNotice, ConnectionKind, ConnectionMomentKind, NpcConnection, SocialGalaxy } from './model';
import { compatibility, contactAvailableForRomance, identityFor, recordPersonInteraction, socialRoll, personalBoundaryFor } from './personality';
import { isKinIneligibleForRomance, isLivingSpouseRelationship } from '../personal/relationships';
import { planetEconomy } from '../regions';
import { clampRange as clamp } from '../limits';
import { makeChronicle, prependChronicle } from '../chronicle/entries';
import { hasActionPoints, spendActionPoint } from '../actionPoints';
import { lifeDecisionBusy } from '../lifeAvailability';

const LIMIT=48, DEGREE=4;
const age=(r:Person)=>r.age??0;
const available=(r:Person)=>r.alive!==false&&!r.detained;
const droid=(r:Person)=>r.speciesId==='droid'||r.species?.toLowerCase()==='droid';
const playerPartner=(r:Person)=>isLivingSpouseRelationship(r)||r.role==='Partner';
const peer=(r:Person)=>['Friend','Classmate','School friend','Admirer','Coworker','Rival','Service comrade'].includes(r.role);
const closeFamily=(r:Person)=>isKinIneligibleForRomance(r)||playerPartner(r);
const socialKey=(r:Person)=>identityFor(r).key;
const sameWorld=(a:Person,b:Person)=>!!a.currentPlanetId&&a.currentPlanetId===b.currentPlanetId;
const pairId=(a:string,b:string)=>JSON.stringify([a,b].sort());
const noticeId=(route:string,edgeId:string,year:number,kind:ConnectionMomentKind)=>'circle/'+JSON.stringify([route,edgeId,year,kind]);
export const socialBook=(s:Life):SocialGalaxy=>s.socialGalaxy?.owner===s.id?s.socialGalaxy:{owner:s.id,lastYear:s.currentYear-1,edges:[],notices:[]};
export const connectionNames:Record<ConnectionKind,string>={friendship:'Friendship',rivalry:'Rivalry',mentorship:'Mentorship',family:'Family bond',romance:'Partners',former:'Former relationship'};
const socialMembers=(s:Life,limit=48)=>[...s.relationships].sort((a,b)=>Number(available(b))-Number(available(a))||Number(closeFamily(b))-Number(closeFamily(a))||b.affinity-a.affinity||a.id.localeCompare(b.id)).slice(0,limit);
const mapPeople=(s:Life)=>{const people=new Map<string,Person>(),keys=new Set<string>(),ids=new Map<string,number>();for(const r of s.relationships)ids.set(r.id,(ids.get(r.id)??0)+1);for(const r of s.relationships){const key=socialKey(r);if(keys.has(key)||ids.get(r.id)!==1){people.delete(key);keys.add(key);continue;}keys.add(key);people.set(key,r);}return people;};
export function connectionsFor(s:Life,r:Person){
 const people=mapPeople(s),key=socialKey(r);
 if(people.get(key)?.id!==r.id)return [];
 return socialBook(s).edges.flatMap(e=>e.a===key||e.b===key?[{edge:e,other:people.get(e.a===key?e.b:e.a)}]:[]).filter(x=>x.other)
  .sort((a,b)=>Number(!!a.edge.closed)-Number(!!b.edge.closed)||b.edge.lastMomentYear-a.edge.lastMomentYear);
}
export function circleSummary(s:Life) {
 const book=socialBook(s),people=mapPeople(s);
 const edges=book.edges.filter(e=>people.has(e.a)&&people.has(e.b));
 return {active:edges.filter(e=>!e.closed).length,friendships:edges.filter(e=>!e.closed&&e.kind==='friendship').length,
 rivals:edges.filter(e=>!e.closed&&e.kind==='rivalry').length,mentors:edges.filter(e=>!e.closed&&e.kind==='mentorship').length,
 partners:edges.filter(e=>!e.closed&&e.kind==='romance').length,history:edges.flatMap(e=>e.history.map(h=>({...h,id:e.id+'/'+h.year+'/'+h.kind}))).sort((a,b)=>b.year-a.year).slice(0,8)};
}
function unpaired(r:Person){return available(r)&&age(r)>=18&&!droid(r)&&!closeFamily(r)&&!r.married&&peer(r)&&contactAvailableForRomance(r);}
function allowedRomance(a:Person,b:Person,year:number){return unpaired(a)&&unpaired(b)&&[a,b].every(r=>r.autonomousLife?.lastPartnerChangeYear==null||year-r.autonomousLife.lastPartnerChangeYear>=2)&&sameWorld(a,b)&&Math.abs(age(a)-age(b))<=Math.max(15,Math.round(Math.min(age(a),age(b))*.45));}
function allowedPair(a:Person,b:Person,s:Life) {
 if(a.id===b.id||socialKey(a)===socialKey(b)||!available(a)||!available(b)||age(a)<6||age(b)<6)return false;
 const knownPair=a.sharedLife?.owner===s.id&&a.sharedLife.friendId===b.id||b.sharedLife?.owner===s.id&&b.sharedLife.friendId===a.id;
 if(!sameWorld(a,b)&&!knownPair)return false;
 if(age(a)<18&&age(b)<18)return Math.abs(age(a)-age(b))<=5||closeFamily(a)&&closeFamily(b);
 if(age(a)<18||age(b)<18)return closeFamily(a)&&closeFamily(b)||Math.min(age(a),age(b))>=12&&Math.abs(age(a)-age(b))>=8;
 return true;
}
function append(e:NpcConnection,year:number,kind:ConnectionMomentKind,text:string):NpcConnection {
 return {...e,lastMomentYear:year,history:[{year,kind,text},...e.history].slice(0,9)};
}
function entryKind(a:Person,b:Person,s:Life):ConnectionKind {
 if(closeFamily(a)&&closeFamily(b)&&!['Former Spouse','Former Partner'].includes(a.role)&&!['Former Spouse','Former Partner'].includes(b.role))return 'family';
 const skillGap=Math.abs((a.autonomousLife?.careerStep??0)-(b.autonomousLife?.careerStep??0));
 if(Math.abs(age(a)-age(b))>=12&&Math.min(age(a),age(b))>=12&&(skillGap>=2||age(a)<18||age(b)<18))return 'mentorship';
 if(age(a)>=18&&age(b)>=18&&a.autonomousLife&&b.autonomousLife&&a.autonomousLife.track===b.autonomousLife.track&&
  identityFor(a).traits.ambition>=58&&identityFor(b).traits.ambition>=58&&compatibility(a,b)<49)return 'rivalry';
 if(a.sharedLife?.owner===s.id&&a.sharedLife.friendId===b.id&&a.sharedLife.friendship==='strained')return 'rivalry';
 return 'friendship';
}
function newEdge(a:Person,b:Person,s:Life):NpcConnection {
 const ids=[socialKey(a),socialKey(b)].sort();const id=pairId(ids[0],ids[1]);
 const kind=entryKind(a,b,s),comp=compatibility(a,b);
 const baseline=kind==='family'?68:kind==='rivalry'?36:kind==='mentorship'?55:Math.max(40,comp);
 const place=a.currentHomeworld??b.currentHomeworld??s.homeworld;
 const text = kind==='family'?a.name+' and '+b.name+' made time for their family connection.':
  kind==='rivalry'?a.name+' and '+b.name+' began competing for recognition in their profession.':
  kind==='mentorship'? (age(a)>age(b)?a.name+' began advising '+b.name:b.name+' began advising '+a.name)+' about life and learning.':
  a.name+' and '+b.name+' spent time together around '+place+' and began a friendship of their own.';
 return {id,a:ids[0],b:ids[1],kind,affinity:baseline,trust:kind==='rivalry'?38:Math.max(43,comp),tension:kind==='rivalry'?28:5,
  metYear:s.currentYear,lastYear:s.currentYear,lastMomentYear:s.currentYear,mentor:kind==='mentorship'?socialKey(age(a)>age(b)?a:b):undefined,
  history:[{year:s.currentYear,kind:'met',text}]};
}
function lastSupport(a:Person,b:Person,s:Life,kind:ConnectionKind):string {
 const place=a.currentHomeworld??s.homeworld;
 if(kind==='family')return a.name+' and '+b.name+' kept in contact and made time for family responsibilities.';
 if(kind==='mentorship')return a.name+' and '+b.name+' compared what they have learned through training and work.';
 if(kind==='romance')return a.name+' and '+b.name+' made plans together for their shared life on '+place+'.';
 if(a.autonomousLife?.pressure||b.autonomousLife?.pressure)return a.name+' and '+b.name+' supported each other through difficult local conditions.';
 return a.name+' and '+b.name+' spent time together and shared what matters to them.';
}
function setPairPartner(a:Person,b:Person,childrenDelta=0):[Person,Person]{
 if(!a.autonomousLife||!b.autonomousLife)return [a,b];
 return [{...a,autonomousLife:{...a.autonomousLife,partner:b.name,partnerContactId:socialKey(b),externalPartner:undefined,children:Math.min(12,a.autonomousLife.children+childrenDelta)}},
 {...b,autonomousLife:{...b.autonomousLife,partner:a.name,partnerContactId:socialKey(a),externalPartner:undefined,children:Math.min(12,b.autonomousLife.children+childrenDelta)}}];
}
function removePairPartner(r:Person,otherKey:string,year?:number):Person {
 if(r.autonomousLife?.partnerContactId!==otherKey)return r;
 return {...r,autonomousLife:{...r.autonomousLife,partner:undefined,partnerContactId:undefined,lastPartnerChangeYear:year}};
}
function updatePair(e:NpcConnection,a:Person,b:Person,s:Life,c:GameCatalog):{edge:NpcConnection;a:Person;b:Person} {
 const year=s.currentYear;
 if(e.lastYear>=year||e.closed)return{edge:e,a,b};
 let edge={...e,lastYear:year};
 if(a.alive===false||b.alive===false){
  const lost=a.alive===false?a:b;const remaining=lost===a?b:a;
  edge=append({...edge,closed:true},year,'loss',lost.name+' passed away. '+remaining.name+' carries the memory of their '+connectionNames[e.kind].toLowerCase()+'.');
  if(e.kind==='romance'){a=removePairPartner(a,e.b,year);b=removePairPartner(b,e.a,year);}
  return{edge,a,b};
 }
 if(a.detained||b.detained)return{edge,a,b};
 if(e.kind==='romance'&&(playerPartner(a)||playerPartner(b))){
  edge=append({...edge,kind:'former',closed:true},year,'separation',a.name+' and '+b.name+' no longer share a romantic relationship.');
  a=removePairPartner(a,e.b,year);b=removePairPartner(b,e.a,year);
  return{edge,a,b};
 }
 const comp=compatibility(a,b),key=e.id;
 const nearby=sameWorld(a,b);
 const aP=identityFor(a),bP=identityFor(b);
 const aFaction=documentedContactAffiliation(s,c,a),bFaction=documentedContactAffiliation(s,c,b);
 const loyaltyConflict=aFaction&&bFaction&&aFaction!==bFaction&&aP.values.includes('duty')&&bP.values.includes('duty');
 const economicPressure=nearby&&a.currentPlanetId?planetEconomy(s,c,a.currentPlanetId).severity:0;
 const pressure=(economicPressure>=24?2:0)+(loyaltyConflict?3:0);
 const noise=Math.floor(socialRoll(key,year,'interaction')*9)-4;
 const effort=(aP.traits.empathy+bP.traits.empathy-100)/25;
 const distance=!nearby&&e.kind!=='family'?1:0;
 const delta=Math.round((comp-47)/12+noise+effort-pressure-distance);
 const tension=clamp(edge.tension+(delta<0?-delta+pressure:-(delta>0?2:1)),0,100);
 edge={...edge,affinity:clamp(edge.affinity+delta,0,100),trust:clamp(edge.trust+Math.sign(delta)*Math.min(4,Math.abs(delta)),0,100),tension};
 if(year-edge.lastMomentYear<2)return{edge,a,b};
 // Stable independent relationships can recover or deteriorate, but the
 // character never chooses another person's commitments for them.
 if(e.kind==='romance'){
  if(edge.affinity<=28||edge.trust<=24||edge.tension>=85){
   edge=append({...edge,kind:'former',commitment:undefined,closed:true},year,'separation',a.name+' and '+b.name+' chose to end their relationship. They will make their own plans from here.');
   a=removePairPartner(a,e.b,year);b=removePairPartner(b,e.a,year);
  }else if(e.commitment==='dating'&&edge.trust>=72&&edge.affinity>=78&&year-e.metYear>=4&&socialRoll(key,year,'commit')<.34){
   edge=append({...edge,commitment:'committed'},year,'romance',a.name+' and '+b.name+' decided together to build a committed life.');
  }else if(e.commitment==='committed'&&nearby&&age(a)>=22&&age(b)>=22&&age(a)<=48&&age(b)<=48&&edge.trust>=65&&
    (edge.children??0)<3&&socialRoll(key,year,'family')<.13){
   const count=(edge.children??0)+1;
   edge=append({...edge,children:count},year,'family',a.name+' and '+b.name+' welcomed another child into their household ('+count+' '+(count===1?'child':'children')+').');
   [a,b]=setPairPartner(a,b,1);
  }else if(delta< -3)edge=append(edge,year,'conflict',a.name+' and '+b.name+' had a disagreement about recent pressures and their expectations.');
  else if(delta>2)edge=append(edge,year,'support',lastSupport(a,b,s,e.kind));
 }else if(e.kind==='rivalry'){
  if(edge.affinity>=58&&edge.trust>=50&&edge.tension<45){
   edge=append({...edge,kind:'friendship'},year,'repair',a.name+' and '+b.name+' found common ground. Their former rivalry is still part of their story.');
  }else if(delta<0||pressure>0)edge=append(edge,year,'conflict',a.name+' and '+b.name+' still disagree about their competing priorities'+(loyaltyConflict?' and allegiances.':'.'));
  else edge=append(edge,year,'repair',a.name+' and '+b.name+' made a small effort to leave their rivalry behind.');
 }else if(e.kind==='friendship'){
  if(edge.affinity<=27&&edge.tension>=45&&age(a)>=18&&age(b)>=18){
   edge=append({...edge,kind:'rivalry'},year,'conflict',a.name+' and '+b.name+' fell out after repeated disagreements. Their old friendship has become strained competition.');
  }else if(edge.affinity>=76&&edge.trust>=68&&year-e.metYear>=3&&allowedRomance(a,b,year)&&socialRoll(key,year,'romance')<.2&&a.autonomousLife&&b.autonomousLife){
   edge=append({...edge,kind:'romance',commitment:'dating',children:0},year,'romance',a.name+' and '+b.name+' told their circle that they have chosen to date each other.');
   [a,b]=setPairPartner(a,b,0);
  }else if(delta< -3||loyaltyConflict&&edge.tension>=20)edge=append(edge,year,'conflict',a.name+' and '+b.name+' disagreed'+(loyaltyConflict?' about their differing faction loyalties.':' about a promise or competing priorities.'));
  else if(delta>2)edge=append(edge,year,e.tension>edge.tension&&e.tension>=20?'repair':'support',lastSupport(a,b,s,e.kind));
 }else if(e.kind==='mentorship'){
  const mentee=e.mentor===socialKey(a)?b:a;
  if(age(mentee)>=25&&(mentee.autonomousLife?.careerStep??0)>=3){
   edge=append({...edge,kind:'friendship',mentor:undefined},year,'growth',mentee.name+' has grown into an experienced colleague. The mentorship has become a friendship.');
  }else if(delta>1)edge=append(edge,year,'growth',lastSupport(a,b,s,e.kind));
  else if(delta< -3)edge=append(edge,year,'conflict',a.name+' and '+b.name+' disagreed about advice and personal independence.');
 }else if(e.kind==='family'){
  if(delta< -3)edge=append(edge,year,'conflict',a.name+' and '+b.name+' argued over family expectations.');
  else if(delta>1)edge=append(edge,year,e.tension>edge.tension&&e.tension>=20?'repair':'support',lastSupport(a,b,s,e.kind));
 }
 if(!nearby&&year-edge.lastMomentYear>=5)edge=append(edge,year,'distance',a.name+' and '+b.name+' live on different worlds now and maintain their connection at a distance.');
 return{edge,a,b};
}

/** Deterministic and bounded. No player RNG draw, credit transfer, age change,
 * invented promotion, or change to a player relationship role. */
export function tickSocialGalaxy(before:Life,s:Life,c:GameCatalog):Life {
 if(!s.alive||s.id!==before.id||s.age<=before.age||s.sandboxRules?.challenge!=null)return s;
 const old=socialBook(s);
 if(old.lastYear>=s.currentYear)return s;
 const year=s.currentYear,policy=autonomyPolicy(s);
 const people=new Map<string,Person>([...mapPeople(s).values()].map(r=>{
  const profile=identityFor(r);let person={...r,personality:profile};
  const b=r.personalBond;
  if(b?.owner===s.id&&available(r)&&!r.sharedLife?.estranged&&b.lastMeaningfulYear<year){
    const elapsed=year-b.lastMeaningfulYear;
    const trust=elapsed>=3&&elapsed%3===0&&profile.traits.loyalty<65?Math.max(0,b.trust-1):b.trust;
    const grievance=b.trust>=55&&b.grievance>0&&elapsed%2===0?Math.max(0,b.grievance-1):b.grievance;
    person={...person,personalBond:{...b,trust,grievance}};
  }
  return [profile.key,person] as const;
 }));
 const edges:NpcConnection[]=[];
 const events:CircleNotice[]=[];
 const notice=(edge:NpcConnection,a:Person,b:Person)=>{
  const event=edge.history[0];if(!event||event.year!==year||policy==='minimal'||policy==='gentle'&&event.kind!=='conflict'&&socialRoll(edge.id,year,'gentle-notice')>=.35)return;
  if(!available(a)||!available(b)||personalBoundaryFor(s,a)||personalBoundaryFor(s,b)||s.prison||s.age<8||a.affinity<38||b.affinity<38||
    a.sharedLife?.owner===s.id&&a.sharedLife.estranged||b.sharedLife?.owner===s.id&&b.sharedLife.estranged)return;
  if(s.age<18&&(event.kind==='romance'||event.kind==='family'||event.kind==='separation'||age(a)>=18&&age(b)>=18&&!closeFamily(a)&&!closeFamily(b)))return;
  if(!['met','conflict','repair','growth','romance','family','separation','support'].includes(event.kind))return;
  events.push({id:noticeId(interwovenRoute(s),edge.id,year,event.kind),route:interwovenRoute(s),actorA:socialKey(a)===edge.a?a.id:b.id,actorB:socialKey(b)===edge.b?b.id:a.id,edgeId:edge.id,year,kind:event.kind,
   title:a.name+' & '+b.name+' · '+({met:'New connection',conflict:'A disagreement',repair:'Making peace',growth:'A new chapter',romance:'Relationship news',family:'Family news',separation:'Parting ways',support:'Checking in'} as Record<string,string>)[event.kind],text:event.text});
 };
 for(const e of old.edges){
  const a=people.get(e.a),b=people.get(e.b);if(!a||!b)continue;
  const out=updatePair(e,a,b,s,c);edges.push(out.edge);people.set(e.a,out.a);people.set(e.b,out.b);
  if(out.edge.lastMomentYear!==e.lastMomentYear)notice(out.edge,out.a,out.b);
 }
 const degree=new Map<string,number>();for(const e of edges.filter(x=>!x.closed)){degree.set(e.a,(degree.get(e.a)??0)+1);degree.set(e.b,(degree.get(e.b)??0)+1);}
 const pool=socialMembers(s).flatMap(r=>{const person=people.get(socialKey(r));return person&&available(person)?[person]:[];});
 const existing=new Set(edges.map(x=>x.id));
 const pairs:{a:Person;b:Person;score:number}[]=[];
 // At most 48 contacts, 1,128 potential pairs, two accepted edges per year.
 for(let i=0;i<pool.length;i++)for(let j=i+1;j<pool.length;j++){
  const a=pool[i],b=pool[j],ak=socialKey(a),bk=socialKey(b);
  if(existing.has(pairId(ak,bk))||!allowedPair(a,b,s)||(degree.get(ak)??0)>=DEGREE||(degree.get(bk)??0)>=DEGREE)continue;
  const comp=compatibility(a,b);
  const sharedCareer=a.autonomousLife?.track&&a.autonomousLife.track===b.autonomousLife?.track?9:0;
  const alreadyKnown=a.sharedLife?.friendId===b.id||b.sharedLife?.friendId===a.id?35:0;
  const score=comp+sharedCareer+alreadyKnown+Math.round(socialRoll(pairId(ak,bk),year,'meet')*30);
  if(score>=48)pairs.push({a,b,score});
 }
 pairs.sort((a,b)=>b.score-a.score||pairId(socialKey(a.a),socialKey(a.b)).localeCompare(pairId(socialKey(b.a),socialKey(b.b))));
 let created=0;
 for(const {a,b} of pairs){
  if(created>=(policy==='standard'?2:policy==='gentle'?1:year%3===0?1:0)||edges.filter(e=>!e.closed).length>=LIMIT-3)break;
  const ak=socialKey(a),bk=socialKey(b);
  if((degree.get(ak)??0)>=DEGREE||(degree.get(bk)??0)>=DEGREE)continue;
  const edge=newEdge(a,b,s);edges.push(edge);degree.set(ak,(degree.get(ak)??0)+1);degree.set(bk,(degree.get(bk)??0)+1);created++;
  notice(edge,a,b);
 }
 // Older authored two-friend mail is reconciled with the actual connection;
 // if a player mediated it, apply the outcome once rather than duplicating it.
 const merged=edges.sort((a,b)=>Number(!!a.closed)-Number(!!b.closed)||b.lastMomentYear-a.lastMomentYear||a.id.localeCompare(b.id)).slice(0,LIMIT);
 const valid=new Set(merged.filter(e=>!e.closed).map(e=>e.id));
 const previous=old.notices.filter(n=>year-n.year<=2&&n.year<=year&&(valid.has(n.edgeId)||n.kind==='separation'&&merged.some(e=>e.id===n.edgeId)));
 const order:Partial<Record<ConnectionMomentKind,number>>={conflict:0,repair:1,romance:2,family:2,separation:2,growth:3,met:4,support:5};
 const fresh=events.filter(n=>!previous.some(p=>p.edgeId===n.edgeId)).sort((a,b)=>(order[a.kind]??9)-(order[b.kind]??9)||a.id.localeCompare(b.id)).slice(0,1);
 const notices=[...previous,...fresh].slice(-3);
 let next:Life={...s,relationships:s.relationships.map(r=>people.get(socialKey(r))??r),socialGalaxy:{owner:s.id,lastYear:year,edges:merged,notices,lastReplyYear:old.lastReplyYear,lastFeaturedConversationYear:old.lastFeaturedConversationYear}};
 if(fresh.length)next={...next,chronicle:prependChronicle(makeChronicle(next,'people-circle','life',fresh[0].title,fresh[0].text),next.chronicle)};
 return next;
}
function noticeSourceMatches(s:Life,n:CircleNotice,edge:NpcConnection,a:Person,b:Person){
 // Older notices did not contain a route or actor IDs; retain unambiguous legacy inbox items.
 if(n.route===undefined&&n.actorA===undefined&&n.actorB===undefined)return true;
 return n.route===interwovenRoute(s)&&n.actorA===a.id&&n.actorB===b.id&&n.id===noticeId(n.route,edge.id,n.year,n.kind)&&
  edge.history.some(h=>h.year===n.year&&h.kind===n.kind&&h.text===n.text);
}
export function activeCircleNotices(s:Life) {
 if(lifeDecisionBusy(s)||s.age<8||s.sandboxRules?.challenge!=null)return [];
 const book=socialBook(s),people=mapPeople(s);
 return book.notices.flatMap(n=>{
  const edge=book.edges.find(e=>e.id===n.edgeId),a=edge&&people.get(edge.a),b=edge&&people.get(edge.b);
  return edge&&a&&b&&available(a)&&available(b)&&!personalBoundaryFor(s,a)&&!personalBoundaryFor(s,b)&&noticeSourceMatches(s,n,edge,a,b)&&!(s.age<18&&(['romance','family','separation'].includes(n.kind)||age(a)>=18&&age(b)>=18&&!closeFamily(a)&&!closeFamily(b)))&&(!edge.closed||n.kind==='separation')&&n.year<=s.currentYear&&s.currentYear-n.year<=2&&
   !(a.sharedLife?.owner===s.id&&a.sharedLife.estranged)&&!(b.sharedLife?.owner===s.id&&b.sharedLife.estranged)?[{notice:n,edge,a,b}]:[];
 });
}
export type CircleResponse='listen'|'mediate'|'support-a'|'support-b'|'pass';
export function circleResponseInfo(s:Life,n:CircleNotice,e:NpcConnection,a:Person,b:Person,response:CircleResponse){
 const conflict=!e.closed&&n.kind==='conflict'&&e.tension>=10;
 const labels:Record<CircleResponse,string>={listen:'Listen to both of them',mediate:'Help them find common ground','support-a':'Support '+a.name+'’s perspective','support-b':'Support '+b.name+'’s perspective',pass:'Respect their privacy'};
 const ap=response==='mediate'&&s.age>=12?1:0;
 const valid=response==='listen'||response==='pass'||conflict&&['mediate','support-a','support-b'].includes(response);
 return {valid,ap,label:labels[response],lock:ap&&!hasActionPoints(s,ap)?'Needs 1 AP':undefined,detail:response==='mediate'?(ap?'1 AP · ':'Free · ')+'Both trust you more · reduce their tension':response==='listen'?'Free · +2 bond with each · build trust':response==='pass'?'Free · No change':'Free · One bond improves, the other may be strained'};
}
export function resolveCircleNotice(s:Life,id:string,response:CircleResponse):Life {
 const matches=activeCircleNotices(s).filter(x=>x.notice.id===id);const item=matches.length===1?matches[0]:undefined;if(!item)return s;
 const {notice,edge,a,b}=item;
 const info=circleResponseInfo(s,notice,edge,a,b,response);
 if(!info.valid||info.lock)return s;
 let n=s;if(info.ap){const paid=spendActionPoint(s,'people-circle',info.ap);if(!paid.allowed)return s;n=paid.state;}
 const action=(r:Person,delta:number,kind:string)=>recordPersonInteraction(s,{...r,affinity:clamp(r.affinity+delta,0,100)},kind,info.label+'.');
 const first=response==='listen'?action(a,2,'listen'):response==='mediate'?action(a,4,'repair'):response==='support-a'?action(a,4,'encourage'):response==='support-b'?action(a,-3,'back_other'):a;
 const second=response==='listen'?action(b,2,'listen'):response==='mediate'?action(b,4,'repair'):response==='support-b'?action(b,4,'encourage'):response==='support-a'?action(b,-3,'back_other'):b;
 const nextEdge=response==='mediate'?append({...edge,affinity:clamp(edge.affinity+5,0,100),trust:clamp(edge.trust+4,0,100),tension:clamp(edge.tension-10,0,100)},s.currentYear,'repair','You helped '+a.name+' and '+b.name+' hear each other. They remain responsible for their own relationship.'):
 response==='support-a'||response==='support-b'?append({...edge,tension:clamp(edge.tension+5,0,100)},s.currentYear,'conflict','You supported one perspective; the disagreement remains their own.'):edge;
 const book=socialBook(n);
 n={...n,relationships:n.relationships.map(r=>r.id===a.id?first:r.id===b.id?second:r),socialGalaxy:{...book,edges:book.edges.map(e=>e.id===edge.id?nextEdge:e),notices:book.notices.filter(m=>m.id!==id),lastReplyYear:s.currentYear}};
 return {...n,chronicle:prependChronicle(makeChronicle(n,'circle-reply','life',notice.title,info.label+'. '+info.detail+'. '+(response==='pass'?'They will make their own decision.':response==='mediate'?'You reduced some tension without deciding their relationship.':'')),n.chronicle)};
}
const validKinds:ConnectionKind[]=['friendship','rivalry','mentorship','family','romance','former'];
const validMoments:ConnectionMomentKind[]=['met','support','conflict','repair','growth','romance','separation','family','loss','distance'];
export function readSocialGalaxy(raw:SocialGalaxy|undefined,s:Life):SocialGalaxy|undefined{
 if(!raw||raw.owner!==s.id||!Number.isInteger(raw.lastYear)||raw.lastYear>s.currentYear||!Array.isArray(raw.edges))return;
 const known=mapPeople(s),seen=new Set<string>();
 const number=(v:number)=>Number.isFinite(v)?clamp(Math.round(v),0,100):0;
 const validYear=(y:number)=>Number.isInteger(y)&&y<=s.currentYear;
 const edges=raw.edges.flatMap(e=>{
  if(!e||!known.has(e.a)||!known.has(e.b)||e.a===e.b||e.id!==pairId(e.a,e.b)||seen.has(e.id)||!validKinds.includes(e.kind)||(e.kind==='romance'&&[known.get(e.a)!,known.get(e.b)!].some(r=>age(r)<18||droid(r)))||!validYear(e.metYear)||!validYear(e.lastYear)||!validYear(e.lastMomentYear)||!Array.isArray(e.history))return [];
  seen.add(e.id);
  return [{...e,affinity:number(e.affinity),trust:number(e.trust),tension:number(e.tension),children:Number.isFinite(e.children)?clamp(Math.round(e.children!),0,3):undefined,
   history:e.history.filter(x=>x&&validYear(x.year)&&validMoments.includes(x.kind)&&typeof x.text==='string').slice(0,9).map(x=>({...x,text:x.text.slice(0,400)}))}];
 }).slice(0,LIMIT);
 const ids=new Set(edges.map(e=>e.id));
 const notices=Array.isArray(raw.notices)?raw.notices.filter(n=>{
  if(!n||!ids.has(n.edgeId)||!validYear(n.year)||s.currentYear-n.year>2||!validMoments.includes(n.kind)||typeof n.id!=='string'||typeof n.title!=='string'||typeof n.text!=='string')return false;
  const edge=edges.find(e=>e.id===n.edgeId),a=edge&&known.get(edge.a),b=edge&&known.get(edge.b);
  return !!edge&&!!a&&!!b&&noticeSourceMatches(s,n,edge,a,b);
 }).slice(0,3):[];
 return {owner:s.id,lastYear:raw.lastYear,edges,notices,lastReplyYear:raw.lastReplyYear!=null&&validYear(raw.lastReplyYear)?raw.lastReplyYear:undefined,lastFeaturedConversationYear:raw.lastFeaturedConversationYear!=null&&validYear(raw.lastFeaturedConversationYear)?raw.lastFeaturedConversationYear:undefined};
}
/** The successor inherits only actual contacts who remain in their circle. No
 * player's former trust, secret knowledge, or pending messages transfer. */
export function inheritSocialGalaxy(parent:Life,child:Life):Life {
 const oldById=new Map(parent.relationships.map(r=>[r.id,r]));
 const relationships=child.relationships.map(r=>{
  const original=oldById.get(r.id)??(r.id.startsWith('sibling_')?oldById.get(r.id.slice(8)):r.id.startsWith('coparent_')?oldById.get(r.id.slice(9)):undefined);
  return {...r,personality:original?identityFor(original):identityFor(r),personalBond:undefined};
 });
 const known=new Set(relationships.map(socialKey));
 const edges=socialBook(parent).edges.filter(e=>known.has(e.a)&&known.has(e.b)).map(e=>({...e,history:e.history.map(h=>({...h}))}));
 const inheritedRelationships=relationships.map(r=>r.autonomousLife?.partnerContactId&&!known.has(r.autonomousLife.partnerContactId)?{...r,autonomousLife:{...r.autonomousLife,partnerContactId:undefined}}:r);
 return {...child,relationships:inheritedRelationships,socialGalaxy:{owner:child.id,lastYear:child.currentYear,edges,notices:[]}};
}

/** Synchronize the original authored two-friend mail to the persistent actual pair. */
export function applyCircleMailChoice(s:Life,a:Person,b:Person,friendship:'close'|'strained'):Life {
 const book=socialBook(s),id=pairId(socialKey(a),socialKey(b));
 const existing=book.edges.find(e=>e.id===id);
 if(!existing&&(!allowedPair(a,b,s)||book.edges.filter(e=>!e.closed).length>=LIMIT||[socialKey(a),socialKey(b)].some(key=>book.edges.filter(e=>!e.closed&&(e.a===key||e.b===key)).length>=DEGREE)))return s;
 const edge=existing??newEdge(a,b,s);
 // A former lover or family member cannot be silently converted into a new romance or rivalry.
 const revised=append({...edge,affinity:clamp(edge.affinity+(friendship==='close'?8:-8),0,100),
  trust:clamp(edge.trust+(friendship==='close'?5:-5),0,100),tension:clamp(edge.tension+(friendship==='close'?-9:12),0,100)},s.currentYear,friendship==='close'?'repair':'conflict',
  friendship==='close'?a.name+' and '+b.name+' agreed to share credit.':a.name+' and '+b.name+' disagree about recognition.');
 const edges=[revised,...book.edges.filter(e=>e.id!==id)].slice(0,LIMIT);
 return {...s,socialGalaxy:{...book,edges}};
}
