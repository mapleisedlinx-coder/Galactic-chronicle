import { localShift, shifts } from './pulseModel';
import { validOrder, type Memory, type Order } from './bacta';
import type { CharacterState as Life, GameCatalog, PlanetData } from './types';
import { getWarAndDiplomacyEconomyModifiers } from './economyModifiers';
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
  bacta?: Order;
  from: string;
  to: string;
  item: string;
  mode: FreightMode;
  cost: number;
  quote: number;
  year: number;
};
export interface Winds {
  archive?: Memory[];
  declined?: string[];
  year: number;
  regions: Region[];
  lane: string;
  manifest?: Shipment;
  completed: number;
  net: number;
  reports: { year: number; title: string; text: string }[];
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
export function localEconomy(s: Life, c: GameCatalog) {
  const base = adjustment(regionAt(s, c.planets.find((p) => p.id === s.currentPlanetId)?.region));
  const kind = localShift(s);
  if (!kind) return base;
  const delta = shifts[kind];
  return {pay:base.pay+delta.pay,cost:base.cost+delta.cost,business:base.business+delta.business,cargo:base.cargo+delta.cargo};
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
    const local = (s.activeSieges ?? []).filter((b) => planets.get(b.planetId)?.region === r.name);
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
    const delivery = w.manifest?.to === r.port ? w.manifest : undefined;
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
      a.quote < 0)
  )
    return;
  const safe = {...w};
  if (w.archive !== undefined) safe.archive = Array.isArray(w.archive)
    ? w.archive.filter(v=>validOrder(v) && Number.isInteger(v.year) && str(v.author)).slice(0,64) : [];
  if (w.declined !== undefined) safe.declined = Array.isArray(w.declined) ? w.declined.filter(str).slice(0,32) : [];
  if (a?.bacta !== undefined) {
    const b=a.bacta;
    if (!validOrder(b) || a.mode!=='relief' || a.item!=='bacta_vials' || b.port!==a.to || b.payout!==a.quote) {
      const {bacta, ...ordinary}=a;
      safe.manifest=ordinary;
    } else if (safe.archive?.some(v=>v.id===b.id)) delete safe.manifest;
  }
  return safe;
}
export function inheritedWinds(parent: Life) {
  if (!parent.winds) return;
  const { year, regions, lane } = parent.winds;
  return {
    year,
    ...(parent.winds.archive?.length ? {archive:parent.winds.archive.map(m=>({...m,inherited:true}))} : {}),
    regions: regions.map((r) => ({ ...r, history: [...r.history] })),
    lane,
    completed: 0,
    net: 0,
    reports: [],
  };
}
