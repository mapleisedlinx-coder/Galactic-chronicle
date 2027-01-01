import {careerAttendance} from '../careerNetwork';
import type { CharacterState as Life, GameCatalog, JobData } from '../types';
import type { Story } from '../lifeStories';
import { getJobById } from '../catalogIndex';
import { isJobAgeEligible } from '../ageAndRoleGates';
import { professionFor } from '../lifePath';
import { hasActionPoints, spendActionPoint } from '../actionPoints';
import { clamp } from '../enginePrimitives';
import { careerJourneys, type Profession } from './catalog';
import type { CareerJourney, Stage, Approach, CareerChapter } from './model';
import { enabled, book, note, stats, bond, contact } from './state';

const stageDone=(j:CareerJourney,stage:Stage)=>j.chapters.some(c=>c.stage===stage);
const primary=(s:Life,j:Profession)=>s.stats[careerJourneys[j].stat];
const merit=(s:Life,n:number)=>({...s,promotionMerit:clamp((s.promotionMerit??0)+n,0,100)});
function activeRole(s:Life,c:GameCatalog):JobData|undefined {
  const job=getJobById(c,s.currentJobId);
  if(!enabled(s)||!job||s.age<16||!isJobAgeEligible(s.age,job)||careerAttendance(s,c).dutyLock)return;
  const p=professionFor(job) as Profession;
  // High-stakes career arcs are adult-only even where introductory jobs start earlier.
  if(s.age<18&&['underworld','military','flight','force','civic'].includes(p))return;
  return job;
}
function currentCareer(s:Life,c:GameCatalog) {
  const job=activeRole(s,c);if(!job)return;
  const p=professionFor(job) as Profession;
  const j=book(s).careers[p];
  return {job,p,j,def:careerJourneys[p]};
}
function writeCareer(s:Life,p:Profession,j:CareerJourney,chapter:CareerChapter):Life {
  const b=book(s);
  return note({...s,storySaga:{...b,careers:{...b.careers,[p]:{...j,chapters:[...j.chapters,chapter]}}}},
    careerJourneys[p].credential+' · '+chapter.stage,chapter.text,'career');
}
function training(s:Life,c:GameCatalog,jobId:string,choice:'accept'|'archive'):Life {
  const cur=currentCareer(s,c);
  if(!cur||cur.job.id!==jobId||cur.j||!['accept','archive'].includes(choice))return s;
  const {job,p,def}=cur;
  let next=s;
  if(choice==='accept'){
    const ap=spendActionPoint(s,'saga:profession:training:'+p);if(!ap.allowed)return s;
    next=stats(ap.state,{[def.stat]:4,morale:2});
  }
  const mentorId='profession-mentor/'+s.id+'/'+p;
  const colleague=s.relationships.find(r=>r.role==='Coworker'&&r.occupation===job.title&&r.alive!==false&&!r.detained&&r.currentPlanetId===s.currentPlanetId);
  next=contact(next,{id:mentorId,name:def.mentor,role:'Professional mentor',species:s.speciesName,age:Math.max(s.age+8,30),affinity:choice==='accept'?65:45,alive:true,occupation:job.title+' mentor',currentPlanetId:s.currentPlanetId});
  if(colleague&&choice==='accept')next=bond(next,colleague.id,3);
  const year=s.currentYear, j:CareerJourney={profession:p,jobId:job.id,jobTitle:job.title,firstYear:year,mentorId,chapters:[],reviewDue:year+2};
  if(choice==='accept')next=merit(next,4);
  return writeCareer(next,p,j,{stage:'training',year,age:s.age,choice,outcome:'recorded',
    text:choice==='accept'?def.mentor+' guided you through '+def.training.toLowerCase()+'. Up to +4 merit and professional growth.':'You began your own learning path. '+def.mentor+' remains part of your professional network.'});
}
function readiness(s:Life,p:Profession,j:CareerJourney,choice:Approach) {
  const mentor=s.relationships.find(r=>r.id===j.mentorId&&r.alive!==false&&!r.detained&&r.currentPlanetId===s.currentPlanetId);
  const trained=j.chapters.some(c=>c.stage==='training'&&c.choice==='accept');
  const learned=s.lifePath?.focus&&(careerJourneys[p].school as readonly string[]).includes(s.lifePath.focus);
  const schoolBond=book(s).threads.find(t=>t.source==='school'&&t.chapters[0]?.choice==='reach');
  const schoolFriend=s.relationships.find(r=>r.id===schoolBond?.contact?.id&&r.alive!==false&&r.affinity>=60);
  const preparation=primary(s,p)+(book(s).aspiration===p?5:0)+(schoolFriend?4:0)+(trained?7:0)+(learned?5:0)+(mentor&&mentor.affinity>=60?5:0)+Math.min(5,Math.max(0,s.yearsInCurrentJob))-Math.max(0,Math.floor((45-s.stats.morale)/5));
  const need=careerJourneys[p].threshold+(choice==='bold'?12:choice==='shared'?0:-8);
  return {score:Math.round(preparation),need,success:preparation>=need};
}
function review(s:Life,c:GameCatalog,jobId:string,choice:Approach):Life {
  const cur=currentCareer(s,c);
  if(!cur||cur.job.id!==jobId||!cur.j||stageDone(cur.j,'review')||s.currentYear<cur.j.reviewDue||!['bold','careful','shared'].includes(choice))return s;
  const {job,p,j,def}=cur,check=readiness(s,p,j,choice);
  const gain=check.success?(choice==='bold'?14:choice==='shared'?10:7):-7, mentorBond=choice==='shared'?9:check.success?3:-4;
  let next=merit(stats(bond(s,j.mentorId,mentorBond),{morale:check.success?4:-6}),gain);
  const chapter:CareerChapter={stage:'review',year:s.currentYear,age:s.age,choice,outcome:check.success?'success':'failure',
    text:(check.success?def.success:def.failure)+' '+(check.success?'Up to +'+gain+' merit. Earned '+def.credential+'.':'−7 merit, −6 morale. A recovery project becomes available in two years. The failure stays in your record.')};
  return writeCareer(next,p,{...j,jobId:job.id,jobTitle:job.title,credential:check.success,scar:check.success?undefined:def.failure,recoveryDue:check.success?undefined:s.currentYear+2},chapter);
}
function recover(s:Life,c:GameCatalog,jobId:string,choice:'repair'|'archive'):Life {
  const cur=currentCareer(s,c);
  if(!cur||cur.job.id!==jobId||!cur.j?.scar||stageDone(cur.j,'recovery')||s.currentYear<(cur.j.recoveryDue??Infinity)||!['repair','archive'].includes(choice))return s;
  const {p,j,def,job}=cur;
  let next=s;
  if(choice==='repair'){
    const ap=spendActionPoint(s,'saga:profession:recovery:'+p);if(!ap.allowed)return s;
    next=merit(stats(bond(ap.state,j.mentorId,8),{[def.stat]:3,morale:5}),8);
  }
  return writeCareer(next,p,{...j,jobId:job.id,jobTitle:job.title,credential:choice==='repair',recoveryDue:undefined},{stage:'recovery',year:s.currentYear,age:s.age,choice,outcome:'recorded',
    text:choice==='repair'?def.recover+'. Your professional standing is restored and you earn the credential. The original failure remains a permanent part of your story.':'You acknowledged the failed review without pursuing official recovery. The lost credential is not restored.'});
}
function senior(s:Life,c:GameCatalog,jobId:string,choice:'accept'|'archive'):Life {
  const cur=currentCareer(s,c);
  if(!cur||cur.job.id!==jobId||!cur.j||!stageDone(cur.j,'review')||stageDone(cur.j,'senior')||s.currentYear<cur.j.firstYear+7||cur.j.recoveryDue||!['accept','archive'].includes(choice))return s;
  const {j,p,def,job}=cur;
  let next=s;
  if(choice==='accept'){
    const ap=spendActionPoint(s,'saga:profession:senior:'+p);if(!ap.allowed)return s;
    next=merit(stats(bond(ap.state,j.mentorId,6),{charisma:2,morale:4}),6);
  }
  return writeCareer(next,p,{...j,jobId:job.id,jobTitle:job.title},{stage:'senior',year:s.currentYear,age:s.age,choice,outcome:'recorded',
    text:choice==='accept'?def.senior+'. Your profession benefits from the experience you gained; this becomes part of your family archive.':'You recorded the lessons of your senior role instead of taking on another commitment.'});
}
function retirementMatches(s:Life,c:GameCatalog,p:Profession,j:CareerJourney):boolean {
  const former=s.retirement?.formerJobTitle;if(!former)return false;
  if(j.jobTitle===former)return true;
  const prior=s.careerHistory.findLast(r=>r.title===former);
  const role=prior&&getJobById(c,prior.jobId);
  return !!role&&professionFor(role)===p;
}
function retirement(s:Life,c:GameCatalog,p:Profession,choice:'accept'|'archive'):Life {
  const j=book(s).careers[p], r=s.retirement, def=careerJourneys[p];
  if(!enabled(s)||s.age<18||!r||!j||!retirementMatches(s,c,p,j)||stageDone(j,'retirement')||!['accept','archive'].includes(choice))return s;
  return writeCareer(choice==='accept'?stats(bond(s,j.mentorId,5),{morale:5}):s,p,{...j,jobTitle:r.formerJobTitle,retiredYear:r.retiredYear},{
    stage:'retirement',year:s.currentYear,age:s.age,choice,outcome:'recorded',text:choice==='accept'?def.retire+'. A real chapter of your career closes, ready to be passed on to your heir.':'You recorded your retirement privately. Your pension and actual service history remain unchanged.'});
}
export function careerSagaStories(s:Life,c:GameCatalog):Story[] {
  if(!enabled(s))return [];
  const out:Story[]=[], cur=currentCareer(s,c);
  const sameMoment=(latest:Life)=>latest.id===s.id&&(latest.timeline?.id??latest.id)===(s.timeline?.id??s.id)&&latest.currentYear===s.currentYear;
  if(cur){
    const {job,p,j,def}=cur, ap=hasActionPoints(s)?undefined:'Need 1 AP';
    if(!j)out.push({id:'saga-career-training-'+p,title:def.training,text:job.title+' · '+def.lesson+' '+(s.lifePath?.focus&&(def.school as readonly string[]).includes(s.lifePath.focus)?'Your school focus improves readiness.':'')+(book(s).aspiration===p?' Your childhood ambition matches this profession.':''),priority:2,choices:[
      {id:'accept',label:'Study with '+def.mentor,detail:'1 AP · professional skill growth · up to +4 merit',lock:ap,run:(latest=s)=>sameMoment(latest)?training(latest,c,job.id,'accept'):latest},
      {id:'archive',label:'Learn independently',detail:'Free · review opens in two years',run:(latest=s)=>sameMoment(latest)?training(latest,c,job.id,'archive'):latest}]});
    else if(!stageDone(j,'review')&&s.currentYear>=j.reviewDue)out.push({id:'saga-career-review-'+p,title:'Professional crossroads · '+def.credential,text:job.title+' · '+def.risk+' Readiness is based on your actual skill, preparation and mentor bond.',priority:2,choices:(['bold','careful','shared'] as const).map(k=>{
      const r=readiness(s,p,j,k);return {id:k,label:def[k],detail:'Readiness '+r.score+'/'+r.need+' · '+(r.success?'Expected success':'Risk of permanent failed review')+' · '+(k==='bold'?'14':k==='shared'?'10':'7')+' merit if successful',run:(latest=s)=>sameMoment(latest)?review(latest,c,job.id,k):latest};
    })});
    else if(j.scar&&!stageDone(j,'recovery')&&s.currentYear>=(j.recoveryDue??Infinity))out.push({id:'saga-career-recovery-'+p,title:'A second chance · '+def.credential,text:j.scar+' Your earlier failure is not erased, but you can rebuild standing.',priority:2,choices:[
      {id:'repair',label:def.recover,detail:'1 AP · restore credential · up to +8 merit',lock:ap,run:(latest=s)=>sameMoment(latest)?recover(latest,c,job.id,'repair'):latest},
      {id:'archive',label:'Acknowledge the permanent record',detail:'Free · no credential restored',run:(latest=s)=>sameMoment(latest)?recover(latest,c,job.id,'archive'):latest}]});
    else if(stageDone(j,'review')&&!stageDone(j,'senior')&&!j.recoveryDue&&s.currentYear>=j.firstYear+7)out.push({id:'saga-career-senior-'+p,title:'Leave your mark · '+def.credential,text:'After years in '+def.training.toLowerCase()+', your knowledge can help the next generation.',priority:3,choices:[
      {id:'accept',label:def.senior,detail:'1 AP · professional legacy · up to +6 merit',lock:ap,run:(latest=s)=>sameMoment(latest)?senior(latest,c,job.id,'accept'):latest},
      {id:'archive',label:'Record your personal lessons',detail:'Free · preserve career history',run:(latest=s)=>sameMoment(latest)?senior(latest,c,job.id,'archive'):latest}]});
  }
  if(s.retirement&&s.age>=18)for(const [p,j] of Object.entries(book(s).careers) as [Profession,CareerJourney][]){
    if(!retirementMatches(s,c,p,j)||stageDone(j,'retirement'))continue;
    const d=careerJourneys[p];out.push({id:'saga-career-retirement-'+p,title:'Your last professional chapter',text:'Retired as '+s.retirement.formerJobTitle+' after '+s.retirement.totalYearsServed+' years. Choose what you leave behind.',priority:2,choices:[{id:'accept',label:d.retire,detail:'Free · +5 morale · preserved for heirs',run:()=>retirement(s,c,p,'accept')},{id:'archive',label:'Record your private memories',detail:'Free · pension unaffected',run:()=>retirement(s,c,p,'archive')}]});
  }
  return out;
}
export function careerCredentialMultiplier(s:Life,c:GameCatalog):number {
  if(s.sandboxRules?.challenge!=null||s.prison||!s.alive)return 1;
  const j=getJobById(c,s.currentJobId);
  if(!j||!isJobAgeEligible(s.age,j))return 1;
  return book(s).careers[professionFor(j) as Profession]?.credential?1.03:1;
}
