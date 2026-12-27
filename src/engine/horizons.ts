import { prependChronicle } from './chronicle/entries';
import type { CharacterState as Life,GameCatalog } from './types';
import { fieldRank, landmark, underBlockade, type Horizons, type Page } from './horizonAtlas';
import { mailLocked } from './letters';
import { getPlanetaryLivingAlmanac } from './dailyLife';
import { getEffectivePlanetController } from './governance/timeline';
import { ensureWorldStoryState, resolveFactionDisplayName } from './worldStoryEngine';
import { localShift, shifts } from './pulseModel';
import { checkSurfaceDistrictAccess } from './ageAndRoleGates';
import { spendActionPoint } from './actionPoints';
import { makeUniqueChronicleId } from './chronicleIds';
import { hash } from './livingWorld';

export type FieldAction='work'|'meet'|'survey'|'public'|'sold';
export interface Ticket { planet:string; year:number; action:FieldAction }
const clamp=(n:number,min=0,max=100)=>Math.max(min,Math.min(max,n));

export function fieldGuide(s:Life,c:GameCatalog) {
  const id=s.currentPlanetId;
  const planet=c.planets.find(v=>v.id===id);
  const site=landmark(id);
  if(!site || !planet) return;
  const year=s.currentYear;
  const page:Page=s.horizons?.pages[id]??{};
  const town=getPlanetaryLivingAlmanac(s,c);
  const controller=getEffectivePlanetController(s,id,c);
  const government=resolveFactionDisplayName(controller,c);
  const shift=localShift(s);
  const blockade=underBlockade(s);
  const festival=town.activeFestival?.name;
  const danger=blockade || town.curfewLevel==='martial';
  const weather=hash(id+':'+year+':weather')%19;
  const rank=fieldRank(s.horizons);
  const guided=page.guide!=null;
  const retry=page.attempt!=null && page.found==null;
  const chance=guided || retry ? 100 : clamp(80+rank.surveyBonus-Math.round(planet.crime_rate/3)-weather+
    Math.floor(s.stats.intellect/4)-(danger?16:0),30,95);
  const standing=ensureWorldStoryState(s,c).worldRecords[id]?.standing??0;
  const wages=Math.round((180+planet.cost_of_living/9+planet.crime_rate*1.5)*
    (blockade?1.35:1+(shift?shifts[shift].pay:0)/100)*(page.choice==='public'?1.2:1)*(1+rank.payBonus/100));
  const bid=Math.round(420+planet.cost_of_living*.35+(planet.force_nexus?200:0));
  const gate=checkSurfaceDistrictAccess(s.age);
  const hold=!gate.allowed ? gate.reason : mailLocked(s,16) || s.frontier?.pendingTransit ?
    'Resolve active decisions, travel or detention first.' :
    !s.sandboxRules?.unlimitedActions && s.actionsRemaining<1 ? 'One action point required.' : '';
  const options:{ticket:Ticket;title:string;story:string;credits:number;morale:number;standing:number;lock:string}[]=[];
  function offer(action:FieldAction,title:string,story:string,credits:number,morale:number,rep:number,reason=''){
    options.push({ticket:{action,planet:id,year},title,story,credits,
      morale:clamp(s.stats.morale+morale)-s.stats.morale,standing:clamp(standing+rep,-100)-standing,
      lock:hold || reason || (credits<0 && s.credits< -credits?'Need '+(-credits-s.credits)+' more credits.':'')});
  }
  if(page.found==null){
    offer('survey',guided?'Follow your guide':retry?'Follow the marked route':'Scout the site',
      chance===100?'The route is marked. You can recover the discovery safely.':
        'A failed crossing costs 4 morale and marks a safe route for next year.',0,5,3,
      page.attempt===year?'Return next year for the safe crossing.':'');
  }else if(!page.choice){
    const wait=page.found>=year?'Return here in a later year.':'';
    offer('public','Give it to the community','Local rent discount increases by up to 15 percentage points. Future shifts here pay 20% more.',0,6,14,wait);
    offer('sold','Sell to a collector','Take a one-time payment. The piece leaves the district and locals remember the sale.',bid,-2,-8,wait);
  }
  offer('meet',festival?'Join '+festival:'Meet the neighbors',site.custom+
    (!guided && page.found==null?' A local will guide your survey safely.':''),festival?0:-rank.guideFee,festival?10:6,festival?7:4,
    page.guide===year?'Already visited this year.':'');
  offer('work',blockade?'Unload relief supplies':site.job,
    blockade?'Deliveries are down. The port pays a 35% premium to get supplies into local homes.':
      'Work a shift at '+site.place+'. Pay follows local prices, risk and demand.',
    wages,blockade?-4:-2,blockade?6:2,page.shift===year?'Shift completed this year.':'');
  return {planet,site,town,controller,government,shift,blockade,festival,page,chance,standing,options};
}

export function explore(s:Life,c:GameCatalog,ticket:Ticket,rng:()=>number=Math.random):Life {
  if(ticket.planet!==s.currentPlanetId || ticket.year!==s.currentYear) return s;
  const guide=fieldGuide(s,c);
  const offer=guide?.options.find(v=>v.ticket.action===ticket.action);
  if(!guide || !offer || offer.lock) return s;
  const {planet,site,controller,chance}=guide;
  const {action,year}=ticket;
  const ap=spendActionPoint(s,'horizons_'+action);
  if(!ap.allowed) return s;
  const h:Horizons=s.horizons??{pages:{},inherited:[],log:[]};
  const page={...guide.page};
  let {morale,standing,credits}=offer;
  let story=offer.story;
  if(action==='survey'){
    page.attempt=year;
    if(chance<100 && rng()*100>=chance){
      morale=-Math.min(4,s.stats.morale);
      standing=0;
      story='You turn back after '+site.hazard+'. Your notes mark a safe crossing for next year.';
    }else{
      page.found=year;
      story='You found the '+site.find+'. '+site.clue+' Return in a later year to decide its fate.';
    }
  }else if(action==='meet'){
    page.guide=year;
    story=site.custom+' '+guide.town.streetSight;
  }else if(action==='work'){
    page.shift=year;
    story=guide.blockade?'A clinic reopens as the last crate comes off your cart.':'You finish the shift at '+site.place+'. '+guide.town.weather+'.';
  }else{
    page.choice=action;
    page.settled=year;
    story=action==='public'?site.ending:'The collector seals the '+site.find+' in a private vault. The local exhibit keeps an empty stand.';
  }
  const ws=ensureWorldStoryState(s,c);
  const local=ws.worldRecords[planet.id];
  const worldStory={...ws,worldRecords:{...ws.worldRecords,[planet.id]:{...local,
    standing:guide.standing+standing,lastSeenControllerId:controller,lastVisitYear:year}}};
  const signed=(v:number)=>v>0?'+'+v:String(v);
  const report={planet:planet.id,year,title:planet.name+' · '+offer.title,
    body:story+' '+signed(credits)+' cr · '+signed(morale)+' morale · '+signed(standing)+' standing'};
  const entry={...report,type:'life' as const,age:s.age,id:makeUniqueChronicleId('horizons',year,s.chronicle,s.age)};
  return {...ap.state,worldStory,credits:s.credits+credits,peakCredits:Math.max(s.peakCredits??0,s.credits+credits),
    stats:{...ap.state.stats,morale:s.stats.morale+morale},
    horizons:{pages:{...h.pages,[planet.id]:page},inherited:h.inherited,log:[report,...h.log].slice(0,36)},
    chronicle:prependChronicle(entry, s.chronicle)};
}
