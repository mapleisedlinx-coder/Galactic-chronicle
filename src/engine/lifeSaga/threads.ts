import type { CharacterState as Life, GameCatalog, RelationshipRecord } from '../types';
import type { Story } from '../lifeStories';
import { clamp, isChildRelationship } from '../enginePrimitives';
import { getJobById } from '../catalogIndex';
import { isJobAgeEligible } from '../ageAndRoleGates';
import { getBusinessTierFromJobId } from '../businessEmpire';
import { BUSINESS_RIVALS } from '../businessEmpireCatalog';
import { isLivingSpouseRelationship } from '../personal/relationships';
import { sourceNames, type Source } from './catalog';
import type { ContactSnapshot, SagaThread, ThreadChoice } from './model';
import { enabled, book, note, snapshot, bond, contact, stats } from './state';
import { servicePersonId, preserveServicePerson, syncServicePeople } from './service';

function candidate(s:Life,source:Source):SagaThread|undefined {
  if(book(s).threads.some(t=>t.source===source))return;
  let title='',fact='',person:ContactSnapshot|undefined,link:string|undefined,minAge=6;
  if(source==='school'){
    const r=s.relationships.find(r=>r.role==='School friend'&&r.alive!==false);
    if(!r||s.age<6||s.age>17)return;
    title='The classmate who remembers';fact=r.name+' was part of your '+(s.lifePath?.focus??'school')+' project. They ask whose name should go on the work.';person=snapshot(r);
  }else if(source==='family'){
    if(s.age<12)return;
    const r=s.relationships.find(r=>r.alive!==false&&!r.detained&&r.affinity<65&&((s.age>=18&&(isLivingSpouseRelationship(r)||isChildRelationship(r)))||['Parent','Sibling','Guardian'].includes(r.role)))
      ??s.relationships.find(r=>r.alive!==false&&!r.detained&&s.age>=18&&(isLivingSpouseRelationship(r)||isChildRelationship(r)&&(r.age??0)>=6));
    if(!r)return;
    minAge=s.age>=18?18:12;title='Two versions of home';fact=r.name+' is part of your household or close family. A disagreement about time and priorities has been left unresolved.'+(s.businessEmpire?' '+s.businessEmpire.companyName+' competes for your attention.':s.currentJobId?' Your professional commitments have made time together harder.':'');person=snapshot(r);
  }else if(source==='service'){
    if(s.age<18)return;
    const m=s.militaryCombat?.squadmates?.find(m=>m.tours>0||m.status==='kia');
    const r=s.relationships.find(r=>r.serviceIdentity?.owner===s.id&&r.serviceIdentity.tours>0);
    if(!m&&!r)return;
    const rec=m?preserveServicePerson(s,m).relationships.find(r=>r.id===servicePersonId(s,m)):r;
    if(!rec)return;
    title='The names on the service record';fact=rec.name+' served '+(rec.serviceIdentity?.tours??0)+' tours alongside you'+(rec.alive===false?' and was lost during service.':'.')+' What should remain on the record?';person=snapshot(rec);link=rec.serviceIdentity?.lastPost;minAge=18;
  }else if(source==='business'){
    const e=s.businessEmpire, tier=getBusinessTierFromJobId(s.currentJobId);
    if(s.age<18||!e||!tier||tier<1)return;
    const rival=BUSINESS_RIVALS.find(r=>!(e.acquiredRivalIds??[]).includes(r.id)&&r.minTier<=Math.max(3,tier));
    if(!rival)return;
    title='The rival across the exchange';fact=e.companyName+' and '+rival.name+' compete for the same market. An invitation to discuss fair terms has arrived.';
    const school=book(s).threads.find(t=>t.source==='school'&&t.chapters[0]?.choice==='reach');
    const friend=s.relationships.find(r=>r.id===school?.contact?.id&&r.alive!==false&&r.affinity>=60);
    if(friend)fact+=' '+friend.name+', your old classmate, has offered an introduction.';link=e.ticker;minAge=18;
    person={id:'commercial-contact/'+s.id+'/'+rival.id,name:rival.name+' representative',species:'Human',age:36,affinity:45,alive:true,occupation:'Business representative',planet:s.currentPlanetId};
  }else{
    const h=[...(s.electionState?.history??[])].sort((a,b)=>b.year-a.year)[0];
    if(s.age<18||!h)return;
    title='An old election promise';fact='The '+h.officeTitle+' election against '+h.rivalName+' ended '+(h.won?'in victory.':'in defeat.')+' The other campaign wants to discuss the public record.';
    const business=book(s).threads.find(t=>t.source==='business'&&t.chapters[0]?.choice==='reach');
    const representative=s.relationships.find(r=>r.id===business?.contact?.id&&r.alive!==false);
    if(representative)fact+=' An earlier introduction through '+representative.name+' still shapes your contacts.';
    link=h.id;minAge=18;
    person={id:'election-contact/'+s.id+'/'+h.id,name:h.rivalName,species:'Human',age:Math.max(s.age+3,25),affinity:42,alive:true,occupation:'Former election candidate',planet:s.currentPlanetId};
  }
  return {id:'saga-thread-'+source,source,title,fact,contact:person,link,originYear:s.currentYear,originAge:s.age,dueYear:s.currentYear,minAge,chapters:[]};
}
function current(s:Life,source:Source) {return book(s).threads.find(t=>t.source===source)??candidate(s,source);}
function related(s:Life,t:SagaThread):RelationshipRecord|undefined {return s.relationships.find(r=>r.id===t.contact?.id);}
function livePerson(s:Life,t:SagaThread) {
  const p=related(s,t);
  return p?p.alive!==false&&!p.detained:!!t.contact?.alive&&!t.contact.detained&&!t.chapters.length;
}
const choices:ThreadChoice[]=['reach','stand','leave'];
const labels={
  school:{reach:'Share the credit with your classmate',stand:'Claim your own contribution',leave:'Keep the project private'},
  family:{reach:'Make time to listen',stand:'Explain your own boundaries',leave:'Keep your distance for now'},
  service:{reach:'Honor the comrade or keep in touch',stand:'Record your own version of service',leave:'Leave the record private'},
  business:{reach:'Discuss fair terms with the representative',stand:'Compete on your own terms',leave:'Decline the meeting'},
  politics:{reach:'Listen to the former opponent',stand:'Defend your original public position',leave:'Decline political contact'},
} satisfies Record<Source,Record<ThreadChoice,string>>;

const returningLabels:Record<Source,Record<ThreadChoice,string>>={
  school:{reach:'Reconnect with the classmate as an adult',stand:'Explain how your paths diverged',leave:'Let the school years remain in the past'},
  family:{reach:'Make a sincere attempt to repair the bond',stand:'Maintain honest family boundaries',leave:'Let the strained relationship remain distant'},
  service:{reach:'Catch up with your former comrade',stand:'Share your account of service with them',leave:'Leave your shared service record private'},
  business:{reach:'Reopen a cooperative conversation',stand:'Maintain your independence in the market',leave:'Close this commercial relationship'},
  politics:{reach:'Reopen dialogue with your former opponent',stand:'Defend your original position and record differences',leave:'Leave the old political contest behind'},
};
const endingLabels:Record<Source,Record<ThreadChoice,string>>={
  school:{reach:'Preserve your shared school memories',stand:'Record the lesson without renewing the friendship',leave:'Close the old school chapter'},
  family:{reach:'Leave a reconciled family story for your heirs',stand:'Record your own account of the disagreement',leave:'Preserve the unresolved family silence'},
  service:{reach:'Preserve the names in a shared service tribute',stand:'Leave your own service testimony',leave:'Seal the personal service record'},
  business:{reach:'Record a history of professional cooperation',stand:'Leave a record of independent enterprise',leave:'Close the old rivalry privately'},
  politics:{reach:'Record an account that includes both sides',stand:'Preserve your own political testimony',leave:'Let the old public dispute end'},
};
function labelFor(t:SagaThread,choice:ThreadChoice){return (t.chapters.length===0?labels:t.chapters.length===1?returningLabels:endingLabels)[t.source][choice];}
function bondEffect(t:SagaThread,choice:ThreadChoice) {
  if(choice==='reach')return t.chapters.length&&t.chapters.at(-1)?.choice!=='reach'?12:8;
  return choice==='stand'?-3:-5;
}

function phaseText(s:Life,t:SagaThread) {
  if(!t.chapters.length)return t.fact;
  const p=related(s,t),past=t.chapters.at(-1)!;
  if(!livePerson(s,t))return t.contact?.name+' is '+(p?.alive===false?'no longer alive':p?.detained?'currently detained':'no longer in your circle')+'. The earlier choice is still part of your story. '+(p?.alive===false?'You can honor their memory without pretending they returned.':'You can record your perspective without contacting them.');
  const stay=t.source==='business'?s.businessEmpire?.ticker===t.link:t.source==='politics'?s.electionState?.heldOffice!=null:true;
  return t.contact?.name+' has returned to your story after '+(s.currentYear-t.originYear)+' years. '+(p?.occupation?'They now work as '+p.occupation+'. ':'')+(past.choice==='reach'?'They remember how you listened.':past.choice==='stand'?'They remember that you stood your ground.':'Your silence was not forgotten.')+(stay?'':' Your previous position has changed; the conversation is personal, not an official action.');
}
export function respondSagaThread(s:Life,c:GameCatalog,source:Source,expectedYear:number,expectedPhase:number,choice:ThreadChoice):Life {
  if(!enabled(s)||!choices.includes(choice))return s;
  const t=current(s,source);
  if(!t||t.closed||s.age<t.minAge||s.currentYear<t.dueYear||t.originYear!==expectedYear||t.chapters.length!==expectedPhase)return s;
  if((source==='service'||source==='business'||source==='politics')&&s.age<18)return s;
  if(t.chapters.length===0&&source==='business'){
    const job=getJobById(c,s.currentJobId);if(!job||!isJobAgeEligible(s.age,job)||!getBusinessTierFromJobId(job.id))return s;
  }
  let next=s;
  if(source==='service')next=syncServicePeople(next);
  if(t.contact&&!related(next,t)&&t.chapters.length===0){
    const r=t.contact;
    next=contact(next,{id:r.id,name:r.name,species:r.species,role:source==='service'?'Service comrade':source==='business'?'Business rival':source==='politics'?'Political rival':'Family acquaintance',age:r.age,affinity:r.affinity,alive:r.alive,detained:r.detained,currentPlanetId:r.planet,occupation:r.occupation});
  }
  const live=livePerson(next,t);
  const effect=bondEffect(t,choice);
  if(live)next=bond(next,t.contact?.id,effect);
  const phase=t.chapters.length;
  // The real office/company is affected only when the original context still exists.
  // No invented assignment, election, acquisition or payout is granted.
  let material='';
  const currentJob=getJobById(c,next.currentJobId);
  if(source==='business'&&next.businessEmpire?.ticker===t.link&&currentJob&&isJobAgeEligible(next.age,currentJob)&&getBusinessTierFromJobId(currentJob.id)&&choice!=='leave'&&live&&s.age>=18){
    const old=next.businessEmpire!.valuationMultiplier;
    const acquired=next.businessEmpire?.acquiredRivalIds?.some(id=>t.contact?.id.endsWith('/'+id));
    if(!acquired){
      const adjustment=choice==='reach'?.025:phase===0?.04:-.015;
      const changed=Math.max(.85,Math.min(2,old*(1+adjustment)));
      next={...next,businessEmpire:{...next.businessEmpire!,valuationMultiplier:changed}};
      const pct=Math.round((changed/old-1)*1000)/10;
      material=' Company valuation factor '+(pct>=0?'+':'')+pct+'%.';
    }
  }
  const originElection=next.electionState?.history?.find(h=>h.id===t.link);
  if(source==='politics'&&next.electionState?.heldOffice&&originElection?.factionId===next.electionState.heldOffice.factionId&&originElection.officeTitle===next.electionState.heldOffice.officeTitle&&choice!=='leave'&&live&&s.age>=18){
    const delta=choice==='reach'?4:-2;
    next={...next,electionState:{...next.electionState,heldOffice:{...next.electionState.heldOffice,approvalRating:clamp(next.electionState.heldOffice.approvalRating+delta,0,100)}}};
    material=' Current approval '+(delta>0?'+':'')+delta+'.';
  }
  next=stats(next,{morale:choice==='reach'?3:choice==='leave'?(-2):1});
  if(source==='family'&&next.deepLife&&live){
    next={...next,deepLife:{...next.deepLife,stress:clamp(next.deepLife.stress+(choice==='reach'?-4:choice==='leave'?3:1),0,100)}};
  }
  let desc=live?(labelFor(t,choice)+'. '+t.contact!.name+' '+(choice==='reach'?'remembered your willingness to listen.':choice==='stand'?'remembered your boundaries.':'remembered that you did not answer.')):(choice==='reach'?'You honored the record without contacting the absent person.':choice==='stand'?'You preserved your own account of what happened.':'You kept the record private.');
  if(phase===2){
    const opened=t.chapters[0]?.choice;
    desc+=choice==='reach'&&live?(opened==='reach'?' The original bond survived the decades.': ' The earlier conflict is still part of the record, but you made real peace.'):choice==='reach'?' The loss is permanent, but its memory can be honored.':' The differing accounts remain part of the family story.';
    desc+=' This is the final chapter, preserved in your family chronicle.';
  }
  const closed=phase>=2;
  const dueYear=closed?s.currentYear:s.currentYear+(phase===0?4:7);
  const minAge=source==='school'&&phase===0?18:t.minAge;
  const r=related(next,t), changed={...t,contact:r?snapshot(r):t.contact,chapters:[...t.chapters,{year:s.currentYear,age:s.age,choice,text:desc+material}],dueYear,minAge,closed};
  const b=book(next);
  return note({...next,storySaga:{...b,threads:[...b.threads.filter(x=>x.id!==t.id),changed]}},sourceNames[source]+' · '+(phase===0?'First chapter':phase===1?'Years later':'A lasting consequence'),desc+material);
}
export function personalSagaStories(s:Life,c:GameCatalog):Story[] {
  if(!enabled(s))return [];
  return (Object.keys(sourceNames) as Source[]).flatMap(source=>{
    const t=current(s,source);if(!t||t.closed||s.currentYear<t.dueYear||s.age<t.minAge)return [];
    const live=livePerson(s,t),phase=t.chapters.length;
    const stage=phase===0?'':phase===1?' · Years later':' · Final chapter';
    return [{id:t.id,title:t.title+stage,text:phaseText(s,t),priority:phase>0?2:3,choices:choices.map(choice=>({
      id:choice,label:!live&&phase>0?(choice==='reach'?'Honor the record':choice==='stand'?'Record your perspective':'Leave the memory private'):labelFor(t,choice),
      detail:'Free · '+(live?((bondEffect(t,choice)>0?'+':'')+bondEffect(t,choice)+' bond'):'No contact, only memory')+(phase<2?' · later consequences':' · final record'),run:()=>respondSagaThread(s,c,source,t.originYear,phase,choice)}))}];
  });
}
