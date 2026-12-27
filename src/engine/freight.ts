import { prependChronicle } from './chronicle/entries';
import { spendActionPoint } from './actionPoints';
import { settleBacta, choices, type Choice, type Order } from './bacta';
import { getCloseTieBactaAssist } from './closeTies';
import { getEffectivePlanetController } from './governance/timeline';
import { benefit } from './lastLight';
import { getDestinyBonuses } from './destinies';
import { earned, markObjective } from './legendStories';
import type { CharacterState as Life, GameCatalog } from './types';
import { liveMarkets, tickRegions, type FreightMode, type Shipment, type Winds } from './regions';
import { getGalacticMarketQuotes, ensureGalacticMarketPortfolio } from './galacticMarket';
import { makeUniqueChronicleId } from './chronicleIds';
import { addNews } from './livingWorld';
import modulesLore from '../data/galactic_modules_lore.json';

export const loads = ['bacta_vials', 'doonium_plates', 'coaxium_hyperfuel', 'aurodium_bullion'];
export const names: Record<FreightMode, string> = modulesLore.tradeWinds.modes as Record<FreightMode, string>;
export const commodityLabels: Record<string, string> = modulesLore.tradeWinds.commodityLabels;
export const credits = (n: number) => n.toLocaleString() + ' cr';
export const signed = (n: number) => (n > 0 ? '+' : '') + credits(n);

export function quote(s: Life, c: GameCatalog, to: string, item: string) {
  const w = liveMarkets(s, c),
    region = w.regions.find((r) => r.port === to);
  const source = c.planets.find((p) => p.id === s.currentPlanetId),
    dest = c.planets.find((p) => p.id === to);
  if (!region || !source || !dest || source.region === dest.region || !loads.includes(item)) return;
  const here = getGalacticMarketQuotes(s, c).find((q) => q.def.id === item);
  const there = getGalacticMarketQuotes({ ...s, currentPlanetId: dest.id }, c).find(
    (q) => q.def.id === item,
  );
  if (!here || !there || here.def.illegal) return;
  const distance = Math.hypot(
    (source.mapX ?? 0) - (dest.mapX ?? 0),
    (source.mapY ?? 0) - (dest.mapY ?? 0),
  );
  const hasShip = s.ownedStarshipIds.length > 0;
  const acePerkCount = (s.combatProgression?.equippedPerkIds ?? []).length;
  const shipMult = hasShip ? 0.7 : 1;
  const aceFeeMult = acePerkCount > 0 ? Math.max(0.8, 1 - Math.min(2, acePerkCount) * 0.1) : 1;
  const minimum = acePerkCount > 0 ? 60 : 75;
  const standardFee = Math.max(
    minimum,
    Math.round((160 + distance * 0.5 - region.docks * 30) * shipMult * aceFeeMult),
  );
  const aceBonusPct = Math.min(16, acePerkCount * 8);
  // A family ferry lowers the player's cost without reducing the guild's payout.
  const fee = earned(s, 'route') ? Math.max(minimum, standardFee - 60) : standardFee;
  const held = here.ownedUnits > 0;
  const basis = held ? here.avgCostBasis : here.unitPrice;
  const cost = fee + basis;
  const paidNow = held ? fee : cost;
  const destinyTradeBonus = getDestinyBonuses(s).tradeReliefBonus;
  const baseFixed = here.unitPrice + standardFee + 250 + Math.max(0, 55 - region.supply) * 12;
  const fixed =
    (aceBonusPct > 0 ? Math.round(baseFixed * (1 + aceBonusPct / 100)) : baseFixed) +
    destinyTradeBonus;
  const open = aceBonusPct > 0 ? Math.round(there.unitPrice * (1 + aceBonusPct / 100)) : there.unitPrice;
  const relief = 180 + (benefit(s, 0) ? 80 : 0) + (acePerkCount > 0 ? 40 : 0) + destinyTradeBonus;
  const blocked =
    !s.alive || s.prison
      ? 'Unavailable while off duty.'
      : s.pendingEventId ||
          s.pendingTransitionId ||
          s.pendingCareerMilestoneId ||
          s.pendingPromotionOffer ||
          s.electionState?.pendingResolution ||
          s.worldStory?.pendingArrival
        ? 'Resolve the pending decision first.'
        : w.manifest
          ? 'A shipment is already in transit.'
          : s.age < 18
            ? 'Freight work opens at age 18.'
            : s.actionsRemaining < 1 && !s.sandboxRules?.unlimitedActions
              ? 'You need 1 AP.'
              : '';
  return {
    here,
    source,
    dest,
    region,
    fee,
    ferrySavings: standardFee - fee,
    held,
    cost,
    paidNow,
    fixed,
    open,
    relief,
    blocked,
    hasShip,
    acePerkCount,
    aceBonusPct,
  };
}
function entry(s: Life, title: string, body: string) {
  return prependChronicle({
      id: makeUniqueChronicleId('freight', s.currentYear, s.chronicle, s.age),
      age: s.age,
      year: s.currentYear,
      title,
      body,
      type: 'career' as const,
    }, s.chronicle);
}
export function dispatch(s: Life, c: GameCatalog, to: string, item: string, mode: FreightMode): Life {
  const q = quote(s, c, to, item);
  if (!q || q.blocked || !['fixed', 'open', 'relief'].includes(mode)) return s;
  const aid = mode === 'relief',
    pay = aid ? 0 : q.paidNow;
  if (pay > s.credits && pay > 0) return s;
  const w = liveMarkets(s, c);
  const manifest: Shipment = {
    from: q.source.id,
    to,
    item,
    mode,
    cost: aid ? 0 : q.cost,
    quote: q[mode],
    year: s.currentYear,
  };
  const ap = spendActionPoint(s, `freight:dispatch:${mode}`);
  if (!ap.allowed) return s;
  const next: Life = {
    ...ap.state,
    credits: s.credits - pay,
    winds: { ...w, manifest },
  };
  if (!aid && q.held) {
    const portfolio = ensureGalacticMarketPortfolio(s);
    if (--portfolio.cargo[item].units === 0) delete portfolio.cargo[item];
    next.galacticMarket = { ...portfolio, lastTradeYear: s.currentYear };
  }
  next.chronicle = entry(
    s,
    names[mode] + ' · ' + q.dest.name,
    aid
      ? 'The guild supplied the cargo. You arranged the relief convoy.'
      : `${q.here.def.name} shipped from ${q.source.name}. Paid ${credits(pay)}${q.held ? ' and loaded one owned crate' : ''}. Due next year.`,
  );
  return aid?markObjective(next,'route'):next;
}
export function advanceWinds(prev: Life, s: Life, c: GameCatalog): Life {
  if (!s.alive || !c.planets.length || s.winds?.year === s.currentYear) return s;
  const old = liveMarkets(prev, c);
  if (!old.regions.length) return s;
  const { manifest: m, ...prior } = old;
  const winds: Winds = { ...prior, ...tickRegions(s, c, old), year: s.currentYear };
  const next = { ...s, winds };
  if (!m || m.year >= s.currentYear) return next;
  const order=m.bacta;
  if (order && s.winds?.archive?.some(v=>v.id===order.id)) return s;
  const r = winds.regions.find((v) => v.port === m.to);
  const port = c.planets.find((p) => p.id === m.to);
  const price = getGalacticMarketQuotes({ ...next, currentPlanetId: m.to }, c).find(
    (q) => q.def.id === m.item,
  );
  const aceBonusPct = Math.min(16, (s.combatProgression?.equippedPerkIds ?? []).length * 8);
  const liveOpenPrice = price?.unitPrice ?? m.quote;
  const paid =
    m.mode === 'open'
      ? aceBonusPct > 0
        ? Math.round(liveOpenPrice * (1 + aceBonusPct / 100))
        : liveOpenPrice
      : m.quote;
  const net = paid - m.cost,
    aid = m.mode === 'relief';
  next.credits += paid;
  next.peakCredits = Math.max(s.peakCredits, next.credits);
  if (aid) next.stats = { ...s.stats, morale: Math.min(100, s.stats.morale + 6) };
  if (!aid) {
    const portfolio = ensureGalacticMarketPortfolio(s);
    next.galacticMarket = {
      ...portfolio,
      tradesCompleted: portfolio.tradesCompleted + 1,
      totalProfitEarned: portfolio.totalProfitEarned + net,
      lastTradeYear: s.currentYear,
    };
  }
  winds.net += net;
  winds.completed++;
  const title = `${names[m.mode]} · ${port?.name ?? m.to}`;
  const text = `Received ${credits(paid)} · Net ${signed(net)}. ${aid ? 'Families received emergency supplies.' : price?.def.name + ' arrived.'} ${r ? r.name + ' supply ' + r.supply + '/100 · Docks ' + r.docks + '/4.' : ''}`;
  winds.reports = [{ year: s.currentYear, title, text }, ...old.reports].slice(0, 8);
  next.chronicle = entry(s, title, text);
  if (s.world) {
    next.world = { ...s.world, news: [...s.world.news] };
    addNews(next.world, s.currentYear, title + ' · ' + text);
  }
  return order ? settleBacta(next,c,order,m.year) : next;
}

// The clinic is not necessarily the regional freight terminal.
export function findBacta(s:Life,c:GameCatalog,only?:string) {
  const w=liveMarkets(s,c);
  if (w.manifest || s.age<18 || !s.alive || s.prison) return;
  for(const crisis of s.galacticState?.activeCrises ?? []) {
    if ((only && only!==crisis.id) || crisis.templateId!=='hyperlane_blockade' || crisis.eraId!==s.eraId ||
      w.declined?.includes(crisis.id) || w.archive?.some(v=>v.crisis===crisis.id)) continue;
    for(const world of crisis.worldsAtStake){
      const clinic=c.planets.find(p=>p.id===world.planetId);
      if(!clinic) continue;
      const hub=w.regions.find(r=>r.name===clinic.region);
      if(!hub) continue;
      const q=quote(s,c,hub.port,'bacta_vials');
      if(!q || q.blocked || q.dest.region!==clinic.region) continue;
      const issuer = getEffectivePlanetController(s,clinic.id,c);
      const tieAssist = getCloseTieBactaAssist(s);
      const baseFee=s.lastLight?.ledger==='wipe' ? 0 : 100;
      const fee=tieAssist ? Math.max(0, baseFee - tieAssist.feeDiscount) : baseFee;
      const heatCost=tieAssist ? Math.max(2, 8 - tieAssist.heatDiscount) : 8;
      const reliefPayout=tieAssist ? q.relief + tieAssist.payoutBonus : q.relief;
      const locked = {
        sign:'',
        scrub:fee>0 && s.credits<fee ? 'Need '+credits(fee-s.credits)+' more.' : '',
        broadcast:s.sandboxRules?.history==='fixed' ? 'Canon Lock is active.' :
          crisis.playerStanceTakenThisYear===s.currentYear ? 'Intervention already spent this year.' : '',
      };
      return {crisis,clinic,issuer,fee,heatCost,reliefPayout,tieAssist,q,locked,id:crisis.id+'/'+clinic.id};
    }
  }
}
export type Offer = NonNullable<ReturnType<typeof findBacta>>;
export function sendBacta(s:Life,c:GameCatalog,shown:Offer,choice:Choice|'decline'): Life {
  const a=findBacta(s,c,shown.crisis.id);
  if (!a || a.id!==shown.id || a.q.dest.id!==shown.q.dest.id || a.q.source.id!==shown.q.source.id ||
    a.issuer!==shown.issuer || a.fee!==shown.fee || a.reliefPayout!==shown.reliefPayout || a.heatCost!==shown.heatCost) return s;
  if(choice==='decline'){
    const w=liveMarkets(s,c);
    return {...s,winds:{...w,declined:[a.crisis.id,...(w.declined??[])].slice(0,32)}};
  }
  if(!Object.hasOwn(choices,choice) || a.locked[choice]) return s;
  const next=dispatch(s,c,a.q.dest.id,'bacta_vials','relief');
  if(next===s || !next.winds?.manifest) return s;
  const cost=choice==='scrub'?a.fee:0;
  const bacta:Order={id:a.id,crisis:a.crisis.id,clinic:a.clinic.id,issuer:a.issuer,era:s.eraId,
    choice,port:a.q.dest.id,payout:a.reliefPayout,ledger:s.lastLight?.ledger,
    ...(a.tieAssist ? { tieAssistName: a.tieAssist.contactName } : {})};
  const g=s.galacticState!;
  const assistNote = a.tieAssist ? ` Assisted by ${a.tieAssist.contactName}.` : '';
  return {...next,credits:next.credits-cost,
    galactic_heat:choice==='broadcast'?Math.min(100,s.galactic_heat+a.heatCost):s.galactic_heat,
    galacticState:choice==='broadcast'?{...g,activeCrises:g.activeCrises!.map(v=>v.id!==a.crisis.id?v:
      {...v,playerStanceTakenThisYear:s.currentYear,playerInterventionCount:v.playerInterventionCount+1})}:g,
    winds:{...next.winds,manifest:{...next.winds.manifest,cost,quote:a.reliefPayout,bacta}},
    chronicle:entry(s,'The Bacta Line · '+a.clinic.name,choices[choice]+'. Via '+a.q.dest.name+' · '+credits(cost)+' paid · '+credits(a.reliefPayout)+' due next year.'+assistNote)};
}
