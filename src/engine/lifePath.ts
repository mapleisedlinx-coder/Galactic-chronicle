import {actualCareerStation,localCareerContacts} from './careerNetwork';
import {getRequiredPlanetsForJob} from './jobLocation';
import {catalogForCharacter} from './governance/registry';
import { identityFor, recordPersonInteraction } from './people/personality';
import { schoolRecommendationMentor, hasSchoolRecommendation } from './schoolBenefits';
import { custodySupportQuote, familyRealismStories } from './familyRealism';
import type { CharacterState as Life, GameCatalog, JobData, RelationshipRecord, StatModifiers } from './types';
import type { Story } from './lifeStories';
import { getJobArchetype, getJobById } from './catalogIndex';
import { isJobAgeEligible } from './ageAndRoleGates';
import { makeChronicle, prependChronicle } from './chronicle/entries';
import { clamp, isChildRelationship } from './enginePrimitives';
import { lifeDecisionBusy } from './lifeAvailability';
import { localSchoolFocus, planetIdentity } from './planetIdentity';
import { schoolOptions, study } from './fieldNotes';
import { applyScaledStatMods } from './statGrowth';
import { hasActionPoints,spendActionPoint } from './actionPoints';
import { mentorDynastyChild,mentorDynastyChildLock } from './dynasty/mentorship';

export const schoolFocuses = {
  science: { label:'Science & droids', stat:'intellect', friend:'Mira Pell', teacher:'Tutor Sen Varo', careers:['technical','medical','research'] },
  service: { label:'Community & languages', stat:'charisma', friend:'Tavi Ren', teacher:'Tutor Len Varo', careers:['civic','service','commerce'] },
  craft: { label:'Craft & trade', stat:'intellect', friend:'Jessa Korr', teacher:'Tutor Nima Dell', careers:['technical','commerce','logistics'] },
  discovery: { label:'Exploration & navigation', stat:'morale', friend:'Rian Venn', teacher:'Tutor Olan Rees', careers:['flight','logistics','research'] },
} as const;
export type SchoolFocus = keyof typeof schoolFocuses;
type Profession = keyof typeof professions;
type CareerChoice = 'quality'|'team'|'balance';
type Budget = 'essentials'|'enrichment'|'flexible';
export const householdPlans: Record<Budget,{label:string;perChild:number;summary:string}> = {
  essentials:{label:'Essentials first',perChild:120,summary:'Affordable necessities · +1 bond per child'},
  enrichment:{label:'Learning & family time',perChild:300,summary:'Lessons, books and outings · +4 bond per child'},
  flexible:{label:'Flexible household',perChild:200,summary:'Balanced spending · +2 bond per child'},
};
type Case = { jobId:string; job:string; profession:Profession; year:number; choice:CareerChoice; contact?:string; contactKey?:string; ap?:number; merit?:number; closed?:boolean; appointment?:{owner:string;route:string;employerId?:string;historyIndex:number;startedYear:number;planetId:string} };
export type LifePath = {
  focus?:SchoolFocus; schoolYear?:number; schoolProjectYear?:number; graduation?:'scholarship'|'reference'; benefitUsed?:boolean;
  cases?:Case[]; budget?:Budget; budgetYear?:number; familySettledYear?:number;
  inherited?:{parent:string; focus:SchoolFocus; sessions:number};
  schoolSource?:{owner:string;year:number;planetId:string;mode:'local'|'guided';mentorId?:string;mentorKey?:string;peerId?:string};
};

export const professions = {
  medical:{label:'Medicine & care',title:'A crowded clinic',situation:'Two patients need time and the waiting room is full.',quality:'Review the patient notes',team:'Coordinate a second caregiver',stat:'intellect',follow:'The clinic adopted a better intake process.'},
  research:{label:'Research & education',title:'The disputed finding',situation:'A promising discovery has incomplete evidence.',quality:'Repeat the analysis',team:'Invite peer review',stat:'intellect',follow:'The review is now part of the archive.'},
  technical:{label:'Engineering & technical trades',title:'The failing workshop',situation:'A client reports a recurring fault and the schedule is packed.',quality:'Document the defect',team:'Organize a workshop review',stat:'intellect',follow:'The workshop recorded fewer repeat faults.'},
  commerce:{label:'Commerce & enterprise',title:'The difficult contract',situation:'A client requests terms that would leave your team stretched.',quality:'Negotiate fair terms',team:'Consult the team before signing',stat:'charisma',follow:'The contract became a useful precedent.'},
  logistics:{label:'Freight & logistics',title:'Cargo on hold',situation:'A delayed delivery puts a customer and your crew under pressure.',quality:'Reconcile the shipment records',team:'Coordinate a new delivery window',stat:'intellect',follow:'The depot improved its scheduling.'},
  service:{label:'Hospitality & creative work',title:'A demanding audience',situation:'Your venue or client expects a new experience on short notice.',quality:'Refine the presentation',team:'Share the creative work',stat:'charisma',follow:'Your team received thoughtful feedback.'},
  civic:{label:'Government & public service',title:'The contested petition',situation:'Residents disagree over a public decision.',quality:'Publish an impartial review',team:'Hold a listening session',stat:'charisma',follow:'The public record preserved your recommendation.'},
  flight:{label:'Flight & naval service',title:'The exhausted watch',situation:'A difficult rotation leaves your crew short on rest.',quality:'Review the duty roster',team:'Arrange peer support',stat:'intellect',follow:'The new rotation improved crew morale.'},
  military:{label:'Defense & service',title:'The returning unit',situation:'Your unit returns after a difficult assignment. Its members need support.',quality:'Record welfare concerns',team:'Organize a team debrief',stat:'charisma',follow:'The unit remembered how you treated its members.'},
  force:{label:'Force traditions',title:'The hesitant student',situation:'A fellow student doubts their path and seeks perspective.',quality:'Study the old teachings',team:'Listen without judgment',stat:'intellect',follow:'The reflection entered your order’s shared history.'},
  underworld:{label:'Fringe & underworld',title:'A question of loyalty',situation:'Two associates disagree about a promise they made.',quality:'Clarify the agreement',team:'Mediate the disagreement',stat:'charisma',follow:'Your reputation for keeping promises spread.'},
} as const;

export function professionFor(job:JobData):Profession {
  const a=getJobArchetype(job), t=job.title.toLowerCase();
  if(a==='underworld_bounty') return 'underworld';
  if(a==='force_order') return 'force';
  if(/medic|doctor|surgeon|healer|clinic|physician|nurse|bacta|medical/.test(t)) return 'medical';
  if(/scient|research|teacher|professor|archivist|historian|librar|academy instructor/.test(t)) return 'research';
  if(/cargo|freight|logistic|warehouse|dockworker|shipping|dispatcher|delivery/.test(t)) return 'logistics';
  if(/performer|artist|musician|actor|cantina|chef|cook|hotel|hospitality|designer|entertain|bartender/.test(t)) return 'service';
  if(a==='pilot_navy') return 'flight';
  if(a==='politics_intel') return 'civic';
  if(a==='medical_science') return 'research';
  if(a==='artisan_merchant') return 'commerce';
  if(a==='military_combat') return 'military';
  return 'technical';
}
const path=(s:Life)=>s.lifePath??{};
const enabled=(s:Life)=>!lifeDecisionBusy(s)&&s.sandboxRules?.challenge==null;
const log=(s:Life,title:string,body:string,type:'life'|'career'='life'):Life=>({...s,chronicle:prependChronicle(makeChronicle(s,'lifePath',type,title,body),s.chronicle)});
function stats(s:Life,mods:StatModifiers):Life {
  const v=applyScaledStatMods(s,mods); return {...s,stats:v.stats,statProgress:v.statProgress,annualStatGains:v.annualStatGains,forceLevel:v.forceLevel};
}
function addPerson(s:Life,r:RelationshipRecord):Life {
  return s.relationships.some(x=>x.id===r.id)?s:{...s,relationships:[...s.relationships,r]};
}
function schoolContact(s:Life,focus:SchoolFocus) {
  return 'school-focus/'+focus+'/'+s.id;
}
function canChooseOwnSchool(s:Life):boolean {
  const p=path(s);
  return !p.focus||!!(p.inherited&&p.schoolProjectYear==null&&!s.relationships.some(r=>r.id.startsWith('school-focus/')&&r.id.endsWith('/'+s.id)));
}
/** At isolated or besieged locations, study honestly through a guided project,
 * not a fabricated campus or classmate. Current location comes from the life. */
function schoolProjectContext(s:Life,c?:GameCatalog) {
  const planet=c?.planets.find(p=>p.id===s.currentPlanetId);
  if(!s.currentPlanetId||(c&&c.planets.length&&!planet))return;
  const guided=!!planet&&(planetIdentity(planet).isolated||(s.activeSieges??[]).some(x=>x.planetId===planet.id));
  const guardian=guided?s.relationships.find(r=>['Parent','Guardian','Mother','Father'].includes(r.role)&&r.alive!==false&&!r.detained&&
    r.currentPlanetId===s.currentPlanetId):undefined;
  return {planet,guided,guardian};
}
export function chooseSchoolFocus(s:Life,focus:SchoolFocus,c?:GameCatalog):Life {
  if(!enabled(s)||s.age<6||s.age>15||!canChooseOwnSchool(s)||!Object.hasOwn(schoolFocuses,focus)) return s;
  const context=schoolProjectContext(s,c);
  if(!context)return s;
  const def=schoolFocuses[focus], id=schoolContact(s,focus), planet=context.planet, match=!context.guided&&localSchoolFocus(planet)===focus;
  if(s.relationships.some(r=>r.id===id||r.id===id+'/teacher'))return s;
  const source:NonNullable<LifePath['schoolSource']>={owner:s.id,year:s.currentYear,planetId:s.currentPlanetId,mode:context.guided?'guided':'local'};
  let next=stats({...s,lifePath:{...path(s),focus,schoolYear:s.currentYear,schoolProjectYear:s.currentYear,schoolSource:source}},{[def.stat]:match?5:3});
  if(context.guided){
    const guardian=context.guardian;
    if(guardian)next={...next,relationships:next.relationships.map(r=>r.id===guardian.id?recordPersonInteraction(s,r,'school_project','We worked on a supervised learning project together.'):r)};
    return log(next,'First guided project: '+def.label,
      (guardian?guardian.name+' supervised ':'You completed a safe independent project in ')+def.label.toLowerCase()+'. No local campus, classmate or institutional reference was invented.');
  }
  const peer:RelationshipRecord={id,name:def.friend,role:'School friend',lifePathFocus:focus,species:s.speciesName,speciesId:s.speciesId,age:s.age,affinity:62,alive:true,currentPlanetId:s.currentPlanetId,occupation:'Student'};
  const teacher:RelationshipRecord={id:id+'/teacher',name:def.teacher,role:'School mentor',species:'Human',age:34,affinity:55,alive:true,currentPlanetId:s.currentPlanetId,occupation:'Teacher'};
  teacher.personality=identityFor(teacher);
  source.mentorId=teacher.id;source.mentorKey=teacher.personality.key;source.peerId=peer.id;
  next=addPerson(next,recordPersonInteraction(s,peer,'school_project','You chose '+def.label+' and worked on the school project with '+def.friend+'.'));
  next=addPerson(next,teacher);
  return log(next,'First school project: '+def.label,def.friend+' joined my project, and '+def.teacher+' encouraged us. This recorded focus can later support education or a matching first job.'+(match&&planet?' Local school specialism: '+planetIdentity(planet).school+' (+2 additional effort toward the chosen attribute).':''));
}
export function chooseGraduation(s:Life,choice:'scholarship'|'reference'):Life {
  if(!enabled(s)||s.age<16||s.age>17||!path(s).focus||path(s).graduation||!['scholarship','reference'].includes(choice)) return s;
  const mentor=schoolRecommendationMentor(s,'available');
  if(!mentor||mentor.alive===false||mentor.detained||(mentor.sharedLife?.owner===s.id&&mentor.sharedLife.estranged))return s;
  return log({...s,lifePath:{...path(s),graduation:choice}},'Graduation recommendation',
    choice==='scholarship'?`${mentor.name} arranged a written 300-credit scholarship for your next eligible program.`:
      `${mentor.name} provided a written recommendation worth up to 8 merit on your first matching entry-level role.`);
}
export function useSchoolReference(s:Life,job:JobData):Life {
  const p=path(s);
  if(s.sandboxRules?.challenge!=null||s.age<16||!isJobAgeEligible(s.age,job)||p.graduation!=='reference'||p.benefitUsed||!p.focus||job.rankTier>2||job.rankTier<1||
    !hasSchoolRecommendation(s)|| !(schoolFocuses[p.focus].careers as readonly string[]).includes(professionFor(job))) return s;
  const gain=Math.min(8,Math.max(0,100-(s.promotionMerit??0))); if(!gain)return s;
  return log({...s,lifePath:{...p,benefitUsed:true},promotionMerit:(s.promotionMerit??0)+gain},'Your school reference',
    'The recorded written recommendation supported your matching application. +'+gain+' promotion merit.','career');
}
function professionContext(s:Life,raw:GameCatalog){
  const c=catalogForCharacter(raw,s),job=getJobById(c,s.currentJobId);
  if(!enabled(s)||!job||s.age<16||!isJobAgeEligible(s.age,job)||s.yearsInCurrentJob<0||!c.planets.some(p=>p.id===s.currentPlanetId))return;
  const station=actualCareerStation(s,c),route=s.timeline?.id??s.id;
  if(s.age>=18){
    if(!station||station.employer.planetId!==s.currentPlanetId)return;
    const actor=localCareerContacts(s,c,station).find(r=>r.role!=='Rival');
    return {job,actor,appointment:{owner:s.id,route,employerId:station.employer.id,historyIndex:station.historyIndex,startedYear:station.startedYear,planetId:s.currentPlanetId}};
  }
  if(['underworld','military','flight','force','civic'].includes(professionFor(job)))return;
  const open=s.careerHistory.map((h,i)=>({h,i})).filter(x=>x.h.endYear===null),row=open[0];
  if(open.length!==1||row.h.jobId!==job.id||row.h.title!==job.title||row.h.factionId!==job.faction||row.h.rankTier!==job.rankTier||
    !Number.isSafeInteger(row.h.startYear)||row.h.startYear>s.currentYear||!job.era.includes(s.eraId)||
    (job.requirements.species?.length&&!job.requirements.species.includes(s.speciesId))||(job.requirements.originId&&job.requirements.originId!==s.originId)||
    ((job.requirements.force.requiredSensitive||job.requirements.force_sensitivity)&&!s.forceSensitive))return;
  const required=getRequiredPlanetsForJob(job,c);if(required.length&&!required.some(p=>p.id===s.currentPlanetId))return;
  return {job,actor:undefined,appointment:{owner:s.id,route,historyIndex:row.i,startedYear:row.h.startYear,planetId:s.currentPlanetId}};
}
function availableCase(s:Life,c:GameCatalog){
 const ctx=professionContext(s,c);if(!ctx||path(s).cases?.some(x=>x.year===s.currentYear)||path(s).cases?.some(x=>x.profession===professionFor(ctx.job)&&s.currentYear-x.year<4))return;
 return ctx;
}
function professionCaseTicket(s:Life,ctx:NonNullable<ReturnType<typeof availableCase>>,choice:CareerChoice){
 return JSON.stringify([ctx.appointment,s.currentYear,ctx.job.id,choice,choice==='team'?ctx.actor?.id:undefined,choice==='team'&&ctx.actor?identityFor(ctx.actor).key:undefined,s.actionsRemaining]);
}
function professionCaseLock(s:Life,ctx:NonNullable<ReturnType<typeof availableCase>>,choice:CareerChoice){
 return choice==='team'&&!ctx.actor?'No verified local workplace partner is currently available.':choice!=='balance'&&!hasActionPoints(s)?'Needs 1 AP':undefined;
}
export function decideProfession(s:Life,c:GameCatalog,jobId:string,choice:CareerChoice,expectedTicket?:string):Life {
 const ctx=availableCase(s,c);
 if(!ctx||ctx.job.id!==jobId||!['quality','team','balance'].includes(choice)||professionCaseLock(s,ctx,choice)||expectedTicket!==undefined&&expectedTicket!==professionCaseTicket(s,ctx,choice))return s;
 const {job,appointment}=ctx,profession=professionFor(job),def=professions[profession],actor=choice==='team'?ctx.actor:undefined;
 const payment=choice==='balance'?undefined:spendActionPoint(s,'life-path:profession:'+profession+':'+choice);if(payment&&!payment.allowed)return s;
 let next=payment?.state??s;
 const gain=Math.min(Math.max(0,100-(s.promotionMerit??0)),choice==='quality'?4:choice==='team'?3:0);
 next=stats(next,choice==='quality'?{[def.stat]:2,morale:-2}:choice==='team'?{charisma:2}:{morale:3});
 const phrase=choice==='quality'?def.quality:choice==='team'?def.team:'Set a sustainable workload';
 next={...next,relationships:actor?next.relationships.map(r=>r.id===actor.id&&identityFor(r).key===identityFor(actor).key?recordPersonInteraction(s,{...r,affinity:clamp(r.affinity+8,0,100)},'support',phrase+' together at the actual workplace.'):r):next.relationships,
   promotionMerit:clamp((next.promotionMerit??0)+gain,0,100),
   lifePath:{...path(s),cases:[...(path(s).cases??[]).slice(-29),{jobId:job.id,job:job.title,profession,year:s.currentYear,choice,appointment,ap:payment?.spentCost??0,merit:gain,...(actor?{contact:actor.id,contactKey:identityFor(actor).key}:{})}]}};
 return log(next,def.title,phrase+(actor?' with '+actor.name:'')+'. '+(gain?'Recorded preparation: +'+gain+' merit, not successful promotion-duty proof.':'No promotion merit or new work claimed.')+' Your choice remains part of your professional history.','career');
}
export function dependentChildren(s:Life):RelationshipRecord[] {
  return s.relationships.filter(r=>isChildRelationship(r)&&r.alive!==false&&(r.age??18)<18);
}
export function familyBudgetQuote(s:Life,age=s.age+1) {
  const children=dependentChildren(s), plan=path(s).budget;
  const amount=s.alive&&!s.prison&&s.age>=18&&age>=18&&s.sandboxRules?.challenge==null&&plan&&Object.hasOwn(householdPlans,plan)
    ?householdPlans[plan].perChild*children.length:0;
  const custody=custodySupportQuote(s);
  const perChild=children.length?amount/children.length:0;
  // Primary custody care is the household's own child-care spending, so the
  // existing plan counts toward that floor. Payments to a separate co-parent
  // are transfers and do not substitute for your personal household budget.
  const custodyOverlap=custody.children.filter(r=>r.custody?.plan==='primary').reduce(n=>n+Math.min(480,perChild),0);
  return {children,plan,amount,support:custody.amount-custodyOverlap,custodyGross:custody.amount,custodyOverlap};
}
export function setHouseholdPlan(s:Life,plan:Budget):Life {
  if(!enabled(s)||s.age<18||!dependentChildren(s).length||path(s).budgetYear===s.currentYear||!Object.hasOwn(householdPlans,plan))return s;
  const next={...s,lifePath:{...path(s),budget:plan,budgetYear:s.currentYear}};
  const q=familyBudgetQuote(next);
  return log(next,'Household plan: '+householdPlans[plan].label,'Next annual family spending including custody: '+(q.amount+q.support).toLocaleString()+' cr for '+q.children.length+' dependent children. The plan continues until you change it.');
}
export function pauseHouseholdPlan(s:Life):Life {
  if(!enabled(s)||s.age<18||!path(s).budget||path(s).budgetYear===s.currentYear)return s;
  return log({...s,lifePath:{...path(s),budget:undefined,budgetYear:s.currentYear}},'Household plan paused','The optional extra child-care allocation is paused. Existing family expenses still apply.');
}
export function mentorChildPath(s:Life,c:GameCatalog,id:string,focus:SchoolFocus):Life {
  const child=dependentChildren(s).find(r=>r.id===id&&(r.age??0)>=6);
  if(!enabled(s)||s.age<18||!child||!Object.hasOwn(schoolFocuses,focus)||child.lastMentoredYear===s.currentYear)return s;
  const result=mentorDynastyChild(s,id,'diplomacy',c);
  if(!result.success)return s;
  const updated={...result.state,relationships:result.state.relationships.map(r=>{
    if(r.id!==id)return r;
    const bonuses={...r.mentorStatBonuses};
    if(focus==='science'||focus==='craft')bonuses.intellect=clamp((bonuses.intellect??0)+2,0,28);
    if(focus==='service')bonuses.charisma=clamp((bonuses.charisma??0)+2,0,28);
    if(focus==='discovery')bonuses.intellect=clamp((bonuses.intellect??0)+1,0,28);
    return {...r,mentorStatBonuses:bonuses,lifePathFocus:focus};
  })};
  return log(updated,'A lesson for '+child.name,'We explored '+schoolFocuses[focus].label.toLowerCase()+'. This interest and existing mentorship bonuses can carry into their next playable life.');
}
export function inheritLifePath(parent:Life,heir:Life,child:RelationshipRecord):Life {
  const focus=child.lifePathFocus;
  if(!focus||!Object.hasOwn(schoolFocuses,focus)||parent.sandboxRules?.challenge!=null||heir.sandboxRules?.challenge!=null)return heir;
  return log({...heir,lifePath:{focus,schoolYear:heir.currentYear,inherited:{parent:parent.name,focus,sessions:child.mentorshipPoints??0}}},'A lesson inherited',parent.name+' introduced you to '+schoolFocuses[focus].label.toLowerCase()+'. Your own choices and career record begin here.');
}
export function tickLifePath(before:Life,end:Life):Life {
  if(!end.alive||before.sandboxRules?.challenge!=null)return end;
  const p=path(end); let next=end;
  const due=p.cases?.filter(x=>!x.closed&&x.year<end.currentYear)??[];
  for(const record of due) {
    const def=professions[record.profession],action=record.choice==='quality'?def.quality:record.choice==='team'?def.team:'Set a sustainable workload';
    next=log(next,record.job+' · One year later','You remembered your earlier choice: '+action+'. It remains part of your professional history. No new outcome, appointment credit or promotion merit is claimed.','career');
  }
  if(due.length)next={...next,lifePath:{...p,cases:p.cases?.map(x=>due.includes(x)?{...x,closed:true}:x)}};
  const q=familyBudgetQuote(before);
  if(q.amount>0&&!end.prison&&q.plan&&p.familySettledYear!==end.currentYear) {
    const bond=q.plan==='enrichment'?4:q.plan==='essentials'?1:2, ids=new Set(q.children.map(r=>r.id));
    next={...next,lifePath:{...path(next),familySettledYear:end.currentYear},relationships:next.relationships.map(r=>ids.has(r.id)&&r.alive!==false?{...r,affinity:clamp(r.affinity+bond,0,100)}:r)};
    next=log(next,'A year at home','Your '+householdPlans[q.plan].label.toLowerCase()+' plan supported '+q.children.length+' dependent children and strengthened their bonds.');
  }
  return next;
}
export function lifePathStories(s:Life,c:GameCatalog):Story[] {
  if(!enabled(s))return [];
  const out:Story[]=[], p=path(s), planet=c.planets.find(p=>p.id===s.currentPlanetId),localFocus=localSchoolFocus(planet);
  const project=schoolProjectContext(s,c);
  if(s.age>=6&&s.age<=15&&canChooseOwnSchool(s)&&project)out.push({id:'school-focus',title:project.guided?'Your first guided project':'Your first school project',text:(p.inherited?'You inherited an interest, but this is your own school year. Keep that interest or discover another without losing inherited aptitude. ':'')+(project.guided?'Ordinary schooling is not open here. Explore a safe guided project; no institutional reference is promised.':'A tutor asks which project you and a classmate want to work on. Your choice may support a later recommendation.')+(!project.guided&&planet&&localFocus?' '+planet.name+' schools specialize in '+planetIdentity(planet).school.toLowerCase()+'.':''),priority:2,choices:Object.entries(schoolFocuses).map(([id,d])=>({id,label:d.label,detail:project.guided?'Free · Guided learning with no invented school':('Free · Meet '+d.friend+' and '+d.teacher+(id===localFocus?' · Local specialty, +2 extra aptitude effort':'')),run:()=>chooseSchoolFocus(s,id as SchoolFocus,c)}))});
  const schools=schoolOptions(s,c);
  if(schools.length)out.push({id:'school-apprentice',title:'Choose an apprenticeship',text:'Spend a school term learning from a real mentor. It may help when applying for your first job.',priority:2,choices:schools.map(d=>({id:d.id,label:d.title,detail:'1 AP · '+d.trade,lock:hasActionPoints(s)?undefined:'Need 1 AP',run:()=>study(s,c,d.id)}))});
  const graduationMentor=schoolRecommendationMentor(s,'available');
  if(s.age>=16&&s.age<=17&&p.focus&&!p.graduation&&graduationMentor&&graduationMentor.alive!==false&&!graduationMentor.detained&&!(graduationMentor.sharedLife?.owner===s.id&&graduationMentor.sharedLife.estranged))out.push({id:'school-graduation',title:'Your graduation recommendation',text:'Choose one advantage for the next stage of your life. No job or education requirements are bypassed.',priority:2,choices:[{id:'scholarship',label:'Reserve a scholarship',detail:'300 cr off one eligible program',run:()=>chooseGraduation(s,'scholarship')},{id:'reference',label:'Ask for a work reference',detail:'Up to +8 merit on first matching entry-level job',run:()=>chooseGraduation(s,'reference')}]});
  const professional=availableCase(s,c);
  if(professional){const {job,actor}=professional,def=professions[professionFor(job)];
    const options=(['quality','team','balance'] as const).map(id=>({id,label:id==='quality'?def.quality:id==='team'?def.team:'Set a sustainable workload',
      detail:id==='quality'?'1 AP · up to +4 preparation merit · −2 morale':id==='team'?(actor?actor.name+' · ':'')+'1 AP · up to +3 preparation merit · actual partner bond':'Free · +3 morale · no promotion merit',
      lock:professionCaseLock(s,professional,id),run:(latest=s)=>decideProfession(latest,c,job.id,id,professionCaseTicket(s,professional,id))}));
    out.push({id:'profession-case',title:def.title,text:job.title+' · '+def.situation+' Choices are professional preparation, not completed promotion duties.',priority:2,choices:options});}
  const kids=dependentChildren(s);
  if(s.age>=18&&kids.length&&p.budgetYear!==s.currentYear)out.push({id:'household-budget',title:'Plan the household year',text:kids.map(r=>r.name).join(', ')+' depend on you. Pick a recurring budget, or leave your current plan unchanged.',priority:3,choices:[...Object.entries(householdPlans).map(([id,d])=>({id,label:d.label,detail:(()=>{const q=familyBudgetQuote({...s,lifePath:{...p,budget:id as Budget}});return (q.amount+q.support).toLocaleString()+' cr/year total with custody · '+d.summary;})(),run:()=>setHouseholdPlan(s,id as Budget)})),...(p.budget?[{id:'pause',label:'Pause the extra allocation',detail:'0 optional allocation · '+custodySupportQuote(s).amount.toLocaleString()+' cr/year custody obligation remains',run:()=>pauseHouseholdPlan(s)}]:[])]});
  const child=kids.find(r=>!mentorDynastyChildLock(s,r.id,c,'diplomacy'));
  if(s.age>=18&&child)out.push({id:'household-mentor-'+child.id,title:'Teach '+child.name+' a life lesson',text:'Share an interest and develop their potential. It carries into succession if you play as this child.',priority:3,choices:Object.entries(schoolFocuses).map(([id,d])=>({id,label:d.label,detail:'1 AP · +12 affinity · inherited aptitude',lock:hasActionPoints(s)?undefined:'Need 1 AP',run:(latest=s)=>latest.id===s.id&&latest.currentYear===s.currentYear&&latest.timeline?.id===s.timeline?.id?mentorChildPath(latest,c,child.id,id as SchoolFocus):latest}))});
  return [...out,...familyRealismStories(s,c)].filter(story=>story.choices.some(choice=>!choice.lock));
}

export function readLifePath(raw:LifePath|undefined,age:number,year:number):LifePath|undefined {
  if(!raw||typeof raw!=='object')return;
  const validFocus=(v:unknown):v is SchoolFocus=>typeof v==='string'&&Object.hasOwn(schoolFocuses,v);
  const validYear=(v:unknown):v is number=>Number.isSafeInteger(v)&&Number(v)<=year;
  const focus=validFocus(raw.focus)?raw.focus:undefined;
  const source=raw.schoolSource;
  const schoolSource=source&&typeof source.owner==='string'&&validYear(source.year)&&typeof source.planetId==='string'&&
    (source.mode==='guided'||source.mode==='local'&&typeof source.mentorId==='string'&&typeof source.mentorKey==='string'&&typeof source.peerId==='string')?source:undefined;
  const cases=Array.isArray(raw.cases)?raw.cases.filter(v=>v&&typeof v.jobId==='string'&&typeof v.job==='string'&&Object.hasOwn(professions,v.profession)&&validYear(v.year)&&['quality','team','balance'].includes(v.choice)).slice(-30):undefined;
  return {focus,schoolSource,schoolYear:focus&&validYear(raw.schoolYear)?raw.schoolYear:undefined,schoolProjectYear:validYear(raw.schoolProjectYear)?raw.schoolProjectYear:undefined,
    graduation:focus&&age>=16&&['scholarship','reference'].includes(raw.graduation??'')?raw.graduation:undefined,
    benefitUsed:raw.benefitUsed===true,cases,
    budget:age>=18&&raw.budget&&Object.hasOwn(householdPlans,raw.budget)?raw.budget:undefined,
    budgetYear:validYear(raw.budgetYear)?raw.budgetYear:undefined,
    familySettledYear:validYear(raw.familySettledYear)?raw.familySettledYear:undefined,
    inherited:raw.inherited&&validFocus(raw.inherited.focus)&&typeof raw.inherited.parent==='string'&&Number.isSafeInteger(raw.inherited.sessions)?raw.inherited:undefined};
}
