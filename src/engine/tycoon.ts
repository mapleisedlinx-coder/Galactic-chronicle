import type { Board, Branch } from './companies';
import type { Company, World } from './livingWorld';
import type { CharacterState as Life } from './types';
import { underBlockade } from './horizonAtlas';
import catalog from '../data/galactic_commodities.json';

// A crate retains its acquisition price, even when moved out of a personal hold.
export type Dispatch = { to: string; mode: 'trade' | 'relief' };
export interface Yard {
  lots: number[];
  buildings: Building[];
  dispatch?: Dispatch;
}
export type Delivery = { region: string; mode: Dispatch['mode'] };
export const plans = {
  depot: { name: 'Freight depot', cost: 1800, effect: 'Store 3 crates and save 10% on supplier orders.' },
  works: { name: 'Assembly hall', cost: 2900, effect: 'Add 400 cr to each commercial shipment.' },
  homes: { name: 'Worker housing', cost: 2400, effect: 'Earn 220 cr in rent per working year. Halve the risk of a strike.' },
};
export type Building = keyof typeof plans;
export const buildings = Object.keys(plans) as Building[];
const steel = 'doonium_plates', gas = 'tibanna_gas', medicine = 'bacta_vials';
const inputs = [steel, medicine, steel, gas, gas, steel, steel, gas, medicine];
const stories = [
  'The ferry crew patches a hull and reopens the island crossing.',
  'The hotel kitchen becomes a clinic for stranded travelers.',
  'Repair crews get the last municipal water droid back on its feet.',
  'A rescue crew powers the lifts and brings the night shift home.',
  'A shuttered cinema opens its doors as an overnight shelter.',
  'The credit union reopens its public vault to the market vendors.',
  'Haulers repair a buckled bridge before the morning convoy arrives.',
  'Pit crews keep the emergency generators running through the night.',
  'The newsroom turns its loading bay into a first-aid station.',
];
export const inputFor = (kind: number) => catalog.commodities.find(v => v.id === (inputs[kind] ?? steel))!;
export const capacity = (b: Board) => b.yard?.buildings.includes('depot') ? 3 : 1;
export const propertyValue = (b: Board) =>
  b.yard?.buildings.reduce((sum, key) => sum + plans[key].cost, 0) ?? 0;

export function restoreYard(b: Board): Yard | undefined {
  const y = b.yard;
  if (!y || !Array.isArray(y.buildings) || y.buildings.length > buildings.length ||
      new Set(y.buildings).size !== y.buildings.length || !y.buildings.every(k => buildings.includes(k)) ||
      !Array.isArray(y.lots) || y.lots.length > capacity(b) ||
      !y.lots.every(n => Number.isSafeInteger(n) && n >= 100 && n <= 20000)) return;
  const d = y.dispatch;
  const clean: Yard = { buildings: [...y.buildings], lots: [...y.lots] };
  if (d && y.lots.length && (d.mode === 'trade' || d.mode === 'relief') &&
      [b.hq, ...b.branches].some(p => p.id === d.to))
    clean.dispatch = { mode: d.mode, to: d.to };
  return clean;
}

export function supplyRisk(s: Life | undefined, w: World, port: Branch) {
  const supply = s?.winds?.regions.find(r => r.name === port.region)?.supply ?? 50;
  const reason = s && underBlockade(s, port.id) ? 'Blockade'
    : supply < 28 ? 'Regional shortage'
    : w.climate === 1 ? 'Fuel shortage'
    : w.climate === 2 ? 'Trade embargo' : '';
  return { supply, reason };
}

export function syndicateSupplyShield(s: Life | undefined): {
  controlledLanes: number;
  monopolyLanes: number;
  shieldPct: number;
  arbitrageBonus: number;
} {
  const net = s?.underworldNetwork;
  const controlledLanes = net?.routesControlledCount ?? 0;
  const monopolyLanes = net?.monopolyCount ?? 0;
  return {
    controlledLanes,
    monopolyLanes,
    shieldPct: Math.min(55, controlledLanes * 15 + monopolyLanes * 10),
    arbitrageBonus: controlledLanes * 80 + monopolyLanes * 60,
  };
}

// Quote each destination from its own inventory. The player's location never sets the price.
export function routeQuote(s: Life | undefined, w: World, f: Company, b: Board, port: Branch) {
  const { supply, reason } = supplyRisk(s, w, port);
  const base = inputFor(f.kind).basePrice;
  const demand = 1 + (50 - supply) / 125 + (reason ? 0.22 : 0);
  const { arbitrageBonus } = syndicateSupplyShield(s);
  const production = 220 + f.product * 70 + (b.yard?.buildings.includes('works') ? 400 : 0);
  const trade = Math.round(base * demand) + production + (port.id === b.hq.id ? 0 : 240) + arbitrageBonus;
  const relief = Math.round(base * (b.chief === 2 ? 1 : 0.8));
  return { supply, reason, trade, relief };
}

// This same plan is used for the forecast, the deposit and the receipt.
export function operations(s: Life | undefined, w: World, f: Company, sales: number,recognizedDemandLoss=0) {
  const b = f.board;
  const idle = { rent: 0, freight: 0, disruption: 0, used: 0, message: '',
    delivery: undefined as Delivery | undefined };
  if (!b || b.losses >= 2 || f.crisis) return idle;
  const yard = b.yard;
  const lot = yard?.lots[0];
  const plan = yard?.dispatch;
  const port = plan && [b.hq, ...b.branches].find(p => p.id === plan.to);
  const { reason } = supplyRisk(s, w, b.hq);
  const rent = yard?.buildings.includes('homes') ? 220 : 0;
  const reserve = yard?.lots[port ? 1 : 0];
  const covered = reserve != null && !!reason;
  const rawDisruption = reason && !covered ? Math.max(0,Math.round((sales+recognizedDemandLoss) * 0.6) + 180-recognizedDemandLoss) : 0;
  const { shieldPct } = syndicateSupplyShield(s);
  const disruption = rawDisruption > 0
    ? Math.max(0, Math.round(rawDisruption * (1 - shieldPct / 100)))
    : 0;
  const result = { ...idle, rent, disruption };
  if (disruption) {
    result.message = reason + ' at ' + b.hq.name + ' cost ' + disruption + ' cr' +
      (shieldPct > 0 ? ' (Syndicate lanes shielded ' + shieldPct + '%). ' : '. ');
  }
  if (lot == null || (!port && !covered)) return result;
  result.used = Number(covered) + Number(!!port);
  if (port && plan) {
    const quote = routeQuote(s, w, f, b, port);
    result.freight = quote[plan.mode];
    result.delivery = { region: port.region, mode: plan.mode };
    result.message += port.name + (plan.mode === 'relief' ? ' · ' + stories[f.kind] : ' accepted the shipment.');
    result.message += ' Received ' + result.freight + ' cr for a crate bought at ' + lot + ' cr. ';
  }
  if (covered) {
    const payment = inputFor(f.kind).basePrice;
    result.freight += payment;
    result.message += reason + ' · Reserve stock kept ' + b.hq.name + ' running. Received ' +
      payment + ' cr for a crate bought at ' + reserve + ' cr.';
  }
  return result;
}
