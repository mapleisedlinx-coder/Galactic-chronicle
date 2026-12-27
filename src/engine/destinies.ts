import { prependChronicle } from './chronicle/entries';
import type { CharacterState as Life } from './types';
import { makeUniqueChronicleId } from './chronicleIds';
import { total } from './lastLight';
import { success } from './legendStories';

export const titles = {
  wing: 'Beacon of the Rim',
  guard: 'Fleet veteran',
  seeker: 'Keeper of the Force',
  hunter: 'Guild legend',
  maker: 'Voice of the HoloNet',
  ranger: 'Beyond the hyperlanes',
};
export const perks: Record<Destiny, { short: string; detail: string }> = {
  wing: {
    short: '+100 cr Trade Winds · +3 space power',
    detail: 'Earns +100 cr on Trade Winds deliveries and +3 tactical power in fleet space battles.',
  },
  guard: {
    short: '+2 service merit · +5 battle power',
    detail: 'Grants +2 merit on Service Desk assignments and +5 tactical power in ground & space combat.',
  },
  seeker: {
    short: '+4 combat willpower · Force mastery',
    detail: 'Channels Force clarity into +4 combat willpower and stronger alignment resilience.',
  },
  hunter: {
    short: '+20% bounty payouts · +3 ground power',
    detail: 'Boosts Bounty Hunters’ Guild contract payouts by 20% and adds +3 ground combat power.',
  },
  maker: {
    short: '+3 morale on Letters & keepsakes',
    detail: 'Awards +3 bonus morale whenever you reply to correspondence or keep promises in Letters.',
  },
  ranger: {
    short: '+1 Farshore durasteel · survey mastery',
    detail: 'Recovers +1 bonus durasteel on every Farshore frontier expedition.',
  },
};
export type Destiny = keyof typeof titles;
export const paths = Object.keys(titles) as Destiny[];
export type Destinies = { pin?: Destiny; awards: Destiny[]; legacyAwards?: Destiny[] };

export function hasDestiny(s: Life | undefined, id: Destiny): boolean {
  const d = s?.destinies;
  if (!d) return false;
  return d.awards.includes(id) || !!d.legacyAwards?.includes(id);
}

export interface DestinyBonusSummary {
  activeTitles: Destiny[];
  tradeReliefBonus: number;
  serviceMeritBonus: number;
  spaceCombatPower: number;
  groundCombatPower: number;
  farshoreAlloyBonus: number;
  bountyPayoutPct: number;
  lettersMoraleBonus: number;
}

export function getDestinyBonuses(s: Life | undefined): DestinyBonusSummary {
  const activeTitles = paths.filter((id) => hasDestiny(s, id));
  const has = (id: Destiny) => activeTitles.includes(id);
  return {
    activeTitles,
    tradeReliefBonus: has('wing') ? 100 : 0,
    serviceMeritBonus: has('guard') ? 2 : 0,
    spaceCombatPower: (has('wing') ? 3 : 0) + (has('guard') ? 5 : 0) + (has('seeker') ? 4 : 0),
    groundCombatPower: (has('guard') ? 5 : 0) + (has('hunter') ? 3 : 0) + (has('seeker') ? 4 : 0),
    farshoreAlloyBonus: has('ranger') ? 1 : 0,
    bountyPayoutPct: has('hunter') ? 20 : 0,
    lettersMoraleBonus: has('maker') ? 3 : 0,
  };
}

export function restoreDestinies(raw?: Destinies): Destinies | undefined {
  if (!raw || !Array.isArray(raw.awards)) return;
  const legacyAwards = Array.isArray(raw.legacyAwards)
    ? paths.filter((id) => raw.legacyAwards!.includes(id))
    : [];
  const out: Destinies = {
    pin: raw.pin && paths.includes(raw.pin) ? raw.pin : undefined,
    awards: paths.filter((id) => raw.awards.includes(id)),
  };
  if (legacyAwards.length > 0) out.legacyAwards = legacyAwards;
  return out;
}

export function inheritDestinies(s: Life): Destinies | undefined {
  const d = s.destinies;
  if (!d) return undefined;
  const combined = paths.filter(
    (id) => d.awards.includes(id) || !!d.legacyAwards?.includes(id),
  );
  if (!combined.length) return undefined;
  return {
    awards: [],
    legacyAwards: combined,
  };
}
export function journey(s: Life, id: Destiny) {
  const task = (label: string, route: string, value = 0, goal = 1) => ({
    label,
    route,
    value: Math.min(value, goal),
    goal,
    done: value >= goal,
  });
  const rescueCount = s.lastLight ? total(s.lastLight) : 0;
  const service = s.serviceRecord?.postings ?? 0;
  const bounties = (s.bountyGuild?.completedWarm ?? 0) + (s.bountyGuild?.completedCold ?? 0);
  const visits = s.mail?.ties.reduce((v, t) => v + t.kept, 0) ?? 0;
  const cases = s.farshore?.sites.filter(Boolean).length ?? 0;
  const projects = s.legends?.history.filter(success).length ?? 0;
  const ship = task('Own a starship', 'ships', s.ownedStarshipIds.length);
  switch (id) {
    case 'wing':
      return [
        task('Bring home three people in Last Light', 'last-light', rescueCount, 3),
        task('Complete a flight in Afterlight', 'afterlight', s.afterlight?.flights),
        task('Finish a Trade Winds delivery', 'winds', s.winds?.completed),
      ];
    case 'guard':
      return [
        task('Serve a military posting', service || s.currentJobId ? 'service' : 'jobs', service),
        task('Win a battle', 'role', s.militaryCombat?.battlesWon),
        task('Finish three service assignments', 'service', service, 3),
      ];
    case 'seeker':
      return [
        task('Train your Force level to 20', 'powers', s.forceLevel, 20),
        task('Learn two Force powers', 'powers', s.learnedForcePowerIds?.length, 2),
        task('Reach 50 light or dark alignment', 'powers', Math.abs(s.forceAlignment), 50),
      ];
    case 'hunter':
      return [
        task('Join the Bounty Hunters’ Guild', 'guild', Number(!!s.bountyGuild?.isMember)),
        task('Turn in three guild contracts', 'guild', bounties, 3),
        ship,
      ];
    case 'maker':
      return [
        task('Keep a promise in Letters', 'letters', visits),
        task('Finish a successful Living Legends project', 'legends', projects),
        task('Bring home eight people in Last Light', 'last-light', rescueCount, 8),
      ];
    case 'ranger':
      return [
        task('Solve a Farshore mystery', 'farshore', cases),
        ship,
        task(
          'Establish a Farshore base',
          'farshore',
          s.farshore?.sites.filter((site) => site?.base).length,
        ),
      ];
  }
}
export const complete = (s: Life, id: Destiny) =>
  !!s.destinies?.awards.includes(id) || journey(s, id).every((t) => t.done);
export function pursue(s: Life, id: Destiny, claim = false): Life {
  if (!s.alive || s.prison || !paths.includes(id) || (id === 'seeker' && !s.forceSensitive))
    return s;
  const awards = s.destinies?.awards ?? [];
  const legacyAwards = s.destinies?.legacyAwards;
  const withLegacy = (base: Destinies): Destinies =>
    legacyAwards?.length ? { ...base, legacyAwards } : base;
  if (!claim) {
    return {
      ...s,
      destinies: withLegacy({ pin: s.destinies?.pin === id ? undefined : id, awards }),
    };
  }
  if (awards.includes(id) || !complete(s, id)) return s;
  const credits = s.credits + 500;
  return {
    ...s,
    credits,
    peakCredits: Math.max(credits, s.peakCredits),
    destinies: withLegacy({ pin: id, awards: [...awards, id] }),
    chronicle: prependChronicle({
        id: makeUniqueChronicleId('destiny', s.currentYear, s.chronicle, s.age),
        age: s.age,
        year: s.currentYear,
        title: titles[id],
        type: 'life' as const,
        body:
          s.name +
          ' earned the title ' +
          titles[id] +
          ', 500 cr, and a permanent perk (' +
          perks[id].short +
          '). ' +
          journey(s, id)
            .map((t) => t.label)
            .join(' · '),
      }, s.chronicle),
  };
}
