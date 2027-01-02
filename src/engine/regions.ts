import { activeRegionalCause, regionalBaselineCause, regionalRoutePressure } from './regionalCauses';
import { resolvePlanetFactionController } from './galacticCrises';
import type { CharacterState as Life, GameCatalog, PlanetData } from './types';
import { getWarAndDiplomacyEconomyModifiers } from './economyModifiers';
import { settlementEconomy } from './settlements/model';
import modulesLore from '../data/galactic_modules_lore.json';

export type Region = {
  name: string;
  port: string;
  supply: number;
  jobs: number;
  docks: number;
  event: string;
  details: string;
  history: number[];
};
export type FreightMode = 'relief' | 'fixed' | 'open';
export type Shipment = {
  from: string;
  to: string;
  item: string;
  mode: FreightMode;
  cost: number;
  quote: number;
  year: number;
  owner?:string;route?:string;id?:string;paidNow?:number;heldBasis?:number;heldCauseId?:string;heldPlanetId?:string;heldSinceYear?:number;
};
/** Structured actual delivery cash and cost basis; legacy narrative-only reports are not new evidence. */
export interface FreightDeliveryReceipt {dispatchYear:number;from:string;to:string;item:string;mode:FreightMode;cost:number;paidNow:number;heldBasis:number;gross:number;margin:number}
export interface Winds {
  year: number;
  regions: Region[];
  lane: string;
  manifest?: Shipment;
  completed: number;
  net: number;
  reports: { year:number;title:string;text:string;causeId?:string;action?:'held'|'delivered'|'returned';amount?:number;owner?:string;route?:string;shipmentId?:string;planetId?:string;delivery?:FreightDeliveryReceipt }[];
}
const limit = (n: number, min: number, max: number) => Math.max(min, Math.min(max, Math.round(n)));
// Use independent rolls so opening the economic map never consumes a life-event roll.
function roll(key: string) {
  let x = 2166136261;
  for (const c of key) x = Math.imul(x ^ c.charCodeAt(0), 16777619);
  return x >>> 0;
}
export const seedKey = (s: Life) => s.world?.seed ?? s.id;
export function opening(s: Life, c: GameCatalog, fresh = false): Winds {
  const hubs = new Map<string, PlanetData>();
  for (const p of c.planets) if (p.region && !hubs.has(p.region)) hubs.set(p.region, p);
  const regions = [...hubs.values()].map((p) => {
    const n = roll(seedKey(s) + '/' + p.region + '/' + s.currentYear);
    const supply = !fresh || s.sandboxRules?.instability === 0 ? 50 : 32 + (n % 37);
    return {
      name: p.region,
      port: p.id,
      supply,
      jobs: 50,
      docks: 0,
      event: 'Opening inventory',
      details: p.name + ' published its first freight count.',
      history: [supply],
    };
  });
  return {
    year: s.currentYear,
    regions,
    completed: 0,
    net: 0,
    reports: [],
    lane: 'Port surveys complete. The first convoys leave this year.',
  };
}
export function liveMarkets(s: Life, c: GameCatalog) {
  return s.winds?.regions.length ? s.winds : opening(s, c);
}
export function adjustment(region?: Region) {
  const shortage = 50 - (region?.supply ?? 50),
    growth = (region?.jobs ?? 50) - 50;
  return {
    cargo: Math.round(shortage * 0.64),
    pay: Math.round(growth * 0.2),
    cost: Math.round(shortage * 0.24),
    business: Math.round(growth * 0.42),
  };
}
export function regionAt(s: Life, name?: string) {
  return s.winds?.regions.find((r) => r.name === name);
}
/** One planet quote used by wages, household costs, corporate branches and contacts.
 * Sector inventory and the strongest local incident combine once. A blockade reported
 * by several systems does not charge the same shock twice.
 */
export function planetEconomy(s: Life, c: GameCatalog, planetId: string) {
  const planet = c.planets.find(p => p.id === planetId);
  const region = regionAt(s, planet?.region);
  const base = adjustment(region);
  const controller = planet ? resolvePlanetFactionController(planet, s.eraId,s.sandboxRules?.history==='fixed'?undefined:s.galacticState?.planetControlOverrides, s.sandboxRules?.history==='fixed'?undefined:s.galacticState?.activeAlternateEra?.rulingFactionId) : 'independent_civilian';
  const selected = activeRegionalCause(s, planetId);
  const strain = selected ? undefined : regionalBaselineCause(s, planetId, planet?.region, base);
  // Direct incidents and severe inventory strain take precedence. The regional
  // baseline is already priced into base, so only a new incident is applied.
  const incident = selected ?? (strain ? undefined : regionalRoutePressure(s, c, planet, region?.port));
  const cause = incident ?? strain;
  const improvements=settlementEconomy(s,planetId);
  if(s.sandboxRules?.challenge!=null)return {
    controller,incident:selected?.id,label:selected?.label,severity:selected?.severity??0,cause:selected,regional:base,development:{pay:0,cost:0,business:0,cargo:0},
    pay:base.pay+(selected?.pay??0),cost:base.cost+(selected?.cost??0),business:base.business+(selected?.business??0),cargo:base.cargo+(selected?.cargo??0),
  };
  const limitPct=(v:number,lo:number,hi:number)=>Math.max(lo,Math.min(hi,v));
  const combine=(a:number,b:number)=>((1+a/100)*(1+b/100)-1)*100;
  return {
    controller,incident:cause?.id,label:cause?.label??(base.business>=12?'Expansion':undefined),
    severity:cause?.severity??0,cause,regional:base,development:improvements,
    pay:limitPct(combine(base.pay,incident?.pay??0)+improvements.pay,-50,50),
    cost:limitPct(combine(base.cost,incident?.cost??0)+improvements.cost,-35,80),
    business:limitPct(Math.round(base.business+(incident?.business??0)+improvements.business), -45,40),
    cargo:limitPct(base.cargo+(incident?.cargo??0)+improvements.cargo,-50,80),
  };
}
export function localEconomy(s: Life, c: GameCatalog) {
  return planetEconomy(s,c,s.currentPlanetId);
}
export function marketLabel(n: number) {
  return n < 28 ? 'Shortage' : n < 44 ? 'Tight' : n < 61 ? 'Balanced' : n < 76 ? 'Surplus' : 'Abundant';
}
export const percent = (n: number) => (n > 0 ? '+' : '') + n + '%';
const events: [string, string, number, number][] =
  modulesLore.tradeWinds.events as unknown as [string, string, number, number][];
export function tickRegions(s: Life, c: GameCatalog, w: Winds) {
  const { activeTradePacts, activeWars } = getWarAndDiplomacyEconomyModifiers(s);
  const recovery = Math.min(6, activeTradePacts * 2),
    drag = Math.min(6, activeWars * 2);
  const intensity = Math.min(2, Math.max(0, s.sandboxRules?.instability ?? 1));
  const planets = new Map(c.planets.map((p) => [p.id, p]));
  const regions = w.regions.map((r) => {
    const local = (s.activeSieges ?? []).filter((b) => planets.get(b.planetId)?.region === r.name&&(!b.eraId||b.eraId===s.eraId)&&Number.isSafeInteger(b.startedYear)&&b.startedYear<=s.currentYear);
    const conflict = local.find((b) => b.blockadeActive) ?? local[0];
    const selected = events[roll(seedKey(s) + '/' + s.currentYear + '/' + r.name) % events.length];
    let [event, details, goods, hiring] = selected;
    if (conflict && intensity) {
      const port = planets.get(conflict.planetId)?.name;
      event = conflict.blockadeActive ? 'Blockade' : 'Siege';
      details = `${port} needs supplies. Nearby ports divert their shipments.`;
      goods = conflict.blockadeActive ? -26 : -18;
      hiring = -9;
    } else if (!intensity) {
      event = 'Stable lanes';
      details = 'Scheduled freight is running on time.';
    }
    const delivery = w.manifest?.to === r.port && w.manifest.year < s.currentYear ? w.manifest : undefined;
    const boost = delivery?.mode === 'relief' ? 23 : delivery ? 11 : 0;
    const docks = Math.min(4, r.docks + Number(!!delivery));
    // Only freight actually delivered at this close reaches the region.
    let supplies = 0, jobsSaved = 0;
    for (const firm of s.world?.firms ?? []) {
      const receipt = firm.board?.history[0];
      if (receipt?.year !== s.currentYear || receipt.delivery?.region !== r.name) continue;
      const relief = receipt.delivery.mode === 'relief';
      supplies += relief ? 16 : 5;
      jobsSaved += relief ? 6 : 1;
    }
    if (supplies) details += ' Company deliveries added ' + supplies + ' supply and ' + jobsSaved + ' jobs before limits.';
    const supply = 50 + (r.supply - 50) * 0.69 + goods * intensity + recovery - drag + docks + boost + supplies;
    const jobs =
      50 +
      (r.jobs - 50) * 0.65 +
      hiring * intensity + jobsSaved +
      recovery -
      drag +
      (supply - 50) * 0.16 +
      docks * 2;
    return { ...r, event, details, docks, supply: limit(supply, 5, 95), jobs: limit(jobs, 5, 95) };
  });
  // One autonomous route moves goods from the richest warehouse to the most depleted one.
  const sorted = [...regions].sort((a, b) => a.supply - b.supply);
  const low = sorted[0],
    high = sorted.at(-1);
  let lane = 'No region needs an emergency convoy this year.';
  if (low && high && high.supply - low.supply >= 12) {
    const volume = Math.min(9, Math.floor((high.supply - low.supply) / 4));
    low.supply += volume;
    high.supply -= volume;
    lane = `${high.name} → ${low.name} · Independent haulers moved ${volume} supply.`;
  }
  for (const r of regions) r.history = [...r.history, r.supply].slice(-8);
  return { regions, lane };
}
export function storedWinds(w?: Winds): Winds | undefined {
  if (
    !w ||
    !Number.isFinite(w.year) ||
    !Number.isSafeInteger(w.completed) ||
    !Number.isFinite(w.net) ||
    typeof w.lane !== 'string' ||
    !Array.isArray(w.regions) ||
    !w.regions.length ||
    !Array.isArray(w.reports)
  )
    return;
  const str = (v: unknown) => typeof v === 'string';
  const within = (n: number) => Number.isInteger(n) && n >= 0 && n <= 100;
  if (
    !w.regions.every(
      (r) =>
        r &&
        [r.name, r.port, r.event, r.details].every(str) &&
        within(r.supply) &&
        within(r.jobs) &&
        within(r.docks) &&
        r.docks <= 4 &&
        Array.isArray(r.history) &&
        r.history.length > 0 &&
        r.history.length <= 8 &&
        r.history.every(within),
    )
  )
    return;
  if (!w.reports.every((r) => r && str(r.title) && str(r.text) && Number.isFinite(r.year))) return;
  const a = w.manifest;
  if (
    a &&
    (!['fixed', 'relief', 'open'].includes(a.mode) ||
      !str(a.from) ||
      !str(a.to) ||
      !str(a.item) ||
      !Number.isFinite(a.year) ||
      !Number.isSafeInteger(a.cost) ||
      a.cost < 0 ||
      !Number.isSafeInteger(a.quote) ||
      a.quote < 0 ||
      [a.owner,a.route,a.id,a.heldCauseId,a.heldPlanetId].some(v=>v!==undefined&&(typeof v!=='string'||!v||v.length>700))||
      [a.paidNow,a.heldBasis].some(v=>v!==undefined&&(!Number.isSafeInteger(v)||v<0))||
      a.heldSinceYear!==undefined&&!Number.isSafeInteger(a.heldSinceYear))
  )
    return;
  return { ...w };
}
export function inheritedWinds(parent: Life) {
  if (!parent.winds) return;
  const { year, regions, lane } = parent.winds;
  return {
    year,
    regions: regions.map((r) => ({ ...r, history: [...r.history] })),
    lane,
    completed: 0,
    net: 0,
    reports: [],
  };
}
