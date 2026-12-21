import { classifyMilitaryCareer } from './military/rules';
import { hasActionPoints, spendActionPoint } from './actionPoints';
import { makeUniqueChronicleId } from './chronicleIds';
import { clamp } from './enginePrimitives';
import type { CharacterState as Life, FactionData, GameCatalog, JobData } from './types';

export type Path = 'field' | 'logistics';
export type Trait = 'offered' | 'navigator' | 'declined';
type Answer = 'favor' | 'betrayal';
type Encounter = 'trusted' | 'neutral' | 'hostile';
export type Dispatch = { faction:string; year:number; answer:Answer; encounter:Encounter };
export const paths = {
  field: {name:'Field command',reward:'+4 attack and +3 victory merit on Frontlines missions.'},
  logistics: {name:'Logistics',reward:'Frontlines resupply costs 100 cr instead of 150. Save 10 percentage points on fleet repairs, up to the 55% cap.'},
} as const;

export function restoreDispatches(raw?:Dispatch[]) {
  if (!Array.isArray(raw)) return;
  return raw.slice(0,12).filter(d=>d && typeof d.faction==='string' && d.faction.length<=100 &&
    Number.isSafeInteger(d.year) && (d.answer==='favor'||d.answer==='betrayal') &&
    ['trusted','neutral','hostile'].includes(d.encounter))
    .map(({year,faction,answer,encounter})=>({year,faction,answer,encounter}));
}

function entry(s:Life,title:string,body:string):Life {
  const {age,currentYear:year,chronicle}=s;
  const id=makeUniqueChronicleId('command',year,chronicle,age);
  return {...s,chronicle:[{id,age,year,type:'life' as const,title,body},...chronicle].slice(0,120)};
}
export const decisionLock=(s:Life)=>!s.alive?'This life has ended.':s.prison?'Available after release.':
  s.pendingEventId||s.pendingTransitionId||s.pendingCareerMilestoneId?'Finish the pending decision first.':'';

export function navigatorChoice(s:Life, accept:boolean):Life {
  if(s.familyTrait!=='offered'||decisionLock(s)) return s;
  return entry({...s,familyTrait:accept?'navigator':'declined'},accept?'Family navigator':'A route of your own',
    accept?'You learned the family shortcuts. Cheaper fares leave less time for introductions at new ports.':
      'You returned the family charts and kept your own pace.');
}
export const passage=(s:Life)=>s.familyTrait==='navigator' ? 0.9 : 1;
export const arrivalContacts=(s:Life,gain:number)=>s.familyTrait==='navigator' && gain>0?
  Math.max(1,Math.floor(gain*.75)):gain;

export function latestPromotion(s:Life) {
  const history=s.careerHistory;
  for(let i=history.length-1;i>=0;i--) {
    const a=history[i-1],b=history[i];
    if(b.promoted || (b.promoted==null && a && a.factionId===b.factionId && a.endYear===b.startYear && b.rankTier>a.rankTier)) return b;
  }
}
export function commissionLock(s:Life,job?:JobData) {
  const military=job && job.id===s.currentJobId && !s.retirement && classifyMilitaryCareer(job);
  return decisionLock(s) || (s.commission?'Specialty already chosen.':!military?'Join a military career first.':
    s.age<16?'Requires age 16.':!latestPromotion(s)?'Earn your first promotion to choose a specialty.':'');
}
export function signCommission(s:Life,path:Path,job?:JobData):Life {
  if(!Object.hasOwn(paths,path)||commissionLock(s,job)) return s;
  return entry({...s,commission:path},'Officer specialty · '+paths[path].name,paths[path].reward);
}
export const supplyPrice=(s:Life)=>s.commission==='logistics'?100:150;

const letters={
  trusted: {
    title:'A seat on the relief flight',
    body:'A dispatcher puts your name on the passenger list. The last seat belongs to a stranded medic. A broker wants to buy it.',
    favor:'Bring the medic aboard',betrayal:'Sell the seat',pay:1200,price:1850,
    kept:'The clinic reopens before dawn. Your name stays on the priority list.',
    broken:'The medic waits on the apron. A dispatcher circles your name in red.',
  },
  neutral: {
    title:'A sealed manifest',
    body:'The dockmaster needs a courier to carry the last copy of a convoy route. A rival offers twice the fee for a look.',
    favor:'Deliver it sealed',betrayal:'Copy the route for the rival',pay:450,price:900,
    kept:'Every ship checks in safely. The dockmaster keeps your call sign.',
    broken:'The convoy diverts after a leak. The dockmaster traces the copy back to you.',
  },
  hostile: {
    title:'The impounded freighter',
    body:'An inspector recognizes your call sign. Clear a stranded crew’s docking debt to earn back trust, or take a fee to name the crew.',
    favor:'Pay the crew’s debt',betrayal:'Identify the crew',pay:-250,price:500,
    kept:'The freighter departs. The inspector writes a recommendation in the margin of your file.',
    broken:'The crew is detained. The inspector files your statement alongside the old charges.',
  },
} as const;

export function dispatchOffer(s:Life, faction:FactionData) {
  const last=s.dispatches?.find(d=>d.faction===faction.id);
  const rep=s.factionRep[faction.id]??faction.startingRep??0;
  // Memory shifts the next offer, but the player can still repair standing through other systems.
  const score=rep+(last?.answer==='favor'?15:last?-15:0);
  const kind:Encounter=score>=20?'trusted':score<=-20?'hostile':'neutral';
  const lock=decisionLock(s) || (s.age<16?'Requires age 16.':
    s.dispatches?.some(d=>d.year===s.currentYear)?'One dispatch per year.':
    last && s.currentYear-last.year<2?'This faction will contact you next year.':
    !hasActionPoints(s)?'Requires 1 action.':'');
  const story=letters[kind];
  const choices=(['favor','betrayal'] as const).map(id=>{
    const loyal=id==='favor';
    const credits=loyal?story.pay:story.price;
    const change=clamp(rep+(loyal?15:-20),-100,100)-rep;
    return {id,label:story[id],credits,change,body:loyal?story.kept:story.broken,
      lock:lock || (credits<0 && s.credits < -credits?'Requires '+(-credits)+' cr.':'')};
  });
  return {kind,rep,score,last,lock,choices,title:story.title,body:story.body};
}

export function answerDispatch(s:Life,c:GameCatalog,factionId:string,answer:Answer):Life {
  const era=c.eras.find(e=>e.id===s.eraId);
  const faction=c.factions.find(f=>f.id===factionId);
  if(!era?.activeFactions.includes(factionId)||!faction?.eras.includes(s.eraId)) return s;
  const offer=dispatchOffer(s,faction);
  const choice=offer.choices.find(v=>v.id===answer);
  if(!choice||choice.lock) return s;
  const ap=spendActionPoint(s,'diplomacy:dispatch');
  if(!ap.allowed) return s;
  const record:Dispatch={year:s.currentYear,faction:factionId,answer,encounter:offer.kind};
  const credits=s.credits+choice.credits;
  return entry({...ap.state,credits,peakCredits:Math.max(credits,s.peakCredits),
    factionRep:{...s.factionRep,[factionId]:offer.rep+choice.change},
    dispatches:[record,...(s.dispatches??[]).filter(d=>d.faction!==factionId)].slice(0,12)},
    faction.shortName+' · '+offer.title,choice.body+' '+choice.credits+' cr. Standing '+offer.rep+' → '+(offer.rep+choice.change)+'.');
}
export function dispatchMemory(d:Dispatch) {
  const letter=letters[d.encounter];
  return letter.title+' · '+(d.answer==='favor'?letter.kept:letter.broken);
}
