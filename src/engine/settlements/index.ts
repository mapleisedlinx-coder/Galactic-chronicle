import {deedHousingTier,restoreRealEstateState,habitableProperty} from '../propertyIntegrity';
import { stewardProjectBonus } from '../unwritten/institutions';
import type { CharacterState as Life, GameCatalog, PlanetData, RelationshipRecord } from '../types';
import type { Story } from '../lifeStories';
import { institutionKinds,limit,baseline,blankMetrics,MAX_WORLDS,readSettlementBook,settlementEconomy,type InstitutionKind,type Settlement,type SettlementBook,type SettlementReport,type Residence,type ProjectReceipt,type ProjectRole,type ProjectCompletion,type HouseholdMoveReceipt } from './model';
import { planetEconomy } from '../regions';
import { lifeDecisionBusy } from '../lifeAvailability';
import { hasActionPoints,spendActionPoint } from '../actionPoints';
import { actionCostLabel } from '../actionCostLabel';
import { makeChronicle,prependChronicle } from '../chronicle/entries';
import { landmark } from '../horizonAtlas';
import { historyFor } from '../sharedLife';
import { applyScaledStatMods } from '../statGrowth';
import { canOpenCivicProject, localIdentityPolicy, residenceRegistrationPolicy } from '../planetIdentity';
import { localProjectAppointment,projectBudget,annualProjectBudget,spendProjectMaterials } from './projectService';
import { householdMovePlan } from './householdMove';
import { identityFor,recordPersonInteraction } from '../people/personality';

const names:Record<InstitutionKind,{label:string;project:string;role:string;track:string}>={clinic:{label:'Health services',project:'Clinic capacity',role:'community clinic',track:'care'},school:{label:'Education',project:'Learning space',role:'learning cooperative',track:'technical'},market:{label:'Local livelihoods',project:'Market and workshops',role:'market association',track:'trade'},housing:{label:'Housing access',project:'Affordable housing',role:'housing cooperative',track:'civic'}};
export { names as institutionNames };
const planet=(c:GameCatalog,id:string)=>c.planets.find(p=>p.id===id);
const label=(c:GameCatalog,id:string)=>planet(c,id)?.name??id;
const vulnerableProgram=(kind:string)=>kind==='urban'||kind==='trade'||kind==='scholarly';
const experienceTrack:Record<string,string>={urban:'civic',scholarly:'civic',industrial:'technical',trade:'trade',frontier:'trade',desert:'technical',forest:'care',ocean:'technical',farming:'trade',cold:'technical'};
const rank=(n:number)=>n<35?'Critical':n<50?'Under pressure':n<70?'Stable':'Strong';
const initial=(s:Life,p:PlanetData,c:GameCatalog):Settlement=>{const base=baseline(p),q=planetEconomy(s,c,p.id),stress=Math.min(12,Math.max(0,q.severity*.15));return {planet:p.id,lastYear:s.currentYear,lastSeen:s.currentYear,visits:0,metrics:{clinic:limit(base.clinic-stress*.5),school:limit(base.school-stress*.35),market:limit(base.market+q.business*.2),housing:limit(base.housing-Math.max(0,q.cost)*.2)},improvements:blankMetrics(),controller:q.controller,history:[]};};
function freshResidence(s:Life,c:GameCatalog):Residence {const id=s.birthPlanetId&&planet(c,s.birthPlanetId)?s.birthPlanetId:s.currentPlanetId;return {planet:id,since:s.currentYear-s.age,years:0,former:[]};}
export function settlementBook(s:Life,c:GameCatalog):SettlementBook {
 const raw=s.settlements;
 if(raw?.owner===s.id&&raw.year<=s.currentYear&&raw.worlds&&raw.residence&&planet(c,raw.residence.planet))return raw;
 return {owner:s.id,year:s.currentYear,residence:freshResidence(s,c),worlds:{},reports:[]};
}
const report=(b:SettlementBook,...v:SettlementReport[]):SettlementBook=>({...b,reports:[...v,...b.reports].slice(0,24)});
function trim(b:SettlementBook,here:string):SettlementBook {const rows=Object.entries(b.worlds);if(rows.length<=MAX_WORLDS)return b;rows.sort(([a,x],[d,y])=>Number(d===here||d===b.residence.planet)-Number(a===here||a===b.residence.planet)||Number(!!y.project)-Number(!!x.project)||Object.values(y.improvements).reduce((n,v)=>n+v,0)-Object.values(x.improvements).reduce((n,v)=>n+v,0)||y.lastSeen-x.lastSeen||a.localeCompare(d));return {...b,worlds:Object.fromEntries(rows.slice(0,MAX_WORLDS))};}
function recordAt(s:Life,c:GameCatalog,id:string,b=settlementBook(s,c)):Settlement|undefined {const p=planet(c,id);return p?(b.worlds[id]??initial(s,p,c)):undefined;}
/** Actual public clinic expenditure is posted by the scenario treasury, not a
 * personal grant or completed capital improvement. This updates local service capacity only. */
export function applyPublicClinicGrant(s:Life,c:GameCatalog,id:string,delta:number):Life|undefined {
 const p=planet(c,id),b=settlementBook(s,c),r=recordAt(s,c,id,b);
 if(!p?.available_services?.includes('medical_bay')||!r||!Number.isSafeInteger(delta)||delta<=0||delta>8||r.metrics.clinic+delta>100)return;
 const metrics={...r.metrics,clinic:r.metrics.clinic+delta};
 const updated={...r,metrics,lastYear:s.currentYear,lastSeen:s.currentYear};
 return {...s,settlements:trim({...b,year:s.currentYear,worlds:{...b.worlds,[id]:updated}},id)};
}
export function noteSettlementArrival(before:Life,after:Life,c:GameCatalog):Life {
 if(!after.alive||before.currentPlanetId===after.currentPlanetId||after.sandboxRules?.challenge!=null)return after;
 let book=settlementBook(before,c);const dest=recordAt(after,c,after.currentPlanetId,book);if(!dest)return after;
 const from=recordAt(before,c,before.currentPlanetId,book);
 book={...book,year:after.currentYear,worlds:{...book.worlds,...(from?{[from.planet]:{...from,lastSeen:before.currentYear}}:{}),[dest.planet]:{...dest,lastSeen:after.currentYear,visits:dest.visits+1}}};
 if(!dest.visits)book=report(book,{year:after.currentYear,planet:dest.planet,kind:'arrival',text:'First recorded arrival in '+label(c,dest.planet)+'. Your household residence remains '+label(c,book.residence.planet)+'.'});
 return {...after,settlements:trim(book,after.currentPlanetId)};
}
function projectKind(r:Settlement):InstitutionKind {return [...institutionKinds].sort((a,b)=>(r.metrics[a]+r.improvements[a]*12)-(r.metrics[b]+r.improvements[b]*12)||a.localeCompare(b))[0];}
function localPeople(s:Life,id:string):RelationshipRecord[]{return s.relationships.filter(r=>r.alive!==false&&!r.detained&&r.currentPlanetId===id&&(r.age??0)>=18&&r.speciesId!=='droid'&&r.species?.toLowerCase()!=='droid');}
/** Annual settlement change is deterministic and independent of player event RNG. */
export function tickSettlements(before:Life,s:Life,c:GameCatalog):Life {
 if(!s.alive||before.id!==s.id||s.currentYear<=before.currentYear||s.sandboxRules?.challenge!=null)return s;
 let b=settlementBook(s,c);if(b.year===s.currentYear&&Object.keys(b.worlds).length)return s;
 const remote=[...new Set(s.relationships.filter(r=>r.alive!==false&&!r.detained&&r.autonomousLife&&(r.age??0)>=18).map(r=>r.currentPlanetId).filter((id):id is string=>!!id))].sort().slice(0,6);
 const worldIds=[...new Set([...Object.keys(b.worlds),s.currentPlanetId,b.residence.planet,before.currentPlanetId,...remote])];
 const worlds:Record<string,Settlement>={...b.worlds};const completions:ProjectCompletion[]=[];const reports:SettlementReport[]=[];const year=s.currentYear;
 for(const id of worldIds){const p=planet(c,id);if(!p)continue;const prior=b.worlds[id]??initial(before,p,c);const q=planetEconomy(s,c,id),base=baseline(p);const here=id===s.currentPlanetId;
  const pressure=Math.max(0,q.severity);const instability=s.sandboxRules?.instability===0;const stress=instability?0:Math.min(12,Math.round(pressure*.2));
  const metric=(k:InstitutionKind,delta:number)=>limit(prior.metrics[k]+(base[k]-prior.metrics[k])*.13+prior.improvements[k]*.7+delta,15,100);
  let metrics:typeof base={clinic:metric('clinic',-stress*.65+Math.max(0,-q.cost)*.12),school:metric('school',-stress*.4+Math.max(0,q.pay)*.13),market:metric('market',q.business*.24-stress*.25),housing:metric('housing',-Math.max(0,q.cost)*.22-stress*.25)};
  let improvements={...prior.improvements},project=prior.project?{...prior.project}:undefined;
  let notice=prior.lastNoticeYear;
  if(prior.controller!==q.controller)reports.push({year,planet:id,kind:'authority',text:label(c,id)+' changed administration. The local institutions and household records remain.'});
  if(Math.min(...Object.values(metrics))<40&&(prior.lastNoticeYear===undefined||year-prior.lastNoticeYear>=4)){reports.push({year,planet:id,kind:'strain',text:label(c,id)+' reports '+names[projectKind({...prior,metrics})].label.toLowerCase()+' under strain'+(q.label?' during '+q.label:'')+'.'});notice=year;}
  const identity=localIdentityPolicy(s,p,q.controller);
  if(project&&project.started<year&&(!identity.siege||project.kind==='clinic')){const count=localPeople(s,id).filter(r=>r.autonomousLife?.track===names[project!.kind].track).length;
   const grant=annualProjectBudget(projectBudget(project,prior.lastYear),s,pressure);
   const advance=Math.min(100-project.progress,Math.floor(grant.balance/6),Math.max(4,Math.min(22,12+Math.min(4,count*2)+Math.round(q.business*.12)-stress+stewardProjectBonus(s,id,project.kind))));
   project={...project,progress:project.progress+advance,budget:spendProjectMaterials(grant,advance)};
   if(project.progress>=100){const k=project.kind;completions.push({era:s.eraId,planet:id,kind:k,started:project.started,year,budget:project.budget!,returned:project.budget!.balance,labor:project.labor,funds:project.funds});improvements[k]=Math.min(3,improvements[k]+1);metrics={...metrics,[k]:limit(metrics[k]+18)};reports.push({year,planet:id,kind:'completed',text:label(c,id)+' opened its '+names[k].project.toLowerCase()+' after '+(year-project.started)+' years. Local support and funding: '+project.labor+' player shifts, '+project.funds.toLocaleString()+' recorded personal credits; '+(project.budget?.spent??0)+' public materials credits spent (recorded since 10.8).'});project=undefined;}
  }
  if(canOpenCivicProject(s,p)&&!project&&Math.min(...Object.values(metrics))<48&&((year+id.length)%3===0)){const k=projectKind({...prior,metrics,improvements});if(improvements[k]<3){project={kind:k,started:year,progress:0,labor:0,funds:0};reports.push({year,planet:id,kind:'started',text:label(c,id)+' began a community '+names[k].project.toLowerCase()+' project.'});}}
  worlds[id]={...prior,planet:id,lastYear:year,lastSeen:here?year:prior.lastSeen,metrics,improvements,controller:q.controller,project,lastNoticeYear:notice,migration:{year,arrivals:0,departures:0},history:[...prior.history,{year,metrics:{...metrics}}].slice(-6)};
 }
 b=trim(report({...b,projectCompletions:[...completions,...(b.projectCompletions??[])].slice(0,24),year,moves:{year,keys:[]},residence:{...b.residence,years:b.residence.years+Number(s.currentPlanetId===b.residence.planet)},worlds},...reports),s.currentPlanetId);
 // Only significant news at the actual current location reaches the chronicle.
 const local=reports.filter(x=>x.planet===s.currentPlanetId&&(x.kind==='completed'||x.kind==='authority')).slice(0,2);
 let chronicle=s.chronicle;for(const r of local)chronicle=prependChronicle(makeChronicle({...s,chronicle},'settlement-year','life',label(c,r.planet)+' · '+(r.kind==='completed'?'Community milestone':'New administration'),r.text),chronicle);
 return {...s,settlements:b,chronicle};
}
export function inheritSettlements(parent:Life,heir:Life,c:GameCatalog):Life {
 if(!planet(c,heir.currentPlanetId))return heir;
 const residence={planet:heir.currentPlanetId,since:heir.currentYear,years:0,former:[]};
 const old=parent.settlements?.owner===parent.id&&parent.settlements.year<=parent.currentYear?readSettlementBook(parent.settlements):undefined;
 if(parent.settlements&&!old)return heir;
 if(!old)return {...heir,settlements:{owner:heir.id,year:heir.currentYear,residence,worlds:{},reports:[]}};
 const worlds=Object.fromEntries(Object.entries(old.worlds).filter(([id,r])=>planet(c,id)&&r.lastYear<=heir.currentYear).map(([id,r])=>[id,{...r,visits:0,migration:undefined,project:r.project?{...r.project,lastContribution:undefined}:undefined,lastReadYear:undefined}]));
 return {...heir,settlements:trim({...old,owner:heir.id,year:heir.currentYear,residence,moves:undefined,householdMoves:undefined,reports:old.reports.filter(r=>r.year<=heir.currentYear&&r.kind!=='arrival'&&r.kind!=='residence'),projectReceipts:old.projectReceipts?.filter(r=>r.year<=heir.currentYear),projectCompletions:old.projectCompletions?.filter(r=>r.year<=heir.currentYear),worlds,identityExperienceYear:undefined},heir.currentPlanetId)};
}
export type SettlementAction='listen'|'start'|'volunteer'|'fund'|'settle'|'household'|'experience'|'staff'|'coordinate'|'decline';
export type SettlementTicket={planet:string;year:number;owner:string;action:SettlementAction;kind?:InstitutionKind;project?:string;move?:string;memberIds?:string[]};
export function settlementView(s:Life,c:GameCatalog,id=s.currentPlanetId,selectedMemberIds?:string[]){
 const p=planet(c,id);if(!p)return;const b=settlementBook(s,c),r=recordAt(s,c,id,b)!;const q=planetEconomy(s,c,id);const local=localPeople(s,id);
 const institutions=institutionKinds.map(k=>({kind:k,...names[k],districtName:(landmark(p.id)?.place??p.name)+' · '+names[k].role,score:r.metrics[k],status:rank(r.metrics[k]),completed:r.improvements[k],contact:local.find(x=>x.autonomousLife?.track===names[k].track)}));
 const previous=r.history.at(-2);const moveCost=Math.max(100,Math.round(p.cost_of_living*.22*(1+q.cost/100)));
 const household=householdMovePlan(s,c,b.residence.planet,id,selectedMemberIds),members=household.members;
 const busy=!Number.isFinite(s.credits)||lifeDecisionBusy(s)||s.pendingProceduralEvent||s.sandboxRules?.challenge!=null?'Finish current decisions or travel first.':id!==s.currentPlanetId?'Visit this world first.':'';
 const holdAP=!hasActionPoints(s)?'Need 1 AP.':'';
 const current=r.project;const identity=localIdentityPolicy(s,p,q.controller);const registration=residenceRegistrationPolicy(s,p,q.controller);const experienceContact=s.age>=18?local.find(x=>!x.isChild&&!historyFor(s,x).estranged&&x.autonomousLife?.track===experienceTrack[identity.profile.kind]):undefined;
 const choices:{ticket:SettlementTicket;label:string;detail:string;ap:number;credits:number;lock:string}[]=[];
 const appointment=current&&localProjectAppointment(s,c,id,current.kind);
 const budget=current&&projectBudget(current,s.currentYear);
 const projectSignature=JSON.stringify([s.eraId,s.sandboxRules?.difficulty??'standard',!!s.sandboxRules?.unlimitedActions,q.controller,identity.permitLock,identity.siege,current?[current.started,current.kind,current.progress,current.lastContribution,budget,appointment,s.credits,s.actionsRemaining]:[projectKind(r),r.metrics,r.improvements,s.credits,s.actionsRemaining]]);
 const moveSignature=(action:SettlementAction,ap:number,credits:number)=>JSON.stringify([s.timeline?.id??s.id,s.id,s.eraId,s.currentYear,s.age,b.residence.planet,b.residence.since,b.residence.lastMoveYear,id,action,credits,s.credits,s.actionsRemaining,s.sandboxRules?.unlimitedActions?0:ap,s.sandboxRules?.difficulty??'standard',q.controller,identity.siege,identity.permitLock,registration.status,registration.lock,
 action==='household'?household.selectedMemberIds:[],household.rows.map(r=>[r.person.id,r.identityKey,r.person.age,r.person.role,r.person.currentPlanetId,r.person.custody??null,r.person.coParentId??null,r.person.alive!==false,r.person.detained??false,r.eligible,r.reason,r.fare,action==='household'?r.required:null,r.passage??null])]);
 function add(action:SettlementAction,label:string,detail:string,ap:number,credits:number,lock:string,kind?:InstitutionKind){choices.push({ticket:{planet:id,owner:s.id,year:s.currentYear,action,kind,...(['start','volunteer','fund','staff','coordinate','decline'].includes(action)?{project:projectSignature}:{}),...(['settle','household'].includes(action)?{move:moveSignature(action,ap,credits)}:{}),...(action==='household'?{memberIds:selectedMemberIds??household.selectedMemberIds}:{})},label,detail,ap,credits,lock:busy||lock||(ap?holdAP:'')||(credits>0&&s.credits<credits?'Need '+credits+' cr.':'')});}
 const age=(n:number)=>s.age<n?'Age '+n+'+.':'';
 if(r.lastReadYear!==s.currentYear)add('listen','Read the local bulletin','See what residents are dealing with. No resource change.',0,0,age(6));
 if(!current){const k=projectKind(r);if(r.improvements[k]<3)add('start','Propose '+names[k].project.toLowerCase(),'Start a local improvement; it still takes years and actual community work.',1,0,age(18)||(!canOpenCivicProject(s,p)?identity.siege?'New projects are paused during siege.':'No independent civic project authority at this remote location.':'')||identity.permitLock,k);}
 else {const workLock=identity.profile.isolated?'No public civic project authority here.':identity.siege&&current.kind!=='clinic'?'Only clinic relief work is open during siege.':current.kind!=='clinic'?identity.permitLock:'';const used=workLock|| (current.progress>=99?'Ready for completion at next annual settlement.':current.lastContribution===s.currentYear?'Already contributed this year.':'');const volunteer=Math.min(16,99-current.progress),fund=Math.min(22,99-current.progress),fee=Math.ceil(180*fund/22);add('volunteer','Help with '+names[current.kind].project.toLowerCase(),'Contribute '+volunteer+' progress. The community continues work in later years.',1,0,age(16)||used,current.kind);add('fund','Contribute to '+names[current.kind].project.toLowerCase(),'Donate '+fee+' cr for '+fund+' progress. No ownership or personal cash reward.',0,fee,age(18)||used,current.kind);
  if(appointment&&budget){
   const manager=appointment.role==='manager',progress=Math.min(manager?22:18,99-current.progress,Math.floor(budget.balance/6));
   add(manager?'coordinate':'staff',manager?'Coordinate the local project':'Complete an institutional service shift',(manager?'Your actual management appointment permits supervised scheduling of this project. ':'Your current local civilian appointment supplies trained work. ')+progress+' progress; '+progress*6+' cr from the public materials envelope, no personal pay or promotion.',1,0,age(18)||used||(!progress?'The public materials envelope is exhausted.':''),current.kind);
  }
  add('decline','Not this year','Leave the work to residents. No AP, public or personal credits; your commitment is closed for this project this year.',0,0,age(16)||(current.lastContribution===s.currentYear?'Already made a project decision this year.':''),current.kind);
 }
 // A single annual locally grounded activity rather than parallel repeatable reward systems.
 const youth=s.age<18, experienceLabel=youth?identity.profile.lesson:identity.profile.work;
 const mentor=s.age>=6&&s.age<18?'A local educator guides this school visit.':'A local association offers a practical community shift.';
 const access=identity.profile.isolated?'No open community programme at this isolated station.':identity.siege?'Public programmes are suspended during the siege.':identity.permitLock|| (identity.restricted&&vulnerableProgram(identity.profile.kind)&&q.severity>=10?'The local administration has suspended public gatherings.':'');
 add('experience',experienceLabel,mentor+' '+identity.profile.custom+' +2 '+identity.profile.skill+' training effort (subject to growth and cap).'+(experienceContact?' '+experienceContact.name+' joins you: up to +2 bond.':''),1,0,age(6)||(b.identityExperienceYear===s.currentYear?'You already took part in a local experience this year.':'')||access);
 if(id!==b.residence.planet){const used=registration.lock||(b.residence.lastMoveYear===s.currentYear?'One residential move per year.':'');
  add('settle','Establish residence here','Register your own household address. Existing property and employment do not transfer. '+registration.detail,1,moveCost,age(16)||used||household.soloLock);
  if(household.rows.length)add('household','Relocate selected household here','Registration '+moveCost+' cr; actual commercial passage '+household.fare+' cr for '+(members.map(x=>x.name).join(', ')||'no selected member')+'. Other contacts remain where they live. '+registration.detail,1,moveCost+household.fare,age(18)||used||household.householdLock);
 }
 return {planet:p,identity,experienceContact,projectBudget:budget,projectAppointment:appointment,site:landmark(id),record:r,book:b,quote:q,impact:settlementEconomy(s,id),institutions,previous,choices,residence:b.residence,members,householdCandidates:household.rows,selectedMemberIds:household.selectedMemberIds,householdFare:household.fare,registrationCost:moveCost,here:id===s.currentPlanetId,resident:id===b.residence.planet,local,migration:r.migration?.year===s.currentYear?r.migration:{year:s.currentYear,arrivals:0,departures:0}};
}
export function actSettlement(s:Life,c:GameCatalog,t: SettlementTicket):Life {
 if(t.owner!==s.id||t.year!==s.currentYear||t.planet!==s.currentPlanetId||lifeDecisionBusy(s))return s;
 if(t.action==='household'&&(!Array.isArray(t.memberIds)||t.memberIds.length>96||new Set(t.memberIds).size!==t.memberIds.length||t.memberIds.some(x=>typeof x!=='string')))return s;
 if(t.action!=='household'&&t.memberIds!==undefined)return s;
 const v=settlementView(s,c,t.planet,t.action==='household'?t.memberIds:undefined);const o=v?.choices.find(x=>x.ticket.action===t.action&&x.ticket.kind===t.kind&&x.ticket.project===t.project&&x.ticket.move===t.move);if(!v||!o||o.lock)return s;
 const spend=o.ap?spendActionPoint(s,'settlement:'+t.action):undefined;if(spend&&!spend.allowed)return s;
 let next=spend?.state??s;let b={...v.book,year:s.currentYear};let r={...v.record,lastSeen:s.currentYear};let text='';let receipt:ProjectReceipt|undefined;let residence=b.residence;let relationships=s.relationships;
 if(t.action==='listen'){r.lastReadYear=s.currentYear;text='You read the local bulletin on '+v.planet.name+'. No personal commitment was made.';}
 else if(t.action==='start'){if(!t.kind||r.project)return s;r.project={kind:t.kind,started:s.currentYear,progress:0,labor:0,funds:0};r.project.budget=projectBudget(r.project,s.currentYear);text='You proposed '+names[t.kind].project.toLowerCase()+' for '+v.planet.name+'. The public project now needs actual work and time.';}
 else if(['volunteer','fund','staff','coordinate','decline'].includes(t.action)){
  if(!r.project)return s;const p=r.project,publicBudget=projectBudget(p,s.currentYear),staff=t.action==='staff'||t.action==='coordinate';
  const appointment=staff?localProjectAppointment(s,c,r.planet,p.kind):undefined;if(staff&&!appointment)return s;
  const amount=t.action==='decline'?0:Math.min(t.action==='volunteer'?16:t.action==='fund'||t.action==='coordinate'?22:18,99-p.progress,staff?Math.floor(publicBudget.balance/6):99);
  const budgetAfter=staff?spendProjectMaterials(publicBudget,amount):publicBudget;
  r.project={...p,progress:p.progress+amount,labor:p.labor+Number(t.action==='volunteer'||staff),funds:p.funds+o.credits,lastContribution:s.currentYear,budget:budgetAfter};
  const role:ProjectRole=staff?appointment!.role:t.action==='fund'?'donor':t.action==='volunteer'?'volunteer':'participant';
  receipt={owner:s.id,era:s.eraId,planet:r.planet,year:s.currentYear,kind:p.kind,started:p.started,action:t.action as ProjectReceipt['action'],role,jobId:appointment?.jobId,employerId:appointment?.employerId,ap:spend?.spentCost??0,...(o.ap&&s.sandboxRules?.unlimitedActions?{apWaived:true}:{}),personalCredits:o.credits,publicBefore:publicBudget.balance,publicSpent:publicBudget.balance-budgetAfter.balance,publicAfter:budgetAfter.balance,progressBefore:p.progress,progressAfter:r.project.progress};
  text=t.action==='decline'?'You declined local project involvement this year. Residents continue their usual work.':(staff?'You completed a supervised '+role+' service contribution using '+receipt.publicSpent+' public materials credits':t.action==='volunteer'?'You volunteered a shift':'You donated '+o.credits+' cr')+' for '+names[p.kind].project.toLowerCase()+'. Progress '+r.project.progress+'/100; opening can occur in a future year.';
  const contact=v.institutions.find(i=>i.kind===p.kind)?.contact;if(contact&&amount>0){relationships=relationships.map(x=>x.id===contact.id?recordPersonInteraction(s,{...x,affinity:limit(x.affinity+2)},'listen','You worked toward the same local community improvement.'):x);text+=' '+contact.name+' appreciated your support.';}
 }
 else if(t.action==='experience'){const identity=v.identity.profile; b.identityExperienceYear=s.currentYear;const growth=applyScaledStatMods(next,{[identity.skill]:2}); next={...next,stats:growth.stats,statProgress:growth.statProgress,annualStatGains:growth.annualStatGains,forceLevel:growth.forceLevel}; const contact=v.experienceContact;if(contact&&s.age>=18){relationships=relationships.map(x=>x.id===contact.id?recordPersonInteraction(s,{...x,affinity:limit(x.affinity+2)},'listen','You shared a local community experience.'):x);}text='You completed a locally guided '+(s.age<18?'school project':'community shift')+' on '+v.planet.name+': '+o.label+'. '+identity.custom+' Local livelihoods: '+identity.industry+'.'+(contact?' '+contact.name+' shared the experience with you.':'');}
 else {const from=b.residence.planet;residence={planet:t.planet,since:s.currentYear,years:0,former:[...new Set([from,...b.residence.former])].slice(0,12),lastMoveYear:s.currentYear};if(t.action==='household'){const ids=new Set(v.members.map(x=>x.id));relationships=relationships.map(x=>ids.has(x.id)?{...x,currentPlanetId:t.planet,currentHomeworld:v.planet.name}:x);}const estate=restoreRealEstateState(s.realEstate,s.currentYear,s.housingTierId);
   if(estate){const local=estate.properties.find(p=>p.id===estate.primaryPropertyId&&p.planetId===t.planet&&p.mode==='residence'&&habitableProperty(p))??estate.properties.find(p=>p.planetId===t.planet&&p.mode==='residence'&&habitableProperty(p));
     next={...next,housingTierId:local?deedHousingTier(local.tier):'spacer_berth',realEstate:{...estate,accommodationTier:'spacer_berth',primaryPropertyId:local?.id??null}};
   }else next={...next,housingTierId:'spacer_berth'};
   const movedMembers=t.action==='household'?v.householdCandidates.filter(x=>x.eligible&&v.selectedMemberIds.includes(x.person.id)).map(x=>({id:x.person.id,identityKey:x.identityKey,name:x.person.name.slice(0,200),fare:x.fare})):[];
   const moveReceipt:HouseholdMoveReceipt={owner:s.id,route:s.timeline?.id??s.id,era:s.eraId,year:s.currentYear,origin:from,destination:t.planet,registration:v.registrationCost,members:movedMembers,fare:t.action==='household'?v.householdFare:0,creditsBefore:s.credits,creditsAfter:s.credits-o.credits,ap:spend?.spentCost??0};
   b={...b,householdMoves:[moveReceipt,...(b.householdMoves??[])].slice(0,24)};
   text='You registered residence on '+v.planet.name+' after leaving '+label(c,from)+(t.action==='household'?' with '+v.members.map(x=>x.name).join(', '):' independently')+'. Birthplace, owned property and job history are unchanged.';}
 if(t.action==='start'&&r.project?.budget)receipt={owner:s.id,era:s.eraId,planet:r.planet,year:s.currentYear,kind:r.project.kind,started:r.project.started,action:'start',role:'participant',ap:spend?.spentCost??0,...(o.ap&&s.sandboxRules?.unlimitedActions?{apWaived:true}:{}),personalCredits:0,publicBefore:r.project.budget.balance,publicSpent:0,publicAfter:r.project.budget.balance,progressBefore:0,progressAfter:0};
 if(receipt)b={...b,projectReceipts:[receipt,...(b.projectReceipts??[])].slice(0,72)};
 b={...b,residence,worlds:{...b.worlds,[r.planet]:r}};if(t.action==='start'||t.action==='settle'||t.action==='household')b=report(b,{year:s.currentYear,planet:r.planet,kind:t.action==='start'?'started':'residence',text});
 next={...next,credits:next.credits-o.credits,relationships,settlements:trim(b,s.currentPlanetId)};
 return recordSettlementMigration(s,{...next,chronicle:prependChronicle(makeChronicle(next,'settlement-action','life',v.planet.name+' · '+o.label,text+' '+actionCostLabel(s,o.ap,o.credits)+'.'),next.chronicle)},c);
}

/** Counts actual moves by recurring people and explicit change of the player's residence.
 * Not a census, and ordinary travel never contributes a permanent resident. */
export function recordSettlementMigration(before:Life,s:Life,c:GameCatalog):Life {
 if(!s.alive||before.id!==s.id||s.sandboxRules?.challenge!=null)return s;
 let b=settlementBook(s,c);const earlier=settlementBook(before,c);const year=s.currentYear;
 const oldPeople=new Map(before.relationships.map(r=>[r.id,r]));
 const counts=(life:Life)=>{const ids=new Map<string,number>(),keys=new Map<string,number>();for(const r of life.relationships){const key=identityFor(r).key;ids.set(r.id,(ids.get(r.id)??0)+1);keys.set(key,(keys.get(key)??0)+1);}return{ids,keys};};
 const oldCounts=counts(before),newCounts=counts(s);
 const moves:{id:string;from:string;to:string}[]=[];
 for(const r of s.relationships){const old=oldPeople.get(r.id);if(old&&oldCounts.ids.get(r.id)===1&&newCounts.ids.get(r.id)===1&&identityFor(old).key===identityFor(r).key&&oldCounts.keys.get(identityFor(old).key)===1&&newCounts.keys.get(identityFor(r).key)===1&&old.alive!==false&&r.alive!==false&&old.currentPlanetId&&r.currentPlanetId&&old.currentPlanetId!==r.currentPlanetId)moves.push({id:r.id,from:old.currentPlanetId,to:r.currentPlanetId});}
 if(earlier.residence.planet!==b.residence.planet)moves.push({id:'player:'+s.id,from:earlier.residence.planet,to:b.residence.planet});
 const keys=new Set(b.moves?.year===year?b.moves.keys:[]);let changed=false;
 const worlds={...b.worlds};
 for(const m of moves){const key=JSON.stringify([m.id,m.from,m.to]);if(keys.has(key)||keys.size>=96||!planet(c,m.from)||!planet(c,m.to))continue;keys.add(key);changed=true;
  for(const [id,kind] of [[m.from,'departures'],[m.to,'arrivals']] as const){const row=worlds[id]??recordAt(s,c,id,b)!;const migration=row.migration?.year===year?{...row.migration}:{year,arrivals:0,departures:0};migration[kind]++;worlds[id]={...row,lastSeen:year,migration};}
 }
 if(!changed)return s;
 b=trim({...b,year,worlds,moves:{year,keys:[...keys]}},s.currentPlanetId);return {...s,settlements:b};
}

export function settlementStories(s:Life,c:GameCatalog):Story[]{
 if(lifeDecisionBusy(s)||s.age<6||s.sandboxRules?.challenge!=null)return [];
 const v=settlementView(s,c);if(!v)return[];const {record:r,planet:p}=v;
 if(r.lastReadYear===s.currentYear||(!r.project&&!v.institutions.some(i=>i.score<45))){
 const experience=v.choices.find(o=>o.ticket.action==='experience'&&!o.lock);
 const cadence=(Math.abs(s.currentYear)+p.id.length)%4===0;
 return cadence&&experience?[{id:'identity-'+p.id+'-'+s.currentYear,title:p.name+' · '+v.identity.profile.culture,text:v.identity.profile.custom+' '+v.identity.law,priority:2,locationId:p.id,choices:[{id:'experience',label:experience.label,detail:actionCostLabel(s,experience.ap,experience.credits)+' · '+experience.detail,run:()=>actSettlement(s,c,experience.ticket)}]}]:[];
 }
 const options=v.choices.filter(o=>['listen','volunteer','fund','start','staff','coordinate','decline'].includes(o.ticket.action)&&(!o.lock||o.ticket.action==='listen'));
 return options.length?[{id:'settlement-'+p.id+'-'+s.currentYear,title:p.name+' · '+(r.project?names[r.project.kind].project:'News from your district'),text:r.project?'Residents are working on '+names[r.project.kind].project.toLowerCase()+' ('+r.project.progress+'/100). You can help or simply stay informed.':'Local services are struggling; your choices stay within your life stage.',priority:3,locationId:p.id,choices:options.map(o=>({id:o.ticket.action,label:o.label,detail:actionCostLabel(s,o.ap,o.credits)+' · '+o.detail,lock:o.lock,run:()=>actSettlement(s,c,o.ticket)}))}]:[];
}
