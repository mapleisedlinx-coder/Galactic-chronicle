import { beginThread } from './turningPoints/record';
import { prependChronicle } from './chronicle/entries';
import { supplyPrice } from './commandAndKin';
import type { CharacterState as Life, GameCatalog, MilitaryBattleSession as Battle,
  MilitaryDeploymentOption as Deployment, MilitaryTheater } from './types';
import {
  MAX_MILITARY_DEPLOYMENTS_PER_YEAR,
  missing,
  classifyMilitaryCareer,
  computeMilitaryRetreatCost,
  ensureMilitaryCombatState,
} from './military/rules';
import { computeMilitaryShipBayBuffs, ensureMilitarySquadmates } from './military/squad';
import { getAvailableMilitaryDeployments } from './military/deployments';
import { getAssignableShipRoster } from './shipInteriorEngine';
import { mailLocked } from './letters';
import { spendActionPoint } from './actionPoints';
import { makeUniqueChronicleId } from './chronicleIds';

export const operations = [
  { name: 'The blind relay', space: 'Break the signal net', ground: 'Reach the transmitter',
    story: 'The port has gone quiet. A single lamp flashes from the control room. Someone is still inside.' },
  { name: 'The missing patrol', space: 'Sweep the debris belt', ground: 'Cross the salt flats',
    story: 'Three scouts took a map of the evacuation tunnels into the storm. Their last call was cut short.' },
  { name: 'Last light at the docks', space: 'Open the departure lane', ground: 'Defend the loading ramp',
    story: 'The final transport cannot lift until both ends of the bridge are clear. The pilot is waiting for your word.' },
] as const;
type Wing = NonNullable<Battle['wing']>;
type Order = 'hold' | 'escort' | 'flank' | 'command';
export interface FrontOrder {
  wing: Wing; replacement: number; year: number; sortie: number; job: string;
  stage: number; order: Order; intercept: boolean; readiness: number; preparation?: number;
}
interface Report { year: number; title: string; body: string }
export interface Frontlines {
  planet: string; place: string; year: number; fuel: number; kits: number; intel: number;
  stage: number; sorties: number; saved: number; stress: number; qualified: boolean;
  prepared?: number; citation?: string; reunion?: string; reports: Report[];
}
const within = (n: number, max = 100) => Math.max(0, Math.min(max,n));
export const allowance = (s: Life) => s.frontlines?.citation ? 120 + s.frontlines.saved * 5 : 0;
export function readFront(f?: Frontlines): Frontlines | undefined {
  const num = (v: number, max: number) => Number.isSafeInteger(v) && v >= 0 && v <= max;
  const str = (v: unknown): v is string => typeof v === 'string' && v.length > 0 && v.length <= 1200;
  if (!f || !str(f.planet) || !str(f.place) || !Number.isSafeInteger(f.year) ||
      !num(f.stage,3) || !num(f.sorties,100000) || f.sorties < f.stage ||
      !num(f.saved,f.stage*16) || !num(f.fuel,6) || !num(f.kits,6) || !num(f.intel,3) ||
      !num(f.stress,3) || typeof f.qualified !== 'boolean' ||
      (f.prepared != null && !Number.isSafeInteger(f.prepared)) ||
      (f.citation != null && (f.stage !== 3 || !str(f.citation))) ||
      (f.reunion != null && !str(f.reunion)) || !Array.isArray(f.reports)) return;
  return { ...f, reports: f.reports.filter(r => r && Number.isSafeInteger(r.year) &&
    str(r.title) && str(r.body)).slice(0,24) };
}

function stores(s: Life, c: GameCatalog): Frontlines {
  const f = s.frontlines;
  if (f) {
    const delivery = 2 * Math.max(0,s.currentYear - f.year);
    return { ...f, year:s.currentYear, fuel:within(f.fuel+delivery,6), kits:within(f.kits+delivery,6) };
  }
  const siege = s.activeSieges?.find(a => [a.attackerFactionId,a.defenderFactionId].includes(s.factionId));
  return { planet:siege?.planetId ?? s.currentPlanetId,
    place:siege?.planetName ?? c.planets.find(p=>p.id===s.currentPlanetId)?.name ?? s.currentPlanetId,
    year:s.currentYear, fuel:4, kits:4, intel:0, stage:0, sorties:0, saved:0, stress:0, qualified:false, reports:[] };
}
export { missing };
export function frontPriority(s: Life) {
  const f = s.frontlines;
  if (!f || !s.alive || s.prison || s.age < 16 || s.pendingCourtMartial) return;
  const officer = s.militaryCombat?.squadmates?.find(missing);
  if (officer) return { title: officer.name + ' · ' + officer.status, detail: f.place + ' · Review your squad', urgent:true };
  if (s.retirement && !f.reunion) return { title:'The last roll call', detail:'Meet the veterans of '+f.place, urgent:true };
  if (f.stage===3 && !f.citation) return { title:'A ribbon for '+f.place, detail:'Hold the campaign ceremony', urgent:true };
  if (f.stress>=2 && f.stage<3 && !s.retirement) return { title:'Combat stress', detail:'Stand down with the squad', urgent:true };
  if (!s.retirement && f.stage<3 && s.currentJobId && (s.militaryCombat?.deploymentsUsedThisYear??0)<2)
    return {title:operations[f.stage].name, detail:f.place+' · '+f.saved+' escorted to safety',urgent:false};
}

export function briefing(s: Life, c: GameCatalog) {
  const f = stores(s,c);
  const job = c.jobs.find(j=>j.id===s.currentJobId);
  const branch = classifyMilitaryCareer(job);
  const active = job && branch && !s.retirement && s.age>=16 ? job : undefined;
  const roster = ensureMilitarySquadmates(s);
  const mc = ensureMilitaryCombatState(s.militaryCombat);
  const academy = !!s.everydayExpanded?.completedAcademyIds?.some(id=>id.includes('academy')) ||
    !!s.completedEducationIds?.some(id=>/military|naval|officer/.test(id));
  const qualified = f.qualified || academy;
  const role = active ? (active.rankTier >= 12 ? 'High Command' : active.rankTier >= 6 ? 'Operations' : 'Squad Command') : 'Veteran';
  const command = !!active && qualified && (f.stage>=2 || (active?.rankTier??0)>=5);
  const staffed = getAssignableShipRoster(s);
  const stations = s.shipInterior?.dutyStations;
  const owns = !!s.ownedStarshipIds?.length;
  const engineer = owns && staffed.some(m=>m.id===stations?.chief_engineer);
  const holo = owns && computeMilitaryShipBayBuffs(s).holoTableTier>=2 &&
    staffed.some(m=>m.id===stations?.pilot || m.id===stations?.gunner);
  const fast = owns && (s.shipInterior?.hyperdriveTunedYear===s.currentYear ||
    c.starships.some(a=>s.ownedStarshipIds?.includes(a.id) && a.hyperdrive_rating!=null && a.hyperdrive_rating<=1));
  const fleet = s.fleetCommand && s.fleetCommand.readiness>=20 && s.fleetCommand.wingmenCount>0;
  const lock = mailLocked(s,16) || s.frontier?.pendingTransit ? 'Resolve pending events or finish travel first.'
    : s.pendingCourtMartial ? 'Answer the court-martial first.'
    : !s.sandboxRules?.unlimitedActions && s.actionsRemaining<1 ? 'No action points left.' : '';
  return { f, active, branch, roster, mc, role, qualified, academy, command, engineer, holo, fast, fleet, lock };
}

export function orders(s: Life,c: GameCatalog,theater: MilitaryTheater,wing: Wing) {
  const { f,active,roster,mc,command,fast,engineer,holo,fleet,lock } = briefing(s,c);
  const op = operations[f.stage];
  const officer = roster.find(m=>m.id===wing);
  if (!active || !op || !officer || !['ground','space'].includes(theater)) return [];
  const base = getAvailableMilitaryDeployments(s,c,theater)[0];
  if (!base) return [];
  const ground = theater==='ground';
  const fleetCover = !!fleet && !ground;
  const intel = f.intel>0 || holo;
  const blocked = lock || (mc.deploymentsUsedThisYear>=MAX_MILITARY_DEPLOYMENTS_PER_YEAR ? 'Both deployments used this year.'
    : officer.status!=='ready' ? 'Choose a ready officer.' : '');
  function option(order:Order, label:string, fuel:number, kits:number, seats:number,
    attack:number, defense:number, reason='') {
    const held = blocked || reason || (fuel>f.fuel ? 'Need more fuel.' : kits>f.kits ? 'Need more field kits.' : '');
    const ticket: FrontOrder = { wing,replacement:officer!.replacementNumber??0,year:s.currentYear,
      job:active!.id,sortie:f.sorties,stage:f.stage,order,intercept:intel,readiness:s.fleetCommand?.readiness??0, preparation:f.prepared };
    const deployment: Deployment = {
      ...base, id:['meridian',f.stage,f.sorties,order,wing,theater].join('_'), front:ticket,
      targetPlanetId:f.planet, locationName:(ground?'Surface of ':'Orbit of ')+f.place,
      title:op[theater], briefing:op.story+' '+label+' with '+officer!.name+'. '+seats+' passengers on victory.',
      difficulty:f.stage===2?'elite':f.stage===1?'veteran':'standard',
      enemyIntegrity:base.enemyIntegrity+f.stage*12, enemyPower:base.enemyPower+f.stage*2,
      rewardMerit:base.rewardMerit+(s.commission==='field'?3:0)+(order==='hold'?4:0), rewardCredits:base.rewardCredits+f.stage*100,
    };
    return { order,label,fuel,kits,seats,held,deployment,fleetCover,intel,
      attack:attack+(s.commission==='field'?4:s.commission==='engineering'?2:0)+(fleetCover?4:0)+(intel?3:0)+((officer!.morale??70)>=80?2:0),
      defense:defense+(engineer && order==='escort'?5:0), retreat:Math.min(Math.max(0,s.credits),computeMilitaryRetreatCost(active!.rankTier)) };
  }
  return [
    option('hold',ground?'Overwatch':'Hold the line',1,1,4,6,4),
    option('escort',ground?'Cover the convoy':'Screen the transports',1,2,12,1,10),
    option('flank',ground?'Extract the scouts':'Flank the blockade',2,1,8,12,1,
      ground ? (intel?'':'Requires intel or a staffed holo-table.') : (fast?'':'Tune a hyperdrive or own a class 1 or faster ship.')),
    option('command','Coordinate both fronts',2,2,16,10,10,
      !command?'Qualify and win two operations or reach rank tier 5.':f.stress>=2?'Stand down to ease combat stress.':
      officer.trust<50?'Requires 50 trust. Train together.':''),
  ];
}
export function checkedOrder(s: Life,c: GameCatalog,d: Deployment) {
  const t=d.front;
  if (!t || d.isSurpriseEngagement) return;
  const plan=orders(s,c,d.theater,t.wing).find(o=>o.order===t.order);
  if (!plan || plan.held) return;
  const expected=plan.deployment;
  if (Object.entries(expected.front!).some(([k,v])=>t[k as keyof FrontOrder]!==v) ||
      Object.entries(expected).some(([k,v])=>k!=='front' && d[k as keyof Deployment]!==v)) return;
  return plan;
}

function append(s: Life,f: Frontlines,title:string,body:string,battle=false): Life {
  const r={year:s.currentYear,title,body};
  const first=s.chronicle[0];
  // A battle already wrote one log entry. Attach its consequences to that same entry.
  const entry = battle && first ? {...first,body:first.body+' '+body} :
    {...r,id:makeUniqueChronicleId('meridian',s.currentYear,s.chronicle,s.age),type:'career' as const,age:s.age};
  return {...s,frontlines:{...f,reports:[r,...f.reports].slice(0,24)},
    chronicle:prependChronicle(entry, s.chronicle.slice(battle?1:0))};
}

type Action = 'qualify'|'supply'|'rest'|'recover'|'ceremony'|'reunion';
export function personnel(s: Life,c: GameCatalog,id:string) {
  const { f,roster,qualified,active,lock }=briefing(s,c);
  const v=roster.find(o=>o.id===id);
  const actions: {kind:Action;title:string;detail:string;lock:string}[]=[];
  function add(kind:Action,title:string,detail:string,reason='') {
    actions.push({kind,title,detail,lock:lock || reason});
  }
  const annual=f.prepared===s.currentYear?'One preparation per year.':'';
  if (active && f.stage<3) {
    if (!qualified && v?.status==='ready') add('qualify','Field qualification',
      'Run a joint exercise with '+v.name+'. +10 trust, +5 merit and one intel.',annual);
    add('supply','Requisition supplies','Spend '+supplyPrice(s)+' cr for 3 fuel and 3 kits. Capacity 6 each.',
      annual || (s.credits<supplyPrice(s)?'Need '+supplyPrice(s)+' cr.':f.fuel===6 && f.kits===6?'Stores full.':''));
  }
  if (v && missing(v)) {
    const term=v.status==='captured'?'Negotiate an exchange':v.status==='deserted'?'Offer amnesty':'Open a back channel';
    add('recover',term,'Bring '+v.name+' home. '+(f.intel?'Use one intel.':s.currentYear>=v.readyYear?'Signal traced. No credits required.':'Spend 300 cr or wait a year to trace the signal.'),
      !f.intel && s.credits<300 && s.currentYear< v.readyYear ? 'Await the next transmission.' : '');
  }
  if (s.frontlines && (f.stress || v?.status==='ready' && (v.morale??70)<80) && v && v.status==='ready')
    add('rest','Stand down with '+v.name,'Clear combat stress. +25 morale and +10 trust for this officer.',annual);
  if (f.stage===3 && !f.citation)
    add('ceremony','Present the campaign ribbon','Recognize the squad. +'+(120+5*f.saved)+' cr/year when retired.');
  if (s.retirement && s.frontlines && !f.reunion)
    add('reunion','Hold the last roll call','Hear how your orders are remembered. +8 morale.',
      roster.some(missing)?'Resolve outstanding personnel cases first.':'');
  return actions;
}
export function act(s: Life,c: GameCatalog,id:string,kind:Action): Life {
  const choice=personnel(s,c,id).find(p=>p.kind===kind);
  if (!choice || choice.lock) return s;
  const ap=spendActionPoint(s,'frontlines');
  if (!ap.allowed) return s;
  let next=ap.state;
  const { f,roster,mc }=briefing(s,c);
  let body=choice.detail;
  if (['qualify','rest','supply'].includes(kind)) f.prepared=s.currentYear;
  if (kind==='supply') {
    f.fuel=within(f.fuel+3,6);
    f.kits=within(f.kits+3,6);
    next={...next,credits:s.credits-supplyPrice(s)};
  } else if (kind==='ceremony') {
    f.citation=f.place+' · Meridian ribbon';
    body=f.citation+' · '+f.saved+' passengers brought home in '+f.sorties+' deployments. '+choice.detail;
    if (s.retirement) next={...next,retirement:{...s.retirement,annualPension:s.retirement.annualPension+120+5*f.saved}};
  } else if (kind==='reunion') {
    const veteran=roster.filter(m=>m.status==='ready' && m.tours>0).sort((a,b)=>b.tours-a.tours)[0];
    const fallen=mc.kiaMemorials?.[0];
    f.reunion=(veteran?veteran.name+' reads from the log of '+f.place+'. ':'You read the log of '+f.place+'. ')+
      (f.saved?'“We still get letters from the '+f.saved+' people who made it out.”':'“We never stopped listening for that signal.”')+
      (fallen?' A place is set for '+fallen.name+'.':'');
    body=f.reunion;
    next={...next,stats:{...s.stats,morale:within(s.stats.morale+8)}};
  } else {
    const v=roster.find(o=>o.id===id)!;
    if (kind==='recover') {
      const cost=f.intel || s.currentYear>=v.readyYear ? 0 : 300;
      body=v.name+' returned after being '+v.status+' at '+v.lastPost+'. '+
        (f.intel?'One intel spent.':cost?'300 cr spent.':'The delayed signal reached the crew.');
      if (f.intel) f.intel--;
      next={...next,credits:s.credits-cost};
      v.status='ready';
      v.readyYear=s.currentYear;
      v.morale=55;
      if (mc.wingRecord?.[id as Wing]) mc.wingRecord[id as Wing]={...mc.wingRecord[id as Wing]!,readyYear:s.currentYear};
    } else if (kind==='qualify') {
      f.qualified=true;
      f.intel=within(f.intel+1,3);
      next={...next,promotionMerit:within((s.promotionMerit??0)+5)};
    } else {
      f.stress=0;
      v.morale=within((v.morale??70)+25);
    }
    v.trust=within(v.trust+10);
  }
  return append({...next,militaryCombat:{...mc,squadmates:roster}},f,choice.title,body);
}

export function settleFront(s:Life,next:Life,c:GameCatalog,b:Battle,plan:NonNullable<ReturnType<typeof checkedOrder>>,cost:number):Life {
  const f=stores(s,c);
  const won=b.outcome==='victory';
  const protectedCrew=b.objectiveId==='protect_squad';
  const mc=ensureMilitaryCombatState(next.militaryCombat);
  const roster=ensureMilitarySquadmates(next);
  const v=roster.find(o=>o.id===b.wing)!;
  const op=operations[f.stage];
  const title=op.name+' · '+(won?'Secured':b.outcome==='defeat'?'Defeat':'Withdrew');
  f.fuel-=plan.fuel;
  f.kits-=plan.kits;
  f.sorties++;
  f.intel=within(f.intel-(f.intel?1:0)+(b.objectiveId==='salvage_intel'?2:0)+(won && plan.order==='hold'?1:0),3);
  f.stress=within(f.stress+(won?-1:1),3);
  v.morale=within((v.morale??70)+(won?10:-25)+(protectedCrew?10:0));
  const detail=[f.place+' · '+plan.label+' with '+v.name+'.'];
  if (won) {
    f.stage++;
    f.saved+=plan.seats;
    detail.push(plan.seats+' passengers evacuated.',[
      'The light in the tower goes steady. Ships can hear the port again.',
      plan.order==='flank'?'All three scouts return with the map.':'A scout relays the tunnel map before the storm closes in.',
      'The last transport clears the bridge. The squad has earned a ceremony.',
    ][f.stage-1]);
  } else {
    detail.push('Objective lost. '+cost+' cr spent. The operation remains open.');
  }
  if (v.status==='kia') {
    const witness=roster.find(m=>m.id!==v.id && m.status==='ready');
    detail.push(v.name+' fell at '+f.place+'.'+(witness?' '+witness.name+' writes, “I still reach for the second headset.”':''));
  } else if (!won && !protectedCrew && v.morale<=20) {
    v.status=v.trust<40?'defected':'deserted';
    v.readyYear=s.currentYear+1;
    detail.push(v.name+' '+v.status+' after repeated losses. Trace the signal to bring them home.');
  } else if (b.outcome==='defeat' && !protectedCrew) {
    v.status='captured';
    detail.push(v.name+' was captured. Negotiate an exchange.');
  } else if (protectedCrew) {
    detail.push(v.name+' made it back'+(v.status==='wounded'?' wounded.':'.'));
  }
  if (plan.fleetCover && next.fleetCommand) {
    next={...next,fleetCommand:{...next.fleetCommand,readiness:Math.max(0,next.fleetCommand.readiness-10)}};
    detail.push('Fleet readiness −10.');
  }
  const result = append({...next,militaryCombat:{...mc,squadmates:roster}},f,title,detail.join(' '),true);
  return beginThread(result, 'command', title + ' · ' + detail[0], { subject: v.name, variant: won });
}
