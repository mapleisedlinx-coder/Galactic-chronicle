import {activeFreightManifest,freightManifestId} from './freightManifest';
import {regionalCausesAt,regionalBlockade} from './regionalCauses';
import {lifeDecisionBusy} from './lifeAvailability';
import { prependChronicle } from './chronicle/entries';
import { spendActionPoint } from './actionPoints';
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
  const relief = 180 + (acePerkCount > 0 ? 40 : 0) + destinyTradeBonus;
  const blockade=regionalCausesAt(s,source.id).find(v=>v.blockade)??regionalCausesAt(s,dest.id).find(v=>v.blockade);
  const blocked =
    !s.alive || s.prison ? 'Unavailable while off duty.'
      : lifeDecisionBusy(s)||s.pendingProceduralEvent ? 'Resolve the pending decision first.'
      : w.manifest ? 'A shipment is already in transit.'
      : blockade||regionalBlockade(s,source.id)||regionalBlockade(s,dest.id) ? 'Freight route closed by an actual regional blockade'+(blockade?' · '+blockade.label:'')+'. Choose another destination or wait.'
      : s.age < 18 ? 'Freight work opens at age 18.'
      : s.actionsRemaining < 1 && !s.sandboxRules?.unlimitedActions ? 'You need 1 AP.'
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
    owner:s.id,route:s.timeline?.id??s.id,paidNow:pay,heldBasis:aid?0:q.cost-pay,
  };
  manifest.id=freightManifestId(s,manifest);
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
  if (!s.alive || !c.planets.length || s.winds?.year === s.currentYear || s.currentYear!==prev.currentYear+1||prev.id!==s.id||(prev.timeline?.id??prev.id)!==(s.timeline?.id??s.id)) return s;
  const old = liveMarkets(prev, c);
  if (!old.regions.length) return s;
  const {manifest:_,...prior}=old;
  const candidate=prev.id===s.id&&(prev.timeline?.id??prev.id)===(s.timeline?.id??s.id)?activeFreightManifest(prev,c):undefined;
  const m=candidate&&s.winds?.manifest?.id===candidate.id?candidate:undefined;
  const due=!!m&&m.year<s.currentYear;
  const held=!!m&&(regionalBlockade(s,m.from)||regionalBlockade(s,m.to));
  // Supply and docks are boosted only by an actual delivery, never a dispatch,
  // future manifest, unowned record or cargo still waiting at a closure.
  const delivered=!!m&&due&&!held;
  const winds:Winds={...prior,...tickRegions(s,c,delivered?{...prior,manifest:m}:prior),year:s.currentYear};
  const next={...s,winds};
  if(!m)return next;
  if(!due||held){
    const where=regionalBlockade(s,m.to)?m.to:m.from;
    const cause=held?regionalCausesAt(s,where).find(v=>v.blockade):undefined;
    const causeId=cause?.id??(held?'blockade/'+where+'/'+s.eraId:undefined);
    winds.manifest=held?{...m,heldCauseId:causeId,heldPlanetId:where,heldSinceYear:m.heldCauseId===causeId&&m.heldPlanetId===where?m.heldSinceYear:s.currentYear}:m;
    if(held&&(m.heldCauseId!==causeId||m.heldPlanetId!==where)){
      const title='Freight held · '+(c.planets.find(p=>p.id===where)?.name??where);
      const text='Actual blockade '+(cause?.label??'closed the route')+'. The paid shipment remains in transit. No new fee, payout, completed delivery, or regional supply credit this year.';
      winds.reports=[{year:s.currentYear,title,text,causeId,planetId:where,action:'held' as const,amount:0,owner:s.id,route:s.timeline?.id??s.id,shipmentId:m.id},...old.reports].slice(0,8);
      next.chronicle=entry(s,title,text);
    }
    return next;
  }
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
  winds.reports = [{ year: s.currentYear, title, text, ...(m.heldCauseId?{causeId:m.heldCauseId}:{}), planetId:m.heldPlanetId??m.to,action:'delivered' as const, amount:paid,owner:s.id,route:s.timeline?.id??s.id,shipmentId:m.id,delivery:{dispatchYear:m.year,from:m.from,to:m.to,item:m.item,mode:m.mode,cost:m.cost,paidNow:m.paidNow!,heldBasis:m.heldBasis!,gross:paid,margin:net} }, ...old.reports].slice(0, 8);
  next.chronicle = entry(s, title, text);
  if (s.world) {
    next.world = { ...s.world, news: [...s.world.news] };
    addNews(next.world, s.currentYear, title + ' · ' + text);
  }
  return next;
}
