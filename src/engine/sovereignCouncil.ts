import type {CharacterState as Life,GameCatalog,RelationshipRecord as Person} from './types';
import {governingAppointment,isGoverningRuler} from './governance/historicalAuthority';
import {sovereignScenarioRecord} from './sovereignScenario/model';
import {councilOfficeKey,councilRoute,councilMemberAt,readSovereignCouncil,type CouncilEpisode,type CouncilRole,type CouncilMemberRecord,type CouncilSource,type CouncilApprovalSource} from './sovereignCouncilModel';
import {identityFor,bondFor,personalBoundaryFor,recordPersonInteraction} from './people/personality';
import {historyFor,remember} from './sharedLife';
import {verifiedAutonomousPosting} from './people/autonomousPosting';
import {lifeDecisionBusy} from './lifeAvailability';
import {hasActionPoints,spendActionPoint} from './actionPoints';
import {makeChronicle,prependChronicle} from './chronicle/entries';
const roles:CouncilRole[]=['advisor','comptroller'];
const roleLabel:Record<CouncilRole,string>={advisor:'Policy adviser',comptroller:'Treasury comptroller'};
function office(s:Life,c:GameCatalog):CouncilSource|undefined{
 const a=governingAppointment(s,c);if(!a||!isGoverningRuler(s,c))return;
 const o={source:a.source,jobId:a.job.id,polity:a.polity,siteId:a.siteId,startedYear:a.station.startedYear,historyIndex:a.station.historyIndex};return {...o,key:councilOfficeKey(o)};
}
const exact=(s:Life,id:string,key?:string):Person|undefined=>{
 const p=s.relationships.find(r=>r.id===id);if(!p||p.id===s.id||key!==undefined&&identityFor(p).key!==key||s.relationships.filter(r=>r.id===id||identityFor(r).key===identityFor(p).key).length!==1)return;return p;
};
function initialEpisode(s:Life,o:CouncilSource,allowAuthored=true):CouncilEpisode{
 const r=allowAuthored&&o.source==='scenario'?sovereignScenarioRecord(s):undefined;
 const members:CouncilMemberRecord[]=r?roles.flatMap((role,i)=>{const p=exact(s,r.councilIds[i]);if(!p||p.role!==(i===0?'Council advisor':'Treasury comptroller'))return [];return [{role,id:p.id,identityKey:identityFor(p).key,name:p.name,source:'authored' as const,appointedYear:o.startedYear,appointedRevision:0}];}):[];
 return {office:o,revision:0,members,reviews:[]};
}
function scoped(s:Life,c:GameCatalog){
 const o=office(s,c);if(!o)return;
 const b=readSovereignCouncil(s);if(s.sovereignCouncil!==undefined&&!b)return;
 return {o,b,e:b?.episodes.find(e=>e.office.key===o.key)??initialEpisode(s,o,!b)};
}
function write(s:Life,e:CouncilEpisode):Life{
 const b=readSovereignCouncil(s),old=b?.episodes.filter(x=>x.office.key!==e.office.key)??[];
 // Keep a direct-start episode while it can explain historical treasury receipts.
 const episodes=[e,...old.filter(x=>x.office.source==='scenario'),...old.filter(x=>x.office.source!=='scenario')].slice(0,8);
 return {...s,sovereignCouncil:{version:1,owner:s.id,route:councilRoute(s),episodes}};
}
export function initializeSovereignCouncil(s:Life,c:GameCatalog):Life{
 const q=scoped(s,c);return q&&!q.b?write(s,q.e):s;
}
function availability(s:Life,o:CouncilSource,p:Person|undefined):string{
 if(!p||p.alive===false)return 'Deceased or unavailable; no new approval.';
 if(p.detained)return 'Currently detained.';
 if((p.age??0)<18)return 'An adult adviser is required.';
 if(p.currentPlanetId!==o.siteId)return 'Away from the actual governing seat.';
 if(p.autonomousLife?.careerStep===-1||/^Retired\b/i.test(p.occupation??''))return 'Retired from active work.';
 if(historyFor(s,p).estranged||personalBoundaryFor(s,p))return 'Respect their expressed personal boundary.';
 const b=bondFor(s,p);if(p.affinity<40||b.trust<40||b.grievance>=35)return 'They are not willing to serve or advise at present.';
 return '';
}
function candidateReason(s:Life,c:GameCatalog,e:CouncilEpisode,p:Person,r:CouncilRole):string{
 if(exact(s,p.id)!==p)return 'Unique contact not confirmed.';
 const lock=availability(s,e.office,p);if(lock)return lock;
 if(e.members.some(m=>m.endedRevision===undefined&&(m.id===p.id||m.identityKey===identityFor(p).key)))return 'Already holds a council seat.';
 if(/parent|guardian|mother|father|child|son|daughter|sibling|brother|sister|spouse|partner|in-law/i.test(p.role)||p.married)return 'Personal kinship is not a council appointment.';
 const authored=e.members.find(m=>m.source==='authored'&&m.role===r&&m.id===p.id&&m.identityKey===identityFor(p).key);
 if(authored)return '';
 const a=p.autonomousLife,actual=verifiedAutonomousPosting(s,c,p);
 if(!a||a.contactId!==p.id||a.careerStep<1||!Number.isSafeInteger(a.lastYear)||a.lastYear>s.currentYear||a.yearsInRole<1||!p.occupation||!Array.isArray(a.history)||!a.history.some(x=>x.kind==='career'&&x.year<=s.currentYear))return 'No documented independent career experience.';
 if(r==='advisor'&&a.track!=='civic'&&!actual)return 'Needs actual civic or institutional service experience.';
 if(r==='comptroller'&&!['civic','trade','technical'].includes(a.track))return 'Needs actual administration, trade or technical experience.';
 const bond=bondFor(s,p);if(bond.trust<50||p.affinity<50)return 'They are not willing to accept this new appointment.';
 return '';
}
function preference(p:Person,r:CouncilRole):string{
 const i=identityFor(p),v=i.values;
 if(v.includes('fairness')||v.includes('knowledge'))return 'Transparent accounts and independent review';
 if(v.includes('family')||v.includes('community'))return 'Protect local civilian services';
 if(v.includes('freedom'))return 'Compromise and local autonomy';
 if(v.includes('security')||v.includes('duty'))return 'Protect reserves and existing obligations';
 return r==='comptroller'?'Prioritize a sustainable public reserve':'Seek a cautious negotiated settlement';
}
function currentMember(s:Life,e:CouncilEpisode,r:CouncilRole){
 const record=councilMemberAt(e,r),person=record&&exact(s,record.id,record.identityKey),reason=record?availability(s,e.office,person):'Vacant seat; no invented adviser.';
 return {role:r,label:roleLabel[r],record,person,available:!!person&&!reason,reason,proposal:person&&!reason?preference(person,r):undefined};
}
export type CouncilChoice={id:string;label:string;detail:string;ap:number;reason?:string;ticket:string};
export function sovereignCouncilView(s:Life,c:GameCatalog){
 const q=scoped(s,c);if(!q)return;
 const {e,o}=q,seats=roles.map(r=>currentMember(s,e,r));
 const busy=lifeDecisionBusy(s)||!!s.pendingProceduralEvent?'Resolve the current decision first.':undefined;
 const choices:CouncilChoice[]=[];
 const offer=(id:string,label:string,detail:string,ap:number,reason?:string,actor?:Person)=>{const effective=ap&&s.sandboxRules?.unlimitedActions?0:ap;
  choices.push({id,label,detail,ap:effective,reason:busy??reason??(ap&&!hasActionPoints(s)?'Needs 1 AP.':undefined),ticket:JSON.stringify([s.id,councilRoute(s),s.currentYear,o.key,e.revision,id,actor&&[actor.id,identityFor(actor).key,actor.currentPlanetId,actor.alive,actor.detained,actor.affinity,bondFor(s,actor)],seats.map(x=>[x.record,x.reason,x.person&&identityFor(x.person).key,x.person?.affinity]),s.actionsRemaining])});};
 for(const seat of seats){
  const r=seat.role;if(seat.record){offer('release:'+r,'Release '+seat.label,'End only this public council membership; the person keeps their own life and memories.',0);if(seat.available&&seat.person)offer('talk:'+r,'Talk privately with '+seat.person.name,'An optional ordinary conversation, no institutional payment or forced loyalty.',1,s.annualApLedger?.actionUsage?.['council:talk:'+r]?'Already spoke privately this year.':undefined,seat.person);}
  if(!seat.record||!seat.available){
   const people=s.relationships.filter(p=>!candidateReason(s,c,e,p,r)).sort((a,b)=>bondFor(s,b).trust-bondFor(s,a).trust||a.id.localeCompare(b.id)).slice(0,3);
   for(const p of people)offer('appoint:'+r+':'+p.id,'Invite '+p.name+' as '+seat.label,'A willing local contact with documented independent experience. No personal/public payment, no new allegiance.',1,e.members.length>=40?'Council appointment archive is full.':s.annualApLedger?.actionUsage?.['council:appoint:'+r]?'Already appointed this seat this year.':undefined,p);
  }
 }
 if(seats.some(x=>x.available))offer('hear','Hear available council proposals','Record their independent priorities; no law, money or territory changes automatically.',1,s.annualApLedger?.actionUsage?.['council:hear']?'Already heard proposals this year.':undefined);
 return {office:o,seats,choices,revision:e.revision,lastReview:e.reviews.at(-1)};
}
export function resolveSovereignCouncil(s:Life,c:GameCatalog,ticket:string,id:string):{state:Life;success:boolean;message:string}{
 const q=scoped(s,c),view=sovereignCouncilView(s,c),choice=view?.choices.find(x=>x.id===id);
 const fail=(message:string)=>({state:s,success:false,message});
 if(!q||!view||!choice||choice.reason||choice.ticket!==ticket)return fail(choice?.reason??'The council or this offer is no longer current.');
 const e=q.e,parts=id.split(':'),r=parts[1] as CouncilRole;let updated=e,next=s,message='';
 // Existing actual personal AP system; zero-cost release has no repeat benefit.
 const key='council:'+parts.slice(0,2).join(':'),ap=spendActionPoint(s,key,parts[0]==='release'?0:1);if(!ap.allowed)return fail(ap.message);next=ap.state;
 if(parts[0]==='release'||parts[0]==='appoint'){
  const prior=councilMemberAt(e,r),revision=e.revision+1;
  let members=e.members.map(m=>m===prior?{...m,endedYear:s.currentYear,endedRevision:revision}:m);
  if(parts[0]==='appoint'){
   const p=exact(s,parts.slice(2).join(':'));if(!p||candidateReason(s,c,e,p,r))return fail('This contact is not currently willing or eligible.');
   members=[...members,{role:r,id:p.id,identityKey:identityFor(p).key,name:p.name,source:'voluntary',appointedYear:s.currentYear,appointedRevision:revision}];message=p.name+' accepted the '+roleLabel[r].toLowerCase()+' appointment. Their personal relationships and occupation remain separate.';
  }else message=roleLabel[r]+' membership ended. No personal relationship, payment or new office was created.';
  updated={...e,revision,members};
 }else if(id==='hear'||parts[0]==='talk'){
  const seats=id==='hear'?view.seats.filter(x=>x.available):view.seats.filter(x=>x.role===r&&x.available);
  if(!seats.length)return fail('No actual adviser is available.');
  const people=seats.map(x=>x.person!);message=id==='hear'?'Heard '+people.map(p=>p.name).join(' and ')+'; the proposals do not change law or public money.':'You and '+people[0].name+' agreed to spend ordinary time talking. No institutional obligation or forced loyalty.';
  if(id!=='hear')next={...next,relationships:s.relationships.map(p=>p===people[0]?remember(s,recordPersonInteraction(s,p,'listen',message),message):p)};
  updated={...e,reviews:[...e.reviews,{year:s.currentYear,revision:e.revision,action:id==='hear'?'hear' as const:'talk' as const,actorIds:people.map(p=>p.id),proposals:seats.map(x=>x.proposal!),ap:ap.spentCost}].slice(-40)};
 }else return fail('Unknown council action.');
 next=write(next,updated);return {state:{...next,chronicle:prependChronicle(makeChronicle(s,'sovereign-council','life','Council · '+choice.label,message),s.chronicle)},success:true,message};
}
export function currentCouncilRoster(s:Life,c:GameCatalog){
 const q=scoped(s,c);
 if(!q)return;
 const members=roles.flatMap(role=>{
  const m=councilMemberAt(q.e,role);
  const person=m&&exact(s,m.id,m.identityKey);
  return person&&person.alive!==false?[person]:[];
 });
 return {office:q.o.key,revision:q.e.revision,members};
}
export function sovereignCouncilApproval(s:Life,c:GameCatalog):CouncilApprovalSource|undefined{
 const q=scoped(s,c);if(!q)return;
 const seats=roles.map(r=>currentMember(s,q.e,r));if(!seats.every(x=>x.available&&x.record&&x.person&&!x.person.married&&!/^(Spouse|Partner)$/i.test(x.person.role)))return;
 return {officeKey:q.o.key,councilRevision:q.e.revision,members:seats.map(x=>({id:x.record!.id,identityKey:x.record!.identityKey,appointmentYear:x.record!.appointedYear,role:x.role,affinity:x.person!.affinity})) as CouncilApprovalSource['members']};
}

/** Close only the actual membership episode when its office has ended; an away
 * visit merely suspends local advice and does not rewrite past approvals. */
export function reconcileSovereignCouncil(s:Life):Life{
 const b=readSovereignCouncil(s);if(!b)return s;let changed=false;
 const episodes=b.episodes.map(e=>{const row=s.careerHistory[e.office.historyIndex];if(row?.endYear===null&&s.currentJobId===e.office.jobId&&s.factionId===e.office.polity&&!s.retirement&&!s.world?.collapsed.includes(e.office.polity)&&s.alive)return e;
   if(!e.members.some(m=>m.endedRevision===undefined))return e;changed=true;const revision=e.revision+1;return {...e,revision,members:e.members.map(m=>m.endedRevision===undefined?{...m,endedYear:row?.endYear??s.currentYear,endedRevision:revision}:m)};});
 return changed?{...s,sovereignCouncil:{...b,episodes}}:s;
}
