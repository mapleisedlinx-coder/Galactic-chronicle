// Personal ambitions are an optional journal of intent, not a parallel career,
// award, achievement or training system. Every measure comes from the live
// character; choosing/closing a plan only writes the character's own journal.
import type { CharacterState as Life, GameCatalog } from './types';
import type { Story } from './lifeStories';
import { lifeDecisionBusy } from './lifeAvailability';
import { makeChronicle, prependChronicle } from './chronicle/entries';
import { getEffectiveAttributeCap } from './statGrowth';
import { isChildRelationship } from './enginePrimitives';
import { passport } from './odyssey';
import { routeId } from './butterfly';

export type AmbitionStage = 'youth'|'coming_of_age'|'adult'|'later';
export type PersonalAmbitionId = 'school'|'study'|'education'|'connections'|'career'|'savings'|'explore'|'mentor'|'memoir';
type AmbitionRecord = {
  id: string;
  goal: PersonalAmbitionId;
  stage: AmbitionStage;
  startedYear: number;
  startedAge: number;
  /** Actual starting measurement. The target is a change from this baseline. */
  baseline: number;
  target: number;
};
export type AmbitionOutcome = 'completed'|'revised'|'released';
export type PersonalAmbitionHistory = AmbitionRecord & {
  endedYear: number;
  endedAge: number;
  progress: number;
  outcome: AmbitionOutcome;
};
export interface PersonalAmbitionBook {
  version: 1;
  owner: string;
  active?: AmbitionRecord;
  history: PersonalAmbitionHistory[];
  lastDecisionYear?: number;
  lastStage?: AmbitionStage;
  nextOfferYear?: number;
}
export type AmbitionAction = 'choose'|'revise'|'continue'|'complete'|'decline';
/** Every action revalidates the owner, timeline, life-year, active plan and choice. */
export type PersonalAmbitionTicket = {
  owner: string;
  route: string;
  year: number;
  active?: string;
  action: AmbitionAction;
  goal?: PersonalAmbitionId;
};
type Definition = {
  title: string;
  units: string;
  measure: (s:Life, c:GameCatalog)=>number;
  target: (s:Life,c:GameCatalog,baseline:number)=>number;
  available: (s:Life,c:GameCatalog,stage:AmbitionStage)=>boolean;
  guidance: string;
};
const MAX_HISTORY = 128;
const MAX_METRIC = Number.MAX_SAFE_INTEGER - 100_000;
const safeCount = (v: unknown): number => typeof v==='number'&&Number.isFinite(v)
  ? Math.max(0,Math.min(MAX_METRIC,Math.floor(v))) : 0;
const yearValue = (v: unknown): v is number => typeof v==='number'&&Number.isSafeInteger(v);
const nonnegative = (v:unknown):v is number => yearValue(v)&&v>=0&&v<=MAX_METRIC;
const stageValues: readonly AmbitionStage[]=['youth','coming_of_age','adult','later'];
const stageValid=(stage:unknown):stage is AmbitionStage=>stageValues.includes(stage as AmbitionStage);

export function ambitionStage(s:Life):AmbitionStage|undefined {
  if(s.age < 8 || !Number.isSafeInteger(s.age)) return;
  if(s.age < 16) return 'youth';
  if(s.age < 18) return 'coming_of_age';
  return s.retirement || s.age>=40 ? 'later' : 'adult';
}

/** Preserved tenure on an era transfer remains useful for promotion, but it
 * must not turn into newly served years. Count only actual elapsed working
 * years of each history entry, merging overlaps rather than summing credits. */
export function actualWorkingYears(s:Life):number {
  const intervals: {start:number;end:number}[]=[];
  const birth=s.currentYear-s.age;
  for(const r of s.careerHistory??[]) {
    if(!r||typeof r.jobId!=='string'||!r.jobId||!yearValue(r.startYear)||!nonnegative(r.yearsServed))continue;
    const start=Math.max(birth,r.startYear);
    const end=Math.min(s.currentYear,r.endYear==null?s.currentYear:yearValue(r.endYear)?r.endYear:start,r.startYear+r.yearsServed);
    if(end>start)intervals.push({start,end});
  }
  intervals.sort((a,b)=>a.start-b.start||a.end-b.end);
  let years=0,end=-Infinity;
  for(const interval of intervals){years+=Math.max(0,interval.end-Math.max(end,interval.start));end=Math.max(end,interval.end);}
  return safeCount(years);
}
function livingStrongConnections(s:Life):number {
  return new Set((s.relationships??[])
    .filter(r=>r&&r.alive!==false&&!r.detained&&!!r.id&&r.id!==s.id&&r.affinity>=70&&!(r.sharedLife?.owner===s.id&&r.sharedLife.estranged))
    .map(r=>r.id)).size;
}
function mentorSessions(s:Life):number {
  // Shared or inherited aptitude is not a teaching session by this parent.
  const ids=new Set<string>();
  return safeCount((s.relationships??[]).reduce((n,r)=>{
    if(!r||!r.id||ids.has(r.id)||!isChildRelationship(r)||r.alive===false||r.detained)return n;
    ids.add(r.id);
    return n+safeCount(r.mentorshipPoints);
  },0));
}
const matureChild=(s:Life)=>(s.relationships??[]).some(r=>r&&r.alive!==false&&!r.detained&&isChildRelationship(r)&&(r.age??0)>=6);
const stageAtCreation=(goal:PersonalAmbitionId,age:number,stage:AmbitionStage)=>{
  if(!yearValue(age)||age<8)return false;
  if(stage==='youth')return age<16&&['school','study','connections'].includes(goal);
  if(stage==='coming_of_age')return age>=16&&age<18&&['study','education','connections','explore'].includes(goal);
  if(age<18||stage==='adult'&&age>=40)return false;
  return goal!=='school'&&goal!=='education'&&!(goal==='memoir'&&(stage!=='later'||age<35));
};
const definitions: Record<PersonalAmbitionId,Definition> = {
  school: {
    title:'Find my place at school',units:'school project',
    measure:s=>yearValue(s.lifePath?.schoolProjectYear)&&s.lifePath!.schoolProjectYear!<=s.currentYear?1:0,
    target:()=>1,available:(s,_c,stage)=>stage==='youth'&&!yearValue(s.lifePath?.schoolProjectYear)&&(!s.lifePath?.focus||!!(s.lifePath.inherited&&!s.relationships.some(r=>r.id.startsWith('school-focus/')&&r.id.endsWith('/'+s.id)))),
    guidance:'Choose a real school project in My Life.',
  },
  study: {
    title:'Learn something new',units:'intellect gained',
    measure:s=>safeCount(s.stats.intellect),
    target:(s,_c,b)=>Math.max(0,Math.min(3,Math.floor(getEffectiveAttributeCap(s,'intellect'))-b)),
    available:()=>true,
    guidance:'Study, train or take existing age-appropriate opportunities that improve intellect.',
  },
  education:{
    title:'Prepare for independent life',units:'school graduation choice',
    measure:s=>s.lifePath?.graduation==='scholarship'||s.lifePath?.graduation==='reference'?1:0,
    target:()=>1,available:(s,_c,stage)=>stage==='coming_of_age'&&!!s.lifePath?.focus&&!s.lifePath?.graduation,
    guidance:'Complete your real school graduation choice (a scholarship or first-job reference).',
  },
  connections:{
    title:'Make room for meaningful connections',units:'additional close bonds',
    measure:livingStrongConnections,target:()=>1,available:()=>true,
    guidance:'Develop one more living, non-estranged relationship to at least 70 affinity through actual interactions.',
  },
  career:{
    title:'Build a working life',units:'additional working years',
    measure:actualWorkingYears,target:()=>2,available:(s,_c,stage)=>(stage==='adult'||stage==='later')&&!s.retirement,
    guidance:'Serve two more genuine years in eligible assignments; inherited or transferred tenure does not count twice.',
  },
  savings:{
    title:'Build a financial reserve',units:'additional reserve credits',
    measure:s=>safeCount(s.credits),target:(_s,_c,b)=>b<=MAX_METRIC-2500?2500:0,
    available:(_s,_c,stage)=>stage==='adult'||stage==='later',
    guidance:'Increase your actual nonnegative credit balance by 2,500 credits through existing game actions.',
  },
  explore:{
    title:'Discover more of the galaxy',units:'new visited worlds',
    measure:(s,c)=>passport(s,c).length,
    target:(_s,c,b)=>Math.max(0,Math.min(2,c.planets.length-b)),
    available:(_s,_c,stage)=>stage!=='youth',
    guidance:'Reach distinct catalog worlds through actual travel. Visits already in your passport do not count again.',
  },
  mentor:{
    title:'Pass on what I have learned',units:'additional mentorship sessions',
    measure:mentorSessions,target:()=>1,
    available:(s,_c,stage)=>(stage==='adult'||stage==='later')&&matureChild(s),
    guidance:'Complete an existing family mentorship session with a living child.',
  },
  memoir:{
    title:'Record the life I have lived',units:'published memoir',
    measure:s=>s.memoirsPublished===true?1:0,target:()=>1,
    available:(s,_c,stage)=>stage==='later'&&s.age>=35&&!s.memoirsPublished,
    guidance:'Publish your existing Holo-Memoirs when eligible through Legacy Projects.',
  },
};
const goalValid=(x:unknown):x is PersonalAmbitionId=>typeof x==='string'&&Object.hasOwn(definitions,x);
const outcomeValid=(x:unknown):x is AmbitionOutcome=>x==='completed'||x==='revised'||x==='released';
const goalOrder:Record<AmbitionStage,PersonalAmbitionId[]>={
  youth:['school','study','connections'],
  coming_of_age:['education','study','connections','explore'],
  adult:['career','savings','connections','explore','study','mentor'],
  later:['mentor','memoir','connections','explore','savings','study','career'],
};
const allowed=(s:Life)=>!!ambitionStage(s)&&!lifeDecisionBusy(s)&&s.sandboxRules?.challenge==null;
const recordId=(goal:PersonalAmbitionId,year:number)=>goal+'/'+year;
const initial=(owner:string):PersonalAmbitionBook=>({version:1,owner,history:[]});
function validMeasure(goal:PersonalAmbitionId,baseline:number,target:number):boolean {
  if(!nonnegative(baseline)||!nonnegative(target)||target<1||baseline+target>MAX_METRIC)return false;
  switch(goal){
    case 'school':case 'education':case 'memoir':return baseline===0&&target===1;
    case 'study':return baseline<=100&&target<=3&&baseline+target<=100;
    case 'career':return target===2;
    case 'savings':return target===2500;
    case 'explore':return target<=2;
    case 'connections':case 'mentor':return target===1;
  }
}
function readRecord(raw:unknown,year:number,age:number):AmbitionRecord|undefined {
  if(!raw||typeof raw!=='object'||Array.isArray(raw))return;
  const r=raw as Partial<AmbitionRecord>;
  if(!goalValid(r.goal)||!stageValid(r.stage)||!yearValue(r.startedYear)||r.startedYear>year||
    !nonnegative(r.startedAge)||r.startedAge>age||!stageAtCreation(r.goal,r.startedAge,r.stage)||
    !nonnegative(r.baseline)||!nonnegative(r.target)||!validMeasure(r.goal,r.baseline,r.target)||
    r.id!==recordId(r.goal,r.startedYear))return;
  // Calendar and age must move together; the book cannot contain a future,
  // pre-birth, or another life-year's intent.
  if(year-r.startedYear!==age-r.startedAge)return;
  return {id:r.id,goal:r.goal,stage:r.stage,startedYear:r.startedYear,startedAge:r.startedAge,baseline:r.baseline,target:r.target};
}

export function readPersonalAmbition(raw:unknown,owner:string,year:number,age:number):PersonalAmbitionBook|undefined {
  if(!raw||typeof raw!=='object'||Array.isArray(raw)||!owner||!yearValue(year)||!nonnegative(age))return;
  const b=raw as Partial<PersonalAmbitionBook>;
  if(b.version!==1||b.owner!==owner)return;
  const records:PersonalAmbitionHistory[]=[];
  const ids=new Set<string>();
  if(Array.isArray(b.history))for(const rawItem of b.history.slice(-MAX_HISTORY)){
    const r=readRecord(rawItem,year,age);
    if(!r||!rawItem||typeof rawItem!=='object'||ids.has(r.id))continue;
    const h=rawItem as Partial<PersonalAmbitionHistory>;
    if(!outcomeValid(h.outcome)||!yearValue(h.endedYear)||h.endedYear>year||h.endedYear<r.startedYear||
      !nonnegative(h.endedAge)||h.endedAge>age||h.endedAge<r.startedAge||
      year-h.endedYear!==age-h.endedAge||!nonnegative(h.progress)||h.progress>r.target||
      h.outcome==='completed'&&h.progress!==r.target)continue;
    records.push({...r,endedYear:h.endedYear,endedAge:h.endedAge,outcome:h.outcome,progress:h.progress});
    ids.add(r.id);
  }
  records.sort((a,b)=>a.endedYear-b.endedYear||a.startedYear-b.startedYear||a.id.localeCompare(b.id));
  const active=readRecord(b.active,year,age);
  const lastRecordYear=Math.max(records.at(-1)?.endedYear??-Infinity,active?.startedYear??-Infinity);
  const suppliedLast=yearValue(b.lastDecisionYear)&&b.lastDecisionYear<=year&&b.lastDecisionYear>=year-age?b.lastDecisionYear:-Infinity;
  // Infer the throttle from an actual record if a malformed save omitted it.
  const lastDecisionYear=Math.max(lastRecordYear,suppliedLast);
  const nextOfferYear=yearValue(b.nextOfferYear)&&Number.isFinite(lastDecisionYear)&&b.nextOfferYear>lastDecisionYear&&b.nextOfferYear<=lastDecisionYear+3
    ? b.nextOfferYear : undefined;
  return {version:1,owner,history:records,
    active:active&&!ids.has(active.id)&&(!records.length||active.startedYear>=records.at(-1)!.endedYear)?active:undefined,
    lastDecisionYear:Number.isFinite(lastDecisionYear)?lastDecisionYear:undefined,
    lastStage:stageValid(b.lastStage)?b.lastStage:undefined,nextOfferYear};
}

export function personalAmbitionBook(s:Life):PersonalAmbitionBook {
  return readPersonalAmbition(s.personalAmbition,s.id,s.currentYear,s.age)??initial(s.id);
}
function goalProgress(s:Life,c:GameCatalog,active:AmbitionRecord):number {
  return Math.max(0,Math.min(active.target,safeCount(definitions[active.goal].measure(s,c))-active.baseline));
}
export function personalAmbitionSummary(s:Life,c:GameCatalog) {
  const book=personalAmbitionBook(s),active=book.active;
  if(!active)return;
  const def=definitions[active.goal],current=goalProgress(s,c,active);
  return {goal:active.goal,title:def.title,current,target:active.target,ready:current>=active.target,
    detail:current.toLocaleString()+'/'+active.target.toLocaleString()+' '+def.units,guidance:def.guidance,
    startedAge:active.startedAge,startedYear:active.startedYear,
    canRespond:allowed(s)&&book.lastDecisionYear!==s.currentYear};
}
export function personalAmbitionHistory(s:Life) {
  return personalAmbitionBook(s).history.map(r=>({...r,title:definitions[r.goal].title,units:definitions[r.goal].units}));
}
export function personalAmbitionOptions(s:Life,c:GameCatalog) {
  const stage=ambitionStage(s);
  if(!stage)return [];
  return goalOrder[stage].flatMap(goal=>{
    const def=definitions[goal];
    if(!def.available(s,c,stage))return [];
    const baseline=safeCount(def.measure(s,c)),target=safeCount(def.target(s,c,baseline));
    if(!validMeasure(goal,baseline,target))return [];
    return [{goal,title:def.title,baseline,target,units:def.units,guidance:def.guidance}];
  });
}
const canOffer=(s:Life,b:PersonalAmbitionBook,stage:AmbitionStage)=>
  allowed(s)&&b.lastDecisionYear!==s.currentYear&&
  (!!b.active||b.nextOfferYear===undefined||s.currentYear>=b.nextOfferYear||b.lastStage!==stage);

function journal(s:Life,b:PersonalAmbitionBook):Life {return {...s,personalAmbition:b};}
function log(s:Life,title:string,text:string,type:'life'|'milestone'='life'):Life {
  return {...s,chronicle:prependChronicle(makeChronicle(s,'personal-ambition',type,title,text),s.chronicle)};
}
function close(s:Life,c:GameCatalog,b:PersonalAmbitionBook,outcome:AmbitionOutcome):PersonalAmbitionBook {
  const a=b.active!;
  const r:PersonalAmbitionHistory={...a,outcome,endedYear:s.currentYear,endedAge:s.age,progress:goalProgress(s,c,a)};
  return {...b,active:undefined,history:[...b.history,r].slice(-MAX_HISTORY)};
}
const choiceTicket=(s:Life,b:PersonalAmbitionBook,action:AmbitionAction,goal?:PersonalAmbitionId):PersonalAmbitionTicket=>
  ({owner:s.id,route:routeId(s),year:s.currentYear,active:b.active?.id,action,goal});

export function resolvePersonalAmbition(s:Life,c:GameCatalog,ticket:PersonalAmbitionTicket):Life {
  const stage=ambitionStage(s),old=personalAmbitionBook(s);
  if(!ticket||!stage||ticket.owner!==s.id||ticket.route!==routeId(s)||ticket.year!==s.currentYear||
    ticket.active!==old.active?.id||!canOffer(s,old,stage))return s;
  let book:PersonalAmbitionBook={...old,lastDecisionYear:s.currentYear,lastStage:stage,nextOfferYear:undefined};
  const a=old.active,d=a&&definitions[a.goal];
  switch(ticket.action){
    case 'choose':case 'revise':{
      if((ticket.action==='choose')!==!a||!goalValid(ticket.goal)||ticket.goal===a?.goal)return s;
      const option=personalAmbitionOptions(s,c).find(o=>o.goal===ticket.goal);
      if(!option)return s;
      const active:AmbitionRecord={id:recordId(option.goal,s.currentYear),goal:option.goal,stage,
        startedYear:s.currentYear,startedAge:s.age,baseline:option.baseline,target:option.target};
      if(a)book=close(s,c,book,'revised');
      return log(journal(s,{...book,active}),
        a?'Personal ambition revised':'Personal ambition chosen',
        (a?'I laid aside “'+d!.title+'” and chose ':'I chose ')+'“'+option.title+'”: '+option.target.toLocaleString()+' '+option.units+'. My progress will come from actions already available in my life; this choice grants no reward.');
    }
    case 'continue':
      if(!a||goalProgress(s,c,a)>=a.target)return s;
      return journal(s,book); // Do not fill the Chronicle just for keeping a plan.
    case 'complete':
      if(!a||goalProgress(s,c,a)<a.target)return s;
      return log(journal(s,close(s,c,book,'completed')),'Personal ambition fulfilled: '+d!.title,
        'I reached the goal I set at age '+a.startedAge+': '+a.target.toLocaleString()+' '+d!.units+'. I recorded the accomplishment; no additional reward or appointment was granted.','milestone');
    case 'decline':
      if(a)book=close(s,c,book,'released');
      book={...book,nextOfferYear:s.currentYear+3};
      return log(journal(s,book),a?'Personal ambition released':'A life without a fixed ambition',
        a?'I chose to lay aside “'+d!.title+'” without pretending it was complete. My earlier intent remains in my journal.':'I decided not to set a personal ambition right now. I can reconsider at a later stage of my life.');
    default:return s;
  }
}

/** One optional moment in the existing annual agenda, no new destination. */
export function personalAmbitionStories(s:Life,c:GameCatalog):Story[] {
  const stage=ambitionStage(s),b=personalAmbitionBook(s);
  if(!stage||!canOffer(s,b,stage))return [];
  const a=b.active,summary=personalAmbitionSummary(s,c),options=personalAmbitionOptions(s,c).filter(o=>o.goal!==a?.goal);
  if(!a&&!options.length)return [];
  const choose=(action:AmbitionAction,goal?:PersonalAmbitionId)=>()=>resolvePersonalAmbition(s,c,choiceTicket(s,b,action,goal));
  const choices:Story['choices']=[];
  if(a&&summary){
    if(summary.ready)choices.push({id:'complete',label:'Record this achievement',detail:'Free · preserves your accomplishment; no extra reward',run:choose('complete')});
    else choices.push({id:'continue',label:'Keep pursuing this ambition',detail:'Free · keep your existing progress',run:choose('continue')});
  }
  for(const o of options)choices.push({
    id:(a?'revise-':'choose-')+o.goal,label:(a?'Change to: ':'')+o.title,
    detail:'Free · '+o.target.toLocaleString()+' '+o.units+' · '+o.guidance,run:choose(a?'revise':'choose',o.goal),
  });
  choices.push({id:'decline',label:a?'Let go of this ambition':'Not right now',detail:'Free · reconsider later without any penalty',run:choose('decline')});
  const phase=stage==='youth'?'At school':stage==='coming_of_age'?'As you prepare for adult life':stage==='later'?'At this stage of your life':'As you shape your adult life';
  return [{id:'personal-ambition',title:a?'Your ambition · '+summary!.title:'Your personal ambition',
    text:a?summary!.detail+'. '+summary!.guidance+' You set this goal at age '+a.startedAge+'. Keep it, revise it, or walk away; nothing is awarded just for choosing.'
      :phase+', what would you like to work toward? This optional plan tracks real progress without changing your childhood dream, pinned goal or Infinite Lives award already in place.',
    priority:3,choices}];
}
