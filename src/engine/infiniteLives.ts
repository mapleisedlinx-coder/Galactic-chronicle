import {latestAncestorCrossroads,readAncestorCrossroads,type AncestorCrossroads} from './historicalCrossroadsModel';
import { inheritThread } from './turningPoints/record';
import { prependChronicle } from './chronicle/entries';
import { inheritProject, readPass, readProject, type LegacyPass, type Project } from './commonGround';
import { relayCaption } from './workshop';
import {inheritDock, type Keepsake} from './dockside';
import type { CharacterState as Life, EventData } from './types';
import { makeUniqueChronicleId } from './chronicleIds';
import { spendActionPoint } from './actionPoints';

export const ambitions = {
  skies: { name: 'Two skies', task: 'Save Lookout postcards on two different worlds.', goal: 2,
    ending: 'The two horizons hang side by side. A child traces a route between them.' },
  ties: { name: 'Open house', task: 'Keep three living relationships at 80 affinity or higher.', goal: 3,
    ending: 'When the lights go out, there are three knocks on the door. Each friend brought a lantern.' },
  career: { name: 'First command', task: 'Reach tier 4 in a career.', goal: 4,
    ending: 'Your first supervisor asks you to sign a new recruit’s appointment papers.' },
  service: { name: 'Safe passage', task: 'Win three military battles.', goal: 3,
    ending: 'The convoy sends back its passenger list. Every name has a mark beside it. Home.' },
  field: { name: 'The open archive', task: 'Share a Horizons discovery with the public.', goal: 1,
    ending: 'A school sends you its first field guide. Your discovery fills the first page.' },
  fortune: { name: 'Nest egg', task: 'Hold 50,000 credits at once.', goal: 50000,
    ending: 'Your banker still has the receipt for your first deposit. You ask for a copy.' },
};
export type Ambition = keyof typeof ambitions;
export type Settlement = 'now' | 'heir';
type RecordOfLife = {
  name: string; generation: number; year: number; age: number; title: string;
  goal?: Ambition; reward?: Settlement; promise?: string; crossroads?:AncestorCrossroads;
};
export type LifeLine = {
  project?: Project; legacyPass?: LegacyPass;
  manual?: boolean;
  lastActivity?: { year:number; title:string; text:string };
  goal?: Ambition; reward?: Settlement; grant?: boolean; restYear?: number;
  recent?: string[]; history?: RecordOfLife[];
};
const validGoal = (a: unknown): a is Ambition => typeof a === 'string' && Object.hasOwn(ambitions,a);
const settlement = (r: unknown) => r === 'now' || r === 'heir' ? r : undefined;
const MAX_LIVES = 12;
const RECENT = 10;
export function readLine(raw?: LifeLine, owner?: string, age?: number): LifeLine | undefined {
  if (!raw || typeof raw !== 'object') return;
  const history: RecordOfLife[] = [];
  if (Array.isArray(raw.history)) for (const item of raw.history.slice(0,MAX_LIVES)) {
    if (!item || typeof item.name !== 'string' || typeof item.title !== 'string' ||
        ![item.year,item.age,item.generation].every(Number.isSafeInteger) || item.age<0 || item.generation<1) continue;
    const { name,title,year,age,generation,goal,reward } = item;
    const crossroads=readAncestorCrossroads(item.crossroads,year);
    history.push({name:name.slice(0,96),title:title.slice(0,120),year,age,generation,
      ...(typeof item.promise==='string'?{promise:item.promise.slice(0,240)}:{}),
      ...(crossroads&&crossroads.sourceOwner!==owner?{crossroads}:{}),
      ...(validGoal(goal) ? {goal,reward:settlement(reward)} : {})});
  }
  const day = raw.lastActivity;
  const project = readProject(raw.project);
  const legacyPass = readPass(raw.legacyPass);
  const validProject = project && (owner === undefined || project.owner === owner) &&
    (age === undefined || (project.lastVisit ?? project.opened ?? project.first ?? project.started) <= age);
  return {
    ...(validProject ? {project} : {}),
    ...(legacyPass ? {legacyPass} : {}),
    ...(raw.manual === true ? {manual:true} : {}),
    ...(day && Number.isSafeInteger(day.year) && typeof day.title === 'string' && typeof day.text === 'string'
      ? {lastActivity:{year:day.year,title:day.title.slice(0,110),text:day.text.slice(0,360)}} : {}),
    history, grant:raw.grant===true && history[0]?.reward==='heir',
    restYear:Number.isSafeInteger(raw.restYear) ? raw.restYear : undefined,
    recent:Array.isArray(raw.recent) ? raw.recent.slice(0,RECENT).filter(x=>typeof x==='string' && x.length<=160) : [],
    ...(validGoal(raw.goal) ? {goal:raw.goal,reward:settlement(raw.reward)} : {}),
  };
}

export function progress(s: Life, id: Ambition): number {
  switch (id) {
    case 'skies': return new Set(s.postcards?.map(p=>p.planet)).size;
    case 'ties': return s.relationships.filter(r=>r.alive!==false && r.affinity>=80).length;
    case 'career': return s.careerHistory.reduce((best,j)=>Math.max(best,j.rankTier ?? 0),0);
    case 'service': return s.militaryCombat?.battlesWon ?? 0;
    case 'field': return Object.values(s.horizons?.pages ?? {}).filter(p=>p.choice==='public').length;
    case 'fortune': return Math.max(0,s.credits);
  }
}
export const ready = (s: Life, id: Ambition) => progress(s,id)>=ambitions[id].goal;
export function chapter(s: Life) {
  const {goal,reward} = s.lifeLine ?? {};
  if (goal && reward) return ambitions[goal].name;
  const best = s.careerHistory.reduce((a,b)=>!a || b.rankTier>a.rankTier ? b : a, s.careerHistory[0]);
  return best?.title ?? (s.age<16 ? 'Early years' : 'Independent life');
}

export function inheritLine(parent: Life, heir: Life): Life {
  const {goal,reward,history=[]} = parent.lifeLine ?? {};
  const crossroads=latestAncestorCrossroads(parent);
  const record = {name:parent.name, generation:parent.generation ?? 1, age:parent.age, year:parent.currentYear,
    title:chapter(parent),goal,reward,...(crossroads?{crossroads}:{})};
  return {...inheritThread(parent,heir),historicalCrossroads:undefined,dock:inheritDock(parent,heir),postcards:undefined,commission:undefined,dispatches:undefined,familyTrait:'offered',lifeLine:{legacyPass:inheritProject(parent),manual:parent.lifeLine?.manual,history:[record,...history].slice(0,MAX_LIVES),grant:reward==='heir'}};
}

function note(s: Life, title:string, body:string): Life {
  const {age,currentYear:year,chronicle}=s;
  const id=makeUniqueChronicleId('lives',year,chronicle,age);
  return {...s,chronicle:prependChronicle({id,age,year,title,body,type:'life' as const}, chronicle)};
}
export const canAct = (s: Life) => s.alive && !s.prison && !s.pendingEventId &&
  !s.pendingTransitionId && !s.pendingCareerMilestoneId && s.sandboxRules?.challenge==null;
export function chooseGoal(s: Life, goal: Ambition): Life {
  if (!canAct(s) || !validGoal(goal) || s.lifeLine?.reward || s.lifeLine?.goal===goal) return s;
  return {...s,lifeLine:{...s.lifeLine,goal}};
}
export const NOW = 1500;
export const GRANT = 3000;
function credit(s:Life, amount:number) {
  const credits=s.credits+amount;
  return {...s,credits,peakCredits:Math.max(s.peakCredits ?? 0,credits)};
}
export function settle(s:Life, reward:Settlement): Life {
  const goal=s.lifeLine?.goal;
  if (!canAct(s) || !goal || s.lifeLine?.reward || !settlement(reward) || !ready(s,goal)) return s;
  const next = {...s,lifeLine:{...s.lifeLine,reward}};
  return note(reward==='now'?credit(next,NOW):next,ambitions[goal].name,
    ambitions[goal].ending + (reward==='now' ? ' You took the 1,500 cr award.' : ' You endowed a 3,000 cr grant for your next heir.'));
}
export function acceptGrant(s:Life): Life {
  const parent=s.lifeLine?.history?.[0];
  if (!canAct(s) || !s.lifeLine?.grant || parent?.reward!=='heir') return s;
  return note(credit({...s,lifeLine:{...s.lifeLine,grant:false}},GRANT),'An envelope from '+parent.name,
    'A family grant of 3,000 cr arrived with a handwritten note. “Take your own route.”');
}
export const restedHealth=(s:Life)=>Math.max(32,s.stats.health+12)+(s.dock?.workshop?.stage==='clinic'?6:0);
export function takeRest(s:Life): Life {
  if (!canAct(s) || s.stats.health>=30 || s.lifeLine?.restYear===s.currentYear) return s;
  const ap=spendActionPoint(s,'life:respite');
  if (!ap.allowed) return s;
  const health=restedHealth(s);
  return note({...ap.state,stats:{...ap.state.stats,health},lifeLine:{...s.lifeLine,restYear:s.currentYear}},
    'Time to recover','You set aside work for a stretch of rest. Health rose to '+health+'.');
}

// Only ordinary random draws rotate. Mandatory crises and authored follow-ups bypass this pool.
export function freshPool(eligible:EventData[],recent:string[]=[]): EventData[] {
  if (eligible.length<2 || !recent.length) return eligible;
  const fresh=eligible.filter(e=>!recent.includes(e.id));
  if (fresh.length) return fresh;
  const other=eligible.filter(e=>e.id!==recent[0]);
  return other.length ? other : eligible;
}
export function rememberDraw(s:Life,id:string): LifeLine {
  return {...s.lifeLine,recent:[id,...(s.lifeLine?.recent ?? []).filter(v=>v!==id)].slice(0,RECENT)};
}

export function accidentRisk(s:Life, health:number, wartime:boolean) {
  const difficulty=s.sandboxRules?.difficulty;
  if (difficulty==='survival' || s.sandboxRules?.challenge!=null) {
    return health<30 ? 0.035 : wartime ? 0.011 : 0.0055;
  }
  if (s.age<4 && health>=30) return 0;
  if (difficulty==='casual') return health<30 ? 0.007 : wartime ? 0.0005 : 0.0002;
  if (difficulty==='hard') return health<30 ? 0.027 : wartime ? 0.005 : 0.0025;
  return health<30 ? 0.02 : wartime ? 0.003 : 0.0014;
}

// Store a snapshot on pinning. The twelve-life roll may later forget the owner.
export function keepsakes(s:Life):Keepsake[] {
  const found=new Map((s.dock?.pins??[]).map(v=>[v.id,v]));
  const caption=relayCaption(s), id=(s.generation??1)+'-relay';
  if(caption && !found.has(id)) found.set(id,{id,art:'relay',year:s.dock!.workshop!.year,owner:s.name,caption});
  function remember(goal:Ambition,generation:number,owner:string,year:number) {
    const id=generation+'-'+goal;
    const art=goal==='career'||goal==='service'?'badge':goal==='skies'||goal==='fortune'?'ticket':'sketch';
    if(!found.has(id)) found.set(id,{id,art,year,owner,caption:ambitions[goal].name+' · '+ambitions[goal].ending});
  }
  for(const goal of Object.keys(ambitions) as Ambition[]) {
    if(ready(s,goal)||(s.lifeLine?.reward&&s.lifeLine.goal===goal)) remember(goal,s.generation??1,s.name,s.currentYear);
  }
  for(const v of s.lifeLine?.history??[]) if(v.goal&&v.reward) remember(v.goal,v.generation,v.name,v.year);
  return [...found.values()];
}
export function pinKeepsake(s:Life,id:string):Life {
  const pins=s.dock?.pins??[];
  const pinned=pins.some(p=>p.id===id);
  const item=keepsakes(s).find(v=>v.id===id);
  if(!item||(!pinned && pins.length>=3)) return s;
  return {...s,dock:{...s.dock,pins:pinned?pins.filter(v=>v.id!==id):[...pins,item]}};
}
