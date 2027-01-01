import { planetIdentity } from '../planetIdentity';
import type { CharacterState as Life, PlanetData } from '../types';

export const institutionKinds=['clinic','school','market','housing'] as const;
export type InstitutionKind=typeof institutionKinds[number];
export type Metrics=Record<InstitutionKind,number>;
export type ProjectBudget={initial:number;allocated:number;spent:number;balance:number;lastYear:number};
export type ProjectRole='participant'|'volunteer'|'donor'|'worker'|'manager';
export type ProjectReceipt={owner:string;year:number;era:string;planet:string;kind:InstitutionKind;started:number;role:ProjectRole;action:'start'|'volunteer'|'fund'|'staff'|'coordinate'|'decline';jobId?:string;employerId?:string;ap:number;apWaived?:true;personalCredits:number;publicBefore:number;publicSpent:number;publicAfter:number;progressBefore:number;progressAfter:number};
export type ProjectCompletion={era:string;planet:string;kind:InstitutionKind;started:number;year:number;budget:ProjectBudget;returned:number;labor:number;funds:number};
export type LocalProject={kind:InstitutionKind;started:number;progress:number;labor:number;funds:number;lastContribution?:number;budget?:ProjectBudget;};
export type SettlementReport={year:number;planet:string;kind:'authority'|'strain'|'started'|'completed'|'arrival'|'residence';text:string};
export type Settlement={planet:string;lastYear:number;lastSeen:number;visits:number;metrics:Metrics;improvements:Metrics;controller:string;project?:LocalProject;lastNoticeYear?:number;lastReadYear?:number;migration?:{year:number;arrivals:number;departures:number};history: {year:number;metrics:Metrics}[]};
export type Residence={planet:string;since:number;years:number;former:string[];lastMoveYear?:number};
export type HouseholdMoveReceipt={owner:string;route:string;era:string;year:number;origin:string;destination:string;registration:number;members:{id:string;identityKey:string;name:string;fare:number}[];fare:number;creditsBefore:number;creditsAfter:number;ap:number};
export type SettlementBook={owner:string;year:number;identityExperienceYear?:number;residence:Residence;moves?:{year:number;keys:string[]};worlds:Record<string,Settlement>;reports:SettlementReport[];projectReceipts?:ProjectReceipt[];projectCompletions?:ProjectCompletion[];householdMoves?:HouseholdMoveReceipt[]};
export const limit=(v:number,min=0,max=100)=>Math.max(min,Math.min(max,Math.round(v)));
export const MAX_WORLDS=48;
const idOk=(v:unknown):v is string=>typeof v==='string'&&/^[a-z0-9_\-]+$/i.test(v)&&v.length<=100&&!['__proto__','constructor','prototype'].includes(v);
const yearOk=(v:unknown):v is number=>Number.isSafeInteger(v)&&Math.abs(v as number)<1000000;
const num=(v:unknown,d=0,min=0,max=100)=>typeof v==='number'&&Number.isFinite(v)?limit(v,min,max):d;
const amount=(v:unknown,max=1000000):v is number=>Number.isSafeInteger(v)&&Number(v)>=0&&Number(v)<=max;
export function readProjectBudget(raw:unknown,started:number,year:number):ProjectBudget|undefined {
 if(!raw||typeof raw!=='object')return;
 const b=raw as ProjectBudget;
 if(!amount(b.initial,240)||!amount(b.allocated)||!amount(b.spent)||!amount(b.balance,360)||!yearOk(b.lastYear)||b.lastYear<started||b.lastYear>year||b.initial+b.allocated-b.spent!==b.balance)return;
 return {initial:b.initial,allocated:b.allocated,spent:b.spent,balance:b.balance,lastYear:b.lastYear};
}
const receiptRoles:Record<ProjectReceipt['action'],ProjectRole[]>={start:['participant'],volunteer:['volunteer'],fund:['donor'],staff:['worker'],coordinate:['manager'],decline:['participant','volunteer','worker','manager']};
function readProjectReceipts(raw:unknown,year:number):ProjectReceipt[]{
 if(!Array.isArray(raw))return [];
 const keys=new Set<string>();
 return raw.flatMap((r:ProjectReceipt)=>{
 if(!r||typeof r!=='object'||!['start','volunteer','fund','staff','coordinate','decline'].includes(r.action)||!receiptRoles[r.action].includes(r.role)||typeof r.owner!=='string'||!r.owner||r.owner.length>160||!idOk(r.era)||!idOk(r.planet)||!institutionKinds.includes(r.kind)||!yearOk(r.year)||r.year>year||!yearOk(r.started)||r.started>r.year||!amount(r.ap,1)||!amount(r.personalCredits,180)||!amount(r.publicBefore,360)||!amount(r.publicAfter,360)||!amount(r.publicSpent,360)||r.publicBefore-r.publicSpent!==r.publicAfter||!amount(r.progressBefore,99)||!amount(r.progressAfter,99)||r.progressAfter<r.progressBefore)return [];
 const staff=r.action==='staff'||r.action==='coordinate';
 if(staff&&(!idOk(r.jobId)||typeof r.employerId!=='string'||r.employerId.length>300||!r.employerId||r.publicSpent!==(r.progressAfter-r.progressBefore)*6))return [];
 if(!staff&&(r.jobId!==undefined||r.employerId!==undefined||r.publicSpent!==0))return [];
 const nominal=Number(['start','volunteer','staff','coordinate'].includes(r.action));
 if((r.apWaived!==undefined&&(r.apWaived!==true||!nominal))||r.ap!==(r.apWaived?0:nominal)||(r.action==='fund'?(r.personalCredits<=0||r.personalCredits!==Math.ceil(180*(r.progressAfter-r.progressBefore)/22)):r.personalCredits!==0))return [];
 if(['start','decline'].includes(r.action)&&r.progressAfter!==r.progressBefore)return [];
 const key=JSON.stringify([r.owner,r.era,r.planet,r.kind,r.started,r.year,r.action==='start'?'start':'contribution']);if(keys.has(key)||keys.size>=72)return [];keys.add(key);
 return [{owner:r.owner,era:r.era,planet:r.planet,kind:r.kind,year:r.year,started:r.started,action:r.action,role:r.role,jobId:r.jobId,employerId:r.employerId,ap:r.ap,...(r.apWaived?{apWaived:true as const}:{}),personalCredits:r.personalCredits,publicBefore:r.publicBefore,publicSpent:r.publicSpent,publicAfter:r.publicAfter,progressBefore:r.progressBefore,progressAfter:r.progressAfter}];
 });
}
function readProjectCompletions(raw:unknown,year:number):ProjectCompletion[]{
 if(!Array.isArray(raw))return [];
 const keys=new Set<string>();
 return raw.flatMap((r:ProjectCompletion)=>{
  if(!r||typeof r!=='object'||!idOk(r.era)||!idOk(r.planet)||!institutionKinds.includes(r.kind)||!yearOk(r.started)||!yearOk(r.year)||r.year<=r.started||r.year>year||!amount(r.labor,99)||!amount(r.funds,100000))return [];
  const b=readProjectBudget(r.budget,r.started,r.year);if(!b||b.lastYear!==r.year||r.returned!==b.balance)return [];
  const key=JSON.stringify([r.era,r.planet,r.kind,r.started]);if(keys.has(key)||keys.size>=24)return [];keys.add(key);
  return [{era:r.era,planet:r.planet,kind:r.kind,started:r.started,year:r.year,budget:b,returned:r.returned,labor:r.labor,funds:r.funds}];
 });
}
export function readHouseholdMoves(raw:unknown,owner:string,year:number):HouseholdMoveReceipt[]{
 if(!Array.isArray(raw))return [];
 const seen=new Set<number>();
 return raw.flatMap((r:HouseholdMoveReceipt)=>{
  if(!r||r.owner!==owner||typeof r.route!=='string'||!r.route||r.route.length>512||!idOk(r.era)||!yearOk(r.year)||r.year>year||seen.has(r.year)||!idOk(r.origin)||!idOk(r.destination)||r.origin===r.destination||!amount(r.registration)||!amount(r.fare)||!amount(r.ap,1)||!Number.isFinite(r.creditsBefore)||!Number.isFinite(r.creditsAfter)||Math.round((r.creditsBefore-r.creditsAfter)*100)!==(r.registration+r.fare)*100||!Array.isArray(r.members)||r.members.length>96)return [];
  const ids=new Set<string>(),keys=new Set<string>();
  if(r.members.some(m=>!m||typeof m.id!=='string'||!m.id||m.id.length>400||ids.has(m.id)||typeof m.identityKey!=='string'||!m.identityKey||m.identityKey.length>400||keys.has(m.identityKey)||typeof m.name!=='string'||!m.name||m.name.length>200||!amount(m.fare)||!ids.add(m.id)||!keys.add(m.identityKey))||r.members.reduce((n,m)=>n+m.fare,0)!==r.fare)return [];
  seen.add(r.year);
  return [{owner:r.owner,route:r.route,era:r.era,year:r.year,origin:r.origin,destination:r.destination,registration:r.registration,members:r.members.map(m=>({id:m.id,identityKey:m.identityKey,name:m.name,fare:m.fare})),fare:r.fare,creditsBefore:r.creditsBefore,creditsAfter:r.creditsAfter,ap:r.ap}];
 }).slice(0,24);
}
export const blankMetrics=(n=0):Metrics=>({clinic:n,school:n,market:n,housing:n});
function readMetrics(raw:unknown,defaultValue=0,max=100):Metrics {const x=raw&&typeof raw==='object'?raw as Partial<Metrics>:{};return Object.fromEntries(institutionKinds.map(k=>[k,num(x[k],defaultValue,0,max)])) as Metrics;}
export function readSettlementBook(raw?:SettlementBook):SettlementBook|undefined {
 if(!raw||typeof raw!=='object'||typeof raw.owner!=='string'||!yearOk(raw.year)||!raw.residence||!idOk(raw.residence.planet)||!yearOk(raw.residence.since)||!raw.worlds||typeof raw.worlds!=='object')return;
 const worlds:Record<string,Settlement>={};
 const entries=Object.entries(raw.worlds).filter(([id,v])=>idOk(id)&&v&&v.planet===id&&yearOk(v.lastYear)&&v.lastYear<=raw.year&&yearOk(v.lastSeen)&&v.lastSeen<=raw.year);
 entries.sort(([a,x],[b,y])=>Number(b===raw.residence.planet)-Number(a===raw.residence.planet)||Number(!!y.project)-Number(!!x.project)||y.lastSeen-x.lastSeen||a.localeCompare(b));
 for(const [id,v] of entries.slice(0,MAX_WORLDS)){
  const p=v.project;const project=p&&institutionKinds.includes(p.kind)&&yearOk(p.started)&&p.started<=v.lastYear?{kind:p.kind,started:p.started,progress:num(p.progress,0,0,99),labor:num(p.labor,0,0,99),funds:num(p.funds,0,0,100000),budget:p.budget===undefined?undefined:readProjectBudget(p.budget,p.started,raw.year)??{initial:0,allocated:0,spent:0,balance:0,lastYear:raw.year},lastContribution:yearOk(p.lastContribution)&&p.lastContribution<=raw.year?p.lastContribution:undefined}:undefined;
  worlds[id]={planet:id,lastYear:v.lastYear,lastSeen:v.lastSeen,visits:num(v.visits,0,0,10000),metrics:readMetrics(v.metrics,50),improvements:readMetrics(v.improvements,0,3),controller:idOk(v.controller)?v.controller:'independent_civilian',project,lastNoticeYear:yearOk(v.lastNoticeYear)&&v.lastNoticeYear<=raw.year?v.lastNoticeYear:undefined,lastReadYear:yearOk(v.lastReadYear)&&v.lastReadYear<=raw.year?v.lastReadYear:undefined,migration:v.migration&&yearOk(v.migration.year)&&v.migration.year<=raw.year?{year:v.migration.year,arrivals:num(v.migration.arrivals,0,0,1000),departures:num(v.migration.departures,0,0,1000)}:undefined,history:Array.isArray(v.history)?v.history.filter(h=>h&&yearOk(h.year)&&h.year<=v.lastYear).slice(-6).map(h=>({year:h.year,metrics:readMetrics(h.metrics,50)})):[]};
 }
 const rr=raw.residence;
 const reports=Array.isArray(raw.reports)?raw.reports.filter(r=>r&&idOk(r.planet)&&yearOk(r.year)&&r.year<=raw.year&&['authority','strain','started','completed','arrival','residence'].includes(r.kind)&&typeof r.text==='string'&&r.text.length<=350).slice(0,24):[];
 return {owner:raw.owner,year:raw.year,identityExperienceYear:yearOk(raw.identityExperienceYear)&&raw.identityExperienceYear<=raw.year?raw.identityExperienceYear:undefined,moves:raw.moves&&yearOk(raw.moves.year)&&raw.moves.year<=raw.year&&Array.isArray(raw.moves.keys)?{year:raw.moves.year,keys:raw.moves.keys.filter(k=>typeof k==='string'&&k.length<=350).slice(0,96)}:undefined,residence:{planet:rr.planet,since:rr.since,years:num(rr.years,0,0,10000),former:Array.isArray(rr.former)?[...new Set(rr.former.filter(idOk))].slice(0,12):[],lastMoveYear:yearOk(rr.lastMoveYear)&&rr.lastMoveYear<=raw.year?rr.lastMoveYear:undefined},worlds,reports,projectReceipts:readProjectReceipts(raw.projectReceipts,raw.year),projectCompletions:readProjectCompletions(raw.projectCompletions,raw.year),...((raw.householdMoves!==undefined)?{householdMoves:readHouseholdMoves(raw.householdMoves,raw.owner,raw.year)}:{})};
}
/** Only completed durable local infrastructure affects the common market quote.
 * Active crises already enter planetEconomy, so raw shortage/metrics do not add another shock. */
export function settlementEconomy(s:Life,id:string) {
 const b=s.settlements,r=b?.owner===s.id&&b.year<=s.currentYear?b.worlds[id]:undefined; if(!r||s.sandboxRules?.challenge!=null)return {pay:0,cost:0,business:0,cargo:0};
 const v=readMetrics(r.improvements,0,3);
 return {pay:Math.min(8,v.market*2+v.school),cost:-Math.min(8,v.housing*2+v.clinic),business:Math.min(8,v.market*2+v.school),cargo:-Math.min(6,v.market*2)};
}
export function baseline(p:PlanetData):Metrics {
 const services=new Set(p.available_services??[]),density=limit(p.cost_of_living/60,8,40),crime=limit(p.crime_rate,0,100);
 const identity=planetIdentity(p);const remote=identity.isolated?10:0;const education=identity.kind==='scholarly'?9:identity.kind==='urban'?6:identity.kind==='frontier'?-4:0;const livelihoods=identity.kind==='industrial'||identity.kind==='trade'?7:identity.kind==='cold'?-4:0;
 return {clinic:limit(42+(services.has('medical_bay')?19:0)+density/3-crime/9,25,85),school:limit(43+education-remote+(services.has('jedi_temple')?10:0)+(services.has('senate_hall')?5:0)+density/3-crime/10,25,85),market:limit(44+livelihoods-remote+(services.has('shipyard')?13:0)+(services.has('cantina')?7:0)+density/3-crime/8,25,85),housing:limit(74-remote-density*.6-crime/8,25,85)};
}

/** A deliberately registered address affects the household budget while the player travels.
 * An unregistered starting address leaves the existing station-based quote untouched. */
export function registeredResidenceId(s:Life):string|undefined {
 const b=s.settlements;return b?.owner===s.id&&b.year<=s.currentYear&&b.residence.lastMoveYear!==undefined&&idOk(b.residence.planet)?b.residence.planet:undefined;
}
