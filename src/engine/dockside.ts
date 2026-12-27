import { prependChronicle } from './chronicle/entries';
import { investigation, leaveFile, readInquiry, readFamilyFile, ruleOnInquiry, type Inquiry, type FamilyFile } from './lanternInquiry';
import type {CharacterState as Life, MilitarySquadmateRecord as Mate} from './types';
import { ensureMilitaryCombatState } from './military/rules';
import { ensureMilitarySquadmates, relieveVeteran } from './military/squad';
import {decisionLock} from './commandAndKin';
import {hullRoster} from './fleetExpansion';
import {clamp} from './enginePrimitives';
import {contacts,due,mailLocked} from './letters';
import {legendAlert} from './legends';
import {hasActionPoints,spendActionPoint} from './actionPoints';
import {makeUniqueChronicleId} from './chronicleIds';

import {readWorkshop, workshopYear, type Workshop} from './workshop';

export const plans={
  repair:{title:'Repair the freight lifts',cost:400,traffic:7,jobs:3},
  fees:{title:'Cut landing fees',cost:180,traffic:5,jobs:1},
  deal:{title:'Sign an exclusive route',cost:-300,traffic:10,jobs:-5},
};
type Plan=keyof typeof plans;
export const portCost=(s:Life,k:Plan)=>plans[k].cost-(k==='repair'&&s.dock?.workshop?.stage==='quay'?150:0);
interface Port {
  started:number; cash:number; traffic:number; jobs:number; year:number;
  corporate:boolean; selected?:Plan; report?:string; ending?:'community'|'company'|'closed';
}
export const endings={
  community:'The dockers buy the terminal together. Every worker signs the deed under the old departure clock.',
  company:'The consortium replaces the painted signs overnight. Freighters queue outside while the old night shift packs up.',
  closed:'The last shuttle takes the station clock down to the settlement. Nothing moves on the departure board.',
};
export const rescueOptions={
  families:{label:'Board the families',names:'Mira Pell and five relatives',trust:-5},
  crew:{label:'Board the injured crew',names:'Aven Rho and five engineers',trust:6},
  both:{label:'Send the reserve ship',names:'Mira Pell, Aven Rho and both groups',trust:10},
};
type Route=keyof typeof rescueOptions;
interface Rescue {route:Route; year:number; ship?:string; letter?:string}
interface Veteran {id:string; name:string; event:string; year:number; trust:number; scene?:string}
export interface Keepsake {id:string;owner:string;year:number;caption:string;art:'badge'|'sketch'|'ticket'|'relay'}
type PromiseNote={id:string;name:string;parent:string;text:string;year:number};
export interface Dockside {
  workshop?:Workshop;
  inquiry?: Inquiry; familyFile?: FamilyFile;
  dismissed?:number; port?:Port; rescue?:Rescue; veteran?:Veteran;
  errand?:PromiseNote; pins?:Keepsake[]; letter?:string;
}
const validText=(v:unknown):v is string=>typeof v==='string' && v.length>0 && v.length<=1000;
const year=Number.isSafeInteger;
export function readDock(d?:Dockside):Dockside|undefined {
  if(!d || typeof d!=='object') return;
  const ok:Dockside={};
  if (d.workshop) ok.workshop=readWorkshop(d.workshop);
  if (d.inquiry) ok.inquiry = readInquiry(d.inquiry);
  if (d.familyFile) ok.familyFile = readFamilyFile(d.familyFile);
  const {port:p,rescue:r,veteran:v,errand:e}=d;
  if(validText(d.letter)) ok.letter=d.letter;
  if(year(d.dismissed)) ok.dismissed=d.dismissed;
  if(p && [p.started,p.year,p.cash,p.jobs,p.traffic].every(Number.isSafeInteger) && p.year>=1 && p.year<=3 &&
    typeof p.corporate==='boolean' && (p.selected===undefined||Object.hasOwn(plans,p.selected)) &&
    (p.ending===undefined||Object.hasOwn(endings,p.ending)) && (!p.report||validText(p.report))) ok.port=p;
  if(r && year(r.year) && Object.hasOwn(rescueOptions,r.route) && (!r.ship||validText(r.ship)) &&
    (!r.letter||validText(r.letter))) ok.rescue=r;
  if(v && year(v.year) && [v.id,v.name,v.event].every(validText) && year(v.trust) &&
    (!v.scene||validText(v.scene))) ok.veteran=v;
  if(e && year(e.year) && [e.id,e.name,e.parent,e.text].every(validText)) ok.errand=e;
  if(Array.isArray(d.pins)) ok.pins=d.pins.filter(k=>k && year(k.year) && [k.id,k.owner,k.caption].every(validText) &&
    ['badge','sketch','ticket','relay'].includes(k.art)).slice(0,3);
  return ok;
}
function record(s:Life,delta:Dockside,title:string,body:string):Life {
  const {chronicle,currentYear:year,age}=s;
  const id=makeUniqueChronicleId('dock',year,chronicle,age);
  return {...s,dock:{...s.dock,...delta},chronicle:prependChronicle({id,year,age,type:'life' as const,title,body}, chronicle)};
}
export const dockLock=(s:Life)=>decisionLock(s)||(s.sandboxRules?.challenge!=null?'Unavailable during a challenge.':'');
export const startPort=(s:Life):Port=>({started:s.currentYear,year:1,cash:1200,jobs:12,traffic:8,corporate:false});
export const portLock=(s:Life)=>dockLock(s)||(s.age<18?'Take a lease at age 18.':s.dock?.port?.ending?'Lease ended.':
  s.dock?.port?.selected?'Orders placed. Advance one year for the report.':'');
export function planPort(s:Life,k:Plan):Life {
  const p=s.dock?.port??startPort(s);
  if(portLock(s)||!Object.hasOwn(plans,k)||portCost(s,k)>p.cash) return s;
  return record(s,{port:{...p,selected:k,cash:p.cash-portCost(s,k)}},'Hearth Quay · Year '+p.year,
    plans[k].title+'. The crews will report at year end.');
}
function closeBooks(s:Life,p:Port) {
  const a=p.selected && plans[p.selected];
  const jobs=Math.max(0,p.jobs+(a?a.jobs:-3)),traffic=Math.max(0,p.traffic+(a?a.traffic:-4));
  const cash=p.cash+traffic*15-240;
  const corporate=p.corporate||p.selected==='deal';
  const report=(a?a.title:'No work ordered')+'. '+traffic+' arrivals earned '+traffic*15+' cr against 240 cr upkeep.';
  const port:Port={...p,corporate,traffic,jobs,cash,selected:undefined,report};
  if(p.year<3) return record(s,{port:{...port,year:p.year+1}},'Hearth Quay · Year '+p.year+' report',report);
  port.ending=traffic<17||cash<0?'closed':corporate||jobs<12||traffic<23?'company':'community';
  const reward=port.ending==='community'?1800:port.ending==='company'?900:0;
  const credits=s.credits+reward;
  return record({...s,credits,peakCredits:Math.max(credits,s.peakCredits)},{port},'Hearth Quay · Final departure',
    endings[port.ending]+' Management fee paid to you · '+reward+' cr.');
}

export function evacuation(s:Life) {
  const rows=hullRoster(s);
  const ships=s.fleetCommand?.escortShips??[];
  const reserve=ships.find(v=>v && v.integrity>=80 && rows.some(r=>r.id===v.id&&r.status==='Ready'));
  const lock=dockLock(s)||(s.dock?.rescue?'Transport departed.':s.age<18?'Requires age 18.':
    !s.fleetCommand && !s.militaryCombat?.squadmates?.length?'Commission a fleet or serve with a squad first.':
    s.fleetCommand?.activeBattle && s.fleetCommand.activeBattle.phase<=3?'Finish the current battle.':
    s.fleetCommand && rows.every(r=>r.status==='Unavailable')?'Command unavailable.':'');
  const extra=lock||(!reserve?'Requires an available escort at 80% integrity or better.':
    s.credits<800?'Requires 800 cr.':'');
  return {lock,extra,reserve,condition:ships.filter(Boolean).map(v=>v.name+' '+v.integrity+'%').join(' · ')};
}
export function rescue(s:Life,route:Route):Life {
  const {lock,extra,reserve}=evacuation(s);
  if(lock||!Object.hasOwn(rescueOptions,route)||(route==='both'&&extra)) return s;
  const choice=rescueOptions[route], both=route==='both';
  const rescue:Rescue={route,year:s.currentYear,ship:both?reserve!.name:undefined};
  const squadmates=ensureMilitarySquadmates(s).map(m=>m.status!=='ready'?m:
    {...m,trust:clamp(m.trust+choice.trust,0,100),lastPost:'Lantern Station',tours:m.tours+1});
  const fleetCommand=both?{...s.fleetCommand!,escortShips:s.fleetCommand!.escortShips!.map(v=>
    v===reserve?{...v,integrity:v.integrity-35}:v)}:s.fleetCommand;
  return record({...s,fleetCommand,credits:s.credits-(both?800:0),militaryCombat:{...ensureMilitaryCombatState(s.militaryCombat),squadmates}},
    {rescue},'Last ship from Lantern',choice.names+' got out. Crew trust '+(choice.trust>0?'+':'')+choice.trust+'.');
}
function eventFor(s:Life,m:Mate) {
  const r=s.dock?.rescue;
  if(r && m.lastPost==='Lantern Station') return 'At Lantern Station you saved '+rescueOptions[r.route].names+'.';
  return 'We served '+m.tours+' tours together. I kept the orders from '+(m.lastPost||'our final posting')+'.';
}
export const candidates=(s:Life)=>s.dock?.veteran?[]:ensureMilitarySquadmates(s).filter(m=>m.tours>0&&m.status==='ready');
export function retireMate(s:Life,id:string):Life {
  const m=candidates(s).find(m=>m.id===id);
  if(!m||dockLock(s)||s.age<16) return s;
  const next=relieveVeteran(s,id);
  if(next===s) return s;
  const veteran={id,name:m.name,event:eventFor(s,m),trust:m.trust,year:s.currentYear};
  return record(next,{veteran},m.name+' signed out',veteran.event+' A new officer has taken the post.');
}
function gone(s:Life,v:Veteran) {
  return s.militaryCombat?.kiaMemorials?.some(m=>m.name===v.name) ||
    s.militaryCombat?.squadmates?.some(m=>m.name===v.name&&m.status==='kia') ||
    s.relationships.some(r=>r.name===v.name && r.alive===false) ||
    s.world?.people?.some(p=>p.name===v.name&&!p.alive);
}
export function dockYear(s:Life):Life {
  const {port:p,rescue:r,veteran:v}=s.dock??{};
  if(!s.alive) return s;
  if(p&&!p.ending&&s.currentYear>=p.started+p.year) s=closeBooks(s,p);
  if(r&&!r.letter&&s.currentYear>=r.year+2) {
    const letter=r.route==='crew'?'Aven Rho · The six of us rebuilt the infirmary. We still set six extra places on Lantern Day.':
      r.route==='families'?'Mira Pell · All six of us are home. We planted an orchard where the engineers used to eat.':
      'Mira Pell and Aven Rho · All twelve of us signed this. We named the new pier after '+r.ship+'.';
    s=record(s,{rescue:{...r,letter}},'A letter from Lantern',letter);
  }
  if(v&&!v.scene&&s.currentYear>=v.year+3&&!s.prison) {
    const lost=gone(s,v);
    const scene=lost?'A folded uniform arrived in lieu of a visit.':v.trust>=55?
      v.name+' runs a free clinic now. You spend a night ferrying patients together. +6 morale.':
      v.name+' waits at the old canteen. You finally talk about that last order. +3 morale.';
    const morale=clamp(s.stats.morale+(lost?0:v.trust>=55?6:3),0,100);
    s=record({...s,stats:{...s.stats,morale}},{veteran:{...v,scene}},lost?'In remembrance':'After the uniform',scene+' '+v.event);
  }
  return workshopYear(ruleOnInquiry(s));
}

export function inheritDock(parent:Life,heir:Life):Dockside {
  const dock:Dockside={pins:parent.dock?.pins, familyFile:leaveFile(parent)};
  const v=parent.dock?.veteran;
  if(v&&!gone(parent,v)) dock.letter='To '+heir.name+' from '+v.name+' · '+v.event.replace('you saved',parent.name+' saved')+
    ' If you ever want to learn repairs, my workshop is open. Bring your own gloves.';
  const p=parent.mail?.promise;
  if(p && p.name!==heir.name && contacts(parent).some(c=>c.id===p.id) && !heir.relationships.some(r=>r.id===p.id&&r.alive===false))
    dock.errand={parent:parent.name,id:p.id,name:p.name,text:p.text,year:parent.currentYear-(parent.age-p.age)};
  return dock;
}
export const responses={
  honor:{label:'Keep the promise',cost:250,bond:18,story:'You paid for passage and kept the appointment.'},
  change:{label:'Renegotiate',cost:0,bond:6,story:'You spent an action arranging a local meeting instead.'},
  refuse:{label:'Decline',cost:0,bond:-4,story:'You returned the note and chose your own path.'},
};
export function replyLock(s:Life,k:keyof typeof responses) {
  return dockLock(s)||(!s.dock?.errand?'No open promise.':responses[k].cost>0 && s.credits<responses[k].cost?'Requires 250 cr.':
    k==='change'&&!hasActionPoints(s)?'Requires one action.':'');
}
export function answerErrand(s:Life,k:keyof typeof responses):Life {
  const e=s.dock?.errand;
  if(!e||!Object.hasOwn(responses,k)||replyLock(s,k)) return s;
  const a=responses[k];
  if(k==='change'){
    const ap=spendActionPoint(s,'family:promise');
    if(!ap.allowed)return s;
    s=ap.state;
  }
  const target=s.relationships.find(r=>r.id===e.id && r.name===e.name);
  const person=s.world?.people.find(r=>r.id===e.id && r.name===e.name);
  const id=target?.id??'family-friend:'+e.id;
  const list=target||person||s.relationships.some(r=>r.id===id)?s.relationships:
    [...s.relationships,{name:e.name,id,affinity:45,role:'Family friend',species:'Unknown',alive:true}];
  const relationships=list.map(r=>r.id===id&&r.alive!==false?{...r,affinity:clamp(r.affinity+a.bond,0,100)}:r);
  const world=person&&s.world?{...s.world,people:s.world.people.map(p=>p.id===e.id&&p.alive?{...p,bond:clamp(p.bond+a.bond,0,100)}:p)}:s.world;
  const promise=e.name+' · '+a.story;
  const lifeLine={...s.lifeLine,history:s.lifeLine?.history?.map((v,i)=>i?v:{...v,promise})};
  return record({...s,lifeLine,world,relationships,credits:s.credits-a.cost},{errand:undefined},'The unfinished promise',promise);
}

export type Reminder='inquiry'|'mail'|'rest'|'port'|'promotion';
export interface DeadlineForecast {
  id: Reminder;
  title: string;
  stake: string;
  urgent: boolean;
}
export function deadlines(s:Life,promotable:boolean):Reminder[] {
  if(!s.alive||s.prison||s.pendingEventId||s.pendingTransitionId||s.pendingCareerMilestoneId||s.dock?.dismissed===s.currentYear) return [];
  const list:Reminder[]=[];
  if(!mailLocked(s)&&(due(s)||legendAlert(s))) list.push('mail');
  if(!dockLock(s) && s.stats.health<30 && s.lifeLine?.restYear!==s.currentYear && hasActionPoints(s)) list.push('rest');
  if(s.dock?.port && !portLock(s)) list.push('port');
  if(s.dock?.inquiry && !investigation(s).lock) list.push('inquiry');
  if(promotable && !s.pendingPromotionOffer) list.push('promotion');
  return list.slice(0,3);
}
export function describeMissedDeadline(s:Life,id:Reminder):DeadlineForecast {
  if (id === 'port') {
    return {
      id,
      title: 'The docks need orders',
      stake: 'Skipping costs 4 arrivals (-60 cr/yr revenue) and 3 jobs at Hearth Quay.',
      urgent: true,
    };
  }
  if (id === 'rest') {
    return {
      id,
      title: 'Make time for rest',
      stake: `Health is ${s.stats.health}/100. Advancing without rest risks worsening recovery next year.`,
      urgent: true,
    };
  }
  if (id === 'mail') {
    return {
      id,
      title: 'A letter needs an answer',
      stake: 'An unanswered message may expire and hurt standing or miss a Legend lead.',
      urgent: true,
    };
  }
  if (id === 'inquiry') {
    return {
      id,
      title: 'The board is in session',
      stake: 'Delays your Lantern Inquiry progress by one full galactic year.',
      urgent: false,
    };
  }
  return {
    id,
    title: 'A promotion is available',
    stake: 'You can advance in rank now before the next annual review cycle.',
    urgent: false,
  };
}
export function yearAdvanceForecast(s:Life,items:Reminder[]) {
  const unusedActions = Math.max(0, s.actionsRemaining ?? 0);
  const forecasts = items.map(id => describeMissedDeadline(s, id));
  const summary = unusedActions > 0
    ? `${unusedActions} unused ${unusedActions === 1 ? 'action' : 'actions'} remaining · ${items.length} ${items.length === 1 ? 'opportunity' : 'opportunities'} open`
    : `${items.length} ${items.length === 1 ? 'opportunity' : 'opportunities'} open before next year`;
  return { unusedActions, forecasts, summary };
}
