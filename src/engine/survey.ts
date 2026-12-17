import { hash, seeded, type World } from './livingWorld';
import type { CharacterState } from './types';

export const sites = ['Derelict', 'Ruins', 'Grove', 'Storm', 'Relay', 'Cache', 'Vault'] as const;
export type Site = (typeof sites)[number];
export const specialists = ['Cartographer', 'Engineer', 'Linguist'] as const;
export const artifacts = [
  'A glass star chart',
  'The last tide clock',
  'A singing fossil',
  'A silver memory spool',
  'An ivory compass',
  'A prism of blue ice',
];
const species = ['Luminous reedfolk', 'Cloud skippers', 'Amber shell weavers', 'Mirror moths'];
export const clues = [
  'A ship that launched after its crew vanished',
  'The same melody in three distress calls',
  'A beacon broadcasting from inside a moon',
];
export interface Survey {
  map: Site[][];
  path: number[];
  fuel: number;
  hull: number;
  cargo: number;
  seed: number;
  specialist: number;
  finds: string[];
  species: string[];
  clues: string[];
  puzzle?: number;
  log: string;
  sector: string;
}
export function launch(s: CharacterState, w: World, sector: string, specialist: number): Survey {
  const seed = hash(`${w.seed}:${sector}:${s.currentYear}`);
  const roll = seeded(seed);
  const map: Site[][] = Array.from({ length: 7 }, (_, row) => {
    const start = Math.floor(roll() * 6);
    const line: Site[] = [sites[start], sites[(start + 2) % 6], sites[(start + 5) % 6]];
    if (row === 0) line[1] = 'Derelict';
    if (row === 2) line[1] = 'Relay';
    if (row === 4) line[1] = 'Ruins';
    if (row === 6) line[1] = 'Vault';
    return line;
  });
  return {
    map,
    path: [],
    seed,
    sector,
    specialist,
    fuel: 8 + (specialist === 0 ? 2 : 0) + (s.shipCrew?.length ? 1 : 0),
    hull: specialist === 1 ? 5 : 3,
    cargo: 0,
    finds: [],
    species: [],
    clues: [],
    log: 'A faint pulse repeats behind the moon. Follow adjacent lanes, then bring your finds home.',
  };
}
export const fuelCost = (site: Site) =>
  site === 'Storm' || site === 'Grove' || site === 'Vault' ? 2 : 1;
export function reachable(v: Survey, col: number) {
  const site = v.map[v.path.length]?.[col];
  return (
    !!site && v.puzzle == null && Math.abs(col - (v.path.at(-1) ?? 1)) <= 1 && v.fuel >= fuelCost(site)
  );
}
export function move(v: Survey, col: number, w: World) {
  const site = v.map[v.path.length][col];
  v.fuel -= fuelCost(site);
  v.path.push(col);
  const key = hash(v.seed + '-' + v.path.join(''));
  const find = (pool: string[], bag: string[], known: string[]) => {
    const options = pool.filter((x) => !bag.includes(x) && !known.includes(x));
    const item = options[key % options.length];
    if (item) bag.push(item);
    return item;
  };
  switch (site) {
    case 'Derelict':
      v.cargo += 950;
      if (v.specialist !== 1) v.hull--;
      v.log =
        'A deserted courier still holds 950 cr in cargo.' +
        (v.specialist !== 1 ? ' The airlock damaged the hull.' : ' Your engineer sealed the breach.');
      break;
    case 'Ruins':
    case 'Vault':
      v.puzzle = 2 + (key % 8);
      v.log = 'The carved door flashes a number sequence. Find the next pulse or lose one hull point.';
      break;
    case 'Grove': {
      const life = find(species, v.species, w.species);
      v.cargo += 550;
      v.log = life
        ? `First contact · ${life}. A new language enters the archive.`
        : 'Local guides trade samples for 550 cr.';
      if (v.specialist === 2) v.fuel++;
      break;
    }
    case 'Cache':
      v.fuel += 2;
      v.cargo += 200;
      v.log = 'Recovered two supply packs and 200 cr in salvage.';
      break;
    case 'Relay': {
      const clue = find(clues, v.clues, w.clues);
      v.log = clue ?? 'The relay transmitted a full survey. +600 cr.';
      if (!clue) v.cargo += 600;
      break;
    }
    case 'Storm':
      v.hull--;
      v.cargo += 1900;
      v.log =
        'The hull buckles under a gravity wave. Rare crystals worth 1,900 cr drift into the hold.';
      break;
  }
}
export function puzzleOptions(v: Survey) {
  const n = v.puzzle!;
  return [0, 1, 2].map((i) => 5 * n + (((i + n) % 3) - 1));
}
export function solve(v: Survey, answer: number, w: World) {
  const ok = answer === 5 * v.puzzle!;
  delete v.puzzle;
  if (!ok) {
    v.hull--;
    v.log = 'The vault seals. The pressure wave costs one hull point.';
    return;
  }
  const unknown = artifacts.filter((a) => !w.finds.includes(a) && !v.finds.includes(a));
  const artifact = unknown[v.seed % unknown.length];
  if (artifact) v.finds.push(artifact);
  const value = v.path.length === 7 ? 4200 : 1000;
  v.cargo += value;
  v.log = `${artifact ?? 'An ancient observatory'} · ${value.toLocaleString()} cr in relics.`;
}
export function dock(s: CharacterState, w: World) {
  const v = w.survey!;
  delete w.survey;
  if (v.hull <= 0) {
    s.stats = { ...s.stats, health: Math.max(1, s.stats.health - 6) };
    return 'Emergency evacuation. Cargo lost, crew recovered. −6 health.';
  }
  if (!v.path.length) return 'Survey cancelled. Launch costs were already spent.';
  w.trips++;
  w.finds.push(...v.finds);
  w.species.push(...v.species);
  w.clues.push(...v.clues);
  const value = Math.round(v.cargo * (w.faction?.ideology === 2 ? 1.3 : 1));
  s.credits += value;
  if (s.archaeology)
    s.archaeology = {
      ...s.archaeology,
      expeditionsCompleted: s.archaeology.expeditionsCompleted + 1,
      chartedHyperlanes: s.archaeology.chartedHyperlanes + (v.path.length === 7 ? 1 : 0),
    };
  return `Back from ${v.sector} · ${value.toLocaleString()} cr, ${v.finds.length} relics and ${v.clues.length} clues recovered.`;
}
