import { prependChronicle } from './chronicle/entries';
import { isOutOfActions, spendActionPoint } from './actionPoints';
import { makeUniqueChronicleId } from './chronicleIds';
import { liveMarkets } from './regions';
import type { Decision } from './butterfly';
import type { CharacterState as Life, GameCatalog } from './types';

export const agents = [
  { name: 'Nera Venn', role: 'Dock clerk', gift: 'A second lead on every intercept.' },
  { name: 'Tov Rell', role: 'Fence', gift: 'Adds 450 cr to each illicit sale.' },
  { name: 'Iri Sol', role: 'Courier', gift: 'Smuggles a witness to safety for free.' },
];
const warrants = [
  ['Glass Finch', 'A relief pilot sold the same oxygen allotment to three wards.'],
  ['The Bellmaker', 'A freight inspector has been auctioning off seats on evacuation ships.'],
  ['Grey Kite', 'Someone is collecting the pensions of an entire missing convoy.'],
  ['Latch', 'A bonded warehouse is sending empty medicine crates to the outer settlements.'],
];
export const policies = {
  clinic: { label: 'Open night clinics', supply: 10, jobs: -3, cost: 3, voice: 'Medics reopen the night wards. The freight union loses a shift.' },
  docks: { label: 'Expand the docks', supply: -4, jobs: 12, cost: 2, voice: 'Apprentices line up for work. Grocers ration imported staples.' },
  audit: { label: 'Audit the port', supply: 3, jobs: 2, cost: 1, voice: 'The customs register goes public. Missing relief cargo turns up on the quay.' },
};
type Policy = keyof typeof policies;
type Place = { id: string; name: string; region: string };
type Seat = Place & {
  pledge: Policy; rival: string; boost: number; tactic?: 'debate' | 'files' | 'buy';
  remaining: number; budget: number; kept: boolean; order?: Policy;
  partner: Place; offer?: 'freight' | 'training'; deal?: 'freight' | 'training';
};
export type Affairs = {
  owner: string; year: number; crew: number[]; lost: number[]; intel: number; exposure: number;
  witness?: number; trust: number; hunts: number; sales: number; used: string[];
  seat?: Seat; last: string; verdict?: string;
};
const cap = (v: number, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, Math.round(v)));
const signed = (v: number) => v > 0 ? '+' + v : String(v);
const validPlace = (p: Place) => p && [p.id,p.name,p.region].every(v => typeof v === 'string' && v.length <= 128);
const integer = (v: number, max = 100) => Number.isInteger(v) && v >= 0 && v <= max;
export function readAffairs(a?: Affairs, owner?: string): Affairs | undefined {
  if (!a || a.owner !== owner || !Number.isSafeInteger(a.year) || !integer(a.trust) ||
      !integer(a.intel,6) || !integer(a.exposure,2) || !integer(a.hunts,100000) || !integer(a.sales,100000) ||
      !Array.isArray(a.crew) || !Array.isArray(a.lost) || !Array.isArray(a.used) || a.used.length > 16 ||
      !a.used.every(k => typeof k === 'string') || typeof a.last !== 'string' ||
      (a.verdict !== undefined && typeof a.verdict !== 'string')) return;
  const all = [...a.crew,...a.lost];
  if (!all.every(i => integer(i,2)) || all.length !== new Set(all).size ||
      (a.witness !== undefined && !a.crew.includes(a.witness)) ||
      (a.exposure === 2) !== (a.witness !== undefined)) return;
  if (a.used.some(k => !['trace','vote','job'].includes(k))) return;
  const t = a.seat;
  if (t !== undefined && (!validPlace(t) || !validPlace(t.partner) || typeof t.rival !== 'string' ||
      typeof t.pledge !== 'string' || !Object.hasOwn(policies,t.pledge) || !integer(t.remaining,3) || !integer(t.budget,9) ||
      !integer(t.boost,20) || typeof t.kept !== 'boolean' ||
      (t.order !== undefined && (typeof t.order !== 'string' || !Object.hasOwn(policies,t.order))) ||
      ![t.offer,t.deal].every(v => v === undefined || v === 'freight' || v === 'training') ||
      (t.tactic !== undefined && !['debate','files','buy'].includes(t.tactic)))) return;
  return a;
}

function report(s: Life, a: Affairs, title: string, body: string): Life {
  const id = makeUniqueChronicleId('affairs', s.currentYear, s.chronicle, s.age);
  const entry = { id, year:s.currentYear, age:s.age, title, body, type:'career' as const };
  return { ...s, affairs: { ...a, last:body }, chronicle:prependChronicle(entry, s.chronicle) };
}

// Local sentiment can spill into a concurrent career campaign or elected office.
function opinion(s: Life, a: Affairs, change: number, scandal = 0) {
  a.trust = cap(a.trust + change);
  const e = s.electionState;
  const race = e?.activeCampaign, office = e?.heldOffice;
  const planet = a.seat?.id ?? s.currentPlanetId;
  if (e) s.electionState = { ...e,
    activeCampaign: race && (race.planetId === planet || scandal) ? { ...race,
      playerPollPct:cap(race.playerPollPct + Math.trunc(change/2),1,99),
      scandalExposure:cap(race.scandalExposure + scandal) } : race ?? null,
    heldOffice: office && (office.planetId === planet || scandal) ?
      { ...office, approvalRating:cap(office.approvalRating + change) } : office ?? null };
}

export type Move = { id:string; title:string; hint:string; ap:number; cost:number; lock:string };
type Effect = (s: Life, a: Affairs) => string;
export function desk(s: Life, c: GameCatalog) {
  const a: Affairs = s.affairs && s.affairs.owner === s.id ? s.affairs : {
    owner:s.id, year:s.currentYear, crew:[], lost:[], intel:0, exposure:0, hunts:0, sales:0,
    trust:50, used:[], last:'',
  };
  const here = c.planets.find(x => x.id === s.currentPlanetId);
  const seat = a.seat;
  const place = seat ?? here;
  const region = liveMarkets(s,c).regions.find(r => r.name === place?.region);
  const moves: Move[] = [];
  const effects = new Map<string, Effect>();
  const ballots = new Map<string, Decision>();
  const gate = !s.alive ? 'This life has ended.' : s.prison ? 'Unavailable in custody.' :
    s.age < 18 ? 'Opens at age 18.' : '';
  function add(id:string, title:string, hint:string, effect:Effect,
    opt:{ap?:number; cost?:number; lock?:string; choice?:string} = {}) {
    const {ap=1,cost=0,choice} = opt;
    const lock = gate || opt.lock || (cost && s.credits < cost ? 'Need ' + cost + ' cr' :
      ap && isOutOfActions(s) ? 'Need 1 AP' : '');
    moves.push({id,title,hint,ap,cost,lock});
    effects.set(id,effect);
    if (choice) ballots.set(id,{kind:'Career',key:'affairs/'+s.currentYear+'/'+choice,title:choice,choice:title});
  }
  const used = (key:string) => a.used.includes(key);
  const has = (i:number) => a.crew.includes(i);
  const [target,crime] = warrants[(a.hunts + a.sales) % warrants.length];
  const guild = s.bountyGuild?.isMember;
  const reward = 950 + (guild ? 350 : 0) + (here?.crime_rate ?? 0)*5;
  const bonus = s.underworldCantina?.rackets.length ? 300 : 0;
  const sale = 1500 + (has(1) ? 450 : 0) + bonus;
  const leads = Math.min(6-a.intel,1 + Number(has(0)) + Number(!!s.espionage?.active && !s.espionage.compromised));
  function risk(b: Affairs) {
    if (++b.exposure === 2) {
      b.witness = b.crew[(b.hunts + b.sales) % b.crew.length];
      return ' A warrant names ' + agents[b.witness].name + '. Respond before next year.';
    }
    return ' One more operation exposes a source.';
  }
  if (a.witness !== undefined) {
    const i = a.witness, name = agents[i].name;
    const choice = 'A warrant for ' + name;
    function clear(b: Affairs) { delete b.witness; b.exposure = 0; }
    add('rescue','Arrange safe passage','Keep the crew. +5 trust, +6 heat.',(n,b) => {
      clear(b); opinion(n,b,5); n.galactic_heat += 6;
      return name+' boards the last ferry under your transponder. The crew stays together.';
    },{ap:0,cost:has(2) ? 0 : 850,choice});
    add('testify','Offer protection for testimony','Source retires. +12 trust, −12 heat. Lose all leads.',(n,b) => {
      clear(b); b.crew = b.crew.filter(k => k !== i); b.lost.push(i); b.intel = 0;
      opinion(n,b,12); n.galactic_heat -= 12;
      return name+' reads the ledger into the public record and leaves the network for good.';
    },{ap:0,choice});
    add('betray','Sell their identity','Lose the source. +2,400 cr, −20 trust, +15 scandal in an active race.',(n,b) => {
      clear(b); b.crew = b.crew.filter(k => k !== i); b.lost.push(i);
      opinion(n,b,-20,15); n.credits += 2400; n.politicalCorruption = cap((n.politicalCorruption ?? 0)+10);
      return 'A receipt bearing your seal leaks. '+name+' disappears. You pocket 2,400 cr.';
    },{ap:0,choice});
  } else {
    agents.forEach((person,i) => {
      if (has(i) || a.lost.includes(i)) return;
      add('hire'+i,'Recruit '+person.name,person.role+' · '+person.gift,(_,b) => {
        b.crew.push(i); return person.name+' joins the network. '+person.gift;
      },{cost:350 + 200*i});
    });
    if (a.crew.length) {
      if (!used('trace')) add('trace','Intercept the cargo ledger','+'+leads+' leads, +3 heat. Adds one exposure.',(n,b) => {
        b.intel += leads; b.used.push('trace'); n.galactic_heat += 3;
        return 'A second manifest puts '+target+' at '+(here?.name ?? s.currentPlanetId)+'.'+risk(b);
      },{lock:!leads ? 'Spend leads first' : ''});
      if (!used('trace')) {
        const fee = s.stats.intellect >= 60 ? 150 : 400;
        add('watch','Watch the freight exchange','+1 lead without exposure. Intellect 60 cuts the fee to 150 cr.',(_,b) => {
          b.intel++; b.used.push('trace');
          return 'A week on the public gallery reveals a false shipment. No contact names appear in the report.';
        },{cost:fee,lock:!leads ? 'Spend leads first' : ''});
      }
      if (a.exposure) add('quiet','Break contact','Clear exposure. −5 heat.',(n,b) => {
        b.exposure = 0; n.galactic_heat -= 5; return 'The crew changes frequencies. No one follows.';
      });
      if (!used('job')) {
        const choice = 'The warrant for '+target;
        const opts = {choice,lock:!a.intel ? 'Need 1 lead' : ''};
        add('hunt','Bring in '+target,'1 lead · +'+reward+' cr, +5 trust, −4 heat. Adds one exposure.',(n,b) => {
          b.hunts++; b.intel--; b.used.push('job'); n.credits += reward; n.galactic_heat -= 4;
          opinion(n,b,5);
          return target+' faces the families at the hearing. Bounty paid '+reward+' cr.'+risk(b);
        },opts);
        add('fence','Sell a false alibi','1 lead · +'+sale+' cr, −6 trust, +12 heat. Adds one exposure.',(n,b) => {
          b.sales++; b.intel--; b.used.push('job'); n.credits += sale; n.galactic_heat += 12;
          opinion(n,b,-6,4);
          return target+' slips the cordon. Your cut is '+sale+' cr.'+risk(b);
        },opts);
      }
    }
  }

  const need: Policy = (region?.supply ?? 50) < 45 ? 'clinic' : (region?.jobs ?? 50) < 50 ? 'docks' : 'audit';
  const platform = Object.keys(policies) as Policy[];
  const partners = c.planets.filter(p => p.region !== here?.region && p.id !== here?.id);
  const partner = partners[Math.abs(s.currentYear + (here?.crime_rate ?? 0)) % partners.length];
  const incumbent = s.electionState?.heldOffice;
  const backing = incumbent?.planetId === place?.id && incumbent ? Math.floor(incumbent.approvalRating/12) : 0;
  const standing = Math.trunc((a.trust-50)/3);
  const appeal = Math.min(9, Math.floor(s.stats.charisma / 10));
  const liability = Math.floor((s.galactic_heat + (s.politicalCorruption ?? 0))/6);
  const fit = seat?.pledge === need ? 6 : 0;
  const poll = cap(37 + standing + appeal + backing + fit + (seat?.boost ?? 0) - liability,5,95);
  const tally = 'Base 37 · trust '+signed(standing)+' · charisma +'+appeal+' · office +'+backing+
    ' · priority +'+fit+' · campaign +'+(seat?.boost ?? 0)+' · heat and corruption −'+liability;
  const port = (p: Place):Place => ({id:p.id,name:p.name,region:p.region});
  if (!seat && here && partner && !used('vote')) {
    for (const pledge of platform) {
      add('promise-'+pledge,policies[pledge].label,pledge === need ? 'Local priority · +6 points today' :
        'Pledge this for your first term.',(_,b) => {
        const rival = ['Kes Orra','Vin Pell','Ari Dune'][here.crime_rate % 3];
        b.seat = { ...port(here), pledge, rival, boost:0, remaining:0, kept:false, budget:0, partner:port(partner) };
        return 'You challenge '+rival+' for the planetary council on '+here.name+'. Vote before next year.';
      },{cost:250});
    }
  } else if (seat && !seat.remaining) {
    const choice = 'Campaign on '+seat.name;
    if (!seat.tactic) {
      add('debate','Face '+seat.rival,'+11 points at the port debate.',(_,b) => {
        b.seat!.boost=11; b.seat!.tactic='debate';
        return 'You answer the night shift’s questions live. The hall stays full until dawn.';
      },{choice});
      add('files','Publish the receipts','1 lead · +16 points. Protect your source.',(_,b) => {
        b.intel--; b.seat!.boost=16; b.seat!.tactic='files';
        return 'A redacted invoice links '+seat.rival+' to inflated landing fees.';
      },{choice,ap:0,lock:a.intel ? '' : 'Need 1 lead'});
      add('buy','Buy a syndicate endorsement','+20 points, +10 corruption and a public inquiry if elected.',(n,b) => {
        b.seat!.boost=20; b.seat!.tactic='buy'; n.politicalCorruption=cap((n.politicalCorruption ?? 0)+10);
        return 'The syndicate broadcasts your address on every frequency. A reporter asks who paid.';
      },{choice,ap:0,cost:900});
    }
    add('vote','Count the votes',poll > 50 ? 'Majority secured. Take office for three years.' :
      'You need over 50%. Counting now concedes this race.',(n,b) => {
      b.used.push('vote');
      const won = poll > 50;
      b.verdict = seat.name+' · '+poll+'% vs '+(100-poll)+'% · '+(won ? 'Elected' : seat.rival+' holds the seat');
      if (won) { b.seat!.remaining=3; b.seat!.budget=6; }
      else { opinion(n,b,-3); delete b.seat; }
      return b.verdict;
    },{ap:0});
  } else if (seat) {
    if (!seat.order) for (const order of platform) {
      const p = policies[order];
      add('order-'+order,p.label,p.cost+' budget · '+signed(p.supply)+' supply · '+signed(p.jobs)+' jobs'+
        (order === 'audit' ? ' · −8 heat' : ''),(_,b) => {
        b.seat!.order=order; b.seat!.budget-=p.cost;
        return seat.name+' funds “'+p.label+'”. Residents report back next year.';
      },{ap:0,lock:seat.budget < p.cost ? 'Budget too low' : '',choice:'Council vote on '+seat.name});
    }
    if (!seat.deal) {
      const ally = !!s.diplomaticSummitState?.activeTreaties.length;
      if (!seat.offer) {
        for (const offer of ['freight','training'] as const) add('talk-'+offer,
          offer === 'freight' ? 'Propose a relief corridor' : 'Offer an apprenticeship exchange',
          offer === 'freight' ? '+6 supply each year' : '+6 jobs each year',(_,b) => {
            b.seat!.offer = offer;
            return seat.partner.name+' asks for matching funds. Offer evidence of need or pay the delegation.';
          });
      } else {
        const pact = seat.offer;
        const price = ally ? 1 : 3;
        function sign(b: Affairs) {
          b.seat!.deal=pact; delete b.seat!.offer;
          return b.seat!.partner.name+' signs the '+(pact === 'freight' ? 'relief corridor' : 'apprenticeship exchange')+
            ' through the end of your term.';
        }
        const choice = 'Terms with '+seat.partner.name;
        add('match','Match their funding',price+' budget'+(ally ? ' · existing summit treaty discount' : ''),(_,b) => {
          b.seat!.budget-=price; return sign(b);
        },{choice,ap:0,lock:seat.budget < price ? 'Budget too low' : ''});
        add('counter','Prove the shortfall','Spend 1 lead to waive the match.',(_,b) => {
          b.intel--; return sign(b);
        },{choice,ap:0,lock:a.intel ? '' : 'Need 1 lead'});
        add('walk','Leave the talks','Keep the funds. A new proposal costs 1 AP.',(_,b) => {
          delete b.seat!.offer; return 'The delegates leave without a signature.';
        },{choice,ap:0});
      }
    }
  }
  function act(id:string) {
    const m = moves.find(x => x.id === id);
    if (!m || m.lock) return;
    const payment = m.ap ? spendActionPoint(s,'affairs:'+id) : {allowed:true,state:s};
    if (!payment.allowed) return;
    const n = { ...payment.state, credits:payment.state.credits-m.cost };
    const b = structuredClone(a);
    const story = effects.get(id)!(n,b);
    n.peakCredits = Math.max(n.peakCredits,n.credits);
    n.galactic_heat = cap(n.galactic_heat);
    return { state:report(n,b,m.title,story), choice:ballots.get(id) };
  }
  return { a, here, region, need, target, crime, poll, tally, moves, act, gate };
}

export function advanceAffairs(s:Life, c:GameCatalog):Life {
  if (!s.alive || !s.affairs || s.affairs.owner !== s.id || s.affairs.year >= s.currentYear) return s;
  const n = { ...s }, b = structuredClone(s.affairs);
  const year = b.year;
  b.year=s.currentYear; b.used=[];
  const t=b.seat;
  const news:string[] = [];
  if (b.witness !== undefined) {
    const i=b.witness;
    b.crew=b.crew.filter(k => k!==i); b.lost.push(i); b.intel=0; b.exposure=0; delete b.witness;
    opinion(n,b,-10,8); n.galactic_heat=cap(n.galactic_heat+10);
    news.push(agents[i].name+' was detained after your silence. All leads lost. +10 heat, −10 trust.');
  }
  if (t && !t.remaining) {
    news.push(t.rival+' ran unopposed after you missed the ballot on '+t.name+'.');
    delete b.seat;
  } else if (t) {
    const order=t.order && policies[t.order];
    const supply=(order?.supply ?? 0)+(t.deal === 'freight' ? 6 : 0);
    const jobs=(order?.jobs ?? 0)+(t.deal === 'training' ? 6 : 0);
    const winds=liveMarkets(s,c);
    let result='';
    n.winds={ ...winds, regions:winds.regions.map(r => {
      if (r.name !== t.region) return r;
      const goods=cap(r.supply+supply,5,95), work=cap(r.jobs+jobs,5,95);
      result=t.region+' supply '+signed(goods-r.supply)+', jobs '+signed(work-r.jobs)+'.';
      return { ...r, supply:goods, jobs:work, history:[...r.history.slice(0,-1),goods],
        details:r.details+' '+t.name+' council · '+result };
    }) };
    const delivered = !t.kept && t.pledge === t.order;
    t.kept ||= delivered;
    const broken = !t.kept && t.remaining === 1;
    const inquiry = t.tactic === 'buy' && t.remaining === 3;
    const change=(order ? 3 : -8)+(delivered ? 9 : 0)-(broken ? 18 : 0)-(inquiry ? 15 : 0);
    opinion(n,b,change,inquiry ? 12 : 0);
    if (t.order === 'audit') n.galactic_heat=cap(n.galactic_heat-8);
    news.push(t.name+' · '+(order?.voice ?? 'The council missed its budget vote.')+' '+result+
      (delivered ? ' Promise kept.' : broken ? ' Broken promise. Residents rally outside the hall.' : '')+
      (inquiry ? ' Reporters expose the syndicate payment.' : '')+' Trust '+signed(change)+'.');
    delete t.order;
    t.budget=Math.min(9,t.budget+2);
    if (!--t.remaining) { news.push('Term ended. The seat is open.'); delete b.seat; }
  }
  if (!news.length) return { ...n, affairs:b };
  const p=t ?? c.planets.find(x => x.id === s.currentPlanetId);
  const headline=t ? t.name+' council report' : 'Source taken into custody';
  const summary=news.join(' ');
  n.holoNetNews=[{ id:makeUniqueChronicleId('council',year,n.holoNetNews ?? []),year,eraId:s.eraId,
    category:t ? 'politics' as const : 'underworld' as const,bureau:'Port Dispatch',planetId:p?.id ?? s.currentPlanetId,
    planetName:p?.name ?? s.currentPlanetId,headline,summary },...(n.holoNetNews ?? [])].slice(0,60);
  return report(n,b,headline,summary);
}

export function affairsAlert(s:Life) {
  if (s.prison || !s.alive || !s.affairs) return;
  const { witness, seat } = s.affairs;
  if (witness !== undefined) return agents[witness].name+' is exposed. Open Shadows in Career.';
  if (seat && !seat.order) return seat.remaining ?
    'The council needs a budget. Open Ascendancy in Career.' : 'Count the votes in Ascendancy before polls close.';
}
